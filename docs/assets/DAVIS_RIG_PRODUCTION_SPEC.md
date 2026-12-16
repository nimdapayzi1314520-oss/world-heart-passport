# Davis Rig — M3.5 Production Specification

## Intent

Create Davis as a grounded contemporary adult who belongs to the established *World Heart Passport* tone. He must work in medium-shot and close conversational framing, retain readable facial/eye-line information, and stand naturally while filming. Do not radically redesign him, over-style clothing, or shift him into fantasy/cyberpunk territory.

## Deliverable

- File: `assets/3d/characters/davis_rig.glb`
- Root: `M3_5_DAVIS_ROOT` (accepted alias: `DAVIS_ROOT`)
- Unit/orientation: meters, `+Y` up, `-Z` forward, applied root scale 1,1,1.
- Target height: approximately 1.80–1.90m; compatible with player eye-line and the existing dialogue camera.

## Rig and clips

Use the same conventional humanoid minimum as the player: hips/spine/chest/neck/head, arms/hands, legs/feet; facial bones or blendshapes are preferred but not a M3.5 import requirement. Include at least one skeleton and one skinned mesh.

- `Idle`: calm filming/standing loop, useful before the first encounter.
- `Dialogue`: restrained speaking posture, usable across the approved canonical line without lip-sync dependency.

Clip names are case-insensitive only. Both clips must be present in the GLB animation groups. The runtime turns Davis toward the player during dialogue; preserve a stable forward orientation.

## Materials

Use final PBR materials and embedded/packed texture data. Every renderable mesh must have a material and resolved texture. Facial readability must survive an evening Midtown lighting setup; avoid pure-black clothing detail and highly reflective skin.
