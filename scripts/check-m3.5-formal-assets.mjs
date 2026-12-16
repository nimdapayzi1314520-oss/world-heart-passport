import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { resolveBlenderExecutable } from "./lib/resolve-blender-executable.mjs";

const projectRoot = process.cwd();
const production = process.argv.includes("--production");
const formalManifest = JSON.parse(await readFile(resolve(projectRoot, "assets/3d/FORMAL_ASSET_MANIFEST.json"), "utf8"));
const required = Object.values(formalManifest.required).map((asset) => asset.path);

const missing = [];
for (const relative of required) {
  try {
    const info = await stat(resolve(projectRoot, relative));
    if (!info.isFile() || info.size === 0) missing.push(relative);
  } catch { missing.push(relative); }
}

if (missing.length) {
  const message = `M3.5 FORMAL-3D-ASSET-INTEGRATION missing required assets:\n${missing.map((path) => `- ${path}`).join("\n")}`;
  if (production) throw new Error(message);
  console.warn(`${message}\nDevelopment fallback remains DEV_PROXY.`);
} else {
  if (!production) {
    console.log("M3.5 required formal GLB files are present; runtime contract validation still applies.");
  } else {
    const blender = resolveBlenderExecutable();
    const validator = resolve(projectRoot, "tools/blender/validate_formal_assets.py");
    const ptyRunner = resolve(projectRoot, "tools/blender/run_headless_with_pty.py");
    const executable = process.platform === "darwin" ? "python3" : blender;
    const validationArgs = process.platform === "darwin"
      ? [ptyRunner, blender, "--", "--background", "--factory-startup", "--python", validator, "--", "--manifest", resolve(projectRoot, "assets/3d/FORMAL_ASSET_MANIFEST.json")]
      : ["--background", "--factory-startup", "--python", validator, "--", "--manifest", resolve(projectRoot, "assets/3d/FORMAL_ASSET_MANIFEST.json")];
    const result = spawnSync(executable, validationArgs, { cwd: projectRoot, encoding: "utf8" });
    if (result.error || result.status !== 0) throw new Error(`M3.5 formal GLB contract validation failed:\n${result.stdout}\n${result.stderr || result.error?.message || ""}`);
    console.log(result.stdout.trim());
    console.log("M3.5 production GLB contract validation passed.");
  }
}
