import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin, type ViteDevServer } from "vite";
import { vitePluginManusRuntime } from "vite-plugin-manus-runtime";

// =============================================================================
// Manus Debug Collector - Vite Plugin
// Writes browser logs directly to files, trimmed when exceeding size limit
// =============================================================================

const PROJECT_ROOT = import.meta.dirname;
const LOG_DIR = path.join(PROJECT_ROOT, ".manus-logs");
const MAX_LOG_SIZE_BYTES = 1 * 1024 * 1024; // 1MB per log file
const TRIM_TARGET_BYTES = Math.floor(MAX_LOG_SIZE_BYTES * 0.6); // Trim to 60% to avoid constant re-trimming

type LogSource = "browserConsole" | "networkRequests" | "sessionReplay";

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function trimLogFile(logPath: string, maxSize: number) {
  try {
    if (!fs.existsSync(logPath) || fs.statSync(logPath).size <= maxSize) {
      return;
    }

    const lines = fs.readFileSync(logPath, "utf-8").split("\n");
    const keptLines: string[] = [];
    let keptBytes = 0;

    // Keep newest lines (from end) that fit within 60% of maxSize
    const targetSize = TRIM_TARGET_BYTES;
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineBytes = Buffer.byteLength(`${lines[i]}\n`, "utf-8");
      if (keptBytes + lineBytes > targetSize) break;
      keptLines.unshift(lines[i]);
      keptBytes += lineBytes;
    }

    fs.writeFileSync(logPath, keptLines.join("\n"), "utf-8");
  } catch {
    /* ignore trim errors */
  }
}

function writeToLogFile(source: LogSource, entries: unknown[]) {
  if (entries.length === 0) return;

  ensureLogDir();
  const logPath = path.join(LOG_DIR, `${source}.log`);

  // Format entries with timestamps
  const lines = entries.map((entry) => {
    const ts = new Date().toISOString();
    return `[${ts}] ${JSON.stringify(entry)}`;
  });

  // Append to log file
  fs.appendFileSync(logPath, `${lines.join("\n")}\n`, "utf-8");

  // Trim if exceeds max size
  trimLogFile(logPath, MAX_LOG_SIZE_BYTES);
}

/**
 * Vite plugin to collect browser debug logs
 * - POST /__manus__/logs: Browser sends logs, written directly to files
 * - Files: browserConsole.log, networkRequests.log, sessionReplay.log
 * - Auto-trimmed when exceeding 1MB (keeps newest entries)
 */
function vitePluginManusDebugCollector(): Plugin {
  return {
    name: "manus-debug-collector",

    transformIndexHtml(html) {
      if (process.env.NODE_ENV === "production") {
        return html;
      }
      return {
        html,
        tags: [
          {
            tag: "script",
            attrs: {
              src: "/__manus__/debug-collector.js",
              defer: true,
            },
            injectTo: "head",
          },
        ],
      };
    },

    configureServer(server: ViteDevServer) {
      // POST /__manus__/logs: Browser sends logs (written directly to files)
      server.middlewares.use("/__manus__/logs", (req, res, next) => {
        if (req.method !== "POST") {
          return next();
        }

        const handlePayload = (payload: any) => {
          // Write logs directly to files
          if (payload.consoleLogs?.length > 0) {
            writeToLogFile("browserConsole", payload.consoleLogs);
          }
          if (payload.networkRequests?.length > 0) {
            writeToLogFile("networkRequests", payload.networkRequests);
          }
          if (payload.sessionEvents?.length > 0) {
            writeToLogFile("sessionReplay", payload.sessionEvents);
          }

          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true }));
        };

        const reqBody = (req as { body?: unknown }).body;
        if (reqBody && typeof reqBody === "object") {
          try {
            handlePayload(reqBody);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
          return;
        }

        let body = "";
        req.on("data", (chunk) => {
          body += chunk.toString();
        });

        req.on("end", () => {
          try {
            const payload = JSON.parse(body);
            handlePayload(payload);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
        });
      });
    },
  };
}

function vitePluginStorageProxy(): Plugin {
  return {
    name: "manus-storage-proxy",
    configureServer(server: ViteDevServer) {
      server.middlewares.use("/manus-storage", async (req, res) => {
        const key = req.url?.replace(/^\//, "");
        if (!key) {
          res.writeHead(400, { "Content-Type": "text/plain" });
          res.end("Missing storage key");
          return;
        }

        const forgeBaseUrl = (process.env.BUILT_IN_FORGE_API_URL || "").replace(/\/+$/, "");
        const forgeKey = process.env.BUILT_IN_FORGE_API_KEY;

        if (!forgeBaseUrl || !forgeKey) {
          res.writeHead(500, { "Content-Type": "text/plain" });
          res.end("Storage proxy not configured");
          return;
        }

        try {
          const forgeUrl = new URL("v1/storage/presign/get", forgeBaseUrl + "/");
          forgeUrl.searchParams.set("path", key);

          const forgeResp = await fetch(forgeUrl, {
            headers: { Authorization: `Bearer ${forgeKey}` },
          });

          if (!forgeResp.ok) {
            res.writeHead(502, { "Content-Type": "text/plain" });
            res.end("Storage backend error");
            return;
          }

          const { url } = (await forgeResp.json()) as { url: string };
          if (!url) {
            res.writeHead(502, { "Content-Type": "text/plain" });
            res.end("Empty signed URL");
            return;
          }

          res.writeHead(307, { Location: url, "Cache-Control": "no-store" });
          res.end();
        } catch {
          res.writeHead(502, { "Content-Type": "text/plain" });
          res.end("Storage proxy error");
        }
      });
    },
  };
}

/** Development-only endpoint for the real Stage 4B candidate. It is never
 * copied into the formal runtime slot and does not exist in production builds. */
function vitePluginStage5TimesSquareReview(): Plugin {
  const route = "/__stage5__/times_square_day1_candidate.glb";
  const candidatePath = path.resolve(PROJECT_ROOT, "assets/3d/source/scenes/times_square_day1/times_square_day1_candidate.glb");
  return {
    name: "stage5-times-square-review",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(route, (req, res) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          res.writeHead(405, { Allow: "GET, HEAD" });
          res.end();
          return;
        }
        if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
          res.writeHead(404, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
          res.end("Stage 4B candidate is missing");
          return;
        }
        const size = fs.statSync(candidatePath).size;
        res.writeHead(200, {
          "Content-Type": "model/gltf-binary",
          "Content-Length": String(size),
          "Cache-Control": "no-store",
          "X-WHP-Asset-Class": "FORMAL_CANDIDATE",
          "X-WHP-Formal-Asset-Ready": "false",
        });
        if (req.method === "HEAD") {
          res.end();
          return;
        }
        fs.createReadStream(candidatePath).pipe(res);
      });
    },
  };
}

/** Development-only endpoint for the Stage 4D Harbor candidate. The endpoint
 * never exists in a production build and never changes formalAssetReady. */
function vitePluginStage4DHarborReview(): Plugin {
  const route = "/__stage4d__/new_york_harbor_day1_candidate.glb";
  const candidatePath = path.resolve(PROJECT_ROOT, "assets/3d/source/scenes/new_york_harbor_day1/new_york_harbor_day1_candidate.glb");
  return {
    name: "stage4d-harbor-review",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(route, (req, res) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          res.writeHead(405, { Allow: "GET, HEAD" });
          res.end();
          return;
        }
        if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
          res.writeHead(404, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
          res.end("Stage 4D Harbor candidate is missing");
          return;
        }
        const size = fs.statSync(candidatePath).size;
        res.writeHead(200, {
          "Content-Type": "model/gltf-binary",
          "Content-Length": String(size),
          "Cache-Control": "no-store",
          "X-WHP-Asset-Class": "FORMAL_CANDIDATE",
          "X-WHP-Formal-Asset-Ready": "false",
        });
        if (req.method === "HEAD") {
          res.end();
          return;
        }
        fs.createReadStream(candidatePath).pipe(res);
      });
    },
  };
}

/** Development-only endpoint for the Stage 4E Butler Study candidate. It is
 * isolated from the formal slot and can never assert formalAssetReady. */
function vitePluginStage4EStudyReview(): Plugin {
  const route = "/__stage4e__/butler_study_candidate.glb";
  const candidatePath = path.resolve(PROJECT_ROOT, "assets/3d/source/scenes/butler_study/butler_study_candidate.glb");
  return {
    name: "stage4e-study-review",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(route, (req, res) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          res.writeHead(405, { Allow: "GET, HEAD" });
          res.end();
          return;
        }
        if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
          res.writeHead(404, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
          res.end("Stage 4E Butler Study candidate is missing");
          return;
        }
        const size = fs.statSync(candidatePath).size;
        res.writeHead(200, {
          "Content-Type": "model/gltf-binary",
          "Content-Length": String(size),
          "Cache-Control": "no-store",
          "X-WHP-Asset-Class": "FORMAL_CANDIDATE",
          "X-WHP-Formal-Asset-Ready": "false",
        });
        if (req.method === "HEAD") {
          res.end();
          return;
        }
        fs.createReadStream(candidatePath).pipe(res);
      });
    },
  };
}

/** Development-only endpoint for the Stage 4F Heartline Lobby candidate. It
 * remains isolated from the formal slot and can never assert readiness. */
function vitePluginStage4FLobbyReview(): Plugin {
  const route = "/__stage4f__/heartline_lobby_candidate.glb";
  const candidatePath = path.resolve(PROJECT_ROOT, "assets/3d/source/scenes/heartline_lobby/heartline_lobby_candidate.glb");
  return {
    name: "stage4f-lobby-review",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(route, (req, res) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          res.writeHead(405, { Allow: "GET, HEAD" });
          res.end();
          return;
        }
        if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
          res.writeHead(404, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
          res.end("Stage 4F Heartline Lobby candidate is missing");
          return;
        }
        const size = fs.statSync(candidatePath).size;
        res.writeHead(200, {
          "Content-Type": "model/gltf-binary",
          "Content-Length": String(size),
          "Cache-Control": "no-store",
          "X-WHP-Asset-Class": "FORMAL_CANDIDATE",
          "X-WHP-Formal-Asset-Ready": "false",
        });
        if (req.method === "HEAD") {
          res.end();
          return;
        }
        fs.createReadStream(candidatePath).pipe(res);
      });
    },
  };
}

/** Development-only route for an external R3 player candidate directory.
 * The directory is supplied by WHP_LOCAL_R3_PLAYER_DIR, so authoring files
 * stay outside the checkout and are never copied into a build or formal slot.
 */
function vitePluginLocalR3PlayerCandidates(): Plugin {
  const routePrefix = "/assets/3d/dev/players/";
  const configuredRoot = process.env.WHP_LOCAL_R3_PLAYER_DIR?.trim();
  const candidateRoot = configuredRoot ? path.resolve(configuredRoot) : null;
  return {
    name: "local-r3-player-candidates",
    configureServer(server) {
      if (!candidateRoot) return;
      server.middlewares.use((req, res, next) => {
        const requestPath = req.url?.split("?", 1)[0] ?? "";
        if (!requestPath.startsWith(routePrefix)) return next();
        if (req.method !== "GET" && req.method !== "HEAD") {
          res.writeHead(405, { Allow: "GET, HEAD" });
          res.end();
          return;
        }
        let relative = "";
        try { relative = decodeURIComponent(requestPath.slice(routePrefix.length)); } catch {
          res.writeHead(400, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
          res.end("Invalid candidate path");
          return;
        }
        if (!relative || relative.split("/").some((part) => part === ".." || part === "")) return next();
        const candidatePath = path.resolve(candidateRoot, relative);
        if (!candidatePath.startsWith(candidateRoot + path.sep) || !fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
          res.writeHead(404, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
          res.end("R3 player candidate is missing");
          return;
        }
        const size = fs.statSync(candidatePath).size;
        res.writeHead(200, {
          "Content-Type": "model/gltf-binary",
          "Content-Length": String(size),
          "Cache-Control": "no-store",
          "X-WHP-Asset-Class": "DEV_REVIEW_CANDIDATE",
          "X-WHP-Formal-Asset-Ready": "false",
        });
        if (req.method === "HEAD") {
          res.end();
          return;
        }
        fs.createReadStream(candidatePath).pipe(res);
      });
    },
  };
}

const playableBuildMetadata: Plugin = {
  name: "whp-playable-build-metadata",
  apply: "build",
  generateBundle() {
    this.emitFile({
      type: "asset",
      fileName: "whp-build-info.json",
      source: JSON.stringify({
        schemaVersion: 1,
        assetMode: process.env.VITE_ASSET_MODE || "development",
        day1DevArtifact: process.env.VITE_DAY1_DEV_ARTIFACT === "1",
      }, null, 2),
    });
  },
};

const plugins = [react(), tailwindcss(), jsxLocPlugin(), vitePluginManusRuntime(), vitePluginManusDebugCollector(), vitePluginStorageProxy(), vitePluginStage5TimesSquareReview(), vitePluginStage4DHarborReview(), vitePluginStage4EStudyReview(), vitePluginStage4FLobbyReview(), vitePluginLocalR3PlayerCandidates(), playableBuildMetadata];

export default defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    port: 3000,
    strictPort: false, // Will find next available port if 3000 is busy
    host: true,
    allowedHosts: [
      ".manuspre.computer",
      ".manus.computer",
      ".manus-asia.computer",
      ".manuscomputer.ai",
      ".manusvm.computer",
      "localhost",
      "127.0.0.1",
    ],
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
