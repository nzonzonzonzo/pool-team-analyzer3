import React, { useState, useEffect } from 'react';
import { loadStatsData } from '../../../utils/StatsDataLoader';

const UnifiedStandings = ({ currentSeasonData, allTimeData, allHistoricalMatches }) => {
  const [statsData, setStatsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCareer, setShowCareer] = useState(false);
  const [expandedTeams, setExpandedTeams] = useState(new Set());
  
  // New toggles
  const [showDivisions, setShowDivisions] = useState(false);
  const [showTeams, setShowTeams] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await loadStatsData();
      setStatsData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleTeamExpansion = (teamName) => {
    const newExpanded = new Set(expandedTeams);
    if (newExpanded.has(teamName)) {
      newExpanded.delete(teamName);
    } else {
      newExpanded.add(teamName);
    }
    setExpandedTeams(newExpanded);
  };

  if (loading) {
    return (
      <div className="container mx-auto p-4">
        <div className="text-center py-8">
          <div className="loading"><div></div><div></div></div>
          <p className="mt-4 text-neutral-600">Loading standings...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto p-4">
        <div className="text-center py-8">
          <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
            <h2 className="text-xl font-semibold mb-2 text-red-800">Error Loading Data</h2>
            <p className="text-red-600 mb-4">{error}</p>
            <button
              onClick={loadData}
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentTeams = showCareer ? statsData.teams.allTime : statsData.teams.current;
  const currentPlayers = showCareer ? statsData.individuals.allTime : statsData.individuals.current;
  const currentSeason = statsData?.meta?.currentSeason;

  // Create a lookup map for individual player data
  const playerLookup = {};
  currentPlayers.forEach(player => {
    playerLookup[player.name] = player;
  });

  // Helper function to get division from player data
  const getTeamDivision = (team) => {
    if (!team.players || team.players.length === 0) return 'Unknown';
    
    // Get divisions of all players in the team
    const playerDivisions = team.players
      .map(player => {
        const individualData = playerLookup[player.name];
        return individualData?.division || player.division;
      })
      .filter(div => div && div !== 'Unknown' && div !== null);
    
    // Return most common division
    if (playerDivisions.length === 0) return 'Unknown';
    
    const divisionCounts = {};
    playerDivisions.forEach(div => {
      divisionCounts[div] = (divisionCounts[div] || 0) + 1;
    });
    
    return Object.keys(divisionCounts).reduce((a, b) => 
      divisionCounts[a] > divisionCounts[b] ? a : b
    );
  };

  // Add division info to teams
  const teamsWithDivisions = currentTeams.map(team => ({
    ...team,
    division: getTeamDivision(team)
  }));

  // Add division info to players
  const playersWithDivisions = currentPlayers.map(player => ({
    ...player,
    division: player.division || 'Unknown'
  }));

  // Group by division if needed
  const groupByDivision = (data) => {
    const grouped = {};
    data.forEach(item => {
      const division = item.division || 'Unknown';
      if (!grouped[division]) {
        grouped[division] = [];
      }
      grouped[division].push(item);
    });

    // Sort each division by win percentage
    Object.keys(grouped).forEach(division => {
      grouped[division].sort((a, b) => b.winPercentage - a.winPercentage);
    });

    return grouped;
  };

  const renderTeamStandings = () => {
    const dataToRender = showDivisions ? groupByDivision(teamsWithDivisions) : { 'All Teams': teamsWithDivisions };
    const divisions = Object.keys(dataToRender).sort();

    return (
      <div className="space-y-8">
        {divisions.map(division => (
          <div key={division} className="bg-white rounded-lg shadow-sm border border-neutral-200 overflow-hidden">
            {showDivisions && (
              <div className="bg-neutral-50 px-6 py-4 border-b border-neutral-200">
                <h3 className="text-lg font-semibold text-neutral-900">
                  {division === 'Unknown' ? 'Unassigned Division' : 
                   division === 'All Teams' ? 'All Teams' : `Division ${division}`}
                </h3>
                <p className="text-sm text-neutral-600 mt-1">
                  {dataToRender[division].length} teams
                </p>
              </div>
            )}
            
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-neutral-50 border-b border-neutral-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                      Rank
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                      Team
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                      Players
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                      Wins
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                      Losses
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                      Win %
                    </th>
                    {showCareer && (
                      <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                        Seasons
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-neutral-200">
                  {dataToRender[division].map((team, index) => (
                    <React.Fragment key={`${team.name}-${showCareer ? 'career' : 'current'}`}>
                      {/* Team Row */}
                      <tr 
                        className="hover:bg-neutral-50 transition-colors cursor-pointer"
                        onClick={() => toggleTeamExpansion(team.name)}
                      >
                        <td className="px-4 py-3 text-sm font-medium text-neutral-900">
                          {index + 1}
                        </td>
                        <td className="px-4 py-3 text-sm font-medium text-neutral-900">
                          <div className="flex items-center space-x-2">
                            <span className="text-neutral-400">
                              {expandedTeams.has(team.name) ? '▼' : '▶'}
                            </span>
                            <span>{team.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-center text-neutral-600">
                          {team.playerCount}
                        </td>
                        <td className="px-4 py-3 text-sm text-center font-medium text-green-600">
                          {team.teamWins}
                        </td>
                        <td className="px-4 py-3 text-sm text-center font-medium text-red-600">
                          {team.teamLosses}
                        </td>
                        <td className="px-4 py-3 text-sm text-center font-semibold text-neutral-900">
                          {team.winPercentage.toFixed(1)}%
                        </td>
                        {showCareer && (
                          <td className="px-4 py-3 text-sm text-center text-neutral-600">
                            {team.seasonsActive || 1}
                          </td>
                        )}
                      </tr>
                      
                      {/* Expanded Player Rows */}
                      {expandedTeams.has(team.name) && (
                        <tr className="bg-neutral-25">
                          <td colSpan={showCareer ? 7 : 6} className="px-4 py-0">
                            <div className="py-4">
                              <h4 className="text-sm font-medium text-neutral-700 mb-3">
                                {team.name} Players
                              </h4>
                              <div className="bg-white rounded border border-neutral-100 overflow-hidden">
                                <table className="w-full text-xs">
                                  <thead className="bg-neutral-25 border-b border-neutral-100">
                                    <tr>
                                      <th className="px-3 py-2 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                                        Player
                                      </th>
                                      <th className="px-3 py-2 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                                        HCP
                                      </th>
                                      <th className="px-3 py-2 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                                        Games W
                                      </th>
                                      <th className="px-3 py-2 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                                        Games L
                                      </th>
                                      <th className="px-3 py-2 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                                        Matches W
                                      </th>
                                      <th className="px-3 py-2 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                                        Matches L
                                      </th>
                                      <th className="px-3 py-2 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                                        Win %
                                      </th>
                                      {showCareer && (
                                        <th className="px-3 py-2 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                                          Seasons
                                        </th>
                                      )}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-neutral-50">
                                    {team.players.map((player) => {
                                      // Get the individual standings data for this player
                                      const individualData = playerLookup[player.name] || player;
                                      
                                      return (
                                        <tr key={player.name} className="hover:bg-neutral-25">
                                          <td className="px-3 py-2 text-sm text-neutral-900">
                                          <span>{player.name}</span>
                                          </td>
                                          <td className="px-3 py-2 text-center text-sm font-medium text-neutral-900">
                                            {individualData.handicap || player.handicap || '-'}
                                          </td>
                                          <td className="px-3 py-2 text-center text-sm font-medium text-green-600">
                                            {individualData.gamesWon}
                                          </td>
                                          <td className="px-3 py-2 text-center text-sm font-medium text-red-600">
                                            {individualData.gamesLost}
                                          </td>
                                          <td className="px-3 py-2 text-center text-sm font-medium text-blue-600">
                                            {individualData.matchesWon}
                                          </td>
                                          <td className="px-3 py-2 text-center text-sm font-medium text-orange-600">
                                            {individualData.matchesLost}
                                          </td>
                                          <td className="px-3 py-2 text-center text-sm font-semibold text-neutral-900">
                                            <div className="block">
                                              <div>{individualData.winPercentage.toFixed(1)}%</div>
                                                {individualData.forfeitMatches > 0 && individualData.originalWinPercentage && 
                                                Math.abs(individualData.originalWinPercentage - individualData.winPercentage) > 0.1 && (
                                                <div className="text-xs text-neutral-500 mt-1">
                                                  ({individualData.originalWinPercentage.toFixed(1)}% incl. forfeits)
                                                </div>
                                              )}
                                            </div>
                                          </td>
                                                
                                          {showCareer && (
                                            <td className="px-3 py-2 text-center text-sm text-neutral-600">
                                              {individualData.seasonsPlayed || player.seasonsWithTeam || 1}
                                            </td>
                                          )}
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderIndividualStandings = () => {
    const dataToRender = showDivisions ? groupByDivision(playersWithDivisions) : { 'All Players': playersWithDivisions };
    const divisions = Object.keys(dataToRender).sort();

    return (
      <div className="space-y-8">
        {divisions.map(division => (
          <div key={division} className="bg-white border border-neutral-200 rounded-lg shadow-sm overflow-hidden">
            {showDivisions && (
              <div className="bg-neutral-50 px-6 py-4 border-b border-neutral-200">
                <h3 className="text-lg font-semibold text-neutral-900">
                  {division === 'Unknown' ? 'Unassigned Division' : 
                   division === 'All Players' ? 'All Players' : `Division ${division}`}
                </h3>
                <p className="text-sm text-neutral-600 mt-1">
                  {dataToRender[division].length} players
                </p>
              </div>
            )}
            
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-neutral-50 border-b border-neutral-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">Rank</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">Player</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">Team</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">HCP</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">Games W</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">Games L</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">Matches W</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">Matches L</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">Win %</th>
                    {showCareer && (
                      <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">Seasons</th>
                    )}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-neutral-200">
                  {dataToRender[division].map((player, index) => (
                    <tr key={player.name} className="hover:bg-neutral-50 transition-colors">
                      <td className="px-4 py-3 text-sm font-medium text-neutral-900">
                        {index + 1}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-neutral-900">
                        <div className="flex items-center space-x-2">
                          <span>{player.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-center text-neutral-600">
                        {player.team}
                      </td>
                      <td className="px-4 py-3 text-sm text-center font-medium text-neutral-900">
                        {player.handicap || '-'}
                      </td>
                      <td className="px-4 py-3 text-sm text-center font-medium text-green-600">
                        {player.gamesWon}
                      </td>
                      <td className="px-4 py-3 text-sm text-center font-medium text-red-600">
                        {player.gamesLost}
                      </td>
                      <td className="px-4 py-3 text-sm text-center font-medium text-blue-600">
                        {player.matchesWon}
                      </td>
                      <td className="px-4 py-3 text-sm text-center font-medium text-orange-600">
                        {player.matchesLost}
                      </td>
                      <td className="px-4 py-3 text-sm text-center font-semibold text-neutral-900">
                        <div className="items-center">
                          <div>{player.winPercentage.toFixed(1)}%</div>
                          {player.forfeitMatches > 0 && player.originalWinPercentage && 
                           Math.abs(player.originalWinPercentage - player.winPercentage) > 0.1 && (
                            <div className="text-xs text-neutral-500 mt-1">
                              ({player.originalWinPercentage.toFixed(1)}% incl. forfeits)
                            </div>
                          )}
                        </div>
                      </td>
                      {showCareer && (
                        <td className="px-4 py-3 text-sm text-center text-neutral-600">
                          {player.seasonsPlayed}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="app-title">{showTeams ? 'Team Standings' : 'Individual Standings'}</h1>
      
      {/* Filters */}
      <div className="mb-6 flex flex-wrap gap-4 items-center justify-center">
        {/* Divisions Toggle */}
        <div className="flex items-center space-x-2">
          <label className="text-sm font-medium text-neutral-700">Divisions:</label>
          <button
            onClick={() => setShowDivisions(!showDivisions)}
            className={`px-4 py-2 text-xs rounded-md transition-colors ${
              showDivisions 
                ? 'bg-blue-600 text-white' 
                : 'bg-neutral-200 text-neutral-700 hover:bg-neutral-300'
            }`}
          >
            {showDivisions ? 'On' : 'Off'}
          </button>
        </div>

        {/* Teams Toggle */}
        <div className="flex items-center space-x-2">
          <label className="text-sm font-medium text-neutral-700">Teams:</label>
          <button
            onClick={() => setShowTeams(!showTeams)}
            className={`px-4 py-2 text-xs rounded-md transition-colors ${
              showTeams 
                ? 'bg-blue-600 text-white' 
                : 'bg-neutral-200 text-neutral-700 hover:bg-neutral-300'
            }`}
          >
            {showTeams ? 'On' : 'Off'}
          </button>
        </div>

        {/* Season/Career Toggle */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowCareer(!showCareer)}
            className="p-4 text-xs text-center flex justify-between items-center transition-colors appearance-none select-none outline-none border-none bg-transparent cursor-pointer transition-all focus:outline-none focus:border-none focus:ring-0 bg-neutral-700 text-neutral-700 hover:bg-neutral-500"
            style={{ 
              border: 'none',
              outline: 'none',
              boxShadow: 'none',
              WebkitAppearance: 'none',
              MozAppearance: 'none',
              appearance: 'none'
            }}
          >
            {showCareer ? 'Show Season' : 'Show Career'}
          </button>
        </div>
      </div>

      {/* Season Info */}
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-2">
          {showCareer 
            ? `All-Time ${showTeams ? 'Team' : 'Individual'} Statistics` 
            : `${currentSeason?.name} ${currentSeason?.year} Season`
          }
        </h2>
        <div className="text-sm text-neutral-600">
          {showCareer 
            ? `${showTeams ? currentTeams.length : currentPlayers.length} ${showTeams ? 'teams' : 'players'} across multiple seasons`
            : `${showTeams ? currentTeams.length : currentPlayers.length} ${showTeams ? 'teams' : 'players'} • ${currentSeason?.matchCount || 0} matches played`
          }
        </div>
      </div>

      {/* Content */}
      {showTeams ? renderTeamStandings() : renderIndividualStandings()}

      {/* Summary Stats */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
        {showTeams ? (
          <>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">
                {currentTeams.reduce((sum, t) => sum + t.gamesWon, 0).toLocaleString()}
              </div>
              <div className="text-sm text-blue-800 font-medium">Total Games Won</div>
            </div>
            
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-green-600">
                {currentTeams.reduce((sum, t) => sum + t.teamWins, 0).toLocaleString()}
              </div>
              <div className="text-sm text-green-800 font-medium">Total Team Wins</div>
            </div>
            
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-purple-600">
                {currentTeams.length}
              </div>
              <div className="text-sm text-purple-800 font-medium">
                {showCareer ? 'Teams All-Time' : 'Active Teams'}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">
                {currentPlayers.reduce((sum, p) => sum + p.gamesWon, 0).toLocaleString()}
              </div>
              <div className="text-sm text-blue-800 font-medium">Total Games Won</div>
            </div>
            
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-green-600">
                {currentPlayers.reduce((sum, p) => sum + p.matchesWon, 0).toLocaleString()}
              </div>
              <div className="text-sm text-green-800 font-medium">Total Matches Won</div>
            </div>
            
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-purple-600">
                {currentPlayers.length}
              </div>
              <div className="text-sm text-purple-800 font-medium">
                {showCareer ? 'Career Players' : 'Active Players'}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default UnifiedStandings;