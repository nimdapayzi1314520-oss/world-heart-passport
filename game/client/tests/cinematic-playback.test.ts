import { createHash, webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/game/assets", async () => {
  const { createHash } = await import("node:crypto");
  return { ASSETS: { mark: "/emblem.svg", cinematics: {
    BUTLER_INTRO_FINAL: { url: "/butler.mp4", label: "管家引导 CG", sha256: createHash("sha256").update("verified cinematic fixture").digest("hex") },
  } } };
});

import { CinematicController } from "../src/game/CinematicController";

class Button extends EventTarget {
  hidden = true;
  focus = vi.fn();
  click(): void { this.dispatchEvent(new Event("click")); }
}
class Video {
  src = "";
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = vi.fn().mockResolvedValue(undefined);
  pause = vi.fn();
  load = vi.fn();
  removeAttribute = vi.fn((name: string) => { if (name === "src") this.src = ""; });
}
class Overlay {
  className = "";
  innerHTML = "";
  connected = false;
  video = new Video();
  play = new Button();
  skip = new Button();
  error = { textContent: "" };
  remove(): void { this.connected = false; }
  querySelector(selector: string): unknown {
    return ({ video: this.video, "[data-play]": this.play, "[data-skip]": this.skip, "[data-error]": this.error, button: this.skip } as Record<string, unknown>)[selector];
  }
}

describe("locked cinematic playback ownership", () => {
  let overlays: Overlay[];
  let controller: CinematicController;
  let fetcher: ReturnType<typeof vi.fn>;
  let objectUrls: Blob[];
  const fixture = "verified cinematic fixture";
  beforeEach(() => {
    overlays = [];
    objectUrls = [];
    controller = new CinematicController();
    fetcher = vi.fn().mockImplementation(async () => new Response(fixture, { headers: { "content-type": "video/mp4" } }));
    vi.stubGlobal("fetch", fetcher);
    vi.stubGlobal("crypto", webcrypto);
    vi.stubGlobal("window", { crypto: webcrypto, location: { search: "" } });
    vi.stubGlobal("document", {
      createElement: () => { const overlay = new Overlay(); overlays.push(overlay); return overlay; },
      body: { appendChild: (overlay: Overlay) => { overlay.connected = true; } },
    });
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => { objectUrls.push(blob as Blob); return "blob:verified"; });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });
  afterEach(() => { controller.dispose(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  const waitForVideo = async (getOverlays: () => Overlay[]): Promise<Overlay> => {
    await vi.waitFor(() => expect(getOverlays()[0]?.video.play).toHaveBeenCalledOnce());
    return getOverlays()[0];
  };

  it.each(["skip", "end"])("plays the exact verified bytes once and frees media on %s", async (mode) => {
    const playing = controller.play("BUTLER_INTRO_FINAL");
    const overlay = await waitForVideo(() => overlays);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(overlay.video.src).toBe("blob:verified");
    const bytes = Buffer.from(await objectUrls[0].arrayBuffer());
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(createHash("sha256").update(fixture).digest("hex"));
    if (mode === "skip") overlay.skip.click(); else overlay.video.onended?.();
    await playing;
    expect(overlay.video.pause).toHaveBeenCalledOnce();
    expect(overlay.video.load).toHaveBeenCalledOnce();
    expect(overlay.video.src).toBe("");
    expect(overlay.connected).toBe(false);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:verified");
  });

  it("does not show a late video or error overlay after disposal during verification", async () => {
    let respond!: (response: Response) => void;
    fetcher.mockReturnValue(new Promise<Response>((resolve) => { respond = resolve; }));
    const playing = controller.play("BUTLER_INTRO_FINAL");
    const rejected = expect(playing).rejects.toMatchObject({ name: "AbortError" });
    controller.dispose();
    expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
    respond(new Response(fixture));
    await rejected;
    expect(overlays).toHaveLength(0);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("rejects an interrupted playback so cancellation cannot complete the story", async () => {
    const playing = controller.play("BUTLER_INTRO_FINAL");
    const rejected = expect(playing).rejects.toMatchObject({ name: "AbortError" });
    const overlay = await waitForVideo(() => overlays);
    controller.dispose();
    controller.dispose();
    await rejected;
    expect(overlay.connected).toBe(false);
    expect(overlay.video.pause).toHaveBeenCalledOnce();
    expect(URL.revokeObjectURL).toHaveBeenCalledOnce();
  });

  it("keeps a gesture-blocked video retryable without refetching or advancing", async () => {
    const createElement = document.createElement as unknown as () => Overlay;
    document.createElement = (() => {
      const overlay = createElement();
      overlay.video.play.mockRejectedValueOnce(new DOMException("Gesture required", "NotAllowedError"));
      return overlay;
    }) as unknown as typeof document.createElement;
    let completed = false;
    const playing = controller.play("BUTLER_INTRO_FINAL").then(() => { completed = true; });
    const overlay = await waitForVideo(() => overlays);
    await vi.waitFor(() => expect(overlay.play.hidden).toBe(false));
    expect(completed).toBe(false);
    overlay.play.click();
    expect(overlay.video.play).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenCalledOnce();
    overlay.video.onended?.();
    await playing;
  });

  it("blocks tampered bytes before creating a video", async () => {
    fetcher.mockResolvedValue(new Response("changed movie"));
    await expect(controller.play("BUTLER_INTRO_FINAL")).rejects.toThrow("哈希不匹配");
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(overlays[0].className).toContain("blocked");
    expect(overlays[0].video.play).not.toHaveBeenCalled();
  });

  it("releases a verified video on a decoder error without completing playback", async () => {
    const playing = controller.play("BUTLER_INTRO_FINAL");
    const rejected = expect(playing).rejects.toThrow("播放失败");
    const overlay = await waitForVideo(() => overlays);
    overlay.video.onerror?.();
    await rejected;
    expect(overlay.video.pause).toHaveBeenCalledOnce();
    expect(overlay.connected).toBe(false);
    expect(URL.revokeObjectURL).toHaveBeenCalledOnce();
  });

  it("aborts a stalled download after twenty seconds", async () => {
    vi.useFakeTimers();
    fetcher.mockImplementation((_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener("abort", () => reject(options.signal.reason), { once: true });
    }));
    const playing = controller.play("BUTLER_INTRO_FINAL");
    const rejected = expect(playing).rejects.toThrow("读取超时");
    await vi.advanceTimersByTimeAsync(20_000);
    await rejected;
    expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});
