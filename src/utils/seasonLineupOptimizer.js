/**
 * Season Lineup Optimizer - Enhanced with Progressive Fairness Relaxation
 * 
 * PRIORITY #1: Progressive fairness - try perfect fairness first, then relax constraints
 * PRIORITY #2: Maximize playing time for constrained players
 * PRIORITY #3: Win maximization with proper opponent strength analysis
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
  
  // Step 2: Analyze player availability constraints
  const availabilityAnalysis = analyzePlayerAvailability(matches, players, availability, gameHistory);
  
  // Step 3: Generate recommendations for each unplayed match
  const recommendations = [];
  let currentDistribution = { ...gameHistory.playerGameCounts };
  let lastPlayedTracker = { ...gameHistory.lastPlayedWeek };
  
  // Process matches in chronological order
  const unplayedMatches = matches.filter(match => !gameHistory.playedMatches.has(match.date));
  const sortedMatches = sortMatchesByDate(unplayedMatches);
  
  console.log("🚨 DEBUG: Found", gameHistory.totalPlayedGames, "played matches,", sortedMatches.length, "unplayed");
  console.log("🚨 DEBUG: Initial distribution:", currentDistribution);
  
  sortedMatches.forEach((match, weekIndex) => {
    console.log(`\n🔍 PROCESSING MATCH ${weekIndex + 1}: ${match.date} vs ${match.opponent}`);
    console.log("📊 Current distribution before match:", currentDistribution);
    
    const recommendation = optimizeMatchLineup(
      match,
      players,
      availability,
      currentDistribution,
      lastPlayedTracker,
      weekIndex,
      teamStats,
      matchResults,
      availabilityAnalysis
    );
    
    console.log("✅ Recommended lineup:", recommendation.recommendedLineup?.map(p => p.name) || 'None');
    
    recommendations.push(recommendation);
    
    // Update tracking for next iteration
    if (recommendation.recommendedLineup) {
      recommendation.recommendedLineup.forEach(player => {
        currentDistribution[player.name] = (currentDistribution[player.name] || 0) + 1;
        lastPlayedTracker[player.name] = weekIndex;
      });
      console.log("📊 Updated distribution after match:", currentDistribution);
    }
  });
  
  // Step 4: Generate final analysis
  const analysis = generateFinalAnalysis(recommendations, gameHistory, players, availabilityAnalysis);
  
  return {
    recommendations,
    gameHistory, // Component expects this structure
    analysis,
    summary: createSummary(recommendations, gameHistory),
    availabilityInsights: availabilityAnalysis.insights
  };
}

/**
 * NEW: Analyze player availability patterns to identify constraints
 */
function analyzePlayerAvailability(matches, players, availability, gameHistory) {
  const unplayedMatches = matches.filter(match => !gameHistory.playedMatches.has(match.date));
  const playerAvailabilityStats = {};
  const insights = [];
  
  players.forEach(player => {
    const playerAvailability = availability[player.name] || {};
    let availableCount = 0;
    
    unplayedMatches.forEach(match => {
      if (playerAvailability[match.date] !== false) {
        availableCount++;
      }
    });
    
    const availabilityRate = availableCount / unplayedMatches.length;
    playerAvailabilityStats[player.name] = {
      availableMatches: availableCount,
      totalMatches: unplayedMatches.length,
      availabilityRate,
      isConstrained: availabilityRate < 0.6, // Less than 60% availability
      isHighlyConstrained: availabilityRate < 0.3 // Less than 30% availability
    };
    
    if (availabilityRate < 0.3) {
      insights.push({
        type: 'warning',
        player: player.name,
        message: `${player.name} is only available for ${availableCount}/${unplayedMatches.length} remaining matches (${Math.round(availabilityRate * 100)}%)`,
        suggestion: 'Consider prioritizing this player when available to maximize their playing time'
      });
    }
  });
  
  const constrainedPlayers = Object.entries(playerAvailabilityStats)
    .filter(([_, stats]) => stats.isConstrained)
    .map(([name, _]) => name);
    
  const highlyConstrainedPlayers = Object.entries(playerAvailabilityStats)
    .filter(([_, stats]) => stats.isHighlyConstrained)
    .map(([name, _]) => name);
  
  if (constrainedPlayers.length > 0) {
    insights.push({
      type: 'info',
      message: `${constrainedPlayers.length} players have limited availability`,
      detail: `Fairness constraints may need to be relaxed: ${constrainedPlayers.join(', ')}`
    });
  }
  
  return {
    playerStats: playerAvailabilityStats,
    constrainedPlayers,
    highlyConstrainedPlayers,
    insights,
    needsFlexibleFairness: constrainedPlayers.length > 0
  };
}

/**
 * ENHANCED: Optimize lineup for a single match with progressive fairness
 */
function optimizeMatchLineup(match, players, availability, currentDistribution, lastPlayedTracker, weekIndex, teamStats, matchResults, availabilityAnalysis) {
  // Get available players for this match
  const availablePlayers = getAvailablePlayersForMatch(match, players, availability);
  
  if (availablePlayers.length < 4) {
    return {
      match,
      status: 'insufficient_players',
      availablePlayers: availablePlayers.length,
      recommendedLineup: null,
      winProbability: null,
      fairnessScore: null,
      fairnessLevel: null
    };
  }
  
  // Try progressive fairness levels
  const fairnessLevels = [1, 2, 3, 4, 5]; // Max game differences to try
  let bestResult = null;
  let fairnessLevel = null;
  
  for (const maxSpread of fairnessLevels) {
    const fairLineups = generateProgressiveFairLineups(
      availablePlayers, 
      currentDistribution, 
      lastPlayedTracker, 
      weekIndex, 
      maxSpread,
      availabilityAnalysis
    );
    
    if (fairLineups.length > 0) {
      fairnessLevel = maxSpread;
      
      // Calculate win probability for each fair lineup
      const rankedLineups = fairLineups.map((lineup) => {
        const winProbability = calculateImprovedLineupWinProbability(lineup.players, match, teamStats, matchResults);
        
        // Apply division game multiplier to the score, not the probability
        const divisionMultiplier = match.is_division_match ? 2.0 : 1.0;
        
        // FIXED: Combine win probability with fairness score instead of just using win probability
        const normalizedWinProb = winProbability * divisionMultiplier;
        const normalizedFairness = lineup.fairnessScore / 10000; // Scale fairness to 0-1 range
        
        // Weight: 60% fairness, 40% win probability for better balance
        const adjustedScore = (normalizedFairness * 0.6) + (normalizedWinProb * 0.4);
        
        if (weekIndex <= 2) {
          console.log(`   🏆 ${lineup.players.map(p => p.name).join(', ')}: win=${(normalizedWinProb*100).toFixed(1)}%, fairness=${normalizedFairness.toFixed(3)}, final=${adjustedScore.toFixed(3)}`);
        }
        
        return {
          ...lineup,
          winProbability,
          adjustedScore,
          strategy: match.is_division_match ? 'division_optimized' : 'fairness_balanced'
        };
      });
      
      // Sort by adjusted score (highest first)
      rankedLineups.sort((a, b) => b.adjustedScore - a.adjustedScore);
      
      const bestLineup = rankedLineups[0];
      
      bestResult = {
        match,
        status: maxSpread === 1 ? 'optimized' : 'fairness_relaxed',
        availablePlayers: availablePlayers.length,
        recommendedLineup: bestLineup.players,
        winProbability: bestLineup.winProbability,
        fairnessScore: bestLineup.fairnessScore,
        fairnessLevel: maxSpread,
        strategy: bestLineup.strategy,
        alternativeLineups: rankedLineups.slice(1, 3) // Top 2 alternatives
      };
      
      break; // Use the first (most fair) solution we find
    }
  }
  
  // If still no solution found, this shouldn't happen with max spread of 5
  if (!bestResult) {
    return {
      match,
      status: 'no_viable_lineups',
      availablePlayers: availablePlayers.length,
      recommendedLineup: null,
      winProbability: null,
      fairnessScore: null,
      fairnessLevel: null
    };
  }
  
  return bestResult;
}

/**
 * NEW: Generate lineups with progressive fairness relaxation
 */
function generateProgressiveFairLineups(availablePlayers, currentDistribution, lastPlayedTracker, weekIndex, maxSpread, availabilityAnalysis) {
  const maxLineups = 50; // Limit to prevent performance issues
  const allCombinations = generateAllCombinations(availablePlayers, 4);
  
  const fairLineups = [];
  
  for (const lineup of allCombinations) {
    const fairnessScore = calculateProgressiveFairnessScore(
      lineup, 
      currentDistribution, 
      lastPlayedTracker, 
      weekIndex, 
      maxSpread,
      availabilityAnalysis
    );
    
    if (fairnessScore.isFair) {
      fairLineups.push({
        players: lineup,
        fairnessScore: fairnessScore.score,
        gameSpread: fairnessScore.gameSpread,
        restScore: fairnessScore.restScore,
        constrainedPlayerBonus: fairnessScore.constrainedPlayerBonus
      });
    }
    
    if (fairLineups.length >= maxLineups) break; // Performance limit
  }
  
  // Sort by fairness (higher score = more fair)
  fairLineups.sort((a, b) => b.fairnessScore - a.fairnessScore);
  
  return fairLineups;
}

/**
 * ENHANCED: Calculate fairness score with progressive relaxation and constrained player priority
 */
function calculateProgressiveFairnessScore(lineup, currentDistribution, lastPlayedTracker, weekIndex, maxSpread, availabilityAnalysis) {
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
  
  // ENHANCED: Use progressive fairness threshold
  const isFair = gameSpread <= maxSpread;
  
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
  
  // NEW: Calculate fairness preference for balancing games
  let fairnessPreference = 0;
  lineup.forEach(player => {
    const currentGames = currentDistribution[player.name] || 0;
    // Prefer players who have played fewer games
    const bonus = (minGames - currentGames) * 100;
    fairnessPreference += bonus;
    
    // Debug logging for key decisions
    if (weekIndex <= 2) { // Only log first few matches to avoid spam
      console.log(`   🎯 ${player.name}: current=${currentGames}, min=${minGames}, bonus=${bonus}`);
    }
  });
  
  // NEW: Constrained player bonus (but smaller than fairness preference)
  let constrainedPlayerBonus = 0;
  if (availabilityAnalysis) {
    lineup.forEach(player => {
      const playerStats = availabilityAnalysis.playerStats[player.name];
      if (playerStats) {
        if (playerStats.isHighlyConstrained) {
          constrainedPlayerBonus += 50; // Smaller bonus than before
        } else if (playerStats.isConstrained) {
          constrainedPlayerBonus += 20; // Smaller bonus than before
        }
      }
    });
  }
  
  // FIXED: Prioritize fairness over everything else
  const distributionScore = (maxSpread + 1 - gameSpread) * 10000; // Highest weight for distribution
  const finalScore = distributionScore + fairnessPreference + restScore + constrainedPlayerBonus;
  
  // Debug logging for top lineups
  if (weekIndex <= 2 && finalScore > 0) {
    console.log(`   ⭐ Lineup [${lineup.map(p => p.name).join(', ')}]: spread=${gameSpread}, fairness=${fairnessPreference}, total=${finalScore}`);
  }
  
  return {
    isFair: true,
    score: finalScore,
    gameSpread,
    restScore,
    constrainedPlayerBonus,
    fairnessPreference
  };
}

/**
 * ENHANCED: Generate final analysis with availability insights
 */
function generateFinalAnalysis(recommendations, gameHistory, players, availabilityAnalysis) {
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
      message: `Perfect fairness achieved: all players within 1 game of each other`,
      detail: `Range: ${minGames}-${maxGames} games per player`
    });
  } else if (gameSpread <= 2) {
    insights.push({
      type: 'info',
      message: `Good fairness achieved: ${gameSpread} game difference maximum`,
      detail: `Range: ${minGames}-${maxGames} games per player`
    });
  } else {
    insights.push({
      type: 'warning',
      message: `Fairness compromised due to availability constraints: ${gameSpread} game difference`,
      detail: `Range: ${minGames}-${maxGames} games per player`
    });
  }
  
  // Analyze fairness relaxation usage
  const relaxedMatches = recommendations.filter(r => r.status === 'fairness_relaxed').length;
  if (relaxedMatches > 0) {
    insights.push({
      type: 'info',
      message: `${relaxedMatches} matches required fairness relaxation`,
      detail: 'This was necessary due to player availability constraints'
    });
  }
  
  // Check constrained player distribution
  if (availabilityAnalysis.constrainedPlayers.length > 0) {
    const constrainedPlayerGames = {};
    availabilityAnalysis.constrainedPlayers.forEach(playerName => {
      constrainedPlayerGames[playerName] = finalDistribution[playerName] || 0;
    });
    
    const avgConstrainedGames = Object.values(constrainedPlayerGames).reduce((a, b) => a + b, 0) / Object.values(constrainedPlayerGames).length;
    const avgAllPlayerGames = gameCounts.reduce((a, b) => a + b, 0) / gameCounts.length;
    
    if (avgConstrainedGames >= avgAllPlayerGames * 0.8) {
      insights.push({
        type: 'success',
        message: 'Constrained players successfully prioritized',
        detail: `Average games for constrained players: ${avgConstrainedGames.toFixed(1)} vs overall average: ${avgAllPlayerGames.toFixed(1)}`
      });
    }
  }
  
  return {
    insights,
    finalDistribution,
    gameSpread,
    totalGamesScheduled: recommendations.length + gameHistory.totalPlayedGames,
    fairnessLevel: gameSpread <= 1 ? 'perfect' : gameSpread <= 2 ? 'good' : 'compromised'
  };
}

// ======================================
// EXISTING HELPER FUNCTIONS (unchanged)
// ======================================

/**
 * Analyze game history to understand current distribution
 */
function analyzeGameHistory(matches, matchResults, players, teamName) {
  const playerGameCounts = {};
  const lastPlayedWeek = {};
  const playedMatches = new Set();
  const playedGameDetails = []; // Component expects this
  
  // Initialize all players with 0 games
  players.forEach(player => {
    playerGameCounts[player.name] = 0;
    lastPlayedWeek[player.name] = -1;
  });
  
  if (!matchResults || matchResults.length === 0) {
    return {
      playerGameCounts,
      lastPlayedWeek,
      playedMatches,
      playedGameDetails,
      totalPlayedGames: 0
    };
  }
  
  // Find which matches have been played and track player participation
  matches.forEach((match, weekIndex) => {
    const playersWhoPlayed = findPlayersWhoPlayed(match, matchResults, teamName);
    
    if (playersWhoPlayed.length > 0) {
      playedMatches.add(match.date);
      
      // Add to playedGameDetails for component
      playedGameDetails.push({
        match,
        players: playersWhoPlayed,
        weekIndex
      });
      
      playersWhoPlayed.forEach(playerName => {
        if (playerGameCounts.hasOwnProperty(playerName)) {
          playerGameCounts[playerName]++;
          lastPlayedWeek[playerName] = weekIndex;
        }
      });
    }
  });
  
  return {
    playerGameCounts,
    lastPlayedWeek,
    playedMatches,
    playedGameDetails, // Component expects this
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
 * Create summary
 */
function createSummary(recommendations, gameHistory) {
  const totalMatches = recommendations.length + gameHistory.totalPlayedGames;
  const optimizedMatches = recommendations.filter(r => r.status === 'optimized').length;
  const relaxedMatches = recommendations.filter(r => r.status === 'fairness_relaxed').length;
  
  const avgWinProb = recommendations
    .filter(r => r.winProbability)
    .reduce((sum, r) => sum + r.winProbability, 0) / 
    recommendations.filter(r => r.winProbability).length;
  
  return {
    totalMatches,
    playedMatches: gameHistory.totalPlayedGames,
    optimizedMatches,
    relaxedMatches,
    avgWinProbability: avgWinProb || 0,
    fairnessAchieved: optimizedMatches + relaxedMatches > 0
  };
}