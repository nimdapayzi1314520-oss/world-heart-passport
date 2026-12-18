# World Heart Passport 3D — Stage 0 Baseline Audit

Audit date: 2026-08-27
Audited root: `<PROJECT_ROOT>`
Baseline status: `IN DEVELOPMENT`
Production Visual PASS: `BLOCKED`

> Current-state addendum — 2026-08-30: this file preserves the Stage 0 baseline
> findings below. Since that snapshot, Player, Davis, Times Square, New York
> Harbor and Butler Study have become provenance-backed `FORMAL_ACCEPTED` assets.
> Heartline Lobby, Heartline Room and the shared NPC kit remain `MISSING_FORMAL`;
> the formal Butler character, standalone Study props, final audio, REV2 visual
> identity records and downstream stage evidence still block Day 1 Gold and
> Production Visual PASS. Current authority is maintained in
> `docs/MASTER_3D_PRODUCTION_PLAN.md`.

## One-line verdict — historical Stage 0 baseline

The repository contains a stable Day 1 engineering prototype and protected cinematic/media baseline, but it is not yet a complete 3D game: all required formal characters and environments are absent, the main runtime still presents proxies, and New York Day 2–30 does not exist.

## Current-state correction

The historical verdict above must not be read as the current slot ledger.
Player, Davis, Times Square, Harbor and Butler Study are now accepted formal
engineering slots. Normal formal Study evidence shows `formalRoot=ON`,
`reviewRoot=OFF`, `proxyRoot=OFF`, `sceneReady=true` and `pending=0`. The project
is still not a complete 3D game or release candidate because the remaining Day 1
scenes/NPC/audio, the Butler 3D identity and downstream visual/release gates are
not closed. DEV_PROXY remains development-only.

## Evidence baseline

- `pnpm check`: PASS after invoking the bundled Node 24.19.0 runtime explicitly.
- `pnpm test`: 20 files PASS; 44 tests PASS; 1 real-GLB acceptance test SKIPPED because the assets do not exist.
- `pnpm build`: PASS. Vite transformed 2,760 modules; it warned about chunks above 500 kB. The largest reported chunks were approximately 779 kB and 1,087 kB before gzip.
- `pnpm formal:check`: correctly reports three missing GLBs and keeps DEV_PROXY fallback.
- `pnpm formal:check:production`: correctly FAILS on the three missing GLBs.
- `shasum -a 256 -c ASSET_SHA256SUMS.txt`: 9/9 locked media files PASS.
- Blender executable: configured through `BLENDER_EXECUTABLE`, version 5.2.0 LTS. Historical M3.5C headless export/re-import evidence exists; Stage 1 must rerun it as its own checkpoint.
- Runtime inspection at `http://localhost:3002/?demo=times_square&formalInspector=1`: the Davis dialogue and progress transition work with no browser warning/error logs. The visible scene is a locked Midtown image behind simple ground/building volumes and primitive player/Davis/camera proxies. The inspector reports `player_rig`, `davis_rig`, and `times_square_day1` as `MISSING`.

## System classification

| Area | Class | Baseline finding | Evidence / required action |
|---|---|---|---|
| Boot | `KEEP` + `REPAIR` | React creates a full-screen Babylon engine through dynamic imports and exposes a readable startup error. | Keep `client/src/components/GameCanvas.tsx` and `client/src/game/scene.ts`. Add release boot telemetry/loading progress and verify packaged-server boot in a later release stage. |
| Story | `KEEP` + `MISSING` | Day 1 state order is explicit: start, departure, locked CG, creator, arrival CG, harbor, Midtown/Davis, hotel, room, complete. Day 2–30 has no playable stage or authored implementation. | Keep `GameWorld.ts`, `GameState.ts`, and canonical Davis line. Do not start Day 2 until Stage 8 passes. |
| Assets | `LOCKED` + `REPLACE` + `MISSING` | Nine locked media files are intact. Panoramas are visual bases, not formal 3D. All character, environment, NPC, prop and audio final assets are missing or proxied. | Preserve `ASSET_SHA256SUMS.txt` and `assets.ts`; acquire assets with provenance and formal acceptance. |
| 3D architecture | `KEEP` + `REPAIR` | Scene manifests, formal contracts, validation, readiness state and scene `proxyRoot/formalRoot` swapping exist. Main runtime does not load the formal player or Davis. | `SceneLoader.ts` attempts environment slots; `GameWorld.ts` always creates `new PlayerController(...)`; Davis is built in the Times Square proxy manifest. Integrate accepted player/Davis without changing story state. |
| CG | `LOCKED` | Both MP4s are locally fetched, hashed and used in the approved opening order. | Never edit, transcode, replace or change hashes without explicit owner approval. |
| UI | `KEEP` + `REPAIR` | Title, creator, HUD, navigation guidance, dialogue, pause/settings and passport progress are usable. In gameplay the large web overlays compete with the 3D view; formal inspector is correctly dev-only. | Preserve information architecture; reduce obstruction and establish a premium in-world visual hierarchy after Stage 6. |
| Avatar | `KEEP` + `REPLACE` | Avatar descriptor and persistence work, but the visible creator/player is a procedural cylinder/sphere figure. Options only recolor/reshape the proxy. | Keep descriptor/save contract; bind options to a real modular player in Stage 2. |
| Movement | `KEEP` + `REPAIR` | Keyboard/touch, normalized diagonal input, walk/run states and deterministic speed exist. Movement is world-axis based rather than camera-relative and proxy motion is procedural. | Integrate root-motion/in-place clips deliberately, camera-relative locomotion, acceleration/deceleration and controller QA. |
| Camera | `REPAIR` | ArcRotate radius and pitch limits plus a Davis dialogue framing transition exist. No geometry occlusion avoidance, shoulder switching, wall collision or formal camera-volume enforcement exists. | Stage 11 must add collision/occlusion handling and validate every location. |
| Collision/navigation | `REPAIR` + `REPLACE` | Runtime clamps XZ coordinates to bounds and rejects rectangular blocked zones. There is no floor projection, mesh collision or runtime navmesh consumption. | Replace engineering bounds with accepted walkable/collision/nav data while retaining safe fallback in development. |
| NPC | `REPLACE` + `MISSING` | Davis and crowds are DEV_PROXY geometry. Crowd pooling and distance culling exist, but no formal model, locomotion, schedule, behavior or final interaction presentation exists. | Keep lifecycle concept; replace visuals and build formal NPC pipeline in Stages 3–4. |
| Audio | `REPLACE` + `MISSING` | WebAudio noise ambience and oscillator cues are explicitly procedural proxies. No final BGM, ambience, SFX or voice files exist. | Preserve volume routing; replace all audible content and execute final mix in Stage 15. |
| Save/load | `KEEP` + `REPAIR` | Version 5 save, migration, corruption recovery, avatar/settings persistence and Day 1 checkpoints are covered by tests. | Preserve IDs and migration behavior. Add multi-day slots/checkpoints, ending state, manual test matrix and atomic persistence before content expansion. |
| Settings | `KEEP` + `REPAIR` | Text and audio settings persist. There are no graphics-quality, resolution, display, controls/remap, subtitle/accessibility or performance presets. BGM/voice values persist despite no final BGM/voice playback. | Expand only against implemented systems; do not present nonfunctional controls. |
| Build | `KEEP` + `REPAIR` | Typecheck and standard production build pass. The special `build:visual-pass` gate blocks missing GLBs, but ordinary `pnpm build` still succeeds, so “production build” is ambiguous. Pnpm also ignores the in-package overrides field. | Make release packaging depend on the strict formal gate; repair pnpm configuration and code splitting. |
| Tests | `KEEP` + `REPAIR` | 44 tests cover state, migration, manifests, locked assets, readiness and proxy lifecycle. The real-GLB branch is skipped and the walkthrough is logic-level, not a full visual/controller run. | Add real-asset, packaged-build, input, collision, camera, save-resume and full Day 1 automated/recorded tests. |
| Performance | `REPAIR` + `MISSING` | Scene manifests declare budgets and `PerformanceSampler` stores in-memory FPS/scene counts. No accepted hardware capture exists; the field called `drawCalls` is populated with active-mesh count, not actual draw calls. | Correct metrics, export captures, define hardware tiers and execute repeatable worst-case benchmarks. Current result: `NOT_MEASURED`. |

## Asset disposition

### LOCKED

- `assets/cinematics/butler_intro_final.mp4`
- `assets/cinematics/new_york_day1_arrival_final.mp4`
- `assets/environment/new_york_harbor_golden_hour_v1.png`
- `assets/environment/new_york_midtown_street_v1.png`
- `assets/environment/travel_study_dusk_v1.png`
- `assets/environment/heartline_hotel_lobby_v1.png`
- `assets/environment/heartline_hotel_room_v1.png`
- `assets/ui/butler_bust_passport_icon_v2.png`
- `assets/ui/first_departure_cover_v1.png`

These assets are formal locked media, but the five environment images are not formal 3D geometry.

### KEEP

- Babylon/React/Vite runtime foundation and full-screen game shell.
- Day 1 story/save identifiers, migration and recovery logic.
- Scene manifest, preload, asset status, formal readiness and validation architecture.
- Development-only `proxyRoot/formalRoot` concept and safe missing-asset fallback.
- Input abstraction, NPC lifecycle concept, UI flow and canonical Davis encounter text.
- Blender scripts/specification/RFQ package as production support material.

### REPLACE before visual acceptance

- Procedural player, Davis and crowd meshes and motions.
- Programmatic Times Square, harbor, study and hotel geometry used as visible world content.
- Procedural ambience and oscillator SFX.
- Flat panorama-led environment presentation as the primary source of spatial depth.

### MISSING

- `assets/3d/characters/player_rig.glb`
- `assets/3d/characters/davis_rig.glb`
- `assets/3d/scenes/times_square_day1.glb`
- Formal NPC kit, passport, globe, hotel props and the remaining formal Day 1 locations.
- Licensed final music, ambience, SFX and any approved voice assets.
- All playable New York Day 2–30 locations, quests, relationship progression, decision arc and endings.
- Release hardware benchmarks, final accessibility/control settings, installer/package QA and complete regression evidence.

### ARCHIVE candidates (do not delete in Stage 0)

- `client/src/pages/Home.tsx`, `client/src/pages/NotFound.tsx`, `client/src/components/Map.tsx`, `client/src/components/ManusDialog.tsx` and most of the 53 generic `components/ui` files appear outside the active game shell.
- Manus dev log collector, storage proxy and template dependencies appear to be inherited scaffolding; current local asset paths no longer require the old hosted material route.
- Old M2/M3 audit reports remain historical evidence but must not override current runtime facts.

Archive only after reference tracing and a clean build/test comparison in a later maintenance step.

## Documents versus runtime

1. M3.5 readiness documents correctly say all three GLBs are missing, but wording such as “formal integration ready” is broader than the main runtime. The environment loader is prepared; the player and Davis formal state-machine/interaction helpers are not imported by the production path.
2. The repository has a strict Visual-PASS command, but default `pnpm build` succeeds without formal assets. Therefore a successful normal build is not evidence of production eligibility.
3. Manifest performance budgets and older performance documents are targets, not measured results. The current sampler does not report actual draw calls.
4. Locked Midtown/harbor/hotel/study images are formal locked media only. Actual gameplay proves they remain backdrop images behind proxy geometry, not formal 3D environments.
5. The 44 passing tests prove the current engineering contracts, not visual completion. One real-GLB test remains skipped and no formal asset was exercised.

## Technical-debt priority

1. `P0`: acquire and accept real player, Davis and Times Square assets; no proxy may be renamed formal.
2. `P0`: connect formal player and Davis to the actual `GameWorld` lifecycle while preserving story/save state and atomic fallback behavior.
3. `P0`: keep release/Visual-PASS packaging fail-closed when formal assets are absent or invalid.
4. `P1`: replace bounds-only navigation/collision and non-colliding camera with formal scene data.
5. `P1`: repair performance instrumentation and collect repeatable desktop results.
6. `P1`: reduce initial bundle size and separate game/runtime chunks from unused UI/template code.
7. `P1`: acquire final audio and expose settings only for functional channels.
8. `P2`: archive verified unused scaffolding and consolidate historical documentation without deleting evidence.

## Stage 0 exit decision

Baseline documented: `YES`
Locked assets protected: `YES — 9/9 hashes PASS`
Proxy assets identified: `YES`
Missing assets identified: `YES`
Technical debt identified: `YES`

Stage 0: `PASS`. Stage 1 may proceed, but no later stage may be skipped on the strength of historical M3.5 documents.
