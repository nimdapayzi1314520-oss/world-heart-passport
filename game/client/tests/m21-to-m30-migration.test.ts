/** M3.0：M2.1存档必须迁移且保留Day 1、头像和设置，不允许因合同升级丢档。 */
import { describe, expect, it } from "vitest";
import { LegacySaveImporter } from "../src/game/LegacySaveImporter";

describe("M2.1 to current migration", () => {
  it("imports an M2.1 save into the current record contract without losing its safe route progress", () => {
    const m21 = { saveVersion: 2, runtimeVersion: "manus-3d-r2", stage: "hotel_room", playerName: "M21 Traveler", avatar: { gender: "female", faceId: "female_face_a", skinTone: "medium", hairId: "soft_bob", hairColor: "brown", outfitId: "smart_casual", shoeId: "travel_boot", accessories: [], rendererVersion: "dev-proxy-r2" }, passportReceived: true, globeActivated: true, arrivalIntroComplete: true, passportStamps: [], day1: { met_davis_day1: true, davisFirstEncounter: true, hotelCheckInComplete: true, hotelRoomEntered: true, windowMomentSeen: false, completed: false }, settings: {} };
    const result = new LegacySaveImporter().migrateIfRequired(m21);
    expect(result.source).toBe("M21");
    expect(result.save.saveVersion).toBe(6);
    expect(result.save.foundation.route).toMatchObject({ dayId: 1, sceneId: "heartline_room" });
    expect(result.save.foundation.tasks["day1.hotel.elevator"].status).toBe("complete");
    expect(result.save.day1.harborMomentSeen).toBe(true);
    expect(result.save.day1.cityCoordinateCollected).toBe(true);
    expect(result.save.day1.roomSettled).toBe(false);
    expect(result.save.foundation.tasks["day1.hotel.settle"].status).toBe("active");
  });
});
