# NYC Day2/Day3 优化候选包（CANDIDATE，未合并、未改正式计数）

回应 Codex 对 PR #5 的两个接入阻塞：模型碎片化、坐标系冲突。项目 Babylon 9.22.2 + 默认左手系验证。

## 用哪个文件
- **运行时接入用 `_lh.glb`**：`scenes/nyc_day2_brooklyn_studio_lh.glb`、`scenes/nyc_day3_screening_room_lh.glb`
  - Babylon 默认左手系（`useRightHandedSystem=false`，与现有 Day1 运行时一致，不切换整游戏手性）
  - authored 几何/节点 x 已预镜像，loader 镜像后锚点世界坐标恢复灰盒值（实测见 validation json）
  - UV u 已翻转，补偿左手相机屏幕左右翻转，白板/银幕文字可读（截图验证）
  - COLLIDER/WALKABLE/CAMERA_SAFE_RANGE 的 extras 保持灰盒原值（loader 不变换 extras，运行时直读即正确）
- `_rh.glb` 为右手系对照版（须 `useRightHandedSystem=true`），仅供对比，不要接入现有运行时。

## 优化（静态网格按材质合并，语义节点保留）
| 场景 | mesh 前→后 | material | draw call 估算 前→后 | 三角面 | 文件大小 前→后(LH) |
|---|---|---|---|---|---|
| Day2 工作室 | 465 → 50 | 50 | 465 → 50 | 21,608 不变 | 2,286,868 → 1,902,236 B |
| Day3 影院 | 550 → 40 | 40 | 550 → 40 | 16,868 不变 | 1,939,336 → 1,466,900 B |

合并方式：烘焙节点平移、按材质合并为 `MERGED_<material>` 单网格；ANCHOR_*/PLAYER_SPAWN/WALKABLE/COLLISION_ROOT/INTERACTION_ANCHOR_*/CAMERA_SAFE_RANGE/BOUNDS_walkable/COLLIDER_* 语义节点原样保留（含 extras）。材质/贴图/emissive/alpha（glass、beam）原样保留，贴图内嵌无外链。源脚本 `optimize_glb.py`。

注：Babylon 场景中 mesh 数为 51/41（多 1 个 loader __root__），draw call 估算按几何 mesh 计 50/40，未含阴影 pass。

## Babylon 9.22.2 左手系验证（NullEngine + 无头 Chromium SwiftShader，非真机）
- 加载：两场 `_lh` 在 9.22.2 默认左手系加载成功，零页面错误，加载约 0.3–0.5s（本地无头）
- 锚点：Day2 剪辑台 (-2.7,1.9)、排期白板 (1.7,3.6)、授权夹 (3.35,-0.5)、Davis 站位 (-2.0,2.25)、出生 (0,-4.1) 全部与灰盒一致；Day3 放映幕前 (0,3.35)、试映座位 (0,0.15)、授权文件 (3.95,-2.2) 一致。原版 GLB 在左手系锚点 x 镜像（对照组不匹配），证明须用 `_lh`
- 包围盒：`_lh` 在左手系与 `_rh` 在右手系一致（Day2 x[-16,6.07]、Day3 x[-6.07,6.07]），几何与锚点对位
- 路线/碰撞：0.1m 网格 A*（玩家半径 0.25m），出生点到全部锚点可达且锚点不在碰撞体内；Day3 中央过道可达放映幕前与授权文件
- 截图：`screenshots-babylon-9.22.2-lh/` 桌面 1280×720 与移动 390×844 视口，白板/银幕文字可读、无黑面反面。无头软件渲染 FPS 3–12，不代表真机
- 屏幕左右：左手相机看同一世界与右手预览左右相反，这是左手运行时固有约定；世界坐标/锚点/碰撞与灰盒一致，文字已用 UV 翻转补偿

## 仍待 Codex 运行时验收
真实运行时接入加载、角色行走碰撞与过道可达、镜头遮挡与 CAMERA_SAFE_RANGE、锚点触发、移动端真机帧率与实际 draw call、光照/透明排序、Davis 站位新锚点 ID 确认。许可仍 UNKNOWN_REQUIRES_HUMAN_INPUT，无 .blend（脚本为源文件）。全部 CANDIDATE。

## 下载位置（大 GLB 不进 Git）
- 候选包 `whp-nyc-day2-day3-optimized-candidate.zip`（5,788,555 B）SHA-256 `55c61c19604ed72fe554b455d96cc82b5c13ac68ec7f344cc83222664da5d76e`
- draft Release tag `nyc-day2-day3-optimized-candidate-2026-12-18` 附件
- Day2 `_lh` SHA-256 `d8cdaa2434f253c65e9e369504dbaf842c035bfff5d51d4d95d8ad464f8f4f93`；Day3 `_lh` SHA-256 `ede44f6564393e82d47873603f08083049b4f331c8f06d66f4c2a52d1b851cb5`
