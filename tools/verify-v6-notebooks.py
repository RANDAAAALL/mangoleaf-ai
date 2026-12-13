"""Check the v6 Colab templates offline without training or opening Drive."""

import ast
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = ROOT / "notebooks/non-experiment/v6.0.0"
EVIDENCE = ROOT / "docs/model-training/non-experiment/v5.1.0/artifacts"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def notebook(name, steps):
    book = read(DIRECTORY / f"MangoLeaf_AI_{name}_v6_0_0.ipynb")
    cells = book["cells"]
    check(len(cells) == steps * 2 + 1, name)
    check(len({c["id"] for c in cells}) == len(cells), "Cell IDs")
    sources = []
    for i in range(1, steps + 1):
        md, code = cells[2 * i - 1 : 2 * i + 1]
        description = "".join(md["source"])
        check(description.startswith(f"## Step {i}. "), description)
        for field in ["What", "Why", "How", "Expected result"]:
            check(f"**{field}**" in description, field)
        check(code["execution_count"] is None and not code["outputs"], "Executed cell")
        text = "".join(code["source"])
        compile(text, f"{name} step {i}", "exec")
        sources.append(text)
    return "\n\n".join(sources)


def extract(text, variables, functions):
    # Execute only the pure notebook definitions, never Colab setup or model fitting.
    values = dict(Counter=Counter, defaultdict=defaultdict, hashlib=hashlib, json=json)
    for node in ast.parse(text).body:
        if isinstance(node, ast.Assign) and len(node.targets) == 1:
            key = getattr(node.targets[0], "id", "")
            if key in variables:
                values[key] = ast.literal_eval(node.value)
        if isinstance(node, ast.FunctionDef) and node.name in functions:
            exec(compile(ast.Module(body=[node], type_ignores=[]), "notebook", "exec"), values)
    return SimpleNamespace(**{k: v for k, v in values.items() if not k.startswith("_")})


def refuse(fn, *args):
    try:
        fn(*args)
    except ValueError:
        return
    raise AssertionError(f"{fn.__name__} accepted invalid inputs")


def main():
    receipt = read(
        ROOT / "docs/model-training/non-experiment/v6.0.0/artifacts/review/preparation.json"
    )
    for section in ("packageSha256", "referenceSourceSha256"):
        for relative, expected in receipt[section].items():
            # The signed-off preparation record keeps the original Colab package paths.
            path = ROOT / relative
            if section == "packageSha256":
                path = DIRECTORY / Path(relative).relative_to("notebooks/experiment/v6.0.0")
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            check(digest == expected, f"Preparation hash mismatch for {relative}")
    training = notebook("Training", 18)
    evaluation = notebook("Evaluate", 11)
    check("THRESHOLD" not in training and "0.85" not in training, "Training policy leakage")
    check(
        "class_weight=class_weight" in training and "oe_loss" not in training, "Wrong objective"
    )
    check(
        'weights="imagenet"' in training and 'weights="imagenet"' not in evaluation,
        "Initialization",
    )
    check(".fit(" not in evaluation, "Evaluation must never fit")
    t = extract(
        training,
        {"IDENTITIES_SHA", "CLASS_NAMES", "SUBSETS", "SEED"},
        {
            "close_pairs",
            "duplicate_numbers",
            "group_candidates",
            "assign_unknown",
            "validate_split",
        },
    )
    e = extract(
        evaluation,
        {"IDENTITIES_SHA", "BASELINE_SHA", "CLASS_NAMES", "THRESHOLD"},
        {"decision", "summarize", "compare"},
    )
    check(t.CLASS_NAMES == e.CLASS_NAMES and e.THRESHOLD == 0.85, "Class order or policy")
    refs = DIRECTORY / "reference-inputs"
    for name, token in [
        ("identities", t.IDENTITIES_SHA),
        ("identities", e.IDENTITIES_SHA),
        ("baseline", e.BASELINE_SHA),
    ]:
        check(hashlib.sha256((refs / (name + ".json")).read_bytes()).hexdigest() == token, name)
    data = read(refs / "identities.json")
    rows = data["images"]
    check(
        Counter(r["pool"] for r in rows)
        == dict(
            original_mango=2649,
            new_mango=71,
            original_oe=2011,
            transferred_ood=500,
            reporting_ood=995,
        ),
        "Fixed source counts",
    )
    old = {}
    for key in ["input_manifest", "oe_dataset_manifest", "reporting_ood_manifest"]:
        for r in read(EVIDENCE / "training" / (key + ".json"))["images"]:
            old[r["sha256"]] = r
    check(set(old) == {r["sha256"] for r in rows}, "Identity set")
    for row in rows:
        original = old[row["sha256"]]
        check(row["sourceRelativePath"] == original["currentSourceRelativePath"], "Drive path")
        for key in ("decodedRgbSha256", "phash", "pool", "bytes", "dimensions"):
            check(row[key] == original[key], key)
        check(original.get("label", "unknown") == row["label"], "Changed label")
        expected = original.get(
            "subset", "benchmark" if row["pool"] == "reporting_ood" else "unsplit"
        )
        check(row["subset"] == expected, "Changed split")
    examples = read(EVIDENCE / "training/example_selection.json")["images"]
    check(data["examples"] == [r["sha256"] for r in examples], "Preview identities")
    check(t.CLASS_NAMES == [r["label"] for r in examples] + ["unknown"], "Preview order")
    check(all(r["subset"] == "val" for r in examples), "Preview leakage")

    # Synthetic identities allow checking group integrity before the new images exist locally.
    extra = []
    for i in range(1, 387):
        digest = hashlib.sha256(f"synthetic-{i}".encode()).hexdigest()
        extra.append(
            dict(
                sha256=digest,
                decodedRgbSha256=digest,
                phash=digest[:16],
                label="unknown",
                pool="v2",
                subset="unsplit",
                groupId=digest,
                reviewNumber=i,
                sourceRelativePath=f"{i}.png",
            )
        )
    check(
        t.duplicate_numbers(rows, [dict(extra[0], decodedRgbSha256=rows[0]["decodedRgbSha256"])])
        == [1],
        "Duplicate filter",
    )
    refuse(t.group_candidates, [rows[0]], [dict(extra[0], phash=rows[0]["phash"])], {}, [])
    grouped = t.group_candidates(rows, extra, {}, [[1, 2]])
    result, targets, counts = t.assign_unknown(grouped, t.SEED)
    check(targets == counts == [2028, 435, 434], "Synthetic split totals")
    t.validate_split(result, rows)

    def mapping(records):
        return {r["sha256"]: r["subset"] for r in records}

    assignments = mapping(result)
    check(assignments == mapping(t.assign_unknown(grouped[::-1], t.SEED)[0]), "Unstable split")
    check(assignments[extra[0]["sha256"]] == assignments[extra[1]["sha256"]], "Group leakage")
    refuse(
        t.validate_split,
        [dict(r, subset="train") if r["subset"] == "benchmark" else r for r in result],
        rows,
    )
    refuse(t.validate_split, result + [result[0]], rows)
    for label, score, status in [
        ("unknown", 0.99, "unknown"),
        ("unknown", 0.30, "unknown"),
        ("healthy_leaf", 0.85, "accepted"),
        ("mango_scab", 0.849999, "low_confidence"),
    ]:
        check(e.decision(label, score, e.THRESHOLD) == status, "Decision rule")
    refuse(e.decision, "healthy_leaf", float("nan"), 0.85)
    sample = [dict(actualClass="healthy_leaf", rawPredictedClass="unknown", confidence=0.95)]
    check(e.summarize(sample, 0.85)["accuracyAmongAccepted"] is None, "Zero accepted")
    base = read(refs / "baseline.json")
    for name in ("mango", "ood"):
        source = read(EVIDENCE / "evaluation" / (name + "_predictions.json"))
        check(
            base[name]
            == [
                {
                    key: r[key]
                    for key in ("sha256", "actualClass", "rawPredictedClass", "confidence")
                }
                for r in source
            ],
            "Baseline records",
        )
    for threshold, totals in [(0.70, (396, 390, 400, 193)), (0.85, (396, 381, 388, 77))]:
        stats = e.compare(base["mango"], base["ood"], threshold)
        check(
            (
                stats["rawCorrect"],
                stats["mango"]["correctAccepted"],
                stats["mango"]["accepted"],
                stats["benchmark"]["accepted"],
            )
            == totals,
            "Historical baseline mismatch",
        )
    print(
        "Verified 29 clean steps, 6,226 identities, split protection, policy and baseline replays."
    )


if __name__ == "__main__":
    main()
