/** M2.1：迁移只读取未知历史对象并产出经验证的当前副本；不在验证前覆盖旧数据。 */
import { normalizeAvatar } from "./AvatarDescriptor";
import { clampVolume, createDefaultSave, isGameStage, isSaveSource, synchronizeSaveFoundation, type GameSave, type SaveSource, validateSave } from "./SaveContract";

export type MigrationResult = { save: GameSave; source: SaveSource; repaired?: boolean; recoveryRaw?: string; notes: string[] };
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

export class LegacySaveImporter {
  detectVersion(value: unknown): SaveSource {
    if (!isRecord(value)) return "CORRUPT";
    if (value.saveVersion === 6 && value.runtimeVersion === "manus-3d-m35-nyc-day1") return "CURRENT";
    if (value.saveVersion === 5 && value.runtimeVersion === "manus-3d-m34-r2") return "M34";
    if (value.saveVersion === 4 && value.runtimeVersion === "manus-3d-m31") return "M34";
    if (value.saveVersion === 2 && value.runtimeVersion === "manus-3d-r2") return "M21";
    if (isRecord(value.whpV1) || value.schemaVersion === 3 || isRecord(value.avatar) && isRecord(value.day1) && "onboardingStage" in value) return "V161";
    if (typeof value.schemaVersion === "number" || "travelerName" in value || "playerName" in value) return "MANUS_PREVIOUS";
    return "PARTIAL";
  }

  migrateIfRequired(value: unknown): MigrationResult {
    const source = this.detectVersion(value);
    if (source === "CORRUPT") return { save: createDefaultSave(), source, notes: ["输入不是可迁移对象，已保留恢复路径并创建安全默认存档。"] };
    if (source === "CURRENT" && validateSave(value)) {
      const save = JSON.parse(JSON.stringify(value)) as GameSave;
      const repairedStudy = this.repairObsoleteStudyStage(save);
      synchronizeSaveFoundation(save);
      return { save, source, repaired: repairedStudy || JSON.stringify(save) !== JSON.stringify(value), notes: [repairedStudy ? "当前版本存档已从历史 Study 边界安全迁移到新的CG开场。" : "当前版本存档验证通过，已同步任务状态。"] };
    }
    const root = value as Record<string, unknown>;
    const legacy = source === "V161" && isRecord(root.whpV1) ? root.whpV1 : root;
    const save = createDefaultSave();
    const legacyDay = isRecord(legacy.day1) ? legacy.day1 : {};
    const legacySettings = isRecord(legacy.settings) ? legacy.settings : {};
    const legacyAvatar = isRecord(legacy.avatar) ? legacy.avatar : isRecord(root.player) && isRecord(root.player.avatar) ? root.player.avatar : { gender: root.gender };
    save.playerName = this.nameOf(root, legacy);
    save.avatar = normalizeAvatar(legacyAvatar);
    const legacyStage = this.stageCandidate(legacy, legacyDay);
    const replayButlerHandover = source === "M34" && (legacyStage === "creator" || legacyStage === "butler_cg");
    save.stage = source === "CURRENT" && isGameStage(legacy.stage) ? legacy.stage : this.stageOf(legacy, legacyDay);
    const flag = (value: unknown, fallback = false): boolean => typeof value === "boolean" ? value : source === "CURRENT" ? fallback : Boolean(value ?? fallback);
    // M3.4 placed the Butler handover before traveler creation. Those two
    // in-flight boundaries must replay the handover after creation under the
    // corrected opening contract, rather than leaving a completed globe in Study.
    save.passportReceived = replayButlerHandover ? false : flag(legacy.passportReceived);
    save.globeActivated = replayButlerHandover ? false : flag(legacy.globeActivated);
    save.arrivalIntroComplete = replayButlerHandover ? false : flag(legacy.arrivalIntroComplete);
    const passport = isRecord(legacy.passport) ? legacy.passport : {};
    save.passportStamps = strings(passport.cityStamps ?? legacy.passportStamps);
    const metDavis = flag(legacyDay.met_davis_day1);
    const enteredHotel = flag(legacyDay.hotelRoomEntered);
    const sawWindow = flag(legacyDay.windowMomentSeen);
    const completed = flag(legacyDay.completed);
    const reachedMidtown = ["times_square", "hotel_lobby", "hotel_room", "complete"].includes(save.stage);
    const reachedHotel = ["hotel_lobby", "hotel_room", "complete"].includes(save.stage);
    save.day1 = {
      harborMomentSeen: flag(legacyDay.harborMomentSeen, source !== "CURRENT" && reachedMidtown),
      cityCoordinateCollected: flag(legacyDay.cityCoordinateCollected, source !== "CURRENT" && (metDavis || reachedHotel)),
      met_davis_day1: metDavis,
      davisFirstEncounter: flag(legacyDay.davisFirstEncounter, metDavis),
      hotelCheckInComplete: flag(legacyDay.hotelCheckInComplete),
      hotelRoomEntered: enteredHotel,
      roomSettled: flag(legacyDay.roomSettled, source !== "CURRENT" && (sawWindow || completed)),
      windowMomentSeen: sawWindow,
      completed,
    };
    save.settings = {
      textSpeed: legacySettings.textSpeed === "slow" || legacySettings.textSpeed === "fast" ? legacySettings.textSpeed : "normal",
      skipRead: typeof legacySettings.skipRead === "boolean" ? legacySettings.skipRead : save.settings.skipRead,
      autoPlay: typeof legacySettings.autoPlay === "boolean" ? legacySettings.autoPlay : save.settings.autoPlay,
      language: typeof legacySettings.language === "string" && legacySettings.language.trim() ? legacySettings.language.trim().slice(0, 16) : save.settings.language,
      bgmVolume: clampVolume(legacySettings.bgmVolume, save.settings.bgmVolume),
      ambientVolume: clampVolume(legacySettings.ambientVolume, save.settings.ambientVolume),
      sfxVolume: clampVolume(legacySettings.sfxVolume, save.settings.sfxVolume),
      voiceVolume: clampVolume(legacySettings.voiceVolume, save.settings.voiceVolume),
    };
    const world = isRecord(legacy.world) ? legacy.world : {};
    const story = isRecord(legacy.story) ? legacy.story : {};
    const draftChoices = [legacyDay.firstChoice, legacyDay.timesSquareChoice].filter((item): item is string => typeof item === "string");
    save.legacy = { source, currentDay: 1, cityUnlocks: strings(world.unlockedCities), knownStoryFlags: strings(story.storyFlags), unapprovedDialogueDraftIds: draftChoices };
    if (source === "CURRENT" && isRecord(legacy.legacy)) {
      const archived = legacy.legacy;
      save.legacy = {
        source: isSaveSource(archived.source) ? archived.source : "PARTIAL",
        currentDay: typeof archived.currentDay === "number" && Number.isInteger(archived.currentDay) && archived.currentDay >= 0 ? archived.currentDay : null,
        cityUnlocks: strings(archived.cityUnlocks), knownStoryFlags: strings(archived.knownStoryFlags), unapprovedDialogueDraftIds: strings(archived.unapprovedDialogueDraftIds),
      };
    }
    if (source === "CURRENT") this.repairObsoleteStudyStage(save);
    synchronizeSaveFoundation(save);
    if (!validateSave(save)) return { save: createDefaultSave(), source: "CORRUPT", notes: ["迁移结果未通过验证，已创建安全默认存档。"] };
    return { save, source, repaired: true, notes: [`已从 ${source} 恢复已知安全字段。`] };
  }

  migrateRaw(raw: string): MigrationResult {
    try {
      const result = this.migrateIfRequired(JSON.parse(raw));
      return result.source === "CORRUPT" || result.repaired ? { ...result, recoveryRaw: raw } : result;
    }
    catch { return { save: createDefaultSave(), source: "CORRUPT", recoveryRaw: raw, notes: ["存档JSON损坏，未覆盖原始内容。"] }; }
  }

  private nameOf(root: Record<string, unknown>, legacy: Record<string, unknown>): string {
    const player = isRecord(root.player) ? root.player : {};
    const candidate = root.playerName ?? root.travelerName ?? player.name ?? legacy.playerName;
    return typeof candidate === "string" && candidate.trim() ? candidate.trim() : "旅行者";
  }

  private stageOf(legacy: Record<string, unknown>, day: Record<string, unknown>): GameSave["stage"] {
    const candidate = this.stageCandidate(legacy, day);
    if (candidate === "passport") return "study";
    if (candidate === "day1_complete") return "complete";
    if (candidate === "study") {
      if (Boolean(legacy.day1 && isRecord(legacy.day1) && legacy.day1.completed)) return "complete";
      if (Boolean(legacy.day1 && isRecord(legacy.day1) && legacy.day1.windowMomentSeen)) return "hotel_room";
      if (Boolean(legacy.day1 && isRecord(legacy.day1) && legacy.day1.hotelRoomEntered)) return "hotel_room";
      if (Boolean(legacy.day1 && isRecord(legacy.day1) && legacy.day1.hotelCheckInComplete)) return "hotel_lobby";
      if (Boolean(legacy.day1 && isRecord(legacy.day1) && legacy.day1.met_davis_day1)) return "times_square";
      if (Boolean(legacy.arrivalIntroComplete)) return "harbor";
      if (Boolean(legacy.passportReceived) && Boolean(legacy.globeActivated)) return "arrival_cg";
      return "butler_cg";
    }
    // Earlier builds placed the Butler cinematic before traveler creation.
    // Resume them at creation so they join the current locked opening safely.
    if (candidate === "creator" || candidate === "butler_cg") return "creator";
    return isGameStage(candidate) ? candidate : "start";
  }

  private stageCandidate(legacy: Record<string, unknown>, day: Record<string, unknown>): unknown {
    return day.scene ?? legacy.stage ?? legacy.onboardingStage;
  }

  private repairObsoleteStudyStage(save: GameSave): boolean {
    if (save.stage !== "study") return false;
    const day = save.day1;
    if (day.completed) save.stage = "complete";
    else if (day.windowMomentSeen || day.hotelRoomEntered) save.stage = "hotel_room";
    else if (day.hotelCheckInComplete) save.stage = "hotel_lobby";
    else if (day.met_davis_day1) save.stage = "times_square";
    else if (save.arrivalIntroComplete) save.stage = "harbor";
    else if (save.passportReceived && save.globeActivated) save.stage = "arrival_cg";
    else save.stage = "butler_cg";
    return true;
  }
}
