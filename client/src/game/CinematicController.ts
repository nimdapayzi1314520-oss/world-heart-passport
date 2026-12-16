/** 锁定CG只播放已核验的同一份字节；中止、跳过和退出均释放视频资源。 */
import { ASSETS, type CinematicId } from "./assets";

const toHex = (buffer: ArrayBuffer): string => Array.from(new Uint8Array(buffer)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
const cancelled = (): DOMException => new DOMException("CG播放已取消。", "AbortError");
const FETCH_TIMEOUT_MS = 20_000;

export class CinematicController {
  private overlay: HTMLDivElement | null = null;
  private request: AbortController | null = null;
  private cancelPlayback: (() => void) | null = null;

  async play(id: CinematicId): Promise<void> {
    this.dispose();
    const request = new AbortController();
    this.request = request;
    const cinematic = ASSETS.cinematics[id];
    let objectUrl: string | null = null;
    const timeout = setTimeout(() => request.abort(new Error("锁定CG读取超时，请检查网络后重试。")), FETCH_TIMEOUT_MS);
    const assertCurrent = (): void => {
      if (this.request !== request) throw cancelled();
      if (request.signal.aborted) throw request.signal.reason;
    };
    try {
      if (!window.crypto?.subtle) throw new Error("浏览器不支持 Web Crypto 完整性核验。");
      const response = await fetch(cinematic.url, { cache: "no-store", signal: request.signal });
      if (!response.ok || /html|xhtml/i.test(response.headers.get("content-type") || "")) {
        await response.body?.cancel();
        throw new Error(`锁定CG不可读取（HTTP ${response.status}）。`);
      }
      const buffer = await response.arrayBuffer();
      assertCurrent();
      const digest = await crypto.subtle.digest("SHA-256", buffer);
      assertCurrent();
      if (toHex(digest) !== cinematic.sha256) throw new Error("锁定CG哈希不匹配，已阻止播放与剧情推进。");
      clearTimeout(timeout);
      // Play the verified bytes, avoiding a second request or a changed source.
      objectUrl = URL.createObjectURL(new Blob([buffer], { type: "video/mp4" }));
      await this.showVideo(objectUrl, cinematic.label);
      assertCurrent();
    } catch (error) {
      if (this.request === request) this.showBlock(error instanceof Error ? error.message : "锁定CG核验失败。");
      throw error;
    } finally {
      clearTimeout(timeout);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (this.request === request) this.request = null;
    }
  }

  dispose(): void {
    const request = this.request;
    this.request = null;
    request?.abort(cancelled());
    this.cancelPlayback?.();
    this.cancelPlayback = null;
    this.overlay?.remove();
    this.overlay = null;
  }

  private showVideo(url: string, label: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const overlay = document.createElement("div");
      overlay.className = "whp-cinematic";
      const debug = import.meta.env.DEV && new URLSearchParams(window.location.search).get("debug") === "1";
      overlay.innerHTML = `<div class="whp-cinematic__frame">${debug ? `<div class="whp-cinematic__eyebrow">LOCKED FORMAL CINEMATIC</div>` : ""}<video webkit-playsinline playsinline preload="auto" aria-label="${label}"></video><div class="whp-cinematic__caption"><span>${label}</span><button type="button" data-play hidden>播放</button><button type="button" data-skip>跳过</button></div></div>`;
      const video = overlay.querySelector("video");
      const play = overlay.querySelector<HTMLButtonElement>("[data-play]");
      const skip = overlay.querySelector<HTMLButtonElement>("[data-skip]");
      if (!video || !play || !skip) return reject(new Error("CG播放器初始化失败。"));
      let settled = false;
      const finish = (error?: Error): void => {
        if (settled) return;
        settled = true;
        video.onended = null;
        video.onerror = null;
        play.removeEventListener("click", start);
        skip.removeEventListener("click", skipVideo);
        video.pause();
        video.removeAttribute("src");
        video.load();
        overlay.remove();
        if (this.overlay === overlay) this.overlay = null;
        if (this.cancelPlayback === cancel) this.cancelPlayback = null;
        if (error) reject(error); else resolve();
      };
      const start = (): void => {
        if (settled) return;
        play.hidden = true;
        video.play().catch((error: unknown) => {
          if (settled) return;
          if (error instanceof Error && error.name === "NotAllowedError") {
            // Phones may require a fresh gesture after asynchronous verification.
            play.hidden = false;
            play.focus();
          } else {
            finish(new Error("锁定CG播放失败；为保持完整性，剧情未推进。"));
          }
        });
      };
      const skipVideo = (): void => finish();
      const cancel = (): void => finish(cancelled());
      this.cancelPlayback = cancel;
      video.src = url;
      video.onended = skipVideo;
      video.onerror = () => finish(new Error("锁定CG播放失败；为保持完整性，剧情未推进。"));
      play.addEventListener("click", start);
      skip.addEventListener("click", skipVideo);
      document.body.appendChild(overlay);
      this.overlay = overlay;
      start();
    });
  }

  private showBlock(message: string): void {
    this.overlay?.remove();
    const overlay = document.createElement("div");
    overlay.className = "whp-cinematic whp-cinematic--blocked";
    overlay.innerHTML = `<section class="whp-block-card"><img src="${ASSETS.mark}" alt="" /><h2>暂时无法播放开场</h2><p data-error></p><button type="button">返回标题</button></section>`;
    const text = overlay.querySelector("[data-error]");
    if (text) text.textContent = message;
    overlay.querySelector("button")?.addEventListener("click", () => {
      overlay.remove();
      if (this.overlay === overlay) this.overlay = null;
    }, { once: true });
    document.body.appendChild(overlay);
    this.overlay = overlay;
  }
}
