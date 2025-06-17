import { formatName } from './formatters';

/**
 * Load all data files needed for the application with proper historical integration
 * @returns {Promise<Object>} Object containing all loaded data
 */
export const loadAppData = async () => {
  try {
    const basePath = process.env.PUBLIC_URL || '';
    
    console.log('=== STARTING DATA LOAD ===');
    
    // Load current season data
    const matchesResponse = await fetch(`${basePath}/data/all_matches_latest.json`);
    const statsResponse = await fetch(`${basePath}/data/player_stats_latest.json`);
    
    if (!matchesResponse.ok || !statsResponse.ok) {
      throw new Error("Failed to fetch current season data files");
    }

    const currentMatches = await matchesResponse.json();
    const currentStats = await statsResponse.json();
    
    console.log(`🔍 RAW STATS LOADED: ${currentStats.length} players from ${[...new Set(currentStats.map(p => p.team))].length} teams`);
    console.log(`🔍 TEAMS IN RAW DATA:`, [...new Set(currentStats.map(p => p.team))]);
    console.log(`Loaded ${currentMatches.length} current matches and ${currentStats.length} current player stats`);
    
    // Load historical data with multiple fallback strategies
    let playerHistory = {};
    let playerSummary = {};
    
    // Strategy 1: Try combined data files
    try {
      const playerHistoryResponse = await fetch(`${basePath}/data/combined/player_history.json`);
      const playerSummaryResponse = await fetch(`${basePath}/data/combined/player_summary.json`);
      
      if (playerHistoryResponse.ok) {
        playerHistory = await playerHistoryResponse.json();
        console.log(`✓ Loaded combined history for ${Object.keys(playerHistory).length} players`);
      }
      
      if (playerSummaryResponse.ok) {
        playerSummary = await playerSummaryResponse.json();
        console.log(`✓ Loaded combined summary for ${Object.keys(playerSummary).length} players`);
      }
    } catch (error) {
      console.log('Combined data not available:', error.message);
    }
    
    // Strategy 2: If no combined data, try loading from archives directly
    if (Object.keys(playerHistory).length === 0) {
      console.log('Attempting to load archive data directly...');
      const archiveData = await loadArchiveDataDirectly(basePath);
      playerHistory = archiveData.playerHistory;
      playerSummary = archiveData.playerSummary;
    }
    
    // Strategy 3: If still no data, create minimal structure
    if (Object.keys(playerHistory).length === 0) {
      console.log('No historical data found, using current season only');
      playerHistory = {};
      playerSummary = {};
    }
    
    // Use current matches for now, add historical later if needed
    const allMatches = currentMatches;
    
    // Create enhanced player stats using available data
    const enhancedStats = createRobustEnhancedStats(currentStats, playerHistory, playerSummary);

    console.log(`🔍 ENHANCED STATS: ${enhancedStats.length} players from ${[...new Set(enhancedStats.map(p => p.team))].length} teams`);
    console.log(`🔍 TEAMS IN ENHANCED DATA:`, [...new Set(enhancedStats.map(p => p.team))]);

    
    // Extract unique team names from current stats
    const uniqueTeams = [...new Set(currentStats.map(player => player.team))].sort();
    
    console.log(`🔍 UNIQUE TEAMS EXTRACTED:`, uniqueTeams);
    console.log('=== DATA LOAD COMPLETE ===');
    
    return {
      allMatches: allMatches.filter(match => !match.forfeit),
      teamStats: enhancedStats,
      teams: uniqueTeams,
      playerHistory,
      playerSummary
    };
    
  } catch (err) {
    console.error("Error loading data:", err);
    throw new Error("Failed to load data: " + err.message);
  }
};

/**
 * Load archive data directly from known archive locations
 */
async function loadArchiveDataDirectly(basePath) {
  const archiveData = {
    playerHistory: {},
    playerSummary: {}
  };
  
  // Known archive directories to check
  const archivePaths = [
    'spring_2024',
    'summer_2024', 
    'fall_2024',
    'spring_2025'
  ];
  
  const allHistoricalStats = [];
  
  for (const archivePath of archivePaths) {
    try {
      console.log(`Checking archive: ${archivePath}`);
      
      const statsResponse = await fetch(`${basePath}/data/archives/${archivePath}/player_stats_FINAL.json`);
      
      if (statsResponse.ok) {
        const stats = await statsResponse.json();
        console.log(`✓ Loaded ${stats.length} player stats from ${archivePath}`);
        
        // Add season info to each stat
        stats.forEach(stat => {
          stat.archiveSeason = archivePath;
          stat.seasonYear = archivePath.includes('2024') ? 2024 : 2025;
          stat.seasonName = archivePath.split('_')[0];
        });
        
        allHistoricalStats.push(...stats);
      } else {
        console.log(`✗ Could not load ${archivePath}: ${statsResponse.status}`);
      }
    } catch (error) {
      console.log(`✗ Error loading ${archivePath}: ${error.message}`);
    }
  }
  
  if (allHistoricalStats.length > 0) {
    console.log(`Processing ${allHistoricalStats.length} historical stat records...`);
    processHistoricalStats(allHistoricalStats, archiveData);
  }
  
  return archiveData;
}

/**
 * Process historical stats into player-centric data
 */
function processHistoricalStats(allHistoricalStats, archiveData) {
  const playerData = {};
  
  // Group stats by player
  for (const stat of allHistoricalStats) {
    const playerName = stat.name;
    if (!playerName) continue;
    
    if (!playerData[playerName]) {
      playerData[playerName] = {
        name: playerName,
        seasonStats: [],
        totalMatches: 0,
        totalWins: 0,
        teams: new Set(),
        handicaps: []
      };
    }
    
    playerData[playerName].seasonStats.push(stat);
    playerData[playerName].totalMatches += stat.total || 0;
    playerData[playerName].totalWins += stat.wins || 0;
    playerData[playerName].teams.add(stat.team);
    playerData[playerName].handicaps.push(stat.handicap);
  }
  
  // Calculate derived stats for each player
  for (const playerName in playerData) {
    const player = playerData[playerName];
    
    // Basic calculations
    player.seasonsPlayed = player.seasonStats.length;
    player.careerWinRate = player.totalMatches > 0 ? player.totalWins / player.totalMatches : 0;
    player.teamHistory = Array.from(player.teams);
    
    // Handicap analysis
    const handicaps = player.handicaps.filter(h => h > 0);
    if (handicaps.length > 1) {
      const firstHcp = handicaps[0];
      const lastHcp = handicaps[handicaps.length - 1];
      if (lastHcp > firstHcp) {
        player.handicapTrend = 'increasing';
      } else if (lastHcp < firstHcp) {
        player.handicapTrend = 'decreasing';
      } else {
        player.handicapTrend = 'stable';
      }
    } else {
      player.handicapTrend = 'stable';
    }
    
    // Experience level
    if (player.seasonsPlayed >= 3 && player.totalMatches >= 50) {
      player.experienceLevel = 'veteran';
    } else if (player.seasonsPlayed >= 2 || player.totalMatches >= 25) {
      player.experienceLevel = 'experienced';
    } else if (player.totalMatches >= 10) {
      player.experienceLevel = 'intermediate';
    } else {
      player.experienceLevel = 'novice';
    }
    
    // Recent form (use last season if available)
    if (player.seasonStats.length > 0) {
      const lastSeason = player.seasonStats[player.seasonStats.length - 1];
      const lastSeasonWinPct = lastSeason.total > 0 ? lastSeason.wins / lastSeason.total : 0;
      player.recentForm = lastSeasonWinPct;
    }
    
    // DEBUG: Log Mark Kachelries specifically
    if (playerName === "Mark Kachelries") {
      console.log('=== PROCESSED MARK FROM ARCHIVES ===');
      console.log('Season stats:', player.seasonStats);
      console.log('Total matches:', player.totalMatches);
      console.log('Total wins:', player.totalWins);
      console.log('Career win rate:', player.careerWinRate);
      console.log('Seasons played:', player.seasonsPlayed);
      console.log('Experience level:', player.experienceLevel);
      console.log('Handicap trend:', player.handicapTrend);
      console.log('Team history:', player.teamHistory);
      console.log('=== END MARK ARCHIVE PROCESSING ===');
    }
  }
  
  // Store in archive data structure
  archiveData.playerHistory = playerData;
  
  // Create summary format for frontend
  archiveData.playerSummary = {};
  for (const playerName in playerData) {
    const player = playerData[playerName];
    archiveData.playerSummary[playerName] = {
      name: playerName,
      total_matches: player.totalMatches,
      career_win_rate: player.careerWinRate,
      seasons_played: player.seasonsPlayed,
      experience_level: player.experienceLevel,
      handicap_trend: player.handicapTrend,
      team_history: player.teamHistory,
      recent_win_percentage: player.recentForm ? player.recentForm * 100 : null,
      current_team: player.teamHistory[player.teamHistory.length - 1] || null
    };
  }
  
  console.log(`✓ Processed archive data for ${Object.keys(playerData).length} players`);
}

/**
 * Create robust enhanced player stats with fallbacks
 */
function createRobustEnhancedStats(currentStats, playerHistory, playerSummary) {
  console.log('Creating robust enhanced stats...');
  
  return currentStats.map(player => {
    const playerName = player.name;
    const historyData = playerHistory[playerName];
    const summaryData = playerSummary[playerName];
    
    // Start with safe defaults
    let enhancedData = {
      displayName: formatName(player.name),
      available: true,
      
      // Safe defaults
      historicalWinRate: null,
      recentForm: null,
      handicapPerformance: {},
      headToHeadRecords: {},
      experienceLevel: 'novice',
      totalValidMatches: 0,
      totalHistoricalMatches: 0,
      seasonsPlayed: 1,
      handicapTrend: 'stable',
      recentWinPercentage: parseFloat(player.winPercentage),
      eloRating: 1500,
      ratingTrend: 'stable',
      handicapChangedRecently: false,
      teamHistory: [player.team],
      historicalMatches: []
    };
    
    // Layer on historical data if available
    if (historyData) {
      enhancedData.historicalWinRate = historyData.careerWinRate;
      enhancedData.totalValidMatches = historyData.totalMatches;
      enhancedData.totalHistoricalMatches = historyData.totalMatches;
      enhancedData.seasonsPlayed = historyData.seasonsPlayed;
      enhancedData.experienceLevel = historyData.experienceLevel;
      enhancedData.handicapTrend = historyData.handicapTrend;
      enhancedData.teamHistory = historyData.teamHistory;
      enhancedData.recentForm = historyData.recentForm;
    }
    
    // Layer on summary data if available (this overrides history data)
    if (summaryData) {
      if (summaryData.total_matches) enhancedData.totalValidMatches = summaryData.total_matches;
      if (summaryData.total_matches) enhancedData.totalHistoricalMatches = summaryData.total_matches;
      if (summaryData.career_win_rate !== undefined) enhancedData.historicalWinRate = summaryData.career_win_rate;
      if (summaryData.seasons_played) enhancedData.seasonsPlayed = summaryData.seasons_played;
      if (summaryData.experience_level) enhancedData.experienceLevel = summaryData.experience_level;
      if (summaryData.handicap_trend) enhancedData.handicapTrend = summaryData.handicap_trend;
      if (summaryData.team_history) enhancedData.teamHistory = summaryData.team_history;
      if (summaryData.recent_win_percentage !== null) {
        enhancedData.recentForm = summaryData.recent_win_percentage / 100;
      }
    }
    
    // DEBUG: Log Mark's final data
    if (playerName === "Mark Kachelries") {
      console.log('=== FINAL ENHANCED DATA FOR MARK ===');
      console.log('Current player data:', player);
      console.log('History data:', historyData);
      console.log('Summary data:', summaryData);
      console.log('Final enhanced data:', enhancedData);
      console.log('=== END MARK FINAL DEBUG ===');
    }
    
    return {
      ...player,
      ...enhancedData
    };
  });
}