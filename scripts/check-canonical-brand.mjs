import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

const projectRoot = process.cwd();
const errors = [];
const read = (relative) => readFile(resolve(projectRoot, relative));
const identity = JSON.parse(await read("CANONICAL_BRAND_ASSETS.json"));
const source = await read(identity.sourcePath);
const runtime = await read(identity.runtimeMirrorPath).catch(() => null);
const svg = source.toString("utf8");
const digest = createHash("sha256").update(source).digest("hex");

if (identity.canonicalTitleZh !== "世界心动护照") errors.push("canonical Chinese product title drifted");
if (identity.canonicalTitleEn !== "WORLD HEART PASSPORT") errors.push("canonical English product title drifted");
if (identity.primaryColor !== "#0D1B2A" || identity.accentColor !== "#C8A46B") errors.push("canonical navy/gold palette drifted");
if (identity.status !== "CANONICAL_LOCKED") errors.push("canonical emblem is not identity-locked");
if (identity.viewBox !== "0 0 256 256" || identity.aspectRatio !== "1:1") errors.push("canonical emblem dimensions/aspect ratio drifted");
if (digest !== identity.hash) errors.push(`canonical SVG hash mismatch: ${digest}`);
if (!runtime || !source.equals(runtime)) errors.push("runtime emblem mirror is missing or not byte-identical to the master");
for (const relative of identity.derivativePaths ?? []) {
  const derivative = await read(relative).catch(() => null);
  const runtimeDerivative = await read(`client/public/${relative}`).catch(() => null);
  if (!derivative || !runtimeDerivative || !derivative.equals(runtimeDerivative)) errors.push(`${relative}: runtime brand derivative is missing or not byte-identical`);
}
if (!/viewBox="0 0 256 256"/.test(svg) || !/width="256"/.test(svg) || !/height="256"/.test(svg)) errors.push("canonical SVG dimensions are invalid");
if ((svg.match(/id="world-heart-passport-emblem-geometry"/g) ?? []).length !== 1) errors.push("canonical emblem geometry must exist exactly once");
if ((svg.match(/<circle\b/g) ?? []).length < 2 || (svg.match(/<ellipse\b/g) ?? []).length < 1) errors.push("canonical globe/seal geometry is incomplete");
if (!svg.includes("#C8A46B")) errors.push("canonical SVG does not use Passport Gold");
if (/<text\b|<image\b/i.test(svg)) errors.push("canonical emblem must not contain text or raster imagery");

const activeExtensions = new Set([".html", ".css", ".js", ".jsx", ".ts", ".tsx", ".json", ".svg"]);
const activeRoots = ["client/src", "client/index.html", "assets/3d/FORMAL_ASSET_MANIFEST.json", "assets/3d/FORMAL_VISUAL_IDENTITY_CONTRACT.json", "assets/DAY1_RELEASE_ASSET_CONTRACT.json"];
const activeFiles = [];
const collect = async (relative) => {
  const absolute = resolve(projectRoot, relative);
  const entries = await readdir(absolute, { withFileTypes: true }).catch(() => null);
  if (!entries) {
    if (activeExtensions.has(extname(relative))) activeFiles.push(relative);
    return;
  }
  for (const entry of entries) {
    const child = join(relative, entry.name);
    if (entry.isDirectory()) await collect(child);
    else if (activeExtensions.has(extname(entry.name))) activeFiles.push(child);
  }
};
for (const root of activeRoots) await collect(root);

const forbidden = identity.forbiddenTitleVariants.map((value) => value.toUpperCase());
for (const relative of activeFiles) {
  const content = (await read(relative)).toString("utf8").toUpperCase();
  for (const variant of forbidden) if (content.includes(variant)) errors.push(`${relative}: forbidden active title variant ${variant}`);
}

const assetRegistry = (await read("client/src/game/assets.ts")).toString("utf8");
if (!assetRegistry.includes("/assets/brand/world-heart-passport-emblem.svg")) errors.push("active asset registry does not reference the canonical emblem");
if (/mark:\s*resolve\([^\n]*(butler|legacy)/i.test(assetRegistry)) errors.push("active mark resolves to a legacy Butler image");
const uiSource = (await read("client/src/game/UiLayer.ts")).toString("utf8");
if (uiSource.includes("ASSETS.butlerBustPassportIcon")) errors.push("active UI still uses the legacy Butler portrait as the core emblem");
const indexHtml = (await read("client/index.html")).toString("utf8");
if (!indexHtml.includes('rel="icon" type="image/svg+xml" href="/assets/brand/world-heart-passport-emblem.svg"')) errors.push("browser favicon does not use the canonical SVG emblem");
if (indexHtml.includes("butler_bust_passport_icon_v2.png")) errors.push("browser favicon still uses the archived Butler icon");

console.log(`CANONICAL_BRAND_GATE: ${errors.length ? "FAIL" : "PASS"}`);
console.log(`CANONICAL_EMBLEM_SHA256: ${digest}`);
console.log(`PRODUCT_TITLE_ZH: ${identity.canonicalTitleZh}`);
console.log(`PRODUCT_TITLE_EN: ${identity.canonicalTitleEn}`);
if (errors.length) {
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
}
