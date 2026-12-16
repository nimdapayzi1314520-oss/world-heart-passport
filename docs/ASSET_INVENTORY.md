# Asset Inventory

Date: 2026-08-30 (Asia/Shanghai)
Checkpoint mode: `MANIFEST_ONLY_NO_ARCHIVE_NO_BINARY_COPY`

## Inventory authority

The machine-readable inventory is `docs/CLOUD_BROWSER_CHECKPOINT_MANIFEST.json`. It contains every current project file path and byte size, SHA-256 for the lightweight source state, and individual SHA-256 records for all important authored Blender, GLB/GLTF and texture files. It creates no archive and makes no binary copy.

Current manifest totals:

- 3,432 inventoried files;
- 1,123,282,390 bytes inventoried (ignored regenerable roots and `.git` excluded);
- 298 lightweight source/configuration/document files hashed;
- 105 important 3D/texture files hashed, totaling 189,011,423 bytes;
- 85 texture files have individual SHA-256 records;
- important-asset aggregate SHA-256: `ae658aa1dba36576b6a6127c92dd165f240342921971c9060671aded97b9848f`.

## Important directory sizes

| Directory | Size | Classification |
| --- | ---: | --- |
| `assets/` | 937M | Preserve |
| `assets/3d/` | 916M | Preserve |
| `assets/3d/source/` | 866M | Preserve |
| `assets/3d/source/external/` | 749M | `REVIEW_REQUIRED`; provenance-sensitive external authoring inputs |
| `assets/3d/source/characters/` | 50M | Authored character sources; irreplaceable |
| `assets/3d/source/scenes/` | 67M | Authored scene sources/candidates/textures; irreplaceable |
| `assets/3d/characters/` | 24M | Accepted formal character slots |
| `assets/3d/scenes/` | 27M | Accepted formal scene slots |
| `client/public/assets/3d/` | 51M | Existing browser-serving copies; preserve, do not duplicate again |
| `DAY1_RELEASE_EVIDENCE/` | 32M | Acceptance/provenance evidence; preserve |
| `M3.5_EVIDENCE/` | 34M | Acceptance/runtime evidence; preserve |
| `tools/blender/` | 480K | Authoring/validation scripts; preserve, not executed in this pass |

## Reusable accepted formal assets

These are actual accepted formal assets according to `assets/3d/ASSET_PROVENANCE.json`, and their current bytes match the recorded final hashes. They are not proxies.

| Asset | Status | Canonical path | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| Player | `FORMAL_ACCEPTED` | `assets/3d/characters/player_rig.glb` | 10,638,012 | `4c4068778c3871f1fb4f0fb2dd123ab14bdc1dafcc570b38ad078d1d4356e617` |
| Davis | `FORMAL_ACCEPTED` | `assets/3d/characters/davis_rig.glb` | 14,183,828 | `2d1769c5cc4c3fda30d203eb2a0367ce2c84f21db9ae2915a4de26b726534f6f` |
| Times Square Day 1 | `FORMAL_ACCEPTED` | `assets/3d/scenes/times_square_day1.glb` | 12,035,160 | `15bf5604192391387defa60b1197ffa4d12ca5dc31b3b63265a271c311fe43d2` |
| New York Harbor Day 1 | `FORMAL_ACCEPTED` | `assets/3d/scenes/new_york_harbor_day1.glb` | 7,440,500 | `d366ea480f88d4f22a3d0d4b3bb04ff334bfc7ebc187fa6863431343331098bb` |
| Butler Study | `FORMAL_ACCEPTED` | `assets/3d/scenes/butler_study.glb` | 8,662,332 | `cc37597adfb72bdaa824cdf459c90135365cab665df2908a1546c630d1e16b4f` |

The corresponding existing `client/public/assets/3d/` files are byte-identical to the canonical accepted slots. No new public copy was created in this pass.

## Preserved authored Blender sources and current candidates

| Source/candidate | Classification | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| `assets/3d/source/characters/player/player_source.blend` | Accepted Player source | 11,660,540 | `40ba70388ce2a4dece74fe9c5d458132312c27660f839f6425d0817bd0f67cb0` |
| `assets/3d/source/characters/davis/davis_source.blend` | Accepted Davis source | 14,611,128 | `d2da34e09a3f95f2951d7bfb91bbacb1efb8d840865783b81f0f79031989f8ed` |
| `assets/3d/source/scenes/times_square_day1/times_square_day1_source.blend` | Accepted Times Square source | 4,025,362 | `4a226249e144d86d0691057ee82ee3adc6f977907bfc0b9c5973c8815f873960` |
| `assets/3d/source/scenes/new_york_harbor_day1/new_york_harbor_day1_source.blend` | Accepted Harbor source | 2,728,492 | `2fc84e540c5a4d48d6a16390a0d5e01774709a747f80b03e5b3d4ca2951d6bcc` |
| `assets/3d/source/scenes/butler_study/butler_study_source.blend` | Accepted Study source | 3,355,164 | `60c7cb789ae4801c6f8a7901f1d84972d520f57c87a5bba0d1622bed0e001f07` |
| `assets/3d/source/scenes/heartline_lobby/heartline_lobby_source.blend` | Preserved Stage 4F authored source | 2,557,012 | `c048d06d43e1481968ac9eaf2c2133c11b4abfa73d49e8ad097073a03e1f5cbc` |
| `assets/3d/source/scenes/heartline_lobby/heartline_lobby_candidate.glb` | `FORMAL_CANDIDATE`, not accepted | 6,670,148 | `6cc7780e45ca18a9f1ad323372f96c2240c1abec9a82ae3df823f27379c52c13` |

The Butler Study, Harbor and Times Square candidate GLBs are byte-identical to their promoted formal slots. Heartline Lobby is deliberately different: its candidate exists, but there is no accepted `assets/3d/scenes/heartline_lobby.glb` and the browser release manifest correctly keeps `formalAssetReady: false`.

## Missing or unaccepted release slots

| Slot | Actual state | Consequence |
| --- | --- | --- |
| `heartline_lobby` | Candidate exists; formal slot absent/unaccepted | Must remain candidate/review-only; cannot contribute to Production Visual PASS |
| `heartline_room` | `MISSING_FORMAL` | Hotel room uses development fallback and blocks complete formal Day 1 |
| `npc_archetypes` | `MISSING_FORMAL` | Non-Davis NPCs remain `DEV_PROXY` and block complete formal Day 1 |
| Day 1 ambience/SFX set | All required audio slots currently absent/unaccepted | Procedural/development audio remains; release gate stays blocked |

The current `client/public/assets/day1-release-asset-manifest.json` correctly marks only Butler Study and Harbor as accepted among the four non-Times-Square Day 1 environment slots. It marks Heartline Lobby, Heartline Room, NPC kit and required audio as not ready.

## Formal assets versus proxies

- Accepted Player, Davis, Times Square, Harbor and Butler Study GLBs are reusable formal assets.
- Heartline Lobby is a real authored production candidate, but it is **not** an accepted formal asset yet.
- Heartline Room, generic NPCs and missing audio remain development fallback slots.
- `proxyRoot/formalRoot` and candidate-review roots remain separate. No proxy, primitive stand-in or procedural model was reclassified as formal.
- Aggregate Day 1 Production Visual PASS remains blocked.

## Read-only integrity verification

`shasum -a 256 -c ASSET_SHA256SUMS.txt` passed for all nine locked media/image records after cleanup, including both locked cinematics and all registered locked environment/UI images. The cleanup did not alter a locked formal hash.

## Regenerable items

Dependencies, package-manager stores, Vite/build outputs, browser caches, updater caches and obsolete logs removed in the disk-safety pass are listed in `docs/LOCAL_RESOURCE_RISK_REPORT.md`. They are intentionally absent from the inventory and can be recreated when enough disk and cloud build capacity are available.
