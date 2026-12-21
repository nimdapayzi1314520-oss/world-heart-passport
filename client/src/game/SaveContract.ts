/** M2.1：唯一可写入的当前存档合同。旧版本必须先经迁移与验证，才可成为此格式。 */
import { defaultAvatar, normalizeAvatar, type AvatarDescriptor } from "./AvatarDescriptor";
import { createFoundationState, DAY1_TASK_ORDER, FOUNDATION_VERSION, synchronizeFoundation, type FoundationState } from "./GameFoundation";

export const SAVE_VERSION = 6 as const;
export const RUNTIME_VERSION = "manus-3d-m35-nyc-day1" as const;

export type GameStage = "start" | "travel_departure" | "butler_cg" | "creator" | "arrival_cg" | "study" | "harbor" | "times_square" | "hotel_lobby" | "hotel_room" | "complete";
export type SaveSource = "CURRENT" | "M34" | "M21" | "MANUS_PREVIOUS" | "V161" | "PARTIAL" | "CORRUPT" | "EMPTY";

export type DayOneState = {
  harborMomentSeen: boolean;
  cityCoordinateCollected: boolean;
  met_davis_day1: boolean;
  davisFirstEncounter: boolean;
  hotelCheckInComplete: boolean;
  hotelRoomEntered: boolean;
  roomSettled: boolean;
  windowMomentSeen: boolean;
  completed: boolean;
};

export type GameSettings = {
  textSpeed: "slow" | "normal" | "fast";
  skipRead: boolean;
  autoPlay: boolean;
  language: string;
  bgmVolume: number;
  ambientVolume: number;
  sfxVolume: number;
  voiceVolume: number;
};

export type LegacyRecords = {
  source: SaveSource;
  currentDay: number | null;
  cityUnlocks: string[];
  knownStoryFlags: string[];
  unapprovedDialogueDraftIds: string[];
};

export type GameSave = {
  saveVersion: typeof SAVE_VERSION;
  runtimeVersion: typeof RUNTIME_VERSION;
  stage: GameStage;
  playerName: string;
  avatar: AvatarDescriptor;
  passportReceived: boolean;
  globeActivated: boolean;
  arrivalIntroComplete: boolean;
  passportStamps: string[];
  day1: DayOneState;
  settings: GameSettings;
  legacy: LegacyRecords;
  foundation: FoundationState;
};

export const stages: GameStage[] = ["start", "travel_departure", "butler_cg", "creator", "arrival_cg", "study", "harbor", "times_square", "hotel_lobby", "hotel_room", "complete"];

export const defaultSettings = (): GameSettings => ({ textSpeed: "normal", skipRead: true, autoPlay: false, language: "zh-CN", bgmVolume: 80, ambientVolume: 60, sfxVolume: 70, voiceVolume: 80 });

export const createDefaultSave = (): GameSave => {
  const stage: GameStage = "start";
  return { saveVersion: SAVE_VERSION, runtimeVersion: RUNTIME_VERSION, stage, playerName: "旅行者", avatar: defaultAvatar(), passportReceived: false, globeActivated: false, arrivalIntroComplete: false, passportStamps: [], day1: { harborMomentSeen: false, cityCoordinateCollected: false, met_davis_day1: false, davisFirstEncounter: false, hotelCheckInComplete: false, hotelRoomEntered: false, roomSettled: false, windowMomentSeen: false, completed: false }, settings: defaultSettings(), legacy: { source: "EMPTY", currentDay: null, cityUnlocks: [], knownStoryFlags: [], unapprovedDialogueDraftIds: [] }, foundation: createFoundationState(stage) };
};

export const cloneSave = (save: GameSave): GameSave => JSON.parse(JSON.stringify(save)) as GameSave;
export const isGameStage = (value: unknown): value is GameStage => typeof value === "string" && stages.includes(value as GameStage);
export const clampVolume = (value: unknown, fallback: number): number => typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : fallback;

const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const nonnegativeInteger = (value: unknown): value is number => finite(value) && Number.isInteger(value) && value >= 0;
const nullableString = (value: unknown): boolean => value === null || typeof value === "string";
const oneOf = (value: unknown, options: readonly string[]): boolean => typeof value === "string" && options.includes(value);
export const isSaveSource = (value: unknown): value is SaveSource => oneOf(value, ["CURRENT", "M34", "M21", "MANUS_PREVIOUS", "V161", "PARTIAL", "CORRUPT", "EMPTY"]);

const validAvatar = (value: unknown): boolean => {
  if (!record(value) || !strings(value.accessories) || value.accessories.length > 8) return false;
  const normalized = normalizeAvatar(value);
  return Object.entries(normalized).every(([key, expected]) => key === "accessories" || value[key] === expected);
};

const validSettings = (value: unknown): boolean => record(value)
  && oneOf(value.textSpeed, ["slow", "normal", "fast"])
  && typeof value.skipRead === "boolean" && typeof value.autoPlay === "boolean"
  && typeof value.language === "string" && value.language.trim().length > 0
  && [value.bgmVolume, value.ambientVolume, value.sfxVolume, value.voiceVolume].every((volume) => finite(volume) && volume >= 0 && volume <= 100);

const validLegacy = (value: unknown): boolean => record(value) && isSaveSource(value.source)
  && (value.currentDay === null || nonnegativeInteger(value.currentDay))
  && strings(value.cityUnlocks) && strings(value.knownStoryFlags) && strings(value.unapprovedDialogueDraftIds);

/** Validate nested fields before any UI, task or migration code dereferences them. */
const validFoundation = (value: unknown): boolean => {
  if (!record(value) || value.foundationVersion !== FOUNDATION_VERSION || !record(value.route) || !record(value.tasks) || !record(value.characters)) return false;
  const route = value.route;
  if (route.dayId !== 1 || !nullableString(route.cityId) || typeof route.sceneId !== "string" || typeof route.entryPoint !== "string" || !nullableString(route.returnPoint)
    || !oneOf(route.storyPhase, ["onboarding", "departure", "arrival", "exploration", "hotel", "complete"])
    || !oneOf(route.timeOfDay, ["dawn", "morning", "afternoon", "golden_hour", "evening", "night"])) return false;
  if (!Array.isArray(value.dayProgress) || (value.dayProgress.length !== 30 && value.dayProgress.length !== 32) || !value.dayProgress.every((day, index) => record(day)
    && day.dayId === index + 1 && nullableString(day.cityId) && oneOf(day.state, ["locked", "available", "complete"])
    && strings(day.completedTaskIds) && strings(day.unlockedSceneIds))) return false;
  const tasks = value.tasks;
  if (!DAY1_TASK_ORDER.every((id) => Object.hasOwn(tasks, id)) || !Object.entries(tasks).every(([id, task]) => record(task)
    && task.id === id && task.dayId === 1 && oneOf(task.status, ["locked", "active", "complete", "failed"])
    && oneOf(task.trigger, ["space", "interaction", "dialogue", "cinematic", "state"]) && strings(task.prerequisites)
    && typeof task.journalTitle === "string" && typeof task.journalDetail === "string" && typeof task.optional === "boolean"
    && (task.completedAtEvent === null || nonnegativeInteger(task.completedAtEvent)))) return false;
  const characters = value.characters;
  if (!record(characters.descriptors) || !Object.hasOwn(characters.descriptors, "davis") || !strings(characters.encounterLog)
    || !Object.entries(characters.descriptors).every(([id, character]) => record(character) && character.id === id
      && typeof character.assetSlot === "string" && typeof character.animationSlot === "string"
      && oneOf(character.relationshipPhase, ["unknown", "first_encounter", "familiar"])
      && oneOf(character.dialoguePermission, ["canonical_only", "approved", "locked"])
      && (character.worldPosition === null || record(character.worldPosition) && typeof character.worldPosition.sceneId === "string"
        && [character.worldPosition.x, character.worldPosition.y, character.worldPosition.z].every(finite)))) return false;
  return nonnegativeInteger(value.eventSequence) && strings(value.cityUnlocks)
    && oneOf(value.activeAnimationState, ["Idle", "Walk", "Run", "Interact", "Dialogue"]);
};

export const validateSave = (value: unknown): value is GameSave => {
  if (!record(value) || !record(value.day1)) return false;
  const day1 = value.day1;
  return value.saveVersion === SAVE_VERSION && value.runtimeVersion === RUNTIME_VERSION && isGameStage(value.stage) && typeof value.playerName === "string"
    && [value.passportReceived, value.globeActivated, value.arrivalIntroComplete, day1.harborMomentSeen, day1.cityCoordinateCollected, day1.met_davis_day1,
      day1.davisFirstEncounter, day1.hotelCheckInComplete, day1.hotelRoomEntered, day1.roomSettled, day1.windowMomentSeen, day1.completed].every((flag) => typeof flag === "boolean")
    && validAvatar(value.avatar) && validSettings(value.settings) && validLegacy(value.legacy) && validFoundation(value.foundation) && strings(value.passportStamps);
};

export const synchronizeSaveFoundation = (save: GameSave): GameSave => { save.foundation = synchronizeFoundation(save.foundation, { stage: save.stage, passportReceived: save.passportReceived, globeActivated: save.globeActivated, arrivalIntroComplete: save.arrivalIntroComplete, harborMomentSeen: save.day1.harborMomentSeen, cityCoordinateCollected: save.day1.cityCoordinateCollected, metDavis: save.day1.met_davis_day1, hotelCheckInComplete: save.day1.hotelCheckInComplete, hotelRoomEntered: save.day1.hotelRoomEntered, roomSettled: save.day1.roomSettled, windowMomentSeen: save.day1.windowMomentSeen, completed: save.day1.completed }); return save; };
