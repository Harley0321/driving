import test from 'node:test';
import assert from 'node:assert/strict';
import {InputManager} from './InputManager';

type Listener = (event: unknown) => void;

function createFakeEventTarget() {
  const listeners = new Map<string, Set<Listener>>();
  return {
    addEventListener(type: string, listener: Listener) {
      const set = listeners.get(type) ?? new Set<Listener>();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener(type: string, listener: Listener) {
      listeners.get(type)?.delete(listener);
    },
    dispatch(type: string, event: unknown = {}) {
      for (const listener of [...(listeners.get(type) ?? [])]) listener(event);
    },
  };
}

test('blur clears keyboard, steering and multi-touch pedal inputs immediately', () => {
  const previousWindow = (globalThis as {window?: unknown}).window;
  const previousDocument = (globalThis as {document?: unknown}).document;
  const fakeWindow = createFakeEventTarget();
  const fakeDocument = createFakeEventTarget();
  (globalThis as {window: unknown}).window = fakeWindow;
  (globalThis as {document: unknown}).document = fakeDocument;

  const input = new InputManager();
  try {
    input.setActive(true);
    input.saveCalibration({...input.getCalibration(), enabled: false});
    fakeWindow.dispatch('keydown', {
      code: 'KeyW',
      shiftKey: false,
      stopPropagation() {},
      preventDefault() {},
    });
    input.setTouchSteer(0.8);
    input.setTouchThrottle(0.9);
    input.setTouchBrake(0.6);
    input.setTouchClutch(0.7);

    const beforeBlur = input.sample(1 / 60, 0, 200);
    assert.ok(beforeBlur.throttle > 0.85);
    assert.equal(beforeBlur.steer > 0, true);
    assert.ok(beforeBlur.brake > 0.55);
    assert.ok(beforeBlur.clutchDepressed > 0.65);

    fakeWindow.dispatch('blur');
    const afterBlur = input.sample(1 / 60, 0, 200);
    assert.equal(afterBlur.throttle, 0);
    assert.equal(afterBlur.brake, 0);
    assert.equal(afterBlur.clutchDepressed, 0);
    assert.equal(afterBlur.steer, 0);

    // Leaving the driving screen (including pause) must also clear the state.
    input.setTouchThrottle(1);
    input.setTouchBrake(1);
    input.setTouchClutch(1);
    input.setTouchSteer(-1);
    input.setActive(false);
    input.setActive(true);
    const afterDeactivation = input.sample(1 / 60, 0, 200);
    assert.equal(afterDeactivation.throttle, 0);
    assert.equal(afterDeactivation.brake, 0);
    assert.equal(afterDeactivation.clutchDepressed, 0);
    assert.equal(afterDeactivation.steer, 0);

    fakeWindow.dispatch('keydown', {
      code: 'KeyW',
      shiftKey: false,
      stopPropagation() {},
      preventDefault() {},
    });
    assert.ok(input.sample(1 / 60, 0, 200).throttle > 0);
    input.resetControls();
    assert.equal(input.sample(1 / 60, 0, 200).throttle, 0);
  } finally {
    input.dispose();
    if (previousWindow === undefined) {
      delete (globalThis as {window?: unknown}).window;
    } else {
      (globalThis as {window?: unknown}).window = previousWindow;
    }
    if (previousDocument === undefined) {
      delete (globalThis as {document?: unknown}).document;
    } else {
      (globalThis as {document?: unknown}).document = previousDocument;
    }
  }
});
