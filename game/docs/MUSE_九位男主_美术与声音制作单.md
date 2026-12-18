# 《世界心动护照》九位男主｜交给 MUSE 的美术与声音制作单

你负责现有九人版的美术、动画和声音候选，不重写程序、剧情、人物 ID、关系规则或存档；不接触账号凭证，不推送 GitHub，不上线腾讯云。下面的视觉说明是新设计方向，不是历史设定或已批准素材。保留九位男主与完整独行路线，不恢复中国／上海／林峤旧路线。新加坡是公共汇合城，不新增男主。

## 第一批：做一条实际可验收的样片

只做 **Davis ＋纽约 DUMBO 独立书店＋书店环境音＋Davis 初遇问候＋盖章音**。Davis 31 岁，是独立纪录片导演，拍摄前先询问；相机与背带只是道具，不是拍摄授权。角色采用欧美电影感自然光，光线下能看清骨相、眼神和材质，避免九个人共用同一张脸只更换发型。先交无字正面、45°、侧面和全身对照，加真实动作录屏、循环声音听感与真实授权。确认角色比例、表情、道具互动、声音和权利后，再按批制作。

## 九人、十城的首批样片

职业、城市、年龄以代码 client/src/v3/codex/NineLeads.ts 为准，里面的 visual.newDesign 可作外貌与服装线索。以下场所只定义每城首个可制作的美术样片，不等同完整地图，不要只复制同一场景换色。

| 角色 ID | 角色 | 城市 ID | 建议首个场所和声景 |
|---|---|---|---|
| davis | Davis / 戴维斯 | new_york | DUMBO 书店：书页、木地板、远处列车 |
| noah | Noah / 诺亚 | vancouver | 北岸山脚：风、碎石、远处溪流 |
| luca | Luca / 卢卡 | rio | 拉帕街区：远处打击乐、步行与非辨识人声 |
| minato | 藤原凑 | tokyo | 剧场后台：木地板、布帘、室内余响 |
| jaewon | 韩载元 | seoul | 训练室：键盘、设备风扇、室外低频 |
| elian | Élian / 埃利安 | geneva | 钟表工坊：发条和多层小幅滴答 |
| conor | Conor / 康纳 | dublin | 音乐室：风雨、门板、低声调音 |
| mikkel | Mikkel / 米克尔 | copenhagen | 运河边：缆绳、船体轻响、自行车铃 |
| alonso | Alonso / 阿隆索 | barcelona | 排练厅：踏步、布幕、空场反射 |
| 无专属男主 | 九线汇合／独行 | singapore_city | 汇合门站：开放空间与室内安静区的声场过渡 |

## 文件与实机验收

- **角色 GLB 2.0**：米单位，+Y 朝上，−Z 朝前，根缩放 1，脚底在零平面。命名 RIG_ROOT 和 CHARACTER_ROOT，统一骨骼命名、实际蒙皮和 PBR 材质。每人提供 Idle、Walk、Interact、Dialogue、Date 五条非空动画；可加跑步、口型。正面与左右转视角检查眼睛漂浮、头发遮挡、衣物穿插、步态与脚滑。每人不超过 24 MiB。
- **场景 GLB 2.0**：每城一个可走首批场所；有 WALKABLE、COLLISION_ROOT、PLAYER_SPAWN、INTERACTION_ANCHOR。地面、碰撞、交互和出生点逐项演示，保留镜头回退空间。贴图、网格与材质嵌入 GLB，不依赖外链。每处不超过 48 MiB，注意手机加载和网格开销。
- **声音**：单/双声道 Ogg Opus 或 44.1/48 kHz Ogg Vorbis。独立输出环境循环、钢琴/萨克斯音乐和四类交互声；环境音和音乐提供总时长、循环起止秒数，听感不跳变。每人初遇配音一条，先核对实际对白台词，提交逐字文本与录音授权。不要克隆真实人物声音、使用未授权配乐或把声音试作描述为正式配音。
- **可编辑源和权利**：另交 Blender 工程、原始贴图、设计图、未压缩 WAV/编曲工程，另存原创记录或许可，编号与清单一致。候选目录只收 GLB、OGG 和 JSON，不混脚本、可执行文件、个人身份资料、令牌或密钥。不能确认商用及再分发权的素材，不纳入通过批次。

## 机器可读候选清单

以随附 muse-nine-asset-contract.json 的 asset ID、相对路径、大小与节点/动画约定为准。首批 ID：character:davis、environment:new_york、ambient:new_york、voice:davis、sfx:passport_stamp。候选根目录包含 muse-delivery.json 和 delivery 文件树。只填已交付的资产，不提交空文件、猜测的授权或占位哈希，可多批交接。同一资产不要重复写入。每条候选都要填：

- 顶层 schemaVersion = 1，product = world-heart-passport-nine-leads，assets 为数组。
- 每项 id、path、bytes（未压缩字节数）、sha256（实际小写 64 位）、status = FORMAL_CANDIDATE。
- provenance 对象包含 creator、toolAndVersion、origin、createdOn（YYYY-MM-DD）、license、rightsEvidence、sourceFileRef、modifications、commercialUseAllowed = true、redistributionAllowed = true、publishedAsFinal = false。来源证据与源工程引用必须真实可核对。
- 音频另有 audio 对象，填 durationSeconds。环境声和音乐再填 loopStartSeconds/loopEndSeconds；语音再填 transcript。循环点精确到秒数的小数。

工程方在项目根目录运行：node scripts/intake-muse-nine-assets.mjs /path/to/extracted-candidate-folder

只接收隔离、已解压的候选目录；不把陌生 ZIP 交给程序自动解包。命令只读，不下载、安装、执行、上传或修改资产。通过只表示 **静态候选可进入复核**；授权要独立核对，素材与台词由人审核，最后在 Babylon 入口验证动画、碰撞、循环及手机性能。此之前不能标为 READY / FORMAL_ACCEPTED。
