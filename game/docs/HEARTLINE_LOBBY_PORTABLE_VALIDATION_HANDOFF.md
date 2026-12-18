# Heartline Lobby Portable Validation Handoff

Status: `BLOCKED_PENDING_RESOURCE_AND_PROVENANCE`

This handoff is for validating the existing Heartline Lobby candidate on a sufficiently resourced machine or cloud runner. It does not create, remodel, re-export, promote, or replace the candidate. The original GLB, editable source, textures, locked references, evidence and provenance remain outside Git and must be treated as read-only inputs.

## Exact candidate identity

| Field | Required value |
| --- | --- |
| `assetId` | `heartline_lobby` |
| Candidate | `assets/3d/source/scenes/heartline_lobby/heartline_lobby_candidate.glb` |
| Expected bytes | `6,670,148` |
| Expected SHA-256 | `6cc7780e45ca18a9f1ad323372f96c2240c1abec9a82ae3df823f27379c52c13` |
| Runtime status | Candidate only; `formalAssetReady: false` |
| Promotion target | `assets/3d/scenes/heartline_lobby.glb` only after every gate passes |

The candidate is not currently in the repository's formal asset slot or READY upload inventory. Do not add the GLB, `.blend`, texture folder or render output to Git.

## Minimum validation environment

- At least 20 GiB free disk before opening Blender or producing evidence.
- Preferably at least 16 GiB RAM; do not use the current 8 GiB Mac for this validation.
- A Blender version compatible with the project's existing authoring/export pipeline, with headless Python enabled.
- The existing Babylon.js Day 1 browser build and a browser capable of exposing console, network and performance evidence.
- The locked Heartline hotel reference image and the project-side validation scripts, available outside the Git asset payload if the validator needs them.

Record the machine, OS, Blender version, browser version, available disk and RAM in the evidence report. The 20 GiB disk gate is mandatory; it must not be lowered to make the run pass.

## Preflight and immutable input check

Run from a checkout or validation package whose project root is represented by `<PROJECT_ROOT>`:

```bash
PROJECT_ROOT=<PROJECT_ROOT>
CANDIDATE="$PROJECT_ROOT/assets/3d/source/scenes/heartline_lobby/heartline_lobby_candidate.glb"

df -h "$PROJECT_ROOT"
shasum -a 256 "$CANDIDATE"  # use sha256sum on hosts without shasum
stat -f '%z bytes %N' "$CANDIDATE" 2>/dev/null || stat -c '%s bytes %n' "$CANDIDATE"
```

Stop before opening Blender if the candidate hash or byte count differs. The expected result is the exact hash and `6,670,148` bytes above. Do not normalize, trim, re-save or overwrite the input.

## Deterministic Blender validation

The existing project validator performs a factory-reset clean import and checks the candidate without exporting a replacement. Run it once in a controlled headless session:

```bash
BLENDER_BIN=<BLENDER_EXECUTABLE>
PROJECT_ROOT=<PROJECT_ROOT>
CANDIDATE="$PROJECT_ROOT/assets/3d/source/scenes/heartline_lobby/heartline_lobby_candidate.glb"

"$BLENDER_BIN" --background --factory-startup \
  --python "$PROJECT_ROOT/tools/blender/lobby/validate_lobby_candidate.py" -- \
  --input "$CANDIDATE" \
  --project-root "$PROJECT_ROOT" \
  > "$PROJECT_ROOT/heartline-lobby-blender-validation.json"
```

The output must be retained as lightweight JSON evidence outside the formal asset payload. The clean import must pass all of the following:

- exact input SHA-256 and byte count;
- no missing external resources or textures, finite transforms, sane root scale, meter dimensions and valid geometry/material assignments;
- required semantic nodes: `DAY1_HEARTLINE_LOBBY_ROOT`, `walkable_ground`, `collision_static`, `player_spawn`, `camera_bounds`, `navmesh`, `interaction_checkin`, `interaction_elevator`;
- Heartline identity nodes and no proxy, placeholder, temporary or baked gameplay-text markers;
- walkable ground, collision-compatible geometry and usable navmesh layout;
- deterministic spawn and camera-safe bounds;
- check-in and elevator anchors at the existing contract positions;
- no mutation of the original candidate.

The current validator also enforces the existing Stage 4F candidate metadata, visual mesh/triangle/texture budgets and locked-reference binding. A non-zero exit is a validation failure that must be recorded, not bypassed by changing the candidate or validator.

## Lightweight visual evidence

Only if the Blender resource gate passes, open the preserved editable source in a separate validation session and render the existing fixed 1280×720 review views one at a time. Do not render at high resolution and do not save over the source:

```bash
"$BLENDER_BIN" --background \
  "$PROJECT_ROOT/assets/3d/source/scenes/heartline_lobby/heartline_lobby_source.blend" \
  --python "$PROJECT_ROOT/tools/blender/lobby/render_lobby_candidate.py" -- \
  --project-root "$PROJECT_ROOT" \
  --view 01_spawn_to_reception
```

Repeat only for the views needed by the reviewer: `01_spawn_to_reception`, `02_checkin_anchor`, `03_elevator_anchor`, `04_window_lounge`, and one overview such as `08_high_overview`. Store screenshots in an external review package and label each with the exact candidate SHA-256. Human visual review must cover property identity, reception depth, premium stone/dark wood/warm-light continuity, readable circulation, no baked gameplay text and no proxy appearance.

## Existing browser runtime review

Use the development-only candidate review surface in a clean browser profile. The review host must expose the same candidate at `/__stage4f__/heartline_lobby_candidate.glb` with the candidate headers and `formalAssetReady: false`; do not make this route a production formal slot.

For each run, record browser build/commit, URL, timestamp, console errors, network response headers, screenshot and the returned `Stage4FLobbyReviewReport` metrics. Use the existing scenarios without changing story code:

```text
<REVIEW_ORIGIN>/?stage4FReview=lobby&stage4FScenario=spawn
<REVIEW_ORIGIN>/?stage4FReview=lobby&stage4FScenario=checkin
<REVIEW_ORIGIN>/?stage4FReview=lobby&stage4FScenario=elevator
```

Use a valid Day 1 save/flow for story-gated interactions. Do not seed a production manifest or alter story flags merely to make a scenario pass. If a review harness uses a fixture, record the fixture identity and keep it development-only.

| Runtime criterion | PASS evidence required |
| --- | --- |
| Lobby loads | Candidate request returns the expected candidate headers; Babylon import completes; no fatal console/network error. |
| Player grounded | Spawn report and gameplay capture show the player at the deterministic lobby spawn without falling or jittering. |
| Floor/major geometry collision | Walk into the floor, reception shell and major furniture/walls; record no tunneling or unintended route block. |
| Required route reachable | Spawn → reception/check-in → elevator route is traversable with normal controls and documented clearance. |
| Check-in reachable | Check-in anchor is reachable within the existing 2.8m interaction radius; interaction updates only the approved save state. |
| Elevator reachable | Elevator anchor is reachable within the existing 2.4m interaction radius; transition request succeeds only with its story prerequisite. |
| Camera safe | Normal gameplay camera stays inside the existing lobby envelope and cannot escape through walls, ceiling or window. |
| Transition/save stable | Checkpoint/save and next-state transition remain valid after the candidate review; no story-state drift. |
| Level disposal | Leaving the review level releases Lobby-owned resources; no disposed-object error appears on the next level. |
| Player persistence | Persistent Player template/resources survive the level switch without a duplicate full Player load or broken animation. |

Any failed criterion remains `PENDING` or `BLOCKED` until reproduced, diagnosed and independently reviewed. A static node pass is not runtime acceptance.

## Performance evidence

Capture the following fields for the exact candidate and browser build:

```text
candidateSha256:
blenderVersion:
browserBuild:
loadDurationMs:
meshCount:
primitiveCount:
materialCount:
textureCount:
triangleCount:
collisionMeshCount:
drawCalls:
frameTimeSampleMs:
memoryBeforeLoad:
memoryAfterLoad:
memoryAfterLevelExit:
gpuOrResourcePressure:
disposalObservation:
performanceReviewer:
performanceReviewResult:
```

Use the existing Hotel Lobby performance budget as the reference context (`drawCalls: 100`, `triangles: 80,000`, `sceneLoadTimeMs: 1,600`, `textureMemoryMb: 90`, target 60 FPS). Do not invent a new threshold or declare PASS from a single machine reading; if the evidence does not support an agreed threshold, record `HUMAN/PERFORMANCE BASELINE REVIEW REQUIRED`.

## Exact promotion gate

The candidate may move from `MISSING_FORMAL` to `FORMAL_ACCEPTED`/`READY` only when every item below is PASS against the exact hash:

```text
STATIC_GLTF_VALIDATION = PASS
BLENDER_VALIDATION = PASS
RUNTIME_VALIDATION = PASS
VISUAL_REVIEW = PASS
PERFORMANCE_REVIEW = PASS
PROVENANCE = PASS
EXACT_SHA256_APPROVAL = PASS
```

Promotion requires a separate authorized change to `formal-assets.json`, the Day 1 readiness matrix, the READY upload inventory and the corresponding evidence/provenance records. This handoff does not authorize that change and does not alter the current `TOTAL=23`, `READY=14`, `MISSING=9` state.

## Current blockers and handoff outputs

- Local Blender validation: blocked by the current machine's approximately 14 GiB free disk and 8 GiB RAM.
- Provenance: blocked until the candidate-specific template is completed with real source, creator, license, commercial-rights and modification history.
- Runtime, visual and performance: not formally run in this resource-constrained session.
- Handoff outputs: this document, the existing static [acceptance report](HEARTLINE_LOBBY_ACCEPTANCE_REPORT.md), and [provenance template](HEARTLINE_LOBBY_PROVENANCE_TEMPLATE.json).
