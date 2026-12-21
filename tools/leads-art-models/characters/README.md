# 《世界心动护照》十名角色的 GLB 候选

这组文件在单独的候选目录交付。十个角色均为成年男性，玩家沿用项目的成人旅行者设定。角色设定依据 fed0a62 的 NineLeads.ts、CharacterLore.ts 和两份 rig production spec。每名角色的参数见 actors.py。

## 状态与使用

全部为 CANDIDATE。模型用于评估体态、脸型、服装轮廓、道具和移动。可先在 Babylon 9.22.2 默认左手场景中加载整个 *_rig_lh.glb，保留导入器创建的 __root__ 及其父子关系。单位为米，+Y 向上，人物朝 -Z。导出时先将原始朝 +Z 的网格绕 Y 轴旋转半周，再预镜像 X，并同步转换法线、绕序、关节、逆绑定矩阵与四元数。Babylon 的默认左右手转换抵消 X 镜像。请勿额外反射模型。场景根节点包含骨架的语义根 M3_5_<角色名大写>_ROOT 和各蒙皮网格。

每个 GLB 内嵌 PBR 材质与纹理，具备 52 个关节、每顶点至多 4 个权重以及 Idle、Walk、Dialogue 三条独立动作。玩家另有 Run、Interact。使用原地动画，角色位移由游戏控制器提供。通过鞋底变形后的最低点校正动作关键帧的骨盆高度。

验证结果见 validation.json。Khronos glTF Validator 2.0.0-dev.3.10 以及 Babylon.js 9.22.2 NullEngine 左手导入检查包含网格、范围、骨架、动画组和 Idle / Walk 各 9 个采样点的蒙皮位移。另在 Chromium 的 Babylon WebGL 环境检查了玩家与九位男主的待机和步行动作画面。上述结果不足以晋级正式资源。终版仍需处理服装共用底版、发片边缘、饰件与衣物穿插、近景表情和立绘一致性，校验完整步态、游戏内视角、动作融合及客户端父节点重挂载。模型未接入正式槽位。

## 来源和加工

- [MakeHuman Community MPFB](https://github.com/makehumancommunity/mpfb2/tree/fd487504993eb0360fdbb408dbf8bad109c361d1) 的 HM08 基础网格、成人和头面变形、标准人形骨架描述及权重。所用数据文件在 inputs.sha256 逐项列出。按 [官方许可 C 节](https://github.com/makehumancommunity/mpfb2/blob/fd487504993eb0360fdbb408dbf8bad109c361d1/LICENSE.md#c-the-license-for-the-bundled-assets) 采用 CC0 1.0，原许可见 MPFB-CC0.md。未包含 MPFB 的插件代码。
- [MakeHuman 官方系统资源包](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) 中的 CC0 核心资源。下载的 makehuman_system_assets_cc0.zip 与项目既有 Stage 2 来源记录的 SHA-256 一致。原始网格署名包括 Data Collection AB、Joel Palmius、Jonas Hauquier，项目方为 MakeHuman Community。[官方授权说明](https://static.makehumancommunity.org/about/license.html)。
- 使用系统包的 young_caucasian_male、young_caucasian_male2、young_asian_male 皮肤，high-poly 眼睛及配色，eyelashes01、eyebrow 系列，short01–04、afro01 发片，male_casualsuit02 / 03 / 05 / 06、male_elegantsuit01 和 shoes 系列。各角色具体编号、配色和体型系数保存在 actors.py。骨骼名称源于 MPFB 提供的 rig.mixamo.json 和 weights.mixamo.json。所有动作均用本目录代码生成，未使用外部动作文件。
- 新增脸部层次、雀斑及胡茬遮罩，重做服装配色、印花与部分轮廓，搭配独立建模的相机、救援包、手链、帽领、腕表、挂坠、眼镜与斜挎包。剔除衣物遮挡的部分身体网格，将放松站姿烘焙进绑定姿态。动作与反射逻辑见 export.py。

## 复现

在本目录的临时副本中执行。测试使用 Python 3.9.6。首次运行需下载官方 CC0 包和 MPFB 源数据。只会读取列出的数据文件。

```sh
python3 -m venv venv
venv/bin/python -m pip install -r requirements.txt
curl -fL https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip -o cc0.zip
curl -fL https://codeload.github.com/makehumancommunity/mpfb2/zip/fd487504993eb0360fdbb408dbf8bad109c361d1 -o mpfb.zip
unzip -q mpfb.zip
mv mpfb2-fd487504993eb0360fdbb408dbf8bad109c361d1 mpfb
shasum -a 256 -c inputs.sha256
venv/bin/python build.py
```

输出写入 preview/。单个角色可用 `venv/bin/python build.py conor` 生成。依赖平台和图像编码库版本可能影响二进制哈希。要复现预览，可将 preview.html 复制为 preview/index.html，将 babylonjs@9.22.2 的 babylon.js 与 babylonjs-loaders@9.22.2 的 babylonjs.loaders.min.js 分别以 babylon.js、loaders.js 存入 preview/，然后以本地 HTTP 服务器打开该页。使用查询参数 `?clip=Walk&phase=.25&angle=.75` 查看行走。
