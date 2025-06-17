#!/usr/bin/env python3
"""
Script to fix the Spring 2025 archive by using the most recent saved data
instead of re-scraped data
"""
import os
import json
import glob
from datetime import datetime

def fix_spring_2025_archive():
    """Fix the Spring 2025 archive using the most recent saved data files"""
    
    print("=" * 60)
    print("FIXING SPRING 2025 ARCHIVE")
    print("=" * 60)
    
    # Archive directory
    archive_dir = "public/data/archives/spring_2025"
    
    # Ensure archive directory exists
    os.makedirs(archive_dir, exist_ok=True)
    
    # 1. Fix player stats using the most recent team_stats file FROM THE ARCHIVES DIRECTORY
    print("\n1. FIXING PLAYER STATS:")
    
    # Look for team_stats files in the CORRECT location: public/data/archives/
    team_stats_patterns = [
        "public/data/archives/team_stats_*.json",  # This is where they actually are!
        "public/data/team_stats_*.json",  # Backup check
        f"{archive_dir}/team_stats_*.json",  # Archive subdirectory
        "data/archives/team_stats_*.json",  # Alternative path
        "./public/data/archives/team_stats_*.json"  # From project root
    ]
    
    team_stats_files = []
    for pattern in team_stats_patterns:
        found_files = glob.glob(pattern)
        if found_files:
            print(f"   Found files with pattern {pattern}: {found_files}")
            team_stats_files.extend(found_files)
    
    # If still no files found, let's manually check the exact path you provided
    if not team_stats_files:
        print("   No files found with glob patterns. Checking manually...")
        
        # Manual check for the specific files in the archives directory
        manual_check_files = [
            "public/data/archives/team_stats_20250505_222334.json",
            "public/data/archives/team_stats_20250505_223353.json", 
            "public/data/archives/team_stats_20250505_224711.json",
            "public/data/archives/team_stats_20250508_104316.json"
        ]
        
        for filepath in manual_check_files:
            if os.path.exists(filepath):
                print(f"   ✓ Found manually: {filepath}")
                team_stats_files.append(filepath)
            else:
                print(f"   ✗ Not found: {filepath}")
    
    if team_stats_files:
        # Get the most recent file (should be the one with the latest timestamp)
        most_recent_stats = max(team_stats_files, key=os.path.getmtime)
        print(f"   Using most recent stats file: {most_recent_stats}")
        
        # Load the data
        with open(most_recent_stats, 'r') as f:
            stats_data = json.load(f)
        
        print(f"   Loaded {len(stats_data)} players from {most_recent_stats}")
        
        # Add season metadata to each player if not already present
        for player in stats_data:
            if 'season_name' not in player:
                player['season_name'] = 'Spring'
            if 'season_year' not in player:
                player['season_year'] = 2025
        
        # Save as FINAL (replace the incorrect one)
        final_stats_path = f"{archive_dir}/player_stats_FINAL.json"
        with open(final_stats_path, 'w') as f:
            json.dump(stats_data, f, indent=2)
        
        print(f"   ✓ Created {final_stats_path} with {len(stats_data)} players")
        
        # Check Mark's data in the corrected file
        mark_data = next((p for p in stats_data if p.get('name') == 'Mark Kachelries'), None)
        if mark_data:
            print(f"   ✓ Mark's CORRECTED stats: {mark_data['wins']}-{mark_data['losses']} ({mark_data['total']} total, {mark_data.get('winPercentage', 'N/A')})")
        else:
            print(f"   ✗ Mark not found in corrected stats")
            # Show all player names to help debug
            player_names = [p.get('name', 'NO_NAME') for p in stats_data[:10]]
            print(f"   Sample player names: {player_names}")
            
    else:
        print(f"   ✗ No team_stats files found anywhere")
        print(f"   Checked patterns:")
        for pattern in team_stats_patterns:
            print(f"     - {pattern}")
        
        # List what files ARE in the archives directory
        print(f"   Files in public/data/archives/:")
        if os.path.exists("public/data/archives/"):
            json_files = [f for f in os.listdir("public/data/archives/") if f.endswith('.json')]
            for file in sorted(json_files):
                print(f"     - {file}")
        else:
            print(f"     Directory public/data/archives/ does not exist!")
    
    # 2. Fix matches data (this part worked before)
    print("\n2. FIXING MATCHES DATA:")
    
    # Find matches files for spring 2025
    matches_patterns = [
        "public/data/all_matches_spring_2025.json",
        "public/data/all_matches_spring_2025_*.json"
    ]
    
    matches_files = []
    for pattern in matches_patterns:
        matches_files.extend(glob.glob(pattern))
    
    if matches_files:
        # Get the most recent file
        most_recent_matches = max(matches_files, key=os.path.getmtime)
        print(f"   Using most recent matches file: {most_recent_matches}")
        
        # Load and save as FINAL
        with open(most_recent_matches, 'r') as f:
            matches_data = json.load(f)
        
        final_matches_path = f"{archive_dir}/all_matches_FINAL.json"
        with open(final_matches_path, 'w') as f:
            json.dump(matches_data, f, indent=2)
        
        print(f"   ✓ Created {final_matches_path} with {len(matches_data)} matches")
        
        # Check Mark's matches
        mark_matches = [m for m in matches_data if m.get('homePlayer') == 'Mark Kachelries' or m.get('awayPlayer') == 'Mark Kachelries']
        mark_wins = len([m for m in mark_matches if m.get('winner') == 'Mark Kachelries' and not m.get('forfeit', False)])
        mark_total_valid = len([m for m in mark_matches if not m.get('forfeit', False)])
        
        print(f"   ✓ Mark's matches in corrected file: {len(mark_matches)} total, {mark_wins} wins, {mark_total_valid} valid games")
        
    else:
        print(f"   ✗ No matches files found for Spring 2025")
    
    # 3. Update metadata
    print("\n3. UPDATING METADATA:")
    
    metadata = {
        "season": "Spring",
        "year": 2025,
        "archived": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "status": "final",
        "description": "Final archive of Spring 2025 season",
        "corrected": True,
        "corrected_date": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "source_stats_file": os.path.basename(most_recent_stats) if team_stats_files else None,
        "source_matches_file": os.path.basename(most_recent_matches) if matches_files else None,
        "note": "Archive corrected to use most recent saved data instead of re-scraped data"
    }
    
    metadata_path = f"{archive_dir}/metadata.json"
    with open(metadata_path, 'w') as f:
        json.dump(metadata, f, indent=2)
    
    print(f"   ✓ Updated {metadata_path}")
    
    print(f"\n" + "=" * 60)
    print("SPRING 2025 ARCHIVE CORRECTION COMPLETE")
    print("=" * 60)

def check_current_archive_status():
    """Check what's currently in the archive"""
    
    print("CURRENT ARCHIVE STATUS:")
    print("-" * 40)
    
    archive_dir = "public/data/archives/spring_2025"
    
    files_to_check = [
        "player_stats_FINAL.json",
        "all_matches_FINAL.json", 
        "metadata.json"
    ]
    
    for filename in files_to_check:
        filepath = os.path.join(archive_dir, filename)
        if os.path.exists(filepath):
            print(f"✓ {filename} exists")
            
            if filename == "player_stats_FINAL.json":
                with open(filepath, 'r') as f:
                    data = json.load(f)
                    mark = next((p for p in data if p['name'] == 'Mark Kachelries'), None)
                    if mark:
                        print(f"    Mark: {mark['wins']}-{mark['losses']} ({mark['total']} total)")
                    else:
                        print(f"    Mark: NOT FOUND")
                        
        else:
            print(f"✗ {filename} missing")
    
    # Also list what files ARE in the archive directory
    print(f"\nFiles in {archive_dir}:")
    if os.path.exists(archive_dir):
        for file in sorted(os.listdir(archive_dir)):
            if file.endswith('.json'):
                print(f"  - {file}")

if __name__ == "__main__":
    print("Checking current status...")
    check_current_archive_status()
    
    print("\nProceeding with fix...")
    fix_spring_2025_archive()
    
    print("\nFinal status:")
    check_current_archive_status()