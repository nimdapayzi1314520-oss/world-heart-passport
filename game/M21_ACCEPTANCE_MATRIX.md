# M2.1 Day 1 验收矩阵

**验收结论：技术硬化门禁通过；正式美术与音频资产门禁待提供。** 本版本完成M2.1要求的存档、AvatarDescriptor、场景清单、Davis首次相遇、锁定CG保护、输入与审核包结构。它不会将当前开发代理描述为正式资产，也不会启动 Day 2。

| 门禁项 | 状态 | 证据 |
|---|---|---|
| 锁定CG仅按顺序播放且哈希不匹配时阻断 | 通过 | `CinematicController.ts`、`assets.ts`、`cinematic-integrity.test.ts`、审核资产哈希校验。 |
| Day 1流程不扩展 | 通过 | 未批准的港口印记、城市坐标和房间安顿已回退；`GameState.ts`完成条件恢复为Davis、入住、进入房间和窗边夜景。 |
| AvatarDescriptor完整且可保存 | 通过 | `AvatarDescriptor.ts`、完整创建器、`DEV_PROXY_PLAYER`元数据、`avatar-persistence.test.ts`。 |
| 存档版本化、迁移、验证和恢复 | 通过 | `SaveContract.ts`、`LegacySaveImporter.ts`、`GameState.ts`、`save-migration.test.ts`五类输入。 |
| Davis自动空间首遇与单例状态 | 通过 | `davis_day1_first_encounter_trigger`、`DavisEncounter.ts`、`davis-encounter.test.ts`、Times Square运行时截图。 |
| 五场景清单和生命周期 | 通过 | `SceneManifest.ts`、五个 `*.manifest.ts`、`SceneLoader.ts`、`scene-manifest.test.ts`。 |
| 护照和地球仪单例 | 通过 | Study清单的 `singletonEntities` 与两项唯一性测试。 |
| 输入与触控硬化 | 通过 | `InputManager.ts`在 blur、visibility change 和 pointer cancel 复位；HUD仅在触控能力存在时产生控件；重置控件仅 `?debug=1`。 |
| 性能预算与现实测量边界 | 通过（合同） | `PERFORMANCE_BUDGET.md`定义逐场景预算与正式设备测量待办。 |
| 正式角色、环境、道具、音频 | 待提供 | `ASSET_STATUS.md`、`SPEC_GAPS.md`明确标注 `MISSING_FORMAL`，不会伪称完成。 |

## 运行与审核入口

在源码根目录依次运行：`pnpm install`、`pnpm test`、`pnpm check`、`pnpm build`。审核包内的本地资源哈希通过 `M21_REVIEW_ROOT=. pnpm verify:m21-assets` 检查。使用 `VITE_ASSET_MODE=review pnpm build` 时，运行时资源解析为包内相对 `/assets/` 路径。

## 证据范围说明

自动化测试覆盖结构化合同与门槛逻辑；浏览器预览已显示完整创建器及自动Davis首次相遇。完整的输入事件序列、两段CG在设备上的实际播放、内存稳定性和每设备FPS需在正式资产与目标硬件可用后，依照 `PERFORMANCE_BUDGET.md` 执行实测。
