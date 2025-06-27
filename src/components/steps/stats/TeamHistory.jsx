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
      <div>
        <div className="mx-auto schedule-table table-container" style={{ maxWidth: '50rem', backgroundColor: 'var(--card-bg)' }}>
          <div className="text-right" style={{justifyItems:'right'}}>
             <div className="flex items-center gap-3 text-right">
            <span className="text-sm text-neutral-600"><div className="table-desktop-only"> Current Season &nbsp;&nbsp;</div><div className="table-mobile-only">Season/Career</div></span>
            <AvailabilityToggle
              isAvailable={showAllTime} 
              onChange={() => setShowAllTime(!showAllTime)}
            />
            <span className="text-sm text-neutral-600 table-desktop-only">&nbsp;&nbsp;&nbsp;All Time</span>
          </div>
          </div>
        </div>
      </div>

      {selectedTeam && teamHistory.length > 0 && (
        <div className="-mx-8 md:mx-0" style={{paddingBottom:'20px', maxHeight: '65vh', overflowY: 'auto', contain: 'layout'}}>
         {/* <h3 className="text-center">{selectedTeam}</h3>*/}
          <div>
            {groupMatchesByDate(teamHistory).map(({ date, opponent, matches }) => (
              <div key={`${date}-${opponent}`} className="border-neutral-200 overflow-hidden shadow" style={{paddingTop:'15px'}}>
                <div className="bg-neutral-100">
                  <div className="text-neutral-800">
                    {formatDateWithYear(date)} 
                  </div>
                  <div className="font-semibold text-neutral-800 text-left md:text-right">
                    {opponent}
                  </div>
                </div>
                
                <div className="overflow-x-auto table-container schedule-table" style={{contain: 'layout'}}>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr>
                        <th className="text-left md" style={{width:'50%'}}>Lineup</th>
                        <th className="text-right " style={{width:'30%'}}>Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matches.map((match, index) => (
                        <tr 
                          key={index} 
                          className={match.won ? 'bg-green-50' : 'bg-red-50'}
                        >
                          <td className="font-medium table-cell-text-small">
                            {formatName(match.player)} ({match.playerHCP}) vs. {formatName(match.opponentPlayer)} ({match.opponentHCP})
                          </td>
                          <td className="text-right font-semibold table-cell-text-small">
                            {match.playerScore} - {match.opponentScore}
                          </td>
                        </tr>
                      ))}
                      {/* Totals Row */}
                      <tr className="bg-neutral-100 border-t-2 border-neutral-300">
                        <td className="text-neutral-700 font-medium table-cell-text">
                          TOTAL
                        </td>
                        <td className="text-right text-neutral-900 font-medium table-cell-text">
                          {calculateTotals(matches).totalPlayerGames} - {calculateTotals(matches).totalOpponentGames}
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