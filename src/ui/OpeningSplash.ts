import {OpeningMusicPlayer} from './openingMusic';

export type OpeningSplashPhase = 'active' | 'exiting' | 'done';

export const OPENING_BRAND_TEXT = 'ClutchCraft XR';

export interface OpeningSplashOptions {
  /** Brand wordmark text to reveal letter by letter and read aloud. */
  brandText?: string;
  /** Interval (ms) between adding each letter. Defaults to adaptive timing inside minDurationMs. */
  letterDelayMs?: number;
  /** Enable spoken voice reading the opening logo via Web Speech API (default true). */
  voiceEnabled?: boolean;
  /** Enable procedural opening background music via Web Audio API (default respects stored music pref). */
  musicEnabled?: boolean;
  /** Minimum branded hold (ms) to avoid a flash before the main menu transition. */
  minDurationMs?: number;
  /** Slow-start threshold (ms) before status changes; it never dismisses the splash. */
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
      <svg class="cc-splash-emblem" viewBox="0 0 240 160" fill="none" aria-hidden="true">
        <path d="M20 112 L27 91 Q30 82 42 78 L68 71 L88 45 Q94 36 106 36 H138 Q151 36 160 46 L181 71 L205 78 Q218 82 220 94 V111 Q220 122 208 122 H194 A20 20 0 0 0 154 122 H84 A20 20 0 0 0 44 122 H31 Q20 122 20 112Z" fill="#A855F7" stroke="#E9D5FF" stroke-width="2"/>
        <path d="M91 70 L108 49 H137 L156 70Z" fill="#1B0938" stroke="#38BDF8" stroke-width="2"/>
        <circle cx="68" cy="122" r="13" fill="#0C041C" stroke="#38BDF8" stroke-width="4"/>
        <circle cx="176" cy="122" r="13" fill="#0C041C" stroke="#38BDF8" stroke-width="4"/>
      </svg>
      <h1
        class="cc-splash-logo cc-splash-wordmark"
        aria-label="${OPENING_BRAND_TEXT}"
        data-brand="${OPENING_BRAND_TEXT}"
      >${OPENING_BRAND_TEXT}</h1>
    </div>

    <div class="cc-splash-loader">
      <div
        class="cc-splash-bar-track"
        role="progressbar"
        aria-label="Loading ${OPENING_BRAND_TEXT}"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow="0"
      >
        <div class="cc-splash-bar-fill"></div>
      </div>
      <p class="cc-splash-text" role="status" aria-live="polite">Preparing the driving world and main menu…</p>
      <button
        type="button"
        class="cc-splash-sound-btn"
        aria-label="Toggle opening music and voice"
        aria-pressed="true"
      >
        <svg class="cc-splash-sound-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
        </svg>
        <span class="cc-splash-sound-label">Music On</span>
      </button>
    </div>
  </div>
`;

function pickPreferredVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;
  const englishVoices = voices.filter((v) =>
    typeof v.lang === 'string' && v.lang.toLowerCase().startsWith('en')
  );
  const pool = englishVoices.length > 0 ? englishVoices : voices;
  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    let score = 0;
    const lang = (v.lang || '').toLowerCase();
    const name = (v.name || '').toLowerCase();
    if (lang === 'en-us' || lang === 'en_us') score += 4;
    else if (lang.startsWith('en-gb') || lang.startsWith('en_gb')) score += 3;
    else if (lang.startsWith('en')) score += 2;
    if (v.localService) score += 2;
    if (/natural|neural|google|samantha|daniel|aria|jenny|alex/.test(name)) score += 3;
    if (v.default) score += 1;
    return score;
  };
  let best = pool[0];
  let bestScore = scoreVoice(best);
  for (let i = 1; i < pool.length; i++) {
    const s = scoreVoice(pool[i]);
    if (s > bestScore) {
      best = pool[i];
      bestScore = s;
    }
  }
  return best ?? null;
}

export function createOpeningSplashElement(): HTMLElement {
  const el = document.createElement('section');
  el.id = 'cc-opening-screen';
  el.className = 'cc-opening-screen';
  el.setAttribute('aria-label', `${OPENING_BRAND_TEXT} Opening Screen`);
  el.dataset.phase = 'active';
  el.innerHTML = OPENING_SPLASH_HTML;
  return el;
}

export class OpeningSplash {
  private el: HTMLElement;
  private wordmarkEl: HTMLElement | null;
  private barTrackEl: HTMLElement | null;
  private barFillEl: HTMLElement | null;
  private textEl: HTMLElement | null;
  private soundBtnEl: HTMLElement | null;
  private soundLabelEl: HTMLElement | null;

  private readonly brandText: string;
  private readonly voiceEnabled: boolean;
  private readonly letterDelayMs: number;
  private readonly music: OpeningMusicPlayer;
  private revealedCount = 0;

  private phase: OpeningSplashPhase = 'active';
  private progress = 0.08;
  private startMs: number;
  private minDurationMs: number;
  private maxDurationMs: number;
  private exitDurationMs: number;
  private onComplete?: () => void;
  private extraCompleteListeners: Array<() => void> = [];

  private readyToFinish = false;
  private minTimer: number | null = null;
  private maxTimer: number | null = null;
  private exitTimer: number | null = null;
  private letterTimer: number | null = null;
  private voiceDelayTimer: number | null = null;
  private rampRaf: number | null = null;
  private disposed = false;

  private speechAttempted = false;
  private speechStarted = false;
  private speechFinished = false;
  private gestureUnlockBound = false;
  private voicesChangedListener: (() => void) | null = null;

  constructor(container?: HTMLElement, options: OpeningSplashOptions = {}) {
    this.brandText =
      typeof options.brandText === 'string' && options.brandText.trim().length > 0
        ? options.brandText
        : OPENING_BRAND_TEXT;
    this.voiceEnabled = options.voiceEnabled !== false;
    this.music = new OpeningMusicPlayer({
      enabled: options.musicEnabled,
      onStateChange: () => this.syncSoundButton(),
    });

    const existing =
      typeof document !== 'undefined'
        ? document.getElementById('cc-opening-screen')
        : null;
    if (existing) {
      this.el = existing;
      if (
        !existing.querySelector('.cc-splash-bar-fill') ||
        !existing.querySelector('.cc-splash-wordmark') ||
        !existing.querySelector('.cc-splash-sound-btn') ||
        !existing.querySelector('.cc-splash-text')
      ) {
        existing.innerHTML = OPENING_SPLASH_HTML;
      }
    } else {
      this.el = createOpeningSplashElement();
      (container ?? (typeof document !== 'undefined' ? document.body : null))?.appendChild(
        this.el
      );
    }

    this.wordmarkEl = this.el.querySelector('.cc-splash-wordmark');
    this.barTrackEl = this.el.querySelector('.cc-splash-bar-track');
    this.barFillEl = this.el.querySelector('.cc-splash-bar-fill');
    this.textEl = this.el.querySelector('.cc-splash-text');
    this.soundBtnEl = this.el.querySelector('.cc-splash-sound-btn');
    this.soundLabelEl = this.el.querySelector('.cc-splash-sound-label');

    if (this.wordmarkEl) {
      this.wordmarkEl.setAttribute('aria-label', this.brandText);
      this.wordmarkEl.dataset.brand = this.brandText;
      const visibleBrand = (this.wordmarkEl.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (visibleBrand !== this.brandText) {
        this.wordmarkEl.textContent = this.brandText;
      }
      // The static HTML wordmark is already visible while JavaScript initializes.
      this.revealedCount = this.brandText.length;
      this.wordmarkEl.dataset.revealed = String(this.revealedCount);
      this.wordmarkEl.dataset.complete = '1';
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false);

    this.minDurationMs = prefersReducedMotion
      ? 360
      : Math.max(0, options.minDurationMs ?? 850);
    this.maxDurationMs = Math.max(
      this.minDurationMs + 250,
      options.maxDurationMs ?? 4600
    );
    this.exitDurationMs = prefersReducedMotion
      ? 120
      : Math.max(80, options.exitDurationMs ?? 440);

    const charCount = Math.max(1, this.brandText.length);
    const adaptiveDelay = Math.max(
      2,
      Math.min(96, Math.floor((this.minDurationMs * 0.54) / charCount))
    );
    this.letterDelayMs = prefersReducedMotion
      ? 10
      : Math.max(2, options.letterDelayMs ?? adaptiveDelay);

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
    this.music.start();
    this.syncSoundButton();
    this.scheduleOpeningVoice();

    if (typeof window !== 'undefined') {
      this.minTimer = window.setTimeout(() => {
        if (this.readyToFinish) {
          this.beginExit();
        }
      }, this.minDurationMs);

      this.maxTimer = window.setTimeout(() => {
        if (this.phase !== 'active' || this.readyToFinish) return;
        // A slow device must keep the brand and progress visible until the
        // application signals that the main menu is initialized.
        this.setProgress(
          0.92,
          'Still loading the main menu… This screen will remain until the game is ready.'
        );
      }, this.maxDurationMs);
    }
  }

  getPhase(): OpeningSplashPhase {
    return this.phase;
  }

  getProgress(): number {
    return this.progress;
  }

  getBrandText(): string {
    return this.brandText;
  }

  getRevealedCount(): number {
    return this.revealedCount;
  }

  getRevealedText(): string {
    return this.brandText.slice(0, this.revealedCount);
  }

  hasAttemptedVoice(): boolean {
    return this.speechAttempted;
  }

  isMusicEnabled(): boolean {
    return this.music.isEnabled();
  }

  isMusicPlaying(): boolean {
    return this.music.isPlaying();
  }

  onFinish(listener: () => void): void {
    if (this.phase === 'done') {
      listener();
      return;
    }
    this.extraCompleteListeners.push(listener);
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
    this.setProgress(1, 'Main menu ready — starting…');
    const elapsed = performance.now() - this.startMs;
    if (elapsed >= this.minDurationMs) {
      this.revealAllLetters();
      this.beginExit();
    }
  }

  skip(): void {
    if (this.disposed || this.phase === 'done') return;
    this.clearTimers();
    this.revealAllLetters();
    this.stopVoice();
    this.music.dispose();
    this.progress = 1;
    this.renderProgress(1);
    this.finalize();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearTimers();
    this.unbindInteractions();
    this.unbindGestureVoiceUnlock();
    this.detachVoicesChanged();
    this.music.dispose();
    if (!this.speechFinished) {
      this.stopVoice();
    }
    if (typeof document !== 'undefined' && document.body.dataset.splash !== 'done') {
      document.body.dataset.splash = 'done';
    }
  }

  private appendNextLetter(): void {
    if (this.revealedCount >= this.brandText.length) return;
    const idx = this.revealedCount;
    const ch = this.brandText[idx];
    this.revealedCount += 1;

    if (this.wordmarkEl && typeof document !== 'undefined') {
      const span = document.createElement('span');
      const isSpace = ch === ' ';
      const spaceIdx = this.brandText.lastIndexOf(' ');
      const isAccent = !isSpace && spaceIdx >= 0 && idx > spaceIdx;
      span.className = isSpace
        ? 'cc-splash-letter cc-splash-space'
        : isAccent
          ? 'cc-splash-letter cc-accent'
          : 'cc-splash-letter';
      span.setAttribute('aria-hidden', 'true');
      span.dataset.index = String(idx);
      span.textContent = isSpace ? '\u00A0' : ch;
      this.wordmarkEl.appendChild(span);
      this.wordmarkEl.dataset.revealed = String(this.revealedCount);
      if (this.revealedCount >= this.brandText.length) {
        this.wordmarkEl.dataset.complete = '1';
      }
    }
  }

  private revealAllLetters(): void {
    while (this.revealedCount < this.brandText.length) {
      this.appendNextLetter();
    }
    if (this.letterTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.letterTimer);
      this.letterTimer = null;
    }
  }

  private startLetterByLetterReveal(): void {
    if (this.brandText.length === 0) return;
    // Reveal the first letter immediately so the opening screen never sits blank
    this.appendNextLetter();
    if (this.revealedCount >= this.brandText.length || typeof window === 'undefined') {
      this.revealAllLetters();
      return;
    }

    const scheduleStep = () => {
      if (this.disposed || this.phase === 'done' || this.revealedCount >= this.brandText.length) {
        this.letterTimer = null;
        return;
      }
      this.letterTimer = window.setTimeout(() => {
        if (this.disposed || this.phase === 'done') return;
        this.appendNextLetter();
        if (this.revealedCount < this.brandText.length) {
          scheduleStep();
        } else {
          this.letterTimer = null;
        }
      }, this.letterDelayMs);
    };
    scheduleStep();
  }

  private scheduleOpeningVoice(): void {
    if (!this.voiceEnabled || typeof window === 'undefined') return;
    const synth = (window as unknown as {speechSynthesis?: SpeechSynthesis}).speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return;

    this.bindGestureVoiceUnlock();

    const voices = synth.getVoices?.() ?? [];
    if (voices.length > 0) {
      this.trySpeakBrand(false);
      return;
    }

    // Some browsers populate speechSynthesis voices asynchronously right after page load
    const onVoices = () => {
      this.detachVoicesChanged();
      if (!this.disposed && !this.speechStarted && !this.speechFinished) {
        this.trySpeakBrand(false);
      }
    };
    this.voicesChangedListener = onVoices;
    synth.addEventListener?.('voiceschanged', onVoices);

    this.voiceDelayTimer = window.setTimeout(() => {
      this.voiceDelayTimer = null;
      this.detachVoicesChanged();
      if (!this.disposed && !this.speechStarted && !this.speechFinished) {
        this.trySpeakBrand(false);
      }
    }, 180);
  }

  private trySpeakBrand(fromUserGesture: boolean): void {
    if (!this.voiceEnabled || this.disposed || this.speechFinished) return;
    if (!fromUserGesture && this.speechAttempted) return;
    if (fromUserGesture && this.speechStarted) return;
    if (typeof window === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;

    const synth = (window as unknown as {speechSynthesis?: SpeechSynthesis}).speechSynthesis;
    if (!synth || typeof synth.speak !== 'function') return;

    try {
      this.speechAttempted = true;
      if (fromUserGesture) {
        synth.cancel?.();
      }
      const utterance = new SpeechSynthesisUtterance(this.brandText);
      utterance.lang = 'en-US';
      utterance.rate = 0.96;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      const voices = synth.getVoices?.() ?? [];
      const preferred = pickPreferredVoice(voices);
      if (preferred) {
        utterance.voice = preferred;
        if (preferred.lang) utterance.lang = preferred.lang;
      }

      utterance.onstart = () => {
        this.speechStarted = true;
        this.music.setVoiceDucking(true);
        this.unbindGestureVoiceUnlock();
      };
      utterance.onend = () => {
        this.speechFinished = true;
        this.music.setVoiceDucking(false);
        this.unbindGestureVoiceUnlock();
      };
      utterance.onerror = () => {
        this.music.setVoiceDucking(false);
        // Keep gesture unlock active if browser blocked autoplay before interaction
      };

      synth.speak(utterance);
    } catch {
      // Ignore Web Speech API restrictions on unsupported devices
    }
  }

  private stopVoice(): void {
    this.music.setVoiceDucking(false);
    if (typeof window === 'undefined') return;
    const synth = (window as unknown as {speechSynthesis?: SpeechSynthesis}).speechSynthesis;
    try {
      if (synth && (synth.speaking || synth.pending)) {
        synth.cancel();
      }
    } catch {
      // Ignore cancellation errors
    }
  }

  private handleGestureVoiceUnlock = (): void => {
    if (this.disposed || this.speechStarted || this.speechFinished) {
      this.unbindGestureVoiceUnlock();
      return;
    }
    this.trySpeakBrand(true);
    this.unbindGestureVoiceUnlock();
  };

  private bindGestureVoiceUnlock(): void {
    if (this.gestureUnlockBound || typeof window === 'undefined') return;
    this.gestureUnlockBound = true;
    window.addEventListener('pointerdown', this.handleGestureVoiceUnlock, {
      passive: true,
      capture: true,
    });
    window.addEventListener('keydown', this.handleGestureVoiceUnlock, {
      capture: true,
    });
  }

  private unbindGestureVoiceUnlock(): void {
    if (!this.gestureUnlockBound || typeof window === 'undefined') return;
    this.gestureUnlockBound = false;
    window.removeEventListener('pointerdown', this.handleGestureVoiceUnlock, true);
    window.removeEventListener('keydown', this.handleGestureVoiceUnlock, true);
  }

  private detachVoicesChanged(): void {
    if (!this.voicesChangedListener || typeof window === 'undefined') return;
    const synth = (window as unknown as {speechSynthesis?: SpeechSynthesis}).speechSynthesis;
    synth?.removeEventListener?.('voiceschanged', this.voicesChangedListener);
    this.voicesChangedListener = null;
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
      const shouldContinue = this.readyToFinish
        ? this.progress < 0.999
        : this.progress < 0.92;
      if (shouldContinue) {
        this.rampRaf = requestAnimationFrame(tick);
      } else {
        // Leave no idle animation-frame loop running while slow loading continues.
        this.rampRaf = null;
      }
    };
    this.rampRaf = requestAnimationFrame(tick);
  }

  private beginExit(): void {
    if (this.disposed || this.phase !== 'active') return;
    this.revealAllLetters();
    this.music.fadeOutAndStop(this.exitDurationMs);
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
    this.revealAllLetters();
    this.music.dispose();
    this.el.dataset.phase = 'done';
    this.el.hidden = true;
    if (typeof document !== 'undefined') {
      document.body.dataset.splash = 'done';
    }
    this.onComplete?.();
    const extras = this.extraCompleteListeners.splice(0);
    for (const listener of extras) {
      listener();
    }
  }

  private syncSoundButton(): void {
    if (!this.soundBtnEl) return;
    const enabled = this.music.isEnabled();
    const needsUnlock = this.music.needsUnlock();
    const label = !enabled
      ? 'Music Off'
      : needsUnlock
        ? 'Tap for Sound'
        : 'Music On';
    if (this.soundLabelEl) {
      this.soundLabelEl.textContent = label;
    }
    this.soundBtnEl.dataset.state = !enabled
      ? 'off'
      : needsUnlock
        ? 'locked'
        : 'on';
    this.soundBtnEl.setAttribute('aria-pressed', enabled && !needsUnlock ? 'true' : 'false');
  }

  private handleSoundBtnClick = (ev: Event): void => {
    ev.stopPropagation();
    if (this.phase !== 'active') return;
    if (!this.music.isEnabled()) {
      this.music.setEnabled(true, true);
      if (!this.speechStarted && !this.speechFinished) {
        this.trySpeakBrand(true);
      }
    } else if (this.music.needsUnlock()) {
      this.music.unlockFromGesture();
      if (!this.speechStarted && !this.speechFinished) {
        this.trySpeakBrand(true);
      }
    } else {
      this.music.setEnabled(false, true);
    }
    this.syncSoundButton();
  };

  private handlePointerSkip = (): void => {
    if (this.phase !== 'active') return;
    const wasLocked = this.music.needsUnlock();
    this.music.unlockFromGesture();
    this.syncSoundButton();
    if (!this.speechStarted && !this.speechFinished) {
      this.trySpeakBrand(true);
    }
    if (!wasLocked && this.readyToFinish && performance.now() - this.startMs >= 320) {
      this.beginExit();
    }
  };

  private handleKeySkip = (ev: KeyboardEvent): void => {
    if (this.phase !== 'active') return;
    this.music.unlockFromGesture();
    this.syncSoundButton();
    if (!this.speechStarted && !this.speechFinished) {
      this.trySpeakBrand(true);
    }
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
    this.soundBtnEl?.addEventListener('click', this.handleSoundBtnClick);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.handleKeySkip);
    }
  }

  private unbindInteractions(): void {
    this.el.removeEventListener('pointerdown', this.handlePointerSkip);
    this.soundBtnEl?.removeEventListener('click', this.handleSoundBtnClick);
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
    if (this.letterTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.letterTimer);
      this.letterTimer = null;
    }
    if (this.voiceDelayTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.voiceDelayTimer);
      this.voiceDelayTimer = null;
    }
    if (this.rampRaf !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rampRaf);
      this.rampRaf = null;
    }
  }
}
