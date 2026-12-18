# 《世界心动护照》纽约 Day One 交接包

请 gg 转交 Muse。本次按 [PR #9](https://github.com/nimdapayzi1314520-oss/world-heart-passport/pull/9) 的 [fe59c47](https://github.com/nimdapayzi1314520-oss/world-heart-passport/commit/fe59c47054342c25282ca1cc56643948c1e0a749) 整理，版本为 `0.11.0-dayone-framework`。

**[下载交接包 ZIP](./WHP-Muse-0.11.0.zip?raw=true)** · [在线阅读大纲](./Outline.md) · [查看 16 页 PDF](./Outline.pdf) · [原件清单](./Media.csv) · [下载文件校验值](./SHA256SUMS.txt)

大纲按该版本代码整理，包含九人、十城、32 天、九条角色线、独行线、四类结局及玩法。包内另附原始登记清单，便于在媒体到位时核对文件名、字节数及已登记的 SHA-256。

| 交接项目 | 本次可交付内容 |
| --- | --- |
| 游戏大纲 | PDF 和可编辑 Markdown。另存的同版本原始大纲文档 **无** |
| 管家 CG `butler_intro_final.mp4` | 无 |
| 纽约抵达 CG `new_york_day1_arrival_final.mp4` | 无 |
| 管家图标 | v1 无，v2 无 |
| 场景与封面原图 | 纽约港全景无，出发页封面无 |
| 正式场景 GLB | harbor 无，times_square 无，butler_study 无 |
| 正式角色 GLB | player 无，davis 无 |
| Day One 原版 UI | 设计图无，截图无 |

“无”表示本次未取得可核验的原件。历史清单里的 READY 和 FORMAL_ACCEPTED 仅说明登记状态。包内未收录候选图、开发代理或样模。

## 两段 CG 的接入位置

请先保留分镜占位。收到原文件后，对照[锁定清单](../../../LOCKED_CINEMATICS_MANIFEST.json)核验两段视频。登记规格均为 10 秒、1280 × 720、H.264。

1. 出发页之后、创建旅行者之前，在 `butler_cg` 播放管家介绍。
2. 创建旅行者之后、进入纽约 3D 世界之前，在 `arrival_cg` 播放纽约抵达片。

沿用 [Opening.ts](../../../client/src/v4/Opening.ts) 的阶段顺序，保留存档进度。管家图标 v1 仅有文件路径和大小，需另核来源。
