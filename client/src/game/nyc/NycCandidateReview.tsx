import { useEffect, useRef, useState } from "react";
import {
  ArcRotateCamera,
  Color3,
  Color4,
  Engine,
  HemisphericLight,
  MeshBuilder,
  Scene,
  SceneLoader,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF/index.js";
import { CameraObstructionController, followCameraTarget } from "../CameraObstruction";
import { cameraProfileForStage } from "../CameraProfile";
import { cameraRelativeMove } from "../DayOneGuidance";
import { clampWalkable } from "../NavigationSystem";
import { createBabylonCanvasResizeCoordinator } from "../BabylonCanvasResize";
import { walkingRoute } from "../DayOneWalk";
import { PerformanceSampler } from "../PerformanceSampler";
import { clampNycCandidateCameraTarget, inspectNycCandidateSceneRuntime, maxNycCandidateCameraRadius, nycCandidateReviewCameraAlpha, type NycCandidateSceneId, type NycCandidateSceneRuntime } from "./NycCandidateSceneRuntime";

const EXPECTED: Record<NycCandidateSceneId, { filePart: string; sha256: string; bytes: number }> = {
  day2: { filePart: "nyc_day2_brooklyn_studio_lh", sha256: "d8cdaa2434f253c65e9e369504dbaf842c035bfff5d51d4d95d8ad464f8f4f93", bytes: 1902236 },
  day3: { filePart: "nyc_day3_screening_room_lh", sha256: "ede44f6564393e82d47873603f08083049b4f331c8f06d66f4c2a52d1b851cb5", bytes: 1466900 },
};

type ActiveScene = {
  scene: Scene;
  environmentRoot: TransformNode;
  camera: ArcRotateCamera;
  runtime: NycCandidateSceneRuntime;
  playerPosition: Vector3;
  marker: TransformNode;
  anchorMarkers: TransformNode[];
  obstruction: CameraObstructionController;
  sampler: PerformanceSampler;
  frame: number;
  interactions: number;
  loadMs: number;
};

const buttonStyle: React.CSSProperties = {
  border: "1px solid rgba(226,191,134,.5)", borderRadius: 999, padding: "9px 15px", color: "#f6e9d2",
  background: "rgba(9,18,27,.9)", font: "600 13px/1.2 system-ui", cursor: "pointer", whiteSpace: "nowrap",
};

const formatDay = (id: NycCandidateSceneId) => id === "day2" ? "Day 2 · Brooklyn Studio" : "Day 3 · Screening Room";

export default function NycCandidateReview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const activeRef = useRef<ActiveScene | null>(null);
  const filesRef = useRef<Partial<Record<NycCandidateSceneId, File>>>({});
  const generationRef = useRef(0);
  const keysRef = useRef(new Set<string>());
  const moveRef = useRef({ x: 0, z: 0 });
  const joyRef = useRef<HTMLDivElement>(null);
  const lookPointerRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [files, setFiles] = useState<Partial<Record<NycCandidateSceneId, string>>>({});
  const [activeId, setActiveId] = useState<NycCandidateSceneId | null>(null);
  const [message, setMessage] = useState("选择 Muse 候选包中的 _lh.glb 文件开始验收。场景只在本机浏览器解析，不接入剧情或正式资产槽。");
  const [busy, setBusy] = useState(false);
  const [hud, setHud] = useState({ fps: 0, draws: 0, meshes: 0, nearest: "暂无互动点", obstruction: false, boundary: false, radius: 0, interactions: 0 });
  const [isPortrait, setIsPortrait] = useState(false);

  const triggerInteraction = () => {
    const active = activeRef.current;
    if (!active) return;
    const nearest = active.runtime.anchors
      .map((anchor) => ({ anchor, distance: Vector3.Distance(active.playerPosition, anchor.position) }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (nearest && nearest.distance <= nearest.anchor.interactionRadius) {
      active.interactions += 1;
      setMessage(`候选交互触发：${nearest.anchor.title}。这只记录本地验收，不改变剧情或存档。`);
    } else {
      setMessage("还没有进入候选互动点距离，请继续靠近标记。");
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: false, adaptToDeviceRatio: false });
    engineRef.current = engine;
    const resize = createBabylonCanvasResizeCoordinator(canvas, engine, { maxDevicePixelRatio: 1.5 });
    let previous = performance.now();
    let hudElapsed = 0;
    engine.runRenderLoop(() => {
      const now = performance.now();
      const delta = Math.min(.05, Math.max(0, (now - previous) / 1000));
      previous = now;
      const active = activeRef.current;
      if (!active || active.scene.isDisposed) return;

      const keyboard = keysRef.current;
      const raw = {
        x: Number(keyboard.has("d") || keyboard.has("arrowright")) - Number(keyboard.has("a") || keyboard.has("arrowleft")) + moveRef.current.x,
        z: Number(keyboard.has("s") || keyboard.has("arrowdown")) - Number(keyboard.has("w") || keyboard.has("arrowup")) + moveRef.current.z,
      };
      const magnitude = Math.hypot(raw.x, raw.z);
      const move = magnitude > 1 ? { x: raw.x / magnitude, z: raw.z / magnitude } : raw;
      const worldMove = cameraRelativeMove(move, active.camera.alpha);
      const speed = keyboard.has("shift") ? 4.2 : 2.8;
      active.frame += delta;
      if (magnitude > .001) {
        const next = clampWalkable(active.runtime.navigation, active.playerPosition, {
          x: active.playerPosition.x + worldMove.x * speed * delta,
          z: active.playerPosition.z + worldMove.z * speed * delta,
        });
        active.playerPosition.x = next.x;
        active.playerPosition.z = next.z;
        active.marker.position.x = next.x;
        active.marker.position.z = next.z;
      }
      active.marker.position.y = .035 + Math.sin(active.frame * 3) * .008;

      const desired = followCameraTarget(active.camera.target.clone(), active.playerPosition, 0, delta);
      const safeTarget = clampNycCandidateCameraTarget(desired, active.runtime.cameraSafeRange);
      const safeOrbitRadius = maxNycCandidateCameraRadius(safeTarget, active.camera.alpha, active.camera.beta, active.runtime.cameraSafeRange);
      const cameraState = active.obstruction.update(active.scene, active.camera, safeTarget, [active.environmentRoot], delta, safeOrbitRadius);
      active.scene.render();
      active.sampler.update(delta, engine, active.scene);

      hudElapsed += delta;
      if (hudElapsed >= .25) {
        hudElapsed = 0;
        const nearest = active.runtime.anchors
          .map((anchor) => ({ anchor, distance: Vector3.Distance(active.playerPosition, anchor.position) }))
          .sort((a, b) => a.distance - b.distance)[0];
        setHud({
          fps: Math.round(engine.getFps()),
          draws: active.sampler.snapshot().at(-1)?.drawCalls ?? 0,
          meshes: active.scene.meshes.filter((mesh) => mesh.getTotalVertices() > 0 && mesh.isEnabled()).length,
          nearest: nearest && nearest.distance <= nearest.anchor.interactionRadius ? `E · ${nearest.anchor.title}` : nearest?.anchor.title ?? "暂无互动点",
          obstruction: cameraState.obstructed,
          boundary: cameraState.boundaryClamped,
          radius: Math.round(cameraState.appliedRadius * 100) / 100,
          interactions: active.interactions,
        });
      }
    });

    const updateOrientation = () => setIsPortrait(window.matchMedia("(orientation: portrait)").matches);
    updateOrientation();
    window.addEventListener("resize", updateOrientation);
    window.addEventListener("orientationchange", updateOrientation);
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift", "e"].includes(key)) event.preventDefault();
      keysRef.current.add(key);
      if (key === "e" && !event.repeat) {
        triggerInteraction();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => keysRef.current.delete(event.key.toLowerCase());
    const clearKeys = () => { keysRef.current.clear(); moveRef.current = { x: 0, z: 0 }; };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearKeys);
    return () => {
      generationRef.current += 1;
      clearKeys();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);
      window.removeEventListener("resize", updateOrientation);
      window.removeEventListener("orientationchange", updateOrientation);
      activeRef.current?.sampler.dispose();
      activeRef.current?.scene.dispose();
      activeRef.current = null;
      setActiveId(null);
      resize.dispose();
      engine.stopRenderLoop();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const loadScene = async (id: NycCandidateSceneId) => {
    const file = filesRef.current[id];
    const engine = engineRef.current;
    if (!file || !engine) return;
    const requestGeneration = ++generationRef.current;
    setBusy(true);
    setMessage(`正在加载 ${formatDay(id)} 候选资产……`);
    const started = performance.now();
    let scene: Scene | null = null;
    let objectUrl: string | null = null;
    try {
      const expected = EXPECTED[id];
      if (!file.name.includes(expected.filePart) || file.size !== expected.bytes) throw new Error("所选文件名或大小与候选清单不符，请选择 *_lh.glb。");
      const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      if (hash !== expected.sha256) throw new Error("GLB SHA-256 与 PR 候选清单不一致，已拒绝加载。");
      if (generationRef.current !== requestGeneration) return;

      activeRef.current?.sampler.dispose();
      activeRef.current?.scene.dispose();
      activeRef.current = null;
      setActiveId(null);
      const loadedScene = new Scene(engine);
      scene = loadedScene;
      loadedScene.useRightHandedSystem = false;
      loadedScene.clearColor = new Color4(.025, .04, .055, 1);
      const hemi = new HemisphericLight("candidate_ambient", new Vector3(0, 1, 0), loadedScene);
      hemi.intensity = .95;
      const directional = new HemisphericLight("candidate_fill", new Vector3(-.5, .85, -.35), loadedScene);
      directional.intensity = .28;

      objectUrl = URL.createObjectURL(file);
      const imported = await SceneLoader.ImportMeshAsync("", "", objectUrl, loadedScene, undefined, ".glb");
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
      if (generationRef.current !== requestGeneration) { loadedScene.dispose(); return; }
      const inspection = inspectNycCandidateSceneRuntime(id, [...imported.meshes, ...imported.transformNodes]);
      if (!inspection.runtime) throw new Error(inspection.errors.join("；"));

      const environmentRoot = new TransformNode(`${id}_candidate_environment`, loadedScene);
      [...imported.meshes, ...imported.transformNodes].forEach((node) => { if (!node.parent) node.parent = environmentRoot; });
      loadedScene.meshes.forEach((mesh) => { mesh.computeWorldMatrix(true); });
      const runtime = inspection.runtime;
      const target = new Vector3(runtime.spawn.x, 1.25, runtime.spawn.z);
      const camera = new ArcRotateCamera(`${id}_candidate_camera`, nycCandidateReviewCameraAlpha(id), 1.18, 4.8, target, loadedScene);
      const cameraProfile = cameraProfileForStage("hotel_room");
      camera.lowerRadiusLimit = cameraProfile.lowerRadiusLimit;
      camera.upperRadiusLimit = cameraProfile.upperRadiusLimit;
      camera.lowerBetaLimit = cameraProfile.lowerBetaLimit;
      camera.upperBetaLimit = cameraProfile.upperBetaLimit;
      camera.minZ = .08;
      camera.maxZ = runtime.cameraSafeRange.farPlaneMin;
      loadedScene.activeCamera = camera;

      const debugRoot = new TransformNode(`${id}_candidate_validation_markers`, loadedScene);
      const markerMat = new StandardMaterial("candidate_player_marker_material", loadedScene);
      markerMat.diffuseColor = Color3.FromHexString("#f1c57c");
      markerMat.emissiveColor = Color3.FromHexString("#4d3214");
      const marker = MeshBuilder.CreateTorus("collision_test_marker", { diameter: .6, thickness: .045, tessellation: 28 }, loadedScene);
      marker.position.copyFrom(runtime.spawn);
      marker.position.y = .035;
      marker.material = markerMat;
      marker.isPickable = false;
      marker.parent = debugRoot;
      const anchorMarkers = runtime.anchors.map((anchor, index) => {
        const material = new StandardMaterial(`candidate_anchor_material_${index}`, loadedScene);
        material.diffuseColor = Color3.FromHexString(index === 0 ? "#75d6c0" : "#d9b77b");
        material.emissiveColor = Color3.FromHexString(index === 0 ? "#174b47" : "#4d391b");
        const beacon = MeshBuilder.CreateTorus(`candidate_anchor_${anchor.id}`, { diameter: .44, thickness: .025, tessellation: 20 }, loadedScene);
        beacon.position.copyFrom(anchor.position);
        beacon.position.y = .025;
        beacon.material = material;
        beacon.isPickable = false;
        beacon.parent = debugRoot;
        return beacon;
      });
      const obstruction = new CameraObstructionController();
      obstruction.reset(camera, cameraProfile);
      const sampler = new PerformanceSampler();
      activeRef.current = {
        scene: loadedScene, environmentRoot, camera, runtime, playerPosition: runtime.spawn.clone(), marker, anchorMarkers,
        obstruction, sampler, frame: 0, interactions: 0, loadMs: performance.now() - started,
      };
      setActiveId(id);
      const routeChecks = runtime.anchors.map((anchor) => walkingRoute(runtime.navigation, { x: runtime.spawn.x, z: runtime.spawn.z }, { x: anchor.position.x, z: anchor.position.z }, anchor.interactionRadius).length > 0);
      setMessage(`${formatDay(id)} 已加载；SHA-256 匹配。交互路线 ${routeChecks.filter(Boolean).length}/${routeChecks.length} 可达。场景与玩家标记均为候选验收视图。`);
      setHud({ fps: 0, draws: 0, meshes: loadedScene.meshes.filter((mesh) => mesh.getTotalVertices() > 0 && mesh.isEnabled()).length, nearest: "靠近锚点后按 E", obstruction: false, boundary: false, radius: camera.radius, interactions: 0 });
    } catch (error) {
      if (scene && scene !== activeRef.current?.scene) scene.dispose();
      if (generationRef.current === requestGeneration) setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (generationRef.current === requestGeneration) setBusy(false);
    }
  };

  const onFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.currentTarget.files ?? []);
    const next: Partial<Record<NycCandidateSceneId, File>> = { ...filesRef.current };
    const labels: Partial<Record<NycCandidateSceneId, string>> = { ...files };
    for (const file of selected) {
      if (file.name.includes(EXPECTED.day2.filePart)) { next.day2 = file; labels.day2 = `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`; }
      if (file.name.includes(EXPECTED.day3.filePart)) { next.day3 = file; labels.day3 = `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`; }
    }
    filesRef.current = next;
    setFiles(labels);
    if (!selected.length) setMessage("未选择文件。");
    else if (!selected.some((file) => file.name.includes(EXPECTED.day2.filePart) || file.name.includes(EXPECTED.day3.filePart))) setMessage("请选择优化包中的 Day2/Day3 *_lh.glb 文件；RH 文件不用于当前左手系运行时。");
    else setMessage(`候选文件已选：${[labels.day2 && `Day2 ${labels.day2}`, labels.day3 && `Day3 ${labels.day3}`].filter(Boolean).join("；")}。点击对应入口加载。`);
    event.currentTarget.value = "";
  };

  const setStick = (event: React.PointerEvent<HTMLDivElement>, ending = false) => {
    const element = joyRef.current;
    if (!element || ending) { moveRef.current = { x: 0, z: 0 }; return; }
    const bounds = element.getBoundingClientRect();
    const x = (event.clientX - (bounds.left + bounds.width / 2)) / (bounds.width * .34);
    const y = (event.clientY - (bounds.top + bounds.height / 2)) / (bounds.height * .34);
    const length = Math.hypot(x, y);
    const scale = length > 1 ? 1 / length : 1;
    moveRef.current = { x: x * scale, z: y * scale };
  };

  const handleCanvasPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType === "touch" && event.clientX < window.innerWidth * .4) return;
    lookPointerRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handleCanvasPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const pointer = lookPointerRef.current;
    const active = activeRef.current;
    if (!pointer || pointer.id !== event.pointerId || !active) return;
    active.camera.alpha -= (event.clientX - pointer.x) * .006;
    active.camera.beta = Math.min(active.camera.upperBetaLimit ?? 1.48, Math.max(active.camera.lowerBetaLimit ?? 1.08, active.camera.beta + (event.clientY - pointer.y) * .004));
    lookPointerRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const releaseCanvasPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (lookPointerRef.current?.id === event.pointerId) lookPointerRef.current = null;
  };
  const handleWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    const active = activeRef.current;
    if (!active) return;
    event.preventDefault();
    const profile = cameraProfileForStage("hotel_room");
    active.camera.radius = Math.max(profile.lowerRadiusLimit, Math.min(profile.upperRadiusLimit, active.camera.radius + event.deltaY * .004));
  };

  return <main style={{ position: "fixed", inset: 0, overflow: "hidden", background: "#06111a", color: "#f4e7d1", fontFamily: "system-ui, -apple-system, sans-serif" }}>
    <canvas ref={canvasRef} aria-label="纽约 Day2/Day3 候选场景运行时验收" onPointerDown={handleCanvasPointerDown} onPointerMove={handleCanvasPointerMove} onPointerUp={releaseCanvasPointer} onPointerCancel={releaseCanvasPointer} onWheel={handleWheel} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", touchAction: "none", display: "block" }} />
    <header style={{ position: "absolute", top: 12, left: 14, right: 14, display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, pointerEvents: "none" }}>
      <div style={{ maxWidth: 650, border: "1px solid rgba(221,190,144,.28)", borderRadius: 12, background: "rgba(6,16,25,.87)", padding: "9px 12px", boxShadow: "0 8px 28px #0008" }}>
        <div style={{ color: "#e8c58f", fontSize: 10, letterSpacing: ".16em", fontWeight: 750 }}>WORLD HEART PASSPORT · CANDIDATE REVIEW · NOT FORMAL</div>
        <div style={{ marginTop: 4, fontSize: 12, color: "#d1d8dc" }}>{message}</div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 7, pointerEvents: "auto" }}>
        <label style={buttonStyle}>
          选择优化包 GLB
          <input type="file" multiple accept=".glb,model/gltf-binary" onChange={onFiles} style={{ display: "none" }} />
        </label>
        <button type="button" disabled={busy || !files.day2} onClick={() => void loadScene("day2")} style={{ ...buttonStyle, opacity: busy || !files.day2 ? .48 : 1 }}>进入 Day2</button>
        <button type="button" disabled={busy || !files.day3} onClick={() => void loadScene("day3")} style={{ ...buttonStyle, opacity: busy || !files.day3 ? .48 : 1 }}>进入 Day3</button>
      </div>
    </header>

    <aside style={{ position: "absolute", top: 88, right: 14, minWidth: 176, border: "1px solid rgba(255,255,255,.14)", borderRadius: 11, background: "rgba(6,16,25,.8)", padding: "8px 10px", fontSize: 11, color: "#dce4e7", lineHeight: 1.65, pointerEvents: "none" }}>
      <div>状态：{activeId ? `${formatDay(activeId)} · CANDIDATE` : "等待加载"}</div>
      <div>FPS：{hud.fps || "—"}　Draw calls：{hud.draws || "—"}</div>
      <div>网格：{hud.meshes || "—"}</div>
      <div>最近交互：{hud.nearest}</div>
      <div>镜头：{hud.boundary ? `安全边界限制 · ${hud.radius}m` : hud.obstruction ? `场景遮挡 · ${hud.radius}m` : activeId ? `${hud.radius}m` : "—"}</div>
      <div>交互触发：{hud.interactions}</div>
    </aside>

    {isPortrait && <div role="status" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "rgba(2,8,14,.94)", zIndex: 4, textAlign: "center", padding: 24 }}>
      <div><div style={{ fontSize: 25, fontWeight: 750 }}>请横屏验收</div><div style={{ marginTop: 8, color: "#c5d0d6" }}>旋转设备后再进入候选场景，避免用竖屏视角误判构图。</div></div>
    </div>}

    <div style={{ position: "absolute", bottom: 12, left: 14, right: 14, display: "flex", alignItems: "flex-end", justifyContent: "space-between", pointerEvents: "none" }}>
      <div ref={joyRef} aria-label="移动测试摇杆" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setStick(event); }} onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) setStick(event); }} onPointerUp={(event) => { setStick(event, true); }} onPointerCancel={(event) => { setStick(event, true); }} style={{ width: 112, height: 112, borderRadius: "50%", border: "1px solid rgba(232,197,143,.5)", background: "rgba(5,15,24,.58)", display: "grid", placeItems: "center", color: "#e8c58f", fontSize: 11, pointerEvents: "auto", touchAction: "none", userSelect: "none" }}>MOVE</div>
      <div style={{ display: "grid", justifyItems: "end", gap: 6, pointerEvents: "none" }}>
        <button type="button" aria-label="触发附近候选互动" disabled={!activeId} onClick={triggerInteraction} style={{ ...buttonStyle, borderColor: "rgba(232,197,143,.72)", background: "rgba(35,27,17,.92)", opacity: activeId ? 1 : .48, pointerEvents: "auto", touchAction: "manipulation" }}>互动 · E</button>
        <div style={{ borderRadius: 9, background: "rgba(6,16,25,.72)", padding: "6px 9px", fontSize: 11, color: "#dce4e7" }}>WASD 移动 · Shift 跑步 · E 互动 · 拖动/滚轮调镜头</div>
        <div style={{ borderRadius: 9, background: "rgba(6,16,25,.72)", padding: "6px 9px", fontSize: 10, color: "#e8c58f" }}>移动圆环只是碰撞测试标记，不代表角色模型或正式资产</div>
      </div>
    </div>
  </main>;
}
