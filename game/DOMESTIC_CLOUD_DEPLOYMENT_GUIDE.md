# 《世界心动护照》部署到阿里云或腾讯云

**适用范围：** 当前项目是 React + Vite + Babylon.js 的纯前端网页游戏；它不需要持续运行的后端服务器。最合适的国内部署结构是：**对象存储承载网站文件和媒体，CDN 分发，已备案的自定义域名作为玩家入口**。

> 不要把本项目的“源码审核 ZIP”直接上传到对象存储。应先在本地或 CI 环境中安装依赖并构建，再上传构建产物目录 `dist/public/` 的**内容**。

## 1. 迁移前必须处理的资源问题

当前 `client/src/game/assets.ts` 使用 `/manus-storage/...` 引用徽记、贴图与两段锁定 MP4。该路径由现有托管环境提供；迁移到阿里云或腾讯云后，必须把这些文件复制至自己的 OSS/COS Bucket，并把代码改为你自己的同域路径，例如 `/assets/whp_passport_mark.png`、`/media/butler_intro_final.mp4`，或改为你的 CDN 域名。

建议使用同一个公开域名的路径前缀，例如 `https://game.example.cn/assets/` 与 `https://game.example.cn/media/`。这样锁定CG完整性校验读取 MP4 时不涉及跨域。如果网页和媒体使用不同子域名，则必须在媒体域名上设置 CORS，至少允许网页域名执行 `GET` 与 `HEAD` 请求；否则浏览器无法读取视频的 ArrayBuffer 来完成 SHA-256 校验。

| 资源类型 | 建议路径 | 发布策略 |
|---|---|---|
| HTML 入口 | `/index.html` | 不缓存或极短缓存，保证玩家获得新版本入口。 |
| JS、CSS、Babylon 构建块 | `/assets/*` | 通过带哈希文件名发布；可使用长期缓存。 |
| 徽记、城市贴图、材质 | `/assets/*` | 长期缓存；在更换文件名后发布新版本。 |
| 锁定 MP4 CG | `/media/*` | 长期缓存，启用 Range 回源/分段传输；保留原文件字节内容，不能转码、裁剪或替换，否则当前 SHA-256 校验会阻断剧情。 |

## 2. 一次性构建

在解压后的项目根目录执行以下命令。你需要 Node.js 和 pnpm；构建成功后，**`dist/public/`** 才是要上传到国内对象存储的网站目录。

```bash
pnpm install
pnpm check
pnpm build
```

发布前，将你已迁移到 Bucket 的素材路径更新到 `client/src/game/assets.ts`，再重新执行 `pnpm build`。只上传 `dist/public/` 中的文件，不上传 `node_modules/`、源码 ZIP、`.manus-logs/` 或现有 `dist/` 以外的开发文件。

## 3. 推荐域名和服务结构

建议使用一个已注册、计划在中国大陆提供服务的自定义域名，例如 `game.example.cn`。最简单且能避免 CORS 的结构是：网站、贴图和视频均由 `game.example.cn` 的同一 CDN 域名提供，Bucket 只作为 CDN 源站。

如果流量与视频较大，可以再增加 `static.example.cn` 专门承载媒体，但必须配置 CORS，并将 `/media/*.mp4` 的跨域策略测试纳入上线验收。中国大陆节点访问使用自定义域名通常涉及 ICP 备案；不要使用临时 Bucket 默认域名作为正式玩家入口。[1] [3]

## 4. 阿里云路径：OSS + CDN

首先注册并准备自定义域名，完成在中国大陆提供服务所需的 ICP 备案。随后在阿里云创建位于中国大陆区域的 OSS Bucket。启用 **静态网站托管**，把默认首页设为 `index.html`；为兼容单页前端路由，将默认 404 页也设为 `index.html`，错误码设为 `200`。阿里云官方将此作为 SPA 的推荐设置。[1]

将 `dist/public/` 的内容上传到 Bucket。前端代码和公开媒体可以设置为公共读；不要将密钥、用户数据或管理文件放进该 Bucket。接着在 CDN 控制台添加自定义加速域名，源站选 OSS，并把加速区域设为中国大陆或全球（取决于你的实际用户区域）。将 DNS 中的 CNAME 只指向 CDN 提供的目标，不要同时保留直连 OSS 的 A/CNAME 记录，以免部分请求绕过 CDN。[2]

在 CDN 上绑定 HTTPS 证书，并将 HTTP 强制跳转 HTTPS。缓存建议采用：HTML 为 `0` 或极短时间；JS/CSS 为约 1 小时或按文件哈希长期缓存；PNG/JPG/MP4 为 30 天或更长。大 MP4 启用 Range 回源，以改善首次播放和拖动体验；这些规则与阿里云的 OSS + CDN 示例一致。[2]

## 5. 腾讯云路径：COS + CDN

先准备已注册的自定义域名并完成面向中国大陆内容分发所需的 ICP 备案。创建中国大陆区域的 COS Bucket，在 **基础配置 → 静态网站** 中启用静态网站，并设定首页 `index.html`。腾讯云官方建议以绑定的自定义域名访问静态网站；较新的 Bucket 默认域名不适合作为文件预览型的网站入口。[3]

上传 `dist/public/` 内容后，为 Bucket 增加自定义域名，源站类型选择 **Static Website Endpoint**。然后在 COS 或 CDN 控制台添加 **自定义 CDN 加速域名**，同样选择静态网站端点，并将域名 CNAME 解析到腾讯云给出的 CDN 目标。面向中国大陆加速时，腾讯云要求该自定义域名完成 ICP 备案；HTTPS 证书应在 CDN 控制台配置。[4]

对于公开的游戏前端，Bucket 可以是公共读，但建议限制控制台写权限，并开启访问日志、费用告警和 CDN 缓存刷新流程。若改用私有 Bucket，则需要配置 CDN 回源鉴权；播放器所需的公开视频链接也要依照实际鉴权策略测试，避免首屏或 CG 播放出现 403。[4]

## 6. 首次上线顺序

| 顺序 | 需要完成的动作 | 成功标准 |
|---:|---|---|
| 1 | 注册域名、选择云厂商及中国大陆区域。 | 域名可管理，Bucket 已创建。 |
| 2 | 按服务商流程提交并完成 ICP 备案。 | 域名可用于中国大陆静态网站/CDN 配置。 |
| 3 | 将 5 张贴图与 2 段锁定CG上传到 Bucket，更新 `assets.ts`。 | 新路径可通过 HTTPS 下载；MP4 文件摘要仍与锁定清单相同。 |
| 4 | 执行 `pnpm check && pnpm build`。 | 产出 `dist/public/`，构建无错误。 |
| 5 | 上传 `dist/public/` 内容，开启静态网站托管。 | Bucket 静态网站端点可返回 `index.html`。 |
| 6 | 配置 CDN、自定义域名、CNAME 和 HTTPS。 | `https://game.example.cn` 打开游戏，浏览器无证书警告。 |
| 7 | 配置缓存、Range、日志、流量/费用告警。 | HTML 可快速更新，贴图/视频命中 CDN。 |
| 8 | 在中国大陆不同运营商的手机和桌面网络实测。 | 首屏、两段 CG、贴图、WASD/触控、Davis 对话和酒店完成流程均正常。 |

## 7. 验收命令与浏览器检查

发布后可用以下命令检查响应头；将 `game.example.cn` 换成你的域名。你应确认 HTML 是 HTTPS、视频支持分段请求，且 CDN 命中头会在重复访问后按服务商规则出现。

```bash
curl -I https://game.example.cn/
curl -I https://game.example.cn/media/butler_intro_final.mp4
```

在浏览器开发者工具的 Network 面板中，检查所有 `/assets/`、`/media/` 请求是否返回 200/206，是否没有 CORS 错误，视频是否使用当前锁定文件而非经平台自动转码后的副本。再分别用中国大陆移动网络、家庭宽带和办公网络进行真实访问测试；CDN 提高资源分发性能，但不能替代对真实可达性、备案状态和内容合规要求的验证。

## 8. 选择建议

若你已在阿里云购买域名、备案和证书，选择 **OSS + CDN** 会减少跨厂商配置；若你的团队已使用腾讯云 DNS、COS 或腾讯系服务，选择 **COS + CDN** 更顺手。对当前没有后端的游戏而言，两条路线的核心能力相同：对象存储、静态网站、CDN、HTTPS 与域名治理。不要先购买云服务器；只有未来新增自建后台、账号、存档数据库或管理系统时，才需要再评估云服务器、云函数或托管数据库。

## References

[1]: https://www.alibabacloud.com/help/en/oss/user-guide/hosting-static-websites "Alibaba Cloud OSS: Static Website Hosting"
[2]: https://www.alibabacloud.com/help/en/cdn/use-cases/accelerate-the-retrieval-of-resources-from-an-oss-bucket-in-the-alibaba-cloud-cdn-console "Alibaba Cloud CDN: Accelerate OSS Resources"
[3]: https://www.tencentcloud.com/document/product/436/9512 "Tencent Cloud COS: Hosting a Static Website"
[4]: https://www.tencentcloud.com/document/product/436/18670 "Tencent Cloud COS: Setting CDN Acceleration"
