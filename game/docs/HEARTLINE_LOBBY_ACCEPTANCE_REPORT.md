# Heartline Lobby Acceptance Report

Status: `BLOCKED_PENDING_RESOURCE_AND_PROVENANCE`
Formal acceptance: **NO**
Candidate: `<PROJECT_ROOT>/assets/3d/source/scenes/heartline_lobby/heartline_lobby_candidate.glb`

## Resource safety

Local free disk at review: 14,572,096 KiB (approximately 13.9 GiB). Installed memory: 8 GiB. This is below the mandatory 20 GiB free-disk threshold, so Blender was not launched and no new render, export or modified candidate was produced.

Result: `BLENDER_VALIDATION_BLOCKED_BY_LOCAL_RESOURCE_SAFETY`.

## Static GLB validation

| Check | Result |
| --- | --- |
| File bytes | 6,670,148 |
| SHA-256 | `6cc7780e45ca18a9f1ad323372f96c2240c1abec9a82ae3df823f27379c52c13` |
| GLB | Version 2; declared/file lengths match; valid JSON and BIN chunks |
| Scene / nodes | 1 scene; 87 nodes |
| Geometry | 82 meshes / 82 primitives; no empty POSITION primitive |
| Materials / textures | 18 materials; 36 texture records; 18 embedded images; no primitive missing a material |
| External resources | None |
| Animation inventory | None; no animation is required by the lobby scene contract |
| Bounds | 54.75m x 27.105m x 43.20m; diagonal 74.823m, within required 10–120m |
| Root | `DAY1_HEARTLINE_LOBBY_ROOT`, scale `[1,1,1]` |
| Spatial semantics | Ground, collision root, player spawn, camera bounds, navmesh, check-in and elevator anchors all present |
| Proxy/fake markers | None detected |

The static inspection does not decode textures, evaluate shader appearance, prove collision coverage/navmesh quality, or replace a Blender clean re-import and browser gameplay run.

## Acceptance dimensions

- Geometry: **STATIC PASS** — valid non-empty mesh inventory and required scene scale.
- Materials: **STATIC PASS / VISUAL PENDING** — assigned materials and embedded images are present; final visual quality still needs human review.
- Lighting: **PENDING** — cannot be accepted from GLB inventory alone.
- Scale: **STATIC PASS** — bounds and root scale fall within contract.
- Collision: **NODE PASS / BEHAVIOR PENDING** — collision hierarchy exists; coverage and player exclusion require runtime/Blender review.
- Navigation: **NODE PASS / BEHAVIOR PENDING** — navmesh exists; reachability and clearance require runtime review.
- Interaction anchors: **STATIC PASS / GAMEPLAY PENDING** — check-in and elevator nodes exist; radii and transition behavior require runtime evidence.
- Visual quality: **HUMAN REVIEW REQUIRED** — same-property identity, reception depth, premium materials/warm light and no baked gameplay text remain unapproved.
- Performance: **PENDING** — static counts recorded; browser frame time, draw calls, GPU memory and disposal must be measured.
- Provenance: **BLOCKED** — the historical candidate hash is inventoried, but an accepted candidate-specific commercial provenance packet and exact-hash approval evidence were not supplied to intake.

## Formal acceptance recommendation

Keep the asset at `BLOCKED_PENDING_RESOURCE_AND_PROVENANCE`. Static validation passed and there is no demonstrated asset failure; it is suitable for controlled visual/runtime review but must not be copied to `assets/3d/scenes/heartline_lobby.glb`, marked `READY`, or counted toward Production Day 1 until Blender/runtime evidence, performance results, provenance and named human approvals all pass against this exact SHA-256.
