#!/usr/bin/env python3
"""
Full schedule scraper - gets all teams and saves to public/data
"""
import requests
from bs4 import BeautifulSoup
import json
import re
import time
import os
from datetime import datetime

# Get authentication cookie from environment variable
AUTH_COOKIE = os.environ.get('AUTH_COOKIE', '')

# Headers with authentication
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cookie': AUTH_COOKIE
}

def get_all_team_links():
    """Get all team links from the standings page"""
    print("Getting all team links from standings page...")
    
    url = "https://leagues3.amsterdambilliards.com/8ball/abc/team_standings.php"
    
    try:
        response = requests.get(url, headers=HEADERS)
        if response.status_code != 200:
            print(f"Failed to access standings page: {response.status_code}")
            return []
        
        soup = BeautifulSoup(response.text, 'html.parser')
        
        # Look for team links
        team_links = soup.find_all('a', href=re.compile(r'team_scouting_report\.php'))
        
        teams = []
        seen_teams = set()
        
        for link in team_links:
            team_name = link.text.strip()
            team_url = link.get('href')
            
            # Skip duplicates
            if team_name in seen_teams or not team_name:
                continue
            
            seen_teams.add(team_name)
            teams.append({
                "name": team_name,
                "url": team_url
            })
        
        print(f"Found {len(teams)} unique teams")
        return teams
        
    except Exception as e:
        print(f"Error getting team links: {e}")
        return []

def extract_season_info():
    """Try to extract season name and year from the standings page"""
    print("Extracting season information...")
    
    url = "https://leagues3.amsterdambilliards.com/8ball/abc/team_standings.php"
    
    try:
        response = requests.get(url, headers=HEADERS)
        if response.status_code != 200:
            return {"name": "Unknown", "year": datetime.now().year}
        
        soup = BeautifulSoup(response.text, 'html.parser')
        
        # Look for season info in various places
        # Check for title or h1 tags that might contain season info
        title_elements = soup.find_all(['title', 'h1', 'h2', 'h3'])
        
        for element in title_elements:
            text = element.get_text().strip()
            
            # Look for patterns like "Spring 2024", "Summer 2024", etc.
            season_match = re.search(r'(Spring|Summer|Fall|Winter)\s*(\d{4})', text, re.IGNORECASE)
            if season_match:
                season_name = season_match.group(1).title()
                season_year = int(season_match.group(2))
                print(f"Found season info: {season_name} {season_year}")
                return {"name": season_name, "year": season_year}
        
        # If we can't find it, make a reasonable guess based on current date
        # Season boundaries (matching run_pipeline.py):
        #   Spring: Jan 15 – May 20
        #   Summer: May 21 – Sep 18
        #   Fall:   Sep 19 – Jan 14
        now = datetime.now()
        current_year = now.year
        md = now.strftime('%m-%d')  # e.g. "05-24"

        if md < '01-15':
            season_name = "Fall"
            current_year -= 1  # Fall belongs to the prior year
        elif md <= '05-20':
            season_name = "Spring"
        elif md <= '09-18':
            season_name = "Summer"
        else:
            season_name = "Fall"

        print(f"Season info not found, guessing: {season_name} {current_year}")
        return {"name": season_name, "year": current_year}
        
    except Exception as e:
        print(f"Error extracting season info: {e}")
        return {"name": "Unknown", "year": datetime.now().year}

def extract_team_schedule(team_name, team_url):
    """Extract schedule for a single team"""
    print(f"  Extracting: {team_name}")
    
    try:
        # Make sure URL is absolute
        if not team_url.startswith('http'):
            if team_url.startswith('/'):
                team_url = f"https://leagues3.amsterdambilliards.com{team_url}"
            else:
                team_url = f"https://leagues3.amsterdambilliards.com/8ball/abc/{team_url}"
        
        response = requests.get(team_url, headers=HEADERS)
        
        if response.status_code != 200:
            print(f"    Failed to fetch: {response.status_code}")
            return None
        
        soup = BeautifulSoup(response.text, 'html.parser')
        
        # Find schedule header
        schedule_headers = []
        all_h4 = soup.find_all('h4')
        for h4 in all_h4:
            h4_text = h4.get_text(strip=True)
            if 'Full Season Schedule' in h4_text:
                schedule_headers.append(h4)
                break
        
        if not schedule_headers:
            print(f"    No schedule header found")
            return None
        
        # Get the table
        schedule_header = schedule_headers[0]
        schedule_table = schedule_header.find_next('table', {'class': 'tableteir2'})
        
        if not schedule_table:
            schedule_table = schedule_header.find_next('table')
        
        if not schedule_table:
            print(f"    No schedule table found")
            return None
        
        # Extract matches
        matches = []
        rows = schedule_table.find_all('tr')[1:]  # Skip header
        
        for row in rows:
            cells = row.find_all('td')
            if len(cells) < 3:
                continue
            
            date_text = cells[0].get_text(strip=True)
            time_text = cells[1].get_text(strip=True) if len(cells) > 1 else ""
            opponent_cell = cells[2] if len(cells) > 2 else None
            
            if not opponent_cell:
                continue
                
            opponent_text = opponent_cell.get_text(strip=True)
            
            # Skip empty rows
            if not date_text or not opponent_text:
                continue
            
            # Check if opponent is in bold (division match)
            is_division = bool(opponent_cell.find('b'))
            
            match_data = {
                "date": date_text,
                "time": time_text,
                "opponent": opponent_text,
                "is_bye": opponent_text.upper() == "BYE",
                "is_division_match": is_division
            }
            
            matches.append(match_data)
        
        team_schedule = {
            "team": team_name,
            "schedule": matches,
            "total_matches": len([m for m in matches if not m["is_bye"]]),
            "division_matches": len([m for m in matches if m["is_division_match"] and not m["is_bye"]]),
            "bye_weeks": len([m for m in matches if m["is_bye"]])
        }
        
        print(f"    Success: {team_schedule['total_matches']} matches, {team_schedule['division_matches']} division, {team_schedule['bye_weeks']} byes")
        return team_schedule
        
    except Exception as e:
        print(f"    Error: {e}")
        return None

def main():
    print("FULL SCHEDULE SCRAPER")
    print("=" * 60)
    
    # Create output directory
    output_dir = "public/data"
    os.makedirs(output_dir, exist_ok=True)
    print(f"Output directory: {output_dir}")
    
    # Step 1: Get season info
    season_info = extract_season_info()
    
    # Step 2: Get all team links
    teams = get_all_team_links()
    
    if not teams:
        print("No teams found. Exiting.")
        return
    
    print(f"\nStarting to scrape {len(teams)} teams...")
    print("This will take a few minutes (being nice to the server)...")
    
    # Step 3: Extract schedules for all teams
    all_schedules = {}
    successful_teams = 0
    failed_teams = 0
    
    for i, team in enumerate(teams):
        print(f"\n[{i+1}/{len(teams)}] Processing team: {team['name']}")
        
        schedule = extract_team_schedule(team['name'], team['url'])
        
        if schedule:
            all_schedules[team['name']] = schedule
            successful_teams += 1
        else:
            failed_teams += 1
        
        # Be nice to the server - wait between requests
        if i < len(teams) - 1:  # Don't wait after the last team
            time.sleep(1.5)  # 1.5 second delay between teams
    
    # Step 4: Create the complete data structure
    complete_data = {
        "season": season_info,
        "extracted_at": datetime.now().isoformat(),
        "total_teams": len(teams),
        "successful_extractions": successful_teams,
        "failed_extractions": failed_teams,
        "team_schedules": all_schedules
    }
    
    # Step 5: Save to files
    # Create filename with season info
    season_str = f"{season_info['name'].lower()}_{season_info['year']}"
    
    # Save as latest
    latest_filename = f"{output_dir}/season_schedule_latest.json"
    with open(latest_filename, 'w') as f:
        json.dump(complete_data, f, indent=2)
    
    # Save with season-specific name
    season_filename = f"{output_dir}/season_schedule_{season_str}.json"
    with open(season_filename, 'w') as f:
        json.dump(complete_data, f, indent=2)
    
    print(f"\n" + "=" * 60)
    print(f"SCRAPING COMPLETE!")
    print(f"=" * 60)
    print(f"Season: {season_info['name']} {season_info['year']}")
    print(f"Teams processed: {len(teams)}")
    print(f"Successful: {successful_teams}")
    print(f"Failed: {failed_teams}")
    print(f"")
    print(f"Files saved:")
    print(f"  • {latest_filename}")
    print(f"  • {season_filename}")
    
    # Show summary stats
    if successful_teams > 0:
        total_matches = sum(schedule['total_matches'] for schedule in all_schedules.values())
        total_division_matches = sum(schedule['division_matches'] for schedule in all_schedules.values())
        total_byes = sum(schedule['bye_weeks'] for schedule in all_schedules.values())
        
        print(f"")
        print(f"League Summary:")
        print(f"  • Total matches across all teams: {total_matches}")
        print(f"  • Total division matches: {total_division_matches}")
        print(f"  • Total bye weeks: {total_byes}")
        print(f"  • Average matches per team: {total_matches / successful_teams:.1f}")
    
    print(f"\nReady to integrate with your React app!")

if __name__ == "__main__":
    main()
