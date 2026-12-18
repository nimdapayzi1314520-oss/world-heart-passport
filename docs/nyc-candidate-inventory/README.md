# 纽约候选素材清点（Codex 补交核对）

范围锁定：Babylon.js、纽约 Day1–30、Davis 单线、Day21 后完整独行路线。
本目录全部为 CANDIDATE，待 Codex 核对；概念图/候选/代理音频不标正式，
九男主/十城资产在清单中标 OUT_OF_SCOPE_ARCHIVE，不作当前剧情。

## 文件
- inventory-handoff.csv / inventory-wav.csv：两个 Release 附件实际解压逐文件清单（路径/大小/SHA256/目标日/类型/状态）
- inventory-summary.md：两包核验结论（unzip -t、SHA256SUMS 1117/1117 一致、构成统计）
- audio-inventory.csv / audio-summary.md：声音逐项清点（时长/采样率/循环点/台词/生成方式/许可/接入状态）
- visual-reference.csv / visual-reference.md：Day2–30 分批视觉参考（首批 Day2/Day3，之后 4–10/11–20/21–30）

## 审阅页 5 图
原图在两 Release 包与本地资产中均不存在。已按纽约单城风格用现有场景渲染补齐
CANDIDATE 新补图放入 game/client/public/assets/dev-candidates/nyc-art/，
来源与错位说明见同目录 CANDIDATE-SOURCES.md（departure 页面语义为首日「首次启程」，
现图为 Day30 返程顶替；lobby 无大堂场景，现图为 Day27 走廊顶替；study 仅附录）。

## 关键缺失/许可
- Day1 场景 GLB 缺失；两 Release 包只有通用纽约环境声，不含逐日环境声（本地有 Day2–30 逐日）。
- Davis 12 句 TTS 草模实际存在（OGG+WAV，48kHz，2.72–4.16s），非真人配音，TTS 商用/再分发许可无凭证。
- UNKNOWN_REQUIRES_HUMAN_INPUT 音频 136 条；程序化合成类只有文档自述原创，无独立许可凭证。
- WAV 归档存在不等于已接入；接入状态见 audio-inventory.csv。
