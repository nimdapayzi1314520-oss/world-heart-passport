# 世界心动护照｜M2.1 Day 1 审核包

本审核包用于验证 **Day 1 硬化门禁**，不是正式美术、音频或Day 2发布包。它包含源代码、测试、场景清单、锁定CG、本地视觉代理、审核构建产物、视觉证据和验收文档；不包含 `node_modules` 或临时开发日志。

## 建议审核顺序

首先在包根目录运行以下命令。锁定CG核验应在任何前端构建之前完成；若其中一个哈希不匹配，应停止审核并视为锁定媒体失效。

```bash
pnpm install
M21_REVIEW_ROOT=. pnpm verify:m21-assets
pnpm test
pnpm check
VITE_ASSET_MODE=review pnpm build
```

已打包的 `review-build/` 是使用相对 `/assets/` 路径完成的审核构建。`review-build/assets/` 同时保存Vite构建块和 `cinematics/`、`ui/`、`environment/` 本地资产，因此可用任意静态服务器审查，不依赖 `/manus-storage/`。

## 审核入口与证据

| 内容 | 包内位置 |
|---|---|
| M2.1门禁结论 | `M21_ACCEPTANCE_MATRIX.md` |
| 自动化测试结果 | `M21_TEST_REPORT.md` |
| 存档和迁移合同 | `client/src/game/SaveContract.ts`、`LegacySaveImporter.ts` |
| AvatarDescriptor | `client/src/game/AvatarDescriptor.ts`、`AVATAR_DESCRIPTOR_SPEC.md` |
| 场景清单及加载器 | `client/src/game/scenes/`、`SceneLoader.ts` |
| 锁定CG状态与本地资源 | `ASSET_STATUS.md`、`assets/cinematics/` |
| 视觉证据 | `evidence/01-passport-title.png`、`02-avatar-creator.png`、`03-davis-auto-trigger.png` |
| 性能预算 | `PERFORMANCE_BUDGET.md` |
| 正式资产缺口 | `SPEC_GAPS.md` |

## 明确边界

两个锁定CG均以原始字节形式提供并验证。当前玩家、Davis、NPC、环境、道具和音频资产分别标记为 `DEV_PROXY` 或 `MISSING_FORMAL`；审核者不应将开发代理误判为正式美术。运行时正常流程没有Day 2入口，也没有常驻重置或调试控件；仅 `?debug=1` 保留开发重置按钮。
