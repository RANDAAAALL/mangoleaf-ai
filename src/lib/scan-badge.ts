import { UNCERTAIN_LABEL } from "./constants";
import { v6ConfidenceThreshold } from "./model-policy";
import type { ScanListRecord } from "./scan-photo";
import { translations, type Language } from "./translations";

// V6 accepts every winning mango class at or above its cutoff. Only Unknown
// can produce a rejected report in that range. Keep this tied to the saved
// version because older models used different rejection rules.
export function scanBadge(
  scan: Pick<ScanListRecord, "model_version" | "disease_name" | "confidence">,
  language: Language,
) {
  const highConfidenceUnknown =
    (scan.model_version === "v6.0.0" ||
      scan.model_version === "v6.0.0-experiment") &&
    scan.disease_name === UNCERTAIN_LABEL &&
    scan.confidence >= v6ConfidenceThreshold;

  return {
    label: highConfidenceUnknown
      ? translations[language].notMangoClassLabel
      : scan.disease_name,
    showConfidence: !highConfidenceUnknown,
  };
}
