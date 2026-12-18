import { describe, expect, it } from "vitest";
import { FIRST_PLAY_ORDER, isExistingJourney, isLegalOpeningTransition, nextOpeningStage, shouldResumeOpening } from "../src/game/OpeningFlowContract";
import { createDefaultSave, stages } from "../src/game/SaveContract";
import { LegacySaveImporter } from "../src/game/LegacySaveImporter";

describe("NYC Day 1 locked opening flow", () => {
  it("keeps the only allowed first-play route", () => {
    expect(FIRST_PLAY_ORDER).toEqual(["start", "travel_departure", "creator", "butler_cg", "arrival_cg", "harbor"]);
    expect(isLegalOpeningTransition("start", "travel_departure")).toBe(true);
    expect(isLegalOpeningTransition("travel_departure", "creator")).toBe(true);
    expect(isLegalOpeningTransition("creator", "butler_cg")).toBe(true);
    expect(isLegalOpeningTransition("butler_cg", "arrival_cg")).toBe(true);
    expect(isLegalOpeningTransition("arrival_cg", "harbor")).toBe(true);
    expect(isLegalOpeningTransition("travel_departure", "butler_cg")).toBe(false);
    expect(isLegalOpeningTransition("creator", "arrival_cg")).toBe(false);
    expect(isLegalOpeningTransition("creator", "study")).toBe(false);
    expect(isLegalOpeningTransition("study", "arrival_cg")).toBe(false);
    expect(nextOpeningStage("creator")).toBe("butler_cg");
    expect(nextOpeningStage("study")).toBeNull();
    expect(nextOpeningStage("harbor")).toBeNull();
  });

  it("persists and resumes an interrupted locked opening", () => {
    const save = createDefaultSave();
    save.stage = "creator";
    expect(stages).toContain("travel_departure");
    expect(shouldResumeOpening(save.stage)).toBe(true);
    expect(shouldResumeOpening("study")).toBe(false);
    expect(shouldResumeOpening("butler_cg")).toBe(true);
    expect(shouldResumeOpening("arrival_cg")).toBe(true);
    expect(isExistingJourney("harbor")).toBe(true);
  });

  it("moves pre-M3.1 Butler-first saves to traveler creation", () => {
    const result = new LegacySaveImporter().migrateIfRequired({ saveVersion: 3, runtimeVersion: "manus-3d-m3", stage: "creator", playerName: "旧旅人" });
    expect(result.save.stage).toBe("creator");
    const butlerSave = new LegacySaveImporter().migrateIfRequired({ saveVersion: 3, runtimeVersion: "manus-3d-m3", stage: "butler_cg", playerName: "旧旅人" });
    expect(butlerSave.save.stage).toBe("creator");
  });
});
