// 把 client/dist/playtest-single（vite root=client，outDir 相对 root；单 JS + 单 CSS）内联成一个可直接打开的 HTML：
// dist/whp-playtest.html。品牌 SVG 转 data URI；其余 public 资产（GLB 等开发试玩台
// 资源）不内联，主线统一路线不依赖它们。
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "client/dist/playtest-single");
let html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const assets = fs.readdirSync(path.join(dist, "assets"));
const jsName = assets.find((f) => /^index-.*\.js$/.test(f));
const cssName = assets.find((f) => /^style-.*\.css$/.test(f));
if (!jsName || !cssName) throw new Error("playtest-single 产物缺失，先跑 pnpm build:playtest-single");
let js = fs.readFileSync(path.join(dist, "assets", jsName), "utf8");
const css = fs.readFileSync(path.join(dist, "assets", cssName), "utf8");
const brandDir = path.join(dist, "assets/brand");
for (const svg of fs.readdirSync(brandDir).filter((f) => f.endsWith(".svg"))) {
  const uri = "data:image/svg+xml;base64," + fs.readFileSync(path.join(brandDir, svg)).toString("base64");
  html = html.split(`/assets/brand/${svg}`).join(uri);
  js = js.split(`/assets/brand/${svg}`).join(uri);
}
if (js.includes("</script")) throw new Error("JS 含 </script，无法安全内联");
if (!js.includes("w3d-joystick")) throw new Error("构建产物不含 3D 世界组件，拒绝打包旧产物");
html = html.replace(/<link rel="stylesheet" crossorigin href="\.\/assets\/style-[^"]+">/, () => `<style>\n${css}\n</style>`);
html = html.replace(/<script type="module" crossorigin src="\.\/assets\/index-[^"]+"><\/script>/, () => `<script type="module">\n${js}\n</script>`);
if (html.includes("assets/index-") || html.includes("assets/style-")) throw new Error("内联失败：仍有外部 JS/CSS 引用");
const out = path.join(root, "dist/whp-playtest.html");
// 干净检出时根目录可能没有 dist/，自建输出目录，避免 ENOENT。
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`whp-playtest.html ${Buffer.byteLength(html)} bytes -> ${out}`);
