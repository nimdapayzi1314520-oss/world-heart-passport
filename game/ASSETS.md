# Assets

**Art direction:** 成熟半写实的电影感旅行叙事，以午夜海军蓝、石墨、钨丝暖光与 Passport Gold `#C8A46B` 为主；第三人称人眼高度，城市比例真实，HUD 克制，拒绝霓虹赛博、Q版、明亮动漫或二维假三维。

## 锁定影片

| 名称 | 描述 | 尺寸 | 运行时引用 |
|---|---|---|---|
| `BUTLER_INTRO_FINAL` | 管家在书房交付护照与地球仪引子。不可替换、不可改帧。 | 1280×720 / 10s | `/manus-storage/butler_intro_final_88080b44.mp4` |
| `NEW_YORK_DAY1_ARRIVAL_FINAL` | 纽约港至 Times Square 的 Day 1 抵达过渡。不可替换、不可改帧。 | 1280×720 / 10s | `/manus-storage/new_york_day1_arrival_final_9f07e85d.mp4` |

## 生成图像

| 名称 | 描述 | 尺寸 | 运行时引用 |
|---|---|---|---|
| `times_square_visual_target` | 目标帧：人眼高度第三人称、Davis 拍摄、电影感 Times Square。 | 1920×1080 指导图 | `/manus-storage/whp_visual_target_times_square_de0b686d.png` |
| `harbor_panorama` | 纽约港远景纹理，仅用于 50m 宽远景平面。 | 2560×1440 等比 | `/manus-storage/whp_ny_harbor_panorama_3b489aaf.png` |
| `times_square_billboards` | Times Square 多广告板发光图集，映射到 3–8m 高立面网格。 | 16:9 图集 | `/manus-storage/whp_times_square_billboards_b97ad35b.png` |
| `hotel_lobby_material` | 烟熏胡桃木、香槟黄铜、石材、暗莓色材质参考，用于 2m 墙面/前台重复。 | 2m 材质参考 | `/manus-storage/whp_hotel_lobby_material_dc132cf6.png` |
| `passport_mark` | 无文字护照地球徽记，用于HUD和启动页。 | 48–72px UI标记 | `/manus-storage/whp_passport_mark_ecadf59e.png` |

## 程序化实时网格

| 名称 | 描述 | 尺寸 | 实现 |
|---|---|---|---|
| Day 1 玩家代理 | 头、躯干、腿、行李带的风格化实时三维人形。 | 1.72m 高 | Babylon 原始网格组合 |
| Davis 代理 | 拍摄姿势、相机和三脚架的实时三维角色代理。 | 1.80m 高 | Babylon 原始网格组合 |
| 城市体块 | 港口、Times Square、酒店、道路、行人剪影、灯柱、车辆与门。 | 2–55m | Babylon 原始网格 + 上述纹理 |
