/** NYC Day 1 R2：唯一权威开场顺序。Study 仅保留为历史/QA场景，不进入正常首次游玩。 */
import type { GameStage } from "./SaveContract";
import { ACTIVE_OPENING_CONTRACT_VERSION } from "./MilestoneContract";

export const LOCKED_OPENING_VERSION = ACTIVE_OPENING_CONTRACT_VERSION;
export const FIRST_PLAY_ORDER: readonly GameStage[] = ["start", "travel_departure", "creator", "butler_cg", "arrival_cg", "harbor"];
const next: Partial<Record<GameStage, GameStage>> = {
  start: "travel_departure",
  travel_departure: "creator",
  creator: "butler_cg",
  butler_cg: "arrival_cg",
  arrival_cg: "harbor",
};

export const nextOpeningStage = (stage: GameStage): GameStage | null => next[stage] || null;
export const isLockedOpeningStage = (stage: GameStage): boolean => FIRST_PLAY_ORDER.includes(stage);
export const isLegalOpeningTransition = (from: GameStage, to: GameStage): boolean => nextOpeningStage(from) === to;
export const shouldResumeOpening = (stage: GameStage): boolean => ["travel_departure", "creator", "butler_cg", "arrival_cg"].includes(stage);
export const isExistingJourney = (stage: GameStage): boolean => !["start", "travel_departure", "creator", "study", "butler_cg", "arrival_cg", "complete"].includes(stage);
