# Day 1 Runtime Asset Inventory

Inventory scope: only the current Day 1 vertical slice — Launch, Traveler
Creation, Lobby, Passport/Globe, NYC Harbor, Times Square and Hotel. This is a
runtime delivery list, not an inventory of the future 30-day game.

The machine-readable delivery manifest is
`client/public/config/formal-assets.json`. It contains logical paths only and
is safe to publish with the source checkout. `WHP_ASSET_BASE_URL` is prepended
at runtime for a cloud read-only source; when unset, the same logical paths are
served locally.

## Runtime-required assets

`READY` entries below are current approved or locked runtime files. `MISSING`
entries are deliberately retained as blocking requirements; they are not
replaced by proxies in a production build.

| Logical asset | Source path | Status | Bytes | SHA-256 | Level usage | Required |
|---|---|---:|---:|---|---|---|
| Canonical passport emblem | `assets/brand/world-heart-passport-emblem.svg` | `READY` | 1,463 | `a442f4434d6648226e3a2b2087ca085fad8f87c307cd5e53a094bc8cf59f4cff` | Launch, creation, all levels | Yes |
| First departure cover | `assets/ui/first_departure_cover_v1.png` | `READY` | 2,527,792 | `64b2d36235eb6b5119da91d90773822d5e9fd3ca9bd2b44d02fc7bbb991333e2` | Launch | Yes |
| Butler intro | `assets/cinematics/butler_intro_final.mp4` | `READY` | 2,834,817 | `f1b18c332abd9bd5b8cf6147e5958a956998a021b9022bc22e0f920105854c82` | Lobby, Passport/Globe | Yes |
| New York arrival | `assets/cinematics/new_york_day1_arrival_final.mp4` | `READY` | 2,735,971 | `b215d332ae3862f7a3ba7ca4efe12834201182a5d5264772787698cff255a9f9` | NYC Day 1 | Yes |
| Study panorama | `assets/environment/travel_study_dusk_v1.png` | `READY` | 2,258,259 | `934f6fda831240eaea2b912b5c90cb864d9a4fbb87dc9efc8401f91d2a15ec4b` | Lobby, Passport/Globe | Yes |
| Butler Study formal scene | `assets/3d/scenes/butler_study.glb` | `READY / FORMAL_ACCEPTED` | 8,662,332 | `cc37597adfb72bdaa824cdf459c90135365cab665df2908a1546c630d1e16b4f` | Lobby, Passport/Globe | Yes |
| Harbor panorama | `assets/environment/new_york_harbor_golden_hour_v1.png` | `READY` | 1,747,563 | `2a47731c75c56fe456ecf3f0fdc350bcd143d9f45698d1653298be10d3596fb5` | NYC Harbor | Yes |
| New York Harbor formal scene | `assets/3d/scenes/new_york_harbor_day1.glb` | `READY / FORMAL_ACCEPTED` | 7,440,500 | `d366ea480f88d4f22a3d0d4b3bb04ff334bfc7ebc187fa6863431343331098bb` | NYC Harbor | Yes |
| Midtown panorama | `assets/environment/new_york_midtown_street_v1.png` | `READY` | 2,670,869 | `6921f07f9c77c0a05f89930781bc092cef678c096e02aa08306633d13ca03fb6` | Times Square | Yes |
| Formal player | `assets/3d/characters/player_rig.glb` | `READY / FORMAL_ACCEPTED` | 10,638,012 | `4c4068778c3871f1fb4f0fb2dd123ab14bdc1dafcc570b38ad078d1d4356e617` | Creation, NYC, Times Square, Hotel | Yes |
| Formal Davis | `assets/3d/characters/davis_rig.glb` | `READY / FORMAL_ACCEPTED` | 14,183,828 | `2d1769c5cc4c3fda30d203eb2a0367ce2c84f21db9ae2915a4de26b726534f6f` | Times Square | Yes |
| Formal Times Square | `assets/3d/scenes/times_square_day1.glb` | `READY / FORMAL_ACCEPTED` | 12,035,160 | `15bf5604192391387defa60b1197ffa4d12ca5dc31b3b63265a271c311fe43d2` | Times Square | Yes |
| Hotel lobby panorama | `assets/environment/heartline_hotel_lobby_v1.png` | `READY` | 1,975,612 | `2a21ee6cbdcc7e90e0b99a2bf341e9bba3df306b1f81545e9fc3905a23ecbe32` | Hotel | Yes |
| Formal Heartline lobby | `assets/3d/scenes/heartline_lobby.glb` | `MISSING_FORMAL` | — | — | Hotel | Yes |
| Hotel room panorama | `assets/environment/heartline_hotel_room_v1.png` | `READY` | 1,989,385 | `f9c13706e328c0d1acc10364e1d14444f9c4b71c30c62c834db7931a42925805` | Hotel | Yes |
| Formal Heartline room | `assets/3d/scenes/heartline_room.glb` | `MISSING_FORMAL` | — | — | Hotel | Yes |
| Day 1 NPC kit | `assets/3d/characters/npc_archetypes.glb` | `MISSING_FORMAL` | — | — | NYC, Times Square, Hotel | Yes |
| Harbor ambience | `assets/audio/day1/harbor_ambience.ogg` | `MISSING` | — | — | NYC Harbor | Yes |
| Midtown traffic/crowd | `assets/audio/day1/midtown_traffic_crowd.ogg` | `MISSING` | — | — | Times Square | Yes |
| Hotel lobby room tone | `assets/audio/day1/hotel_lobby_roomtone.ogg` | `MISSING` | — | — | Hotel | Yes |
| Hotel room night | `assets/audio/day1/hotel_room_night.ogg` | `MISSING` | — | — | Hotel | Yes |
| Player footsteps | `assets/audio/day1/player_footsteps.ogg` | `MISSING` | — | — | NYC, Times Square, Hotel | Yes |
| Interaction SFX | `assets/audio/day1/interaction_sfx.ogg` | `MISSING` | — | — | Lobby through Hotel | Yes |

Current present runtime total for the 14 `READY` entries: **71,701,563
bytes (approximately 68.4 MiB)**. This excludes the missing delivery slots.

## Non-runtime classifications

| Classification | Current scope | Handling |
|---|---|---|
| `AUTHORING_ONLY` | Blender sources under `assets/3d/source/` and their provenance records | Preserve locally; never upload as runtime delivery and never load in the browser |
| `REGENERABLE` | `node_modules`, Vite/build output, generated public sync manifests, caches and temporary renders | Excluded by `.gitignore`; recreate in CI or local review when needed |
| `UNKNOWN` | `assets/3d/source/external/` and any unapproved third-party source package | Not part of this Day 1 runtime manifest; requires provenance review before use |

The formal GLB entries above are the accepted runtime slots, not the authoring
sources. No proxy, primitive model, candidate-only file or Blender source is
counted as a formal runtime delivery.
