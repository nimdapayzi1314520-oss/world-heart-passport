# M2.1 自动化验证报告

验证命令在项目根目录执行：`pnpm test && pnpm check && pnpm build`。本轮测试结果为 **8 个测试文件、13 个测试全部通过**；TypeScript检查通过；生产构建成功。构建器对 Babylon 主块给出大块提示，详见 `PERFORMANCE_BUDGET.md`，但未产生构建失败或运行时阻断错误。

| 测试文件 | 核验范围 | 结果 |
|---|---|---|
| `save-migration.test.ts` | 当前格式、旧Manus、V1.6.1、部分字段和损坏JSON五类输入。 | 5/5 通过。 |
| `avatar-persistence.test.ts` | AvatarDescriptor独立字段与场景阶段写入后重载读取。 | 1/1 通过。 |
| `day1-state.test.ts` | Davis、入住、进入房间、窗边与完成门槛。 | 2/2 通过。 |
| `cinematic-integrity.test.ts` | 两段锁定CG、哈希格式、必需性和审核相对路径。 | 1/1 通过。 |
| `davis-encounter.test.ts` | Times Square自动触发、一次性状态、获准开场句。 | 1/1 通过。 |
| `scene-manifest.test.ts` | 五个Day 1场景的清单验证、出生点、过渡和故事字段。 | 1/1 通过。 |
| `passport-uniqueness.test.ts` | Study中唯一权威护照。 | 1/1 通过。 |
| `globe-uniqueness.test.ts` | Study中唯一权威地球仪。 | 1/1 通过。 |

锁定CG复制件已独立计算 SHA-256：`BUTLER_INTRO_FINAL` 为 `f1b18c332abd9bd5b8cf6147e5958a956998a021b9022bc22e0f920105854c82`；`NEW_YORK_DAY1_ARRIVAL_FINAL` 为 `b215d332ae3862f7a3ba7ca4efe12834201182a5d5264772787698cff255a9f9`。两者均匹配权威清单。
