import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import type { Light } from "@babylonjs/core/Lights/light";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { GameStage } from "./GameState";

export type StageLightingProfile = {
  preset: string;
  clearColor: string;
  fogColor: string;
  fogDensity: number;
  ambient: { intensity: number; diffuse: string; ground: string; direction: [number, number, number] };
  key: { intensity: number; diffuse: string; direction: [number, number, number]; position: [number, number, number] };
};

const NEUTRAL: StageLightingProfile = {
  preset: "journey_neutral",
  clearColor: "#071019",
  fogColor: "#0B1924",
  fogDensity: .012,
  ambient: { intensity: .82, diffuse: "#C1D0D6", ground: "#19242D", direction: [.1, 1, .2] },
  key: { intensity: 1.05, diffuse: "#E7C494", direction: [-.35, -1, .42], position: [15, 24, -12] },
};

export const STAGE_LIGHTING_PROFILES: Record<GameStage, StageLightingProfile> = {
  start: NEUTRAL,
  travel_departure: { ...NEUTRAL, preset: "departure_golden_sky", ambient: { ...NEUTRAL.ambient, intensity: .95 }, key: { ...NEUTRAL.key, intensity: 1.3 } },
  creator: { ...NEUTRAL, preset: "creator_gallery", fogDensity: .006 },
  butler_cg: { ...NEUTRAL, preset: "butler_cinematic_hold" },
  arrival_cg: { ...NEUTRAL, preset: "arrival_cinematic_hold" },
  study: {
    preset: "study_warm", clearColor: "#15100D", fogColor: "#211711", fogDensity: .008,
    ambient: { intensity: 1.05, diffuse: "#E4C79F", ground: "#3A2922", direction: [.1, 1, -.1] },
    key: { intensity: 1.35, diffuse: "#F1B96F", direction: [-.3, -1, .25], position: [6, 8, -5] },
  },
  harbor: {
    preset: "harbor_golden_hour", clearColor: "#6E91A2", fogColor: "#A9B4AF", fogDensity: .006,
    ambient: { intensity: 1.22, diffuse: "#E4EEF0", ground: "#52666B", direction: [.15, 1, -.25] },
    key: { intensity: 1.65, diffuse: "#FFD09A", direction: [-.42, -1, .28], position: [18, 26, -16] },
  },
  times_square: {
    preset: "times_square_evening", clearColor: "#07101F", fogColor: "#10203B", fogDensity: .011,
    ambient: { intensity: .84, diffuse: "#8EB9D8", ground: "#182139", direction: [.12, 1, .05] },
    key: { intensity: 1.35, diffuse: "#E6C3FF", direction: [.36, -1, -.24], position: [-10, 18, 8] },
  },
  hotel_lobby: {
    preset: "hotel_lobby_evening", clearColor: "#171211", fogColor: "#2C211D", fogDensity: .004,
    ambient: { intensity: 1.18, diffuse: "#F0D5B0", ground: "#49372D", direction: [.05, 1, -.1] },
    key: { intensity: 1.55, diffuse: "#F8BD75", direction: [-.28, -1, .18], position: [7, 10, -5] },
  },
  hotel_room: {
    preset: "hotel_room_night", clearColor: "#08101F", fogColor: "#101B2A", fogDensity: .002,
    ambient: { intensity: 1.08, diffuse: "#E7C9A4", ground: "#21374E", direction: [-.1, 1, -.2] },
    key: { intensity: 1.42, diffuse: "#A9D4ED", direction: [.42, -1, .32], position: [-5, 7, -6] },
  },
  complete: { ...NEUTRAL, preset: "day1_complete_warm", ambient: { ...NEUTRAL.ambient, intensity: 1.05 }, key: { ...NEUTRAL.key, intensity: 1.45 } },
};

/** Two-light, disposable stage lighting; no scene keeps lights from the prior level. */
export class StageLightingController {
  private activeLights: Light[] = [];
  currentPreset = "none";

  constructor(private readonly scene: Scene) {
    this.apply("start");
  }

  get activeLightCount(): number { return this.activeLights.length; }

  apply(stage: GameStage): void {
    this.releaseActiveLights();
    const profile = STAGE_LIGHTING_PROFILES[stage];
    this.scene.clearColor = Color4.FromHexString(profile.clearColor);
    this.scene.fogColor = Color3.FromHexString(profile.fogColor);
    this.scene.fogDensity = profile.fogDensity;
    const ambient = new HemisphericLight(`stage_light_${profile.preset}_ambient`, Vector3.FromArray(profile.ambient.direction), this.scene);
    ambient.intensity = profile.ambient.intensity;
    ambient.diffuse = Color3.FromHexString(profile.ambient.diffuse);
    ambient.groundColor = Color3.FromHexString(profile.ambient.ground);
    const key = new DirectionalLight(`stage_light_${profile.preset}_key`, Vector3.FromArray(profile.key.direction), this.scene);
    key.position = Vector3.FromArray(profile.key.position);
    key.intensity = profile.key.intensity;
    key.diffuse = Color3.FromHexString(profile.key.diffuse);
    this.activeLights = [ambient, key];
    this.currentPreset = profile.preset;
    this.scene.metadata = { ...(this.scene.metadata || {}), stageLighting: { stage, preset: profile.preset, activeLightCount: this.activeLights.length, disposable: true } };
  }

  dispose(): void {
    this.releaseActiveLights();
    this.currentPreset = "disposed";
  }

  private releaseActiveLights(): void {
    this.activeLights.forEach((light) => light.dispose());
    this.activeLights = [];
  }
}
