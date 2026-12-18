/** M3.4：仅注册锁定Day 1五个可玩场景；没有Day 2或其他城市内容。 */
import type { DayOnePlayableStage, SceneManifest } from "./SceneManifest";
import { ACTIVE_SCENE_MANIFEST_VERSION } from "../MilestoneContract";
import { studyManifest } from "./study/study.manifest";
import { harborManifest } from "./harbor/harbor.manifest";
import { timesSquareManifest } from "./times-square/times-square.manifest";
import { hotelLobbyManifest } from "./hotel-lobby/hotel-lobby.manifest";
import { hotelRoomManifest } from "./hotel-room/hotel-room.manifest";

const historicalManifests: Record<DayOnePlayableStage, SceneManifest> = { study: studyManifest, harbor: harborManifest, times_square: timesSquareManifest, hotel_lobby: hotelLobbyManifest, hotel_room: hotelRoomManifest };
// Source files retain their historical authorship markers; the active registry is
// the runtime authority and normalizes every active manifest to the current milestone.
export const DAY1_SCENE_MANIFESTS: Record<DayOnePlayableStage, SceneManifest> = Object.fromEntries(Object.entries(historicalManifests).map(([stage, manifest]) => [stage, { ...manifest, version: ACTIVE_SCENE_MANIFEST_VERSION }])) as Record<DayOnePlayableStage, SceneManifest>;
export const getDay1Manifest = (stage: DayOnePlayableStage): SceneManifest => DAY1_SCENE_MANIFESTS[stage];
export const listDay1Manifests = (): SceneManifest[] => Object.values(DAY1_SCENE_MANIFESTS);
