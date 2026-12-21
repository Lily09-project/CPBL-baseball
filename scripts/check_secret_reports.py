"""Fail CI for secret scanner findings outside documented public digest fields."""

import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path


DECISION = "decision-lab/"
PUBLIC_FIELDS = {
    "docs/qa/replay-evidence-20261116/candidates.json": ("timing_csv_sha256",),
    "docs/data/batch-manifest.json": ("files.*", "source_sha256.*"),
    "docs/qa/data-2026-20261114/receipt.json": ("export_sha256",),
    "docs/qa/model-horizons-20261113/blend.json": ("scores_sha256",),
    "docs/qa/model-horizons-20261113/horizons.json": ("reference_sha256",),
    "docs/qa/release-foundation-20261106/identity.json": ("artifact_hashes.*", "verifier_sha256"),
    "docs/qa/timing-2026/verification.json": (
        "source_commit", "model_batch", "training_source", "csv_sha256", "json_sha256",
        "presentation.pptx_sha256", "presentation.pdf_sha256", "verified_source_receipt",
    ),
    "docs/qa/website-roadmap-20261115/gain-bins.json": ("timing_sha256",),
    "tests/fixtures/model-evaluation-v5-2025.json": (
        "provenance.predictions_sha256", "provenance.context_sha256",
    ),
}


def public_fingerprints():
    fingerprints = {}
    fields_by_file = PUBLIC_FIELDS.copy()
    replay = Path(DECISION) / "docs/data/replay"
    for day in replay.glob("day-????-??-??"):
        prefix = day.relative_to(DECISION).as_posix()
        fields_by_file[f"{prefix}/index.json"] = ("sha256.*", "batch_id")
        fields_by_file[f"{prefix}/fielding-plans.json"] = (
            "batch_id", "source_hashes.*", "replay_index_sha256",
        )
    for relative, fields in fields_by_file.items():
        filename = DECISION + relative
        document = json.loads(Path(filename).read_bytes())
        digests = set()
        for field in fields:
            value = document
            for part in field.removesuffix(".*").split("."):
                value = value[part]
            values = value.values() if field.endswith(".*") else (value,)
            length = 40 if field == "source_commit" else 64
            for digest in values:
                if not isinstance(digest, str) or not re.fullmatch(rf"[0-9a-f]{{{length}}}", digest):
                    raise ValueError(f"Expected public digest in {filename} at {field}")
                # Match the detector's fingerprint without printing the underlying value.
                digests.add(hashlib.sha1(digest.encode(), usedforsecurity=False).hexdigest())
        fingerprints[filename] = digests
    return fingerprints


def main(report_directory):
    reports = sorted(Path(report_directory).glob("scan-*.json"))
    if not reports:
        raise ValueError("No tracked-file secret scan reports were produced")

    public = public_fingerprints() if Path(DECISION).exists() else {}
    findings = set()
    for report in reports:
        for path, candidates in json.loads(report.read_bytes())["results"].items():
            for candidate in candidates:
                kind = candidate["type"]
                fingerprint = candidate["hashed_secret"]
                if kind == "Hex High Entropy String" and fingerprint in public.get(path, ()):
                    continue
                findings.add((path, candidate["line_number"], kind))

    print(f"Secret findings: {len(findings)}")
    counts = Counter((path, kind) for path, _, kind in findings)
    for (path, kind), count in sorted(counts.items()):
        print(f"{path}: {count} {kind} candidate(s)")
    for path, line, kind in sorted(findings)[:20]:
        print(f"::error file={path},line={line}::{kind} candidate detected")
    return bool(findings)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
