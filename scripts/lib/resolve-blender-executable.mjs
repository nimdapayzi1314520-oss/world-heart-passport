import { spawnSync } from "node:child_process";

const lookupCommand = process.platform === "win32" ? "where" : "which";

export const resolveBlenderExecutable = () => {
  const configured = process.env.BLENDER_EXECUTABLE?.trim();
  if (configured) return configured;

  const lookup = spawnSync(lookupCommand, ["blender"], { encoding: "utf8" });
  const discovered = lookup.status === 0
    ? lookup.stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean)
    : undefined;
  if (discovered) return discovered;

  throw new Error("Blender executable not found. Set BLENDER_EXECUTABLE to an executable path or add blender to PATH.");
};
