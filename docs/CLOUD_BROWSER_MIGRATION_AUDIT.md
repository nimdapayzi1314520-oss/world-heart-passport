# Cloud-First / Browser-First Migration Audit

Date: 2026-08-30 (Asia/Shanghai)
Decision state: analysis complete; major runtime change not started
Safety mode: no Blender, no asset regeneration, no local archive, no binary duplication

## Executive finding

This project does not need a restart to become a lightweight browser vertical slice. It already runs in a browser with WebGL through Babylon.js, has stage manifests, separate formal/proxy roots, asynchronous GLB import, local save migration and explicit scene unload. The correct next step is to tighten ownership, cancellation and disposal around the existing level loader before considering an engine rewrite.

A direct Babylon-to-Three.js rewrite now would replace working animation, GLB validation, navigation, camera, interaction and formal-asset gates at the same time. That is a high-risk migration and is not required to achieve browser-first loading. If Three.js remains a hard final requirement, it should sit behind an engine-neutral level/asset lifecycle contract after that contract is proven with the current runtime.

## Actual current runtime

### Engine initialization

- `client/src/components/GameCanvas.tsx` dynamically imports Babylon's `Engine` and the game scene, creates one main WebGL engine, starts one render loop, and disposes both the scene and engine when React unmounts.
- `client/src/game/scene.ts` creates one Babylon `Scene` and one long-lived `GameWorld` for the browser session.
- Non-playable opening stages render UI/CG without loading a playable environment GLB.
- Traveler Creation creates a second Babylon engine/scene in `AvatarPreview`; it is disposed when the creation UI is replaced.

### Level loading and transitions

- Five playable stages are registered: Study, Harbor, Times Square, Heartline Lobby and Heartline Room.
- `GameWorld.applyStage()` disposes the current Player, calls `SceneLoader.unload()` for the current world, then creates the next level and a new Player.
- `SceneLoader` creates one owned world root with atomic `proxyRoot`, `formalRoot` and development-only `reviewRoot` children.
- The development proxy is available while the formal GLB is validated/imported. It is disposed only after formal validation succeeds.
- The current stage environment is not intentionally kept after transition. Hotel Lobby and Hotel Room already have separate slots and separate manifests.
- Save state is independent of scene objects. `GameStateStore` persists the versioned save contract in `localStorage` after each story/state mutation.

### Current preload behavior

`ScenePreloader` does not preload the entire 30-day game, but it does fully fetch and decode/inspect all declared resources for the next playable stage while the current stage is still active. For GLBs this means:

1. full `GET` into a `Blob`;
2. a second copy into an `ArrayBuffer` to check the GLB header;
3. a later Babylon import of the same URL when the player enters the stage.

This duplicates work and can overlap the current environment, the next environment, the formal Player and browser cache. It also lacks cancellation, so abandoned preloads can finish late.

### Formal asset integration

- `FormalAssetLoader` and the dedicated Player/Davis loaders enforce file presence, semantic nodes, animations, materials/textures, scale and orientation before enabling `formalRoot`.
- Formal Player, Davis, Times Square, Harbor and Butler Study are reusable.
- The existing atomic replacement architecture must remain intact.
- Development review routes can intentionally load candidate and formal assets together; these routes must stay disabled for ordinary low-resource play.

## Current story flow is authoritative

The actual non-demo code flow is:

`Start -> First Departure -> Butler locked CG -> Traveler Creation -> New York arrival locked CG -> Harbor -> Times Square -> Davis -> Heartline Lobby -> Heartline Room -> Day 1 Complete/Save`

The Butler CG currently sets both `passportReceived` and `globeActivated`; normal play does not enter the interactive Study stage. Therefore the requested shorthand `Launch -> Traveler Creation -> Butler Lobby -> Passport Handover -> Globe -> New York` does not match the current locked transition order. No story order was changed in this migration audit. Any product decision to make Study/Passport/Globe independently playable in the normal opening is separate from browser architecture and must be explicitly approved against the locked opening contract.

## Reusable architecture

The following should be retained:

- versioned `GameSave`/legacy migration and story-state gates;
- `SceneRegistry` and per-level interaction/navigation/performance manifests;
- `proxyRoot/formalRoot` atomic replacement and production readiness checks;
- formal GLB semantic/animation/material/scale/orientation validation;
- the accepted Player, Davis, Times Square, Harbor and Study assets;
- the current input, interaction, Davis encounter, camera and UI systems;
- the one-active-world-root transition model;
- development-only candidate review routes and evidence inspectors, kept out of normal play;
- browser dynamic imports and Vite/static-asset delivery.

## Memory and lifecycle gaps

| Priority | Finding | Evidence | Effect |
| --- | --- | --- | --- |
| P0 | Next-level preloader downloads full resources and the scene loader imports them again | `ScenePreloader.verify()` + `SceneLoader.load()` | Avoidable CPU/RAM overlap and duplicate decode path |
| P0 | Preload work cannot be cancelled or tied to a transition generation | `ScenePreloader` has shared state only | Late work can survive an abandoned stage and overwrite preload status |
| P1 | Formal Player is imported again for every playable stage | `GameWorld.applyStage()` recreates `PlayerController` | Repeated 10 MiB GLB parse and GPU allocation |
| P1 | Asset disposal ownership is implicit | Character loaders dispose semantic root; scene loader disposes world root | Hard to prove that materials/textures/top-level imported nodes return to baseline |
| P1 | Traveler Creation runs a second engine/render loop | `AvatarPreview` | High transient memory/GPU use on an 8 GiB machine |
| P1 | Dev candidate review can load candidate and formal environment concurrently | `Promise.all([formalPromise, reviewPromise])` | Intended QA path can double environment residency |
| P2 | Local dev/build sync copies accepted binaries into `client/public` every run | asset sync scripts in package commands | Extra disk I/O and permanent duplicate serving copy |
| P2 | Locked cinematic integrity check buffers the full movie before video playback | `CinematicController.play()` | Duplicate media read/cache path and delayed start |

## Target level lifecycle

The migration should enforce a single active level lease:

| Journey phase | Assets allowed in memory | Exit behavior |
| --- | --- | --- |
| Launch / First Departure | UI, brand assets, first-departure image only | Release page-only listeners/images when replaced |
| Butler locked CG | One locked CG media element; no 3D environment | Clear media source, call `load()`, remove overlay |
| Traveler Creation | Formal Player preview plus minimal preview lighting/floor | Dispose preview Player, scene, engine and WebGL context before arrival |
| New York arrival CG | One locked arrival media element; no city GLB | Clear media source and overlay before Harbor load |
| Harbor | Player + Harbor only | Dispose Harbor root/materials/textures before Times Square import |
| Times Square | Player + Times Square + Davis only | Dispose Davis and Times Square before Hotel load |
| Heartline Lobby | Player + accepted Lobby only | Dispose Lobby before Room load |
| Heartline Room | Player + Room only | Dispose Room on title/complete/unmount |

No later New York level and no Day 2–30 content should load at startup.

## Proposed incremental migration

### Change 1 — next implementation, intentionally small

Replace full next-stage fetching in `ScenePreloader` with a cancellable metadata readiness probe:

- use `HEAD`, with a 12-byte range fallback only when a server does not support reliable `HEAD`;
- add an `AbortController` and monotonically increasing generation ID;
- abort prior verification on stage change, title return and world disposal;
- never create a full GLB `Blob`/`ArrayBuffer` in the preloader;
- leave actual GLB import exclusively inside the stage loader at the moment of entry;
- preserve all existing formal readiness and development fallback semantics.

This is the proposed next change because it removes the clearest duplicate-memory path without touching story state, accepted assets, animation contracts or scene visuals.

### Change 2 — explicit asset lease

Introduce a small `LevelAssetLease`/`LoadedLevelHandle` returned by `SceneLoader.load()` that owns:

- imported top-level nodes;
- animation groups;
- materials and textures;
- pending import cancellation/generation;
- formal/proxy/review roots;
- a single idempotent `dispose()`.

Record Babylon scene counters before load, after settle and after unload. The unload acceptance test must prove no monotonic increase in meshes, materials, textures, skeletons, animation groups or active sounds across repeated Harbor -> Times Square -> Hotel transitions.

### Change 3 — persistent Player asset, transient Player entity

Load/validate the accepted Player GLB once into an asset container or equivalent shared template, then instantiate a level-owned Player entity without reparsing the source GLB. Keep one controlled asset cache entry for Player only; unload level environments and Davis normally.

### Change 4 — cloud verification

After a Git remote/cloud target is configured, move dependency install, typecheck, unit tests, production build, asset-header checks and browser e2e to CI. Local review should download/serve only the resulting browser build and current level assets.

### Change 5 — engine decision checkpoint

Only after the lifecycle tests pass should the team decide whether Three.js is still mandatory. If yes, port `LevelAssetLease`, scene manifests and formal GLTF contracts behind an engine adapter one stage at a time. Do not replace the working runtime and all five scenes in one change.

## Migration status and blockers

- Browser runtime: reusable now.
- Level separation: present, but preload/disposal ownership needs hardening.
- Save/load: reusable and independent of scene objects.
- Cloud build/deployment: not activated; no remote/project credentials were assumed.
- Formal Player/Davis/Times Square/Harbor/Study: reusable.
- Heartline Lobby: real candidate preserved, not accepted/promoted.
- Heartline Room, generic NPC kit and final Day 1 audio: missing formal delivery.
- Production Visual PASS: blocked.
- Local full test/build: intentionally not run after dependency cleanup; previous verified results remain documented, and future full verification should run in cloud or after an explicitly approved reinstall.
