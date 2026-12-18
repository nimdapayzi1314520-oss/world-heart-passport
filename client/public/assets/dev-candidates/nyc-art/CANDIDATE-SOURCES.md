# nyc-art 审阅页 6 图补齐候选（CANDIDATE 新补）

六张候选图（departure / harbor / midtown / lobby / room / study）已随 PR #5 放在本候选目录 `client/public/assets/dev-candidates/nyc-art/`。

状态：全部 **CANDIDATE**。由现有纽约场景软件渲染截图裁切生成（去底部说明条、居中裁 16:9、放大至 1280×720），**不冒名替代原图**——原审阅页静帧为「新绘候选，非实机截图」，本批是场景截图顶替，画质为软件渲染纯色近似，不代表引擎画质。

审阅页：`nine-3d/game_source/client/public/assets/dev-candidates/nyc-art/index.html`（标题《世界心动护照 · 纽约首日美术审阅》/「纽约，初次见面」）。同目录原本只有 index.html，departure/harbor/midtown/lobby/room/study 六图全缺；交接包 zip 内亦只有 index.html 与测试文件，无原图。把本目录 jpg 拷入审阅页同目录即可显示（未擅自拷入工程）。

| 文件 | 页面标题 | 来源截图 | 对应GLB | 尺寸 | 字节 | sha256 | 备注 |
|---|---|---|---|---|---|---|---|
| departure.jpg | 首次启程（页面标题） | `scenes-rest/day25-30/screenshots/day30_01_entrance.png` | nyc_day30_dawn_return.glb（Day30清晨返程区） | 1280x720 | 94462 | `435c7a48c1615d6eff49fb0323ac9d58e8656d03a27deafdcd01791226729981` | ⚠语义错位：页面是首日「首次启程」，本图是Day30返程检票场景顶替，非首日启程原图；备选Day29_01返程码头 |
| harbor.jpg | 纽约港 | `scenes-rest/day19-24/screenshots/day20_01_entrance.png` | nyc_day20_harbour_promenade.glb（Day20纽约港黄昏） | 1280x720 | 66947 | `a7c2c8d4ef8f62ac91a9f5e57cdd3c95715b0becda2dca15e13e140ffef179fc` | 语义对位 |
| midtown.jpg | 时代广场侧街 | `batch3/scenes/screenshots/day10_01_entrance.png` | nyc_day10_times_square_rain.glb（Day10时代广场雨夜） | 1280x720 | 137316 | `2c109fa6b284e42edd27592e020f5bd0f849dcb37eac1866a68cc906b4894d9f` | 语义对位（雨夜版；备选Day17白天拍摄外围） |
| lobby.jpg | Heartline · 酒店大堂 | `scenes-rest/day25-30/screenshots/day27_01_entrance.png` | nyc_day27_hotel_corridor.glb（Day27酒店走廊） | 1280x720 | 72069 | `286de57787e3134c92f374c3ff0a2b9859af2ea86115c993c3ad106f0adc6ecb` | ⚠无酒店大堂场景：本图是酒店走廊/电梯门顶替，属新补概念顶替，非大堂 |
| room.jpg | Heartline · 第一晚 | `batch3/scenes/screenshots/day7_01_entrance.png` | nyc_day7_hotel_room.glb（Day7酒店房间·夜） | 1280x720 | 57195 | `db131dadababd66cf2092e463897201621863531a69f63082b36b694279dbea8` | 语义对位（第一晚夜房） |
| study.jpg | 附录 · 管家书房 | `batch1/scenes/screenshots/day2_03_schedule_and_cabinet.png` | nyc_day2_brooklyn_studio.glb（Day2纪录片工作室） | 1280x720 | 98487 | `0eec7a1e534f2c2aa54e9559ba47d1c82254823f5d052f348f0940989dce2db0` | 附录顶替：无管家书房场景，本图是工作室排期板/授权柜侧 |

## 诚实标注
- departure：页面语义是首日「首次启程」（工程内 firstDepartureCover），与 Day29/30 返程不是一回事；本图按任务指定用返程场景顶替，正式首日图仍缺。
- lobby：纽约 Day2–30 无酒店大堂场景（只有 Day7/18 房间、Day21 临时剪辑室、Day27 走廊），本图为走廊顶替；真正大堂需新绘/新建。
- study：仅附录，管家书房无对应场景，工作室截图顶替。
- harbor/midtown/room 与页面标题语义对位，但仍是截图顶替新绘候选，风格不同。
