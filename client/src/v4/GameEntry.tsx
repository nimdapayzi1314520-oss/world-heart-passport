import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./v4.css";
import {
  AUTOSAVE_KEY, BOOT_STEP_LABELS, SHOW_SOURCE_KEY, runBootChecks,
  type BootReport, type BootSettings,
} from "./BootChecks";
import {
  SLOT_IDS, deleteSlot, formatSlotTime, initialGameData, listSlots, restoreLastBackup,
  selectRecentSlot, shouldWriteAutosave, slotSummary, stampCount, writeSlot, type GameData, type SaveSlot, type StorageLike,
} from "./SaveSystem";
import {
  BUILD_CHANNEL, CHANGELOG, CHANNEL_LABEL, GAME_VERSION, KNOWN_ISSUES, MODULES,
  RELEASE_NOTES, SAVE_SCHEMA_VERSION, completedModules, pendingModules,
} from "./Version";
import {
  cityLabel, currentObjective, leadLabel, timeLabel, travelDate, venueLabel, weatherFor,
} from "./GameView";
import {
  INTRO_STEP_COUNT, INTRO_STEP_TITLES, applyIntroChoice, applyIntroInteraction,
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
import { exploreWorldPoint, worldVenueKey } from "./WorldExploreBridge";
import { resolveEnding } from "../v3/systems/Relationship";
import { showDevLinks } from "./EntryPolicy";
import {
  TEXT_SPEED_LABELS, TEXT_SPEED_MS, loadSoundSettings, loadTextSpeed,
  saveSoundSettings, saveTextSpeed, type SoundSettings, type TextSpeed,
} from "./PlayerSettings";
import { SOUND_SOURCE_NOTE, ambienceForCity, soundEngine } from "./Sound";
import {
  buildCodex, buildEndingCollectionView, buildMemoryAlbum, buildPassportBook,
  exportSaveBundle, importSaveBundle, loadEndingCollection, recordEnding,
  type EndingRecord,
} from "./Collection";

const DEV_LINKS = typeof window !== "undefined" && showDevLinks(window.location.search);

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

const NineWorldTour = lazy(() => import("./NineWorldTour"));

type Screen = "world" | "boot" | "menu" | "profile" | "game" | "slots" | "passport" | "codex" | "album" | "endings" | "settings" | "help" | "changelog" | "devpanel";
type Panel = "story" | "interact" | "map" | "phone" | "passport" | "codex" | "album" | "quest" | "relation" | "menu";

const STORAGE: StorageLike | null = typeof window !== "undefined" ? window.localStorage : null;
const PANELS: readonly (readonly [Panel, string])[] = [
  ["story", "剧情 · 对话"], ["interact", "人物互动"], ["map", "地图"], ["phone", "手机"],
  ["passport", "护照 · 印章"], ["codex", "人物图鉴"], ["album", "回忆相册"],
  ["quest", "当前任务"], ["relation", "关系 · 结局"], ["menu", "游戏菜单"],
];

export default function GameEntry() {
  const [screen, setScreen] = useState<Screen>("boot");
  const [data, setData] = useState<GameData>(() => initialGameData());
  const [slots, setSlots] = useState<readonly SaveSlot[]>([]);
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
  const [rollbackInfo, setRollbackInfo] = useState("");
  const [soundSettings, setSoundSettings] = useState<SoundSettings>(() => loadSoundSettings(STORAGE));
  const [textSpeed, setTextSpeed] = useState<TextSpeed>(() => loadTextSpeed(STORAGE));
  const [endingCollection, setEndingCollection] = useState<EndingRecord[]>(() => loadEndingCollection(STORAGE));
  const [bundleText, setBundleText] = useState("");
  // 刚创建档案/刚读入存档的数据不立即回写 autosave，避免覆盖已有自动存档。
  const autosaveSkipRef = useRef<GameData | null>(null);

  const notify = useCallback((text: string) => setToast(text), []);
  const refreshSlots = useCallback(() => { if (STORAGE) setSlots(listSlots(STORAGE)); }, []);

  // 任务 1：启动检查（真实分阶段进度、失败可重试）
  useEffect(() => {
    let cancelled = false;
    setBootProgress(0); setBootLabel("准备启动");
    if (!STORAGE) {
      setBoot({
        ok: false, progress: 0, completed: [], failedStep: "检查浏览器存储可用性",
        error: "当前环境无法访问浏览器存储", upgrade: null, slots: [], settings: { autosave: true, showSource: true },
        version: GAME_VERSION, saveSchemaVersion: SAVE_SCHEMA_VERSION,
      });
      return;
    }
    void runBootChecks(STORAGE, (p, l) => { if (!cancelled) { setBootProgress(p); setBootLabel(l); } }).then((r) => {
      if (cancelled) return;
      setBoot(r); setSlots(r.slots); setSettings(r.settings);
      if (r.ok) {
        setScreen("menu");
        const rec = r.upgrade?.recovered ?? null;
        setToast(rec ? `检测到最近有效存档：${slotSummary(rec)}，可用「继续游戏」恢复。` : (r.upgrade?.attempted ? r.upgrade.reason : "启动检查完成，可以开始新旅程。"));
      }
    });
    return () => { cancelled = true; };
  }, [bootAttempt]);

  // 任务 5 / 6：自动存档在每次真实状态变化后写入
  useEffect(() => {
    if ((screen !== "game" && screen !== "world") || !settings.autosave || !STORAGE) return;
    if (!shouldWriteAutosave(data, autosaveSkipRef.current)) { autosaveSkipRef.current = null; return; }
    autosaveSkipRef.current = null;
    const r = writeSlot(STORAGE, "autosave", data);
    if (r.ok) setSlots(listSlots(STORAGE));
  }, [data, screen, settings.autosave]);

  // 声音：首次用户手势解锁（浏览器自动播放策略），城市切换换环境音，
  // 对话/手机面板压低环境与音乐。
  useEffect(() => {
    const unlock = () => soundEngine.unlock(soundSettings);
    window.addEventListener("pointerdown", unlock);
    return () => window.removeEventListener("pointerdown", unlock);
  }, [soundSettings]);
  useEffect(() => { soundEngine.setCity(data.free.cityId); }, [data.free.cityId]);
  useEffect(() => {
    soundEngine.setDucked(screen === "game" && (panel === "story" || panel === "phone" || !data.intro.completed));
  }, [screen, panel, data.intro.completed]);

  // 结局结算后登记跨存档结局收集（幂等）。
  useEffect(() => {
    if (!STORAGE || !data.rel.endingLocked) return;
    const r = recordEnding(STORAGE, data);
    if (r.added) {
      setEndingCollection(r.collection);
      soundEngine.play("ending");
      setToast("✓ 结局已收入结局收集，可在主菜单查看");
    }
  }, [data]);

  // The refreshed slot list is authoritative. A recovered boot snapshot must not
  // resurrect a slot that the player deleted after startup.
  const recent = useMemo(() => selectRecentSlot(slots), [slots]);

  const startNewGame = useCallback(() => { setProfileName(""); setScreen("profile"); }, []);
  const createProfile = useCallback(() => {
    const name = profileName.trim() || "旅人";
    const fresh = initialGameData(name);
    autosaveSkipRef.current = fresh;
    setData(fresh);
    setEffects([]); setPanel("story"); setScreen("game");
    notify(`✓ 玩家档案「${name}」已创建，Day 1 开场开始`);
  }, [profileName, notify]);

  const loadSlot = useCallback((slot: SaveSlot) => {
    autosaveSkipRef.current = slot.data;
    setData(slot.data); setEffects([]); setPanel("story"); setScreen("game");
    notify(`✓ 已读取 ${slotSummary(slot)}`);
  }, [notify]);

  const continueGame = useCallback(() => {
    if (!recent) { notify("✗ 没有可用存档，请先开始新旅程"); return; }
    loadSlot(recent);
  }, [recent, loadSlot, notify]);

  const saveTo = useCallback((id: string) => {
    if (!STORAGE) return;
    const r = writeSlot(STORAGE, id, data);
    if (r.ok && r.slot) { refreshSlots(); soundEngine.play("stamp"); notify(`✓ ${r.reason} · Day ${r.slot.day} · ${r.slot.cityName} · ${r.slot.route}`); }
    else notify(`✗ ${r.reason}`);
  }, [data, refreshSlots, notify]);

  const removeSlot = useCallback((id: string) => {
    if (!STORAGE) return;
    notify(deleteSlot(STORAGE, id) ? "✓ 存档槽已删除" : "✗ 该存档槽为空");
    refreshSlots();
  }, [refreshSlots, notify]);

  const rollback = useCallback(() => {
    if (!STORAGE) return;
    const r = restoreLastBackup(STORAGE);
    setRollbackInfo(r.reason); refreshSlots();
    notify(`${r.ok ? "✓" : "✗"} ${r.reason}`);
  }, [refreshSlots, notify]);

  const setAutosave = useCallback((v: boolean) => {
    setSettings((s) => ({ ...s, autosave: v }));
    if (STORAGE) STORAGE.setItem(AUTOSAVE_KEY, v ? "on" : "off");
    notify(v ? "✓ 自动存档已开启" : "✓ 自动存档已关闭（手动存档仍可用）");
  }, [notify]);
  const setShowSource = useCallback((v: boolean) => {
    setSettings((s) => ({ ...s, showSource: v }));
    if (STORAGE) STORAGE.setItem(SHOW_SOURCE_KEY, v ? "on" : "off");
  }, []);

  const updateSound = useCallback((next: SoundSettings) => {
    setSoundSettings(next);
    saveSoundSettings(STORAGE, next);
    soundEngine.unlock(next);
    soundEngine.updateSettings(next);
  }, []);
  const updateTextSpeed = useCallback((speed: TextSpeed) => {
    setTextSpeed(speed);
    saveTextSpeed(STORAGE, speed);
  }, []);
  const doExportBundle = useCallback(() => {
    if (!STORAGE) return;
    const r = exportSaveBundle(STORAGE);
    setBundleText(r.text);
    notify(r.slotCount > 0 ? `✓ 已导出 ${r.slotCount} 个存档槽，可复制或下载` : "○ 当前没有可导出的存档槽");
  }, [notify]);
  const doImportBundle = useCallback(() => {
    if (!STORAGE) return;
    const r = importSaveBundle(STORAGE, bundleText);
    if (r.ok) { refreshSlots(); setEndingCollection(loadEndingCollection(STORAGE)); }
    notify(`${r.ok ? "✓" : "✗"} ${r.reason}`);
  }, [bundleText, refreshSlots, notify]);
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
  }, [notify]);

  const applyDay = useCallback((scene: ReturnType<typeof buildDayScenes>[number], choiceIndex: number) => {
    const r = chooseItineraryScene(data, scene.id, choiceIndex);
    if (r.ok) { setData(r.data); setEffects(r.lines); soundEngine.play("choice"); }
    notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
  }, [data, notify]);

  const applyLate = useCallback((scene: LateScene, choiceId: string) => {
    const r = chooseItineraryScene(data, scene.id, choiceId);
    if (r.ok) { setData(r.data); setEffects(r.lines); soundEngine.play("choice"); }
    notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
  }, [data, notify]);

  const goToStory = useCallback(() => {
    const r = travelToNextStory(data);
    if (r.ok) setData(r.data);
    notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
  }, [data, notify]);

  const advanceDay = useCallback(() => {
    const r = advanceStory(data);
    setData({ ...data, unlock: r.state, free: r.ok ? { ...data.free, day: r.state.currentDay, energy: Math.min(20, data.free.energy + 6), timeOfDay: "morning" } : data.free });
    notify(`${r.ok ? "✓" : "✗"} ${r.reason}`);
  }, [data, notify]);

  const applySide = useCallback((kind: SideActivityKind, payload: Record<string, unknown> = {}) => {
    const r = runSideActivity(kind, data.free, data.unlock, { leadId: data.free.activeLeadId ?? "davis", ...payload }, data.rel);
    setData({ ...data, free: r.freeRoam, unlock: r.unlock, rel: r.rel });
    notify(`${r.ok ? "✓" : "○"} ${r.message}`);
  }, [data, notify]);

  // ---- 新游戏流程 ----
  const doIntroInteract = useCallback(() => {
    const r = applyIntroInteraction(data);
    setData(r.data); setEffects(r.lines); notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
  }, [data, notify]);
  const doIntroChoice = useCallback((i: number) => {
    const r = applyIntroChoice(data, i);
    setData(r.data); setEffects(r.lines); notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
  }, [data, notify]);
  const doIntroExplore = useCallback(() => {
    const r = grantFirstStampByExploring(data);
    setData(r.data); setEffects(r.lines); notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
  }, [data, notify]);
  const doFinishIntro = useCallback(() => {
    setData(finishIntro(data)); setPanel("story");
    notify("✓ 开场完成，已进入游戏主界面；进度已自动存档");
  }, [data, notify]);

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
            {boot && !boot.ok && <button className="primary" onClick={() => { setBoot(null); setBootAttempt((a) => a + 1); }}>重试启动</button>}
            {DEV_LINKS && <a href="/?mode=3d">开发试玩台 · 原 3D Day 1 基线 ↗</a>}
          </div>
          <p className="v4-footnote">{GAME_VERSION} · {CHANNEL_LABEL[BUILD_CHANNEL]} · 存档 v{SAVE_SCHEMA_VERSION}</p>
        </div>
      </div>
    );
  }

  // ============================ 主菜单 ============================
  if (screen === "menu") {
    return (
      <ScreenShell title="主菜单" subtitle="WORLD HEART PASSPORT · 九位男主 · 三十二天 · 分区域半开放世界" onBack={undefined}>
        <div className="v4-menu-grid">
          <button className="primary" onClick={startNewGame}>开始新旅程<small>创建档案并进入 Day 1 纽约开场</small></button>
          <button disabled={!recent} onClick={continueGame}>继续游戏<small>{recent ? slotSummary(recent) : "暂无存档"}</small></button>
          <button onClick={() => { refreshSlots(); setScreen("slots"); }}>选择存档<small>3 个手动槽 + 自动存档，可读取 / 删除</small></button>
          <button onClick={() => setScreen("passport")}>我的护照<small>十城印章页、纪念品与照片</small></button>
          <button onClick={() => setScreen("codex")}>人物图鉴<small>九位男主档案，相遇后解锁</small></button>
          <button onClick={() => setScreen("album")}>回忆相册<small>关键选择、人物记忆与独行记忆</small></button>
          <button onClick={() => setScreen("endings")}>结局收集<small>已达成 {buildEndingCollectionView(endingCollection).unlockedCount} / 4 类结局（跨存档保留）</small></button>
          <button onClick={() => setScreen("settings")}>游戏设置<small>声音、文字速度、自动存档、存档导出导入</small></button>
          <button onClick={() => setScreen("help")}>游戏说明<small>操作方式、真实功能与当前实现范围</small></button>
          <button onClick={() => setScreen("changelog")}>版本信息与更新记录<small>{GAME_VERSION} · {CHANNEL_LABEL[BUILD_CHANNEL]}</small></button>
          {DEV_LINKS && <button onClick={() => setScreen("devpanel")}>开发者更新面板<small>已完成 / 待开发模块、已知问题</small></button>}
        </div>
        <button className="v4-3d-launch" disabled={!recent} onClick={() => { if (recent) { loadSlot(recent); setScreen("world"); } }}>
          <span><b>继续旅程 · 当前城市 3D 探索</b><small>{recent ? "读最近存档进入当前城市缩景，探索结果写回同一存档" : "开始新旅程后解锁，探索与主线共用一份存档"}</small></span>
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
    return (
      <ScreenShell title="创建玩家档案" subtitle="任务 3 · 新游戏流程第 1 步" onBack={() => setScreen("menu")}>
        <label className="v4-field">
          <span>玩家显示名称</span>
          <input value={profileName} maxLength={16} placeholder="例如：旅人" onChange={(e) => setProfileName(e.target.value)} />
        </label>
        <p className="v4-note">名称会写入存档并在剧情、护照与存档摘要中显示；留空则使用「旅人」。创建档案会重置当前内存中的旅程并以新的自动存档开始，手动存档槽不会被删除。</p>
        <div className="v4-actions"><button className="primary" onClick={createProfile}>进入纽约 · Day 1</button></div>
      </ScreenShell>
    );
  }

  // ============================ 选择存档 ============================
  if (screen === "slots") {
    return (
      <ScreenShell title="选择存档" subtitle="显示存档时间 / Day / 城市 / 路线，全部为真实槽位" onBack={() => setScreen("menu")}>
        <div className="v4-slotlist">
          {SLOT_IDS.map((id) => {
            const slot = slots.find((s) => s.id === id);
            return (
              <div key={id} className={`v4-slot ${slot ? "filled" : ""}`}>
                <div><strong>{slot?.label ?? (id === "autosave" ? "自动存档" : `存档 ${id.replace("slot-", "")}`)}</strong>
                  <p>{slot ? slotSummary(slot) : "空槽"}</p>
                  {slot && <small>创建 {formatSlotTime(slot.createdAt)} · {slot.gameVersion} · {slot.channel === "release" ? "正式版" : "开发版"}</small>}
                </div>
                <div className="v4-slot-actions">
                  {slot && <button onClick={() => loadSlot(slot)}>读取</button>}
                  {slot && <button onClick={() => removeSlot(id)}>删除</button>}
                </div>
              </div>
            );
          })}
        </div>
        <p className="v4-note">自动存档槽由游戏状态自动写入；手动保存请在游戏内「游戏菜单」进行，避免误覆盖。关闭页面后从主菜单「继续游戏」或此处「读取」恢复。</p>
      </ScreenShell>
    );
  }

  // ============================ 我的护照 ============================
  if (screen === "passport") {
    const source = recent?.data ?? data;
    return (
      <ScreenShell title="我的护照" subtitle={recent ? `来自最近存档 · ${slotSummary(recent)}` : "尚无存档，显示当前旅程状态"} onBack={() => setScreen("menu")}>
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
      <ScreenShell title="人物图鉴" subtitle={recent ? `来自最近存档 · ${slotSummary(recent)}` : "尚无存档，显示当前旅程状态"} onBack={() => setScreen("menu")}>
        <CodexView data={source} />
      </ScreenShell>
    );
  }
  if (screen === "album") {
    const source = recent?.data ?? data;
    return (
      <ScreenShell title="回忆相册" subtitle={recent ? `来自最近存档 · ${slotSummary(recent)}` : "尚无存档，显示当前旅程状态"} onBack={() => setScreen("menu")}>
        <AlbumView data={source} />
      </ScreenShell>
    );
  }
  if (screen === "endings") {
    return (
      <ScreenShell title="结局收集" subtitle="跨存档保留在本机，达成新结局自动登记" onBack={() => setScreen("menu")}>
        <EndingsView collection={endingCollection} />
      </ScreenShell>
    );
  }

  // ============================ 游戏设置 ============================
  if (screen === "settings") {
    return (
      <ScreenShell title="游戏设置" subtitle="所有开关都真实写入本机浏览器存储" onBack={() => setScreen("menu")}>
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
      <ScreenShell title="游戏说明" subtitle="真实功能与当前实现范围" onBack={() => setScreen("menu")}>
        <h3 className="v4-sub">试玩闭环</h3>
        <p className="v4-note">开始新旅程 → 创建档案 → 纽约 Day 1 开场 → 认识戴维斯 → 进入书店真实互动 → 做出第一项剧情选择 → 好感度与印章变化 → 自动存档 → 关闭页面 → 继续游戏。</p>
        <h3 className="v4-sub">主界面入口</h3>
        <ul className="v4-list">
          <li><b>剧情 · 对话</b>：Day1–22 剧情选项、Day23–32 路线场景、推进章节。</li>
          <li><b>人物互动</b>：场所进入、NPC 对话、时段、休息、随机事件、拍照、历史探索地点与支线。</li>
          <li><b>地图</b>：十座城市资料与快速旅行（需已解锁且资金 ≥15）。</li>
          <li><b>手机</b>：九位男主关系数据、三阶段旅途消息与约会邀请。</li>
          <li><b>人物图鉴 / 回忆相册</b>：相遇后解锁档案；关键选择、记忆与结局收集跨存档保留。</li>
          <li><b>声音</b>：十城程序合成环境音、音乐与音效，设置里可分别调音量或静音；横屏体验更佳。</li>
          <li><b>当前任务 / 关系 / 护照 / 游戏菜单</b>：由引擎实时生成。</li>
        </ul>
        <h3 className="v4-sub">数据来源与边界</h3>
        <p className="v4-note">角色、城市、剧情选项、数值与结局阈值来自历史 30 天可玩版恢复；开场叙述、天气、日期、场所与 HUD 为 V4.0 新设计，界面中已逐处标注。正式 3D 人物模型与动画尚未交付；声音为程序合成并已标注来源，不使用占位内容冒充正式资产。</p>
        {DEV_LINKS && <p className="v4-note">开发试玩台（进度不与正式旅程互通）：<a href="/?mode=3d">/?mode=3d</a> · <a href="/?mode=v3">/?mode=v3</a> · <a href="/?mode=world">/?mode=world</a>。</p>}
      </ScreenShell>
    );
  }

  // ============================ 版本信息与更新记录 ============================
  if (screen === "changelog") {
    return (
      <ScreenShell title="版本信息与更新记录" subtitle={`${GAME_VERSION} · ${CHANNEL_LABEL[BUILD_CHANNEL]} · 存档数据 v${SAVE_SCHEMA_VERSION}`} onBack={() => setScreen("menu")}>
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
      <ScreenShell title="开发者更新面板" subtitle={`当前版本 ${GAME_VERSION} · ${CHANNEL_LABEL[BUILD_CHANNEL]} · 存档 v${SAVE_SCHEMA_VERSION}`} onBack={() => setScreen("menu")}>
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

  if (screen === "world") {
    const venueKey = worldVenueKey(data.free.cityId);
    if (!venueKey) return <ScreenShell title="城市探索" subtitle="当前城市的三维场景尚在制作" onBack={() => setScreen("game")}><p>你可以先在地图返回已经开放的城市。</p></ScreenShell>;
    return <Suspense fallback={<div>正在加载城市…</div>}>
      <NineWorldTour initialCity={venueKey} onExit={() => setScreen("game")}
        onExplore={(key, index, choice) => {
          const result = exploreWorldPoint(data, key, index, choice);
          if (result.ok) { setData(result.data); setEffects([result.message, result.outcome]); }
          return result.ok ? result.outcome : result.message;
        }} />
    </Suspense>;
  }

  // ============================ 游戏主界面 ============================
  const objective = currentObjective(data);
  const weather = weatherFor(data.unlock.currentDay, data.free.cityId, data.free.timeOfDay);
  const chapterEval = evaluateChapter(data.unlock.currentDay, data.unlock);
  const scenes = buildDayScenes(data.unlock.currentDay);
  const destination = nextStoryDestination(data);
  const activeLateScene = currentLateScene(data);
  const lateScenes = activeLateScene ? [activeLateScene] : [];
  const currentExplore = exploreDataForCity(data.free.cityId);
  const ending = resolveEnding(data.rel);
  const intro = introStepContent(Math.min(data.intro.step, INTRO_STEP_COUNT - 1), data);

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
            {worldVenueKey(data.free.cityId) && <div className="v4-actions"><button className="primary" onClick={() => setScreen("world")}>进入当前城市的 3D 探索（开发缩景）</button></div>}
            {!worldVenueKey(data.free.cityId) && <p className="v4-hint">当前城市的三维探索场景还在制作，可先使用下方地点互动。</p>}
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
                  ? (DATE_SPOTS[data.free.activeLeadId ?? "davis"] ?? []).map((spot, i) => ({ label: spot, payload: { placeIndex: i } }))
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
              {SLOT_IDS.map((id) => {
                const slot = slots.find((s) => s.id === id);
                return <div className={`v4-slot ${slot ? "filled" : ""}`} key={id}>
                  <div><strong>{slot?.label ?? (id === "autosave" ? "自动存档" : `存档 ${id.replace("slot-", "")}`)}</strong><p>{slot ? slotSummary(slot) : "空槽"}</p></div>
                  <div className="v4-slot-actions">
                    {slot && <button onClick={() => loadSlot(slot)}>读取</button>}
                    {id !== "autosave" && <button onClick={() => saveTo(id)}>{slot ? "覆盖保存" : "保存"}</button>}
                    {slot && <button onClick={() => removeSlot(id)}>删除</button>}
                  </div>
                </div>;
              })}
            </div>
            <div className="v4-actions"><button onClick={() => { setScreen("settings"); }}>游戏设置</button>{DEV_LINKS && <button onClick={() => setScreen("devpanel")}>开发者更新面板</button>}<button onClick={() => setScreen("menu")}>返回主菜单</button></div>
            <p className="v4-note">返回主菜单不会丢失进度：自动存档与手动槽均写入本机浏览器存储。{DEV_LINKS && <>开发试玩台：<a href="/?mode=3d">原 3D 基线 ↗</a> · <a href="/?mode=v3">V3 ↗</a></>}</p>
          </div>
        );
    }
  };

  return (
    <div className="v4-game">
      <RotateHint />
      <header className="v4-hud">
        <div className="v4-hud-brand">
          <img className="v4-logo small" src="/assets/brand/world-heart-passport-emblem.svg" alt="" />
          <div><h1>世界心动护照</h1><p>{GAME_VERSION} · {BUILD_CHANNEL === "release" ? "正式版本" : "开发版本"}</p></div>
        </div>
        <div className="v4-stats">
          <Stat label="玩家" value={data.playerName} />
          <Stat label="Day / 日期" value={`${data.unlock.currentDay} · ${travelDate(data.unlock.currentDay).replace(" 年 ", "/").replace(" 月 ", "/").replace(" 日", "")}`} />
          <Stat label="城市" value={cityLabel(data.free.cityId)} />
          <Stat label="地点" value={venueLabel(data.free)} />
          <Stat label="时段" value={timeLabel(data.free.timeOfDay)} />
          <Stat label="天气" value={weather.label} />
          <Stat label="精力 / 资金" value={`${data.free.energy} · ¥${data.free.funds}`} />
          <Stat label="同行" value={leadLabel(data.free.activeLeadId)} />
          <Stat label="好感度" value={data.free.activeLeadId ? `${data.free.affinity[data.free.activeLeadId] ?? 0}` : "—"} />
          <Stat label="印章" value={`${stampCount(data)}`} />
        </div>
      </header>

      <div className="v4-toast" role="status">{toast}</div>

      {!data.intro.completed && (
        <section className="v4-intro">
          <div className="v4-intro-steps">{INTRO_STEP_TITLES.map((t, i) => <span key={t} className={i < data.intro.step ? "done" : i === data.intro.step ? "cur" : ""}>{i + 1} {t}</span>)}</div>
          <div className="v4-intro-body">
            <span className="v4-badge">新游戏流程 · 第 {Math.min(data.intro.step + 1, INTRO_STEP_COUNT)} / {INTRO_STEP_COUNT} 步</span>
            <h2>{intro.title}</h2>
            {intro.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            <SourceTag tag={intro.source} show={settings.showSource} />
            <p className="v4-hint">{intro.note}</p>
            {effects.length > 0 && <div className="v4-effects">本次效果：{effects.join(" · ")}</div>}
            <div className="v4-actions">
              {data.intro.step === 0 && <button className="primary" onClick={() => setData({ ...data, intro: { ...data.intro, step: 1 } })}>继续 · 安顿下来</button>}
              {data.intro.step === 1 && <button className="primary" onClick={() => setData({ ...data, intro: { ...data.intro, step: 2 } })}>继续 · 前往时代广场</button>}
              {data.intro.step === 2 && <button className="primary" onClick={doIntroInteract}>走近拍摄现场打招呼（真实互动）</button>}
              {data.intro.step === 3 && firstDayScene().choices.map((c, i) => <button key={i} onClick={() => doIntroChoice(i)}>{c.text}<small>{c.preview}</small></button>)}
              {data.intro.step === 4 && <>
                {!data.intro.firstStamp && <button onClick={doIntroExplore}>在高架公园观察，盖下第一枚印章</button>}
                <button className="primary" onClick={doFinishIntro}>{data.intro.firstStamp ? "进入游戏主界面" : "暂不收集，进入主界面"}</button>
              </>}
            </div>
          </div>
        </section>
      )}

      <nav className="v4-dock">
        {PANELS.map(([id, label]) => <button key={id} disabled={!data.intro.completed && id !== "story"} className={panel === id ? "active" : ""} onClick={() => setPanel(id)}>{label}</button>)}
      </nav>

      <main className="v4-content">
        <aside className="v4-side">
          <div className="v4-sidecard"><h3>当前任务</h3><b>{objective.title}</b><p>{objective.detail}</p></div>
          <div className="v4-sidecard"><h3>当前剧情</h3>
            <p>{!data.intro.completed ? "请先完成开场。" : destination && destination.cityId !== data.free.cityId ? `下一站 · ${destination.cityName}` : data.unlock.currentDay <= EARLY_END_DAY ? scenes.find(scene => scene.id === destination?.sceneId)?.text ?? "今日剧情已完成" : lateScenes[0]?.text ?? "今日剧情已完成"}</p>
            <small>{data.unlock.currentDay <= EARLY_END_DAY && scenes[0] ? `${scenes[0].speaker} · ${scenes[0].location}` : "Day23–32 路线"}</small>
          </div>
          <div className="v4-sidecard"><h3>好感度变化</h3>
            {effects.length ? <ul className="v4-effects-list">{effects.map((e, i) => <li key={i}>{e}</li>)}</ul> : <p className="v4-hint">做出剧情选择或与人物互动后，这里显示真实数值变化。</p>}
            <small>当前同行 {leadLabel(data.free.activeLeadId)} · 好感 {data.free.activeLeadId ? data.free.affinity[data.free.activeLeadId] ?? 0 : "—"}</small>
          </div>
          <div className="v4-sidecard"><h3>护照与印章</h3><b>{stampCount(data)} 枚</b>
            <div className="v4-chips static">{Array.from(new Set([...data.free.stamps, ...data.unlock.stamps])).slice(0, 6).map((s, i) => <span key={i}>{s}</span>)}</div>
            {stampCount(data) === 0 && <p className="v4-hint">护照第一页还是空的。</p>}
          </div>
        </aside>
        <section className="v4-panel-area">{renderPanel()}</section>
      </main>

      <footer className="v4-footer">
        React + TypeScript + Babylon.js 9.22 + Vite + pnpm ｜ 本入口为真实可玩实现，正式 3D 美术 / 动画仍缺失，声音为程序合成；未修改腾讯云线上版本。
      </footer>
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
          {onBack && <button onClick={onBack}>返回主菜单</button>}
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
