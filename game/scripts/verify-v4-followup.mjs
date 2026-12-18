/** Manual CI smoke on an isolated loopback Chrome profile. Never points at a live player save. */
import assert from "node:assert/strict";
const base = process.env.WHP_TEST_BASE || "http://127.0.0.1:3000";
const cdp = process.env.WHP_TEST_CDP || "http://127.0.0.1:9222";
if (![base, cdp].every(v => ["127.0.0.1", "localhost", "[::1]"].includes(new URL(v).hostname))) throw new Error("Only loopback permitted");
const page = (await (await fetch(cdp + "/json/list")).json()).find(t => t.type === "page");
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok, bad) => { socket.onopen = ok; socket.onerror = bad; });
let id = 0;
const calls = new Map();
socket.onmessage = e => { const v = JSON.parse(e.data); if (v.id && calls.has(v.id)) { calls.get(v.id)(v); calls.delete(v.id); } };
const send = (method, params = {}) => new Promise(ok => { calls.set(++id, ok); socket.send(JSON.stringify({id, method, params})); });
async function run(s) {
  const result = await send("Runtime.evaluate", {expression:s, returnByValue:true, awaitPromise:true});
  if (result.result?.exceptionDetails) throw new Error(JSON.stringify(result.result.exceptionDetails));
  return result.result?.result?.value;
}
const wait = async s => {
  for (let i=0; i<120; i++) { if (await run(s)) return; await new Promise(r=>setTimeout(r,100)); }
  throw new Error("Timed out: " + s);
};
const sleep = ms => new Promise(r => setTimeout(r,ms));
const has = (selector, value) => `document.querySelector(${JSON.stringify(selector)})?.textContent.includes(${JSON.stringify(value)})`;
const btn = (selector, value) => `[...document.querySelectorAll(${JSON.stringify(selector)})].find(b=>!b.disabled&&b.textContent.includes(${JSON.stringify(value)}))`;
const click = async (selector, value) => {
  await wait(`!!(${btn(selector,value)})`);
  await run(`${btn(selector,value)}.click()`);
};
const dock = val => click(".v4-dock button", val);
const choose = val => click(".v4-panel-area button", val);
const auto = "JSON.parse(localStorage.getItem('whp-v4-save:autosave'))";
const menu = "!!document.querySelector('.v4-menu-grid')";
let oldSave;
try {
  await send("Page.enable");
  await send("Page.navigate",{url:base+"/"});
  await wait(menu);
  await click(".v4-menu-grid button","开始新旅程");
  await click(".v4-actions button","进入纽约");
  for (const label of ["继续 · 认识第一位角色","继续 · 前往 DUMBO","进入书店并打招呼","主动靠近，并把自己的立场说清楚","进入游戏主界面"]) await click(".v4-intro-body button",label);
  await wait(`${auto}?.data.intro.completed`);
  await dock("手机");
  await wait("!!document.querySelector('.v4-phone-thread .v4-choices button')");
  await run("document.querySelector('.v4-phone-thread .v4-choices button').click()");
  await wait("document.querySelectorAll('.v4-phone-thread p').length >= 3");
  await dock("人物互动");
  await choose("发出邀请");
  await choose("问他愿不愿意留下");
  await choose("如果他愿意，就先听他说");
  await wait(`${auto}?.data.rel.leads.davis.dates===1`);
  await dock("商店");
  await choose("购买轻便旅行外套");
  await choose("装备到档案");
  await choose("购买城市明信片");
  await run("(()=>{const select=document.querySelector('.v4-panel-area select'); select.value='davis'; select.dispatchEvent(new Event('change',{bubbles:true}));})()");
  await choose("送出城市明信片");
  await wait(has(".v4-panel-area","已赠给"));
  await wait(`${auto}?.data.unlock.completedSides.some(x=>x.includes("market_gift"))`);
  oldSave=await run(auto);
  // Market and phone survive a real browser reload, using natural actions above.
  await send("Page.reload",{ignoreCache:true});
  await wait(menu);
  await click(".v4-menu-grid button","继续游戏");
  await dock("手机");
  await wait("document.querySelectorAll('.v4-phone-thread p').length >= 3 && !document.querySelector('.v4-phone-thread .v4-choices button')");
  await dock("商店");
  await wait(has(".v4-panel-area","已赠给"));
  assert.equal(await run(`${auto}.updatedAt`),oldSave.updatedAt);
  console.log("PASS naturally created Day 1: chat, two-step date, purchase/equip, gift, reload and unchanged timestamp");

  // Test later entry points with an explicitly seeded fixture, not a claimed full browser playthrough.
  const fixture=structuredClone(oldSave);
  fixture.data.unlock.currentDay=20; fixture.data.free.day=20;
  fixture.data.unlock.stamps=["T1","T2","T3","T4","T5","T6"];
  await run(`localStorage.setItem("whp-v4-save:autosave",${JSON.stringify(JSON.stringify(fixture))})`);
  await send("Page.reload",{ignoreCache:true});
  await wait(menu); await click(".v4-menu-grid button","继续游戏");
  await dock("地图"); await choose("温哥华");
  await wait(`${auto}.data.free.cityId==="vancouver"`);
  await dock("人物互动");
  await wait(has(".v4-panel-area","温哥华"));
  const clicked = await run(`(()=>{const h=[...document.querySelectorAll('.v4-panel-area h3')].find(x=>x.textContent==="可进入场所");const b=h?.nextElementSibling.querySelector("button:not(:disabled)");if(!b)return false;b.click();return true;})()`);
  assert.equal(clicked,true);
  await wait(`String(${auto}.data.free.venueId).startsWith("vancouver_venue_")`);
  await dock("剧情 · 对话");
  await choose("推进到下一天"); await choose("不选择任何人"); await choose("推进到下一天");
  await choose("继续自己的旅程");
  await wait(`${auto}.data.unlock.completedMain.includes("nine_day22_route")`);
  await send("Page.reload",{ignoreCache:true});
  await wait(menu); await click(".v4-menu-grid button","继续游戏");
  await choose("诚实记录此刻的选择");
  await wait(`${auto}.data.unlock.completedMain.includes("v4_late_completed_22")`);
  console.log("PASS seeded Day 20: Vancouver travel/venue, Day 21 solo lock, Day 22 route scene survives reload");
} finally { await sleep(80); socket.close(); }
