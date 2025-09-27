/**
 * StatsDataLoader.js
 * Clean, focused data loader for statistics page
 * Loads current season + historical data for game-based statistics
 */

/**
 * Load all stats data needed for the statistics page
 * @returns {Promise<Object>} Object containing current and historical player/team stats
 */
export const loadStatsData = async () => {
  try {
    const basePath = process.env.PUBLIC_URL || '';
    
    console.log('=== LOADING STATS DATA ===');
    
    // Load current season data
    const currentData = await loadCurrentSeasonData(basePath);
    console.log(`✓ Current season: ${currentData.players.length} players, ${currentData.matches.length} matches`);
    
    // Load historical data
    const historicalData = await loadHistoricalData(basePath);
    console.log(`✓ Historical data: ${historicalData.totalPlayers} players across ${historicalData.seasons.length} seasons`);
    
    // Combine and process the data
    const processedData = combineAndProcessData(currentData, historicalData);
    console.log(`✓ Processed: ${processedData.individuals.current.length} current players, ${processedData.individuals.allTime.length} all-time players`);
    
    console.log('=== STATS DATA LOADING COMPLETE ===');
    return processedData;
    
  } catch (error) {
    console.error('Error loading stats data:', error);
    throw new Error('Failed to load statistics data: ' + error.message);
  }
};

/**
 * Load current season player stats and matches
 */
async function loadCurrentSeasonData(basePath) {
  const playersResponse = await fetch(`${basePath}/data/player_stats_latest.json`);
  const matchesResponse = await fetch(`${basePath}/data/all_matches_latest.json`);
  
  if (!playersResponse.ok || !matchesResponse.ok) {
    throw new Error('Failed to load current season data');
  }
  
  const players = await playersResponse.json();
  const matches = await matchesResponse.json();
  
  // Keep all matches including forfeits for match win/loss calculations
  // (forfeits count as match wins/losses but may be excluded from other calculations)
  
  return {
    players,
    matches, // Keep all matches including forfeits
    season: 'Current',
    year: new Date().getFullYear()
  };
}

/**
 * Load historical data from archives
 */
async function loadHistoricalData(basePath) {
  const historicalSeasons = [];
  let totalPlayers = 0;
  
  // Known historical seasons to try loading
  const seasonsToLoad = [
    { name: 'summer', year: 2025 },
    { name: 'spring', year: 2025 }
  ];
  
  for (const season of seasonsToLoad) {
    try {
      const seasonData = await loadHistoricalSeason(basePath, season.name, season.year);
      if (seasonData) {
        historicalSeasons.push(seasonData);
        totalPlayers += seasonData.players.length;
        console.log(`✓ Loaded ${season.name} ${season.year}: ${seasonData.players.length} players, ${seasonData.matches.length} matches`);
      }
    } catch (error) {
      console.log(`✗ Could not load ${season.name} ${season.year}: ${error.message}`);
    }
  }
  
  return {
    seasons: historicalSeasons,
    totalPlayers
  };
}

/**
 * Load a specific historical season
 */
async function loadHistoricalSeason(basePath, seasonName, seasonYear) {
  const seasonKey = `${seasonName}_${seasonYear}`;
  
  try {
    // Try loading from archives directory
    const playersResponse = await fetch(`${basePath}/data/archives/${seasonKey}/player_stats_FINAL.json`);
    const matchesResponse = await fetch(`${basePath}/data/archives/${seasonKey}/all_matches_FINAL.json`);
    
    if (!playersResponse.ok || !matchesResponse.ok) {
      return null;
    }
    
    const players = await playersResponse.json();
    const matches = await matchesResponse.json();
    
    // Keep all matches including forfeits (they count for match win/loss)
    // Add season metadata
    const enhancedPlayers = players.map(player => ({
      ...player,
      season_name: player.season_name || seasonName,
      season_year: player.season_year || seasonYear
    }));
    
    return {
      players: enhancedPlayers,
      matches, // Keep all matches including forfeits
      season: seasonName,
      year: seasonYear,
      seasonKey
    };
    
  } catch (error) {
    throw new Error(`Failed to load ${seasonKey}: ${error.message}`);
  }
}

/**
 * Combine current and historical data into processed statistics
 */
function combineAndProcessData(currentData, historicalData) {
  // Process individual player statistics
  const currentIndividuals = processCurrentIndividuals(currentData);
  const allTimeIndividuals = processAllTimeIndividuals(currentData, historicalData);
  
  // Process team statistics
  const currentTeams = processCurrentTeams(currentData);
  const allTimeTeams = processAllTimeTeams(currentData, historicalData);
  
  return {
    individuals: {
      current: currentIndividuals,
      allTime: allTimeIndividuals
    },
    teams: {
      current: currentTeams,
      allTime: allTimeTeams
    },
    meta: {
      currentSeason: {
        name: currentData.season,
        year: currentData.year,
        playerCount: currentData.players.length,
        matchCount: currentData.matches.length
      },
      historicalSeasons: historicalData.seasons.map(season => ({
        name: season.season,
        year: season.year,
        playerCount: season.players.length,
        matchCount: season.matches.length
      }))
    }
  };
}

/**
 * Process current season individual player statistics
 */
function processCurrentIndividuals(currentData) {
  // Calculate match statistics from actual match data
  const playerMatchStats = calculatePlayerMatchStats([currentData]);
  
  return currentData.players
    .map(player => {
      // Parse win percentage (remove % symbol)
      const originalWinPct = parseFloat(player.winPercentage.replace('%', ''));
      
      // Get match stats for this player
      const matchStats = playerMatchStats[player.name] || { 
        matchesWon: 0, 
        matchesLost: 0,
        forfeitMatches: 0,
        forfeitGamesWon: 0,
        forfeitGamesLost: 0 
      };
      
      // Calculate adjusted win percentage excluding forfeit games
      const totalForfeitGames = matchStats.forfeitGamesWon + matchStats.forfeitGamesLost;
      const nonForfeitGamesWon = player.wins - matchStats.forfeitGamesWon;
      const nonForfeitGamesLost = player.losses - matchStats.forfeitGamesLost;
      const nonForfeitTotalGames = nonForfeitGamesWon + nonForfeitGamesLost;
      
      const adjustedWinPercentage = nonForfeitTotalGames > 0 
        ? (nonForfeitGamesWon / nonForfeitTotalGames) * 100 
        : 0;
      
      return {
        name: player.name,
        team: player.team,
        handicap: player.handicap,
        division: player.division,
        gamesWon: player.wins,
        gamesLost: player.losses,
        totalGames: player.total,
        matchesWon: matchStats.matchesWon,
        matchesLost: matchStats.matchesLost,
        totalMatches: matchStats.matchesWon + matchStats.matchesLost,
        winPercentage: adjustedWinPercentage,
        originalWinPercentage: originalWinPct,
        forfeitMatches: matchStats.forfeitMatches,
        forfeitGamesTotal: totalForfeitGames,
        nonForfeitGamesWon,
        nonForfeitGamesLost,
        nonForfeitTotalGames,
        seasonsPlayed: 1 // Current season only
      };
    })
    .sort((a, b) => b.winPercentage - a.winPercentage);
}
/**
 * Calculate team wins and losses based on match results by date
 * @param {Array} seasonDataArray - Array of season data objects with matches
 * @returns {Object} Team win/loss statistics keyed by team name
 */
function calculateTeamWinLoss(seasonDataArray) {
  const teamWinLoss = {};
  const teamGamesByDate = {};
  
  // Group matches by team and date, summing GAME SCORES
  seasonDataArray.forEach(seasonData => {
    if (!seasonData.matches || !Array.isArray(seasonData.matches)) {
      return;
    }
    
    seasonData.matches.forEach(match => {
      const { date, homeScore, awayScore, homeTeam, awayTeam } = match;
      
      if (!date || !homeTeam || !awayTeam || homeScore === undefined || awayScore === undefined) {
        return;
      }
      
      // Create date key for grouping
      const dateKey = date;
      
      if (!teamGamesByDate[dateKey]) {
        teamGamesByDate[dateKey] = {};
      }
      
      // Initialize team data for this date if needed
      if (!teamGamesByDate[dateKey][homeTeam]) {
        teamGamesByDate[dateKey][homeTeam] = { totalGames: 0, opponent: null };
      }
      if (!teamGamesByDate[dateKey][awayTeam]) {
        teamGamesByDate[dateKey][awayTeam] = { totalGames: 0, opponent: null };
      }
      
      // Set opponents
      teamGamesByDate[dateKey][homeTeam].opponent = awayTeam;
      teamGamesByDate[dateKey][awayTeam].opponent = homeTeam;
      
      // Add GAME SCORES (not match wins)
      teamGamesByDate[dateKey][homeTeam].totalGames += homeScore;
      teamGamesByDate[dateKey][awayTeam].totalGames += awayScore;
    });
  });
  
  // Determine team wins/losses for each date based on total game scores
  Object.keys(teamGamesByDate).forEach(dateKey => {
    const teamsOnDate = teamGamesByDate[dateKey];
    
    Object.keys(teamsOnDate).forEach(teamName => {
      const teamData = teamsOnDate[teamName];
      const opponentName = teamData.opponent;
      
      if (!opponentName || !teamsOnDate[opponentName]) {
        return; // Skip if no opponent data
      }
      
      // Initialize team win/loss tracking
      if (!teamWinLoss[teamName]) {
        teamWinLoss[teamName] = { teamWins: 0, teamLosses: 0 };
      }
      
      // Compare team's total games vs opponent's total games
      const teamTotalGames = teamData.totalGames;
      const opponentTotalGames = teamsOnDate[opponentName].totalGames;
      
      // Only count once per team matchup (avoid double counting)
      // We'll count when processing the team alphabetically first
      if (teamName < opponentName) {
        if (teamTotalGames > opponentTotalGames) {
          teamWinLoss[teamName].teamWins += 1;
          // Initialize opponent if needed
          if (!teamWinLoss[opponentName]) {
            teamWinLoss[opponentName] = { teamWins: 0, teamLosses: 0 };
          }
          teamWinLoss[opponentName].teamLosses += 1;
        } else if (teamTotalGames < opponentTotalGames) {
          teamWinLoss[teamName].teamLosses += 1;
          // Initialize opponent if needed
          if (!teamWinLoss[opponentName]) {
            teamWinLoss[opponentName] = { teamWins: 0, teamLosses: 0 };
          }
          teamWinLoss[opponentName].teamWins += 1;
        }
        // Note: ties are ignored (no team win/loss recorded)
      }
    });
  });
  
  return teamWinLoss;
}

/**
 * Calculate player match statistics from match data
 * @param {Array} seasonDataArray - Array of season data objects with matches
 * @returns {Object} Player match statistics keyed by player name
 */
function calculatePlayerMatchStats(seasonDataArray) {
  const playerMatchStats = {};
  const processedMatches = new Set();
  
  // Process all matches from all seasons
  seasonDataArray.forEach(seasonData => {
    if (!seasonData.matches || !Array.isArray(seasonData.matches)) {
      return;
    }
    
    seasonData.matches.forEach(match => {
      const homePlayer = match.homePlayer;
      const awayPlayer = match.awayPlayer;
      const winner = match.winner;
      const forfeit = match.forfeit || false;
      const homeScore = match.homeScore || 0;
      const awayScore = match.awayScore || 0;
      
      // Skip if any required data is missing
      if (!homePlayer || !awayPlayer || !winner) {
        return;
      }
      
      // Create unique match identifier
      const players = [homePlayer, awayPlayer].sort();
      const matchId = `${match.date}-${players[0]}-${players[1]}-${match.seasonId || 'unknown'}`;
      
      if (processedMatches.has(matchId)) {
        return;
      }
      processedMatches.add(matchId);
      
      // Initialize player stats if they don't exist
      if (!playerMatchStats[homePlayer]) {
        playerMatchStats[homePlayer] = { 
          matchesWon: 0, 
          matchesLost: 0,
          forfeitMatches: 0,
          forfeitGamesWon: 0,
          forfeitGamesLost: 0 
        };
      }
      if (!playerMatchStats[awayPlayer]) {
        playerMatchStats[awayPlayer] = { 
          matchesWon: 0, 
          matchesLost: 0,
          forfeitMatches: 0,
          forfeitGamesWon: 0,
          forfeitGamesLost: 0 
        };
      }
      
      // Record match result for each player
      if (winner === homePlayer) {
        playerMatchStats[homePlayer].matchesWon += 1;
        playerMatchStats[awayPlayer].matchesLost += 1;
        
        if (forfeit) {
          playerMatchStats[homePlayer].forfeitMatches += 1;
          playerMatchStats[awayPlayer].forfeitMatches += 1;
          playerMatchStats[homePlayer].forfeitGamesWon += homeScore;
          playerMatchStats[awayPlayer].forfeitGamesLost += awayScore;
        }
      } else if (winner === awayPlayer) {
        playerMatchStats[awayPlayer].matchesWon += 1;
        playerMatchStats[homePlayer].matchesLost += 1;
        
        if (forfeit) {
          playerMatchStats[awayPlayer].forfeitMatches += 1;
          playerMatchStats[homePlayer].forfeitMatches += 1;
          playerMatchStats[awayPlayer].forfeitGamesWon += awayScore;
          playerMatchStats[homePlayer].forfeitGamesLost += homeScore;
        }
      }
    });
  });
  
  return playerMatchStats;
}

/**
 * Process all-time individual player statistics
 */
function processAllTimeIndividuals(currentData, historicalData) {
  const playerTotals = {};
  
  // Calculate match statistics from all seasons
  const allSeasonData = [currentData, ...historicalData.seasons];
  const playerMatchStats = calculatePlayerMatchStats(allSeasonData);
  
  // Add current season data
  currentData.players.forEach(player => {
    playerTotals[player.name] = {
      name: player.name,
      currentTeam: player.team,
      currentHandicap: player.handicap,
      currentDivision: player.division,
      gamesWon: player.wins,
      gamesLost: player.losses,
      seasonsPlayed: 1,
      seasonHistory: [{
        season: currentData.season,
        year: currentData.year,
        team: player.team,
        gamesWon: player.wins,
        gamesLost: player.losses,
        winPercentage: parseFloat(player.winPercentage.replace('%', ''))
      }]
    };
  });
  
  // Add historical season data
  historicalData.seasons.forEach(seasonData => {
    seasonData.players.forEach(player => {
      if (!playerTotals[player.name]) {
        playerTotals[player.name] = {
          name: player.name,
          currentTeam: player.team,
          currentHandicap: player.handicap,
          currentDivision: player.division,
          gamesWon: 0,
          gamesLost: 0,
          seasonsPlayed: 0,
          seasonHistory: []
        };
      }
      
      // Add historical games to totals
      playerTotals[player.name].gamesWon += player.wins;
      playerTotals[player.name].gamesLost += player.losses;
      playerTotals[player.name].seasonsPlayed += 1;
      
      // Add season to history
      playerTotals[player.name].seasonHistory.push({
        season: seasonData.season,
        year: seasonData.year,
        team: player.team,
        gamesWon: player.wins,
        gamesLost: player.losses,
        winPercentage: parseFloat(player.winPercentage.replace('%', ''))
      });
    });
  });
  
  // Convert to array and calculate final percentages
  return Object.values(playerTotals)
    .filter(player => player.gamesWon + player.gamesLost > 0) // Only players with games
    .map(player => {
      const totalGames = player.gamesWon + player.gamesLost;
      
      // Get match stats for this player across all seasons
      const matchStats = playerMatchStats[player.name] || { 
        matchesWon: 0, 
        matchesLost: 0,
        forfeitMatches: 0,
        forfeitGamesWon: 0,
        forfeitGamesLost: 0 
      };
      
      // Calculate adjusted win percentage excluding forfeit games
      const totalForfeitGames = matchStats.forfeitGamesWon + matchStats.forfeitGamesLost;
      const nonForfeitGamesWon = player.gamesWon - matchStats.forfeitGamesWon;
      const nonForfeitGamesLost = player.gamesLost - matchStats.forfeitGamesLost;
      const nonForfeitTotalGames = nonForfeitGamesWon + nonForfeitGamesLost;
      
      const adjustedWinPercentage = nonForfeitTotalGames > 0 
        ? (nonForfeitGamesWon / nonForfeitTotalGames) * 100 
        : 0;
      
      const originalWinPercentage = totalGames > 0 ? (player.gamesWon / totalGames) * 100 : 0;
      
      return {
        name: player.name,
        team: player.currentTeam,
        handicap: player.currentHandicap,
        division: player.currentDivision,
        gamesWon: player.gamesWon,
        gamesLost: player.gamesLost,
        totalGames,
        matchesWon: matchStats.matchesWon,
        matchesLost: matchStats.matchesLost,
        totalMatches: matchStats.matchesWon + matchStats.matchesLost,
        winPercentage: adjustedWinPercentage,
        originalWinPercentage,
        forfeitMatches: matchStats.forfeitMatches,
        forfeitGamesTotal: totalForfeitGames,
        nonForfeitGamesWon,
        nonForfeitGamesLost,
        nonForfeitTotalGames,
        seasonsPlayed: player.seasonsPlayed,
        seasonHistory: player.seasonHistory
      };
    })
    .sort((a, b) => b.winPercentage - a.winPercentage);
}

/**
 * Process current season team statistics
 */
function processCurrentTeams(currentData) {
  const teamTotals = {};
  
  // Calculate team wins/losses from match results
  const teamWinLoss = calculateTeamWinLoss([currentData]);
  
  // Calculate individual player match stats (same as individual standings)
  const playerMatchStats = calculatePlayerMatchStats([currentData]);
  
  // Aggregate team statistics from player data
  currentData.players.forEach(player => {
    const team = player.team;
    
    if (!teamTotals[team]) {
      teamTotals[team] = {
        name: team,
        division: player.division,
        gamesWon: 0,
        gamesLost: 0,
        players: [],
        playerCount: 0
      };
    }
    
    // Get match stats for this player (same calculation as individual standings)
    const matchStats = playerMatchStats[player.name] || { 
      matchesWon: 0, 
      matchesLost: 0,
      forfeitMatches: 0,
      forfeitGamesWon: 0,
      forfeitGamesLost: 0 
    };
    
    teamTotals[team].gamesWon += player.wins;
    teamTotals[team].gamesLost += player.losses;
    teamTotals[team].playerCount += 1;
    teamTotals[team].players.push({
      name: player.name,
      handicap: player.handicap,
      gamesWon: player.wins,
      gamesLost: player.losses,
      matchesWon: matchStats.matchesWon,
      matchesLost: matchStats.matchesLost,
      forfeitMatches: matchStats.forfeitMatches,
      winPercentage: parseFloat(player.winPercentage.replace('%', ''))
    });
  });
  
  // Convert to array and calculate percentages
  return Object.values(teamTotals)
    .map(team => {
      const totalGames = team.gamesWon + team.gamesLost;
      const winPercentage = totalGames > 0 ? (team.gamesWon / totalGames) * 100 : 0;
      
      // Get team win/loss data
      const teamWinLossData = teamWinLoss[team.name] || { teamWins: 0, teamLosses: 0 };
      
      return {
        name: team.name,
        division: team.division,
        gamesWon: team.gamesWon,
        gamesLost: team.gamesLost,
        totalGames,
        teamWins: teamWinLossData.teamWins,
        teamLosses: teamWinLossData.teamLosses,
        totalTeamMatches: teamWinLossData.teamWins + teamWinLossData.teamLosses,
        winPercentage,
        playerCount: team.playerCount,
        players: team.players.sort((a, b) => b.winPercentage - a.winPercentage)
      };
    })
    .sort((a, b) => b.winPercentage - a.winPercentage);
}

/**
 * Process all-time team statistics
 */
function processAllTimeTeams(currentData, historicalData) {
  const teamTotals = {};
  
  // Calculate team wins/losses from all seasons
  const allSeasonData = [currentData, ...historicalData.seasons];
  const teamWinLoss = calculateTeamWinLoss(allSeasonData);
  
  // Calculate individual player match stats from all seasons (same as individual standings)
  const playerMatchStats = calculatePlayerMatchStats(allSeasonData);
  
  // Helper function to add team data
  const addTeamData = (players, season, year) => {
    players.forEach(player => {
      const team = player.team;
      
      if (!teamTotals[team]) {
        teamTotals[team] = {
          name: team,
          currentDivision: player.division,
          gamesWon: 0,
          gamesLost: 0,
          seasonsActive: new Set(),
          playerHistory: {}
        };
      }
      
      teamTotals[team].gamesWon += player.wins;
      teamTotals[team].gamesLost += player.losses;
      teamTotals[team].seasonsActive.add(`${season}_${year}`);
      
      // Track player history for this team
      if (!teamTotals[team].playerHistory[player.name]) {
        teamTotals[team].playerHistory[player.name] = {
          name: player.name,
          seasons: [],
          totalGamesWon: 0,
          totalGamesLost: 0
        };
      }
      
      teamTotals[team].playerHistory[player.name].totalGamesWon += player.wins;
      teamTotals[team].playerHistory[player.name].totalGamesLost += player.losses;
      teamTotals[team].playerHistory[player.name].seasons.push({
        season,
        year,
        gamesWon: player.wins,
        gamesLost: player.losses,
        handicap: player.handicap
      });
    });
  };
  
  // Add current season data
  addTeamData(currentData.players, currentData.season, currentData.year);
  
  // Add historical data
  historicalData.seasons.forEach(seasonData => {
    addTeamData(seasonData.players, seasonData.season, seasonData.year);
  });
  
  // Convert to array and calculate final statistics
  return Object.values(teamTotals)
    .map(team => {
      const totalGames = team.gamesWon + team.gamesLost;
      const winPercentage = totalGames > 0 ? (team.gamesWon / totalGames) * 100 : 0;
      const seasonsActive = team.seasonsActive.size;
      
      // Get team win/loss data
      const teamWinLossData = teamWinLoss[team.name] || { teamWins: 0, teamLosses: 0 };
      
      // Get current active players (players who played in current season)
      const currentPlayers = Object.values(team.playerHistory)
        .filter(player => player.seasons.some(s => s.season === currentData.season))
        .map(player => {
          const totalPlayerGames = player.totalGamesWon + player.totalGamesLost;
          const playerWinPct = totalPlayerGames > 0 ? (player.totalGamesWon / totalPlayerGames) * 100 : 0;
          const currentSeasonData = player.seasons.find(s => s.season === currentData.season);
          
          // Get match stats for this player (same calculation as individual standings)
          const matchStats = playerMatchStats[player.name] || { 
            matchesWon: 0, 
            matchesLost: 0,
            forfeitMatches: 0,
            forfeitGamesWon: 0,
            forfeitGamesLost: 0 
          };
          
          return {
            name: player.name,
            handicap: currentSeasonData ? currentSeasonData.handicap : null,
            gamesWon: player.totalGamesWon,
            gamesLost: player.totalGamesLost,
            matchesWon: matchStats.matchesWon,
            matchesLost: matchStats.matchesLost,
            forfeitMatches: matchStats.forfeitMatches,
            winPercentage: playerWinPct,
            seasonsWithTeam: player.seasons.length
          };
        })
        .sort((a, b) => b.winPercentage - a.winPercentage);
      
      return {
        name: team.name,
        division: team.currentDivision,
        gamesWon: team.gamesWon,
        gamesLost: team.gamesLost,
        totalGames,
        teamWins: teamWinLossData.teamWins,
        teamLosses: teamWinLossData.teamLosses,
        totalTeamMatches: teamWinLossData.teamWins + teamWinLossData.teamLosses,
        winPercentage,
        seasonsActive,
        playerCount: currentPlayers.length,
        players: currentPlayers
      };
    })
    .sort((a, b) => b.winPercentage - a.winPercentage);
}