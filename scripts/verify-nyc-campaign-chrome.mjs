/**
 * Browser milestones for the standalone NYC development build.
 * Usage: CHROMIUM=/path/chromium node scripts/verify-nyc-campaign-chrome.mjs PUBLIC_ASSET_ROOT BUILD_DIR desktop day4
 * Milestones: day4, day21-davis, day21-solo, day27-confirm, day27-defer, day27-solo,
 * day30-commit, day30-part, day30-self. Each starts a clean browser profile.
 * Prior days are seeded through the campaign API; Day 4 investigations require
 * physical browser movement. Late milestones pre-seed only their investigations
 * to isolate user-facing choices, stamp and resume behavior. Never uses a live save.
 * For day4, WHP_TEST_PREVIOUS_BUILD=/path/to/Day1-3-preview swaps real builds
 * on the same origin before the Day 4 checks.
 * Set WHP_TEST_NO_SANDBOX=1 inside an isolated container only.
 */
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";


const repo = dirname(dirname(fileURLToPath(import.meta.url)));
async function fixtureFor(plan) {
  const out = await mkdtemp(join(tmpdir(),"whp-qa-fixture-"));
  try {
    const outfile=join(out,"fixture.mjs");
    await build({
      absWorkingDir:repo, bundle:true, platform:"node",format:"esm",outfile,
      stdin:{resolveDir:repo, contents:`
        import { GameStateStore } from "./client/src/game/GameState";
        import { defaultAvatar } from "./client/src/game/AvatarDescriptor";
        import { CampaignProgress } from "./client/src/game/CampaignProgress";
        import { getCampaignChoice, getCampaignDay } from "./client/src/game/CampaignScript";
        import { nycPreviewPoints } from "./client/src/game/NYCPreviewProgress";

        export function create({day,branch,seedCurrent}) {
          const d1 = new GameStateStore({persist:false});
          d1.setPlayer("纽约回归旅人",{...defaultAvatar(),hairId:"side_part"});
          d1.receivePassport(); d1.activateGlobe();d1.completeArrival();
          d1.setStage("times_square"); if(!d1.meetDavis()) throw Error("fixture Davis");
          d1.setStage("hotel_lobby"); if(!d1.checkIn()||!d1.enterHotelRoom()) throw Error("fixture lobby");
          d1.setStage("hotel_room"); if(!d1.settleRoom()||!d1.completeDayOne()) throw Error("fixture Day1");
          const p = new CampaignProgress(null);
          if(!p.advanceDay().ok) throw Error("fixture initial advance");
          for(let d=2;d<=day;d++) {
            if(d===day&&!seedCurrent) break;
            const points=nycPreviewPoints(d);
            for(const point of points) if(!p.investigatePreview(typeof point==="string"?point:point.id).ok) throw Error("fixture clue Day "+d);
            if(d===day) break;
            for(const choiceId of getCampaignDay(d).choiceIds) {
              let option=getCampaignChoice(choiceId).options[0].id;
              if(branch==="self"&&choiceId==="day21_lock") option="day21_solo";
              if(branch==="self"&&choiceId==="day25_plan") option="day25_independent";
              if(branch!=="commit"&&choiceId==="day27_exclusivity") option=branch==="self" ? "day27_decline" : "day27_defer";
              if(!p.recordPreviewChoice(choiceId,option).ok) throw Error("fixture choice "+choiceId);
            }
            if(!p.finishPreviewDay().ok) throw Error("fixture finish Day "+d);
          }
          return {day1:d1.snapshot,campaign:p.state};
        }
      `},
    });
    return (await import(pathToFileURL(outfile).href)).create(plan);
  } finally { await rm(out,{recursive:true,force:true}); }
}

const dir=resolve(process.argv[2]); const dist=resolve(process.argv[3]||dir);
const previous=process.env.WHP_TEST_PREVIOUS_BUILD && resolve(process.env.WHP_TEST_PREVIOUS_BUILD);
let servingAssets=previous||dir, servingBuild=previous||dist;
if (previous) await access(join(previous,"index.html"));
const viewport=process.argv[4]==="mobile" ? "mobile" : "desktop";
await access(join(dist, "index.html"));
const mime = new Map([[".html","text/html"],[".js","text/javascript"],[".css","text/css"],[".svg","image/svg+xml"],[".json","application/json"],[".mp4","video/mp4"],[".png","image/png"],[".glb","model/gltf-binary"]]);
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    const base = pathname.startsWith("/assets/") ? servingAssets : servingBuild;
    const file = resolve(base, pathname === "/" ? "./index.html" : "." + pathname);
    if (!file.startsWith(base + sep)) { res.writeHead(403).end(); return; }
    const body = await readFile(file);
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range||"");
    if (range) {
      const start=Number(range[1]), end=range[2] ? Math.min(Number(range[2]),body.length-1) : body.length-1;
      if (start>end) {res.writeHead(416,{"Content-Range":"bytes */"+body.length}).end();return;}
      res.writeHead(206,{"Content-Type":mime.get(extname(file))??"application/octet-stream","Content-Range":`bytes ${start}-${end}/${body.length}`,"Content-Length":end-start+1}).end(req.method==="HEAD" ? undefined : body.subarray(start,end+1)); return;
    }
    res.writeHead(200, {"Content-Type": mime.get(extname(file)) ?? "application/octet-stream", "Cache-Control":"no-store","Content-Length":body.length}).end(req.method==="HEAD" ? undefined : body);
  } catch { res.writeHead(404).end(); }
});
server.listen(0,"127.0.0.1"); await once(server,"listening");
const url="http://127.0.0.1:"+server.address().port+"/";
const profile=await mkdtemp(join(tmpdir(),"whp-nyc-chrome-"));
const browser=spawn(process.env.CHROMIUM||"chromium",[
  "--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage","--no-first-run",
  "--remote-debugging-port=0","--remote-debugging-address=127.0.0.1","--user-data-dir="+profile,
  ...(process.env.WHP_TEST_NO_SANDBOX==="1"?["--no-sandbox"]:[]),"about:blank",
],{stdio:"ignore"});
const browserClosed=new Promise(resolve=>{browser.once("close",resolve);browser.once("error",resolve);});
let ws;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const verified=[];
const seen = {errors:[], net:[]};
try {
  let port;
  for (let i=0; i<100&&!port; i++) {
    try { port = (await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0]; }
    catch { await pause(100); }
  }
  assert.ok(port,"isolated Chromium startup failed");
  const targets = await (await fetch("http://127.0.0.1:"+port+"/json/list")).json();
  const page = targets.find(t=>t.type==="page"&&t.url==="about:blank");
  assert.ok(page,"fresh Chromium target unavailable");
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  let seq=0;
  const pending = new Map();
  const jsErrors = seen.errors;
  ws.onmessage = e => {
    const m=JSON.parse(e.data);
    if (m.method === "Runtime.exceptionThrown") jsErrors.push(m.params.exceptionDetails);
    const p=pending.get(m.id);
    if (p) { pending.delete(m.id); clearTimeout(p.timer); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
  };
  const send = (method, params={}) => new Promise((resolve,reject)=>{
    const id=++seq;
    const timer=setTimeout(()=>{pending.delete(id);reject(new Error("CDP timeout: "+method));},10000);
    pending.set(id,{resolve,reject,timer});
    ws.send(JSON.stringify({id,method,params}));
  });
  const run = async expression => {
    const result=await send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };

  ws.addEventListener("message",e=>{const m=JSON.parse(e.data);if(m.method==="Network.responseReceived"&&m.params.response.status>=400)seen.net.push({status:m.params.response.status,url:m.params.response.url.replace(url,"/")});});
  await send("Page.enable");await send("Network.enable");await send("Runtime.enable");
  const metrics = (width,height,mobile) => send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile,screenOrientation:{type:width>height?"landscapePrimary":"portraitPrimary",angle:width>height?90:0}});
  if(viewport==="mobile") {
    await metrics(390,844,true);
    await send("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:5});
  } else await metrics(960,540,false);
  await send("Page.navigate",{url: url+(process.env.WHP_NYC_QUERY||"")});
  const visible=(s)=>`(()=>{const e=document.querySelector(${JSON.stringify(s)});return !!e&&!!e.getClientRects().length&&getComputedStyle(e).visibility!=="hidden"})()`;
  const wait=async (expression,label=expression,timeout=12000)=>{
    const t=Date.now();
    do { try{const r=await run(expression);if(r) return r;} catch(e){if(!String(e).includes("context"))throw e;} await pause(80); } while(Date.now()-t<timeout);
    throw new Error(label + " — " + (await run('document.body.innerText')).slice(-700));
  };
  const q=(s)=>JSON.stringify(s);
  const center = s => `(()=>{const e=document.querySelector(${q(s)});if(!e||e.disabled||!e.getClientRects().length)return null;const b=e.getBoundingClientRect();const x=Math.round(b.x+b.width/2),y=Math.round(b.y+b.height/2);return e.contains(document.elementFromPoint(x,y))?{x,y}:null})()`;
  async function click(s){
    await wait(`${visible(s)} && !document.querySelector(${q(s)}).disabled`,s);
    await run(`document.querySelector(${q(s)}).scrollIntoView({block:"nearest",inline:"nearest"});true`);
    const {x,y}=await wait(center(s),"pointer-hit "+s);
    if(viewport==="mobile"){
      await send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
      await pause(120);
      await send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    } else {
      await send("Input.dispatchMouseEvent",{type:"mouseMoved",x,y});
      await send("Input.dispatchMouseEvent",{type:"mousePressed",x,y,button:"left",clickCount:1});
      await send("Input.dispatchMouseEvent",{type:"mouseReleased",x,y,button:"left",clickCount:1});
    }
    await pause(100);
  }
  const save="JSON.parse(localStorage.getItem('whp-day1-save-v2'))";
  const at=(stage)=>wait(`${save}?.stage===${q(stage)}`,stage);
  const resume=async stage=>{
    await send("Page.reload",{ignoreCache:true});
    const ready=await wait(`(${visible(".whp-title [data-continue]")}) ? "title" : ((${visible(".whp-complete")}) || (${visible(".whp-hud")})) ? "in-game" : ""`,"reload enters title or game");
    if(ready==="title") await click(".whp-title [data-continue]");
    await at(stage);
  };
  function check(name){verified.push(name);console.log("PASS "+name);}
  const scenario = process.argv[5] || "day4";
  const plans = {
    day4: {day:4,branch:"commit", seedCurrent:false},
    "day21-davis": {day:21,branch:"commit", seedCurrent:true, choice:["选择 Davis","day21_lock","day21_davis","choose_davis_day21","choose_solo_day21"]},
    "day21-solo": {day:21,branch:"self", seedCurrent:true, choice:["不锁定任何人","day21_lock","day21_solo","choose_solo_day21","choose_davis_day21"]},
    "day27-confirm": {day:27,branch:"commit", seedCurrent:true, choice:["提出并明确确认","day27_exclusivity","day27_confirm","exclusivity_confirmed_day27","exclusivity_declined_day27"]},
    "day27-defer": {day:27,branch:"part", seedCurrent:true, choice:["暂缓","day27_exclusivity","day27_defer","exclusivity_declined_day27","exclusivity_confirmed_day27"]},
    "day27-solo": {day:27,branch:"self", seedCurrent:true, choice:["保留独行，不写入排他关系","day27_exclusivity","day27_decline","exclusivity_declined_day27","exclusivity_confirmed_day27"], forbiddenChoice:"提出并明确确认"},
    "day30-commit": {day:30,branch:"commit", seedCurrent:true, ending:"final_commit"},
    "day30-part": {day:30,branch:"part", seedCurrent:true, ending:"final_part"},
    "day30-self": {day:30,branch:"self", seedCurrent:true, ending:"final_self"},
  };
  const plan = plans[scenario];
  assert.ok(plan, "unknown scenario, choose: " + Object.keys(plans).join(", "));
  const fixture = await fixtureFor(plan);
  const camp="JSON.parse(localStorage.getItem('whp-campaign-v1'))";
  await wait(visible(".whp-title .whp-primary"),"fresh 3D title",18000);
  assert.deepEqual(await run('Object.keys(localStorage).filter(k=>k==="whp-day1-save-v2"||k==="whp-campaign-v1")'),[]);
  if(viewport==="mobile"){
    await wait(visible(".whp-orientation-lock"),"portrait orientation mask");
    await metrics(844,390,true);
    await wait(`!(${visible(".whp-orientation-lock")})`,"landscape dismisses orientation mask");
  }
  await run(`localStorage.setItem("whp-day1-save-v2",${q(JSON.stringify(fixture.day1))});localStorage.setItem("whp-campaign-v1",${q(JSON.stringify(fixture.campaign))});true`);
  await resume("complete");
  if(previous){
    assert.equal(scenario,"day4","upgrade switch fixture must start with a Day3 completion");
    await wait('document.querySelector(".whp-complete")?.textContent.includes("纽约开发试玩至 Day 3")',"previous build reads Day3 end screen");
    assert.equal(await run('!!document.querySelector(".whp-complete [data-nyc-preview]")'),false);
    const before = await run(`({origin:location.origin,day1:${save},campaign:${camp}})`);
    servingAssets=dir; servingBuild=dist;
    await resume("complete");
    assert.deepEqual(await run(`({origin:location.origin,day1:${save},campaign:${camp}})`),before);
    await wait('document.querySelector(".whp-complete [data-nyc-preview]")?.textContent.includes("Day 4")',"updated build now resumes into Day4");
    check("actual Day1–3 build → Day1–30 build at same origin preserves player, clues, consent and three stamps");
  }
  const panel=".nyc-chapter-preview";
  const awaitVenue = day => wait(`document.querySelector(${q(panel)})?.dataset.day===${q(String(day))}`,"venue Day "+day,18000);
  const activeButton = text => `[...document.querySelectorAll(${q(panel+" button")})].find(x=>x.textContent.trim().includes(${q(text)})&&!x.disabled)`;
  const byText=async text=>{
    await wait(`!!(${activeButton(text)})`,"enabled control: "+text);
    await run(`${activeButton(text)}.dataset.qaPick="1";true`);
    await click(panel+' button[data-qa-pick="1"]');
    await run('document.querySelector("[data-qa-pick]")?.removeAttribute("data-qa-pick");true');
  };
  const keyFor={"前方":"ArrowUp","后方":"ArrowDown","左侧":"ArrowLeft","右侧":"ArrowRight"};
  const moveFor={ArrowUp:"0,-1",ArrowDown:"0,1",ArrowLeft:"-1,0",ArrowRight:"1,0"};
  const codes={ArrowUp:38,ArrowDown:40,ArrowLeft:37,ArrowRight:39};
  const nudge=async(key,duration)=>{
    if(viewport==="mobile"){
      const {x,y}=await wait(center(`.nyc-chapter-touch [data-move="${moveFor[key]}"]`),"touch direction "+key);
      await send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
      await pause(duration);
      await send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    } else {
      await send("Input.dispatchKeyEvent",{type:"keyDown",key,code:key,windowsVirtualKeyCode:codes[key]});
      await pause(duration);
      await send("Input.dispatchKeyEvent",{type:"keyUp",key,code:key,windowsVirtualKeyCode:codes[key]});
    }
    await pause(65);
  };
  async function investigate(day, idx) {
    if(idx===2 && await run(`!!(${activeButton("步行去调查点")})`)) {
      await byText("步行去调查点");
      await wait(`!!(${activeButton("调查（E）")})`,"guided walking to Day "+day+" point "+idx,45000);
      assert.equal(await run(`${camp}.previewEvidence[${day}].length`),idx-1,"walking alone must not check off an investigation");
      await byText("调查（E）");
      await wait(`${camp}.previewEvidence[${day}].length===${idx}`,"explicitly record guided point");
      check("guided physical walk reaches Day "+day+" point "+idx+" without auto-completion");
      return;
    }
    let same=0,last="";
    for(let i=0;i<90;i++){
      const state=await run(`({ready:!!(${activeButton("调查（E）")}), hint:document.querySelector(${q(panel+" [aria-live=polite]")})?.textContent})`);
      if(state.ready){
        await byText("调查（E）");
        await wait(`${camp}?.previewEvidence?.[${day}]?.length===${idx}`,"persist point "+day+"/"+idx);
        check("real movement and interaction: Day "+day+" point "+idx);
        return;
      }
      if(state.hint===last) same++; else {same=0;last=state.hint;}
      const dir=/（(前方|后方|左侧|右侧) ·/.exec(state.hint||"")?.[1];
      if(!dir){await pause(150);continue;}
      let k=keyFor[dir];
      if(same>=3 && same%4!==0){
        const sideways=k==="ArrowUp"||k==="ArrowDown";
        k=sideways ? (same%8<4?"ArrowRight":"ArrowLeft") : (same%8<4?"ArrowUp":"ArrowDown");
      }
      await nudge(k,same>2?660:480);
    }
    throw new Error("could not approach investigation: Day "+day+" #"+idx+"; "+last);
  }
  await click(".whp-complete [data-nyc-preview]");
  await awaitVenue(plan.day);
  assert.equal(await run(`${camp}.currentDay`),plan.day);
  const count=await run(`document.querySelectorAll(${q(panel+" li")}).length`);
  assert.ok(count>0);
  if(!plan.seedCurrent){
    assert.equal(await run(`!!(${activeButton("盖章并完成本日")})`),false);
    for(let i=1;i<=count;i++){
      await investigate(plan.day,i);
      if(i===1){
        await resume("complete");
        await click(".whp-complete [data-nyc-preview]");
        await awaitVenue(plan.day);
        assert.equal(await run(`${camp}.previewEvidence[${plan.day}].length`),1);
        check("Day 4 investigation survives same-origin reload");
      }
    }
  } else {
    assert.equal(await run(`${camp}.previewEvidence[${plan.day}].length`),count);
  }
  if(plan.choice){
    const [label,choice,option,required,forbidden]=plan.choice;
    assert.equal(await run(`!!(${activeButton("盖章并完成本日")})`),false);
    if (plan.forbiddenChoice) assert.equal(await run(`!!(${activeButton(plan.forbiddenChoice)})`),false);
    await byText(label);
    await wait(`${camp}.choices[${q(choice)}]===${q(option)}`,"selected branch stored");
    assert.equal(await run(`${camp}.flags.includes(${q(required)})`),true);
    assert.equal(await run(`${camp}.flags.includes(${q(forbidden)})`),false);
    await resume("complete");
    await click(".whp-complete [data-nyc-preview]"); await awaitVenue(plan.day);
    assert.equal(await run(`!!(${activeButton(label)})`),false,"an already recorded branch must not be re-selectable");
    assert.equal(await run(`${camp}.choices[${q(choice)}]`),option);
    check("branch choice and flags survive reload and cannot be re-selected: "+option);
  }
  await byText("盖章并完成本日");
  await wait(`${camp}.completedDays.includes(${plan.day})&&${camp}.stamps.includes("nyc_day${plan.day}_stamp")`,"persist Day "+plan.day+" stamp");
  if(plan.ending){
    assert.equal(await run(`${camp}.endingId`),plan.ending);
    assert.equal(await run(`${camp}.stamps.length`),30);
    await resume("complete");
    assert.equal(await run(`!!document.querySelector(".whp-complete [data-nyc-preview]")`),false);
    assert.equal(await run(`${camp}.endingId`),plan.ending);
    const endingTitle={final_commit:"同行",final_part:"告别",final_self:"独行"}[plan.ending];
    assert.ok((await run('document.querySelector(".whp-complete h1")?.textContent')).startsWith(endingTitle));
    assert.ok((await run('document.querySelector(".whp-complete")?.textContent')).includes("30 / 30 枚印章"));
    await click(".whp-complete details summary");
    assert.equal(await run('document.querySelectorAll(".whp-complete details[open] li").length'),30);
    check("real Day 30 ending, 30/30 displayed passport stamps and 30 history entries persisted: "+plan.ending);
  } else {
    await awaitVenue(plan.day+1);
    check("UI unlocks Day "+(plan.day+1)+" only after the persisted stamp");
  }
  assert.deepEqual(jsErrors,[]);
} finally {
  console.log(JSON.stringify({viewport,verified,...seen},null,2));
  ws?.close();browser.kill("SIGTERM");await browserClosed;server.close();
  await rm(profile,{recursive:true,force:true,maxRetries:3});
}

