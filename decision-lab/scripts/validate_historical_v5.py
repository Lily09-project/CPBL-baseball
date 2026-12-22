"""Seal and score trusted, locally trained v5 checkpoints in output/ only."""
import argparse
from collections import Counter
import json
import os
from pathlib import Path
import sys
from types import SimpleNamespace

from train_identity_batch import CUTOFFS, ROOT, atomic_json, name, source_authority
from training_source import digest, fingerprint, verify_source


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def seal(folder):
    from runtime_config import DEFAULT, settings
    require(settings() == DEFAULT, 'Expected historical runtime')
    reports = folder / "reports"
    source, source_id = source_authority(SimpleNamespace(
        data_root=folder / "data", source_manifest=folder / "input.json"))
    require(read(reports / "training-source.json") == dict(source, source_id=source_id),
            "Training code, environment or source changed")
    frozen = verify_source(reports / "input-snapshot", reports / "training-input.json", [2024, 2025])
    require(frozen == source["input"], "Snapshot mismatch")
    for year in (2024, 2025):
        games = list((folder / "data/rebas" / str(year)).glob("*.json"))
        require(len(games) == 360 and {read(g)["seq"] for g in games} == set(range(1, 361)),
                f"Incomplete season {year}")
    manifest = read(reports / "training-manifest.json")
    require(manifest["source_id"] == source_id and manifest["runtime_id"] == DEFAULT.runtime_id
            and manifest["status"] == "complete" and manifest["training_version"] == 5
            and manifest["engine_contract"] == 5 and manifest["schema_version"] == 3,
            "Wrong manifest")
    require([r["cutoff"] for r in manifest["models"]] == CUTOFFS, "Wrong cutoff set")
    weights = []
    for row in manifest["models"]:
        cutoff = row["cutoff"]
        path = folder / "models" / name(cutoff)
        require(row == read(reports / (path.stem + ".json")) and row["name"] == path.name
                and row["status"] == "complete" and row["source_id"] == source_id
                and row["training_version"] == row["engine_contract"] == 5
                and digest(path) == row["sha256"], f"Invalid receipt {cutoff}")
        require(row["training_samples"]["last_date"] < cutoff and row["reference"]["last_date"] < cutoff,
                f"Future data {cutoff}")
        weights.append({key: row[key] for key in ("name", "cutoff", "sha256")})
    context = dict(training_version=5, engine_contract=5, runtime_id=DEFAULT.runtime_id,
                   input_id=frozen["dataset_id"], models=weights)
    context["batch_id"] = fingerprint(context)
    target = folder / "batch-context.json"
    if target.exists():
        require(read(target) == context, "Refusing to change batch identity")
    else:
        atomic_json(target, context)
    print("Verified batch", context["batch_id"], flush=True)
    return manifest


def pitch_scores(model, sample):
    import numpy as np
    from ml_compare import features, apply_tendencies
    sim = model.sim
    x = features(sample, apply_tendencies(sim.tb, sample), sim.velo_tbl, sim.velo_type)
    classifier = sim.models["gbt"]
    require(np.array_equal(classifier.classes_, np.arange(6)), "Class order")
    p = classifier.predict_proba(x)
    require(np.isfinite(p).all() and (p >= 0).all() and np.allclose(p.sum(axis=1), 1), "Probability")
    return p


def metrics(y, p):
    import numpy as np
    correct = p.argmax(axis=1) == y
    confidence = p.max(axis=1)
    bins = np.minimum((confidence * 10).astype(int), 9)
    ece = sum(abs((correct[sel].astype(float) - confidence[sel]).sum())
              for sel in (bins == k for k in range(10))) / len(y)
    return dict(n=len(y), accuracy=float(correct.mean()), ece=float(ece),
                log_loss=float(-np.log(p[np.arange(len(y)), y].clip(1e-15)).mean()),
                brier=float(((p - np.eye(6)[y]) ** 2).sum(axis=1).mean()))


def pa_metrics(frame):
    import numpy as np
    y = frame.y.to_numpy()
    result = {"n": len(y), "games": int(frame.game.nunique())}
    for column in ("zero", "hierarchy", "gbt", "ensemble"):
        errors = frame[column].to_numpy() - y
        result[column] = dict(mse=float(np.mean(errors**2)), mae=float(np.abs(errors).mean()),
                              bias=float(errors.mean()))
    # Paired resampling keeps every plate appearance of a game together.
    gains = (frame.y**2 - (frame.ensemble - frame.y)**2).groupby(frame.game).agg(["sum", "size"]).to_numpy()
    rng = np.random.default_rng(0)
    draws = gains[rng.integers(len(gains), size=(2000, len(gains)))].sum(axis=1)
    result["gain_ci"] = np.quantile(draws[:, 0] / draws[:, 1], [.025, .975]).tolist()
    return result


def evaluate(folder, manifest, fixed=False):
    import numpy as np
    import pandas as pd
    import mlmodel
    from load import load
    from model import fit
    from source_registry import fielding_registry
    pa, pitches, boxes = load()
    require(not pa.pa_id.duplicated().any() and not pitches.duplicated(["pa_id", "j"]).any(),
            "Duplicate observations")
    prepared = mlmodel._pitches()
    report = dict(source_id=manifest["source_id"], batch_id=read(folder / "batch-context.json")["batch_id"],
                  pa=len(pa), pitches=len(pitches), actors=int(boxes.name.nunique()),
                  aliases=int((boxes.groupby("name").raw_name.nunique() > 1).sum()),
                  multiple_teams=int((boxes.groupby("name").team.nunique() > 1).sum()),
                  actor_changes=int(pitches.loc[(pitches.batter != pitches.pa_batter) |
                                                (pitches.pitcher != pitches.pa_pitcher), "pa_id"].nunique()),
                  fielding={}, months={})
    for date in ("2025-09-20", "2026-01-01"):
        _, audit = fielding_registry(date)
        report["fielding"][date] = dict(sources=list(audit["source_hashes"]),
                                           counts=dict(Counter(x["status"] for x in audit["links"])))
    frames = []
    for receipt in manifest["models"]:
        date = receipt["cutoff"]
        if fixed and date != "2025-09-01":
            continue
        model = mlmodel.get(date)
        ref = mlmodel.calibration_reference(pa, date)
        train = mlmodel.training_pitches(prepared, date)
        require(model.training_source_id == manifest["source_id"] and
                model.calibration_reference == receipt["reference"] and
                ref.pa_id.tolist() == receipt["reference"]["pa_ids"] and len(ref) == 2000 and
                model.training_samples == receipt["training_samples"] and
                len(train) == model.training_samples["pitches"] and train.date.max() < pd.Timestamp(date),
                f"Checkpoint mismatch {date}")
        cutoff = pd.Timestamp(date)
        end = pd.Timestamp("2026-01-01") if fixed else cutoff + pd.offsets.MonthBegin()
        if date == mlmodel.FULL:
            continue
        test = pa[(pa.date >= cutoff) & (pa.date < end)].dropna(subset=["RE24"]).copy()
        hm = fit(date)
        keys = list(dict.fromkeys(test[["batter", "bhand", "pitcher"]].itertuples(index=False, name=None)))
        values = {}
        for start in range(0, len(keys), 128):
            block = keys[start:start+128]
            values.update(zip(block, model.abs_many(block)))
        queries = list(test[["batter", "bhand", "pitcher"]].itertuples(index=False, name=None))
        frame = test[["pa_id", "game", "date", "RE24"]].rename(columns={"RE24": "y"})
        frame["zero"] = 0.
        frame["hierarchy"] = [hm.matchup(*key)["per_pa"] for key in queries]
        frame["gbt"] = [values[key] for key in queries]
        frame["ensemble"] = .5 * (frame.hierarchy + frame.gbt)
        require(np.isfinite(frame[["hierarchy", "gbt"]]).all().all(), "Invalid forecast")
        frames.append(frame)
        sample = prepared[(prepared.date >= cutoff) & (prepared.date < end)]
        y = sample.cls.to_numpy()
        probs = pitch_scores(model, sample)
        prior = np.bincount(train.cls, minlength=6) / len(train)
        result = dict(pa=pa_metrics(frame), pitch=metrics(y, probs),
                      prior=metrics(y, np.broadcast_to(prior, probs.shape)))
        if date == "2025-09-01":
            result["in_sample"] = metrics(train.cls.to_numpy(), pitch_scores(model, train))
        if fixed:
            repeat = folder / "repeat-models" / name(date)
            record = read(folder / "repeat-reports" / (repeat.stem + ".json"))
            require(record["source_id"] == manifest["source_id"] and digest(repeat) == record["sha256"]
                    and record["reference"] == receipt["reference"] and
                    record["training_samples"] == receipt["training_samples"], "Repeat receipt")
            second = mlmodel._load_weight(repeat, date)
            delta = float(np.abs(pitch_scores(second, sample) - probs).max())
            report.update(repeat_identical=record["sha256"] == receipt["sha256"],
                          max_probability_difference=delta)
            require(delta < 1e-10, "Repeated fit changed predictions")
        report["months"][date] = result
        print(date, len(frame), "PAs", flush=True)
    all_pa = pd.concat(frames)
    require(not all_pa.pa_id.duplicated().any(), "Overlapping folds")
    if fixed:
        all_pa.to_csv(folder / "fixed.csv", index=False)
        report["predictions_sha256"] = digest(folder / "fixed.csv")
        atomic_json(folder / "fixed.json", report)
        return
    report["rolling"] = pa_metrics(all_pa)
    report["sep_oct"] = pa_metrics(all_pa[all_pa.date >= "2025-09-01"])
    all_pa.to_csv(folder / "predictions.csv", index=False)
    report["predictions_sha256"] = digest(folder / "predictions.csv")
    atomic_json(folder / "evaluation.json", report)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--evaluate", action="store_true")
    parser.add_argument("--fixed", action="store_true", help="Validate September repeat through season end")
    args = parser.parse_args()
    folder = args.folder.resolve()
    require((ROOT / "output").resolve() in folder.parents, "Use a local output subdirectory")
    os.environ.update(BASEBALL_MODEL_DIR=str(folder / "models"),
                      BASEBALL_DATA_ROOT=str(folder / "data"),
                      BASEBALL_BATCH_CONTEXT=str(folder / "batch-context.json"))
    sys.path.insert(0, str(ROOT / "src"))
    manifest = seal(folder)
    if args.fixed:
        evaluate(folder, manifest, fixed=True)
    if args.evaluate:
        evaluate(folder, manifest)
