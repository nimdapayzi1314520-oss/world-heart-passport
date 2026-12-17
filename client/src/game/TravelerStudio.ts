import { ASSETS } from "./assets";
import { AVATAR_OPTIONS, avatarHairOptions, normalizeAvatar, type AvatarDescriptor } from "./AvatarDescriptor";
import { AvatarPreview } from "./AvatarPreview";
import type { GameSave } from "./GameState";

type Selection = "gender" | "faceId" | "skinTone" | "hairId" | "hairColor" | "outfitId" | "shoeId";
type Page = "identity" | "style" | "outfit";
type StudioCallbacks = {
  onCreate: (name: string, avatar: AvatarDescriptor) => void;
  onDraft?: (name: string, avatar: AvatarDescriptor) => void;
  onReturnToTitle: () => void;
};

const values: Record<string, string> = {
  male: "男性", female: "女性", male_face_a: "脸型 A", male_face_b: "脸型 B", female_face_a: "脸型 A", female_face_b: "脸型 B",
  light: "浅色", medium: "中等", deep: "深色", short_clean: "短发", side_part: "侧分", soft_bob: "短波波", tied_back: "束发",
  black: "黑色", brown: "棕色", dark_ash: "灰棕", blonde: "金色", travel_denim: "旅行牛仔", smart_casual: "都会休闲",
  street_layer: "街头叠穿", travel_boot: "旅行靴", smart_loafer: "休闲皮鞋", street_sneaker: "运动鞋",
};
const swatches: Record<string, string> = {
  light: "#e7b89c", medium: "#ae745b", deep: "#774537", black: "#171923", brown: "#653e2c",
  dark_ash: "#514d53", blonde: "#d9b378", travel_denim: "#305782", smart_casual: "#894830", street_layer: "#297268",
  travel_boot: "#654032", smart_loafer: "#171b20", street_sneaker: "#ede8db",
};

// One source is excluded by the existing local SHA-256 gate. Never offer that
// pair, silently swap a previously selected outfit, or promote a candidate here.
export function studioAvatar(raw: AvatarDescriptor): AvatarDescriptor {
  const avatar = normalizeAvatar(raw);
  if (avatar.gender === "male" && avatar.hairId === "short_clean" && avatar.outfitId === "travel_denim") {
    avatar.hairId = "side_part";
  }
  if (avatar.gender === "female" && avatar.hairId === "soft_bob" && avatar.outfitId === "travel_denim") {
    avatar.hairId = "tied_back";
  }
  return avatar;
}

export function studioChoice(current: AvatarDescriptor, key: Selection, value: string): AvatarDescriptor {
  const next = { ...current, [key]: value };
  if (key === "gender" && value !== current.gender) {
    const variant = current.faceId.endsWith("_b") ? "b" : "a";
    next.faceId = value + "_face_" + variant;
    next.hairId = avatarHairOptions(value === "female" ? "female" : "male")[0];
  }
  return studioAvatar(next);
}

export function createTravelerStudio(root: HTMLElement, save: GameSave, cb: StudioCallbacks): AvatarPreview {
  let avatar = studioAvatar(save.avatar);
  let page: Page = "identity";
  root.innerHTML = `<main class="whp-studio">
    <section class="whp-studio__sheet">
      <header>
        <img src="${ASSETS.mark}" alt=""/>
        <div><p>TRAVELER REGISTRY　/　01</p><h1>创建旅行者</h1></div>
        <button type="button" data-return>返回标题</button>
      </header>
      <div class="whp-studio__portrait whp-creator__preview" data-player-state="loading">
        <canvas aria-label="旅行者立体预览"></canvas>
        <div class="whp-creator__loading" role="status"><i aria-hidden="true"></i><span>正在加载旅行者…</span></div>
        <div class="whp-studio__views" aria-label="预览距离">
          <button type="button" data-view="body" aria-pressed="true">全身</button>
          <button type="button" data-view="face" aria-pressed="false">近看</button>
        </div>
        <small>↔　拖动旋转</small>
      </div>
      <section class="whp-studio__controls">
        <nav aria-label="创建选项">
          <button type="button" aria-pressed="true" data-page="identity">身份</button>
          <button type="button" aria-pressed="false" data-page="style">面容与发型</button>
          <button type="button" aria-pressed="false" data-page="outfit">穿搭</button>
        </nav>
        <div class="whp-studio__area">
          <label class="whp-studio__name">旅行者姓名<input aria-label="旅行者姓名" maxlength="16" autocomplete="off" name="playerName" /></label>
          <div data-groups></div>
        </div>
      </section>
      <footer><span>NEW YORK　·　DAY 1</span><button type="button" data-confirm disabled>确认旅行者　→</button></footer>
    </section></main>`;
  const studio = root.querySelector<HTMLElement>(".whp-studio")!;
  const stage = studio.querySelector<HTMLElement>(".whp-studio__portrait")!;
  const confirm = studio.querySelector<HTMLButtonElement>("[data-confirm]")!;
  confirm.setAttribute("aria-label", "确认旅行者");
  const name = studio.querySelector<HTMLInputElement>("input[name=playerName]")!;
  name.value = save.playerName;
  studio.style.setProperty("--departure", `url("${ASSETS.firstDepartureCover}")`);
  const draft = () => cb.onDraft?.(name.value, avatar);
  const preview = new AvatarPreview(stage.querySelector("canvas")!, avatar, (state) => {
    stage.dataset.playerState = state;
    confirm.disabled = state !== "ready";
    const hint = stage.querySelector<HTMLElement>(".whp-creator__loading span")!;
    hint.textContent = state === "fallback" ? "这套搭配未能加载，请换一套或重试。" : "正在加载旅行者…";
  });
  const frame = (mode: "face" | "body") => {
    studio.querySelectorAll<HTMLButtonElement>("[data-view]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === mode)));
    preview.frame(mode === "face");
  };
  const groups = studio.querySelector<HTMLElement>("[data-groups]")!;
  const choices = (key: Selection, caption: string, options: readonly string[]) => {
    const items = options.map(value => {
      const tint = swatches[value];
      const blocked = avatar.gender === "male" && (value === "short_clean" && avatar.outfitId === "travel_denim" ||
        value === "travel_denim" && avatar.hairId === "short_clean");
      return `<button type="button" data-key="${key}" data-value="${value}" aria-pressed="${avatar[key] === value}" ${blocked ? "disabled" : ""}>
        ${tint ? '<i style="--tone:' + tint + '" aria-hidden="true"></i>' : ""}${values[value]}</button>`;
    });
    return `<fieldset class="whp-studio__${key}"><legend>${caption}</legend><div>${items.join("")}</div></fieldset>`;
  };
  const render = () => {
    studio.querySelectorAll<HTMLButtonElement>("[data-page]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.page === page)));
    name.parentElement!.hidden = page !== "identity";
    if (page === "identity") {
      groups.innerHTML = choices("gender", "性别", ["male", "female"]) +
        choices("skinTone", "肤色", AVATAR_OPTIONS.skinTones);
    } else if (page === "style") {
      groups.innerHTML = choices("faceId", "脸型", avatar.gender === "female" ? AVATAR_OPTIONS.femaleFaces : AVATAR_OPTIONS.maleFaces) +
        choices("hairId", "发型", avatarHairOptions(avatar.gender)) + choices("hairColor", "发色", AVATAR_OPTIONS.hairColors) +
        (avatar.gender === "male" && avatar.outfitId === "travel_denim" ? "<p>选择短发前，请先换下旅行牛仔。</p>" : "");
    } else {
      groups.innerHTML = choices("outfitId", "服装", AVATAR_OPTIONS.outfits) + choices("shoeId", "鞋履", AVATAR_OPTIONS.shoes) +
        `<label class="whp-studio__strap"><input type="checkbox" name="passport_strap"${avatar.accessories.includes("passport_strap") ? " checked" : ""}/>护照肩带</label>` +
        (avatar.hairId === "short_clean" ? "<p>旅行牛仔目前只支持侧分。</p>" : "");
    }
  };
  name.addEventListener("input", draft);
  groups.addEventListener("change", e => {
    if (e.target instanceof HTMLInputElement && e.target.name === "passport_strap") {
      avatar = { ...avatar, accessories: e.target.checked ? ["passport_strap"] : [] };
      preview.setAvatar(avatar);
      draft();
    }
  });
  studio.addEventListener("click", e => {
    const b = e.target instanceof Element ? e.target.closest<HTMLButtonElement>("button") : null;
    if (!b || b.disabled) return;
    if (b.dataset.page) {
      page = b.dataset.page as Page;
      render();
      frame(page === "style" ? "face" : "body");
      studio.querySelector(".whp-studio__area")!.scrollTop = 0;
    } else if (b.dataset.view) frame(b.dataset.view === "face" ? "face" : "body");
    else if (b.dataset.key && b.dataset.value) {
      const key = b.dataset.key as Selection;
      if (avatar[key] === b.dataset.value && stage.dataset.playerState !== "fallback") return;
      avatar = studioChoice(avatar, key, b.dataset.value);
      draft();
      render();
      groups.querySelector<HTMLButtonElement>(`[data-key="${key}"][aria-pressed=true]`)?.focus({ preventScroll: true });
      preview.setAvatar(avatar);
    } else if (b.hasAttribute("data-return")) cb.onReturnToTitle();
    else if (b === confirm) cb.onCreate(name.value, avatar);
  });
  render();
  return preview;
}
