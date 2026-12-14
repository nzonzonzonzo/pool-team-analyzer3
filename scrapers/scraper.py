#!/usr/bin/env python3
"""
Scrape player stats and match results from the Amsterdam Billiards 8-ball league.

Needs LEAGUE_USER and LEAGUE_PASSWORD (prompts for them in a terminal).
Run from the repo root:  python scrapers/scraper.py
"""
import getpass
import json
import os
import re
import sys
import time
from datetime import date, datetime
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

BASE = "https://leagues.amsterdambilliards.com"
SIGN_IN = f"{BASE}/players/sign_in"
LEAGUE = f"{BASE}/leagues/team_eight"
DATA_DIR = "public/data"
DELAY = 1  # seconds between requests

SEASONS = {"Spring": ("01-15", "05-19"), "Summer": ("05-21", "09-18"), "Fall": ("09-19", "01-14")}


# ---------- Signing in and fetching ----------

def soup_of(html):
    return BeautifulSoup(html, "html.parser")


def credential(name, prompt):
    value = os.environ.get(name)
    if value:
        return value
    if not sys.stdin.isatty():
        sys.exit(f"{name} is not set.")
    return prompt()


def login():
    session = requests.Session()
    session.headers["User-Agent"] = "pool-stats-scraper"
    page = session.get(SIGN_IN, timeout=30)
    page.raise_for_status()

    password_field = soup_of(page.text).select_one("form input[type=password]")
    if not password_field:
        sys.exit("No login form found.")
    form = password_field.find_parent("form")
    data = {i["name"]: i.get("value", "") for i in form.select("input[type=hidden][name]")}
    user_field = form.select_one("input[type=email][name], input[type=text][name]")
    data[user_field["name"]] = credential("LEAGUE_USER", lambda: input("Username or email: "))
    data[password_field["name"]] = credential("LEAGUE_PASSWORD", getpass.getpass)

    result = session.post(urljoin(SIGN_IN, form.get("action", SIGN_IN)),
                          data=data, headers={"Referer": SIGN_IN}, timeout=30)
    if not result.ok or "/players/sign_in" in result.url:
        sys.exit(f"Login failed (status {result.status_code}).")
    return session


def fetch(session, url):
    time.sleep(DELAY)
    response = session.get(url, timeout=30)
    response.raise_for_status()
    if "/players/sign_in" in response.url:
        sys.exit("Session expired: redirected to the login page.")
    return response.text


# ---------- Parsing ----------

def parse_divisions(html):
    """Return {team_id: division name} from the standings page."""
    divisions = {}
    for table in soup_of(html).select("table.division-standings"):
        name = table.tr.get_text(" ", strip=True)
        for link in table.select('a[href*="/teams/"]'):
            divisions[link["href"].rsplit("/", 1)[-1]] = name
    return divisions


def parse_teams(html):
    """Return {team_id: team name} from the rosters page."""
    links = soup_of(html).select('table.team-roster th.title a[href*="/teams/"]')
    return {a["href"].rsplit("/", 1)[-1]: a.get_text(strip=True) for a in links}


def parse_players(html, team, division):
    """Player records from a team page. Wins and losses are racks, not matches."""
    players = []
    for row in soup_of(html).select("table.team-roster tr"):
        link = row.select_one('a[href*="/players/"]')
        if not link:
            continue
        cells = [c.get_text(" ", strip=True) for c in row.find_all("td")]
        # name, HCP, doubles, racks won/lost/total, matches won/lost/total
        if len(cells) != 9:
            sys.exit(f"The roster table for {team} has changed layout.")
        wins, losses = int(cells[3]), int(cells[4])
        total = wins + losses
        percentage = round(wins / total * 100, 1) if total else 0
        players.append({
            "team": team,
            "name": link.get_text(strip=True),
            "handicap": int(re.search(r"\d+", cells[1]).group()),
            "wins": wins,
            "losses": losses,
            "total": total,
            "winPercentage": f"{percentage}%",
            "division": division,
        })
    return players


def parse_schedule(html, today):
    """Return {matchup_id: ISO date} for matchups dated today or earlier."""
    matchups = {}
    for row in soup_of(html).select("table.match-history tr"):
        week = row.select_one('a[href*="/season_weeks/"]')
        matchup = row.select_one('a[href*="/matchups/"]')
        if not week or not matchup:
            continue
        year, month, day = map(int, week["href"].rstrip("/").split("/")[-3:])
        played = date(year, month, day)
        if played <= today:
            matchups[matchup["href"].rsplit("/", 1)[-1]] = played.isoformat()
    return matchups


def parse_matchup(html, match_date, season_id):
    """Return one record per individual match. Home is the left-hand side."""
    table = soup_of(html).select_one("table.team-matchup-result")
    if not table:
        return []  # no result entered yet

    header = table.tr.select("th.team-name a")
    home_team, away_team = header[0].get_text(strip=True), header[-1].get_text(strip=True)

    matches = []
    for row in table.select("tr[data-result-id]"):
        names = row.select("td.player-name")
        scores = row.select("td.games-won")
        flags = row.select("td.got-the-dub")
        ratings = row.select("td.handicap")
        if not all(len(x) == 2 for x in (names, scores, flags, ratings)):
            print(f"  Skipped an unexpected row (result {row['data-result-id']})")
            continue

        links = [cell.find("a") for cell in names]
        home, away = [(a or cell).get_text(" ", strip=True) for a, cell in zip(links, names)]
        home_score, away_score = [int(c.get_text(strip=True) or 0) for c in scores]
        home_hcp, away_hcp = [
            int(m.group()) if (m := re.search(r"\d+", c.get_text())) else None for c in ratings
        ]

        if flags[0].get_text(strip=True) == "W":
            winner, winner_team, winner_hcp = home, home_team, home_hcp
        elif flags[1].get_text(strip=True) == "W":
            winner, winner_team, winner_hcp = away, away_team, away_hcp
        else:
            winner, winner_team, winner_hcp = "Tie", "Tie", None

        # A 5-0 shutout is a real result, so a zero score alone is not a forfeit
        forfeit = (
            not all(links)
            or "forfeit" in str(row).lower()
            or (home_score == 0 and away_score == 0)
        )

        matches.append({
            "homeTeam": home_team, "awayTeam": away_team,
            "homePlayer": home, "homeHCP": home_hcp, "homeScore": home_score,
            "awayPlayer": away, "awayHCP": away_hcp, "awayScore": away_score,
            "date": match_date,
            "forfeit": forfeit,
            "tiebreaker": "is-tiebreaker" in row.get("class", []),
            "winner": winner, "winnerTeam": winner_team, "winnerHCP": winner_hcp,
            "seasonId": season_id,
        })
    return matches


def app_date(iso_date):
    """'2026-09-30' -> 'September 30th', the format the app parses."""
    d = date.fromisoformat(iso_date)
    suffix = "th" if 11 <= d.day <= 13 else {1: "st", 2: "nd", 3: "rd"}.get(d.day % 10, "th")
    return f"{d:%B} {d.day}{suffix}"


def mirrored(match):
    """The same match listed from the other team's side."""
    other = dict(match)
    for key in ("Team", "Player", "HCP", "Score"):
        other[f"home{key}"], other[f"away{key}"] = match[f"away{key}"], match[f"home{key}"]
    return other


# ---------- Seasons and saving ----------

def current_season(today):
    month_day = today.strftime("%m-%d")
    for name in ("Spring", "Summer"):
        start, end = SEASONS[name]
        if start <= month_day <= end:
            return name, today.year
    return "Fall", today.year if month_day >= SEASONS["Fall"][0] else today.year - 1


def season_ending_soon(today, name, year, days=7):
    month, day = map(int, SEASONS[name][1].split("-"))
    end = date(year + 1 if name == "Fall" else year, month, day)
    return 0 <= (end - today).days <= days


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(data, f, indent=2)
    print(f"  wrote {path}")


def save(players, matches, today):
    name, year = current_season(today)
    season = f"{name.lower()}_{year}"

    for kind, data in (("player_stats", players), ("all_matches", matches)):
        write_json(f"{DATA_DIR}/{kind}_latest.json", data)
        write_json(f"{DATA_DIR}/{kind}_{season}.json", data)

    if season_ending_soon(today, name, year):
        archive = f"{DATA_DIR}/archives/{season}"
        write_json(f"{archive}/player_stats_FINAL.json", players)
        write_json(f"{archive}/all_matches_FINAL.json", matches)
        write_json(f"{archive}/metadata.json", {
            "season": name, "year": year, "status": "final",
            "archived": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        })


def main():
    today = date.today()
    name, year = current_season(today)
    session = login()
    print("Signed in.")

    divisions = parse_divisions(fetch(session, f"{LEAGUE}/standings"))
    teams = parse_teams(fetch(session, f"{LEAGUE}/rosters"))

    players, matchups = [], {}
    for i, (team_id, team) in enumerate(teams.items(), 1):
        print(f"Team {i}/{len(teams)}: {team}", flush=True)
        html = fetch(session, f"{LEAGUE}/teams/{team_id}")
        players.extend(parse_players(html, team, divisions.get(team_id)))
        matchups.update(parse_schedule(html, today))
    if not players:
        sys.exit("No players found. The page layout may have changed; nothing saved.")

    matches = []
    by_date = sorted(matchups.items(), key=lambda item: (item[1], int(item[0])))
    for i, (matchup_id, played) in enumerate(by_date, 1):
        print(f"Matchup {i}/{len(by_date)} ({played})", flush=True)
        html = fetch(session, f"{LEAGUE}/matchups/{matchup_id}")
        for match in parse_matchup(html, app_date(played), f"{name.lower()}_{year}"):
            # The app expects each match once per team, with that team as "home"
            matches.extend([match, mirrored(match)])

    # Early in a season there may be nothing to read yet; otherwise it's a fault
    if matchups and not matches:
        sys.exit("Found past matchups but no results. Nothing saved.")

    save(players, matches, today)
    print(f"Done: {len(players)} players, {len(matches) // 2} matches.")


if __name__ == "__main__":
    main()
