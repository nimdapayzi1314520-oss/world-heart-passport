# CHANGELOG.md — 版本更新记录

- `0.14.0-portraits`（2026-12-21）：九位男主立绘表情接入。54 张六表情立绘（calm/smile/blush/serious/tired/surprised）切格去白底透明、宽 384px WebP 约 1.0MB，入 `client/src/v4/assets-portraits/`（.gitignore 限定目录例外）；对白框/约会框/剧情面板显示当前说话男主，表情映射纯函数 `PortraitExpression.ts`（positive 好感≥45 脸红、steady 好感≥24 微笑、distant 认真、告别疲惫、惊讶语气标记 surprised，显式 emotion 字段预留最高优先）；图鉴用 calm 立绘（未相遇不露脸）。luca 原图 452×301 低清先行接入，代码与清单标注待补高清。剧情/数值/存档未改。
- 32 天统一排期（2026-12-19，自主完成第 1 批）：纽约 Day1–3（Day3 曼哈顿试映室启程 T 场）、九城早期至 Day19、新加坡汇合 Day20–22（Davis 汇合 R 场零数值）、锁线 Day23、路线段 Day24–31 回锁线角色城市（排他 Day29、补确认 Day31）、Day32 回新加坡最终门站结局；T/R 零数值零旗标零印章，九人主线公平 16/22；隐藏剧情与 Davis D 场不再补发正向旗标；memory_burn 不可达结局移除（旧档迁移为 ne）；存档 SAVE_SCHEMA_VERSION 3，30→32 天 id 映射迁移（V4 多槽与 V3 legacy 同一映射，版本门控只跑一次）；节日表与汇合动机（new-design）落地；DayRouteCatalog/GlobalCampaignAtlas 对齐 32 天/288 格。
- `8d2a346` (2026-12-16 00:47)：CampaignScript / CampaignProgress / CampaignBridge + GameWorld Day1 桥接 + 15 测试。
- `f786533` (2026-12-16 01:25)：V3.0 九位男主与全球设定恢复、多条件解锁、纽约半开放世界、12 类支线、Day 剧情引擎、可操作试玩台、34 测试。
- V4.0-P0（当前工作树，待提交）：Day21-30 真实剧情场景（LateCampaign）+ 恋爱养成与五类结局引擎（Relationship）+ 九位男主完整扩展设定（CharacterLore，全部标记 new-design）+ 主菜单/设置/新游戏/继续游戏启动壳 + 「关系·结局」面板；修复结局锁定后被新旗标改写的真实缺陷；测试增至 53 文件 / 258 passed / 1 skipped。
- V4.0-P1（当前工作树，待提交）：3 类原模板支线补为真实可玩，12 项全部 playable；测试 53 文件 / 260 passed / 1 skipped。
- 断点文件建立：STATUS / TASK_QUEUE / MASTER_ROADMAP / CHARACTER_BIBLE / WORLD_BIBLE / STORY_BIBLE / TEST_RESULTS / ASSET_MANIFEST / CHANGELOG / MAINTENANCE。
- `b8b07e2` / `af8d8de`（2026-12-16 01:39）：上述 V4.0 P0 / P1 已正式提交，最新提交 `af8d8de`。
- V4.0 入口优先版本 `0.9.0-entry`（2026-12-16，本次）：`client/src/v4/` 新增 Version / SaveSystem / BootChecks / GameView / Onboarding / GameEntry / v4.css；`App.tsx` 默认路由改为正式启动页，`?mode=3d` 保留原 3D Day 1 基线，`?mode=v3` 保留试玩台。详见 Version.ts 的 RELEASE_NOTES。新增 `client/tests/v4-entry.test.ts` 14 测试；CI 增至 54 文件 / 274 passed / 1 skipped。新增 `scripts/verify-v4-entry.mjs`（49 项浏览器验收）与 `scripts/verify-v4-upgrade.mjs`（9 项升级/回退验收）。
