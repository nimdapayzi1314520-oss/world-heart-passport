# World Heart Passport 3D — Stage 4 Progress Report

Stage: `4 — NEW YORK WORLD KIT`
Status: `IN_PROGRESS`
Completed substages: `4B — TIMES SQUARE REFINEMENT AND STATIC BATCHING`; `4C — REMAINING DAY 1 FORMAL SCENE CONTRACT`; `4D — NEW YORK HARBOR FORMAL ACCEPTANCE`; `4E — BUTLER STUDY FORMAL ACCEPTANCE`
Updated: 2026-08-30

## Scope control

Stage 4A authored the first reusable New York environment family and a controlled
Times Square review layout. Stage 4B refined that editable source and added an
export-only spatial/material static-batching pipeline. The exact accepted
candidate was later promoted by Stage 5; that promotion is recorded in the
Stage 5 report. Stage 4C establishes strict, scene-specific intake and runtime
gates for Study, Harbor, Heartline Lobby and Heartline Room. Stage 4D authored,
validated and promoted the Harbor formal delivery. Stage 4E has now authored,
identity-checked, promoted and normal-runtime-validated the Butler Study. Neither
substage changed story/save state, expanded the existing development proxy,
started Day 2 or touched locked CG/media hashes.

## Candidate deliverables

- Editable source: `assets/3d/source/scenes/times_square_day1/times_square_day1_source.blend`
- Review GLB: `assets/3d/source/scenes/times_square_day1/times_square_day1_candidate.glb`
- Source SHA-256: `4a226249e144d86d0691057ee82ee3adc6f977907bfc0b9c5973c8815f873960`
- Candidate SHA-256: `15bf5604192391387defa60b1197ffa4d12ca5dc31b3b63265a271c311fe43d2`
- Provenance: `assets/3d/source/scenes/times_square_day1/TIMES_SQUARE_CANDIDATE_PROVENANCE`
- Evidence: `M3.5_EVIDENCE/STAGE_4B_TIMES_SQUARE_REFINEMENT`

At the time of Stage 4B evidence capture the source export was explicitly
`FORMAL_CANDIDATE`. The exact byte-identical hash has since been installed at
`assets/3d/scenes/times_square_day1.glb` and accepted only for the Stage 5 formal
vertical slice. The immutable source candidate metadata remains candidate-only.

## Stage 4C remaining-scene gate

Stage 4C adds the machine-readable authority
`assets/DAY1_RELEASE_ASSET_CONTRACT.json`, a per-scene readiness store, generic
formal scene runtime inspection, atomic root activation, accepted-only public
asset synchronization and the strict `pnpm build:day1-gold` entry point.

The following real deliveries remain absent and are not represented by proxy
art: `heartline_lobby.glb`, `heartline_room.glb` and `npc_archetypes.glb`.
Contract evidence is recorded at
`DAY1_RELEASE_EVIDENCE/STAGE_4C_CONTRACT/CONTRACT_ACCEPTANCE.json`.

## Stage 4D Harbor formal delivery

The project-authored Harbor source passed clean Blender re-import, fixed-view
visual review, formal-root Babylon rendering, deterministic spawn, navigation,
collision, camera, two-anchor interaction, checkpoint and Harbor-to-Midtown
transition acceptance. Candidate, formal slot and public runtime copy are
byte-identical at SHA-256
`d366ea480f88d4f22a3d0d4b3bb04ff334bfc7ebc187fa6863431343331098bb`.

The accepted GLB contains 73 visual meshes, 59,572 triangles, 19 materials, 19
resolved textures and five collision meshes. The locked Harbor panorama remains
unchanged and serves only as the cyclorama dependency. Full evidence and the
scope boundary are recorded in
`docs/checkpoints/STAGE_4D_HARBOR_REPORT.md`.

## Stage 4E Butler Study formal delivery

The project-authored Butler Study source passed clean Blender re-import,
canonical passport/globe identity and singleton checks, fixed-view visual QA,
formal-root Babylon rendering, deterministic spawn, navigation, collision,
camera, passport interaction, Earth-only globe rotation and locked arrival
transition acceptance. Candidate, formal slot and public runtime copy are
byte-identical at SHA-256
`cc37597adfb72bdaa824cdf459c90135365cab665df2908a1546c630d1e16b4f`.

The accepted GLB contains 37 visible meshes, 74,030 triangles, 21 materials,
21 resolved textures and eight collision meshes. Normal formal runtime evidence
reports `formal=ON`, `review=OFF`, `proxy=OFF`, `sceneReady=true`, `pending=0`,
advancing formal Player `Idle`, and a captured formal `Interact` state during
the passport checkpoint. The exact evidence is recorded in
`DAY1_RELEASE_EVIDENCE/STAGE_4C_BUTLER_STUDY/FORMAL_RUNTIME_ACCEPTANCE.json`.
This accepts the Study environment and its embedded passport/globe only; the
formal Butler character and standalone prop slots remain absent.

## Authored world-kit content

- Nine reusable Midtown architectural masses with distinct shells, window grids,
  frames, plinths, cornices, piers, storefronts, awnings, fire escapes and
  rooftop modules.
- Project-authored fictional billboard family and readable geometric signage.
- Street/sidewalk/crosswalk/curb family, lane markings and controlled plaza.
- Lamps, bollards, benches, planters, traffic signals, hydrant, newsstand/café
  frontage/interior, city-coordinate kiosk, subway transition module, bike
  racks, poster case, street bins, café tables and unbranded taxis.
- A Heartline Hotel arrival frontage and readable Davis encounter staging zone.
- Project-authored textured PBR material family using the approved deep navy,
  warm gold, burgundy, walnut, city-neutral and controlled-neon palette.
- Every M3.5 semantic node plus collision-compatible geometry and a navigation
  helper layout.
- Editable source topology remains unbatched; the review export batches visible
  geometry by spatial cell and material while preserving semantic helpers.

No third-party city model, marketplace pack, HDRI, commercial sign or downloaded
texture was used.

## Clean re-import statistics

- Blender: 5.2.0 LTS
- Editable source: 4,025,362 bytes
- Review GLB: 12,035,160 bytes
- Editable renderable source meshes: 399
- Batched visible meshes: 136
- GLB primitives including six semantic helpers: 142
- Collision meshes: 4
- Visible triangles: 133,800
- Materials after clean import: 38
- Resolved project-authored textures: 29; maximum 512 px
- Renderable bounds diagonal: 82.797m
- Root orientation: `upDot=1`, `forwardDot=1`
- Required semantic nodes: 8/8
- Validation errors: 0

## Visual review record

Stage 4A's first evidence pass was rejected despite structural validity: exposure
was too dark, cameras were obstructed, signage appeared reversed, taxi wheels had
bad inherited transforms and the Davis staging point was unreadable. Stage 4B
then added façade/storefront depth, lighting variation, street density and export
batching. Its subway view was also rejected once because a slab obscured the
stairs; the geometry and sign placement were corrected before all ten final
views were regenerated and manually reviewed.

The current candidate proves coherent authored 3D space, readable fictional
signage, a deterministic route, reusable source modules and an offline batch
budget below 140 visible meshes. This is offline candidate acceptance only; it
does not prove Babylon collision, navigation, camera behavior, frame performance
or the complete Day 1 flow, and it is not final Production Visual PASS.

## Verification

- Python source syntax: PASS
- Source build and Stage 4B export: PASS
- Clean Blender re-import: PASS
- Candidate provenance/hash and batch-budget gate: PASS
- Ten-view visual evidence: produced and manually reviewed
- TypeScript `tsc --noEmit`: PASS
- Vitest at the Stage 4C checkpoint: 26 files / 66 tests PASS
- Formal Player production gate: PASS; five exact clips retained
- Formal Davis production gate: PASS; two exact clips retained
- Locked opening media hash verification: PASS
- Runtime collision/navigation/performance gaps were retained at Stage 4B and
  later closed by the Stage 5 candidate gate: PASS
- Formal Times Square runtime slot: accepted by the later Stage 5 promotion gate
- Vitest after Stage 4E integration: 29 files / 81 tests PASS
- Formal Harbor runtime slot: `FORMAL_ACCEPTED`; formal root ON, review/proxy
  roots OFF, two interactions and formal Midtown transition PASS
- Formal Butler Study runtime slot: `FORMAL_ACCEPTED`; exact-byte promotion,
  formal root ON, review/proxy roots OFF, Player Idle/Interact and both Study
  interactions PASS
- Remaining three formal scene slots and NPC kit: `MISSING_FORMAL`
- Existing browser fallback checks for Lobby and Room remain valid; the Study
  slot is now formally accepted and uses formal root ON in normal runtime.
  Missing slots keep formal root OFF and proxy root ON in development
- Fresh Times Square formal regression: PASS; formal root ON, proxy root OFF,
  Player/Davis/environment READY, zero errors
- Day 1 Gold production gate blocks all missing formal scene/audio/stage evidence: PASS
- Production Visual PASS remains unclaimed: PASS

## Current runtime regression boundary

The existing development build was replayed at
`?demo=times_square&formalInspector=1` without installing this candidate. The
inspector reported Player `READY`, Davis `READY`, Times Square `MISSING` and
aggregate FORMAL 3D `NOT READY`. The canonical Davis line advanced the displayed
checkpoint from 5/10 to 6/10 with no browser warning or error.

This original regression boundary has now been superseded by the Stage 5 runtime
execution recorded in `docs/checkpoints/STAGE_5_REPORT.md`. The demo query still
intentionally calls `state.reset()` on page load and is not cited as persistence
evidence; a dedicated Davis checkpoint save/reload test now covers that boundary.

## Exit authority

Stage 4 is **not complete** because three remaining Day 1 environment families
and the shared formal NPC kit have not been produced. Their code contracts,
public synchronization policy and runtime gates are ready; only a real delivery
with matching provenance and runtime evidence can change a slot to
`FORMAL_ACCEPTED`.

Current authority is `YES — produce and accept Heartline Lobby next, followed by
Heartline Room and the shared NPC kit, one slot at a time`.

Still not authorized: Stage 6, Day 2 content, Day 1 Gold approval or Production
Visual PASS.
