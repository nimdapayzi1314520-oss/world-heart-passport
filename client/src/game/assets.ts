/** M2.1：资产注册表显式区分锁定正式媒体、开发代理与缺失正式资产；不得把代理描述为最终艺术。 */
import { hostedPlaytest } from "./DayOnePreview";
import { resolveRuntimeAssetUrl } from "./assets/formalAssetRuntime";
export type AssetStatus = "FORMAL" | "LOCKED_FORMAL" | "CANONICAL_BRAND" | "DEV_PROXY" | "MISSING_FORMAL" | "LEGACY" | "ARCHIVE";
export type AssetMode = "development" | "production" | "review";

type AssetRecord = { id: string; status: AssetStatus; developmentPath?: string; localReviewPath?: string; sha256?: string; required: boolean; label: string };

export const ASSET_MODE: AssetMode = import.meta.env.VITE_ASSET_MODE === "production" ? "production" : import.meta.env.VITE_ASSET_MODE === "review" ? "review" : "development";

export const ASSET_REGISTRY = {
  passportEmblem: { id: "world-heart-passport-emblem-v1", status: "CANONICAL_BRAND", developmentPath: "/assets/brand/world-heart-passport-emblem.svg", localReviewPath: "/assets/brand/world-heart-passport-emblem.svg", sha256: "a442f4434d6648226e3a2b2087ca085fad8f87c307cd5e53a094bc8cf59f4cff", required: true, label: "世界心动护照唯一矢量徽记" },
  legacyButlerBustPassportIcon: { id: "butler_bust_passport_icon_v2", status: "ARCHIVE", developmentPath: "/assets/ui/butler_bust_passport_icon_v2.png", localReviewPath: "/assets/ui/butler_bust_passport_icon_v2.png", sha256: "63e6e6c64c6d21f47e2ff99832ce8e4109eb615b712e1d431e2d382baf6b9672", required: false, label: "旧管家头像图标（非核心徽记）" },
  firstDepartureCover: { id: "first_departure_cover_v1", status: "LOCKED_FORMAL", developmentPath: "/assets/ui/first_departure_cover_v1.png", localReviewPath: "/assets/ui/first_departure_cover_v1.png", sha256: "64b2d36235eb6b5119da91d90773822d5e9fd3ca9bd2b44d02fc7bbb991333e2", required: true, label: "首次出发混合现实漫画封面" },
  harborPanorama: { id: "harbor_panorama_golden_hour_v1", status: "LOCKED_FORMAL", developmentPath: "/assets/environment/new_york_harbor_golden_hour_v1.png", localReviewPath: "/assets/environment/new_york_harbor_golden_hour_v1.png", sha256: "2a47731c75c56fe456ecf3f0fdc350bcd143d9f45698d1653298be10d3596fb5", required: true, label: "纽约港金色时刻全景" },
  midtownStreetPanorama: { id: "new_york_midtown_street_v1", status: "LOCKED_FORMAL", developmentPath: "/assets/environment/new_york_midtown_street_v1.png", localReviewPath: "/assets/environment/new_york_midtown_street_v1.png", sha256: "6921f07f9c77c0a05f89930781bc092cef678c096e02aa08306633d13ca03fb6", required: true, label: "纽约 Midtown 雨后霓虹街道全景" },
  travelStudyPanorama: { id: "travel_study_dusk_v1", status: "LOCKED_FORMAL", developmentPath: "/assets/environment/travel_study_dusk_v1.png", localReviewPath: "/assets/environment/travel_study_dusk_v1.png", sha256: "934f6fda831240eaea2b912b5c90cb864d9a4fbb87dc9efc8401f91d2a15ec4b", required: true, label: "旅行书房黄昏全景" },
  heartlineLobbyPanorama: { id: "heartline_hotel_lobby_v1", status: "LOCKED_FORMAL", developmentPath: "/assets/environment/heartline_hotel_lobby_v1.png", localReviewPath: "/assets/environment/heartline_hotel_lobby_v1.png", sha256: "2a21ee6cbdcc7e90e0b99a2bf341e9bba3df306b1f81545e9fc3905a23ecbe32", required: true, label: "Heartline 酒店大堂全景" },
  heartlineRoomPanorama: { id: "heartline_hotel_room_v1", status: "LOCKED_FORMAL", developmentPath: "/assets/environment/heartline_hotel_room_v1.png", localReviewPath: "/assets/environment/heartline_hotel_room_v1.png", sha256: "f9c13706e328c0d1acc10364e1d14444f9c4b71c30c62c834db7931a42925805", required: true, label: "Heartline 酒店房间全景" },
  billboards: { id: "times_square_billboards", status: "ARCHIVE", developmentPath: "/assets/environment/new_york_midtown_street_v1.png", localReviewPath: "/assets/environment/new_york_midtown_street_v1.png", required: false, label: "旧广告牌代理（已由Midtown全景取代）" },
  hotelMaterial: { id: "hotel_material", status: "ARCHIVE", developmentPath: "/assets/environment/heartline_hotel_lobby_v1.png", localReviewPath: "/assets/environment/heartline_hotel_lobby_v1.png", required: false, label: "旧酒店材质代理（已由酒店全景取代）" },
  visualTarget: { id: "times_square_visual_target", status: "ARCHIVE", developmentPath: "/manus-storage/whp_visual_target_times_square_de0b686d.png", localReviewPath: "/assets/environment/whp_visual_target_times_square.png", required: false, label: "Times Square视觉目标参考" },
  BUTLER_INTRO_FINAL: { id: "BUTLER_INTRO_FINAL", status: "LOCKED_FORMAL", developmentPath: "/assets/cinematics/butler_intro_final.mp4", localReviewPath: "/assets/cinematics/butler_intro_final.mp4", sha256: "f1b18c332abd9bd5b8cf6147e5958a956998a021b9022bc22e0f920105854c82", required: true, label: "管家引导 CG" },
  NEW_YORK_DAY1_ARRIVAL_FINAL: { id: "NEW_YORK_DAY1_ARRIVAL_FINAL", status: "LOCKED_FORMAL", developmentPath: "/assets/cinematics/new_york_day1_arrival_final.mp4", localReviewPath: "/assets/cinematics/new_york_day1_arrival_final.mp4", sha256: "b215d332ae3862f7a3ba7ca4efe12834201182a5d5264772787698cff255a9f9", required: true, label: "纽约 Day 1 抵达 CG" },
  playerModel: { id: "player_rig", status: "FORMAL", developmentPath: "/assets/3d/characters/player_rig.glb", localReviewPath: "/assets/3d/characters/player_rig.glb", sha256: "4c4068778c3871f1fb4f0fb2dd123ab14bdc1dafcc570b38ad078d1d4356e617", required: true, label: "正式玩家GLB" },
  davisModel: { id: "davis_rig", status: "FORMAL", developmentPath: "/assets/3d/characters/davis_rig.glb", localReviewPath: "/assets/3d/characters/davis_rig.glb", sha256: "2d1769c5cc4c3fda30d203eb2a0367ce2c84f21db9ae2915a4de26b726534f6f", required: true, label: "正式Davis GLB" },
  npcKit: { id: "MISSING_FORMAL_NPC_KIT", status: "MISSING_FORMAL", required: true, label: "正式NPC资产" },
  passportModel: { id: "MISSING_FORMAL_PASSPORT_MODEL", status: "MISSING_FORMAL", required: false, label: "正式护照模型" },
  globeModel: { id: "MISSING_FORMAL_GLOBE_MODEL", status: "MISSING_FORMAL", required: false, label: "正式地球仪模型" },
} as const satisfies Record<string, AssetRecord>;

const resolve = (asset: AssetRecord): string => {
  const path = ASSET_MODE === "review" && asset.localReviewPath ? asset.localReviewPath : asset.developmentPath || "";
  return ["CANONICAL_BRAND", "LOCKED_FORMAL", "FORMAL"].includes(asset.status) ? resolveRuntimeAssetUrl(path) : path;
};
const cinematic = (asset: AssetRecord) => ({ url: resolve(asset), sha256: asset.sha256 || "", label: asset.label, status: asset.status, required: asset.required });

// Only local, explicitly opted-in previews may use unapproved illustrations.
const previewArt = (asset: AssetRecord, name: string) =>
  import.meta.env.DEV && ASSET_MODE === "development" && import.meta.env.VITE_NYC_ART_PREVIEW === "1"
    ? `/assets/dev-candidates/nyc-art/${name}.jpg`
    : resolve(asset);

export const ASSETS = {
  mark: resolve(ASSET_REGISTRY.passportEmblem),
  firstDepartureCover: hostedPlaytest()
    ? import.meta.env.VITE_WHP_LOCAL_NO_COVER === "1" && import.meta.env.VITE_WHP_LOCAL_PREVIEW === "1"
      ? "data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20viewBox=%270%200%201600%20900%27%3E%3Cpath%20fill=%27%23172738%27%20d=%27M0%200h1600v900H0z%27/%3E%3C/svg%3E"
      : "./first_departure_cover_v1.png"
    : previewArt(ASSET_REGISTRY.firstDepartureCover, "departure"),
  harborPanorama: previewArt(ASSET_REGISTRY.harborPanorama, "harbor"),
  midtownStreetPanorama: previewArt(ASSET_REGISTRY.midtownStreetPanorama, "midtown"),
  travelStudyPanorama: previewArt(ASSET_REGISTRY.travelStudyPanorama, "study"),
  heartlineLobbyPanorama: resolve(ASSET_REGISTRY.heartlineLobbyPanorama),
  heartlineRoomPanorama: resolve(ASSET_REGISTRY.heartlineRoomPanorama),
  billboards: resolve(ASSET_REGISTRY.billboards),
  hotelMaterial: resolve(ASSET_REGISTRY.hotelMaterial),
  visualTarget: resolve(ASSET_REGISTRY.visualTarget),
  cinematics: {
    BUTLER_INTRO_FINAL: cinematic(ASSET_REGISTRY.BUTLER_INTRO_FINAL),
    NEW_YORK_DAY1_ARRIVAL_FINAL: cinematic(ASSET_REGISTRY.NEW_YORK_DAY1_ARRIVAL_FINAL),
  },
} as const;

export const missingFormalAssets = (): AssetRecord[] => Object.values(ASSET_REGISTRY).filter((asset) => asset.status === "MISSING_FORMAL");
export const productionReadinessIssues = (): string[] => ASSET_MODE === "production" ? missingFormalAssets().filter((asset) => asset.required).map((asset) => asset.id) : [];
export type CinematicId = keyof typeof ASSETS.cinematics;
