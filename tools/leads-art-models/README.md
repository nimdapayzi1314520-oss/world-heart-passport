# 世界心动护照 · 立绘与模型交付

基于 `fed0a62`。文件放在 [client/public/assets/leads-art-models](../../client/public/assets/leads-art-models/)，不修改原有角色数据、游戏加载器或正式资源清单。下载后可直接打开资产目录的 `index.html` 查看立绘和切换底色。

[manifest.json](../../client/public/assets/leads-art-models/manifest.json) 的每个文件路径均相对该清单，附字节数、SHA-256 和状态。

| 资产 | 数量 | 状态 | 使用说明 |
|---|---:|---|---|
| 九位男主立绘 | 54 | DELIVERED | 512 × 576 RGBA PNG，按人物 ID 和表情名取图 |
| 九位男主和玩家 | 10 | CANDIDATE | 每人 52 关节，含 Idle、Walk 和 Dialogue，玩家另含 Run 和 Interact |
| Day 1 场景 | 3 | CANDIDATE | 纽约港、时代广场、管家书房，含可行走面、碰撞体、出生点和交互锚点 |

## 使用

立绘路径示例为 `portraits/conor/blush.png`。平静、微笑、脸红、认真、疲惫、惊讶分别对应 `calm`、`smile`、`blush`、`serious`、`tired`、`surprised`。底边居中对齐，建议等比缩放。[生成记录和提示词](portraits.md) 包含每人设定及藤原凑的表情修订。

人物位于 `models/characters/`，场景位于 `models/scenes/`。GLB 对 Babylon 默认左手导入预先处理了 X 镜像。保留加载器的坐标转换和 `__root__`，请勿再反射。单位为米，+Y 向上，人物面向 -Z。Walk 是原地循环，位移由游戏控制器驱动。场景可按名称读取 `WALKABLE`、`COLLISION_ROOT`、`PLAYER_SPAWN`、`INTERACTION_ANCHOR`。

## 验证及限制

[验证记录](validation/results.json) 覆盖逐文件哈希、Khronos 检查、Babylon 9.22.2 左手导入、蒙皮顶点运动及场景节点。[场景空间检查](scenes/scene-validation.json) 记录碰撞数及关键锚点坐标。使用 Node 20 或更高版本，在仓库根目录运行以下命令。第一条仅核对文件和已有证据，后两条安装独立验证依赖并重新导入 GLB。

```sh
node tools/leads-art-models/verify.mjs
npm ci --prefix tools/leads-art-models/validation
node tools/leads-art-models/validation/validate-lh.mjs client/public/assets/leads-art-models/models
```

[角色源文件与许可](characters/README.md) 和 [场景构建说明](scenes/README.md) 分别记录来源、建模和复现方法。玩家沿用成年男性旅行者设定。部分角色共用服装基础网格，近景面部、发片、衣物穿插及动作融合仍需精修。港口和书房采用新建远景。游戏内挂载、实机走查与正式美术验收尚未完成，所有 3D 项目保持候选状态。
