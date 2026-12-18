# Local Resource Risk Report

Date: 2026-08-30 (Asia/Shanghai)
Mode: `LOW_RESOURCE_SAFETY_MODE`
Project: `<PROJECT_ROOT>`

## Outcome

The disk-safety pass reached the minimum safe target without running Blender, regenerating assets, creating an archive, or deleting any authored/project asset.

| Metric | Before | After |
| --- | ---: | ---: |
| APFS Data volume free space | 6.9 GiB | 15 GiB |
| APFS Data volume utilization | 97% | 93% |
| Project size after cleanup | — | 1.1 GiB |

The observed APFS recovery is approximately 8.1 GiB. APFS accounting does not exactly equal the rounded `du` totals below.

## Removed items

Every removed path was classified `SAFE_REGENERABLE` before deletion. Dependencies can be reinstalled, build outputs can be rebuilt, and caches/logs can be recreated. Deletion used exact paths only.

| Size before deletion | Classification | Exact path |
| ---: | --- | --- |
| 589M | `SAFE_REGENERABLE` | `<PROJECT_ROOT>/node_modules` |
| 76M | `SAFE_REGENERABLE` | `<PROJECT_ROOT>/dist` |
| 589M | `SAFE_REGENERABLE` | `<PRIOR_CODEX_WORKSPACE>/world-heart-passport_M3.1_LOCKED_OPENING_DAY1/app/node_modules` |
| 25M | `SAFE_REGENERABLE` | `<PRIOR_CODEX_WORKSPACE>/world-heart-passport_M3.1_LOCKED_OPENING_DAY1/app/dist` |
| 19M | `SAFE_REGENERABLE` | `<PRIOR_CODEX_WORKSPACE>/world-heart-passport_M3.2_OPENING_MIDTOWN_DAY30_FOUNDATION/dist` |
| 19M | `SAFE_REGENERABLE` | `<PRIOR_CODEX_WORKSPACE>/world-heart-passport_M3.2_OPENING_MIDTOWN_DAY30_FOUNDATION_2/dist` |
| 23M | `SAFE_REGENERABLE` | `<PRIOR_PROJECT_ROOT>/world-heart-passport_DAY1_试玩版_M3.3/dist` |
| 585M | `SAFE_REGENERABLE` | `<USER_LIBRARY>/pnpm/store` |
| 257M | `SAFE_REGENERABLE` | `<USER_LIBRARY>/Caches/pnpm` |
| 849M | `SAFE_REGENERABLE` | `<USER_LIBRARY>/Caches/ms-playwright` |
| 2.4G | `SAFE_REGENERABLE` | `<USER_LIBRARY>/Logs/CherryStudio` |
| 331M | `SAFE_REGENERABLE` | `<USER_LIBRARY>/Caches/cherrystudio-updater` |
| 356M | `SAFE_REGENERABLE` | `<USER_LIBRARY>/Caches/manus-updater` |
| 420M | `SAFE_REGENERABLE` | `<USER_LIBRARY>/Caches/com.colliderli.iina` |
| 183M | `SAFE_REGENERABLE` | `<USER_LIBRARY>/Caches/Quark` |
| 63M | `SAFE_REGENERABLE` | `<SYSTEM_TEMP_ROOT>/org.blenderfoundation.blender` |
| 1.4G | `SAFE_REGENERABLE` | `<USER_LIBRARY>/Caches/com.openai.codex/org.sparkle-project.Sparkle/Installation` |
| 410M | `SAFE_REGENERABLE` | `<USER_LIBRARY>/Caches/Codex/Default/Cache` |
| 746M | `SAFE_REGENERABLE` | `<USER_LIBRARY>/Caches/Codex/Default/Partitions/codex-browser-app/Cache` |
| 207M | `SAFE_REGENERABLE` | `<USER_LIBRARY>/Caches/Codex/Default/Partitions/codex-browser-app/Code Cache` |

Two stale Vite/pnpm/esbuild development stacks from an older M3.1 workspace were also stopped. No files were affected by stopping those processes.

## Explicitly preserved

The following were treated as `IRREPLACEABLE` for this pass and were not moved, copied, modified, or deleted:

- all `.blend`, `.glb`, `.gltf`, texture, source-media and original-media files;
- `assets/3d/source/characters/`, `assets/3d/source/scenes/`, and all accepted formal slots;
- the Stage 4F Heartline Lobby source and candidate;
- locked CG/media and their existing hash manifests;
- all source code, scripts, configuration, documentation and acceptance evidence;
- `DAY1_RELEASE_EVIDENCE/`, `M3.4_EVIDENCE/`, `M3.5_EVIDENCE/`, and other provenance records.

The 749M `assets/3d/source/external/` directory is `REVIEW_REQUIRED`, not disposable in this pass: some packages may be downloadable, but provenance and exact-version recovery must be proven before any future removal. The 1.5G bundled Codex runtime is also `REVIEW_REQUIRED` because this active task depends on it.

## Current memory state

- Physical memory: 8 GiB.
- Snapshot after cleanup: 57% system-wide memory reported free.
- No Blender, Vite, esbuild or pnpm development process was running at the snapshot.
- The largest active processes were Codex/ChatGPT renderer and service processes plus WebKit; the largest single renderer was approximately 470 MiB RSS.
- Historical swap-in/swap-out and compressor counters remain very high, confirming that Blender plus local preview/build workloads previously exceeded this machine's comfortable working set.

## Runtime memory risks found in code

1. `ScenePreloader.verify()` performs a full `GET`, creates a `Blob`, and for GLBs copies it to an `ArrayBuffer`; the actual scene loader then imports the same resource again. This can hold the current scene and most of the next scene in memory simultaneously.
2. `ScenePreloader` has no `AbortController` or generation token. A late preload from an abandoned stage can continue and overwrite shared preload state.
3. `PlayerController` is destroyed and the 10 MiB formal player GLB is imported again on every playable-stage transition. Browser cache may remove network cost, but GPU/CPU allocations are repeatedly rebuilt.
4. `AvatarPreview` creates a second Babylon `Engine`, `Scene`, render loop and formal player while the main game engine remains alive.
5. Development review modes load both the formal environment and the candidate environment concurrently. This is useful for QA but unsafe as a default low-memory workflow.
6. Formal character disposal is rooted at the semantic root. A future malformed GLB with additional top-level nodes could leave imported resources behind unless all imported top-level nodes are owned by an explicit asset lease.
7. Asset sync scripts copy formal binaries into `client/public` during local `dev`/`build`, maintaining canonical and browser-serving copies. They also use whole-file `readFile()` hashing for some binaries.
8. `CinematicController` reads an entire locked MP4 into memory for SHA-256 and then assigns the URL to a `<video preload="auto">`, creating a second media read/cache path.

## Operating guardrails

- Keep Blender closed except for an explicitly approved asset-authoring session.
- Run only one local preview server and one browser tab for routine review.
- Do not run package installation, full test, build and browser automation concurrently.
- Keep at least 15 GiB free before any package install or browser build.
- Use cloud CI/build/e2e as the primary verification path once Git remote and cloud credentials are configured.
- Never run review query modes together with production-playthrough profiling.
- Do not create local project archives; use Git for lightweight source and object storage/LFS for reviewed binary policy later.
