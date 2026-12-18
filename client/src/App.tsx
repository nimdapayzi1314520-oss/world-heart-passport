import { lazy, Suspense } from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import GameCanvas from "./components/GameCanvas";
import V3Playtest from "./v3/V3Playtest";
import GameEntry from "./v4/GameEntry";

const NycCandidateReview = lazy(() => import("./game/nyc/NycCandidateReview"));

/**
 * V4.0「入口优先」路由：
 * - 默认 `/`：正式启动页 → 主菜单 → 可玩游戏入口（含存档与试玩闭环）
 * - `?mode=3d` / `#3d`：原始 3D Day 1 基线，作为安全回退保留，行为未改动
 * - `?mode=v3` / `#v3`：V3/V4 系统试玩台，保留已交付的全部引擎验证界面
 */
function mode(): string {
  if (typeof window === "undefined") return "entry";
  const q = new URLSearchParams(window.location.search).get("mode");
  if (q) return q;
  if (window.location.hash === "#v3") return "v3";
  if (window.location.hash === "#3d") return "3d";
  return "entry";
}

function App() {
  const m = mode();
  const candidateReview = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("candidateReview") : null;
  return (
    <ErrorBoundary>
      {import.meta.env.DEV && candidateReview === "nyc"
        ? <Suspense fallback={<div>正在载入纽约候选验收台……</div>}><NycCandidateReview /></Suspense>
        : m === "3d" ? <GameCanvas /> : m === "v3" ? <V3Playtest /> : <GameEntry />}
    </ErrorBoundary>
  );
}

export default App;
