# World Heart Passport 3D — Stage 4D Harbor Formal Acceptance Report

Stage: `4D — NEW YORK HARBOR FORMAL ENVIRONMENT`
Status: `PASS — HARBOR SLOT ONLY`
Aggregate Stage 4: `IN_PROGRESS`
Updated: 2026-08-29

## Outcome

The project-authored New York Harbor candidate passed clean Blender re-import,
scene-contract, fixed-view visual, Babylon runtime, interaction, checkpoint and
Harbor-to-Midtown transition acceptance. The exact accepted bytes are installed
at the formal runtime slot and synchronized to the public runtime copy.

This report accepts only `new_york_harbor_day1`. It does not accept Butler
Study, Heartline Lobby, Heartline Room, the shared NPC kit, final audio, Day 1
Gold or aggregate Production Visual PASS.

## Accepted delivery

- Editable source: `assets/3d/source/scenes/new_york_harbor_day1/new_york_harbor_day1_source.blend`
- Source SHA-256: `2fc84e540c5a4d48d6a16390a0d5e01774709a747f80b03e5b3d4ca2951d6bcc`
- Preserved candidate: `assets/3d/source/scenes/new_york_harbor_day1/new_york_harbor_day1_candidate.glb`
- Formal slot: `assets/3d/scenes/new_york_harbor_day1.glb`
- Public runtime copy: `client/public/assets/3d/scenes/new_york_harbor_day1.glb`
- Candidate/formal/public SHA-256: `d366ea480f88d4f22a3d0d4b3bb04ff334bfc7ebc187fa6863431343331098bb`
- Provenance: `assets/3d/source/scenes/new_york_harbor_day1/PROVENANCE.json`
- Candidate evidence: `DAY1_RELEASE_EVIDENCE/STAGE_4D_HARBOR_CANDIDATE/`
- Formal runtime evidence: `DAY1_RELEASE_EVIDENCE/STAGE_4C_HARBOR/FORMAL_RUNTIME_ACCEPTANCE.json`

The source metadata deliberately retains `FORMAL_CANDIDATE` and
`formalAssetReady=false`; formal acceptance is granted by the external
provenance/hash/runtime gate. No DEV_PROXY, placeholder or temporary-toolchain
model is contained in the accepted GLB.

## Clean re-import result

- Blender: 5.2.0 LTS
- Visual meshes: 73
- Source renderable meshes: 182
- Collision meshes: 5
- Visible triangles: 59,572
- Materials: 19
- Resolved textures: 19
- Renderable bounds diagonal: 114.892082m
- Root orientation: `upDot=1`, `forwardDot=1`
- GLB bytes: 7,440,500
- Validation errors: 0

The contract verifies deterministic spawn and both interaction anchors, grounded
positions, navigation coverage, collision exclusion, a camera-safe boundary and
an unobstructed default spawn-camera sightline.

## Runtime and gameplay acceptance

Candidate review ran in an isolated review root; formal acceptance then ran from
the ordinary Harbor formal-slot URL. In both cases the roots remained atomic:
the active accepted root was ON and the other formal/review/proxy roots were OFF.

- Babylon.js 9.22.2 / WebGL2: PASS
- Visible meshes ready: 73/73
- Runtime PBR rendering: PASS
- Spawn first frame and default camera view: PASS
- Harbor Imprint prompt: PASS
- Checkpoint progression: 3/10 to 4/10 PASS
- Manhattan transition prompt: PASS
- Harbor to formal Times Square transition: PASS
- Formal Player, Davis and Times Square after transition: READY
- Desktop candidate sample: average 60 FPS, minimum 59.7 FPS, maximum 53 draw
  calls and 55 active meshes

The development-only deterministic Harbor QA scenarios were used to place the
player at both interaction anchors for repeatable browser acceptance. The
browser automation surface did not provide reliable continuous key-hold input;
therefore this report does not claim an automated end-to-end keyboard walk.
Navigation bounds, blocked zones and camera coverage passed the static/runtime
contracts, while the two interactions and scene transition were executed in the
real runtime.

## Runtime defect closed during acceptance

The first candidate runtime frame exposed a real integration defect: the
tree-shaken Babylon build registered StandardMaterial shaders but omitted the
PBR vertex/fragment shaders required by imported glTF PBR materials. The GLB
loaded structurally while all candidate meshes remained unready and produced no
draw calls.

`client/src/game/FormalAssetLoader.ts` now centrally registers Babylon's PBR
vertex and fragment shaders. Harbor subsequently rendered with all 73 meshes
ready, and the same correction restored the already accepted formal Times
Square, Player and Davis presentation. A regression test protects the imports.

The candidate also failed an earlier camera-sightline check because terminal
collision geometry intersected the default camera orbit. The terminal and
landward composition were corrected, and the validator now fails any future GLB
that recreates that obstruction.

## Regression and release gates

- TypeScript `pnpm check`: PASS
- Vitest: 27 files / 70 tests PASS
- Harbor Blender clean re-import validator: PASS
- Formal Player/Davis/Times Square production gate: PASS
- Locked media verification: PASS
- Review build: PASS; large-chunk warning remains non-blocking technical debt
- Day 1 diagnostic gate: correctly BLOCKED
- Day 1 production gate: correctly exits non-zero
- Production Visual PASS: `NOT_CLAIMED`

## Locked media integrity

`assets/environment/new_york_harbor_golden_hour_v1.png` remains byte-identical
at SHA-256
`2a47731c75c56fe456ecf3f0fdc350bcd143d9f45698d1653298be10d3596fb5`.
It is used as the locked cyclorama dependency and is not counted as replacement
3D geometry. Existing LOCKED_FORMAL cinematic/media hashes were not changed.

## Exit authority

Harbor formal slot: `FORMAL_ACCEPTED`
Stage 4 aggregate: `IN_PROGRESS`
Allowed to proceed: `YES — produce and accept Butler Study next, then Heartline
Lobby, Heartline Room and the shared NPC kit, one formal delivery at a time.`

Still not authorized: Stage 6, Day 2 content, Day 1 Gold, Delivery Candidate or
aggregate Production Visual PASS.
