# 外部审核说明｜《世界心动护照》

该审核包包含可构建的 React 19 + Babylon.js 浏览器游戏源码、Day 1 受控接管文档、锁定CG清单以及本轮交互增强记录。运行 `pnpm install` 后使用 `pnpm check` 与 `pnpm build` 可复现编译验证；开发模式使用 `pnpm dev`。

## 本轮审核重点

| 模块 | 预期行为 | 主要代码位置 |
|---|---|---|
| 护照启程 | 点击「打开护照」后，护照以翻开式转场退场，显示护照核验、旅行档案、纽约路线三阶段平滑进度，再进入创建旅行者。 | `client/src/game/UiLayer.ts` 的 `playDepartureTransition()`；`client/src/game/GameWorld.ts` 的 `startNewGame()`；`client/src/index.css` 的 `whp-departure` 样式。 |
| Davis 初遇 | 玩家进入 Times Square 的 Davis 触发范围后，先出现既定首句，再出现两条可点击回应；选择写入持久化状态后汇入「那欢迎你。Davis。」。 | `client/src/game/GameWorld.ts` 的 `startDavisEncounter()` 与 `resolveDavisChoice()`；`client/src/game/UiLayer.ts` 的 `choose()`。 |
| 叙事事实 | 任一回应都必须将 `day1.met_davis_day1 = true` 保留为不可替代的 Day 1 完成门槛；同时记录 `day1.davisFirstChoice`。 | `client/src/game/GameState.ts`。 |
| 视觉验收入口 | `/?demo=1` 直达 Times Square 的真实三维演示；`/?demo=1&choice=1` 直达Davis选择面板，用于截图审核。 | `GameWorld.ts` 的 `demo` 逻辑。 |

## 锁定内容边界

`BUTLER_INTRO_FINAL` 与 `NEW_YORK_DAY1_ARRIVAL_FINAL` 是不可再创作的原样视频资产。正式播放前会计算 SHA-256，核验失败必须阻止剧情推进。其元数据与核验策略位于 `LOCKED_CINEMATICS_MANIFEST.json`、`LOCKED_CINEMATICS_AUDIT.md` 和 `client/src/game/CinematicController.ts`。

## 审核提醒

项目不包含 `node_modules`、构建输出或受托管保护的二进制视频；这些文件不应进入源码审核包。运行时图片与视频通过 `/manus-storage/` 生命周期URL引用，完整的资产对应关系位于 `ASSETS.md`。正式实时角色模型、全量审校文本和专业音频仍未提供，且已如实记录在 `SPEC_GAPS.md`。
