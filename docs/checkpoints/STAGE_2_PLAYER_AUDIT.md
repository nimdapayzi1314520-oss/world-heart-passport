# Stage 2 — Formal Player Pipeline Audit

Audit date: 2026-08-27
Scope: player character only. Davis, Times Square, story, CG, UI architecture and save schema were not changed.

## Required runtime contract

`assets/3d/characters/player_rig.glb` must provide:

- semantic root `M3_5_PLAYER_ROOT` or `PLAYER_ROOT`;
- a genuine armature and at least one skinned mesh;
- adult height 1.5–2.2m, feet at Y=0, root scale 0.9–1.1, +Y up and visual forward -Z;
- assigned materials and resolved textures, preferably no larger than 2K;
- exact animation groups `Idle`, `Walk`, `Run`, `Interact`, `Dialogue`;
- no DEV_PROXY, placeholder, primitive-humanoid or temporary-toolchain markers;
- complete provenance and matching original/final SHA-256 records.

## Existing pipeline findings

| Concern | Before Stage 2 | Stage 2 action |
|---|---|---|
| Main player construction | `GameWorld` always instantiated the procedural `PlayerController`. | Kept the public controller interface; added an internal formal/proxy root pair and asynchronous formal-player load. |
| GLB path | Manifest and generic loader knew `assets/3d/characters/player_rig.glb`. | Added an isolated player loader that preserves the imported hierarchy and returns animation groups. |
| Atomic replacement | Scene roots could swap, but player had no atomic formal replacement. | Formal player enables only after validation; proxy is disposed only after a `READY` result. |
| Animation playback | Proxy used procedural limb rotation; `FormalAnimationStateMachine` was not connected to Babylon clips. | Added five-state Babylon AnimationGroup playback and weighted cross-fades. Interact is non-looping and returns to Idle. |
| Movement | Navigation owns XZ displacement; proxy also added vertical bob. Heading assumed the opposite visual forward. | Formal Walk/Run remain in-place; formal mode never adds bob. Heading now respects the -Z player-forward contract. |
| Scale/origin | Generic contract allowed a broad 0.8–4m diagonal. | Player Blender validator additionally requires 1.5–2.2m height and ground minimum Y within -0.05–0.08m. |
| Materials | Generic runtime rejected absent/unready textures. | Player production gate also requires GLB images/textures and Blender-resolved material image nodes, maximum 2K. |
| Save/avatar | Save v5 persists `AvatarDescriptor`; the descriptor previously drove only proxy colors/shapes. | Save schema remains unchanged. One Stage 2 formal default player cannot honestly represent every creator option; this remains a known limitation and no false visual mapping is claimed. |
| Production gate | Global M3.5 gate required all three assets, preventing player-only validation. | Added `formal:check:player` and strict production variant for independent Stage 2 acceptance. Global Visual PASS remains blocked by Davis/scene. |
| Tests | Candidate-shape validation existed; main player formal lifecycle was untested. | Added missing-asset fallback and accepted-formal atomic replacement/animation tests. |

## Asset-acquisition result

- No MakeHuman or Mixamo installation/source file was present locally.
- MakeHuman Community states that core assets and exported models are CC0 and can be used commercially.
- Separate community assets may be CC0 or CC-BY and must retain their individual license obligations.
- Official MakeHuman/MPFB can generate a generic base, but that raw output would fail this project's adult 50/50 realism–mature-anime visual gate.
- Mixamo animation acquisition requires an Adobe-account/manual selection workflow; no authenticated, documented animation files were supplied.
- Therefore no model was downloaded, generated or promoted. Acquisition is paused pending the single packed Blender input specified in `assets/3d/source/characters/player/PLAYER_ASSET_REQUIRED_INPUT.md`.

Authoritative references checked:

- `https://static.makehumancommunity.org/about/license.html`
- `https://static.makehumancommunity.org/makehuman/faq/can_i_sell_models_created_with_makehuman.html`
- `https://github.com/makehumancommunity/makehuman/releases`
- `https://static.makehumancommunity.org/mpfb/docs/getting_started.html`

## Prepared pipeline

- Runtime: `FormalPlayerAsset.ts`, `FormalPlayerAnimator.ts`, updated `PlayerController.ts`.
- File/provenance gate: `scripts/check-stage2-player.mjs`.
- Blender export: `tools/blender/player/export_player_glb.py`.
- Clean re-import and statistics: `tools/blender/player/validate_player_glb.py`.
- Eleven-view evidence capture: `tools/blender/player/render_player_acceptance.py`.
- Intake and provenance: `PLAYER_ASSET_REQUIRED_INPUT.md` and `PLAYER_ASSET_PROVENANCE/`.

This preparation does not make Stage 2 PASS. Only a real art-directed candidate, completed provenance, clean Blender re-import, runtime inspection and visual evidence can do so.
