import React, { useState, useEffect } from 'react';
import { loadStatsData } from '../../../utils/StatsDataLoader';

const IndividualStandings = () => {
  const [statsData, setStatsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCareer, setShowCareer] = useState(false);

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

  const currentPlayers = showCareer ? statsData.individuals.allTime : statsData.individuals.current;
  const currentSeason = statsData?.meta?.currentSeason;

  return (
    <div className="container mx-auto p-4">
      <h1 className="app-title">Individual Standings</h1>
      
      {/* Season Toggle */}
      <div className="flex justify-center mb-8">
        <div className="bg-neutral-100 rounded-lg p-1 inline-flex">
          <button
            onClick={() => setShowCareer(false)}
            className={`px-6 py-2 rounded-md font-medium transition-all ${
              !showCareer
                ? 'bg-white shadow-sm text-neutral-900'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            This Season
          </button>
          <button
            onClick={() => setShowCareer(true)}
            className={`px-6 py-2 rounded-md font-medium transition-all ${
              showCareer
                ? 'bg-white shadow-sm text-neutral-900'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Career
          </button>
        </div>
      </div>

      {/* Season Info */}
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-2">
          {showCareer ? 'Career Statistics' : `${currentSeason?.name} ${currentSeason?.year} Season`}
        </h2>
        <div className="text-sm text-neutral-600">
          {showCareer 
            ? `${currentPlayers.length} players across multiple seasons`
            : `${currentPlayers.length} players • ${currentSeason?.matchCount || 0} matches played`
          }
        </div>
      </div>

      {/* Standings Table */}
      <div className="bg-white rounded-lg shadow-sm border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-50 border-b border-neutral-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                  Rank
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                  Player
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                  Team
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                  HCP
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                  Games Won
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                  Games Lost
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                  Matches Won
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase tracking-wider">
                  Matches Lost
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
              {currentPlayers.map((player, index) => (
                <tr 
                  key={`${player.name}-${showCareer ? 'career' : 'current'}`}
                  className="hover:bg-neutral-50 transition-colors"
                >
                  <td className="px-4 py-3 text-sm font-medium text-neutral-900">
                    {index + 1}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-neutral-900">
                    <div className="flex items-center space-x-2">
                      <span>{player.name}</span>
                      {player.forfeitMatches > 0 && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800 border border-orange-200">
                          {player.forfeitMatches} Match{player.forfeitMatches > 1 ? 'es' : ''} Forfeited
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-neutral-600">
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
                    <div className="flex flex-col items-center">
                      <span>{player.winPercentage.toFixed(1)}%</span>
                      {player.forfeitMatches > 0 && (
                        <span className="text-xs text-neutral-500 mt-1">
                          ({player.originalWinPercentage?.toFixed(1)}% incl. forfeits)
                        </span>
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

      {/* Summary Stats */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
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
      </div>
    </div>
  );
};

export default IndividualStandings;