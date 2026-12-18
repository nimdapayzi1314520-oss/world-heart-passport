# M3.0 Day 1 差距审计

当前 M2.1 工程已经具备可复用的 React、TypeScript、Babylon.js、SceneManifest/Registry/Loader、SaveContract/LegacySaveImporter、AvatarDescriptor 和 CinematicController。两段锁定CG使用播放前 Web Crypto SHA-256 校验，并在读取、哈希或播放失败时阻断流程；该机制保留，不再改写。

| M3.0要求 | 当前状态 | M3.0实施处理 |
|---|---|---|
| Day 1固定流程与四项完成门槛 | 已实现基础阶段、Davis自动触发、入住、房间与窗边门槛。 | 保持叙事范围，增加任务合同和可恢复Journal，不新增角色剧情。 |
| Day 2–30可扩展路由/日程 | 缺失；存档仅含Day 1阶段。 | 增加 `RouteState`、30日 `DayProgress`、城市解锁和场景恢复合同，但仅实例化New York / Day 1。 |
| 通用任务系统 | 缺失；GameWorld中存在阶段专用触发分支。 | 增加任务、前置条件、空间/对话触发、完成/失败、Journal数据模型，并用Day 1任务定义验证。 |
| 通用角色系统 | 仅有AvatarDescriptor与Davis布尔状态。 | 增加CharacterDescriptor、关系阶段、对话许可、世界位置与未来GLB动画槽，不创作Davis后续台词。 |
| 场景模板与资源生命周期 | 清单仅覆盖五个Day 1类型，预算字段较小。 | 扩展模板枚举、清单元数据、加载进度、预加载/释放、可见性、对象池和性能采样接口。 |
| 玩家控制与动画接口 | 具备WASD、E、鼠标旋转与单虚拟移动向量；无快走、触控镜头或状态机。 | 加入Shift快走、触控镜头手势、动画状态枚举和正式GLB替换槽。 |
| Day 1可走世界表现 | 有开发代理网格和工程边界。 | 增强模块网格、路线、阻挡体、NPC池、相机焦点和预加载；正式美术仍显式标记为待Codex提供。 |
| 验收与浏览器流程 | 已有单元测试、构建和部分截图。 | 增加M30测试、资源释放/输入/HUD/触控测试、可复现演练与M30文档包。 |

## 范围纪律

M3.0只实现通用系统及其数据合同，不能添加Day 2–30的剧情、城市地图、角色、CG或正式艺术。Day 1仍止于 `New York / Day 1 Complete`。任何正式模型、纹理、广告牌、角色肖像、音频或视觉资产替换均由后续Codex交接清单定义。
