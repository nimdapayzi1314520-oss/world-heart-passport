/** R3：Davis首遇保留获准开场句，但只在玩家体验广场后通过情境互动开始。 */
export const DAVIS_TRIGGER_ID = "davis_day1_first_encounter_trigger";
export const DAVIS_CANONICAL_OPENING = "Sorry——你刚刚走进我的镜头了。";

export const hasExperiencedTimesSquare = (input: { elapsedSeconds: number; distanceFromSpawn: number }): boolean =>
  input.elapsedSeconds >= 4.5 || input.distanceFromSpawn >= 3.2;

export const shouldOfferDavisFirstEncounter = (input: { stage: string; isInsideTrigger: boolean; metDavis: boolean; experiencedTimesSquare: boolean }): boolean =>
  input.stage === "times_square" && input.isInsideTrigger && input.experiencedTimesSquare && !input.metDavis;
