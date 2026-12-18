# MAINTENANCE.md — 后续维护与试玩说明

## 本地试玩入口（V4.0 入口优先）
```bash
cd whp_dev/world-heart-passport-dev
./node_modules/.bin/vite --host 127.0.0.1 --port 3000 --strictPort
# 正式入口（启动页 → 主菜单 → 新游戏 → 可玩主界面）：http://127.0.0.1:3000/
# V3/V4 系统试玩台：http://127.0.0.1:3000/?mode=v3
# 原 3D Day 1 基线（安全回退）：http://127.0.0.1:3000/?mode=3d
```
也可用生产构建启动：`NODE_ENV=production PORT=3000 node dist/index.js`（先执行下方构建命令）。
pnpm 通过 corepack 激活（packageManager=pnpm@10.4.1），系统未全局安装 pnpm。

## 常用命令
- 类型检查：`./node_modules/.bin/tsc --noEmit`
- CI 测试：`./node_modules/.bin/vitest run --exclude '**/*.local-assets.test.ts'`
- 入口测试：`./node_modules/.bin/vitest run client/tests/v4-entry.test.ts`
- 构建：`node scripts/check-canonical-brand.mjs && ./node_modules/.bin/vite build && ./node_modules/esbuild/bin/esbuild server/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist`
- 浏览器试玩验收（需先启动 Chrome 调试端口 9222 与上述服务）：`node scripts/verify-v4-entry.mjs`、`node scripts/verify-v4-upgrade.mjs`

## 存档与版本
- 存档键：`whp-v4-save:slot-1` / `slot-2` / `slot-3` / `autosave`；摘要含时间、Day、城市、路线、印章。
- 旧 V3 试玩台存档 `whp-v3-playtest-save-v1` 在启动时自动迁移到第一个空槽，原始数据不删除。
- 升级前备份键 `whp-v4-backup:<时间戳>`，指针 `whp-v4-last-backup`；设置页 / 开发者面板可回退。
- 存档数据版本 `v2`（见 `client/src/v4/Version.ts`）；游戏版本 `0.9.0-entry`；构建频道由 `VITE_WHP_CHANNEL=release` 决定，默认 development。
- 校验失败会拒绝读取/写入，不伪造进度；存储不可用时启动页提供重试。

## 断点接续
1. 读取 STATUS.md 与 TASK_QUEUE.md；2. 取 P1 顶部任务；3. 写代码 + 针对性测试；4. 修；5. 完整回归；6. 本地提交；7. 更新文档 → 循环。每次升级前确认已有可运行版本。

## 红线
不推送 GitHub、不覆盖腾讯云、不删原始备份、不恢复中国/上海/林峤路线、不把 HTTP 200/构建成功/数据框架等同完整可玩、不使用假按钮/假存档/假剧情。
