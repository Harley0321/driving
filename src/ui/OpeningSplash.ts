export type OpeningSplashPhase = 'active' | 'exiting' | 'done';

export interface OpeningSplashOptions {
  /** Minimum duration (ms) the splash remains visible so fade-in and progress read smoothly. */
  minDurationMs?: number;
  /** Failsafe ceiling (ms) so slow devices or headless runs never stall on the opening screen. */
  maxDurationMs?: number;
  /** Fade-out transition duration (ms) into the main menu. */
  exitDurationMs?: number;
  /** Immediate skip flag (e.g. ?autostart=1 or ?skipSplash=1). */
  skipImmediately?: boolean;
  /** Callback fired once the transition to the main menu finishes. */
  onComplete?: () => void;
}

export const OPENING_SPLASH_HTML = `
  <div class="cc-splash-backdrop" aria-hidden="true">
    <div class="cc-splash-glow cc-splash-glow-top"></div>
    <div class="cc-splash-glow cc-splash-glow-core"></div>
    <div class="cc-splash-glow cc-splash-glow-floor"></div>
    <div class="cc-splash-bg-shine"></div>

    <div class="cc-splash-speed-lines">
      <span class="cc-speed-line cc-speed-line-1"></span>
      <span class="cc-speed-line cc-speed-line-2"></span>
      <span class="cc-speed-line cc-speed-line-3"></span>
      <span class="cc-speed-line cc-speed-line-4"></span>
      <span class="cc-speed-line cc-speed-line-5"></span>
      <span class="cc-speed-line cc-speed-line-6"></span>
    </div>

    <svg class="cc-splash-car-silhouette" viewBox="0 0 960 280" fill="none" preserveAspectRatio="xMidYMax meet">
      <defs>
        <linearGradient id="cc-car-body-fill" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#190933" stop-opacity="0.14"/>
          <stop offset="30%" stop-color="#220c45" stop-opacity="0.76"/>
          <stop offset="72%" stop-color="#2b1054" stop-opacity="0.86"/>
          <stop offset="100%" stop-color="#120624" stop-opacity="0.18"/>
        </linearGradient>
        <linearGradient id="cc-car-rim-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#a855f7" stop-opacity="0"/>
          <stop offset="22%" stop-color="#c084fc" stop-opacity="0.46"/>
          <stop offset="56%" stop-color="#f3e8ff" stop-opacity="0.78"/>
          <stop offset="86%" stop-color="#a855f7" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#e879f9" stop-opacity="0.58"/>
        </linearGradient>
        <linearGradient id="cc-car-ground-glow" x1="10%" y1="0%" x2="90%" y2="0%">
          <stop offset="0%" stop-color="#a855f7" stop-opacity="0"/>
          <stop offset="50%" stop-color="#c084fc" stop-opacity="0.38"/>
          <stop offset="100%" stop-color="#a855f7" stop-opacity="0"/>
        </linearGradient>
      </defs>

      <!-- Soft undercar track reflection -->
      <ellipse cx="486" cy="244" rx="340" ry="12" fill="url(#cc-car-ground-glow)"/>

      <!-- Original fictional mid-engine GT racing silhouette -->
      <path
        d="M112 224 L132 198 C164 184 228 171 304 164 C354 128 430 108 516 108 C596 108 666 130 728 164 L792 162 L818 138 L836 138 L822 168 C848 175 862 190 864 214 L848 228 L774 232 A56 56 0 0 0 662 232 L338 232 A56 56 0 0 0 226 232 L126 229 Z"
        fill="url(#cc-car-body-fill)"
      />
      <!-- Sharp upper beltline & canopy rim highlight -->
      <path
        d="M138 197 C174 182 238 170 306 164 C356 128 432 109 516 109 C592 109 660 130 724 164 L810 163"
        stroke="url(#cc-car-rim-stroke)"
        stroke-width="2"
        stroke-linecap="round"
      />
      <!-- Side aero intake & greenhouse accent line -->
      <path
        d="M372 158 C416 128 468 119 524 119 C576 119 628 134 674 160 C606 162 454 162 372 158 Z"
        fill="#0d041d"
        fill-opacity="0.72"
        stroke="#c084fc"
        stroke-opacity="0.32"
        stroke-width="1.2"
      />
      <!-- Sleek front headlamp & rear LED tail slit -->
      <path d="M168 189 L224 183 L204 191 Z" fill="#f3e8ff" fill-opacity="0.75"/>
      <path d="M824 181 L856 184 L852 190 L822 187 Z" fill="#e879f9" fill-opacity="0.68"/>
      <!-- Minimal wheel arch shadows -->
      <circle cx="282" cy="226" r="46" fill="#0c041a" stroke="#c084fc" stroke-opacity="0.32" stroke-width="1.5"/>
      <circle cx="282" cy="226" r="27" fill="none" stroke="#d8b4fe" stroke-opacity="0.22" stroke-width="1.2"/>
      <circle cx="718" cy="226" r="48" fill="#0c041a" stroke="#c084fc" stroke-opacity="0.32" stroke-width="1.5"/>
      <circle cx="718" cy="226" r="28" fill="none" stroke="#d8b4fe" stroke-opacity="0.22" stroke-width="1.2"/>
    </svg>
  </div>

  <div class="cc-splash-center">
    <div class="cc-splash-logo-wrap">
      <img
        class="cc-splash-logo"
        src="/assets/aistudio/image_fd1cff11.png"
        alt="ClutchCraft XR"
        width="1024"
        height="1536"
        decoding="async"
        fetchpriority="high"
      />
      <span class="cc-splash-logo-sheen" aria-hidden="true"></span>
    </div>

    <div class="cc-splash-loader">
      <div
        class="cc-splash-bar-track"
        role="progressbar"
        aria-label="Loading ClutchCraft XR"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow="0"
      >
        <div class="cc-splash-bar-fill"></div>
      </div>
    </div>
  </div>
`;

export function createOpeningSplashElement(): HTMLElement {
  const el = document.createElement('section');
  el.id = 'cc-opening-screen';
  el.className = 'cc-opening-screen';
  el.setAttribute('aria-label', 'ClutchCraft XR Opening Screen');
  el.dataset.phase = 'active';
  el.innerHTML = OPENING_SPLASH_HTML;
  return el;
}

export class OpeningSplash {
  private el: HTMLElement;
  private barTrackEl: HTMLElement | null;
  private barFillEl: HTMLElement | null;
  private textEl: HTMLElement | null;

  private phase: OpeningSplashPhase = 'active';
  private progress = 0.08;
  private startMs: number;
  private minDurationMs: number;
  private maxDurationMs: number;
  private exitDurationMs: number;
  private onComplete?: () => void;

  private readyToFinish = false;
  private minTimer: number | null = null;
  private maxTimer: number | null = null;
  private exitTimer: number | null = null;
  private rampRaf: number | null = null;
  private disposed = false;

  constructor(container?: HTMLElement, options: OpeningSplashOptions = {}) {
    const existing =
      typeof document !== 'undefined'
        ? document.getElementById('cc-opening-screen')
        : null;
    if (existing) {
      this.el = existing;
      if (!existing.querySelector('.cc-splash-bar-fill')) {
        existing.innerHTML = OPENING_SPLASH_HTML;
      }
    } else {
      this.el = createOpeningSplashElement();
      (container ?? (typeof document !== 'undefined' ? document.body : null))?.appendChild(
        this.el
      );
    }

    this.barTrackEl = this.el.querySelector('.cc-splash-bar-track');
    this.barFillEl = this.el.querySelector('.cc-splash-bar-fill');
    this.textEl = this.el.querySelector('.cc-splash-text');

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false);

    this.minDurationMs = prefersReducedMotion
      ? 300
      : Math.max(0, options.minDurationMs ?? 1450);
    this.maxDurationMs = Math.max(
      this.minDurationMs + 250,
      options.maxDurationMs ?? 3800
    );
    this.exitDurationMs = prefersReducedMotion
      ? 120
      : Math.max(80, options.exitDurationMs ?? 440);
    this.onComplete = options.onComplete;
    this.startMs = performance.now();

    if (options.skipImmediately) {
      this.skip();
      return;
    }

    if (typeof document !== 'undefined') {
      document.body.dataset.splash = 'active';
    }
    this.el.hidden = false;
    this.el.dataset.phase = 'active';
    this.renderProgress(this.progress);
    this.bindInteractions();
    this.startProgressAnimation();

    if (typeof window !== 'undefined') {
      this.minTimer = window.setTimeout(() => {
        if (this.readyToFinish) {
          this.beginExit();
        }
      }, this.minDurationMs);

      this.maxTimer = window.setTimeout(() => {
        this.readyToFinish = true;
        this.setProgress(1);
        this.beginExit();
      }, this.maxDurationMs);
    }
  }

  getPhase(): OpeningSplashPhase {
    return this.phase;
  }

  getProgress(): number {
    return this.progress;
  }

  setProgress(fraction: number, label?: string): void {
    if (this.disposed || this.phase === 'done') return;
    const clamped = Math.max(this.progress, Math.min(1, Number.isFinite(fraction) ? fraction : 0));
    this.progress = clamped;
    this.renderProgress(clamped);
    if (label && this.textEl) {
      this.textEl.textContent = label;
    }
  }

  complete(): void {
    if (this.disposed || this.phase !== 'active') return;
    this.readyToFinish = true;
    this.setProgress(1);
    const elapsed = performance.now() - this.startMs;
    if (elapsed >= this.minDurationMs) {
      this.beginExit();
    }
  }

  skip(): void {
    if (this.disposed || this.phase === 'done') return;
    this.clearTimers();
    this.progress = 1;
    this.renderProgress(1);
    this.finalize();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearTimers();
    this.unbindInteractions();
    if (typeof document !== 'undefined' && document.body.dataset.splash !== 'done') {
      document.body.dataset.splash = 'done';
    }
  }

  private renderProgress(fraction: number): void {
    const pct = Math.round(fraction * 100);
    if (this.barFillEl) {
      this.barFillEl.style.transform = `scaleX(${fraction.toFixed(4)})`;
    }
    if (this.barTrackEl) {
      this.barTrackEl.setAttribute('aria-valuenow', String(pct));
    }
  }

  private startProgressAnimation(): void {
    if (typeof requestAnimationFrame === 'undefined') return;
    const tick = () => {
      if (this.disposed || this.phase !== 'active') return;
      const elapsed = performance.now() - this.startMs;
      const targetFloor = this.readyToFinish
        ? 1.0
        : Math.min(0.92, 0.14 + (elapsed / Math.max(600, this.minDurationMs)) * 0.78);
      if (targetFloor > this.progress) {
        this.progress = this.progress + (targetFloor - this.progress) * 0.18;
        if (this.readyToFinish && 1 - this.progress < 0.015) {
          this.progress = 1;
        }
        this.renderProgress(this.progress);
      }
      if (this.progress < 0.999) {
        this.rampRaf = requestAnimationFrame(tick);
      } else {
        this.rampRaf = null;
      }
    };
    this.rampRaf = requestAnimationFrame(tick);
  }

  private beginExit(): void {
    if (this.disposed || this.phase !== 'active') return;
    this.phase = 'exiting';
    this.progress = 1;
    this.renderProgress(1);
    this.el.dataset.phase = 'exiting';
    if (typeof document !== 'undefined') {
      document.body.dataset.splash = 'exiting';
    }
    if (typeof window !== 'undefined') {
      this.exitTimer = window.setTimeout(() => {
        this.finalize();
      }, this.exitDurationMs);
    } else {
      this.finalize();
    }
  }

  private finalize(): void {
    if (this.disposed || this.phase === 'done') return;
    this.phase = 'done';
    this.clearTimers();
    this.unbindInteractions();
    this.el.dataset.phase = 'done';
    this.el.hidden = true;
    if (typeof document !== 'undefined') {
      document.body.dataset.splash = 'done';
    }
    this.onComplete?.();
  }

  private handlePointerSkip = (): void => {
    if (this.phase !== 'active') return;
    if (this.readyToFinish && performance.now() - this.startMs >= 320) {
      this.beginExit();
    }
  };

  private handleKeySkip = (ev: KeyboardEvent): void => {
    if (this.phase !== 'active') return;
    if (
      (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Escape') &&
      this.readyToFinish &&
      performance.now() - this.startMs >= 320
    ) {
      ev.preventDefault();
      this.beginExit();
    }
  };

  private bindInteractions(): void {
    this.el.addEventListener('pointerdown', this.handlePointerSkip, {passive: true});
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.handleKeySkip);
    }
  }

  private unbindInteractions(): void {
    this.el.removeEventListener('pointerdown', this.handlePointerSkip);
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.handleKeySkip);
    }
  }

  private clearTimers(): void {
    if (this.minTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.minTimer);
      this.minTimer = null;
    }
    if (this.maxTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.maxTimer);
      this.maxTimer = null;
    }
    if (this.exitTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.exitTimer);
      this.exitTimer = null;
    }
    if (this.rampRaf !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rampRaf);
      this.rampRaf = null;
    }
  }
}
