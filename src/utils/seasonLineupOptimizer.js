/**
 * Season Lineup Optimizer - COMPLETELY REWRITTEN
 * 
 * PRIORITY #1: Absolute fairness - max 1 game difference between ANY players
 * PRIORITY #2: Win maximization with proper opponent strength analysis
 */

import { calculateWinProbability } from './probability';
import { hungarianOptimalAssignment } from './algorithms';

/**
 * Main function to generate fair and optimized lineup recommendations
 */
export function optimizeSeasonLineups(config) {
  const { matches, players, availability, matchResults, teamStats, selectedTeam } = config;
  
  // If selectedTeam isn't provided, try to get it from the first player's team
  const teamName = selectedTeam || players?.[0]?.team || '';
  
  console.log("🚨 DEBUG: Team name:", teamName);
  console.log("🚨 DEBUG: Processing", matches?.length, "matches with", matchResults?.length, "results");
  
  // Step 1: Analyze historical games and player distribution
  const gameHistory = analyzeGameHistory(matches, matchResults, players, teamName);
  
  // Step 2: Generate recommendations for each unplayed match
  const recommendations = [];
  let currentDistribution = { ...gameHistory.playerGameCounts };
  let lastPlayedTracker = { ...gameHistory.lastPlayedWeek };
  
  // Process matches in chronological order
  const unplayedMatches = matches.filter(match => !gameHistory.playedMatches.has(match.date));
  const sortedMatches = sortMatchesByDate(unplayedMatches);
  
  console.log("🚨 DEBUG: Found", gameHistory.totalPlayedGames, "played matches,", sortedMatches.length, "unplayed");
  
  sortedMatches.forEach((match, weekIndex) => {
    const recommendation = optimizeMatchLineup(
      match,
      players,
      availability,
      currentDistribution,
      lastPlayedTracker,
      weekIndex,
      teamStats,
      matchResults
    );
    
    recommendations.push(recommendation);
    
    // Update tracking for next iteration
    if (recommendation.recommendedLineup) {
      recommendation.recommendedLineup.forEach(player => {
        currentDistribution[player.name] = (currentDistribution[player.name] || 0) + 1;
        lastPlayedTracker[player.name] = weekIndex;
      });
    }
  });
  
  // Step 3: Generate final analysis
  const analysis = generateFinalAnalysis(recommendations, gameHistory, players);
  
  return {
    recommendations,
    gameHistory,
    analysis,
    summary: createSummary(recommendations, gameHistory)
  };
}

/**
 * Analyze historical games and current distribution
 */
function analyzeGameHistory(matches, matchResults, players, teamName) {
  const playedMatches = new Set();
  const playerGameCounts = {};
  const lastPlayedWeek = {};
  const playedGameDetails = [];
  
  // Initialize player counts
  players.forEach(player => {
    playerGameCounts[player.name] = 0;
    lastPlayedWeek[player.name] = -999;
  });
  
  console.log("🚨 DEBUG: Looking for played games for team:", teamName);
  
  // Find played matches and count games per player
  matches.forEach((match, weekIndex) => {
    const matchPlayers = findPlayersWhoPlayed(match, matchResults, teamName);
    
    if (matchPlayers.length > 0) {
      console.log("🚨 DEBUG: Found played match:", match.date, "vs", match.opponent, "- Players:", matchPlayers);
      playedMatches.add(match.date);
      playedGameDetails.push({
        match,
        players: matchPlayers,
        weekIndex
      });
      
      matchPlayers.forEach(playerName => {
        if (playerGameCounts.hasOwnProperty(playerName)) {
          playerGameCounts[playerName]++;
          lastPlayedWeek[playerName] = weekIndex;
        }
      });
    }
  });
  
  console.log("🚨 DEBUG: Final result - Found", playedMatches.size, "played matches");
  console.log("🚨 DEBUG: Player game counts:", playerGameCounts);
  
  return {
    playedMatches,
    playerGameCounts,
    lastPlayedWeek,
    playedGameDetails,
    totalPlayedGames: playedMatches.size
  };
}

/**
 * Find players who played in a specific match
 */
function findPlayersWhoPlayed(match, matchResults, teamName) {
  if (!matchResults || matchResults.length === 0) return [];
  
  const matchDate = parseMatchDate(match.date);
  if (!matchDate) return [];
  
  // Find team matches using the same logic as season_availability.jsx
  const teamMatches = matchResults.filter(result => {
    const homeTeamMatch = result.homeTeam && result.homeTeam.toLowerCase().includes(teamName.toLowerCase());
    const awayTeamMatch = result.awayTeam && result.awayTeam.toLowerCase().includes(teamName.toLowerCase());
    const opponentHomeMatch = result.homeTeam && result.homeTeam.toLowerCase().includes(match.opponent.toLowerCase());
    const opponentAwayMatch = result.awayTeam && result.awayTeam.toLowerCase().includes(match.opponent.toLowerCase());
    
    return (
      (homeTeamMatch && opponentAwayMatch) ||
      (awayTeamMatch && opponentHomeMatch)
    );
  });
  
  if (teamMatches.length === 0) return [];
  
  // Find matching results by date
  const matchingResults = teamMatches.filter(result => {
    const resultDate = parseMatchResultDate(result.date);
    if (!resultDate) return false;
    
    return matchDate.getMonth() === resultDate.getMonth() && 
           matchDate.getDate() === resultDate.getDate();
  });
  
  const playersWhoPlayed = [];
  matchingResults.forEach(result => {
    const isHomeTeam = result.homeTeam && result.homeTeam.toLowerCase().includes(teamName.toLowerCase());
    const playerName = isHomeTeam ? result.homePlayer : result.awayPlayer;
    
    if (playerName && !playersWhoPlayed.includes(playerName)) {
      playersWhoPlayed.push(playerName);
    }
  });
  
  return playersWhoPlayed;
}

/**
 * Parse match date from schedule
 */
function parseMatchDate(dateString) {
  try {
    const cleaned = dateString.replace(/^\w+,\s*/, '').replace(/(\d+)(st|nd|rd|th)/, '$1');
    const currentYear = new Date().getFullYear();
    const fullDate = `${cleaned}, ${currentYear}`;
    return new Date(fullDate);
  } catch (e) {
    return null;
  }
}

/**
 * Parse match result date
 */
function parseMatchResultDate(dateString) {
  try {
    const cleaned = dateString.replace(/(\d+)(st|nd|rd|th)/, '$1');
    const currentYear = new Date().getFullYear();
    const fullDate = `${cleaned}, ${currentYear}`;
    return new Date(fullDate);
  } catch (e) {
    return null;
  }
}

/**
 * Sort matches by date
 */
function sortMatchesByDate(matches) {
  return [...matches].sort((a, b) => {
    const dateA = parseMatchDate(a.date);
    const dateB = parseMatchDate(b.date);
    if (!dateA || !dateB) return 0;
    return dateA.getTime() - dateB.getTime();
  });
}

/**
 * Optimize lineup for a single match
 */
function optimizeMatchLineup(match, players, availability, currentDistribution, lastPlayedTracker, weekIndex, teamStats, matchResults) {
  // Get available players for this match
  const availablePlayers = getAvailablePlayersForMatch(match, players, availability);
  
  if (availablePlayers.length < 4) {
    return {
      match,
      status: 'insufficient_players',
      availablePlayers: availablePlayers.length,
      recommendedLineup: null,
      winProbability: null,
      fairnessScore: null
    };
  }
  
  // Generate all fair lineups (prioritizing game distribution equality)
  const fairLineups = generateFairLineups(availablePlayers, currentDistribution, lastPlayedTracker, weekIndex);
  
  if (fairLineups.length === 0) {
    return {
      match,
      status: 'no_fair_lineups',
      availablePlayers: availablePlayers.length,
      recommendedLineup: null,
      winProbability: null,
      fairnessScore: null
    };
  }
  
  // Calculate win probability for each fair lineup
  const rankedLineups = fairLineups.map((lineup) => {
    const winProbability = calculateImprovedLineupWinProbability(lineup.players, match, teamStats, matchResults);
    
    // Apply division game multiplier to the score, not the probability
    const divisionMultiplier = match.is_division_match ? 2.0 : 1.0;
    const adjustedScore = winProbability * divisionMultiplier;
    
    return {
      ...lineup,
      winProbability,
      adjustedScore,
      strategy: match.is_division_match ? 'division_optimized' : 'win_optimized'
    };
  });
  
  // Sort by adjusted score (highest first)
  rankedLineups.sort((a, b) => b.adjustedScore - a.adjustedScore);
  
  const bestLineup = rankedLineups[0];
  
  return {
    match,
    status: 'optimized',
    availablePlayers: availablePlayers.length,
    recommendedLineup: bestLineup.players,
    winProbability: bestLineup.winProbability,
    fairnessScore: bestLineup.fairnessScore,
    strategy: bestLineup.strategy,
    alternativeLineups: rankedLineups.slice(1, 3) // Top 2 alternatives
  };
}

/**
 * Calculate lineup win probability using Hungarian algorithm
 */
function calculateImprovedLineupWinProbability(ourPlayers, match, teamStats, matchResults) {
  if (!ourPlayers || ourPlayers.length === 0) return 0;
  
  // Step 1: Get opponent roster from teamStats
  const opponentRoster = getOpponentRoster(match.opponent, teamStats);
  
  if (!opponentRoster || opponentRoster.length === 0) {
    return calculateEstimatedWinProbability(ourPlayers, match, teamStats, matchResults);
  }
  
  // CRITICAL: Hungarian algorithm requires square matrix (4x4)
  if (opponentRoster.length !== 4) {
    return calculateEstimatedWinProbability(ourPlayers, match, teamStats, matchResults);
  }
  
  // Step 2: Create win probability matrix (our players vs their players)
  const winProbMatrix = [];
  
  ourPlayers.forEach(ourPlayer => {
    const row = [];
    opponentRoster.forEach(oppPlayer => {
      const winProb = calculateWinProbability(
        ourPlayer.name,
        oppPlayer.name,
        teamStats,
        matchResults
      );
      row.push(winProb);
    });
    winProbMatrix.push(row);
  });
  
  // Step 3: Use Hungarian algorithm to find optimal assignment
  const optimalAssignments = hungarianOptimalAssignment(winProbMatrix);
  
  // Step 4: Calculate individual match average (like analyzer matrix)
  const optimalMatchProbs = [];
  
  optimalAssignments.forEach(([ourPlayerIdx, oppPlayerIdx]) => {
    if (ourPlayerIdx < ourPlayers.length && oppPlayerIdx < opponentRoster.length) {
      const winProb = winProbMatrix[ourPlayerIdx][oppPlayerIdx];
      optimalMatchProbs.push(winProb);
    }
  });
  
  // Return individual match average instead of team win probability
  const individualMatchAverage = optimalMatchProbs.reduce((sum, prob) => sum + prob, 0) / optimalMatchProbs.length;
  
  return individualMatchAverage;
}

/**
 * Get opponent roster from teamStats data
 */
function getOpponentRoster(opponentTeamName, teamStats) {
  if (!teamStats || !Array.isArray(teamStats)) return [];
  
  // Try to find opponent players
  const opponentPlayers = teamStats.filter(player => 
    player.team && 
    player.team.toLowerCase().includes(opponentTeamName.toLowerCase())
  );
  
  if (opponentPlayers.length === 0) {
    return [];
  }
  
  // Ensure we have exactly 4 players (Hungarian algorithm needs square matrix)
  return opponentPlayers.slice(0, 4);
}

/**
 * Fallback estimation when opponent roster not available
 */
function calculateEstimatedWinProbability(ourPlayers, match, teamStats, matchResults) {
  // Get team strength from team stats if available
  let avgOpponentSkill = 0.5; // Default: average opponent
  
  if (teamStats && teamStats.length > 0) {
    const opponentTeamPlayers = teamStats.filter(player => 
      player.team && player.team.toLowerCase().includes(match.opponent.toLowerCase())
    );
    
    if (opponentTeamPlayers.length > 0) {
      const totalWinRate = opponentTeamPlayers.reduce((sum, player) => {
        return sum + (parseFloat(player.winPercentage) / 100 || 0.5);
      }, 0);
      avgOpponentSkill = totalWinRate / opponentTeamPlayers.length;
    }
  }
  
  // Calculate individual match probabilities using real probability function
  const matchProbabilities = ourPlayers.map(player => {
    // Create a synthetic average opponent to use with the real probability function
    const avgOpponentPlayer = {
      name: `${match.opponent}_synthetic`,
      winPercentage: avgOpponentSkill * 100,
      handicap: 8, // Default middle handicap
      team: match.opponent,
      total: 10 // Give it some match history
    };
    
    // Use the real probability function with synthetic opponent
    const winProb = calculateWinProbability(
      player.name,
      avgOpponentPlayer.name,
      [...teamStats, avgOpponentPlayer], // Add synthetic opponent to teamStats
      matchResults
    );
    
    return Math.max(0.2, Math.min(0.8, winProb));
  });
  
  // Return individual match average instead of team win probability
  const individualMatchAverage = matchProbabilities.reduce((sum, prob) => sum + prob, 0) / matchProbabilities.length;
  
  return individualMatchAverage;
}

// ======================================
// FAIRNESS AND LINEUP GENERATION LOGIC
// ======================================

/**
 * Generate all fair lineups that maintain game distribution equality
 */
function generateFairLineups(availablePlayers, currentDistribution, lastPlayedTracker, weekIndex) {
  const maxLineups = 50; // Limit to prevent performance issues
  const allCombinations = generateAllCombinations(availablePlayers, 4);
  
  const fairLineups = [];
  
  for (const lineup of allCombinations) {
    const fairnessScore = calculateFairnessScore(lineup, currentDistribution, lastPlayedTracker, weekIndex);
    
    if (fairnessScore.isFair) {
      fairLineups.push({
        players: lineup,
        fairnessScore: fairnessScore.score,
        gameSpread: fairnessScore.gameSpread,
        restScore: fairnessScore.restScore
      });
    }
    
    if (fairLineups.length >= maxLineups) break; // Performance limit
  }
  
  // Sort by fairness (higher score = more fair)
  fairLineups.sort((a, b) => b.fairnessScore - a.fairnessScore);
  
  return fairLineups;
}

/**
 * Calculate fairness score for a lineup
 */
function calculateFairnessScore(lineup, currentDistribution, lastPlayedTracker, weekIndex) {
  // Simulate adding this lineup to current distribution
  const simulatedDistribution = { ...currentDistribution };
  lineup.forEach(player => {
    simulatedDistribution[player.name] = (simulatedDistribution[player.name] || 0) + 1;
  });
  
  // Calculate game count spread
  const gameCounts = Object.values(simulatedDistribution);
  const minGames = Math.min(...gameCounts);
  const maxGames = Math.max(...gameCounts);
  const gameSpread = maxGames - minGames;
  
  // CRITICAL: Only allow lineups that maintain ≤ 1 game difference
  const isFair = gameSpread <= 1;
  
  if (!isFair) {
    return { isFair: false, score: 0, gameSpread };
  }
  
  // Calculate rest score (how long since each player last played)
  let restScore = 0;
  lineup.forEach(player => {
    const lastPlayed = lastPlayedTracker[player.name] || -1;
    const restWeeks = weekIndex - lastPlayed;
    restScore += Math.min(restWeeks, 5); // Cap at 5 weeks
  });
  
  // Combine scores (prioritize game distribution equality)
  const distributionScore = (1 - gameSpread) * 1000; // Heavily weight game equality
  const finalScore = distributionScore + restScore;
  
  return {
    isFair: true,
    score: finalScore,
    gameSpread,
    restScore
  };
}

/**
 * Generate all possible combinations of players
 */
function generateAllCombinations(players, size) {
  if (size > players.length) return [];
  if (size === 1) return players.map(p => [p]);
  
  const combinations = [];
  
  for (let i = 0; i < players.length - size + 1; i++) {
    const smaller = generateAllCombinations(players.slice(i + 1), size - 1);
    smaller.forEach(combo => {
      combinations.push([players[i], ...combo]);
    });
  }
  
  return combinations;
}

/**
 * Get available players for a specific match
 */
function getAvailablePlayersForMatch(match, players, availability) {
  return players.filter(player => {
    const playerAvailability = availability[player.name] || {};
    const matchDate = match.date;
    
    // Check if player is available for this specific date
    return playerAvailability[matchDate] !== false;
  });
}

/**
 * Generate final analysis
 */
function generateFinalAnalysis(recommendations, gameHistory, players) {
  const insights = [];
  
  // Calculate final distribution
  const finalDistribution = { ...gameHistory.playerGameCounts };
  recommendations.forEach(rec => {
    if (rec.recommendedLineup) {
      rec.recommendedLineup.forEach(player => {
        finalDistribution[player.name] = (finalDistribution[player.name] || 0) + 1;
      });
    }
  });
  
  // Check for distribution issues
  const gameCounts = Object.values(finalDistribution);
  const maxGames = Math.max(...gameCounts);
  const minGames = Math.min(...gameCounts);
  const gameSpread = maxGames - minGames;
  
  if (gameSpread <= 1) {
    insights.push({
      type: 'success',
      message: `Perfect distribution achieved: all players within 1 game of each other`,
      detail: `Range: ${minGames}-${maxGames} games per player`
    });
  } else {
    insights.push({
      type: 'warning',
      message: `Distribution spread: ${gameSpread} games difference`,
      detail: `Range: ${minGames}-${maxGames} games per player`
    });
  }
  
  return {
    insights,
    finalDistribution,
    gameSpread,
    totalGamesScheduled: recommendations.length + gameHistory.totalPlayedGames
  };
}

/**
 * Create summary
 */
function createSummary(recommendations, gameHistory) {
  const totalMatches = recommendations.length + gameHistory.totalPlayedGames;
  const optimizedMatches = recommendations.filter(r => r.status === 'optimized').length;
  
  const avgWinProb = recommendations
    .filter(r => r.winProbability)
    .reduce((sum, r) => sum + r.winProbability, 0) / 
    recommendations.filter(r => r.winProbability).length;
  
  return {
    totalMatches,
    playedMatches: gameHistory.totalPlayedGames,
    optimizedMatches,
    avgWinProbability: avgWinProb || 0,
    fairnessAchieved: optimizedMatches > 0
  };
}