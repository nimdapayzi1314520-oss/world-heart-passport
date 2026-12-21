import { lazy, Suspense } from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import GameCanvas from "./components/GameCanvas";
import V3Playtest from "./v3/V3Playtest";
import GameEntry from "./v4/GameEntry";
import { DEV_BANNER_TEXT } from "./v4/EntryPolicy";

/**
 * 单入口路由：默认 `/` 是唯一玩家入口（统一路线 + whp-v4-save 单存档）。
 * `?mode=3d` / `#3d`、`?mode=v3` / `#v3`、`?mode=world` 是开发试玩台：
 * URL 保留供开发核对，页面顶部常驻标注，玩家界面不露出链接（?dev=1 才显示）。
 */
function mode(): string {
  if (typeof window === "undefined") return "entry";
  const q = new URLSearchParams(window.location.search).get("mode");
  if (q) return q;
  if (window.location.hash === "#v3") return "v3";
  if (window.location.hash === "#3d") return "3d";
  return "entry";
}

const NineWorldTour = lazy(() => import("./v4/NineWorldTour"));

function App() {
  const m = mode();
  return (
    <ErrorBoundary>
      {m === "world" || m === "3d" || m === "v3" ? (
        <>
          <div style={{ position: "sticky", top: 0, zIndex: 50, background: "#7c2d12", color: "#fff7ed", padding: "6px 12px", fontSize: 13, textAlign: "center" }}>
            {DEV_BANNER_TEXT} · <a href="/" style={{ color: "#fff", textDecoration: "underline" }}>回正式入口</a>
          </div>
          {m === "world" ? <Suspense fallback={<div>正在加载城市…</div>}><NineWorldTour /></Suspense> : m === "3d" ? <GameCanvas /> : <V3Playtest />}
        </>
      ) : <GameEntry />}
    </ErrorBoundary>
  );
}

export default App;
