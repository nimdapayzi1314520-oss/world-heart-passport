/** 浏览器实证：v3 legacy 存档在版本升级后保留，且可回退 */
const CDP = process.env.WHP_TEST_CDP || "http://127.0.0.1:9222";
const BASE = process.env.WHP_TEST_BASE || "http://127.0.0.1:3000";
if (![BASE, CDP].every(address => ["127.0.0.1", "localhost", "[::1]"].includes(new URL(address).hostname))) {
  throw new Error("仅允许在隔离的本机测试实例运行；脚本会清空该来源的浏览器存档");
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch(`${CDP}/json/list`)).json();
const t = list.find((x) => x.type === "page");
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 1; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300));
  return r.result?.result?.value;
};
const waitFor = async (sel, timeout = 12000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await evaluate(`!!document.querySelector(${JSON.stringify(sel)})`)) return; await sleep(120); }
  throw new Error("等待超时 " + sel);
};
const click = async (sel, text) => {
  const ok = await evaluate(`(() => { const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>(x.textContent||'').includes(${JSON.stringify(text)})); if(!e||e.disabled) return false; e.click(); return true; })()`);
  if (!ok) throw new Error("不可点击 " + text);
  await sleep(220);
};
const checks = [];
const check = (name, ok, detail = "") => { checks.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${name} :: ${detail}`); };

await send("Page.enable"); await send("Runtime.enable");
await send("Page.navigate", { url: BASE + "/" });
await waitFor("body");

// 构造真实的 v3 legacy 存档（旧 V3 试玩台格式）
const legacy = {
  unlock: { schemaVersion: 1, currentDay: 6, completedMain: ["nine_day1_davis_m", "nine_day3_noah_m"], completedSides: [], affinity: { davis: 12 }, stamps: ["纽约 · Davis / 戴维斯"], exploredCities: ["new_york"], hiddenEvents: [], soloChallenges: [] },
  free: { schemaVersion: 1, day: 6, cityId: "new_york", venueId: "dumbo_bookstore", timeOfDay: "afternoon", energy: 9, funds: 95, stamps: ["纽约 · Davis / 戴维斯"], souvenirs: ["一张无字书签"], photos: [], hiddenPlaces: [], visitedVenues: ["dumbo_bookstore"], npcTalks: ["davis_encounter"], exploreCountByDay: {}, eventCursor: 0, seenEvents: [], achievements: [], activeLeadId: "davis", affinity: { davis: 12 }, log: ["Day 6 · 旧存档记录"] },
  rel: { schemaVersion: 1, leads: {}, lockedLeadId: null, soloProgress: 0, endingId: null, endingLocked: false },
};
await evaluate(`localStorage.clear(); localStorage.setItem("whp-v3-playtest-save-v1", ${JSON.stringify(JSON.stringify(legacy))})`);
await send("Page.reload", { ignoreCache: true });
await waitFor(".v4-menu-grid", 15000);

const after = await evaluate(`(() => {
  const keys = Object.keys(localStorage);
  const slot = JSON.parse(localStorage.getItem("whp-v4-save:slot-1") || "null");
  const backupKey = localStorage.getItem("whp-v4-last-backup");
  const backup = backupKey ? JSON.parse(localStorage.getItem(backupKey) || "null") : null;
  const btn = [...document.querySelectorAll(".v4-menu-grid button")].find(x=>x.textContent.includes("继续游戏"));
  return {
    keys, backupKey, backupCount: backup?.entries?.length ?? 0,
    legacyKept: localStorage.getItem("whp-v3-playtest-save-v1") !== null,
    continueDisabled: btn?.disabled, continueText: btn?.textContent || "",
    slot: slot && { schema: slot.schemaVersion, day: slot.day, main: slot.data.unlock.completedMain, stamps: slot.data.free.stamps, affinity: slot.data.free.affinity, souvenirs: slot.data.free.souvenirs, intro: slot.data.intro.completed },
    note: document.querySelector(".v4-menu-meta")?.textContent || "",
  };
})()`);
check("v3 legacy 自动迁移到 v2 存档槽", after.slot?.schema === 2 && after.slot?.day === 6, JSON.stringify(after.slot));
check("原有剧情选择完整保留", after.slot?.main?.length === 2 && after.slot.main.includes("nine_day3_noah_m"), String(after.slot?.main));
check("原有护照印章与角色数值保留", after.slot?.stamps?.length > 0 && after.slot?.affinity?.davis === 12, JSON.stringify(after.slot?.stamps) + " / " + after.slot?.affinity?.davis);
check("原有纪念品保留", after.slot?.souvenirs?.includes("一张无字书签"), String(after.slot?.souvenirs));
check("升级前自动备份且原始存档未删除", !!after.backupKey && after.backupCount > 0 && after.legacyKept, `${after.backupKey} / ${after.backupCount} 条`);
check("主菜单可读回旧存档", after.continueDisabled === false && after.continueText.includes("Day 6"), after.continueText.slice(0, 140));

await click(".v4-menu-grid button", "继续游戏");
await waitFor(".v4-hud");
const hud = await evaluate(`[...document.querySelectorAll(".v4-hud .v4-stat")].map(s=>s.textContent)`);
check("游戏中恢复到 Day 6 并显示印章与好感度", hud.some((s) => s.includes("6 ·")) && hud.some((s) => /印章\s*[1-9]/.test(s)) && hud.some((s) => /好感度\s*12/.test(s)), hud.join(" | "));

// 从游戏菜单进入设置
await click(".v4-dock button", "游戏菜单");
await click(".v4-panel-area .v4-actions button", "游戏设置");
await waitFor(".v4-toggle");
const canRollback = await evaluate(`(() => { const b=[...document.querySelectorAll("button")].find(x=>x.textContent.includes("回退到升级前备份")); return b ? !b.disabled : false; })()`);
check("设置页提供真实可用的升级回退入口", canRollback);
await click("button", "回退到升级前备份");
const rolled = await evaluate(`(() => ({ note: document.querySelector(".v4-screen-card")?.textContent || "", slots: Object.keys(localStorage).filter(k=>k.startsWith("whp-v4-save:")), legacy: localStorage.getItem("whp-v3-playtest-save-v1") !== null }))()`);
check("回退真实生效（新槽清空、旧存档仍在）", rolled.slots.length === 0 && rolled.legacy, rolled.slots.join(",") + " / legacy=" + rolled.legacy);

const failed = checks.filter((c) => !c.ok);
console.log("\n==== SUMMARY ====", JSON.stringify({ checks: checks.length, passed: checks.length - failed.length, failed: failed.length }));
await import("node:fs").then((fs) => fs.writeFileSync("/tmp/whp_v4_upgrade_result.json", JSON.stringify(checks, null, 2)));
ws.close();
process.exit(failed.length ? 1 : 0);
