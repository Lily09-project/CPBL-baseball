from __future__ import annotations

from datetime import date
import hashlib
from html.parser import HTMLParser
from io import StringIO
import re
from time import sleep
from typing import Any
from urllib.parse import parse_qs, urlencode, urljoin, urlparse

import pandas as pd
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from src.source_contract import CPBL_BASE_URL, CPBL_FETCH_BASE_URL, OFFICIAL_SOURCE_PATHS
from src.source_failure import (
    OfficialSourceBlockedError,
    TemporaryOfficialSourceError,
    is_temporary_transport_error,
    source_block_reason,
)
from src.utils import ensure_dirs, project_path, safe_divide


CURRENT_SEASON = date.today().year
DEFAULT_HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; CPBL analytics dashboard)"}
PLAYER_MARKERS = {"*", "#", "＃", "◎", "✽", "▲"}
MAX_PAGINATION_PAGES = 100
MAX_OFFICIAL_RESPONSE_BYTES = 8 * 1024 * 1024
PIPELINE_FETCH_ATTEMPTS = 3
OFFICIAL_HOSTNAMES = frozenset({"cpbl.com.tw", "www.cpbl.com.tw"})
PLAYER_STATUS_LABELS = {
    "*": "合約所屬球員（二軍）",
    "✽": "合約所屬球員（二軍）",
    "#": "註銷註冊（二軍）",
    "＃": "註銷註冊（二軍）",
    "◎": "自主培訓或尚未註冊（二軍）",
    "▲": "CPBL 官方名單特殊標記",
}


class PlayerListParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.players: list[dict[str, str]] = []
        self._in_players_list = False
        self._in_dt = False
        self._in_a = False
        self._div_depth = 0
        self._current_team = ""
        self._text_parts: list[str] = []
        self._href = ""

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr = dict(attrs)
        if tag == "div" and "PlayersList" in (attr.get("class") or ""):
            self._in_players_list = True
            self._div_depth = 1
            return
        if self._in_players_list and tag == "div":
            self._div_depth += 1
        if not self._in_players_list:
            return
        if tag == "dt":
            self._in_dt = True
            self._text_parts = []
        elif tag == "a" and "/team/person" in (attr.get("href") or ""):
            self._in_a = True
            self._href = attr.get("href") or ""
            self._text_parts = []

    def handle_endtag(self, tag: str) -> None:
        if self._in_players_list and tag == "dt" and self._in_dt:
            self._current_team = normalize_space("".join(self._text_parts))
            self._in_dt = False
            self._text_parts = []
        elif self._in_players_list and tag == "a" and self._in_a:
            raw_name = normalize_space("".join(self._text_parts))
            player_name, status = clean_player_name(raw_name)
            player_id = parse_player_id(self._href)
            if player_name and self._current_team and player_id:
                self.players.append(
                    {
                        "season": str(CURRENT_SEASON),
                        "player_id": player_id,
                        "player_name": player_name,
                        "team": self._current_team,
                        "roster_status": status,
                        "profile_url": absolute_url(self._href),
                        "source_note": "CPBL 官方球員點將錄",
                    }
                )
            self._in_a = False
            self._href = ""
            self._text_parts = []
        elif self._in_players_list and tag == "div":
            self._div_depth -= 1
            if self._div_depth <= 0:
                self._in_players_list = False

    def handle_data(self, data: str) -> None:
        if self._in_dt or self._in_a:
            self._text_parts.append(data)


def normalize_space(value: Any) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def absolute_url(path: str) -> str:
    candidate = urljoin(f"{CPBL_BASE_URL}/", path)
    try:
        parsed = urlparse(candidate)
        if (
            parsed.scheme != "https"
            or parsed.hostname != "cpbl.com.tw"
            or parsed.port not in (None, 443)
            or parsed.username
            or parsed.password
            or parsed.path != "/team/person"
            or parsed.fragment
        ):
            return ""
        query = parse_qs(parsed.query, keep_blank_values=True)
        if set(query) != {"acnt"} or len(query["acnt"]) != 1:
            return ""
        account = query["acnt"][0]
        if not re.fullmatch(r"\d{10}", account):
            return ""
    except ValueError:
        return ""
    return f"{CPBL_BASE_URL}/team/person?{urlencode({'acnt': account})}"


def parse_query_value(url: str, key: str) -> str:
    match = re.search(rf"[?&]{re.escape(key)}=([^&]+)", url, flags=re.IGNORECASE)
    return match.group(1) if match else ""


def parse_player_id(url: str) -> str:
    """The official ``acnt`` query value, only when it is the 10-digit player id."""
    value = parse_query_value(url, "acnt")
    return value if re.fullmatch(r"\d{10}", value) else ""


def clean_player_name(raw_name: str) -> tuple[str, str]:
    markers = []
    name = raw_name.strip()
    while name and name[0] in PLAYER_MARKERS:
        markers.append(name[0])
        name = name[1:].strip()
    while name and name[-1] in PLAYER_MARKERS:
        markers.append(name[-1])
        name = name[:-1].strip()
    status_labels = list(dict.fromkeys(PLAYER_STATUS_LABELS.get(marker, f"CPBL 標記 {marker}") for marker in markers))
    status = "、".join(status_labels) if status_labels else "現役"
    return name, status


def parse_rank_team_player(value: Any) -> tuple[int, str, str]:
    text = normalize_space(value)
    match = re.match(r"^(\d+)\s+(.+?)\s+(.+)$", text)
    if not match:
        player_name, _ = clean_player_name(text)
        return 0, "", player_name
    player_name, _ = clean_player_name(match.group(3))
    return int(match.group(1)), match.group(2), player_name


def to_number(value: Any, default: float = 0.0) -> float:
    text = normalize_space(value).replace(",", "")
    text = text.replace("（", "").replace("）", "")
    if text in {"", "-", "nan", "None"}:
        return default
    try:
        return float(text)
    except (TypeError, ValueError):
        return default


def count_ratio(numerator: int, denominator: int) -> float:
    """Ratio of two counting stats; undefined (NaN) without denominator events.

    A 4 K / 0 BB pitcher has no K/BB, not a K/BB of zero; scoring treats the
    undefined value explicitly (see ``src.features``) instead of ranking it last.
    """
    return float(numerator) / denominator if denominator else float("nan")


def to_int(value: Any, default: int = 0) -> int:
    return int(round(to_number(value, float(default))))


def parse_innings(value: Any) -> float:
    text = normalize_space(value)
    if not text or text == "-":
        return 0.0
    whole, _, frac = text.partition(".")
    innings = to_int(whole)
    if frac == "1":
        return innings + 1 / 3
    if frac == "2":
        return innings + 2 / 3
    return to_number(text)


def split_wtl(value: Any) -> tuple[int, int, int]:
    parts = [to_int(part) for part in normalize_space(value).split("-")]
    if len(parts) != 3:
        return 0, 0, 0
    wins, ties, losses = parts
    return wins, ties, losses


def _validate_official_url(url: str, context: str) -> None:
    try:
        parsed = urlparse(url)
        valid = (
            parsed.scheme == "https"
            and parsed.hostname in OFFICIAL_HOSTNAMES
            and parsed.port in (None, 443)
            and not parsed.username
            and not parsed.password
        )
    except ValueError:
        valid = False
    if not valid:
        raise RuntimeError(f"{context} 必須使用 CPBL 官方 HTTPS 網址。")


def _checked_response_text(response: Any, context: str) -> str:
    block_reason = source_block_reason(response)
    if block_reason:
        raise OfficialSourceBlockedError(
            f"{context} 拒絕自動化存取：{block_reason}。不重試、不繞過，需人工確認來源存取方式。"
        )
    response.raise_for_status()
    status_code = getattr(response, "status_code", None)
    if status_code is not None and 300 <= int(status_code) < 400:
        raise RuntimeError(f"{context} 不允許 HTTP 重新導向。")
    response_url = str(getattr(response, "url", ""))
    parsed = urlparse(response_url)
    if (
        parsed.scheme != "https"
        or parsed.hostname not in {"cpbl.com.tw", "www.cpbl.com.tw"}
        or parsed.port not in (None, 443)
        or parsed.username
        or parsed.password
    ):
        raise RuntimeError(f"{context} 回應網域不是 CPBL 官方網域。")
    headers = getattr(response, "headers", {}) or {}
    content_length = headers.get("content-length") or headers.get("Content-Length")
    if content_length:
        try:
            if int(content_length) > MAX_OFFICIAL_RESPONSE_BYTES:
                raise RuntimeError(
                    f"{context} 回應內容超過安全上限：{MAX_OFFICIAL_RESPONSE_BYTES} bytes。"
                )
        except (TypeError, ValueError) as exc:
            if isinstance(exc, ValueError) and "超過安全上限" in str(exc):
                raise

    iterator = getattr(response, "iter_content", None)
    if callable(iterator):
        chunks: list[bytes] = []
        total = 0
        for chunk in iterator(chunk_size=64 * 1024):
            if not chunk:
                continue
            chunk_bytes = bytes(chunk)
            total += len(chunk_bytes)
            if total > MAX_OFFICIAL_RESPONSE_BYTES:
                raise RuntimeError(
                    f"{context} 回應內容超過安全上限：{MAX_OFFICIAL_RESPONSE_BYTES} bytes。"
                )
            chunks.append(chunk_bytes)
        raw = b"".join(chunks)
        encoding = getattr(response, "encoding", None) or "utf-8"
        return raw.decode(encoding, errors="replace")

    # Small response doubles used by unit tests may only expose ``text``.
    text = str(getattr(response, "text", ""))
    if len(text.encode("utf-8")) > MAX_OFFICIAL_RESPONSE_BYTES:
        raise RuntimeError(
            f"{context} 回應內容超過安全上限：{MAX_OFFICIAL_RESPONSE_BYTES} bytes。"
        )
    return text


def fetch_text(session: requests.Session, url: str, timeout: int) -> str:
    _validate_official_url(url, "CPBL 官方請求")
    response = session.get(url, timeout=timeout, stream=True, allow_redirects=False)
    try:
        return _checked_response_text(response, "CPBL 官方頁面")
    finally:
        close = getattr(response, "close", None)
        if callable(close):
            close()

def build_cpbl_session(retries: int = 3) -> requests.Session:
    retry_policy = Retry(
        total=retries,
        connect=retries,
        read=retries,
        status=retries,
        backoff_factor=0.5,
        status_forcelist=(429, 500, 502, 503, 504),
        allowed_methods=frozenset({"GET", "POST"}),
        respect_retry_after_header=True,
        raise_on_status=False,
    )
    adapter = HTTPAdapter(max_retries=retry_policy)
    session = requests.Session()
    session.headers.update(DEFAULT_HEADERS)
    session.mount("https://", adapter)
    session.mount("http://", adapter)
    return session


def fetch_roster(session: requests.Session, timeout: int = 20) -> pd.DataFrame:
    html = fetch_text(session, f"{CPBL_FETCH_BASE_URL}/player", timeout)
    project_path("data/raw/cpbl_player.html").write_text(html, encoding="utf-8")
    parser = PlayerListParser()
    parser.feed(html)
    roster = pd.DataFrame(parser.players).drop_duplicates(subset=["player_id"])
    if roster.empty:
        raise RuntimeError("CPBL 官方球員點將錄沒有解析到現役球員。")
    roster["season"] = pd.to_numeric(roster["season"], errors="coerce").fillna(CURRENT_SEASON).astype(int)
    return roster.sort_values(["team", "player_name"]).reset_index(drop=True)


def extract_verification_token(html: str) -> str:
    match = re.search(r'name="__RequestVerificationToken"[^>]*value="([^"]+)"', html)
    if not match:
        raise RuntimeError("CPBL recordall 頁面缺少 __RequestVerificationToken。")
    return match.group(1)


def parse_html_table(html: str) -> pd.DataFrame:
    if len(html.encode("utf-8")) > MAX_OFFICIAL_RESPONSE_BYTES:
        raise RuntimeError(
            f"CPBL 官方資料表格內容超過安全上限：{MAX_OFFICIAL_RESPONSE_BYTES} bytes。"
        )
    try:
        tables = pd.read_html(StringIO(html))
    except (ImportError, ValueError) as exc:
        raise RuntimeError("CPBL 官方資料表格解析失敗。") from exc
    if not tables:
        return pd.DataFrame()
    return tables[0]


def fetch_recordall(session: requests.Session, position: str, sortby: str, timeout: int = 20, page_size: int = 60) -> pd.DataFrame:
    if not re.fullmatch(r"\d{2}", str(position)) or not re.fullmatch(r"\d{2}", str(sortby)):
        raise ValueError("CPBL recordall 查詢參數格式不正確。")
    if type(page_size) is not int or not 1 <= page_size <= 500:
        raise ValueError("CPBL 分頁大小必須介於 1 到 500。")
    start_url = f"{CPBL_FETCH_BASE_URL}{OFFICIAL_SOURCE_PATHS['statistics']}?year={CURRENT_SEASON}&kindcode=A&position={position}&sortby={sortby}"
    page = session.get(start_url, timeout=timeout, stream=True, allow_redirects=False)
    try:
        page_text = _checked_response_text(page, "CPBL recordall 初始頁")
        token = extract_verification_token(page_text)
        page_url = str(getattr(page, "url", start_url))
    finally:
        close = getattr(page, "close", None)
        if callable(close):
            close()
    rows: list[pd.DataFrame] = []
    total_pages = 1
    page_index = 0
    while page_index < total_pages:
        data = {
            "__RequestVerificationToken": token,
            "ExecAction": "Q",
            "IndexOfPages": str(page_index),
            "Sortby": sortby,
            "KindCode": "A",
            "Year": str(CURRENT_SEASON),
            "Online": "01",
            "Position": position,
            "DefenceType": "99",
            "PageSize": str(page_size),
        }
        response = session.post(
            f"{CPBL_FETCH_BASE_URL}{OFFICIAL_SOURCE_PATHS['statistics_action']}",
            data=data,
            timeout=timeout,
            headers={"Referer": page_url},
            stream=True,
            allow_redirects=False,
        )
        try:
            response_text = _checked_response_text(response, f"CPBL recordall 第 {page_index + 1} 頁")
        finally:
            close = getattr(response, "close", None)
            if callable(close):
                close()
        raw_path = project_path(f"data/raw/cpbl_recordall_position_{position}_page_{page_index + 1}.html")
        raw_path.write_text(response_text, encoding="utf-8")
        table = parse_html_table(response_text)
        if table.empty:
            raise RuntimeError(
                f"CPBL recordall position={position} 第 {page_index + 1} 頁分頁資料不完整。"
            )
        rows.append(table)
        page_matches = re.findall(r'total-paging="(\d+)"', response_text)
        if not page_matches:
            raise RuntimeError(f"CPBL recordall position={position} 缺少分頁資訊。")
        reported_pages = int(page_matches[0])
        if reported_pages > MAX_PAGINATION_PAGES:
            raise RuntimeError(
                f"CPBL recordall position={position} 分頁數量超過安全上限：{MAX_PAGINATION_PAGES}。"
            )
        if reported_pages < 1:
            raise RuntimeError(f"CPBL recordall position={position} 分頁數量無效：{reported_pages}。")
        if page_index > 0 and reported_pages != total_pages:
            raise RuntimeError(
                f"CPBL recordall position={position} 分頁數量不一致：{total_pages} -> {reported_pages}。"
            )
        total_pages = reported_pages
        page_index += 1
    if not rows:
        raise RuntimeError(f"CPBL recordall position={position} 沒有回傳表格。")
    return pd.concat(rows, ignore_index=True)


def fetch_standings(session: requests.Session, timeout: int = 20) -> pd.DataFrame:
    html = fetch_text(session, f"{CPBL_FETCH_BASE_URL}/standings/season", timeout)
    project_path("data/raw/cpbl_standings_season.html").write_text(html, encoding="utf-8")
    try:
        tables = pd.read_html(StringIO(html))
    except (ImportError, ValueError) as exc:
        raise RuntimeError("CPBL 球隊戰績頁表格解析失敗。") from exc
    if len(tables) < 3:
        raise RuntimeError("CPBL 球隊戰績頁表格不足。")
    standings = tables[0].copy()
    pitching = tables[1].copy()
    batting = tables[2].copy()
    pitch_by_team = pitching.set_index("球隊").to_dict("index")
    bat_by_team = batting.set_index("球隊").to_dict("index")
    rows = []
    for _, row in standings.iterrows():
        _, team = parse_standing_team(row.iloc[0])
        wins, ties, losses = split_wtl(row.get("勝-和-敗", "0-0-0"))
        home_wins, home_ties, home_losses = split_wtl(row.get("主場戰績", "0-0-0"))
        away_wins, away_ties, away_losses = split_wtl(row.get("客場戰績", "0-0-0"))
        recent_wins, _, recent_losses = split_wtl(row.get("近十場戰績", "0-0-0"))
        scored = to_int(bat_by_team.get(team, {}).get("得分", 0))
        allowed = to_int(pitch_by_team.get(team, {}).get("失分", 0))
        run_diff = scored - allowed
        rows.append(
            {
                "season": CURRENT_SEASON,
                "team": team,
                "games": to_int(row.get("出賽數", 0)),
                "wins": wins,
                "losses": losses,
                "ties": ties,
                "win_pct": to_number(row.get("勝率", 0)),
                "runs_scored": scored,
                "runs_allowed": allowed,
                "run_diff": run_diff,
                "home_wins": home_wins,
                "home_losses": home_losses,
                "away_wins": away_wins,
                "away_losses": away_losses,
                "recent_wins": recent_wins,
                "recent_losses": recent_losses,
                "games_behind": 0 if normalize_space(row.get("勝差", "")) == "-" else to_number(row.get("勝差", 0)),
                "streak": normalize_space(row.get("連勝/連敗", "")),
                "source_note": "CPBL 官方目前戰績頁",
                "momentum_score": round(50 + (recent_wins - recent_losses) * 5 + run_diff / 6, 1),
            }
        )
    return pd.DataFrame(rows)


def parse_standing_team(value: Any) -> tuple[int, str]:
    text = normalize_space(value)
    match = re.match(r"^(\d+)\s+(.+)$", text)
    if not match:
        return 0, text
    return int(match.group(1)), match.group(2)


def synthetic_player_id(prefix: str, player_name: object, team: object) -> str:
    """Return a stable 10-character ID for a stats-only player."""
    if not re.fullmatch(r"[A-Z]{3}", prefix):
        raise ValueError("synthetic player ID prefix must contain three uppercase letters")
    identity = "\x1f".join(
        (prefix, normalize_space(team), normalize_space(player_name))
    ).encode("utf-8")
    digest = hashlib.sha256(identity).hexdigest()[:7].upper()
    return f"{prefix}{digest}"


def add_player_ids(stats: pd.DataFrame, roster: pd.DataFrame, prefix: str) -> pd.DataFrame:
    out = stats.merge(roster[["player_id", "player_name", "team"]], on=["player_name", "team"], how="left")
    missing = out["player_id"].isna()
    out.loc[missing, "player_id"] = [
        synthetic_player_id(prefix, row.player_name, row.team)
        for row in out.loc[missing, ["player_name", "team"]].itertuples(index=False)
    ]
    out["player_id"] = out["player_id"].astype("string")
    return out


def normalize_batters(raw: pd.DataFrame, roster: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for _, raw_row in raw.iterrows():
        _, team, player = parse_rank_team_player(raw_row.iloc[0])
        pa = to_int(raw_row.get("打席", 0))
        ab = to_int(raw_row.get("打數", 0))
        hits = to_int(raw_row.get("安打", 0))
        doubles = to_int(raw_row.get("二安", 0))
        triples = to_int(raw_row.get("三安", 0))
        home_runs = to_int(raw_row.get("全壘打", 0))
        walks = to_int(raw_row.get("四壞", 0))
        strikeouts = to_int(raw_row.get("被三振", 0))
        avg = to_number(raw_row.get("打擊率", safe_divide(hits, ab)))
        obp = to_number(raw_row.get("上壘率", 0))
        slg = to_number(raw_row.get("長打率", 0))
        ops = to_number(raw_row.get("整體攻擊指數", obp + slg))
        raw_bb_pct = normalize_space(raw_row.get("BB%", ""))
        raw_k_pct = normalize_space(raw_row.get("K%", ""))
        bb_rate = safe_divide(walks, pa) if raw_bb_pct in {"", "-", "nan", "None"} else to_number(raw_bb_pct) / 100
        k_rate = safe_divide(strikeouts, pa) if raw_k_pct in {"", "-", "nan", "None"} else to_number(raw_k_pct) / 100
        rows.append(
            {
                "season": CURRENT_SEASON,
                "player_name": player,
                "team": team,
                "position": "野手",
                "pa": pa,
                "ab": ab,
                "hits": hits,
                "doubles": doubles,
                "triples": triples,
                "home_runs": home_runs,
                "walks": walks,
                "strikeouts": strikeouts,
                "stolen_bases": to_int(raw_row.get("盜壘", 0)),
                "batting_average": avg,
                "obp": obp,
                "slg": slg,
                "ops": ops,
                "iso": round(slg - avg, 3),
                "bb_rate": round(bb_rate, 4),
                "k_rate": round(k_rate, 4),
                "hr_rate": round(safe_divide(home_runs, pa), 4),
                "bb_k_ratio": to_number(raw_row.get("保送三振比", ""), count_ratio(walks, strikeouts))
                if strikeouts
                else count_ratio(walks, strikeouts),
                "source_note": "CPBL 官方全記錄查詢",
            }
        )
    return add_player_ids(pd.DataFrame(rows), roster, "BAT")


def normalize_pitchers(raw: pd.DataFrame, roster: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for _, raw_row in raw.iterrows():
        _, team, player = parse_rank_team_player(raw_row.iloc[0])
        ip = parse_innings(raw_row.get("投球局數", 0))
        walks = to_int(raw_row.get("四壞", 0))
        strikeouts = to_int(raw_row.get("奪三振", 0))
        pa = max(to_int(raw_row.get("打席", 0)), 1)
        rows.append(
            {
                "season": CURRENT_SEASON,
                "player_name": player,
                "team": team,
                "role": "投手",
                "innings_pitched": round(ip, 3),
                "earned_runs": to_int(raw_row.get("自責分", 0)),
                "hits_allowed": to_int(raw_row.get("被安打", 0)),
                "walks": walks,
                "strikeouts": strikeouts,
                "home_runs_allowed": to_int(raw_row.get("被全壘打", 0)),
                # CPBL prints "-" when no out was recorded (ERA/WHIP undefined,
                # possibly after allowing runs); missing, not a perfect 0.00.
                "era": to_number(raw_row.get("防禦率", ""), float("nan")),
                "whip": to_number(raw_row.get("每局被上壘率", ""), float("nan")),
                "k_bb_ratio": round(count_ratio(strikeouts, walks), 2),
                "k_rate": round(safe_divide(strikeouts, pa), 4),
                "bb_rate": round(safe_divide(walks, pa), 4),
                "hr_allowed_rate": round(safe_divide(to_int(raw_row.get("被全壘打", 0)), pa), 4),
                "source_note": "CPBL 官方全記錄查詢",
            }
        )
    return add_player_ids(pd.DataFrame(rows), roster, "PIT")


def _fetch_cpbl_official_data_once(timeout: int) -> dict[str, pd.DataFrame]:
    ensure_dirs()
    session = build_cpbl_session()
    roster = fetch_roster(session, timeout=timeout)
    teams = fetch_standings(session, timeout=timeout)
    batting_raw = fetch_recordall(session, position="01", sortby="02", timeout=timeout)
    pitching_raw = fetch_recordall(session, position="02", sortby="02", timeout=timeout)
    batters = normalize_batters(batting_raw, roster)
    pitchers = normalize_pitchers(pitching_raw, roster)
    counts = {
        "球隊": teams["team"].nunique() if "team" in teams else 0,
        "現役名單": roster["player_id"].nunique() if "player_id" in roster else 0,
        "打者": batters["player_id"].nunique() if "player_id" in batters else 0,
        "投手": pitchers["player_id"].nunique() if "player_id" in pitchers else 0,
    }
    minimums = {"球隊": 6, "現役名單": 200, "打者": 50, "投手": 50}
    incomplete = [f"{label} {counts[label]}（至少應有 {minimum}）" for label, minimum in minimums.items() if counts[label] < minimum]
    if incomplete:
        raise RuntimeError(f"CPBL 官方資料筆數異常：{'；'.join(incomplete)}")
    return {
        "teams": teams,
        "roster": roster,
        "batters": batters,
        "pitchers": pitchers,
    }


def fetch_cpbl_official_data(timeout: int = 20) -> dict[str, pd.DataFrame]:
    """Fetch one internally consistent official-data snapshot.

    Individual HTTP requests already retry transient transport/status failures.
    This outer retry also covers temporary, successful-but-incomplete HTML
    responses from the official site. It never accepts a partial result: the
    last failure is still raised after the bounded retry budget is exhausted.
    """
    for attempt in range(1, PIPELINE_FETCH_ATTEMPTS + 1):
        try:
            return _fetch_cpbl_official_data_once(timeout)
        except OfficialSourceBlockedError:
            raise
        except (requests.RequestException, RuntimeError) as exc:
            if attempt == PIPELINE_FETCH_ATTEMPTS:
                error_type = TemporaryOfficialSourceError if is_temporary_transport_error(exc) else RuntimeError
                raise error_type(
                    "CPBL 官方資料擷取在 "
                    f"{PIPELINE_FETCH_ATTEMPTS} 次嘗試後仍失敗：{exc}"
                ) from exc
            sleep(attempt)
    raise AssertionError("unreachable")
