// Label for the model assets in public/model/. Bump it whenever those files are
// replaced by a retraining cycle. See docs/versions/AI_MODEL_VERSIONING.md.
// Reuse saved diagnoses only for this exact adopted model.
export const modelVersion = "v6.0.0";

// Seven mango conditions and one rejection class, in the export's output order.
// CLASSES[i] must name the class the model scores at
// output position i, so reordering this array would mislabel every prediction.
export const CLASSES = [
  "Anthracnose",
  "Bacterial Black Spot",
  "Bacterial Canker",
  "Healthy Fruit",
  "Healthy Leaf",
  "Mango Scab",
  "Sooty Mold",
  "Unknown",
];

// Both Unknown and low-confidence mango predictions use the existing saved
// result label so neither is treated as a disease or gets treatment advice.
export const UNCERTAIN_LABEL = "Uncertain / Unrecognized";
