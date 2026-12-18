# 《世界心动护照》大纲与 Day One 素材清单

**[打开完整大纲](./docs/muse-handoff/0.11.0/Outline.md)** · [查看 16 页 PDF](./docs/muse-handoff/0.11.0/Outline.pdf) · [下载交接包 ZIP](./docs/muse-handoff/0.11.0/WHP-Muse-0.11.0.zip?raw=true) · [查看原件清单](./docs/muse-handoff/0.11.0/Media.csv) · [文件校验值](./docs/muse-handoff/0.11.0/SHA256SUMS.txt)

根据 [PR #9](https://github.com/nimdapayzi1314520-oss/world-heart-passport/pull/9) 的 [fe59c47](https://github.com/nimdapayzi1314520-oss/world-heart-passport/commit/fe59c47054342c25282ca1cc56643948c1e0a749) 整理，版本为 `0.11.0-dayone-framework`。大纲覆盖 9 位角色、10 座城市、32 天主线、9 条角色线和独行线、4 类结局及玩法规则。

## 大纲导读

| PDF 页码 | 内容 |
| --- | --- |
| 1–4 | 开场、九城相遇、新加坡汇合与第 23 天锁线 |
| 5–6 | 探索、约会、支线、存档、锁线条件及结局判定 |
| 7–15 | 九位角色各自的冲突、约会、决定、八天分线及结局 |
| 16 | 独行路线与第 32 天返程 |

## 原件交付情况

本次可交付完整大纲。下表的“无”表示未取得可核验的原件。历史清单中的 `READY` 或 `FORMAL_ACCEPTED` 是登记状态。交接包未收录候选图、代理模型、分镜截图或空文件。

| 项目 | 登记文件名 | 原件 |
| --- | --- | --- |
| 管家 CG | `butler_intro_final.mp4` | 无 |
| 纽约抵达 CG | `new_york_day1_arrival_final.mp4` | 无 |
| 管家图标 v1 | `butler_bust_passport_icon.png` | 无 |
| 管家图标 v2 | `butler_bust_passport_icon_v2.png` | 无 |
| 纽约港全景 | `new_york_harbor_golden_hour_v1.png` | 无 |
| 出发页封面 | `first_departure_cover_v1.png` | 无 |
| 纽约港场景（harbor） | `new_york_harbor_day1.glb` | 无 |
| 时代广场场景（times_square） | `times_square_day1.glb` | 无 |
| 管家书房场景（butler_study） | `butler_study.glb` | 无 |
| 玩家正式模型（player） | `player_rig.glb` | 无 |
| 戴维斯正式模型（davis） | `davis_rig.glb` | 无 |
| Day One 原版 UI 设计图或截图 | — | 无 |

## 给 Muse 的接入说明

两段 CG 暂用现有分镜。收到原视频后，请按 `Media.csv` 核验字节数与 SHA-256，再替换对应阶段。两段视频的登记规格均为 10 秒、1280 × 720、H.264。

1. 出发页之后、创建旅行者之前，在 `butler_cg` 播放管家介绍。
2. 创建旅行者之后、进入纽约 3D 世界之前，在 `arrival_cg` 播放纽约抵达片。

管家图标 v1 只有历史路径和字节数，缺少校验值，需另核来源。品牌徽记与两版管家图标是不同文件。

相关文件包括[开场顺序](./client/src/v4/Opening.ts)、[CG 锁定清单](./LOCKED_CINEMATICS_MANIFEST.json)和[正式资产登记表](./client/public/config/formal-assets.json)。
