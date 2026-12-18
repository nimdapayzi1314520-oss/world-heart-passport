/** M3.5 Step 1：预加载只做轻量可用性探测，不下载或解码 GLB。 */
import { describe, expect, it, vi } from "vitest";
import { ScenePreloader } from "../src/game/ScenePreloader";

const isGlb = (url: string): boolean => url.includes(".glb");
const okHead = (url: string): Response => new Response(null, { status: 200, headers: { "content-type": isGlb(url) ? "model/gltf-binary" : "image/png" } });
const abortError = (): Error => Object.assign(new Error("aborted"), { name: "AbortError" });

describe("M3.5 Step 1 lightweight scene preloader", () => {
  it("uses HEAD availability probes and never downloads a full resource", async () => {
    const calls: Array<{ url: string; method: string; range?: string }> = [];
    const fetcher = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      calls.push({ url: String(input), method: init?.method || "GET", range: new Headers(init?.headers).get("range") || undefined });
      return okHead(String(input));
    };

    const result = await new ScenePreloader().verify("times_square", fetcher as typeof fetch);

    expect(result.status).toBe("ready");
    expect(result.formalReady).toContain("FORMAL_DAVIS_RIG");
    expect(result.formalReady).toContain("FORMAL_TIMES_SQUARE_DAY1_SCENE");
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((call) => call.method === "HEAD")).toBe(true);
    expect(calls.some((call) => call.range)).toBe(false);
  });

  it("falls back to a validated 12-byte Range probe only when HEAD is unsupported", async () => {
    const calls: Array<{ method: string; range?: string }> = [];
    const fetcher = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = String(input);
      const method = init?.method || "GET";
      const range = new Headers(init?.headers).get("range") || undefined;
      calls.push({ method, range });
      if (url.endsWith("davis_rig.glb") && method === "HEAD") return new Response(null, { status: 405 });
      if (url.endsWith("davis_rig.glb") && method === "GET") return new Response(new Uint8Array(12), { status: 206, headers: { "content-range": "bytes 0-11/14183828", "content-type": "model/gltf-binary" } });
      return okHead(url);
    };

    const result = await new ScenePreloader().verify("times_square", fetcher as typeof fetch);

    expect(result.assetStates).toContainEqual(expect.objectContaining({ id: "FORMAL_DAVIS_RIG", status: "reachable" }));
    expect(calls).toContainEqual({ method: "GET", range: "bytes=0-11" });
  });

  it("aborts an obsolete preload when cleared", async () => {
    const signals: AbortSignal[] = [];
    const fetcher = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => new Promise((_resolve, reject) => {
      const signal = init?.signal as AbortSignal;
      signals.push(signal);
      signal.addEventListener("abort", () => reject(abortError()), { once: true });
    });
    const preloader = new ScenePreloader();
    const pending = preloader.verify("times_square", fetcher as typeof fetch);
    await Promise.resolve();
    preloader.clear();
    const result = await pending;

    expect(signals.length).toBeGreaterThan(0);
    expect(signals.every((signal) => signal.aborted)).toBe(true);
    expect(result.status).toBe("idle");
    expect(preloader.snapshot().stage).toBeNull();
  });

  it("ignores a stale generation result after a newer destination starts", async () => {
    let first = true;
    const fetcher = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (first) {
        first = false;
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(abortError()), { once: true });
        });
      }
      return okHead(String(input));
    };
    const preloader = new ScenePreloader();
    const stale = preloader.verify("times_square", fetcher as typeof fetch);
    await Promise.resolve();
    const current = await preloader.verify("harbor", fetcher as typeof fetch);
    const staleResult = await stale;

    expect(current.stage).toBe("harbor");
    expect(staleResult.stage).toBe("harbor");
    expect(preloader.snapshot().stage).toBe("harbor");
    expect(preloader.snapshot().status).toBe("ready");
  });

  it("rejects HTTP 200 from a Range probe without reading the full body", async () => {
    const fullResponse = new Response(new Uint8Array(1024), { status: 200, headers: { "content-type": "model/gltf-binary" } });
    const cancel = vi.spyOn(fullResponse.body!, "cancel");
    const arrayBuffer = vi.spyOn(fullResponse, "arrayBuffer");
    const fetcher = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = String(input);
      if (url.endsWith("davis_rig.glb") && init?.method === "HEAD") return new Response(null, { status: 405 });
      if (url.endsWith("davis_rig.glb") && init?.method === "GET") return fullResponse;
      return okHead(url);
    };

    const result = await new ScenePreloader().verify("times_square", fetcher as typeof fetch);

    expect(result.fallbackAssets).toContain("FORMAL_DAVIS_RIG");
    expect(result.warnings.join(" ")).toContain("HTTP 200");
    expect(cancel).toHaveBeenCalled();
    expect(arrayBuffer).not.toHaveBeenCalled();
  });

  it("turns a network failure into a proxy fallback without blocking the rest of the preload", async () => {
    const fetcher = async (input: RequestInfo | URL): Promise<Response> => {
      if (String(input).endsWith("davis_rig.glb")) throw new Error("network offline");
      return okHead(String(input));
    };

    const result = await new ScenePreloader().verify("times_square", fetcher as typeof fetch);

    expect(result.status).toBe("ready");
    expect(result.fallbackAssets).toContain("FORMAL_DAVIS_RIG");
    expect(result.formalReady).toContain("FORMAL_TIMES_SQUARE_DAY1_SCENE");
    expect(result.warnings.join(" ")).toContain("network offline");
  });

  it("changes destination before the old probe completes without allowing old state to return", async () => {
    let first = true;
    const fetcher = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (first) {
        first = false;
        return new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(abortError()), { once: true }));
      }
      return okHead(String(input));
    };
    const preloader = new ScenePreloader();
    const oldPreload = preloader.verify("times_square", fetcher as typeof fetch);
    await Promise.resolve();
    const declared = preloader.prepare("hotel_lobby");
    const oldResult = await oldPreload;

    expect(declared.stage).toBe("hotel_lobby");
    expect(declared.status).toBe("declared");
    expect(oldResult.stage).toBe("hotel_lobby");
    expect(preloader.snapshot().stage).toBe("hotel_lobby");
  });
});
