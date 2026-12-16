import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.env.M21_REVIEW_ROOT || process.cwd();
const expected = {
  "assets/cinematics/butler_intro_final.mp4": "f1b18c332abd9bd5b8cf6147e5958a956998a021b9022bc22e0f920105854c82",
  "assets/cinematics/new_york_day1_arrival_final.mp4": "b215d332ae3862f7a3ba7ca4efe12834201182a5d5264772787698cff255a9f9",
};

let failed = false;
for (const [relative, expectedHash] of Object.entries(expected)) {
  try {
    const bytes = await readFile(resolve(root, relative));
    const actual = createHash("sha256").update(bytes).digest("hex");
    const status = actual === expectedHash ? "OK" : "MISMATCH";
    console.log(`${status}  ${relative}  ${actual}`);
    if (status !== "OK") failed = true;
  } catch (error) {
    console.error(`MISSING  ${relative}  ${error instanceof Error ? error.message : String(error)}`);
    failed = true;
  }
}
if (failed) process.exitCode = 1;
