/**
 * Enhanced win probability calculation with elegant logistic smoothing
 */

// UPDATED: Configuration with logistic curve parameters
const SMOOTHING_CONFIG = {
  MIN_MATCHES_FOR_FULL_CONFIDENCE: 4,  // Legacy parameter (not used in logistic curve)
  BASELINE_PROBABILITY: 0.5,
  
  // NEW: Logistic curve parameters
  LOGISTIC_MIDPOINT: 10,     // 50% confidence point
  LOGISTIC_STEEPNESS: 5,     // How steep the transition is
  
  MIN_CONFIDENCE_THRESHOLD: 0.1,
  MAX_COMPONENT_WEIGHT: 0.4
};

/**
 * UNCHANGED: Main calculation function - same signature, same logic
 */
export function calculateWinProbability(homePlayerName, awayPlayerName, teamStats, allMatches) {
 /* console.log(`\n=== Enhanced Probability Calculation with Logistic Smoothing ===`);
  console.log(`${homePlayerName} vs ${awayPlayerName}`);*/
  
  // Validate inputs
  if (!homePlayerName || !awayPlayerName || !teamStats || !allMatches) {
  /*  console.error('Invalid parameters for probability calculation');*/
    return SMOOTHING_CONFIG.BASELINE_PROBABILITY;
  }
  
  // Find enhanced player stats
  const homePlayer = teamStats.find(p => p.name === homePlayerName);
  const awayPlayer = teamStats.find(p => p.name === awayPlayerName);
  
  if (!homePlayer || !awayPlayer) {
/*    console.error(`Player not found: ${homePlayerName} or ${awayPlayerName}`);*/
    return SMOOTHING_CONFIG.BASELINE_PROBABILITY;
  }
  
  // Calculate sample sizes for both players
  const homePlayerMatches = countPlayerMatches(homePlayer, allMatches);
  const awayPlayerMatches = countPlayerMatches(awayPlayer, allMatches);
  
  /*console.log(`Home: ${homePlayer.name} (HCP: ${homePlayer.handicap}, Matches: ${homePlayerMatches})`);
  console.log(`Away: ${awayPlayer.name} (HCP: ${awayPlayer.handicap}, Matches: ${awayPlayerMatches})`);
  */
  // Start with baseline probability
  let probability = 0;
  let totalWeight = 0;
  let components = [];
  
  // 1. Smoothed Base Probability
  const baseProbability = calculateSmoothedBaseProbability(homePlayer, awayPlayer, homePlayerMatches, awayPlayerMatches);
  const baseConfidence = calculateLogisticConfidence(homePlayerMatches + awayPlayerMatches);
  const baseWeight = baseConfidence * 0.6;
  
  const effectiveBaseWeight = Math.max(baseWeight, 0.7); // Ensure at least 70% weight
  probability = (probability * totalWeight + baseProbability.probability * effectiveBaseWeight) / (totalWeight + effectiveBaseWeight);
  totalWeight += effectiveBaseWeight;
  components.push({ 
    name: 'Smoothed Base Probability', 
    value: baseProbability.probability, 
    weight: effectiveBaseWeight,
    details: baseProbability.details
  });
  
  // 2. Head-to-Head History
  const h2hAnalysis = getSmoothedHeadToHead(homePlayer, awayPlayer, allMatches);
  if (h2hAnalysis.confidence > SMOOTHING_CONFIG.MIN_CONFIDENCE_THRESHOLD) {
    const h2hWeight = Math.min(SMOOTHING_CONFIG.MAX_COMPONENT_WEIGHT, h2hAnalysis.confidence * 0.5);
    probability = (probability * totalWeight + h2hAnalysis.winRate * h2hWeight) / (totalWeight + h2hWeight);
    totalWeight += h2hWeight;
    components.push({ 
      name: 'Head-to-Head', 
      value: h2hAnalysis.winRate, 
      weight: h2hWeight, 
      matches: h2hAnalysis.totalMatches 
    });
  }
  
  // 3. Handicap Performance Analysis
  const handicapAnalysis = analyzeSmoothedHandicapMatchup(homePlayer, awayPlayer, allMatches);
  if (handicapAnalysis.confidence > SMOOTHING_CONFIG.MIN_CONFIDENCE_THRESHOLD) {
    const handicapWeight = handicapAnalysis.confidence * 0.3;
    probability = (probability * totalWeight + handicapAnalysis.winRate * handicapWeight) / (totalWeight + handicapWeight);
    totalWeight += handicapWeight;
    components.push({ 
      name: 'Handicap Analysis', 
      value: handicapAnalysis.winRate, 
      weight: handicapWeight,
      details: handicapAnalysis.details
    });
  }
  
// 4. Recent Form Analysis - FIXED to check for valid data
const formAnalysis = analyzeSmoothedRecentForm(homePlayer, awayPlayer, allMatches);

// FIXED: Only include if we have valid recent form data
if (formAnalysis.hasValidData) {
  const formWeight = calculateLogisticConfidence(homePlayerMatches + awayPlayerMatches) * 0.05; // Reduced weight
  
  if (formWeight > 0.01) {
    probability = (probability * totalWeight + formAnalysis.relativeProbability * formWeight) / (totalWeight + formWeight);
    totalWeight += formWeight;
    components.push({ 
      name: 'Recent Form', 
      value: formAnalysis.relativeProbability, 
      weight: formWeight 
    });
  }
} else {
  /*console.log(`[FORM] Skipping recent form in main calculation - no valid data`);*/
}
  
  // 5. Experience & Trend Adjustments
  const adjustments = calculateSmoothedPlayerAdjustments(homePlayer, awayPlayer, homePlayerMatches, awayPlayerMatches);

  if (Math.abs(adjustments.totalAdjustment) > 0.001) {
    // Apply adjustment as a percentage change, not a direct addition
    probability = probability * (1 + adjustments.totalAdjustment);
    // Or cap the adjustment to prevent large swings
    probability = Math.max(0.2, Math.min(0.8, probability + adjustments.totalAdjustment * 0.5));
    
    components.push({ 
      name: 'Experience/Trends', 
      value: adjustments.totalAdjustment, 
      weight: 0.05 
    });
  }
  
  // Ensure probability stays within reasonable bounds
  probability = Math.max(0.2, Math.min(0.8, probability));
  
  // Log detailed breakdown
/*  console.log('Logistic Smoothing Details:');
  console.log(`  Total data confidence: ${(calculateLogisticConfidence(homePlayerMatches + awayPlayerMatches) * 100).toFixed(1)}%`);
  console.log('Probability Components:');*/
  components.forEach(comp => {
    const value = comp.name === 'Experience/Trends' ? 
      `${comp.value > 0 ? '+' : ''}${(comp.value * 100).toFixed(1)}%` :
      `${(comp.value * 100).toFixed(1)}%`;
   /* console.log(`  ${comp.name}: ${value} (weight: ${(comp.weight * 100).toFixed(1)}%)${comp.matches ? ` [${comp.matches} matches]` : ''}${comp.details ? ` ${comp.details}` : ''}`);*/
  });
 /* console.log(`Final Probability: ${(probability * 100).toFixed(1)}%`);
  console.log(`=== End Enhanced Calculation ===\n`);
  */
  return probability;
}

/**
 * UNCHANGED: Count matches using the same fields as TeamSelection career toggle
 */
function countPlayerMatches(player, allMatches) {
  // Use the EXACT same field that TeamSelection uses for career stats
  if (player.totalValidMatches && typeof player.totalValidMatches === 'number' && player.totalValidMatches > 0) {
    /*console.log(`[DEBUG] Using totalValidMatches for ${player.name}: ${player.totalValidMatches}`);*/
    return player.totalValidMatches;
  }
  
  // Fallback to current season count
  if (!allMatches || !Array.isArray(allMatches)) {
    /*console.log(`[DEBUG] Using player.total for ${player.name}: ${player.total || 0}`);*/
    return player.total || 0;
  }
  
  const currentSeasonCount = allMatches.filter(match => 
    !match.forfeit && (
      match.homePlayer === player.name || 
      match.awayPlayer === player.name
    )
  ).length;
  
  /*console.log(`[DEBUG] Current season count for ${player.name}: ${currentSeasonCount}`);*/
  return currentSeasonCount;
}

/**
 * NEW: Logistic confidence calculation
 */
function calculateLogisticConfidence(sampleSize) {
  if (sampleSize <= 0) return 0;
  
  // Logistic curve: 1 / (1 + e^(-(x-midpoint)/steepness))
  const confidence = 1 / (1 + Math.exp(-(sampleSize - SMOOTHING_CONFIG.LOGISTIC_MIDPOINT) / SMOOTHING_CONFIG.LOGISTIC_STEEPNESS));
  
  return Math.min(1, confidence);
}

/**
 * NEW: Elegant logistic smoothing function
 */
function logisticSmooth(observedRate, sampleSize) {
  if (sampleSize === 0) return SMOOTHING_CONFIG.BASELINE_PROBABILITY;
  
  // Logistic curve for player weight: 1 / (1 + e^(-(x-midpoint)/steepness))
  const playerWeight = 1 / (1 + Math.exp(-(sampleSize - SMOOTHING_CONFIG.LOGISTIC_MIDPOINT) / SMOOTHING_CONFIG.LOGISTIC_STEEPNESS));
  const baselineWeight = 1 - playerWeight;
  
  const smoothedRate = playerWeight * observedRate + baselineWeight * SMOOTHING_CONFIG.BASELINE_PROBABILITY;
  
 /* console.log(`[LOGISTIC SMOOTHING] ${sampleSize} games: ${(observedRate * 100).toFixed(1)}% → ${(smoothedRate * 100).toFixed(1)}% (${(playerWeight * 100).toFixed(1)}% player data)`);*/
  
  return smoothedRate;
}

/**
 * UPDATED: Use logistic smoothing for base probability
 */
function calculateSmoothedBaseProbability(homePlayer, awayPlayer, homeMatches, awayMatches) {
  // Use the EXACT same fields that TeamSelection uses for career stats
  let homeWinRate = parseFloat(homePlayer.winPercentage) / 100;
  let awayWinRate = parseFloat(awayPlayer.winPercentage) / 100;
  
  // Check for career win rate (same field as TeamSelection)
  if (homePlayer.historicalWinRate && typeof homePlayer.historicalWinRate === 'number') {
    homeWinRate = homePlayer.historicalWinRate;
    /*console.log(`[DEBUG] Using career win rate for ${homePlayer.name}: ${homeWinRate}`);*/
  }
  
  if (awayPlayer.historicalWinRate && typeof awayPlayer.historicalWinRate === 'number') {
    awayWinRate = awayPlayer.historicalWinRate;
   /* console.log(`[DEBUG] Using career win rate for ${awayPlayer.name}: ${awayWinRate}`);*/
  }
  
  const homeSmoothed = logisticSmooth(homeWinRate, homeMatches);
  const awaySmoothed = logisticSmooth(awayWinRate, awayMatches);
  
  const probability = homeSmoothed / (homeSmoothed + awaySmoothed);
  
  return {
    probability,
    details: `(${homeSmoothed.toFixed(2)} vs ${awaySmoothed.toFixed(2)})`
  };
}

/**
 * UPDATED: Use logistic smoothing for head-to-head
 */
function getSmoothedHeadToHead(homePlayer, awayPlayer, allMatches) {
  if (!allMatches || !Array.isArray(allMatches)) {
    return { winRate: SMOOTHING_CONFIG.BASELINE_PROBABILITY, confidence: 0, totalMatches: 0 };
  }
  
  const h2hMatches = allMatches.filter(match => 
    !match.forfeit && (
      (match.homePlayer === homePlayer.name && match.awayPlayer === awayPlayer.name) ||
      (match.homePlayer === awayPlayer.name && match.awayPlayer === homePlayer.name)
    )
  );
  
  // FIXED: Require minimum sample size for head-to-head
  if (h2hMatches.length < 3) {  // Require at least 3 head-to-head games
    /*console.log(`[H2H] Skipping head-to-head - only ${h2hMatches.length} games found`);*/
    return { winRate: SMOOTHING_CONFIG.BASELINE_PROBABILITY, confidence: 0, totalMatches: h2hMatches.length };
  }
  
  const homeWins = h2hMatches.filter(match => match.winner === homePlayer.name).length;
  const rawWinRate = homeWins / h2hMatches.length;
  
  const smoothedWinRate = logisticSmooth(rawWinRate, h2hMatches.length);
  const confidence = calculateLogisticConfidence(h2hMatches.length);
  
  // FIXED: Cap confidence based on sample size  
  const adjustedConfidence = Math.min(confidence, h2hMatches.length / 10); // Max confidence at 10 H2H games
  
/*  console.log(`[H2H] Using ${h2hMatches.length} games, confidence: ${(adjustedConfidence * 100).toFixed(1)}%`);
*/  
  return {
    winRate: smoothedWinRate,
    confidence: adjustedConfidence,
    totalMatches: h2hMatches.length
  };
}

/**
 * UPDATED: Use logistic smoothing for handicap analysis
 */
function analyzeSmoothedHandicapMatchup(homePlayer, awayPlayer, allMatches) {
  const homeHCP = homePlayer.handicap;
  const awayHCP = awayPlayer.handicap;
  
  if (!allMatches || !Array.isArray(allMatches)) {
    return { winRate: SMOOTHING_CONFIG.BASELINE_PROBABILITY, confidence: 0 };
  }
  
  const homeMatches = getHandicapMatches(homePlayer.name, homeHCP < awayHCP ? 'higher' : homeHCP > awayHCP ? 'lower' : 'equal', allMatches);
  const awayMatches = getHandicapMatches(awayPlayer.name, awayHCP < homeHCP ? 'higher' : awayHCP > homeHCP ? 'lower' : 'equal', allMatches);
  
  // FIXED: Require minimum sample size for handicap analysis
  const totalHandicapMatches = homeMatches.length + awayMatches.length;
  if (totalHandicapMatches < 5) {  // Require at least 5 games
    /*console.log(`[HANDICAP] Skipping handicap analysis - only ${totalHandicapMatches} games found`);*/
    return { winRate: SMOOTHING_CONFIG.BASELINE_PROBABILITY, confidence: 0 };
  }
  
  const homeWinRate = homeMatches.length > 0 ? 
    logisticSmooth(homeMatches.filter(m => m.won).length / homeMatches.length, homeMatches.length) :
    SMOOTHING_CONFIG.BASELINE_PROBABILITY;
    
  const awayLossRate = awayMatches.length > 0 ?
    logisticSmooth(awayMatches.filter(m => !m.won).length / awayMatches.length, awayMatches.length) :
    SMOOTHING_CONFIG.BASELINE_PROBABILITY;
  
  const combinedWinRate = (homeWinRate + awayLossRate) / 2;
  const confidence = calculateLogisticConfidence(totalHandicapMatches);
  
  // FIXED: Cap confidence based on sample size
  const adjustedConfidence = Math.min(confidence, totalHandicapMatches / 20); // Max confidence at 20 games
  
  /*console.log(`[HANDICAP] Using ${totalHandicapMatches} games, confidence: ${(adjustedConfidence * 100).toFixed(1)}%`);*/
  
  return {
    winRate: combinedWinRate,
    confidence: adjustedConfidence,
    details: `(${homeMatches.length}+${awayMatches.length} matches)`
  };
}

/**
 * UNCHANGED: Helper functions remain the same
 */
function getHandicapMatches(playerName, handicapRelation, allMatches) {
  return allMatches.filter(match => {
    if (match.forfeit) return false;
    
    const isHome = match.homePlayer === playerName;
    const isAway = match.awayPlayer === playerName;
    
    if (!isHome && !isAway) return false;
    
    const playerHCP = isHome ? match.homeHCP : match.awayHCP;
    const opponentHCP = isHome ? match.awayHCP : match.homeHCP;
    const won = match.winner === playerName;
    
    let matchesRelation = false;
    if (handicapRelation === 'higher' && playerHCP < opponentHCP) matchesRelation = true;
    if (handicapRelation === 'lower' && playerHCP > opponentHCP) matchesRelation = true;
    if (handicapRelation === 'equal' && playerHCP === opponentHCP) matchesRelation = true;
    
    return matchesRelation ? { won, playerHCP, opponentHCP } : false;
  }).filter(Boolean);
}

/**
 * UPDATED: Use logistic smoothing for recent form
 */
function analyzeSmoothedRecentForm(homePlayer, awayPlayer, allMatches) {
  const homeRecentMatches = getRecentMatches(homePlayer.name, allMatches, 8);
  const awayRecentMatches = getRecentMatches(awayPlayer.name, allMatches, 8);
  
  // FIXED: Require minimum recent games for form analysis
  if (homeRecentMatches.length < 8 || awayRecentMatches.length < 8) {
   /* console.log(`[FORM] Skipping recent form - insufficient games (${homeRecentMatches.length} vs ${awayRecentMatches.length})`);*/
    return { 
      relativeProbability: SMOOTHING_CONFIG.BASELINE_PROBABILITY,
      hasValidData: false  // Add this flag
    };
  }
  
  const homeRecentWinRate = logisticSmooth(homeRecentMatches.filter(m => m.won).length / homeRecentMatches.length, homeRecentMatches.length);
  const awayRecentWinRate = logisticSmooth(awayRecentMatches.filter(m => m.won).length / awayRecentMatches.length, awayRecentMatches.length);
  
 /* console.log(`[FORM] Using ${homeRecentMatches.length} vs ${awayRecentMatches.length} recent games`);*/
  
  return {
    relativeProbability: homeRecentWinRate / (homeRecentWinRate + awayRecentWinRate),
    hasValidData: true  // Add this flag
  };
}

function getRecentMatches(playerName, allMatches, count = 8) {
  if (!allMatches || !Array.isArray(allMatches)) return [];
  
  return allMatches
    .filter(match => 
      !match.forfeit && (match.homePlayer === playerName || match.awayPlayer === playerName)
    )
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, count)
    .map(match => ({
      won: match.winner === playerName,
      date: match.date
    }));
}

function calculateSmoothedPlayerAdjustments(homePlayer, awayPlayer, homeMatches, awayMatches) {
  let homeAdjustment = 0;
  let awayAdjustment = 0;
  
  const adjustmentFactor = Math.min(1, (homeMatches + awayMatches) / 10);
  
  const experienceBonuses = {
    'veteran': 0.015 * adjustmentFactor,
    'experienced': 0.008 * adjustmentFactor,
    'intermediate': 0,
    'novice': -0.005 * adjustmentFactor
  };
  
  homeAdjustment += experienceBonuses[homePlayer.experienceLevel] || 0;
  awayAdjustment += experienceBonuses[awayPlayer.experienceLevel] || 0;
  
  const trendAdjustment = 0.01 * adjustmentFactor;
  if (homePlayer.ratingTrend === 'improving') homeAdjustment += trendAdjustment;
  if (homePlayer.ratingTrend === 'declining') homeAdjustment -= trendAdjustment;
  if (awayPlayer.ratingTrend === 'improving') awayAdjustment += trendAdjustment;
  if (awayPlayer.ratingTrend === 'declining') awayAdjustment -= trendAdjustment;
  
  if (homePlayer.handicapChangedRecently) {
    if (homePlayer.handicapTrend === 'increasing') homeAdjustment += 0.01;
    if (homePlayer.handicapTrend === 'decreasing') homeAdjustment -= 0.01;
  }
  
  if (awayPlayer.handicapChangedRecently) {
    if (awayPlayer.handicapTrend === 'increasing') awayAdjustment += 0.01;
    if (awayPlayer.handicapTrend === 'decreasing') awayAdjustment -= 0.01;
  }
  
  return {
    homeAdjustment,
    awayAdjustment,
    totalAdjustment: homeAdjustment - awayAdjustment
  };
}

/**
 * Legacy compatibility functions - UNCHANGED
 */
export function calculateWinRatesByHandicap(playerName, allMatches) {
  return {
    higher: SMOOTHING_CONFIG.BASELINE_PROBABILITY,
    equal: SMOOTHING_CONFIG.BASELINE_PROBABILITY,
    lower: SMOOTHING_CONFIG.BASELINE_PROBABILITY
  };
}

export function getHeadToHeadRecordLegacy(player1, player2, allMatches) {
  return {
    player1Wins: 0,
    player2Wins: 0,
    totalMatches: 0
  };
}