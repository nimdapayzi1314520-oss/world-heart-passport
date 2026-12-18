# 《世界心动护照》M3.0 自包含审核包

本包已升级为 M3.1 锁定开场版，包含 Day 1/New York 源码、锁定CG副本、可玩的审核构建和正式资产交接清单。唯一首次游玩顺序为：`护照封面（管家半身像） → 出发界面（邮轮 / 高铁 / 飞机） → 管家CG → 创角 → 纽约CG → 纽约港 Day 1 → Times Square / Davis → 酒店 → 窗边 → Day 1完成`。后续打开仅提供继续当前旅程，不重复首次引导。

## 离线复现

在源码根目录执行 `pnpm install && pnpm test && pnpm check && pnpm build`。测试覆盖存档迁移、AvatarDescriptor、锁定CG注册、Davis自动首遇、任务/日程合同、导航、生命周期、资产槽、预加载和Day 1全流程逻辑演练。

审核构建使用相对 `/assets/` 路径。锁定视频位于 `assets/cinematics/`；执行 `M21_REVIEW_ROOT=. pnpm verify:m21-assets` 可检查其SHA-256。`review-build/` 是已经生成的静态产物，包含与审核资产匹配的相对路径目录。

## 审核边界

`M30_ACCEPTANCE_MATRIX.md` 是门禁总表，`M30_PERFORMANCE_REPORT.md` 说明已验证的资源生命周期合同与未进行的真实设备测量，`M30_CODEX_ASSET_HANDOFF.md` 是正式GLB/纹理/音频交接清单。正式资产缺失时系统保持DEV_PROXY/MISSING_FORMAL状态；本包不启动Day 2、不创建其他城市或新角色剧情。
