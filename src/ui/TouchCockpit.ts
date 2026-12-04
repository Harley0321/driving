import {DEFAULT_CAR, GEAR_LABELS} from '../constants';
import type {
  TouchHandedness,
  TouchShifterMode,
  TouchSteeringMode,
} from '../sim/drivingSettings';
import {
  H_GATE_NEUTRAL_HALF_Y,
  type HGateContext,
  type HGateInteractionMode,
  type HGateMoveResult,
  type HGateShifterState,
  type SynchroBlockReason,
  createHGateShifterState,
  getGateSlotCoords,
  releaseHGateGesture,
  setHGateLayout,
  startHGateGesture,
  stepHGateSpring,
  tryCompletePendingHGateShift,
  updateHGateGesture,
} from '../sim/hGateShifter';
import {
  type ShifterLayoutSpec,
  getCarShifterLayout,
  getMaxForwardGear,
} from '../sim/shifterLayouts';
import {
  DEFAULT_SWIPE_SHIFTER_CONFIG,
  type SwipeShifterConfig,
  type SwipeShifterState,
  type SwipeStepOutcome,
  createSwipeShifterState,
  endSwipeGesture,
  evaluateQuickGearSelect,
  getSwipeStepLabels,
  startSwipeGesture,
  stepSwipeShifterSpring,
  tryCompletePendingSwipeShift,
  updateSwipeGesture,
} from '../sim/swipeShifter';
import {evaluateShiftPromptLight} from '../sim/shiftPromptLight';
import {
  computeSteerFromButtonPair,
  computeTouchPedalTravelPx,
  computeTouchPedalValueFromClientY,
  computeTouchWheelLockPx,
  formatScaleXRatio,
  formatScaleYRatio,
} from '../sim/touchLayout';
import type {CarPreset, ControlInputs, DrivetrainState, Gear} from '../types';
import {getCarInteriorSpec} from '../world/cockpitSpecs';

const SVG_NS = 'http://www.w3.org/2000/svg';

// SVG coordinate geometry for machined H-gate plate (260x176)
const GATE_W = 260;
const GATE_H = 176;
const GATE_CX = 130;
const GATE_CY = 88;
const GATE_SCALE_X = 116; // -0.75 -> 43, -0.25 -> 101, +0.25 -> 159, +0.75 -> 217
const GATE_SCALE_Y = 58; // -0.82 -> 40.4, 0 -> 88, +0.82 -> 135.6

function normToSvgX(normX: number): number {
  return GATE_CX + normX * GATE_SCALE_X;
}

function normToSvgY(normY: number): number {
  return GATE_CY + normY * GATE_SCALE_Y;
}

export interface HGateShifterWidgetCallbacks {
  getContext: () => HGateContext;
  onGearChange: (gear: Gear) => void;
  onGrind: (reason: Exclude<SynchroBlockReason, 'none'>) => void;
  isHapticsEnabled: () => boolean;
  onRequestSwipeMode?: () => void;
  onInteractionModeChange?: (mode: HGateInteractionMode) => void;
}

export class HGateShifterWidget {
  readonly element: HTMLElement;
  private svg: SVGSVGElement;
  private stalkLine!: SVGLineElement;
  private knobGroup!: SVGGElement;
  private knobRing!: SVGCircleElement;
  private knobGearText!: SVGTextElement;
  private layoutBadgeEl: HTMLElement;
  private statusBadge: HTMLElement;
  private modePillBtn: HTMLButtonElement | null = null;
  private titleSpan: HTMLElement;
  private slotGroups = new Map<Gear, SVGGElement>();
  private layout: ShifterLayoutSpec;
  private variant: 'dock' | 'touch';
  private interactionMode: HGateInteractionMode = 'drag';
  private assistActive = false;
  private state: HGateShifterState;
  private callbacks: HGateShifterWidgetCallbacks;
  private rafId: number | null = null;
  private lastRafMs = 0;
  private cachedSuggestedGear: Gear | null = null;
  private cachedClutchReady = false;
  private cachedDrivetrainGear: Gear = 0;
  private cachedSvgRect: DOMRect | null = null;

  constructor(
    callbacks: HGateShifterWidgetCallbacks,
    variant: 'dock' | 'touch' = 'touch',
    initialCar: CarPreset = DEFAULT_CAR
  ) {
    this.callbacks = callbacks;
    this.variant = variant;
    this.layout = getCarShifterLayout(initialCar.id);
    this.state = createHGateShifterState(0, this.layout);

    this.element = document.createElement('div');
    this.element.className =
      variant === 'touch' ? 'cc-hgate-box cc-hgate-box-touch' : 'cc-hgate-box cc-hgate-box-dock';
    this.element.dataset.testid = variant === 'touch' ? 'touch-hgate-shifter' : 'dock-hgate-shifter';
    this.element.dataset.layoutFamily = this.layout.id;
    this.element.dataset.gestureMode = this.interactionMode;

    const head = document.createElement('div');
    head.className = 'cc-hgate-box-head';

    const headLeft = document.createElement('div');
    headLeft.className = 'cc-hgate-head-left';
    this.titleSpan = document.createElement('span');
    this.titleSpan.className = 'cc-hgate-box-title';
    this.titleSpan.textContent = variant === 'touch' ? 'H-GATE' : 'H-Gate';
    this.layoutBadgeEl = document.createElement('span');
    this.layoutBadgeEl.className = 'cc-hgate-layout-badge';
    this.layoutBadgeEl.dataset.testid =
      variant === 'touch' ? 'touch-hgate-layout-badge' : 'dock-hgate-layout-badge';
    this.layoutBadgeEl.textContent = this.layout.badge;
    headLeft.append(this.titleSpan, this.layoutBadgeEl);

    const headRight = document.createElement('div');
    headRight.className = 'cc-hgate-head-right';
    this.statusBadge = document.createElement('span');
    this.statusBadge.className = 'cc-hgate-box-status';
    this.statusBadge.dataset.tone = 'neutral';
    this.statusBadge.textContent = 'N';
    headRight.appendChild(this.statusBadge);

    if (callbacks.onInteractionModeChange || callbacks.onRequestSwipeMode) {
      this.modePillBtn = document.createElement('button');
      this.modePillBtn.type = 'button';
      this.modePillBtn.className = 'cc-shifter-mode-pill';
      this.modePillBtn.dataset.testid =
        variant === 'touch' ? 'touch-shifter-mode-pill' : 'dock-shifter-mode-pill';
      this.syncModePillUi();
      this.modePillBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      this.modePillBtn.addEventListener('click', () => {
        const next: HGateInteractionMode =
          this.interactionMode === 'drag' ? 'swipe' : 'drag';
        this.setInteractionMode(next, true);
        if (next === 'swipe') {
          callbacks.onRequestSwipeMode?.();
        }
      });
      headRight.appendChild(this.modePillBtn);
    }
    head.append(headLeft, headRight);

    this.svg = document.createElementNS(SVG_NS, 'svg');
    this.svg.setAttribute('viewBox', `0 0 ${GATE_W} ${GATE_H}`);
    this.svg.setAttribute('class', 'cc-hgate-svg');
    this.svg.setAttribute('role', 'slider');
    this.svg.setAttribute(
      'aria-label',
      'Interactive car-exact H-pattern manual gear shifter — drag or swipe in all directions'
    );
    this.svg.dataset.testid = variant === 'touch' ? 'touch-hgate-svg' : 'dock-hgate-svg';

    this.rebuildGatePlateSvg();
    this.element.append(head, this.svg);

    this.svg.addEventListener('pointerdown', this.handlePointerDown);
    this.svg.addEventListener('pointermove', this.handlePointerMove);
    this.svg.addEventListener('pointerup', this.handlePointerUp);
    this.svg.addEventListener('pointercancel', this.handlePointerUp);
    this.svg.addEventListener('lostpointercapture', this.handleLostPointerCapture);

    this.renderKnobTransform();
  }

  private syncModePillUi(): void {
    const isSwipe = this.interactionMode === 'swipe';
    this.element.dataset.gestureMode = this.interactionMode;
    this.titleSpan.textContent =
      this.variant === 'touch' ? (isSwipe ? 'H-SWIPE' : 'H-GATE') : isSwipe ? 'H-Swipe' : 'H-Gate';
    if (this.modePillBtn) {
      this.modePillBtn.textContent = isSwipe ? 'SWIPE' : 'DRAG';
      this.modePillBtn.setAttribute('aria-pressed', isSwipe ? 'true' : 'false');
      this.modePillBtn.title = isSwipe
        ? 'Omni-Swipe mode: swipe anywhere on the H-gate in all directions (click for Direct Drag)'
        : 'Direct Drag + Flick mode: drag or flick knob in all directions (click for Omni-Swipe)';
    }
  }

  setInteractionMode(mode: HGateInteractionMode, notify = false): void {
    const changed = this.interactionMode !== mode;
    this.interactionMode = mode;
    this.state.gestureMode = mode;
    this.syncModePillUi();
    if (notify && changed) {
      this.callbacks.onInteractionModeChange?.(mode);
    }
  }

  getInteractionMode(): HGateInteractionMode {
    return this.interactionMode;
  }

  setClutchAssist(enabled: boolean): void {
    this.assistActive = enabled;
    this.element.dataset.clutchAssist = enabled ? '1' : '0';
    this.lastKnobRenderKey = '';
    this.renderKnobTransform();
  }

  private rebuildGatePlateSvg(): void {
    this.slotGroups.clear();
    const layout = this.layout;
    const cols = layout.columns;
    const colXs = cols.map((c) => normToSvgX(c.x2d));
    const topY = normToSvgY(-0.82);
    const botY = normToSvgY(0.82);
    const midY = GATE_CY;
    const neutralX = normToSvgX(layout.neutralX2d);
    const isFiveCol = cols.length >= 5;
    const ringR = isFiveCol ? 12.5 : 14;
    const knobR = isFiveCol ? 16 : 18;
    const gateStroke = isFiveCol ? 16 : 18;

    const channelLines = cols
      .map((col, idx) => {
        const x = colXs[idx];
        const y1 = col.top !== null ? topY : midY;
        const y2 = col.bottom !== null ? botY : midY;
        return `<line x1="${x.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
      })
      .join('');

    const crossbarLine = `<line x1="${colXs[0].toFixed(1)}" y1="${midY}" x2="${colXs[colXs.length - 1].toFixed(1)}" y2="${midY}"/>`;

    // Machined billet stop blocks on blank half-columns + Reverse lockout collar cue
    const lockoutBlocks: string[] = [];
    for (let idx = 0; idx < cols.length; idx++) {
      const col = cols[idx];
      const x = colXs[idx];
      if (col.top === null) {
        const hasRevBelow = col.bottom === -1;
        lockoutBlocks.push(
          `<rect x="${(x - 10).toFixed(1)}" y="${(topY - 7).toFixed(1)}" width="20" height="33" rx="5" fill="${hasRevBelow ? 'rgba(239,68,68,0.12)' : 'rgba(148,163,184,0.06)'}" stroke="${hasRevBelow ? 'rgba(239,68,68,0.42)' : 'rgba(148,163,184,0.18)'}" stroke-width="1.1" stroke-dasharray="3 2"/>` +
            (hasRevBelow
              ? `<text x="${x.toFixed(1)}" y="${(topY + 12).toFixed(1)}" text-anchor="middle" fill="#fca5a5" font-size="7.5" font-weight="700" font-family="JetBrains Mono, monospace">LOCK</text>`
              : '')
        );
      }
      if (col.bottom === null) {
        const hasRevAbove = col.top === -1;
        lockoutBlocks.push(
          `<rect x="${(x - 10).toFixed(1)}" y="${(botY - 26).toFixed(1)}" width="20" height="33" rx="5" fill="${hasRevAbove ? 'rgba(239,68,68,0.12)' : 'rgba(148,163,184,0.06)'}" stroke="${hasRevAbove ? 'rgba(239,68,68,0.42)' : 'rgba(148,163,184,0.18)'}" stroke-width="1.1" stroke-dasharray="3 2"/>` +
            (hasRevAbove
              ? `<text x="${x.toFixed(1)}" y="${(botY - 7).toFixed(1)}" text-anchor="middle" fill="#fca5a5" font-size="7.5" font-weight="700" font-family="JetBrains Mono, monospace">LOCK</text>`
              : '')
        );
      }
    }

    const lockoutTag =
      layout.reverseLockout === 'pull-collar'
        ? 'LIFT R'
        : layout.reverseLockout === 'push-down'
          ? 'PUSH R'
          : 'R GATE';

    this.svg.innerHTML = `
      <defs>
        <linearGradient id="ccPlateGrad_${this.variant}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e293b"/>
          <stop offset="50%" stop-color="#0f172a"/>
          <stop offset="100%" stop-color="#090e1a"/>
        </linearGradient>
        <radialGradient id="ccKnobGrad_${this.variant}" cx="36%" cy="30%" r="68%">
          <stop offset="0%" stop-color="#64748b"/>
          <stop offset="45%" stop-color="#1e293b"/>
          <stop offset="100%" stop-color="#020617"/>
        </radialGradient>
      </defs>
      <rect x="4" y="4" width="${GATE_W - 8}" height="${GATE_H - 8}" rx="16"
        fill="url(#ccPlateGrad_${this.variant})" stroke="rgba(148,163,184,0.32)" stroke-width="1.5"/>
      <circle cx="17" cy="17" r="3" fill="#475569"/>
      <circle cx="${GATE_W - 17}" cy="17" r="3" fill="#475569"/>
      <circle cx="17" cy="${GATE_H - 17}" r="3" fill="#475569"/>
      <circle cx="${GATE_W - 17}" cy="${GATE_H - 17}" r="3" fill="#475569"/>
      <text x="${GATE_W - 26}" y="19" text-anchor="end" fill="rgba(148,163,184,0.45)"
        font-size="7" font-weight="700" font-family="JetBrains Mono, monospace">${lockoutTag}</text>

      <!-- Machined gate rail cutouts -->
      <g stroke="#020617" stroke-width="${gateStroke}" stroke-linecap="round" stroke-linejoin="round" fill="none">
        ${channelLines}
        ${crossbarLine}
      </g>
      <!-- Inner bevel highlight along H-gate channels -->
      <g stroke="rgba(148,163,184,0.18)" stroke-width="2" stroke-linecap="round" fill="none">
        ${channelLines}
        ${crossbarLine}
      </g>

      ${lockoutBlocks.join('\n')}

      <!-- Neutral gate center marker -->
      <text x="${neutralX.toFixed(1)}" y="${midY + 3}" text-anchor="middle" fill="rgba(148,163,184,0.42)"
        font-size="9" font-weight="700" font-family="Oxanium, sans-serif">N</text>
    `;

    for (let idx = 0; idx < cols.length; idx++) {
      const col = cols[idx];
      const x = colXs[idx];
      const entries: Array<{gear: Gear; y: number}> = [];
      if (col.top !== null) entries.push({gear: col.top, y: topY});
      if (col.bottom !== null) entries.push({gear: col.bottom, y: botY});

      for (const entry of entries) {
        const isRev = entry.gear === -1;
        const g = document.createElementNS(SVG_NS, 'g');
        g.setAttribute('class', `cc-hgate-slot ${isRev ? 'is-rev' : ''}`);
        g.setAttribute('data-gear', String(entry.gear));

        const ring = document.createElementNS(SVG_NS, 'circle');
        ring.setAttribute('cx', x.toFixed(1));
        ring.setAttribute('cy', entry.y.toFixed(1));
        ring.setAttribute('r', String(ringR));
        ring.setAttribute('class', 'cc-hgate-slot-ring');

        const txt = document.createElementNS(SVG_NS, 'text');
        txt.setAttribute('x', x.toFixed(1));
        txt.setAttribute('y', (entry.y + 4).toFixed(1));
        txt.setAttribute('text-anchor', 'middle');
        txt.setAttribute('class', 'cc-hgate-slot-label');
        txt.textContent = GEAR_LABELS[entry.gear] ?? String(entry.gear);

        g.append(ring, txt);
        this.svg.appendChild(g);
        this.slotGroups.set(entry.gear, g);
      }
    }

    // Boot / base pivot grommet
    const bootGrommet = document.createElementNS(SVG_NS, 'circle');
    bootGrommet.setAttribute('cx', neutralX.toFixed(1));
    bootGrommet.setAttribute('cy', String(midY));
    bootGrommet.setAttribute('r', '9');
    bootGrommet.setAttribute('fill', '#020617');
    bootGrommet.setAttribute('stroke', 'rgba(148,163,184,0.28)');
    bootGrommet.setAttribute('stroke-width', '1.5');
    this.svg.appendChild(bootGrommet);

    // Steel shifter stalk
    this.stalkLine = document.createElementNS(SVG_NS, 'line');
    this.stalkLine.setAttribute('x1', neutralX.toFixed(1));
    this.stalkLine.setAttribute('y1', String(midY));
    this.stalkLine.setAttribute('x2', String(normToSvgX(this.state.x)));
    this.stalkLine.setAttribute('y2', String(normToSvgY(this.state.y)));
    this.stalkLine.setAttribute('stroke', '#94a3b8');
    this.stalkLine.setAttribute('stroke-width', isFiveCol ? '6' : '7');
    this.stalkLine.setAttribute('stroke-linecap', 'round');
    this.svg.appendChild(this.stalkLine);

    // Weighted spherical shift knob
    this.knobGroup = document.createElementNS(SVG_NS, 'g');
    this.knobGroup.setAttribute('class', 'cc-hgate-knob');
    this.knobGroup.dataset.testid =
      this.variant === 'touch' ? 'touch-hgate-knob' : 'dock-hgate-knob';

    const shadow = document.createElementNS(SVG_NS, 'circle');
    shadow.setAttribute('cx', '0');
    shadow.setAttribute('cy', '4');
    shadow.setAttribute('r', String(knobR));
    shadow.setAttribute('fill', 'rgba(0,0,0,0.55)');

    const ball = document.createElementNS(SVG_NS, 'circle');
    ball.setAttribute('cx', '0');
    ball.setAttribute('cy', '0');
    ball.setAttribute('r', String(knobR));
    ball.setAttribute('fill', `url(#ccKnobGrad_${this.variant})`);

    this.knobRing = document.createElementNS(SVG_NS, 'circle');
    this.knobRing.setAttribute('cx', '0');
    this.knobRing.setAttribute('cy', '0');
    this.knobRing.setAttribute('r', String(knobR - 1.5));
    this.knobRing.setAttribute('fill', 'none');
    this.knobRing.setAttribute('stroke', '#38bdf8');
    this.knobRing.setAttribute('stroke-width', '2');

    this.knobGearText = document.createElementNS(SVG_NS, 'text');
    this.knobGearText.setAttribute('x', '0');
    this.knobGearText.setAttribute('y', '4.5');
    this.knobGearText.setAttribute('text-anchor', 'middle');
    this.knobGearText.setAttribute('fill', '#f8fafc');
    this.knobGearText.setAttribute('font-size', isFiveCol ? '12' : '13');
    this.knobGearText.setAttribute('font-weight', '800');
    this.knobGearText.setAttribute('font-family', 'Oxanium, sans-serif');
    this.knobGearText.textContent = 'N';

    this.knobGroup.append(shadow, ball, this.knobRing, this.knobGearText);
    this.svg.appendChild(this.knobGroup);
  }

  setLayout(layout: ShifterLayoutSpec, drivetrainGear?: Gear): void {
    const nextGear = drivetrainGear ?? this.cachedDrivetrainGear;
    if (this.layout.id === layout.id) return;
    this.layout = layout;
    this.element.dataset.layoutFamily = layout.id;
    this.layoutBadgeEl.textContent = layout.badge;
    setHGateLayout(this.state, layout, nextGear);
    this.cachedDrivetrainGear = nextGear;
    this.rebuildGatePlateSvg();
    this.lastKnobRenderKey = '';
    this.lastSlotStatesKey = '';
    this.renderKnobTransform();
  }

  isDragging(): boolean {
    return this.state.dragging;
  }

  private mapClientToNorm(clientX: number, clientY: number): {x: number; y: number} {
    const rect = this.cachedSvgRect ?? this.svg.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * GATE_W;
    const svgY = ((clientY - rect.top) / Math.max(1, rect.height)) * GATE_H;
    return {
      x: (svgX - GATE_CX) / GATE_SCALE_X,
      y: (svgY - GATE_CY) / GATE_SCALE_Y,
    };
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.callbacks.isHapticsEnabled()) return;
    try {
      navigator.vibrate?.(pattern);
    } catch {
      // ignore unsupported environments
    }
  }

  private applyMoveResult(res: HGateMoveResult): void {
    if (res.gearChange !== null) {
      this.cachedDrivetrainGear = res.gearChange;
      this.vibrate(res.gearChange === 0 ? 8 : 16);
      this.callbacks.onGearChange(res.gearChange);
    } else if (res.crossedNeutral) {
      this.vibrate(6);
    }

    if (res.grindReason !== 'none') {
      this.vibrate([24, 16, 30]);
      this.callbacks.onGrind(res.grindReason);
    }

    this.renderKnobTransform();
  }

  private handlePointerDown = (ev: PointerEvent): void => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.preventDefault();
    ev.stopPropagation();
    this.cachedSvgRect = this.svg.getBoundingClientRect();
    try {
      this.svg.setPointerCapture(ev.pointerId);
    } catch {
      // ignore synthetic events without active pointerId
    }
    const norm = this.mapClientToNorm(ev.clientX, ev.clientY);
    const ctx = this.callbacks.getContext();
    const res = startHGateGesture(
      this.state,
      ev.pointerId,
      norm.x,
      norm.y,
      performance.now(),
      this.interactionMode,
      ctx
    );
    this.svg.classList.add('is-dragging');
    this.applyMoveResult(res);
    this.ensureAnimationLoop();
  };

  private handlePointerMove = (ev: PointerEvent): void => {
    if (!this.state.dragging) return;
    if (this.state.activePointerId !== null && ev.pointerId !== this.state.activePointerId) {
      return;
    }
    ev.preventDefault();
    const norm = this.mapClientToNorm(ev.clientX, ev.clientY);
    const ctx = this.callbacks.getContext();
    const res = updateHGateGesture(
      this.state,
      norm.x,
      norm.y,
      performance.now(),
      ctx
    );
    this.applyMoveResult(res);
  };

  private handlePointerUp = (ev: PointerEvent): void => {
    if (!this.state.dragging) return;
    if (this.state.activePointerId !== null && ev.pointerId !== this.state.activePointerId) {
      return;
    }
    ev.preventDefault();
    try {
      if (this.svg.hasPointerCapture(ev.pointerId)) {
        this.svg.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // ignore
    }
    const norm = this.mapClientToNorm(ev.clientX, ev.clientY);
    this.cachedSvgRect = null;
    const ctx = this.callbacks.getContext();
    updateHGateGesture(this.state, norm.x, norm.y, performance.now(), ctx);
    const res = releaseHGateGesture(this.state, ctx);
    this.svg.classList.remove('is-dragging');
    this.applyMoveResult(res);
    this.ensureAnimationLoop();
  };

  private handleLostPointerCapture = (ev: PointerEvent): void => {
    this.cachedSvgRect = null;
    if (!this.state.dragging) return;
    if (this.state.activePointerId !== null && ev.pointerId !== this.state.activePointerId) {
      return;
    }
    const res = releaseHGateGesture(this.state, this.callbacks.getContext());
    this.svg.classList.remove('is-dragging');
    this.applyMoveResult(res);
    this.ensureAnimationLoop();
  };

  private ensureAnimationLoop(): void {
    if (this.rafId !== null) return;
    this.lastRafMs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastRafMs) / 1000));
      this.lastRafMs = now;
      stepHGateSpring(this.state, dt, this.cachedDrivetrainGear);
      this.renderKnobTransform();

      const slot = this.getTargetRest(this.cachedDrivetrainGear);
      const dist = Math.hypot(this.state.x - slot.x, this.state.y - slot.y);
      if (this.state.dragging || dist > 0.008) {
        this.rafId = window.requestAnimationFrame(tick);
        return;
      }
      this.rafId = null;
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private getTargetRest(gear: Gear): {x: number; y: number} {
    const slot = getGateSlotCoords(gear, this.state.layout);
    return {x: slot.x, y: slot.y};
  }

  retryPendingShiftInstant(drivetrainGear: Gear, clutchReady: boolean): void {
    this.cachedDrivetrainGear = drivetrainGear;
    this.cachedClutchReady = clutchReady;
    if (this.state.dragging && this.state.synchroBlockedReason !== 'none') {
      const retry = tryCompletePendingHGateShift(this.state, this.callbacks.getContext());
      if (retry.gearChange !== null) {
        this.applyMoveResult(retry);
      }
    }
  }

  syncState(
    dt: number,
    drivetrainGear: Gear,
    suggestedGear: Gear | null,
    clutchReady: boolean
  ): void {
    this.cachedDrivetrainGear = drivetrainGear;
    this.cachedSuggestedGear = suggestedGear;
    this.cachedClutchReady = clutchReady;

    if (this.state.dragging && this.state.synchroBlockedReason !== 'none') {
      const retry = tryCompletePendingHGateShift(this.state, this.callbacks.getContext());
      if (retry.gearChange !== null) {
        this.applyMoveResult(retry);
      }
    }

    if (!this.state.dragging && this.rafId === null) {
      stepHGateSpring(this.state, dt, drivetrainGear);
    }

    const slotKey = `${drivetrainGear}:${suggestedGear ?? 'x'}`;
    if (slotKey !== this.lastSlotStatesKey) {
      this.lastSlotStatesKey = slotKey;
      for (const [gearVal, g] of this.slotGroups.entries()) {
        g.classList.toggle('is-current', gearVal === drivetrainGear);
        g.classList.toggle(
          'is-suggested',
          suggestedGear !== null && gearVal === suggestedGear && gearVal !== drivetrainGear
        );
      }
    }

    this.renderKnobTransform();
  }

  private lastKnobRenderKey = '';
  private lastSlotStatesKey = '';

  private renderKnobTransform(): void {
    const blockedOrWall = this.state.synchroBlockedReason !== 'none' || this.state.wallBlocked;
    const rattleX = blockedOrWall ? Math.sin(this.state.rattlePhase) * 4.2 : 0;
    const rattleY = blockedOrWall ? Math.cos(this.state.rattlePhase * 1.3) * 2.0 : 0;

    const px = (normToSvgX(this.state.x) + rattleX).toFixed(1);
    const py = (normToSvgY(this.state.y) + rattleY).toFixed(1);

    const gearDisplay =
      this.state.engagedGear !== 0
        ? GEAR_LABELS[this.state.engagedGear]
        : Math.abs(this.state.y) <= H_GATE_NEUTRAL_HALF_Y
          ? 'N'
          : '·';

    const ringColor =
      this.state.synchroBlockedReason !== 'none'
        ? '#ef4444'
        : this.state.wallBlocked
          ? '#f59e0b'
          : this.state.engagedGear === -1
            ? '#f59e0b'
            : this.state.engagedGear !== 0
              ? '#10b981'
              : this.cachedClutchReady || this.assistActive
                ? '#38bdf8'
                : '#94a3b8';

    const renderKey = `${px}|${py}|${gearDisplay}|${ringColor}|${this.state.synchroBlockedReason}|${this.state.wallBlocked ? 1 : 0}|${this.state.engagedGear}|${this.cachedClutchReady ? 1 : 0}|${this.assistActive ? 1 : 0}|${this.cachedSuggestedGear ?? 'x'}`;
    if (renderKey === this.lastKnobRenderKey) return;
    this.lastKnobRenderKey = renderKey;

    this.stalkLine.setAttribute('x2', px);
    this.stalkLine.setAttribute('y2', py);
    this.knobGroup.setAttribute('transform', `translate(${px} ${py})`);
    this.knobGearText.textContent = gearDisplay;
    this.knobRing.setAttribute('stroke', ringColor);

    if (this.state.synchroBlockedReason === 'clutch') {
      this.statusBadge.textContent = 'CLUTCH!';
      this.statusBadge.dataset.tone = 'warn';
    } else if (this.state.synchroBlockedReason === 'direction') {
      this.statusBadge.textContent = 'LOCKOUT';
      this.statusBadge.dataset.tone = 'warn';
    } else if (this.state.synchroBlockedReason === 'overspeed') {
      this.statusBadge.textContent = 'OVER-REV';
      this.statusBadge.dataset.tone = 'warn';
    } else if (this.state.wallBlocked) {
      this.statusBadge.textContent = 'NO GATE';
      this.statusBadge.dataset.tone = 'warn';
    } else if (this.state.engagedGear !== 0) {
      this.statusBadge.textContent = `GEAR ${GEAR_LABELS[this.state.engagedGear]}`;
      this.statusBadge.dataset.tone = this.state.engagedGear === -1 ? 'rev' : 'gear';
    } else if (this.assistActive) {
      this.statusBadge.textContent = 'ASSIST';
      this.statusBadge.dataset.tone = 'ready';
    } else if (this.cachedClutchReady) {
      this.statusBadge.textContent = 'CLUTCH OK';
      this.statusBadge.dataset.tone = 'ready';
    } else if (this.cachedSuggestedGear !== null) {
      this.statusBadge.textContent = `→ ${GEAR_LABELS[this.cachedSuggestedGear]}`;
      this.statusBadge.dataset.tone = 'suggest';
    } else {
      this.statusBadge.textContent = 'N';
      this.statusBadge.dataset.tone = 'neutral';
    }
  }

  reset(gear: Gear = 0): void {
    this.state = createHGateShifterState(gear, this.layout);
    this.state.gestureMode = this.interactionMode;
    this.cachedDrivetrainGear = gear;
    this.svg.classList.remove('is-dragging');
    this.cachedSvgRect = null;
    this.lastKnobRenderKey = '';
    this.lastSlotStatesKey = '';
    this.renderKnobTransform();
  }

  refreshLayout(): void {
    this.cachedSvgRect = null;
    this.lastKnobRenderKey = '';
    this.renderKnobTransform();
  }

  dispose(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.svg.removeEventListener('pointerdown', this.handlePointerDown);
    this.svg.removeEventListener('pointermove', this.handlePointerMove);
    this.svg.removeEventListener('pointerup', this.handlePointerUp);
    this.svg.removeEventListener('pointercancel', this.handlePointerUp);
    this.svg.removeEventListener('lostpointercapture', this.handleLostPointerCapture);
  }
}

export interface SwipeShifterWidgetCallbacks {
  getContext: () => HGateContext;
  onGearChange: (gear: Gear) => void;
  onGrind: (reason: Exclude<SynchroBlockReason, 'none'>) => void;
  isHapticsEnabled: () => boolean;
  onRequestGateMode: () => void;
}

export class SwipeShifterWidget {
  readonly element: HTMLElement;
  private padEl: HTMLElement;
  private knobEl: HTMLElement;
  private knobGearEl: HTMLElement;
  private knobHintEl: HTMLElement;
  private upHintEl: HTMLElement;
  private downHintEl: HTMLElement;
  private upGearTextEl: HTMLElement | null = null;
  private downGearTextEl: HTMLElement | null = null;
  private statusBadge: HTMLElement;
  private neutralBtn: HTMLButtonElement;
  private reverseBtn: HTMLButtonElement;
  private state: SwipeShifterState;
  private callbacks: SwipeShifterWidgetCallbacks;
  private rafId: number | null = null;
  private lastRafMs = 0;
  private cachedDrivetrainGear: Gear = 0;
  private cachedSuggestedGear: Gear | null = null;
  private cachedClutchReady = false;
  private maxForwardGear: 5 | 6 | 7 = 6;
  private lastRenderKey = '';
  private cachedPadH = 0;
  private cachedKnobH = 0;
  private cachedSwipeConfigPadH = -1;
  private cachedSwipeConfig: SwipeShifterConfig = {...DEFAULT_SWIPE_SHIFTER_CONFIG};
  private resizeObserver: ResizeObserver | null = null;

  constructor(callbacks: SwipeShifterWidgetCallbacks) {
    this.callbacks = callbacks;
    this.state = createSwipeShifterState();

    this.element = document.createElement('div');
    this.element.className = 'cc-sshift-box';
    this.element.dataset.testid = 'touch-swipe-box';

    const head = document.createElement('div');
    head.className = 'cc-sshift-head';

    const title = document.createElement('span');
    title.className = 'cc-sshift-title';
    title.textContent = 'SHIFT';

    const headRight = document.createElement('div');
    headRight.className = 'cc-hgate-head-right';

    this.statusBadge = document.createElement('span');
    this.statusBadge.className = 'cc-hgate-box-status';
    this.statusBadge.dataset.tone = 'neutral';
    this.statusBadge.textContent = 'NEUTRAL';

    const gateBtn = document.createElement('button');
    gateBtn.type = 'button';
    gateBtn.className = 'cc-shifter-mode-pill';
    gateBtn.dataset.testid = 'touch-shifter-to-gate-btn';
    gateBtn.textContent = 'GATE';
    gateBtn.title = 'Switch to classic H-Gate pattern shifter';
    gateBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    gateBtn.addEventListener('click', () => callbacks.onRequestGateMode());

    headRight.append(this.statusBadge, gateBtn);
    head.append(title, headRight);

    const body = document.createElement('div');
    body.className = 'cc-sshift-body';

    this.padEl = document.createElement('div');
    this.padEl.className = 'cc-sshift-pad';
    this.padEl.dataset.testid = 'touch-swipe-shifter';
    this.padEl.setAttribute('role', 'slider');
    this.padEl.setAttribute(
      'aria-label',
      'Swipe up to shift up a gear, swipe down to shift down a gear'
    );

    const railEl = document.createElement('div');
    railEl.className = 'cc-sshift-rail';
    railEl.setAttribute('aria-hidden', 'true');

    this.upHintEl = document.createElement('div');
    this.upHintEl.className = 'cc-sshift-dir cc-sshift-dir-up';
    this.upHintEl.innerHTML = '<span>▲</span><strong data-ref="upGear">1</strong>';
    this.upGearTextEl = this.upHintEl.querySelector('[data-ref="upGear"]');

    this.knobEl = document.createElement('div');
    this.knobEl.className = 'cc-sshift-knob';
    this.knobEl.dataset.testid = 'touch-swipe-knob';
    this.knobGearEl = document.createElement('strong');
    this.knobGearEl.textContent = 'N';
    this.knobHintEl = document.createElement('small');
    this.knobHintEl.textContent = 'SWIPE';
    this.knobEl.append(this.knobGearEl, this.knobHintEl);

    this.downHintEl = document.createElement('div');
    this.downHintEl.className = 'cc-sshift-dir cc-sshift-dir-down';
    this.downHintEl.innerHTML = '<strong data-ref="downGear">R</strong><span>▼</span>';
    this.downGearTextEl = this.downHintEl.querySelector('[data-ref="downGear"]');

    this.padEl.append(railEl, this.upHintEl, this.knobEl, this.downHintEl);

    const nrCol = document.createElement('div');
    nrCol.className = 'cc-sshift-nr-col';

    this.neutralBtn = document.createElement('button');
    this.neutralBtn.type = 'button';
    this.neutralBtn.className = 'cc-sshift-nr-btn cc-sshift-btn-n';
    this.neutralBtn.dataset.testid = 'touch-gear-neutral';
    this.neutralBtn.setAttribute('aria-label', 'Shift to Neutral');
    this.neutralBtn.title = 'Neutral (N)';
    this.neutralBtn.innerHTML = '<strong>N</strong><small>NEUT</small>';
    this.neutralBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.neutralBtn.addEventListener('click', () => this.selectQuickGear(0));

    this.reverseBtn = document.createElement('button');
    this.reverseBtn.type = 'button';
    this.reverseBtn.className = 'cc-sshift-nr-btn cc-sshift-btn-r';
    this.reverseBtn.dataset.testid = 'touch-gear-reverse';
    this.reverseBtn.setAttribute('aria-label', 'Shift to Reverse');
    this.reverseBtn.title = 'Reverse (R) — requires clutch & < 5 km/h';
    this.reverseBtn.innerHTML = '<strong>R</strong><small>REV</small>';
    this.reverseBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.reverseBtn.addEventListener('click', () => this.selectQuickGear(-1));

    nrCol.append(this.neutralBtn, this.reverseBtn);
    body.append(this.padEl, nrCol);
    this.element.append(head, body);

    this.padEl.addEventListener('pointerdown', this.handlePointerDown);
    this.padEl.addEventListener('pointermove', this.handlePointerMove);
    this.padEl.addEventListener('pointerup', this.handlePointerUp);
    this.padEl.addEventListener('pointercancel', this.handlePointerUp);
    this.padEl.addEventListener('lostpointercapture', this.handleLostPointerCapture);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.cachedPadH = this.padEl.clientHeight;
        this.cachedKnobH = this.knobEl.clientHeight;
      });
      this.resizeObserver.observe(this.padEl);
    }

    this.renderVisual();
  }

  private getEffectiveSwipeConfig(): SwipeShifterConfig {
    const padH = this.cachedPadH;
    if (padH <= 0) return DEFAULT_SWIPE_SHIFTER_CONFIG;
    if (this.cachedSwipeConfigPadH !== padH) {
      this.cachedSwipeConfigPadH = padH;
      const minDistancePx = Math.max(16, Math.min(22, Math.round(padH * 0.2)));
      const flickMinDistancePx = Math.max(11, Math.min(14, Math.round(minDistancePx * 0.65)));
      this.cachedSwipeConfig.minDistancePx = minDistancePx;
      this.cachedSwipeConfig.flickMinDistancePx = flickMinDistancePx;
    }
    return this.cachedSwipeConfig;
  }

  private applySwipeOutcome(outcome: SwipeStepOutcome): void {
    if (outcome.outcome === 'shift' && outcome.targetGear !== undefined) {
      this.cachedDrivetrainGear = outcome.targetGear;
      this.vibrate(outcome.targetGear === 0 ? 8 : 16);
      this.callbacks.onGearChange(outcome.targetGear);
      this.ensureAnimationLoop();
    } else if (
      outcome.outcome === 'blocked' &&
      outcome.blockReason &&
      outcome.blockReason !== 'none'
    ) {
      this.vibrate([24, 16, 30]);
      this.callbacks.onGrind(outcome.blockReason);
      this.ensureAnimationLoop();
    } else if (outcome.outcome === 'rejected') {
      this.ensureAnimationLoop();
    }
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.callbacks.isHapticsEnabled()) return;
    try {
      navigator.vibrate?.(pattern);
    } catch {
      // ignore unsupported environments
    }
  }

  private selectQuickGear(targetGear: Gear): void {
    const ctx = this.callbacks.getContext();
    const res = evaluateQuickGearSelect(
      this.state,
      this.cachedDrivetrainGear,
      targetGear,
      ctx
    );
    if (res.allowed) {
      this.cachedDrivetrainGear = targetGear;
      this.vibrate(targetGear === 0 ? 8 : 16);
      this.callbacks.onGearChange(targetGear);
      this.ensureAnimationLoop();
    } else if (res.blockReason !== 'none') {
      this.vibrate([24, 16, 30]);
      this.callbacks.onGrind(res.blockReason);
      this.ensureAnimationLoop();
    }
    this.renderVisual();
  }

  private handlePointerDown = (ev: PointerEvent): void => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.preventDefault();
    ev.stopPropagation();
    if (this.cachedPadH <= 0) {
      this.cachedPadH = this.padEl.clientHeight;
      this.cachedKnobH = this.knobEl.clientHeight;
    }
    try {
      this.padEl.setPointerCapture(ev.pointerId);
    } catch {
      // ignore synthetic events without active pointerId
    }
    startSwipeGesture(
      this.state,
      ev.pointerId,
      ev.clientX,
      ev.clientY,
      performance.now()
    );
    this.padEl.classList.add('is-touching');
    this.renderVisual();
  };

  private handlePointerMove = (ev: PointerEvent): void => {
    if (this.state.activePointerId === null || ev.pointerId !== this.state.activePointerId) {
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    const ctx = this.callbacks.getContext();
    const outcome = updateSwipeGesture(
      this.state,
      ev.pointerId,
      ev.clientX,
      ev.clientY,
      performance.now(),
      this.cachedDrivetrainGear,
      ctx,
      this.getEffectiveSwipeConfig()
    );

    this.applySwipeOutcome(outcome);
    this.renderVisual();
  };

  private handlePointerUp = (ev: PointerEvent): void => {
    if (this.state.activePointerId === null || ev.pointerId !== this.state.activePointerId) {
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    try {
      if (this.padEl.hasPointerCapture(ev.pointerId)) {
        this.padEl.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // ignore
    }
    const outcome = endSwipeGesture(this.state, ev.pointerId, {
      x: ev.clientX,
      y: ev.clientY,
      nowMs: performance.now(),
      currentGear: this.cachedDrivetrainGear,
      ctx: this.callbacks.getContext(),
      config: this.getEffectiveSwipeConfig(),
    });
    this.applySwipeOutcome(outcome);
    this.padEl.classList.remove('is-touching');
    this.ensureAnimationLoop();
    this.renderVisual();
  };

  private handleLostPointerCapture = (ev: PointerEvent): void => {
    if (this.state.activePointerId === null || ev.pointerId !== this.state.activePointerId) {
      return;
    }
    endSwipeGesture(this.state, ev.pointerId);
    this.padEl.classList.remove('is-touching');
    this.ensureAnimationLoop();
    this.renderVisual();
  };

  private ensureAnimationLoop(): void {
    if (this.rafId !== null) return;
    this.lastRafMs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastRafMs) / 1000));
      this.lastRafMs = now;
      stepSwipeShifterSpring(this.state, dt);
      this.renderVisual();
      if (
        this.state.activePointerId !== null ||
        Math.abs(this.state.throwOffsetY) > 0.005 ||
        this.state.feedbackTimerSec > 0
      ) {
        this.rafId = window.requestAnimationFrame(tick);
        return;
      }
      this.rafId = null;
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  syncState(
    dt: number,
    drivetrainGear: Gear,
    suggestedGear: Gear | null,
    clutchReady: boolean
  ): void {
    this.cachedDrivetrainGear = drivetrainGear;
    this.cachedSuggestedGear = suggestedGear;
    this.cachedClutchReady = clutchReady;

    if (this.state.activePointerId !== null && this.state.pendingClutchRetryDir !== null) {
      const retry = tryCompletePendingSwipeShift(
        this.state,
        performance.now(),
        drivetrainGear,
        this.callbacks.getContext(),
        this.getEffectiveSwipeConfig()
      );
      if (retry.outcome === 'shift') {
        this.applySwipeOutcome(retry);
      }
    }

    if (this.rafId === null) {
      stepSwipeShifterSpring(this.state, dt);
    }
    this.renderVisual();
  }

  setMaxForwardGear(max: 5 | 6 | 7): void {
    if (this.maxForwardGear === max) return;
    this.maxForwardGear = max;
    this.lastRenderKey = '';
    this.renderVisual();
  }

  isDragging(): boolean {
    return this.state.activePointerId !== null;
  }

  private renderVisual(): void {
    const gear = this.cachedDrivetrainGear;
    const gearStr = GEAR_LABELS[gear] ?? 'N';
    const labels = getSwipeStepLabels(gear, this.maxForwardGear);

    const rattleX =
      this.state.synchroBlockedReason !== 'none' && this.state.rattlePhase > 0
        ? Math.sin(this.state.rattlePhase) * 4.5
        : 0;
    const padH = this.cachedPadH;
    const knobH = this.cachedKnobH;
    const maxTravelPx =
      padH > 0 && knobH > 0 ? Math.max(15, Math.min(25, (padH - knobH) * 0.46)) : 22;
    const tyPx = this.state.throwOffsetY * maxTravelPx;
    const xStr = rattleX.toFixed(1);
    const yStr = tyPx.toFixed(1);

    const pullDir =
      this.state.throwOffsetY < -0.18
        ? 'up'
        : this.state.throwOffsetY > 0.18
          ? 'down'
          : 'none';

    const knobHintText =
      this.state.synchroBlockedReason === 'clutch'
        ? 'CLUTCH'
        : this.state.synchroBlockedReason === 'direction'
          ? 'SLOW <5'
          : this.state.synchroBlockedReason === 'overspeed'
            ? 'OVER-REV'
            : this.state.triggeredThisGesture
              ? 'LATCHED'
              : 'SWIPE';

    const suggestUp =
      this.cachedSuggestedGear !== null && this.cachedSuggestedGear > gear;
    const suggestDown =
      this.cachedSuggestedGear !== null && this.cachedSuggestedGear < gear;

    const tone =
      this.state.synchroBlockedReason !== 'none'
        ? 'warn'
        : gear === -1
          ? 'rev'
          : gear !== 0
            ? 'gear'
            : this.cachedClutchReady
              ? 'ready'
              : this.cachedSuggestedGear !== null
                ? 'suggest'
                : 'neutral';

    const key = `${xStr}|${yStr}|${gearStr}|${this.maxForwardGear}|${labels.upLabel ?? 'x'}|${labels.downLabel ?? 'x'}|${this.state.feedbackTone}|${this.state.synchroBlockedReason}|${tone}|${pullDir}|${knobHintText}|${suggestUp ? 1 : 0}|${suggestDown ? 1 : 0}|${this.cachedSuggestedGear ?? 'x'}|${this.cachedClutchReady ? 1 : 0}`;
    if (key === this.lastRenderKey) return;
    this.lastRenderKey = key;

    this.knobEl.style.transform = `translate3d(${xStr}px, ${yStr}px, 0)`;
    this.knobGearEl.textContent = gearStr;
    this.knobHintEl.textContent = knobHintText;
    this.padEl.dataset.tone = tone;
    this.padEl.dataset.flash = this.state.feedbackTone;
    this.padEl.dataset.pull = pullDir;
    this.padEl.setAttribute('aria-valuenow', String(gear));
    this.padEl.setAttribute('aria-valuetext', `Gear ${gearStr}`);

    if (this.upGearTextEl) this.upGearTextEl.textContent = labels.upLabel ?? 'MAX';
    if (this.downGearTextEl) this.downGearTextEl.textContent = labels.downLabel ?? 'MIN';
    this.upHintEl.classList.toggle('is-disabled', labels.upGear === null);
    this.upHintEl.classList.toggle('is-suggested', suggestUp);
    this.upHintEl.classList.toggle('is-pulled', pullDir === 'up' && labels.upGear !== null);
    this.downHintEl.classList.toggle('is-disabled', labels.downGear === null);
    this.downHintEl.classList.toggle('is-suggested', suggestDown);
    this.downHintEl.classList.toggle('is-pulled', pullDir === 'down' && labels.downGear !== null);

    this.neutralBtn.classList.toggle('is-active', gear === 0);
    this.neutralBtn.setAttribute('aria-pressed', gear === 0 ? 'true' : 'false');
    this.reverseBtn.classList.toggle('is-active', gear === -1);
    this.reverseBtn.setAttribute('aria-pressed', gear === -1 ? 'true' : 'false');

    if (this.state.synchroBlockedReason === 'clutch') {
      this.statusBadge.textContent = 'HOLD CLUTCH!';
      this.statusBadge.dataset.tone = 'warn';
    } else if (this.state.synchroBlockedReason === 'direction') {
      this.statusBadge.textContent = 'REV LOCKOUT';
      this.statusBadge.dataset.tone = 'warn';
    } else if (this.state.synchroBlockedReason === 'overspeed') {
      this.statusBadge.textContent = 'OVER-REV!';
      this.statusBadge.dataset.tone = 'warn';
    } else if (gear !== 0) {
      this.statusBadge.textContent = `IN GEAR ${gearStr}`;
      this.statusBadge.dataset.tone = gear === -1 ? 'rev' : 'gear';
    } else if (this.cachedClutchReady) {
      this.statusBadge.textContent = 'CLUTCH READY';
      this.statusBadge.dataset.tone = 'ready';
    } else if (this.cachedSuggestedGear !== null) {
      this.statusBadge.textContent = `SHIFT → ${GEAR_LABELS[this.cachedSuggestedGear]}`;
      this.statusBadge.dataset.tone = 'suggest';
    } else {
      this.statusBadge.textContent = 'NEUTRAL';
      this.statusBadge.dataset.tone = 'neutral';
    }
  }

  reset(gear: Gear = 0): void {
    this.state = createSwipeShifterState();
    this.cachedDrivetrainGear = gear;
    this.lastRenderKey = '';
    this.padEl.classList.remove('is-touching');
    this.renderVisual();
  }

  refreshLayout(): void {
    const padH = this.padEl.clientHeight;
    const knobH = this.knobEl.clientHeight;
    if (padH > 0) this.cachedPadH = padH;
    if (knobH > 0) this.cachedKnobH = knobH;
    this.lastRenderKey = '';
    this.renderVisual();
  }

  dispose(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.padEl.removeEventListener('pointerdown', this.handlePointerDown);
    this.padEl.removeEventListener('pointermove', this.handlePointerMove);
    this.padEl.removeEventListener('pointerup', this.handlePointerUp);
    this.padEl.removeEventListener('pointercancel', this.handlePointerUp);
    this.padEl.removeEventListener('lostpointercapture', this.handleLostPointerCapture);
  }
}

function pulseTouchHaptic(enabled?: () => boolean, ms = 10): void {
  try {
    if (enabled?.() && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore unsupported vibration errors
  }
}

export interface TouchPedalOptions {
  kind: 'clutch' | 'brake' | 'throttle';
  label: string;
  showBiteZone?: boolean;
  onChange: (value: number | null) => void;
  isHapticsEnabled?: () => boolean;
}

export class TouchPedalControl {
  readonly element: HTMLElement;
  private trackEl: HTMLElement;
  private fillEl: HTMLElement;
  private padEl: HTMLElement;
  private pctEl: HTMLElement;
  private activePointerId: number | null = null;
  private locked = false;
  private lockBtn: HTMLButtonElement | null = null;
  private kind: 'clutch' | 'brake' | 'throttle';
  private onChange: (value: number | null) => void;
  private isHapticsEnabled?: () => boolean;
  private lastRenderedPct = -1;
  private lastRenderedState = '';
  private lastTravelMax = -1;
  private cachedTrackRect: DOMRect | null = null;
  private cachedTrackH = 122;
  private cachedPadH = 54;
  private resizeObserver: ResizeObserver | null = null;

  private padHintEl: HTMLElement;
  private assistMode = false;

  constructor(opts: TouchPedalOptions) {
    this.kind = opts.kind;
    this.onChange = opts.onChange;
    this.isHapticsEnabled = opts.isHapticsEnabled;

    this.element = document.createElement('div');
    this.element.className = `cc-tpedal cc-tpedal-${opts.kind}`;
    this.element.dataset.testid = `touch-pedal-${opts.kind}`;

    this.pctEl = document.createElement('span');
    this.pctEl.className = 'cc-tpedal-pct';
    this.pctEl.textContent = '0%';

    this.trackEl = document.createElement('div');
    this.trackEl.className = 'cc-tpedal-track';
    this.trackEl.setAttribute('role', 'slider');
    this.trackEl.setAttribute('aria-label', `${opts.label} pedal`);
    this.trackEl.setAttribute('aria-valuemin', '0');
    this.trackEl.setAttribute('aria-valuemax', '100');
    this.trackEl.setAttribute('aria-valuenow', '0');

    if (opts.showBiteZone) {
      const biteBand = document.createElement('div');
      biteBand.className = 'cc-tpedal-bite-band';
      biteBand.title = 'Clutch Bite Zone (28%–68%)';
      this.trackEl.appendChild(biteBand);
    }

    this.fillEl = document.createElement('div');
    this.fillEl.className = 'cc-tpedal-fill';
    this.fillEl.style.transform = formatScaleYRatio(0);

    this.padEl = document.createElement('div');
    this.padEl.className = 'cc-tpedal-pad';
    const padLabelSpan = document.createElement('span');
    padLabelSpan.textContent = opts.label;
    this.padHintEl = document.createElement('small');
    this.padHintEl.textContent = 'SLIDE';
    this.padEl.append(padLabelSpan, this.padHintEl);

    this.trackEl.append(this.fillEl, this.padEl);

    const footer = document.createElement('div');
    footer.className = 'cc-tpedal-foot';
    const lbl = document.createElement('span');
    lbl.className = 'cc-tpedal-label';
    lbl.textContent = opts.label;
    footer.appendChild(lbl);

    if (opts.kind === 'clutch') {
      this.lockBtn = document.createElement('button');
      this.lockBtn.type = 'button';
      this.lockBtn.className = 'cc-tpedal-lock';
      this.lockBtn.dataset.testid = 'touch-clutch-lock';
      this.lockBtn.textContent = 'LOCK';
      this.lockBtn.setAttribute('aria-pressed', 'false');
      this.lockBtn.title = 'Latch clutch at floor for one-handed shifting';
      this.lockBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      this.lockBtn.addEventListener('click', () => {
        this.locked = !this.locked;
        pulseTouchHaptic(this.isHapticsEnabled, 12);
        this.lockBtn?.classList.toggle('is-active', this.locked);
        this.lockBtn?.setAttribute('aria-pressed', this.locked ? 'true' : 'false');
        this.onChange(this.locked ? 1.0 : null);
        this.updateVisual(this.locked ? 1.0 : 0);
      });
      footer.appendChild(this.lockBtn);
    }

    this.element.append(this.pctEl, this.trackEl, footer);

    this.trackEl.addEventListener('pointerdown', this.handlePointerDown);
    this.trackEl.addEventListener('pointermove', this.handlePointerMove);
    this.trackEl.addEventListener('pointerup', this.handlePointerUp);
    this.trackEl.addEventListener('pointercancel', this.handlePointerUp);
    this.trackEl.addEventListener('lostpointercapture', this.handleLostPointerCapture);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        const trackH = this.trackEl.clientHeight;
        const padH = this.padEl.clientHeight;
        if (trackH > 0) this.cachedTrackH = trackH;
        if (padH > 0) this.cachedPadH = padH;
      });
      this.resizeObserver.observe(this.trackEl);
    }
  }

  private computeValueFromY(clientY: number): number {
    const rect = this.cachedTrackRect ?? this.trackEl.getBoundingClientRect();
    return computeTouchPedalValueFromClientY(clientY, rect.top, rect.height);
  }

  private handlePointerDown = (ev: PointerEvent): void => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.preventDefault();
    ev.stopPropagation();
    this.activePointerId = ev.pointerId;
    this.cachedTrackRect = this.trackEl.getBoundingClientRect();
    if (this.cachedTrackRect.height > 0) {
      this.cachedTrackH = this.cachedTrackRect.height;
    }
    const padH = this.padEl.clientHeight;
    if (padH > 0) this.cachedPadH = padH;

    try {
      this.trackEl.setPointerCapture(ev.pointerId);
    } catch {
      // ignore
    }
    this.trackEl.classList.add('is-pressed');
    this.locked = false;
    this.lockBtn?.classList.remove('is-active');
    this.lockBtn?.setAttribute('aria-pressed', 'false');
    pulseTouchHaptic(this.isHapticsEnabled, 8);
    const val = this.computeValueFromY(ev.clientY);
    this.onChange(val);
    this.updateVisual(val);
  };

  private handlePointerMove = (ev: PointerEvent): void => {
    if (this.activePointerId === null || ev.pointerId !== this.activePointerId) return;
    ev.preventDefault();
    const val = this.computeValueFromY(ev.clientY);
    this.onChange(val);
    this.updateVisual(val);
  };

  private handlePointerUp = (ev: PointerEvent): void => {
    if (this.activePointerId === null || ev.pointerId !== this.activePointerId) return;
    ev.preventDefault();
    this.activePointerId = null;
    this.cachedTrackRect = null;
    this.trackEl.classList.remove('is-pressed');
    try {
      if (this.trackEl.hasPointerCapture(ev.pointerId)) {
        this.trackEl.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // ignore
    }
    this.onChange(null);
  };

  private handleLostPointerCapture = (ev: PointerEvent): void => {
    if (this.activePointerId === null || ev.pointerId !== this.activePointerId) return;
    this.activePointerId = null;
    this.cachedTrackRect = null;
    this.trackEl.classList.remove('is-pressed');
    this.onChange(null);
  };

  updateVisual(value: number): void {
    const clamped = Math.max(0, Math.min(1, value));
    const pct = Math.round(clamped * 100);
    const nextState =
      this.kind === 'clutch'
        ? clamped >= 0.65
          ? 'full'
          : clamped >= 0.24
            ? 'bite'
            : 'idle'
        : clamped > 0.08
          ? 'active'
          : 'idle';

    const maxTravel = Math.max(0, this.cachedTrackH - this.cachedPadH - 12);
    if (pct !== this.lastRenderedPct || maxTravel !== this.lastTravelMax) {
      this.lastRenderedPct = pct;
      this.lastTravelMax = maxTravel;
      this.pctEl.textContent = `${pct}%`;
      this.trackEl.setAttribute('aria-valuenow', String(pct));
      this.fillEl.style.transform = formatScaleYRatio(pct / 100);
      const travelPx = computeTouchPedalTravelPx(this.cachedTrackH, this.cachedPadH, clamped);
      this.padEl.style.transform = `translate3d(0, ${travelPx.toFixed(1)}px, 0)`;
    }
    if (nextState !== this.lastRenderedState) {
      this.lastRenderedState = nextState;
      this.element.dataset.state = nextState;
    }
    if (this.locked && clamped < 0.05) {
      this.locked = false;
      this.lockBtn?.classList.remove('is-active');
      this.lockBtn?.setAttribute('aria-pressed', 'false');
    }
  }

  setAssistMode(enabled: boolean): void {
    if (this.kind !== 'clutch' || this.assistMode === enabled) return;
    this.assistMode = enabled;
    this.element.dataset.assist = enabled ? '1' : '0';
    this.padHintEl.textContent = enabled ? 'AUTO' : 'SLIDE';
  }

  reset(): void {
    this.activePointerId = null;
    this.cachedTrackRect = null;
    this.locked = false;
    this.trackEl.classList.remove('is-pressed');
    this.lockBtn?.classList.remove('is-active');
    this.lockBtn?.setAttribute('aria-pressed', 'false');
    this.lastRenderedPct = -1;
    this.lastRenderedState = '';
    this.updateVisual(0);
  }

  refreshLayout(): void {
    this.cachedTrackRect = null;
    const trackH = this.trackEl.clientHeight;
    const padH = this.padEl.clientHeight;
    if (trackH > 0) this.cachedTrackH = trackH;
    if (padH > 0) this.cachedPadH = padH;
    this.lastTravelMax = -1;
  }

  dispose(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.trackEl.removeEventListener('pointerdown', this.handlePointerDown);
    this.trackEl.removeEventListener('pointermove', this.handlePointerMove);
    this.trackEl.removeEventListener('pointerup', this.handlePointerUp);
    this.trackEl.removeEventListener('pointercancel', this.handlePointerUp);
    this.trackEl.removeEventListener('lostpointercapture', this.handleLostPointerCapture);
  }
}

export class TouchSteeringWheel {
  readonly element: HTMLElement;
  private wheelHitEl: HTMLElement;
  private wheelRotor: SVGSVGElement;
  private btnPairEl: HTMLElement;
  private leftBtn: HTMLButtonElement;
  private rightBtn: HTMLButtonElement;
  private angleBadge: HTMLElement;
  private hintEl: HTMLElement;
  private mode: TouchSteeringMode = 'wheel';
  private activePointerId: number | null = null;
  private leftPointers = new Set<number>();
  private rightPointers = new Set<number>();
  private startX = 0;
  private startSteer = 0;
  private currentSteer = 0;
  private sensitivity = 1.0;
  private cachedWheelDiameter = 118;
  private lastRenderedDeg = Number.NaN;
  private lastDir = 'center';
  private resizeObserver: ResizeObserver | null = null;
  private onChange: (steer: number | null) => void;
  private isHapticsEnabled?: () => boolean;

  constructor(
    onChange: (steer: number | null) => void,
    isHapticsEnabled?: () => boolean
  ) {
    this.onChange = onChange;
    this.isHapticsEnabled = isHapticsEnabled;

    this.element = document.createElement('div');
    this.element.className = 'cc-twheel-wrap';
    this.element.dataset.testid = 'touch-steering-wheel';
    this.element.dataset.mode = 'wheel';
    this.element.dataset.dir = 'center';

    this.angleBadge = document.createElement('span');
    this.angleBadge.className = 'cc-twheel-angle';
    this.angleBadge.textContent = '0°';

    this.wheelHitEl = document.createElement('div');
    this.wheelHitEl.className = 'cc-twheel-hit';

    this.wheelRotor = document.createElementNS(SVG_NS, 'svg');
    this.wheelRotor.setAttribute('viewBox', '0 0 120 120');
    this.wheelRotor.setAttribute('class', 'cc-twheel-svg');
    this.wheelRotor.setAttribute('aria-label', 'Touch steering wheel — drag left or right');
    this.wheelRotor.innerHTML = `
      <defs>
        <linearGradient id="cc-wheel-metal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#64748b"/>
          <stop offset="50%" stop-color="#334155"/>
          <stop offset="100%" stop-color="#1e293b"/>
        </linearGradient>
        <linearGradient id="cc-wheel-rim" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#1e293b"/>
          <stop offset="50%" stop-color="#0b111c"/>
          <stop offset="100%" stop-color="#070b13"/>
        </linearGradient>
      </defs>
      <path d="M16 42 L27 40 L29 79 L16 77 Z" fill="#334155" stroke="#64748b" stroke-width="1"/>
      <path d="M104 42 L93 40 L91 79 L104 77 Z" fill="#334155" stroke="#64748b" stroke-width="1"/>
      <circle cx="60" cy="60" r="54" fill="rgba(4,7,14,0.72)" stroke="#1e293b" stroke-width="1.5"/>
      <circle cx="60" cy="60" r="47.5" fill="none" stroke="url(#cc-wheel-rim)" stroke-width="11.5"/>
      <circle cx="60" cy="60" r="47.5" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="11.5" stroke-dasharray="38 300" stroke-dashoffset="-11"/>
      <circle cx="60" cy="60" r="42.5" fill="none" stroke="rgba(56,189,248,0.18)" stroke-width="1"/>
      <path d="M14 48 C10 56 10 64 14 72" fill="none" stroke="#475569" stroke-width="4" stroke-linecap="round"/>
      <path d="M106 48 C110 56 110 64 106 72" fill="none" stroke="#475569" stroke-width="4" stroke-linecap="round"/>
      <rect x="56.5" y="6.5" width="7" height="11.5" rx="2" fill="#38bdf8"/>
      <path d="M17 59 H44 M76 59 H103 M60 76 V103" stroke="#1e293b" stroke-width="12" stroke-linecap="round"/>
      <path d="M18 59 H44 M76 59 H102 M60 76 V102" stroke="url(#cc-wheel-metal)" stroke-width="7.5" stroke-linecap="round"/>
      <circle cx="60" cy="60" r="16.5" fill="#090f1b" stroke="#64748b" stroke-width="2"/>
      <circle cx="60" cy="60" r="12" fill="none" stroke="rgba(56,189,248,0.35)" stroke-width="1"/>
      <circle cx="60" cy="60" r="5.5" fill="#38bdf8"/>
    `;
    this.wheelHitEl.appendChild(this.wheelRotor);

    this.btnPairEl = document.createElement('div');
    this.btnPairEl.className = 'cc-twheel-buttons';
    this.btnPairEl.dataset.testid = 'touch-steer-buttons';
    this.btnPairEl.hidden = true;

    this.leftBtn = document.createElement('button');
    this.leftBtn.type = 'button';
    this.leftBtn.className = 'cc-twheel-pad-btn cc-twheel-pad-left';
    this.leftBtn.dataset.testid = 'touch-steer-left';
    this.leftBtn.setAttribute('aria-label', 'Steer Left');
    this.leftBtn.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg><span>LEFT</span>`;

    this.rightBtn = document.createElement('button');
    this.rightBtn.type = 'button';
    this.rightBtn.className = 'cc-twheel-pad-btn cc-twheel-pad-right';
    this.rightBtn.dataset.testid = 'touch-steer-right';
    this.rightBtn.setAttribute('aria-label', 'Steer Right');
    this.rightBtn.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg><span>RIGHT</span>`;

    this.btnPairEl.append(this.leftBtn, this.rightBtn);

    this.hintEl = document.createElement('span');
    this.hintEl.className = 'cc-twheel-label';
    this.hintEl.textContent = 'STEER';

    this.element.append(this.angleBadge, this.wheelHitEl, this.btnPairEl, this.hintEl);

    this.wheelHitEl.addEventListener('pointerdown', this.handlePointerDown);
    this.wheelHitEl.addEventListener('pointermove', this.handlePointerMove);
    this.wheelHitEl.addEventListener('pointerup', this.handlePointerUp);
    this.wheelHitEl.addEventListener('pointercancel', this.handlePointerUp);
    this.wheelHitEl.addEventListener('lostpointercapture', this.handleLostPointerCapture);

    this.leftBtn.addEventListener('pointerdown', this.handleLeftBtnDown);
    this.leftBtn.addEventListener('pointerup', this.handleLeftBtnUp);
    this.leftBtn.addEventListener('pointercancel', this.handleLeftBtnUp);
    this.leftBtn.addEventListener('lostpointercapture', this.handleLeftBtnUp);

    this.rightBtn.addEventListener('pointerdown', this.handleRightBtnDown);
    this.rightBtn.addEventListener('pointerup', this.handleRightBtnUp);
    this.rightBtn.addEventListener('pointercancel', this.handleRightBtnUp);
    this.rightBtn.addEventListener('lostpointercapture', this.handleRightBtnUp);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        const w = this.wheelRotor.clientWidth || this.wheelHitEl.clientWidth;
        if (w > 0) this.cachedWheelDiameter = w;
      });
      this.resizeObserver.observe(this.wheelHitEl);
    }
  }

  setMode(mode: TouchSteeringMode): void {
    const resolved: TouchSteeringMode = mode === 'buttons' ? 'buttons' : 'wheel';
    if (this.mode !== resolved) {
      this.reset();
      this.onChange(null);
    }
    this.mode = resolved;
    this.element.dataset.mode = resolved;
    this.wheelHitEl.hidden = resolved === 'buttons';
    this.btnPairEl.hidden = resolved !== 'buttons';
    this.hintEl.textContent = resolved === 'buttons' ? 'STEER PADS' : 'STEER';
  }

  private emitButtonSteer(): void {
    const leftHeld = this.leftPointers.size > 0;
    const rightHeld = this.rightPointers.size > 0;
    this.leftBtn.classList.toggle('is-pressed', leftHeld);
    this.rightBtn.classList.toggle('is-pressed', rightHeld);
    const val = computeSteerFromButtonPair(leftHeld, rightHeld);
    this.onChange(val);
    if (val !== null) {
      this.updateVisual(val);
    }
  }

  private handleLeftBtnDown = (ev: PointerEvent): void => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.preventDefault();
    ev.stopPropagation();
    this.leftPointers.add(ev.pointerId);
    try {
      this.leftBtn.setPointerCapture(ev.pointerId);
    } catch {
      // ignore
    }
    pulseTouchHaptic(this.isHapticsEnabled, 9);
    this.emitButtonSteer();
  };

  private handleLeftBtnUp = (ev: PointerEvent): void => {
    if (!this.leftPointers.has(ev.pointerId)) return;
    this.leftPointers.delete(ev.pointerId);
    try {
      if (this.leftBtn.hasPointerCapture(ev.pointerId)) {
        this.leftBtn.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // ignore
    }
    this.emitButtonSteer();
  };

  private handleRightBtnDown = (ev: PointerEvent): void => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.preventDefault();
    ev.stopPropagation();
    this.rightPointers.add(ev.pointerId);
    try {
      this.rightBtn.setPointerCapture(ev.pointerId);
    } catch {
      // ignore
    }
    pulseTouchHaptic(this.isHapticsEnabled, 9);
    this.emitButtonSteer();
  };

  private handleRightBtnUp = (ev: PointerEvent): void => {
    if (!this.rightPointers.has(ev.pointerId)) return;
    this.rightPointers.delete(ev.pointerId);
    try {
      if (this.rightBtn.hasPointerCapture(ev.pointerId)) {
        this.rightBtn.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // ignore
    }
    this.emitButtonSteer();
  };

  private handlePointerDown = (ev: PointerEvent): void => {
    if (this.mode === 'buttons') return;
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.preventDefault();
    ev.stopPropagation();
    this.activePointerId = ev.pointerId;
    this.startX = ev.clientX;
    this.startSteer = this.currentSteer;
    if (this.cachedWheelDiameter <= 0) {
      const w = this.wheelRotor.getBoundingClientRect().width;
      if (w > 0) this.cachedWheelDiameter = w;
    }
    try {
      this.wheelHitEl.setPointerCapture(ev.pointerId);
    } catch {
      // ignore
    }
    pulseTouchHaptic(this.isHapticsEnabled, 7);
    this.element.classList.add('is-grabbed');
  };

  setSensitivity(sensitivity: number): void {
    this.sensitivity = Number.isFinite(sensitivity)
      ? Math.max(0.5, Math.min(2.0, sensitivity))
      : 1.0;
  }

  private handlePointerMove = (ev: PointerEvent): void => {
    if (this.activePointerId === null || ev.pointerId !== this.activePointerId) return;
    ev.preventDefault();
    const dx = ev.clientX - this.startX;
    const pxForFullLock = computeTouchWheelLockPx(this.cachedWheelDiameter, this.sensitivity);
    const next = Math.max(-1, Math.min(1, this.startSteer + dx / pxForFullLock));
    this.currentSteer = next;
    this.onChange(next);
    this.updateVisual(next);
  };

  private handlePointerUp = (ev: PointerEvent): void => {
    if (this.activePointerId === null || ev.pointerId !== this.activePointerId) return;
    ev.preventDefault();
    this.activePointerId = null;
    try {
      if (this.wheelHitEl.hasPointerCapture(ev.pointerId)) {
        this.wheelHitEl.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // ignore
    }
    this.element.classList.remove('is-grabbed');
    this.currentSteer = 0;
    this.onChange(null);
  };

  private handleLostPointerCapture = (ev: PointerEvent): void => {
    if (this.activePointerId === null || ev.pointerId !== this.activePointerId) return;
    this.activePointerId = null;
    this.element.classList.remove('is-grabbed');
    this.currentSteer = 0;
    this.onChange(null);
  };

  updateVisual(steer: number): void {
    this.currentSteer = steer;
    const deg = Math.round(steer * 420);
    const nextDir = steer < -0.05 ? 'left' : steer > 0.05 ? 'right' : 'center';
    if (nextDir !== this.lastDir) {
      this.lastDir = nextDir;
      this.element.dataset.dir = nextDir;
      this.leftBtn.classList.toggle('is-active', nextDir === 'left');
      this.rightBtn.classList.toggle('is-active', nextDir === 'right');
    }
    if (deg === this.lastRenderedDeg) return;
    this.lastRenderedDeg = deg;
    this.wheelRotor.style.transform = `rotate(${deg}deg) translateZ(0)`;
    this.angleBadge.textContent =
      Math.abs(deg) < 4 ? '0°' : deg < 0 ? `L ${Math.abs(deg)}°` : `R ${deg}°`;
  }

  reset(): void {
    this.activePointerId = null;
    this.leftPointers.clear();
    this.rightPointers.clear();
    this.leftBtn.classList.remove('is-pressed', 'is-active');
    this.rightBtn.classList.remove('is-pressed', 'is-active');
    this.currentSteer = 0;
    this.lastRenderedDeg = Number.NaN;
    this.lastDir = 'center';
    this.element.dataset.dir = 'center';
    this.element.classList.remove('is-grabbed');
    this.updateVisual(0);
  }

  refreshLayout(): void {
    const w = this.wheelRotor.clientWidth || this.wheelHitEl.clientWidth;
    if (w > 0) this.cachedWheelDiameter = w;
  }

  dispose(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.wheelHitEl.removeEventListener('pointerdown', this.handlePointerDown);
    this.wheelHitEl.removeEventListener('pointermove', this.handlePointerMove);
    this.wheelHitEl.removeEventListener('pointerup', this.handlePointerUp);
    this.wheelHitEl.removeEventListener('pointercancel', this.handlePointerUp);
    this.wheelHitEl.removeEventListener('lostpointercapture', this.handleLostPointerCapture);
    this.leftBtn.removeEventListener('pointerdown', this.handleLeftBtnDown);
    this.leftBtn.removeEventListener('pointerup', this.handleLeftBtnUp);
    this.leftBtn.removeEventListener('pointercancel', this.handleLeftBtnUp);
    this.leftBtn.removeEventListener('lostpointercapture', this.handleLeftBtnUp);
    this.rightBtn.removeEventListener('pointerdown', this.handleRightBtnDown);
    this.rightBtn.removeEventListener('pointerup', this.handleRightBtnUp);
    this.rightBtn.removeEventListener('pointercancel', this.handleRightBtnUp);
    this.rightBtn.removeEventListener('lostpointercapture', this.handleRightBtnUp);
  }
}

export interface TouchDriverCockpitCallbacks {
  getShifterContext: () => HGateContext;
  onGearChange: (gear: Gear) => void;
  onGrind: (reason: Exclude<SynchroBlockReason, 'none'>) => void;
  onTouchSteer: (steer: number | null) => void;
  onTouchClutch: (val: number | null) => void;
  onTouchBrake: (val: number | null) => void;
  onTouchThrottle: (val: number | null) => void;
  onIgnition: () => void;
  onHandbrakeToggle: () => void;
  onHorn: () => void;
  onClutchAssistToggle?: () => void;
  onShifterModeChange?: (mode: TouchShifterMode) => void;
  isHapticsEnabled: () => boolean;
}

export class TouchDriverCockpit {
  readonly element: HTMLElement;
  readonly shifter: HGateShifterWidget;
  private callbacks: TouchDriverCockpitCallbacks;
  private shifterDeckEl: HTMLElement;
  private shifterMode: TouchShifterMode = 'gate';
  private wheel: TouchSteeringWheel;
  private clutchPedal: TouchPedalControl;
  private brakePedal: TouchPedalControl;
  private throttlePedal: TouchPedalControl;
  private ignBtn: HTMLButtonElement;
  private ignLabelEl!: HTMLElement;
  private parkBtn: HTMLButtonElement;
  private parkLabelEl!: HTMLElement;
  private assistBtn: HTMLButtonElement | null = null;
  private assistLabelEl: HTMLElement | null = null;
  private centerGearEl: HTMLElement;
  private centerSpeedEl: HTMLElement;
  private centerClutchEl: HTMLElement;
  private centerRpmBarEl: HTMLElement;
  private centerBadgeEl: HTMLElement;
  private centerShiftWrapEl: HTMLElement;
  private centerShiftLeds: HTMLElement[];
  private centerShiftLabelEl: HTMLElement;
  private lastIgnKey = '';
  private lastParkKey = '';
  private lastCenterGear = '';
  private lastCenterSpeed = -1;
  private lastCenterClutch = -1;
  private lastRpmPctStr = '';
  private lastPhilosophy = '';
  private lastPhilosophyCarId: string | null = null;
  private lastShiftKey = '';

  constructor(callbacks: TouchDriverCockpitCallbacks, initialCar: CarPreset = DEFAULT_CAR) {
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className = 'cc-touch-cockpit';
    this.element.dataset.testid = 'touch-driver-cockpit';
    this.element.dataset.handedness = 'right';
    this.element.dataset.steerMode = 'wheel';
    this.element.hidden = true;

    const leftZone = document.createElement('div');
    leftZone.className = 'cc-touch-zone cc-touch-left';

    this.wheel = new TouchSteeringWheel(callbacks.onTouchSteer, callbacks.isHapticsEnabled);
    this.clutchPedal = new TouchPedalControl({
      kind: 'clutch',
      label: 'CLUTCH',
      showBiteZone: true,
      onChange: callbacks.onTouchClutch,
      isHapticsEnabled: callbacks.isHapticsEnabled,
    });
    leftZone.append(this.wheel.element, this.clutchPedal.element);

    const centerZone = document.createElement('div');
    centerZone.className = 'cc-touch-zone cc-touch-center';
    centerZone.dataset.testid = 'touch-center-console';
    centerZone.innerHTML = `
      <div class="cc-tcenter-brow">
        <span class="cc-tcenter-seam"></span>
        <span class="cc-tcenter-badge">COCKPIT CONSOLE</span>
        <span class="cc-tcenter-seam"></span>
      </div>
      <div class="cc-tcenter-shift" data-testid="center-shift-prompt" data-phase="off" data-tone="idle" data-pulse="0" data-lit="0" title="Shift-point light indicator — illuminates brightly at the optimal shift RPM">
        <div class="cc-shift-leds" aria-hidden="true">
          <span class="cc-shift-led" data-band="green"></span>
          <span class="cc-shift-led" data-band="green"></span>
          <span class="cc-shift-led" data-band="green"></span>
          <span class="cc-shift-led" data-band="green"></span>
          <span class="cc-shift-led" data-band="amber"></span>
          <span class="cc-shift-led" data-band="amber"></span>
          <span class="cc-shift-led" data-band="peak"></span>
          <span class="cc-shift-led" data-band="peak"></span>
        </div>
        <div class="cc-shift-beacon">
          <span class="cc-shift-lamp" aria-hidden="true"></span>
          <span class="cc-shift-label" data-ref="centerShiftLabel">ENGINE OFF</span>
        </div>
      </div>
      <div class="cc-tcenter-vents" aria-hidden="true">
        <div class="cc-tcenter-vent"><span></span><span></span><span></span></div>
        <div class="cc-tcenter-screen">
          <div class="cc-tcenter-readouts">
            <div class="cc-tcenter-cell">
              <small>GEAR</small>
              <strong data-ref="centerGear">N</strong>
            </div>
            <div class="cc-tcenter-cell">
              <small>SPEED</small>
              <strong data-ref="centerSpeed">0 km/h</strong>
            </div>
            <div class="cc-tcenter-cell">
              <small>CLUTCH</small>
              <strong data-ref="centerClutch">0%</strong>
            </div>
          </div>
          <div class="cc-tcenter-rpm-track"><div class="cc-tcenter-rpm-fill" data-ref="centerRpmFill"></div></div>
        </div>
        <div class="cc-tcenter-vent"><span></span><span></span><span></span></div>
      </div>
      <div class="cc-tcenter-tunnel" aria-hidden="true">
        <span class="cc-tcenter-stitch"></span>
      </div>
    `;
    this.centerGearEl = centerZone.querySelector('[data-ref="centerGear"]')!;
    this.centerSpeedEl = centerZone.querySelector('[data-ref="centerSpeed"]')!;
    this.centerClutchEl = centerZone.querySelector('[data-ref="centerClutch"]')!;
    this.centerRpmBarEl = centerZone.querySelector('[data-ref="centerRpmFill"]')!;
    this.centerBadgeEl = centerZone.querySelector('.cc-tcenter-badge')!;
    this.centerShiftWrapEl = centerZone.querySelector('[data-testid="center-shift-prompt"]')!;
    this.centerShiftLeds = Array.from(centerZone.querySelectorAll('.cc-shift-led'));
    this.centerShiftLabelEl = centerZone.querySelector('[data-ref="centerShiftLabel"]')!;

    const rightZone = document.createElement('div');
    rightZone.className = 'cc-touch-zone cc-touch-right';

    const quickRow = document.createElement('div');
    quickRow.className = 'cc-touch-quick-row';

    this.ignBtn = document.createElement('button');
    this.ignBtn.type = 'button';
    this.ignBtn.className = 'cc-mini-btn cc-btn-ign';
    this.ignBtn.dataset.testid = 'touch-ign-btn';
    this.ignBtn.setAttribute('aria-label', 'Engine Start and Stop');
    this.ignBtn.innerHTML = `<svg class="cc-btn-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 2v8"/><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/></svg><span data-ref="lbl">IGN</span>`;
    this.ignLabelEl = this.ignBtn.querySelector('[data-ref="lbl"]')!;
    this.ignBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.ignBtn.addEventListener('click', () => {
      pulseTouchHaptic(callbacks.isHapticsEnabled, 12);
      callbacks.onIgnition();
    });

    this.parkBtn = document.createElement('button');
    this.parkBtn.type = 'button';
    this.parkBtn.className = 'cc-mini-btn';
    this.parkBtn.dataset.testid = 'touch-park-btn';
    this.parkBtn.setAttribute('aria-label', 'Toggle Handbrake');
    this.parkBtn.innerHTML = `<svg class="cc-btn-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 16V8h3a2.5 2.5 0 0 1 0 5h-3"/></svg><span data-ref="lbl">PARK</span>`;
    this.parkLabelEl = this.parkBtn.querySelector('[data-ref="lbl"]')!;
    this.parkBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.parkBtn.addEventListener('click', () => {
      pulseTouchHaptic(callbacks.isHapticsEnabled, 12);
      callbacks.onHandbrakeToggle();
    });

    const hornBtn = document.createElement('button');
    hornBtn.type = 'button';
    hornBtn.className = 'cc-mini-btn';
    hornBtn.setAttribute('aria-label', 'Sound Horn');
    hornBtn.innerHTML = `<svg class="cc-btn-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg><span>HORN</span>`;
    hornBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    hornBtn.addEventListener('click', () => {
      pulseTouchHaptic(callbacks.isHapticsEnabled, 10);
      callbacks.onHorn();
    });

    quickRow.append(this.ignBtn, this.parkBtn, hornBtn);

    if (callbacks.onClutchAssistToggle) {
      this.assistBtn = document.createElement('button');
      this.assistBtn.type = 'button';
      this.assistBtn.className = 'cc-mini-btn cc-btn-assist';
      this.assistBtn.dataset.testid = 'touch-clutch-assist-btn';
      this.assistBtn.setAttribute('aria-label', 'Toggle Clutch Assist');
      this.assistBtn.title = 'Clutch Assist: Auto-clutch during gear changes & launches';
      this.assistBtn.innerHTML = `<svg class="cc-btn-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg><span data-ref="lbl">MANUAL</span>`;
      this.assistLabelEl = this.assistBtn.querySelector('[data-ref="lbl"]')!;
      this.assistBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      this.assistBtn.addEventListener('click', () => {
        pulseTouchHaptic(callbacks.isHapticsEnabled, 10);
        callbacks.onClutchAssistToggle?.();
      });
      quickRow.appendChild(this.assistBtn);
    }

    const rightControls = document.createElement('div');
    rightControls.className = 'cc-touch-right-main';

    this.brakePedal = new TouchPedalControl({
      kind: 'brake',
      label: 'BRAKE',
      onChange: callbacks.onTouchBrake,
      isHapticsEnabled: callbacks.isHapticsEnabled,
    });
    this.throttlePedal = new TouchPedalControl({
      kind: 'throttle',
      label: 'GAS',
      onChange: callbacks.onTouchThrottle,
      isHapticsEnabled: callbacks.isHapticsEnabled,
    });

    const pedalPair = document.createElement('div');
    pedalPair.className = 'cc-touch-pedal-pair';
    pedalPair.append(this.brakePedal.element, this.throttlePedal.element);

    this.shifter = new HGateShifterWidget(
      {
        getContext: callbacks.getShifterContext,
        onGearChange: callbacks.onGearChange,
        onGrind: callbacks.onGrind,
        isHapticsEnabled: callbacks.isHapticsEnabled,
        onInteractionModeChange: (gestureMode) => {
          const nextMode: TouchShifterMode = gestureMode === 'swipe' ? 'swipe' : 'gate';
          this.setShifterMode(nextMode, true);
        },
      },
      'touch',
      initialCar
    );

    this.shifterDeckEl = document.createElement('div');
    this.shifterDeckEl.className = 'cc-touch-shifter-deck';
    this.shifterDeckEl.appendChild(this.shifter.element);
    this.setShifterMode('gate', false);

    rightControls.append(pedalPair, this.shifterDeckEl);
    rightZone.append(quickRow, rightControls);

    this.element.append(leftZone, centerZone, rightZone);
  }

  setShifterMode(mode: TouchShifterMode, notify = false): void {
    const changed = this.shifterMode !== mode;
    this.shifterMode = mode;
    this.shifter.element.hidden = false;
    this.shifter.setInteractionMode(mode === 'swipe' ? 'swipe' : 'drag', false);
    this.element.dataset.shifterMode = mode;
    if (notify && changed) {
      this.callbacks.onShifterModeChange?.(mode);
    }
  }

  setCar(car: CarPreset): void {
    this.shifter.setLayout(getCarShifterLayout(car.id));
  }

  setHandedness(handedness: TouchHandedness): void {
    this.element.dataset.handedness = handedness;
  }

  setSteeringMode(mode: TouchSteeringMode): void {
    const resolved: TouchSteeringMode = mode === 'buttons' ? 'buttons' : 'wheel';
    this.element.dataset.steerMode = resolved;
    this.wheel.setMode(resolved);
  }

  setClutchAssist(enabled: boolean): void {
    this.element.dataset.clutchAssist = enabled ? '1' : '0';
    this.clutchPedal.setAssistMode(enabled);
    this.shifter.setClutchAssist(enabled);
    if (this.assistBtn) {
      this.assistBtn.dataset.on = enabled ? '1' : '0';
      this.assistBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    }
    if (this.assistLabelEl) {
      this.assistLabelEl.textContent = enabled ? 'ASSIST' : 'MANUAL';
    }
  }

  isShifterDragging(): boolean {
    return this.shifter.isDragging();
  }

  setVisible(visible: boolean): void {
    this.element.hidden = !visible;
    if (visible) {
      this.refreshLayout();
    }
  }

  setSteeringSensitivity(sensitivity: number): void {
    this.wheel.setSensitivity(sensitivity);
  }

  syncInstant(state: DrivetrainState, inputs: ControlInputs): void {
    if (this.element.hidden) return;
    this.wheel.updateVisual(inputs.steer);
    const clutchReady =
      inputs.clutchDepressed >= 0.58 || this.element.dataset.clutchAssist === '1';
    this.shifter.retryPendingShiftInstant(state.gear, clutchReady);
  }

  update(
    dt: number,
    state: DrivetrainState,
    inputs: ControlInputs,
    suggestedGear: Gear | null,
    car: CarPreset = DEFAULT_CAR
  ): void {
    if (this.element.hidden) return;
    this.wheel.updateVisual(inputs.steer);
    this.clutchPedal.updateVisual(inputs.clutchDepressed);
    this.brakePedal.updateVisual(inputs.brake);
    this.throttlePedal.updateVisual(inputs.throttle);
    const clutchReady =
      inputs.clutchDepressed >= 0.58 || this.element.dataset.clutchAssist === '1';
    this.shifter.syncState(dt, state.gear, suggestedGear, clutchReady);

    const ignText = state.engineRunning
      ? 'ENG ON'
      : state.stalled
        ? 'STALL'
        : 'IGN';
    const ignRunning = state.engineRunning ? '1' : '0';
    const ignKey = `${ignText}:${ignRunning}`;
    if (ignKey !== this.lastIgnKey) {
      this.lastIgnKey = ignKey;
      this.ignLabelEl.textContent = ignText;
      this.ignBtn.dataset.running = ignRunning;
    }

    const parkText = inputs.handbrake ? 'PARK ON' : 'PARK';
    const parkOn = inputs.handbrake ? '1' : '0';
    const parkKey = `${parkText}:${parkOn}`;
    if (parkKey !== this.lastParkKey) {
      this.lastParkKey = parkKey;
      this.parkLabelEl.textContent = parkText;
      this.parkBtn.dataset.on = parkOn;
    }

    const gearLbl = GEAR_LABELS[state.gear] ?? 'N';
    if (gearLbl !== this.lastCenterGear) {
      this.lastCenterGear = gearLbl;
      this.centerGearEl.textContent = gearLbl;
    }
    const speedRounded = Math.round(state.speedKmh);
    if (speedRounded !== this.lastCenterSpeed) {
      this.lastCenterSpeed = speedRounded;
      this.centerSpeedEl.textContent = `${speedRounded} km/h`;
    }
    const clutchPct = Math.round(inputs.clutchDepressed * 100);
    if (clutchPct !== this.lastCenterClutch) {
      this.lastCenterClutch = clutchPct;
      this.centerClutchEl.textContent = `${clutchPct}%`;
    }
    const rpmRatio = Math.max(0, Math.min(1, state.rpm / Math.max(1000, car.maxRpm)));
    const rpmScaleStr = formatScaleXRatio(rpmRatio);
    if (rpmScaleStr !== this.lastRpmPctStr) {
      this.lastRpmPctStr = rpmScaleStr;
      this.centerRpmBarEl.style.transform = rpmScaleStr;
    }

    if (car.id !== this.lastPhilosophyCarId) {
      this.lastPhilosophyCarId = car.id;
      const interior = getCarInteriorSpec(car);
      if (interior.cabinPhilosophy !== this.lastPhilosophy) {
        this.lastPhilosophy = interior.cabinPhilosophy;
        this.element.dataset.philosophy = interior.cabinPhilosophy;
        this.centerBadgeEl.textContent =
          interior.cabinPhilosophy === 'hypercar'
            ? 'MONOCOQUE · HOROLOGY'
            : interior.cabinPhilosophy === 'luxury'
              ? `REAR LOUNGE · -${interior.acousticIsolationDb}DB ISOL`
              : 'DRIVER LINE-OF-SIGHT';
      }
    }

    const shiftPrompt = evaluateShiftPromptLight(state, car);
    const shiftKey = `${shiftPrompt.phase}|${shiftPrompt.tone}|${shiftPrompt.pulse ? 1 : 0}|${shiftPrompt.litCount}|${shiftPrompt.label}`;
    if (shiftKey !== this.lastShiftKey) {
      this.lastShiftKey = shiftKey;
      this.centerShiftWrapEl.dataset.phase = shiftPrompt.phase;
      this.centerShiftWrapEl.dataset.tone = shiftPrompt.tone;
      this.centerShiftWrapEl.dataset.pulse = shiftPrompt.pulse ? '1' : '0';
      this.centerShiftWrapEl.dataset.lit = String(shiftPrompt.litCount);
      for (let i = 0; i < this.centerShiftLeds.length; i++) {
        this.centerShiftLeds[i].classList.toggle('is-lit', i < shiftPrompt.litCount);
      }
      this.centerShiftLabelEl.textContent = shiftPrompt.label;
    }
  }

  refreshLayout(): void {
    this.wheel.refreshLayout();
    this.clutchPedal.refreshLayout();
    this.brakePedal.refreshLayout();
    this.throttlePedal.refreshLayout();
    this.shifter.refreshLayout();
  }

  reset(): void {
    this.wheel.reset();
    this.clutchPedal.reset();
    this.brakePedal.reset();
    this.throttlePedal.reset();
    this.shifter.reset(0);
    this.lastIgnKey = '';
    this.lastParkKey = '';
    this.lastCenterGear = '';
    this.lastCenterSpeed = -1;
    this.lastCenterClutch = -1;
    this.lastRpmPctStr = '';
    this.lastPhilosophy = '';
    this.lastShiftKey = '';
    delete this.element.dataset.philosophy;
    this.centerBadgeEl.textContent = 'COCKPIT CONSOLE';
    this.centerGearEl.textContent = 'N';
    this.centerSpeedEl.textContent = '0 km/h';
    this.centerClutchEl.textContent = '0%';
    this.centerRpmBarEl.style.transform = 'scaleX(0.000)';
    this.centerShiftWrapEl.dataset.phase = 'off';
    this.centerShiftWrapEl.dataset.tone = 'idle';
    this.centerShiftWrapEl.dataset.pulse = '0';
    this.centerShiftWrapEl.dataset.lit = '0';
    for (const led of this.centerShiftLeds) {
      led.classList.remove('is-lit');
    }
    this.centerShiftLabelEl.textContent = 'ENGINE OFF';
  }

  dispose(): void {
    this.wheel.dispose();
    this.clutchPedal.dispose();
    this.brakePedal.dispose();
    this.throttlePedal.dispose();
    this.shifter.dispose();
  }
}
