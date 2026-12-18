# 九座城市 · 3D 灰盒可编辑导出
这是九人版的场景原型。它不包括正式美术、角色骨骼、材质贴图、配音或音效，三个调查点是城市景物的可步行缩景，而不是地理扫描或已完成整座城市。美术可在 .blend 的九个 Scene 中编辑每个独立物体，为每条路线替换正式资产。
- Editable venue geometry：实际 Babylon 几何及基础材质，每个模型可分别编辑。
- Route checkpoints and spawn：玩家出生点与三个调查标记，标记自定义属性载有稳定 ID、标题、原始剧情地点简介。
- Optional Blender preview rig：预览镜头和照明，不写入交付 GLB。
- Blender 使用米制，+Z 向上，Babylon +Z 前方映射到 Blender −Y。每条路线 GLB 只保留几何、材质、出生与调查标记。
- 游戏仍运行 TypeScript 生成的场景。直接修改 .blend 不会自动更新游戏，需要另做替换和碰撞验证。请勿把灰盒文件重命名为正式角色/城市场景槽。
## 重建
从仓库根目录运行（需要安装项目依赖；验证 Blender 4.3.2）：

    mkdir -p /tmp/whp-models
    node --import tsx scripts/route-models/export-greybox-source.ts /tmp/whp-models/route-model-source.json
    blender -b -t 2 --python-exit-code 1 --python scripts/route-models/create-greybox-blender.py -- /tmp/whp-models/route-model-source.json /tmp/whp-models/world-heart-passport-nine-city-greyboxes.blend --glb-dir /tmp/whp-models/interchange
