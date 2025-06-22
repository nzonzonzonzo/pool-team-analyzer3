#!/usr/bin/env python3
"""
Player Statistics Scraper
Scrapes individual player statistics from Amsterdam Billiards league standings
"""
import requests
from bs4 import BeautifulSoup
import json
import re
import os
from datetime import datetime

# Your auth cookie (add yours here)
AUTH_COOKIE = 'T8UID=6%2Byh3LJ9Of98yfRIAXwnPw%3D%3D'

# Headers with authentication
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cookie': AUTH_COOKIE
}

# Season definitions
SEASONS = {
    'Spring': {'start': '02-01', 'end': '05-31'},
    'Summer': {'start': '06-01', 'end': '09-15'},
    'Fall': {'start': '09-16', 'end': '01-15'}  # Fall spans across years
}

def determine_current_season():
    """Determine the current season based on today's date"""
    today = datetime.now()
    month_day = today.strftime('%m-%d')
    
    if '02-01' <= month_day <= '05-31':
        return {'name': 'Spring', 'year': today.year}
    elif '06-01' <= month_day <= '09-15':
        return {'name': 'Summer', 'year': today.year}
    else:  # Fall season
        if month_day >= '09-16':
            return {'name': 'Fall', 'year': today.year}
        else:  # January to mid-February (part of previous year's Fall season)
            return {'name': 'Fall', 'year': today.year - 1}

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
    title_element = soup.find('td', string=lambda text: text and 'Team 8-Ball League' in text)
    if title_element:
        title_text = title_element.get_text().strip()
        match = re.search(r'Team 8-Ball League - (.*?) Session', title_text)
        if match:
            season_info['session'] = match.group(1)
        
        # Get update timestamp
        match = re.search(r'Updated on (.*)', title_text)
        if match:
            season_info['updated'] = match.group(1)
    
    return season_info

def extract_player_stats(soup):
    """Extract player statistics from all teams in the standings"""
    all_players = []
    
    # Find all tables with class tableteir2
    tables = soup.find_all('table', {'class': 'tableteir2'})
    
    current_division = None
    
    for table in tables:
        # Check if this table is a division header
        # Division headers have a tr with class "data_level_1_nobg" and specific bgcolor patterns
        division_row = table.find('tr', {'class': 'data_level_1_nobg'})
        if division_row:
            # Check if this is a division header by looking for bgcolor patterns and "Division" text
            td_with_bgcolor = division_row.find('td')
            if td_with_bgcolor and td_with_bgcolor.get('bgcolor'):
                bgcolor = td_with_bgcolor.get('bgcolor', '').upper()
                # Division headers typically have these background colors
                division_colors = ['#FF6500', '#000080', '#CC9900', '#CD2626', '#006400', '#551A8B']
                if bgcolor in division_colors:
                    h3_tag = td_with_bgcolor.find('h3')
                    if h3_tag and 'Division' in h3_tag.get_text():
                        current_division = h3_tag.get_text().strip()
                        print(f"Found division: {current_division}")
                        continue
        
        # Check if this is a team table
        # Team tables have a td with specific style and contain team names
        team_name_cell = table.find('td', {
            'class': 'data_level_1_nobg', 
            'style': re.compile(r'color:#970000.*font-size:90%'),
            'bgcolor': '#FFFFFF'
        })
        
        if not team_name_cell:
            # Also try the alternate pattern with different background colors
            team_name_cell = table.find('td', {
                'class': 'data_level_1_nobg', 
                'style': re.compile(r'color:#970000.*font-size:90%')
            })
        
        if not team_name_cell:
            continue
        
        # Extract team name from the cell
        team_name = team_name_cell.get_text().strip()
        # Clean team name (remove HTML tags and extra whitespace)
        team_name = re.sub(r'<[^>]+>', '', team_name)
        team_name = re.sub(r'\s+', ' ', team_name).strip()
        
        if not team_name:
            continue
            
        print(f"Processing team: {team_name} in division: {current_division}")
        
        # Find all player rows in this table
        player_rows = []
        rows = table.find_all('tr')
        
        # Look for the header row that defines the columns
        header_found = False
        for row in rows:
            # Check if this is the header row with "Name", "Class", etc.
            if row.find('td', string=re.compile(r'Name')):
                header_found = True
                continue
            
            # Skip until we find the header
            if not header_found:
                continue
                
            # Skip totals row
            if row.find('td', string=re.compile(r'Totals')):
                break
            
            # Check if this is a valid player row
            cells = row.find_all('td')
            if len(cells) >= 10:  # Should have at least 10 columns
                # Check if second cell (player name) has content
                player_name_cell = cells[1] if len(cells) > 1 else None
                if player_name_cell and player_name_cell.get_text().strip():
                    player_rows.append(row)
        
        # Extract data for each player
        for row in player_rows:
            cells = row.find_all('td')
            if len(cells) < 10:
                continue
                
            try:
                # Extract player data
                player_name = cells[1].get_text().strip()
                # Remove HTML tags if present
                player_name = re.sub(r'<[^>]+>', '', player_name).strip()
                
                if not player_name:
                    continue
                
                handicap = cells[2].get_text().strip()
                wins = cells[5].get_text().strip()
                losses = cells[6].get_text().strip()
                total_games = cells[7].get_text().strip()
                
                # Convert to integers
                try:
                    handicap = int(handicap) if handicap else 0
                    wins = int(wins) if wins else 0
                    losses = int(losses) if losses else 0
                    total_games = int(total_games) if total_games else 0
                    win_percentage = round((wins / total_games) * 100, 1) if total_games > 0 else 0
                except ValueError:
                    # If conversion fails, skip this row
                    continue
                
                player_data = {
                    "team": team_name,
                    "name": player_name,
                    "handicap": handicap,
                    "wins": wins,
                    "losses": losses,
                    "total": total_games,
                    "winPercentage": f"{win_percentage}%",
                    "division": current_division
                }
                
                all_players.append(player_data)
                
            except Exception as e:
                print(f"Error processing player row: {e}")
                continue
    
    return all_players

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
    
    # Fetch individual standings page
    html_content = fetch_individual_standings()
    if not html_content:
        print("Failed to fetch individual standings page. Exiting.")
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
    for player in players:
        team_name = player.get("team")
        if team_name not in teams:
            teams[team_name] = []
        teams[team_name].append(player)
    
    # Save each team to a separate file (latest version)
    for team_name, team_players in teams.items():
        # Create safe filename
        safe_team_name = re.sub(r'[^\w\s-]', '', team_name).strip().replace(' ', '_')
        
        # Latest version
        with open(f"public/data/team_{safe_team_name}_stats_latest.json", 'w') as f:
            json.dump(team_players, f, indent=2)
    
    # Save current season version
    current_season_file = f"public/data/player_stats_{current_season_str}.json"
    with open(current_season_file, 'w') as f:
        json.dump(players, f, indent=2)
        
    # Check if the season is ending soon
    if is_season_ending_soon():
        print(f"NOTICE: The {current_season['name']} {current_season['year']} season is ending soon!")
        
        # Create archive version
        archive_file = f"{archives_dir}/player_stats_{current_season_str}.json"
        with open(archive_file, 'w') as f:
            json.dump(players, f, indent=2)
        
        # Save archive metadata
        archive_info = create_season_archive_info(current_season)
        with open(f"{archives_dir}/player_stats_{current_season_str}_info.json", 'w') as f:
            json.dump(archive_info, f, indent=2)
        
        print(f"Created archive: {archive_file}")
    
    print(f"Successfully processed {len(players)} players from {len(teams)} teams")
    print(f"Files saved:")
    print(f"  - public/data/player_stats_latest.json")
    print(f"  - {current_season_file}")
    print(f"  - Individual team files in public/data/")

if __name__ == "__main__":
    main()
