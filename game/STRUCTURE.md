# Runtime Structure

## 运行时边界

`client/src/components/GameCanvas.tsx` 是唯一 React/Babylon 边界；它创建和销毁 Engine。`client/src/game/scene.ts` 创建 Babylon 场景、统一更新循环和 `GameHandle`。所有玩法文件位于 `client/src/game/`，不依赖 React 状态。

| 模块 | 职责 | 所有权 |
|---|---|---|
| `scene.ts` | 场景、渲染循环、环境渲染基础、统一销毁 | `GameHandle` |
| `GameWorld.ts` | Day 1 状态机、场景构建、推进规则、触发检查 | 当前活动世界 |
| `PlayerController.ts` | 语义输入、移动、碰撞、玩家代理和相机跟随 | `GameWorld` |
| `CinematicController.ts` | 锁定视频的哈希核验、全屏播放、跳过和阻断 | `GameWorld` |
| `GameState.ts` | 以 localStorage 持久化 Day 1 的兼容语义 | 单一状态存储 |
| `UiLayer.ts` | HUD、创建旅行者、对话、交互、完成页与触控控制 | `GameWorld` |
| `WorldFactory.ts` | 港口、街道、书房、酒店、人物代理与环境网格 | `GameWorld` |
| `assets.ts` | 权威媒体URL、生成图URL、哈希和展示名 | 只读配置 |

## Day 1 状态契约

持久化状态必须包括：`passportReceived`、`globeActivated`、`arrivalIntroComplete`、`day1.met_davis_day1`、`day1.hotelCheckInComplete`、`day1.hotelRoomEntered`、`day1.windowMomentSeen`、`day1.completed`、`passport.cityStamps` 及玩家名字。完成 Day 1 的条件为 Davis 初遇、酒店入住、进入房间和窗边夜景全部真实发生。

## 场景契约

`creator` 与 `study` 在旅行书房中；`harbor` 为可走动港口；`times_square` 为 Davis 触发场；`hotel_lobby` 为入住区；`hotel_room` 为夜间安全据点。每个空间由运行时网格、灯光和边界构建。场景切换使用短淡出与镜头重定位，不使用二维背景走路或地图卡片推进。

## Asset Hints

港口全景显示于远景平面（约 50m 宽），不充当可走路地面。Times Square 图集映射到多块 3–8m 高的发光广告板。酒店材质映射到墙面和接待台。护照徽记以 48–72px DOM 图标显示在HUD与创建页。锁定MP4仅由 `CinematicController` 用标准 `<video>` 播放。
