# 纽约相关音频清点汇总（Davis 单线，全部 CANDIDATE）

> 登记范围：两 Release zip 中的纽约/Davis/玩家/通用音频 + 本地纽约音频资产
> （`batch1/audio`、`batch2/audio`、`batch3/audio`、`audio-rest/` 全部、
> `render-page-assets/studio_roomtone_day2.ogg`）。
> 本地 `production/`、`nine-3d/`、`github-upload/` 为九人生产/重复树，未重复登记。
> 每条均实测 SHA256 并用 ffprobe 读时长/采样率/声道/编码；ffprobe 失败 0 条。
> 接入状态一律按「归档 ≠ 已接入」登记，未实测引擎触发。

## 1. 总量

`audio-inventory.csv` 共 **516 条**：

| 来源 | 条数 | 说明 |
|---|---|---|
| handoff-zip | 108 | 纽约环境声 OGG 3（含分轨 2）+ 音乐 3 + 动作音效 14 + 支线任务音效 48 + Davis 台词 12 + 玩家台词 12 + DUMBO 样片音频 16（build-dist 与 game/client/public 各 8） |
| wav-zip | 90 | 上述 OGG 的 WAV 母带对应件（无分轨、无 DUMBO） |
| local | 318 | batch1–3 + audio-rest（逐日环境声/分轨/动机/脚步/UI/人物声音包/TTS 缓存）+ render-page-assets 1 |

已排除的范围外音频（不入 CSV）：交接包 75 条（八男主台词 48 + 九城环境声 27）、
WAV 包 57 条（八男主台词 48 + 九城环境声 9）。

按类别：支线任务音效 96、台词TTS草模 96、环境声分轨 92、环境声 63、动作/UI音效 58、
人物动作音 40、音乐/动机 31、TTS原始缓存 24、DUMBO样片音频 16。

规格实测：48kHz 492 条、24kHz 24 条（TTS 原始 mp3 缓存）；单声道 284、立体声 232；
编码 pcm_s16le 289、vorbis 203、mp3 24。

## 2. Davis 配音核实（重点结论）

**12 句 Davis TTS 草模文件实际存在**，三处齐全且可逐条对应台词文本
（`audio/voice-lines.csv` 与本地 `VOICE_NOTES.md` 一致）：

- 交接包 OGG：`audio/voice/davis_line_01.ogg` … `davis_line_12.ogg`（12 个）
- WAV 包母带：`audio/voice/davis_line_01.wav` … `davis_line_12.wav`（12 个）
- 本地：`audio-rest/character-voice/davis_line_01..12.wav` + `.ogg` +
  `_tts_cache/davis_line_01..12.mp3`（TTS 原始缓存）

实测规格：48kHz/16bit 单声道，时长依次 3.12 / 3.08 / 2.96 / 3.40 / 2.72 / 3.92 /
3.08 / 4.16 / 3.24 / 3.20 / 3.88 / 3.32 秒（OGG 与 WAV 一致）。
交接包 OGG 与本地 OGG 哈希逐条相同（同一批文件复制登记）。
玩家 12 句同理三处齐全。CSV 中 Davis 台词共 60 条（本地 36 + 两包各 12），
每条含台词文本，如 01「来了？坐，粗剪刚导出来。」、12「雨下大了，我送你到地铁口。」

性质：**合成 TTS 草模（VOICE_DRAFT），非真人配音**。本地 `build_voice.py` 文本登记
voice_id：Davis `avocado_v2:vdc_5723`、玩家 `avocado_v2:chip`；
但 TTS 服务商、声线授权人、商用/再分发许可凭证均未登记 →
CSV 中标 `UNKNOWN_REQUIRES_HUMAN_INPUT`。文档自述正式版须真人录制或另行授权。

## 3. 逐日环境声覆盖

- 本地：Day2–Day30 每日环境声齐全（每日 WAV+OGG+3 分轨；Day2 另有
  render-page-assets 副本 1 条，其哈希与 batch1 `studio_roomtone_day2.ogg`
  及交接包 DUMBO `indoor.ogg` 相同），另有动机变奏（Day4/10/20/30 等）。
  **Day1 无专属环境声**，只有通用港风 `nyc_harbor_wind_ferry`（batch1）。
- 两 Release zip：只有通用纽约环境声 `ambient/new_york.ogg/.wav`（60s 循环，
  文档称复用 batch1 港风处理）+ OGG 分轨，**不含 Day2–Day30 逐日环境声**。
  只靠 Release 两包无法覆盖逐日环境声，须用本地资产补齐。

## 4. 循环点

- 有文档登记并已写入 CSV：zip 音频据 `audio/audio-id-map.csv`
  （环境声/音乐为样本级 loop_start/loop_end，音效/台词为 one-shot）；
  本地逐日环境声/脚步据各批 `AUDIO_NOTES.md` 实测表（全长 0–end_sample 或不循环）。
- 未登记 128 条：本地台词 TTS 48、人物动作音 40、TTS 缓存 24、DUMBO 样片音频 16
  （均为 one-shot 类或无逐文件说明，CSV 标「未登记」）。

## 5. 创作者 / 生成方式 / 许可

- 程序化合成类（环境声/音乐/音效/人物动作音）：文档自述原创程序化合成
  （numpy 合成 + ffmpeg 编码、无第三方采样）、项目方可商用再分发；
  创作者姓名未登记，无独立许可凭证文件。CSV 据此登记，未标 UNKNOWN，
  但「自述」与「凭证」的区别已在 license_evidence 列写明。
- UNKNOWN_REQUIRES_HUMAN_INPUT 共 **136 条**：全部台词 TTS 草模 96（Davis/玩家，
  三处副本）、TTS 原始缓存 24、DUMBO 样片音频 16
  （manifest 仅称「Muse生产/交接包基线、原创或项目原有」，无逐文件生成/许可说明；
  其中 indoor.ogg 实测与 Day2 工作室环境声同哈希，street/confirm/motif/脚步
  无来源登记）。
- 重复哈希组 56 组：主要为交接包 OGG = 本地 OGG、DUMBO 双目录副本等，
  登记时保留各来源行，未去重，以便追溯。

## 6. 接入状态

516 条全部为归档/候选状态：zip 内为「交接包归档，未验证接入」，
本地为「本地资产归档，未验证接入」，DUMBO 16 条为「运行时目录内存在
(CANDIDATE，未实测触发)」。manifest 自报的「已接入」未作为接入证据采信。

## 7. 产出

- `audio-inventory.csv`（516 行）：source / path / file / size_bytes / sha256 /
  target_day / category / duration_s / sample_rate_hz / channels / codec /
  loop_points / line_text_zh / creator / generation_method / license_evidence /
  integration_status / scope
