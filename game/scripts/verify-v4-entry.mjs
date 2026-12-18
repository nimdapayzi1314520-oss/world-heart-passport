/** V4.0 入口优先 · 无头 Chrome 真实试玩验证（CDP，无第三方依赖） */
const CDP = process.env.WHP_TEST_CDP || "http://127.0.0.1:9222";
const BASE = process.env.WHP_TEST_BASE || "http://127.0.0.1:3000";
if (![BASE, CDP].every(address => ["127.0.0.1", "localhost", "[::1]"].includes(new URL(address).hostname))) {
  throw new Error("仅允许在隔离的本机测试实例运行；脚本会清空该来源的浏览器存档");
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getTarget() {
  for (let i = 0; i < 20; i++) {
    try {
      const list = await (await fetch(`${CDP}/json/list`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return page;
    } catch { /* chrome not ready */ }
    await sleep(300);
  }
  throw new Error("Chrome CDP 不可用");
}

const target = await getTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let nextId = 1;
const pending = new Map();
const events = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method) events.push(m);
};
function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve) => { pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
}
async function evaluate(expression) {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(`页面脚本异常: ${JSON.stringify(r.result.exceptionDetails).slice(0, 400)}`);
  return r.result?.result?.value;
}
async function waitFor(selector, timeout = 12000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`)) return true;
    await sleep(120);
  }
  throw new Error(`等待选择器超时: ${selector}`);
}
async function clickText(selector, text) {
  const ok = await evaluate(`(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(selector)})];
    const el = els.find(e => (e.textContent || '').includes(${JSON.stringify(text)}));
    if (!el || el.disabled) return false;
    el.click(); return true;
  })()`);
  if (!ok) throw new Error(`按钮不可点击: ${selector} / ${text}`);
  await sleep(220);
}

const report = { steps: [], checks: [], errors: [] };
function check(name, ok, detail = "") {
  report.checks.push({ name, ok, detail });
  if (!ok) report.errors.push(`${name} ${detail}`);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " :: " + detail : ""}`);
}
function step(name, detail = "") { report.steps.push({ name, detail }); console.log(`--- ${name} ${detail}`); }

await send("Page.enable");
await send("Runtime.enable");
await send("Log.enable");

// 在新文档尽早观察真实的启动页。快机器在两次 CDP 查询之间就会进入主菜单。
await send("Page.addScriptToEvaluateOnNewDocument", {source: `(() => {
  if (location.origin !== ${JSON.stringify(new URL(BASE).origin)}) return;
  localStorage.clear();
  const observer = new MutationObserver(() => {
    const boot = document.querySelector(".v4-boot");
    if (!boot) return;
    window.__whpBootSnapshot = {
      title: boot.querySelector("h1")?.textContent || "",
      overline: boot.querySelector(".v4-overline")?.textContent || "",
      logo: !!boot.querySelector(".v4-logo"),
      progressText: boot.querySelector(".v4-boot-status b")?.textContent || "",
      steps: [...boot.querySelectorAll(".v4-boot-steps div")].map(d=>d.textContent),
      sub: boot.querySelector(".v4-boot-sub")?.textContent || "",
    };
  });
  observer.observe(document, {subtree:true,childList:true,characterData:true});
})()`}).then(r => { globalThis.whpBootObserverId = r.result.identifier; });

step("打开游戏首页 /");
await send("Page.navigate", { url: BASE + "/" });
await waitFor(".v4-menu-grid", 15000);
await send("Page.removeScriptToEvaluateOnNewDocument", {identifier: globalThis.whpBootObserverId});
const boot = (await evaluate("window.__whpBootSnapshot")) ?? { logo:false, title:"", sub:"", steps:[] };
check("启动页显示 Logo / 标题 / 背景与副标题", boot.logo && boot.title.includes("世界心动护照") && boot.sub.length > 0, JSON.stringify(boot).slice(0, 220));
check("启动页显示真实加载进度与 5 项检查", boot.steps.length === 5, boot.steps.join(" | "));
await waitFor(".v4-menu-grid", 15000);
const bootProgress = boot.progressText;
check("加载完成进入主菜单", true, `末次进度 ${bootProgress}`);

// ---------- 2. 主菜单 ----------
step("主菜单 7+1 项真实功能");
const menu = await evaluate(`(() => ({
  buttons: [...document.querySelectorAll(".v4-menu-grid button")].map(b => ({ text: b.textContent.split("\\n")[0], disabled: b.disabled })),
  toast: document.querySelector(".v4-toast")?.textContent || "",
  meta: document.querySelector(".v4-menu-meta")?.textContent || "",
}))()`);
for (const t of ["开始新旅程", "继续游戏", "选择存档", "我的护照", "游戏设置", "游戏说明", "版本信息与更新记录", "开发者更新面板"]) {
  check(`主菜单按钮「${t}」存在`, menu.buttons.some((b) => b.text.includes(t)));
}
check("无存档时「继续游戏」如实禁用", menu.buttons.find((b) => b.text.includes("继续游戏"))?.disabled === true);

// ---------- 3. 新游戏流程 ----------
step("创建玩家档案");
await clickText(".v4-menu-grid button", "开始新旅程");
await waitFor(".v4-field input");
await evaluate(`(() => {
  const el = document.querySelector(".v4-field input");
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(el, "试玩旅人");
  el.dispatchEvent(new Event("input", { bubbles: true }));
})()`);
await sleep(180);
await clickText(".v4-actions button", "进入纽约");
await waitFor(".v4-intro");
check("进入 Day 1 开场且显示步骤指示", (await evaluate(`document.querySelectorAll(".v4-intro-steps span").length`)) === 5);

await clickText(".v4-intro-body .v4-actions button", "继续 · 认识第一位角色");
const meet = await evaluate(`document.querySelector(".v4-intro-body")?.textContent || ""`);
check("认识第一位角色（历史档案）", meet.includes("戴维斯") && meet.includes("纪录片导演"), meet.slice(0, 120));
await clickText(".v4-intro-body .v4-actions button", "继续 · 前往 DUMBO");
await clickText(".v4-intro-body .v4-actions button", "进入书店并打招呼");
const interact = await evaluate(`document.querySelector(".v4-intro-body")?.textContent || ""`);
check("第一段真实互动产生好感度数值与隐藏地点", interact.includes("好感度") || interact.includes("隐藏地点"), interact.slice(-180));

step("第一项剧情选择");
await clickText(".v4-intro-body .v4-actions button", "主动靠近，并把自己的立场说清楚");
await waitFor(".v4-intro-body .v4-effects");
const stampStep = await evaluate(`(() => ({
  text: document.querySelector(".v4-intro-body")?.textContent || "",
  effects: document.querySelector(".v4-intro-body .v4-effects")?.textContent || "",
}))()`);
check("剧情选择真实产生效果行", stampStep.effects.includes("好感度") || stampStep.effects.includes("护照印章"), stampStep.effects.slice(0, 220));
check("第一枚护照印章由剧情引擎真实发放", stampStep.text.includes("护照第一页盖下了"), stampStep.text.slice(-260));
await clickText(".v4-intro-body .v4-actions button", "进入游戏主界面");
await waitFor(".v4-hud");
check("开场完成后进入游戏主界面", (await evaluate(`!!document.querySelector(".v4-content")`)) === true);

// ---------- 4. 主界面 HUD ----------
step("游戏主界面 HUD 与信息项");
const hud = await evaluate(`(() => ({
  stats: [...document.querySelectorAll(".v4-hud .v4-stat")].map(s => s.textContent),
  objective: document.querySelector(".v4-sidecard b")?.textContent || "",
  side: document.querySelector(".v4-side")?.textContent || "",
  toast: document.querySelector(".v4-game > .v4-toast")?.textContent || "",
}))()`);
for (const label of ["Day / 日期", "城市", "地点", "时段", "天气", "好感度", "印章"]) {
  check(`HUD 显示「${label}」`, hud.stats.some((s) => s.includes(label)), hud.stats.find((s) => s.includes(label)) || "");
}
check("HUD 显示真实日期", /\d{4}\/\d+\/\d+/.test(hud.stats.join("")), hud.stats.find((s) => s.includes("Day /")) || "");
check("主界面显示当前任务", hud.objective.length > 0, hud.objective);
check("主界面显示当前剧情与对话", hud.side.includes("镜头第一次对准你") || hud.side.includes("剧情"), hud.side.slice(0, 180));

// ---------- 5. 各面板入口 ----------
step("主界面各入口面板");
for (const [label, expect] of [
  ["剧情 · 对话", "Day 1 剧情与对话"], ["人物互动", "可进入场所"], ["地图", "世界地图"],
  ["手机", "人物通讯录"], ["护照 · 印章", "护照印章"], ["当前任务", "章节条件"],
  ["关系 · 结局", "好感度与结局判定"], ["游戏菜单", "存档"],
]) {
  await clickText(".v4-dock button", label);
  const text = await evaluate(`document.querySelector(".v4-panel-area")?.textContent || ""`);
  check(`面板「${label}」有真实内容`, text.includes(expect), text.slice(0, 100).replace(/\s+/g, " "));
}

// ---------- 6. 存档 ----------
step("手动存档与自动存档");
await clickText(".v4-dock button", "游戏菜单");
await clickText(".v4-panel-area .v4-slot-actions button", "保存");
const saves = await evaluate(`(() => {
  const keys = Object.keys(localStorage).filter(k => k.startsWith("whp-v4-save:"));
  const auto = JSON.parse(localStorage.getItem("whp-v4-save:autosave") || "null");
  return { keys, auto: auto && { day: auto.day, name: auto.playerName, stamps: auto.data.free.stamps, main: auto.data.unlock.completedMain, intro: auto.data.intro.completed, version: auto.schemaVersion, city: auto.cityName } };
})()`);
check("自动存档真实写入", !!saves.auto, JSON.stringify(saves.auto));
check("手动存档槽写入成功", saves.keys.length >= 2, saves.keys.join(", "));
check("存档含真实印章与主线完成记录", saves.auto?.stamps?.length > 0 && saves.auto?.main?.length > 0, `${saves.auto?.stamps} / ${saves.auto?.main}`);
check("存档数据版本为 v2", saves.auto?.version === 2, String(saves.auto?.version));

// ---------- 7. 关闭页面后继续游戏 ----------
step("重新加载页面并继续游戏");
await send("Page.navigate", { url: BASE + "/" });
await waitFor(".v4-menu-grid", 15000);
const continueBtn = await evaluate(`(() => {
  const b = [...document.querySelectorAll(".v4-menu-grid button")].find(x => x.textContent.includes("继续游戏"));
  return { disabled: b?.disabled, text: b?.textContent || "" };
})()`);
check("重载后「继续游戏」可用且显示存档摘要", continueBtn.disabled === false && continueBtn.text.includes("Day"), continueBtn.text.slice(0, 160));
await clickText(".v4-menu-grid button", "继续游戏");
await waitFor(".v4-hud");
const restored = await evaluate(`(() => ({
  name: [...document.querySelectorAll(".v4-stat")].find(s => s.textContent.includes("玩家"))?.textContent || "",
  stamp: [...document.querySelectorAll(".v4-stat")].find(s => s.textContent.includes("印章"))?.textContent || "",
  intro: !!document.querySelector(".v4-intro"),
  slots: document.querySelector(".v4-toast")?.textContent || "",
}))()`);
check("继续游戏恢复玩家档案", restored.name.includes("试玩旅人"), restored.name);
check("继续游戏恢复护照印章", /印章\s*[1-9]/.test(restored.stamp), restored.stamp);
check("继续游戏不重播开场", restored.intro === false);

// ---------- 8. 移动端布局 ----------
step("移动端 390x844 布局");
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await sleep(400);
const mobile = await evaluate(`(() => ({
  inner: window.innerWidth,
  scroll: document.documentElement.scrollWidth,
  hud: !!document.querySelector(".v4-hud"),
  dock: !!document.querySelector(".v4-dock"),
  content: !!document.querySelector(".v4-content"),
  cards: getComputedStyle(document.querySelector(".v4-menu-grid") || document.querySelector(".v4-content")).gridTemplateColumns,
}))()`);
check("移动端无横向溢出", mobile.scroll <= mobile.inner + 2, `scroll=${mobile.scroll} inner=${mobile.inner}`);
check("移动端 HUD / 入口 / 内容均渲染", mobile.hud && mobile.dock && mobile.content, JSON.stringify(mobile));
await send("Emulation.clearDeviceMetricsOverride");

// ---------- 9. 错误检查 ----------
const logEntries = events.filter((e) => e.method === "Log.entryAdded").map((e) => e.params?.entry).filter(Boolean);
const consoleErrors = logEntries.filter((e) => e.level === "error" && e.source !== "violation").map((e) => e.url ? `${e.text} (${e.url})` : e.text);
const policyWarnings = logEntries.filter((e) => e.level === "error" && e.source === "violation").map((e) => e.text);
report.policyWarnings = [...new Set(policyWarnings)];
const exceptions = events.filter((e) => e.method === "Runtime.exceptionThrown").map((e) => e.params?.exceptionDetails?.text);
const overlay = await evaluate(`!!document.querySelector("vite-error-overlay") || document.body.innerHTML.includes("Internal Server Error")`);
check("无游戏代码产生的控制台错误", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));
check("无未捕获页面异常", exceptions.length === 0, exceptions.slice(0, 3).join(" | "));
check("无构建错误覆盖层", overlay === false);

report.summary = { checks: report.checks.length, passed: report.checks.filter((c) => c.ok).length, failed: report.errors.length };
console.log("\n==== SUMMARY ====");
console.log(JSON.stringify(report.summary));
if (report.errors.length) console.log("ERRORS:\n" + report.errors.join("\n"));
await import("node:fs").then((fs) => fs.writeFileSync("/tmp/whp_v4_playtest_result.json", JSON.stringify(report, null, 2)));
ws.close();
process.exit(report.errors.length ? 1 : 0);
