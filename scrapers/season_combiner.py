import os
import json
import glob
from datetime import datetime, timedelta
import re
import math
from collections import defaultdict

class SeasonDataCombiner:
    def __init__(self, data_dir="public/data", archives_dir="public/data/archives"):
        self.data_dir = data_dir
        self.archives_dir = archives_dir
        self.available_seasons = []
        self.discover_available_seasons()
        
    def discover_available_seasons(self):
        """Discover all available seasons in the archives directory"""
        print("Discovering available seasons...")
        
        # Look for season directories in the archives folder
        season_dirs = glob.glob(f"{self.archives_dir}/*_*/")
        
        for season_dir in season_dirs:
            # Check if this is a valid season directory with metadata
            metadata_path = os.path.join(season_dir, "metadata.json")
            if os.path.exists(metadata_path):
                try:
                    with open(metadata_path, 'r') as f:
                        metadata = json.load(f)
                    
                    season_name = metadata.get('season')
                    season_year = metadata.get('year')
                    
                    if season_name and season_year:
                        dir_name = os.path.basename(os.path.normpath(season_dir))
                        matches_path = os.path.join(season_dir, "all_matches_FINAL.json")
                        player_stats_path = os.path.join(season_dir, "player_stats_FINAL.json")
                        
                        has_matches = os.path.exists(matches_path)
                        has_stats = os.path.exists(player_stats_path)
                        
                        if has_matches or has_stats:
                            self.available_seasons.append({
                                'name': season_name,
                                'year': season_year,
                                'dir': dir_name,
                                'metadata': metadata,
                                'has_matches': has_matches,
                                'has_stats': has_stats,
                                'matches_path': matches_path if has_matches else None,
                                'player_stats_path': player_stats_path if has_stats else None
                            })
                except Exception as e:
                    print(f"Error processing {season_dir}: {str(e)}")
        
        # Sort seasons chronologically
        self.available_seasons.sort(key=lambda x: (x['year'], self._season_index(x['name'])))
        
        # Add current season if available
        current_matches_path = os.path.join(self.data_dir, "all_matches_latest.json")
        current_stats_path = os.path.join(self.data_dir, "player_stats_latest.json")
        
        if os.path.exists(current_matches_path) or os.path.exists(current_stats_path):
            self.available_seasons.append({
                'name': 'Current',
                'year': datetime.now().year,
                'dir': 'current',
                'metadata': {'status': 'active'},
                'has_matches': os.path.exists(current_matches_path),
                'has_stats': os.path.exists(current_stats_path),
                'matches_path': current_matches_path if os.path.exists(current_matches_path) else None,
                'player_stats_path': current_stats_path if os.path.exists(current_stats_path) else None
            })
            
        print(f"Found {len(self.available_seasons)} seasons")
    
    def _season_index(self, season_name):
        """Helper to convert season name to a numeric index for sorting"""
        if season_name.lower() == 'spring':
            return 1
        elif season_name.lower() == 'summer':
            return 2
        elif season_name.lower() == 'fall':
            return 3
        return 0  # Default for 'Current' or unknown
    
    def list_available_seasons(self):
        """List all available season data"""
        if not self.available_seasons:
            print("No season data found in archives.")
            return
            
        print(f"\n{'=' * 50}")
        print("AVAILABLE SEASONS:")
        print(f"{'=' * 50}")
        
        for i, season in enumerate(self.available_seasons):
            status = season['metadata'].get('status', 'unknown')
            print(f"{i+1}. {season['name']} {season['year']} ({status})")
            print(f"   Has match data: {season['has_matches']}")
            print(f"   Has player stats: {season['has_stats']}")
        
        print(f"{'=' * 50}\n")
    
    def load_all_matches(self):
        """Load and normalize all matches from all seasons"""
        print("Loading all historical matches...")
        all_matches = []
        
        for season in self.available_seasons:
            if season['has_matches']:
                matches = self._load_matches(season['matches_path'])
                
                # Normalize and enhance match data
                for match in matches:
                    # Add season metadata
                    match['season_name'] = season['name']
                    match['season_year'] = season['year']
                    
                    # Ensure required fields exist
                    if 'seasonId' not in match:
                        match['seasonId'] = f"{season['name'].lower()}_{season['year']}"
                    
                    # Normalize forfeit field
                    match['forfeit'] = match.get('forfeit', False)
                    
                    # Ensure handicap fields are integers
                    match['homeHCP'] = int(match.get('homeHCP') or 0)
                    match['awayHCP'] = int(match.get('awayHCP') or 0)
                    
                all_matches.extend(matches)
        
        print(f"Loaded {len(all_matches)} total matches across all seasons")
        return all_matches
    
    def load_all_stats(self):
        """Load all player stats from all seasons"""
        print("Loading all historical player stats...")
        all_stats = []
        
        for season in self.available_seasons:
            if season['has_stats']:
                stats = self._load_stats(season['player_stats_path'])
                
                # Add season metadata to each player stat
                for stat in stats:
                    stat['season_name'] = season['name']
                    stat['season_year'] = season['year']
                    
                    # Normalize numeric fields
                    stat['handicap'] = int(stat.get('handicap', 0))
                    stat['wins'] = int(stat.get('wins', 0))
                    stat['losses'] = int(stat.get('losses', 0))
                    stat['total'] = int(stat.get('total', 0))
                    
                all_stats.extend(stats)
        
        print(f"Loaded {len(all_stats)} player stat records across all seasons")
        return all_stats
    
    def _load_matches(self, path):
        """Load match data from file"""
        if not path or not os.path.exists(path):
            return []
            
        try:
            with open(path, 'r') as f:
                return json.load(f)
        except Exception as e:
            print(f"Error loading matches from {path}: {str(e)}")
            return []
    
    def _load_stats(self, path):
        """Load player stats from file"""
        if not path or not os.path.exists(path):
            return []
            
        try:
            with open(path, 'r') as f:
                return json.load(f)
        except Exception as e:
            print(f"Error loading stats from {path}: {str(e)}")
            return []
    
    def generate_comprehensive_player_history(self):
        """Generate comprehensive player history with improved analysis"""
        print("Generating comprehensive player history...")
        
        all_matches = self.load_all_matches()
        all_stats = self.load_all_stats()
        
        if not all_matches and not all_stats:
            print("No data available to generate player history.")
            return None
        
        # Create player-centric data structure
        players = defaultdict(lambda: {
            'name': '',
            'matches': [],
            'stats': [],
            'opponents': set(),
            'teams': set()
        })
        
        # Process matches - create normalized match records for each player
        print("Processing match data...")
        for match in all_matches:
            if match.get('forfeit', False):
                continue
                
            home_player = match.get('homePlayer')
            away_player = match.get('awayPlayer')
            
            if not home_player or not away_player:
                continue
            
            # Process home player record
            if home_player:
                players[home_player]['name'] = home_player
                players[home_player]['matches'].append({
                    'opponent': away_player,
                    'player_team': match.get('homeTeam'),
                    'opponent_team': match.get('awayTeam'),
                    'player_hcp': match.get('homeHCP', 0),
                    'opponent_hcp': match.get('awayHCP', 0),
                    'player_score': match.get('homeScore', 0),
                    'opponent_score': match.get('awayScore', 0),
                    'win': match.get('winner') == home_player,
                    'date': match.get('date', ''),
                    'season_name': match.get('season_name', ''),
                    'season_year': match.get('season_year', 0),
                    'season_id': match.get('seasonId', '')
                })
                players[home_player]['opponents'].add(away_player)
                players[home_player]['teams'].add(match.get('homeTeam', ''))
            
            # Process away player record
            if away_player:
                players[away_player]['name'] = away_player
                players[away_player]['matches'].append({
                    'opponent': home_player,
                    'player_team': match.get('awayTeam'),
                    'opponent_team': match.get('homeTeam'),
                    'player_hcp': match.get('awayHCP', 0),
                    'opponent_hcp': match.get('homeHCP', 0),
                    'player_score': match.get('awayScore', 0),
                    'opponent_score': match.get('homeScore', 0),
                    'win': match.get('winner') == away_player,
                    'date': match.get('date', ''),
                    'season_name': match.get('season_name', ''),
                    'season_year': match.get('season_year', 0),
                    'season_id': match.get('seasonId', '')
                })
                players[away_player]['opponents'].add(home_player)
                players[away_player]['teams'].add(match.get('awayTeam', ''))
        
        # Process stats
        print("Processing player stats...")
        for stat in all_stats:
            player_name = stat.get('name')
            if not player_name:
                continue
            
            players[player_name]['name'] = player_name
            players[player_name]['stats'].append({
                'team': stat.get('team', ''),
                'handicap': stat.get('handicap', 0),
                'wins': stat.get('wins', 0),
                'losses': stat.get('losses', 0),
                'total': stat.get('total', 0),
                'win_percentage': stat.get('winPercentage', '0%'),
                'division': stat.get('division', ''),
                'season_name': stat.get('season_name', ''),
                'season_year': stat.get('season_year', 0)
            })
            players[player_name]['teams'].add(stat.get('team', ''))
        
        # Generate comprehensive analysis for each player
        print("Analyzing player histories...")
        player_history = {}
        
        for player_name, data in players.items():
            if not player_name:
                continue
            
            # Sort matches and stats chronologically
            matches = sorted(data['matches'], key=lambda x: (x['season_year'], self._season_index(x['season_name']), x['date']))
            stats = sorted(data['stats'], key=lambda x: (x['season_year'], self._season_index(x['season_name'])))
            
            # Calculate comprehensive metrics
            analysis = self._analyze_player_comprehensive(player_name, matches, stats, data)
            
            player_history[player_name] = {
                'name': player_name,
                'matches': matches,
                'stats': stats,
                **analysis
            }
        
        print(f"Generated comprehensive history for {len(player_history)} players")
        return player_history
    
    def _analyze_player_comprehensive(self, player_name, matches, stats, data):
        """Comprehensive analysis of player performance - PRIORITIZE PLAYER STATS"""
        analysis = {}
        
        # **KEY CHANGE**: Use player stats as the primary source for career totals
        # Player stats from standings pages are authoritative, match data may be incomplete
        
        # Get the most recent/complete season stats for this player
        if stats and len(stats) > 0:
            # Use player stats as authoritative source
            total_wins = sum(stat.get('wins', 0) for stat in stats)
            total_matches = sum(stat.get('total', 0) for stat in stats)
            total_losses = total_matches - total_wins
            career_win_rate = total_wins / total_matches if total_matches > 0 else 0
            
            print(f"[{player_name}] Using PLAYER STATS: {total_wins}-{total_losses} ({total_matches} total)")
        else:
            # Fallback to match counting if no player stats available
            total_wins = sum(1 for m in matches if m.get('win') and not m.get('forfeit', False))
            total_losses = len([m for m in matches if not m.get('win') and not m.get('forfeit', False)])
            total_matches = total_wins + total_losses
            career_win_rate = total_wins / total_matches if total_matches > 0 else 0
            
            print(f"[{player_name}] Using MATCH COUNT (fallback): {total_wins}-{total_losses} ({total_matches} total)")
        
        # Basic counts using authoritative data
        analysis['total_matches'] = total_matches
        analysis['total_wins'] = total_wins
        analysis['total_losses'] = total_losses
        analysis['career_win_rate'] = career_win_rate
        
        # Season and team data from stats
        analysis['total_seasons'] = len(set([(s.get('season_name'), s.get('season_year')) for s in stats])) if stats else 1
        analysis['unique_opponents'] = len(data['opponents']) if data['opponents'] else 0
        analysis['teams_played_for'] = list(data['teams']) if data['teams'] else []
        
        # Recent performance (use match data for this since it's about recent form)
        if matches and len(matches) > 0:
            recent_matches = matches[-min(10, len(matches)):]  # Fixed: added colon for proper slicing
            recent_wins = sum(1 for m in recent_matches if isinstance(m, dict) and m.get('win') and not m.get('forfeit', False))
            analysis['recent_win_rate'] = recent_wins / len(recent_matches) if recent_matches else career_win_rate
            analysis['recent_form'] = self._classify_form(analysis['recent_win_rate'])
        else:
            analysis['recent_win_rate'] = career_win_rate
            analysis['recent_form'] = self._classify_form(career_win_rate)
        
        # Handicap analysis from player stats
        analysis['handicap_history'] = self._analyze_handicap_progression(stats)
        analysis['handicap_trend'] = self._determine_handicap_trend(stats)
        analysis['current_handicap'] = stats[-1]['handicap'] if stats else None
        analysis['handicap_changed_recently'] = self._has_handicap_changed_recently(stats)
        
        # Performance vs different handicap levels (use match data if available)
        if matches:
            analysis['handicap_performance'] = self._analyze_handicap_performance(matches)
        else:
            analysis['handicap_performance'] = {}
        
        # Head-to-head records (use match data if available)
        if matches:
            analysis['head_to_head'] = self._build_head_to_head_records(matches)
        else:
            analysis['head_to_head'] = {}
        
        # Seasonal performance (combine both data sources)
        analysis['seasonal_performance'] = self._analyze_seasonal_performance(matches, stats)
        
        # Team performance (use match data if available)
        if matches:
            analysis['team_performance'] = self._analyze_team_performance(matches)
        else:
            analysis['team_performance'] = {}
        
        # ELO-style rating (use match data for progression, but start from player stats baseline)
        if matches:
            analysis['elo_rating'], analysis['rating_history'] = self._calculate_elo_rating(matches, baseline_win_rate=career_win_rate)
        else:
            # Estimate ELO from win rate if no match data
            estimated_elo = 1500 + (career_win_rate - 0.5) * 400  # Simple conversion
            analysis['elo_rating'] = estimated_elo
            analysis['rating_history'] = [1500, estimated_elo]
            
        analysis['rating_trend'] = self._determine_rating_trend(analysis['rating_history'])
        
        # Experience classification (use authoritative match count)
        analysis['experience_level'] = self._classify_experience(total_matches, analysis['total_seasons'])
        
        return analysis
    
    def _analyze_handicap_performance(self, matches):
        """Analyze performance against different handicap levels"""
        performance = {
            'vs_higher': {'wins': 0, 'total': 0, 'opponents': set()},
            'vs_equal': {'wins': 0, 'total': 0, 'opponents': set()},
            'vs_lower': {'wins': 0, 'total': 0, 'opponents': set()}
        }
        
        for match in matches:
            player_hcp = match['player_hcp']
            opponent_hcp = match['opponent_hcp']
            
            if player_hcp < opponent_hcp:
                category = 'vs_higher'
            elif player_hcp > opponent_hcp:
                category = 'vs_lower'
            else:
                category = 'vs_equal'
            
            performance[category]['total'] += 1
            performance[category]['opponents'].add(match['opponent'])
            if match['win']:
                performance[category]['wins'] += 1
        
        # Calculate win rates and convert sets to counts
        for category in performance:
            data = performance[category]
            data['win_rate'] = data['wins'] / data['total'] if data['total'] > 0 else 0
            data['unique_opponents'] = len(data['opponents'])
            del data['opponents']  # Remove set for JSON serialization
        
        return performance
    
    def _build_head_to_head_records(self, matches):
        """Build comprehensive head-to-head records"""
        h2h = defaultdict(lambda: {'wins': 0, 'losses': 0, 'total': 0})
        
        for match in matches:
            opponent = match['opponent']
            h2h[opponent]['total'] += 1
            if match['win']:
                h2h[opponent]['wins'] += 1
            else:
                h2h[opponent]['losses'] += 1
        
        # Calculate win rates and convert to regular dict
        h2h_records = {}
        for opponent, record in h2h.items():
            h2h_records[opponent] = {
                'wins': record['wins'],
                'losses': record['losses'],
                'total': record['total'],
                'win_rate': record['wins'] / record['total'] if record['total'] > 0 else 0
            }
        
        return h2h_records
    
    def _analyze_seasonal_performance(self, matches, stats):
        """Analyze performance by season"""
        seasonal = defaultdict(lambda: {'wins': 0, 'total': 0, 'matches': []})
        
        for match in matches:
            season_key = f"{match['season_name']}_{match['season_year']}"
            seasonal[season_key]['total'] += 1
            seasonal[season_key]['matches'].append(match)
            if match['win']:
                seasonal[season_key]['wins'] += 1
        
        # Calculate win rates and add stats
        seasonal_performance = {}
        for season_key, data in seasonal.items():
            season_stats = next((s for s in stats if f"{s['season_name']}_{s['season_year']}" == season_key), None)
            
            seasonal_performance[season_key] = {
                'wins': data['wins'],
                'total': data['total'],
                'win_rate': data['wins'] / data['total'] if data['total'] > 0 else 0,
                'handicap': season_stats['handicap'] if season_stats else None,
                'team': season_stats['team'] if season_stats else None,
                'official_record': f"{season_stats['wins']}-{season_stats['losses']}" if season_stats else None
            }
        
        return seasonal_performance
    
    def _analyze_team_performance(self, matches):
        """Analyze performance by team"""
        team_performance = defaultdict(lambda: {'wins': 0, 'total': 0})
        
        for match in matches:
            team = match['player_team']
            if team:
                team_performance[team]['total'] += 1
                if match['win']:
                    team_performance[team]['wins'] += 1
        
        # Calculate win rates
        for team in team_performance:
            data = team_performance[team]
            data['win_rate'] = data['wins'] / data['total'] if data['total'] > 0 else 0
        
        return dict(team_performance)
    
    def _calculate_elo_rating(self, matches, baseline_win_rate=0.5, starting_rating=1500, k_factor=32):
        """Calculate ELO-style rating progression with baseline from player stats"""
        
        # Start with a rating based on career win rate if provided
        if baseline_win_rate != 0.5:
            # Convert win rate to starting ELO (0.5 = 1500, 0.6 = ~1540, etc.)
            starting_rating = 1500 + (baseline_win_rate - 0.5) * 400
        
        rating = starting_rating
        history = [starting_rating]
        
        for match in matches:
            if match.get('forfeit', False):
                continue
                
            # Simple win/loss adjustment (could be enhanced with opponent rating)
            if match.get('win', False):
                rating += k_factor
            else:
                rating -= k_factor
            
            history.append(rating)
        
        return rating, history
    
    def _determine_rating_trend(self, rating_history):
        """Determine rating trend from history"""
        if len(rating_history) < 10:
            return 'stable'
        
        recent = rating_history[-10:]
        if recent[-1] > recent[0] + 50:
            return 'improving'
        elif recent[-1] < recent[0] - 50:
            return 'declining'
        else:
            return 'stable'
    
    def _analyze_handicap_progression(self, stats):
        """Analyze handicap changes over time"""
        return [(s['season_name'], s['season_year'], s['handicap']) for s in stats]
    
    def _determine_handicap_trend(self, stats):
        """Determine overall handicap trend"""
        if len(stats) < 2:
            return 'stable'
        
        first_hcp = stats[0]['handicap']
        last_hcp = stats[-1]['handicap']
        
        if last_hcp > first_hcp:
            return 'increasing'
        elif last_hcp < first_hcp:
            return 'decreasing'
        else:
            return 'stable'
    
    def _has_handicap_changed_recently(self, stats):
        """Check if handicap changed in last 2 seasons"""
        if len(stats) < 2:
            return False
        
        return stats[-1]['handicap'] != stats[-2]['handicap']
    
    def _classify_form(self, win_rate):
        """Classify recent form based on win rate"""
        if win_rate >= 0.7:
            return 'excellent'
        elif win_rate >= 0.6:
            return 'good'
        elif win_rate >= 0.4:
            return 'average'
        else:
            return 'poor'
    
    def _classify_experience(self, total_matches, seasons_played):
        """Classify player experience level"""
        if seasons_played >= 4 and total_matches >= 60:
            return 'veteran'
        elif seasons_played >= 3 or total_matches >= 40:
            return 'experienced'
        elif seasons_played >= 2 or total_matches >= 20:
            return 'intermediate'
        else:
            return 'novice'
    
    def save_combined_data(self, output_dir="public/data/combined"):
        """Save comprehensive combined data"""
        os.makedirs(output_dir, exist_ok=True)
        
        print("Generating and saving combined data...")
        
        player_history = self.generate_comprehensive_player_history()
        if not player_history:
            print("No player history data to save.")
            return
        
        # Save full comprehensive history
        print("Saving comprehensive player history...")
        with open(f"{output_dir}/player_history.json", 'w') as f:
            json.dump(player_history, f, indent=2)
        
        # Create optimized summary for frontend
        print("Creating optimized player summary...")
        player_summary = {}
        
        for player_name, history in player_history.items():
            player_summary[player_name] = {
                'name': player_name,
                'current_team': history['teams_played_for'][-1] if history['teams_played_for'] else None,
                'current_handicap': history['current_handicap'],
                'handicap_trend': history['handicap_trend'],
                'handicap_changed_recently': history['handicap_changed_recently'],
                'recent_win_percentage': history['recent_win_rate'] * 100,
                'career_win_rate': history['career_win_rate'],
                'elo_rating': history['elo_rating'],
                'rating_trend': history['rating_trend'],
                'seasons_played': history['total_seasons'],
                'total_matches': history['total_matches'],
                'experience_level': history['experience_level'],
                'team_history': history['teams_played_for'],
                'handicap_performance': history['handicap_performance'],
                'recent_form': history['recent_form']
            }
        
        # Save optimized summary
        with open(f"{output_dir}/player_summary.json", 'w') as f:
            json.dump(player_summary, f, indent=2)
        
        # Create statistics summary
        stats_summary = {
            'total_players': len(player_history),
            'total_seasons': len(self.available_seasons),
            'generated': datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            'seasons_included': [
                {
                    'name': s['name'],
                    'year': s['year'],
                    'has_matches': s['has_matches'],
                    'has_stats': s['has_stats']
                }
                for s in self.available_seasons
            ]
        }
        
        with open(f"{output_dir}/summary_stats.json", 'w') as f:
            json.dump(stats_summary, f, indent=2)
        
        print(f"Combined data saved to:")
        print(f"  - {output_dir}/player_history.json ({len(player_history)} players)")
        print(f"  - {output_dir}/player_summary.json (optimized for frontend)")
        print(f"  - {output_dir}/summary_stats.json (metadata)")
        print(f"Data includes {len(self.available_seasons)} seasons")

# Example usage
if __name__ == "__main__":
    combiner = SeasonDataCombiner()
    combiner.list_available_seasons()
    combiner.save_combined_data()