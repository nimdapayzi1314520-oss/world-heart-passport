# 《世界心动护照》M3.1 锁定开场 / Day 1

## 不可变的首次游玩顺序

`开始页（管家半身护照图标） → 打开护照 → 出发页（邮轮、高铁、飞机） → 开始游戏 → 管家 CG → 创建旅行者 → 纽约 Day 1 抵达 CG → 纽约港 Day 1`

`client/src/game/OpeningFlowContract.ts` 是此顺序的唯一合同。`GameWorld` 对锁定阶段实行相邻跳转校验；任何 `start / travel_departure / butler_cg / creator / arrival_cg` 之间的非相邻跳转都会被拒绝。中断在任一 CG 或创角页时，刷新后从该阶段继续。

## 存档与回访

- 新旅程从出发页开始，并覆盖当前存档前要求二次确认。
- 旅程已开始后，标题只显示“继续旅程”，不重播已完成的首次引导。
- Day 1 完成后返回标题不删除印章、玩家资料或进度。
- M3.0 旧存档被安全迁移到管家 CG 或既有 Day 1 位置，避免旧流程误插入新流程。

## 已锁定媒体与视觉资产

- 管家 CG：`assets/cinematics/butler_intro_final.mp4`
- 纽约抵达 CG：`assets/cinematics/new_york_day1_arrival_final.mp4`
- 管家半身护照图标：`assets/ui/butler_bust_passport_icon_v2.png`
- 纽约港金色时刻全景：`assets/environment/new_york_harbor_golden_hour_v1.png`

两个新增 PNG 由 Codex 的图像生成工作流制作并接入 Babylon 场景；其完整性条目写入 `ASSET_SHA256SUMS.txt`。其余 Day 1 几何和角色仍为可替换的工程代理，正式 GLB 槽位不变。

## 验收

```sh
pnpm test
pnpm check
pnpm build
M21_REVIEW_ROOT=. pnpm verify:m21-assets
```

浏览器验收应依次确认：管家图标、三种出发交通方式、两段可跳过但可完整播放的 CG、创角页、纽约港 HUD，以及刷新后的“继续旅程”。
