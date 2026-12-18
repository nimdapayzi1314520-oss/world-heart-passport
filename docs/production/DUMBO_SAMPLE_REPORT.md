# DUMBO 书店样片第一批报告（2026-12-17）
基线：0.9.2-nine-3d 交接包 game_source（525 文件，含九人工作室）比 GitHub dev/whp-full-game（6c06e23,499 文件）更新，以交接包为准；GitHub 全量包仅只读核对分支/提交，未运行其代码、未合并（系统执行风险检查要求 gg 对该包再明确确认后才能运行/合并其代码）。
新增：client/src/v4/DumboSample.tsx（街道+书店连续场景，WALKABLE/COLLISION_ROOT/PLAYER_SPAWN/INTERACTION_ANCHOR 节点）、GameEntry 菜单入口「纽约 DUMBO 书店 · 3D 样片」、public/assets/dumbo/（玩家草模 GLB、街声/室内底噪/石木脚步/确认音/动机 OGG，源自此前纽约资产并登记于此）。
真实状态：进门 enterVenue(dumbo_bookstore)、对话 talkToNpc(davis_encounter)、选择 applyDayChoice(nine_day1_davis_m)，印章/好感/隐藏地点/存档均为真实写入；重复触发不重复盖章。
控制：WASD/方向键/Shift/E/Esc、鼠标拖镜头、手机摇杆+带动作名交互键、失焦/切后台清输入、AABB 碰撞、镜头遮挡缩短、对话镜头。
声音：首次操作后启动，街声↔室内底噪随位置渐变，石/木脚步按步态，开门/翻页/盖章合成音效，环境/音效/音乐/语音四路音量（语音暂无配音素材）。
人物：玩家草模（Idle/Walk/Run/Interact 动画与控制器速度同步）、Davis 九人候选样模；均为非正式蒙皮，正式蒙皮/眨眼/口型/PBR 母版未做（无 Blender）。
测试：tsc 通过；vite build 通过（dist/public 14MB）；无头 Chromium 全流程 14/15 过（菜单→街道出生→走门口→进门→绕书架→Davis 对话→选择盖章→重复不重复→存档含 nine_day1_davis_m→刷新印章保留→碰撞推出书架→出门→零页面报错）；1 项为重复对话提示文案断言未命中（印章数仍为 1）。无头软件渲染 1–3 FPS，不代表真机；触屏真机、声音实际听感未测。
发布缺项：GitHub 无写权限（需协作者/App 授权建 musd/nine-leads-art-audio 分支）；腾讯云缺物理桶名/ACL/发布权限（环境 protestant-sawfish-d5cll53b18490 需控制台核对），同源预览前还需存档键隔离+Vite base/绝对路径改造。未部署、未覆盖根站/纽约版。
本地运行：cd nine-3d/work/game && python3 -m http.server 3000 --directory dist/public 后打开 http://127.0.0.1:3000/
