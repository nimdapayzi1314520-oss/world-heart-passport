# AvatarDescriptor 规范

M2.1 使用 `AvatarDescriptor` 作为旅行者身份的唯一结构化描述。当前 Babylon 几何人物在运行时元数据中明确标记为 `DEV_PROXY_PLAYER`；该代理只验证身份、选择与跨场景持久化合同，不代表正式角色模型或绑定。

| 字段 | 当前允许值 | 稳定性规则 |
|---|---|---|
| `gender` | `male`、`female` | 决定可用脸型集合和默认发型，不会由服装变更。 |
| `faceId` | 每种性别各 `*_face_a`、`*_face_b` | 代表独立身份键；变更服装、头发、肤色或鞋履时不变。 |
| `skinTone` | `light`、`medium`、`deep` | 只影响开发代理的皮肤材质，不影响服装材质。 |
| `hairId` | `short_clean`、`side_part`、`soft_bob`、`tied_back` | 只影响代理发型几何，不影响脸型与身体身份。 |
| `hairColor` | `black`、`brown`、`dark_ash`、`blonde` | 只影响头发材质。 |
| `outfitId` | `travel_denim`、`smart_casual`、`street_layer` | 只影响服装/裤装材质。 |
| `shoeId` | `travel_boot`、`smart_loafer`、`street_sneaker` | 只影响鞋履材质。 |
| `accessories` | 当前允许 `passport_strap` | 只增减肩带代理网格。 |
| `rendererVersion` | `dev-proxy-r2` | 明确当前渲染器不是正式资产。 |

创建器提交时会同玩家名称一起写入当前 `saveVersion: 2` 存档。当前自动化测试覆盖从创建、场景阶段写入、重载到继续读取的描述符恒等性。
