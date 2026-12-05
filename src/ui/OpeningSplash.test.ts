import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {afterEach, describe, it} from 'node:test';
import {
  OPENING_BRAND_TEXT,
  OPENING_SPLASH_HTML,
  OpeningSplash,
  createOpeningSplashElement,
} from './OpeningSplash';

interface MockElement {
  tag: string;
  id: string;
  className: string;
  hidden: boolean;
  dataset: Record<string, string>;
  style: Record<string, string>;
  attributes: Map<string, string>;
  listeners: Map<string, Set<(...args: unknown[]) => void>>;
  children: MockElement[];
  textContent: string;
  innerHTML: string;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  appendChild(child: MockElement): MockElement;
  addEventListener(type: string, fn: (...args: unknown[]) => void): void;
  removeEventListener(type: string, fn: (...args: unknown[]) => void): void;
  querySelector(selector: string): MockElement | null;
}

function makeMockElement(tag = 'div'): MockElement {
  let innerHtmlValue = '';
  const el: MockElement = {
    tag,
    id: '',
    className: '',
    hidden: false,
    dataset: {},
    style: {},
    attributes: new Map<string, string>(),
    listeners: new Map<string, Set<(...args: unknown[]) => void>>(),
    children: [],
    textContent: tag === 'p' ? 'Loading...' : '',
    get innerHTML() {
      return innerHtmlValue;
    },
    set innerHTML(val: string) {
      innerHtmlValue = val;
      if (val === '') {
        el.children = [];
      }
    },
    setAttribute(name: string, value: string) {
      el.attributes.set(name, value);
    },
    getAttribute(name: string) {
      return el.attributes.get(name) ?? null;
    },
    appendChild(child: MockElement) {
      el.children.push(child);
      return child;
    },
    addEventListener(type: string, fn: (...args: unknown[]) => void) {
      let set = el.listeners.get(type);
      if (!set) {
        set = new Set();
        el.listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener(type: string, fn: (...args: unknown[]) => void) {
      el.listeners.get(type)?.delete(fn);
    },
    querySelector(selector: string): MockElement | null {
      const cls = selector.startsWith('.') ? selector.slice(1) : selector;
      return (
        el.children.find((c: MockElement) => c.className.split(/\s+/).includes(cls)) ?? null
      );
    },
  };
  return el;
}

interface MockUtterance {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  volume: number;
  voice: SpeechSynthesisVoice | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

function installDomEnv(options: {withVoices?: SpeechSynthesisVoice[]} = {}) {
  const originalDocument = (globalThis as Record<string, unknown>).document;
  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalRaf = (globalThis as Record<string, unknown>).requestAnimationFrame;
  const originalCancelRaf = (globalThis as Record<string, unknown>).cancelAnimationFrame;
  const originalUtterance = (globalThis as Record<string, unknown>).SpeechSynthesisUtterance;

  const body = makeMockElement('body');
  const existingById = new Map<string, MockElement>();
  const windowListeners = new Map<string, Set<(...args: unknown[]) => void>>();

  const spokenUtterances: MockUtterance[] = [];
  let cancelCount = 0;

  const mockDocument = {
    body,
    getElementById(id: string) {
      return existingById.get(id) ?? null;
    },
    createElement(tag: string) {
      const root = makeMockElement(tag);
      if (tag === 'section') {
        const wordmark = makeMockElement('h1');
        wordmark.className = 'cc-splash-logo cc-splash-wordmark';
        const track = makeMockElement('div');
        track.className = 'cc-splash-bar-track';
        track.setAttribute('aria-valuenow', '0');
        const fill = makeMockElement('div');
        fill.className = 'cc-splash-bar-fill';
        const soundBtn = makeMockElement('button');
        soundBtn.className = 'cc-splash-sound-btn';
        const soundLabel = makeMockElement('span');
        soundLabel.className = 'cc-splash-sound-label';
        soundLabel.textContent = 'Music On';
        soundBtn.appendChild(soundLabel);
        const text = makeMockElement('p');
        text.className = 'cc-splash-text';
        text.textContent = 'Loading...';
        root.appendChild(wordmark);
        root.appendChild(track);
        root.appendChild(fill);
        root.appendChild(soundBtn);
        root.appendChild(soundLabel);
        root.appendChild(text);
      }
      return root;
    },
  };

  let nextTimerId = 1;
  const activeTimers = new Map<number, ReturnType<typeof setTimeout>>();

  const synthListeners = new Map<string, Set<() => void>>();
  const mockSpeechSynthesis = {
    speaking: false,
    pending: false,
    getVoices: () => options.withVoices ?? [],
    speak: (utterance: MockUtterance) => {
      spokenUtterances.push(utterance);
      mockSpeechSynthesis.speaking = true;
      utterance.onstart?.();
    },
    cancel: () => {
      cancelCount += 1;
      mockSpeechSynthesis.speaking = false;
      mockSpeechSynthesis.pending = false;
    },
    addEventListener: (type: string, fn: () => void) => {
      let set = synthListeners.get(type);
      if (!set) {
        set = new Set();
        synthListeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener: (type: string, fn: () => void) => {
      synthListeners.get(type)?.delete(fn);
    },
  };

  class MockSpeechSynthesisUtterance implements MockUtterance {
    text: string;
    lang = 'en-US';
    rate = 1;
    pitch = 1;
    volume = 1;
    voice: SpeechSynthesisVoice | null = null;
    onstart: (() => void) | null = null;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(text = '') {
      this.text = text;
    }
  }

  const originalAudioContext = (globalThis as Record<string, unknown>).AudioContext;
  let nextIntervalId = 1;
  const activeIntervals = new Map<number, ReturnType<typeof setInterval>>();
  let startedOscillatorCount = 0;
  let audioClosedCount = 0;
  const masterGainTargets: number[] = [];

  const makeParam = (initial = 0) => ({
    value: initial,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime(val: number) {
      masterGainTargets.push(val);
    },
  });

  class MockAudioContext {
    state: AudioContextState = 'running';
    currentTime = 0.05;
    sampleRate = 48000;
    destination = {};
    private listeners = new Map<string, Set<() => void>>();

    createGain() {
      return {
        gain: makeParam(0),
        connect() {},
      };
    }
    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: makeParam(800),
        Q: makeParam(1),
        connect() {},
      };
    }
    createDynamicsCompressor() {
      return {
        threshold: makeParam(-16),
        knee: makeParam(12),
        ratio: makeParam(3.5),
        attack: makeParam(0.01),
        release: makeParam(0.16),
        connect() {},
      };
    }
    createOscillator() {
      return {
        type: 'sine',
        frequency: makeParam(220),
        connect() {},
        start() {
          startedOscillatorCount += 1;
        },
        stop() {},
      };
    }
    createBuffer(_ch: number, length: number) {
      const data = new Float32Array(length);
      return {
        getChannelData: () => data,
      };
    }
    createBufferSource() {
      return {
        buffer: null,
        connect() {},
        start() {},
        stop() {},
      };
    }
    addEventListener(type: string, fn: () => void) {
      let set = this.listeners.get(type);
      if (!set) {
        set = new Set();
        this.listeners.set(type, set);
      }
      set.add(fn);
    }
    removeEventListener(type: string, fn: () => void) {
      this.listeners.get(type)?.delete(fn);
    }
    resume() {
      this.state = 'running';
      return Promise.resolve();
    }
    close() {
      audioClosedCount += 1;
      this.state = 'closed';
      return Promise.resolve();
    }
  }

  const mockWindow = {
    AudioContext: MockAudioContext,
    matchMedia: () => ({matches: false}),
    speechSynthesis: mockSpeechSynthesis,
    setTimeout: (fn: () => void, ms: number) => {
      const id = nextTimerId++;
      const handle = setTimeout(fn, ms);
      activeTimers.set(id, handle);
      return id;
    },
    clearTimeout: (id: number) => {
      const handle = activeTimers.get(id);
      if (handle) {
        clearTimeout(handle);
        activeTimers.delete(id);
      }
    },
    setInterval: (fn: () => void, ms: number) => {
      const id = nextIntervalId++;
      const handle = setInterval(fn, ms);
      activeIntervals.set(id, handle);
      return id;
    },
    clearInterval: (id: number) => {
      const handle = activeIntervals.get(id);
      if (handle) {
        clearInterval(handle);
        activeIntervals.delete(id);
      }
    },
    addEventListener: (type: string, fn: (...args: unknown[]) => void) => {
      let set = windowListeners.get(type);
      if (!set) {
        set = new Set();
        windowListeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener: (type: string, fn: (...args: unknown[]) => void) => {
      windowListeners.get(type)?.delete(fn);
    },
  };

  (globalThis as Record<string, unknown>).document = mockDocument;
  (globalThis as Record<string, unknown>).window = mockWindow;
  (globalThis as Record<string, unknown>).AudioContext = MockAudioContext;
  (globalThis as Record<string, unknown>).requestAnimationFrame = () => 0;
  (globalThis as Record<string, unknown>).cancelAnimationFrame = () => {};
  (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = MockSpeechSynthesisUtterance;

  return {
    body,
    spokenUtterances,
    masterGainTargets,
    getStartedOscillatorCount: () => startedOscillatorCount,
    getAudioClosedCount: () => audioClosedCount,
    getCancelCount: () => cancelCount,
    triggerVoicesChanged: () => {
      synthListeners.get('voiceschanged')?.forEach((fn) => fn());
    },
    restore() {
      for (const handle of activeTimers.values()) {
        clearTimeout(handle);
      }
      activeTimers.clear();
      for (const handle of activeIntervals.values()) {
        clearInterval(handle);
      }
      activeIntervals.clear();
      (globalThis as Record<string, unknown>).document = originalDocument;
      (globalThis as Record<string, unknown>).window = originalWindow;
      (globalThis as Record<string, unknown>).AudioContext = originalAudioContext;
      (globalThis as Record<string, unknown>).requestAnimationFrame = originalRaf;
      (globalThis as Record<string, unknown>).cancelAnimationFrame = originalCancelRaf;
      (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = originalUtterance;
    },
  };
}

let cleanupDom: (() => void) | null = null;

afterEach(() => {
  cleanupDom?.();
  cleanupDom = null;
});

describe('OpeningSplash markup and branding hygiene', () => {
  it('renders a letters-only ClutchCraft XR opening wordmark with progress bar and racing backdrop', () => {
    assert.ok(OPENING_SPLASH_HTML.includes('cc-splash-wordmark'));
    assert.ok(OPENING_SPLASH_HTML.includes(`data-brand="${OPENING_BRAND_TEXT}"`));
    assert.equal(OPENING_SPLASH_HTML.includes('<img'), false);
    assert.ok(OPENING_SPLASH_HTML.includes(OPENING_BRAND_TEXT));
    assert.ok(OPENING_SPLASH_HTML.includes('role="progressbar"'));
    assert.ok(OPENING_SPLASH_HTML.includes('class="cc-splash-text"'));
    assert.equal(OPENING_SPLASH_HTML.includes('cc-splash-title'), false);
    assert.equal(OPENING_SPLASH_HTML.includes('Loading...'), false);
    assert.ok(OPENING_SPLASH_HTML.includes('cc-splash-car-silhouette'));
    assert.ok(OPENING_SPLASH_HTML.includes('cc-speed-line-1'));
    assert.ok(OPENING_SPLASH_HTML.includes('cc-speed-line-6'));
  });

  it('uses no real car brands or copyrighted racing game names', () => {
    const combined = `${OPENING_SPLASH_HTML} ${fs.readFileSync(
      path.resolve(process.cwd(), 'index.html'),
      'utf8'
    )}`.toLowerCase();

    const forbidden = [
      'ferrari',
      'porsche',
      'lamborghini',
      'bugatti',
      'mclaren',
      'bmw',
      'mercedes',
      'nissan',
      'toyota',
      'honda',
      'forza',
      'gran turismo',
      'need for speed',
      'asphalt',
      'mario kart',
    ];
    for (const term of forbidden) {
      assert.equal(combined.includes(term), false, `Forbidden term "${term}" found`);
    }
  });
});

describe('OpeningSplash letter-by-letter reveal, voice, and lifecycle', () => {
  it('shows the full game name immediately and keeps optional voice/music controls', async () => {
    const mockVoice = {
      name: 'Samantha',
      lang: 'en-US',
      localService: true,
      default: true,
      voiceURI: 'Samantha',
    } as SpeechSynthesisVoice;

    const env = installDomEnv({withVoices: [mockVoice]});
    cleanupDom = env.restore;

    const splash = new OpeningSplash(undefined, {
      letterDelayMs: 12,
      minDurationMs: 260,
      maxDurationMs: 1200,
      exitDurationMs: 60,
    });

    // The static HTML wordmark is complete before the module bundle is ready.
    assert.equal(splash.getRevealedCount(), OPENING_BRAND_TEXT.length);
    assert.equal(splash.getRevealedText(), OPENING_BRAND_TEXT);

    await new Promise((r) => setTimeout(r, 42));
    assert.equal(splash.getRevealedCount(), OPENING_BRAND_TEXT.length);
    assert.equal(splash.getRevealedText(), OPENING_BRAND_TEXT);

    const splashEl = env.body.children[0];
    const wordmark = splashEl.querySelector('.cc-splash-wordmark');
    assert.ok(wordmark);
    assert.equal(wordmark.textContent, OPENING_BRAND_TEXT);

    assert.equal(splash.hasAttemptedVoice(), true);
    assert.equal(env.spokenUtterances.length, 1);
    assert.equal(env.spokenUtterances[0].text, OPENING_BRAND_TEXT);
    assert.equal(env.spokenUtterances[0].voice?.name, 'Samantha');
    assert.equal(splash.isMusicPlaying(), true);
    assert.ok(env.getStartedOscillatorCount() > 0);
    // Ducks music softly while voice speaks, then restores volume when speech finishes
    assert.ok(env.masterGainTargets.includes(0.115));
    env.spokenUtterances[0].onend?.();
    assert.ok(env.masterGainTargets.includes(0.26));

    // Clicking the sound toggle mutes/unmutes opening music cleanly without dismissing splash
    const soundBtn = splashEl.querySelector('.cc-splash-sound-btn');
    assert.ok(soundBtn);
    soundBtn.listeners.get('click')?.forEach((fn) => fn({stopPropagation() {}}));
    assert.equal(splash.isMusicEnabled(), false);
    assert.equal(splash.getPhase(), 'active');
    soundBtn.listeners.get('click')?.forEach((fn) => fn({stopPropagation() {}}));
    assert.equal(splash.isMusicEnabled(), true);

    splash.dispose();
    assert.equal(env.getAudioClosedCount(), 1);
  });

  it('updates progress monotonically and transitions smoothly from active to exiting to done', async () => {
    const env = installDomEnv();
    cleanupDom = env.restore;

    let completedCount = 0;
    const splash = new OpeningSplash(undefined, {
      minDurationMs: 40,
      maxDurationMs: 1000,
      exitDurationMs: 80,
      voiceEnabled: false,
      musicEnabled: false,
      onComplete: () => {
        completedCount++;
      },
    });

    assert.equal(splash.getPhase(), 'active');
    assert.equal(env.body.dataset.splash, 'active');

    splash.setProgress(0.55);
    assert.equal(splash.getProgress(), 0.55);
    splash.setProgress(0.2); // must remain monotonic
    assert.equal(splash.getProgress(), 0.55);
    splash.setProgress(1.5); // must clamp to 1
    assert.equal(splash.getProgress(), 1);

    splash.complete();
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(splash.getPhase(), 'exiting');
    assert.equal(env.body.dataset.splash, 'exiting');

    await new Promise((r) => setTimeout(r, 120));
    assert.equal(splash.getPhase(), 'done');
    assert.equal(env.body.dataset.splash, 'done');
    assert.equal(completedCount, 1);

    const splashEl = env.body.children[0];
    assert.equal(splashEl.hidden, true);
    assert.equal(splashEl.querySelector('.cc-splash-bar-track')?.getAttribute('aria-valuenow'), '100');
    assert.equal(splash.getRevealedText(), OPENING_BRAND_TEXT);

    splash.dispose();
  });

  it('keeps the opening screen visible past the slow-load threshold until the menu is ready', async () => {
    const env = installDomEnv();
    cleanupDom = env.restore;

    let completed = false;
    const splash = new OpeningSplash(undefined, {
      minDurationMs: 20,
      maxDurationMs: 270,
      exitDurationMs: 80,
      voiceEnabled: false,
      musicEnabled: false,
      onComplete: () => {
        completed = true;
      },
    });

    await new Promise((r) => setTimeout(r, 380));
    assert.equal(splash.getPhase(), 'active');
    assert.equal(completed, false);
    assert.match(
      env.body.children[0].querySelector('.cc-splash-text')?.textContent ?? '',
      /Still loading the main menu/
    );

    splash.complete();
    await new Promise((r) => setTimeout(r, 140));
    assert.equal(splash.getPhase(), 'done');
    assert.equal(completed, true);
    splash.dispose();
  });

  it('bypasses immediately when skipImmediately is true', () => {
    const env = installDomEnv();
    cleanupDom = env.restore;

    let completed = false;
    const splash = new OpeningSplash(undefined, {
      skipImmediately: true,
      onComplete: () => {
        completed = true;
      },
    });

    assert.equal(splash.getPhase(), 'done');
    assert.equal(env.body.dataset.splash, 'done');
    assert.equal(completed, true);
    assert.equal(splash.getRevealedText(), OPENING_BRAND_TEXT);
    const el = createOpeningSplashElement();
    assert.equal(el.id, 'cc-opening-screen');
    splash.dispose();
  });
});

describe('Opening screen responsive CSS & static shell integration', () => {
  it('mounts responsive dark-purple letters-only splash shell with sound button in index.html, manifest, and CSS', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    const overlay = fs.readFileSync(path.resolve(process.cwd(), 'src/ui/OverlayUI.ts'), 'utf8');
    const manifest = fs.readFileSync(
      path.resolve(process.cwd(), 'public/manifest.webmanifest'),
      'utf8'
    );

    assert.ok(html.includes('id="cc-opening-screen"'));
    assert.ok(html.includes('data-splash="active"'));
    assert.ok(html.includes('role="progressbar"'));
    assert.ok(html.includes('cc-splash-wordmark'));
    assert.ok(html.includes('ClutchCraft <span class="cc-splash-static-accent">XR</span>'));
    assert.ok(html.includes('class="cc-splash-text"'));
    assert.ok(html.includes('cc-splash-sound-btn'));
    assert.ok(html.includes('color: #8b5cf6')); // primary dark-purple wordmark
    assert.ok(html.includes('cc-splash-static-accent { color: #7c3aed; }')); // XR accent stays purple
    assert.ok(html.includes('margin: 0; color: #a78bfa')); // loading text uses a readable purple
    assert.equal(html.includes('<img'), false);
    assert.equal(html.includes('cc-splash-title'), false);
    assert.equal(html.includes('>Loading...</p>'), false);
    assert.ok(html.includes('href="/assets/brand/clutchcraft-icon.png"'));
    assert.ok(html.includes('rel="apple-touch-icon"'));
    assert.ok(html.includes('rel="manifest"'));
    assert.ok(overlay.includes('/assets/brand/clutchcraft-icon.png'));
    assert.ok(manifest.includes('/assets/brand/clutchcraft-icon.png'));

    assert.ok(html.includes('cc-splash-bg-shine'));
    assert.ok(OPENING_SPLASH_HTML.includes('cc-splash-bg-shine'));
    assert.ok(OPENING_SPLASH_HTML.includes('cc-splash-sound-btn'));
    assert.ok(css.includes('.cc-opening-screen'));
    assert.ok(css.includes('.cc-splash-wordmark'));
    assert.ok(css.includes('.cc-splash-letter'));
    assert.ok(css.includes('.cc-splash-text'));
    assert.ok(css.includes('.cc-splash-emblem'));
    assert.ok(css.includes('@keyframes cc-splash-bar-shimmer'));
    assert.ok(css.includes('.cc-splash-sound-btn'));
    assert.ok(css.includes('#2e1065'));
    assert.ok(css.includes('#4c1d95'));
    assert.ok(css.includes('@keyframes cc-splash-letter-in'));
    assert.ok(css.includes('#31115e'));
    assert.ok(css.includes('@keyframes cc-splash-bg-shine'));
    assert.ok(css.includes('.cc-brand-badge'));
    assert.ok(css.includes('.cc-brand-wordmark .cc-accent'));
    assert.ok(css.includes('#5b189a'));
    assert.ok(css.includes('@keyframes cc-wordmark-shine'));
    assert.ok(css.includes('@keyframes cc-splash-logo-glow'));
    assert.ok(css.includes('@media (max-height: 480px)'));
    assert.ok(css.includes('@media (min-width: 768px) and (min-height: 600px)'));
    assert.ok(css.includes('@keyframes cc-splash-fade-up'));
    assert.ok(css.includes('@keyframes cc-speed-streak'));
    assert.ok(css.includes('var(--cc-safe-top)'));

    const workflow = fs.readFileSync(
      path.resolve(process.cwd(), '.github/workflows/build-apk.yml'),
      'utf8'
    );
    assert.ok(workflow.includes('fullSensor'));
    assert.ok(workflow.includes('android:windowSplashScreenAnimatedIcon'));
    assert.ok(workflow.includes('android:windowSplashScreenBrandingImage'));
    assert.ok(workflow.includes('cc_launch_background.xml'));
    assert.ok(workflow.includes('applyLaunchBackground'));
    assert.ok(workflow.includes('applyWebViewBackground'));
    assert.ok(workflow.includes('Color.rgb(12, 4, 28)'));
  });
});
