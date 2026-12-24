#!/usr/bin/env python3
"""Brawl Stars club tracker updater for GitHub Actions.

Uses only the Python standard library so no pip dependencies are required.
Stores internal tracking state in data/state.json and writes public dashboard
data to data.json at the repository root.
"""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

try:
    from zoneinfo import ZoneInfo
except ImportError:  # pragma: no cover
    ZoneInfo = None  # type: ignore[assignment]

ROOT_DIR = Path(__file__).resolve().parent.parent
STATE_PATH = ROOT_DIR / "data" / "state.json"
RANK_RECORDS_PATH = ROOT_DIR / "data" / "rank-records.json"
PUBLIC_DATA_PATH = ROOT_DIR / "data.json"

DEFAULT_API_BASE = "https://bsproxy.royaleapi.dev/v1"
DEFAULT_BSINFO_API_BASE = "https://api.bsinfox.com"
DEFAULT_TIMEZONE = "Europe/Moscow"
LOCKED_CLUB_TAG = "#RUGLU82Q"
ROLE_ORDER = {
    "president": 0,
    "vicePresident": 1,
    "senior": 2,
    "member": 3,
}
RANKED_TYPES = {"soloranked", "teamranked"}
MAX_RANKED_TIER = 22
RANKED_SCHEMA_VERSION = 3


def load_timezone(tz_name: str):
    """Resolve IANA timezone with a safe fallback for minimal environments."""
    if ZoneInfo is not None:
        try:
            return ZoneInfo(tz_name)
        except Exception:
            pass
    if tz_name == "Europe/Moscow":
        return timezone(timedelta(hours=3), name="MSK")
    return timezone.utc


def normalize_tag(raw_tag: str) -> str:
    tag = raw_tag.strip().upper().replace("O", "0")
    if not tag.startswith("#"):
        tag = f"#{tag}"
    return tag


def encode_tag(tag: str) -> str:
    return urllib.parse.quote(normalize_tag(tag), safe="")


def env_bool(name: str, default: bool = True) -> bool:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def fetch_json(
    url: str,
    token: str | None = None,
    timeout: int = 20,
    retries: int = 2,
) -> dict[str, Any]:
    headers = {
        "Accept": "application/json",
        "User-Agent": "SnapGsClubTracker/1.0 (+https://github.com/Loloshtom/SnapGs)",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    last_error: Exception | None = None

    for attempt in range(retries + 1):
        req = urllib.request.Request(url, headers=headers, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                body = resp.read().decode("utf-8")
                return json.loads(body)
        except urllib.error.HTTPError as exc:
            error_body = exc.read().decode("utf-8", errors="replace")
            if exc.code in {429, 500, 502, 503, 504} and attempt < retries:
                time.sleep(1.5 * (attempt + 1))
                last_error = exc
                continue
            raise RuntimeError(
                f"HTTP {exc.code} for {url}: {error_body[:300]}"
            ) from exc
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            last_error = exc
            if attempt < retries:
                time.sleep(1.5 * (attempt + 1))
                continue
            raise RuntimeError(f"Request failed for {url}: {exc}") from exc

    raise RuntimeError(f"Request failed for {url}: {last_error}")


def fetch_bsinfo_ranked(bsinfo_base: str, player_tag: str) -> dict[str, int | None] | None:
    """Fetch exact current/season/all-time Ranked tier & Elo from BSInfo public API."""
    clean = normalize_tag(player_tag).lstrip("#")
    url = f"{bsinfo_base}/player/{urllib.parse.quote(clean, safe='')}"
    payload = fetch_json(url, token=None, timeout=15, retries=1)
    data = payload.get("data") if isinstance(payload, dict) else None
    ranked = data.get("ranked") if isinstance(data, dict) else None
    if not isinstance(ranked, dict):
        return None

    def clean_tier(val: Any) -> int | None:
        return val if isinstance(val, int) and 1 <= val <= MAX_RANKED_TIER else None

    def clean_elo(val: Any) -> int | None:
        return val if isinstance(val, int) and val >= 0 else None

    return {
        "currentTier": clean_tier(ranked.get("currentRank")),
        "currentElo": clean_elo(ranked.get("currentElo")),
        "seasonHighestTier": clean_tier(ranked.get("seasonHighestRank")),
        "seasonHighestElo": clean_elo(ranked.get("seasonHighestElo")),
        "highestTier": clean_tier(ranked.get("highestRank")),
        "highestElo": clean_elo(ranked.get("highestElo")),
    }


def load_rank_records() -> dict[str, dict[str, Any]]:
    """Load optional seeded Ranked records from data/rank-records.json.

    Supports either:
      { "#TAG": 20 }
    or:
      { "#TAG": { "tier": 20, "elo": 10320, "currentTier": 18, "currentElo": 7900 } }
    """
    if not RANK_RECORDS_PATH.exists():
        return {}
    try:
        raw = json.loads(RANK_RECORDS_PATH.read_text(encoding="utf-8"))
    except Exception as exc:
        print(f"[warn] Could not read {RANK_RECORDS_PATH}: {exc}", file=sys.stderr)
        return {}

    if not isinstance(raw, dict):
        return {}

    def clean_tier(val: Any) -> int | None:
        return val if isinstance(val, int) and 1 <= val <= MAX_RANKED_TIER else None

    def clean_elo(val: Any) -> int | None:
        return val if isinstance(val, int) and val >= 0 else None

    parsed: dict[str, dict[str, int | None]] = {}
    for k, v in raw.items():
        if not isinstance(k, str):
            continue
        tag = normalize_tag(k)
        tier: int | None = None
        elo: int | None = None
        current_tier: int | None = None
        current_elo: int | None = None
        if isinstance(v, int):
            tier = clean_tier(v)
        elif isinstance(v, dict):
            tier = clean_tier(v.get("tier"))
            elo = clean_elo(v.get("elo"))
            current_tier = clean_tier(v.get("currentTier"))
            current_elo = clean_elo(v.get("currentElo"))
        if any(x is not None for x in (tier, elo, current_tier, current_elo)):
            parsed[tag] = {
                "tier": tier,
                "elo": elo,
                "currentTier": current_tier,
                "currentElo": current_elo,
            }
    return parsed


def load_state() -> dict[str, Any]:
    if not STATE_PATH.exists():
        return {}
    try:
        data = json.loads(STATE_PATH.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            return data
    except Exception as exc:
        print(f"[warn] Could not read {STATE_PATH}: {exc}", file=sys.stderr)
    return {}


def save_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def get_week_key(dt: datetime) -> str:
    iso = dt.isocalendar()
    return f"{iso.year}-W{iso.week:02d}"


def get_day_key(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%d")


def get_season_key(dt: datetime) -> str:
    return dt.strftime("%Y-%m")


def is_ranked_entry(entry: dict[str, Any]) -> bool:
    """Return True only for genuine Ranked Mode matches (Power League).

    IMPORTANT: In Supercell's official Brawl Stars API, `battle.type == "ranked"`
    denotes normal TROPHY LADDER matches — NOT competitive Ranked Mode!
    Competitive Ranked Mode matches use `soloRanked` or `teamRanked` and never
    include `trophyChange`.
    """
    battle = entry.get("battle") or {}
    if battle.get("trophyChange") is not None:
        return False
    btype = str(battle.get("type") or "").lower()
    return btype in RANKED_TYPES


def extract_player_ranked_tier(entry: dict[str, Any], player_tag: str) -> int | None:
    """Extract Ranked tier (1..22) from a ranked battlelog entry when present.

    In Brawl Stars official battlelog responses for soloRanked/teamRanked matches,
    `brawler.trophies` holds the player's Ranked tier index (1 = Bronze I .. 22 = Pro)
    rather than ladder trophies. Returns None if unavailable or out of range.
    """
    if not is_ranked_entry(entry):
        return None
    battle = entry.get("battle") or {}
    teams = battle.get("teams")
    if not isinstance(teams, list):
        return None

    target = normalize_tag(player_tag)
    for team in teams:
        if not isinstance(team, list):
            continue
        for member in team:
            if not isinstance(member, dict):
                continue
            mtag = member.get("tag")
            if mtag and normalize_tag(str(mtag)) == target:
                brawler = member.get("brawler") or {}
                raw_tier = brawler.get("trophies")
                if isinstance(raw_tier, int) and 1 <= raw_tier <= MAX_RANKED_TIER:
                    return raw_tier
                return None
    return None


def analyze_battlelog(
    items: list[dict[str, Any]],
    player_tag: str,
    last_battle_time: str,
) -> dict[str, Any]:
    """Process battlelog items strictly newer than last_battle_time.

    Also inspects the full list to detect the latest observed Ranked tier so
    newly initialized players get their current tier immediately without
    double-counting historical matches.
    """
    new_battles = 0
    new_wins = 0
    ranked_new_battles = 0
    ranked_new_wins = 0
    newest_time = last_battle_time
    latest_ranked_tier: int | None = None
    latest_ranked_time = ""
    peak_ranked_tier: int | None = None
    battle_types_seen: dict[str, int] = {}
    ranked_tiers_seen: list[int] = []

    for entry in items:
        battle = entry.get("battle") or {}
        btype = str(battle.get("type") or "unknown")
        battle_types_seen[btype] = battle_types_seen.get(btype, 0) + 1

        battle_time = str(entry.get("battleTime") or "")
        if not battle_time:
            continue
        if battle_time > newest_time:
            newest_time = battle_time

        tier = extract_player_ranked_tier(entry, player_tag)
        if tier is not None:
            ranked_tiers_seen.append(tier)
            if battle_time > latest_ranked_time:
                latest_ranked_time = battle_time
                latest_ranked_tier = tier
            if peak_ranked_tier is None or tier > peak_ranked_tier:
                peak_ranked_tier = tier

        if last_battle_time and battle_time > last_battle_time:
            new_battles += 1
            won = is_win(entry)
            if won:
                new_wins += 1
            if is_ranked_entry(entry):
                ranked_new_battles += 1
                if won:
                    ranked_new_wins += 1

    return {
        "new_battles": new_battles,
        "new_wins": new_wins,
        "ranked_new_battles": ranked_new_battles,
        "ranked_new_wins": ranked_new_wins,
        "newest_time": newest_time,
        "latest_ranked_tier": latest_ranked_tier,
        "peak_ranked_tier": peak_ranked_tier,
        "battle_types_seen": battle_types_seen,
        "ranked_tiers_seen": ranked_tiers_seen,
    }


def is_win(entry: dict[str, Any]) -> bool:
    battle = entry.get("battle") or {}
    result = battle.get("result")
    if result == "victory":
        return True

    mode = str(battle.get("mode") or "").lower()
    rank = battle.get("rank")
    if isinstance(rank, int):
        if "duoshowdown" in mode:
            return rank <= 2
        if "trioshowdown" in mode:
            return rank <= 2
        if "showdown" in mode:
            return rank <= 4
        return rank == 1
    return False


def count_new_battles(
    items: list[dict[str, Any]],
    last_battle_time: str,
) -> tuple[int, int, str]:
    """Count battles strictly newer than last_battle_time.

    Brawl Stars battleTime strings use YYYYMMDDTHHMMSS.000Z format, so plain
    lexicographical comparison accurately orders events chronologically.
    """
    result = analyze_battlelog(items, "", last_battle_time)
    return result["new_battles"], result["new_wins"], result["newest_time"]


def fetch_club_and_members(
    api_base: str,
    club_tag: str,
    token: str,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    encoded = encode_tag(club_tag)
    club = fetch_json(f"{api_base}/clubs/{encoded}", token)
    members = club.get("members")

    if not isinstance(members, list):
        members_resp = fetch_json(f"{api_base}/clubs/{encoded}/members", token)
        members = members_resp.get("items", [])

    if not isinstance(members, list) or len(members) == 0:
        raise RuntimeError(
            "API returned an empty member list; aborting to avoid wiping history."
        )

    return club, members


def update_tracker() -> None:
    token = (os.getenv("BRAWL_STARS_TOKEN") or "").strip()
    api_base = (os.getenv("API_BASE_URL") or DEFAULT_API_BASE).strip().rstrip("/")
    bsinfo_base = (os.getenv("BSINFO_API_BASE") or DEFAULT_BSINFO_API_BASE).strip().rstrip("/")
    tz_name = (os.getenv("TIMEZONE") or DEFAULT_TIMEZONE).strip()
    fetch_battlelogs = env_bool("FETCH_BATTLELOGS", True)
    fetch_bsinfo = env_bool("FETCH_BSINFO", True)

    if not token:
        raise SystemExit("Error: BRAWL_STARS_TOKEN environment variable is required.")

    club_tag = normalize_tag(LOCKED_CLUB_TAG)
    tz = load_timezone(tz_name)
    now = datetime.now(tz)
    now_iso = now.isoformat(timespec="seconds")
    day_key = get_day_key(now)
    week_key = get_week_key(now)
    season_key = get_season_key(now)

    print(f"[info] Fetching club {club_tag} via {api_base} ({day_key}, {week_key}, season {season_key})")
    club_data, raw_members = fetch_club_and_members(api_base, club_tag, token)

    state = load_state()
    seeded_records = load_rank_records()
    same_club = state.get("clubTag") == club_tag
    prev_day = state.get("dayKey") if same_club else day_key
    prev_week = state.get("weekKey") if same_club else week_key
    prev_season = state.get("seasonKey") if same_club else season_key
    prev_members: dict[str, Any] = state.get("members", {}) if same_club else {}

    day_rolled_over = prev_day != day_key
    week_rolled_over = prev_week != week_key
    season_rolled_over = prev_season != season_key
    reset_ranked_cache = int(state.get("rankedSchemaVersion") or 1) < RANKED_SCHEMA_VERSION

    if day_rolled_over:
        print(f"[info] Day rollover detected: {prev_day} -> {day_key}")
    if week_rolled_over:
        print(f"[info] Week rollover detected: {prev_week} -> {week_key}")
    if season_rolled_over:
        print(f"[info] Season rollover detected: {prev_season} -> {season_key}")
    if reset_ranked_cache:
        print(f"[info] Ranked schema upgraded to v{RANKED_SCHEMA_VERSION}: rebuilding ranked tiers cleanly.")

    archive: dict[str, Any] = state.get("archive", {}) if same_club else {}

    current_tags = {normalize_tag(m["tag"]) for m in raw_members if "tag" in m}
    removed_tags = sorted(set(prev_members.keys()) - current_tags)
    if removed_tags:
        print(f"[info] Removing {len(removed_tags)} departed player(s): {', '.join(removed_tags)}")

    next_members_state: dict[str, Any] = {}
    public_members: list[dict[str, Any]] = []
    added_count = 0

    for member in raw_members:
        tag = normalize_tag(member["tag"])
        name = str(member.get("name") or tag)
        role = str(member.get("role") or "member")
        trophies = int(member.get("trophies") or 0)
        name_color = str(member.get("nameColor") or "0xffffffff")
        icon = member.get("icon") or {}
        icon_id = int(icon.get("id") or 28000000)

        prev = prev_members.get(tag)
        old = archive.pop(tag, None)
        if prev is None and old:
            # Игрок вернулся: прогресс сохраняем, день и неделю начинаем заново.
            gain = old.get("trophies", old["initialTrophies"]) - old["initialTrophies"]
            prev = {**old, "initialTrophies": trophies - gain,
                    "dailyStartTrophies": trophies, "weeklyStartTrophies": trophies,
                    "rankedDayStartTier": None, "rankedDayStartElo": None}
            for key in ("dailyBattles", "dailyWins", "weeklyBattles", "weeklyWins",
                        "rankedDailyBattles", "rankedDailyWins"):
                prev[key] = 0
            if old.get("seasonKey") != season_key:
                prev["rankedSeasonBattles"] = prev["rankedSeasonWins"] = 0
        is_new = prev is None

        if is_new:
            added_count += 1
            joined_at = now_iso
            initial_trophies = trophies
            daily_start = trophies
            weekly_start = trophies
            weekly_battles = 0
            weekly_wins = 0
            all_time_battles = 0
            all_time_wins = 0
            daily_battles = 0
            daily_wins = 0
            ranked_tier: int | None = None
            ranked_day_start_tier: int | None = None
            ranked_season_tier: int | None = None
            ranked_season_elo: int | None = None
            ranked_day_start_elo: int | None = None
            ranked_peak_tier: int | None = None
            ranked_peak_elo: int | None = None
            ranked_elo_exact = False
            ranked_daily_battles = 0
            ranked_daily_wins = 0
            ranked_season_battles = 0
            ranked_season_wins = 0
            ranked_all_time_battles = 0
            ranked_all_time_wins = 0
            last_battle_time = ""
        else:
            joined_at = str(prev.get("joinedAt") or now_iso)
            initial_trophies = int(
                prev.get("initialTrophies", prev.get("weeklyStartTrophies", trophies))
            )
            daily_start = trophies if day_rolled_over else int(prev.get("dailyStartTrophies", trophies))
            weekly_start = trophies if week_rolled_over else int(prev.get("weeklyStartTrophies", trophies))
            weekly_battles = 0 if week_rolled_over else int(prev.get("weeklyBattles", 0))
            weekly_wins = 0 if week_rolled_over else int(prev.get("weeklyWins", 0))
            all_time_battles = int(prev.get("allTimeBattles", prev.get("weeklyBattles", 0)))
            all_time_wins = int(prev.get("allTimeWins", prev.get("weeklyWins", 0)))
            daily_battles = 0 if day_rolled_over else int(prev.get("dailyBattles", 0))
            daily_wins = 0 if day_rolled_over else int(prev.get("dailyWins", 0))
            ranked_tier = None if reset_ranked_cache else prev.get("rankedTier")
            ranked_season_tier = (
                None if (season_rolled_over or reset_ranked_cache) else prev.get("rankedSeasonTier")
            )
            ranked_season_elo = (
                None if (season_rolled_over or reset_ranked_cache) else prev.get("rankedSeasonElo")
            )
            ranked_day_start_tier = (
                None
                if reset_ranked_cache
                else (ranked_tier if day_rolled_over else prev.get("rankedDayStartTier"))
            )
            ranked_day_start_elo = (
                None
                if reset_ranked_cache
                else (ranked_season_elo if day_rolled_over else prev.get("rankedDayStartElo"))
            )
            ranked_peak_tier = None if reset_ranked_cache else prev.get("rankedPeakTier")
            ranked_peak_elo = None if reset_ranked_cache else prev.get("rankedPeakElo")
            ranked_elo_exact = (
                False if reset_ranked_cache else bool(prev.get("rankedEloExact", False))
            )
            ranked_daily_battles = (
                0 if (day_rolled_over or reset_ranked_cache) else int(prev.get("rankedDailyBattles", 0))
            )
            ranked_daily_wins = (
                0 if (day_rolled_over or reset_ranked_cache) else int(prev.get("rankedDailyWins", 0))
            )
            ranked_season_battles = (
                0
                if (season_rolled_over or reset_ranked_cache)
                else int(prev.get("rankedSeasonBattles", 0))
            )
            ranked_season_wins = (
                0
                if (season_rolled_over or reset_ranked_cache)
                else int(prev.get("rankedSeasonWins", 0))
            )
            ranked_all_time_battles = (
                0 if reset_ranked_cache else int(prev.get("rankedAllTimeBattles", 0))
            )
            ranked_all_time_wins = (
                0 if reset_ranked_cache else int(prev.get("rankedAllTimeWins", 0))
            )
            last_battle_time = str(prev.get("lastBattleTime") or "")

        if fetch_battlelogs:
            try:
                battlelog_url = f"{api_base}/players/{encode_tag(tag)}/battlelog"
                battlelog = fetch_json(battlelog_url, token, timeout=15, retries=1)
                items = battlelog.get("items") or []
                if isinstance(items, list):
                    res = analyze_battlelog(items, tag, last_battle_time)
                    if not last_battle_time:
                        # First sighting: baseline at latest battle so past matches aren't counted,
                        # while still capturing the player's latest known Ranked tier.
                        last_battle_time = res["newest_time"]
                    else:
                        weekly_battles += res["new_battles"]
                        all_time_battles += res["new_battles"]
                        daily_battles += res["new_battles"]
                        weekly_wins += res["new_wins"]
                        all_time_wins += res["new_wins"]
                        daily_wins += res["new_wins"]
                        ranked_daily_battles += res["ranked_new_battles"]
                        ranked_daily_wins += res["ranked_new_wins"]
                        ranked_season_battles += res["ranked_new_battles"]
                        ranked_season_wins += res["ranked_new_wins"]
                        ranked_all_time_battles += res["ranked_new_battles"]
                        ranked_all_time_wins += res["ranked_new_wins"]
                        last_battle_time = res["newest_time"]

                    if res["latest_ranked_tier"] is not None:
                        latest_tier = res["latest_ranked_tier"]
                        ranked_tier = latest_tier
                        ranked_season_tier = latest_tier
                        if ranked_day_start_tier is None:
                            ranked_day_start_tier = latest_tier
                    if res["peak_ranked_tier"] is not None:
                        peak_seen = res["peak_ranked_tier"]
                        if ranked_peak_tier is None or peak_seen > ranked_peak_tier:
                            ranked_peak_tier = peak_seen
                    print(
                        f"[ranked] {name} ({tag}): types={res['battle_types_seen']} "
                        f"tiers={res['ranked_tiers_seen'][:8]}"
                    )
            except Exception as exc:
                print(f"[warn] Battlelog fetch failed for {name} ({tag}): {exc}", file=sys.stderr)
            time.sleep(0.08)

        bsinfo_data: dict[str, int | None] | None = None
        if fetch_bsinfo:
            try:
                bsinfo_data = fetch_bsinfo_ranked(bsinfo_base, tag)
            except Exception as exc:
                print(f"[warn] BSInfo fetch failed for {name} ({tag}): {exc}", file=sys.stderr)
            time.sleep(0.22)

        if bsinfo_data:
            cur_t = bsinfo_data.get("currentTier")
            cur_e = bsinfo_data.get("currentElo")
            high_t = bsinfo_data.get("highestTier")
            high_e = bsinfo_data.get("highestElo")

            if isinstance(cur_t, int):
                ranked_tier = cur_t
                ranked_season_tier = cur_t
                if ranked_day_start_tier is None:
                    ranked_day_start_tier = cur_t
            if isinstance(cur_e, int):
                ranked_season_elo = cur_e
                ranked_elo_exact = True
                if ranked_day_start_elo is None:
                    ranked_day_start_elo = cur_e
            if isinstance(high_t, int):
                if ranked_peak_tier is None or high_t > ranked_peak_tier:
                    ranked_peak_tier = high_t
            if isinstance(high_e, int):
                if ranked_peak_elo is None or high_e > ranked_peak_elo:
                    ranked_peak_elo = high_e
                ranked_elo_exact = True

        # Fallback seed file (only fills missing values or raises peaks)
        seed = seeded_records.get(tag)
        if seed and not bsinfo_data:
            seed_tier = seed.get("tier")
            if isinstance(seed_tier, int) and (
                ranked_peak_tier is None or seed_tier > ranked_peak_tier
            ):
                ranked_peak_tier = seed_tier
            seed_elo = seed.get("elo")
            if isinstance(seed_elo, int) and (
                ranked_peak_elo is None or seed_elo > ranked_peak_elo
            ):
                ranked_peak_elo = seed_elo
            seed_cur_tier = seed.get("currentTier")
            if ranked_season_tier is None and isinstance(seed_cur_tier, int):
                ranked_season_tier = seed_cur_tier
            if ranked_tier is None and isinstance(seed_cur_tier, int):
                ranked_tier = seed_cur_tier
            if ranked_day_start_tier is None and isinstance(seed_cur_tier, int):
                ranked_day_start_tier = seed_cur_tier
            seed_cur_elo = seed.get("currentElo")
            if (
                ranked_season_elo is None
                and isinstance(seed_cur_elo, int)
                and ranked_season_tier == seed_cur_tier
            ):
                ranked_season_elo = seed_cur_elo
                if ranked_day_start_elo is None:
                    ranked_day_start_elo = seed_cur_elo

        daily_gain = trophies - daily_start
        weekly_gain = trophies - weekly_start
        all_time_gain = trophies - initial_trophies
        daily_winrate = (
            round((daily_wins / daily_battles) * 100) if daily_battles > 0 else None
        )
        weekly_winrate = (
            round((weekly_wins / weekly_battles) * 100) if weekly_battles > 0 else None
        )
        all_time_winrate = (
            round((all_time_wins / all_time_battles) * 100) if all_time_battles > 0 else None
        )
        ranked_daily_delta = (
            ranked_tier - ranked_day_start_tier
            if isinstance(ranked_tier, int) and isinstance(ranked_day_start_tier, int)
            else None
        )
        ranked_daily_elo_delta = (
            ranked_season_elo - ranked_day_start_elo
            if isinstance(ranked_season_elo, int) and isinstance(ranked_day_start_elo, int)
            else None
        )

        next_members_state[tag] = {
            "name": name,
            "trophies": trophies,
            "joinedAt": joined_at,
            "initialTrophies": initial_trophies,
            "dailyStartTrophies": daily_start,
            "weeklyStartTrophies": weekly_start,
            "dailyBattles": daily_battles,
            "dailyWins": daily_wins,
            "weeklyBattles": weekly_battles,
            "weeklyWins": weekly_wins,
            "allTimeBattles": all_time_battles,
            "allTimeWins": all_time_wins,
            "rankedTier": ranked_tier,
            "rankedDayStartTier": ranked_day_start_tier,
            "rankedSeasonTier": ranked_season_tier,
            "rankedSeasonElo": ranked_season_elo,
            "rankedDayStartElo": ranked_day_start_elo,
            "rankedPeakTier": ranked_peak_tier,
            "rankedPeakElo": ranked_peak_elo,
            "rankedEloExact": ranked_elo_exact,
            "rankedDailyBattles": ranked_daily_battles,
            "rankedDailyWins": ranked_daily_wins,
            "rankedSeasonBattles": ranked_season_battles,
            "rankedSeasonWins": ranked_season_wins,
            "rankedAllTimeBattles": ranked_all_time_battles,
            "rankedAllTimeWins": ranked_all_time_wins,
            "lastBattleTime": last_battle_time,
        }

        public_members.append(
            {
                "tag": tag,
                "name": name,
                "role": role,
                "iconId": icon_id,
                "nameColor": name_color,
                "trophies": trophies,
                "joinedAt": joined_at,
                "initialTrophies": initial_trophies,
                "allTimeGain": all_time_gain,
                "allTimeBattles": all_time_battles,
                "allTimeWins": all_time_wins,
                "allTimeWinrate": all_time_winrate,
                "dailyStartTrophies": daily_start,
                "dailyGain": daily_gain,
                "dailyBattles": daily_battles,
                "dailyWins": daily_wins,
                "dailyWinrate": daily_winrate,
                "weeklyStartTrophies": weekly_start,
                "weeklyGain": weekly_gain,
                "weeklyBattles": weekly_battles,
                "weeklyWins": weekly_wins,
                "weeklyWinrate": weekly_winrate,
                "rankedTier": ranked_tier,
                "rankedSeasonTier": ranked_season_tier,
                "rankedSeasonElo": ranked_season_elo,
                "rankedPeakTier": ranked_peak_tier,
                "rankedPeakElo": ranked_peak_elo,
                "rankedEloExact": ranked_elo_exact,
                "rankedDailyDelta": ranked_daily_delta,
                "rankedDailyEloDelta": ranked_daily_elo_delta,
                "rankedDailyBattles": ranked_daily_battles,
                "rankedDailyWins": ranked_daily_wins,
                "rankedSeasonBattles": ranked_season_battles,
                "rankedSeasonWins": ranked_season_wins,
                "rankedAllTimeBattles": ranked_all_time_battles,
                "rankedAllTimeWins": ranked_all_time_wins,
            }
        )

    public_members.sort(
        key=lambda m: (-m["trophies"], ROLE_ORDER.get(m["role"], 99), m["name"].lower())
    )

    total_trophies = int(club_data.get("trophies") or sum(m["trophies"] for m in public_members))
    total_daily_gain = sum(m["dailyGain"] for m in public_members)
    total_weekly_gain = sum(m["weeklyGain"] for m in public_members)
    total_all_time_gain = sum(m["allTimeGain"] for m in public_members)
    total_weekly_battles = sum(m["weeklyBattles"] for m in public_members)
    active_today = sum(1 for m in public_members if m["dailyGain"] != 0 or m["dailyBattles"] > 0)

    for tag in removed_tags:
        archive[tag] = {**prev_members[tag], "seasonKey": prev_season}

    history_path = ROOT_DIR / "history.json"
    history = json.loads(history_path.read_text(encoding="utf-8")) if history_path.exists() else {}
    for m in public_members:
        days = history.setdefault(m["tag"], {})
        days[day_key] = m["trophies"]
        for old_day in sorted(days)[:-90]:
            del days[old_day]

    next_state = {
        "archive": archive,
        "clubTag": club_tag,
        "timezone": tz_name,
        "dayKey": day_key,
        "weekKey": week_key,
        "seasonKey": season_key,
        "rankedSchemaVersion": RANKED_SCHEMA_VERSION,
        "updatedAt": now_iso,
        "members": next_members_state,
    }

    public_payload = {
        "isDemo": False,
        "updatedAt": now_iso,
        "timezone": tz_name,
        "dayKey": day_key,
        "weekKey": week_key,
        "seasonKey": season_key,
        "battlelogsEnabled": fetch_battlelogs,
        "club": {
            "tag": club_tag,
            "name": str(club_data.get("name") or club_tag),
            "description": str(club_data.get("description") or ""),
            "type": str(club_data.get("type") or "open"),
            "badgeId": int(club_data.get("badgeId") or 8000000),
            "requiredTrophies": int(club_data.get("requiredTrophies") or 0),
            "trophies": total_trophies,
            "memberCount": len(public_members),
        },
        "summary": {
            "totalTrophies": total_trophies,
            "totalDailyGain": total_daily_gain,
            "totalWeeklyGain": total_weekly_gain,
            "totalAllTimeGain": total_all_time_gain,
            "totalWeeklyBattles": total_weekly_battles,
            "activeToday": active_today,
        },
        "members": public_members,
    }

    save_json(STATE_PATH, next_state)
    save_json(PUBLIC_DATA_PATH, public_payload)
    save_json(history_path, history)

    print(
        f"[ok] Updated {len(public_members)} members "
        f"(+{added_count} joined, -{len(removed_tags)} left). "
        f"Daily net: {total_daily_gain:+d}, Weekly net: {total_weekly_gain:+d}, "
        f"Weekly battles: {total_weekly_battles}."
    )


if __name__ == "__main__":
    update_tracker()
