# 纽约 Day1–30 Davis 单线 — Release 附件清点核验汇总

> 范围：纽约 Day1–30、Davis 单线，全部按 CANDIDATE 登记（本轮不授予任何「正式候选」）。
> 其余八位男主（Noah/Luca/Minato/Jaewon/Elian/Conor/Mikkel/Alonso）与九城
> （温哥华/里约/东京/首尔/日内瓦/都柏林/巴塞罗那/哥本哈根/新加坡）资产一律标
> `OUT_OF_SCOPE_ARCHIVE` / 状态「范围外归档」。
> 方法：对两个 zip 实际 `unzip -t` + 实际解压到本目录 `extract-handoff/`、`extract-wav/`，
> 逐文件计算 SHA256 后分类。未运行、未构建、未导入包内任何代码（解压内容曾触发执行风险提示，
> 仅做哈希/文本/ffprobe 清点）。结论均为本次实测，不复述旧报告。

## 1. 两包完整性

| 包 | zip 大小 | zip SHA256 | unzip -t | 解压文件数 | 解压总大小 |
|---|---|---|---|---|---|
| whp-nine-workbuddy-handoff.zip | 110,081,804 B | `811108bf1fdc3d962b0565e19fb94b3ae16841df7db7d31f5c3efaef8cfc4cc3` | exit 0，1119 条 OK，No errors | 1119 | 162,536,446 B |
| whp-nine-audio-wav-masters.zip | 150,844,815 B | `4d2836649e3a3b02aed7a592eb5c267c170ac5d0ee4cb1b7396f9b7eebefabba` | exit 0，147 条 OK，No errors | 147（全部 .wav） | 173,219,268 B |

日志：`unzip-test-handoff.log`、`unzip-test-wav.log`、`zip-sha256.txt`（同目录）。

## 2. 哈希核验（全量，非抽查部分已注明）

- 交接包内 `SHA256SUMS.txt`：1117 条，逐条与实测 SHA256 比对 **1117/1117 一致**，
  无不一致、无缺失文件。未被该清单覆盖的只有 2 个文件：`SHA256SUMS.txt` 本身与 `manifest.json`。
- 交接包内 `manifest.json`：1306 条（其自报状态：已接入 793 / 样模 246 / 未测 225 / MISSING 42；
  此为清单自报，本轮未验证「已接入」，不予采信为接入结论）。
  其中带哈希且文件在本包内的 1117 条 **全部一致**；147 条在本包内不存在——恰为 WAV 母带
  （即第二个 zip 的 147 个文件，清单把两包合并登记）；42 条 MISSING 无哈希、无文件。
- WAV 包内无哈希清单。抽查复算：每 15 个取 1 个 + 全部 12 条 Davis 台词，共 21 个文件
  二次计算 SHA256，**21/21 与清单一致**（清单本身即本次逐文件实测值）。

## 3. 交接包构成（1119 文件）

按范围：

| scope | 文件数 | 大小 |
|---|---|---|
| CANDIDATE_NYC_DAVIS（纽约/Davis/玩家/DUMBO） | 164 | 约 87.7 MB |
| CANDIDATE_GENERIC（通用源码/文档/数据/音效/音乐） | 787 | 约 11.9 MB |
| OUT_OF_SCOPE_ARCHIVE（九人/十城） | 168 | 约 62.9 MB |

范围外 168 个构成：其他男主台词 OGG 48、其他城市环境声 OGG 27（含分轨）、
其他男主贴图 24、渲染图 9、GLB 8、build-dist 运行时副本 8、game/client 副本 8、
九城场景各 4（GLB+预览图+平面图+说明）×9=36。

按资产类型：源码 554、音频OGG 183、文档 159、GLB模型 68、数据/配置 60、贴图 30、
场景预览图 18、渲染/概念参考图 12、截图 11、数据表 9、品牌/矢量图 6、无扩展名/配置 6、
视频 1、嵌套压缩包 1、补丁 1。

按状态：开发候选 343、源文件 340、运行时(CANDIDATE) 252、概念参考 16、范围外归档 168。
（无「正式候选」：按本轮口径全部 CANDIDATE。）

按目标日：通用 877、范围外 168、Day1 45、Day2–Day30 各 1（即每日场景 GLB 各 1 个）。

关键实测事实：

- 纽约场景 GLB 在 `scenes/new_york/` 共 **29 个，覆盖 Day2–Day30，缺 Day1**。
  Day1 在包内只有文档/源码/来源登记/证据 JSON（45 个文件），无 Day1 场景 GLB。
- 范围内 GLB 共 35 个：29 个纽约日场景 + `characters/glb/davis_animated.glb`、
  `player_animated.glb` + build-dist 与 game/client/public 各一份 Davis 运行时副本
  与 DUMBO player.glb。
- 嵌套压缩包 1 个：`evidence/dumbo-sample/whp-nine-dumbo-preview.zip`
  （`unzip -l` 显示内含 245 个文件；本轮只登记本体，未展开计入 1119）。
- 通用 787 个以 game/ 源码与文档为主，其中 `data/` 下 11 个数据文件
  （characters.json、world.json 等）可能含九人/十城条目，本轮按文件登记、
  未逐条拆分，已在 CSV notes 标注。

## 4. WAV 母带包构成（147 文件，全部 WAV）

| scope | 文件数 | 大小 |
|---|---|---|
| CANDIDATE_NYC_DAVIS（纽约环境声 1 + Davis 台词 12 + 玩家台词 12） | 25 | 约 19.2 MB |
| CANDIDATE_GENERIC（音乐 3 + 动作音效 14 + 支线任务音效 48） | 65 | 约 31.4 MB |
| OUT_OF_SCOPE_ARCHIVE（九城环境声 9 + 八男主台词 48） | 57 | 约 122.6 MB |

注意：WAV 包**没有** Day2–Day30 逐日环境声母带，只有通用 `ambient/new_york.wav`；
逐日环境声只在本地资产中（见 audio-summary.md）。分轨 stem 也无 WAV（仅交接包 OGG）。

## 5. 五张图核查（departure.jpg / harbor.jpg / midtown.jpg / lobby.jpg / room.jpg）

在以下四处全量按文件名（不分大小写）查找：两 zip 解压内容、本地
`<local-archive>/`（排除本清点目录）、`<local-archive>/`。

**结论：五张全部不存在**（无路径/大小/哈希可报）。仅有同词根的其他文件
（如 harbor 相关音频、Day29 截图 png、lobby/harbor 源码），均不是这五张 jpg。

## 6. docs/NYC_30_DAY_GAME_OUTLINE.md

- 交接包内存在：`whp-nine-workbuddy-handoff/game/docs/NYC_30_DAY_GAME_OUTLINE.md`，
  4228 B，SHA256 `94b510d38594b7cf0f05dafff358a41b2fa60ae2913f488219a78c3b8aea5d23`。
  WAV 包内无此文件。
- 本地有 6 份副本，大小与哈希与包内完全相同（4228 B，同上哈希）：
  - `<local-archive>/nine-3d/game_source/docs/NYC_30_DAY_GAME_OUTLINE.md`
  - `<local-archive>/nine-3d/work/game/docs/NYC_30_DAY_GAME_OUTLINE.md`
  - `<local-archive>/nine-3d/github-pkg/世界心动护照_GitHub全量数据/branches/dev-whp-full-game/docs/NYC_30_DAY_GAME_OUTLINE.md`
  - `<local-archive>/nine-3d/github-pkg/世界心动护照_GitHub全量数据/branches/dot-nyc-day1-30-preview/docs/NYC_30_DAY_GAME_OUTLINE.md`
  - `<local-archive>/production/package/whp-nine-workbuddy-handoff/game/docs/NYC_30_DAY_GAME_OUTLINE.md`
  - `<local-archive>/github-upload/repo/game/docs/NYC_30_DAY_GAME_OUTLINE.md`

## 7. 缺失与许可问题（本次实测层面）

- Day1 场景 GLB 缺失（包内与本地 batch 场景均从 Day2 起）；Day1 只有源码/文档/证据登记。
- manifest 自报 42 条 MISSING（无文件）：含正式蒙皮、眨眼/口型、各城 venue_2/3 等，
  其中九城部分属范围外；Davis/player 正式蒙皮与表情 morph 属范围内缺失。
- 许可凭证：Davis/player 角色有来源登记目录
  （`game/assets/3d/characters/DAVIS_ASSET_PROVENANCE/`、`PLAYER_ASSET_PROVENANCE/`，
  含 LICENSE/SOURCE_URL/购买下载记录文本，称 MakeHuman/Quaternius CC0）；
  其余资产（场景 GLB、贴图、通用源码数据）包内无逐文件许可凭证，
  仅 manifest/REPORT 自述「原创程序化生成可商用再分发」，无独立凭证文件。
  音频许可问题见 audio-summary.md（TTS 台词与 DUMBO 音频为 UNKNOWN_REQUIRES_HUMAN_INPUT）。

## 8. 产出文件

- `inventory-handoff.csv`（1119 行）：path_in_zip / size_bytes / sha256 / target_day /
  scope / asset_type / status / notes
- `inventory-wav.csv`（147 行）：同上字段
- `audio-inventory.csv` + `audio-summary.md`：声音清点（见该文件）
- `extract-handoff/`、`extract-wav/`：两包实际解压目录（合计约 336 MB，可在确认后删除）
- `build_inventory.py`：本次清点脚本（可复现；不执行包内代码）

## 9. Codex 核对保留事实（修正提交补充）

- Day1 场景 GLB 缺失。
- Day2–30 场景 GLB 未过 Babylon 实机加载 / 碰撞 / 路线 / 性能验收（仅归档清点与软件渲染截图）。
- Davis 12 句台词为 TTS 草模，非真人配音，商用许可凭证缺失。
- 136 条音频来源授权待确认（UNKNOWN_REQUIRES_HUMAN_INPUT）。
- 两 ZIP 哈希为本次清点实测值，标注：待独立复算。
- 全部资产保持 CANDIDATE；本提交不改 READY / MISSING 数量，不授予正式状态。
- 审阅页候选图：departure.jpg 为 Day30 返程候选图，不冒充首次启程；lobby.jpg 为酒店走廊，不冒充酒店大堂；无真实对应图的位置在页面标注「待补」。
