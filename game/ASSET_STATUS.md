# M3.4 / M3.5A 资产状态与替换清单

运行时注册表位于 `client/src/game/assets.ts`。`assets/` 是锁定媒体的唯一权威来源；`pnpm sync:assets` 会先核对 `ASSET_SHA256SUMS.txt`，再生成 `client/public/assets/` 审核副本。构建不得人工维护两套独立资源。

| 资产类别 | 当前状态 | 运行时行为 | 后续要求 |
|---|---|---|---|
| 两段锁定 CG | `LOCKED_FORMAL` | 本地读取并校验 SHA-256；未转码、未裁剪。 | 禁止替换、复用或修改。 |
| 管家护照图标、首次出发封面 | `LOCKED_FORMAL` | 本地、自包含；已纳入哈希完整性测试。 | 保持现有槽位与视觉顺序。 |
| 书房、纽约港、Midtown、酒店大堂、酒店房间全景 | `LOCKED_FORMAL` | 本地、自包含；预加载会实际读取并在浏览器支持时解码。 | 只承担视觉基底，不等同正式三维环境 GLB。 |
| 旧广告牌/酒店托管材质 | `ARCHIVE` | 已退出必需运行路径；不再依赖 `/manus-storage/`。 | 仅作历史参考。 |
| 玩家、Davis、NPC | `DEV_PROXY` / `MISSING_FORMAL` | 当前为可替换的程序化人形代理，不能称为最终角色。 | 需要正式 GLB、绑定、纹理和动画。 |
| 场景道具与正式环境 GLB | `DEV_PROXY` / `MISSING_FORMAL` | 可走、可交互；正式导入成功后原子切换 `proxyRoot` / `formalRoot`。 | 需要正式模型、碰撞与导航网格。 |
| 护照、地球仪、收集物 | `MISSING_FORMAL` | 旧书房迁移路径保留开发单例。 | 需要正式模型与交互动画。 |
| 音乐、环境音、SFX、配音 | `MISSING_FORMAL` | M3.4 提供尊重存档音量的程序化占位通道，明确标记 `PROCEDURAL_DEV_PROXY`。 | 需要授权明确的最终音频与混音。 |

## M3.5A 正式 3D 接入状态

`assets/3d/FORMAL_ASSET_MANIFEST.json` 是 M3.5A 三个正式 3D 槽位、语义节点和动画契约的唯一权威来源。以下状态描述接入能力，不能替代真实资产验收。

| M3.5A 项目 | 当前状态 | 事实依据 |
|---|---|---|
| 正式玩家 `player_rig.glb` | `MISSING_FORMAL` | 源路径已注册，但正式 GLB 尚未交付。 |
| 正式 Davis `davis_rig.glb` | `MISSING_FORMAL` | 源路径已注册，但正式 GLB 尚未交付。 |
| 正式 Times Square `times_square_day1.glb` | `MISSING_FORMAL` | 源路径已注册，但正式 GLB 尚未交付。 |
| 单一资产契约与语义映射 | `READY` | Manifest 驱动 loader、语义节点解析和生产交接包。 |
| 导入校验、DEV_PROXY 回退、生产门禁 | `READY` | 开发可回退；生产 Visual PASS 会因缺失正式资产失败。 |
| 角色/场景生产规格与 GLB 交接包 | `READY` | `docs/assets/` 与 `docs/M3.5_ASSET_HANDOFF/` 已提供。 |
| Production Visual PASS | `BLOCKED` | 必须在三份真实 GLB 安装后执行全矩阵，当前不能通过导入或代理替代。 |

## M3.5B / M3.5C 真实资产生产门禁（2026-08-27）

三份目标 GLB 仍不存在，但 M3.5C 已验证 Blender 5.2.0 LTS、Blender Python、无头临时 GLB 导出及重导入。当前状态是 `BLOCKED_PENDING_EXTERNAL_FORMAL_3D_ASSETS`，而不是工具链阻塞；未创建或接纳任何程序化、原始几何或未知来源模型。详见 `docs/M3.5C_BLENDER_TOOLCHAIN_REPORT.md`、`M3.5B_BLOCKED_FORMAL_ASSET_REPORT.md` 与 `assets/3d/ASSET_PROVENANCE.json`。

## 当前结论

工程与开场流程可试玩，关键本地媒体自包含；M3.5A 已具备真实正式 3D 资产的接入、校验和交接能力，但正式角色、正式环境 GLB 与最终音频仍缺失。本版本不是 production complete，也不能标记完整 Visual PASS。
