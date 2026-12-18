import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { resolveBlenderExecutable } from "./lib/resolve-blender-executable.mjs";

const projectRoot = process.cwd();
let blender = process.env.BLENDER_EXECUTABLE?.trim() || "unresolved";
const scripts = {
  check: resolve(projectRoot, "tools/blender/check_toolchain.py"),
  export: resolve(projectRoot, "tools/blender/export_glb.py"),
  validate: resolve(projectRoot, "tools/blender/validate_glb.py"),
};
const ptyRunner = resolve(projectRoot, "tools/blender/run_headless_with_pty.py");

const run = (label, args) => {
  // Current macOS Blender builds can stall before Python initialization when
  // launched without a controlling terminal. The local runner supplies a
  // child pseudo-terminal while Blender still runs in --background mode.
  const executable = process.platform === "darwin" ? "python3" : blender;
  const commandArgs = process.platform === "darwin" ? [ptyRunner, blender, "--", ...args] : args;
  const result = spawnSync(executable, commandArgs, { cwd: projectRoot, encoding: "utf8" });
  if (result.error) throw new Error(`${label} could not start: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`${label} failed (exit ${result.status}):\n${result.stdout}\n${result.stderr}`);
  return `${result.stdout}\n${result.stderr}`.trim();
};

try {
  blender = resolveBlenderExecutable();
  const version = run("Blender version", ["--version"]).split("\n")[0];
  run("Headless Python", ["--background", "--factory-startup", "--python", scripts.check]);
  const temporaryDirectory = await mkdtemp(resolve(tmpdir(), "whp-m35c-"));
  const temporaryGlb = resolve(temporaryDirectory, "toolchain-temporary.glb");
  try {
    run("Temporary GLB export", ["--background", "--factory-startup", "--python", scripts.export, "--", "--output", temporaryGlb]);
    run("Temporary GLB re-import", ["--background", "--factory-startup", "--python", scripts.validate, "--", "--input", temporaryGlb]);
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
  console.log(`BLENDER_EXECUTABLE: ${blender}`);
  console.log(`BLENDER_VERSION: ${version}`);
  console.log("HEADLESS_PYTHON: PASS");
  console.log("GLB_EXPORT_TEST: PASS");
  console.log("GLB_REIMPORT_TEST: PASS");
  console.log("3D_PRODUCTION_TOOLCHAIN: READY");
  console.log("Temporary test GLB deleted; no game asset was created.");
} catch (error) {
  console.error(`BLENDER_EXECUTABLE: ${blender}`);
  console.error(`3D_PRODUCTION_TOOLCHAIN: BLOCKED\n${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
