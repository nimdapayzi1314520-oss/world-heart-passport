# Build Memory

- 初始接管包有真实 Babylon 原型，但旧 `index.html` 单体页面与工程灰盒网格不适合作为生产活动路径。
- `BUTLER_INTRO_FINAL` SHA-256：`f1b18c332abd9bd5b8cf6147e5958a956998a021b9022bc22e0f920105854c82`；`NEW_YORK_DAY1_ARRIVAL_FINAL` SHA-256：`b215d332ae3862f7a3ba7ca4efe12834201182a5d5264772787698cff255a9f9`。
- 锁定视频已上传到 WebDev 私有存储；活动代码必须使用 `assets.ts` 的URL，不得把媒体复制进项目目录。
- 所有生成图片都使用保留的 `/manus-storage/...` 地址；生成在后台完成后会自动替换，不需重新请求。
- 工程必须具有 `?demo=1` 自动导览，用于展示真实 Times Square 而非启动页。
