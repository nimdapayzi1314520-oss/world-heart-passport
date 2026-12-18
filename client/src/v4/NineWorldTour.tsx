import { useEffect, useRef, useState } from "react";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { NINE_LEADS } from "../v3/codex/NineLeads";
import { clampWalkable, createNavigationRuntime } from "../game/NavigationSystem";
import { walkingRoute } from "../game/DayOneWalk";
import { createBabylonCanvasResizeCoordinator } from "../game/BabylonCanvasResize";
import { createNineRouteVenue, nineRouteVenueDefinition, type RoutePoint } from "./NineRouteVenue";
import "./world-tour.css";

export default function NineWorldTour() {
  const [city, setCity] = useState("davis");
  const [message, setMessage] = useState("选择地点后会自动走过去，也可以用方向键或屏幕按钮行走。");
  const canvas = useRef<HTMLCanvasElement>(null);
  const keys = useRef(new Set<string>());
  const go = useRef<(p: RoutePoint) => void>(() => {});
  const venueInfo = nineRouteVenueDefinition(city)!;

  useEffect(() => {
    if (!canvas.current) return;
    const engine = new Engine(canvas.current, true, { adaptToDeviceRatio: false, antialias: true });
    const resize = createBabylonCanvasResizeCoordinator(canvas.current, engine, { maxDevicePixelRatio: 1.5 });
    const scene = new Scene(engine);
    scene.clearColor = Color4.FromHexString("#111b2aff");
    const venue = createNineRouteVenue(scene, city);
    const nav = createNavigationRuntime({ mode: "ENGINEERING_BOUNDS", bounds: venue.bounds, blockedZones: [...venue.obstacles] });
    const camera = new FreeCamera("world-tour-camera", new Vector3(venue.spawn.x, 1.42, venue.spawn.z), scene);
    camera.minZ = .1;
    const aim = () => camera.setTarget(new Vector3(camera.position.x, .95, camera.position.z + 5));
    aim();
    let path: { x: number; z: number }[] = [];
    let pending: RoutePoint | null = null;
    go.current = point => {
      if (Math.hypot(camera.position.x - point.x, camera.position.z - point.z) < 1.5) {
        setMessage(point.detail); return;
      }
      path = walkingRoute(nav, camera.position, point, 1.5);
      pending = point;
      if (!path.length) { pending = null; setMessage("路线暂时不通，请先用方向键绕开障碍。"); }
    };
    const controls = new AbortController();
    window.addEventListener("keydown", e => {
      const key = e.key.toLowerCase();
      if (["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"].includes(key) && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault(); keys.current.add(key);
      }
    }, { signal: controls.signal });
    window.addEventListener("keyup", e => keys.current.delete(e.key.toLowerCase()), { signal: controls.signal });
    window.addEventListener("blur", () => keys.current.clear(), { signal: controls.signal });
    engine.runRenderLoop(() => {
      const dt = Math.min(.05, engine.getDeltaTime() / 1000);
      const active = keys.current;
      const horizontal = Number(active.has("d") || active.has("arrowright")) - Number(active.has("a") || active.has("arrowleft"));
      const vertical = Number(active.has("w") || active.has("arrowup")) - Number(active.has("s") || active.has("arrowdown"));
      let dx = horizontal, dz = vertical;
      if (dx || dz) { path = []; pending = null; }
      else if (path.length) { dx = path[0].x - camera.position.x; dz = path[0].z - camera.position.z; }
      const dist = Math.hypot(dx, dz);
      if (dist > .0001) {
        const step = Math.min(dist, dt * 2.2);
        const next = clampWalkable(nav, camera.position, { x: camera.position.x + dx / dist * step, z: camera.position.z + dz / dist * step });
        camera.position.x = next.x; camera.position.z = next.z; aim();
      }
      if (path.length && Math.hypot(camera.position.x - path[0].x, camera.position.z - path[0].z) < .04) path.shift();
      if (!path.length && pending) { setMessage(pending.detail); pending = null; }
      scene.render();
    });
    return () => {
      controls.abort(); keys.current.clear(); go.current = () => {};
      engine.stopRenderLoop(); resize.dispose(); venue.dispose(); scene.dispose(); engine.dispose();
    };
  }, [city]);

  const hold = (key: string) => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => { event.currentTarget.setPointerCapture(event.pointerId); keys.current.add(key); },
    onPointerUp: () => keys.current.delete(key),
    onPointerCancel: () => keys.current.delete(key),
    onLostPointerCapture: () => keys.current.delete(key),
  });
  return <main className="world-tour">
    <canvas ref={canvas} aria-label="可行走城市三维预览" />
    <header><a href="?">返回主菜单</a><strong>{venueInfo.city} · 城市探索</strong><span>开发预览</span></header>
    <div className="world-tour-city">
      <label>城市 <select value={city} onChange={e => { setCity(e.target.value); setMessage("选择地点或自行行走。"); }}>
        {NINE_LEADS.map(lead => <option key={lead.id} value={lead.id}>{lead.city} · {lead.localizedName}</option>)}
      </select></label>
      <small>九城场景缩景，人物和正式美术继续制作中</small>
    </div>
    <section className="world-tour-details"><p>{message}</p><div>{venueInfo.points.map(point =>
      <button key={point.id} onClick={() => go.current(point)}>{point.title}</button>
    )}</div></section>
    <div className="world-tour-pad" aria-label="移动方向">
      <button {...hold("w")} aria-label="向前">▲</button><span />
      <button {...hold("a")} aria-label="向左">◀</button>
      <button {...hold("s")} aria-label="向后">▼</button>
      <button {...hold("d")} aria-label="向右">▶</button>
    </div>
    <div className="world-tour-rotate">请横过手机，获得更舒适的游玩视野</div>
  </main>;
}
