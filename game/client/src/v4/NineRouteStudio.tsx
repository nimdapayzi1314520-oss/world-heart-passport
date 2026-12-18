import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { useEffect, useRef, useState } from "react";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import modelManifest from "./data/nine-blender-candidate-manifest.json";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { clampWalkable, createNavigationRuntime } from "../game/NavigationSystem";
import { walkingRoute } from "../game/DayOneWalk";
import { createBabylonCanvasResizeCoordinator } from "../game/BabylonCanvasResize";
import { NINE_LEADS, getLead } from "../v3/codex/NineLeads";
import { createNineLeadCandidate } from "../v3/three/NineLeadCandidate";
import { createNineRouteVenue, nineRouteVenueDefinition, type RoutePoint, type RoutePosition } from "./NineRouteVenue";
import "./nine-studio.css";

const KEY = "whp-nine-studio-v1";
const NEAR = 1.55;
const DIR: Readonly<Record<string, readonly [number, number]>> = {
  w:[0,1], a:[-1,0], s:[0,-1], d:[1,0], arrowup:[0,1], arrowleft:[-1,0], arrowdown:[0,-1], arrowright:[1,0],
};
type Tour = Partial<Record<string, string[]>>;

function loadTour(): Tour {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const tour: Tour = {};
    for (const lead of NINE_LEADS) {
      const valid = nineRouteVenueDefinition(lead.id)?.points.map(p => p.id) ?? [];
      if (Array.isArray(raw?.[lead.id])) tour[lead.id] = valid.filter(id => raw[lead.id].includes(id));
    }
    return tour;
  } catch { return {}; }
}

export default function NineRouteStudio({ onBack }: { onBack: () => void }) {
  const [leadId, setLeadId] = useState("davis");
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState("");
  const [near, setNear] = useState<RoutePoint | null>(null);
  const [tour, setTour] = useState(loadTour);
  const [failed, setFailed] = useState(false);
  const [modelSource, setModelSource] = useState("正在加载开发角色");
  const canvas = useRef<HTMLCanvasElement>(null);
  const keys = useRef(new Set<string>());
  const tourRef = useRef(tour);
  const nearby = useRef<RoutePoint | null>(null);
  const moveTo = useRef<(point: RoutePoint) => void>(() => {});
  const resetView = useRef<() => void>(() => {});
  const check = useRef<() => void>(() => {});
  const lead = getLead(leadId)!;
  const definition = nineRouteVenueDefinition(leadId)!;

  check.current = () => {
    const point = nearby.current;
    if (!point) return;
    const prior = tourRef.current[leadId] ?? [];
    if (!prior.includes(point.id)) {
      const updated = { ...tourRef.current, [leadId]: [...prior, point.id] };
      tourRef.current = updated;
      setTour(updated);
      try { localStorage.setItem(KEY, JSON.stringify(updated)); }
      catch { setNote(point.detail + "（浏览器未保存这次导览进度）"); return; }
    }
    setNote(point.detail);
  };

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    let engine: Engine | undefined;
    let scene: Scene | undefined;
    let model: AssetContainer | undefined;
    const swatches = new Map<string, StandardMaterial>();
    let disposeVenue: (() => void) | undefined;
    let disposeCandidate: (() => void) | undefined;
    let disposeResize: (() => void) | undefined;
    const controls = new AbortController();
    setReady(false); setFailed(false); setModelSource("正在加载开发角色"); setNear(null); setNote(""); nearby.current = null;
    function cleanup() {
      controls.abort(); keys.current.clear(); moveTo.current = () => {}; resetView.current = () => {};
      engine?.stopRenderLoop(); disposeResize?.(); model?.dispose(); swatches.forEach(m=>m.dispose()); disposeCandidate?.(); disposeVenue?.(); scene?.dispose(); engine?.dispose();
    }
    try {
      engine = new Engine(target, true, { stencil: true, preserveDrawingBuffer: true, adaptToDeviceRatio: true });
      const resize = createBabylonCanvasResizeCoordinator(target, engine);
      disposeResize = () => resize.dispose();
      scene = new Scene(engine);
      scene.clearColor = Color4.FromHexString("#111b2aff");
      // Studio uses direct softboxes only and no environment reflection. Supply
      // a synchronous, unused LUT to avoid queuing a default environment
      // conversion on a WebGL engine the user may dispose while switching tabs.
      scene.environmentBRDFTexture = RawTexture.CreateRGBATexture(new Uint8Array([255,0,0,255]), 1, 1, scene, false, false);
      const venue = createNineRouteVenue(scene, leadId);
      disposeVenue = venue.dispose;
      const person = createNineLeadCandidate(scene, leadId);
      disposeCandidate = person.dispose;
      person.root.position.set(venue.spawn.x,0,venue.spawn.z + 2.45);
      person.root.rotation.y = Math.PI;
      const fill = new HemisphericLight("candidate-softbox", new Vector3(-.35,1,-.45), scene);
      fill.diffuse = Color3.FromHexString("#FFF2DF");
      fill.groundColor = Color3.FromHexString("#9EADC6");
      fill.intensity = 1.1;
      const key = new DirectionalLight("candidate-key", new Vector3(.35,-.8,.6), scene);
      key.diffuse = Color3.FromHexString("#FAD9AB");
      key.intensity = 1.15;
      fill.includedOnlyMeshes = person.root.getChildMeshes();
      key.includedOnlyMeshes = fill.includedOnlyMeshes;
      const mountedScene = scene;
      const candidateRecord = modelManifest.assets.find(a => a.id === leadId);
      const candidateFile = candidateRecord?.files[`${leadId}.glb` as keyof typeof candidateRecord.files];
      if (candidateFile && typeof candidateFile.sha256 === "string") {
        void (async () => {
          const source = new URL(`./assets/dev/nine-character-candidates/${leadId}.glb`, document.baseURI);
          const response = await fetch(source, { signal: controls.signal, credentials:"same-origin" });
          if (!response.ok) throw new Error("开发模型未随包安装");
          const payload = await response.arrayBuffer();
          if (payload.byteLength !== candidateFile.bytes || !crypto.subtle) throw new Error("开发模型大小或完整性环境不匹配");
          const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",payload)), byte=>byte.toString(16).padStart(2,"0")).join("");
          if (hash !== candidateFile.sha256 || controls.signal.aborted) throw new Error("开发模型哈希不匹配或场景已退出");
          await import("@babylonjs/loaders/glTF");
          const { LoadAssetContainerAsync } = await import("@babylonjs/core/Loading/sceneLoader");
          if (controls.signal.aborted) return;
          const loaded = await LoadAssetContainerAsync(new Uint8Array(payload), mountedScene, { pluginExtension: ".glb" });
          if (controls.signal.aborted) { loaded.dispose(); return; }
          if (!loaded.meshes.length || !loaded.animationGroups.length) { loaded.dispose(); throw new Error("开发模型场景结构不完整"); }
          model = loaded;
          const anchor = new TransformNode(`blender-candidate-${leadId}`, mountedScene);
          anchor.position.copyFrom(person.root.position);
          anchor.rotation.y = Math.PI;
          anchor.metadata = { assetStatus: "DEV_REVIEW_CANDIDATE", formalAssetReady:false };
          loaded.addAllToScene();
          for (const node of loaded.rootNodes) node.parent = anchor;
          // The audited developer GLBs have only original color swatches, no
          // external textures. Preserve their base colors with direct-lit
          // materials, so PBR environment conversion cannot race scene exit.
          for (const mesh of loaded.meshes) {
            const source = mesh.material as (typeof mesh.material & { albedoColor?: Color3 });
            if (!source?.albedoColor) continue;
            let swatch = swatches.get(source.id);
            if (!swatch) {
              swatch = new StandardMaterial(`studio-swatch-${source.id}`, mountedScene);
              swatch.diffuseColor = source.albedoColor.clone();
              swatch.specularColor = new Color3(.08,.08,.08);
              swatch.emissiveColor = source.albedoColor.scale(.04);
              swatches.set(source.id, swatch);
            }
            mesh.material = swatch;
          }
          fill.intensity = .84;
          key.intensity = .70;
          fill.includedOnlyMeshes = loaded.meshes.filter(mesh => mesh.getTotalVertices() > 0);
          key.includedOnlyMeshes = fill.includedOnlyMeshes;
          loaded.animationGroups[0].start(true);
          person.root.setEnabled(false);
          setModelSource("Blender 开发样模 · 待机动画");
        })().catch(() => { if (!controls.signal.aborted) setModelSource("轻量替代样模 · Blender 候选未加载"); });
      } else setModelSource("轻量替代样模 · 未安装 Blender 候选");
      const nav = createNavigationRuntime({ mode: "ENGINEERING_BOUNDS", bounds: venue.bounds, blockedZones: [...venue.obstacles] });
      const camera = new FreeCamera("venue-observer", new Vector3(venue.spawn.x,1.39,venue.spawn.z), scene);
      camera.minZ = .08;
      const aim = () => camera.setTarget(new Vector3(camera.position.x,.73,camera.position.z+4));
      aim();
      const managed = Array.from(venue.points);
      let path: RoutePosition[] = [];
      resetView.current = () => {
        path = []; keys.current.clear();
        camera.position.set(venue.spawn.x,1.39,venue.spawn.z);
        aim();
      };
      moveTo.current = point => {
        const dx = point.x-camera.position.x, dz = point.z-camera.position.z;
        if (Math.hypot(dx,dz)<NEAR) { nearby.current = point; setNear(point); return; }
        path = walkingRoute(nav,camera.position,point,NEAR);
        if (!path.length) setNote("目前从这个位置过去不通，先绕开障碍，再试一次。");
      };

      const { signal } = controls;
      window.addEventListener("keydown", e => {
        const k = e.key.toLowerCase();
        if (!(k in DIR) && k !== "e") return;
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
        // A keyboard user can still activate focused controls with Enter or Space.
        e.preventDefault();
        if (k === "e" && !e.repeat) check.current();
        else if (k in DIR) keys.current.add(k);
      },{signal});
      window.addEventListener("keyup", e => {keys.current.delete(e.key.toLowerCase());},{signal});
      window.addEventListener("blur", () => keys.current.clear(),{signal});
      document.addEventListener("visibilitychange", () => {if(document.hidden) keys.current.clear();},{signal});
      const activeEngine = engine, activeScene = scene;
      engine.runRenderLoop(() => {
        const elapsed = Math.min(.045, activeEngine.getDeltaTime()/1000);
        let dx=0,dz=0;
        for (const k of Array.from(keys.current)) { const step=DIR[k]; if(step) {dx+=step[0];dz+=step[1];} }
        const moved = Math.hypot(dx,dz);
        if (moved) path = [];
        const pos=camera.position;
        let to: RoutePosition = pos;
        if (moved) to = {x:pos.x+dx/moved*elapsed*3.4,z:pos.z+dz/moved*elapsed*3.4};
        else if (path[0]) {
          const dX=path[0].x-pos.x, dZ=path[0].z-pos.z, len=Math.hypot(dX,dZ);
          if (len < .06) path.shift();
          else {const step=Math.min(len,elapsed*3.9);to={x:pos.x+dX/len*step,z:pos.z+dZ/len*step};}
        }
        if (to!==pos) {
          const next=clampWalkable(nav,pos,to);pos.x=next.x;pos.z=next.z;aim();
        }
        const close = managed.map(p=>({p,n:Math.hypot(p.x-pos.x,p.z-pos.z)})).sort((a,b)=>a.n-b.n)[0];
        const next = close && close.n < NEAR ? close.p : null;
        if (nearby.current?.id !== next?.id) { nearby.current=next;setNear(next); }
        activeScene.render();
      });
      setReady(true);
      return cleanup;
    } catch {
      cleanup();
      setFailed(true);
    }
  }, [leadId]);

  return <div className="nine-studio" data-route-lead={leadId} data-ready={String(ready)} data-model-source={modelSource}>
    <header className="nine-studio-header">
      <div><small>WORLD HEART PASSPORT · 3D 角色工作室</small><h1>九位旅伴 · 九处城市</h1></div>
      <button onClick={onBack}>返回主菜单</button>
    </header>
    <nav aria-label="角色与城市" className="nine-studio-tabs">
      {NINE_LEADS.map((item) => <button type="button" key={item.id} aria-pressed={item.id===leadId} onClick={() => setLeadId(item.id)} data-lead={item.id}>
        <strong>{item.localizedName}</strong><small>{item.city}</small>
      </button>)}
    </nav>
    <main className="nine-studio-stage">
      <div className="nine-studio-view">
        <canvas ref={canvas} data-testid="route-canvas" aria-label={`${lead.localizedName}的三维场景`} tabIndex={0} />
        {!ready && <p className="nine-studio-overlay" role={failed?"alert":"status"}>{failed?"此设备未能启动 3D。请用开启硬件加速的 Chrome 重试。":"正在搭建角色与场景…"}</p>}
        <div className="nine-studio-pad" aria-label="触屏移动">
          {([["↑","w"],["←","a"],["↓","s"],["→","d"]] as const).map(([label,key]) =>
            <button key={key} type="button" aria-label={`移动 ${label}`}
              onPointerDown={e=>{try{e.currentTarget.setPointerCapture(e.pointerId);}catch{} keys.current.add(key);}}
              onPointerUp={()=>keys.current.delete(key)} onPointerCancel={()=>keys.current.delete(key)} onLostPointerCapture={()=>keys.current.delete(key)}>{label}</button>)}
        </div>
      </div>
      <aside className="nine-studio-panel">
        <span className="nine-studio-badge">3D 开发样模 · 非正式美术</span>
        <h2>{lead.localizedName} · {definition.city}</h2>
        <p>{lead.occupation} · {lead.visual.newDesign.wardrobe}</p>
        <p className="nine-studio-muted" aria-live="polite">{modelSource}</p>
        <p className="nine-studio-muted">方向键或 WASD 移动。也可点击一个地标步行过去，到达后按 E 或点「调查」。</p>
        <p><strong>导览 {(tour[leadId]??[]).length} / {definition.points.length}</strong><small className="nine-studio-muted">　独立记录，不改主线存档</small></p>
        <ol>{definition.points.map(point=><li key={point.id}><button data-checkpoint={point.id} disabled={!ready} onClick={() => moveTo.current(point)}>
          {(tour[leadId]??[]).includes(point.id)?"✓ ":"○ "}{point.title}
        </button></li>)}</ol>
        <div className="nine-studio-actions">
          <button type="button" disabled={!near} onClick={()=>check.current()} data-testid="route-investigate">{near ? `调查 · ${near.title}` : "走近后调查"}</button>
          <button type="button" disabled={!ready} onClick={()=>resetView.current()}>回到角色视角</button>
        </div>
        <p role="status">{note}</p>
      </aside>
    </main>
  </div>;
}
