# 给 WorkBuddy 的组装部署说明 —《世界心动护照》九人版

分工：Muse 生产（本包全部资料），WorkBuddy 组装、部署、发布。不要改剧情、名单、日期、地点/任务 ID、关系选择与旧存档格式。

## 包内容
- game/ 九人版源码（基线 0.9.2-nine-3d game_source + DUMBO 样片 DumboSample.tsx），build-dist/ 已构建产物（dist/public）
- characters/ 九男主+玩家：对照图、辨识特征表、带动作组 GLB（Idle/Walk/Interact/Dialogue/Date，玩家加 Run/Turn/Start/Stop）、BaseColor/Normal/ORM 贴图母版
- scenes/ 纽约29场+映射表，其余九城各1标志地点GLB+截图+对位说明
- audio/ 十城环境声、12类支线48音效、14动作音、3音乐、72句台词草模（OGG；WAV母带在单独 wav 包）
- data/ world/characters/task/制作需求/地点NPC/调查锚点/根站保护清单
- evidence/ DUMBO 样片录屏+截图+预览包；manifest.json 逐文件状态与SHA-256；SHA256SUMS.txt

## 组装
1. 构建：cd game && npm install && npx tsc --noEmit && npm run build（产物 dist/public；或直接用 build-dist 验证）。
2. 本地运行：python3 -m http.server 3000 --directory dist/public，打开 http://127.0.0.1:3000/ 点「纽约 DUMBO 书店 · 3D 样片」。
3. 资产接入：人物/场景/音频按 manifest.json 与各线 REPORT、audio/audio-id-map.csv、scenes/ny-mapping.csv 对 ID 接入；状态为样模/未测的不要标 READY；新锚点 ID（*_anchor_b/c、新加坡3个）待 gg 确认后再写死。
4. Babylon 必须 scene.useRightHandedSystem=true，否则 x 镜像与灰盒坐标相反。玩家朝向 -Z、九男主 +Z，接入时统一。纽约旧场 ANCHOR_*/BOUNDS_walkable 与新九城 WALKABLE/COLLISION_ROOT/PLAYER_SPAWN/INTERACTION_ANCHOR 命名不同，集成做映射层，不要改 ID。
5. 按场所分包加载、远景低模，不要开局加载十城；静态网格建议合并/LOD。

## GitHub
- 新分支建议名：musd/nine-leads-art-audio（或 workbuddy/nine-assembly）。提交本包 game/ 源码与接入资产，验证构建后开 PR。不要覆盖 main 与已有纽约线分支。

## 腾讯云独立预览（不覆盖根站/已有纽约版）
- 绝不覆盖/删除 data/cloudbase_root_do_not_overwrite.csv 中 17 个根站共用资源与已有纽约版 preview/nyc30-*。
- 用独立预览前缀（如 preview/nine-dumbo-<hash>/）或独立域名；物理 COS 桶名/ACL/发布权限需 gg 在控制台授权，只读写指定前缀。密钥不进聊天/文件/仓库。
- 同源预览前必须：①存档键隔离（localStorage 键加预览前缀，避免污染正式存档/旧档）；②Vite base 与绝对路径改造（base 设为预览前缀，资源引用相对化）；③本地按同前缀路径实测一遍再上传。

## 验收清单（发布前逐项实测，记录设备/浏览器/视口/构建SHA）
DUMBO全流程（街道出生→进门→绕书架→Davis对话→选择盖章→保存→刷新继续→出门）、触屏摇杆与交互键、穿墙/遮挡镜头、石地木地板步声、进出门声音过渡不叠播、重复领奖不重复盖章/不重复播成功音、拒绝不播失败音、静音与四路音量、切后台清输入、旧存档兼容、手机真机帧率。

## 发布后回报 gg
可玩链接、GitHub 分支/commit/PR、测试结果逐项、未完成项（见 MISSING-更新版.md）。
