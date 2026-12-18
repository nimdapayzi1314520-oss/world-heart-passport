# World Heart Passport 3D — Stage 3 Report

Stage: `3 — FORMAL DAVIS / MAIN-NPC PIPELINE`
Status: `PASS`
Closed: 2026-08-28

## Scope control

Stage 3 changed only the formal Davis asset, its independent actor replacement
path, reusable Idle/Dialogue NPC animation lifecycle, acceptance tooling and
evidence. It did not add Day 2 content, rewrite the canonical dialogue, alter save
schema, replace Times Square or touch locked CG/media hashes.

## Accepted deliverable

- Editable packed source: `assets/3d/source/characters/davis/davis_source.blend`
- Runtime GLB: `assets/3d/characters/davis_rig.glb`
- Source SHA-256: `d2da34e09a3f95f2951d7bfb91bbacb1efb8d840865783b81f0f79031989f8ed`
- Final SHA-256: `2d1769c5cc4c3fda30d203eb2a0367ce2c84f21db9ae2915a4de26b726534f6f`
- Provenance: `assets/3d/characters/DAVIS_ASSET_PROVENANCE`
- Evidence: `M3.5_EVIDENCE/STAGE_3_DAVIS`

This is a distinct adult Davis character with an MPFB humanoid rig, traceable CC0
inputs, final packed materials, exact `Idle`/`Dialogue` clips and a project-authored
unbranded camera/strap kit. It is not the existing primitive Davis proxy.

## Clean import statistics

- Blender: 5.2.0 LTS
- Meshes: 15
- Armatures / bones: 1 / 53
- Skinned meshes: 7
- Triangles: 92,336
- Materials / resolved textures: 13 / 13
- Maximum texture dimension: 2048 px
- Loaded idle height: 1.819m
- Ground minimum: 0.0023m
- Orientation: `upDot=1`, `forwardDot=1`
- Exact actions: `Idle`, `Dialogue`
- Validation errors: 0

## Visual repair record

Initial evidence correctly failed visual review despite a structurally valid GLB:
the camera had been bone-parented before final-rig adoption and exported scattered
behind the body; the boot upper also penetrated the trouser cuff. The production
script was repaired to bind the coherent camera kit to the final rest-pose rig,
place it on the chest, separate shirt/trouser/waist materials and fit shoes beneath
the cuffs. All eight evidence views were regenerated after that repair.

## Runtime integration

- Davis now owns an independent `davis_proxy_root` / `davis_formal_root` pair under
  one story entity, separate from the Times Square environment root.
- A failed/missing candidate retains the unchanged development proxy.
- Only a validated `READY` result disposes the proxy and enables formal Davis.
- `FormalNpcAnimator` supplies reusable Idle <-> Dialogue weighted transitions.
- `FormalDavisInteraction` is connected as `IDLE/PROMPT/DIALOGUE/COMPLETE`.
- Davis turns his `-Z` forward toward the player, enters Dialogue for the approved
  line and returns to Idle without owning or mutating story/save state.

## Verification

- TypeScript: PASS
- Vitest: 24 files; 52 PASS; 1 existing aggregate all-three-assets item skipped
- Real GLB test: PASS
- `pnpm formal:check:davis`: PASS
- `pnpm formal:check:davis:production`: PASS with clean Blender re-import
- Production build: PASS; Vite transformed 2,767 modules and the server bundle completed
- Aggregate production gate: correctly BLOCKED only by missing `times_square_day1.glb`
- Browser: Player `READY`; Davis `READY`; Times Square `MISSING`
- Canonical encounter: PASS
- Existing checkpoint: 5/10 -> 6/10
- Next guidance: Heartline Hotel
- Browser warnings/errors: none
- Locked media tests: PASS through the full suite

## Remaining blocker and authority

`assets/3d/scenes/times_square_day1.glb` is still absent. The visible Midtown world
therefore remains a development proxy/panorama and aggregate `formal3DReady` remains
false. Stage 3 PASS is not M3.5 completion and not Production Visual PASS.

Allowed to proceed: `YES — Stage 4 New York world kit only`.

Do not start Day 2. The next hard target is the formal Times Square/world-kit
pipeline and its collision, navigation, spawn, Davis anchor, camera and performance
acceptance contract.
