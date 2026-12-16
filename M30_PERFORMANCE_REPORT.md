# M3.0 性能与资源报告

当前版本实现了可记录的 `PerformanceSampler`、ScenePreloader、NpcPool距离裁剪以及场景卸载时的mesh/material/texture清理。自动化生命周期测试使用Babylon NullEngine确认一个加载的Study场景在卸载后无残留材质；这属于资源释放合同验证，**不等同于真实GPU帧率测试**。

| 类别 | 已实现 | 仍需在目标设备实测 |
|---|---|---|
| 加载 | 运行时动态导入，护照首屏与Babylon `scene` 块拆分；ScenePreloader报告下一清单与正式资产缺口。 | 真实网络、CDN和本地审核包冷启动时长。 |
| 场景 | 显式导航边界、阻挡区、NpcPool裁剪、场景预算字段、SceneLoader释放。 | 每个正式场景的draw call、三角数、纹理内存、shadow caster与峰值内存。 |
| 帧率 | PerformanceSampler每秒保存FPS、活跃mesh、灯光和材质。 | 中端PC、中端手机以及目标浏览器的30/60FPS稳定性。 |
| 包体 | 引擎运行时为异步场景块；构建仍提示游戏块较大。 | 正式GLB、纹理与音频按城市/场景分包，并复测首屏与场景切换。 |

正式设备测量时，应在每个Day 1场景静止、普通移动、快走、Times Square人群可见、Davis对话和CG返回后各采集至少30秒样本。不要把开发代理的采样结果用于声明正式美术版本性能。
