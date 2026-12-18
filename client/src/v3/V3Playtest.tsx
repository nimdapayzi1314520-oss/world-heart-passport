import { useCallback, useEffect, useMemo, useState } from "react";
import "./v3.css";
import {
  NINE_LEADS, MISSING_LEGACY_ASSETS, REGION_CONCEPT_ART, SINGLE_ROUTE_LINES, CODEX_SOURCE,
} from "./codex/NineLeads";
import { getLore } from "./codex/CharacterLore";
import {
  CITIES, EARLY_END_DAY, EXPLORE_DATA, HUB_PLACES, LOCK_DAY, ROUTE_DAYS, ROUTE_START_DAY,
  TIMES_OF_DAY, DATE_SPOTS, SOURCE_LEGEND, DAY_COUNT,
} from "./codex/WorldAtlas";
import { npcsForCity, venueById, venuesForCity } from "./codex/CityDepth";
import {
  CHAPTERS, advanceChapter, evaluateChapter, initialUnlockState, recordLockChoice, validateUnlockState,
  type UnlockState,
} from "./systems/ChapterUnlock";
import {
  advanceTime, enterVenue, explorePlace, fastTravel, initialFreeRoamState, restAtVenue,
  syncUnlock, takePhoto, talkToNpc, triggerRandomEvent, validateFreeRoamState, venueIsOpen,
  type ActionResult, type FreeRoamState,
} from "./systems/FreeRoam";
import {
  PLAYABLE_COUNT, SIDE_ACTIVITIES, TEMPLATE_COUNT, runSideActivity, type SideActivityKind,
} from "./systems/SideActivities";
import { applyDayChoice, areDayScenesDone, buildDayScenes, type DayChoiceResult } from "./systems/DayScene";
import {
  buildLateScenes, routeDetailScene, applyLateChoice, ENDING_SCENE,
  type LateChoice, type LateScene,
} from "./systems/LateCampaign";
import {
  initialRelationshipState, validateRelationshipState, resolveEnding,
  type RelationshipState,
} from "./systems/Relationship";
import { migrateScheduleBundle, stripMemoryBurn } from "./systems/ScheduleMigration";

type Tab = "journey" | "leads" | "explore" | "passport" | "relation";
type Screen = "menu" | "game" | "settings";
const STORAGE_KEY = "whp-v3-playtest-save-v1";
const HAS_SAVE_KEY = "whp-v3-playtest-has-save";
const AUTOSAVE_KEY = "whp-v3-playtest-autosave";
const SHOW_SOURCE_KEY = "whp-v3-playtest-show-source";

interface SaveBundle { unlock: UnlockState; free: FreeRoamState; rel: RelationshipState; scheduleVersion?: number }

function loadSave(): SaveBundle | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { unlock?: unknown; free?: unknown; rel?: unknown; scheduleVersion?: unknown };
    // 旧排期存档（无 scheduleVersion）接同一 32 天映射；已是新排期只做幂等清理，
    // 绝不默默错位、也不二次映射。
    let bundle: { unlock?: unknown; free?: unknown; rel?: unknown } = parsed;
    if (parsed.scheduleVersion !== 3) {
      const migrated = migrateScheduleBundle(bundle);
      if (!migrated.ok) return null;
      bundle = migrated.bundle;
    }
    bundle = stripMemoryBurn(bundle);
    const u = validateUnlockState(bundle.unlock);
    const f = validateFreeRoamState(bundle.free);
    const r = validateRelationshipState(bundle.rel);
    // 兼容 v3 旧存档（无 rel 字段）：关系从初始状态开始，不伪造进度
    return u.ok && f.ok ? { unlock: u.state, free: f.state, rel: r.ok ? r.state : initialRelationshipState() } : null;
  } catch { return null; }
}

export default function V3Playtest() {
  const [unlock, setUnlock] = useState<UnlockState>(initialUnlockState);
  const [free, setFree] = useState<FreeRoamState>(initialFreeRoamState);
  const [rel, setRel] = useState<RelationshipState>(initialRelationshipState);
  const [screen, setScreen] = useState<Screen>(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("autostart") === "1" ? "game" : "menu");
  const [hasSave, setHasSave] = useState(false);
  const [autosave, setAutosave] = useState(() => localStorage.getItem(AUTOSAVE_KEY) !== "off");
  const [showSource, setShowSource] = useState(() => localStorage.getItem(SHOW_SOURCE_KEY) !== "off");
  const [tab, setTab] = useState<Tab>("journey");
  const [selectedChapter, setSelectedChapter] = useState(1);
  const [lateSceneId, setLateSceneId] = useState<string | null>(null);
  const [toast, setToast] = useState("V4.0 试玩台已就绪：选择「新游戏」开始，或「继续游戏」读取本机存档。");
  const [lastEffects, setLastEffects] = useState<string[]>([]);

  useEffect(() => { setHasSave(loadSave() !== null); }, []);

  const notify = useCallback((text: string) => setToast(text), []);

  const applyFree = useCallback((r: ActionResult) => {
    setFree(r.state);
    if (r.unlockDelta) setUnlock((u) => syncUnlock(u, r.unlockDelta));
    notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
  }, [notify]);

  const applyDay = useCallback((r: DayChoiceResult) => {
    if (!r.ok) { notify(`✗ ${r.message}`); return; }
    setUnlock(r.unlock); setFree(r.freeRoam); setLastEffects([...r.effectLines]);
    notify(`✓ ${r.message}`);
  }, [notify]);

  const applySide = useCallback((kind: SideActivityKind, payload: Record<string, unknown> = {}) => {
    const r = runSideActivity(kind, free, unlock, payload, rel);
    setFree(r.freeRoam); setUnlock(r.unlock); setRel(r.rel);
    notify(`${r.ok ? "✓" : "○"} ${r.message}`);
  }, [free, unlock, rel, notify]);

  const save = useCallback(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ unlock, free, rel, scheduleVersion: 3 } satisfies SaveBundle));
    localStorage.setItem(HAS_SAVE_KEY, "1"); setHasSave(true);
    notify("✓ 已保存到本机浏览器存档");
  }, [unlock, free, rel, notify]);

  const load = useCallback(() => {
    const s = loadSave();
    if (!s) { notify("✗ 没有可用存档或存档已损坏，未伪造进度"); return false; }
    setUnlock(s.unlock); setFree(s.free); setRel(s.rel); setScreen("game"); setLastEffects([]);
    notify("✓ 读档成功");
    return true;
  }, [notify]);

  const reset = useCallback(() => {
    setUnlock(initialUnlockState()); setFree(initialFreeRoamState()); setRel(initialRelationshipState());
    setLastEffects([]); setLateSceneId(null); setTab("journey"); setScreen("game");
    notify("✓ 新游戏已开始（不影响原始备份与 Git 提交）");
  }, [notify]);

  // 自动存档：真实写入，可在设置里关闭
  useEffect(() => {
    if (screen !== "game" || !autosave) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ unlock, free, rel, scheduleVersion: 3 } satisfies SaveBundle)); localStorage.setItem(HAS_SAVE_KEY, "1"); setHasSave(true); } catch { /* 存储不可用时不伪造成功 */ }
  }, [unlock, free, rel, screen, autosave]);

  const applyLate = useCallback((scene: LateScene, choice: LateChoice) => {
    const r = applyLateChoice(scene, choice, rel);
    setRel(r.rel);
    if (r.ok && scene.day === LOCK_DAY && (choice.kind === "lock_lead" || choice.kind === "lock_single")) {
      setUnlock((u) => recordLockChoice(u));
      // 锁线时同步同行者，与 V4 行程入口一致。
      if (r.rel.lockedLeadId) setFree((f) => ({ ...f, activeLeadId: r.rel.lockedLeadId }));
    }
    if (r.ok) setLastEffects([...r.effectLines]);
    if (r.nextSceneId) setLateSceneId(r.nextSceneId);
    else if (r.ok) setLateSceneId(null);
    notify(`${r.ok ? "✓" : "✗"} ${r.message}`);
  }, [notify, rel]);

  const chapterEval = useMemo(() => evaluateChapter(selectedChapter, unlock), [selectedChapter, unlock]);
  const currentScenes = useMemo(() => buildDayScenes(unlock.currentDay), [unlock.currentDay]);
  const lateScene: LateScene | null = useMemo(() => {
    if (unlock.currentDay < LOCK_DAY) return null;
    if (lateSceneId === ENDING_SCENE.id) return ENDING_SCENE;
    if (lateSceneId) {
      const isSingle = lateSceneId.endsWith("_single");
      const detail = routeDetailScene(unlock.currentDay, rel, {
        id: lateSceneId, text: "", preview: "", day: unlock.currentDay,
        kind: isSingle ? "route_single" : "route_lead",
        leadId: rel.lockedLeadId ?? undefined,
      });
      if (detail) return detail;
    }
    return buildLateScenes(unlock.currentDay, rel)[0] ?? null;
  }, [unlock.currentDay, rel, lateSceneId]);
  const currentData = EXPLORE_DATA[free.activeLeadId ?? "davis"] ?? EXPLORE_DATA.davis;
  const currentVenue = free.venueId ? venueById(free.venueId) : undefined;
  const unlockedCityIds = useMemo(() => Array.from(new Set([...free.visitedVenues.map(() => "new_york"), ...CITIES.filter((c) => free.stamps.some((s) => s.includes(c.nameZh))).map((c) => c.id), "new_york"])), [free.stamps, free.visitedVenues]);

  useEffect(() => { document.body.classList.toggle("v3-hide-source", !showSource); }, [showSource]);

  if (screen === "menu") {
    return <MainMenu hasSave={hasSave} onNew={reset} onContinue={load} onSettings={() => setScreen("settings")} />;
  }
  if (screen === "settings") {
    return <SettingsScreen autosave={autosave} setAutosave={(v) => { setAutosave(v); localStorage.setItem(AUTOSAVE_KEY, v ? "on" : "off"); }}
      showSource={showSource} setShowSource={(v) => { setShowSource(v); localStorage.setItem(SHOW_SOURCE_KEY, v ? "on" : "off"); }}
      onBack={() => setScreen("menu")} />;
  }

  return (
    <div className="v3">
      <header className="v3-header">
        <div className="v3-brand">
          <span className="v3-badge">V3.0 试玩台</span>
          <h1>世界心动护照</h1>
          <p>九位男主 · Day 1–32 · 分区域半开放世界 · 纽约样板</p>
        </div>
        <div className="v3-stats">
          <Stat label="Day" value={`${unlock.currentDay} / ${DAY_COUNT}`} />
          <Stat label="城市" value={CITIES.find((c) => c.id === free.cityId)?.nameZh ?? free.cityId} />
          <Stat label="时段" value={TIMES_OF_DAY.find((t) => t.id === free.timeOfDay)?.label ?? ""} />
          <Stat label="精力" value={`${free.energy}`} />
          <Stat label="资金" value={`¥${free.funds}`} />
          <Stat label="印章" value={`${unlock.stamps.length}`} />
          <Stat label="纪念品" value={`${free.souvenirs.length}`} />
          <Stat label="同行" value={free.activeLeadId ? (NINE_LEADS.find((l) => l.id === free.activeLeadId)?.localizedName ?? free.activeLeadId) : "独行"} />
          <Stat label="好感度" value={free.activeLeadId ? `${free.affinity[free.activeLeadId] ?? 0}` : "—"} />
        </div>
        <div className="v3-savebar">
          <button onClick={save}>存档</button>
          <button onClick={load}>读档</button>
          <button onClick={reset}>新游戏</button>
          <button onClick={() => setScreen("menu")}>主菜单</button>
          <a className="v3-link" href="/" title="返回原有 3D Day 1 基线">原 3D 基线 ↗</a>
        </div>
      </header>

      <div className="v3-toast" role="status">{toast}</div>

      <nav className="v3-tabs">
        {([["journey", "旅程 · 32 天"], ["leads", "九位男主"], ["explore", "纽约自由探索"], ["relation", "关系 · 结局"], ["passport", "护照 · 收藏"]] as const).map(([id, label]) => (
          <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>

      <main className="v3-main">
        {tab === "journey" && (
          <section className="v3-grid">
            <div className="v3-panel">
              <h2>32 天章节地图 <Tag tag="new-design" /></h2>
              <p className="v3-hint">多条件解锁：主线 / 支线 / 好感度 / 印章 / 城市探索 / 隐藏事件 / 独行挑战。关键伏笔不可绕过。</p>
              <div className="v3-chapters">
                {CHAPTERS.map((c) => {
                  const ev = evaluateChapter(c.day, unlock);
                  return (
                    <button key={c.day} className={`v3-chapter ${ev.unlocked ? "on" : ""} ${selectedChapter === c.day ? "sel" : ""} ${c.day === unlock.currentDay ? "cur" : ""}`}
                      onClick={() => setSelectedChapter(c.day)}>
                      <span>D{c.day}</span>
                      <small>{ev.unlocked ? "已解锁" : "未解锁"}</small>
                    </button>
                  );
                })}
              </div>
              <div className="v3-chapter-detail">
                <h3>Day {selectedChapter} · {CHAPTERS[selectedChapter - 1].title}</h3>
                <p className={chapterEval.unlocked ? "v3-ok" : "v3-no"}>{chapterEval.reason}</p>
                <p className="v3-hint">模式：{CHAPTERS[selectedChapter - 1].mode === "all" ? "全部条件" : "满足任一"} · 伏笔 {chapterEval.foreshadowingOk ? "已保留" : "未完成"}</p>
                <ul className="v3-conds">
                  {chapterEval.results.map((r, i) => (
                    <li key={i} className={r.satisfied ? "ok" : ""}>{r.satisfied ? "✓" : "○"} {r.condition.label} <em>{r.detail}</em></li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="v3-panel">
              <h2>Day {unlock.currentDay} 实际剧情呈现 <Tag tag="restored" /></h2>
              <p className="v3-hint">文本与选项逐条取自历史 30 天可玩版；选择会真实写入好感度、旗标、印章与主线完成状态。</p>
              {unlock.currentDay <= EARLY_END_DAY ? (
                currentScenes.length === 0 ? <p className="v3-hint">当日暂无历史核心场景。</p> : currentScenes.map((scene) => {
                  const done = unlock.completedMain.includes(scene.id);
                  return (
                    <article key={scene.id} className={`v3-scene ${done ? "done" : ""}`}>
                      <div className="v3-scene-meta">{scene.location} · {scene.period} · {scene.speaker} · {scene.type}</div>
                      <p className="v3-scene-text">{scene.text}</p>
                      <div className="v3-choices">
                        {scene.choices.map((c, i) => (
                          <button key={i} disabled={done} onClick={() => applyDay(applyDayChoice(scene, i, unlock, free))}>
                            <strong>{c.text}</strong><small>{c.preview}</small>
                          </button>
                        ))}
                      </div>
                      {done && <div className="v3-done">✓ 本段剧情已完成</div>}
                    </article>
                  );
                })
              ) : lateScene ? (
                <article className="v3-scene">
                  <div className="v3-scene-meta">{lateScene.location} · {lateScene.period} · {lateScene.speaker} · Day {lateScene.day}</div>
                  <p className="v3-scene-text">{lateScene.text}</p>
                  <div className="v3-choices">
                    {lateScene.choices.map((c) => (
                      <button key={c.id} onClick={() => applyLate(lateScene, c)}>
                        <strong>{c.text}</strong><small>{c.preview}</small>
                      </button>
                    ))}
                  </div>
                  {rel.endingLocked && <div className="v3-effects">结局：{resolveEnding(rel).name} — {resolveEnding(rel).description}（{resolveEnding(rel).reason}）</div>}
                </article>
              ) : <p className="v3-hint">该章节场景数据缺失，未用占位内容替代。</p>}
              {lastEffects.length > 0 && <div className="v3-effects">本次效果：{lastEffects.join(" · ")}</div>}
              <div className="v3-actions">
                <button className="primary" onClick={() => {
                  const r = advanceChapter(unlock);
                  setUnlock(r.state);
                  if (r.ok) setFree((f) => ({ ...f, day: r.state.currentDay }));
                  notify(`${r.ok ? "✓" : "✗"} ${r.reason}`);
                }}>推进到下一天</button>
                <span className="v3-hint">当日主线完成：{areDayScenesDone(unlock.currentDay, unlock) ? "是" : "否/无核心事件"}</span>
              </div>
              <div className="v3-solo">
                <h3>独行路线 <Tag tag="restored" /></h3>
                <ol>{SINGLE_ROUTE_LINES.map((l, i) => <li key={i}>{l}</li>)}</ol>
              </div>
            </div>
          </section>
        )}

        {tab === "leads" && (
          <section>
            <div className="v3-panel">
              <h2>九位成年男主 <Tag tag="restored" /></h2>
              <p className="v3-hint">从 {CODEX_SOURCE.archive} 的 characters.js / nineNationsCharacters / build-config.js 逐条恢复。旧版 2D 项目仅作数据来源，不是技术基线。</p>
            </div>
            <div className="v3-leads">
              {NINE_LEADS.map((l) => (
                <article key={l.id} className="v3-lead">
                  <div className="v3-lead-head">
                    <span className="v3-lead-age">{l.age} 岁</span>
                    <h3>{l.localizedName}</h3>
                    <small>{l.englishName}</small>
                  </div>
                  <dl>
                    <dt>国家 / 城市</dt><dd>{l.country} · {l.city}</dd>
                    <dt>职业</dt><dd>{l.occupation}</dd>
                    <dt>路线主题</dt><dd><code>{l.routeTheme}</code></dd>
                    <dt>正向旗标</dt><dd>{l.keyFlags.positive.join(" · ")}</dd>
                    <dt>负向旗标</dt><dd>{l.keyFlags.negative.join(" · ")}</dd>
                    <dt>HE 门槛</dt><dd>A {l.endingThresholds.A} / T {l.endingThresholds.T} / C {l.endingThresholds.C} / S {l.endingThresholds.S} / I {l.endingThresholds.I}</dd>
                    <dt>登场日</dt><dd>{l.timelineDays.map((d) => `Day ${d}`).join(" · ")}</dd>
                    <dt>专属约会地点</dt><dd>{(DATE_SPOTS[l.id] ?? []).join(" · ")}</dd>
                  </dl>
                  <p className="v3-lead-theme">「{l.themes.C}」</p>
                  {getLore(l.id) && (
                    <details>
                      <summary>人物经历 / 语言风格 / 初遇 / 冲突 / 恋爱与离别结局 <Tag tag="new-design" /></summary>
                      <dl className="v3-tight">
                        <dt>经历</dt><dd>{getLore(l.id)!.backstory}</dd>
                        <dt>性格</dt><dd>{getLore(l.id)!.personality}</dd>
                        <dt>语言风格</dt><dd>{getLore(l.id)!.speechStyle}</dd>
                        <dt>行为习惯</dt><dd>{getLore(l.id)!.habits}</dd>
                        <dt>初遇</dt><dd>{getLore(l.id)!.firstMeeting}</dd>
                        <dt>情感冲突</dt><dd>{getLore(l.id)!.conflict}</dd>
                        <dt>专属约会</dt><dd>{getLore(l.id)!.dateScenario}</dd>
                        <dt>恋爱结局</dt><dd>{getLore(l.id)!.loveEnding}</dd>
                        <dt>离别结局</dt><dd>{getLore(l.id)!.partingEnding}</dd>
                      </dl>
                    </details>
                  )}
                  <details>
                    <summary>四段剧情主题 / 锁线后 8 天路线</summary>
                    <ul className="v3-tight">
                      {Object.entries(l.themes).map(([k, v]) => <li key={k}><b>{k}</b> {v}</li>)}
                      {l.routeLines.map((v, i) => <li key={i}><b>Day {ROUTE_START_DAY + i}</b> {v}</li>)}
                    </ul>
                  </details>
                  <div className="v3-missing">
                    <Tag tag="missing" /> {l.visual.note}
                    <details>
                      <summary>V3.0 新设计占位（不是正式美术成果）</summary>
                      <dl className="v3-tight">
                        <dt>体型</dt><dd>{l.visual.newDesign.build}</dd>
                        <dt>发型 / 五官</dt><dd>{l.visual.newDesign.hair}；{l.visual.newDesign.face}</dd>
                        <dt>服装 / 气质</dt><dd>{l.visual.newDesign.wardrobe}；{l.visual.newDesign.temperament}</dd>
                        <dt>习惯</dt><dd>{l.visual.newDesign.habit}</dd>
                      </dl>
                    </details>
                  </div>
                </article>
              ))}
            </div>
            <div className="v3-panel v3-missing-list">
              <h2>明确缺失、待补齐项 <Tag tag="missing" /></h2>
              <ul>{MISSING_LEGACY_ASSETS.map((m, i) => <li key={i}>{m}</li>)}</ul>
              <p className="v3-hint">历史仅存 {REGION_CONCEPT_ART.length} 张区域概念图（{Array.from(new Set(REGION_CONCEPT_ART.map((a) => a.region))).join(" / ")} turnaround + scene），无逐角色文字设定，不冒充原有设定。</p>
            </div>
          </section>
        )}

        {tab === "explore" && (
          <section className="v3-grid">
            <div className="v3-panel">
              <h2>城市自由探索 <Tag tag="new-design" /></h2>
              <p className="v3-hint">可进入场所、NPC、日夜、快速旅行、隐藏地点、随机事件、拍照打卡、纪念品与印章。当前：{currentVenue?.name ?? "街头"} · {TIMES_OF_DAY.find((t) => t.id === free.timeOfDay)?.label}</p>
              <div className="v3-actions">
                <button onClick={() => applyFree(advanceTime(free))}>推进时段</button>
                <button onClick={() => applyFree(restAtVenue(free))}>休息 +3 精力</button>
                <button onClick={() => applyFree(triggerRandomEvent(free))}>随机事件</button>
                <button onClick={() => applyFree(takePhoto(free, currentVenue?.name ?? "街头"))}>拍照打卡</button>
              </div>
              <h3>可进入场所</h3>
              <div className="v3-venues">
                {venuesForCity(free.cityId).map((v) => {
                  const open = venueIsOpen(v, free.timeOfDay);
                  const hidden = v.type === "hidden" && !free.hiddenPlaces.includes(v.id);
                  return (
                    <button key={v.id} className={free.venueId === v.id ? "active" : ""} disabled={!open || hidden}
                      onClick={() => applyFree(enterVenue(free, v.id))}>
                      <strong>{v.name}</strong>
                      <small>{hidden ? "尚未发现" : open ? `开放：${v.openHours.join("/")}` : "当前时段不开放"}</small>
                      <span>{v.description}</span>
                    </button>
                  );
                })}
              </div>
              <h3>NPC 互动</h3>
              <div className="v3-chips">
                {npcsForCity(free.cityId).map((n) => (
                  <button key={n.id} disabled={free.venueId !== n.venueId} onClick={() => applyFree(talkToNpc(free, n.id))}>
                    {n.name}<small>{free.venueId === n.venueId ? n.line : `需进入 ${venueById(n.venueId)?.name}`}</small>
                  </button>
                ))}
              </div>
              <h3>快速旅行</h3>
              <div className="v3-chips">
                {CITIES.filter((c) => c.id !== free.cityId).slice(0, 5).map((c) => (
                  <button key={c.id} onClick={() => applyFree(fastTravel(free, c.id, unlockedCityIds))}>{c.nameZh} <small>¥15</small></button>
                ))}
              </div>
              <p className="v3-hint">已解锁城市：{unlockedCityIds.map((id) => CITIES.find((c) => c.id === id)?.nameZh ?? id).join(" · ") || "仅纽约"}</p>
            </div>

            <div className="v3-panel">
              <h2>历史探索地点 <Tag tag="restored" /></h2>
              <p className="v3-hint">{currentData.country} · {currentData.city}（随当前同行男主切换）· 每日上限 2 次，已用 {free.exploreCountByDay[free.day] ?? 0} 次。hub 简名：{(HUB_PLACES[free.activeLeadId ?? "davis"] ?? []).join(" / ")}</p>
              {currentData.places.map((p, i) => (
                <article key={i} className="v3-place">
                  <h3>{p.name} <small>{p.encounterId ? `可偶遇 ${p.encounterId}` : "在地生活"}</small></h3>
                  <p className="v3-hint">{p.opening} 纪念品：{p.keepsake}</p>
                  <div className="v3-chips">
                    {p.choices.map((c) => (
                      <button key={c.id} onClick={() => {
                        const r = explorePlace(free, i, c.id, unlock);
                        applyFree(r);
                        if (r.ok && r.choice) notify(`✓ ${p.name} · ${r.choice.outcome}`);
                      }}>{c.text}<small>{c.preview}</small></button>
                    ))}
                  </div>
                </article>
              ))}
              <h2 className="v3-sub">支线玩法（{PLAYABLE_COUNT} 项可实际运行 / {TEMPLATE_COUNT} 项待扩展）</h2>
              <div className="v3-sides">
                {SIDE_ACTIVITIES.map((a) => (
                  <button key={a.kind} className={a.status === "template" ? "tpl" : ""} onClick={() => applySide(a.kind, { leadId: free.activeLeadId ?? "davis" })}>
                    <strong>{a.title}</strong><small>{a.status === "template" ? "框架 · 内容待扩展" : "可实际运行"}</small><span>{a.description}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {tab === "relation" && (
          <section>
            <div className="v3-panel">
              <h2>恋爱养成 · 九位男主独立关系 <Tag tag="new-design" /></h2>
              <p className="v3-hint">数值/旗标/结局优先级为历史恢复；信任度、关系阶段与人物记忆为 V4.0 新设计。选择会真实影响后续结局判定。</p>
              <div className="v3-rel-summary">
                <span>锁线对象：{rel.lockedLeadId ? (NINE_LEADS.find((l) => l.id === rel.lockedLeadId)?.localizedName ?? rel.lockedLeadId) : "独行 / 未锁线"}</span>
                <span>独行进度：{rel.soloProgress}</span>
                <span>结局：{rel.endingId ?? "未结算"} {rel.endingLocked ? "（已锁定）" : ""}</span>
              </div>
              <div className="v3-relations">
                {NINE_LEADS.map((l) => {
                  const r = rel.leads[l.id];
                  return (
                    <article key={l.id} className="v3-rel">
                      <h3>{l.localizedName} <small>{l.englishName}</small></h3>
                      <div className="v3-rel-bars">
                        <div><span>好感 {r.affinity}</span><i style={{ width: `${Math.min(100, r.affinity)}%` }} /></div>
                        <div><span>信任 {r.trust}</span><i style={{ width: `${Math.min(100, r.trust)}%` }} /></div>
                      </div>
                      <p className="v3-hint">阶段 {r.stage} ｜ 约会 {r.dates} ｜ 正向 {r.positiveFlags.join("/") || "—"} ｜ 负向 {r.negativeFlags.join("/") || "—"} ｜ 越界 {r.boundaryBrokenCount}</p>
                      <p className="v3-hint">记忆：{r.memories.length ? r.memories.join(" · ") : "尚未建立"}</p>
                    </article>
                  );
                })}
              </div>
              <h3>结局判定（实时，未结算时）</h3>
              <div className="v3-effects">
                {(() => { const e = resolveEnding(rel); return `${e.id} · ${e.name} — ${e.description}（依据：${e.reason}）`; })()}
              </div>
              <p className="v3-hint">九位男主均有恋爱结局（he）与离别结局（be）；独行好结局（single_he）需独行进度 ≥5 且 final_self；另有普通旅行结局（ne）。</p>
            </div>
          </section>
        )}

        {tab === "passport" && (
          <section className="v3-grid">
            <div className="v3-panel">
              <h2>护照 · 印章 · 收藏</h2>
              <Collect title="护照印章" items={unlock.stamps.length ? [...unlock.stamps] : []} />
              <Collect title="旅行纪念品" items={[...free.souvenirs]} />
              <Collect title="拍照打卡" items={[...free.photos]} />
              <Collect title="隐藏成就" items={[...free.achievements]} />
              <Collect title="已发现隐藏地点" items={[...free.hiddenPlaces]} />
              <Collect title="已触发支线 / 挑战" items={[...unlock.completedSides, ...unlock.soloChallenges]} />
            </div>
            <div className="v3-panel">
              <h2>行动日志（真实引擎记录）</h2>
              <div className="v3-log">{free.log.slice(-40).map((l, i) => <div key={i}>{l}</div>)}</div>
              <h2 className="v3-sub">来源标注</h2>
              <ul className="v3-tight">
                {(Object.keys(SOURCE_LEGEND) as (keyof typeof SOURCE_LEGEND)[]).map((k) => <li key={k}><Tag tag={k} /> {SOURCE_LEGEND[k]}</li>)}
              </ul>
              <p className="v3-hint">恢复源文件：{CODEX_SOURCE.files.join("、")}</p>
            </div>
          </section>
        )}
      </main>

      <footer className="v3-footer">
        技术基线：React + TypeScript + Babylon.js 9.22 + Vite + pnpm ｜ V4.0 试玩台包含 Day1–32 可交互场景、九位男主关系与四类结局；正式 3D 美术/动画/音效仍缺失，不代表完整游戏交付；未修改腾讯云线上版本，未推送远程分支。
      </footer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="v3-stat"><small>{label}</small><strong>{value}</strong></div>;
}
function Tag({ tag }: { tag: "restored" | "new-design" | "missing" }) {
  const text = tag === "restored" ? "历史恢复" : tag === "new-design" ? "V3.0 新设计" : "历史缺失";
  return <span className={`v3-tag ${tag}`}>{text}</span>;
}
function Collect({ title, items }: { title: string; items: string[] }) {
  return <div className="v3-collect"><h3>{title} <small>{items.length}</small></h3>
    {items.length ? <div className="v3-chips static">{items.map((x, i) => <span key={i}>{x}</span>)}</div> : <p className="v3-hint">暂无记录（不使用占位数据）</p>}
  </div>;
}

function MainMenu({ hasSave, onNew, onContinue, onSettings }: { hasSave: boolean; onNew: () => void; onContinue: () => boolean; onSettings: () => void }) {
  return (
    <div className="v3-menu">
      <div className="v3-menu-card">
        <span className="v3-badge">V4.0 试玩版</span>
        <h1>世界心动护照</h1>
        <p className="v3-menu-sub">WORLD HEART PASSPORT · 九位男主 · 三十二天 · 分区域半开放世界</p>
        <div className="v3-menu-actions">
          <button className="primary" onClick={onNew}>新游戏</button>
          <button disabled={!hasSave} onClick={() => onContinue()}>继续游戏{hasSave ? "" : "（无存档）"}</button>
          <button onClick={onSettings}>设置</button>
          <a className="v3-link" href="/">进入原 3D Day 1 基线 ↗</a>
        </div>
        <p className="v3-hint">试玩台为真实可交互实现；正式 3D 人物模型、动画与音效尚未交付，当前使用明确标记的开发代理/数据层。</p>
      </div>
    </div>
  );
}

function SettingsScreen({ autosave, setAutosave, showSource, setShowSource, onBack }: {
  autosave: boolean; setAutosave: (v: boolean) => void; showSource: boolean; setShowSource: (v: boolean) => void; onBack: () => void;
}) {
  return (
    <div className="v3-menu">
      <div className="v3-menu-card">
        <span className="v3-badge">设置</span>
        <h1>游戏设置</h1>
        <label className="v3-toggle"><input type="checkbox" checked={autosave} onChange={(e) => setAutosave(e.target.checked)} /> 自动存档（真实写入本机浏览器）</label>
        <label className="v3-toggle"><input type="checkbox" checked={showSource} onChange={(e) => setShowSource(e.target.checked)} /> 显示数据「历史恢复 / 新设计」来源标注</label>
        <p className="v3-hint">未实现的项目不提供开关：音效、音量、画质等需要正式资产，不会用空按钮冒充。</p>
        <div className="v3-menu-actions"><button className="primary" onClick={onBack}>返回主菜单</button></div>
      </div>
    </div>
  );
}
