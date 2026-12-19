# PR #9 审核与合并建议

基线为 7d09978 → fed0a62。建议先处理高风险存档问题和支线越界，再放行。仅提交报告与只读探针，未修改游戏。完整文件清单见 [scope.tsv](scope.tsv)，共 92 文件，含 49 个 client/src TypeScript/TSX、24 个测试及媒体、样式、构建与文档。全差异清点、静态检查和自动化回归覆盖该基线，人工细读集中在运行入口、存档、排期、关系、支线与打包。没有把全套测试通过当作逐行审完所有 UI、文案、3D 及视频的证据。

## 复现与证据

在仓库根目录用 pnpm 10.4.1 按锁文件安装。运行 `node_modules/.bin/tsx formal-assets/audit/probe.mts`，对照 [results.txt](results.txt)。使用内存对象，异常档均为合成样本。用 `git diff 7d09978 fed0a62 -- <路径>` 定位差异。下文路径相对 client/src。

- `node_modules/.bin/tsc --noEmit` 无错误。Vitest 排除 **/*.local-assets.test.ts，79 文件、566 通过、1 跳过。另跑 `node --test scripts/*.test.mjs`，13 通过。未要求或搜索历史资产。
- V4 探针从已完成引导的初始数据开始，Day 1–22 主线全选第一项，自动前往剧情目的地，恋爱线 Day 22 在新加坡正式约会一次选 listen。每晚按 GameEntry 推进、序列化及迁回当前版本。九人各跑五种选择，另跑一次独行，共 46 条。此测试不含浏览器点击、CG 和真实设备。
- 每位结果依序为直接确认 HE、Day 29 暂缓且 Day 31 补确认 HE、两次暂缓 NE、就此别过 BE、告别独行 NE。Day 23 起独行是 single_he，进度 10。锁线要求好感 24、信任 28、至少一枚本人正旗、零越界。HE 还需 45/55、全部本人正旗、明确承诺、排他确认且未暂停，无 final_part。steady 可取正旗。未发现九条 HE 被排期整体封死。
- 检查了 ScheduleMigration 的版本门控、早期 M/C/B 重排、Day 3 离别及 Day 20 重逢补记、旧 21→23 锁线与 22–29→24–31 路线、30→32 结局、memory_burn 清理，以及 SaveSystem 的备份与升级。下列部分属于边界风险，未声称正常新档必然触发。

### 跨版本复跑

运行 `node_modules/.bin/tsx formal-assets/audit/legacy.mts`，从 git archive 7d09978 读取 #8 的真实 v2 逻辑，在临时目录逐日模拟九人及独行，在日初和每次选项后存档。跳过引导，旧 Day 21 为恋爱线预置好感 68 和信任 65，单测迁移而非旧版数值可达性。759 次全部读入，二次迁移一致，锁定角色与独行进度保留，日历同步，未发现未结算且无目标又不能推进的状态。见 [legacy.txt](legacy.txt)。旧 21 日尚未锁线落在新 22 日重验印章，完成路线细节后存的档会直接指向下一未完成日。探针没有逐字段比较所有纪念品或测全部异常组合。

## 高风险

**优先处理自动覆盖。** v4/SaveSystem.ts 214–225、280–308 和 GameEntry.tsx 199–204。拒读未来版本及损坏 JSON 后，writeSlot 仍将无效槽当空槽直接 setItem。用临时 Chromium 配置在 whp-v4-save:autosave 写入 schemaVersion=4，打开护照 → 开始游戏 → 跳过 → 确认旅行者 → 跳过 → 打开菜单 → 人物互动。在这些步骤版本仍为 4，选「拍照打卡」后变成 3，原文丢失。真实 UI 已复现；损坏 JSON 另经函数层验证。建议区分空槽和不可读槽，自动写入不得覆盖不可读原文，提供导出、隔离及明确重置选项。

**存储访问被禁时白屏。** GameEntry.tsx 128 在模块初始化读取 window.localStorage，早于 BootChecks 的异常处理。用 getter 抛 SecurityError 模拟禁用存储，body 为空且记录 Storage denied，正常对照可进入标题。建议将获取 storage 对象本身也包入异常处理并进入可读的启动失败界面。

以上两例在打包后运行 `node formal-assets/audit/storage.cjs`，需要 Playwright 和 Chromium。脚本使用独立临时上下文、本地拦截的 HTTP 响应和模拟存档，不访问用户真实数据。输出见 [storage.txt](storage.txt)。本机文件 URL 受浏览器策略限制，未验证直接双击。



1. **关系缺失仍被当作成功迁移**。v4/SaveSystem.ts 214–274、488–555，v3/systems/Relationship.ts 278–302。用 buildSlot 创建好感 42 的存档，删除 data.rel.leads，保留 rel.schemaVersion=1，再 migrateSave。返回成功且 Davis 好感为 0，其他人也由空值补齐。与删除整个 rel 会拒绝的行为不一致。旧版升级可能写回降级数据，升级备份可用于恢复。建议对已有关系的版本校验容器和既有角色记录，区分历史缺字段与损坏。
2. **可读入无法推进的中途档**。同上及 v4/CampaignItinerary.ts 12–14、StoryFlow.ts 67–84。用 Day 24、free.day=1、endingLocked=true、endingId=null 的槽读档。通过校验，目的地为 null，推进仍要求完成 Day 24。单独将 free.day 改成 24 也无法解除结局锁。应校验结局与天数的一致性，明确拒绝或提供可恢复路径，并统一两份日历。
3. **隐藏恋爱支线绕过路线限制**。v3/systems/SideActivities.ts 217–239。设纽约、已见 Davis、activeLeadId=davis、发现隐藏地点、好感 41、有两枚正旗，分别设独行、锁 Noah、已结算 NE。调用 hidden_romance 三次独立测试均成功，好感变 49、约会数增加。复现到系统入口，未断言全部状态均可由正式 UI 点击到。建议与 Dates.unavailable 共用路线守卫。

## 中风险

4. **约会副本占用正式约会机会，但关系好感没增加**。SideActivities.ts 73–105、266–277，Dates.ts 60–69、93–104，GameEntry.tsx 376–379。Day 22 新加坡约 Davis，副本成功后 free.affinity +6、rel 好感 +0，正式邀请提示当天已约过。锁线与 HE 读 rel。汇合点传 placeIndex=-99 同样成功，写入无效地点 token。建议统一奖励口径、单独定义汇合地点 ID，并在扣费前校验下标。
5. **社交可无限回精力**。SideActivities.ts 151–157。与 NPC 交谈一次后保持同一天，精力从 0 连续执行 social_event 20 次至 20，无新增交谈、时间或费用。若非设计允许无限恢复，建议加日标记或消费新的交谈记录。
6. **干净检出无法直接打包单文件**。仓库根 scripts/inline-playtest.mjs 27–28。根目录无 dist/，执行 pnpm build:playtest-single 后 pnpm package:playtest-single，前者成功，后者写 dist/whp-playtest.html 报 ENOENT。创建输出目录后复跑得到 8,269,443 字节。建议脚本自行创建目录。未改脚本。

## 低风险与设计确认

7. ChapterUnlock.ts 231–242 和 StoryFlow.ts 78 按数组长度检查印章。已完成 Day 22 时用同一印章重复六次可过关，显示端 GameView.ts 102 按集合计数。正常流程多处去重，此处主要影响导入档。
8. LateCampaign.ts 234、267、279–301 和 Relationship.ts 264–269。正常从 Day 23 锁人后再改独行只得 1/5，旅行挑战写 unlock.soloChallenges，未写 rel.soloProgress。正常完整独行则必过 5。若产品希望两条路径都能靠途中独立行动改变结局，需要另定计分规则。当前符合按进度结算，不据此判定代码错误。

## PR 合并操作建议

GitHub 快照中 #6、#8、#9 均为 open draft，#5、#7 为 open。以下仅本地试合并。三步都保留祖先关系，逐步核对 CI 后再操作。

| PR | 当前目标 → 头提交 | 处理 |
|---|---|---|
| #6 | dev/whp-full-game 364c196 → ff50bc4 | 先合入 dev，保留原提交 |
| #8 | codex/global-campaign-world-atlas ff50bc4 → 7d09978 | #6 合后将 #8 改投 dev，检查增量 22 文件 |
| #9 | codex/nine-city-playable-backbone 7d09978 → fed0a62 | #8 合后将 #9 改投 dev，核对增量 92 文件，处理上列问题 |
| #5 | dev → 6aa16f7 | 保留来源及候选验收材料，建议拆分 docs 和公开目录示例，按需纳入 |
| #7 | dev → cbdaebe | 保留相机与测试价值，独立移植开发验收台，确认运行依赖后再合 |

在各步改投前保留上游分支，检查 GitHub 是否已自动改投。使用 merge commit 或可控快进，避免 squash/rebase 重写父提交后出现重复差异。不要只把 #9 合到 #8 的旧分支。dev 与 main 不同，后续主线发布另行处理。

用 git merge-tree --write-tree 分别试 364c196 ff50bc4、ff50bc4 7d09978、7d09978 fed0a62，均无文本冲突，最终树 e235c8c922c0605ea1d6f5aef396a31b46d50e4b 等于 #9。#5 与 #7 互试干净。fed0a62 与 6aa16f7 冲突在 .gitignore，保留 #9 的 CG 白名单及 #5 限定目录的 jpg/png 例外，不放开全仓。fed0a62 与 cbdaebe 冲突在 client/src/App.tsx，保留 #9 唯一入口、开发标识及 mode 分流，仅在 DEV 下显式启用 candidateReview=nyc。#5 的截图不等于 #7 运行模型。处理后回归默认入口、开发入口、移动相机、30→32 迁移与九人路线。无实际合并、关单、改投或推送 PR 原分支。
