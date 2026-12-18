import type { GameStage } from "./GameState";

export type CameraProfile = {
  radius: number;
  lowerRadiusLimit: number;
  upperRadiusLimit: number;
  lowerBetaLimit: number;
  upperBetaLimit: number;
  obstructionMinimumRadius: number;
};

const OUTDOOR_PROFILE: CameraProfile = { radius: 10.5, lowerRadiusLimit: 7, upperRadiusLimit: 14, lowerBetaLimit: .92, upperBetaLimit: 1.52, obstructionMinimumRadius: 2.2 };
const STUDY_PROFILE: CameraProfile = { radius: 6.2, lowerRadiusLimit: 4.5, upperRadiusLimit: 7.5, lowerBetaLimit: 1.02, upperBetaLimit: 1.48, obstructionMinimumRadius: 1.65 };
const HOTEL_LOBBY_PROFILE: CameraProfile = { radius: 6.1, lowerRadiusLimit: 4.2, upperRadiusLimit: 8.2, lowerBetaLimit: 1.02, upperBetaLimit: 1.49, obstructionMinimumRadius: 1.65 };
const HOTEL_ROOM_PROFILE: CameraProfile = { radius: 4.8, lowerRadiusLimit: 3.6, upperRadiusLimit: 6.2, lowerBetaLimit: 1.08, upperBetaLimit: 1.47, obstructionMinimumRadius: 1.5 };

/** Hotel interiors use tighter framing and pitch limits than outdoor New York. */
export const cameraProfileForStage = (stage: GameStage): CameraProfile =>
  stage === "study"
    ? { ...STUDY_PROFILE }
    : stage === "hotel_lobby"
      ? { ...HOTEL_LOBBY_PROFILE }
      : stage === "hotel_room"
        ? { ...HOTEL_ROOM_PROFILE }
        : { ...OUTDOOR_PROFILE };
