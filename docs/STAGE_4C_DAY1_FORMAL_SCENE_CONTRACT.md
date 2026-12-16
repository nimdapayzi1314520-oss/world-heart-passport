# Stage 4C — Remaining Day 1 Formal Scene Integration Contract

Status: `CONTRACT_AND_RUNTIME_GATE_PASS / HARBOR_FORMAL_ACCEPTED / 4 DELIVERIES_MISSING`
Updated: 2026-08-29

## Outcome

Stage 4C prepared the four playable Day 1 environment slots without creating or
promoting substitute art. Stage 4D has since accepted the project-authored
Harbor GLB against this contract. The installed Player, Davis and Times Square
assets remain accepted and unchanged. Locked panoramas are dependencies or
visual-development bases, not substitutes for formal 3D geometry.

| Stage | Required formal slot | Current state |
|---|---|---|
| Study | `assets/3d/scenes/butler_study.glb` | `MISSING_FORMAL` |
| Harbor | `assets/3d/scenes/new_york_harbor_day1.glb` | `FORMAL_ACCEPTED` — Stage 4D evidence and exact-byte promotion PASS |
| Hotel lobby | `assets/3d/scenes/heartline_lobby.glb` | `MISSING_FORMAL` |
| Hotel room | `assets/3d/scenes/heartline_room.glb` | `MISSING_FORMAL` |
| Shared crowd/NPC kit | `assets/3d/characters/npc_archetypes.glb` | `MISSING_FORMAL` |

The machine-readable authority is
`assets/DAY1_RELEASE_ASSET_CONTRACT.json`. It also records the six final-audio
slots that remain missing.

## Required GLB semantics

Every scene must provide its declared aliases for:

- one semantic root;
- `walkable_ground`;
- `collision_static` with the scene's minimum collision-mesh count;
- `player_spawn`;
- `camera_bounds`;
- `navmesh`;
- every story interaction anchor declared for that location.

The GLB must additionally pass real-file import, minimum visual mesh count,
materials, resolved textures, sane meter scale, unit root scale, +Y up, -Z
forward and finite transforms. Runtime activation then verifies grounded spawn
and anchors, navigation coverage, collision exclusion and camera-bound coverage.

## Atomic replacement

`SceneLoader` always creates `proxyRoot` and disabled `formalRoot`. It pauses
movement while the current environment is settling. A delivered scene is
attached and `formalRoot` is enabled only after the complete scene-specific
contract passes. Invalid or absent files keep `formalRoot=OFF`,
`proxyRoot=ON`; story/save state is not changed.

Accepted formal runtime data may replace only spatial presentation data:
spawn, navigation bounds/blocked zones, camera bounds, interaction anchors and
interaction radii. Story flags and transitions remain owned by the existing
Day 1 state machine.

## Acceptance evidence contract

Each real delivery requires the evidence path declared in the asset contract.
The JSON must contain, at minimum:

```json
{
  "assetId": "heartline_lobby",
  "sha256": "<exact installed GLB hash>",
  "formalAssetReady": true,
  "result": "PASS_FORMAL_DAY1_SCENE"
}
```

The same hash must appear in `assets/3d/ASSET_PROVENANCE.json` with
`formalAssetState: FORMAL_ACCEPTED`. A merely present GLB is not synchronized to
the runtime public directory and cannot pass the release gate.

## Commands and current result

- `pnpm sync:day1-release-assets`: PASS; Harbor is synchronized only because its
  provenance, exact hash and runtime evidence match. Four undelivered 3D slots
  and six undelivered audio slots remain unsynchronized and explicitly missing.
- `pnpm day1:check`: PASS as a diagnostic command and reports
  `DAY1_RELEASE_GATE: BLOCKED` with the exact missing slots.
- `pnpm day1:check:production`: intentionally exits non-zero until all formal
  files, provenance, runtime evidence, audio acceptance and required stage
  reports pass.
- `pnpm build:day1-gold`: is the strict build entry and cannot currently build a
  falsely labelled Day 1 Gold candidate.
- `pnpm build:review`: PASS; development/review packaging contains the accepted
  Player, Davis, Times Square and Harbor GLBs plus missing-state manifests.

## Verified regression boundary

- TypeScript: PASS.
- Vitest after Stage 4D integration: 27 files / 70 tests PASS.
- Fresh local Chromium process, Hotel Lobby: `formal=OFF`, `proxy=ON`, slot
  `heartline_lobby -> MISSING`, zero browser errors.
- Formal Harbor browser acceptance: formal root ON, review/proxy roots OFF,
  Harbor Imprint and Manhattan prompts PASS, checkpoint 4/10 PASS, and formal
  Harbor-to-formal-Midtown transition PASS.
- Hotel Lobby and Hotel Room retain safe development fallback while absent.
- Fresh local Chromium process, Times Square: Player/Davis/Times Square all
  `READY`, `formal=ON`, `proxy=OFF`, canonical Davis dialogue visible, zero
  browser errors.
- Locked cinematic hashes: retained; no locked media file was edited.

## Exit authority

Stage 4 remains `IN PROGRESS`. Harbor is accepted; the next authorized work is
production and acceptance of Butler Study, followed by Heartline Lobby,
Heartline Room and the shared NPC kit, one formal delivery at a time. Stage 6,
Day 2 and aggregate Production Visual PASS remain unauthorized.
