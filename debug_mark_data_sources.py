#!/usr/bin/env python3
"""
Debug script to compare Mark's data across different sources
"""
import json
import os

def debug_mark_data():
    print("=" * 60)
    print("DEBUGGING MARK'S DATA ACROSS SOURCES")
    print("=" * 60)
    
    # 1. Check player stats (should be 49-34)
    print("\n1. PLAYER STATS DATA:")
    player_stats_file = "public/data/archives/spring_2025/player_stats_FINAL.json"
    if os.path.exists(player_stats_file):
        with open(player_stats_file, 'r') as f:
            player_stats = json.load(f)
            
        mark_stats = next((p for p in player_stats if p['name'] == 'Mark Kachelries'), None)
        if mark_stats:
            print(f"   Mark in player_stats_FINAL.json:")
            print(f"     Wins: {mark_stats['wins']}")
            print(f"     Losses: {mark_stats['losses']}")
            print(f"     Total: {mark_stats['total']}")
            print(f"     Win %: {mark_stats['winPercentage']}")
        else:
            print("   Mark NOT found in player stats")
    else:
        print(f"   File not found: {player_stats_file}")
    
    # 2. Check match data (shows only 20 games)
    print("\n2. MATCH DATA:")
    matches_file = "public/data/archives/spring_2025/all_matches_FINAL.json"
    if os.path.exists(matches_file):
        with open(matches_file, 'r') as f:
            matches = json.load(f)
            
        mark_matches = [m for m in matches if 
                       m.get('homePlayer') == 'Mark Kachelries' or 
                       m.get('awayPlayer') == 'Mark Kachelries']
        
        mark_wins = len([m for m in mark_matches if 
                        m.get('winner') == 'Mark Kachelries' and 
                        not m.get('forfeit', False)])
        
        valid_matches = len([m for m in mark_matches if not m.get('forfeit', False)])
        
        print(f"   Mark in all_matches_FINAL.json:")
        print(f"     Total matches: {len(mark_matches)}")
        print(f"     Valid matches: {valid_matches}")
        print(f"     Wins: {mark_wins}")
        print(f"     Losses: {valid_matches - mark_wins}")
        
        # Show some sample matches
        print(f"   Sample matches:")
        for i, match in enumerate(mark_matches[:5]):
            is_home = match.get('homePlayer') == 'Mark Kachelries'
            opp = match.get('awayPlayer') if is_home else match.get('homePlayer')
            result = "WIN" if match.get('winner') == 'Mark Kachelries' else "LOSS"
            date = match.get('date', 'No date')
            print(f"     {i+1}. vs {opp}: {result} [{date}]")
            
    else:
        print(f"   File not found: {matches_file}")
    
    # 3. Check combined data (currently shows 20 games)
    print("\n3. COMBINED DATA:")
    combined_file = "public/data/combined/player_summary.json"
    if os.path.exists(combined_file):
        with open(combined_file, 'r') as f:
            combined = json.load(f)
            
        mark_combined = combined.get('Mark Kachelries')
        if mark_combined:
            print(f"   Mark in player_summary.json:")
            print(f"     historical_total_matches: {mark_combined.get('historical_total_matches', 'N/A')}")
            print(f"     historical_total_wins: {mark_combined.get('historical_total_wins', 'N/A')}")
            print(f"     seasons_played: {mark_combined.get('seasons_played', 'N/A')}")
            print(f"     career_win_rate: {mark_combined.get('career_win_rate', 'N/A')}")
        else:
            print("   Mark NOT found in combined data")
    else:
        print(f"   File not found: {combined_file}")
    
    # 4. Analysis
    print("\n4. ANALYSIS:")
    print("   The discrepancy suggests:")
    print("   - Player stats (authoritative): 49-34 (83 total) ✓")
    print("   - Match data (incomplete): ~16-4 (20 total) ✗")
    print("   - Combined data: Using match count instead of player stats ✗")
    print("")
    print("   SOLUTION: Season combiner should prioritize player stats over match counting")
    print("   for win-loss records, since player stats are the authoritative source.")

if __name__ == "__main__":
    debug_mark_data()