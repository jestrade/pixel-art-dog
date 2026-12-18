# 3D realism

Status: approved 2026-12-18. The generated dogs were later replaced by three model files (see `src/render3d/dogBreeds.js`).

Intent: make the 3D house look realistic, inspired by Saltline (as adapted in `threejs-demo`), in dry weather.

Goals: warm morning sun, cloudy sky used as image-based light, haze, procedural materials, rounded furniture, real-looking vegetation, furry dogs, and a cinematic final pass.

Non-goals: rain, puddles, wet floors, downloaded models, the scanned dog. Nothing changes in `src/game` or the 2D version.

Constraints: the house stays data, all nine rooms stay readable from above, breeds and actions keep working, and touch devices run at a lower quality.

## Approaches

1. Adapt Saltline's techniques to the current house (chosen): no downloads, keeps the house data.
2. Light and effects only: faster, but the furniture still looks like boxes.
3. Downloaded models: more detail, but heavier, and each must be fitted to the collision footprints.

## Design patterns

- Forces: materials and device quality vary; the house data and the game stay stable.
- Pattern: Facade. `createEnvironment` and `createPost` hide the sky, light and effect passes from the page. Materials are a data registry, like the furniture builders.
- Cost accepted: new modules in `src/render3d/`.
- Considered and rejected: Strategy per quality level, because one number is enough.
