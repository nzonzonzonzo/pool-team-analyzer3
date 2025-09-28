import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSeasonScheduler } from '../../../context/SeasonSchedulerContext';
import { formatName } from '../../../utils/formatters';
import { optimizeSeasonLineups } from '../../../utils/seasonLineupOptimizer';
import { loadAppData } from '../../../utils/DataLoader.js';

const SeasonLineupRecommendations = () => {
  const { state, actions, helpers } = useSeasonScheduler();
  const { 
    selectedTeam, 
    playerAvailability, 
    matchResults, 
    scheduleData 
  } = state;
  
  // 🆕 FIXED: Use filtered players instead of state.teamPlayers
  const teamPlayers = helpers.getActiveTeamPlayers();
  
  const [optimizationResults, setOptimizationResults] = useState(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [fullLeagueData, setFullLeagueData] = useState(null);
  
  const nonByeMatches = helpers.getNonByeMatches();
  
  // 🆕 DEBUG: Add logging to see what we're working with
  console.log('🔍 SeasonLineupRecommendations Debug:', {
    selectedTeam,
    teamPlayersCount: teamPlayers.length,
    teamPlayerNames: teamPlayers.map(p => p.name),
    nonByeMatchesCount: nonByeMatches.length,
    availabilityKeys: Object.keys(playerAvailability).length
  });
  
  // Load full league data when component mounts
  useEffect(() => {
    const loadFullData = async () => {
      try {
        const data = await loadAppData();
        setFullLeagueData(data);
        console.log(`✅ Loaded full league data: ${data.teamStats.length} players from ${[...new Set(data.teamStats.map(p => p.team))].length} teams`);
      } catch (error) {
        console.error('Failed to load full league data:', error);
      }
    };
    
    loadFullData();
  }, []);
  
  // 🆕 FIXED: Include selectedTeam in optimization config
  const optimizationConfig = useMemo(() => {
    if (nonByeMatches.length === 0 || teamPlayers.length === 0 || !fullLeagueData) {
      console.log('🚫 Optimization config not ready:', {
        nonByeMatchesLength: nonByeMatches.length,
        teamPlayersLength: teamPlayers.length,
        hasFullLeagueData: !!fullLeagueData
      });
      return null;
    }
    
    const config = {
      matches: nonByeMatches,
      players: teamPlayers,           
      availability: playerAvailability,
      matchResults: matchResults || [],
      teamStats: fullLeagueData.teamStats,
      selectedTeam: selectedTeam  // 🆕 ADDED: This was missing!
    };
    
    console.log('✅ Optimization config ready:', {
      matches: config.matches.length,
      players: config.players.length,
      availabilityKeys: Object.keys(config.availability).length,
      selectedTeam: config.selectedTeam,
      teamStatsLength: config.teamStats.length
    });
    
    return config;
  }, [
    nonByeMatches, 
    teamPlayers, 
    playerAvailability, 
    matchResults, 
    fullLeagueData,
    selectedTeam  // 🆕 ADDED: This dependency was missing!
  ]);
  
  // Memoize the optimization function
  const runOptimization = useCallback(async () => {
    if (!optimizationConfig || isOptimizing || optimizationResults) {
      console.log('🚫 Skipping optimization:', {
        hasConfig: !!optimizationConfig,
        isOptimizing,
        hasResults: !!optimizationResults
      });
      return;
    }
    
    console.log('🎯 Starting optimization...');
    setIsOptimizing(true);
    
    setTimeout(() => {
      try {
        console.log('🎯 Running season optimization with config:', {
          matches: optimizationConfig.matches.length,
          players: optimizationConfig.players.length,
          selectedTeam: optimizationConfig.selectedTeam,
          availabilityKeys: Object.keys(optimizationConfig.availability).length
        });
        
        console.log('🔍 Player names being used:', optimizationConfig.players.map(p => p.name));
        
        const results = optimizeSeasonLineups(optimizationConfig);
        console.log('✅ Optimization complete:', results);
        setOptimizationResults(results);
      } catch (error) {
        console.error('❌ Optimization error:', error);
        console.error('Error stack:', error.stack);
      } finally {
        setIsOptimizing(false);
      }
    }, 500);
  }, [optimizationConfig, isOptimizing, optimizationResults]);
  
  // Run optimization when config is ready
  useEffect(() => {
    runOptimization();
  }, [runOptimization]);
  
  // 🆕 RESET optimization results when team players change (ignore/restore functionality)
  useEffect(() => {
    console.log('🔄 Team players changed, resetting optimization results');
    setOptimizationResults(null);
  }, [teamPlayers]);
  
  // Helper function to calculate game results
  const calculateGameResult = (playedMatch) => {
    if (!matchResults || matchResults.length === 0) return null;
    
    // Find all individual player results for this team match
    const teamMatchResults = matchResults.filter(result => {
      // Exact team matching
      const ourTeamMatch = result.homeTeam === selectedTeam || result.awayTeam === selectedTeam;
      const opponentMatch = result.homeTeam === playedMatch.opponent || result.awayTeam === playedMatch.opponent;
      
      // Date matching - remove day of week and ordinals
      const scheduleDate = playedMatch.date.replace(/^\w+,\s*/, '').replace(/(\d+)(st|nd|rd|th)/, '$1');
      const resultDate = result.date.replace(/(\d+)(st|nd|rd|th)/, '$1');
      
      return ourTeamMatch && opponentMatch && scheduleDate === resultDate;
    });
    
    if (teamMatchResults.length === 0) return null;
    
    // FIXED: Only count matches where our team is the HOME team to avoid duplicates
    const ourTeamMatches = teamMatchResults.filter(result => result.homeTeam === selectedTeam);
    
    if (ourTeamMatches.length === 0) return null;
    
    // Sum up individual player scores (no more doubling!)
    let ourTotalScore = 0;
    let theirTotalScore = 0;
    
    ourTeamMatches.forEach(result => {
      // Since we filtered for homeTeam === selectedTeam, we're always home
      ourTotalScore += result.homeScore || 0;
      theirTotalScore += result.awayScore || 0;
    });
    
    if (ourTotalScore > theirTotalScore) {
      return { type: 'win', score: `${ourTotalScore}-${theirTotalScore}` };
    } else if (theirTotalScore > ourTotalScore) {
      return { type: 'loss', score: `${ourTotalScore}-${theirTotalScore}` };
    } else if (ourTotalScore === theirTotalScore && ourTotalScore > 0) {
      return { type: 'tie', score: `${ourTotalScore}-${theirTotalScore}` };
    }
    
    return null;
  };
  
  // Helper functions
  const formatDate = (dateString) => {
    try {
      const cleaned = dateString.replace(/^\w+,\s*/, '').replace(/(\d+)(st|nd|rd|th)/, '$1');
      const year = scheduleData?.season?.year || new Date().getFullYear();
      const fullDate = `${cleaned}, ${year}`;
      const date = new Date(fullDate);
      
      if (isNaN(date.getTime())) {
        return dateString;
      }
      
      return date.toLocaleDateString('en-US', { 
        month: 'numeric',
        day: 'numeric'
      });
    } catch (e) {
      return dateString;
    }
  };
  
  // 🆕 EARLY RETURN: Show loading if no team players (filtered out)
  if (teamPlayers.length === 0) {
    return (
      <div className="container mx-auto p-4">
        <h1 className="app-title">Season Scheduler</h1>
        <div className="text-center p-8">
          <p className="text-warning text-lg mb-4">No active players found</p>
          <p className="text-neutral-600 mb-6">
            All players may have been ignored, or no team was selected.
          </p>
          <button
            className="px-4 py-2 bg-blue-600 text-white rounded mr-4"
            onClick={() => actions.goToStep("team-selection")}
          >
            Back to Team Selection
          </button>
          <button
            className="px-4 py-2 bg-gray-300 text-gray-800 rounded"
            onClick={() => actions.goToStep("availability-management")}
          >
            Back to Availability
          </button>
        </div>
      </div>
    );
  }
  
  // Show loading while optimizing
  if (isOptimizing) {
    return (
      <div className="container mx-auto p-4">
        <h1 className="app-title">Season Scheduler</h1>
        <div className="text-center p-8">
          <div className="loading"><div></div><div></div></div>
          <p className="text-lg text-neutral-800 mt-4">
            {!fullLeagueData ? 'Loading league data...' : 'Optimizing your season lineups...'}
          </p>
          <p className="text-sm text-neutral-600 mt-2">
            {!fullLeagueData ? 'Getting opponent rosters...' : `Balancing fairness and win probability for ${nonByeMatches.length} matches`}
          </p>
          <p className="text-xs text-neutral-500 mt-2">
            Using {teamPlayers.length} active players
          </p>
        </div>
      </div>
    );
  }
  
  if (!optimizationResults) {
    return (
      <div className="container mx-auto p-4">
        <h1 className="app-title">Season Scheduler</h1>
        <div className="text-center p-8">
          <p className="text-danger">Unable to optimize lineups. Please check your data and try again.</p>
          <p className="text-sm text-neutral-600 mt-2">
            Debug: {teamPlayers.length} players, {nonByeMatches.length} matches, {Object.keys(playerAvailability).length} availability entries
          </p>
          <button
            className="px-4 py-2 bg-blue-600 text-white rounded mt-4"
            onClick={() => actions.goToStep("availability-management")}
          >
            Back to Availability
          </button>
        </div>
      </div>
    );
  }

  // Calculate season win likelihood
  const calculateSeasonWinLikelihood = () => {
    if (!optimizationResults) return 0;
    
    const upcomingMatches = optimizationResults.recommendations.filter(rec => rec.winProbability != null);
    if (upcomingMatches.length === 0) return 0;
    
    const totalWinProb = upcomingMatches.reduce((sum, rec) => sum + rec.winProbability, 0);
    return (totalWinProb / upcomingMatches.length) * 100;
  };

  // Get player schedule dates
  const getPlayerScheduleDates = (playerName) => {
    if (!optimizationResults) return [];
    
    const dates = [];
    
    // Add played games
    optimizationResults.gameHistory.playedGameDetails.forEach(played => {
      if (played.players.includes(playerName)) {
        dates.push({
          date: formatDate(played.match.date),
          opponent: played.match.opponent,
          status: 'played',
          isDivision: played.match.is_division_match
        });
      }
    });
    
    // Add recommended games
    optimizationResults.recommendations.forEach(rec => {
      if (rec.recommendedLineup && rec.recommendedLineup.some(p => p.name === playerName)) {
        dates.push({
          date: formatDate(rec.match.date),
          opponent: rec.match.opponent,
          status: 'upcoming',
          isDivision: rec.match.is_division_match,
          winProbability: rec.winProbability
        });
      }
    });
    
    return dates.sort((a, b) => new Date(a.date) - new Date(b.date));
  };

  // Share functions
  const shareSchedule = async () => {
    if (!optimizationResults) return;
    
    let shareText = `${selectedTeam} UPCOMING MATCHES:\n\n`;
    
    optimizationResults.recommendations.forEach((rec, index) => {
      shareText += `${formatDate(rec.match.date)} vs ${rec.match.opponent}\n`;
      if (rec.recommendedLineup) {
        shareText += `   Lineup: ${rec.recommendedLineup.map(p => formatName(p.name)).join(', ')}\n`;
      }
      shareText += '\n';
    });
    
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${selectedTeam} Season Schedule`,
          text: shareText
        });
      } else {
        await navigator.clipboard.writeText(shareText);
        alert('Schedule copied to clipboard!');
      }
    } catch (error) {
      console.error('Failed to share:', error);
    }
  };

  const sharePlayerSchedule = async (playerName) => {
    const playerDates = getPlayerScheduleDates(playerName);
    
    let shareText = `${formatName(playerName)}'s SCHEDULE:\n\n`;
    
    playerDates.forEach(date => {
      const status = date.status === 'played' ? '✓' : '○';
      shareText += `${status} ${date.date} vs ${date.opponent}${date.isDivision ? ' (DIV)' : ''}\n`;
    });
    
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${formatName(playerName)}'s Schedule`,
          text: shareText
        });
      } else {
        await navigator.clipboard.writeText(shareText);
        alert(`${formatName(playerName)}'s schedule copied to clipboard!`);
      }
    } catch (error) {
      console.error('Failed to share:', error);
    }
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="app-title">Season Scheduler</h1>
      
      {/* Header Info */}
      <div className="text-xs text-gray-500 mb-4 flex justify-between items-center">
{/*        <span>
          Optimized Season Schedule for {selectedTeam}
        </span>*/}
        <span>
          {optimizationResults.summary.totalMatches} total matches
          </span>
          <span> 
          {optimizationResults.summary.playedMatches} played &thinsp;• &thinsp; 
          {optimizationResults.recommendations.length} remaining
        </span>
      </div>

      {/* Overall Season Win Likelihood - Full Width */}
      <div className="mb-8 p-6 bg-gradient-to-r from-green-50 to-blue-50 rounded-lg border border-green-200">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-neutral-800 mb-2">Season Win Likelihood</h2>
          <div className="text-4xl font-bold text-green-600 mb-2">
            {Math.round(calculateSeasonWinLikelihood())}%
          </div>
          <p className="text-sm text-neutral-600">
            Based on optimal lineups for remaining {optimizationResults.recommendations.length} matches
          </p>
        </div>
      </div>
      
      {/* Main Grid - Two Column Layout */}
      <div className="grid grid-cols-1 md-grid-cols-2-lg gap-6 mb-8">
        
        {/* Left Column: Schedule Table - CONTAINER RESPONSIVE */}
        <div className="p-4 border rounded-lg table-container" style={{ backgroundColor: 'var(--card-bg)'}}>
          <div className="flex justify-between items-center mb-6">
            <div className="text-lg font-semibold text-neutral-800" style={{
                fontFamily: 'Domine',
                fontWeight: '600',
                /*lineHeight: '1.3',
                marginTop: '0',*/
                color: 'var(--neutral-900)'
                  }}>Match Schedule</div>
            <button
              onClick={shareSchedule}
              className="table-cell-text-small p-2 text-neutral-700 appearance-none rounded-lg select-none outline-none bg-transparent cursor-pointer transition-all focus:outline-none focus:ring-0"
              style={{ 
                border: 'none !important',
                outline: 'none !important',
                boxShadow: 'none !important',
                WebkitAppearance: 'none !important',
                MozAppearance: 'none !important',
                appearance: 'none !important',
                padding: '3px 7px',
                borderBottom: '1px solid var(--neutral-700)',
              }}
            >
              Share Schedule
            </button>
          </div>
          
          <div className="overflow-x-auto schedule-table">
            <table className="w-full shadow rounded-lg" style={{ backgroundColor: 'var(--card-bg)', tableLayout: 'fixed' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--neutral-100)' }}>
                  <th className="table-cell-padding text-left font-semibold text-neutral-800 table-header-text">
                    <span className="table-mobile-only">Date/Opponent</span>
                    <span className="table-desktop-only">Date</span>
                  </th>
                  <th className="table-cell-padding text-left font-semibold text-neutral-800 table-header-text table-desktop-only">Opponent</th>
                  <th className="table-cell-padding text-right font-semibold text-neutral-800 table-header-text">Lineup</th>
                  <th className="table-cell-padding text-right font-semibold text-neutral-800 table-header-text">Win %</th>
                </tr>
              </thead>
            </table>
  
            {/* Scrollable body section */}
            <div style={{maxHeight: '60vh', overflowY: 'auto', contain: 'layout'}}>
              <table className="w-full border-collapse">
               <tbody>
                {/* Played Games First */}
                {optimizationResults.gameHistory.playedGameDetails.map((played, index) => {
                  
                  // Calculate the game result
                  const gameResult = calculateGameResult(played.match);
                  
                  return (
                      <tr key={`played-${index}`} className="bg-neutral-50 hover:bg-neutral-100" style={{ borderTop: '1px solid var(--neutral-200)' }}>
                        <td className="table-cell-padding font-medium text-neutral-600">
                          {/* Table Mobile: Stacked Date/Opponent */}
                          <div className="table-mobile-only">
                            <div className="flex justify-between items-center gap-2 table-cell-text">
                              <span>{formatDate(played.match.date)}</span>
                              {played.match.is_division_match && (
                                <span className="text-xs bg-danger text-neutral-50" style={{ padding: '2px 6px', borderRadius: '0px' }}>
                                  DIV
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-neutral-500 mt-1">vs {played.match.opponent}</div>
                          </div>
                          {/* Table Desktop: Date only */}
                          <div className="table-desktop-only flex justify-between items-center gap-2 table-cell-text">
                            {formatDate(played.match.date)}
                            {played.match.is_division_match && (
                              <span className="text-xs bg-danger text-neutral-50" style={{ padding: '2px 8px', borderRadius: '0px' }}>
                                DIV
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="table-cell-padding font-medium text-neutral-600 table-desktop-only table-cell-text">{played.match.opponent}</td>
                        <td className="table-cell-padding text-neutral-500 table-cell-text-small">
                          <div className="truncate" title={played.players.map(p => formatName(p)).join(', ')}>
                            {played.players.map(p => formatName(p)).join(', ')}
                          </div>
                        </td>
                        <td className="table-cell-padding text-center"  style={{width: '13%'}}>
                          {gameResult ? (
                            <div className="table-cell-text-small">
                              <span className={`font-semibold table-desktop-only ${
                                gameResult.type === 'win' ? 'text-green-600' : 
                                gameResult.type === 'loss' ? 'text-red-600' : 
                                'text-neutral-600'
                              }`}>
                                {gameResult.type === 'win' ? 'W' : gameResult.type === 'loss' ? 'L' : 'T'}
                              </span>
                              <div className="text-xs text-neutral-500">{gameResult.score}</div>
                            </div>
                          ) : (
                            <span className="text-neutral-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  
                  {/* Upcoming Recommended Games */}
                  {optimizationResults.recommendations.map((rec, index) => (
                    <tr key={`rec-${index}`} className="hover:bg-neutral-50" style={{ borderTop: '1px solid var(--neutral-200)' }}>
                      <td className="table-cell-padding font-medium text-neutral-600">
                        {/* Mobile: Stacked Date/Opponent */}
                        <div className="table-mobile-only">
                          <div className="flex justify-between items-center gap-2 table-cell-text">
                            <span>{formatDate(rec.match.date)}</span>
                            {rec.match.is_division_match && (
                              <span className="text-xs bg-danger text-neutral-50" style={{ padding: '2px 6px', borderRadius: '0px' }}>
                                DIV
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-neutral-500 mt-1">vs {rec.match.opponent}</div>
                        </div>
                        {/* Desktop: Date only */}
                        <div className="table-desktop-only flex justify-between items-center gap-2 table-cell-text">
                          {formatDate(rec.match.date)}
                          {rec.match.is_division_match && (
                            <span className="text-xs bg-danger text-neutral-50" style={{ padding: '2px 8px', borderRadius: '0px' }}>
                              DIV
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="table-cell-padding font-medium text-neutral-600 table-desktop-only table-cell-text">{rec.match.opponent}</td>
                      <td className="table-cell-padding text-neutral-500 table-cell-text-small">
                        {(rec.status === 'optimized' || rec.status === 'fairness_relaxed') && rec.recommendedLineup ? (
                          rec.recommendedLineup.map(p => formatName(p.name)).join(', ')
                        ) : rec.status === 'insufficient_players' ? (
                          <span className="text-warning">⚠️ Not enough players available</span>
                        ) : (
                          <span className="text-warning">⚠️ {rec.status}</span>
                        )}
                      </td>
                      <td className="p-2 md:p-3 text-center">
                        {rec.winProbability ? (
                          <span className="font-semibold text-secondary text-sm">
                            {Math.round(rec.winProbability * 100)}%
                          </span>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        
        {/* Right Column: Player Schedule Table */}
        <div className="space-y-4 border border-neutral-200 rounded-lg p-4 table-container">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold">Player Schedules</h2>
          </div>
          
          {/* Scrollable player schedules */}
          <div className="space-y-4" style={{maxHeight: '67vh', overflowY: 'auto'}}>
            {teamPlayers.map(player => {
              const playerDates = getPlayerScheduleDates(player.name);
              return (
                <div key={player.name} className="border border-neutral-200 rounded-lg p-4 bg-neutral-50 hover:bg-neutral-50 "  style={{ borderTop: '1px solid var(--neutral-200)' }}>
                  <div className="mb-3">
                    {/* Top row: Player name (left) and Share button (right) */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="font-semibold text-neutral-800 table-cell-text">
                        {formatName(player.name)}
                      </div>
                      <button
                        onClick={() => sharePlayerSchedule(player.name)}
                        className="table-cell-text-small p-2 text-neutral-700 appearance-none rounded-lg select-none outline-none bg-transparent cursor-pointer transition-all focus:outline-none focus:ring-0"
                        title={`Share ${formatName(player.name)}'s schedule`}
                        style={{ 
                          border: 'none !important',
                          outline: 'none !important',
                          boxShadow: 'none !important',
                          WebkitAppearance: 'none !important',
                          MozAppearance: 'none !important',
                          appearance: 'none !important',
                          padding: '2px 7px',
                          borderBottom: '1px solid var(--neutral-700)',
                        }}
                      >
                        Share
                      </button>
                    </div>
                    
                    {/* Second row: Games count and Handicap */}
                    <div className="flex items-center justify-between text-xs text-neutral-500">
                      <span>{playerDates.length} games</span>
                      <span>HCP: {player.handicap}</span>
                    </div>
                  </div>
                  
                  {/* Match schedule for this player */}
                  <div className="space-y-2">
                    {playerDates.map((match, idx) => (
                      <div key={idx} className="flex items-center justify-between text-neutral-600 table-cell-text-small py-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{match.date}</span>
                          {match.isDivision && (
                            <span className="text-xs bg-danger text-neutral-50 px-1 rounded">DIV</span>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-neutral-600">vs {match.opponent} &nbsp;
                          {/*{match.winProbability && (
                            <span className={`text-xs font-medium ${
                              match.winProbability > 0.6 ? 'text-green-600' : 
                              match.winProbability > 0.4 ? 'text-yellow-700' 
                                : 'text-red-600'
                            }`}>
                              {Math.round(match.winProbability * 100)}%
                            </span>
                          )}*/}
                          <span className={`text-xs ${
                            match.status === 'played' ? 'text-neutral-500' : 'text-blue-600'
                          }`}>
                            {match.status === 'played' ? '(Played)' : ''}
                          </span></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Share Success Message */}
{/*      {shareSuccessMessage && (
        <div className="fixed top-4 right-4 z-999">
          <div className="bg-green-600 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2">
            <span>✓</span>
            <span>{shareSuccessMessage}</span>
          </div>
        </div>
      )}*/}
      
      {/* Action Buttons */}
      <div className="text-center space-x-4">
        <button
          className="px-6 py-2 bg-neutral-600 text-white rounded hover:bg-neutral-700"
          onClick={() => actions.goToStep("availability-management")}
        >
          ← Back to Availability
        </button>
      </div>
    </div>
  );
};

export default SeasonLineupRecommendations;