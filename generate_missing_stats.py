#!/usr/bin/env python3
"""
Generate missing player_stats_FINAL.json files from archived match data
"""
import os
import json
from collections import defaultdict

def generate_player_stats_from_matches(matches_file, output_file, season_name="Unknown", season_year=2025):
    """Generate player stats from match data"""
    
    if not os.path.exists(matches_file):
        print(f"❌ Matches file not found: {matches_file}")
        return False
    
    try:
        with open(matches_file, 'r') as f:
            matches = json.load(f)
        
        print(f"📊 Processing {len(matches)} matches to generate player stats...")
        
        # Track stats for each player
        player_stats = defaultdict(lambda: {
            'name': '',
            'team': '',
            'wins': 0,
            'losses': 0,
            'total': 0,
            'handicap': 0,
            'division': '',
            'games_played': []
        })
        
        for match in matches:
            if match.get('forfeit', False):
                continue  # Skip forfeit matches
            
            home_player = match.get('homePlayer', '').strip()
            away_player = match.get('awayPlayer', '').strip()
            home_team = match.get('homeTeam', '').strip()
            away_team = match.get('awayTeam', '').strip()
            winner = match.get('winner', '').strip()
            home_hcp = match.get('homeHCP', 0)
            away_hcp = match.get('awayHCP', 0)
            
            if not home_player or not away_player:
                continue
            
            # Update home player stats
            if home_player:
                stats = player_stats[home_player]
                stats['name'] = home_player
                stats['team'] = home_team
                if home_hcp > 0:  # Only update if we have a valid handicap
                    stats['handicap'] = home_hcp
                
                stats['total'] += 1
                if winner == home_player:
                    stats['wins'] += 1
                else:
                    stats['losses'] += 1
                
                stats['games_played'].append({
                    'opponent': away_player,
                    'win': winner == home_player,
                    'date': match.get('date', ''),
                    'handicap_used': home_hcp
                })
            
            # Update away player stats
            if away_player:
                stats = player_stats[away_player]
                stats['name'] = away_player
                stats['team'] = away_team
                if away_hcp > 0:  # Only update if we have a valid handicap
                    stats['handicap'] = away_hcp
                
                stats['total'] += 1
                if winner == away_player:
                    stats['wins'] += 1
                else:
                    stats['losses'] += 1
                
                stats['games_played'].append({
                    'opponent': home_player,
                    'win': winner == away_player,
                    'date': match.get('date', ''),
                    'handicap_used': away_hcp
                })
        
        # Convert to final format
        final_stats = []
        
        for player_name, stats in player_stats.items():
            if stats['total'] == 0:  # Skip players with no games
                continue
            
            # Calculate win percentage
            win_percentage = (stats['wins'] / stats['total'] * 100) if stats['total'] > 0 else 0
            
            # Determine most common handicap if we have multiple values
            handicaps_used = [g['handicap_used'] for g in stats['games_played'] if g['handicap_used'] > 0]
            if handicaps_used:
                # Use the most recent handicap, or mode if we want to be more sophisticated
                final_handicap = handicaps_used[-1]  # Most recent
            else:
                final_handicap = stats['handicap'] if stats['handicap'] > 0 else 3  # Default
            
            player_record = {
                "team": stats['team'],
                "name": player_name,
                "handicap": final_handicap,
                "wins": stats['wins'],
                "losses": stats['losses'],
                "total": stats['total'],
                "winPercentage": f"{win_percentage:.1f}%",
                "division": stats.get('division', ''),  # We don't have division info from matches
                "season_name": season_name,
                "season_year": season_year
            }
            
            final_stats.append(player_record)
        
        # Sort by team, then by name
        final_stats.sort(key=lambda x: (x['team'], x['name']))
        
        # Save the generated stats
        os.makedirs(os.path.dirname(output_file), exist_ok=True)
        with open(output_file, 'w') as f:
            json.dump(final_stats, f, indent=2)
        
        print(f"✅ Generated stats for {len(final_stats)} players")
        print(f"📁 Saved to: {output_file}")
        
        # Show some sample stats
        print(f"\n📋 Sample generated stats:")
        for i, player in enumerate(final_stats[:3]):
            print(f"  {player['name']} ({player['team']})")
            print(f"    HCP: {player['handicap']}, Record: {player['wins']}-{player['losses']} ({player['winPercentage']})")
        
        return True
        
    except Exception as e:
        print(f"❌ Error generating player stats: {e}")
        return False

def main():
    print("🔧 GENERATING MISSING PLAYER STATS FROM MATCH DATA")
    print("=" * 60)
    
    # Process Spring 2025 archive
    spring_matches = "public/data/archives/spring_2025/all_matches_FINAL.json"
    spring_stats = "public/data/archives/spring_2025/player_stats_FINAL.json"
    
    if os.path.exists(spring_matches):
        print(f"\n📊 Processing Spring 2025 archive...")
        success = generate_player_stats_from_matches(
            spring_matches, 
            spring_stats, 
            "Spring", 
            2025
        )
        
        if success:
            print(f"✅ Spring 2025 player stats generated successfully!")
        else:
            print(f"❌ Failed to generate Spring 2025 stats")
    else:
        print(f"❌ Spring 2025 matches file not found: {spring_matches}")
    
    # Check for other archives that might need stats
    archives_dir = "public/data/archives"
    if os.path.exists(archives_dir):
        archive_folders = [d for d in os.listdir(archives_dir) 
                          if os.path.isdir(os.path.join(archives_dir, d)) and d != "spring_2025"]
        
        for folder in archive_folders:
            print(f"\n📊 Checking archive: {folder}")
            matches_file = os.path.join(archives_dir, folder, "all_matches_FINAL.json")
            stats_file = os.path.join(archives_dir, folder, "player_stats_FINAL.json")
            
            if os.path.exists(matches_file) and not os.path.exists(stats_file):
                print(f"   Generating missing stats for {folder}...")
                
                # Try to parse season info from folder name
                parts = folder.split('_')
                season_name = parts[0].capitalize() if parts else "Unknown"
                season_year = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else 2025
                
                success = generate_player_stats_from_matches(
                    matches_file, 
                    stats_file, 
                    season_name, 
                    season_year
                )
                
                if success:
                    print(f"   ✅ Generated stats for {folder}")
                else:
                    print(f"   ❌ Failed to generate stats for {folder}")
            elif os.path.exists(stats_file):
                print(f"   ✅ Stats file already exists")
            else:
                print(f"   ❌ No matches file found")
    
    print(f"\n🎯 NEXT STEPS:")
    print(f"1. Run the season combiner to integrate the new historical stats:")
    print(f"   python3 season_combiner.py")
    print(f"2. Check the enhanced player data in your app")
    print(f"3. Players should now show multi-season progression and trends")

if __name__ == "__main__":
    main()
