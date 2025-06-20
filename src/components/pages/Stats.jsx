import React, { useState, useEffect } from 'react';
import TeamStandings from '../steps/stats/TeamStandings';
import IndividualStandings from '../steps/stats/IndividualStandings';
import TeamHistory from '../steps/stats/TeamHistory';

const Stats = () => {
  const [activeSection, setActiveSection] = useState('teamStandings');
  
  // Data states
  const [currentSeasonData, setCurrentSeasonData] = useState(null);
  const [allTimeData, setAllTimeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [allHistoricalMatches, setAllHistoricalMatches] = useState([]);

  // Load all historical match data when component mounts
  useEffect(() => {
    loadAllHistoricalMatches();
  }, []);

  const loadAllHistoricalMatches = async () => {
    try {
      const basePath = process.env.PUBLIC_URL || '';
      const allMatches = [];
      
      // List of known historical season files to try
      const seasonFiles = [
        'all_matches_spring_2024.json',
        'all_matches_summer_2024.json', 
        'all_matches_fall_2024.json',
        'all_matches_spring_2025.json',
        'all_matches_summer_2025.json'
      ];
      
      // Try to load each season file
      for (const seasonFile of seasonFiles) {
        try {
          const response = await fetch(`${basePath}/data/${seasonFile}`);
          if (response.ok) {
            const matches = await response.json();
            console.log(`Loaded ${matches.length} matches from ${seasonFile}`);
            allMatches.push(...matches);
          }
        } catch (error) {
          console.log(`Could not load ${seasonFile}:`, error);
        }
      }
      
      // Also try archive directories
      const archiveSeasons = [
        'spring_2024',
        'summer_2024',
        'fall_2024',
        'spring_2025'
      ];
      
      for (const archiveSeason of archiveSeasons) {
        try {
          const response = await fetch(`${basePath}/data/archives/${archiveSeason}/all_matches_FINAL.json`);
          if (response.ok) {
            const matches = await response.json();
            console.log(`Loaded ${matches.length} matches from archive ${archiveSeason}`);
            allMatches.push(...matches);
          }
        } catch (error) {
          console.log(`Could not load archive ${archiveSeason}:`, error);
        }
      }
      
      // Include current season matches
      if (currentSeasonData?.matches) {
        allMatches.push(...currentSeasonData.matches);
      }
      
      console.log(`Total historical matches loaded for stats: ${allMatches.length}`);
      setAllHistoricalMatches(allMatches);
      
    } catch (error) {
      console.error('Error loading historical match data for stats:', error);
    }
  };

  // Load data on component mount
  useEffect(() => {
    loadStatsData();
  }, []);

  // Reload all-time data when historical matches are loaded
  useEffect(() => {
    if (allHistoricalMatches.length > 0) {
      loadAllTimeData();
    }
  }, [allHistoricalMatches]);

  const loadAllTimeData = async () => {
    try {
      const basePath = process.env.PUBLIC_URL || '';
      const [historyResponse, summaryResponse] = await Promise.all([
        fetch(`${basePath}/data/combined/player_history.json`),
        fetch(`${basePath}/data/combined/player_summary.json`)
      ]);

      if (historyResponse.ok && summaryResponse.ok) {
        const history = await historyResponse.json();
        const summary = await summaryResponse.json();
        
        const allTimeProcessed = processAllTimeData(history, summary, allHistoricalMatches);
        setAllTimeData(allTimeProcessed);
      }
    } catch (error) {
      console.log('Historical data not available:', error);
    }
  };

  const loadStatsData = async () => {
    try {
      setLoading(true);
      const basePath = process.env.PUBLIC_URL || '';
      
      // Load current season data
      const [matchesResponse, statsResponse] = await Promise.all([
        fetch(`${basePath}/data/all_matches_latest.json`),
        fetch(`${basePath}/data/player_stats_latest.json`)
      ]);

      if (matchesResponse.ok && statsResponse.ok) {
        const matches = await matchesResponse.json();
        const stats = await statsResponse.json();
        
        const currentData = processSeasonData(matches, stats);
        setCurrentSeasonData(currentData);
      }

    } catch (error) {
      console.error('Error loading stats data:', error);
    } finally {
      setLoading(false);
    }
  };

  const processSeasonData = (matches, stats) => {
    // Process team standings from player stats
    const teamStats = {};
    
    stats.forEach(player => {
      const team = player.team;
      if (!teamStats[team]) {
        teamStats[team] = {
          name: team,
          division: player.division || 'Unknown',
          players: [],
          totalWins: 0,
          totalLosses: 0,
          totalGamesWon: 0,
          totalGamesLost: 0
        };
      }
      
      teamStats[team].players.push({
        name: player.name,
        wins: player.wins,
        losses: player.losses,
        total: player.total,
        winPercentage: parseFloat(player.winPercentage),
        handicap: player.handicap
      });
      
      teamStats[team].totalWins += player.wins;
      teamStats[team].totalLosses += player.losses;
    });

    // Calculate team games AND matches won/lost from matches (with proper counting)
    const teamGameStats = {};
    const teamMatchStats = {};
    const seenMatchesForTeams = new Set();
    
    console.log(`Processing ${matches.length} matches for team game stats...`);
    
    matches.forEach(match => {
      // Create a unique identifier for each match to avoid counting duplicates
      const players = [match.homePlayer, match.awayPlayer].sort();
      const teams = [match.homeTeam, match.awayTeam].sort();
      const scores = [match.homeScore, match.awayScore].sort();
      const matchId = `${match.date}-${players.join('-')}-${teams.join('-')}-${scores.join('-')}`;
      
      // Skip if we've already processed this match
      if (seenMatchesForTeams.has(matchId)) {
        return;
      }
      seenMatchesForTeams.add(matchId);
      
      const homeTeam = match.homeTeam;
      const awayTeam = match.awayTeam;
      const homeScore = match.homeScore || 0;
      const awayScore = match.awayScore || 0;
      const winnerTeam = match.winnerTeam;
      
      // Initialize stats if needed
      if (!teamGameStats[homeTeam]) {
        teamGameStats[homeTeam] = { gamesWon: 0, gamesLost: 0 };
      }
      if (!teamGameStats[awayTeam]) {
        teamGameStats[awayTeam] = { gamesWon: 0, gamesLost: 0 };
      }
      if (!teamMatchStats[homeTeam]) {
        teamMatchStats[homeTeam] = { matchesWon: 0, matchesLost: 0 };
      }
      if (!teamMatchStats[awayTeam]) {
        teamMatchStats[awayTeam] = { matchesWon: 0, matchesLost: 0 };
      }
      
      // Game stats: Home team gets homeScore games won, awayScore games lost
      teamGameStats[homeTeam].gamesWon += homeScore;
      teamGameStats[homeTeam].gamesLost += awayScore;
      
      // Game stats: Away team gets awayScore games won, homeScore games lost
      teamGameStats[awayTeam].gamesWon += awayScore;
      teamGameStats[awayTeam].gamesLost += homeScore;
      
      // Match stats: Team that won gets +1 match win, other team gets +1 match loss
      if (winnerTeam === homeTeam) {
        teamMatchStats[homeTeam].matchesWon += 1;
        teamMatchStats[awayTeam].matchesLost += 1;
      } else if (winnerTeam === awayTeam) {
        teamMatchStats[awayTeam].matchesWon += 1;
        teamMatchStats[homeTeam].matchesLost += 1;
      }
      
      // Debug logging for first few matches
      if (seenMatchesForTeams.size <= 3) {
        console.log(`Match ${seenMatchesForTeams.size}: ${homeTeam} ${homeScore}-${awayScore} ${awayTeam} (Winner: ${winnerTeam})`);
        console.log(`${homeTeam} - Matches: ${teamMatchStats[homeTeam].matchesWon}/${teamMatchStats[homeTeam].matchesLost}, Games: ${teamGameStats[homeTeam].gamesWon}/${teamGameStats[homeTeam].gamesLost}`);
        console.log(`${awayTeam} - Matches: ${teamMatchStats[awayTeam].matchesWon}/${teamMatchStats[awayTeam].matchesLost}, Games: ${teamGameStats[awayTeam].gamesWon}/${teamGameStats[awayTeam].gamesLost}`);
      }
    });
    
    console.log(`Processed ${seenMatchesForTeams.size} unique matches for teams`);

    // Calculate win percentages and sort, using calculated match stats instead of player stats
    const teamsArray = Object.values(teamStats).map(team => {
      const gameStats = teamGameStats[team.name] || { gamesWon: 0, gamesLost: 0 };
      const matchStats = teamMatchStats[team.name] || { matchesWon: 0, matchesLost: 0 };
      
      // Debug logging for teams with issues
      if (team.name === "Instinct Void" || team.name === "Ball Busters") {
        console.log(`${team.name} - Calculated Matches: ${matchStats.matchesWon}/${matchStats.matchesLost}, Calculated Games: ${gameStats.gamesWon}/${gameStats.gamesLost}`);
      }
      
      return {
        ...team,
        totalWins: matchStats.matchesWon, // Use calculated match wins instead of player stats
        totalLosses: matchStats.matchesLost, // Use calculated match losses instead of player stats
        totalMatches: matchStats.matchesWon + matchStats.matchesLost,
        winPercentage: (gameStats.gamesWon + gameStats.gamesLost) > 0 
          ? (gameStats.gamesWon / (gameStats.gamesWon + gameStats.gamesLost)) * 100 
          : 0,
        totalGamesWon: gameStats.gamesWon,
        totalGamesLost: gameStats.gamesLost
      };
    }).sort((a, b) => b.winPercentage - a.winPercentage);

    // Calculate individual game wins/losses AND match wins/losses directly from matches (with deduplication)
    const playerGameStats = {};
    const playerMatchStats = {};
    const seenMatches = new Set();
    
    matches.forEach(match => {
      // Create a unique identifier for each match to avoid counting duplicates
      const players = [match.homePlayer, match.awayPlayer].sort();
      const teams = [match.homeTeam, match.awayTeam].sort();
      const scores = [match.homeScore, match.awayScore].sort();
      const matchId = `${match.date}-${players.join('-')}-${teams.join('-')}-${scores.join('-')}`;
      
      // Skip if we've already processed this match
      if (seenMatches.has(matchId)) {
        return;
      }
      seenMatches.add(matchId);
      
      const homePlayer = match.homePlayer;
      const awayPlayer = match.awayPlayer;
      const homeScore = match.homeScore || 0;
      const awayScore = match.awayScore || 0;
      const winner = match.winner;
      
      // Initialize stats if needed
      if (!playerGameStats[homePlayer]) {
        playerGameStats[homePlayer] = { gamesWon: 0, gamesLost: 0 };
      }
      if (!playerGameStats[awayPlayer]) {
        playerGameStats[awayPlayer] = { gamesWon: 0, gamesLost: 0 };
      }
      if (!playerMatchStats[homePlayer]) {
        playerMatchStats[homePlayer] = { matchesWon: 0, matchesLost: 0 };
      }
      if (!playerMatchStats[awayPlayer]) {
        playerMatchStats[awayPlayer] = { matchesWon: 0, matchesLost: 0 };
      }
      
      // Game stats (individual games within the match)
      playerGameStats[homePlayer].gamesWon += homeScore;
      playerGameStats[homePlayer].gamesLost += awayScore;
      playerGameStats[awayPlayer].gamesWon += awayScore;
      playerGameStats[awayPlayer].gamesLost += homeScore;
      
      // Match stats (who won the overall match)
      if (winner === homePlayer) {
        playerMatchStats[homePlayer].matchesWon += 1;
        playerMatchStats[awayPlayer].matchesLost += 1;
      } else if (winner === awayPlayer) {
        playerMatchStats[awayPlayer].matchesWon += 1;
        playerMatchStats[homePlayer].matchesLost += 1;
      }
    });

    // Process individual standings with both game and match data
    const individualStandings = stats.map(player => {
      const gameStats = playerGameStats[player.name] || { gamesWon: 0, gamesLost: 0 };
      const matchStats = playerMatchStats[player.name] || { matchesWon: 0, matchesLost: 0 };
      
      return {
        name: player.name,
        team: player.team,
        wins: matchStats.matchesWon, // Use calculated match wins
        losses: matchStats.matchesLost, // Use calculated match losses
        total: matchStats.matchesWon + matchStats.matchesLost,
        winPercentage: (gameStats.gamesWon + gameStats.gamesLost) > 0 
          ? (gameStats.gamesWon / (gameStats.gamesWon + gameStats.gamesLost)) * 100 
          : 0,
        handicap: player.handicap,
        division: player.division,
        gamesWon: gameStats.gamesWon,
        gamesLost: gameStats.gamesLost
      };
    }).sort((a, b) => b.winPercentage - a.winPercentage);

    return {
      teams: teamsArray,
      individuals: individualStandings,
      matches: matches
    };
  };

  const processAllTimeData = (history, summary, allMatches = []) => {
    // Process all-time team data
    const allTimeTeams = {};
    
    Object.values(summary).forEach(player => {
      const currentTeam = player.current_team;
      if (!currentTeam || !allTimeTeams[currentTeam]) {
        if (currentTeam) {
          allTimeTeams[currentTeam] = {
            name: currentTeam,
            players: [],
            totalWins: 0,
            totalLosses: 0,
            totalGamesWon: 0,
            totalGamesLost: 0
          };
        }
      }
      
      if (currentTeam && player.total_matches > 0) {
        // Fix: Ensure career_win_rate is between 0-1, and handle the calculation properly
        let winRate = player.career_win_rate;
        if (winRate > 1) {
          winRate = winRate / 100; // Convert percentage to decimal if needed
        }
        
        // Calculate wins first, then losses as the remainder
        const careerWins = Math.round(player.total_matches * winRate);
        const careerLosses = Math.max(0, player.total_matches - careerWins); // Ensure no negative losses
        
        allTimeTeams[currentTeam].players.push({
          name: player.name,
          wins: careerWins,
          losses: careerLosses,
          total: player.total_matches,
          winPercentage: winRate * 100,
          seasonsPlayed: player.seasons_played,
          gamesWon: 0, // We'll calculate this below
          gamesLost: 0
        });
        
        allTimeTeams[currentTeam].totalWins += careerWins;
        allTimeTeams[currentTeam].totalLosses += careerLosses;
      }
    });

    // Calculate all-time individual game wins/losses from historical matches (with deduplication)
    const playerGameStats = {};
    const seenMatches = new Set();
    
    allMatches.forEach(match => {
      // Create a unique identifier for each match to avoid counting duplicates
      const players = [match.homePlayer, match.awayPlayer].sort();
      const teams = [match.homeTeam, match.awayTeam].sort();
      const scores = [match.homeScore, match.awayScore].sort();
      const matchId = `${match.date}-${players.join('-')}-${teams.join('-')}-${scores.join('-')}`;
      
      // Skip if we've already processed this match
      if (seenMatches.has(matchId)) {
        return;
      }
      seenMatches.add(matchId);
      
      const homePlayer = match.homePlayer;
      const awayPlayer = match.awayPlayer;
      const homeScore = match.homeScore || 0;
      const awayScore = match.awayScore || 0;
      
      if (!playerGameStats[homePlayer]) {
        playerGameStats[homePlayer] = { gamesWon: 0, gamesLost: 0 };
      }
      if (!playerGameStats[awayPlayer]) {
        playerGameStats[awayPlayer] = { gamesWon: 0, gamesLost: 0 };
      }
      
      // Home player's games won/lost within this match
      playerGameStats[homePlayer].gamesWon += homeScore;
      playerGameStats[homePlayer].gamesLost += awayScore;
      
      // Away player's games won/lost within this match
      playerGameStats[awayPlayer].gamesWon += awayScore;
      playerGameStats[awayPlayer].gamesLost += homeScore;
    });

    // Update team players with game stats
    Object.values(allTimeTeams).forEach(team => {
      team.players.forEach(player => {
        if (playerGameStats[player.name]) {
          player.gamesWon = playerGameStats[player.name].gamesWon;
          player.gamesLost = playerGameStats[player.name].gamesLost;
        }
      });
    });

    // Calculate all-time team games from historical matches
    const teamGameStats = {};
    const seenMatchesForTeams = new Set();
    
    allMatches.forEach(match => {
      // Create a unique identifier for each match to avoid counting duplicates
      const players = [match.homePlayer, match.awayPlayer].sort();
      const teams = [match.homeTeam, match.awayTeam].sort();
      const scores = [match.homeScore, match.awayScore].sort();
      const matchId = `${match.date}-${players.join('-')}-${teams.join('-')}-${scores.join('-')}`;
      
      // Skip if we've already processed this match
      if (seenMatchesForTeams.has(matchId)) {
        return;
      }
      seenMatchesForTeams.add(matchId);
      
      const homeTeam = match.homeTeam;
      const awayTeam = match.awayTeam;
      const homeScore = match.homeScore || 0;
      const awayScore = match.awayScore || 0;
      
      if (!teamGameStats[homeTeam]) {
        teamGameStats[homeTeam] = { gamesWon: 0, gamesLost: 0 };
      }
      if (!teamGameStats[awayTeam]) {
        teamGameStats[awayTeam] = { gamesWon: 0, gamesLost: 0 };
      }
      
      // Home team gets homeScore games won, awayScore games lost
      teamGameStats[homeTeam].gamesWon += homeScore;
      teamGameStats[homeTeam].gamesLost += awayScore;
      
      // Away team gets awayScore games won, homeScore games lost
      teamGameStats[awayTeam].gamesWon += awayScore;
      teamGameStats[awayTeam].gamesLost += homeScore;
    });

    // Calculate win percentages and sort, including proper game stats
    const allTimeTeamsArray = Object.values(allTimeTeams).map(team => {
      const gameStats = teamGameStats[team.name] || { gamesWon: 0, gamesLost: 0 };
      
      return {
        ...team,
        totalMatches: team.totalWins + team.totalLosses,
        winPercentage: (gameStats.gamesWon + gameStats.gamesLost) > 0 
          ? (gameStats.gamesWon / (gameStats.gamesWon + gameStats.gamesLost)) * 100 
          : 0,
        totalGamesWon: gameStats.gamesWon,
        totalGamesLost: gameStats.gamesLost
      };
    }).sort((a, b) => b.winPercentage - a.winPercentage);

    // Process all-time individual standings with game data
    const allTimeIndividuals = Object.values(summary)
      .filter(player => player.total_matches > 0)
      .map(player => {
        // Fix: Same calculation fix for individuals
        let winRate = player.career_win_rate;
        if (winRate > 1) {
          winRate = winRate / 100;
        }
        
        const careerWins = Math.round(player.total_matches * winRate);
        const careerLosses = Math.max(0, player.total_matches - careerWins);
        
        return {
          name: player.name,
          team: player.current_team,
          wins: careerWins,
          losses: careerLosses,
          total: player.total_matches,
          winPercentage: winRate * 100,
          seasonsPlayed: player.seasons_played,
          gamesWon: playerGameStats[player.name]?.gamesWon || 0,
          gamesLost: playerGameStats[player.name]?.gamesLost || 0
        };
      })
      .sort((a, b) => b.winPercentage - a.winPercentage);

    return {
      teams: allTimeTeamsArray,
      individuals: allTimeIndividuals
    };
  };

  const renderSectionButtons = () => (
    <div className="flex justify-center mb-6">
      <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-50">
        {[
          { id: 'teamStandings', label: 'Team Standings' },
          { id: 'individualStandings', label: 'Individual Standings' },
          { id: 'teamHistory', label: 'Team History' }
        ].map(section => (
          <button
            key={section.id}
            onClick={() => setActiveSection(section.id)}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeSection === section.id
                ? 'bg-white text-neutral-900 shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {section.label}
          </button>
        ))}
      </div>
    </div>
  );

  const renderContent = () => {
    const commonProps = {
      currentSeasonData,
      allTimeData,
      allHistoricalMatches
    };

    switch (activeSection) {
      case 'teamStandings':
        return <TeamStandings {...commonProps} />;
      case 'individualStandings':
        return <IndividualStandings {...commonProps} />;
      case 'teamHistory':
        return <TeamHistory {...commonProps} />;
      default:
        return <TeamStandings {...commonProps} />;
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto p-4">
        <h1 className="app-title text-center mb-8">League Statistics</h1>
        <div className="text-center">Loading stats data...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4">
      <h1 className="app-title text-center mb-8">League Statistics</h1>
      
      {renderSectionButtons()}
      
      <div className="relative overflow-hidden">
        <div className={`transition-transform duration-300 ease-in-out`}>
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default Stats;