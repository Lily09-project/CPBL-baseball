from __future__ import annotations

from datetime import datetime
import json
from pathlib import Path

import pandas as pd

from src.utils import ensure_dirs, project_path

REQUIRED_FILES = ["teams.csv", "roster.csv", "batters_scored.csv", "pitchers_scored.csv", "players_scored.csv"]
REQUIRED_COLUMNS = {
    "teams.csv": {"season", "team", "wins", "losses", "win_pct"},
    "roster.csv": {"season", "player_id", "player_name", "team"},
    "batters_scored.csv": {"season", "player_id", "player_name", "team", "obp", "slg", "ops"},
    "pitchers_scored.csv": {"season", "player_id", "player_name", "team", "era", "whip", "k_bb_ratio"},
    "players_scored.csv": {"season", "player_id", "player_name", "team", "player_type", "player_value_score"},
}
UNIQUE_ID_FILES = {"roster.csv", "batters_scored.csv", "pitchers_scored.csv", "players_scored.csv"}
MAX_QUALITY_REPORT_BYTES = 2 * 1024 * 1024
RANGE_RULES = {
    "teams.csv": {"win_pct": (0.0, 1.0)},
    "players_scored.csv": {"player_value_score": (0.0, 100.0)},
    "batters_scored.csv": {"player_value_score": (0.0, 100.0)},
    "pitchers_scored.csv": {"player_value_score": (0.0, 100.0)},
}


def _missing_ratio(df: pd.DataFrame) -> dict[str, float]:
    if df.empty:
        return {}
    return {col: round(float(df[col].isna().mean()), 4) for col in df.columns}


def save_data_quality_report(report: dict) -> None:
    out_path = project_path("reports/metrics/data_quality_report.json")
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

def generate_data_quality_report(mode: str = "api", fallback_reason: str = "CPBL official public pages") -> dict:
    ensure_dirs()
    processed_dir = project_path("data/processed")
    report: dict = {
        "mode": mode,
        "fallback_reason": fallback_reason,
        "generated_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "files": {},
        "available_team_count": 0,
        "available_player_count": 0,
        "available_hitter_count": 0,
        "available_pitcher_count": 0,
        "official_roster_count": 0,
        "player_summary_count": 0,
        "model_status": "official-derived scoring ready",
        "quality_status": "pass",
    }
    warnings = []
    failed = False
    for file_name in REQUIRED_FILES:
        csv_path = processed_dir / file_name
        if not csv_path.exists():
            warnings.append(f"{file_name} is missing")
            failed = True
            continue
        df = pd.read_csv(csv_path)
        report["files"][csv_path.name] = {"row_count": int(len(df)), "missing_ratio": _missing_ratio(df)}
        missing_columns = sorted(REQUIRED_COLUMNS[file_name] - set(df.columns))
        if missing_columns:
            warnings.append(f"{file_name} missing required columns: {', '.join(missing_columns)}")
            failed = True
        if len(df) == 0:
            warnings.append(f"{csv_path.name} is empty")
            failed = True
        if file_name in UNIQUE_ID_FILES and "player_id" in df.columns:
            duplicate_count = int(df["player_id"].duplicated().sum())
            if duplicate_count:
                warnings.append(f"{file_name} has {duplicate_count} duplicate player_id rows")
                failed = True
        for column, (minimum, maximum) in RANGE_RULES.get(file_name, {}).items():
            if column not in df.columns:
                continue
            numeric = pd.to_numeric(df[column], errors="coerce").dropna()
            if not numeric.empty and ((numeric < minimum) | (numeric > maximum)).any():
                warnings.append(f"{file_name}.{column} contains values outside {minimum}..{maximum}")
                failed = True
        if csv_path.name == "teams.csv" and "team" in df:
            report["available_team_count"] = int(df["team"].nunique())
        if csv_path.name == "roster.csv" and "player_id" in df:
            report["official_roster_count"] = int(df["player_id"].nunique())
        elif csv_path.name == "players_scored.csv" and "player_id" in df:
            report["player_summary_count"] = int(df["player_id"].nunique())
        elif csv_path.name == "batters_scored.csv" and "player_id" in df:
            report["available_hitter_count"] = int(df["player_id"].nunique())
            report["available_player_count"] += report["available_hitter_count"]
        elif csv_path.name == "pitchers_scored.csv" and "player_id" in df:
            report["available_pitcher_count"] = int(df["player_id"].nunique())
            report["available_player_count"] += report["available_pitcher_count"]
    report["available_player_count"] = max(
        report["available_player_count"],
        report["official_roster_count"],
        report["player_summary_count"],
    )
    minimum_counts = {
        "available_team_count": 6,
        "official_roster_count": 200,
        "available_hitter_count": 50,
        "available_pitcher_count": 50,
        "player_summary_count": 200,
    }
    for field, minimum in minimum_counts.items():
        if report[field] < minimum:
            # A collapsed snapshot (3 teams, 20 players) must never be released as a
            # mere warning; run_all and release_gate only stop on "failed".
            failed = True
            warnings.append(f"{field}={report[field]} is below expected minimum {minimum}")
    if not report["files"]:
        report["quality_status"] = "failed"
        warnings.append("No processed CSV files found")
    elif failed:
        report["quality_status"] = "failed"
    elif warnings:
        report["quality_status"] = "warning"
    report["warnings"] = warnings
    save_data_quality_report(report)
    return report


def _failed_quality_report(warning: str) -> dict:
    return {
        "mode": "unavailable",
        "fallback_reason": "品質報告無法信任",
        "generated_at": "",
        "files": {},
        "available_team_count": 0,
        "available_player_count": 0,
        "available_hitter_count": 0,
        "available_pitcher_count": 0,
        "official_roster_count": 0,
        "player_summary_count": 0,
        "model_status": "unavailable",
        "quality_status": "failed",
        "warnings": [warning],
    }


def load_data_quality_report() -> dict:
    path = project_path("reports/metrics/data_quality_report.json")
    if not path.exists():
        return generate_data_quality_report()
    try:
        if path.stat().st_size > MAX_QUALITY_REPORT_BYTES:
            return _failed_quality_report("品質報告檔案過大，已停止信任目前資料。")
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError, RecursionError):
        return _failed_quality_report("品質報告無法讀取，已停止信任目前資料。")
    if not isinstance(payload, dict) or payload.get("quality_status") not in {"pass", "warning", "failed"}:
        return _failed_quality_report("品質報告格式無效，已停止信任目前資料。")
    return payload
