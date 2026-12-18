# 国内云部署官方来源摘要

| 主题 | 官方结论摘要 | 来源 |
|---|---|---|
| 阿里云 OSS 静态网站 | OSS 可托管 HTML、CSS、JavaScript；中国大陆 Bucket 使用自定义域名需 ICP 备案。SPA 需将默认首页设为 `index.html`，404 页设为 `index.html`，错误码设为 200。 | [Alibaba Cloud OSS Static Website Hosting](https://www.alibabacloud.com/help/en/oss/user-guide/hosting-static-websites) |
| 阿里云 CDN + OSS | CDN 应使用绑定至 OSS 的自定义域名；中国大陆/全球加速域名需备案。官方示例建议图片/音视频缓存 30 天、JS/CSS 约 1 小时、HTML 不缓存；大 MP4 可开启 Range 回源。 | [Alibaba Cloud CDN Accelerate OSS Resources](https://www.alibabacloud.com/help/en/cdn/use-cases/accelerate-the-retrieval-of-resources-from-an-oss-bucket-in-the-alibaba-cloud-cdn-console) |
| 腾讯云 COS 静态网站 | COS 需启用静态网站、设置 `index.html`，并通过自定义域名访问；官方提示 2024 年后新 Bucket 的默认域名不适用于文件预览，建议使用自定义域名与静态网站端点。 | [Tencent Cloud COS Hosting a Static Website](https://www.tencentcloud.com/document/product/436/9512) |
| 腾讯云 COS + CDN | 绑定自定义 CDN 加速域名并选择静态网站端点；中国大陆分发需 ICP 备案。HTTPS 证书在 CDN 控制台配置，并以 CNAME 指向 CDN 域名。 | [Tencent Cloud COS Setting CDN Acceleration](https://www.tencentcloud.com/document/product/436/18670) |

这些来源仅用于部署路径和配置核对。实际备案、计费、地域覆盖、内容审核及产品控制台字段会随服务商更新，应以用户实际开通账户中的实时控制台与官方文档为准。
