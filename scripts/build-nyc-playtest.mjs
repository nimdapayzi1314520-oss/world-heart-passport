// Standalone DEV overlay for a host with existing root-relative media.
// Upload only the four files in the output directory to the existing web root.
// The parent directory includes symlinks to local QA media and is never published.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = dirname(dirname(fileURLToPath(import.meta.url)));
const [mediaRoot, destination] = process.argv.slice(2);
if (!mediaRoot || !destination) throw new Error("Expected existing media root and staging directory");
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
    "import.meta.env": JSON.stringify({ DEV: false, VITE_ASSET_MODE: "development", VITE_WHP_PLAYTEST: "1" }),
  },
});
const game = bundle.outputFiles[0].contents;
// Only the handwritten game UI is used. No marketing pages or utility classes.
const style = readFileSync(join(repo, "client/src/index.css"), "utf8").replace('@import "tailwindcss";', "");
const version = createHash("sha256").update(game).update(style).update(locked[cover]).digest("hex").slice(0,10);
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>世界心动护照 · 纽约开发试玩</title><link rel="icon" href="/${mark}">
<link rel="stylesheet" href="./style.css?v=${version}"></head><body><div id="root"></div>
<script defer src="./game.js?v=${version}"></script></body></html>`;
const root = mkdtempSync(join(resolve(destination), "preview-stage-"));
const output = join(root, "nyc-" + version);
mkdirSync(output);
writeFileSync(join(output, "game.js"), game);
writeFileSync(join(output, "style.css"), style);
writeFileSync(join(output, "index.html"), html);
for (const [path, source] of sources) {
  const target = path === cover ? join(output, basename(path)) : join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  symlinkSync(source, target);
}
console.log(JSON.stringify({root, directory: basename(output), verified: sources.size, bytes: game.length}));
