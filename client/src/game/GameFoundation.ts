/** M3.4：仅定义可扩展合同；Day 2–32 城市来自 32 天路线目录，剧情/角色内容不在此处填入。 */
import type { GameStage } from "./SaveContract";
import { DAY_ROUTE_CATALOG } from "./DayRouteCatalog";

// 这是存档字段的历史 schema 版本，不是当前产品里程碑；保留它以保证旧存档迁移语义稳定。
export const FOUNDATION_VERSION = "m3.0-foundation-r1" as const;
export const MAX_DAY_COUNT = 32;
export type StoryPhase = "onboarding" | "departure" | "arrival" | "exploration" | "hotel" | "complete";
export type TimeOfDay = "dawn" | "morning" | "afternoon" | "golden_hour" | "evening" | "night";
export type DayState = "locked" | "available" | "complete";
export type TaskStatus = "locked" | "active" | "complete" | "failed";
export type TaskTriggerKind = "space" | "interaction" | "dialogue" | "cinematic" | "state";
export type SceneTemplateKind = "Interior" | "Street" | "Harbor" | "Hotel" | "Park" | "Airport" | "Transit" | "Rooftop" | "Market" | "Studio";
export type AnimationState = "Idle" | "Walk" | "Run" | "Interact" | "Dialogue";

export type RouteState = { dayId: number; cityId: string | null; sceneId: string; storyPhase: StoryPhase; timeOfDay: TimeOfDay; entryPoint: string; returnPoint: string | null };
export type DayProgress = { dayId: number; cityId: string | null; state: DayState; completedTaskIds: string[]; unlockedSceneIds: string[] };
export type TaskRecord = { id: string; dayId: number; status: TaskStatus; trigger: TaskTriggerKind; prerequisites: string[]; journalTitle: string; journalDetail: string; optional: boolean; completedAtEvent: number | null };
export type CharacterDescriptor = { id: string; assetSlot: string; animationSlot: string; relationshipPhase: "unknown" | "first_encounter" | "familiar"; dialoguePermission: "canonical_only" | "approved" | "locked"; worldPosition: { sceneId: string; x: number; y: number; z: number } | null };
export type CharacterRuntimeState = { descriptors: Record<string, CharacterDescriptor>; encounterLog: string[] };
export type FoundationState = { foundationVersion: typeof FOUNDATION_VERSION; route: RouteState; dayProgress: DayProgress[]; tasks: Record<string, TaskRecord>; characters: CharacterRuntimeState; eventSequence: number; activeAnimationState: AnimationState; cityUnlocks: string[] };

export type SceneTemplateContract = { template: SceneTemplateKind; requiredFields: Array<"manifest" | "spawn" | "lighting" | "audio" | "collision" | "npc" | "routes" | "cleanup">; supportsPreload: boolean; supportsRouteReturn: boolean };
export const SCENE_TEMPLATES: Record<SceneTemplateKind, SceneTemplateContract> = Object.fromEntries(([
  "Interior", "Street", "Harbor", "Hotel", "Park", "Airport", "Transit", "Rooftop", "Market", "Studio",
] as SceneTemplateKind[]).map((template) => [template, { template, requiredFields: ["manifest", "spawn", "lighting", "audio", "collision", "npc", "routes", "cleanup"], supportsPreload: true, supportsRouteReturn: true }])) as Record<SceneTemplateKind, SceneTemplateContract>;

/** Day 1 的十项护照记录；港口印记和城市坐标是可选记忆，不是路线门槛。 */
export const DAY1_TASK_ORDER = ["day1.study.passport", "day1.study.globe", "day1.arrival.cinematic", "day1.harbor.imprint", "day1.times_square.coordinate", "day1.times_square.davis", "day1.hotel.checkin", "day1.hotel.elevator", "day1.hotel.settle", "day1.hotel.window"] as const;
/** 仅为旧存档恢复保留；新游戏在书房交互后由管家CG完成护照与地球仪交接。 */
export const LEGACY_MIGRATION_ONLY_TASKS = ["day1.study.passport", "day1.study.globe"] as const;
type Day1TaskId = typeof DAY1_TASK_ORDER[number];

const routeForStage = (stage: GameStage): RouteState => {
  const map: Record<GameStage, Omit<RouteState, "dayId">> = {
    start: { cityId: null, sceneId: "passport_terminal", storyPhase: "onboarding", timeOfDay: "evening", entryPoint: "title", returnPoint: null },
    travel_departure: { cityId: null, sceneId: "first_departure", storyPhase: "onboarding", timeOfDay: "evening", entryPoint: "travel_departure", returnPoint: "title" },
    butler_cg: { cityId: null, sceneId: "butler_intro_final", storyPhase: "departure", timeOfDay: "evening", entryPoint: "cinematic", returnPoint: "traveler_creator" },
    creator: { cityId: null, sceneId: "traveler_creator", storyPhase: "departure", timeOfDay: "evening", entryPoint: "creator", returnPoint: "first_departure" },
    study: { cityId: null, sceneId: "butler_travel_study", storyPhase: "departure", timeOfDay: "evening", entryPoint: "study_spawn", returnPoint: "traveler_creator" },
    arrival_cg: { cityId: "new_york", sceneId: "new_york_day1_arrival_final", storyPhase: "arrival", timeOfDay: "golden_hour", entryPoint: "cinematic", returnPoint: "new_york_harbor_day1" },
    harbor: { cityId: "new_york", sceneId: "new_york_harbor_day1", storyPhase: "arrival", timeOfDay: "golden_hour", entryPoint: "harbor_spawn", returnPoint: "new_york_day1_arrival_final" },
    times_square: { cityId: "new_york", sceneId: "times_square_day1", storyPhase: "exploration", timeOfDay: "evening", entryPoint: "times_square_spawn", returnPoint: "new_york_harbor_day1" },
    hotel_lobby: { cityId: "new_york", sceneId: "heartline_lobby", storyPhase: "hotel", timeOfDay: "night", entryPoint: "lobby_spawn", returnPoint: "times_square_day1" },
    hotel_room: { cityId: "new_york", sceneId: "heartline_room", storyPhase: "hotel", timeOfDay: "night", entryPoint: "room_spawn", returnPoint: "heartline_lobby" },
    complete: { cityId: "new_york", sceneId: "new_york_day1_complete", storyPhase: "complete", timeOfDay: "night", entryPoint: "completion", returnPoint: "heartline_room" },
  };
  return { dayId: 1, ...map[stage] };
};

const createDayProgress = (): DayProgress[] => DAY_ROUTE_CATALOG.map((route) => ({ dayId: route.dayId, cityId: route.cityId, state: route.dayId === 1 ? "available" : "locked", completedTaskIds: [], unlockedSceneIds: [] }));
const task = (id: Day1TaskId, trigger: TaskTriggerKind, prerequisites: string[], title: string, detail: string, optional = false): TaskRecord => ({ id, dayId: 1, status: prerequisites.length ? "locked" : "active", trigger, prerequisites, journalTitle: title, journalDetail: detail, optional, completedAtEvent: null });

export const createFoundationState = (stage: GameStage): FoundationState => ({
  foundationVersion: FOUNDATION_VERSION,
  route: routeForStage(stage),
  dayProgress: createDayProgress(),
  tasks: {
    "day1.study.passport": task("day1.study.passport", "interaction", [], "世界心动护照", "由管家CG完成护照交接。"),
    "day1.study.globe": task("day1.study.globe", "interaction", ["day1.study.passport"], "地球仪", "由管家交接CG启动地球仪，确认纽约路线。"),
    "day1.arrival.cinematic": task("day1.arrival.cinematic", "cinematic", ["day1.study.globe"], "抵达纽约", "完成锁定纽约抵达CG。"),
    "day1.harbor.imprint": task("day1.harbor.imprint", "interaction", ["day1.arrival.cinematic"], "港口印记", "可选：在码头记录第一次望见曼哈顿的时刻。", true),
    "day1.times_square.coordinate": task("day1.times_square.coordinate", "interaction", [], "城市坐标", "可选：在街角信息架收下第一张纽约坐标便签。", true),
    "day1.times_square.davis": task("day1.times_square.davis", "interaction", ["day1.arrival.cinematic"], "镜头中的陌生人", "在时代广场停留片刻，再主动与 Davis 交谈。"),
    "day1.hotel.checkin": task("day1.hotel.checkin", "interaction", ["day1.times_square.davis"], "Heartline入住", "在前台办理入住并取得房卡。"),
    "day1.hotel.elevator": task("day1.hotel.elevator", "interaction", ["day1.hotel.checkin"], "前往房间", "在电梯区进入房间。"),
    "day1.hotel.settle": task("day1.hotel.settle", "interaction", ["day1.hotel.elevator"], "房间安顿", "在旅行桌收起护照和行李。"),
    "day1.hotel.window": task("day1.hotel.window", "interaction", ["day1.hotel.settle"], "窗边夜景", "可选：在窗边记录纽约的第一晚。", true),
  },
  characters: { descriptors: { davis: { id: "davis", assetSlot: "assets/3d/characters/davis_rig.glb", animationSlot: "davis_rig", relationshipPhase: "unknown", dialoguePermission: "canonical_only", worldPosition: { sceneId: "times_square_day1", x: -1.5, y: 0, z: -7.2 } } }, encounterLog: [] },
  eventSequence: 0,
  activeAnimationState: "Idle",
  cityUnlocks: ["new_york"],
});

const refreshTaskAvailability = (foundation: FoundationState): void => {
  for (const record of Object.values(foundation.tasks)) {
    if (record.status !== "locked" && record.status !== "active") continue;
    record.status = record.prerequisites.every((id) => foundation.tasks[id]?.status === "complete") ? "active" : "locked";
  }
};

export const completeFoundationTask = (foundation: FoundationState, id: Day1TaskId): void => {
  const record = foundation.tasks[id];
  if (!record || record.status === "complete") return;
  if (!record.prerequisites.every((prerequisite) => foundation.tasks[prerequisite]?.status === "complete")) return;
  foundation.eventSequence += 1;
  record.status = "complete";
  record.completedAtEvent = foundation.eventSequence;
  refreshTaskAvailability(foundation);
  const day = foundation.dayProgress[0];
  if (!day.completedTaskIds.includes(id)) day.completedTaskIds.push(id);
};

export const synchronizeFoundation = (foundation: FoundationState | undefined, input: { stage: GameStage; passportReceived: boolean; globeActivated: boolean; arrivalIntroComplete: boolean; harborMomentSeen: boolean; cityCoordinateCollected: boolean; metDavis: boolean; hotelCheckInComplete: boolean; hotelRoomEntered: boolean; roomSettled: boolean; windowMomentSeen: boolean; completed: boolean }): FoundationState => {
  const state = foundation?.foundationVersion === FOUNDATION_VERSION ? foundation : createFoundationState(input.stage);
  state.route = routeForStage(input.stage);
  // 32 天排期：旧 30 条 dayProgress 补齐 Day31/32，城市按新目录刷新，逐日进度保留。
  state.dayProgress = DAY_ROUTE_CATALOG.map((route) => {
    const prev = state.dayProgress.find((d) => d.dayId === route.dayId);
    return prev ? { ...prev, cityId: route.cityId } : { dayId: route.dayId, cityId: route.cityId, state: "locked" as DayState, completedTaskIds: [], unlockedSceneIds: [] };
  });
  if (input.passportReceived) completeFoundationTask(state, "day1.study.passport");
  if (input.globeActivated) completeFoundationTask(state, "day1.study.globe");
  if (input.arrivalIntroComplete) completeFoundationTask(state, "day1.arrival.cinematic");
  if (input.harborMomentSeen) completeFoundationTask(state, "day1.harbor.imprint");
  if (input.cityCoordinateCollected) completeFoundationTask(state, "day1.times_square.coordinate");
  if (input.metDavis) { completeFoundationTask(state, "day1.times_square.davis"); state.characters.descriptors.davis.relationshipPhase = "first_encounter"; if (!state.characters.encounterLog.includes("day1.times_square.davis")) state.characters.encounterLog.push("day1.times_square.davis"); }
  if (input.hotelCheckInComplete) completeFoundationTask(state, "day1.hotel.checkin");
  if (input.hotelRoomEntered) completeFoundationTask(state, "day1.hotel.elevator");
  if (input.roomSettled) completeFoundationTask(state, "day1.hotel.settle");
  if (input.windowMomentSeen) completeFoundationTask(state, "day1.hotel.window");
  const day = state.dayProgress[0];
  day.unlockedSceneIds = Array.from(new Set([...(input.stage === "study" ? ["butler_travel_study"] : []), ...(input.arrivalIntroComplete ? ["new_york_harbor_day1"] : []), ...(input.metDavis ? ["times_square_day1", "heartline_lobby"] : []), ...(input.hotelRoomEntered ? ["heartline_room"] : []), ...(input.completed ? ["new_york_day1_complete"] : [])]));
  day.state = input.completed ? "complete" : "available";
  refreshTaskAvailability(state);
  return state;
};
