// Run with the original private validation.f32 from this training attempt.
// Intercept every browser request in memory. No server or app route exposes pixels.
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const input = process.argv[2];
if (!input) throw new Error("Supply the private path to parity/validation.f32");
const training =
  "docs/model-training/non-experiment/v6.0.0/artifacts/training/";
const config = JSON.parse(readFileSync("public/model/model_config.json"));
const receipt = readFileSync(training + "complete.json");
const { artifacts } = JSON.parse(receipt);
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
assert.equal(digest(receipt), config.trainingCompleteSha256);

function checked(file, recorded) {
  const bytes = readFileSync(file);
  assert.equal(
    digest(bytes),
    artifacts[recorded],
    "Input digest differs for " + recorded,
  );
  return bytes;
}

const expected = JSON.parse(
  checked(training + "parity/expected.json", "parity/expected.json"),
);
assert.deepEqual(expected.classes, config.classes);
assert.deepEqual(expected.shape, [8, 224, 224, 3]);
const fixture = checked(input, "parity/validation.f32");
assert.equal(fixture.length, 8 * 224 * 224 * 3 * 4);
const origin = "https://mangoleaf.invalid";
const localFiles = new Map([
  [
    "/",
    [
      "text/html",
      Buffer.from("<!doctype html><title>Local model check</title>"),
    ],
  ],
  [
    "/tf.js",
    [
      "text/javascript",
      readFileSync("node_modules/@tensorflow/tfjs/dist/tf.min.js"),
    ],
  ],
  ["/input", ["application/octet-stream", fixture]],
]);
for (const name of Object.keys(artifacts).filter((name) =>
  name.startsWith("tfjs/"),
)) {
  const path = "/model/" + name.slice("tfjs/".length);
  if (path.endsWith("model_config.json")) continue;
  localFiles.set(path, [
    path.endsWith(".json") ? "application/json" : "application/octet-stream",
    checked("public" + path, name),
  ]);
}

const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    const item = url.origin === origin && localFiles.get(url.pathname);
    if (!item) return route.abort();
    return route.fulfill({ contentType: item[0], body: item[1] });
  });
  await page.goto(origin);
  await page.addScriptTag({ url: origin + "/tf.js" });
  const output = await page.evaluate(async () => {
    const tf = window.tf;
    tf.env().set("WEBGL_FORCE_F16_TEXTURES", true);
    await tf.ready();
    const model = await tf.loadGraphModel("/model/model.json");
    const data = new Float32Array(await (await fetch("/input")).arrayBuffer());
    const size = 224 * 224 * 3;
    const rows = [];
    try {
      // Use the app's batch size of one. The fixture already contains resized RGB pixels.
      for (let offset = 0; offset < data.length; offset += size) {
        const scores = tf.tidy(() =>
          model.predict(
            tf.tensor4d(data.subarray(offset, offset + size), [1, 224, 224, 3]),
          ),
        );
        try {
          rows.push(Array.from(await scores.data()));
        } finally {
          scores.dispose();
        }
      }
    } finally {
      model.dispose();
    }
    return {
      tfjs: tf.version.tfjs,
      backend: tf.getBackend(),
      float32Enabled:
        tf.getBackend() === "webgl" &&
        tf.env().getBool("WEBGL_RENDER_FLOAT32_ENABLED"),
      rows,
    };
  });
  const { rows, ...runtime } = output;
  const decision = (scores) => {
    const score = Math.max(...scores);
    const winner = config.classes[scores.indexOf(score)];
    return [
      winner,
      winner === config.alwaysRejectClass
        ? "unknown"
        : score >= config.thresholds.confidenceThreshold
          ? "accepted"
          : "low_confidence",
    ];
  };
  assert.equal(rows.length, expected.probabilities.length);
  const examples = rows.map((scores, i) => {
    const reference = expected.probabilities[i];
    assert.equal(scores.length, config.classes.length);
    assert.ok(scores.every((p) => Number.isFinite(p) && p >= 0 && p <= 1));
    assert.ok(Math.abs(scores.reduce((sum, p) => sum + p, 0) - 1) < 0.02);
    return {
      index: i,
      keras: decision(reference),
      browser: decision(scores),
      maxAbsoluteDifference: Math.max(
        ...scores.map((p, j) => Math.abs(p - reference[j])),
      ),
    };
  });
  console.log(
    JSON.stringify(
      {
        chromium: browser.version(),
        ...runtime,
        fixtureSha256: digest(fixture),
        graphSha256: artifacts["tfjs/model.json"],
        maxAbsoluteDifference: Math.max(
          ...examples.map((row) => row.maxAbsoluteDifference),
        ),
        examples,
      },
      null,
      2,
    ),
  );
  assert.equal(runtime.backend, "webgl");
  for (const row of examples) assert.deepEqual(row.browser, row.keras);
} finally {
  await browser.close();
}
