import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  CLASSES,
  modelVersion,
  UNCERTAIN_LABEL,
} from "../src/lib/constants.ts";
import {
  confidenceThreshold,
  diagnosisLabel,
  matchesModelPolicy,
  validateProbabilities,
} from "../src/lib/model-policy.ts";

import { scanBadge } from "../src/lib/scan-badge.ts";

const archive = "docs/model-training/non-experiment/v6.0.0/artifacts/";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const sha = (file) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");
const policy = read(archive + "evaluation/policy.json");
const config = read("public/model/model_config.json");

test("only V6 Unknown at or above 85% replaces the label and hides the percentage", () => {
  const rejected = {
    model_version: modelVersion,
    disease_name: UNCERTAIN_LABEL,
  };
  for (const version of [modelVersion, "v6.0.0-experiment"]) {
    for (const confidence of [0.85, 0.9999, 1]) {
      expect(
        scanBadge({ ...rejected, model_version: version, confidence }, "en"),
      ).toEqual({
        label: "Not A Mango Class",
        showConfidence: false,
      });
    }
  }
  for (const report of [
    { ...rejected, confidence: 0.8499999 },
    { ...rejected, model_version: "v5.1.0", confidence: 1 },
    { disease_name: UNCERTAIN_LABEL, confidence: 1 },
    { ...rejected, disease_name: "Healthy Leaf", confidence: 0.85 },
  ]) {
    expect(scanBadge(report, "en")).toEqual({
      label: report.disease_name,
      showConfidence: true,
    });
  }
});

test("adopted model matches the completed V6 export, class order and decision policy", () => {
  const receipt = read(archive + "training/complete.json");
  expect(modelVersion).toBe("v6.0.0");
  expect(config.localTestOnly).toBe(false);
  const adoption = read(archive + "review/adoption.json");
  expect(adoption.version).toBe(modelVersion);
  expect(sha("public/model/model_config.json")).toBe(
    adoption.runtimeSha256["model_config.json"],
  );
  expect(config.sourceExperiment).toBe(adoption.sourceVersion);
  expect(matchesModelPolicy(config)).toBe(true);
  expect(config.classes).toEqual(policy.classes);
  expect(config.alwaysRejectClass).toBe(policy.alwaysRejectClass);
  expect(confidenceThreshold).toBe(policy.threshold);
  expect(config.temperatureFoldedIntoWeights).toBe(true);
  expect(config.trainingCompleteSha256).toBe(
    sha(archive + "training/complete.json"),
  );
  expect(config.evaluationCompleteSha256).toBe(
    sha(archive + "evaluation/complete.json"),
  );
  expect(config.originalExportConfigSha256).toBe(
    receipt.artifacts["tfjs/model_config.json"],
  );
  const graph = read("public/model/model.json");
  expect(graph.signature.outputs.output_0.tensorShape.dim.at(-1).size).toBe(
    "8",
  );
  for (const file of [
    "model.json",
    ...graph.weightsManifest.flatMap((group) => group.paths),
  ]) {
    expect(sha("public/model/" + file)).toBe(receipt.artifacts["tfjs/" + file]);
  }
});

test("V6 accepts 85% exactly, rejects Unknown first and refuses invalid scores", () => {
  expect(diagnosisLabel("Mango Scab", 0.85)).toBe("Mango Scab");
  expect(diagnosisLabel("Mango Scab", 0.849999)).toBe(UNCERTAIN_LABEL);
  expect(diagnosisLabel("Unknown", 1)).toBe(UNCERTAIN_LABEL);
  expect(
    matchesModelPolicy({
      ...config,
      thresholds: { ...config.thresholds, confidenceThreshold: 0.7 },
    }),
  ).toBe(false);
  for (const invalid of [NaN, Infinity, -0.1, 1.1, 0]) {
    expect(() =>
      validateProbabilities([invalid, 0, 0, 0, 0, 0, 0, 0]),
    ).toThrow();
  }
});

test("Android builds using the seven-output baseline retain its policy and localized guidance", () => {
  // Run separately so the simulated baseline cannot affect other tests.
  const result = Bun.spawnSync([
    process.execPath,
    "--eval",
    String.raw`
    import { mock } from "bun:test";
    import assert from "node:assert/strict";
    const classes = ["Anthracnose","Bacterial Black Spot","Bacterial Canker","Healthy Fruit","Healthy Leaf","Mango Scab","Sooty Mold"];
    mock.module("./src/lib/constants.ts", () => ({
      CLASSES: classes, UNCERTAIN_LABEL: "Uncertain / Unrecognized", modelVersion: "v5.1.0",
    }));
    const policy = await import("./src/lib/model-policy.ts");
    const { translations } = await import("./src/lib/translations.ts");
    assert.equal(policy.confidenceThreshold, 0.70);
    assert.equal(policy.diagnosisLabel(classes[0], 0.75), classes[0]);
    assert.equal(policy.matchesModelPolicy({
      modelVersion: "model-v5.1.0", classes: classes.map(name => name.toLowerCase().replaceAll(" ","_")),
      thresholds: {confidenceThreshold: 0.7, marginThreshold:null, entropyThreshold:null},
    }), true);
    for (const language of ["en", "bis"]) {
      assert.match(translations[language].termsConfidenceText, /70%/);
      assert.doesNotMatch(translations[language].diagnosticScope, /85%/);
      const t = translations[language];
      for (const text of [t.aboutResultsIntro, t.aboutRecognizedDesc, t.aboutUncertainDesc]) {
        assert.match(text, /70%/);
        assert.doesNotMatch(text, /85%|Unknown/);
      }
      assert.equal(t.aboutUnknownDesc, null);
    }
  `,
  ]);
  expect(result.exitCode, result.stderr.toString()).toBe(0);
});

test("replay every recorded Keras decision through the app rule", () => {
  // This checks score interpretation. A model execution test is separate.
  for (const [group, count] of [
    ["mango", 408],
    ["unknown", 434],
    ["benchmark", 995],
  ]) {
    const rows = read(archive + "evaluation/" + group + "_predictions.json");
    expect(rows).toHaveLength(count);
    for (const { probabilities, rawPredictedClass, decision } of rows) {
      validateProbabilities(probabilities);
      const best = Math.max(...probabilities);
      const index = probabilities.indexOf(best);
      expect(config.classes[index]).toBe(rawPredictedClass);
      expect(diagnosisLabel(CLASSES[index], best)).toBe(
        decision === "accepted" ? CLASSES[index] : UNCERTAIN_LABEL,
      );
    }
  }
});
