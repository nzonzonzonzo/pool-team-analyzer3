#!/usr/bin/env python3
import os
import json
import re
import requests
from bs4 import BeautifulSoup

# URL targeting the playoff schedule page directly
SCHEDULE_URL = "https://leagues3.amsterdambilliards.com/8ball/abc/schedule.php?season_id=249"

AUTH_COOKIE = os.environ.get('AUTH_COOKIE', '')

HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cookie': AUTH_COOKIE
}

# Static lookup mapping of team order on schedule page to React match IDs
MATCH_SLOTS = {
    'Tuesday': [
        'tue-r1-1', 'tue-r1-2', 'tue-r1-3', 'tue-r1-4',
        'tue-r1-5', 'tue-r1-6', 'tue-r1-7', 'tue-r1-8'
    ],
    'Wednesday': [
        'wed-r1-1', 'wed-r1-2', 'wed-r1-3', 'wed-r1-4',
        'wed-r1-5', 'wed-r1-6', 'wed-r1-7', 'wed-r1-8'
    ]
}

def clean_name(text):
    """Clean whitespace and trailing artifact spaces"""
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

    bracket_data = {}

    # Target the primary table rows for Tuesday (week_4364) and Wednesday (week_4365)
    for day, week_id in [('Tuesday', 'week_4364'), ('Wednesday', 'week_4365')]:
        week_tr = soup.find('tr', id=week_id)
        if not week_tr:
            continue

        inner_table = week_tr.find('table', class_='tableteir3')
        if not inner_table:
            continue

        rows = inner_table.find_all('tr')
        match_index = 0

        for row in rows:
            cols = row.find_all('td')
            # Look for 4-column matchup rows: [Team1, "vs.", Team2, Time/Score]
            if len(cols) == 4 and cols[1].get_text(strip=True).lower() == 'vs.':
                team1 = clean_name(cols[0].get_text())
                team2 = clean_name(cols[2].get_text())
                raw_time_or_score = clean_name(cols[3].get_text())

                # Reserve placeholder dash if it's still a scheduled time (e.g. 7:00pm)
                score1 = "-"
                score2 = "-"
                
                # Assign to match ID slot based on day
                if match_index < len(MATCH_SLOTS[day]):
                    match_id = MATCH_SLOTS[day][match_index]
                    bracket_data[match_id] = {
                        "team1": team1,
                        "score1": score1,
                        "team2": team2,
                        "score2": score2
                    }
                    match_index += 1

    return bracket_data

def main():
    scraped_data = scrape_playoff_schedule()
    
    output_path = os.path.join(os.getcwd(), 'public', 'data', 'updated_bracket.json')
    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    # Read existing file if it exists to preserve future round progression
    if os.path.exists(output_path):
        with open(output_path, 'r') as f:
            existing_data = json.load(f)
            existing_data.update(scraped_data)
            scraped_data = existing_data

    with open(output_path, 'w') as f:
        json.dump(scraped_data, f, indent=2)

    print(f"Successfully compiled bracket data to {output_path}")

if __name__ == "__main__":
    main()