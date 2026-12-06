// All ranking weights in one place. Weights are relative and sum to 1.0.
// Each feature is normalised to [0,1] before weighting (see src/lib/scoring.ts).
export const SCORING_WEIGHTS = {
  skillOverlap: 0.2,
  sectorInterestOverlap: 0.2,
  educationOverlap: 0.15,
  industryAdjacency: 0.15,
  stageRoleFit: 0.15,
  embeddingSimilarity: 0.15,
} as const;

export const STATUS_ORDER = [
  "Not contacted",
  "Drafted",
  "Test sent",
  "Sent",
  "Replied",
  "Meeting",
  "Closed",
] as const;
export type OutreachStatus = (typeof STATUS_ORDER)[number];
