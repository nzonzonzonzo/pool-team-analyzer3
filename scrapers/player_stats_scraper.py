#!/usr/bin/env python3
"""
Enhanced player statistics scraper for Amsterdam Billiards League.
Fixed to properly extract division information from team standings page.
"""

import requests
import re
import json
import os
from datetime import datetime
from bs4 import BeautifulSoup

# Get authentication cookie from environment variable
AUTH_COOKIE = os.environ.get('AUTH_COOKIE', '')

# Headers to mimic a real browser
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
    'Accept-Encoding': 'gzip, deflate',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
}

# Add cookie if available
if AUTH_COOKIE:
    HEADERS['Cookie'] = AUTH_COOKIE

# Season definitions
SEASONS = {
    'Spring': {'start': '01-15', 'end': '05-19'},
    'Summer': {'start': '05-21', 'end': '09-18'},
    'Fall': {'start': '09-19', 'end': '01-14'}
}

def determine_current_season():
    """Determine the current season based on the date."""
    today = datetime.now()
    current_month_day = today.strftime('%m-%d')
    current_year = today.year
    
    # Check which season we're in
    if SEASONS['Spring']['start'] <= current_month_day <= SEASONS['Spring']['end']:
        return {'name': 'Spring', 'year': current_year}
    elif SEASONS['Summer']['start'] <= current_month_day <= SEASONS['Summer']['end']:
        return {'name': 'Summer', 'year': current_year}
    elif SEASONS['Fall']['start'] <= current_month_day:
        return {'name': 'Fall', 'year': current_year}
    else:  # Jan 1 to Jan 14 is the end of previous year's Fall season
        return {'name': 'Fall', 'year': current_year - 1}

def is_season_ending_soon(days_threshold=14):
    """Check if the current season is ending within the specified number of days"""
    today = datetime.now()
    current_season = determine_current_season()
    season_name = current_season['name']
    
    # Get the end date for the current season
    end_month, end_day = SEASONS[season_name]['end'].split('-')
    
    # Handle the Fall season that spans across years
    if season_name == 'Fall' and today.month < 2:
        # If it's January, the end date is in this year
        end_year = today.year
    elif season_name == 'Fall':
        # Otherwise, the Fall season ends next year
        end_year = today.year + 1
    else:
        end_year = today.year
    
    end_date = datetime(end_year, int(end_month), int(end_day))
    
    # Difference in days
    days_difference = (end_date - today).days
    
    return 0 <= days_difference <= days_threshold

def create_season_archive_info(current_season):
    """Create metadata JSON for the archived season"""
    return {
        "season": current_season['name'],
        "year": current_season['year'],
        "archived": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "status": "final",
        "description": f"Final archive of {current_season['name']} {current_season['year']} season"
    }

def fetch_individual_standings():
    """Fetch the individual standings page"""
    print("Fetching individual standings page...")
    
    url = "https://leagues3.amsterdambilliards.com/8ball/abc/individual_standings.php"
    
    try:
        response = requests.get(url, headers=HEADERS)
        if response.status_code != 200:
            print(f"Error accessing {url}: Status code {response.status_code}")
            return None
        
        return response.text
    except Exception as e:
        print(f"Error fetching individual standings: {str(e)}")
        return None

def extract_season_info(soup):
    """Extract the season information from the page"""
    season_info = {}
    
    # Find the season title
    title_element = soup.find('h3', string=lambda text: text and 'Team 8-Ball Weekly Standings' in text)
    if title_element:
        title_text = title_element.get_text().strip()
        # Extract update time from the title
        match = re.search(r'Last Updated (.+?) at (.+?)\)', title_text)
        if match:
            season_info['updated'] = f"{match.group(1)} at {match.group(2)}"
    
    # Also look for session info in the welcome message
    welcome_element = soup.find('center', string=lambda text: text and 'Welcome to' in text)
    if welcome_element:
        welcome_text = welcome_element.get_text().strip()
        match = re.search(r'Welcome to (\w+ \d+) Team 8 League', welcome_text)
        if match:
            season_info['session'] = match.group(1)
    
    return season_info

def extract_player_stats(soup):
    """Extract player statistics from the team standings page"""
    all_players = []
    
    # Find the main standings table
    standings_table = soup.find('table', {'class': 'tableteir4'})
    if not standings_table:
        print("Could not find main standings table")
        return []
    
    print("Found main standings table, processing divisions...")
    
    current_division = None
    
    # Process all rows in the table
    for row in standings_table.find_all('tr'):
        cells = row.find_all('td')
        
        # Check if this row contains division headers
        if len(cells) >= 2:
            # Look for division headers (they have bgcolor and contain "Division")
            for cell in cells:
                bgcolor = cell.get('bgcolor', '')
                cell_text = cell.get_text(strip=True)
                
                if bgcolor and 'Division' in cell_text:
                    current_division = cell_text.strip()
                    print(f"Found division: {current_division}")
                    break
        
        # Check if this is a team row (contains team links)
        if len(cells) >= 2:
            team_links = []
            for cell in cells:
                links = cell.find_all('a')
                for link in links:
                    href = link.get('href', '')
                    if 'team_scouting_report.php' in href:
                        team_name = link.get_text(strip=True)
                        team_links.append({'name': team_name, 'url': href})
            
            # If we found team links in this row, process each team
            for team_info in team_links:
                if current_division:
                    players = extract_team_players(team_info['name'], team_info['url'], current_division)
                    all_players.extend(players)
                    print(f"  Added {len(players)} players from {team_info['name']} ({current_division})")
    
    print(f"Total players extracted: {len(all_players)}")
    return all_players

def extract_team_players(team_name, team_url, division):
    """Extract individual player stats from a team's scouting report page"""
    players = []
    
    # Convert relative URL to absolute if needed
    if team_url.startswith('/'):
        team_url = f"https://leagues3.amsterdambilliards.com{team_url}"
    
    try:
        print(f"    Fetching players for {team_name}...")
        response = requests.get(team_url, headers=HEADERS)
        if response.status_code != 200:
            print(f"    Error accessing team page: {response.status_code}")
            return []
        
        soup = BeautifulSoup(response.text, 'html.parser')
        
        # Find player statistics table
        # Look for tables that contain player data
        player_tables = soup.find_all('table', {'class': 'tableteir2'})
        
        for table in player_tables:
            # Check if this table contains player stats (look for common headers)
            header_row = table.find('tr')
            if header_row:
                header_text = header_row.get_text().lower()
                if any(keyword in header_text for keyword in ['player', 'handicap', 'wins', 'losses']):
                    # This looks like a player stats table
                    rows = table.find_all('tr')[1:]  # Skip header
                    
                    for row in rows:
                        cells = row.find_all('td')
                        if len(cells) >= 4:  # Need at least player, handicap, wins, losses
                            player_name = cells[0].get_text(strip=True)
                            
                            # Skip empty rows or total rows
                            if not player_name or player_name.upper() in ['TOTAL', 'TOTALS', '']:
                                continue
                            
                            # Clean player name (remove HTML tags)
                            player_name = re.sub(r'<[^>]+>', '', player_name).strip()
                            
                            try:
                                handicap = int(cells[1].get_text(strip=True))
                                wins = int(cells[2].get_text(strip=True)) if len(cells) > 2 else 0
                                losses = int(cells[3].get_text(strip=True)) if len(cells) > 3 else 0
                                total_games = wins + losses
                                win_percentage = round((wins / total_games) * 100, 1) if total_games > 0 else 0
                                
                                player_data = {
                                    "team": team_name,
                                    "name": player_name,
                                    "handicap": handicap,
                                    "wins": wins,
                                    "losses": losses,
                                    "total": total_games,
                                    "winPercentage": f"{win_percentage}%",
                                    "division": division
                                }
                                
                                players.append(player_data)
                                
                            except (ValueError, IndexError):
                                # Skip rows with invalid data
                                continue
                    
                    break  # Found the player table, no need to continue
        
    except Exception as e:
        print(f"    Error processing {team_name}: {str(e)}")
    
    return players

def main():
    # Create output directory
    os.makedirs("public/data", exist_ok=True)
    
    # Create archives directory
    archives_dir = "public/data/archives"
    os.makedirs(archives_dir, exist_ok=True)
    
    # Determine current season
    current_season = determine_current_season()
    print(f"Current season: {current_season['name']} {current_season['year']}")
    
    # Verify authentication cookie is present
    if not AUTH_COOKIE:
        print("WARNING: Authentication cookie is missing. Results may be limited.")
    
    # Fetch individual standings page (but we actually want team standings for divisions)
    print("Fetching team standings page for division information...")
    standings_url = "https://leagues3.amsterdambilliards.com/8ball/abc/team_standings.php"
    
    try:
        response = requests.get(standings_url, headers=HEADERS)
        if response.status_code != 200:
            print(f"Error accessing {standings_url}: Status code {response.status_code}")
            return
        
        html_content = response.text
    except Exception as e:
        print(f"Error fetching team standings: {str(e)}")
        return
    
    # Parse HTML
    soup = BeautifulSoup(html_content, 'html.parser')
    
    # Extract season information
    season_info = extract_season_info(soup)
    print(f"Season: {season_info.get('session', 'Unknown')}")
    print(f"Last Updated: {season_info.get('updated', 'Unknown')}")
    
    # Extract player statistics
    players = extract_player_stats(soup)
    
    if not players:
        print("No player data found. Check the page structure or authentication.")
        return
    
    # Get current season as string
    current_season_str = f"{current_season['name'].lower()}_{current_season['year']}"
    
    # Save latest version (always updated regardless of season ending)
    with open("public/data/player_stats_latest.json", 'w') as f:
        json.dump(players, f, indent=2)
    
    # Group players by team
    teams = {}
    divisions = {}
    for player in players:
        team_name = player.get("team")
        division_name = player.get("division")
        
        if team_name not in teams:
            teams[team_name] = []
        teams[team_name].append(player)
        
        if division_name not in divisions:
            divisions[division_name] = []
        divisions[division_name].append(player)
    
    # Save each team to a separate file (latest version)
    for team_name, team_players in teams.items():
        # Create safe filename
        safe_team_name = re.sub(r'[^\w\s-]', '', team_name).strip().replace(' ', '_')
        
        # Latest version
        team_file = f"public/data/team_{safe_team_name}_stats_latest.json"
        with open(team_file, 'w') as f:
            json.dump(team_players, f, indent=2)
    
    # Save division summary
    division_summary = {}
    for division_name, division_players in divisions.items():
        if division_name:  # Skip None divisions
            division_teams = {}
            for player in division_players:
                team = player['team']
                if team not in division_teams:
                    division_teams[team] = []
                division_teams[team].append(player)
            
            division_summary[division_name] = {
                'teams': list(division_teams.keys()),
                'total_players': len(division_players),
                'total_teams': len(division_teams)
            }
    
    with open("public/data/divisions_latest.json", 'w') as f:
        json.dump(division_summary, f, indent=2)
    
    # Save current season version
    current_season_file = f"public/data/player_stats_{current_season_str}.json"
    with open(current_season_file, 'w') as f:
        json.dump(players, f, indent=2)
        
    # Check if the season is ending soon
    if is_season_ending_soon():
        print(f"NOTICE: The {current_season['name']} {current_season['year']} season is ending soon!")
        
        # Archive current season data
        archive_filename = f"player_stats_{current_season_str}_final.json"
        archive_path = os.path.join(archives_dir, archive_filename)
        
        with open(archive_path, 'w') as f:
            json.dump(players, f, indent=2)
        
        # Create archive metadata
        archive_info = create_season_archive_info(current_season)
        archive_info_path = os.path.join(archives_dir, f"player_stats_{current_season_str}_info.json")
        
        with open(archive_info_path, 'w') as f:
            json.dump(archive_info, f, indent=2)
            
        print(f"✅ Season data archived to: {archive_path}")
    
    print(f"✅ Player statistics updated successfully!")
    print(f"   - {len(players)} total players")
    print(f"   - {len(teams)} teams")
    print(f"   - {len([d for d in divisions.keys() if d])} divisions")
    print(f"   - Data saved to: public/data/player_stats_latest.json")

if __name__ == "__main__":
    main()
