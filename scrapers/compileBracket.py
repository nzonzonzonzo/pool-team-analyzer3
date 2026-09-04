#!/usr/bin/env python3
import os
import json
import re
import requests
from bs4 import BeautifulSoup

SCHEDULE_URL = "https://leagues3.amsterdambilliards.com/8ball/abc/schedule.php?season_id=249"
AUTH_COOKIE = os.environ.get('AUTH_COOKIE', '')

HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cookie': AUTH_COOKIE
}

# Explicit mapping of team pairings to their designated division slot IDs
DIVISION_MATCH_MAP = [
    # TUESDAY DIVISIONS (Round 1)
    # Mosconi Division
    {"id": "tue-r1-1", "t1_key": "hardly potter", "t2_key": "alpha sheep"},
    {"id": "tue-r1-2", "t1_key": "lock,chalk", "t2_key": "eight breakers"},
    # Lassiter Division
    {"id": "tue-r1-3", "t1_key": "no safeties", "t2_key": "chalking dead"},
    {"id": "tue-r1-4", "t1_key": "shotskis", "t2_key": "team buckets"},
    # Crane Division
    {"id": "tue-r1-5", "t1_key": "shots!", "t2_key": "rackless behavior"},
    {"id": "tue-r1-6", "t1_key": "demon time", "t2_key": "cousins greg"},
    # Strickland Division
    {"id": "tue-r1-7", "t1_key": "chalk is cheap", "t2_key": "fleetwood rack"},
    {"id": "tue-r1-8", "t1_key": "stick talk", "t2_key": "rack sabbath"},

    # WEDNESDAY DIVISIONS (Round 1)
    # Hoppe Division
    {"id": "wed-r1-1", "t1_key": "i need a shot", "t2_key": "continue break"},
    {"id": "wed-r1-2", "t1_key": "wild nine west", "t2_key": "catzilla"},
    # Greenleaf Division
    {"id": "wed-r1-3", "t1_key": "chalkin' over here", "t2_key": "breaking badly"},
    {"id": "wed-r1-4", "t1_key": "ball in hand", "t2_key": "perfect rack"},
    # Caras Division
    {"id": "wed-r1-5", "t1_key": "cue tang clan", "t2_key": "willy nilly"},
    {"id": "wed-r1-6", "t1_key": "still hit that", "t2_key": "ballz 2 the wall"},
    # Mizerak Division
    {"id": "wed-r1-7", "t1_key": "cue d'etat", "t2_key": "doom"},
    {"id": "wed-r1-8", "t1_key": "snookers and blow", "t2_key": "seal team"}
]

def clean_name(text):
    return re.sub(r'\s+', ' ', text).strip()

def scrape_playoff_schedule():
    print(f"Fetching playoff schedule from {SCHEDULE_URL}...")
    
    try:
        res = requests.get(SCHEDULE_URL, headers=HEADERS, timeout=15)
        res.raise_for_status()
        soup = BeautifulSoup(res.text, 'html.parser')
    except Exception as e:
        print(f"Error fetching page: {e}")
        return {}

    scraped_matches = []

    # Parse all matchup rows across week tables
    for week_tr in soup.find_all('tr', id=re.compile(r'week_\d+')):
        inner_table = week_tr.find('table', class_='tableteir3')
        if not inner_table:
            continue

        for row in inner_table.find_all('tr'):
            cols = row.find_all('td')
            if len(cols) == 4 and cols[1].get_text(strip=True).lower() == 'vs.':
                team1 = clean_name(cols[0].get_text())
                team2 = clean_name(cols[2].get_text())
                scraped_matches.append({"team1": team1, "team2": team2})

    bracket_data = {}

    # Map parsed games directly to their assigned division slot
    for mapping in DIVISION_MATCH_MAP:
        match_id = mapping["id"]
        t1_key = mapping["t1_key"]
        t2_key = mapping["t2_key"]

        # Search scraped matches for matching team substrings
        found = None
        for sm in scraped_matches:
            s1 = sm["team1"].lower()
            s2 = sm["team2"].lower()
            if (t1_key in s1 or t1_key in s2) and (t2_key in s1 or t2_key in s2):
                found = sm
                break

        if found:
            bracket_data[match_id] = {
                "team1": found["team1"],
                "score1": "-",
                "team2": found["team2"],
                "score2": "-"
            }

    return bracket_data

def main():
    scraped_data = scrape_playoff_schedule()
    
    output_path = os.path.join(os.getcwd(), 'public', 'data', 'updated_bracket.json')
    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    if os.path.exists(output_path):
        with open(output_path, 'r') as f:
            existing_data = json.load(f)
            existing_data.update(scraped_data)
            scraped_data = existing_data

    with open(output_path, 'w') as f:
        json.dump(scraped_data, f, indent=2)

    print(f"Successfully compiled division-aligned bracket data to {output_path}")

if __name__ == "__main__":
    main()