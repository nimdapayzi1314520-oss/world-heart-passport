/** M2.1：版本化SaveStore入口；所有历史存档先迁移、验证，再写入当前合同。 */
import type { AvatarDescriptor } from "./AvatarDescriptor";
import { LegacySaveImporter, type MigrationResult } from "./LegacySaveImporter";
import { clampVolume, cloneSave, createDefaultSave, synchronizeSaveFoundation, validateSave, type GameSave, type GameSettings, type GameStage, type SaveSource } from "./SaveContract";

export { isGameStage } from "./SaveContract";
export type { GameSave, GameStage } from "./SaveContract";
export type { AvatarDescriptor } from "./AvatarDescriptor";

const CURRENT_STORAGE_KEY = "whp-day1-save-v2";
const LEGACY_STORAGE_KEYS = ["whp-day1-controlled-rebuild", "whpV1", "world-heart-passport", "world-heart-passport-save"];
const RECOVERY_STORAGE_KEY = "whp-day1-recovery-raw";
export type DayOneProgress = GameProgress;

/** Small immutable view shared by movement, triggers and navigation between saves. */
export type GameProgress = Readonly<{ stage: GameStage; day1: Readonly<GameSave["day1"]> }>;

export class GameStateStore {
  private value: GameSave;
  private lastLoad: MigrationResult;
  private readonly importer = new LegacySaveImporter();
  private frameProgress: GameProgress | null = null;
  private recoveryBlocked = false;
  private readonly persistent: boolean;

  constructor(options: { persist?: boolean } = {}) {
    this.persistent = options.persist !== false;
    this.lastLoad = this.loadSave();
    this.value = this.lastLoad.save;
  }

  get snapshot(): GameSave { return cloneSave(this.value); }
  get progress(): GameProgress {
    return this.frameProgress ??= Object.freeze({ stage: this.value.stage, day1: Object.freeze({ ...this.value.day1 }) });
  }
  get loadSource(): SaveSource { return this.lastLoad.source; }
  get migrationNotes(): string[] { return [...this.lastLoad.notes]; }

  loadSave(): MigrationResult {
    for (const key of [CURRENT_STORAGE_KEY, ...LEGACY_STORAGE_KEYS]) {
      const raw = this.getItem(key);
      if (!raw) continue;
      const result = this.importer.migrateRaw(raw);
      if (result.recoveryRaw && !this.setItem(RECOVERY_STORAGE_KEY, result.recoveryRaw)) {
        this.recoveryBlocked = true;
        result.notes.push("恢复副本无法保存，原始存档仍保留；本次会话暂停自动写入，明确重新开始后才替换旧记录。");
      }
      if (result.source !== "CURRENT" || result.repaired) this.persistValue(result.save);
      return result;
    }
    return { save: createDefaultSave(), source: "EMPTY", notes: ["未发现现有或遗留存档。"] };
  }

  detectVersion(raw: unknown): SaveSource { return this.importer.detectVersion(raw); }
  migrateIfRequired(value: unknown): MigrationResult { return this.importer.migrateIfRequired(value); }
  validate(): boolean { return validateSave(this.value); }
  returnCurrentSave(): GameSave { return this.snapshot; }

  reset(): void { this.recoveryBlocked = false; this.value = createDefaultSave(); this.persist(); }
  setStage(stage: GameStage): void { this.value.stage = stage; this.syncFoundation(); this.persist(); }
  setPlayer(name: string, avatar: AvatarDescriptor): void { this.value.playerName = name.trim() || "旅行者"; this.value.avatar = JSON.parse(JSON.stringify(avatar)) as AvatarDescriptor; this.persist(); }
  setTraveler(name: string): void { this.value.playerName = name.trim() || "旅行者"; this.persist(); }
  setAvatar(avatar: AvatarDescriptor): void { this.value.avatar = JSON.parse(JSON.stringify(avatar)) as AvatarDescriptor; this.persist(); }
  updateSettings(patch: Partial<GameSettings>): void {
    const current = this.value.settings;
    const textSpeed = patch.textSpeed && ["slow", "normal", "fast"].includes(patch.textSpeed) ? patch.textSpeed : current.textSpeed;
    this.value.settings = {
      textSpeed,
      skipRead: typeof patch.skipRead === "boolean" ? patch.skipRead : current.skipRead,
      autoPlay: typeof patch.autoPlay === "boolean" ? patch.autoPlay : current.autoPlay,
      language: typeof patch.language === "string" && patch.language.trim() ? patch.language.trim().slice(0, 16) : current.language,
      bgmVolume: clampVolume(patch.bgmVolume, current.bgmVolume),
      ambientVolume: clampVolume(patch.ambientVolume, current.ambientVolume),
      sfxVolume: clampVolume(patch.sfxVolume, current.sfxVolume),
      voiceVolume: clampVolume(patch.voiceVolume, current.voiceVolume),
    };
    this.persist();
  }
  receivePassport(): void { this.value.passportReceived = true; this.syncFoundation(); this.persist(); }
  activateGlobe(): void { this.value.globeActivated = true; this.syncFoundation(); this.persist(); }
  completeArrival(): void { this.value.arrivalIntroComplete = true; this.syncFoundation(); this.persist(); }
  recordHarborMoment(): boolean { if (!this.value.arrivalIntroComplete || this.value.stage !== "harbor") return false; this.value.day1.harborMomentSeen = true; this.syncFoundation(); this.persist(); return true; }
  collectCityCoordinate(): boolean { if (!this.value.arrivalIntroComplete || this.value.stage !== "times_square") return false; this.value.day1.cityCoordinateCollected = true; this.syncFoundation(); this.persist(); return true; }
  meetDavis(): boolean { if (!this.value.arrivalIntroComplete || this.value.stage !== "times_square") return false; this.value.day1.met_davis_day1 = true; this.value.day1.davisFirstEncounter = true; this.syncFoundation(); this.persist(); return true; }
  checkIn(): boolean { if (!this.value.day1.met_davis_day1 || this.value.stage !== "hotel_lobby") return false; this.value.day1.hotelCheckInComplete = true; this.syncFoundation(); this.persist(); return true; }
  enterHotelRoom(): boolean { if (!this.value.day1.hotelCheckInComplete || this.value.stage !== "hotel_lobby") return false; this.value.day1.hotelRoomEntered = true; this.syncFoundation(); this.persist(); return true; }
  settleRoom(): boolean { if (!this.value.day1.hotelRoomEntered || this.value.stage !== "hotel_room") return false; this.value.day1.roomSettled = true; this.syncFoundation(); this.persist(); return true; }
  seeWindowMoment(): boolean { if (!this.value.day1.roomSettled || this.value.stage !== "hotel_room") return false; this.value.day1.windowMomentSeen = true; this.syncFoundation(); this.persist(); return true; }
  completeDayOne(): boolean {
    const d = this.value.day1;
    // Optional passport memories must never block the Day 1 authored route.
    // The city-window beat is an optional memory. Settling the room is the
    // authored completion gate, so a traveler may end the day at the door.
    if (this.value.stage !== "hotel_room" || !d.met_davis_day1 || !d.hotelCheckInComplete || !d.hotelRoomEntered || !d.roomSettled) return false;
    d.completed = true;
    this.value.stage = "complete";
    if (!this.value.passportStamps.includes("new_york_day1_stamp")) this.value.passportStamps.push("new_york_day1_stamp");
    this.syncFoundation();
    this.persist();
    return true;
  }

  private syncFoundation(): void { synchronizeSaveFoundation(this.value); }
  private persist(): void { this.persistValue(this.value); }
  private persistValue(value: GameSave): void {
    this.frameProgress = null;
    if (this.persistent && !this.recoveryBlocked) this.setItem(CURRENT_STORAGE_KEY, JSON.stringify(value));
  }
  private getItem(key: string): string | null { try { return !this.persistent || typeof localStorage === "undefined" ? null : localStorage.getItem(key); } catch { return null; } }
  private setItem(key: string, value: string): boolean {
    try {
      if (!this.persistent || typeof localStorage === "undefined") return false;
      localStorage.setItem(key, value);
      return true;
    } catch { return false; /* storage may be unavailable; runtime remains playable */ }
  }
}
