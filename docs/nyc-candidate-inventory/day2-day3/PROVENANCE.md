# Provenance — Day2/Day3 场景候选（CANDIDATE）

- 作者/生成方式：Muse 程序化生成（纯 Python numpy/PIL，`build_scenes.py`），几何为 box/cylinder/plane/sphere 拼装，贴图为 PIL 程序化绘制，全部内嵌 GLB。
- 模型来源：原创程序化，无第三方模型。贴图来源：原创程序化，无第三方图片。字体：贴图内英文小字使用 DejaVu Sans 渲染（系统字体），装饰性排版非剧情文本；字体再分发许可为 UNKNOWN_REQUIRES_HUMAN_INPUT（贴图已栅格化，不分发字体文件）。
- 许可证：UNKNOWN_REQUIRES_HUMAN_INPUT（项目内候选资产，商用/再分发授权待 gg/Codex 确认，不标正式）。
- Blender 源文件：不存在（MISSING），构建脚本为源文件。
- 修改记录：2026-12-17 首版（Day2/Day3 场景候选）；2026-12-18 候选包修订——Day2 增加窗外街区纵深视觉层、Davis 工作站位候选锚点、PLAYER_SPAWN/WALKABLE/COLLISION_ROOT/INTERACTION_ANCHOR 别名节点、CAMERA_SAFE_RANGE；Day3 增加别名节点与 CAMERA_SAFE_RANGE；修正 quad 贴图 V 方向（此前墙面贴图上下翻转）。剧情/调查点 ID/坐标/存档未改动。
- 状态：CANDIDATE。未接入 Babylon 游戏运行时，未过实机验收。
