/** 黄昏护照组件：全屏画布承托成熟电影感三维城市，React不参与游戏规则。 */
import { useEffect, useRef, useState } from "react";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { createBabylonCanvasResizeCoordinator } from "@/game/BabylonCanvasResize";
import { LevelAssetLease } from "@/game/LevelAssetLease";

export default function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [loadingLabel, setLoadingLabel] = useState("正在准备护照封面……");
  const [startupError, setStartupError] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || startedRef.current) return;
    startedRef.current = true;
    const lifetime = new LevelAssetLease("game-canvas");
    let engine: Engine | null = null;
    let runtimeRenderErrorReported = false;
    setLoadingLabel("正在载入纽约旅程引擎……");
    Promise.all([import("@babylonjs/core/Engines/engine"), import("@/game/scene")]).then(([engineModule, sceneModule]) => {
      if (lifetime.isReleased) return Promise.reject(new Error("启动已取消"));
      engine = lifetime.acquire("engine", new engineModule.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }));
      lifetime.acquire("canvas-size", createBabylonCanvasResizeCoordinator(canvas, engine));
      setLoadingLabel("正在校验场景与护照记录……");
      return sceneModule.createGameScene(engine, canvas);
    }).then((nextHandle) => {
      if (lifetime.isReleased) {
        nextHandle.dispose();
        return;
      }
      lifetime.acquire("game-scene", nextHandle);
      engine?.runRenderLoop(() => {
        try {
          nextHandle.scene.render();
        } catch (error) {
          if (runtimeRenderErrorReported) return;
          runtimeRenderErrorReported = true;
          const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
          nextHandle.scene.metadata = { ...(nextHandle.scene.metadata || {}), runtimeRenderError: message };
          console.error("WORLD HEART PASSPORT render failed:", error);
        }
      });
      setLoading(false);
    }).catch((error: unknown) => {
      if (lifetime.isReleased) return;
      lifetime.release();
      engine = null;
      const message = error instanceof Error ? error.message : "未知初始化错误";
      console.error("WORLD HEART PASSPORT runtime startup failed:", error);
      setStartupError(message);
      setLoading(false);
    });
    return () => {
      lifetime.release();
      engine = null;
      startedRef.current = false;
    };
  }, []);

  return <>
    <div className="whp-orientation-lock" role="status" aria-live="polite">
      <strong>请横屏游玩</strong><span>旋转手机后继续旅程</span>
    </div>
    <canvas ref={canvasRef} className="whp-game-canvas" style={{ touchAction: "none" }} aria-label="世界心动护照三维游戏画布" />{loading && !startupError && <div className="whp-loading" role="status">{loadingLabel}</div>}{startupError && <div className="whp-loading" role="alert">运行时需要修复：{startupError}</div>}</>;
}
