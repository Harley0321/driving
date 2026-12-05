export interface SoftwareRenderLoopState {
  isSoftwareGl: boolean;
  loopActive: boolean;
  isDisposed: boolean;
  rendererAvailable: boolean;
  xrPresenting: boolean;
}

/**
 * A software-paced render loop may start only when its renderer can actually
 * be driven. Keep this predicate separate so lifecycle regressions are tested.
 */
export function shouldStartSoftwareRenderLoop(state: SoftwareRenderLoopState): boolean {
  return (
    state.isSoftwareGl &&
    !state.loopActive &&
    !state.isDisposed &&
    state.rendererAvailable &&
    !state.xrPresenting
  );
}
