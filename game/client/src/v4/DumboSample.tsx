import { useCallback, useEffect, useRef, useState } from "react";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/loaders/glTF";
import type { GameData } from "./SaveSystem";
import { firstDayScene } from "./Onboarding";
import { applyDayChoice } from "../v3/systems/DayScene";
import { advanceTime, enterVenue, syncUnlock, talkToNpc } from "../v3/systems/FreeRoam";
import { recordEarlyRelationship } from "./StoryFlow";

/**
 * DUMBO 独立书店 3D 样片（第一批）
 * 街道出生 → 进店 → 绕书架 → Davis 对话 → Day1 M 真实选择盖章 → 保存/刷新。
 * 状态全部走真实引擎：enterVenue("dumbo_bookstore") / talkToNpc("davis_encounter")
 * / applyDayChoice(nine_day1_davis_m)。人物为开发样模（非正式蒙皮）。
 */
type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
type Phase = "street" | "inside" | "dialogue" | "choice" | "done";
const DAVIS_POS = { x: 2.6, z: 7.6 };
const DOOR = { x: 0, z: 2.2 };

export default function DumboSample({ data, onData, onBack, onSaveManual }: {
  data: GameData; onData: (d: GameData) => void; onBack: () => void; onSaveManual: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dataRef = useRef(data); dataRef.current = data;
  const [phase, setPhase] = useState<Phase>("street");
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const [prompt, setPrompt] = useState("");
  const [dialogue, setDialogue] = useState<string[]>([]);
  const [note, setNote] = useState("从街道走向书店门口");
  const [fps, setFps] = useState(0);
  const [vol, setVol] = useState({ env: 0.8, sfx: 0.9, music: 0.5, voice: 0.9 });
  const volRef = useRef(vol); volRef.current = vol;
  const actRef = useRef<() => void>(() => {});
  const joyRef = useRef({ x: 0, y: 0, active: false });
  const sceneApi = useRef<{ pos: () => { x: number; z: number }; inside: () => boolean } | null>(null);
  const audioRef = useRef<{ ctx: AudioContext; gains: Record<string, GainNode>; started: boolean } | null>(null);
  const alreadyDone = data.unlock.completedMain?.includes("nine_day1_davis_m") ?? false;

  const ensureAudio = useCallback(() => {
    if (audioRef.current?.started) return;
    try {
      const ctx = audioRef.current?.ctx ?? new AudioContext();
      const gains: Record<string, GainNode> = {};
      for (const k of ["env", "sfx", "music", "voice"]) { gains[k] = ctx.createGain(); gains[k].connect(ctx.destination); }
      audioRef.current = { ctx, gains, started: true };
      const loop = async (url: string, gain: GainNode, vol0: number) => {
        const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const g = ctx.createGain(); g.gain.value = vol0; src.connect(g); g.connect(gain); src.start();
        return g;
      };
      void (async () => {
        const street = await loop("assets/dumbo/street.ogg", gains.env, 0.9);
        const indoor = await loop("assets/dumbo/indoor.ogg", gains.env, 0.0);
        const music = await loop("assets/dumbo/motif.ogg", gains.music, 0.35);
        (audioRef.current as unknown as { mix: unknown }).mix = { street, indoor, music };
      })();
    } catch { /* 音频不可用时静默 */ }
  }, []);

  const playSfx = useCallback(async (name: string) => {
    const a = audioRef.current; if (!a?.started) return;
    try {
      const buf = await a.ctx.decodeAudioData(await (await fetch(`assets/dumbo/${name}.ogg`)).arrayBuffer());
      const src = a.ctx.createBufferSource(); src.buffer = buf; src.connect(a.gains.sfx); src.start();
    } catch { /* ignore */ }
  }, []);

  const synth = useCallback((kind: "door" | "stamp" | "page") => {
    const a = audioRef.current; if (!a?.started) return;
    const { ctx } = a; const t = ctx.currentTime;
    const osc = ctx.createOscillator(); const g = ctx.createGain();
    osc.connect(g); g.connect(a.gains.sfx);
    if (kind === "stamp") { osc.frequency.setValueAtTime(140, t); osc.frequency.exponentialRampToValueAtTime(55, t + 0.18); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.01, t + 0.3); osc.start(t); osc.stop(t + 0.32); }
    else if (kind === "door") { osc.type = "triangle"; osc.frequency.setValueAtTime(320, t); osc.frequency.linearRampToValueAtTime(210, t + 0.35); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.01, t + 0.4); osc.start(t); osc.stop(t + 0.42); }
    else { osc.type = "sawtooth"; osc.frequency.setValueAtTime(900, t); osc.frequency.linearRampToValueAtTime(1400, t + 0.12); g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.01, t + 0.16); osc.start(t); osc.stop(t + 0.18); }
  }, []);

  useEffect(() => { // 音量实时生效
    const a = audioRef.current; if (!a) return;
    for (const k of ["env", "sfx", "music", "voice"] as const) if (a.gains[k]) a.gains[k].gain.value = vol[k];
  }, [vol]);

  const doEnter = useCallback(() => {
    ensureAudio(); synth("door");
    let d = dataRef.current;
    if (d.free.venueId !== "dumbo_bookstore") {
      let free = d.free; let unlock = d.unlock;
      let guard = 0;
      while (!["afternoon", "evening"].includes(free.timeOfDay) && guard++ < 4) { free = advanceTime(free).state; }
      const v = enterVenue(free, "dumbo_bookstore");
      if (v.ok) { free = v.state; if (v.unlockDelta) unlock = syncUnlock(unlock, v.unlockDelta); }
      d = { ...d, free, unlock, intro: { ...d.intro, step: Math.max(d.intro.step, 2), metLeadId: "davis" } };
      onData(d);
    }
    setPhase("inside"); setNote("绕过书架，找到靠窗的 Davis");
  }, [ensureAudio, onData, synth]);

  const doTalk = useCallback(() => {
    ensureAudio(); synth("page");
    let d = dataRef.current;
    const n = talkToNpc(d.free, "davis_encounter");
    if (n.ok) {
      const unlock = n.unlockDelta ? syncUnlock(d.unlock, n.unlockDelta) : d.unlock;
      d = { ...d, free: n.state, unlock };
      onData(d);
    }
    const scene = firstDayScene();
    setDialogue([n.message, `${scene.speaker} · ${scene.location} · ${scene.period}`, scene.text]);
    setPhase(alreadyDone ? "done" : "choice");
    if (alreadyDone) setNote("Day 1 M 事件已完成，印章已在护照里，不会重复盖章");
  }, [alreadyDone, ensureAudio, onData, synth]);

  const doChoice = useCallback((i: number) => {
    const d = dataRef.current; const scene = firstDayScene();
    const r = applyDayChoice(scene, i, d.unlock, d.free);
    if (!r.ok) { setNote(r.message); setPhase("done"); return; }
    const unlock = syncUnlock(r.unlock, { stamps: [...r.freeRoam.stamps], affinity: { ...r.freeRoam.affinity } });
    const stamp = r.freeRoam.stamps[r.freeRoam.stamps.length - 1] ?? null;
    onData({ ...d, free: r.freeRoam, unlock, rel: recordEarlyRelationship(d.rel, scene, i),
      intro: { ...d.intro, step: Math.max(d.intro.step, 4), firstChoice: r.message, firstStamp: d.intro.firstStamp ?? stamp } });
    if (stamp && i < 2) synth("stamp"); else void playSfx("confirm");
    setDialogue((prev) => [...prev, ...r.effectLines, r.message]);
    setPhase("done");
    setNote(stamp && i < 2 ? `护照落章「${stamp}」。点「保存到存档1」或直接刷新页面，用继续游戏验证。` : "按原规则保持距离不盖 M 印章。可以走出书店，或保存后刷新继续。");
  }, [onData, playSfx, synth]);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: true });
    const scene = new Scene(engine);
    scene.useRightHandedSystem = true;
    scene.clearColor = Color4.FromHexString("#bfd4e6ff");
    const camera = new FreeCamera("cam", new Vector3(0, 3.2, -7), scene);
    camera.maxZ = 120; camera.minZ = 0.1;

    const hemi = new HemisphericLight("hemi", new Vector3(0.2, 1, -0.3), scene); hemi.intensity = 0.95;
    const sun = new DirectionalLight("sun", new Vector3(-0.4, -1, 0.35), scene); sun.intensity = 1.1; sun.position = new Vector3(6, 12, -6);
    const warm = new PointLight("shopWarm", new Vector3(0, 3.1, 6.5), scene); warm.diffuse = Color3.FromHexString("#ffd9a0"); warm.intensity = 1.4; warm.range = 12;

    const root = new TransformNode("DUMBO_bookstore_sample", scene);
    const walkable = new TransformNode("WALKABLE", scene); walkable.parent = root;
    const collisionRoot = new TransformNode("COLLISION_ROOT", scene); collisionRoot.parent = root;
    const spawn = new TransformNode("PLAYER_SPAWN", scene); spawn.position.set(0, 0, -4.2); spawn.parent = root;
    const anchors = new TransformNode("INTERACTION_ANCHOR", scene); anchors.parent = root;
    const doorAnchor = new TransformNode("INTERACTION_ANCHOR_dumbo_bookstore_door", scene);
    doorAnchor.position.set(DOOR.x, 0, DOOR.z); doorAnchor.parent = anchors;
    const davisAnchor = new TransformNode("INTERACTION_ANCHOR_davis_encounter", scene);
    davisAnchor.position.set(DAVIS_POS.x, 0, DAVIS_POS.z); davisAnchor.parent = anchors;

    const colliders: Box[] = [];
    const occluders: Mesh[] = [];
    const tex = (name: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
      const t = new DynamicTexture(name, { width: w, height: h }, scene, false);
      const c = t.getContext() as unknown as CanvasRenderingContext2D; draw(c); t.update(); return t;
    };
    const brickTex = tex("brick", 512, 512, (c) => { c.fillStyle = "#8a4a3c"; c.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { c.fillStyle = `hsl(${12 + Math.random() * 10},42%,${30 + Math.random() * 12}%)`;
        c.fillRect(x * 64 + (y % 2) * 32 - 32, y * 32 + 2, 60, 28); } });
    const woodTex = tex("wood", 512, 512, (c) => { c.fillStyle = "#9a6b42"; c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 8; i++) { c.fillStyle = `hsl(28,38%,${30 + Math.random() * 10}%)`; c.fillRect(0, i * 64, 512, 60);
        c.strokeStyle = "rgba(60,35,15,.5)"; for (let j = 0; j < 6; j++) { c.beginPath(); c.moveTo(0, i * 64 + 8 + j * 10); c.bezierCurveTo(170, i * 64 + 4 + j * 10, 340, i * 64 + 14 + j * 10, 512, i * 64 + 8 + j * 10); c.stroke(); } } });
    const stoneTex = tex("stone", 512, 512, (c) => { c.fillStyle = "#7d7f85"; c.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = `hsl(220,5%,${46 + Math.random() * 10}%)`; c.fillRect(x * 128 + 3, y * 128 + 3, 122, 122); } });
    const booksTex = tex("books", 512, 256, (c) => { c.fillStyle = "#5a4030"; c.fillRect(0, 0, 512, 256);
      let x = 4; while (x < 500) { const w = 12 + Math.random() * 22; c.fillStyle = `hsl(${Math.random() * 360},45%,${32 + Math.random() * 30}%)`;
        c.fillRect(x, 18 + Math.random() * 14, w, 210); c.fillStyle = "rgba(255,240,210,.75)"; c.fillRect(x + 2, 44, w - 4, 5); x += w + 3; } });
    const signTex = tex("sign", 1024, 192, (c) => { c.fillStyle = "#2e3d33"; c.fillRect(0, 0, 1024, 192);
      c.fillStyle = "#f3e5c3"; c.font = "bold 84px serif"; c.textAlign = "center"; c.fillText("DUMBO 独立书店", 512, 118);
      c.font = "36px serif"; c.fillText("INDEPENDENT BOOKSTORE", 512, 166); });

    const mat = (name: string, hex: string, t?: DynamicTexture) => {
      const m = new StandardMaterial(name, scene); m.diffuseColor = Color3.FromHexString(hex);
      if (t) m.diffuseTexture = t; m.specularColor = new Color3(0.05, 0.05, 0.05); return m;
    };
    const box = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, m: StandardMaterial, collide = false, occlude = false) => {
      const o = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
      o.position.set(x, y + h / 2, z); o.material = m; o.parent = root; o.isPickable = false;
      if (collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
      if (occlude) occluders.push(o);
      return o;
    };
    const mBrick = mat("brick", "#ffffff", brickTex), mWood = mat("wood", "#ffffff", woodTex),
      mStone = mat("stone", "#ffffff", stoneTex), mBooks = mat("books", "#ffffff", booksTex),
      mSign = mat("sign", "#ffffff", signTex), mGlass = mat("glass", "#9fc4d8"),
      mDark = mat("dark", "#3a3f4a"), mCream = mat("cream", "#efe3cc"), mGreen = mat("green", "#4d6b57");
    mGlass.alpha = 0.35;

    // 街道（石地）+ 书店室内（木地板），门口 z=2.2，室内 z 2.2..10
    box("street_stone", 0, -0.12, -2.4, 16, 0.12, 9.6, mStone);
    box("shop_wood_floor", 0, -0.1, 6.1, 11, 0.1, 7.8, mWood);
    box("road", 0, -0.13, -8.6, 30, 0.1, 3.2, mDark);
    // 店面墙（砖）留门洞 x -0.7..0.7，高 2.4
    box("facade_left", -3.35, 0, 2.2, 5.3, 4.2, 0.35, mBrick, true, true);
    box("facade_right", 3.35, 0, 2.2, 5.3, 4.2, 0.35, mBrick, true, true);
    box("facade_top", 0, 2.4, 2.2, 1.4, 1.8, 0.35, mBrick, false, true);
    box("sign_board", 0, 3.1, 1.95, 4.6, 0.85, 0.12, mSign);
    box("window_left", -3.3, 0.7, 2.0, 3.4, 1.9, 0.08, mGlass);
    box("window_right", 3.3, 0.7, 2.0, 3.4, 1.9, 0.08, mGlass);
    // 室内墙
    box("wall_back", 0, 0, 10, 11, 4.2, 0.35, mCream, true, true);
    box("wall_left", -5.5, 0, 6.1, 0.35, 4.2, 7.8, mCream, true, true);
    box("wall_right", 5.5, 0, 6.1, 0.35, 4.2, 7.8, mCream, true, true);
    box("ceiling", 0, 4.2, 6.1, 11, 0.2, 7.8, mCream, false, true);
    // 书架三排（留通道）
    const shelf = (x: number, z: number, len: number, rot = false) => {
      const w = rot ? 0.55 : len, d = rot ? len : 0.55;
      box(`shelf_${x}_${z}`, x, 0, z, w, 2.1, d, mBooks, true, true);
      box(`shelf_top_${x}_${z}`, x, 2.1, z, w + 0.08, 0.08, d + 0.08, mWood);
    };
    shelf(-2.6, 4.6, 4.4); shelf(2.8, 4.6, 3.6); shelf(-2.6, 7.0, 4.4); shelf(4.6, 7.6, 3.4, true);
    // 收银台、靠窗桌、旧木桌
    box("counter", -4.2, 0, 3.4, 2.2, 1.05, 0.8, mWood, true);
    box("window_table", 2.6, 0.72, 8.6, 2.4, 0.08, 1.0, mWood, true);
    box("old_table", 0.4, 0.72, 8.8, 2.6, 0.08, 1.1, mWood, true);
    for (let i = 0; i < 7; i++) box(`table_book_${i}`, -0.6 + i * 0.34, 0.8, 8.8, 0.24, 0.16 + (i % 3) * 0.05, 0.5, mat(`tb${i}`, ["#a34a4a", "#4a6b8a", "#c9a24b", "#5d7a52"][i % 4]));
    // 街道布景：桥墩、路灯、行道树、邻楼
    box("bridge_pier_l", -7.5, 0, -5.5, 1.6, 9, 1.6, mDark, true);
    box("bridge_pier_r", 7.5, 0, -5.5, 1.6, 9, 1.6, mDark, true);
    box("bridge_deck", 0, 8.6, -5.5, 22, 0.8, 2.6, mDark);
    for (const x of [-4.5, 4.5]) { box(`lamp_${x}`, x, 0, -1.2, 0.14, 3.4, 0.14, mDark, true);
      const bulb = MeshBuilder.CreateSphere(`bulb_${x}`, { diameter: 0.34 }, scene);
      bulb.position.set(x, 3.55, -1.2); bulb.material = mat(`bulbM${x}`, "#ffe6b0"); bulb.parent = root; }
    for (const x of [-6, 6]) { box(`tree_trunk_${x}`, x, 0, 0.6, 0.3, 2.2, 0.3, mWood, true);
      const crown = MeshBuilder.CreateSphere(`tree_crown_${x}`, { diameter: 2.2, segments: 8 }, scene);
      crown.position.set(x, 3.1, 0.6); crown.material = mGreen; crown.parent = root; }
    box("neighbor_l", -9.5, 0, 2.2, 5, 7, 0.4, mBrick, true);
    box("neighbor_r", 9.5, 0, 2.2, 5, 6, 0.4, mBrick, true);

    // 人物：玩家草模 GLB + Davis 九人候选样模 GLB（均非正式蒙皮）
    const playerRoot = new TransformNode("PLAYER", scene); playerRoot.position.set(0, 0, -4.2);
    const davisRoot = new TransformNode("DAVIS", scene); davisRoot.position.set(DAVIS_POS.x, 0, DAVIS_POS.z); davisRoot.rotation.y = Math.PI;
    let playerAnims: Record<string, { play: (l: boolean) => void; stop: () => void; speedRatio: number }> = {};
    let curAnim = "";
    const setAnim = (name: string, speed = 1) => {
      if (curAnim === name && playerAnims[name]) { playerAnims[name].speedRatio = speed; return; }
      for (const [k, a] of Object.entries(playerAnims)) if (k !== name) a.stop();
      if (playerAnims[name]) { playerAnims[name].speedRatio = speed; playerAnims[name].play(true); curAnim = name; }
    };
    void (async () => {
      try {
        const p = await SceneLoader.ImportMeshAsync("", "assets/dumbo/", "player.glb", scene);
        const pr = p.meshes[0]; pr.parent = playerRoot;
        for (const g of p.animationGroups) playerAnims[g.name] = g as never;
        setAnim("Idle");
      } catch { const b = box("player_fallback", 0, 0, 0, 0.5, 1.75, 0.35, mGreen); b.parent = playerRoot; }
      try {
        const d = await SceneLoader.ImportMeshAsync("", "assets/dev/nine-character-candidates/", "davis.glb", scene);
        const dr = d.meshes[0]; dr.parent = davisRoot;
        for (const g of d.animationGroups) g.play(true);
      } catch { const b = box("davis_fallback", 0, 0, 0, 0.55, 1.86, 0.38, mat("davisFb", "#7a3040")); b.parent = davisRoot; }
    })();

    // 控制
    const keys = new Set<string>();
    let yaw = 0, pitch = 0.38, camDist = 6.2;
    let vel = { x: 0, z: 0 }; let heading = 0; let stepAcc = 0; let stepSide = false;
    const clearInput = () => { keys.clear(); joyRef.current = { x: 0, y: 0, active: false }; };
    const onKey = (down: boolean) => (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (down) { keys.add(k); ensureAudio(); if (k === "e") actRef.current(); if (k === "escape") { setDialogue([]); if (phaseRef.current === "choice" || phaseRef.current === "done") setPhase("inside"); } }
      else keys.delete(k);
    };
    const kd = onKey(true), ku = onKey(false);
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    window.addEventListener("blur", clearInput);
    document.addEventListener("visibilitychange", clearInput);
    let drag: { id: number; x: number; y: number } | null = null;
    canvas.addEventListener("pointerdown", (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; ensureAudio(); });
    canvas.addEventListener("pointermove", (e) => { if (!drag || drag.id !== e.pointerId) return;
      yaw -= (e.clientX - drag.x) * 0.005; pitch = Math.min(1.1, Math.max(0.05, pitch + (e.clientY - drag.y) * 0.004));
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    const endDrag = () => { drag = null; };
    canvas.addEventListener("pointerup", endDrag); canvas.addEventListener("pointercancel", endDrag);

    const collide = (x: number, z: number) => {
      const r = 0.32;
      x = Math.min(7.6, Math.max(-7.6, x)); z = Math.min(9.55, Math.max(-6.9, z));
      for (const c of colliders) {
        if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) {
          const pushL = x - (c.minX - r), pushR = (c.maxX + r) - x, pushB = z - (c.minZ - r), pushF = (c.maxZ + r) - z;
          const m = Math.min(pushL, pushR, pushB, pushF);
          if (m === pushL) x = c.minX - r; else if (m === pushR) x = c.maxX + r;
          else if (m === pushB) z = c.minZ - r; else z = c.maxZ + r;
        }
      }
      return { x, z };
    };

    sceneApi.current = { pos: () => ({ x: playerRoot.position.x, z: playerRoot.position.z }),
      inside: () => playerRoot.position.z > 2.4 };
    (window as unknown as { __dumbo: unknown }).__dumbo = {
      pos: () => ({ x: playerRoot.position.x, z: playerRoot.position.z }),
      teleport: (x: number, z: number) => { const p = collide(x, z); playerRoot.position.x = p.x; playerRoot.position.z = p.z; },
      phase: () => phaseRef.current,
    };

    let lastPrompt = "";
    engine.runRenderLoop(() => {
      const dt = Math.min(0.12, engine.getDeltaTime() / 1000);
      const locked = phaseRef.current === "choice" || phaseRef.current === "dialogue";
      let ix = 0, iz = 0;
      if (!locked) {
        if (keys.has("w") || keys.has("arrowup")) iz += 1;
        if (keys.has("s") || keys.has("arrowdown")) iz -= 1;
        if (keys.has("a") || keys.has("arrowleft")) ix -= 1;
        if (keys.has("d") || keys.has("arrowright")) ix += 1;
        if (joyRef.current.active) { ix += joyRef.current.x; iz += -joyRef.current.y; }
      }
      const len = Math.hypot(ix, iz); if (len > 1) { ix /= len; iz /= len; }
      const run = keys.has("shift");
      const speed = run ? 4.6 : 2.3;
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      const wx = (ix * cos - iz * sin) * speed, wz = (iz * cos + ix * sin) * speed;
      const accel = len > 0.05 ? 10 : 14;
      vel.x += (wx - vel.x) * Math.min(1, accel * dt);
      vel.z += (wz - vel.z) * Math.min(1, accel * dt);
      const p = collide(playerRoot.position.x + vel.x * dt, playerRoot.position.z + vel.z * dt);
      playerRoot.position.x = p.x; playerRoot.position.z = p.z;
      const spd = Math.hypot(vel.x, vel.z);
      if (spd > 0.25) {
        const target = Math.atan2(vel.x, vel.z);
        let diff = target - heading; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
        heading += diff * Math.min(1, 12 * dt);
        setAnim(run && spd > 3 ? "Run" : "Walk", Math.max(0.6, spd / 2.3));
        stepAcc += spd * dt;
        if (stepAcc > 1.55) { stepAcc = 0; stepSide = !stepSide;
          void playSfx(p.z > 2.4 ? (stepSide ? "step_wood_l" : "step_wood_r") : (stepSide ? "step_stone_l" : "step_stone_r")); }
      } else setAnim("Idle");
      playerRoot.rotation.y = heading + Math.PI;

      // 交互提示
      const distDoor = Math.hypot(p.x - DOOR.x, p.z - DOOR.z);
      const distDavis = Math.hypot(p.x - DAVIS_POS.x, p.z - DAVIS_POS.z);
      let pr = "";
      if (!locked && distDavis < 1.9 && p.z > 2.4) pr = "交谈 · Davis";
      else if (!locked && distDoor < 1.6) pr = p.z <= 2.4 ? "进门 · DUMBO 独立书店" : "出门 · 回到街道";
      if (pr !== lastPrompt) { lastPrompt = pr; setPrompt(pr); }
      actRef.current = () => {
        if (distDavis < 1.9 && p.z > 2.4 && phaseRef.current !== "choice") { setAnim("Interact"); doTalk(); }
        else if (distDoor < 1.6) {
          if (p.z <= 2.4) { playerRoot.position.z = 3.1; doEnter(); }
          else { playerRoot.position.z = 1.3; synth("door"); setPhase("street"); setNote("回到街道。可以再次进店，或保存后刷新继续。"); }
        }
      };

      // 环境混音随室内外渐变
      const mix = (audioRef.current as unknown as { mix?: { street: GainNode; indoor: GainNode; music: GainNode } } | null)?.mix;
      if (mix && audioRef.current) {
        const insideF = Math.min(1, Math.max(0, (p.z - 1.6) / 1.6));
        const t = audioRef.current.ctx.currentTime;
        mix.street.gain.setTargetAtTime(0.9 * (1 - insideF * 0.85), t, 0.4);
        mix.indoor.gain.setTargetAtTime(0.75 * insideF, t, 0.4);
        mix.music.gain.setTargetAtTime(phaseRef.current === "choice" ? 0.12 : 0.35, t, 0.4);
      }

      // 相机：跟随 + 遮挡缩短 + 对话双人镜头
      let camTarget = new Vector3(p.x, 1.55, p.z);
      let desired = camDist;
      if (phaseRef.current === "choice" || phaseRef.current === "done" && dialogue.length > 0) {
        camTarget = new Vector3((p.x + DAVIS_POS.x) / 2, 1.5, (p.z + DAVIS_POS.z) / 2); desired = 4.2;
      }
      let dist = desired;
      for (let s = 0.3; s <= 1; s += 0.1) {
        const cx = camTarget.x - Math.sin(yaw) * Math.cos(pitch) * desired * s;
        const cz = camTarget.z - Math.cos(yaw) * Math.cos(pitch) * desired * s;
        const cy = camTarget.y + Math.sin(pitch) * desired * s;
        const hit = occluders.some((o) => { const b = o.getBoundingInfo().boundingBox;
          return cx > b.minimumWorld.x && cx < b.maximumWorld.x && cz > b.minimumWorld.z && cz < b.maximumWorld.z && cy < b.maximumWorld.y; });
        if (hit) { dist = Math.max(1.1, desired * (s - 0.12)); break; }
      }
      camera.position.set(
        camTarget.x - Math.sin(yaw) * Math.cos(pitch) * dist,
        camTarget.y + Math.sin(pitch) * dist,
        camTarget.z - Math.cos(yaw) * Math.cos(pitch) * dist);
      camera.setTarget(camTarget);
      setFps(Math.round(engine.getFps()));
      scene.render();
    });
    const onResize = () => engine.resize();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", clearInput); window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", clearInput);
      engine.stopRenderLoop(); scene.dispose(); engine.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const joy = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1;
    const len = Math.hypot(x, y), s = len > 1 ? 1 / len : 1;
    joyRef.current = { x: x * s, y: y * s, active: true }; ensureAudio();
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "#111", color: "#fff", fontFamily: "sans-serif" }}>
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block", touchAction: "none" }} />
      <div style={{ position: "absolute", top: 10, left: 12, right: 12, display: "flex", justifyContent: "space-between", pointerEvents: "none" }}>
        <div style={{ background: "rgba(20,26,34,.72)", padding: "8px 12px", borderRadius: 10 }}>
          <b>纽约 · DUMBO 独立书店</b> <span style={{ opacity: 0.8 }}>3D 样片（人物为开发样模）</span>
          <div style={{ fontSize: 13, opacity: 0.9 }}>{note}</div>
          <div style={{ fontSize: 12, opacity: 0.75 }}>印章 {data.free.stamps.length} · Davis 好感 {data.free.affinity.davis ?? 0} · {fps} FPS</div>
        </div>
        <div style={{ display: "flex", gap: 8, pointerEvents: "auto" }}>
          <button onClick={onSaveManual}>保存到存档1</button>
          <button onClick={onBack}>返回菜单</button>
        </div>
      </div>
      <div style={{ position: "absolute", top: 92, right: 12, background: "rgba(20,26,34,.72)", padding: 10, borderRadius: 10, fontSize: 12 }}>
        {(["env", "sfx", "music", "voice"] as const).map((k) => (
          <label key={k} style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {{ env: "环境", sfx: "音效", music: "音乐", voice: "语音" }[k]}
            <input type="range" min={0} max={1} step={0.05} value={vol[k]} aria-label={k}
              onChange={(e) => { ensureAudio(); setVol({ ...vol, [k]: Number(e.target.value) }); }} />
          </label>))}
      </div>
      {prompt && phase !== "choice" && (
        <button onClick={() => actRef.current()}
          style={{ position: "absolute", right: 22, bottom: 120, padding: "16px 22px", borderRadius: 999, fontSize: 17, background: "#c96f4a", color: "#fff", border: "none" }}>
          {prompt}（E）
        </button>)}
      <div aria-label="虚拟摇杆"
        onPointerDown={joy} onPointerMove={(e) => { if (e.buttons) joy(e); }}
        onPointerUp={() => { joyRef.current.active = false; }} onPointerCancel={() => { joyRef.current.active = false; }}
        style={{ position: "absolute", left: 22, bottom: 26, width: 124, height: 124, borderRadius: "50%",
          background: "rgba(255,255,255,.14)", border: "2px solid rgba(255,255,255,.4)", touchAction: "none" }}>
        <div style={{ position: "absolute", left: "50%", top: "50%", width: 52, height: 52, margin: -26, borderRadius: "50%", background: "rgba(255,255,255,.45)" }} />
      </div>
      <div style={{ position: "absolute", left: 12, bottom: 160, fontSize: 12, opacity: 0.85, background: "rgba(20,26,34,.6)", padding: "6px 10px", borderRadius: 8 }}>
        WASD/方向键移动 · Shift 跑 · 鼠标/手指拖动镜头 · E 交互 · Esc 关闭对话
      </div>
      {dialogue.length > 0 && (phase === "choice" || phase === "done") && (
        <div style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", bottom: 18, width: "min(680px,94vw)",
          background: "rgba(18,22,30,.92)", borderRadius: 14, padding: 16 }}>
          {dialogue.map((l, i) => <p key={i} style={{ margin: "6px 0", lineHeight: 1.55 }}>{l}</p>)}
          {phase === "choice" && firstDayScene().choices.map((c, i) => (
            <button key={i} onClick={() => doChoice(i)} style={{ display: "block", width: "100%", marginTop: 8, padding: "12px", borderRadius: 10, textAlign: "left" }}>
              {c.text}<small style={{ display: "block", opacity: 0.75 }}>{c.preview}</small>
            </button>))}
          {phase === "done" && <button onClick={() => { setDialogue([]); setPhase("inside"); }} style={{ marginTop: 8, padding: "10px 18px", borderRadius: 10 }}>继续探索（Esc）</button>}
        </div>)}
    </div>
  );
}
