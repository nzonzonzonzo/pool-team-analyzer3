import React, { useState } from 'react';
import { formatName } from '../../../utils/formatters';

const IndividualStandings = ({ currentSeasonData, allTimeData }) => {
  const [showAllTime, setShowAllTime] = useState(false);

  const getDisplayData = () => {
    if (showAllTime && allTimeData) {
      return allTimeData;
    }
    return currentSeasonData;
  };

  const data = getDisplayData();
  if (!data) return <div>Loading...</div>;

  return (
    <div className="transition-all duration-300">
      <div className="flex justify-between items-center mb-4">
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
      </div>

      <div className="overflow-x-auto">
        <table className="border border-neutral-200 rounded-lg shadow">
          <thead>
            <tr>
              <th className="text-left">Rank</th>
              <th className="text-left">Player</th>
              <th className="text-left">Team</th>
              <th className="text-center">Games Won</th>
              <th className="text-center">Games Lost</th>
              <th className="text-center">Match Wins</th>
              <th className="text-center">Match Losses</th>
              <th className="text-center">Win %</th>

            </tr>
          </thead>
          <tbody>
            {data.individuals.map((player, index) => (
              <tr key={`${player.name}-${player.team}`}>
                <td className="font-medium">{index + 1}</td>
                <td className="font-medium">{formatName(player.name)}</td>
                <td className="text-neutral-600">{player.team}</td>
                <td className="text-center">{player.gamesWon || '-'}</td>
                <td className="text-center">{player.gamesLost || '-'}</td>
                <td className="text-center">{player.wins}</td>
                <td className="text-center">{player.losses}</td>
                <td className="text-center font-medium">
                  {player.winPercentage.toFixed(1)}%
                </td>

              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default IndividualStandings;