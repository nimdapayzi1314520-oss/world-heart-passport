// Standalone DEV overlay for a host with existing root-relative media.
// Upload only the four files in the output directory to the existing web root.
// The parent directory includes symlinks to local QA media and is never published.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = dirname(dirname(fileURLToPath(import.meta.url)));
const [mediaRoot, destination, mode, ...extra] = process.argv.slice(2);
if (!mediaRoot || !destination || extra.length || (mode && mode !== "--local-preview")) {
  throw new Error("Usage: node scripts/build-nyc-playtest.mjs MEDIA_ROOT STAGING_DIR [--local-preview]");
}
const standalone = mode === "--local-preview";
const inventory = JSON.parse(readFileSync(join(repo, "client/src/game/assets/r3-cloud-candidates.json"), "utf8"));
const locked = Object.fromEntries(readFileSync(join(repo, "ASSET_SHA256SUMS.txt"), "utf8")
  .trim().split(/\r?\n/).map(line => line.split(/\s+/).reverse()));
const bob = {
  relative: "assets/3d/dev/players/female/soft_bob/travel_denim.glb",
  sha256: "1eab6c6f6f5c641d49217a1ae271db18dbf56be88d6b26aacc930d4eebc3ea74",
};
const cover = "assets/ui/first_departure_cover_v1.png";
const mark = "assets/brand/world-heart-passport-emblem.svg";
const sources = new Map();
for (const {relative, sha256} of [
  ...inventory.assets, bob,
  ...[cover, "assets/cinematics/butler_intro_final.mp4", "assets/cinematics/new_york_day1_arrival_final.mp4"]
    .map(relative => ({relative, sha256: locked[relative]})),
  {relative: mark, sha256: hash(readFileSync(join(repo, "client/public", mark)))},
]) {
  if (!/^assets\/[a-zA-Z0-9_/-]+\.(glb|png|svg|mp4)$/.test(relative)) throw new Error("Unexpected asset path");
  const local = join(repo, relative);
  const source = existsSync(local) ? local : resolve(mediaRoot, relative);
  // Local-only option to omit an unavailable illustration. Never relax a present
  // asset's hash, run the option implicitly, or treat a cover substitute as locked.
  if (standalone && relative === cover && !existsSync(source)) continue;
  if (hash(readFileSync(source)) !== sha256) throw new Error("Unverified asset " + relative);
  sources.set(relative, source);
}

function hash(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}
const bundle = await build({
  absWorkingDir: repo, bundle: true, write: false, minify: true, target: "es2020", jsx: "automatic",
  legalComments: "inline", charset: "utf8", format: "iife",
  stdin: {resolveDir: repo, loader: "tsx", contents: `
    import { createRoot } from "react-dom/client";
    import GameCanvas from "./client/src/components/GameCanvas";
    createRoot(document.getElementById("root")).render(<GameCanvas />);
  `},
  define: {
    "process.env.NODE_ENV": '"production"',
    "import.meta.env": JSON.stringify({ DEV: false, VITE_ASSET_MODE: "development", VITE_WHP_PLAYTEST: "1", ...(standalone ? { VITE_WHP_LOCAL_PREVIEW: "1", VITE_WHP_NYC_PREVIEW: "1", VITE_WHP_LOCAL_NO_COVER: sources.has(cover) ? "0" : "1" } : {}) }),
  },
});
const game = bundle.outputFiles[0].contents;
// Only the handwritten game UI is used. No marketing pages or utility classes.
const style = readFileSync(join(repo, "client/src/index.css"), "utf8").replace('@import "tailwindcss";', "");
const version = createHash("sha256").update(game).update(style).update(sources.has(cover) ? locked[cover] : "MISSING_LOCAL_COVER").digest("hex").slice(0,10);
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>世界心动护照 · 纽约开发试玩</title><link rel="icon" href="/${mark}">
<link rel="stylesheet" href="./style.css?v=${version}"></head><body><div id="root"></div>
<script defer src="./game.js?v=${version}"></script></body></html>`;
const root = mkdtempSync(join(resolve(destination), "preview-stage-"));
const output = standalone ? root : join(root, "nyc-" + version);
if (!standalone) mkdirSync(output);
writeFileSync(join(output, "game.js"), game);
writeFileSync(join(output, "style.css"), style);
writeFileSync(join(output, "index.html"), html);
for (const [path, source] of sources) {
  const target = path === cover ? join(output, basename(path)) : join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  if (standalone) copyFileSync(source, target);
  else symlinkSync(source, target);
}
if (standalone) {
  writeFileSync(join(root, "本机启动.command"), readFileSync(join(repo, "scripts/nyc-local-mac.command")), { mode: 0o755 });
  writeFileSync(join(root, "试玩说明.txt"), [
    "世界心动护照 · 纽约开发试玩（非正式发布）",
    "",
    "在 Mac 上解压，然后运行「本机启动.command」。需要 Python 3。",
    "如 macOS 不允许打开，可打开终端，输入 bash 和一个空格，将「本机启动.command」拖进终端再回车。",
    "固定使用 http://127.0.0.1:3000/。请继续用同一浏览器和用户资料；改用文件直接打开、localhost、其他端口或浏览器不会读取原 origin 的存档。",
    "该包只在本机监听，不部署到腾讯云。",
    "锁定 CG 均按原哈希核验；候选角色和关卡草模不代表正式资产验收。",
    sources.has(cover) ? "已核验原版封面。" : "原版封面 PNG 缺失；本地试玩仅显示纯开发背景。",
  ].join("\n") + "\n");
}
console.log(JSON.stringify({root, directory: basename(output), verified: sources.size, bytes: game.length, standalone, lockedCover: sources.has(cover)}));
