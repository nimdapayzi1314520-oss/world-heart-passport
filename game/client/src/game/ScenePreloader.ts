/** M3.5 Step 1：只做可取消的轻量可用性预检；实际 GLB 导入仍只发生在进入目标场景时。 */
import { ASSETS } from "./assets";
import { getDay1Manifest } from "./scenes/SceneRegistry";
import { validateManifest, type DayOnePlayableStage } from "./scenes/SceneManifest";
import { resolveRuntimeAssetUrl } from "./assets/formalAssetRuntime";

export type PreloadAssetStatus = "declared" | "reachable" | "proxy_fallback" | "blocking_error";
export type PreloadAssetState = { id: string; status: PreloadAssetStatus; url?: string; error?: string };
export type PreloadState = {
  stage: DayOnePlayableStage | null;
  status: "idle" | "declared" | "loading" | "ready" | "blocked";
  progress: number;
  /** 此字段表示轻量探测已确认可达，不表示已下载或解码。 */
  formalReady: string[];
  fallbackAssets: string[];
  assetStates: PreloadAssetState[];
  warnings: string[];
  errors: string[];
};

const RESOURCE_URLS: Record<string, string> = {
  LOCKED_FORMAL_TRAVEL_STUDY_PANORAMA: ASSETS.travelStudyPanorama,
  FORMAL_BUTLER_STUDY_SCENE: resolveRuntimeAssetUrl("assets/3d/scenes/butler_study.glb"),
  LOCKED_FORMAL_HARBOR_PANORAMA: ASSETS.harborPanorama,
  FORMAL_NEW_YORK_HARBOR_DAY1_SCENE: resolveRuntimeAssetUrl("assets/3d/scenes/new_york_harbor_day1.glb"),
  LOCKED_FORMAL_MIDTOWN_STREET_PANORAMA: ASSETS.midtownStreetPanorama,
  FORMAL_DAVIS_RIG: resolveRuntimeAssetUrl("assets/3d/characters/davis_rig.glb"),
  FORMAL_TIMES_SQUARE_DAY1_SCENE: resolveRuntimeAssetUrl("assets/3d/scenes/times_square_day1.glb"),
  LOCKED_FORMAL_HEARTLINE_LOBBY_PANORAMA: ASSETS.heartlineLobbyPanorama,
  FORMAL_HEARTLINE_LOBBY_SCENE: resolveRuntimeAssetUrl("assets/3d/scenes/heartline_lobby.glb"),
  LOCKED_FORMAL_HEARTLINE_ROOM_PANORAMA: ASSETS.heartlineRoomPanorama,
  FORMAL_HEARTLINE_ROOM_SCENE: resolveRuntimeAssetUrl("assets/3d/scenes/heartline_room.glb"),
};

const idleState = (): PreloadState => ({ stage: null, status: "idle", progress: 0, formalReady: [], fallbackAssets: [], assetStates: [], warnings: [], errors: [] });
const isGlbUrl = (url: string): boolean => /\.glb(?:$|\?)/i.test(url);
const isHtmlResponse = (response: Response): boolean => /html|xhtml/i.test(response.headers.get("content-type") || "");
const isHeadUnsupported = (status: number): boolean => status === 405 || status === 501;
const isAbortError = (error: unknown): boolean => error instanceof Error && error.name === "AbortError";
const PROBE_TIMEOUT_MS = 8_000;

const validateContentRange = (value: string | null): void => {
  const match = value?.match(/^bytes\s+0-11\/(\d+)$/i);
  const totalBytes = match ? Number(match[1]) : 0;
  if (!match || !Number.isSafeInteger(totalBytes) || totalBytes < 12) {
    throw new Error(`Range 探测的 Content-Range 无效：${value || "缺失"}`);
  }
};

const cancelResponseBody = async (response: Response): Promise<void> => {
  if (response.body) await response.body.cancel();
};

/** HEAD 优先；仅当服务器明确不支持 HEAD 时使用 12 字节 Range。永远不读取响应体。 */
const probeResource = async (url: string, outerSignal: AbortSignal, fetcher: typeof fetch): Promise<void> => {
  const requestController = new AbortController();
  const relayAbort = (): void => requestController.abort();
  if (outerSignal.aborted) requestController.abort();
  else outerSignal.addEventListener("abort", relayAbort, { once: true });
  let response: Response | null = null;
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    requestController.abort();
  }, PROBE_TIMEOUT_MS);

  try {
    const head = await fetcher(url, { method: "HEAD", cache: "no-store", signal: requestController.signal });
    response = head;
    if (head.ok) {
      if (isGlbUrl(url) && isHtmlResponse(head)) throw new Error("GLB 路径返回了 HTML 回退页");
      return;
    }
    if (!isHeadUnsupported(head.status)) throw new Error(`HTTP ${head.status}`);
    await cancelResponseBody(head).catch(() => undefined);
    response = null;

    const ranged = await fetcher(url, {
      method: "GET",
      headers: { Range: "bytes=0-11" },
      cache: "no-store",
      signal: requestController.signal,
    });
    response = ranged;
    if (ranged.status === 200) {
      // finally cancels every response path without reading a full GLB body.
      throw new Error("Range 探测返回 HTTP 200 全量响应，已立即中止");
    }
    if (ranged.status !== 206) throw new Error(`Range 探测需要 HTTP 206，实际为 HTTP ${ranged.status}`);
    validateContentRange(ranged.headers.get("content-range"));
    if (isGlbUrl(url) && isHtmlResponse(ranged)) throw new Error("GLB 路径返回了 HTML 回退页");
  } catch (error) {
    if (timedOut) throw new Error("资源可用性探测超时（8秒）");
    throw error;
  } finally {
    clearTimeout(timeout);
    requestController.abort();
    if (response) await cancelResponseBody(response).catch(() => undefined);
    outerSignal.removeEventListener("abort", relayAbort);
  }
};

export class ScenePreloader {
  private state: PreloadState = idleState();
  private generation = 0;
  private controller: AbortController | null = null;

  private beginGeneration(): { generation: number; controller: AbortController } {
    this.controller?.abort();
    this.generation += 1;
    const controller = new AbortController();
    this.controller = controller;
    return { generation: this.generation, controller };
  }

  private isCurrent(generation: number, controller: AbortController): boolean {
    return this.generation === generation && this.controller === controller && !controller.signal.aborted;
  }

  private prepareInternal(stage: DayOnePlayableStage): PreloadState {
    const manifest = getDay1Manifest(stage);
    const errors = validateManifest(manifest);
    const expected = [...manifest.formalAssets, ...manifest.environmentAssets];
    const fallbackAssets = expected.filter((id) => id.startsWith("MISSING_FORMAL"));
    const assetStates = expected.map<PreloadAssetState>((id) => ({ id, status: fallbackAssets.includes(id) ? "proxy_fallback" : "declared", url: RESOURCE_URLS[id] }));
    this.state = { stage, status: errors.length ? "blocked" : "declared", progress: errors.length ? 0 : 0.1, formalReady: [], fallbackAssets, assetStates, warnings: [], errors };
    return this.snapshot();
  }

  prepare(stage: DayOnePlayableStage): PreloadState {
    this.beginGeneration();
    return this.prepareInternal(stage);
  }

  async verify(stage: DayOnePlayableStage, fetcher: typeof fetch = globalThis.fetch): Promise<PreloadState> {
    const { generation, controller } = this.beginGeneration();
    const declared = this.prepareInternal(stage);
    if (declared.status === "blocked") return declared;
    this.state = { ...declared, status: "loading" };

    const checked = await Promise.all(declared.assetStates.map(async (asset): Promise<PreloadAssetState> => {
      if (asset.status === "proxy_fallback") return asset;
      if (!asset.url) return { ...asset, status: "proxy_fallback", error: "未注册可读取路径" };
      try {
        await probeResource(asset.url, controller.signal, fetcher);
        return { ...asset, status: "reachable" };
      } catch (error) {
        if (isAbortError(error) && !this.isCurrent(generation, controller)) return asset;
        return { ...asset, status: "proxy_fallback", error: error instanceof Error ? error.message : "资源可用性探测失败" };
      }
    }));

    // 旧目的地的完成回调只能返回当前快照，不能改写当前 preload 状态。
    if (!this.isCurrent(generation, controller)) return this.snapshot();
    const formalReady = checked.filter((asset) => asset.status === "reachable").map((asset) => asset.id);
    const fallbackAssets = checked.filter((asset) => asset.status === "proxy_fallback").map((asset) => asset.id);
    const warnings = checked.filter((asset) => asset.status === "proxy_fallback" && asset.error).map((asset) => `${asset.id}: ${asset.error}`);
    this.state = { stage, status: "ready", progress: 1, formalReady, fallbackAssets, assetStates: checked, warnings, errors: [] };
    return this.snapshot();
  }

  snapshot(): PreloadState {
    return { ...this.state, formalReady: [...this.state.formalReady], fallbackAssets: [...this.state.fallbackAssets], assetStates: this.state.assetStates.map((asset) => ({ ...asset })), warnings: [...this.state.warnings], errors: [...this.state.errors] };
  }

  clear(): void {
    this.controller?.abort();
    this.controller = null;
    this.generation += 1;
    this.state = idleState();
  }
}
