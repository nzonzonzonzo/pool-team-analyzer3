#!/usr/bin/env python3
import os
import json
import re

# Match mapping for Round 1 slots
DIVISION_MATCH_MAP = [
    # TUESDAY DIVISIONS (Round 1)
    {"id": "tue-r1-1", "t1_key": "hardly potter", "t2_key": "alpha sheep", "next_match": "tue-r2-1", "slot": "team1"},
    {"id": "tue-r1-2", "t1_key": "lock,chalk", "t2_key": "eight breakers", "next_match": "tue-r2-1", "slot": "team2"},
    {"id": "tue-r1-3", "t1_key": "no safeties", "t2_key": "chalking dead", "next_match": "tue-r2-2", "slot": "team1"},
    {"id": "tue-r1-4", "t1_key": "shotskis", "t2_key": "team buckets", "next_match": "tue-r2-2", "slot": "team2"},
    {"id": "tue-r1-5", "t1_key": "shots!", "t2_key": "rackless behavior", "next_match": "tue-r2-3", "slot": "team1"},
    {"id": "tue-r1-6", "t1_key": "demon time", "t2_key": "cousins greg", "next_match": "tue-r2-3", "slot": "team2"},
    {"id": "tue-r1-7", "t1_key": "chalk is cheap", "t2_key": "fleetwood rack", "next_match": "tue-r2-4", "slot": "team1"},
    {"id": "tue-r1-8", "t1_key": "stick talk", "t2_key": "rack sabbath", "next_match": "tue-r2-4", "slot": "team2"},

    # WEDNESDAY DIVISIONS (Round 1)
    {"id": "wed-r1-1", "t1_key": "i need a shot", "t2_key": "continue break", "next_match": "wed-r2-1", "slot": "team1"},
    {"id": "wed-r1-2", "t1_key": "wild nine west", "t2_key": "catzilla", "next_match": "wed-r2-1", "slot": "team2"},
    {"id": "wed-r1-3", "t1_key": "chalkin' over here", "t2_key": "breaking badly", "next_match": "wed-r2-2", "slot": "team1"},
    {"id": "wed-r1-4", "t1_key": "ball in hand", "t2_key": "perfect rack", "next_match": "wed-r2-2", "slot": "team2"},
    {"id": "wed-r1-5", "t1_key": "cue tang clan", "t2_key": "willy nilly", "next_match": "wed-r2-3", "slot": "team1"},
    {"id": "wed-r1-6", "t1_key": "still hit that", "t2_key": "ballz 2 the wall", "next_match": "wed-r2-3", "slot": "team2"},
    {"id": "wed-r1-7", "t1_key": "cue d'etat", "t2_key": "doom", "next_match": "wed-r2-4", "slot": "team1"},
    {"id": "wed-r1-8", "t1_key": "snookers and blow", "t2_key": "seal team", "next_match": "wed-r2-4", "slot": "team2"}
]

def load_json(filepath):
    if os.path.exists(filepath):
        with open(filepath, 'r') as f:
            return json.load(f)
    return []

def aggregate_team_scores(all_matches):
    """
    Filters season 249 games, deduplicates home/away reciprocal entries,
    and sums total individual player wins per team matchup.
    """
    series_scores = {}
    seen_match_keys = set()

    for match in all_matches:
        # Restrict to playoff season ID 249
        if str(match.get("seasonId")) != "249":
            continue

        home = match.get("homeTeam", "").strip()
        away = match.get("awayTeam", "").strip()
        home_score = int(match.get("homeScore", 0))
        away_score = int(match.get("awayScore", 0))
        home_player = match.get("homePlayer", "").strip()
        away_player = match.get("awayPlayer", "").strip()
        date = match.get("date", "").strip()

        # Unique key per individual game to eliminate home/away duplicate entries
        match_key = tuple(sorted([home, away])) + (home_player, away_player, date, home_score, away_score)
        if match_key in seen_match_keys:
            continue
        seen_match_keys.add(match_key)

        # Alphabetically sorted pair key for aggregating full team series results
        pair_key = tuple(sorted([home, away]))
        if pair_key not in series_scores:
            series_scores[pair_key] = {home: 0, away: 0}

        series_scores[pair_key][home] += home_score
        series_scores[pair_key][away] += away_score

    return series_scores

def compile_bracket():
    matches_file = os.path.join(os.getcwd(), 'public', 'data', 'all_matches_latest.json')
    all_matches = load_json(matches_file)
    series_scores = aggregate_team_scores(all_matches)

    bracket_data = {}

    for mapping in DIVISION_MATCH_MAP:
        match_id = mapping["id"]
        t1_key = mapping["t1_key"]
        t2_key = mapping["t2_key"]

        # Find matching series score entry
        found_pair = None
        for pair_key, scores in series_scores.items():
            k1, k2 = pair_key[0].lower(), pair_key[1].lower()
            if (t1_key in k1 or t1_key in k2) and (t2_key in k1 or t2_key in k2):
                found_pair = (pair_key, scores)
                break

        if found_pair:
            pair_key, scores = found_pair
            teams = list(scores.keys())
            
            # Match specific team names to t1/t2 slots
            team1_name = next((t for t in teams if t1_key in t.lower()), teams[0])
            team2_name = next((t for t in teams if t2_key in t.lower()), teams[1])
            
            s1 = scores.get(team1_name, 0)
            s2 = scores.get(team2_name, 0)

            bracket_data[match_id] = {
                "team1": team1_name,
                "score1": str(s1) if (s1 > 0 or s2 > 0) else "-",
                "team2": team2_name,
                "score2": str(s2) if (s1 > 0 or s2 > 0) else "-"
            }

            # Advance winner to Round 2 automatically if game scores are logged
            if s1 > 0 or s2 > 0:
                winner_team = team1_name if s1 > s2 else team2_name
                next_match_id = mapping["next_match"]
                slot = mapping["slot"]

                if next_match_id not in bracket_data:
                    bracket_data[next_match_id] = {"team1": "TBD", "score1": "-", "team2": "TBD", "score2": "-"}
                
                bracket_data[next_match_id][slot] = winner_team

    output_path = os.path.join(os.getcwd(), 'public', 'data', 'updated_bracket.json')
    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    with open(output_path, 'w') as f:
        json.dump(bracket_data, f, indent=2)

    print(f"Successfully processed match scores and updated bracket at {output_path}")

if __name__ == "__main__":
    compile_bracket()