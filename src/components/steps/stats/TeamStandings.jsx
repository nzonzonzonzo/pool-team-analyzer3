import React, { useState } from 'react';
import { formatName } from '../../../utils/formatters';

const TeamStandings = ({ currentSeasonData, allTimeData, allHistoricalMatches = [] }) => {
  const [showAllTime, setShowAllTime] = useState(false);
  const [showDivisions, setShowDivisions] = useState(false);
  const [expandedTeam, setExpandedTeam] = useState(null);

  const getDisplayData = () => {
    if (showAllTime && allTimeData) {
      return allTimeData;
    }
    return currentSeasonData;
  };

  const organizeByDivisions = (teams) => {
    const divisions = {};
    
    teams.forEach(team => {
      const division = team.division || 'Unknown Division';
      if (!divisions[division]) {
        divisions[division] = [];
      }
      divisions[division].push(team);
    });

    // Sort teams within each division
    Object.keys(divisions).forEach(division => {
      divisions[division].sort((a, b) => b.winPercentage - a.winPercentage);
    });

    return divisions;
  };

  const data = getDisplayData();
  if (!data) return <div>Loading...</div>;

  const organizedTeams = showDivisions 
    ? organizeByDivisions(data.teams)
    : { 'All Teams': data.teams };

  return (
    <div className="transition-all duration-300">
      <div className="flex justify-between items-center mb-4">
        <div className="flex gap-4">
          <button
            onClick={() => setShowAllTime(!showAllTime)}
            className={`px-3 py-1 text-sm rounded border transition-colors ${
              showAllTime
                ? 'bg-primary text-white border-primary'
                : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
            }`}
            disabled={!allTimeData}
          >
            {showAllTime ? 'All Time' : 'This Season'}
          </button>
          
          <button
            onClick={() => setShowDivisions(!showDivisions)}
            className={`px-3 py-1 text-sm rounded border transition-colors ${
              showDivisions
                ? 'bg-secondary text-white border-secondary'
                : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
            }`}
          >
            {showDivisions ? 'By Division' : 'All League'}
          </button>
        </div>
      </div>

      {Object.entries(organizedTeams).map(([divisionName, teams]) => (
        <div key={divisionName} className="mb-6">
          {showDivisions && (
            <h3 className="text-lg font-semibold mb-3 text-neutral-800">
              {divisionName}
            </h3>
          )}
          
          <div className="overflow-x-auto">
            <table className="border border-neutral-200 rounded-lg shadow">
              <thead>
                <tr>
                  <th className="text-left">Rank</th>
                  <th className="text-left">Team</th>
                  <th className="text-center">Matches Won</th>
                  <th className="text-center">Matches Lost</th>
                  <th className="text-center">Win %</th>
                  <th className="text-center">Games Won</th>
                  <th className="text-center">Games Lost</th>
                </tr>
              </thead>
              <tbody>
                {teams.map((team, index) => (
                  <React.Fragment key={team.name}>
                    <tr 
                      className="cursor-pointer"
                      onClick={() => setExpandedTeam(expandedTeam === team.name ? null : team.name)}
                    >
                      <td className="font-medium">{index + 1}</td>
                      <td className="font-medium text-primary">
                        {team.name}
                        <span className="ml-2 text-neutral-400">
                          {expandedTeam === team.name ? '▼' : '▶'}
                        </span>
                      </td>
                      <td className="text-center">{team.totalWins}</td>
                      <td className="text-center">{team.totalLosses}</td>
                      <td className="text-center font-medium">
                        {team.winPercentage.toFixed(1)}%
                      </td>
                      <td className="text-center">{team.totalGamesWon || '-'}</td>
                      <td className="text-center">{team.totalGamesLost || '-'}</td>
                    </tr>
                    
                    {expandedTeam === team.name && (
                      <tr>
                        <td colSpan="7" className="bg-neutral-50">
                          <div className="p-4">
                            <h4 className="font-medium mb-2 text-neutral-700">Team Players:</h4>
                            <div className="overflow-x-auto">
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="text-neutral-600">
                                    <th className="text-left py-1">Player</th>
                                    <th className="text-center py-1">Wins</th>
                                    <th className="text-center py-1">Losses</th>
                                    <th className="text-center py-1">Win %</th>
                                    <th className="text-center py-1">HCP</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {team.players.map(player => (
                                    <tr key={player.name} className="border-t border-neutral-200">
                                      <td className="py-1">{formatName(player.name)}</td>
                                      <td className="text-center py-1">{player.wins}</td>
                                      <td className="text-center py-1">{player.losses}</td>
                                      <td className="text-center py-1">
                                        {player.winPercentage.toFixed(1)}%
                                      </td>
                                      <td className="text-center py-1">{player.handicap || '-'}</td>
                                    </tr>
                                  ))}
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

export default TeamStandings;