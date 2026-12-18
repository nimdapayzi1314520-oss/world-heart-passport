# M3.0 Codex 正式资产交接清单

Codex可在不改写游戏逻辑的情况下向下列固定槽位提供正式资产。所有路径相对于可部署的 `assets/` 根目录；如果文件尚未提供，运行时必须保持当前DEV_PROXY/MISSING_FORMAL行为而非替换成临时图片。

| 资产槽 | 目标路径 | 格式与要求 | 当前状态 |
|---|---|---|---|
| 玩家角色 | `assets/3d/characters/player_rig.glb` | GLB；含Idle/Walk/Run/Interact/Dialogue映射；保持AvatarDescriptor材质分层。 | DEV_PROXY。 |
| Davis | `assets/3d/characters/davis_rig.glb` | GLB；仅站立、拍摄和首次相遇姿态；不可新增对白。 | MISSING_FORMAL。 |
| 人群原型 | `assets/3d/characters/npc_archetypes.glb` | GLB；静态或低成本Idle，可供NpcPool距离裁剪。 | MISSING_FORMAL。 |
| 书房 | `assets/3d/scenes/butler_study.glb` | GLB；护照与地球仪不应重复；保持现有交互锚点。 | DEV_PROXY。 |
| 港口 | `assets/3d/scenes/new_york_harbor_day1.glb` | GLB；可走码头、栏杆、渡船、远景和城市模块。 | DEV_PROXY。 |
| Times Square | `assets/3d/scenes/times_square_day1.glb` | GLB；道路、斑马线、店面、广告牌、车道、Davis拍摄区。 | DEV_PROXY。 |
| 酒店大堂 | `assets/3d/scenes/heartline_lobby.glb` | GLB；前台、行李区、休息区、电梯区。 | DEV_PROXY。 |
| 酒店房间 | `assets/3d/scenes/heartline_room.glb` | GLB；床、桌、窗、行李与房门。 | DEV_PROXY。 |
| 核心道具 | `assets/3d/props/passport.glb`、`assets/3d/props/globe.glb`、`assets/3d/props/day1_hotel_props.glb` | GLB；不能复制交互单例。 | MISSING_FORMAL。 |
| 音频 | `assets/audio/day1/` | 每场景环境层、触发SFX；音量仍由Save设置控制。 | MISSING_FORMAL。 |

## 锚点与替换规则

正式环境必须保留 `SceneManifest` 中的玩家出生点、交互节点、自动触发体、路由节点和阻挡区域。正式GLB导入只能经过 `FormalAssetLoader.tryLoadFormalAsset()`；加载失败必须留在原DEV_PROXY状态并产生失败记录，绝不能阻断已经验证的Day 1玩法。

角色角色资产必须对齐 `PlayerController` 的 `Idle`、`Walk`、`Run`、`Interact`、`Dialogue` 状态接口。Davis只能使用 `canonical_only` 对话权限。锁定CG不属于Codex替换范围，仍需由`CinematicController`原样播放并在播放前验证哈希。
