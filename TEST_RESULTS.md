# TEST_RESULTS.md — 实际测试记录（不虚构）

最后实测：2026-12-16 22:45 CST ｜ 基线提交 `af8d8de` ｜ 本轮版本 `0.9.0-entry`

| 项目 | 命令 / 方式 | 真实结果 |
|---|---|---|
| 类型检查 | `tsc --noEmit` | PASS（0 error） |
| 全量 CI 测试 | `vitest run --exclude '**/*.local-assets.test.ts'` | 54 文件 / 274 passed / 1 skipped |
| 新增入口测试 | `vitest run client/tests/v4-entry.test.ts` | 14 passed（启动检查 / 多槽 / 迁移回退 / 开场闭环 / 展示层与面板数据） |
| 生产构建 | `vite build` + esbuild server | PASS（40.04s；chunk >500kB 警告来自既有 Babylon.js 产物） |
| 浏览器试玩闭环 | `node scripts/verify-v4-entry.mjs`（CDP 无头 Chrome） | **49/49 PASS** |
| 浏览器升级/回退 | `node scripts/verify-v4-upgrade.mjs`（CDP 无头 Chrome） | **9/9 PASS** |

## 49 项浏览器验收覆盖
启动页 Logo/标题/进度/5 步检查 → 主菜单 8 项按钮与禁用状态 → 创建档案与显示名称 → 5 步开场（认识戴维斯、书店真实互动、第一项剧情选择、第一枚印章）→ 主界面 HUD（Day/日期/城市/地点/时段/天气/好感度/印章）与当前任务、剧情对话 → 8 个面板真实内容 → 自动存档 + 手动存档（含真实印章与主线记录、schema v2）→ 重载页面后「继续游戏」恢复档案与印章且不重播开场 → 移动端 390×844 无横向溢出 → 无游戏代码控制台错误、无未捕获异常、无 Vite error overlay。

## 9 项升级/回退验收覆盖
v3 legacy Day 6 存档自动迁移到 v2 槽；原有 2 条剧情选择、印章、好感度 12、纪念品完整保留；升级前备份存在且原始键未删除；主菜单可读回 Day 6；游戏中 HUD 恢复 Day 6 / 印章 / 好感度；设置页回退入口可用且回退后新槽清空、旧存档仍在。

## 已修复的真实缺陷（本轮）
- `SaveSystem.migrateSave`：读取/列举存档原本会把 `updatedAt` 重写为当前时间，导致存档时间与「最近有效存档」判定失真；改为仅显式写入时更新时间，保留 `createdAt`。
- `GameEntry.applyDay` 与 `Onboarding.applyIntroChoice`：把剧情选择产生的 `freeRoam.stamps` / `affinity` 通过 `syncUnlock` 同步到章节解锁状态，避免护照与解锁条件不一致。

## 已知失败 / 阻塞（如实记录）
- Chrome `Permissions policy violation: unload is not allowed in this document.`（2 条，`source=violation`，`dist/public/index.html` 第 66 行）：来自构建注入的 `vite-plugin-manus-runtime` 内联脚本 `window.addEventListener("unload")`，非本轮代码、非 JS 异常、不影响功能；验收脚本将其单列为环境告警而非游戏错误。
- `pnpm test` 全套含 `*.local-assets.test.ts`：3 文件失败，原因是正式 GLB / `.blend` 资产缺失（非逻辑错误）；CI 口径已排除并记录。
- `build:review`：FAIL，缺 7 张正式 PNG（本机与发布站均 404），未用占位替代。
- `3d:check`：FAIL，本机无 Blender。
- `world:check:stage4a` / `stage5`：FAIL，缺验收证据。
- 未做：九位男主逐路线人工试玩、内存/帧率实测、移动端真机测试。

## 结论
入口层已达成「能启动、能玩、能存档、可升级」的第一版验收标准；**不等于完整游戏交付**，正式 3D 美术与其余城市/约会/购物/聊天等内容仍缺。禁止用本表推断 30 天内容已全部完成。
