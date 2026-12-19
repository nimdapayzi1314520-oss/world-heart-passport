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

**本次核查的 11 项原件均无。** 两段 CG、四张图片、三个 Day 1 场景和两个正式角色模型均未随分支或交接包交付。下表的“无”表示未找到可核验的文件本体。

2026-12-19 核查了仓库 12 个分支和 9 个 PR 的可达历史、交接包及 [GitHub Releases](https://github.com/nimdapayzi1314520-oss/world-heart-passport/releases) 的 4 个附件。按文件名和登记字节数分别查找，均未命中。[历史文档](./ASSETS.md) 中的 `/manus-storage/` 是相对站点根目录的路径，需原托管站点或导出的原件才能取回。历史状态 `READY` 和 `FORMAL_ACCEPTED` 不代表本分支包含文件。

| 项目 | 原件路径 | 文件本体 |
| --- | --- | --- |
| 管家 CG | `assets/cinematics/butler_intro_final.mp4` | 无 |
| 纽约抵达 CG | `assets/cinematics/new_york_day1_arrival_final.mp4` | 无 |
| 管家图标 v1 | `assets/ui/butler_bust_passport_icon.png` | 无 |
| 管家图标 v2 | `assets/ui/butler_bust_passport_icon_v2.png` | 无 |
| 纽约港全景 | `assets/environment/new_york_harbor_golden_hour_v1.png` | 无 |
| 出发页封面 | `assets/ui/first_departure_cover_v1.png` | 无 |
| 纽约港场景（harbor） | `assets/3d/scenes/new_york_harbor_day1.glb` | 无 |
| 时代广场场景（times_square） | `assets/3d/scenes/times_square_day1.glb` | 无 |
| 管家书房场景（butler_study） | `assets/3d/scenes/butler_study.glb` | 无 |
| 玩家正式模型（player） | `assets/3d/characters/player_rig.glb` | 无 |
| 戴维斯正式模型（davis） | `assets/3d/characters/davis_rig.glb` | 无 |
| Day One 原版 UI 设计图或截图 | — | 无 |

## 给 Muse 的接入说明

两段 CG 暂用现有分镜。收到原视频后，请按 `Media.csv` 核验字节数与 SHA-256，再替换对应阶段。两段视频的登记规格均为 10 秒、1280 × 720、H.264。

1. 出发页之后、创建旅行者之前，在 `butler_cg` 播放管家介绍。
2. 创建旅行者之后、进入纽约 3D 世界之前，在 `arrival_cg` 播放纽约抵达片。

管家图标 v1 只有历史路径和字节数，缺少校验值，需另核来源。品牌徽记与两版管家图标是不同文件。

相关文件包括[开场顺序](./client/src/v4/Opening.ts)、[CG 锁定清单](./LOCKED_CINEMATICS_MANIFEST.json)和[正式资产登记表](./client/public/config/formal-assets.json)。
