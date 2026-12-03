import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {afterEach, describe, it} from 'node:test';
import {
  OPENING_SPLASH_HTML,
  OpeningSplash,
  createOpeningSplashElement,
} from './OpeningSplash';

interface MockElement {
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
  const el: MockElement = {
    id: '',
    className: '',
    hidden: false,
    dataset: {},
    style: {},
    attributes: new Map<string, string>(),
    listeners: new Map<string, Set<(...args: unknown[]) => void>>(),
    children: [],
    textContent: tag === 'p' ? 'Loading...' : '',
    innerHTML: '',
    setAttribute(name: string, value: string) {
      this.attributes.set(name, value);
    },
    getAttribute(name: string) {
      return this.attributes.get(name) ?? null;
    },
    appendChild(child: MockElement) {
      this.children.push(child);
      return child;
    },
    addEventListener(type: string, fn: (...args: unknown[]) => void) {
      let set = this.listeners.get(type);
      if (!set) {
        set = new Set();
        this.listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener(type: string, fn: (...args: unknown[]) => void) {
      this.listeners.get(type)?.delete(fn);
    },
    querySelector(selector: string): MockElement | null {
      if (selector === '.cc-splash-bar-track') {
        return this.children.find((c) => c.className === 'cc-splash-bar-track') ?? null;
      }
      if (selector === '.cc-splash-bar-fill') {
        return this.children.find((c) => c.className === 'cc-splash-bar-fill') ?? null;
      }
      if (selector === '.cc-splash-text') {
        return this.children.find((c) => c.className === 'cc-splash-text') ?? null;
      }
      return null;
    },
  };
  return el;
}

function installDomEnv() {
  const originalDocument = (globalThis as Record<string, unknown>).document;
  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalRaf = (globalThis as Record<string, unknown>).requestAnimationFrame;
  const originalCancelRaf = (globalThis as Record<string, unknown>).cancelAnimationFrame;

  const body = makeMockElement('body');
  const existingById = new Map<string, MockElement>();
  const windowListeners = new Map<string, Set<(...args: unknown[]) => void>>();

  const mockDocument = {
    body,
    getElementById(id: string) {
      return existingById.get(id) ?? null;
    },
    createElement(tag: string) {
      const root = makeMockElement(tag);
      const track = makeMockElement('div');
      track.className = 'cc-splash-bar-track';
      track.setAttribute('aria-valuenow', '0');
      const fill = makeMockElement('div');
      fill.className = 'cc-splash-bar-fill';
      const text = makeMockElement('p');
      text.className = 'cc-splash-text';
      text.textContent = 'Loading...';
      root.appendChild(track);
      root.appendChild(fill);
      root.appendChild(text);
      return root;
    },
  };

  let nextTimerId = 1;
  const activeTimers = new Map<number, ReturnType<typeof setTimeout>>();

  const mockWindow = {
    matchMedia: () => ({matches: false}),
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
  (globalThis as Record<string, unknown>).requestAnimationFrame = () => 0;
  (globalThis as Record<string, unknown>).cancelAnimationFrame = () => {};

  return {
    body,
    restore() {
      for (const handle of activeTimers.values()) {
        clearTimeout(handle);
      }
      activeTimers.clear();
      (globalThis as Record<string, unknown>).document = originalDocument;
      (globalThis as Record<string, unknown>).window = originalWindow;
      (globalThis as Record<string, unknown>).requestAnimationFrame = originalRaf;
      (globalThis as Record<string, unknown>).cancelAnimationFrame = originalCancelRaf;
    },
  };
}

let cleanupDom: (() => void) | null = null;

afterEach(() => {
  cleanupDom?.();
  cleanupDom = null;
});

describe('OpeningSplash markup and branding hygiene', () => {
  it('contains only ClutchCraft XR game logo and progress bar with racing silhouette backdrop', () => {
    assert.ok(OPENING_SPLASH_HTML.includes('cc-splash-logo'));
    assert.ok(OPENING_SPLASH_HTML.includes('/assets/aistudio/image_fd1cff11.png'));
    assert.ok(OPENING_SPLASH_HTML.includes('role="progressbar"'));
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

describe('OpeningSplash lifecycle and progress transitions', () => {
  it('updates progress monotonically and transitions smoothly from active to exiting to done', async () => {
    const env = installDomEnv();
    cleanupDom = env.restore;

    let completedCount = 0;
    const splash = new OpeningSplash(undefined, {
      minDurationMs: 40,
      maxDurationMs: 1000,
      exitDurationMs: 80,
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

    splash.dispose();
  });

  it('exits via failsafe maxDurationMs even if complete() is not called', async () => {
    const env = installDomEnv();
    cleanupDom = env.restore;

    let completed = false;
    const splash = new OpeningSplash(undefined, {
      minDurationMs: 20,
      maxDurationMs: 270,
      exitDurationMs: 80,
      onComplete: () => {
        completed = true;
      },
    });

    await new Promise((r) => setTimeout(r, 420));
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
    const el = createOpeningSplashElement();
    assert.equal(el.id, 'cc-opening-screen');
    splash.dispose();
  });
});

describe('Opening screen responsive CSS & static shell integration', () => {
  it('mounts critical splash shell & app logo icons in index.html, showroom menu, manifest, and responsive CSS', () => {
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
    assert.equal(html.includes('cc-splash-title'), false);
    assert.equal(html.includes('>Loading...</p>'), false);
    assert.ok(html.includes('href="/assets/aistudio/image_fd1cff11.png"'));
    assert.ok(html.includes('rel="apple-touch-icon"'));
    assert.ok(html.includes('rel="manifest"'));
    assert.ok(html.includes('src="/assets/aistudio/image_fd1cff11.png"'));
    assert.ok(overlay.includes('/assets/aistudio/image_fd1cff11.png'));
    assert.ok(manifest.includes('/assets/aistudio/image_fd1cff11.png'));

    assert.ok(html.includes('cc-splash-logo-sheen'));
    assert.ok(html.includes('cc-splash-bg-shine'));
    assert.ok(OPENING_SPLASH_HTML.includes('cc-splash-logo-sheen'));
    assert.ok(OPENING_SPLASH_HTML.includes('cc-splash-bg-shine'));
    assert.ok(css.includes('.cc-opening-screen'));
    assert.ok(css.includes('#31115e'));
    assert.ok(css.includes('@keyframes cc-splash-bg-shine'));
    assert.ok(css.includes('.cc-brand-badge'));
    assert.ok(css.includes('.cc-brand-wordmark .cc-accent'));
    assert.ok(css.includes('#5b189a'));
    assert.ok(css.includes('@keyframes cc-wordmark-shine'));
    assert.ok(css.includes('@keyframes cc-splash-logo-glow'));
    assert.ok(css.includes('@keyframes cc-splash-logo-shine'));
    assert.ok(css.includes('@media (max-height: 480px)'));
    assert.ok(css.includes('@media (min-width: 768px) and (min-height: 600px)'));
    assert.ok(css.includes('@keyframes cc-splash-fade-up'));
    assert.ok(css.includes('@keyframes cc-speed-streak'));
    assert.ok(css.includes('var(--cc-safe-top)'));
  });
});
