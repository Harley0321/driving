import {DEFAULT_CAR, GEAR_LABELS} from '../constants';
import {
  H_GATE_NEUTRAL_HALF_Y,
  type HGateContext,
  type HGateShifterState,
  type SynchroBlockReason,
  createHGateShifterState,
  moveHGateToward,
  releaseHGateKnob,
  stepHGateSpring,
} from '../sim/hGateShifter';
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
  onGrind: (reason: 'clutch' | 'direction') => void;
  isHapticsEnabled: () => boolean;
  onRequestSwipeMode?: () => void;
}

export class HGateShifterWidget {
  readonly element: HTMLElement;
  private svg: SVGSVGElement;
  private stalkLine: SVGLineElement;
  private knobGroup: SVGGElement;
  private knobRing: SVGCircleElement;
  private knobGearText: SVGTextElement;
  private statusBadge: HTMLElement;
  private slotGroups = new Map<Gear, SVGGElement>();
  private state: HGateShifterState;
  private callbacks: HGateShifterWidgetCallbacks;
  private rafId: number | null = null;
  private lastRafMs = 0;
  private cachedSuggestedGear: Gear | null = null;
  private cachedClutchReady = false;
  private cachedDrivetrainGear: Gear = 0;

  constructor(callbacks: HGateShifterWidgetCallbacks, variant: 'dock' | 'touch' = 'touch') {
    this.callbacks = callbacks;
    this.state = createHGateShifterState(0);

    this.element = document.createElement('div');
    this.element.className =
      variant === 'touch' ? 'cc-hgate-box cc-hgate-box-touch' : 'cc-hgate-box cc-hgate-box-dock';
    this.element.dataset.testid = variant === 'touch' ? 'touch-hgate-shifter' : 'dock-hgate-shifter';

    const head = document.createElement('div');
    head.className = 'cc-hgate-box-head';
    head.innerHTML = `<span class="cc-hgate-box-title">H-Gate Shifter</span>`;
    const headRight = document.createElement('div');
    headRight.className = 'cc-hgate-head-right';
    this.statusBadge = document.createElement('span');
    this.statusBadge.className = 'cc-hgate-box-status';
    this.statusBadge.dataset.tone = 'neutral';
    this.statusBadge.textContent = 'NEUTRAL';
    headRight.appendChild(this.statusBadge);
    if (variant === 'touch' && callbacks.onRequestSwipeMode) {
      const swipeSwitchBtn = document.createElement('button');
      swipeSwitchBtn.type = 'button';
      swipeSwitchBtn.className = 'cc-shifter-mode-pill';
      swipeSwitchBtn.dataset.testid = 'touch-shifter-to-swipe-btn';
      swipeSwitchBtn.textContent = 'SWIPE';
      swipeSwitchBtn.title = 'Switch back to Mobile Swipe Shifter';
      swipeSwitchBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      swipeSwitchBtn.addEventListener('click', () => callbacks.onRequestSwipeMode?.());
      headRight.appendChild(swipeSwitchBtn);
    }
    head.appendChild(headRight);

    this.svg = document.createElementNS(SVG_NS, 'svg');
    this.svg.setAttribute('viewBox', `0 0 ${GATE_W} ${GATE_H}`);
    this.svg.setAttribute('class', 'cc-hgate-svg');
    this.svg.setAttribute('role', 'slider');
    this.svg.setAttribute('aria-label', 'Interactive H-pattern manual gear shifter');
    this.svg.dataset.testid = variant === 'touch' ? 'touch-hgate-svg' : 'dock-hgate-svg';

    const colXs = [-0.75, -0.25, 0.25, 0.75].map(normToSvgX);
    const topY = normToSvgY(-0.82);
    const botY = normToSvgY(0.82);
    const midY = GATE_CY;

    this.svg.innerHTML = `
      <defs>
        <linearGradient id="ccPlateGrad_${variant}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e293b"/>
          <stop offset="50%" stop-color="#0f172a"/>
          <stop offset="100%" stop-color="#090e1a"/>
        </linearGradient>
        <radialGradient id="ccKnobGrad_${variant}" cx="36%" cy="30%" r="68%">
          <stop offset="0%" stop-color="#64748b"/>
          <stop offset="45%" stop-color="#1e293b"/>
          <stop offset="100%" stop-color="#020617"/>
        </radialGradient>
      </defs>
      <rect x="4" y="4" width="${GATE_W - 8}" height="${GATE_H - 8}" rx="16"
        fill="url(#ccPlateGrad_${variant})" stroke="rgba(148,163,184,0.32)" stroke-width="1.5"/>
      <circle cx="17" cy="17" r="3" fill="#475569"/>
      <circle cx="${GATE_W - 17}" cy="17" r="3" fill="#475569"/>
      <circle cx="17" cy="${GATE_H - 17}" r="3" fill="#475569"/>
      <circle cx="${GATE_W - 17}" cy="${GATE_H - 17}" r="3" fill="#475569"/>

      <!-- Machined gate rail cutouts -->
      <g stroke="#020617" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <line x1="${colXs[0]}" y1="${topY}" x2="${colXs[0]}" y2="${botY}"/>
        <line x1="${colXs[1]}" y1="${topY}" x2="${colXs[1]}" y2="${botY}"/>
        <line x1="${colXs[2]}" y1="${topY}" x2="${colXs[2]}" y2="${botY}"/>
        <line x1="${colXs[3]}" y1="${midY}" x2="${colXs[3]}" y2="${botY}"/>
        <line x1="${colXs[0]}" y1="${midY}" x2="${colXs[3]}" y2="${midY}"/>
      </g>
      <!-- Inner bevel highlight along H-gate channels -->
      <g stroke="rgba(148,163,184,0.16)" stroke-width="2" stroke-linecap="round" fill="none">
        <line x1="${colXs[0]}" y1="${topY}" x2="${colXs[0]}" y2="${botY}"/>
        <line x1="${colXs[1]}" y1="${topY}" x2="${colXs[1]}" y2="${botY}"/>
        <line x1="${colXs[2]}" y1="${topY}" x2="${colXs[2]}" y2="${botY}"/>
        <line x1="${colXs[3]}" y1="${midY}" x2="${colXs[3]}" y2="${botY}"/>
        <line x1="${colXs[0]}" y1="${midY}" x2="${colXs[3]}" y2="${midY}"/>
      </g>

      <!-- Reverse Lockout Block above R slot -->
      <rect x="${colXs[3] - 11}" y="${topY - 8}" width="22" height="36" rx="6"
        fill="rgba(239,68,68,0.14)" stroke="rgba(239,68,68,0.45)" stroke-width="1.2" stroke-dasharray="3 2"/>
      <text x="${colXs[3]}" y="${topY + 13}" text-anchor="middle" fill="#fca5a5"
        font-size="8" font-weight="700" font-family="JetBrains Mono, monospace">LOCK</text>

      <!-- Neutral gate center marker -->
      <text x="${colXs[1]}" y="${midY + 3}" text-anchor="middle" fill="rgba(148,163,184,0.42)"
        font-size="9" font-weight="700" font-family="Oxanium, sans-serif">N</text>
    `;

    const slotDefs: Array<{gear: Gear; label: string; x: number; y: number; isRev?: boolean}> = [
      {gear: 1, label: '1', x: colXs[0], y: topY},
      {gear: 2, label: '2', x: colXs[0], y: botY},
      {gear: 3, label: '3', x: colXs[1], y: topY},
      {gear: 4, label: '4', x: colXs[1], y: botY},
      {gear: 5, label: '5', x: colXs[2], y: topY},
      {gear: 6, label: '6', x: colXs[2], y: botY},
      {gear: -1, label: 'R', x: colXs[3], y: botY, isRev: true},
    ];

    for (const slot of slotDefs) {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', `cc-hgate-slot ${slot.isRev ? 'is-rev' : ''}`);
      g.setAttribute('data-gear', String(slot.gear));

      const ring = document.createElementNS(SVG_NS, 'circle');
      ring.setAttribute('cx', String(slot.x));
      ring.setAttribute('cy', String(slot.y));
      ring.setAttribute('r', '14');
      ring.setAttribute('class', 'cc-hgate-slot-ring');

      const txt = document.createElementNS(SVG_NS, 'text');
      txt.setAttribute('x', String(slot.x));
      txt.setAttribute('y', String(slot.y + 4));
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('class', 'cc-hgate-slot-label');
      txt.textContent = slot.label;

      g.append(ring, txt);
      this.svg.appendChild(g);
      this.slotGroups.set(slot.gear, g);
    }

    // Boot / base pivot grommet
    const bootGrommet = document.createElementNS(SVG_NS, 'circle');
    bootGrommet.setAttribute('cx', String(colXs[1]));
    bootGrommet.setAttribute('cy', String(midY));
    bootGrommet.setAttribute('r', '9');
    bootGrommet.setAttribute('fill', '#020617');
    bootGrommet.setAttribute('stroke', 'rgba(148,163,184,0.28)');
    bootGrommet.setAttribute('stroke-width', '1.5');
    this.svg.appendChild(bootGrommet);

    // Steel shifter stalk
    this.stalkLine = document.createElementNS(SVG_NS, 'line');
    this.stalkLine.setAttribute('x1', String(colXs[1]));
    this.stalkLine.setAttribute('y1', String(midY));
    this.stalkLine.setAttribute('x2', String(normToSvgX(this.state.x)));
    this.stalkLine.setAttribute('y2', String(normToSvgY(this.state.y)));
    this.stalkLine.setAttribute('stroke', '#94a3b8');
    this.stalkLine.setAttribute('stroke-width', '7');
    this.stalkLine.setAttribute('stroke-linecap', 'round');
    this.svg.appendChild(this.stalkLine);

    // Weighted spherical shift knob
    this.knobGroup = document.createElementNS(SVG_NS, 'g');
    this.knobGroup.setAttribute('class', 'cc-hgate-knob');
    this.knobGroup.dataset.testid =
      variant === 'touch' ? 'touch-hgate-knob' : 'dock-hgate-knob';

    const shadow = document.createElementNS(SVG_NS, 'circle');
    shadow.setAttribute('cx', '0');
    shadow.setAttribute('cy', '4');
    shadow.setAttribute('r', '18');
    shadow.setAttribute('fill', 'rgba(0,0,0,0.55)');

    const ball = document.createElementNS(SVG_NS, 'circle');
    ball.setAttribute('cx', '0');
    ball.setAttribute('cy', '0');
    ball.setAttribute('r', '18');
    ball.setAttribute('fill', `url(#ccKnobGrad_${variant})`);

    this.knobRing = document.createElementNS(SVG_NS, 'circle');
    this.knobRing.setAttribute('cx', '0');
    this.knobRing.setAttribute('cy', '0');
    this.knobRing.setAttribute('r', '16.5');
    this.knobRing.setAttribute('fill', 'none');
    this.knobRing.setAttribute('stroke', '#38bdf8');
    this.knobRing.setAttribute('stroke-width', '2');

    this.knobGearText = document.createElementNS(SVG_NS, 'text');
    this.knobGearText.setAttribute('x', '0');
    this.knobGearText.setAttribute('y', '4.5');
    this.knobGearText.setAttribute('text-anchor', 'middle');
    this.knobGearText.setAttribute('fill', '#f8fafc');
    this.knobGearText.setAttribute('font-size', '13');
    this.knobGearText.setAttribute('font-weight', '800');
    this.knobGearText.setAttribute('font-family', 'Oxanium, sans-serif');
    this.knobGearText.textContent = 'N';

    this.knobGroup.append(shadow, ball, this.knobRing, this.knobGearText);
    this.svg.appendChild(this.knobGroup);

    this.element.append(head, this.svg);

    this.svg.addEventListener('pointerdown', this.handlePointerDown);
    this.svg.addEventListener('pointermove', this.handlePointerMove);
    this.svg.addEventListener('pointerup', this.handlePointerUp);
    this.svg.addEventListener('pointercancel', this.handlePointerUp);

    this.renderKnobTransform();
  }

  private mapClientToNorm(clientX: number, clientY: number): {x: number; y: number} {
    const rect = this.svg.getBoundingClientRect();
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

  private handlePointerDown = (ev: PointerEvent): void => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.preventDefault();
    ev.stopPropagation();
    try {
      this.svg.setPointerCapture(ev.pointerId);
    } catch {
      // ignore synthetic events without active pointerId
    }
    this.state.dragging = true;
    this.state.activePointerId = ev.pointerId;
    this.applyDragAt(ev.clientX, ev.clientY);
    this.ensureAnimationLoop();
  };

  private handlePointerMove = (ev: PointerEvent): void => {
    if (!this.state.dragging) return;
    if (this.state.activePointerId !== null && ev.pointerId !== this.state.activePointerId) {
      return;
    }
    ev.preventDefault();
    this.applyDragAt(ev.clientX, ev.clientY);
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
    const disengageGear = releaseHGateKnob(this.state);
    if (disengageGear !== null) {
      this.vibrate(8);
      this.callbacks.onGearChange(disengageGear);
    }
    this.renderKnobTransform();
    this.ensureAnimationLoop();
  };

  private applyDragAt(clientX: number, clientY: number): void {
    const target = this.mapClientToNorm(clientX, clientY);
    const ctx = this.callbacks.getContext();
    const res = moveHGateToward(this.state, target.x, target.y, ctx);

    if (res.gearChange !== null) {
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
    switch (gear) {
      case 1:
        return {x: -0.75, y: -0.82};
      case 2:
        return {x: -0.75, y: 0.82};
      case 3:
        return {x: -0.25, y: -0.82};
      case 4:
        return {x: -0.25, y: 0.82};
      case 5:
        return {x: 0.25, y: -0.82};
      case 6:
        return {x: 0.25, y: 0.82};
      case -1:
        return {x: 0.75, y: 0.82};
      default:
        return {x: -0.25, y: 0};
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
    const rattleX =
      this.state.synchroBlockedReason !== 'none'
        ? Math.sin(this.state.rattlePhase) * 4.5
        : 0;
    const rattleY =
      this.state.synchroBlockedReason !== 'none'
        ? Math.cos(this.state.rattlePhase * 1.3) * 2.2
        : 0;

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
        : this.state.engagedGear === -1
          ? '#f59e0b'
          : this.state.engagedGear !== 0
            ? '#10b981'
            : this.cachedClutchReady
              ? '#38bdf8'
              : '#94a3b8';

    const renderKey = `${px}|${py}|${gearDisplay}|${ringColor}|${this.state.synchroBlockedReason}|${this.state.engagedGear}|${this.cachedClutchReady ? 1 : 0}|${this.cachedSuggestedGear ?? 'x'}`;
    if (renderKey === this.lastKnobRenderKey) return;
    this.lastKnobRenderKey = renderKey;

    this.stalkLine.setAttribute('x2', px);
    this.stalkLine.setAttribute('y2', py);
    this.knobGroup.setAttribute('transform', `translate(${px} ${py})`);
    this.knobGearText.textContent = gearDisplay;
    this.knobRing.setAttribute('stroke', ringColor);

    if (this.state.synchroBlockedReason === 'clutch') {
      this.statusBadge.textContent = 'HOLD CLUTCH!';
      this.statusBadge.dataset.tone = 'warn';
    } else if (this.state.synchroBlockedReason === 'direction') {
      this.statusBadge.textContent = 'REV LOCKOUT';
      this.statusBadge.dataset.tone = 'warn';
    } else if (this.state.engagedGear !== 0) {
      this.statusBadge.textContent = `IN GEAR ${GEAR_LABELS[this.state.engagedGear]}`;
      this.statusBadge.dataset.tone = this.state.engagedGear === -1 ? 'rev' : 'gear';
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
    this.state = createHGateShifterState(gear);
    this.cachedDrivetrainGear = gear;
    this.lastKnobRenderKey = '';
    this.lastSlotStatesKey = '';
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
  }
}

export interface SwipeShifterWidgetCallbacks {
  getContext: () => HGateContext;
  onGearChange: (gear: Gear) => void;
  onGrind: (reason: 'clutch' | 'direction') => void;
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
  private lastRenderKey = '';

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

    this.renderVisual();
  }

  private getEffectiveSwipeConfig(): SwipeShifterConfig {
    const padH = this.padEl.clientHeight;
    if (padH <= 0) return DEFAULT_SWIPE_SHIFTER_CONFIG;
    const minDistancePx = Math.max(16, Math.min(22, Math.round(padH * 0.2)));
    const flickMinDistancePx = Math.max(11, Math.min(14, Math.round(minDistancePx * 0.65)));
    return {
      ...DEFAULT_SWIPE_SHIFTER_CONFIG,
      minDistancePx,
      flickMinDistancePx,
    };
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

  private renderVisual(): void {
    const gear = this.cachedDrivetrainGear;
    const gearStr = GEAR_LABELS[gear] ?? 'N';
    const labels = getSwipeStepLabels(gear);

    const rattleX =
      this.state.synchroBlockedReason !== 'none' && this.state.rattlePhase > 0
        ? Math.sin(this.state.rattlePhase) * 4.5
        : 0;
    const padH = this.padEl.clientHeight;
    const knobH = this.knobEl.clientHeight;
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
          : this.state.triggeredThisGesture
            ? 'LATCHED'
            : 'SWIPE';

    const suggestUp =
      this.cachedSuggestedGear !== null && this.cachedSuggestedGear > gear;
    const suggestDown =
      this.cachedSuggestedGear !== null && this.cachedSuggestedGear < gear;

    const tone =
      this.state.synchroBlockedReason === 'clutch' ||
      this.state.synchroBlockedReason === 'direction'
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

    const key = `${xStr}|${yStr}|${gearStr}|${labels.upLabel ?? 'x'}|${labels.downLabel ?? 'x'}|${this.state.feedbackTone}|${this.state.synchroBlockedReason}|${tone}|${pullDir}|${knobHintText}|${suggestUp ? 1 : 0}|${suggestDown ? 1 : 0}|${this.cachedSuggestedGear ?? 'x'}|${this.cachedClutchReady ? 1 : 0}`;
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

    const upText = this.upHintEl.querySelector('[data-ref="upGear"]');
    const downText = this.downHintEl.querySelector('[data-ref="downGear"]');
    if (upText) upText.textContent = labels.upLabel ?? 'MAX';
    if (downText) downText.textContent = labels.downLabel ?? 'MIN';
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

  dispose(): void {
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

export interface TouchPedalOptions {
  kind: 'clutch' | 'brake' | 'throttle';
  label: string;
  showBiteZone?: boolean;
  onChange: (value: number | null) => void;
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
  private lastRenderedPct = -1;
  private lastRenderedState = '';

  constructor(opts: TouchPedalOptions) {
    this.kind = opts.kind;
    this.onChange = opts.onChange;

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

    this.padEl = document.createElement('div');
    this.padEl.className = 'cc-tpedal-pad';
    this.padEl.innerHTML = `<span>${opts.label}</span><small>SLIDE</small>`;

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
      this.lockBtn.title = 'Latch clutch at floor for one-handed shifting';
      this.lockBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      this.lockBtn.addEventListener('click', () => {
        this.locked = !this.locked;
        this.lockBtn?.classList.toggle('is-active', this.locked);
        this.onChange(this.locked ? 1.0 : null);
      });
      footer.appendChild(this.lockBtn);
    }

    this.element.append(this.pctEl, this.trackEl, footer);

    this.trackEl.addEventListener('pointerdown', this.handlePointerDown);
    this.trackEl.addEventListener('pointermove', this.handlePointerMove);
    this.trackEl.addEventListener('pointerup', this.handlePointerUp);
    this.trackEl.addEventListener('pointercancel', this.handlePointerUp);
  }

  private computeValueFromY(clientY: number): number {
    const rect = this.trackEl.getBoundingClientRect();
    const padPx = 14;
    const usable = Math.max(24, rect.height - padPx * 2);
    const norm = (clientY - (rect.top + padPx)) / usable;
    // Responsive travel from 2% light modulation down to 100% full depression
    return Math.max(0.02, Math.min(1, norm));
  }

  private handlePointerDown = (ev: PointerEvent): void => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.preventDefault();
    ev.stopPropagation();
    this.activePointerId = ev.pointerId;
    try {
      this.trackEl.setPointerCapture(ev.pointerId);
    } catch {
      // ignore
    }
    this.locked = false;
    this.lockBtn?.classList.remove('is-active');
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
    try {
      if (this.trackEl.hasPointerCapture(ev.pointerId)) {
        this.trackEl.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // ignore
    }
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

    if (pct !== this.lastRenderedPct) {
      this.lastRenderedPct = pct;
      this.pctEl.textContent = `${pct}%`;
      this.trackEl.setAttribute('aria-valuenow', String(pct));
      this.fillEl.style.height = `${pct}%`;
      const travelPx = (pct * 0.44).toFixed(1);
      this.padEl.style.transform = `translateY(${travelPx}px)`;
    }
    if (nextState !== this.lastRenderedState) {
      this.lastRenderedState = nextState;
      this.element.dataset.state = nextState;
    }
    if (this.locked && clamped < 0.05) {
      this.locked = false;
      this.lockBtn?.classList.remove('is-active');
    }
  }

  reset(): void {
    this.activePointerId = null;
    this.locked = false;
    this.lockBtn?.classList.remove('is-active');
    this.lastRenderedPct = -1;
    this.lastRenderedState = '';
    this.updateVisual(0);
  }

  dispose(): void {
    this.trackEl.removeEventListener('pointerdown', this.handlePointerDown);
    this.trackEl.removeEventListener('pointermove', this.handlePointerMove);
    this.trackEl.removeEventListener('pointerup', this.handlePointerUp);
    this.trackEl.removeEventListener('pointercancel', this.handlePointerUp);
  }
}

export class TouchSteeringWheel {
  readonly element: HTMLElement;
  private wheelRotor: SVGSVGElement;
  private angleBadge: HTMLElement;
  private activePointerId: number | null = null;
  private startX = 0;
  private startSteer = 0;
  private currentSteer = 0;
  private sensitivity = 1.0;
  private lastRenderedDeg = Number.NaN;
  private onChange: (steer: number | null) => void;

  constructor(onChange: (steer: number | null) => void) {
    this.onChange = onChange;

    this.element = document.createElement('div');
    this.element.className = 'cc-twheel-wrap';
    this.element.dataset.testid = 'touch-steering-wheel';

    this.angleBadge = document.createElement('span');
    this.angleBadge.className = 'cc-twheel-angle';
    this.angleBadge.textContent = '0°';

    this.wheelRotor = document.createElementNS(SVG_NS, 'svg');
    this.wheelRotor.setAttribute('viewBox', '0 0 120 120');
    this.wheelRotor.setAttribute('class', 'cc-twheel-svg');
    this.wheelRotor.setAttribute('aria-label', 'Touch steering wheel — drag left or right');
    this.wheelRotor.innerHTML = `
      <circle cx="60" cy="60" r="54" fill="#070b13" stroke="#1e293b" stroke-width="2"/>
      <circle cx="60" cy="60" r="48" fill="#0b111c" stroke="#334155" stroke-width="11"/>
      <circle cx="60" cy="60" r="48" fill="none" stroke="rgba(226,232,240,0.24)" stroke-width="11" stroke-dasharray="46 300" stroke-dashoffset="-4"/>
      <rect x="56" y="6.5" width="8" height="11" rx="2" fill="#38bdf8"/>
      <path d="M16 60 H45 M75 60 H104 M60 75 V105" stroke="#475569" stroke-width="9" stroke-linecap="round"/>
      <circle cx="60" cy="60" r="15" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
      <circle cx="60" cy="60" r="5" fill="#38bdf8"/>
    `;

    const hint = document.createElement('span');
    hint.className = 'cc-twheel-label';
    hint.textContent = 'STEER';

    this.element.append(this.angleBadge, this.wheelRotor, hint);

    this.wheelRotor.addEventListener('pointerdown', this.handlePointerDown);
    this.wheelRotor.addEventListener('pointermove', this.handlePointerMove);
    this.wheelRotor.addEventListener('pointerup', this.handlePointerUp);
    this.wheelRotor.addEventListener('pointercancel', this.handlePointerUp);
  }

  private handlePointerDown = (ev: PointerEvent): void => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.preventDefault();
    ev.stopPropagation();
    this.activePointerId = ev.pointerId;
    this.startX = ev.clientX;
    this.startSteer = this.currentSteer;
    try {
      this.wheelRotor.setPointerCapture(ev.pointerId);
    } catch {
      // ignore
    }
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
    const pxForFullLock = 56 / this.sensitivity;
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
      if (this.wheelRotor.hasPointerCapture(ev.pointerId)) {
        this.wheelRotor.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // ignore
    }
    this.element.classList.remove('is-grabbed');
    this.currentSteer = 0;
    this.onChange(null);
  };

  updateVisual(steer: number): void {
    this.currentSteer = steer;
    const deg = Math.round(steer * 420);
    if (deg === this.lastRenderedDeg) return;
    this.lastRenderedDeg = deg;
    this.wheelRotor.style.transform = `rotate(${deg}deg)`;
    this.angleBadge.textContent =
      Math.abs(deg) < 4 ? '0°' : deg < 0 ? `L ${Math.abs(deg)}°` : `R ${deg}°`;
  }

  reset(): void {
    this.activePointerId = null;
    this.currentSteer = 0;
    this.lastRenderedDeg = Number.NaN;
    this.element.classList.remove('is-grabbed');
    this.updateVisual(0);
  }

  dispose(): void {
    this.wheelRotor.removeEventListener('pointerdown', this.handlePointerDown);
    this.wheelRotor.removeEventListener('pointermove', this.handlePointerMove);
    this.wheelRotor.removeEventListener('pointerup', this.handlePointerUp);
    this.wheelRotor.removeEventListener('pointercancel', this.handlePointerUp);
  }
}

export interface TouchDriverCockpitCallbacks {
  getShifterContext: () => HGateContext;
  onGearChange: (gear: Gear) => void;
  onGrind: (reason: 'clutch' | 'direction') => void;
  onTouchSteer: (steer: number | null) => void;
  onTouchClutch: (val: number | null) => void;
  onTouchBrake: (val: number | null) => void;
  onTouchThrottle: (val: number | null) => void;
  onIgnition: () => void;
  onHandbrakeToggle: () => void;
  onHorn: () => void;
  isHapticsEnabled: () => boolean;
}

export class TouchDriverCockpit {
  readonly element: HTMLElement;
  readonly swipeShifter: SwipeShifterWidget;
  readonly shifter: HGateShifterWidget;
  private shifterDeckEl: HTMLElement;
  private shifterMode: 'swipe' | 'gate' = 'swipe';
  private wheel: TouchSteeringWheel;
  private clutchPedal: TouchPedalControl;
  private brakePedal: TouchPedalControl;
  private throttlePedal: TouchPedalControl;
  private ignBtn: HTMLButtonElement;
  private parkBtn: HTMLButtonElement;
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
  private lastShiftKey = '';

  constructor(callbacks: TouchDriverCockpitCallbacks) {
    this.element = document.createElement('div');
    this.element.className = 'cc-touch-cockpit';
    this.element.dataset.testid = 'touch-driver-cockpit';
    this.element.hidden = true;

    const leftZone = document.createElement('div');
    leftZone.className = 'cc-touch-zone cc-touch-left';

    this.wheel = new TouchSteeringWheel(callbacks.onTouchSteer);
    this.clutchPedal = new TouchPedalControl({
      kind: 'clutch',
      label: 'CLUTCH',
      showBiteZone: true,
      onChange: callbacks.onTouchClutch,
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
    this.ignBtn.textContent = 'IGN';
    this.ignBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.ignBtn.addEventListener('click', () => callbacks.onIgnition());

    this.parkBtn = document.createElement('button');
    this.parkBtn.type = 'button';
    this.parkBtn.className = 'cc-mini-btn';
    this.parkBtn.dataset.testid = 'touch-park-btn';
    this.parkBtn.setAttribute('aria-label', 'Toggle Handbrake');
    this.parkBtn.textContent = 'PARK';
    this.parkBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.parkBtn.addEventListener('click', () => callbacks.onHandbrakeToggle());

    const hornBtn = document.createElement('button');
    hornBtn.type = 'button';
    hornBtn.className = 'cc-mini-btn';
    hornBtn.setAttribute('aria-label', 'Sound Horn');
    hornBtn.textContent = 'HORN';
    hornBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    hornBtn.addEventListener('click', () => callbacks.onHorn());

    quickRow.append(this.ignBtn, this.parkBtn, hornBtn);

    const rightControls = document.createElement('div');
    rightControls.className = 'cc-touch-right-main';

    this.brakePedal = new TouchPedalControl({
      kind: 'brake',
      label: 'BRAKE',
      onChange: callbacks.onTouchBrake,
    });
    this.throttlePedal = new TouchPedalControl({
      kind: 'throttle',
      label: 'GAS',
      onChange: callbacks.onTouchThrottle,
    });

    const pedalPair = document.createElement('div');
    pedalPair.className = 'cc-touch-pedal-pair';
    pedalPair.append(this.brakePedal.element, this.throttlePedal.element);

    this.swipeShifter = new SwipeShifterWidget({
      getContext: callbacks.getShifterContext,
      onGearChange: callbacks.onGearChange,
      onGrind: callbacks.onGrind,
      isHapticsEnabled: callbacks.isHapticsEnabled,
      onRequestGateMode: () => this.setShifterMode('gate'),
    });

    this.shifter = new HGateShifterWidget(
      {
        getContext: callbacks.getShifterContext,
        onGearChange: callbacks.onGearChange,
        onGrind: callbacks.onGrind,
        isHapticsEnabled: callbacks.isHapticsEnabled,
        onRequestSwipeMode: () => this.setShifterMode('swipe'),
      },
      'touch'
    );

    this.shifterDeckEl = document.createElement('div');
    this.shifterDeckEl.className = 'cc-touch-shifter-deck';
    this.shifterDeckEl.append(this.swipeShifter.element, this.shifter.element);
    this.setShifterMode('swipe');

    rightControls.append(pedalPair, this.shifterDeckEl);
    rightZone.append(quickRow, rightControls);

    this.element.append(leftZone, centerZone, rightZone);
  }

  setShifterMode(mode: 'swipe' | 'gate'): void {
    this.shifterMode = mode;
    this.swipeShifter.element.hidden = mode !== 'swipe';
    this.shifter.element.hidden = mode !== 'gate';
    this.element.dataset.shifterMode = mode;
  }

  setVisible(visible: boolean): void {
    this.element.hidden = !visible;
  }

  setSteeringSensitivity(sensitivity: number): void {
    this.wheel.setSensitivity(sensitivity);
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
    const clutchReady = inputs.clutchDepressed >= 0.58;
    this.swipeShifter.syncState(dt, state.gear, suggestedGear, clutchReady);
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
      this.ignBtn.textContent = ignText;
      this.ignBtn.dataset.running = ignRunning;
    }

    const parkText = inputs.handbrake ? 'PARK ON' : 'PARK';
    const parkOn = inputs.handbrake ? '1' : '0';
    const parkKey = `${parkText}:${parkOn}`;
    if (parkKey !== this.lastParkKey) {
      this.lastParkKey = parkKey;
      this.parkBtn.textContent = parkText;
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
    const rpmPctStr = `${(rpmRatio * 100).toFixed(1)}%`;
    if (rpmPctStr !== this.lastRpmPctStr) {
      this.lastRpmPctStr = rpmPctStr;
      this.centerRpmBarEl.style.width = rpmPctStr;
    }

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

  reset(): void {
    this.wheel.reset();
    this.clutchPedal.reset();
    this.brakePedal.reset();
    this.throttlePedal.reset();
    this.swipeShifter.reset(0);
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
    this.centerRpmBarEl.style.width = '0%';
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
    this.swipeShifter.dispose();
    this.shifter.dispose();
  }
}
