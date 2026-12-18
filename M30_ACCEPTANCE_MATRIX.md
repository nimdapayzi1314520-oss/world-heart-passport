# M3.0 完整3D Day 1 验收矩阵

**结论：M3.0 的工程与Day 1玩法门禁通过；正式美术、角色动画、音频和目标设备性能测量待后续Codex交接完成。** 当前版本不将开发代理、缺失的GLB/纹理/音频或未测得的帧率描述为最终交付资产。

| 验收项 | 状态 | 可审计证据 |
|---|---|---|
| Day 1范围止于纽约完成 | 通过 | `GameFoundation.ts`仅实例化 Day 1；Day 2–30仅为锁定的数据槽。 |
| 固定流程与四项Day 1门槛 | 通过 | `day1-walkthrough.test.ts`、`day1-state.test.ts`，Davis、入住、进房、窗边后才可完成。 |
| 锁定CG和哈希阻断 | 通过 | `CinematicController.ts`、`cinematic-integrity.test.ts`；缺失或哈希异常会阻断推进。 |
| 30日路由与日程底层 | 通过 | `FoundationState`、`DayProgress[1..30]`、`RouteState`；只有Day 1可用，其余保持锁定。 |
| 通用任务与Journal | 通过 | `TaskRecord`、9项Day 1任务链、HUD读取Foundation任务状态。 |
| 角色与Davis自动首遇 | 通过 | `CharacterDescriptor`、`DavisEncounter.ts`、Times Square自动空间触发和`davis-encounter.test.ts`。 |
| AvatarDescriptor与开发玩家代理 | 通过 | 完整创角、跨场景持久化、动画状态接口、`DEV_PROXY_PLAYER`及正式GLB替换槽。 |
| 五场景真实XZ网格、路线和阻挡体 | 通过 | SceneManifest、NavigationSystem、港口/Times Square/酒店清单、导航测试。 |
| 第三人称、快走与触控镜头 | 通过 | `InputManager.ts`、`PlayerController.ts`、移动端镜头拖动区和浏览器截图。 |
| 资源预加载、释放与性能采样 | 通过（合同） | ScenePreloader、SceneLoader/WorldFactory/NpcPool显式释放、PerformanceSampler、生命周期测试。 |
| Day 1视觉和浏览器状态 | 通过（开发代理） | 护照首屏、桌面Times Square自动Davis、移动端首遇截图；正式艺术仍待替换。 |
| 正式模型/纹理/音频/设备FPS | 待Codex交接 | `AssetReplacementResolver.ts`和`M30_CODEX_ASSET_HANDOFF.md`标注缺口；无虚构性能数据。 |

## 测试命令

在源码根目录执行 `pnpm install && pnpm test && pnpm check && pnpm build`。本轮结果为 **14 个测试文件、22 项测试通过**；类型检查和生产构建通过。Vite 将游戏运行时拆为异步 `scene` 块，以降低护照首屏的脚本负担；游戏块仍约为 894 kB（gzip 约220 kB），后续正式GLB和音频接入时应继续按场景和资产包拆分。

## 范围声明

本验收包不包含 Day 2、其他城市、新角色剧情、新CG、非批准对白或伪造的正式资产。Day 1完成页之后的城市内容保持锁定，不应在当前分支开发。
