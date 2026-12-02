import {
  DisplayLayoutClass,
  SafeGestureInsets,
  TouchCockpitFitMetrics,
  classifyDisplayLayout,
  computeSafeGestureInsets,
  computeTouchCockpitFitMetrics,
  isPortraitDisplayLayout,
  isSystemGestureEdgeTouch,
  shouldPromptRotateLandscape,
} from '../sim/touchLayout.ts';

export interface DisplayViewportSnapshot {
  width: number;
  height: number;
  isTouchDevice: boolean;
  isLandscape: boolean;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  layout: DisplayLayoutClass;
  safeInsets: SafeGestureInsets;
  gestureInsets: SafeGestureInsets;
  cockpitFit: TouchCockpitFitMetrics;
  portraitPromptVisible: boolean;
}

interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener?(type: string, listener: () => void): void;
}

interface ScreenOrientationLike {
  lock?(orientation: string): Promise<void>;
  unlock?(): void;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

export class DisplayManager {
  private onViewportChange?: (snapshot: DisplayViewportSnapshot) => void;
  private onVisibilityChange?: (hidden: boolean) => void;

  private gameState = 'title';
  private dismissedPortraitPrompt = false;
  private wakeLockSentinel: WakeLockSentinelLike | null = null;
  private wakeLockRequestInFlight = false;

  private rafPending = 0;
  private settleTimer = 0;
  private safeProbeEl: HTMLDivElement | null = null;
  private cachedSnapshot: DisplayViewportSnapshot;
  private disposed = false;

  private readonly boundScheduleSync = (): void => {
    this.scheduleSync();
  };

  private readonly boundOrientationSync = (): void => {
    this.scheduleSync();
    if (typeof window !== 'undefined') {
      window.clearTimeout(this.settleTimer);
      // Mobile browsers often settle visualViewport/inset dimensions ~120ms after orientationchange
      this.settleTimer = window.setTimeout(() => {
        this.scheduleSync();
      }, 140);
    }
  };

  private readonly boundFullscreenChange = (): void => {
    this.scheduleSync();
    if (this.gameState === 'playing') {
      void this.ensureWakeLock();
    }
  };

  private readonly boundVisibilityChange = (): void => {
    const hidden = typeof document !== 'undefined' ? document.hidden : false;
    if (!hidden && this.gameState === 'playing') {
      void this.ensureWakeLock();
      this.scheduleSync();
    } else if (hidden) {
      void this.releaseWakeLock();
    }
    this.onVisibilityChange?.(hidden);
  };

  private readonly boundTouchEdgeStart = (event: TouchEvent): void => {
    this.handleEdgeGestureGuard(event, true);
  };

  private readonly boundTouchEdgeMove = (event: TouchEvent): void => {
    this.handleEdgeGestureGuard(event, false);
  };

  constructor(callbacks?: {
    onViewportChange?: (snapshot: DisplayViewportSnapshot) => void;
    onVisibilityChange?: (hidden: boolean) => void;
  }) {
    this.onViewportChange = callbacks?.onViewportChange;
    this.onVisibilityChange = callbacks?.onVisibilityChange;
    this.ensureSafeProbe();
    this.cachedSnapshot = this.computeSnapshot();
    this.bindListeners();
    this.applySnapshot(this.cachedSnapshot);
  }

  public getSnapshot(): DisplayViewportSnapshot {
    return this.cachedSnapshot;
  }

  public setGameState(nextState: string): void {
    const prevState = this.gameState;
    this.gameState = nextState;

    if (nextState === 'playing' && prevState !== 'playing') {
      this.dismissedPortraitPrompt = false;
      void this.ensureWakeLock();
    } else if (nextState !== 'playing') {
      void this.releaseWakeLock();
    }

    this.syncNow();
  }

  public dismissPortraitPrompt(): void {
    this.dismissedPortraitPrompt = true;
    this.syncNow();
  }

  public async enterImmersiveLandscape(): Promise<boolean> {
    const isTouch = this.detectTouchCapability();
    const fullscreenOk = await this.requestFullscreen();

    if (isTouch) {
      await this.lockLandscapeOrientation();
    }
    if (this.gameState === 'playing') {
      await this.ensureWakeLock();
    }
    this.scheduleSync();
    return fullscreenOk;
  }

  public async toggleFullscreen(): Promise<boolean> {
    if (this.isFullscreen()) {
      await this.exitFullscreen();
      return false;
    }
    return this.enterImmersiveLandscape();
  }

  public async requestFullscreen(): Promise<boolean> {
    if (typeof document === 'undefined') return false;
    if (this.isFullscreen()) return true;

    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: (options?: unknown) => Promise<void> | void;
      webkitRequestFullScreen?: (options?: unknown) => Promise<void> | void;
    };

    try {
      if (typeof root.requestFullscreen === 'function') {
        await root.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        return true;
      }
      if (typeof root.webkitRequestFullscreen === 'function') {
        await Promise.resolve(root.webkitRequestFullscreen());
        return true;
      }
      if (typeof root.webkitRequestFullScreen === 'function') {
        await Promise.resolve(root.webkitRequestFullScreen());
        return true;
      }
    } catch {
      try {
        if (typeof root.requestFullscreen === 'function') {
          await root.requestFullscreen();
          return true;
        }
      } catch {
        return false;
      }
    }
    return false;
  }

  public async exitFullscreen(): Promise<void> {
    if (typeof document === 'undefined' || !this.isFullscreen()) return;
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    try {
      if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await Promise.resolve(doc.webkitExitFullscreen());
      }
    } catch {
      // Ignore user/browser gesture cancellation
    } finally {
      this.unlockOrientation();
      this.scheduleSync();
    }
  }

  public isFullscreen(): boolean {
    if (typeof document === 'undefined') return false;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitCurrentFullScreenElement?: Element | null;
    };
    const standalone =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: standalone)').matches);
    return Boolean(
      doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.webkitCurrentFullScreenElement ||
        standalone
    );
  }

  public isFullscreenSupported(): boolean {
    if (typeof document === 'undefined') return false;
    const doc = document as Document & { webkitFullscreenEnabled?: boolean };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: unknown;
      webkitRequestFullScreen?: unknown;
    };
    return Boolean(
      doc.fullscreenEnabled ||
        doc.webkitFullscreenEnabled ||
        typeof root.requestFullscreen === 'function' ||
        typeof root.webkitRequestFullscreen === 'function' ||
        typeof root.webkitRequestFullScreen === 'function'
    );
  }

  public async lockLandscapeOrientation(): Promise<boolean> {
    if (typeof screen === 'undefined') return false;
    const orientation = (screen as Screen & { orientation?: ScreenOrientationLike }).orientation;
    if (!orientation || typeof orientation.lock !== 'function') return false;
    try {
      await orientation.lock('landscape');
      return true;
    } catch {
      try {
        await orientation.lock('landscape-primary');
        return true;
      } catch {
        return false;
      }
    }
  }

  public unlockOrientation(): void {
    if (typeof screen === 'undefined') return;
    const orientation = (screen as Screen & { orientation?: ScreenOrientationLike }).orientation;
    try {
      orientation?.unlock?.();
    } catch {
      // Safe no-op on browsers that disallow unlock outside fullscreen
    }
  }

  public async ensureWakeLock(): Promise<boolean> {
    if (this.disposed || typeof navigator === 'undefined' || typeof document === 'undefined') {
      return false;
    }
    if (document.hidden || this.gameState !== 'playing') return false;
    if (this.wakeLockSentinel && !this.wakeLockSentinel.released) return true;
    if (this.wakeLockRequestInFlight) return false;

    const nav = navigator as Navigator & {
      wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      return false;
    }

    this.wakeLockRequestInFlight = true;
    try {
      const sentinel = await nav.wakeLock.request('screen');
      if (this.disposed || this.gameState !== 'playing' || document.hidden) {
        await sentinel.release().catch(() => undefined);
        return false;
      }
      this.wakeLockSentinel = sentinel;
      sentinel.addEventListener?.('release', () => {
        if (this.wakeLockSentinel === sentinel) {
          this.wakeLockSentinel = null;
        }
      });
      return true;
    } catch {
      return false;
    } finally {
      this.wakeLockRequestInFlight = false;
    }
  }

  public async releaseWakeLock(): Promise<void> {
    const sentinel = this.wakeLockSentinel;
    this.wakeLockSentinel = null;
    if (!sentinel) return;
    try {
      if (!sentinel.released) {
        await sentinel.release();
      }
    } catch {
      // Ignore already released wake lock
    }
  }

  public syncNow(): DisplayViewportSnapshot {
    const next = this.computeSnapshot();
    const prev = this.cachedSnapshot;
    this.cachedSnapshot = next;
    this.applySnapshot(next);

    const changed =
      prev.width !== next.width ||
      prev.height !== next.height ||
      prev.layout !== next.layout ||
      prev.isTouchDevice !== next.isTouchDevice ||
      prev.isFullscreen !== next.isFullscreen ||
      prev.portraitPromptVisible !== next.portraitPromptVisible ||
      prev.gestureInsets.top !== next.gestureInsets.top ||
      prev.gestureInsets.right !== next.gestureInsets.right ||
      prev.gestureInsets.bottom !== next.gestureInsets.bottom ||
      prev.gestureInsets.left !== next.gestureInsets.left;

    if (changed) {
      this.onViewportChange?.(next);
    }
    return next;
  }

  public scheduleSync(): void {
    if (this.disposed || typeof window === 'undefined') return;
    if (this.rafPending) return;
    this.rafPending = window.requestAnimationFrame(() => {
      this.rafPending = 0;
      if (!this.disposed) {
        this.syncNow();
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    if (typeof window !== 'undefined') {
      if (this.rafPending) {
        window.cancelAnimationFrame(this.rafPending);
        this.rafPending = 0;
      }
      window.clearTimeout(this.settleTimer);
      window.removeEventListener('resize', this.boundScheduleSync);
      window.removeEventListener('orientationchange', this.boundOrientationSync);
      window.visualViewport?.removeEventListener('resize', this.boundScheduleSync);
      window.visualViewport?.removeEventListener('scroll', this.boundScheduleSync);
    }
    if (typeof screen !== 'undefined') {
      const orientation = (screen as Screen & { orientation?: ScreenOrientationLike }).orientation;
      orientation?.removeEventListener?.('change', this.boundOrientationSync);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('fullscreenchange', this.boundFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', this.boundFullscreenChange);
      document.removeEventListener('visibilitychange', this.boundVisibilityChange);
      document.removeEventListener('touchstart', this.boundTouchEdgeStart, true);
      document.removeEventListener('touchmove', this.boundTouchEdgeMove, true);
    }
    this.safeProbeEl?.remove();
    this.safeProbeEl = null;
    void this.releaseWakeLock();
  }

  private bindListeners(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.boundScheduleSync, { passive: true });
      window.addEventListener('orientationchange', this.boundOrientationSync, { passive: true });
      window.visualViewport?.addEventListener('resize', this.boundScheduleSync, { passive: true });
      window.visualViewport?.addEventListener('scroll', this.boundScheduleSync, { passive: true });
    }
    if (typeof screen !== 'undefined') {
      const orientation = (screen as Screen & { orientation?: ScreenOrientationLike }).orientation;
      orientation?.addEventListener?.('change', this.boundOrientationSync);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', this.boundFullscreenChange);
      document.addEventListener('webkitfullscreenchange', this.boundFullscreenChange);
      document.addEventListener('visibilitychange', this.boundVisibilityChange);
      document.addEventListener('touchstart', this.boundTouchEdgeStart, {
        capture: true,
        passive: false,
      });
      document.addEventListener('touchmove', this.boundTouchEdgeMove, {
        capture: true,
        passive: false,
      });
    }
  }

  private handleEdgeGestureGuard(event: TouchEvent, isStart: boolean): void {
    if (this.gameState !== 'playing' || !this.cachedSnapshot.isTouchDevice) return;
    if (event.touches.length === 0) return;

    const target = event.target as HTMLElement | null;
    if (
      target &&
      target.closest(
        'button, a, input, select, .cc-modal-card, .cc-drawer-panel, .cc-quick-switchers, .cc-hud-tech-strip'
      )
    ) {
      return;
    }

    // Pinch-to-zoom guard on multi-touch driving controls
    if (event.touches.length > 1) {
      const inCockpit = Boolean(target?.closest('.cc-touch-cockpit'));
      if (!inCockpit && event.cancelable) {
        event.preventDefault();
      }
      return;
    }

    const touch = event.touches[0];
    if (
      isSystemGestureEdgeTouch(
        touch.clientX,
        touch.clientY,
        this.cachedSnapshot.width,
        this.cachedSnapshot.height,
        isStart ? 18 : 22
      ) &&
      event.cancelable
    ) {
      event.preventDefault();
    }
  }

  private ensureSafeProbe(): void {
    if (typeof document === 'undefined' || this.safeProbeEl) return;
    const probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = [
      'position:fixed',
      'left:0',
      'top:0',
      'width:0',
      'height:0',
      'visibility:hidden',
      'pointer-events:none',
      'padding-top:env(safe-area-inset-top, 0px)',
      'padding-right:env(safe-area-inset-right, 0px)',
      'padding-bottom:env(safe-area-inset-bottom, 0px)',
      'padding-left:env(safe-area-inset-left, 0px)',
    ].join(';');
    document.body?.appendChild(probe);
    this.safeProbeEl = probe;
  }

  private readRawSafeAreaInsets(): SafeGestureInsets {
    if (typeof window === 'undefined' || !this.safeProbeEl) {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    }
    const style = window.getComputedStyle(this.safeProbeEl);
    const parsePx = (raw: string): number => {
      const n = Number.parseFloat(raw);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
    };
    return {
      top: parsePx(style.paddingTop),
      right: parsePx(style.paddingRight),
      bottom: parsePx(style.paddingBottom),
      left: parsePx(style.paddingLeft),
    };
  }

  private detectTouchCapability(): boolean {
    if (typeof window === 'undefined') return false;
    const coarse =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const anyCoarse =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(any-pointer: coarse)').matches;
    const hasTouchPoints = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
    const hasTouchEvent = 'ontouchstart' in window;
    return Boolean(coarse || (anyCoarse && hasTouchPoints) || (hasTouchEvent && hasTouchPoints));
  }

  private readViewportDimensions(): { width: number; height: number } {
    if (typeof window === 'undefined') {
      return { width: 1280, height: 720 };
    }
    const vv = window.visualViewport;
    const width = Math.max(
      1,
      Math.round(vv?.width ?? window.innerWidth ?? document.documentElement.clientWidth ?? 1280)
    );
    const height = Math.max(
      1,
      Math.round(vv?.height ?? window.innerHeight ?? document.documentElement.clientHeight ?? 720)
    );
    return { width, height };
  }

  private computeSnapshot(): DisplayViewportSnapshot {
    const { width, height } = this.readViewportDimensions();
    const isTouchDevice = this.detectTouchCapability();
    const layout = classifyDisplayLayout(width, height, isTouchDevice);
    if (!isPortraitDisplayLayout(layout)) {
      this.dismissedPortraitPrompt = false;
    }

    const safeInsets = this.readRawSafeAreaInsets();
    const gestureInsets = computeSafeGestureInsets(safeInsets, layout, isTouchDevice);
    const cockpitFit = computeTouchCockpitFitMetrics(width, height, gestureInsets, layout);
    const isFullscreen = this.isFullscreen();
    const fullscreenSupported = this.isFullscreenSupported();
    const portraitPromptVisible = shouldPromptRotateLandscape(
      layout,
      this.gameState,
      isTouchDevice,
      this.dismissedPortraitPrompt
    );

    return {
      width,
      height,
      isTouchDevice,
      isLandscape: width >= height,
      isFullscreen,
      fullscreenSupported,
      layout,
      safeInsets,
      gestureInsets,
      cockpitFit,
      portraitPromptVisible,
    };
  }

  private applySnapshot(snapshot: DisplayViewportSnapshot): void {
    if (typeof document === 'undefined') return;
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--cc-vw', `${snapshot.width}px`);
    rootStyle.setProperty('--cc-vh', `${snapshot.height}px`);
    rootStyle.setProperty('--cc-safe-top', `${snapshot.safeInsets.top}px`);
    rootStyle.setProperty('--cc-safe-right', `${snapshot.safeInsets.right}px`);
    rootStyle.setProperty('--cc-safe-bottom', `${snapshot.safeInsets.bottom}px`);
    rootStyle.setProperty('--cc-safe-left', `${snapshot.safeInsets.left}px`);
    rootStyle.setProperty('--cc-gesture-top', `${snapshot.gestureInsets.top}px`);
    rootStyle.setProperty('--cc-gesture-right', `${snapshot.gestureInsets.right}px`);
    rootStyle.setProperty('--cc-gesture-bottom', `${snapshot.gestureInsets.bottom}px`);
    rootStyle.setProperty('--cc-gesture-left', `${snapshot.gestureInsets.left}px`);
    rootStyle.setProperty('--cc-cockpit-scale', String(snapshot.cockpitFit.scaleFactor));

    const body = document.body;
    if (body) {
      body.dataset.deviceLayout = snapshot.layout;
      body.dataset.touchDevice = snapshot.isTouchDevice ? '1' : '0';
      body.dataset.fullscreen = snapshot.isFullscreen ? '1' : '0';
      body.dataset.portraitPrompt = snapshot.portraitPromptVisible ? '1' : '0';
    }
  }
}
