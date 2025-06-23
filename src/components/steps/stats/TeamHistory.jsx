import React, { useState, useEffect } from 'react';
import { formatName } from '../../../utils/formatters';
import AvailabilityToggle from '../../shared/AvailabilityToggle';

const TeamHistory = ({ currentSeasonData, allTimeData, preSelectedTeam, showAllTime, setShowAllTime }) => {
  const [selectedTeam, setSelectedTeam] = useState(preSelectedTeam || '');
  const [teamHistory, setTeamHistory] = useState([]);
  const [allHistoricalMatches, setAllHistoricalMatches] = useState([]);

  // Load all historical match data when component mounts
  useEffect(() => {
    const loadAllHistoricalMatches = async () => {
      try {
        const basePath = process.env.PUBLIC_URL || '';
        const allMatches = [];
        
        // List of known historical season files to try
        const seasonFiles = [
          'all_matches_spring_2024.json',
          'all_matches_summer_2024.json', 
          'all_matches_fall_2024.json',
          'all_matches_spring_2025.json',
          'all_matches_summer_2025.json'
        ];
        
        // Try to load each season file
        for (const seasonFile of seasonFiles) {
          try {
            const response = await fetch(`${basePath}/data/${seasonFile}`);
            if (response.ok) {
              const matches = await response.json();
              console.log(`Loaded ${matches.length} matches from ${seasonFile}`);
              allMatches.push(...matches);
            }
          } catch (error) {
            console.log(`Could not load ${seasonFile}:`, error);
          }
        }
        
        // Also try archive directories
        const archiveSeasons = [
          'spring_2024',
          'summer_2024',
          'fall_2024',
          'spring_2025'
        ];
        
        for (const archiveSeason of archiveSeasons) {
          try {
            const response = await fetch(`${basePath}/data/archives/${archiveSeason}/all_matches_FINAL.json`);
            if (response.ok) {
              const matches = await response.json();
              console.log(`Loaded ${matches.length} matches from archive ${archiveSeason}`);
              allMatches.push(...matches);
            }
          } catch (error) {
            console.log(`Could not load archive ${archiveSeason}:`, error);
          }
        }
        
        // Include current season matches
        if (currentSeasonData?.matches) {
          allMatches.push(...currentSeasonData.matches);
        }
        
        console.log(`Total historical matches loaded: ${allMatches.length}`);
        setAllHistoricalMatches(allMatches);
        
      } catch (error) {
        console.error('Error loading historical match data:', error);
      }
    };

    loadAllHistoricalMatches();
  }, [currentSeasonData?.matches]);

  // Update selectedTeam when preSelectedTeam changes
  useEffect(() => {
    if (preSelectedTeam && preSelectedTeam !== selectedTeam) {
      setSelectedTeam(preSelectedTeam);
    }
  }, [preSelectedTeam, selectedTeam]);

  useEffect(() => {
    const loadTeamHistory = (teamName) => {
      const matchData = showAllTime ? allHistoricalMatches : (currentSeasonData?.matches || []);
      
      if (!matchData || matchData.length === 0) return;
      
      // Use a Set to track unique matches and avoid duplicates
      const seenMatches = new Set();
      const uniqueMatches = [];
      
      matchData
        .filter(match => match.homeTeam === teamName || match.awayTeam === teamName)
        .forEach(match => {
          // Create a normalized unique identifier that's the same regardless of home/away order
          const players = [match.homePlayer, match.awayPlayer].sort();
          const teams = [match.homeTeam, match.awayTeam].sort();
          const scores = [match.homeScore, match.awayScore].sort();
          const matchId = `${match.date}-${players.join('-')}-${teams.join('-')}-${scores.join('-')}`;
          
          // Skip if we've already processed this match
          if (seenMatches.has(matchId)) {
            return;
          }
          seenMatches.add(matchId);
          
          const isHome = match.homeTeam === teamName;
          const opponent = isHome ? match.awayTeam : match.homeTeam;
          const playerName = isHome ? match.homePlayer : match.awayPlayer;
          const opponentName = isHome ? match.awayPlayer : match.homePlayer;
          const won = match.winnerTeam === teamName;
          
          uniqueMatches.push({
            date: match.date,
            opponent,
            player: playerName,
            playerHCP: isHome ? match.homeHCP : match.awayHCP,
            playerScore: isHome ? match.homeScore : match.awayScore,
            opponentPlayer: opponentName,
            opponentHCP: isHome ? match.awayHCP : match.homeHCP,
            opponentScore: isHome ? match.awayScore : match.homeScore,
            won,
            forfeit: match.forfeit || false
          });
        });
      
      // Sort by date (most recent first)
      const sortedMatches = uniqueMatches.sort((a, b) => new Date(b.date) - new Date(a.date));
      setTeamHistory(sortedMatches);
    };

    if (selectedTeam) {
      loadTeamHistory(selectedTeam);
    }
  }, [selectedTeam, currentSeasonData, showAllTime, allHistoricalMatches]);

  const formatDateWithYear = (dateString) => {
    // Handle different date formats that might exist in the data
    try {
      // If the date already includes a year, return as is
      if (dateString.includes('2024') || dateString.includes('2025') || dateString.includes('2026')) {
        return dateString;
      }
      
      // Otherwise, assume current year or try to determine from context
      // For now, we'll append the current year, but this could be enhanced
      // to use the season data to determine the correct year
      const currentYear = new Date().getFullYear();
      return `${dateString}, ${currentYear}`;
    } catch (error) {
      return dateString; // Return original if formatting fails
    }
  };

  const groupMatchesByDate = (matches) => {
    const grouped = {};
    
    matches.forEach(match => {
      const key = `${match.date}-${match.opponent}`;
      if (!grouped[key]) {
        grouped[key] = {
          date: match.date,
          opponent: match.opponent,
          matches: []
        };
      }
      grouped[key].matches.push(match);
    });
    
    // Convert to array, limit matches per date, and sort by date (most recent first)
    return Object.values(grouped).map(group => ({
      ...group,
      matches: group.matches.slice(0, 4) // Limit to 4 matches per date
    })).sort((a, b) => new Date(b.date) - new Date(a.date));
  };

  const calculateTotals = (matches) => {
    const totalPlayerGames = matches.reduce((sum, match) => sum + (match.playerScore || 0), 0);
    const totalOpponentGames = matches.reduce((sum, match) => sum + (match.opponentScore || 0), 0);
    return { totalPlayerGames, totalOpponentGames };
  };

  return (
    <div className="transition-all duration-300">
      <div className="mb-6">
        <div className="p-6 border rounded-lg mb-6 mx-auto" style={{ maxWidth: '50rem', backgroundColor: 'var(--card-bg)' }}>
          <div className="text-right" style={{justifyItems:'right'}}>
             <div className="flex items-center gap-3 text-right">
            <span className="text-sm text-neutral-600">Current Season &nbsp;&nbsp;</span>
            <AvailabilityToggle
              isAvailable={showAllTime} 
              onChange={() => setShowAllTime(!showAllTime)}
            />
            <span className="text-sm text-neutral-600">&nbsp;&nbsp;&nbsp;All Time</span>
          </div>
          </div>
        </div>
      </div>

      {selectedTeam && teamHistory.length > 0 && (
        <div className="-mx-8 md:mx-0" style={{paddingBottom:'30px', maxHeight: '60vh', overflowY: 'auto', contain: 'layout'}}>
         {/* <h3 className="text-center">{selectedTeam}</h3>*/}
          <div className="space-y-6">
            {groupMatchesByDate(teamHistory).map(({ date, opponent, matches }) => (
              <div key={`${date}-${opponent}`} className="rounded-lg border border-neutral-200 overflow-hidden shadow">
                <div className="bg-neutral-100 px-4 py-3 border-b border-neutral-200 flex justify-between">
                  <span className="font-semibold text-neutral-800">
                    {opponent}
                  </span>
                  <span className="font-semibold text-neutral-800">
                    {formatDateWithYear(date)}
                  </span>
                </div>
                
                <div className="overflow-x-auto table-container schedule-table" style={{contain: 'layout'}}>
  <table className="w-full border-collapse">
    <thead>
      <tr>
        <th className="text-left table-cell-padding">Player</th>
        <th className="text-center table-cell-padding table-desktop-only">HCP</th>
        <th className="text-center table-cell-padding">Games</th>
        <th className="text-left table-cell-padding">Opponent</th>
        <th className="text-center table-cell-padding table-desktop-only">HCP</th>
        <th className="text-center table-cell-padding">Games</th>
      </tr>
    </thead>
    <tbody>
      {matches.map((match, index) => (
        <tr 
          key={index} 
          className={match.won ? 'bg-green-50' : 'bg-red-50'}
        >
          <td className="font-medium table-cell-text-small">
            <div className="table-desktop-only"> {formatName(match.player)} </div>
            <div className="table-mobile-only"> {formatName(match.player)} ({match.playerHCP}) </div>
          </td>
          <td className="text-center table-cell-text-small table-desktop-only">{match.playerHCP}</td>
          <td className="text-center font-semibold table-cell-text-small">
            {match.playerScore}
          </td>
          <td className="font-medium table-cell-text-small">
            <div className="table-desktop-only"> {formatName(match.opponentPlayer)}</div>
            <div className="table-mobile-only"> {formatName(match.opponentPlayer)} ({match.opponentHCP})</div>
          </td>
          <td className="text-center table-cell-text-small table-desktop-only">{match.opponentHCP}</td>
          <td className="text-center font-semibold table-cell-text-small">
            {match.opponentScore}
          </td>
        </tr>
      ))}
      {/* Totals Row */}
      <tr className="bg-neutral-100 border-t-2 border-neutral-300">
        <td className="text-neutral-700 font-semibold table-cell-text">
          TOTAL
        </td>
        <td className="text-center table-desktop-only">
          {/* Empty cell for opponent HCP column */}
        </td>
        <td className="text-center text-neutral-900  font-semibold table-cell-text">
          {calculateTotals(matches).totalPlayerGames}
        </td>
        <td className="text-neutral-700 font-semibold table-cell-text">
          TOTAL
        </td>
        <td className="text-center table-desktop-only">
          {/* Empty cell for opponent HCP column */}
        </td>
        <td className="text-center text-neutral-900 font-semibold table-cell-text">
          {calculateTotals(matches).totalOpponentGames}
        </td>
      </tr>
    </tbody>
  </table>
</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedTeam && teamHistory.length === 0 && (
        <div className="text-center py-8 text-neutral-500">
          No match history found for {selectedTeam}
        </div>
      )}

      {!selectedTeam && (
        <div className="text-center py-8 text-neutral-500">
          Select a team to view their match history
        </div>
      )}
    </div>
  );
};

export default TeamHistory;