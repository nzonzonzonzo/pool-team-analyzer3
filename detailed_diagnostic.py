#!/usr/bin/env python3
"""
Detailed diagnostic to understand the "one game worth of data" issue
"""
import os
import json
from datetime import datetime

def analyze_player_stats(file_path):
    """Analyze player stats file in detail"""
    if not os.path.exists(file_path):
        return None
    
    try:
        with open(file_path, 'r') as f:
            players = json.load(f)
        
        print(f"\n📊 PLAYER STATS ANALYSIS: {len(players)} players")
        print("-" * 40)
        
        # Analyze win/loss records
        total_games_dist = {}
        win_pct_dist = {}
        teams = set()
        
        sample_players = []
        
        for player in players:
            total = player.get('total', 0)
            wins = player.get('wins', 0)
            losses = player.get('losses', 0)
            team = player.get('team', 'Unknown')
            win_pct = player.get('winPercentage', '0%')
            
            teams.add(team)
            
            # Track distribution of total games
            if total in total_games_dist:
                total_games_dist[total] += 1
            else:
                total_games_dist[total] = 1
            
            # Sample a few players for detailed view
            if len(sample_players) < 5:
                sample_players.append({
                    'name': player.get('name', 'Unknown'),
                    'team': team,
                    'handicap': player.get('handicap', 0),
                    'wins': wins,
                    'losses': losses,
                    'total': total,
                    'win_pct': win_pct
                })
        
        print(f"Teams found: {len(teams)}")
        print(f"Sample teams: {list(teams)[:5]}")
        
        print(f"\nTotal games distribution:")
        sorted_totals = sorted(total_games_dist.items())
        for total, count in sorted_totals[:10]:  # Show first 10
            print(f"  {total} games: {count} players")
        
        print(f"\nSample players:")
        for player in sample_players:
            print(f"  {player['name']} ({player['team']})")
            print(f"    HCP: {player['handicap']}, Record: {player['wins']}-{player['losses']} ({player['win_pct']})")
        
        # Check if this looks like "one game worth of data"
        players_with_one_game = sum(1 for p in players if p.get('total', 0) == 1)
        players_with_few_games = sum(1 for p in players if p.get('total', 0) <= 3)
        
        print(f"\n🔍 DATA QUALITY INDICATORS:")
        print(f"  Players with exactly 1 game: {players_with_one_game} ({players_with_one_game/len(players)*100:.1f}%)")
        print(f"  Players with ≤3 games: {players_with_few_games} ({players_with_few_games/len(players)*100:.1f}%)")
        
        if players_with_one_game > len(players) * 0.8:
            print("  🚨 WARNING: This looks like minimal early season data!")
        
        return {
            'total_players': len(players),
            'teams': len(teams),
            'one_game_players': players_with_one_game,
            'few_game_players': players_with_few_games
        }
        
    except Exception as e:
        print(f"Error analyzing player stats: {e}")
        return None

def analyze_matches(file_path):
    """Analyze matches file in detail"""
    if not os.path.exists(file_path):
        return None
    
    try:
        with open(file_path, 'r') as f:
            matches = json.load(f)
        
        print(f"\n🏆 MATCH ANALYSIS: {len(matches)} matches")
        print("-" * 40)
        
        # Analyze dates, seasons, teams
        dates = set()
        seasons = set()
        teams = set()
        players = set()
        
        sample_matches = []
        
        for match in matches[:200]:  # Analyze first 200 matches
            date = match.get('date', '')
            season = match.get('seasonId', 'unknown')
            home_team = match.get('homeTeam', '')
            away_team = match.get('awayTeam', '')
            home_player = match.get('homePlayer', '')
            away_player = match.get('awayPlayer', '')
            
            dates.add(date)
            seasons.add(season)
            teams.add(home_team)
            teams.add(away_team)
            players.add(home_player)
            players.add(away_player)
            
            if len(sample_matches) < 3:
                sample_matches.append({
                    'date': date,
                    'season': season,
                    'home_team': home_team,
                    'away_team': away_team,
                    'home_player': home_player,
                    'away_player': away_player,
                    'score': f"{match.get('homeScore', 0)}-{match.get('awayScore', 0)}"
                })
        
        print(f"Date range: {min(dates) if dates else 'None'} to {max(dates) if dates else 'None'}")
        print(f"Seasons: {sorted(seasons)}")
        print(f"Teams: {len(teams)} unique teams")
        print(f"Players: {len(players)} unique players")
        
        print(f"\nSample matches:")
        for match in sample_matches:
            print(f"  {match['date']} ({match['season']}): {match['home_player']} vs {match['away_player']}")
            print(f"    {match['home_team']} vs {match['away_team']}, Score: {match['score']}")
        
        return {
            'total_matches': len(matches),
            'seasons': len(seasons),
            'teams': len(teams),
            'players': len(players),
            'date_range': (min(dates) if dates else None, max(dates) if dates else None)
        }
        
    except Exception as e:
        print(f"Error analyzing matches: {e}")
        return None

def check_archives():
    """Check what's actually in the archives"""
    archives_dir = "public/data/archives"
    
    print(f"\n📚 ARCHIVE ANALYSIS")
    print("-" * 40)
    
    if not os.path.exists(archives_dir):
        print("No archives directory found")
        return
    
    archive_folders = [d for d in os.listdir(archives_dir) 
                      if os.path.isdir(os.path.join(archives_dir, d))]
    
    for folder in sorted(archive_folders):
        print(f"\n📁 Archive: {folder}")
        folder_path = os.path.join(archives_dir, folder)
        
        # Check matches
        matches_file = os.path.join(folder_path, "all_matches_FINAL.json")
        if os.path.exists(matches_file):
            try:
                with open(matches_file, 'r') as f:
                    matches = json.load(f)
                print(f"  ✅ Matches: {len(matches)} records")
                
                # Sample a few matches
                if matches:
                    sample = matches[0]
                    print(f"    Sample: {sample.get('homePlayer')} vs {sample.get('awayPlayer')}")
                    print(f"    Date: {sample.get('date')}, Season: {sample.get('seasonId')}")
            except Exception as e:
                print(f"  ❌ Matches file error: {e}")
        else:
            print(f"  ❌ No matches file")
        
        # Check player stats
        stats_file = os.path.join(folder_path, "player_stats_FINAL.json")
        if os.path.exists(stats_file):
            try:
                with open(stats_file, 'r') as f:
                    stats = json.load(f)
                print(f"  ✅ Player Stats: {len(stats)} records")
                
                if stats:
                    sample = stats[0]
                    print(f"    Sample: {sample.get('name')} ({sample.get('team')})")
                    print(f"    Record: {sample.get('wins')}-{sample.get('losses')}")
            except Exception as e:
                print(f"  ❌ Player stats file error: {e}")
        else:
            print(f"  ❌ No player stats file")
        
        # Check metadata
        metadata_file = os.path.join(folder_path, "metadata.json")
        if os.path.exists(metadata_file):
            try:
                with open(metadata_file, 'r') as f:
                    metadata = json.load(f)
                print(f"  📋 Metadata: {metadata.get('season')} {metadata.get('year')}")
            except Exception as e:
                print(f"  ❌ Metadata error: {e}")

def main():
    print("🔍 DETAILED POOL ANALYZER DATA DIAGNOSTIC")
    print("=" * 60)
    print(f"Run time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    # Analyze current season files
    stats_analysis = analyze_player_stats("public/data/player_stats_latest.json")
    matches_analysis = analyze_matches("public/data/all_matches_latest.json")
    
    # Check archives
    check_archives()
    
    # Check combined data
    print(f"\n🔗 COMBINED DATA ANALYSIS")
    print("-" * 40)
    
    history_file = "public/data/combined/player_history.json"
    summary_file = "public/data/combined/player_summary.json"
    
    if os.path.exists(history_file):
        try:
            with open(history_file, 'r') as f:
                history = json.load(f)
            print(f"Player history: {len(history)} players")
            
            # Sample a player's history
            if history:
                sample_player = list(history.keys())[0]
                player_data = history[sample_player]
                print(f"Sample player: {sample_player}")
                print(f"  Matches: {len(player_data.get('matches', []))}")
                print(f"  Stats records: {len(player_data.get('stats', []))}")
                print(f"  Seasons played: {player_data.get('seasons_played', 0)}")
        except Exception as e:
            print(f"Error reading player history: {e}")
    else:
        print("No player history file")
    
    if os.path.exists(summary_file):
        try:
            with open(summary_file, 'r') as f:
                summary = json.load(f)
            print(f"Player summary: {len(summary)} players")
        except Exception as e:
            print(f"Error reading player summary: {e}")
    else:
        print("No player summary file")
    
    # Final diagnosis
    print(f"\n🎯 DIAGNOSIS")
    print("-" * 40)
    
    if stats_analysis and stats_analysis['one_game_players'] > stats_analysis['total_players'] * 0.7:
        print("🚨 CONFIRMED: This appears to be early season data with minimal games per player")
        print("   Most players have only played 1-3 games")
        print("   This is normal for the first few weeks of a new season")
        print("\n💡 SOLUTIONS:")
        print("   1. Wait for more games to be played")
        print("   2. Ensure historical data is being properly integrated")
        print("   3. Check if previous season archives have player stats")
    else:
        print("✅ Player data appears to have reasonable game counts")
        print("   The issue might be elsewhere")

if __name__ == "__main__":
    main()
