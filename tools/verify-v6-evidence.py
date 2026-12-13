"""Verify the V6 trial archive and recalculate its metrics offline, without loading a model."""

import argparse
import csv
import hashlib
import json
import math
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TRIAL = ROOT / "docs/model-training/non-experiment/v6.0.0"
TRAIN = TRIAL / "artifacts/training"
EVAL = TRIAL / "artifacts/evaluation"
REF = ROOT / "notebooks/non-experiment/v6.0.0/reference-inputs"


def read(path):
    return json.loads(path.read_bytes())


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def canonical(value):
    # Only the notebook's structured identities use canonical JSON.
    data = json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(data.encode()).hexdigest()


def check(ok, label):
    if not ok:
        raise ValueError("Evidence mismatch: " + str(label))


def verify_adoption():
    review = TRIAL / "artifacts/review"
    adoption = read(review / "adoption.json")
    moves = {row["source"]: row for row in adoption["relocations"]}
    for source, directory in (
        ("notebooks/experiment/v6.0.0", REF.parent),
        ("docs/model-training/experiment/v6.0.0", TRIAL),
    ):
        move = moves[source]
        check(move["archive"] == directory.relative_to(ROOT).as_posix(), source)
        for relative, digest in move["sha256"].items():
            path = (directory / relative).resolve()
            check(path.is_relative_to(directory) and sha(path) == digest, relative)

    # Only identity and adoption metadata may differ from the reviewed runtime.
    old = read(review / "scan_badge_debug_20261214.json")["modelFiles"]
    previous = review / "experiment_runtime_config.json"
    check(sha(previous) == adoption["previousConfigSha256"] == old["model_config.json"],
          "previous runtime config")
    config = read(previous)
    config["sourceExperiment"] = config.pop("experiment")
    config.update(modelVersion="model-v6.0.0", experimentVersion="v6.0.0",
                  localTestOnly=False, status="adopted in repository")
    runtime = ROOT / "public/model"
    check(config == read(runtime / "model_config.json"), "adoption metadata")
    check(adoption["runtimeSha256"].keys() == old.keys(), "model files")
    for name, digest in adoption["runtimeSha256"].items():
        check(sha(runtime / name) == digest, name)
        if name != "model_config.json":
            check(old[name] == digest, name)
    print("Verified adopted model, unchanged weights and relocated evidence.")

def verify_copies(source):
    audit = read(TRIAL / "artifacts/review/evidence_copy_manifest.json")
    files = {row["source"]: row for row in audit["files"]}
    copies = [row["archive"] for row in files.values() if row["archive"]]
    check(
        len(files) == len(audit["files"]) == 141 and len(set(copies)) == len(copies) == 99,
        "inventory",
    )
    check(
        Counter(Path(path).parent.name for path in copies if path.startswith("figures/"))
        == {"training": 5, "evaluation": 10, "manuscript": 10},
        "figure sets",
    )
    for row in files.values():
        # The full run also contains private images and models omitted from Git.
        for base, relative in [(TRIAL, row["archive"]), (source, row["source"])]:
            if base and relative:
                path = (base / relative).resolve()
                check(path.is_relative_to(base.resolve()), relative)
                check(
                    path.stat().st_size == row["bytes"] and sha(path) == row["sha256"], relative
                )
    for suffix in ("Training_v6_0_0_Post_Training", "Evaluate_v6_0_0_Results"):
        notebook = REF.parent / f"MangoLeaf_AI_{suffix}.ipynb"
        # The original copy manifest predates repository adoption.
        name = "notebooks/experiment/v6.0.0/" + notebook.name
        check(sha(notebook) == audit["notebookSha256"][name], name)
        outputs = "\n".join(
            "".join(output.get("text", []))
            for cell in read(notebook)["cells"]
            for output in cell.get("outputs", [])
            if output["output_type"] == "stream"
        )
        training = name.endswith("_Post_Training.ipynb")
        run = audit["trainingRoot" if training else "evaluationRoot"]
        path = (TRAIN if training else EVAL) / "complete.json"
        check(run in outputs and sha(path) in outputs, name)
        receipt = read(path)
        if training:
            check(run + "/" + receipt["attempt"] == audit["attempt"], "training attempt")
        else:
            check(audit["manuscriptRoot"] in outputs, "manuscript folder")
        for key, expected in receipt["artifacts"].items():
            original = (audit["attempt"] if training else run) + "/" + key
            check(files[original]["sha256"] == expected, original)
    print(
        "Verified 99 copies and both notebook receipts."
        + (" Checked 141 source files." if source else "")
    )
    return files, audit["trainingRoot"]


def verify_training(files, run):
    receipt = read(TRAIN / "complete.json")
    plan = read(TRAIN / "plan.json")
    manifest = read(TRAIN / "input_manifest.json")
    check(canonical(plan) == receipt["plan"], "training plan")
    check(canonical(manifest) == plan["manifest"], "input manifest")
    check(sha(REF / "identities.json") == plan["reference"], "reference identities")
    history = read(TRAIN / "history.json")
    check(len(history) == 15, "epoch count")
    for i, row in enumerate(history, 1):
        check(row == read(TRAIN / f"checkpoints/epoch-{i:02}.json"), i)
        check(
            row["previous"] == canonical(history[: i - 1]) and row["plan"] == receipt["plan"], i
        )
        check(row["sha256"] == files[run + "/checkpoints/" + row["file"]]["sha256"], i)
    best = min(history, key=lambda row: row["val_loss"])
    check(
        best == read(TRAIN / "selection.json")["selected"]
        and best["epoch"] == receipt["selectedEpoch"] == 14,
        "checkpoint",
    )
    review = read(TRAIN / "review/index.json")
    check(canonical(review) == manifest["review"]["token"], "candidate review")
    check(manifest["review"] == read(TRAIN / "review/decisions.json"), "review exclusions")
    rows = manifest["images"]
    images = {row["sha256"]: row for row in rows}
    check(
        len(images) == len(rows) == len({r["decodedRgbSha256"] for r in rows}) == 6609,
        "unique images",
    )
    identities = read(REF / "identities.json")
    check(identities["classes"] == plan["classes"], "reference classes")
    for ref in identities["images"]:
        row = images[ref["sha256"]]
        check(
            all(
                row[k] == ref[k]
                for k in ("pool", "decodedRgbSha256", "label", "bytes", "sourceRelativePath")
            ),
            "fixed identity",
        )
        check(ref["subset"] in ("unsplit", row["subset"]), "fixed split")
    candidates = {
        r["reviewNumber"]: r["sha256"]
        for r in review["photos"]
        if str(r["reviewNumber"]) not in manifest["review"]["excluded"]
    }
    check(
        len(candidates) == 383
        and candidates == {r["reviewNumber"]: r["sha256"] for r in rows if r["pool"] == "v2"},
        "retained V2 candidates",
    )
    groups = {}
    for row in rows:
        check(
            groups.setdefault(row["groupId"], row["subset"]) == row["subset"],
            "group crosses splits",
        )
        check(
            (row["pool"] == "reporting_ood") == (row["subset"] == "benchmark"),
            "benchmark assignment",
        )
    check(
        Counter(r["subset"] for r in rows)
        == {"train": 3930, "val": 842, "test": 842, "benchmark": 995},
        "partition sizes",
    )
    counts = Counter(r["label"] for r in rows if r["subset"] == "train")
    weights = read(TRAIN / "class_weights.json")
    check(
        weights == {label: sum(counts.values()) / (8 * n) for label, n in counts.items()},
        "class weights",
    )
    check(plan["classes"] == read(TRAIN / "tfjs/model_config.json")["classes"], "class order")
    return images, plan


def decision(row, threshold):
    if row["rawPredictedClass"] == "unknown":
        return "unknown"
    return "accepted" if row["confidence"] >= threshold else "low_confidence"


def summarize(rows, threshold, mango):
    counts = Counter(decision(row, threshold) for row in rows)
    mistakes = Counter(
        row["rawPredictedClass"]
        for row in rows
        if decision(row, threshold) == "accepted"
        and row["rawPredictedClass"] != row["actualClass"]
    )
    n = len(rows)
    accepted = counts["accepted"]
    correct = accepted - sum(mistakes.values())
    result = {
        "total": n,
        "accepted": accepted,
        "rejected": n - accepted,
        "unknown": counts["unknown"],
        "lowConfidence": counts["low_confidence"],
        "incorrectAccepted": sum(mistakes.values()),
        "falseAcceptsByClass": dict(mistakes),
        "rejectionRate": (n - accepted) / n,
        "acceptanceRate": accepted / n,
    }
    if mango:
        result.update(
            correctAccepted=correct,
            correctFraction=correct / n,
            accuracyAmongAccepted=correct / accepted if accepted else None,
        )
    return result


def verify_metrics(key, rows, classes):
    report = read(EVAL / "classification.json")[key]
    labels = classes if key == "raw" else classes[:-1]
    columns = classes + (["low_confidence"] if key == "confidence_85" else [])
    check(report["labels"] == labels and report["columns"] == columns, key)
    table = [[0] * len(columns) for _ in labels]
    for row in rows:
        label = row["rawPredictedClass"]
        if key == "confidence_85" and row["decision"] == "low_confidence":
            label = "low_confidence"
        table[labels.index(row["actualClass"])][columns.index(label)] += 1
    check(table == report["counts"] and len(rows) == report["total"], key)
    correct = sum(line[i] for i, line in enumerate(table))
    check(correct == report["correct"] and correct / len(rows) == report["correctFraction"], key)
    # Every rejected mango photo remains in its actual class's recall denominator.
    values = []
    for i, line in enumerate(table):
        hits = line[i]
        predicted = sum(col[i] for col in table)
        support = sum(line)
        values.append(
            (
                hits / predicted if predicted else 0,
                hits / support,
                2 * hits / (predicted + support),
                support,
            )
        )
    for weighted in (False, True):
        denom = len(rows) if weighted else len(labels)
        means = [
            sum(v[k] * (v[3] if weighted else 1) for v in values[: len(labels)]) / denom
            for k in range(3)
        ]
        values.append((*means, len(rows)))
    with (EVAL / (key + "_metrics.csv")).open(newline="", encoding="utf-8") as stream:
        csv_rows = list(csv.DictReader(stream))
    for table_rows in [report["metrics"], csv_rows]:
        for label, expected, record in zip(
            labels + ["macro", "weighted"], values, table_rows, strict=True
        ):
            check(record["label"] == label, key)
            for col, value in zip(("precision", "recall", "f1", "support"), expected):
                check(
                    math.isclose(float(record[col]), value, abs_tol=1e-12, rel_tol=0),
                    f"{key}/{label}/{col}",
                )
    print(f"{key} {correct}/{len(rows)} ({correct / len(rows):.2%})")


def verify_evaluation(images, plan):
    receipt = read(EVAL / "complete.json")
    policy = read(EVAL / "policy.json")
    classes = plan["classes"]
    check(policy == receipt["policy"] and policy["classes"] == classes, "policy")
    check(
        policy["threshold"] == 0.85 and policy["alwaysRejectClass"] == "unknown", "decision rule"
    )
    check(
        policy["manifest"] == plan["manifest"]
        and policy["baseline"] == sha(REF / "baseline.json"),
        "evaluation inputs",
    )
    check(
        policy["trainingReceipt"] == receipt["trainingReceipt"] == sha(TRAIN / "complete.json"),
        "training receipt",
    )
    check(
        policy["modelSha256"]
        == receipt["model"]
        == read(TRAIN / "complete.json")["artifacts"]["model_calibrated.keras"],
        "model",
    )
    groups = {}
    summaries = read(EVAL / "decisions.json")
    for name in ("mango", "unknown", "benchmark"):
        rows = read(EVAL / (name + "_predictions.json"))
        groups[name] = rows
        expected = {
            identity
            for identity, row in images.items()
            if row["subset"] == ("benchmark" if name == "benchmark" else "test")
            and (row["label"] == "unknown") == (name != "mango")
        }
        check(len(rows) == len(expected) and {r["sha256"] for r in rows} == expected, name)
        for r in rows:
            ref = images[r["sha256"]]
            check(
                r["pool"] == ref["pool"]
                and r["actualClass"] == (None if name == "benchmark" else ref["label"]),
                name,
            )
            p = r["probabilities"]
            check(len(p) == 8 and all(0 <= v <= 1 for v in p) and abs(sum(p) - 1) < 1e-5, name)
            check(
                r["confidence"] == max(p) and r["rawPredictedClass"] == classes[p.index(max(p))],
                name,
            )
            check(r["decision"] == decision(r, 0.85), name)
        check(summaries[name] == summarize(rows, 0.85, name == "mango"), name)
    verify_metrics("raw", groups["mango"] + groups["unknown"], classes)
    for key in ("mango", "confidence_85"):
        verify_metrics(key, groups["mango"], classes)
    baseline = read(REF / "baseline.json")
    for old, current in [("mango", "mango"), ("ood", "benchmark")]:
        check(
            Counter((r["sha256"], r["actualClass"]) for r in baseline[old])
            == Counter((r["sha256"], r["actualClass"]) for r in groups[current]),
            old,
        )
    comparison = read(EVAL / "comparison.json")
    for key, mango, benchmark, threshold in [
        ("V5.1.0 at 70%", baseline["mango"], baseline["ood"], 0.7),
        ("V5.1.0 at 85%", baseline["mango"], baseline["ood"], 0.85),
        ("V6.0.0 at 85%", groups["mango"], groups["benchmark"], 0.85),
    ]:
        hits = sum(r["actualClass"] == r["rawPredictedClass"] for r in mango)
        check(
            comparison[key]
            == {
                "rawCorrect": hits,
                "rawAccuracy": hits / len(mango),
                "mango": summarize(mango, threshold, True),
                "benchmark": summarize(benchmark, threshold, False),
            },
            key,
        )
    print("Verified 1,837 predictions, class metrics, decisions and matched comparisons.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--source", type=Path, help="Optional full, read-only brain/v6.0.0 folder"
    )
    source = parser.parse_args().source
    verify_adoption()
    files, run = verify_copies(source)
    images, plan = verify_training(files, run)
    verify_evaluation(images, plan)
