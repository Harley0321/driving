import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldStartSoftwareRenderLoop} from './softwareRenderLoop';

test('software render loop starts only when all prerequisites are ready', () => {
  assert.equal(shouldStartSoftwareRenderLoop({
    isSoftwareGl: true,
    loopActive: false,
    isDisposed: false,
    rendererAvailable: true,
    xrPresenting: false,
  }), true);
});

test('software render loop remains retryable while renderer is unavailable', () => {
  assert.equal(shouldStartSoftwareRenderLoop({
    isSoftwareGl: true,
    loopActive: false,
    isDisposed: false,
    rendererAvailable: false,
    xrPresenting: false,
  }), false);
});

test('software render loop does not start during XR presentation', () => {
  assert.equal(shouldStartSoftwareRenderLoop({
    isSoftwareGl: true,
    loopActive: false,
    isDisposed: false,
    rendererAvailable: true,
    xrPresenting: true,
  }), false);
});

test('software render loop does not start twice or after disposal', () => {
  const base = {
    isSoftwareGl: true,
    loopActive: false,
    isDisposed: false,
    rendererAvailable: true,
    xrPresenting: false,
  };
  assert.equal(shouldStartSoftwareRenderLoop({...base, loopActive: true}), false);
  assert.equal(shouldStartSoftwareRenderLoop({...base, isDisposed: true}), false);
  assert.equal(shouldStartSoftwareRenderLoop({...base, isSoftwareGl: false}), false);
});
