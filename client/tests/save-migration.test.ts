/** M2.1：验证五类历史输入在迁移前不覆盖原始数据，并只导入可验证字段。 */
import { describe, expect, it } from "vitest";
import { defaultAvatar } from "../src/game/AvatarDescriptor";
import { LegacySaveImporter } from "../src/game/LegacySaveImporter";
import { createDefaultSave } from "../src/game/SaveContract";

describe("LegacySaveImporter", () => {
  const importer = new LegacySaveImporter();

  it("loads the current format unchanged and upgrades M3.4 saves with inferred record gates", () => {
    const current = createDefaultSave();
    current.playerName = "Current Traveler";
    current.avatar = { ...defaultAvatar("female"), faceId: "female_face_b" };
    const result = importer.migrateIfRequired(current);
    expect(result.source).toBe("CURRENT");
    expect(result.save).toEqual(current);
    const m34 = JSON.parse(JSON.stringify(current));
    m34.saveVersion = 4;
    m34.runtimeVersion = "manus-3d-m31";
    m34.stage = "hotel_lobby";
    m34.day1 = { met_davis_day1: true, davisFirstEncounter: true, hotelCheckInComplete: true, hotelRoomEntered: false, windowMomentSeen: false, completed: false };
    const upgraded = importer.migrateIfRequired(m34);
    expect(upgraded.source).toBe("M34");
    expect(upgraded.save.day1.harborMomentSeen).toBe(true);
    expect(upgraded.save.day1.cityCoordinateCollected).toBe(true);
    expect(upgraded.save.saveVersion).toBe(6);
  });

  it("repairs Butler-first M3.4 opening saves without discarding the traveler", () => {
    const m34 = createDefaultSave() as unknown as Record<string, unknown>;
    m34.saveVersion = 5;
    m34.runtimeVersion = "manus-3d-m34-r2";
    m34.stage = "creator";
    m34.playerName = "旧版旅人";
    m34.passportReceived = true;
    m34.globeActivated = true;
    m34.arrivalIntroComplete = false;
    const migrated = importer.migrateIfRequired(m34);
    expect(migrated.source).toBe("M34");
    expect(migrated.save).toMatchObject({ stage: "creator", playerName: "旧版旅人", passportReceived: false, globeActivated: false, arrivalIntroComplete: false });
  });

  it("migrates old Study saves to the nearest valid R2 boundary", () => {
    const emptyStudy = importer.migrateIfRequired({ schemaVersion: 5, travelerName: "Study Traveler", stage: "study", passportReceived: false, globeActivated: false, arrivalIntroComplete: false });
    expect(emptyStudy.save.stage).toBe("butler_cg");
    const handoverStudy = importer.migrateIfRequired({ schemaVersion: 5, travelerName: "Handover Traveler", stage: "study", passportReceived: true, globeActivated: true, arrivalIntroComplete: false });
    expect(handoverStudy.save.stage).toBe("arrival_cg");
    const arrivalStudy = importer.migrateIfRequired({ schemaVersion: 5, travelerName: "Arrival Traveler", stage: "study", passportReceived: true, globeActivated: true, arrivalIntroComplete: true });
    expect(arrivalStudy.save.stage).toBe("harbor");
  });

  it("repairs a current-format Study boundary without dropping the avatar or progress", () => {
    const current = createDefaultSave();
    current.stage = "study";
    current.playerName = "Current Study Traveler";
    current.avatar = { ...defaultAvatar("female"), eyeShape: "round" };
    current.passportReceived = true;
    current.globeActivated = true;
    const result = importer.migrateIfRequired(current);
    expect(result.source).toBe("CURRENT");
    expect(result.save.stage).toBe("arrival_cg");
    expect(result.save.avatar.eyeShape).toBe("round");
    expect(result.save.playerName).toBe("Current Study Traveler");
  });

  it("migrates a previous Manus save with known Day 1 fields", () => {
    const result = importer.migrateIfRequired({ schemaVersion: 5, travelerName: "Previous Traveler", stage: "harbor", avatar: { gender: "male", faceId: "male_face_b", skinTone: "medium", hairId: "side_part", hairColor: "brown", outfitId: "smart_casual" }, day1: { met_davis_day1: true, hotelCheckInComplete: true, hotelRoomEntered: false, windowMomentSeen: false } });
    expect(result.source).toBe("MANUS_PREVIOUS");
    expect(result.save.playerName).toBe("Previous Traveler");
    expect(result.save.avatar.faceId).toBe("male_face_b");
    expect(result.save.day1.met_davis_day1).toBe(true);
    expect(result.save.day1.hotelCheckInComplete).toBe(true);
  });

  it("migrates a V1.6.1 compatible whpV1 state", () => {
    const result = importer.migrateIfRequired({ player: { name: "V161 Traveler" }, whpV1: { schemaVersion: 3, onboardingStage: "day1", avatar: { gender: "female", faceId: "face_female_01", skinTone: "light_medium", hairstyle: "soft_bob", hairColor: "dark_ash", outfitId: "street_layer", accessories: ["passport_strap"] }, world: { unlockedCities: ["new_york"] }, story: { storyFlags: ["met_davis_day1"] }, passport: { cityStamps: ["new_york_day1_stamp"] }, day1: { scene: "hotel_lobby", met_davis_day1: true, davisFirstEncounter: true, hotelCheckInComplete: true, hotelRoomEntered: false, windowMomentSeen: false, firstChoice: "draft_a" } } });
    expect(result.source).toBe("V161");
    expect(result.save.playerName).toBe("V161 Traveler");
    expect(result.save.avatar.faceId).toBe("female_face_a");
    expect(result.save.stage).toBe("hotel_lobby");
    expect(result.save.legacy.cityUnlocks).toEqual(["new_york"]);
    expect(result.save.legacy.unapprovedDialogueDraftIds).toEqual(["draft_a"]);
  });

  it("safely migrates a partial legacy object with defaults for unavailable values", () => {
    const result = importer.migrateIfRequired({ travelerName: "Partial", day1: { met_davis_day1: true } });
    expect(result.source).toBe("MANUS_PREVIOUS");
    expect(result.save.playerName).toBe("Partial");
    expect(result.save.day1.met_davis_day1).toBe(true);
    expect(result.save.avatar.faceId).toBe("male_face_a");
    expect(result.save.settings.language).toBe("zh-CN");
  });

  it("fails safely for corrupt raw JSON and preserves the recovery payload", () => {
    const result = importer.migrateRaw("{not-json");
    expect(result.source).toBe("CORRUPT");
    expect(result.recoveryRaw).toBe("{not-json");
    expect(result.save.stage).toBe("start");
  });
});
