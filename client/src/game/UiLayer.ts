/** 黄昏护照：轻量HUD沿视野边缘出现，城市与真实三维行动保持视觉主导。 */
import { dayOnePreview } from "./DayOnePreview";
import { ASSETS } from "./assets";
import { AVATAR_OPTIONS, avatarHairOptions, defaultAvatar, type AvatarDescriptor, type AvatarGender } from "./AvatarDescriptor";
import { AvatarPreview } from "./AvatarPreview";
import { bindTouchControls, type TouchInput } from "./CameraInput";
import { createTravelerStudio } from "./TravelerStudio";
import { showDayOnePassport } from "./PassportPanel";
import { passportEntries, type TravelChoice } from "./DayOnePassport";
import { DAY1_TASK_ORDER } from "./GameFoundation";
import type { GameSave, GameStage } from "./GameState";
import type { GameSettings } from "./SaveContract";
import type { PreloadState } from "./ScenePreloader";
import type { FormalAssetReadiness } from "./assets/formalAssetReadiness";
import { formatFormalAssetInspector } from "./FormalAssetInspector";
import { CANONICAL_TITLE_EN, CANONICAL_TITLE_ZH } from "./BrandIdentity";

type UiCallbacks = {
  onWalk?: () => void;
  onPassport?: () => void;
  onNewGame: () => void;
  onBeginJourney: () => void;
  onContinue: () => void;
  onCreate: (name: string, avatar: AvatarDescriptor) => void;
  onDraft?: (name: string, avatar: AvatarDescriptor) => void;
  onInteract: () => void;
  touchInput: TouchInput;
  onReset: () => void;
  onReturnToTitle: () => void;
  onPause: () => void;
  onResume: () => void;
  onSettingsChange: (patch: Partial<GameSettings>) => void;
};

const stageMeta: Record<Exclude<GameStage, "start" | "travel_departure" | "creator" | "butler_cg" | "arrival_cg" | "complete">, { kicker: string; title: string; task: string }> = {
  study: { kicker: "TRAVEL STUDY", title: "旅程书房", task: "与管家交谈，开启第一次出发。" },
  harbor: { kicker: "NEW YORK · DAY 1", title: "纽约港", task: "沿码头前行，前往曼哈顿。" },
  times_square: { kicker: "NEW YORK · EVENING", title: "时代广场", task: "走过斑马线，找拍照的 Davis。" },
  hotel_lobby: { kicker: "HEARTLINE HOTEL", title: "酒店大堂", task: "前往前台办理入住。" },
  hotel_room: { kicker: "HEARTLINE HOTEL", title: "你的房间", task: "在旅行桌前收好护照和行李。" },
};

export class UiLayer {
  private root: HTMLDivElement;
  private touchControls?: ReturnType<typeof bindTouchControls>;
  private avatarPreview: AvatarPreview | null = null;
  private confirmOverlay: HTMLDivElement | null = null;
  private transitionOverlay: HTMLDivElement | null = null;
  private transitionStartedAt = 0;
  private transitionTimeout: number | null = null;

  constructor(private readonly callbacks: UiCallbacks) {
    this.root = document.createElement("div");
    this.root.className = "whp-ui";
    document.body.appendChild(this.root);
  }

  render(save: GameSave, prompt?: { title: string; detail: string; action: () => void }): void {
    this.clearControls();
    if (save.stage === "start") return this.renderStart(save);
    if (save.stage === "travel_departure") return this.renderDeparture();
    if (save.stage === "creator") return this.renderCreator(save);
    if (save.stage === "complete") return this.renderComplete(save);
    if (save.stage === "butler_cg" || save.stage === "arrival_cg") {
      this.root.innerHTML = "";
      return;
    }
    this.renderHud(save, prompt);
  }

  setGuidance(text: string | null, status?: { bearing: number; arrived: boolean; walking: boolean; memory?: string }): void {
    const bar = this.root.querySelector<HTMLElement>(".whp-objective-guidance");
    if (!bar) return;
    if (bar.hidden !== !text) bar.hidden = !text;
    if (!text) return;
    const hint = this.root.querySelector<HTMLElement>(".whp-place span");
    if (hint?.dataset.task) {
      const active = status?.memory || hint.dataset.task;
      if (hint.textContent !== active) hint.textContent = active;
    }
    const label = bar.querySelector("b")!;
    if (label.textContent !== text) label.textContent = text;
    const angle = status && !status.arrived ? Math.round(status.bearing * 180 / Math.PI) : 0;
    const compass = bar.querySelector<HTMLElement>(".whp-compass")!;
    const state = !status ? "off" : status.arrived ? "arrived" : "navigate";
    if (compass.dataset.state !== state) compass.dataset.state = state;
    const turn = angle + "deg";
    if (compass.style.getPropertyValue("--bearing") !== turn) compass.style.setProperty("--bearing", turn);
    const walk = bar.querySelector("button");
    if (walk) {
      const hide = !status || status.arrived;
      if (walk.hidden !== hide) walk.hidden = hide;
      const caption = status?.walking ? "停止步行" : "步行前往";
      if (walk.textContent !== caption) walk.textContent = caption;
    }
  }

  // Keep captured touch controls mounted while crossing interaction boundaries.
  setPrompt(prompt?: { title: string; detail: string }): void {
    const panel = this.root.querySelector<HTMLElement>(".whp-interact");
    if (!panel) return;
    panel.hidden = !prompt;
    if (prompt) {
      panel.querySelector("b")!.textContent = prompt.title;
      panel.querySelector("small")!.textContent = prompt.detail;
    }
  }

  setFormalAssetInspector(assets: FormalAssetReadiness[], formal3DReady: boolean, runtimeDetails: string[] = []): void {
    let inspector = this.root.querySelector<HTMLElement>(".whp-formal-inspector");
    if (!inspector) {
      inspector = document.createElement("aside");
      inspector.className = "whp-formal-inspector";
      inspector.setAttribute("aria-live", "polite");
      this.root.appendChild(inspector);
    }
    const text = formatFormalAssetInspector(assets, formal3DReady, runtimeDetails);
    if (inspector.textContent !== text) inspector.textContent = text;
  }

  setStage5ReviewInspector(text: string): void {
    let inspector = this.root.querySelector<HTMLElement>(".whp-stage5-inspector");
    if (!inspector) {
      inspector = document.createElement("aside");
      inspector.className = "whp-stage5-inspector";
      inspector.setAttribute("aria-live", "polite");
      this.root.appendChild(inspector);
    }
    if (inspector.textContent !== text) inspector.textContent = text;
  }

  clearStage5ReviewInspector(): void {
    this.root.querySelector<HTMLElement>(".whp-stage5-inspector")?.remove();
  }

  showTitle(save: GameSave, canContinue: boolean): void {
    this.clearControls();
    this.renderStart(save, canContinue);
  }

  beginTransition(stage: GameStage): void {
    this.removeTransitionOverlay();
    const copy: Partial<Record<GameStage, { eyebrow: string; title: string }>> = {
      travel_departure: { eyebrow: "FIRST DEPARTURE", title: "准备启程" },
      creator: { eyebrow: "TRAVELER REGISTRY", title: "确认旅行者" },
      butler_cg: { eyebrow: "PASSPORT HANDOVER", title: "管家正在等候" },
      arrival_cg: { eyebrow: "NEW YORK · DAY 1", title: "跨越海岸线" },
      harbor: { eyebrow: "GOLDEN HOUR", title: "抵达纽约港" },
      times_square: { eyebrow: "MANHATTAN · EVENING", title: "走入城市" },
      hotel_lobby: { eyebrow: "HEARTLINE HOTEL", title: "今晚的落脚处" },
      hotel_room: { eyebrow: "HEARTLINE HOTEL", title: "前往房间" },
      complete: { eyebrow: "NEW YORK · DAY 1", title: "写入护照" },
      start: { eyebrow: "WORLD HEART PASSPORT", title: "返回旅程起点" },
    };
    const label = copy[stage] ?? { eyebrow: "WORLD HEART PASSPORT", title: "旅程继续" };
    const overlay = document.createElement("div");
    overlay.className = "whp-scene-transition";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");
    overlay.innerHTML = `<div><span>${label.eyebrow}</span><b>${label.title}</b><i></i></div>`;
    document.body.appendChild(overlay);
    this.transitionOverlay = overlay;
    this.transitionStartedAt = performance.now();
    // A failed asset promise must never strand the traveler behind a long veil.
    this.transitionTimeout = window.setTimeout(() => this.endTransition(), 2200);
  }

  endTransition(): void {
    const overlay = this.transitionOverlay;
    if (!overlay) return;
    if (this.transitionTimeout !== null) window.clearTimeout(this.transitionTimeout);
    this.transitionTimeout = null;
    const wait = Math.max(0, 180 - (performance.now() - this.transitionStartedAt));
    window.setTimeout(() => {
      if (this.transitionOverlay !== overlay) return;
      overlay.classList.add("is-leaving");
      window.setTimeout(() => {
        if (this.transitionOverlay === overlay) this.transitionOverlay = null;
        overlay.remove();
      }, 340);
    }, wait);
  }

  showPassport(save: GameSave, travel: (choice: TravelChoice) => void): void {
    this.clearControls();
    showDayOnePassport(this.root, save, this.callbacks.onResume, travel);
  }

  showPause(save: GameSave, preload?: PreloadState): void {
    this.clearControls();
    this.root.querySelector(".whp-pause")?.remove();
    const settings = save.settings;
    const resourceState = preload?.status === "blocked" ? "场景清单需要修复" : preload?.status === "loading" || preload?.status === "declared" ? "正在准备下一场景" : preload?.status === "ready" && preload.fallbackAssets.length ? "下一场景可玩 · 正式资源缺失时启用代理" : preload?.status === "ready" ? "下一场景关键资源已就绪" : "按旅程进度准备资源";
    const panel = document.createElement("main");
    panel.className = "whp-pause";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-labelledby", "whp-pause-title");
    const volume = (label: string, key: "bgmVolume" | "ambientVolume" | "sfxVolume" | "voiceVolume") => `<label class="whp-setting"><span>${label}<output>${settings[key]}</output></span><input type="range" min="0" max="100" step="1" value="${settings[key]}" data-setting="${key}" aria-label="${label}" /></label>`;
    panel.innerHTML = `<section class="whp-pause__panel"><header><div><p class="whp-kicker">JOURNEY MENU · AUTO SAVED</p><h1 id="whp-pause-title">暂停旅程</h1></div><span>ESC / P</span></header><div class="whp-pause__journey"><p class="whp-pause__location">${save.playerName} · NEW YORK DAY 1</p><p class="whp-runtime-state"><i class="${preload?.status === "blocked" ? "is-blocked" : ""}"></i>${resourceState}</p></div><div class="whp-settings-grid">${volume("背景音乐", "bgmVolume")}${volume("环境声音", "ambientVolume")}${volume("互动音效", "sfxVolume")}${volume("角色语音", "voiceVolume")}</div><div class="whp-settings-options"><label>文字速度<select data-setting="textSpeed" aria-label="文字速度"><option value="slow"${settings.textSpeed === "slow" ? " selected" : ""}>慢速</option><option value="normal"${settings.textSpeed === "normal" ? " selected" : ""}>标准</option><option value="fast"${settings.textSpeed === "fast" ? " selected" : ""}>快速</option></select></label><label class="whp-toggle"><input type="checkbox" data-setting="skipRead"${settings.skipRead ? " checked" : ""} /><span>允许跳过已读文本</span></label><label class="whp-toggle"><input type="checkbox" data-setting="autoPlay"${settings.autoPlay ? " checked" : ""} /><span>自动播放对话</span></label></div><div class="whp-pause__actions"><button type="button" class="whp-primary" data-resume>继续旅程</button><button type="button" class="whp-quiet" data-title>保存并返回标题</button></div><small>当前 Day 1 进度与设置已自动保存在本机。</small></section>`;
    this.root.appendChild(panel);
    panel.querySelectorAll<HTMLInputElement>("input[type=range][data-setting]").forEach((control) => control.addEventListener("input", () => {
      const key = control.dataset.setting as "bgmVolume" | "ambientVolume" | "sfxVolume" | "voiceVolume";
      const output = control.closest("label")?.querySelector("output");
      if (output) output.textContent = control.value;
      this.callbacks.onSettingsChange({ [key]: Number(control.value) });
    }));
    panel.querySelector<HTMLSelectElement>('select[data-setting="textSpeed"]')?.addEventListener("change", (event) => {
      const textSpeed = (event.currentTarget as HTMLSelectElement).value as GameSettings["textSpeed"];
      this.callbacks.onSettingsChange({ textSpeed });
    });
    panel.querySelectorAll<HTMLInputElement>('input[type=checkbox][data-setting]').forEach((control) => control.addEventListener("change", () => {
      const key = control.dataset.setting as "skipRead" | "autoPlay";
      this.callbacks.onSettingsChange({ [key]: control.checked });
    }));
    panel.querySelector("[data-resume]")?.addEventListener("click", this.callbacks.onResume);
    panel.querySelector("[data-title]")?.addEventListener("click", this.callbacks.onReturnToTitle);
    panel.querySelector<HTMLButtonElement>("[data-resume]")?.focus();
  }

  say(speaker: string, text: string, next: (() => void) | null): void {
    this.clearControls();
    const prior = this.root.querySelector(".whp-dialogue");
    prior?.remove();
    const panel = document.createElement("section");
    panel.className = "whp-dialogue";
    panel.innerHTML = `<p class="whp-dialogue__speaker">${speaker}</p><p class="whp-dialogue__text">${text}</p><button type="button">继续</button>`;
    panel.querySelector("button")?.addEventListener("click", () => {
      panel.remove();
      next?.();
    });
    this.root.appendChild(panel);
  }

  choose(speaker: string, text: string, choices: Array<{ id: string; label: string; tone: string; onSelect: () => void }>): void {
    const prior = this.root.querySelector(".whp-dialogue");
    prior?.remove();
    const panel = document.createElement("section");
    panel.className = "whp-dialogue whp-dialogue--choice";
    panel.innerHTML = `<div class="whp-dialogue__topline"><p class="whp-dialogue__speaker">${speaker}</p><span>FIRST ENCOUNTER</span></div><p class="whp-dialogue__text">${text}</p><p class="whp-choice__hint">选择你的回应</p><div class="whp-choice-list"></div>`;
    const list = panel.querySelector(".whp-choice-list");
    choices.forEach((choice, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "whp-choice";
      button.innerHTML = `<span class="whp-choice__index">0${index + 1}</span><span class="whp-choice__copy"><b>${choice.label}</b><small>${choice.tone}</small></span><span class="whp-choice__arrow">↗</span>`;
      button.addEventListener("click", () => {
        panel.classList.add("is-selected");
        window.setTimeout(() => {
          panel.remove();
          choice.onSelect();
        }, 160);
      }, { once: true });
      list?.appendChild(button);
    });
    this.root.appendChild(panel);
    panel.querySelector<HTMLButtonElement>("button")?.focus();
  }

  toast(text: string): void {
    const previous = this.root.querySelector(".whp-toast");
    previous?.remove();
    const toast = document.createElement("div");
    toast.className = "whp-toast";
    toast.textContent = text;
    this.root.appendChild(toast);
    window.setTimeout(() => toast.remove(), 2400);
  }

  dispose(): void {
    this.clearControls();
    this.removeTransitionOverlay();
    this.root.remove();
  }

  private renderStart(_save: GameSave, canContinue = false): void {
    if (canContinue) {
      this.root.innerHTML = `<main class="whp-title whp-title--resume"><section class="whp-passport"><img class="whp-passport__mark" src="${ASSETS.mark}" alt="${CANONICAL_TITLE_ZH}徽记" /><p>${CANONICAL_TITLE_EN}</p><h1>继续旅程</h1><span>NEW YORK · DAY 1</span><button type="button" class="whp-primary" data-continue>继续旅程</button><button type="button" class="whp-quiet" data-new>新旅程</button></section></main>`;
      this.root.querySelector("[data-continue]")?.addEventListener("click", this.callbacks.onContinue);
      this.root.querySelector("[data-new]")?.addEventListener("click", () => this.showNewGameConfirm());
      return;
    }
    this.root.innerHTML = `<main class="whp-title"><div class="whp-title__atmosphere"></div><section class="whp-passport"><img class="whp-passport__mark" src="${ASSETS.mark}" alt="${CANONICAL_TITLE_ZH}徽记" /><p>${CANONICAL_TITLE_EN}</p><h1>${CANONICAL_TITLE_ZH}</h1><span>点击护照，开始旅程</span><button type="button" class="whp-primary">打开护照</button></section></main>`;
    this.root.querySelector(".whp-primary")?.addEventListener("click", this.callbacks.onNewGame);
  }

  /** 游戏内确认框（Day One 视觉：深海军蓝/护照金），替代浏览器原生弹窗。
   *  点取消 / 点遮罩 / 按 Esc 都只关闭确认框，绝不触发 onNewGame。 */
  private showNewGameConfirm(): void {
    this.removeConfirm();
    const overlay = document.createElement("div");
    overlay.className = "whp-confirm-overlay";
    overlay.setAttribute("role", "alertdialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "whp-confirm-title");
    overlay.setAttribute("aria-describedby", "whp-confirm-detail");
    overlay.style.cssText = "position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:20px;box-sizing:border-box;background:rgba(4,9,15,.72);backdrop-filter:blur(6px);";
    overlay.innerHTML = `<section style="width:min(400px,100%);box-sizing:border-box;text-align:center;padding:30px 28px 24px;color:#f7f0e5;background:linear-gradient(165deg,#12263c 0%,#0d1b2a 55%,#081420 100%);border:1px solid rgba(200,164,107,.65);border-radius:2px;box-shadow:30px 34px 75px rgba(0,0,0,.46),inset 0 0 0 8px rgba(200,164,107,.055);">
      <p style="margin:0;font-size:10px;letter-spacing:.34em;text-indent:.34em;color:#c8a46b;">WORLD HEART PASSPORT</p>
      <h2 id="whp-confirm-title" style="margin:14px 0 0;font-family:'Noto Serif SC',serif;font-weight:600;font-size:24px;letter-spacing:.18em;text-indent:.18em;">开始新旅程</h2>
      <p id="whp-confirm-detail" style="margin:16px 0 26px;font-size:14px;line-height:1.9;color:#d8cdb4;">开始新旅程会覆盖当前进度，是否继续？</p>
      <div style="display:flex;gap:10px;">
        <button type="button" data-confirm-cancel style="flex:1;min-height:50px;padding:12px 16px;font-family:inherit;font-size:15px;letter-spacing:.14em;cursor:pointer;color:#f7f0e5;background:rgba(16,35,48,.7);border:1px solid rgba(200,164,107,.55);border-radius:1px;">取消</button>
        <button type="button" data-confirm-ok style="flex:1;min-height:50px;padding:12px 16px;font-family:inherit;font-size:15px;font-weight:700;letter-spacing:.14em;cursor:pointer;color:#1a1408;background:linear-gradient(180deg,#d8b875,#c8a46b);border:1px solid #c8a46b;border-radius:1px;">确认开始</button>
      </div>
    </section>`;
    const cancel = () => {
      this.removeConfirm();
      this.root.querySelector<HTMLButtonElement>("[data-new]")?.focus();
    };
    overlay.querySelector("[data-confirm-cancel]")?.addEventListener("click", cancel);
    overlay.querySelector("[data-confirm-ok]")?.addEventListener("click", () => {
      this.removeConfirm();
      this.callbacks.onNewGame();
    });
    overlay.addEventListener("click", (event) => { if (event.target === overlay) cancel(); });
    overlay.addEventListener("keydown", (event) => { if (event.key === "Escape") cancel(); });
    this.root.appendChild(overlay);
    this.confirmOverlay = overlay;
    // 默认焦点落在「取消」，回车/空格不会误覆盖进度。
    overlay.querySelector<HTMLButtonElement>("[data-confirm-cancel]")?.focus();
  }

  private removeConfirm(): void {
    this.confirmOverlay?.remove();
    this.confirmOverlay = null;
  }

  private renderDeparture(): void {
    this.root.innerHTML = `<main class="whp-departure-page"><div class="whp-departure-page__cover" style="background-image:url('${ASSETS.firstDepartureCover}')"></div><div class="whp-departure-page__route" aria-hidden="true"></div><section><p class="whp-kicker">WORLD HEART PASSPORT · FIRST DEPARTURE</p><h1>启程之前，先打开世界。</h1><p>从云层、海岸线与山海之间抵达纽约。先选定你的旅行者。</p><div class="whp-departure-page__vehicles" aria-label="首次出发的旅途画面"><figure><div class="whp-departure-page__vehicle-art whp-departure-page__vehicle-art--air" style="background-image:url('${ASSETS.firstDepartureCover}')"></div><figcaption><b>客机</b><small>跨越大西洋</small></figcaption></figure><figure><div class="whp-departure-page__vehicle-art whp-departure-page__vehicle-art--sea" style="background-image:url('${ASSETS.firstDepartureCover}')"></div><figcaption><b>邮轮</b><small>驶向纽约海岸</small></figcaption></figure><figure><div class="whp-departure-page__vehicle-art whp-departure-page__vehicle-art--rail" style="background-image:url('${ASSETS.firstDepartureCover}')"></div><figcaption><b>高铁</b><small>穿行山海之间</small></figcaption></figure></div><button type="button" class="whp-primary">进入旅行者创建</button></section></main>`;
    this.root.querySelector(".whp-primary")?.addEventListener("click", this.callbacks.onBeginJourney);
  }

  private renderCreator(save: GameSave): void {
    const localPreview = dayOnePreview();
    if (localPreview) {
      this.avatarPreview = createTravelerStudio(this.root, save, this.callbacks);
      return;
    }
    const avatar = { ...(save.avatar || defaultAvatar()) };
    const optionMarkup = (values: readonly string[], selected: string) => values.map((value) => `<option value="${value}"${value === selected ? " selected" : ""}>${this.avatarLabel(value)}</option>`).join("");
    this.root.innerHTML = `<main class="whp-creator"><section class="whp-creator__sheet"><div class="whp-creator__head"><img src="${ASSETS.mark}" alt="" /><div><p class="whp-kicker">TRAVELER REGISTRY · 01</p><h1>创建旅行者</h1></div></div><p>每一次选择都会即时更新旅行者，并带入纽约 Day 1。</p><div class="whp-creator__body"><div class="whp-creator__preview" data-player-state="loading"><canvas aria-label="旅行者立体预览"></canvas><div class="whp-creator__loading" role="status" aria-live="polite"><i aria-hidden="true"></i><span>正在加载旅行者…</span></div><span>拖动旋转预览</span></div><div class="whp-creator__controls"><div class="whp-creator__grid"><label class="whp-creator__name">旅行者姓名<input name="playerName" maxlength="16" aria-label="旅行者姓名" /></label><label>性别<select name="gender" aria-label="性别"><option value="male"${avatar.gender === "male" ? " selected" : ""}>男性</option><option value="female"${avatar.gender === "female" ? " selected" : ""}>女性</option></select></label><label>脸型<select name="faceId" aria-label="脸型"></select></label><label>肤色<select name="skinTone" aria-label="肤色">${optionMarkup(AVATAR_OPTIONS.skinTones, avatar.skinTone)}</select></label><label>眼型<select name="eyeShape" aria-label="眼型" disabled>${optionMarkup(AVATAR_OPTIONS.eyeShapes, avatar.eyeShape)}</select></label><label>发型<select name="hairId" aria-label="发型">${optionMarkup(avatarHairOptions(avatar.gender), avatar.hairId)}</select></label><label>发色<select name="hairColor" aria-label="发色">${optionMarkup(AVATAR_OPTIONS.hairColors, avatar.hairColor)}</select></label><label>服装<select name="outfitId" aria-label="服装">${optionMarkup(AVATAR_OPTIONS.outfits, avatar.outfitId)}</select></label><label>鞋履<select name="shoeId" aria-label="鞋履">${optionMarkup(AVATAR_OPTIONS.shoes, avatar.shoeId)}</select></label></div><label class="whp-accessory"><input type="checkbox" name="passport_strap"${avatar.accessories.includes("passport_strap") ? " checked" : ""} /> 护照肩带</label></div></div><button type="button" class="whp-primary">确认旅行者</button><button type="button" class="whp-quiet">返回标题</button></section></main>`;
    this.root.querySelector<HTMLInputElement>("input[name=playerName]")!.value = save.playerName;
    const gender = this.root.querySelector<HTMLSelectElement>("select[name=gender]");
    const face = this.root.querySelector<HTMLSelectElement>("select[name=faceId]");
    const setFaces = (selected?: string) => {
      const faces = gender?.value === "female" ? AVATAR_OPTIONS.femaleFaces : AVATAR_OPTIONS.maleFaces;
      if (!face) return;
      face.innerHTML = optionMarkup(faces, selected && faces.includes(selected as never) ? selected : faces[0]);
    };
    setFaces(avatar.faceId);
    const syncVisualSelector = (select: HTMLSelectElement) => {
      const output = select.parentElement?.querySelector<HTMLOutputElement>("output[data-avatar-value]");
      if (!output) return;
      output.value = select.disabled ? "眼型调整制作中" : select.selectedOptions[0]?.textContent || select.value;
      output.dataset.current = select.value;
    };
    this.root.querySelectorAll<HTMLSelectElement>(".whp-creator__grid select").forEach((select) => {
      select.classList.add("whp-avatar-select--native");
      const navigator = document.createElement("span");
      navigator.className = "whp-avatar-selector";
      navigator.innerHTML = `<button type="button" data-step="-1" aria-label="上一个选项">‹</button><output data-avatar-value></output><button type="button" data-step="1" aria-label="下一个选项">›</button>`;
      if (select.disabled) navigator.querySelectorAll<HTMLButtonElement>("button").forEach((button) => { button.disabled = true; });
      navigator.querySelectorAll<HTMLButtonElement>("button").forEach((button) => button.addEventListener("click", () => {
        const direction = Number(button.dataset.step || 1);
        const count = select.options.length;
        if (!count) return;
        select.selectedIndex = (select.selectedIndex + direction + count) % count;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }));
      select.insertAdjacentElement("afterend", navigator);
      select.addEventListener("change", () => syncVisualSelector(select));
      syncVisualSelector(select);
    });
    const descriptorFromForm = (): AvatarDescriptor => {
      const pick = (name: string) => this.root.querySelector<HTMLSelectElement>(`select[name=${name}]`)?.value;
      const descriptor = defaultAvatar((pick("gender") === "female" ? "female" : "male") as AvatarGender);
      descriptor.faceId = pick("faceId") || descriptor.faceId;
      descriptor.skinTone = (pick("skinTone") || descriptor.skinTone) as AvatarDescriptor["skinTone"];
      descriptor.eyeShape = (pick("eyeShape") || descriptor.eyeShape) as AvatarDescriptor["eyeShape"];
      descriptor.hairId = pick("hairId") || descriptor.hairId;
      descriptor.hairColor = (pick("hairColor") || descriptor.hairColor) as AvatarDescriptor["hairColor"];
      descriptor.outfitId = (pick("outfitId") || descriptor.outfitId) as AvatarDescriptor["outfitId"];
      descriptor.shoeId = (pick("shoeId") || descriptor.shoeId) as AvatarDescriptor["shoeId"];
      descriptor.accessories = this.root.querySelector<HTMLInputElement>("input[name=passport_strap]")?.checked ? ["passport_strap"] : [];
      return descriptor;
    };
    const previewCanvas = this.root.querySelector<HTMLCanvasElement>(".whp-creator__preview canvas");
    if (previewCanvas) this.avatarPreview = new AvatarPreview(previewCanvas, avatar, (state) => {
      const stage = previewCanvas.closest<HTMLElement>(".whp-creator__preview");
      if (!stage) return;
      stage.dataset.playerState = state;
      const label = stage.querySelector(".whp-creator__loading span");
      if (label) label.textContent = state === "fallback" ? "角色模型暂不可用，仍可继续创建" : "正在加载旅行者…";
    });
    const refreshPreview = () => {
      this.avatarPreview?.setAvatar(descriptorFromForm());
    };
    gender?.addEventListener("change", () => {
      setFaces();
      if (face) syncVisualSelector(face);
      const hair = this.root.querySelector<HTMLSelectElement>("select[name=hairId]");
      if (hair) {
        const choices = avatarHairOptions(gender.value === "female" ? "female" : "male");
        const selected = choices.some((choice) => choice === hair.value) ? hair.value : choices[0];
        hair.innerHTML = optionMarkup(choices, selected);
        syncVisualSelector(hair);
      }
    });
    this.root.querySelectorAll("select, input[name=passport_strap]").forEach((control) => control.addEventListener("change", refreshPreview));
    this.root.querySelector(".whp-primary")?.addEventListener("click", () => {
      const name = this.root.querySelector<HTMLInputElement>("input[name=playerName]")?.value || "旅行者";
      this.callbacks.onCreate(name, descriptorFromForm());
    });
    this.root.querySelector(".whp-quiet")?.addEventListener("click", this.callbacks.onReturnToTitle);
  }

  private renderHud(save: GameSave, prompt?: { title: string; detail: string }): void {
    const meta = stageMeta[save.stage as keyof typeof stageMeta];
    const progress = DAY1_TASK_ORDER.filter((id) => save.foundation.tasks[id]?.status === "complete").length;
    const activeTask = Object.values(save.foundation.tasks).find((task) => task.dayId === 1 && task.status === "active" && !task.optional);
    const debug = new URLSearchParams(window.location.search).get("debug") === "1";
    const task = save.stage === "times_square" && save.day1.met_davis_day1 ? "告别 Davis，前往酒店入住。"
      : save.stage === "hotel_lobby" && save.day1.hotelCheckInComplete ? "带上房卡，乘电梯上楼。"
      : save.stage === "hotel_room" && save.day1.roomSettled ? save.day1.windowMomentSeen ? "回到房门前，结束今天的旅程。" : "可以先去窗边看夜景，再回房门。"
      : meta.task;
    const canOpenBook = !!this.callbacks.onPassport && save.stage !== "study";
    const chip = canOpenBook ? "button" : "div";
    const touchControls = this.callbacks.touchInput.supportsTouch ? `<div class="whp-touch" aria-label="触控移动"><button type="button" aria-label="向前移动" data-move="0,-1">↑</button><div><button type="button" aria-label="向左移动" data-move="-1,0">←</button><button type="button" aria-label="向右移动" data-move="1,0">→</button></div><button type="button" aria-label="向后移动" data-move="0,1">↓</button></div><div class="whp-touch-look" aria-label="触控镜头" data-touch-look>拖动镜头</div>` : "";
    this.root.innerHTML = `<div class="whp-vignette"></div><header class="whp-hud"><div class="whp-place"><p>${meta.kicker}</p><h1>${meta.title}</h1><span data-task="${task}">${task}</span></div><div class="whp-hud__actions"><button type="button" class="whp-pause-chip" aria-label="暂停旅程"><b>Ⅱ</b><span>暂停</span></button><${chip} class="whp-passport-chip" aria-label="护照进度" ${canOpenBook ? 'type="button" aria-haspopup="dialog"' : ""}><img src="${ASSETS.mark}" alt="" /><span><b>护照进度</b><small>${progress} / ${DAY1_TASK_ORDER.length}</small></span></${chip}></div></header>
      <aside class="whp-objective-guidance" hidden>
        <span class="whp-compass" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2 21 22 12 17 3 22Z" fill="currentColor"/></svg></span>
        <b aria-live="polite"></b>
      </aside><aside class="whp-route-ledger" aria-label="Day 1旅程记录"><span>DAY 1 / NEW YORK</span><b>${activeTask?.journalTitle || `${progress} 项记录`}</b></aside><section class="whp-interact" hidden><span class="whp-key">E</span><div><b></b><small></small></div><button type="button">互动</button></section>${touchControls}${debug ? `<button type="button" class="whp-reset">重新开始</button>` : ""}`;
    this.setPrompt(prompt);
    // Mouse/touch interaction must use the same GameWorld entry point as E/Space.
    // Calling promptAction directly skips PlayerController.playInteraction(),
    // which would advance the story without playing the formal Interact clip.
    this.root.querySelector(".whp-interact button")?.addEventListener("click", this.callbacks.onInteract);
    if (this.callbacks.onWalk) {
      const walk = document.createElement("button");
      walk.textContent = "步行前往";
      walk.type = "button";
      walk.onclick = this.callbacks.onWalk;
      this.root.querySelector(".whp-objective-guidance")?.append(walk);
    }
    if (canOpenBook) this.root.querySelector(".whp-passport-chip")?.addEventListener("click", this.callbacks.onPassport!);
    this.root.querySelector(".whp-pause-chip")?.addEventListener("click", this.callbacks.onPause);
    this.root.querySelector(".whp-reset")?.addEventListener("click", this.callbacks.onReset);
    if (touchControls) this.touchControls = bindTouchControls(this.root, this.callbacks.touchInput);
  }

  private renderComplete(save: GameSave): void {
    const book = passportEntries(save);
    const memories = book.souvenirs.filter(entry => save.day1[entry.flag]).map(entry => entry.label);
    const souvenirText = memories.length ? " · " + memories.join(" · ") : "";
    this.root.innerHTML = `<main class="whp-complete"><section><img src="${ASSETS.mark}" alt="" /><p class="whp-kicker">PASSPORT STAMP · NEW YORK</p><h1>DAY 1 COMPLETE</h1><p><span data-name></span>，你已经抵达、走过街头，并在纽约度过了第一晚。</p><p class="whp-complete__ledger"><b>护照已收录</b><span>DAY 1 印章${souvenirText}</span></p><div class="whp-stamp">NEW YORK<br /><small>DAY 1</small></div><button type="button" class="whp-primary">返回标题</button></section></main>`;
    this.root.querySelector("[data-name]")!.textContent = save.playerName;
    this.root.querySelector(".whp-primary")?.addEventListener("click", this.callbacks.onReturnToTitle);
  }

  resetTouchControls(): void {
    this.touchControls?.reset();
  }

  private avatarLabel(value: string): string {
    return ({ male: "男性", female: "女性", male_face_a: "男性脸型 A", male_face_b: "男性脸型 B", female_face_a: "女性脸型 A", female_face_b: "女性脸型 B", light: "浅色", medium: "中等", deep: "深色", almond: "杏仁眼", round: "圆眼", soft: "柔和眼型", short_clean: "短发", side_part: "侧分", soft_bob: "柔和短波波", tied_back: "束发", black: "黑色", brown: "棕色", dark_ash: "深灰棕", blonde: "金色", travel_denim: "Travel Denim", smart_casual: "Smart Casual", street_layer: "Street Layer", travel_boot: "旅行靴", smart_loafer: "休闲皮鞋", street_sneaker: "街头运动鞋" }[value] || value);
  }

  private clearControls(): void {
    this.removeConfirm();
    this.touchControls?.dispose();
    this.touchControls = undefined;
    this.avatarPreview?.dispose();
    this.avatarPreview = null;
  }

  private removeTransitionOverlay(): void {
    if (this.transitionTimeout !== null) window.clearTimeout(this.transitionTimeout);
    this.transitionTimeout = null;
    this.transitionOverlay?.remove();
    this.transitionOverlay = null;
  }
}
