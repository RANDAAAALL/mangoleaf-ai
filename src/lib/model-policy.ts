import { CLASSES, modelVersion, UNCERTAIN_LABEL } from "./constants";

// The staged class list selects the matching policy, including V5.1.0 rollback builds.
export const UNKNOWN_CLASS = "Unknown";
export const hasUnknownClass = CLASSES.includes(UNKNOWN_CLASS);
export const v6ConfidenceThreshold = 0.85;
export const confidenceThreshold = hasUnknownClass
  ? v6ConfidenceThreshold
  : 0.7;

// A mismatched graph or a broken GPU read cannot produce a valid diagnosis.
export function validateProbabilities(scores: ArrayLike<number>) {
  if (scores.length !== CLASSES.length) {
    throw new Error("Model output count does not match the class list.");
  }
  let sum = 0;
  for (let i = 0; i < scores.length; i++) {
    const score = scores[i];
    if (!Number.isFinite(score) || score < 0 || score > 1) {
      throw new Error("Invalid model probability.");
    }
    sum += score;
  }
  // Allow small rounding differences from WebGL half-precision textures.
  if (Math.abs(sum - 1) > 0.02) {
    throw new Error("Invalid model probability total.");
  }
}

export function matchesModelPolicy(
  config: {
    modelVersion?: string;
    classes?: string[];
    alwaysRejectClass?: string;
    thresholds?: {
      confidenceThreshold?: number;
      marginThreshold?: number | null;
      entropyThreshold?: number | null;
    };
  } | null,
) {
  const names = config?.classes;
  return (
    config?.modelVersion === `model-${modelVersion}` &&
    Array.isArray(names) &&
    names.length === CLASSES.length &&
    CLASSES.every(
      (name, i) => name.toLowerCase().replaceAll(" ", "_") === names[i],
    ) &&
    config.alwaysRejectClass === (hasUnknownClass ? "unknown" : undefined) &&
    config.thresholds?.confidenceThreshold === confidenceThreshold &&
    config.thresholds.marginThreshold === null &&
    config.thresholds.entropyThreshold === null
  );
}

// Reject Unknown first. Only the unrounded score of a winning mango class
// can qualify for a diagnosis. Never promote the runner-up.
export function diagnosisLabel(winner: string, score: number) {
  return winner !== UNKNOWN_CLASS && score >= confidenceThreshold
    ? winner
    : UNCERTAIN_LABEL;
}
