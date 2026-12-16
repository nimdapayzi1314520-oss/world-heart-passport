# World Heart Passport 3D — Stage 2 Report

Stage: `2 — FORMAL PLAYER CHARACTER`
Status: `PASS`
Closed: 2026-08-28

## Accepted deliverable

- Editable packed source: `assets/3d/source/characters/player/player_source.blend`
- Runtime GLB: `assets/3d/characters/player_rig.glb`
- Source SHA-256: `40ba70388ce2a4dece74fe9c5d458132312c27660f839f6425d0817bd0f67cb0`
- Final SHA-256: `4c4068778c3871f1fb4f0fb2dd123ab14bdc1dafcc570b38ad078d1d4356e617`
- Provenance: `assets/3d/characters/PLAYER_ASSET_PROVENANCE`
- Evidence: `M3.5_EVIDENCE/STAGE_2_PLAYER`

The accepted player is a Blender/MPFB-authored, skinned humanoid with final
materials/textures and exact `Idle`, `Walk`, `Run`, `Interact`, `Dialogue` clips.
It is not the procedural development proxy.

## Acceptance

- Semantic root and 53-bone game-engine rig: PASS
- Meter scale, grounding, +Y up and -Z forward: PASS
- Materials, packed textures and no missing texture references: PASS
- Five exact animation groups and runtime cross-fades: PASS
- Atomic `proxyRoot`/`formalRoot` replacement: PASS
- Formal locomotion remains in-place while navigation owns world movement: PASS
- Editable source/final hash and license records: PASS
- Blender clean re-import and production player gate: PASS
- Babylon runtime readiness and visual evidence: PASS
- Save/avatar schema regression: PASS; one accepted default formal appearance does
  not claim to implement every saved creator option.

## Authority

Stage 2 acceptance is player-only. It does not grant M3.5 Production Visual PASS
and does not certify Davis or the Times Square environment.

Allowed to proceed: `YES — Stage 3 only`.
