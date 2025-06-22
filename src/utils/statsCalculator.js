/**
 * Utility functions for calculating team and individual statistics from match data
 */

/**
 * Create a unique match identifier to prevent duplicate counting
 */
function createMatchId(match) {
  const players = [match.homePlayer, match.awayPlayer].sort();
  const teams = [match.homeTeam, match.awayTeam].sort();
  const scores = [match.homeScore, match.awayScore].sort();
  return `${match.date}-${players.join('-')}-${teams.join('-')}-${scores.join('-')}`;
}

/**
 * Calculate individual player stats from match data
 */
export function calculatePlayerStats(matches, enableDebug = false) {
  const playerGameStats = {};
  const playerMatchStats = {};
  const seenMatches = new Set();
  
  if (enableDebug) {
    console.log(`Processing ${matches.length} matches for player stats...`);
  }
  
  matches.forEach(match => {
    const matchId = createMatchId(match);
    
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
  
  if (enableDebug) {
    console.log(`Processed ${seenMatches.size} unique matches for players`);
  }
  
  return {
    playerGameStats,
    playerMatchStats,
    totalUniqueMatches: seenMatches.size
  };
}

/**
 * Calculate team stats from match data
 */
export function calculateTeamStats(matches, enableDebug = false) {
  const teamGameStats = {};
  const teamMatchStats = {};
  const seenMatches = new Set();
  
  if (enableDebug) {
    console.log(`Processing ${matches.length} matches for team stats...`);
  }
  
  matches.forEach(match => {
    const matchId = createMatchId(match);
    
    // Skip if we've already processed this match
    if (seenMatches.has(matchId)) {
      return;
    }
    seenMatches.add(matchId);
    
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
    if (enableDebug && seenMatches.size <= 3) {
      console.log(`Match ${seenMatches.size}: ${homeTeam} ${homeScore}-${awayScore} ${awayTeam} (Winner: ${winnerTeam})`);
      console.log(`${homeTeam} - Matches: ${teamMatchStats[homeTeam].matchesWon}/${teamMatchStats[homeTeam].matchesLost}, Games: ${teamGameStats[homeTeam].gamesWon}/${teamGameStats[homeTeam].gamesLost}`);
      console.log(`${awayTeam} - Matches: ${teamMatchStats[awayTeam].matchesWon}/${teamMatchStats[awayTeam].matchesLost}, Games: ${teamGameStats[awayTeam].gamesWon}/${teamGameStats[awayTeam].gamesLost}`);
    }
  });
  
  if (enableDebug) {
    console.log(`Processed ${seenMatches.size} unique matches for teams`);
  }
  
  return {
    teamGameStats,
    teamMatchStats,
    totalUniqueMatches: seenMatches.size
  };
}

/**
 * Process individual standings data
 */
export function processIndividualStandings(playerStats, playerGameStats, playerMatchStats) {
  return playerStats.map(player => {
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
}

/**
 * Process team standings data from player stats and calculated match data
 */
export function processTeamStandings(playerStats, teamGameStats, teamMatchStats, playerGameStats, playerMatchStats) {
  // First, create basic team structure from player stats
  const teamStats = {};
  
  playerStats.forEach(player => {
    const team = player.team;
    if (!teamStats[team]) {
      teamStats[team] = {
        name: team,
        division: player.division || 'Unknown',
        players: [],
        totalWins: 0,
        totalLosses: 0
      };
    }
    
    // Get calculated player stats
    const playerGameData = playerGameStats[player.name] || { gamesWon: 0, gamesLost: 0 };
    const playerMatchData = playerMatchStats[player.name] || { matchesWon: 0, matchesLost: 0 };
    
    teamStats[team].players.push({
      name: player.name,
      wins: playerMatchData.matchesWon, // Use calculated match wins
      losses: playerMatchData.matchesLost, // Use calculated match losses
      total: playerMatchData.matchesWon + playerMatchData.matchesLost,
      winPercentage: (playerGameData.gamesWon + playerGameData.gamesLost) > 0 
        ? (playerGameData.gamesWon / (playerGameData.gamesWon + playerGameData.gamesLost)) * 100 
        : parseFloat(player.winPercentage),
      handicap: player.handicap,
      gamesWon: playerGameData.gamesWon,
      gamesLost: playerGameData.gamesLost
    });
    
    // Note: We'll override totalWins/totalLosses with calculated match data below
    teamStats[team].totalWins += player.wins;
    teamStats[team].totalLosses += player.losses;
  });

  // Now create final team array with calculated match and game stats
  const teamsArray = Object.values(teamStats).map(team => {
    const gameStats = teamGameStats[team.name] || { gamesWon: 0, gamesLost: 0 };
    const matchStats = teamMatchStats[team.name] || { matchesWon: 0, matchesLost: 0 };
    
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

  return teamsArray;
}

/**
 * Process all-time individual standings with historical data
 */
export function processAllTimeIndividualStandings(summaryData, playerGameStats, playerMatchStats) {
  return Object.values(summaryData)
    .filter(player => player.total_matches > 0)
    .map(player => {
      // Use calculated match stats if available, otherwise fall back to summary data
      const matchStats = playerMatchStats[player.name];
      const gameStats = playerGameStats[player.name] || { gamesWon: 0, gamesLost: 0 };
      
      let careerWins, careerLosses, gameWinPercentage;
      
      if (matchStats && (matchStats.matchesWon + matchStats.matchesLost) > 0) {
        // Use calculated data from matches
        careerWins = matchStats.matchesWon;
        careerLosses = matchStats.matchesLost;
      } else {
        // Fall back to summary data calculation
        let winRate = player.career_win_rate;
        if (winRate > 1) {
          winRate = winRate / 100;
        }
        careerWins = Math.round(player.total_matches * winRate);
        careerLosses = Math.max(0, player.total_matches - careerWins);
      }
      
      // Calculate win percentage based on games, not matches
      gameWinPercentage = (gameStats.gamesWon + gameStats.gamesLost) > 0 
        ? (gameStats.gamesWon / (gameStats.gamesWon + gameStats.gamesLost)) * 100 
        : 0;
      
      return {
        name: player.name,
        team: player.current_team,
        wins: careerWins,
        losses: careerLosses,
        total: careerWins + careerLosses,
        winPercentage: gameWinPercentage,
        seasonsPlayed: player.seasons_played,
        gamesWon: gameStats.gamesWon,
        gamesLost: gameStats.gamesLost
      };
    })
    .sort((a, b) => b.winPercentage - a.winPercentage);
}

/**
 * Process all-time team standings with historical data
 */
export function processAllTimeTeamStandings(summaryData, teamGameStats, teamMatchStats, playerGameStats, playerMatchStats) {
  // Process all-time team data
  const allTimeTeams = {};
  
  Object.values(summaryData).forEach(player => {
    const currentTeam = player.current_team;
    if (!currentTeam || !allTimeTeams[currentTeam]) {
      if (currentTeam) {
        allTimeTeams[currentTeam] = {
          name: currentTeam,
          players: [],
          totalWins: 0,
          totalLosses: 0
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
      
      // Get calculated player stats if available
      const playerGameData = playerGameStats[player.name] || { gamesWon: 0, gamesLost: 0 };
      const playerMatchData = playerMatchStats[player.name] || null;
      
      const finalWins = playerMatchData ? playerMatchData.matchesWon : careerWins;
      const finalLosses = playerMatchData ? playerMatchData.matchesLost : careerLosses;
      const gameWinPercentage = (playerGameData.gamesWon + playerGameData.gamesLost) > 0 
        ? (playerGameData.gamesWon / (playerGameData.gamesWon + playerGameData.gamesLost)) * 100 
        : winRate * 100;
      
      allTimeTeams[currentTeam].players.push({
        name: player.name,
        wins: finalWins,
        losses: finalLosses,
        total: finalWins + finalLosses,
        winPercentage: gameWinPercentage,
        seasonsPlayed: player.seasons_played,
        gamesWon: playerGameData.gamesWon,
        gamesLost: playerGameData.gamesLost,
        handicap: 0 // We don't have historical handicap data
      });
      
      allTimeTeams[currentTeam].totalWins += finalWins;
      allTimeTeams[currentTeam].totalLosses += finalLosses;
    }
  });

  // Calculate win percentages and sort, including proper game stats
  const allTimeTeamsArray = Object.values(allTimeTeams).map(team => {
    const gameStats = teamGameStats[team.name] || { gamesWon: 0, gamesLost: 0 };
    const matchStats = teamMatchStats[team.name] || { matchesWon: 0, matchesLost: 0 };
    
    return {
      ...team,
      totalWins: matchStats.matchesWon || team.totalWins, // Prefer calculated, fall back to summary
      totalLosses: matchStats.matchesLost || team.totalLosses,
      totalMatches: (matchStats.matchesWon || team.totalWins) + (matchStats.matchesLost || team.totalLosses),
      winPercentage: (gameStats.gamesWon + gameStats.gamesLost) > 0 
        ? (gameStats.gamesWon / (gameStats.gamesWon + gameStats.gamesLost)) * 100 
        : 0,
      totalGamesWon: gameStats.gamesWon,
      totalGamesLost: gameStats.gamesLost
    };
  }).sort((a, b) => b.winPercentage - a.winPercentage);

  return allTimeTeamsArray;
}