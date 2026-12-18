# Day2 / Day3 Babylon 场景候选包（CANDIDATE）

范围：Babylon.js、纽约 Day1–30、Davis 主线 Day21 后独行。全部 **CANDIDATE**，非正式资产，未接入游戏运行时，未过 Codex 运行时验收（碰撞/路线/性能/真机）。

## 文件（大文件在候选 Release 附件，不进 Git）

| 文件 | 字节 | SHA-256 |
|---|---:|---|
| nyc_day2_brooklyn_studio.glb | 2286868 | 2f219fc2b46873d66cbab3919c92db202d2d446a929370bba7993db9c0fd575b |
| nyc_day3_screening_room.glb | 1939336 | c0098509612634e1f6f7cf1e6e460042e9a057119bbacae7926099b2996723d4 |

下载位置：见本目录 `RELEASE-LOCATION.md`（draft Release 附件）。
源文件：`build_scenes.py`（纯 Python 程序化构建，含贴图生成；可复现）。**Blender 源文件不存在**（环境无 Blender），.blend 为 MISSING，构建脚本即源文件。
校验：`validate_scenes.py` + `validation.json`（Day2 31 项 / Day3 37 项 PASS）；`babylon-import-test.json`（Babylon.js 9.40 NullEngine 导入，锚点坐标核对）。
节点清单：`day2-node-list.csv` / `day3-node-list.csv`。碰撞导航布局图：`day2-layout.png` / `day3-layout.png`。
截图：`screenshots-babylon/` 为 Babylon.js 9.40 无头 Chromium（SwiftShader 软件渲染）实机渲染截图（正常视角/交互近景/俯视，俯视隐藏天花板），非真机 GPU 截图；`scenes/screenshots/` 为自写软件渲染器布局图，非引擎截图。

## 坐标 / 朝向 / 比例 / 节点命名

- 单位米；x 右、z 向后墙、y 上，与灰盒同坐标，锚点/碰撞体数值即灰盒坐标，不要改数值。
- **Babylon 必须 `scene.useRightHandedSystem = true`**，否则 glTF 导入 x 镜像、锚点与玩法坐标左右相反（已实测：右手系下锚点坐标与灰盒逐一一致，见 babylon-import-test.json）。注意右手系下从出生点望向后墙时 +x 出现在画面左侧，属坐标系固有表现，集成侧镜头/移动映射需按此验收。
- 相机远平面：Day2 >= 40（窗外视觉层至 x=-16），Day3 >= 30。镜头安全范围见 `CAMERA_SAFE_RANGE` 节点 extras（候选值）。
- 节点合同：根 `NYC_Day2_BrooklynStudio` / `NYC_Day3_ScreeningRoom`；`ANCHOR_spawn`、`ANCHOR_<调查点id>`（extras id/title）；别名 `PLAYER_SPAWN`、`WALKABLE`、`COLLISION_ROOT`、`INTERACTION_ANCHOR_<id>`；`BOUNDS_walkable` extras {minX,maxX,minZ,maxZ}；`COLLIDER_*` extras 为 AABB；`CAMERA_SAFE_RANGE` extras 为镜头钳制候选范围。网格英文语义命名。
- 材质 PBR，贴图全部内嵌 GLB，不依赖外部 URL；无 normal map（未伪造）。

## Day2 Brooklyn 纪录片工作室

可走 bounds x[-5.7,5.7] z[-4.7,4.7]，出生 (0,-4.1)。剪辑台（双屏/调音台/监听音箱）、排期素材板（白板+软木板）、授权资料（授权柜+打开的授权文件夹）、Davis 工作站位锚点 `ANCHOR_davis_workstation (-2.0,2.25)`（**候选新锚点，ID 待确认**，extras 已标 CANDIDATE_PENDING_ID_CONFIRMATION）。窗外街区纵深为视觉层几何（街道/人行道/对面砖楼/路灯/停放车辆/晨光背景面，x<-6，**无碰撞、不可走**，节点前缀 Exterior_）。碰撞体：剪辑台、授权柜。调查锚点均在碰撞体外、通道畅通（布局图核对）。

## Day3 Manhattan 独立影院试映室

可走 bounds 同上，出生 (0,-4.1)。座椅 2 组×3 排×3 座、中央过道（x[-1.24,1.24] 无碰撞体）、银幕+吊装放映机+光束、授权审核桌（打开的同意文件夹/印章/台灯）、侧墙壁灯与过道地灯、出口指示灯。玩家可经中央过道走到审核锚点 `screening_consent_file (3.95,-2.2)` 前（锚点在审核桌碰撞体外）。碰撞体：放映台、座椅六组、审核桌。

## 待 Codex 运行时执行

Babylon 运行时接入加载、碰撞行走（不穿墙/不踩桌/过道可达审核桌）、镜头遮挡与安全范围、锚点触发、移动端帧率与 draw call（Day2 465 网格 / Day3 550 网格，未合并未 LOD）、光照与透明排序、右手系镜头映射。以上均未在本包内验收。

候选包 zip：`whp-nyc-day2-day3-candidate.zip`（4959985 字节，SHA-256 87b3b04c7a14da524ed6e69fce42e9f1e820be7c9b0f3c5df68f9c54594e0dda），draft Release tag `nyc-day2-day3-candidate-2026-12-18` 附件。
