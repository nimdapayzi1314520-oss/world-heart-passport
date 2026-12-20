// 审核问题 6：干净检出（根目录无 dist/）时 inline-playtest 不得 ENOENT，
// 脚本须自建输出目录。用临时目录搭最小 playtest-single 产物复现真实脚本。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

test("inline-playtest creates dist/ when it does not exist", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "whp-inline-"));
  try {
    fs.mkdirSync(path.join(tmp, "scripts"), { recursive: true });
    fs.copyFileSync(
      path.join(import.meta.dirname, "inline-playtest.mjs"),
      path.join(tmp, "scripts/inline-playtest.mjs"),
    );
    const dist = path.join(tmp, "client/dist/playtest-single");
    fs.mkdirSync(path.join(dist, "assets/brand"), { recursive: true });
    fs.writeFileSync(
      path.join(dist, "index.html"),
      '<link rel="stylesheet" crossorigin href="./assets/style-abc.css">' +
        '<script type="module" crossorigin src="./assets/index-abc.js"></script>',
    );
    fs.writeFileSync(path.join(dist, "assets/index-abc.js"), 'console.log("w3d-joystick");');
    fs.writeFileSync(path.join(dist, "assets/style-abc.css"), "body{}");
    assert.equal(fs.existsSync(path.join(tmp, "dist")), false);
    execFileSync(process.execPath, [path.join(tmp, "scripts/inline-playtest.mjs")], { encoding: "utf8" });
    const out = fs.readFileSync(path.join(tmp, "dist/whp-playtest.html"), "utf8");
    assert.ok(out.includes("w3d-joystick"));
    assert.ok(!out.includes("assets/index-"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
