#!/usr/bin/env python3
"""
Master script to run both scrapers and then combine data.
Enhanced for better new season handling with correct paths.
"""
import os
import subprocess
import time
import json
from datetime import datetime

def determine_current_season():
    """Determine the current season based on the date."""
    today = datetime.now()
    current_month_day = today.strftime('%m-%d')
    current_year = today.year
    
    # Season definitions
    seasons = {
        'Spring': {'start': '01-15', 'end': '05-19'},
        'Summer': {'start': '05-21', 'end': '09-18'},
        'Fall': {'start': '09-19', 'end': '01-14'}
    }
    
    # Check which season we're in
    if seasons['Spring']['start'] <= current_month_day <= seasons['Spring']['end']:
        return {'name': 'Spring', 'year': current_year}
    elif seasons['Summer']['start'] <= current_month_day <= seasons['Summer']['end']:
        return {'name': 'Summer', 'year': current_year}
    elif seasons['Fall']['start'] <= current_month_day:
        return {'name': 'Fall', 'year': current_year}
    else:  # Jan 1 to Jan 14 is the end of previous year's Fall season
        return {'name': 'Fall', 'year': current_year - 1}

def is_new_season():
    """Check if we're in the first few weeks of a new season"""
    today = datetime.now()
    current_season = determine_current_season()
    season_name = current_season['name']
    
    # Get the start date for the current season
    seasons = {
        'Spring': {'start': '01-15'},
        'Summer': {'start': '05-21'},
        'Fall': {'start': '09-19'}
    }
    
    start_month, start_day = seasons[season_name]['start'].split('-')
    
    # Handle the Fall season that spans across years
    if season_name == 'Fall' and today.month >= 9:
        # Fall season starts in September of current year
        start_year = today.year
    elif season_name == 'Fall':
        # We're in Jan-Feb of the Fall season (previous year's fall)
        start_year = today.year - 1
    else:
        start_year = today.year
    
    start_date = datetime(start_year, int(start_month), int(start_day))
    
    # Check if we're within 3 weeks of season start
    days_since_start = (today - start_date).days
    
    return 0 <= days_since_start <= 21  # First 3 weeks

def check_existing_data():
    """Check what data already exists"""
    data_status = {
        'has_current_matches': False,
        'has_current_stats': False,
        'has_archives': False,
        'has_combined': False,
        'current_matches_count': 0,
        'current_stats_count': 0
    }
    
    # Check current season files
    matches_file = "public/data/all_matches_latest.json"
    stats_file = "public/data/player_stats_latest.json"
    
    if os.path.exists(matches_file):
        try:
            with open(matches_file, 'r') as f:
                matches = json.load(f)
                data_status['has_current_matches'] = len(matches) > 0
                data_status['current_matches_count'] = len(matches)
        except:
            pass
    
    if os.path.exists(stats_file):
        try:
            with open(stats_file, 'r') as f:
                stats = json.load(f)
                data_status['has_current_stats'] = len(stats) > 0
                data_status['current_stats_count'] = len(stats)
        except:
            pass
    
    # Check for archives
    archives_dir = "public/data/archives"
    if os.path.exists(archives_dir):
        archive_folders = [d for d in os.listdir(archives_dir) 
                          if os.path.isdir(os.path.join(archives_dir, d))]
        data_status['has_archives'] = len(archive_folders) > 0
    
    # Check for combined data
    combined_dir = "public/data/combined"
    if os.path.exists(combined_dir):
        combined_files = os.listdir(combined_dir)
        data_status['has_combined'] = len(combined_files) > 0
    
    return data_status

def find_script_path(script_name):
    """Find the correct path for a script file"""
    # Try different possible locations
    possible_paths = [
        script_name,                    # Root directory
        f"scrapers/{script_name}",      # In scrapers folder
        f"./{script_name}",             # Explicit current directory
        f"./scrapers/{script_name}",    # Explicit scrapers folder
    ]
    
    for path in possible_paths:
        if os.path.exists(path):
            print(f"Found {script_name} at: {path}")
            return path
    
    print(f"Warning: Could not find {script_name} in any expected location")
    return script_name  # Fallback to original name

def main():
    print("=" * 60)
    print(f"BILLIARDS LEAGUE DATA PIPELINE")
    print(f"Started at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print("=" * 60)
    
    # Determine season context
    current_season = determine_current_season()
    new_season = is_new_season()
    
    print(f"Current season: {current_season['name']} {current_season['year']}")
    if new_season:
        print("🆕 NEW SEASON DETECTED: First few weeks of season")
    else:
        print("📈 ESTABLISHED SEASON: Normal data collection mode")
    
    # Check existing data
    data_status = check_existing_data()
    print(f"\nExisting data status:")
    print(f"  Current matches: {data_status['current_matches_count']} matches")
    print(f"  Current stats: {data_status['current_stats_count']} players")
    print(f"  Has archives: {data_status['has_archives']}")
    print(f"  Has combined data: {data_status['has_combined']}")
    
    # Check if AUTH_COOKIE is set
    if not os.environ.get('AUTH_COOKIE'):
        print("\n⚠️  WARNING: AUTH_COOKIE environment variable is not set.")
        print("   Match data collection will be limited.")
        print("   Player stats collection should still work.")
    
    # Create data directories if they don't exist
    os.makedirs("public/data", exist_ok=True)
    os.makedirs("public/data/archives", exist_ok=True)
    os.makedirs("public/data/combined", exist_ok=True)
    
    # Find script paths
    player_stats_script = find_script_path("player_stats_scraper.py")
    match_scraper_script = find_script_path("scraper.py")
    
    # Step 1: Run player stats scraper (always run this first for roster data)
    print("\n" + "-" * 50)
    print("STEP 1: Running player stats scraper")
    print("-" * 50)
    try:
        result = subprocess.run(["python", player_stats_script], check=True, 
                              capture_output=True, text=True, timeout=300)  # 5 minute timeout
        print("Player stats scraper completed successfully.")
        if result.stdout:
            print("Output:", result.stdout[-200:])  # Last 200 chars
    except subprocess.TimeoutExpired:
        print("Player stats scraper timed out after 5 minutes")
    except subprocess.CalledProcessError as e:
        print(f"Error running player stats scraper: {e}")
        if e.stdout:
            print("STDOUT:", e.stdout[-200:])
        if e.stderr:
            print("STDERR:", e.stderr[-200:])
        print("⚠️  Continuing without current player stats...")
    except FileNotFoundError:
        print(f"Could not find player stats scraper at: {player_stats_script}")
        print("⚠️  Continuing without current player stats...")
    
    # Small delay between scrapers
    time.sleep(2)
    
    # Step 2: Run match data scraper
    print("\n" + "-" * 50)
    print("STEP 2: Running match data scraper")
    print("-" * 50)
    if new_season and data_status['current_matches_count'] == 0:
        print("🆕 New season with no match data - this is expected")
        print("   Scraper will attempt to collect any available early season matches")
    
    try:
        result = subprocess.run(["python", match_scraper_script], check=True,
                              capture_output=True, text=True, timeout=600)  # 10 minute timeout
        print("Match data scraper completed successfully.")
        if result.stdout:
            print("Output:", result.stdout[-300:])  # Last 300 chars
    except subprocess.TimeoutExpired:
        print("Match data scraper timed out after 10 minutes")
    except subprocess.CalledProcessError as e:
        print(f"Error running match data scraper: {e}")
        if e.stdout:
            print("STDOUT:", e.stdout[-200:])
        if e.stderr:
            print("STDERR:", e.stderr[-200:])
        print("⚠️  Continuing without current match data...")
    except FileNotFoundError:
        print(f"Could not find match scraper at: {match_scraper_script}")
        print("⚠️  Continuing without current match data...")
    
    # Step 3: Run data combiner (crucial for new seasons)
    print("\n" + "-" * 50)
    print("STEP 3: Running data combiner")
    print("-" * 50)
    
    if new_season:
        print("🔄 New season: Combiner will focus on historical data")
        print("   This provides context for probability calculations")
    elif not data_status['has_combined']:
        print("🔄 No combined data found: Running full historical analysis")
    else:
        print("🔄 Updating combined data with latest information")
    
    try:
        # Try to import and run the season combiner directly
        import sys
        sys.path.append('.')  # Add current directory to path
        sys.path.append('./scrapers')  # Add scrapers directory to path
        
        from season_combiner import SeasonDataCombiner
        
        combiner = SeasonDataCombiner()
        print("\nAvailable seasons for combination:")
        combiner.list_available_seasons()
        
        combiner.save_combined_data()
        print("Data combiner completed successfully.")
        
    except ImportError:
        print("Warning: Could not import season_combiner. Trying subprocess...")
        # Try different paths for season_combiner
        combiner_script = find_script_path("season_combiner.py")
        try:
            result = subprocess.run(["python", combiner_script], check=True,
                                  capture_output=True, text=True, timeout=300)
            print("Data combiner completed successfully via subprocess.")
            if result.stdout:
                print("Output:", result.stdout[-300:])
        except subprocess.CalledProcessError as e:
            print(f"Error running data combiner: {e}")
            if e.stdout:
                print("STDOUT:", e.stdout[-200:])
            if e.stderr:
                print("STDERR:", e.stderr[-200:])
        except FileNotFoundError:
            print(f"Could not find season combiner at: {combiner_script}")
    except Exception as e:
        print(f"Error running data combiner: {e}")
        print("⚠️  Application may work with limited historical context...")
    
    # Step 4: Verify final data state
    print("\n" + "-" * 50)
    print("STEP 4: Verifying final data state")
    print("-" * 50)
    
    final_data_status = check_existing_data()
    
    print(f"Final data inventory:")
    print(f"  ✅ Current player stats: {final_data_status['current_stats_count']} players")
    print(f"  📊 Current matches: {final_data_status['current_matches_count']} matches")
    print(f"  📚 Historical archives: {'Yes' if final_data_status['has_archives'] else 'No'}")
    print(f"  🔗 Combined data: {'Yes' if final_data_status['has_combined'] else 'No'}")
    
    # Provide guidance based on data state
    print(f"\n📋 PIPELINE SUMMARY:")
    
    if new_season:
        if final_data_status['current_stats_count'] > 0:
            print("✅ NEW SEASON SETUP SUCCESSFUL")
            print("   - Current roster data collected")
            if final_data_status['current_matches_count'] > 0:
                print(f"   - Early season matches found ({final_data_status['current_matches_count']})")
            else:
                print("   - No current matches yet (normal for new season)")
            if final_data_status['has_combined']:
                print("   - Historical data available for enhanced analysis")
            else:
                print("   - No historical data (first time setup)")
        else:
            print("⚠️  NEW SEASON SETUP INCOMPLETE")
            print("   - Missing current roster data")
            print("   - Check scraper authentication and team URLs")
    else:
        if final_data_status['current_stats_count'] > 0 and final_data_status['current_matches_count'] > 10:
            print("✅ ESTABLISHED SEASON DATA COLLECTION SUCCESSFUL")
            print("   - Full current season data available")
            if final_data_status['has_combined']:
                print("   - Enhanced with historical analysis")
        else:
            print("⚠️  DATA COLLECTION ISSUES DETECTED")
            if final_data_status['current_stats_count'] == 0:
                print("   - Missing player roster data")
            if final_data_status['current_matches_count'] < 10:
                print("   - Limited match data for established season")
    
    # Application readiness assessment
    print(f"\n🎯 APPLICATION READINESS:")
    
    if final_data_status['current_stats_count'] > 0:
        print("✅ Application can run with current roster")
        if final_data_status['has_combined'] or final_data_status['current_matches_count'] > 5:
            print("✅ Probability calculations will be accurate")
        else:
            print("⚠️  Probability calculations will use basic stats only")
    else:
        print("❌ Application cannot run without player roster data")
        print("   Please check scraper configuration and try again")
    
    print("\n" + "=" * 60)
    print(f"DATA PIPELINE COMPLETE")
    print(f"Finished at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print("=" * 60)

if __name__ == "__main__":
    main()