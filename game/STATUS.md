# STATUS.md — 真实完成状态

更新：2026-12-16 22:45 CST ｜ 分支 `dev/whp-full-game` ｜ 基线提交 `af8d8de` ｜ 本轮为 V4.0「入口优先」`0.9.0-entry`
技术架构：React + TypeScript + Babylon.js 9.22 + Vite + pnpm（未变）

## 本轮新增（入口优先，任务 1–8 全部有真实实现）
- `client/src/v4/Version.ts`：游戏版本 `0.9.0-entry`、存档数据版本 `v2`、开发/正式频道区分、更新内容、模块状态、已知问题、CHANGELOG（开发者面板与版本页共用真实数据）。
- `client/src/v4/SaveSystem.ts`：3 手动槽 + 1 自动槽；槽摘要含时间/Day/城市/路线/印章；v3 legacy 与 v1 存档迁移到 v2；升级前自动备份、可回退；异常退出恢复最近有效存档；损坏/更高版本存档拒绝，不伪造进度。修复「读取存档覆盖 updatedAt」的真实缺陷。
- `client/src/v4/BootChecks.ts`：启动页 5 步真实检查（存储可用性 / 版本迁移 / 剧情世界数据 / 存档槽 / 设置），进度按已完成步数推进，失败返回具体步骤与原因并可重试。
- `client/src/v4/Onboarding.ts`：5 步新游戏流程，真实调用引擎：抵达纽约 → 认识戴维斯（历史档案）→ 进入 DUMBO 书店与 NPC 对话（好感 +2、发现隐藏地点）→ 第一项历史剧情选择 → 第一枚护照印章；「保持距离」不发印章，可用真实探索补盖。
- `client/src/v4/GameEntry.tsx` + `v4.css`：启动页、主菜单 8 项真实功能、创建档案、游戏主界面（Day/日期/城市/地点/时段/天气/剧情对话/人物互动/好感度/护照/任务/地图/手机/游戏菜单），8 个可操作面板全部接真实引擎，响应式适配手机与电脑。
- `client/src/App.tsx`：默认 `/` 为 V4 入口；`?mode=3d` 保留原 3D Day 1 基线（安全回退，未改动）；`?mode=v3` 保留 V3/V4 试玩台。

## 真实测试结果（本轮）
- `tsc --noEmit`：PASS
- CI 测试：54 文件 / 274 passed / 1 skipped（新增 v4-entry 14 项）
- `vite build` + 服务端 esbuild：PASS（40s，chunk 体积警告为既有 Babylon.js 产物）
- 无头 Chrome 试玩闭环 `scripts/verify-v4-entry.mjs`：49/49 PASS（启动页→主菜单→建档→5 步开场→剧情选择→真实印章→自动/手动存档→关页重载→继续游戏→移动端 390×844 无溢出→各面板真实内容）
- 无头 Chrome 升级/回退 `scripts/verify-v4-upgrade.mjs`：9/9 PASS（v3 legacy Day 6 存档迁移后剧情选择/印章/数值/纪念品保留，备份存在，回退生效）
- 浏览器策略告警：构建注入的 manus-runtime 使用 `window.addEventListener("unload")` 触发 Chrome `Permissions policy violation`（source=violation, index.html line 66），非游戏代码错误、无 JS 异常、无 Vite error overlay，如实记录于 TEST_RESULTS.md。

## 未完成（不得标记完成）
- 正式 3D 人物模型/表情/骨骼动画/城市环境/约会动画/BGM/环境音/过场（P2，依赖正式资产，7 张 PNG 本机与发布站均 404）。
- 其余 9 城可进入场所与 NPC；九位男主完整约会流程；商店/购物/服装/礼物/手机聊天/任务面板/结局回顾；Day1–30 逐路线人工试玩与帧率实测。
- 移动端真机测试（当前仅无头 Chrome 视口模拟）。

## 硬约束
不覆盖腾讯云线上版本；不擅自推送 GitHub 或新建仓库；不删除原始备份；不恢复中国/上海/林峤路线；不虚构测试结果；不把 HTTP 200、构建成功或数据框架等同于完整可玩；每次升级保留可运行版本。

## 断点恢复
从 `TASK_QUEUE.md` 的 P1 顶部继续；提交历史 `git log --oneline`；试玩入口与命令见 `MAINTENANCE.md`。
