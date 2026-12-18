/** R2：头像描述符是稳定的数据合同，并由同一个外观控制器应用到预览、正式玩家和代理玩家。 */
export type AvatarGender = "male" | "female";

export interface AvatarDescriptor {
  gender: AvatarGender;
  faceId: string;
  skinTone: "light" | "medium" | "deep";
  eyeShape: "almond" | "round" | "soft";
  hairId: string;
  hairColor: "black" | "brown" | "dark_ash" | "blonde";
  outfitId: "travel_denim" | "smart_casual" | "street_layer";
  shoeId: "travel_boot" | "smart_loafer" | "street_sneaker";
  accessories: string[];
  rendererVersion: "dev-proxy-r2";
}

export const AVATAR_OPTIONS = {
  maleFaces: ["male_face_a", "male_face_b"],
  femaleFaces: ["female_face_a", "female_face_b"],
  skinTones: ["light", "medium", "deep"],
  eyeShapes: ["almond", "round", "soft"],
  maleHairIds: ["short_clean", "side_part"],
  femaleHairIds: ["soft_bob", "tied_back"],
  hairIds: ["short_clean", "side_part", "soft_bob", "tied_back"],
  hairColors: ["black", "brown", "dark_ash", "blonde"],
  outfits: ["travel_denim", "smart_casual", "street_layer"],
  shoes: ["travel_boot", "smart_loafer", "street_sneaker"],
} as const;

/** R3 candidates are authored as gender-specific silhouettes, not interchangeable runtime shells. */
export const avatarHairOptions = (gender: AvatarGender): readonly string[] =>
  gender === "female" ? AVATAR_OPTIONS.femaleHairIds : AVATAR_OPTIONS.maleHairIds;

export const defaultAvatar = (gender: AvatarGender = "male"): AvatarDescriptor => ({
  gender,
  faceId: gender === "female" ? "female_face_a" : "male_face_a",
  skinTone: "light",
  eyeShape: "almond",
  hairId: gender === "female" ? "soft_bob" : "short_clean",
  hairColor: "black",
  outfitId: "travel_denim",
  shoeId: "travel_boot",
  accessories: [],
  rendererVersion: "dev-proxy-r2",
});

const includes = <T extends readonly string[]>(values: T, value: unknown): value is T[number] => typeof value === "string" && values.includes(value);

export const normalizeAvatar = (value: unknown): AvatarDescriptor => {
  const input = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const gender: AvatarGender = input.gender === "female" ? "female" : "male";
  const fallback = defaultAvatar(gender);
  const legacyFace = input.faceId === "face_female_01" ? "female_face_a" : input.faceId === "face_male_01" ? "male_face_a" : input.faceId;
  const faces = gender === "female" ? AVATAR_OPTIONS.femaleFaces : AVATAR_OPTIONS.maleFaces;
  const legacyTone = input.skinTone === "light_medium" ? "light" : input.skinTone;
  const legacyHair = input.hairstyle ?? input.hairId;
  const hairOptions = avatarHairOptions(gender);
  return {
    gender,
    faceId: includes(faces, legacyFace) ? legacyFace : fallback.faceId,
    skinTone: includes(AVATAR_OPTIONS.skinTones, legacyTone) ? legacyTone : fallback.skinTone,
    eyeShape: includes(AVATAR_OPTIONS.eyeShapes, input.eyeShape) ? input.eyeShape : fallback.eyeShape,
    hairId: includes(hairOptions, legacyHair) ? legacyHair : fallback.hairId,
    hairColor: includes(AVATAR_OPTIONS.hairColors, input.hairColor) ? input.hairColor : fallback.hairColor,
    outfitId: includes(AVATAR_OPTIONS.outfits, input.outfitId) ? input.outfitId : fallback.outfitId,
    shoeId: includes(AVATAR_OPTIONS.shoes, input.shoeId) ? input.shoeId : fallback.shoeId,
    accessories: Array.isArray(input.accessories) ? input.accessories.filter((item): item is string => typeof item === "string").slice(0, 8) : [],
    rendererVersion: "dev-proxy-r2",
  };
};
