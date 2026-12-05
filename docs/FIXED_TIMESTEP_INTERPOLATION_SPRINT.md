# Agile Fixed-Timestep and Render-Interpolation Sprint

## Goal
Make simulation behavior independent of display refresh rate and reduce camera judder caused by uneven render-frame deltas.

## Implementation
- All devices use a 60 Hz fixed simulation step (1/60 second).
- The frame accumulator supports up to five catch-up steps per rendered frame.
- Frame delta is clamped to 250 ms; excess backlog is discarded to prevent a spiral of death.
- The software-rendering paced loop uses the same simulation clock as hardware WebGL.
- The driving camera stores previous/current fixed-step poses and interpolates position and orientation using the accumulator remainder.
- The accumulator and interpolation history reset when the document is backgrounded.

## Validation
- Unit tests cover partial-frame accumulation, multi-step catch-up, overload caps, invalid deltas, and reset behavior.
- Existing game tests and the production TypeScript/build pipeline must pass.
- Automated checks do not prove a target-device frame-rate improvement. Device profiling is still required for FPS, frame-time percentiles, thermal behavior, and touch-input latency.

## Scope limits
This improves simulation timing and camera smoothness. It does not automatically resolve GPU bottlenecks, shader compilation stalls, memory pressure, asset loading, audio-device faults, or network/server issues. Those require separate profiling and targeted sprints.
