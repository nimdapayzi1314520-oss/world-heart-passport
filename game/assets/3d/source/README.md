# M3.5D Formal Asset Source Directory

This directory is the only source-art intake location for M3.5D. It contains no runtime asset and no placeholder model.

| Slot | Source directory | Final runtime export |
|---|---|---|
| Player | `characters/player/` | `../../characters/player_rig.glb` |
| Davis | `characters/davis/` | `../../characters/davis_rig.glb` |
| Times Square Day 1 | `scenes/times_square_day1/` | `../../scenes/times_square_day1.glb` |

Before a source file is placed here, add its creator, tool, license, original file name, delivery date and modification history to `assets/3d/ASSET_PROVENANCE.json`. Every delivered export begins as `FORMAL_CANDIDATE`; only the production gate and executed runtime matrix may promote it to `FORMAL_ACCEPTED`.

Do not place DEV_PROXY geometry, primitive test scenes, temporary Mixamo tests, unknown-license downloads or generated stand-ins in this directory.
