/** Stable investigation IDs for the NYC campaign, independent of Day 1 and V4 roster saves. */
export const NYC_PREVIEW_POINTS = {
  2: ["studio_editing_desk", "studio_schedule", "studio_release_folder"],
  3: ["screening_projection", "screening_notes", "screening_consent_file"],
} as const;

export function isNYCPreviewDay(day: number): boolean {
  return Number.isInteger(day) && day >= 2 && day <= 30;
}

export function nycPreviewPoints(day: number): readonly string[] {
  if (day === 2 || day === 3) return NYC_PREVIEW_POINTS[day];
  return isNYCPreviewDay(day) ? [`nyc_${day}_1`, `nyc_${day}_2`, `nyc_${day}_3`] : [];
}

export function validNYCPreviewPoint(day: number, id: string): boolean {
  return nycPreviewPoints(day).includes(id);
}
