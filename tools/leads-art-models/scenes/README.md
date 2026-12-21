# Day 1 场景候选包

三项都是 `CANDIDATE`，保留 `formalAssetReady=false`。本批没有改写已有正式资产的路径、发布清单或验收证据。

| 文件 | 可见三角面 | 碰撞网格 | 主交互 | 次交互或人物锚点 |
| --- | ---: | ---: | --- | --- |
| `new_york_harbor_day1_lh.glb` | 64,737 | 5 | 港口印记 | 曼哈顿 |
| `times_square_day1_lh.glb` | 117,412 | 4 | Davis 对话 | Davis 站位 |
| `butler_study_lh.glb` | 77,808 | 8 | 护照 | 地球仪 |

## 来源与变更

从 `fed0a6272f56e0bcc0efb69f9d1131598df94d6f` 的 `tools/blender/harbor`、`tools/blender/world`、`tools/blender/study` 构建几何和纹理，书房沿用 `CANONICAL_BRAND_ASSETS.json` 指向的护照徽章。使用项目原脚本要求的 macOS 字体生成标题网格，未分发字体文件。

基线未附带锁定的港口和书房全景。两个场景改用独立构建的分层天际线、晚霞和窗灯，港口增加吊桥和水面反光。时代广场增加霓虹心形灯带、雨棚和门廊。修正组合网格面朝向，补齐纹理坐标，移除错误映射为法线贴图的高度输入。采用内嵌纹理和 `KHR_mesh_quantization`，不依赖外部几何解码器。

## 接入与验证

使用 Babylon 默认 glTF 坐标转换和左手场景。文件已对 X 轴预镜像，含节点变换、顶点、法线和三角形绕序。请避免再次反射。单位为米，+Y 向上。保留项目自带的场景根、原生交互点、导航网格和相机边界。`WALKABLE` 和 `COLLISION_ROOT` 包含实际网格，`PLAYER_SPAWN` 为出生点，`INTERACTION_ANCHOR` 继承主交互点的位置与半径。

`scene-validation.json` 记录各文件 SHA-256 和检查结果。Khronos glTF Validator 对三个文件均报告零错误、零警告。Babylon 9.22.2 NullEngine 左手模式实测原项目 `validateFormalAssetCandidate`、`inspectDay1SceneRuntimeContract` 或 `inspectTimesSquareRuntimeContract`，并逐项核验出生点和关键锚点。此检查不包含显卡渲染、实机帧率、玩家全程走查或正式美术验收。替代远景仍待美术确认。

## 复现

在本目录的独立环境中运行。设置 `REPO` 为上述基线仓库的绝对路径。需要 macOS、Python 3.11、`bpy==4.5.3`、`numpy==1.26.4` 和 Node 24。Node 依赖包括 `@gltf-transform/cli@4.2.1`（本次解析到 core、functions 和 extensions 4.5.1）、`esbuild@0.28.2`、`gltf-validator@2.0.0-dev.3.10`、`@babylonjs/core@9.22.2` 和 `@babylonjs/loaders@9.22.2`。仓库的 TypeScript 模块也应能解析 Babylon 依赖。不要将临时目录提交到仓库。

```sh
mkdir -p raw full final
for scene in new_york_harbor_day1 times_square_day1 butler_study
do
  python build_scenes.py "$REPO" raw "$scene"
done
python finish_scenes.py raw full
for file in full/*_lh.glb
do
  npx --no-install gltf-transform quantize "$file" "final/$(basename "$file")" \
    --quantize-position 16 --quantize-normal 8 --quantize-texcoord 16
done
node check_scenes.mjs "$REPO" final
```

Blender 和字体版本、网格导出顺序等可能影响重建后的字节哈希。请以实际交付文件对应的验证记录为准。
