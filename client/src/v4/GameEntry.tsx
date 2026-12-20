import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./v4.css";
import "./framework.css";
import { ARRIVAL_CG_PANELS, BUTLER_CG_PANELS, DEPARTURE_VEHICLES, FRAMEWORK_MARKER, type CinematicPanel, type DepartureVehicle } from "./Opening";
import butlerCgVideo from "./assets-cg/butler-cg-remake.mp4";
import arrivalCgVideo from "./assets-cg/arrival-cg-remake.mp4";
import butlerPoster from "./assets-cg/butler-remake.jpg";
import butlerIcon from "./assets-cg/butler-icon-remake.jpg";
import harborPanorama from "./assets-cg/harbor-remake.jpg";
import departureCover from "./assets-cg/departure-remake.jpg";
import {
  AUTOSAVE_KEY, BOOT_STEP_LABELS, SHOW_SOURCE_KEY, acquireBrowserStorage, runBootChecks,
  type BootReport, type BootSettings,
} from "./BootChecks";
import {
  SLOT_IDS, deleteSlot, exportUnreadableSlot, formatSlotTime, initialGameData, listSlotInspections,
  listSlots, quarantineSlot, restoreLastBackup, selectRecentSlot, shouldWriteAutosave, slotLabel,
  slotSummary, stampCount, writeSlot, type GameData, type SaveSlot, type SlotInspection,
} from "./SaveSystem";
import {
  BUILD_CHANNEL, CHANGELOG, CHANNEL_LABEL, GAME_VERSION, KNOWN_ISSUES, MODULES,
  RELEASE_NOTES, SAVE_SCHEMA_VERSION, completedModules, pendingModules,
} from "./Version";
import {
  cityLabel, currentObjective, leadLabel, timeLabel, travelDate, venueLabel, weatherFor,
} from "./GameView";
import {
  INTRO_STEP_COUNT, applyIntroChoice, applyIntroInteraction,
  finishIntro, firstDayScene, grantFirstStampByExploring, introStepContent,
} from "./Onboarding";
import { NINE_LEADS } from "../v3/codex/NineLeads";
import { getLore } from "../v3/codex/CharacterLore";
import {
  CITIES, DATE_SPOTS, DAY_COUNT, EARLY_END_DAY, exploreDataForCity, unlockTravelCities, TIMES_OF_DAY,
} from "../v3/codex/WorldAtlas";
import { npcsForCity, venueById, venuesForCity } from "../v3/codex/CityDepth";
import { CHAPTERS, evaluateChapter } from "../v3/systems/ChapterUnlock";
import {
  advanceTime, enterVenue, explorePlace, fastTravel, restAtVenue, syncUnlock, takePhoto,
  talkToNpc, triggerRandomEvent, venueIsOpen, type ActionResult,
} from "../v3/systems/FreeRoam";
import { areDayScenesDone, buildDayScenes } from "../v3/systems/DayScene";
import { PLAYABLE_COUNT, SIDE_ACTIVITIES, TEMPLATE_COUNT, runSideActivity, type SideActivityKind } from "../v3/systems/SideActivities";
import { type LateScene } from "../v3/systems/LateCampaign";
import { advanceStory, currentLateScene, lateDayDone } from "./StoryFlow";
import { chooseItineraryScene, nextStoryDestination, travelToNextStory } from "./CampaignItinerary";
import { CONVERGENCE_DATE_SPOT, beginDate, chooseDate, dateView, inConvergence, type DateSession } from "../v3/systems/Dates";
import { phoneContact, replyToContact } from "./PhoneChat";
import { buildWorldSceneModel } from "./WorldInteractions";
import type { WorldInteractionPoint } from "./World3DTypes";
import { resolveEnding } from "../v3/systems/Relationship";
import { showDevLinks } from "./EntryPolicy";
import {
  TEXT_SPEED_LABELS, TEXT_SPEED_MS, loadSoundSettings, loadTextSpeed,
  saveSoundSettings, saveTextSpeed, type SoundSettings, type TextSpeed,
} from "./PlayerSettings";
import { SOUND_SOURCE_NOTE, ambienceForCity, soundEngine } from "./Sound";
import {
  AVATAR_OPTIONS, avatarHairOptions, defaultAvatar, normalizeAvatar, type AvatarDescriptor,
} from "../game/AvatarDescriptor";
import {
  buildCodex, buildEndingCollectionView, buildMemoryAlbum, buildPassportBook,
  exportSaveBundle, importSaveBundle, loadEndingCollection, recordEnding,
  type EndingRecord,
} from "./Collection";
import {
  cueForLateChoiceKind, leadIdFromLines, leadIdFromSpeaker, leadLinesText,
  resolvePortraitExpression, type PortraitCue, type PortraitExpression,
} from "./PortraitExpression";
import { portraitUrl } from "./Portraits";

const DEV_LINKS = (() => {
  try { return typeof window !== "undefined" && showDevLinks(window.location.search); }
  catch { return false; }
})();

/* 旅行者创建：字段/中文标签/色板与原版 TravelerStudio 完全一致，
   数据合同复用 AvatarDescriptor，不另 invent 字段。 */
type AvatarChoiceKey = "gender" | "faceId" | "skinTone" | "hairId" | "hairColor" | "outfitId" | "shoeId";
const AVATAR_LABELS: Record<string, string> = {
  male: "男性", female: "女性", male_face_a: "脸型 A", male_face_b: "脸型 B", female_face_a: "脸型 A", female_face_b: "脸型 B",
  light: "浅色", medium: "中等", deep: "深色", short_clean: "短发", side_part: "侧分", soft_bob: "短波波", tied_back: "束发",
  black: "黑色", brown: "棕色", dark_ash: "灰棕", blonde: "金色", travel_denim: "旅行牛仔", smart_casual: "都会休闲",
  street_layer: "街头叠穿", travel_boot: "深棕", smart_loafer: "墨黑", street_sneaker: "米白",
};
const AVATAR_SWATCHES: Record<string, string> = {
  light: "#e7b89c", medium: "#ae745b", deep: "#774537", black: "#171923", brown: "#653e2c",
  dark_ash: "#514d53", blonde: "#d9b378", travel_denim: "#305782", smart_casual: "#894830", street_layer: "#297268",
  travel_boot: "#654032", smart_loafer: "#171b20", street_sneaker: "#ede8db",
};
const AVATAR_TROUSERS: Record<AvatarDescriptor["outfitId"], string> = {
  travel_denim: "#24344d", smart_casual: "#2e2a26", street_layer: "#22333a",
};

/** 剧情补写对白分段呈现（new-design）：旁白整段、角色对白带说话人，手机可读。
 *  按文字速度逐句呈现，点击可立即显示全部。 */
function ScriptLines({ lines, textSpeed = "instant" }: { lines: readonly { speaker: string; text: string }[]; textSpeed?: TextSpeed }) {
  const [shown, setShown] = useState(() => (TEXT_SPEED_MS[textSpeed] === 0 ? lines.length : 1));
  useEffect(() => {
    const ms = TEXT_SPEED_MS[textSpeed];
    if (ms === 0) { setShown(lines.length); return; }
    setShown(1);
    const timer = setInterval(() => {
      setShown((n) => {
        if (n >= lines.length) { clearInterval(timer); return n; }
        return n + 1;
      });
    }, ms);
    return () => clearInterval(timer);
  }, [lines, textSpeed]);
  return (
    <div className="v4-script" onClick={() => setShown(lines.length)} title="点击显示全部对白">
      {lines.slice(0, shown).map((l, i) => l.speaker === "旁白"
        ? <p key={i} className="v4-script-narration">{l.text}</p>
        : <p key={i} className={l.speaker === "你" ? "v4-script-line self" : "v4-script-line"}><b>{l.speaker}</b><span>「{l.text}」</span></p>)}
    </div>
  );
}

const World3DGame = lazy(() => import("./World3DGame"));

/** 3D 世界里的对白/选择覆盖层：剧情、探索、约会、活动都在世界里触发，
 *  对白框只是覆盖层，选完回到 3D，不跳回文字主界面。 */
interface WorldDialogChoice { id: string; label: string; detail?: string; primary?: boolean; onChoose: () => void }
/** 对白框旁的男主立绘（0.14.0-portraits）：说话人是九位男主之一才有，
 *  旁白/玩家/管家不带 portrait，保持原样。表情规则见 PortraitExpression.ts。 */
interface DialogPortrait { leadId: string; expression: PortraitExpression }
interface WorldDialog {
  title: string;
  subtitle?: string;
  text?: string;
  lines?: readonly { speaker: string; text: string }[];
  effects?: readonly string[];
  portrait?: DialogPortrait;
  choices: readonly WorldDialogChoice[];
}

/** 由男主 id + 线索组装立绘；leadId 为空（旁白/玩家/管家）返回 undefined。 */
function dialogPortrait(
  leadId: string | null | undefined,
  cue: PortraitCue = {},
): DialogPortrait | undefined {
  if (!leadId) return undefined;
  return { leadId, expression: resolvePortraitExpression(cue) };
}

function LeadPortrait({ portrait, className }: { portrait?: DialogPortrait; className: string }) {
  const url = portrait ? portraitUrl(portrait.leadId, portrait.expression) : undefined;
  if (!url) return null;
  return <img className={className} src={url} alt="" aria-hidden="true" draggable={false} />;
}

type Screen = "world" | "boot" | "title" | "departure" | "butler_cg" | "arrival_cg" | "menu" | "profile" | "game" | "slots" | "passport" | "codex" | "album" | "endings" | "settings" | "help" | "changelog" | "devpanel";
type Panel = "story" | "interact" | "map" | "phone" | "passport" | "codex" | "album" | "quest" | "relation" | "menu";

const PANELS: readonly (readonly [Panel, string])[] = [
  ["story", "剧情 · 对话"], ["interact", "人物互动"], ["map", "地图"], ["phone", "手机"],
  ["passport", "护照 · 印章"], ["codex", "人物图鉴"], ["album", "回忆相册"],
  ["quest", "当前任务"], ["relation", "关系 · 结局"], ["menu", "游戏菜单"],
];

export default function GameEntry() {
  // 存储对象在组件内安全获取：window.localStorage getter 本身可能抛
  // SecurityError（禁用存储），绝不能在模块初始化阶段直接读导致白屏。
  // 获取失败时进入启动失败界面（可读错误 + 重试时重新获取）。
  const [storageState, setStorageState] = useState(acquireBrowserStorage);
  const STORAGE = storageState.storage;
  const [screen, setScreen] = useState<Screen>("boot");
  const [data, setData] = useState<GameData>(() => initialGameData());
  const [slots, setSlots] = useState<readonly SaveSlot[]>([]);
  const [inspections, setInspections] = useState<readonly SlotInspection[]>([]);
  // 不可读槽的覆盖/隔离重置需二次明确确认：记录待确认的动作。
  const [confirmAction, setConfirmAction] = useState<{ id: string; action: "overwrite" | "reset" } | null>(null);
  const [boot, setBoot] = useState<BootReport | null>(null);
  const [bootProgress, setBootProgress] = useState(0);
  const [bootLabel, setBootLabel] = useState("准备启动");
  const [bootAttempt, setBootAttempt] = useState(0);
  const [settings, setSettings] = useState<BootSettings>({ autosave: true, showSource: true });
  const [panel, setPanel] = useState<Panel>("story");
  const [toast, setToast] = useState("");
  const [effects, setEffects] = useState<readonly string[]>([]);
  const [dateSession, setDateSession] = useState<DateSession | null>(null);
  const [profileName, setProfileName] = useState("");
  const [profileAvatar, setProfileAvatar] = useState<AvatarDescriptor>(() => defaultAvatar());
  const [rollbackInfo, setRollbackInfo] = useState("");
  const [soundSettings, setSoundSettings] = useState<SoundSettings>(() => loadSoundSettings(STORAGE));
  const [textSpeed, setTextSpeed] = useState<TextSpeed>(() => loadTextSpeed(STORAGE));
  const [endingCollection, setEndingCollection] = useState<EndingRecord[]>(() => loadEndingCollection(STORAGE));
  const [bundleText, setBundleText] = useState("");
  // 3D 主世界覆盖层：对白框 / 菜单面板 / 换天换城过渡。世界本身是主界面。
  const [dialog, setDialog] = useState<WorldDialog | null>(null);
  const [overlayPanel, setOverlayPanel] = useState<Panel | null>(null);
  const [transitionText, setTransitionText] = useState<string | null>(null);
  const [backTarget, setBackTarget] = useState<Screen>("menu");
  const transitionTimers = useRef<number[]>([]);
  // 刚创建档案/刚读入存档的数据不立即回写 autosave，避免覆盖已有自动存档。
  const autosaveSkipRef = useRef<GameData | null>(null);
  // autosave 槽不可读被拒写时只提示一次，避免每次状态变化刷屏。
  const autosaveBlockedRef = useRef(false);

  const notify = useCallback((text: string) => setToast(text), []);
  // 3D 世界里的提示自动消失，不长期遮挡画面。
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);
  const refreshSlots = useCallback(() => {
    if (!STORAGE) return;
    setSlots(listSlots(STORAGE));
    setInspections(listSlotInspections(STORAGE));
  }, [STORAGE]);

  // 任务 1：启动检查（真实分阶段进度、失败可重试）
  useEffect(() => {
    let cancelled = false;
    setBootProgress(0); setBootLabel("准备启动");
    if (!STORAGE) {
      setBoot({
        ok: false, progress: 0, completed: [], failedStep: "检查浏览器存储可用性",
        error: storageState.error ?? "当前环境无法访问浏览器存储", upgrade: null, slots: [], settings: { autosave: true, showSource: true },
        version: GAME_VERSION, saveSchemaVersion: SAVE_SCHEMA_VERSION,
      });
      return;
    }
    void runBootChecks(STORAGE, (p, l) => { if (!cancelled) { setBootProgress(p); setBootLabel(l); } }).then((r) => {
      if (cancelled) return;
      setBoot(r); setSlots(r.slots); setSettings(r.settings);
      setInspections(listSlotInspections(STORAGE));
      setEndingCollection(loadEndingCollection(STORAGE));
      if (r.ok) {
        setScreen("title");
        const rec = r.upgrade?.recovered ?? null;
        const unreadable = listSlotInspections(STORAGE).filter((i) => i.status === "unreadable");
        const warning = unreadable.length
          ? `注意：${unreadable.map((i) => slotLabel(i.id)).join("、")}是不可读存档，原文已保留、不会被自动覆盖，可在「选择存档」导出原文或隔离重置。`
          : "";
        setToast(`${rec ? `检测到最近有效存档：${slotSummary(rec)}，可用「继续游戏」恢复。` : (r.upgrade?.attempted ? r.upgrade.reason : "启动检查完成，可以开始新旅程。")}${warning}`);
      }
    });
    return () => { cancelled = true; };
  }, [bootAttempt, STORAGE, storageState.error]);

  // 任务 5 / 6：自动存档在每次真实状态变化后写入
  useEffect(() => {
    if ((screen !== "game" && screen !== "world") || !settings.autosave || !STORAGE) return;
    if (!shouldWriteAutosave(data, autosaveSkipRef.current)) { autosaveSkipRef.current = null; return; }
    autosaveSkipRef.current = null;
    const r = writeSlot(STORAGE, "autosave", data);
    if (r.ok) {
      autosaveBlockedRef.current = false;
      setSlots(listSlots(STORAGE));
      setInspections(listSlotInspections(STORAGE));
    } else if (r.unreadable && !autosaveBlockedRef.current) {
      // 自动存档绝不覆盖不可读原文；提示玩家去导出/隔离重置，只提示一次。
      autosaveBlockedRef.current = true;
      setInspections(listSlotInspections(STORAGE));
      setToast(`⚠ ${r.reason}。当前进度未写入自动存档槽，可手动保存到其他槽。`);
    }
  }, [data, screen, settings.autosave, STORAGE]);

  // 声音：首次用户手势解锁（浏览器自动播放策略），城市切换换环境音，
  // 对话/手机面板压低环境与音乐。
  useEffect(() => {
    const unlock = () => soundEngine.unlock(soundSettings);
    window.addEventListener("pointerdown", unlock);
    return () => window.removeEventListener("pointerdown", unlock);
  }, [soundSettings]);
  useEffect(() => { soundEngine.setCity(data.free.cityId); }, [data.free.cityId]);
  useEffect(() => {
    soundEngine.setDucked(screen === "game" && (!!dialog || !!overlayPanel || !!dateSession));
  }, [screen, dialog, overlayPanel, dateSession]);

  // 结局结算后登记跨存档结局收集（幂等）。
  useEffect(() => {
    if (!STORAGE || !data.rel.endingLocked) return;
    const r = recordEnding(STORAGE, data);
    if (r.added) {
      setEndingCollection(r.collection);
      soundEngine.play("ending");
      setToast("✓ 结局已收入结局收集，可在主菜单查看");
    }
  }, [data, STORAGE]);

  // The refreshed slot list is authoritative. A recovered boot snapshot must not
  // resurrect a slot that the player deleted after startup.
  const recent = useMemo(() => selectRecentSlot(slots), [slots]);

  const [vehicle, setVehicle] = useState<DepartureVehicle>("air");
  const startNewGame = useCallback(() => { setProfileName(""); setProfileAvatar(defaultAvatar()); setScreen("departure"); }, []);
  /** 与原版 TravelerStudio.studioChoice 相同的联动：换性别保留脸型 A/B、发型回到该性别第一款。 */
  const chooseAvatar = useCallback((key: AvatarChoiceKey, value: string) => {
    setProfileAvatar((prev) => {
      const next: AvatarDescriptor = { ...prev, [key]: value };
      if (key === "gender" && value !== prev.gender) {
        const variant = prev.faceId.endsWith("_b") ? "b" : "a";
        next.faceId = `${value}_face_${variant}`;
        next.hairId = avatarHairOptions(value === "female" ? "female" : "male")[0];
      }
      return normalizeAvatar(next);
    });
  }, []);
  const createProfile = useCallback(() => {
    const name = profileName.trim() || "旅人";
    const fresh = initialGameData(name, profileAvatar);
    autosaveSkipRef.current = fresh;
    setData(fresh);
    setEffects([]); setPanel("story"); setDialog(null); setOverlayPanel(null); setScreen("arrival_cg");
    notify(`✓ 玩家档案「${name}」已创建`);
  }, [profileName, profileAvatar, notify]);

  const loadSlot = useCallback((slot: SaveSlot) => {
    autosaveSkipRef.current = slot.data;
    setData(slot.data); setEffects([]); setPanel("story"); setDialog(null); setOverlayPanel(null); setDateSession(null); setScreen("game");
    notify(`✓ 已读取 ${slotSummary(slot)}`);
  }, [notify]);

  const continueGame = useCallback(() => {
    if (!recent) { notify("✗ 没有可用存档，请先开始新旅程"); return; }
    loadSlot(recent);
  }, [recent, loadSlot, notify]);

  const saveTo = useCallback((id: string, forceOverwriteUnreadable = false) => {
    if (!STORAGE) return;
    const r = writeSlot(STORAGE, id, data, Date.now(), { forceOverwriteUnreadable });
    if (r.ok && r.slot) { refreshSlots(); soundEngine.play("stamp"); notify(`✓ ${r.reason} · Day ${r.slot.day} · ${r.slot.cityName} · ${r.slot.route}`); }
    else { refreshSlots(); notify(`✗ ${r.reason}`); }
  }, [data, refreshSlots, notify, STORAGE]);

  const removeSlot = useCallback((id: string) => {
    if (!STORAGE) return;
    notify(deleteSlot(STORAGE, id) ? "✓ 存档槽已删除" : "✗ 该存档槽为空");
    refreshSlots();
  }, [refreshSlots, notify, STORAGE]);

  /** 导出不可读槽原文为文件，供备份/反馈；原文逐字不改。 */
  const exportRawSlot = useCallback((id: string) => {
    if (!STORAGE) return;
    const r = exportUnreadableSlot(STORAGE, id);
    if (!r.ok || r.raw === undefined) { notify(`✗ ${r.reason}`); return; }
    const url = URL.createObjectURL(new Blob([r.raw], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url; a.download = `world-heart-passport-${id}-unreadable.txt`; a.click();
    URL.revokeObjectURL(url);
    notify(`✓ ${r.reason}，已下载原文文件`);
  }, [notify, STORAGE]);

  /** 隔离并重置不可读槽：原文进隔离区保留，槽位清空后可重新使用。 */
  const resetUnreadableSlot = useCallback((id: string) => {
    if (!STORAGE) return;
    const r = quarantineSlot(STORAGE, id);
    if (r.ok && id === "autosave") autosaveBlockedRef.current = false;
    refreshSlots();
    notify(`${r.ok ? "✓" : "✗"} ${r.reason}`);
  }, [refreshSlots, notify, STORAGE]);

  /**
   * 不可读槽的覆盖/重置走二次明确确认：第一次点击只进入待确认态并说明
   * 后果，再点同一按钮才真正执行；点其他动作会切换待确认目标。
   */
  const confirmOrRun = useCallback((id: string, action: "overwrite" | "reset", run: () => void) => {
    if (confirmAction?.id === id && confirmAction.action === action) {
      setConfirmAction(null);
      run();
      return;
    }
    setConfirmAction({ id, action });
    notify(action === "overwrite"
      ? `⚠ ${slotLabel(id)}是不可读存档，覆盖将丢失其原文（建议先导出原文或隔离重置）。确认请再点一次「确认覆盖」。`
      : `⚠ 隔离并重置${slotLabel(id)}：原文会保存在隔离区、槽位清空。确认请再点一次「确认隔离重置」。`);
  }, [confirmAction, notify]);

  const rollback = useCallback(() => {
    if (!STORAGE) return;
    const r = restoreLastBackup(STORAGE);
    setRollbackInfo(r.reason); refreshSlots();
    notify(`${r.ok ? "✓" : "✗"} ${r.reason}`);
  }, [refreshSlots, notify, STORAGE]);

  const setAutosave = useCallback((v: boolean) => {
    setSettings((s) => ({ ...s, autosave: v }));
    try { if (STORAGE) STORAGE.setItem(AUTOSAVE_KEY, v ? "on" : "off"); } catch { /* 存储被禁时仅本次会话生效 */ }
    notify(v ? "✓ 自动存档已开启" : "✓ 自动存档已关闭（手动存档仍可用）");
  }, [notify, STORAGE]);
  const setShowSource = useCallback((v: boolean) => {
    setSettings((s) => ({ ...s, showSource: v }));
    try { if (STORAGE) STORAGE.setItem(SHOW_SOURCE_KEY, v ? "on" : "off"); } catch { /* 存储被禁时仅本次会话生效 */ }
  }, [STORAGE]);

  const updateSound = useCallback((next: SoundSettings) => {
    setSoundSettings(next);
    saveSoundSettings(STORAGE, next);
    soundEngine.unlock(next);
    soundEngine.updateSettings(next);
  }, [STORAGE]);
  const updateTextSpeed = useCallback((speed: TextSpeed) => {
    setTextSpeed(speed);
    saveTextSpeed(STORAGE, speed);
  }, [STORAGE]);
  const doExportBundle = useCallback(() => {
    if (!STORAGE) return;
    const r = exportSaveBundle(STORAGE);
    setBundleText(r.text);
    notify(r.slotCount > 0 ? `✓ 已导出 ${r.slotCount} 个存档槽，可复制或下载` : "○ 当前没有可导出的存档槽");
  }, [notify, STORAGE]);
  const doImportBundle = useCallback(() => {
    if (!STORAGE) return;
    const r = importSaveBundle(STORAGE, bundleText);
    if (r.ok) { refreshSlots(); setEndingCollection(loadEndingCollection(STORAGE)); }
    notify(`${r.ok ? "✓" : "✗"} ${r.reason}`);
  }, [bundleText, refreshSlots, notify, STORAGE]);
  const downloadBundle = useCallback(() => {
    if (!bundleText) return;
    const url = URL.createObjectURL(new Blob([bundleText], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = "world-heart-passport-saves.json"; a.click();
    URL.revokeObjectURL(url);
  }, [bundleText]);

  // ---- 真实引擎动作 ----
  const applyFree = useCallback((r: ActionResult) => {
    setData((d) => ({ ...d, free: r.state, unlock: r.unlockDelta ? syncUnlock(d.unlock, r.unlockDelta) : d.unlock }));
    notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
    return r;
  }, [notify]);

  /** 换天/换城过渡：淡入文案 → 中途切换状态 → 淡出，仍停留在 3D 世界。 */
  const withTransition = useCallback((text: string, apply: () => void) => {
    transitionTimers.current.forEach((t) => window.clearTimeout(t));
    setDialog(null); setOverlayPanel(null); setTransitionText(text);
    transitionTimers.current = [
      window.setTimeout(apply, 650),
      window.setTimeout(() => setTransitionText(null), 1500),
    ];
  }, []);

  const applyDay = useCallback((scene: ReturnType<typeof buildDayScenes>[number], choiceIndex: number) => {
    const r = chooseItineraryScene(data, scene.id, choiceIndex);
    if (r.ok) { setData(r.data); setEffects(r.lines); soundEngine.play("choice"); }
    notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
    return r;
  }, [data, notify]);

  const applyLate = useCallback((scene: LateScene, choiceId: string) => {
    const r = chooseItineraryScene(data, scene.id, choiceId);
    if (r.ok) { setData(r.data); setEffects(r.lines); soundEngine.play("choice"); }
    notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
    return r;
  }, [data, notify]);

  const goToStory = useCallback(() => {
    const r = travelToNextStory(data);
    if (r.ok && r.data.free.cityId !== data.free.cityId) {
      withTransition(r.message, () => setData(r.data));
    } else if (r.ok) setData(r.data);
    notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
    return r;
  }, [data, notify, withTransition]);

  const advanceDay = useCallback(() => {
    const r = advanceStory(data);
    const next = { ...data, unlock: r.state, free: r.ok ? { ...data.free, day: r.state.currentDay, energy: Math.min(20, data.free.energy + 6), timeOfDay: "morning" as const } : data.free };
    if (r.ok) withTransition(`Day ${r.state.currentDay} · ${travelDate(r.state.currentDay)}`, () => setData(next));
    else setData(next);
    notify(`${r.ok ? "✓" : "✗"} ${r.reason}`);
    return r;
  }, [data, notify, withTransition]);

  const applySide = useCallback((kind: SideActivityKind, payload: Record<string, unknown> = {}) => {
    const r = runSideActivity(kind, data.free, data.unlock, { leadId: data.free.activeLeadId ?? "davis", ...payload }, data.rel);
    setData({ ...data, free: r.freeRoam, unlock: r.unlock, rel: r.rel });
    notify(`${r.ok ? "✓" : "○"} ${r.message}`);
    return r;
  }, [data, notify]);

  // ---- 新游戏流程 ----
  const unlockedCityIds = useMemo(() =>
    unlockTravelCities(data.unlock.currentDay, [...data.free.stamps, ...data.unlock.stamps], data.unlock.exploredCities),
    [data.unlock.currentDay, data.free.stamps, data.unlock.stamps, data.unlock.exploredCities]);
  const beginLeadDate = (leadId: string, spot: string) => {
    const r = beginDate(data, leadId, spot);
    setDateSession(r.session); notify(r.message);
  };
  const applyDate = (choice: "invite" | "leave" | "share" | "listen") => {
    if (!dateSession) return;
    const r = chooseDate(data, dateSession, choice);
    if (r.ok) setData({ ...data, free: r.free, unlock: r.unlock, rel: r.rel });
    setDateSession(r.session); notify(r.message);
  };
  const replyToLead = (leadId: string, choiceId: string) => {
    const r = replyToContact(data, leadId, choiceId);
    if (r.ok) { setData(r.data); soundEngine.play("message"); }
    notify(r.message);
  };

  const currentExplore = exploreDataForCity(data.free.cityId);

  // ============================ 3D 世界互动 ============================
  const closeDialog = useCallback(() => setDialog(null), []);
  const resultDialog = useCallback((title: string, text: string, effects?: readonly string[], portrait?: DialogPortrait) => {
    setDialog({
      title, text, effects: effects?.filter(Boolean), portrait,
      choices: [{ id: "close", label: "继续探索", primary: true, onChoose: closeDialog }],
    });
  }, [closeDialog]);

  const openStoryDialog = useCallback(() => {
    if (data.unlock.currentDay <= EARLY_END_DAY) {
      const destination = nextStoryDestination(data);
      const scene = buildDayScenes(data.unlock.currentDay).find((s) => s.id === destination?.sceneId);
      if (!scene) { resultDialog("今日剧情", "今日主线已完成，回旅馆休息推进到下一天。"); return; }
      setDialog({
        title: `${scene.speaker} · ${scene.location}`,
        subtitle: `Day ${scene.day} · ${scene.period} · ${scene.type} 事件`,
        text: scene.text, lines: scene.lines,
        portrait: dialogPortrait(scene.leadId, {
          text: leadLinesText(scene.lines, scene.leadId),
          affinity: data.rel.leads[scene.leadId]?.affinity,
        }),
        choices: scene.choices.map((c, i) => ({
          id: String(i), label: c.text, detail: c.preview,
          onChoose: () => {
            const r = applyDay(scene, i);
            resultDialog(r.ok ? "剧情推进" : "还不能这样选", r.message, r.lines,
              r.ok ? dialogPortrait(scene.leadId, {
                quality: c.quality, text: r.lines.join("\n"),
                affinity: r.data.rel.leads[scene.leadId]?.affinity,
              }) : undefined);
          },
        })),
      });
      return;
    }
    const scene = currentLateScene(data);
    if (!scene) { resultDialog("今日剧情", "今日路线已完成，回旅馆休息推进到下一天。"); return; }
    const sceneLeadId = leadIdFromSpeaker(scene.speaker) ?? leadIdFromLines(scene.lines);
    setDialog({
      title: `${scene.speaker} · ${scene.location}`,
      subtitle: `Day ${scene.day} · ${scene.period}`,
      text: scene.text, lines: scene.lines,
      portrait: dialogPortrait(sceneLeadId, {
        text: sceneLeadId ? leadLinesText(scene.lines, sceneLeadId) : undefined,
        affinity: sceneLeadId ? data.rel.leads[sceneLeadId]?.affinity : undefined,
      }),
      choices: scene.choices.map((c) => ({
        id: c.id, label: c.text, detail: c.preview,
        onChoose: () => {
          const r = applyLate(scene, c.id);
          const endingNow = r.ok && r.data.rel.endingLocked ? resolveEnding(r.data.rel) : null;
          const cue = cueForLateChoiceKind(c.kind);
          const leadId = c.leadId ?? sceneLeadId;
          resultDialog(endingNow ? `结局 · ${endingNow.name}` : r.ok ? "剧情推进" : "还不能这样选",
            endingNow ? `${endingNow.description}（${endingNow.reason}）` : r.message, r.lines,
            r.ok && cue ? dialogPortrait(leadId, {
              ...cue, text: r.lines.join("\n"),
              affinity: leadId ? r.data.rel.leads[leadId]?.affinity : undefined,
            }) : undefined);
        },
      })),
    });
  }, [data, applyDay, applyLate, resultDialog]);

  const openIntroDialog = useCallback(() => {
    const step = Math.min(data.intro.step, INTRO_STEP_COUNT - 1);
    const content = introStepContent(step, data);
    const finishFrom = (base: GameData) => {
      setData(finishIntro(base)); setDialog(null);
      notify("✓ 开场完成，继续在纽约 3D 世界里探索；进度已自动存档");
    };
    if (step === 3) { openStoryDialog(); return; }
    if (step === 4) {
      setDialog({
        title: content.title, text: content.paragraphs.join("\n"), effects,
        choices: [
          ...(!data.intro.firstStamp ? [{
            id: "stamp", label: "在高架公园观察，盖下第一枚印章",
            onChoose: () => {
              const r = grantFirstStampByExploring(data);
              setData(r.data); setEffects(r.lines); notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
              setDialog({
                title: "第一枚护照印章", text: r.message, effects: r.lines,
                choices: [{ id: "finish", label: "继续探索纽约", primary: true, onChoose: () => finishFrom(r.data) }],
              });
            },
          }] : []),
          { id: "finish", label: data.intro.firstStamp ? "继续探索纽约" : "暂不收集，继续探索", primary: true, onChoose: () => finishFrom(data) },
        ],
      });
      return;
    }
    setDialog({
      title: content.title, subtitle: `开场 ${step + 1} / ${INTRO_STEP_COUNT}`,
      text: content.paragraphs.join("\n"),
      choices: [{
        id: "next", primary: true,
        label: step === 0 ? "安顿下来" : step === 1 ? "前往时代广场" : "走近拍摄现场打招呼",
        onChoose: () => {
          if (step < 2) {
            setData({ ...data, intro: { ...data.intro, step: step + 1 } });
            setDialog(null);
            notify(step === 0 ? "✓ 已安顿，跟随光柱去时代广场" : "✓ 跟随光柱走近戴维斯");
            return;
          }
          const r = applyIntroInteraction(data);
          setData(r.data); setEffects(r.lines); notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
          if (!r.ok) { resultDialog("第一段互动", r.message, r.lines); return; }
          const scene = firstDayScene();
          setDialog({
            title: `${scene.speaker} · ${scene.location}`, subtitle: "Day 1 · 第一项剧情选择",
            text: scene.text, lines: scene.lines, effects: r.lines,
            portrait: dialogPortrait(scene.leadId, { text: leadLinesText(scene.lines, scene.leadId) }),
            choices: scene.choices.map((c, i) => ({
              id: String(i), label: c.text, detail: c.preview,
              onChoose: () => {
                const cr = applyIntroChoice(r.data, i);
                setData(cr.data); setEffects(cr.lines); notify(`${cr.ok ? "✓" : "✗"} ${cr.message}`);
                setDialog({
                  title: "第一枚护照印章",
                  text: cr.stamp ? `护照第一页盖下了「${cr.stamp}」。` : "这次选择没有发放印章，可以在纽约探索中盖下第一枚。",
                  effects: cr.lines,
                  portrait: cr.ok ? dialogPortrait(scene.leadId, {
                    quality: c.quality, text: cr.lines.join("\n"),
                    affinity: cr.data.rel.leads[scene.leadId]?.affinity,
                  }) : undefined,
                  choices: [
                    ...(!cr.stamp ? [{
                      id: "stamp", label: "在高架公园观察，盖下第一枚印章",
                      onChoose: () => {
                        const sr = grantFirstStampByExploring(cr.data);
                        setData(sr.data); setEffects(sr.lines); notify(`${sr.ok ? "✓" : "✗"} ${sr.message}`);
                        setDialog({
                          title: "第一枚护照印章", text: sr.message, effects: sr.lines,
                          choices: [{ id: "finish", label: "继续探索纽约", primary: true, onChoose: () => finishFrom(sr.data) }],
                        });
                      },
                    }] : []),
                    { id: "finish", label: "继续探索纽约", primary: true, onChoose: () => finishFrom(cr.data) },
                  ],
                });
              },
            })),
          });
        },
      }],
    });
  }, [data, effects, notify, openStoryDialog, resultDialog]);

  const handleWorldInteract = useCallback((point: WorldInteractionPoint) => {
    if (point.disabled) { notify(`○ ${point.detail}`); return; }
    const payload = point.payload ?? {};
    switch (point.kind) {
      case "intro": openIntroDialog(); return;
      case "story": case "phone": openStoryDialog(); return;
      case "travel": {
        const destination = nextStoryDestination(data);
        setDialog({
          title: point.label, text: point.detail,
          choices: [
            { id: "go", label: `出发前往${destination?.cityName ?? "下一站"}`, primary: true, onChoose: () => { setDialog(null); goToStory(); } },
            { id: "stay", label: "先在当前城市逛逛", onChoose: closeDialog },
          ],
        });
        return;
      }
      case "advance":
        setDialog({
          title: "回旅馆休息", text: `结束 Day ${data.unlock.currentDay}，推进到下一天？`,
          choices: [
            { id: "advance", label: "休息并推进到下一天", primary: true, onChoose: () => { setDialog(null); advanceDay(); } },
            { id: "stay", label: "再逛一会儿", onChoose: closeDialog },
          ],
        });
        return;
      case "explore": {
        const index = Number(payload.placeIndex ?? 0);
        const place = currentExplore?.places[index];
        if (!place) { resultDialog(point.label, "这里暂时没有可探索的内容。"); return; }
        setDialog({
          title: place.name, subtitle: currentExplore ? `${currentExplore.country} · ${currentExplore.city}` : undefined,
          text: `${place.opening}\n纪念品线索：${place.keepsake}`,
          choices: place.choices.map((c) => ({
            id: c.id, label: c.text, detail: c.preview,
            onChoose: () => {
              const r = explorePlace(data.free, index, c.id, data.unlock);
              applyFree(r);
              resultDialog(place.name, r.ok && r.choice ? r.choice.outcome : r.message, [r.message]);
            },
          })),
        });
        return;
      }
      case "venue": {
        const venue = venueById(String(payload.venueId ?? ""));
        if (!venue) { resultDialog(point.label, point.detail); return; }
        const act = (action: "enter" | "rest" | "photo" | "time" | "random") => {
          let free = data.free; let unlock = data.unlock; const lines: string[] = [];
          const step = (r: ActionResult) => { free = r.state; if (r.unlockDelta) unlock = syncUnlock(unlock, r.unlockDelta); lines.push(r.message); return r; };
          let r: ActionResult;
          if (action === "time") r = step(advanceTime(free));
          else if (action === "random") r = step(triggerRandomEvent(free));
          else {
            if (free.venueId !== venue.id) { r = step(enterVenue(free, venue.id)); if (!r.ok) { setData({ ...data, free, unlock }); notify(`✗ ${r.message}`); resultDialog(venue.name, r.message, lines); return; } }
            r = action === "enter" ? { ok: true, state: free, message: `已进入 ${venue.name}` }
              : step(action === "rest" ? restAtVenue(free) : takePhoto(free, venue.name));
          }
          setData({ ...data, free, unlock });
          notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
          resultDialog(venue.name, r.message, lines);
        };
        setDialog({
          title: venue.name, subtitle: `${cityLabel(venue.cityId)} · 开放 ${venue.openHours.join("/")}`,
          text: venue.description,
          choices: [
            { id: "enter", label: data.free.venueId === venue.id ? "已经在这里" : "进入场所", primary: true, onChoose: () => act("enter") },
            { id: "rest", label: "在这里休息（精力 +3）", onChoose: () => act("rest") },
            { id: "photo", label: "拍照打卡", onChoose: () => act("photo") },
            { id: "random", label: "看看街上有什么事", onChoose: () => act("random") },
            { id: "time", label: "推进时段", onChoose: () => act("time") },
            { id: "close", label: "离开", onChoose: closeDialog },
          ],
        });
        return;
      }
      case "npc": case "lead": {
        const npcId = String(payload.npcId ?? "");
        const leadId = String(payload.leadId ?? "");
        const npc = npcId ? npcsForCity(data.free.cityId).find((n) => n.id === npcId)
          : npcsForCity(data.free.cityId).find((n) => n.leadId === leadId);
        const lead = leadId ? NINE_LEADS.find((l) => l.id === leadId) : undefined;
        const rel = leadId ? data.rel.leads[leadId] : undefined;
        const spots = leadId ? (inConvergence(data) ? [CONVERGENCE_DATE_SPOT] : (DATE_SPOTS[leadId] ?? [])) : [];
        setDialog({
          title: lead ? `${lead.localizedName} · ${lead.occupation}` : point.label,
          subtitle: lead && rel ? `阶段 ${rel.stage} · 好感 ${rel.affinity} / 信任 ${rel.trust}` : point.detail,
          text: npc ? `「${npc.line}」` : lead ? getLore(lead.id)?.firstMeeting ?? point.detail : point.detail,
          portrait: dialogPortrait(lead?.id ?? npc?.leadId, {
            text: npc?.line, affinity: rel?.affinity,
          }),
          choices: [
            ...(npc ? [{
              id: "talk", label: `和${npc.name}交谈`, primary: true,
              onChoose: () => {
                let free = data.free; let unlock = data.unlock; const lines: string[] = [];
                if (free.venueId !== npc.venueId) {
                  const v = enterVenue(free, npc.venueId);
                  free = v.state; if (v.unlockDelta) unlock = syncUnlock(unlock, v.unlockDelta); lines.push(v.message);
                  if (!v.ok) { setData({ ...data, free, unlock }); notify(`✗ ${v.message}`); resultDialog(npc.name, v.message, lines); return; }
                }
                const r = talkToNpc(free, npc.id, unlock);
                free = r.state; if (r.unlockDelta) unlock = syncUnlock(unlock, r.unlockDelta);
                setData({ ...data, free, unlock });
                notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
                resultDialog(npc.name, r.message, lines);
              },
            }] : []),
            ...spots.map((spot) => ({
              id: `date-${spot}`, label: `邀请约会 · ${spot}`,
              onChoose: () => { setDialog(null); beginLeadDate(leadId, spot); },
            })),
            ...(leadId ? [{ id: "phone", label: "打开手机联系他", onChoose: () => { setDialog(null); setPanel("phone"); setOverlayPanel("phone"); } }] : []),
            { id: "close", label: "先告辞", onChoose: closeDialog },
          ],
        });
        return;
      }
      case "date": {
        const leadId = String(payload.leadId ?? "");
        const spot = String(payload.spot ?? "");
        setDialog(null);
        beginLeadDate(leadId, spot);
        return;
      }
      case "festival": {
        const r = applySide("festival");
        resultDialog(point.label, r.message);
        return;
      }
      case "treasure": {
        const r = applySide("city_treasure", { placeIndex: Number(payload.placeIndex ?? 0) });
        resultDialog(point.label, r.message);
        return;
      }
      case "activity": {
        const cityLeadId = CITIES.find((c) => c.id === data.free.cityId)?.characterIds[0] ?? data.free.activeLeadId ?? "davis";
        setDialog({
          title: "城市活动", subtitle: `${cityLabel(data.free.cityId)} · Day ${data.unlock.currentDay}`,
          text: "选择一项活动，真实消耗精力/资金并写入存档。",
          choices: SIDE_ACTIVITIES.map((a) => ({
            id: a.kind, label: a.title, detail: a.description,
            onChoose: () => {
              if (a.kind === "date_dungeon") {
                const spots = inConvergence(data) ? [CONVERGENCE_DATE_SPOT] : (DATE_SPOTS[cityLeadId] ?? []);
                setDialog({
                  title: a.title, text: `选择与${leadLabel(cityLeadId)}的约会副本地点。`,
                  choices: spots.map((spot, i) => ({
                    id: spot, label: spot,
                    onChoose: () => { const r = applySide(a.kind, { leadId: cityLeadId, placeIndex: i }); resultDialog(a.title, r.message); },
                  })),
                });
                return;
              }
              if (a.kind === "city_treasure") {
                setDialog({
                  title: a.title, text: "选择寻宝地点。",
                  choices: (currentExplore?.places ?? []).map((place, i) => ({
                    id: String(i), label: place.name,
                    onChoose: () => { const r = applySide(a.kind, { placeIndex: i }); resultDialog(a.title, r.message); },
                  })),
                });
                return;
              }
              const r = applySide(a.kind, { leadId: cityLeadId });
              resultDialog(a.title, r.message);
            },
          })),
        });
        return;
      }
      default:
        resultDialog(point.label, point.detail);
    }
  }, [data, currentExplore, openIntroDialog, openStoryDialog, goToStory, advanceDay, applyFree, applySide, closeDialog, resultDialog, notify]);

  /** 存档槽行（选择存档页与游戏菜单共用）：不可读槽明确提示且不被自动覆盖。 */
  const renderSlotRow = (id: string, allowSave: boolean) => {
    const slot = slots.find((s) => s.id === id);
    const inspection = inspections.find((i) => i.id === id);
    const unreadable = inspection?.status === "unreadable";
    const confirming = (action: "overwrite" | "reset") =>
      confirmAction?.id === id && confirmAction.action === action;
    return (
      <div key={id} className={`v4-slot ${slot ? "filled" : ""}`}>
        <div><strong>{slot?.label ?? slotLabel(id)}</strong>
          <p>{slot ? slotSummary(slot)
            : unreadable ? `不可读存档：${inspection.reason}。原文已保留，不会被自动覆盖。`
            : "空槽"}</p>
          {slot && <small>创建 {formatSlotTime(slot.createdAt)} · {slot.gameVersion} · {slot.channel === "release" ? "正式版" : "开发版"}</small>}
          {unreadable && <small>可导出原文备份，或隔离重置后重新使用该槽；覆盖需二次确认。</small>}
        </div>
        <div className="v4-slot-actions">
          {slot && <button onClick={() => loadSlot(slot)}>读取</button>}
          {allowSave && id !== "autosave" && !unreadable && (
            <button onClick={() => saveTo(id)}>{slot ? "覆盖保存" : "保存"}</button>
          )}
          {unreadable && <button onClick={() => exportRawSlot(id)}>导出原文</button>}
          {unreadable && (
            <button onClick={() => confirmOrRun(id, "reset", () => resetUnreadableSlot(id))}>
              {confirming("reset") ? "确认隔离重置" : "隔离并重置"}
            </button>
          )}
          {allowSave && id !== "autosave" && unreadable && (
            <button onClick={() => confirmOrRun(id, "overwrite", () => saveTo(id, true))}>
              {confirming("overwrite") ? "确认覆盖" : "覆盖保存"}
            </button>
          )}
          {slot && <button onClick={() => removeSlot(id)}>删除</button>}
        </div>
      </div>
    );
  };

  // ============================ 启动页 ============================
  if (screen === "boot") {
    return (
      <div className="v4-boot">
        <RotateHint />
        <div className="v4-boot-sky" />
        <div className="v4-boot-card">
          <img className="v4-logo" src="/assets/brand/world-heart-passport-emblem.svg" alt="世界心动护照徽记" />
          <span className="v4-overline">WORLD HEART PASSPORT</span>
          <h1>世界心动护照</h1>
          <p className="v4-boot-sub">九位男主 · 三十二天 · 十座城市</p>
          <div className="v4-progress"><div style={{ width: `${bootProgress}%` }} /></div>
          <div className="v4-boot-status">
            <span>{boot && !boot.ok ? `启动失败 · ${boot.failedStep}` : bootLabel}</span><b>{bootProgress}%</b>
          </div>
          {boot && !boot.ok && (
            <div className="v4-error"><strong>{boot.error}</strong>
              <small>已通过 {boot.completed.length} / {BOOT_STEP_LABELS.length} 项：{boot.completed.join(" · ") || "无"}</small>
            </div>
          )}
          <div className="v4-boot-steps">
            {BOOT_STEP_LABELS.map((l, i) => (
              <div key={l} className={(boot?.completed ?? []).includes(l) ? "done" : boot && !boot.ok && boot.failedStep === l ? "fail" : ""}>
                {i + 1}. {l}
              </div>
            ))}
          </div>
          <div className="v4-boot-actions">
            {boot && !boot.ok && <button className="primary" onClick={() => { setBoot(null); setStorageState(acquireBrowserStorage()); setBootAttempt((a) => a + 1); }}>重试启动</button>}
            {DEV_LINKS && <a href="/?mode=3d">开发试玩台 · 原 3D Day 1 基线 ↗</a>}
          </div>
          <p className="v4-footnote">{GAME_VERSION} · {CHANNEL_LABEL[BUILD_CHANNEL]} · 存档 v{SAVE_SCHEMA_VERSION}</p>
        </div>
      </div>
    );
  }

  // ============================ 开场框架（Day One 原版顺序） ============================
  if (screen === "title") {
    return (
      <div className="fw-opening" data-framework={FRAMEWORK_MARKER}>
        <RotateHint />
        <img className="fw-bg-art" src={harborPanorama} alt="" aria-hidden="true" />
        <div className="fw-atmosphere fw-atmosphere-over-art" />
        <div className="fw-center">
          <section className="fw-passport">
            <img src="/assets/brand/world-heart-passport-emblem.svg" alt="世界心动护照徽记" />
            <p className="fw-en">WORLD HEART PASSPORT</p>
            <h1>世界心动护照</h1>
            <div className="fw-rule" />
            <p className="fw-sub">九位男主 · 三十二天 · 十座城市</p>
            <div className="fw-actions">
              {recent
                ? <button className="fw-btn primary" onClick={continueGame}>继续旅程<small>{slotSummary(recent)}</small></button>
                : <button className="fw-btn primary" onClick={startNewGame}>打开护照<small>开始三十二天的旅程</small></button>}
              {recent && <button className="fw-btn" onClick={startNewGame}>打开护照 · 新旅程</button>}
              <button className="fw-btn" onClick={() => setScreen("menu")}>主菜单<small>护照 · 图鉴 · 回忆 · 设置</small></button>
            </div>
            <p className="fw-foot">{GAME_VERSION} · {CHANNEL_LABEL[BUILD_CHANNEL]}</p>
          </section>
        </div>
      </div>
    );
  }

  if (screen === "departure") {
    return (
      <div className="fw-opening" data-framework={FRAMEWORK_MARKER}>
        <RotateHint />
        <img className="fw-bg-art" src={departureCover} alt="" aria-hidden="true" />
        <div className="fw-atmosphere fw-atmosphere-over-art" />
        <div className="fw-center">
          <section className="fw-departure">
            <p className="fw-kicker">WORLD HEART PASSPORT · FIRST DEPARTURE</p>
            <h1>启程之前，先打开世界。</h1>
            <p>从云层、海岸线与山海之间抵达纽约。先选一种抵达的方式。</p>
            <div className="fw-vehicles">
              {DEPARTURE_VEHICLES.map((v) => (
                <button key={v.id} className={`fw-vehicle ${vehicle === v.id ? "selected" : ""}`} onClick={() => setVehicle(v.id)}>
                  <div className="fw-vehicle-art" aria-hidden="true">{v.id === "air" ? "✈" : v.id === "sea" ? "⚓" : "▦"}</div>
                  <b>{v.label}</b><small>{v.detail}</small>
                </button>
              ))}
            </div>
            <button className="fw-btn primary" onClick={() => setScreen("butler_cg")}>开始游戏</button>
          </section>
        </div>
      </div>
    );
  }

  if (screen === "butler_cg") {
    return <CinematicVideo src={butlerCgVideo} poster={butlerPoster} icon={butlerIcon} panels={BUTLER_CG_PANELS} onDone={() => setScreen("profile")} />;
  }

  if (screen === "arrival_cg") {
    return <CinematicVideo src={arrivalCgVideo} poster={harborPanorama} panels={ARRIVAL_CG_PANELS} onDone={() => { setScreen("game"); notify("✓ 已抵达纽约 3D 世界 · Day 1"); }} />;
  }

  // ============================ 主菜单 ============================
  if (screen === "menu") {
    return (
      <ScreenShell title="主菜单" subtitle="WORLD HEART PASSPORT · 九位男主 · 三十二天 · 3D 城市世界" onBack={() => setScreen("title")}>
        <div className="v4-menu-grid">
          <button className="primary" onClick={startNewGame}>开始新旅程<small>打开护照 · 出发页 · 管家 CG · 创建旅行者</small></button>
          <button disabled={!recent} onClick={continueGame}>继续游戏<small>{recent ? slotSummary(recent) : "暂无存档"}</small></button>
          <button onClick={() => { setBackTarget("menu"); refreshSlots(); setScreen("slots"); }}>选择存档<small>3 个手动槽 + 自动存档，可读取 / 删除</small></button>
          <button onClick={() => { setBackTarget("menu"); setScreen("passport"); }}>我的护照<small>十城印章页、纪念品与照片</small></button>
          <button onClick={() => { setBackTarget("menu"); setScreen("codex"); }}>人物图鉴<small>九位男主档案，相遇后解锁</small></button>
          <button onClick={() => { setBackTarget("menu"); setScreen("album"); }}>回忆相册<small>关键选择、人物记忆与独行记忆</small></button>
          <button onClick={() => { setBackTarget("menu"); setScreen("endings"); }}>结局收集<small>已达成 {buildEndingCollectionView(endingCollection).unlockedCount} / 4 类结局（跨存档保留）</small></button>
          <button onClick={() => { setBackTarget("menu"); setScreen("settings"); }}>游戏设置<small>声音、文字速度、自动存档、存档导出导入</small></button>
          <button onClick={() => { setBackTarget("menu"); setScreen("help"); }}>游戏说明<small>操作方式、真实功能与当前实现范围</small></button>
          <button onClick={() => { setBackTarget("menu"); setScreen("changelog"); }}>版本信息与更新记录<small>{GAME_VERSION} · {CHANNEL_LABEL[BUILD_CHANNEL]}</small></button>
          {DEV_LINKS && <button onClick={() => { setBackTarget("menu"); setScreen("devpanel"); }}>开发者更新面板<small>已完成 / 待开发模块、已知问题</small></button>}
        </div>
        <button className="v4-3d-launch" disabled={!recent} onClick={continueGame}>
          <span><b>进入 3D 世界</b><small>{recent ? "读最近存档，回到当前城市街头继续旅程" : "开始新旅程后解锁，剧情与探索都在 3D 世界里"}</small></span>
          <strong aria-hidden="true">↗</strong>
        </button>
        <div className="v4-menu-meta">
          <span>存档槽：{slots.length} / {SLOT_IDS.length}</span>
          <span>存档数据版本：v{SAVE_SCHEMA_VERSION}</span>
          <span>启动检查：{boot?.completed.length ?? 0} / {BOOT_STEP_LABELS.length} 通过</span>
        </div>
        {boot?.upgrade && <p className="v4-note">升级检查：{boot.upgrade.reason}</p>}
        <p className="v4-toast">{toast}</p>
        {DEV_LINKS && <div className="v4-links"><a href="/?mode=v3">开发试玩台 · V3 ↗</a><a href="/?mode=3d">开发试玩台 · 原 3D 基线 ↗</a><a href="/?mode=world">开发试玩台 · 城市缩景 ↗</a></div>}
      </ScreenShell>
    );
  }

  // ============================ 创建玩家档案 ============================
  if (screen === "profile") {
    const avatarGroups: readonly { key: AvatarChoiceKey; caption: string; options: readonly string[] }[] = [
      { key: "gender", caption: "性别", options: ["male", "female"] },
      { key: "faceId", caption: "脸型", options: profileAvatar.gender === "female" ? AVATAR_OPTIONS.femaleFaces : AVATAR_OPTIONS.maleFaces },
      { key: "skinTone", caption: "肤色", options: AVATAR_OPTIONS.skinTones },
      { key: "hairId", caption: "发型", options: avatarHairOptions(profileAvatar.gender) },
      { key: "hairColor", caption: "发色", options: AVATAR_OPTIONS.hairColors },
      { key: "outfitId", caption: "服装", options: AVATAR_OPTIONS.outfits },
      { key: "shoeId", caption: "鞋色", options: AVATAR_OPTIONS.shoes },
    ];
    const avatarSummary = avatarGroups.map((g) => AVATAR_LABELS[profileAvatar[g.key]]).join(" · ");
    return (
      <ScreenShell title="创建旅行者" subtitle="TRAVELER REGISTRY · 确认后抵达纽约 Day 1" onBack={() => setScreen("title")}>
        <div className="v4-traveler-create">
          <div className="v4-traveler-preview" role="img" aria-label={`旅行者预览：${avatarSummary}`}>
            <div
              className={`v4-tp-figure gender-${profileAvatar.gender} hair-${profileAvatar.hairId} ${profileAvatar.faceId.endsWith("_b") ? "face-b" : "face-a"}`}
              style={{
                "--tp-skin": AVATAR_SWATCHES[profileAvatar.skinTone],
                "--tp-hair": AVATAR_SWATCHES[profileAvatar.hairColor],
                "--tp-outfit": AVATAR_SWATCHES[profileAvatar.outfitId],
                "--tp-trousers": AVATAR_TROUSERS[profileAvatar.outfitId],
                "--tp-shoes": AVATAR_SWATCHES[profileAvatar.shoeId],
              } as React.CSSProperties}
              aria-hidden="true"
            >
              <div className="v4-tp-hair-back" />
              <div className="v4-tp-legs"><i /><i /></div>
              <div className="v4-tp-shoes"><i /><i /></div>
              <div className="v4-tp-arm left" /><div className="v4-tp-arm right" />
              <div className="v4-tp-torso" />
              <div className="v4-tp-neck" />
              <div className="v4-tp-head"><i className="eye left" /><i className="eye right" /></div>
              <div className="v4-tp-hair" />
            </div>
            <p>{avatarSummary}</p>
          </div>
          <div className="v4-traveler-controls">
            <label className="v4-field">
              <span>旅行者姓名</span>
              <input value={profileName} maxLength={16} placeholder="例如：旅人" aria-label="旅行者姓名"
                onChange={(e) => setProfileName(e.target.value)} />
            </label>
            {avatarGroups.map((group) => (
              <fieldset key={group.key} className="v4-avatar-group">
                <legend>{group.caption}</legend>
                <div>
                  {group.options.map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={profileAvatar[group.key] === value ? "selected" : ""}
                      aria-pressed={profileAvatar[group.key] === value}
                      onClick={() => chooseAvatar(group.key, value)}
                    >
                      {AVATAR_SWATCHES[value] && <i style={{ background: AVATAR_SWATCHES[value] }} aria-hidden="true" />}
                      {AVATAR_LABELS[value] ?? value}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        </div>
        <p className="v4-note">名称与外观会写入存档，外观会带入纽约 Day 1 的 3D 世界；名称留空则使用「旅人」。创建档案会重置当前内存中的旅程并以新的自动存档开始，手动存档槽不会被删除；若自动存档槽是不可读存档，其原文会被保留、不会被新旅程覆盖，可在「选择存档」导出原文或隔离重置。</p>
        <div className="v4-actions"><button className="primary" onClick={createProfile}>确认旅行者 · 出发去纽约</button></div>
      </ScreenShell>
    );
  }

  // ============================ 选择存档 ============================
  if (screen === "slots") {
    return (
      <ScreenShell title="选择存档" subtitle="显示存档时间 / Day / 城市 / 路线，全部为真实槽位" onBack={() => setScreen(backTarget)}>
        <div className="v4-slotlist">
          {SLOT_IDS.map((id) => renderSlotRow(id, false))}
        </div>
        <p className="v4-note">自动存档槽由游戏状态自动写入；手动保存请在游戏内「游戏菜单」进行，避免误覆盖。不可读存档（未来版本/损坏）原文会被保留、不会被自动覆盖，可导出原文或隔离重置。关闭页面后从主菜单「继续游戏」或此处「读取」恢复。</p>
        <p className="v4-toast">{toast}</p>
      </ScreenShell>
    );
  }

  // ============================ 我的护照 ============================
  if (screen === "passport") {
    const source = recent?.data ?? data;
    return (
      <ScreenShell title="我的护照" subtitle={recent ? `来自最近存档 · ${slotSummary(recent)}` : "尚无存档，显示当前旅程状态"} onBack={() => setScreen(backTarget)}>
        <div className="v4-stats compact">
          <Stat label="玩家" value={source.playerName} /><Stat label="Day" value={`${source.unlock.currentDay} / ${DAY_COUNT}`} />
          <Stat label="城市" value={cityLabel(source.free.cityId)} /><Stat label="印章" value={`${stampCount(source)}`} />
        </div>
        <PassportBookView data={source} />
        <Collect title="旅行纪念品" items={[...source.free.souvenirs]} />
        <Collect title="拍照打卡" items={[...source.free.photos]} />
        <Collect title="隐藏成就" items={[...source.free.achievements]} />
        <Collect title="已完成主线" items={[...source.unlock.completedMain]} />
      </ScreenShell>
    );
  }

  // ============================ 人物图鉴 / 回忆相册 / 结局收集 ============================
  if (screen === "codex") {
    const source = recent?.data ?? data;
    return (
      <ScreenShell title="人物图鉴" subtitle={recent ? `来自最近存档 · ${slotSummary(recent)}` : "尚无存档，显示当前旅程状态"} onBack={() => setScreen(backTarget)}>
        <CodexView data={source} />
      </ScreenShell>
    );
  }
  if (screen === "album") {
    const source = recent?.data ?? data;
    return (
      <ScreenShell title="回忆相册" subtitle={recent ? `来自最近存档 · ${slotSummary(recent)}` : "尚无存档，显示当前旅程状态"} onBack={() => setScreen(backTarget)}>
        <AlbumView data={source} />
      </ScreenShell>
    );
  }
  if (screen === "endings") {
    return (
      <ScreenShell title="结局收集" subtitle="跨存档保留在本机，达成新结局自动登记" onBack={() => setScreen(backTarget)}>
        <EndingsView collection={endingCollection} />
      </ScreenShell>
    );
  }

  // ============================ 游戏设置 ============================
  if (screen === "settings") {
    return (
      <ScreenShell title="游戏设置" subtitle="所有开关都真实写入本机浏览器存储" onBack={() => setScreen(backTarget)}>
        <label className="v4-toggle"><input type="checkbox" checked={settings.autosave} onChange={(e) => setAutosave(e.target.checked)} /> 自动存档（每次状态变化写入自动存档槽）</label>
        <label className="v4-toggle"><input type="checkbox" checked={settings.showSource} onChange={(e) => setShowSource(e.target.checked)} /> 显示「历史恢复 / 新设计」来源标注</label>
        <h3 className="v4-sub">声音</h3>
        <label className="v4-toggle"><input type="checkbox" checked={soundSettings.muted} onChange={(e) => updateSound({ ...soundSettings, muted: e.target.checked })} /> 全部静音</label>
        <VolumeSlider label="城市环境音" value={soundSettings.ambient} disabled={soundSettings.muted}
          onChange={(v) => updateSound({ ...soundSettings, ambient: v })} />
        <VolumeSlider label="背景音乐" value={soundSettings.music} disabled={soundSettings.muted}
          onChange={(v) => updateSound({ ...soundSettings, music: v })} />
        <VolumeSlider label="界面 / 互动音效" value={soundSettings.sfx} disabled={soundSettings.muted}
          onChange={(v) => updateSound({ ...soundSettings, sfx: v })} />
        <p className="v4-note">当前城市氛围：{ambienceForCity(data.free.cityId).label}。{SOUND_SOURCE_NOTE}默认低音量，对话时环境与音乐自动压低。构建频道：{CHANNEL_LABEL[BUILD_CHANNEL]}（只读）。</p>
        <h3 className="v4-sub">文字速度</h3>
        <div className="v4-chips">
          {(Object.keys(TEXT_SPEED_LABELS) as TextSpeed[]).map((speed) => (
            <button key={speed} className={textSpeed === speed ? "active" : ""} onClick={() => updateTextSpeed(speed)}>
              {TEXT_SPEED_LABELS[speed]}{textSpeed === speed ? " · 当前" : ""}
            </button>
          ))}
        </div>
        <h3 className="v4-sub">存档导出 / 导入</h3>
        <p className="v4-note">导出全部存档槽与结局收集为 JSON，可复制保存或下载文件；导入时整包校验，损坏的包会被整包拒绝且不改动现有存档，导入前会自动备份。</p>
        <div className="v4-actions">
          <button onClick={doExportBundle}>导出存档包</button>
          <button disabled={!bundleText} onClick={downloadBundle}>下载为文件</button>
          <label className="v4-file-btn">从文件导入
            <input type="file" accept="application/json,.json" hidden onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void file.text().then(setBundleText);
              e.target.value = "";
            }} />
          </label>
        </div>
        <textarea className="v4-bundle" value={bundleText} rows={6} placeholder="导出的存档包会出现在这里；导入时把存档包内容粘贴到这里，再点「导入存档包」"
          onChange={(e) => setBundleText(e.target.value)} />
        <div className="v4-actions"><button className="primary" disabled={!bundleText.trim()} onClick={doImportBundle}>导入存档包</button></div>
        <p className="v4-toast">{toast}</p>
        <h3 className="v4-sub">版本升级与回退</h3>
        <p className="v4-note">{boot?.upgrade?.reason ?? "本次启动未执行升级"}</p>
        <div className="v4-actions"><button onClick={rollback} disabled={!boot?.upgrade?.backupKey}>回退到升级前备份</button></div>
        {rollbackInfo && <p className="v4-note">{rollbackInfo}。回退后请在「选择存档」中重新读取。</p>}
      </ScreenShell>
    );
  }

  // ============================ 游戏说明 ============================
  if (screen === "help") {
    return (
      <ScreenShell title="游戏说明" subtitle="真实功能与当前实现范围" onBack={() => setScreen(backTarget)}>
        <h3 className="v4-sub">试玩闭环</h3>
        <p className="v4-note">开始新旅程 → 创建档案 → 直接进入纽约 3D 街头 → 跟随光柱走近戴维斯 → 对白选择 → 好感度与印章变化 → 自动存档 → 关闭页面 → 继续游戏回到街头。</p>
        <h3 className="v4-sub">主界面入口</h3>
        <ul className="v4-list">
          <li><b>3D 世界</b>：摇杆/键盘走动，拖动转镜头；跟随光柱走近人物与地点，点互动按钮触发剧情、探索、约会与节日。</li>
          <li><b>菜单覆盖层</b>：图鉴、回忆、护照、手机、地图与设置从 3D 世界右上角打开，关闭即回到街头。</li>
          <li><b>地图</b>：十座城市资料与快速旅行（需已解锁且资金 ≥15）。</li>
          <li><b>手机</b>：九位男主关系数据、三阶段旅途消息与约会邀请。</li>
          <li><b>人物图鉴 / 回忆相册</b>：相遇后解锁档案；关键选择、记忆与结局收集跨存档保留。</li>
          <li><b>声音</b>：十城程序合成环境音、音乐与音效，设置里可分别调音量或静音；横屏体验更佳。</li>
          <li><b>当前任务 / 关系 / 护照 / 游戏菜单</b>：由引擎实时生成。</li>
        </ul>
        <h3 className="v4-sub">数据来源与边界</h3>
        <p className="v4-note">角色、城市、剧情选项、数值与结局阈值来自历史 30 天可玩版恢复；开场叙述、天气、日期、场所与 HUD 为 V4.0 新设计，界面中已逐处标注。人物为程序化开发代理（非正式蒙皮），城市为开发街区；声音为程序合成并已标注来源。</p>
        {DEV_LINKS && <p className="v4-note">开发试玩台（进度不与正式旅程互通）：<a href="/?mode=3d">/?mode=3d</a> · <a href="/?mode=v3">/?mode=v3</a> · <a href="/?mode=world">/?mode=world</a>。</p>}
      </ScreenShell>
    );
  }

  // ============================ 版本信息与更新记录 ============================
  if (screen === "changelog") {
    return (
      <ScreenShell title="版本信息与更新记录" subtitle={`${GAME_VERSION} · ${CHANNEL_LABEL[BUILD_CHANNEL]} · 存档数据 v${SAVE_SCHEMA_VERSION}`} onBack={() => setScreen(backTarget)}>
        {[...CHANGELOG].reverse().map((c) => (
          <div className="v4-release" key={c.version}>
            <h3>{c.version} <small>{c.date}</small></h3>
            <ul>{c.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </div>
        ))}
        <h3 className="v4-sub">本次更新内容</h3>
        <ul className="v4-list">{RELEASE_NOTES.map((l, i) => <li key={i}>{l}</li>)}</ul>
        {DEV_LINKS && <div className="v4-actions"><button onClick={() => setScreen("devpanel")}>打开开发者更新面板</button></div>}
      </ScreenShell>
    );
  }

  // ============================ 开发者更新面板（任务 8） ============================
  if (screen === "devpanel") {
    return (
      <ScreenShell title="开发者更新面板" subtitle={`当前版本 ${GAME_VERSION} · ${CHANNEL_LABEL[BUILD_CHANNEL]} · 存档 v${SAVE_SCHEMA_VERSION}`} onBack={() => setScreen(backTarget)}>
        <div className="v4-stats compact">
          <Stat label="游戏版本" value={GAME_VERSION} /><Stat label="存档版本" value={`v${SAVE_SCHEMA_VERSION}`} />
          <Stat label="构建频道" value={BUILD_CHANNEL === "release" ? "正式版本" : "开发版本"} />
          <Stat label="已完成 / 总模块" value={`${completedModules().length} / ${MODULES.length}`} />
        </div>
        <h3 className="v4-sub">本次更新内容</h3>
        <ul className="v4-list">{RELEASE_NOTES.map((l, i) => <li key={i}>{l}</li>)}</ul>
        <h3 className="v4-sub">已完成模块</h3>
        <div className="v4-modulelist done">{completedModules().map((m) => <div key={m.id}><b>{m.title}</b><small>{m.note}</small></div>)}</div>
        <h3 className="v4-sub">待开发 / 部分完成模块</h3>
        <div className="v4-modulelist pending">{pendingModules().map((m) => <div key={m.id}><b>{m.title}</b><small>{m.status === "partial" ? "部分完成" : "待开发"} · {m.note}</small></div>)}</div>
        <h3 className="v4-sub">已知问题</h3>
        <ul className="v4-list">{KNOWN_ISSUES.map((k, i) => <li key={i}>{k}</li>)}</ul>
        <h3 className="v4-sub">版本与存档迁移状态</h3>
        <p className="v4-note">{boot?.upgrade?.reason ?? "本次启动未执行升级"}{boot?.upgrade?.backupKey ? ` · 备份键 ${boot.upgrade.backupKey}` : ""}</p>
        <div className="v4-actions"><button onClick={rollback} disabled={!boot?.upgrade?.backupKey}>回退到升级前备份</button></div>
        {rollbackInfo && <p className="v4-note">{rollbackInfo}</p>}
      </ScreenShell>
    );
  }

  // ============================ 3D 世界主界面（菜单/对白为覆盖层） ============================
  const objective = currentObjective(data);
  const weather = weatherFor(data.unlock.currentDay, data.free.cityId, data.free.timeOfDay);
  const chapterEval = evaluateChapter(data.unlock.currentDay, data.unlock);
  const scenes = buildDayScenes(data.unlock.currentDay);
  const destination = nextStoryDestination(data);
  const activeLateScene = currentLateScene(data);
  const lateScenes = activeLateScene ? [activeLateScene] : [];
    const ending = resolveEnding(data.rel);

  const renderPanel = () => {
    switch (panel) {
      case "story":
        return (
          <div className="v4-panel">
            <h2>Day {data.unlock.currentDay} 剧情与对话 <SourceTag tag={data.unlock.currentDay <= EARLY_END_DAY ? "restored" : "new-design"} show={settings.showSource} /></h2>
            <p className="v4-hint">{travelDate(data.unlock.currentDay)} · {CHAPTERS[data.unlock.currentDay - 1]?.title ?? ""} · 选项会真实写入好感度、旗标、印章与主线完成状态。</p>
            {!data.intro.completed && <p className="v4-hint">请先完成上方的开场步骤。</p>}
            {destination && destination.cityId !== data.free.cityId && <div className="v4-actions">
              <button className="primary" onClick={goToStory}>前往主线地点 · {destination.cityName}</button>
              <span>本次主线行程已包含在旅程中，不消耗旅行资金。</span>
            </div>}
            {data.unlock.currentDay <= EARLY_END_DAY ? (
              scenes.length === 0 ? <p className="v4-hint">当日没有历史核心场景数据。</p> : scenes.map((scene) => {
                const done = data.unlock.completedMain.includes(scene.id);
                return (
                  <article className={`v4-scene ${done ? "done" : ""}`} key={scene.id}>
                    <LeadPortrait className="v4-scene-portrait" portrait={dialogPortrait(scene.leadId, {
                      text: leadLinesText(scene.lines, scene.leadId),
                      affinity: data.rel.leads[scene.leadId]?.affinity,
                    })} />
                    <div className="v4-scene-meta">{scene.location} · {scene.period} · {scene.speaker} · {scene.type} 事件</div>
                    {done || (destination?.sceneId === scene.id && destination.cityId === data.free.cityId)
                      ? <><p className="v4-scene-text">{scene.text}</p>{scene.lines && <ScriptLines lines={scene.lines} textSpeed={textSpeed} />}</>
                      : <p className="v4-scene-text">抵达本段剧情地点后开启。</p>}
                    <div className="v4-choices">
                      {scene.choices.map((c, i) => (
                        <button key={i} disabled={done || destination?.sceneId !== scene.id || destination.cityId !== data.free.cityId} onClick={() => applyDay(scene, i)}>
                          <strong>{c.text}</strong><small>{c.preview} · {c.quality === "positive" ? "主动靠近" : c.quality === "steady" ? "稳妥回应" : "保持距离"}</small>
                        </button>
                      ))}
                    </div>
                    {done && <div className="v4-done">✓ 本段剧情已完成</div>}
                  </article>
                );
              })
            ) : lateScenes.length > 0 ? (
              <>
                <p className="v4-hint">你的选择会记录在旅程中。</p>
                {(() => {
                  const scene = lateScenes[0];
                  return (
                    <article className="v4-scene">
                      <LeadPortrait className="v4-scene-portrait" portrait={dialogPortrait(
                        leadIdFromSpeaker(scene.speaker) ?? leadIdFromLines(scene.lines),
                        { text: scene.text },
                      )} />
                      <div className="v4-scene-meta">{scene.location} · {scene.period} · {scene.speaker} · Day {scene.day}</div>
                      {data.rel.endingLocked || (destination?.sceneId === scene.id && destination.cityId === data.free.cityId)
                        ? <><p className="v4-scene-text">{scene.text}</p>{scene.lines && <ScriptLines lines={scene.lines} textSpeed={textSpeed} />}</>
                        : <p className="v4-scene-text">抵达本段剧情地点后开启。</p>}
                      <div className="v4-choices">{scene.choices.map((c) => (
                        <button key={c.id} disabled={destination?.sceneId !== scene.id || destination.cityId !== data.free.cityId} onClick={() => applyLate(scene, c.id)}><strong>{c.text}</strong><small>{c.preview}</small></button>
                      ))}</div>
                    </article>
                  );
                })()}
                {data.rel.endingLocked && <div className="v4-effects">结局：{ending.name} — {ending.description}（{ending.reason}）</div>}
              </>
            ) : <p className="v4-hint">该章节暂无路线场景数据，未使用占位内容。</p>}
            <div className="v4-actions">
              <button className="primary" disabled={!data.intro.completed || data.unlock.currentDay === DAY_COUNT || (data.unlock.currentDay <= EARLY_END_DAY ? !areDayScenesDone(data.unlock.currentDay, data.unlock) : !lateDayDone(data.unlock))} onClick={advanceDay}>推进到下一天</button>
              <span className="v4-hint">当日主线完成：{(data.unlock.currentDay <= EARLY_END_DAY ? areDayScenesDone(data.unlock.currentDay, data.unlock) : lateDayDone(data.unlock) || data.rel.endingLocked) ? "是" : "否"}</span>
            </div>
          </div>
        );

      case "interact":
        return (
          <div className="v4-panel">
            <h2>人物互动与城市探索 <SourceTag tag="new-design" show={settings.showSource} /></h2>
            <p className="v4-hint">当前：{venueLabel(data.free)} · {timeLabel(data.free.timeOfDay)} · 精力 {data.free.energy} · 今日探索 {data.free.exploreCountByDay[data.free.day] ?? 0} / 2 次</p>
            <div className="v4-actions">
              <button disabled={data.free.timeOfDay === "night"} onClick={() => applyFree(advanceTime(data.free))}>推进时段</button>{data.free.timeOfDay === "night" && <span>请完成当天剧情后推进到下一天</span>}
              <button onClick={() => applyFree(restAtVenue(data.free))}>休息 +3 精力</button>
              <button onClick={() => applyFree(triggerRandomEvent(data.free))}>随机事件</button>
              <button onClick={() => applyFree(takePhoto(data.free, venueLabel(data.free)))}>拍照打卡</button>
            </div>
            <h3 className="v4-sub">可进入场所</h3>
            <div className="v4-cards">
              {venuesForCity(data.free.cityId).map((v) => {
                const open = venueIsOpen(v, data.free.timeOfDay);
                const hidden = v.type === "hidden" && !data.free.hiddenPlaces.includes(v.id);
                const dayLocked = (v.id === "brooklyn_studio" && data.unlock.currentDay < 2) || (v.id === "screening_room" && data.unlock.currentDay < 3);
                return (
                  <button key={v.id} className={data.free.venueId === v.id ? "active" : ""} disabled={!open || hidden || dayLocked}
                    onClick={() => applyFree(enterVenue(data.free, v.id))}>
                    <strong>{v.name}</strong><small>{hidden ? "尚未发现" : dayLocked ? "剧情推进后开放" : open ? `开放 ${v.openHours.join("/")}` : "当前时段不开放"}</small><span>{v.description}</span>
                  </button>
                );
              })}
            </div>
            <h3 className="v4-sub">NPC 对话</h3>
            <div className="v4-chips">
              {npcsForCity(data.free.cityId).map((n) => (
                <button key={n.id} disabled={data.free.venueId !== n.venueId} onClick={() => applyFree(talkToNpc(data.free, n.id, data.unlock))}>
                  {n.name}<small>{data.free.venueId === n.venueId ? n.line : `需进入 ${venueById(n.venueId)?.name}`}</small>
                </button>
              ))}
            </div>
            <div className="v4-actions"><button className="primary" onClick={() => setOverlayPanel(null)}>回到 3D 世界街头</button></div>

            <h3 className="v4-sub">历史探索地点{currentExplore ? ` · ${currentExplore.country} · ${currentExplore.city}` : ""} <SourceTag tag="restored" show={settings.showSource} /></h3>
            {!currentExplore && <p className="v4-hint">当前城市暂无探索地点数据。</p>}
            {(currentExplore?.places ?? []).map((p, i) => (
              <article className="v4-place" key={i}>
                <h3>{p.name} <small>{p.encounterId ? `可偶遇 ${p.encounterId}` : "在地生活"}</small></h3>
                <p className="v4-hint">{p.opening} 纪念品：{p.keepsake}</p>
                <div className="v4-chips">{p.choices.map((c) => (
                  <button key={c.id} onClick={() => {
                    const r = explorePlace(data.free, i, c.id, data.unlock);
                    applyFree(r);
                    if (r.ok && r.choice) setEffects([r.message, r.choice.outcome]);
                  }}>{c.text}<small>{c.preview}</small></button>
                ))}</div>
              </article>
            ))}
            <h3 className="v4-sub">支线玩法（{PLAYABLE_COUNT} 项可运行 / {TEMPLATE_COUNT} 项框架）</h3>
            <div className="v4-cards">
              {SIDE_ACTIVITIES.map((a) => {
                // 约会副本/寻宝可选地点（此前 UI 恒为第 1 个，其余地点不可达）。
                const choices = a.kind === "date_dungeon"
                  ? (inConvergence(data) ? [CONVERGENCE_DATE_SPOT] : (DATE_SPOTS[data.free.activeLeadId ?? "davis"] ?? [])).map((spot, i) => ({ label: spot, payload: { placeIndex: i } }))
                  : a.kind === "city_treasure"
                    ? (currentExplore?.places ?? []).map((place, i) => ({ label: place.name, payload: { placeIndex: i } }))
                    : null;
                if (choices) return (
                  <article key={a.kind} className="v4-place">
                    <strong>{a.title}</strong><small>可实际运行 · 选择地点</small><span>{a.description}</span>
                    <div className="v4-chips">{choices.map((c) => (
                      <button key={c.label} onClick={() => applySide(a.kind, c.payload)}>{c.label}</button>
                    ))}</div>
                  </article>
                );
                return (
                  <button key={a.kind} className={a.status === "template" ? "tpl" : ""} onClick={() => applySide(a.kind)}>
                    <strong>{a.title}</strong><small>{a.status === "template" ? "框架 · 内容待扩展" : "可实际运行"}</small><span>{a.description}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );

      case "map":
        return (
          <div className="v4-panel">
            <h2>世界地图 <SourceTag tag="restored" show={settings.showSource} /></h2>
            <p className="v4-hint">当前城市 {cityLabel(data.free.cityId)} · 已解锁 {unlockedCityIds.length} / {CITIES.length} 座 · 快速旅行需 ¥15 与目标城市已解锁。</p>
            <div className="v4-cards">
              {CITIES.map((c) => (
                <button key={c.id} className={c.id === data.free.cityId ? "active" : ""}
                  disabled={c.id === data.free.cityId} onClick={() => applyFree(fastTravel(data.free, c.id, unlockedCityIds))}>
                  <strong>{c.nameZh}</strong><small>{c.nameEn} · {unlockedCityIds.includes(c.id) ? "已解锁" : "未解锁"}</small>
                  <span>关联角色：{c.characterIds.map((id) => leadLabel(id)).join("、") || "无"}</span>
                </button>
              ))}
            </div>
          </div>
        );

      case "phone":
        return (
          <div className="v4-panel">
            <h2>手机 · 人物通讯录 <SourceTag tag="new-design" show={settings.showSource} /></h2>
            <p className="v4-note">显示九位男主的真实关系数据（好感 / 信任 / 阶段 / 约会 / 记忆 / 旗标）。相遇后可回复一段旅途消息，也可以在对方城市发出约会邀请。</p>
            {dateSession && (() => {
              const view = dateView(dateSession);
              return <article className="v4-scene"><h3>{view.title}</h3><p>{view.text}</p>
                <div className="v4-choices">{view.choices.map(c => <button key={c.id} onClick={() => applyDate(c.id)}>{c.text}</button>)}</div>
              </article>;
            })()}
            <div className="v4-rel-grid">
              {NINE_LEADS.map((l) => {
                const r = data.rel.leads[l.id];
                return (
                  <article className="v4-rel" key={l.id}>
                    <h3>{l.localizedName} <small>{l.englishName} · {l.city}</small></h3>
                    <p className="v4-hint">{l.occupation} · 阶段 {r.stage} · 好感 {r.affinity} / 信任 {r.trust} · 约会 {r.dates}</p>
                    <div className="v4-bars">
                      <div><span>好感 {r.affinity}</span><i style={{ width: `${Math.min(100, r.affinity)}%` }} /></div>
                      <div><span>信任 {r.trust}</span><i style={{ width: `${Math.min(100, r.trust)}%` }} /></div>
                    </div>
                    {(() => {
                      const contact = phoneContact(data, l.id);
                      if (!contact?.available) return <p className="v4-hint">旅途中认识后可联系</p>;
                      return <div>
                        {contact.history.map((m, i) => <p key={i}>{m.sender === "lead" ? l.localizedName : "我"} · {m.text}</p>)}
                        {contact.choices.map(c => <button key={c.id} onClick={() => replyToLead(l.id, c.id)}>{c.text}</button>)}
                        {(inConvergence(data) ? [CONVERGENCE_DATE_SPOT] : (DATE_SPOTS[l.id] ?? [])).map((spot) => (
                          <button key={spot} onClick={() => beginLeadDate(l.id, spot)}>邀请约会 · {spot}</button>
                        ))}
                      </div>;
                    })()}
                    <p className="v4-hint">记忆：{r.memories.length ? r.memories.join(" · ") : "尚未建立"}</p>
                    <p className="v4-hint">正向 {r.positiveFlags.join("/") || "—"} ｜ 负向 {r.negativeFlags.join("/") || "—"}</p>
                    {getLore(l.id) && <details><summary>语言风格与人物经历</summary><p className="v4-hint">{getLore(l.id)!.speechStyle}<br />{getLore(l.id)!.backstory}</p></details>}
                  </article>
                );
              })}
            </div>
          </div>
        );

      case "passport":
        return (
          <div className="v4-panel">
            <h2>护照 · 印章 · 收藏</h2>
            <div className="v4-stats compact">
              <Stat label="印章" value={`${stampCount(data)}`} /><Stat label="纪念品" value={`${data.free.souvenirs.length}`} />
              <Stat label="照片" value={`${data.free.photos.length}`} /><Stat label="成就" value={`${data.free.achievements.length}`} />
            </div>
            <PassportBookView data={data} />
            <Collect title="旅行纪念品" items={[...data.free.souvenirs]} />
            <Collect title="拍照打卡" items={[...data.free.photos]} />
            <Collect title="隐藏成就" items={[...data.free.achievements]} />
            <Collect title="已发现隐藏地点" items={[...data.free.hiddenPlaces]} />
            <h3 className="v4-sub">行动日志（引擎真实记录）</h3>
            <div className="v4-log">{data.free.log.slice(-40).map((l, i) => <div key={i}>{l}</div>)}</div>
          </div>
        );

      case "codex":
        return (
          <div className="v4-panel">
            <h2>人物图鉴</h2>
            <CodexView data={data} />
          </div>
        );

      case "album":
        return (
          <div className="v4-panel">
            <h2>回忆相册</h2>
            <AlbumView data={data} />
            <h3 className="v4-sub">结局收集</h3>
            <EndingsView collection={endingCollection} />
          </div>
        );

      case "quest":
        return (
          <div className="v4-panel">
            <h2>当前任务与章节解锁</h2>
            <div className="v4-objective"><b>{objective.title}</b><p>{objective.detail}</p><small>{objective.done ? "已完成" : "进行中"}</small></div>
            <h3 className="v4-sub">Day {data.unlock.currentDay} 章节条件</h3>
            <p className={chapterEval.unlocked ? "v4-ok" : "v4-no"}>{chapterEval.reason}</p>
            <ul className="v4-conds">{chapterEval.results.map((r, i) => (
              <li key={i} className={r.satisfied ? "ok" : ""}>{r.satisfied ? "✓" : "○"} {r.condition.label} <em>{r.detail}</em></li>
            ))}</ul>
            <h3 className="v4-sub">32 天章节地图</h3>
            <div className="v4-chapters">{CHAPTERS.map((c) => {
              const ev = evaluateChapter(c.day, data.unlock);
              return <button key={c.day} className={`${ev.unlocked ? "on" : ""} ${c.day === data.unlock.currentDay ? "cur" : ""}`} title={ev.reason}>D{c.day}<small>{ev.unlocked ? "已解锁" : "未解锁"}</small></button>;
            })}</div>
          </div>
        );

      case "relation":
        return (
          <div className="v4-panel">
            <h2>好感度与结局判定 <SourceTag tag="new-design" show={settings.showSource} /></h2>
            <p className="v4-hint">锁线对象：{data.rel.lockedLeadId ? leadLabel(data.rel.lockedLeadId) : "独行 / 未锁线"} · 独行进度 {data.rel.soloProgress} · 已结算结局 {data.rel.endingId ?? "无"}</p>
            <div className="v4-effects">实时判定：{ending.id} · {ending.name} — {ending.description}（依据：{ending.reason}）</div>
            <div className="v4-rel-grid">{NINE_LEADS.map((l) => {
              const r = data.rel.leads[l.id];
              return <article className="v4-rel" key={l.id}><h3>{l.localizedName}</h3>
                <div className="v4-bars"><div><span>好感 {r.affinity}</span><i style={{ width: `${Math.min(100, r.affinity)}%` }} /></div><div><span>信任 {r.trust}</span><i style={{ width: `${Math.min(100, r.trust)}%` }} /></div></div>
                <p className="v4-hint">阶段 {r.stage} ｜ 约会 {r.dates} ｜ 越界 {r.boundaryBrokenCount} ｜ 记忆 {r.memories.length}</p>
              </article>;
            })}</div>
          </div>
        );

      case "menu":
        return (
          <div className="v4-panel">
            <h2>游戏菜单</h2>
            <h3 className="v4-sub">存档</h3>
            <div className="v4-slotlist">
              {SLOT_IDS.map((id) => renderSlotRow(id, true))}
            </div>
            <div className="v4-actions"><button onClick={() => { setBackTarget("game"); setOverlayPanel(null); setScreen("settings"); }}>游戏设置</button>{DEV_LINKS && <button onClick={() => { setBackTarget("game"); setOverlayPanel(null); setScreen("devpanel"); }}>开发者更新面板</button>}<button onClick={() => { setOverlayPanel(null); setScreen("menu"); }}>返回主菜单</button></div>
            <p className="v4-note">返回主菜单不会丢失进度：自动存档与手动槽均写入本机浏览器存储。{DEV_LINKS && <>开发试玩台：<a href="/?mode=3d">原 3D 基线 ↗</a> · <a href="/?mode=v3">V3 ↗</a></>}</p>
          </div>
        );
    }
  };

  const worldModel = buildWorldSceneModel(data);
  const dateDialogView = dateSession ? dateView(dateSession) : null;
  return (
    <div className="v4-world-shell">
      <Suspense fallback={<div className="v4-world-loading">正在进入{cityLabel(data.free.cityId)}…</div>}>
        <World3DGame
          venueKey={worldModel.venueKey}
          cityLabel={cityLabel(data.free.cityId)}
          objective={worldModel.objective}
          dayLabel={`Day ${data.unlock.currentDay} / ${DAY_COUNT} · ${timeLabel(data.free.timeOfDay)} · ${weather.label}`}
          points={worldModel.points}
          people={worldModel.people}
          playerName={data.playerName}
          avatar={data.avatar}
          paused={!!dialog || !!overlayPanel || !!dateSession || !!transitionText}
          transitionText={transitionText}
          onInteract={handleWorldInteract}
          onOpenMenu={() => { setPanel("menu"); setOverlayPanel("menu"); }}
        />
      </Suspense>
      {toast && <div className="v4-world-toast" role="status">{toast}</div>}

      {dateSession && dateDialogView && (
        <div className="v4-dialog-backdrop">
          <section className="v4-dialog" role="dialog" aria-label={dateDialogView.title}>
            <div className="v4-dialog-layout">
              <LeadPortrait className="v4-dialog-portrait" portrait={dialogPortrait(dateSession.leadId, {
                quality: dateSession.step === "conversation" ? "positive" : undefined,
                affinity: data.rel.leads[dateSession.leadId]?.affinity,
              })} />
              <div className="v4-dialog-main">
                <h2>{dateDialogView.title}</h2>
                <p className="v4-dialog-text">{dateDialogView.text}</p>
                <div className="v4-dialog-choices">
                  {dateDialogView.choices.map((c) => (
                    <button key={c.id} className="primary" onClick={() => applyDate(c.id)}>{c.text}</button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {dialog && !dateSession && (
        <div className="v4-dialog-backdrop">
          <section className="v4-dialog" role="dialog" aria-label={dialog.title}>
            <div className="v4-dialog-layout">
              <LeadPortrait className="v4-dialog-portrait" portrait={dialog.portrait} />
              <div className="v4-dialog-main">
                <div className="v4-dialog-head">
                  <div><h2>{dialog.title}</h2>{dialog.subtitle && <small>{dialog.subtitle}</small>}</div>
                  <button aria-label="关闭对白" onClick={closeDialog}>×</button>
                </div>
                {dialog.text && <p className="v4-dialog-text">{dialog.text}</p>}
                {dialog.lines && dialog.lines.length > 0 && <ScriptLines lines={dialog.lines} textSpeed={textSpeed} />}
                {dialog.effects && dialog.effects.length > 0 && (
                  <div className="v4-effects">{dialog.effects.join(" · ")}</div>
                )}
                <div className="v4-dialog-choices">
                  {dialog.choices.map((c) => (
                    <button key={c.id} className={c.primary ? "primary" : ""} onClick={c.onChoose}>
                      <strong>{c.label}</strong>{c.detail && <small>{c.detail}</small>}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {overlayPanel && !dialog && !dateSession && (
        <div className="v4-overlay-backdrop">
          <section className="v4-overlay" role="dialog" aria-label="游戏菜单">
            <div className="v4-overlay-head">
              <div><span className="v4-overline">WORLD HEART PASSPORT</span>
                <h2>Day {data.unlock.currentDay} · {cityLabel(data.free.cityId)} · {venueLabel(data.free)}</h2>
                <small>{objective.title} · 精力 {data.free.energy} · 资金 ¥{data.free.funds} · 印章 {stampCount(data)} · 同行 {leadLabel(data.free.activeLeadId)}</small>
              </div>
              <button aria-label="关闭菜单回到3D世界" onClick={() => setOverlayPanel(null)}>× 回到街头</button>
            </div>
            <nav className="v4-dock">
              {PANELS.map(([id, label]) => (
                <button key={id} className={panel === id ? "active" : ""}
                  onClick={() => { setPanel(id); setOverlayPanel(id); }}>{label}</button>
              ))}
            </nav>
            <div className="v4-overlay-body">{renderPanel()}</div>
          </section>
        </div>
      )}
    </div>
  );
}

/** CG 真视频播放（Muse 重制版，非原版原件：原版两段 CG 本体经 Codex
 *  2026-12-19 核实不存在，gg 拍板由 Muse 按 Day One 视觉重做）。
 *  静音自动播放兼容 iOS；字幕沿用分镜文案按进度叠加；可跳过；
 *  视频加载/播放失败时兜底回分镜序列，不卡开场流程。 */
function CinematicVideo({ src, poster, icon, panels, onDone }: {
  src: string; poster: string; icon?: string;
  panels: readonly CinematicPanel[]; onDone: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const [ended, setEnded] = useState(false);
  const [progress, setProgress] = useState(0);
  if (failed) return <CinematicSequence panels={panels} poster={poster} onDone={onDone} />;
  const index = Math.min(panels.length - 1, Math.floor(progress * panels.length));
  const panel = panels[index];
  return (
    <div className="fw-opening" data-framework={FRAMEWORK_MARKER}>
      <video
        className="fw-cg-video"
        src={src}
        poster={poster}
        autoPlay
        muted
        playsInline
        preload="auto"
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (v.duration > 0) setProgress(Math.min(1, v.currentTime / v.duration));
        }}
        onEnded={() => { setEnded(true); setProgress(1); }}
        onError={() => setFailed(true)}
      />
      <div className="fw-cg-vignette" />
      <div className="fw-cg">
        <div className="fw-cg-body">
          {icon && <img className="fw-cg-icon" src={icon} alt="管家" />}
          <p className="fw-kicker">{panel.kicker}</p>
          <h1>{panel.title}</h1>
          <div className="fw-cg-lines">{panel.lines.map((l, i) => <p key={i}>{l}</p>)}</div>
        </div>
        <div className="fw-cg-bar">
          <div className="fw-cg-dots">{panels.map((_, i) => <i key={i} className={i <= index ? "on" : ""} />)}</div>
          {ended
            ? <button className="fw-btn primary" onClick={onDone}>继续</button>
            : <button className="fw-cg-skip" onClick={onDone}>跳过</button>}
        </div>
      </div>
    </div>
  );
}

/** CG 分镜序列（视频兜底；阶段顺序不变）。 */
function CinematicSequence({ panels, poster, onDone }: { panels: readonly CinematicPanel[]; poster?: string; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const panel = panels[index];
  const last = index >= panels.length - 1;
  return (
    <div className="fw-opening" data-framework={FRAMEWORK_MARKER}>
      {poster
        ? <img className="fw-bg-art" src={poster} alt="" aria-hidden="true" />
        : <div className={`fw-cg-scene ${panel.scene}`} />}
      <div className="fw-cg-vignette" />
      <div className="fw-cg">
        <div className="fw-cg-body">
          <p className="fw-kicker">{panel.kicker}</p>
          <h1>{panel.title}</h1>
          <div className="fw-cg-lines">{panel.lines.map((l, i) => <p key={i}>{l}</p>)}</div>
        </div>
        <div className="fw-cg-bar">
          <div className="fw-cg-dots">{panels.map((_, i) => <i key={i} className={i <= index ? "on" : ""} />)}</div>
          <button className="fw-btn primary" onClick={() => (last ? onDone() : setIndex(index + 1))}>{last ? "继续" : "下一幕"}</button>
          <button className="fw-cg-skip" onClick={onDone}>跳过</button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------- 复用小组件 ----------------------------
function ScreenShell({ title, subtitle, onBack, children }: {
  title: string; subtitle: string; onBack?: () => void; children: React.ReactNode;
}) {
  return (
    <div className="v4-screen">
      <RotateHint />
      <div className="v4-screen-card">
        <div className="v4-screen-head">
          <img className="v4-logo tiny" src="/assets/brand/world-heart-passport-emblem.svg" alt="" />
          <div><span className="v4-overline">WORLD HEART PASSPORT</span><h1>{title}</h1><p>{subtitle}</p></div>
        </div>
        {children}
        <div className="v4-screen-foot">
          {onBack && <button onClick={onBack}>返回</button>}
          {DEV_LINKS && <a href="/?mode=3d">开发试玩台 · 原 3D 基线 ↗</a>}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="v4-stat"><small>{label}</small><strong>{value}</strong></div>;
}

function SourceTag({ tag, show }: { tag: "restored" | "new-design" | "missing"; show: boolean }) {
  if (!show) return null;
  const text = tag === "restored" ? "历史恢复" : tag === "new-design" ? "V4.0 新设计" : "历史缺失";
  return <span className={`v4-tag ${tag}`}>{text}</span>;
}

function Collect({ title, items }: { title: string; items: string[] }) {
  return <div className="v4-collect"><h3>{title} <small>{items.length}</small></h3>
    {items.length ? <div className="v4-chips static">{items.map((x, i) => <span key={i}>{x}</span>)}</div> : <p className="v4-hint">暂无记录（不使用占位数据）</p>}
  </div>;
}

/** 竖屏手机提示横屏（不阻断游玩，可关闭；横屏/桌面不显示，CSS 控制）。 */
function RotateHint() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div className="v4-rotate-hint" role="note">
      <span>横屏体验更佳：把手机横过来，对白与地图都更宽敞。</span>
      <button aria-label="关闭横屏提示" onClick={() => setDismissed(true)}>知道了</button>
    </div>
  );
}

function VolumeSlider({ label, value, disabled, onChange }: {
  label: string; value: number; disabled: boolean; onChange: (v: number) => void;
}) {
  return (
    <label className="v4-volume">
      <span>{label} <b>{value}%</b></span>
      <input type="range" min={0} max={100} step={1} value={value} disabled={disabled}
        aria-label={label} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function CodexView({ data }: { data: GameData }) {
  const entries = buildCodex(data);
  const metCount = entries.filter((e) => e.met).length;
  return (
    <div>
      <p className="v4-hint">已相遇 {metCount} / {entries.length} 人。未相遇的人只显示城市，旅途中相遇后解锁完整档案。</p>
      <div className="v4-rel-grid">
        {entries.map((e) => (
          <article className={`v4-rel ${e.met ? "" : "locked"}`} key={e.id}>
            {/* 图鉴用 calm 立绘；未相遇不露脸，保持解锁悬念 */}
            {e.met && <LeadPortrait className="v4-codex-portrait" portrait={{ leadId: e.id, expression: "calm" }} />}
            <h3>{e.met ? e.localizedName : "？？？"} <small>{e.met ? `${e.englishName} · ${e.age} 岁 · ${e.country} · ${e.city}` : `${e.city} · 尚未相遇`}</small></h3>
            {e.met && e.profile ? (
              <>
                <p className="v4-hint">{e.occupation} · 阶段 {e.stageLabel} · 好感 {e.affinity} / 信任 {e.trust} · 约会 {e.dates} 次</p>
                <div className="v4-bars">
                  <div><span>好感 {e.affinity}</span><i style={{ width: `${Math.min(100, e.affinity)}%` }} /></div>
                  <div><span>信任 {e.trust}</span><i style={{ width: `${Math.min(100, e.trust)}%` }} /></div>
                </div>
                <p className="v4-hint"><b>性格</b> {e.profile.personality}</p>
                <p className="v4-hint"><b>初遇</b> {e.profile.firstMeeting}</p>
                <details>
                  <summary>完整档案（新设计补写）</summary>
                  <p className="v4-hint"><b>经历</b> {e.profile.backstory}</p>
                  <p className="v4-hint"><b>说话方式</b> {e.profile.speechStyle}</p>
                  <p className="v4-hint"><b>习惯</b> {e.profile.habits}</p>
                  <p className="v4-hint"><b>专属约会</b> {e.profile.dateScenario}</p>
                </details>
                {e.memories.length > 0 && <p className="v4-hint">共同记忆：{e.memories.join(" · ")}</p>}
              </>
            ) : <p className="v4-hint">在{e.city}的旅途中相遇后解锁。</p>}
          </article>
        ))}
      </div>
    </div>
  );
}

function AlbumView({ data }: { data: GameData }) {
  const album = buildMemoryAlbum(data);
  if (album.total === 0) return <p className="v4-hint">相册还是空的：做出关键选择、与人物建立记忆、拍照打卡后，这里会慢慢填满。</p>;
  return (
    <div>
      <p className="v4-hint">共 {album.total} 条真实记录，来自你的选择与旅途。</p>
      {album.pivotal.map((g) => <Collect key={`p-${g.leadId}`} title={`关键选择 · ${g.leadName}`} items={[...g.choices]} />)}
      {album.leadMemories.map((g) => <Collect key={`m-${g.leadId}`} title={`共同记忆 · ${g.leadName}`} items={[...g.memories]} />)}
      <Collect title="独行记忆" items={[...album.soloMemories]} />
      <Collect title="拍照打卡" items={[...album.photos]} />
      <Collect title="旅行纪念品" items={[...album.souvenirs]} />
      <Collect title="隐藏成就" items={[...album.achievements]} />
    </div>
  );
}

function EndingsView({ collection }: { collection: readonly EndingRecord[] }) {
  const view = buildEndingCollectionView(collection);
  return (
    <div>
      <p className="v4-hint">已达成 {view.unlockedCount} / {view.total} 类结局。收集记录保存在本机，跨存档保留；导出存档包时会一并带出。</p>
      <div className="v4-rel-grid">
        {view.entries.map((e) => (
          <article className={`v4-rel ${e.unlocked ? "" : "locked"}`} key={e.id}>
            <h3>{e.unlocked ? e.name : "？？？"} <small>{e.unlocked ? `已达成 ${e.records.length} 次` : "尚未达成"}</small></h3>
            <p className="v4-hint">{e.hint}</p>
            {e.records.map((r, i) => (
              <p className="v4-hint" key={i}>
                {r.playerName} · {r.leadId ? `与 ${NINE_LEADS.find((l) => l.id === r.leadId)?.localizedName ?? r.leadId}` : "独行"} · {formatSlotTime(r.at)}
              </p>
            ))}
          </article>
        ))}
      </div>
    </div>
  );
}

function PassportBookView({ data }: { data: GameData }) {
  const book = buildPassportBook(data);
  return (
    <div>
      <p className="v4-hint">已到访 {book.visitedCities} / {book.pages.length} 座城市 · 共 {book.totalStamps} 枚印章。</p>
      <div className="v4-passport-pages">
        {book.pages.map((page) => (
          <article className={`v4-passport-page ${page.visited ? "visited" : ""}`} key={page.cityId}>
            <h3>{page.cityNameZh} <small>{page.cityNameEn}</small></h3>
            {page.stamps.length > 0
              ? <div className="v4-stamps">{page.stamps.map((stamp) => <span key={stamp} className="v4-stamp">{stamp}</span>)}</div>
              : <p className="v4-hint">{page.visited ? "已到访，印章待收集" : "尚未到访"}</p>}
          </article>
        ))}
      </div>
      {book.allStamps.length > 0 && <Collect title="全部印章" items={[...book.allStamps]} />}
    </div>
  );
}
