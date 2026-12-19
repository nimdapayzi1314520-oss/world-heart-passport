import { useEffect, useRef, useState } from "react";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { EXPLORE_DATA, type ExploreChoice } from "../v3/codex/WorldAtlas";
import { NINE_LEADS } from "../v3/codex/NineLeads";
import { clampWalkable, createNavigationRuntime } from "../game/NavigationSystem";
import { walkingRoute } from "../game/DayOneWalk";
import { turnYaw, walkDirection, wrapYaw } from "./WorldLook";
import { createBabylonCanvasResizeCoordinator } from "../game/BabylonCanvasResize";
import { createNineRouteVenue, nineRouteVenueDefinition, type RoutePoint } from "./NineRouteVenue";
import "./world-tour.css";

type TourProps = {
  initialCity?: string;
  onExit?: () => void;
  onExplore?: (venueKey: string, index: number, choice: ExploreChoice["id"]) => string;
};

export default function NineWorldTour({ initialCity = "davis", onExit, onExplore }: TourProps) {
  const [city, setCity] = useState(initialCity);
  const [arrived, setArrived] = useState<RoutePoint | null>(null);
  const [message, setMessage] = useState("拖动画面转动视角，使用方向键行走，或选择地点自动前往。");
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
    let yaw = 0;
    let desiredYaw = 0;
    camera.rotation.set(.08, yaw, 0);
    let pointer: { id: number; x: number } | null = null;
    const surface = canvas.current;
    const controls = new AbortController();
    surface.addEventListener("pointerdown", e => {
      if (pointer || e.button !== 0) return;
      pointer = { id: e.pointerId, x: e.clientX };
      surface.setPointerCapture(e.pointerId);
    }, { signal: controls.signal });
    surface.addEventListener("pointermove", e => {
      if (!pointer || pointer.id !== e.pointerId) return;
      const difference = Math.max(-40, Math.min(40, e.clientX - pointer.x));
      desiredYaw = wrapYaw(desiredYaw + difference * .005);
      pointer.x = e.clientX;
    }, { signal: controls.signal });
    const endPointer = (e: PointerEvent) => { if (pointer?.id === e.pointerId) pointer = null; };
    surface.addEventListener("pointerup", endPointer, { signal: controls.signal });
    surface.addEventListener("pointercancel", endPointer, { signal: controls.signal });
    surface.addEventListener("lostpointercapture", endPointer, { signal: controls.signal });
    let path: { x: number; z: number }[] = [];
    let pending: RoutePoint | null = null;
    go.current = point => {
      if (Math.hypot(camera.position.x - point.x, camera.position.z - point.z) < 1.5) {
        setMessage(point.detail); setArrived(point); return;
      }
      setArrived(null);
      path = walkingRoute(nav, camera.position, point, 1.5);
      pending = point;
      if (!path.length) { pending = null; setMessage("路线暂时不通，请先用方向键绕开障碍。"); }
    };
    window.addEventListener("keydown", e => {
      const key = e.key.toLowerCase();
      if (["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"].includes(key) && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLButtonElement)) {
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
      yaw = turnYaw(yaw, desiredYaw, dt);
      camera.rotation.y = yaw;
      const direction = walkDirection(horizontal, vertical, yaw);
      let dx = direction.x, dz = direction.z;
      if (dx || dz) { path = []; pending = null; }
      else if (path.length) { dx = path[0].x - camera.position.x; dz = path[0].z - camera.position.z; }
      const dist = Math.hypot(dx, dz);
      if (dist > .0001) {
        const step = Math.min(dist, dt * 2.2);
        const next = clampWalkable(nav, camera.position, { x: camera.position.x + dx / dist * step, z: camera.position.z + dz / dist * step });
        camera.position.x = next.x; camera.position.z = next.z;
      }
      if (path.length && Math.hypot(camera.position.x - path[0].x, camera.position.z - path[0].z) < .04) path.shift();
      if (!path.length && pending) { setMessage(pending.detail); setArrived(pending); pending = null; }
      // 手动行走走近锚点同样触发到达选择（此前只有点按钮自动前往才触发）。
      if (!path.length && !pending) {
        const near = venue.points.find(point => Math.hypot(camera.position.x - point.x, camera.position.z - point.z) < 1.5);
        setArrived(prev => {
          if (near && prev?.id !== near.id) setMessage(near.detail);
          return near ?? prev;
        });
      }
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
    <header>{onExit ? <button onClick={onExit}>返回旅程</button> : <a href="?">返回主菜单</a>}<strong>{venueInfo.city} · 城市探索</strong><span>开发预览</span></header>
    <div className="world-tour-city">
      {!onExplore && <label>城市 <select value={city} onChange={e => { setCity(e.target.value); setArrived(null); setMessage("选择地点或自行行走。"); }}>
        {NINE_LEADS.map(lead => <option key={lead.id} value={lead.id}>{lead.city} · {lead.localizedName}</option>)}
        <option value="singapore">新加坡 · 汇合节点</option>
      </select></label>}
      <small>{venueInfo.subtitle}</small>
    </div>
    <section className="world-tour-details"><p>{message}</p><div>{venueInfo.points.map(point =>
      <button key={point.id} onClick={() => go.current(point)}>{point.title}</button>
    )}</div>{arrived && onExplore && (() => {
      const index = venueInfo.points.findIndex(point => point.id === arrived.id);
      const place = EXPLORE_DATA[city]?.places[index];
      return place && <div className="world-tour-choices">
        {place.choices.map(choice => <button key={choice.id} onClick={() => {
          setMessage(onExplore(city, index, choice.id)); setArrived(null);
        }}>{choice.text}</button>)}
      </div>;
    })()}</section>
    <div className="world-tour-pad" aria-label="移动方向">
      <button {...hold("w")} aria-label="向前">▲</button><span />
      <button {...hold("a")} aria-label="向左">◀</button>
      <button {...hold("s")} aria-label="向后">▼</button>
      <button {...hold("d")} aria-label="向右">▶</button>
    </div>
    <div className="world-tour-rotate">请横过手机，获得更舒适的游玩视野</div>
  </main>;
}
