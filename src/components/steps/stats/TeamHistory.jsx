import React, { useState, useEffect } from 'react';
import { formatName } from '../../../utils/formatters';
import AvailabilityToggle from '../../shared/AvailabilityToggle';

const TeamHistory = ({ currentSeasonData, allTimeData, preSelectedTeam, showAllTime, setShowAllTime }) => {
  const [selectedTeam, setSelectedTeam] = useState(preSelectedTeam || '');
  const [teamHistory, setTeamHistory] = useState([]);
  const [allHistoricalMatches, setAllHistoricalMatches] = useState([]);
  
  // Add these for upcoming matches
  const [scheduleData, setScheduleData] = useState(null);
  const [matchResults, setMatchResults] = useState([]);

  // Helper functions for upcoming matches
  const parseScheduleDate = (dateString) => {
    try {
      const cleaned = dateString.replace(/^\w+,\s*/, '').replace(/(\d+)(st|nd|rd|th)/, '$1');
      const year = new Date().getFullYear();
      const fullDate = `${cleaned}, ${year}`;
      const date = new Date(fullDate);
      return isNaN(date.getTime()) ? null : date;
    } catch (e) {
      return null;
    }
  };

  const formatMatchDate = (dateString) => {
    try {
      const cleaned = dateString.replace(/^\w+,\s*/, '').replace(/(\d+)(st|nd|rd|th)/, '$1');
      const year = new Date().getFullYear();
      const fullDate = `${cleaned}, ${year}`;
      const date = new Date(fullDate);
      
      if (isNaN(date.getTime())) {
        return dateString;
      }
      
      return date.toLocaleDateString('en-US', { 
        weekday: 'short', 
        month: 'short', 
        day: 'numeric' 
      });
    } catch (e) {
      return dateString;
    }
  };

  const parseMatchResultDate = (dateString) => {
    try {
      const cleaned = dateString.replace(/(\d+)(st|nd|rd|th)/, '$1');
      const currentYear = new Date().getFullYear();
      const fullDate = `${cleaned}, ${currentYear}`;
      const date = new Date(fullDate);
      return isNaN(date.getTime()) ? null : date;
    } catch (e) {
      return null;
    }
  };

  // Load schedule and match data for upcoming matches
  useEffect(() => {
    const loadScheduleData = async () => {
      try {
        console.log('TeamHistory: Attempting to load schedule data...');
        const response = await fetch('/data/season_schedule_latest.json');
        console.log('TeamHistory: Schedule response status:', response.status);
        if (response.ok) {
          const data = await response.json();
          console.log('TeamHistory: Schedule data loaded:', data);
          setScheduleData(data);
        } else {
          console.log('TeamHistory: Schedule response not ok:', response.status, response.statusText);
        }
      } catch (error) {
        console.error('TeamHistory: Error loading schedule data:', error);
      }
    };

    loadScheduleData();
  }, []);

  useEffect(() => {
    const loadMatchResults = async () => {
      try {
        console.log('TeamHistory: Attempting to load match results...');
        const response = await fetch('/data/all_matches_latest.json');
        console.log('TeamHistory: Match results response status:', response.status);
        if (response.ok) {
          const matches = await response.json();
          console.log('TeamHistory: Match results loaded:', matches.length, 'matches');
          setMatchResults(matches);
        } else {
          console.log('TeamHistory: Match results response not ok:', response.status, response.statusText);
        }
      } catch (error) {
        console.error('TeamHistory: Error loading match results:', error);
        setMatchResults([]);
      }
    };

    loadMatchResults();
  }, []);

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

  // Upcoming matches functions
  const isMatchPlayed = (match, teamName, matchResults) => {
    if (!matchResults || matchResults.length === 0) return false;
    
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
    
    if (teamMatches.length === 0) return false;
    
    const scheduleDate = parseScheduleDate(match.date);
    if (!scheduleDate) return false;
    
    return teamMatches.some(result => {
      const resultDate = parseMatchResultDate(result.date);
      if (!resultDate) return false;
      
      const scheduleMonth = scheduleDate.getMonth();
      const scheduleDay = scheduleDate.getDate();
      const resultMonth = resultDate.getMonth();
      const resultDay = resultDate.getDate();
      
      return scheduleMonth === resultMonth && scheduleDay === resultDay;
    });
  };

  const getUpcomingMatches = () => {
    if (!scheduleData || !scheduleData.team_schedules || !selectedTeam) {
      console.log('TeamHistory: No schedule data, team_schedules, or selectedTeam available');
      return [];
    }
    
    const today = new Date();
    const upcomingMatches = [];

    console.log('TeamHistory: Looking for upcoming matches for team:', selectedTeam);

    // Only get matches for the selected team
    const teamSchedule = scheduleData.team_schedules[selectedTeam];
    if (!teamSchedule || !teamSchedule.schedule) {
      console.log('TeamHistory: No schedule found for team:', selectedTeam);
      return [];
    }

    teamSchedule.schedule.forEach(match => {
      // Skip bye weeks
      if (match.is_bye) return;
      
      const matchDate = parseScheduleDate(match.date);
      if (matchDate && matchDate >= today) {
        // Check if match has been played
        const isPlayed = isMatchPlayed(match, selectedTeam, matchResults);
        if (!isPlayed) {
          upcomingMatches.push({
            ...match,
            team: selectedTeam,
            matchDate
          });
        }
      }
    });

    console.log('TeamHistory: Found', upcomingMatches.length, 'upcoming matches for', selectedTeam);

    // Sort by date and return all upcoming matches for this team
    return upcomingMatches
      .sort((a, b) => a.matchDate.getTime() - b.matchDate.getTime());
  };

  const upcomingMatches = getUpcomingMatches();

  // Debug logging - remove this once we figure out the issue
  console.log('TeamHistory Debug:', {
    showAllTime,
    upcomingMatches: upcomingMatches.length,
    scheduleData: !!scheduleData,
    matchResults: matchResults.length,
    upcomingMatchesPreview: upcomingMatches.slice(0, 3)
  });

  return (
    <div className="transition-all duration-300">
      <div>
        <div className="mx-auto schedule-table table-container" style={{ maxWidth: '50rem', backgroundColor: 'var(--bg-color)' }}>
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
        <div className="-mx-4 md:mx-0" style={{paddingBottom:'20px', overflowY: 'auto', contain: 'layout'}}>
          <div>
            {groupMatchesByDate(teamHistory).map(({ date, opponent, matches }) => (
              <div key={`${date}-${opponent}`} className="border-neutral-200 overflow-hidden shadow" style={{paddingTop:'15px'}}>
                <div className="bg-color px-2 mb-1">
                  <div className="text-neutral-800">
                    {formatDateWithYear(date)} 
                  </div>
                  <div className="font-semibold text-neutral-800 text-left md:text-right">
                    {opponent}
                  </div>
                </div>
                
                <div className="overflow-x-auto table-container schedule-table">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr>
                        <th className="text-left md" style={{width:'75%'}}>Matchup</th>
                        <th className="text-right " style={{width:'25%'}}>Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matches.map((match, index) => (
                        <tr 
                          key={index} 
                          
                        >
                          <td className="font-medium table-cell-text-small">
                            {formatName(match.player)} ({match.playerHCP}) vs. {formatName(match.opponentPlayer)} ({match.opponentHCP})
                          </td>
                          <td className="text-right font-semibold table-cell-text-small" >
                            <div className={match.won ? 'win-percent-very-good' : 'win-percent-very-bad'}>
                            {match.playerScore} - {match.opponentScore}
                          </div>
                          </td>
                        </tr>
                      ))}
                      {/* Totals Row */}
                      <tr className="bg-neutral-100 border-t-2 border-neutral-300">
                        <td className="text-neutral-700 font-medium table-cell-text">
                          TOTAL
                        </td>
                        <td className="text-right font-medium table-cell-text">
                          <div className={calculateTotals(matches).totalPlayerGames > calculateTotals(matches).totalOpponentGames ? 'win-percent-excellent' : 'win-percent-very-bad'}>
                          {calculateTotals(matches).totalPlayerGames} - {calculateTotals(matches).totalOpponentGames}
                          </div>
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

      {/* Upcoming Matches Section - Only show for selected team in current season */}
      {!showAllTime && selectedTeam && upcomingMatches.length > 0 && (
        <div>
          <div className="text-lg font-semibold text-neutral-900" style={{padding:'3px 0px'}}>
            Upcoming Matches:
          </div>
          <div className="grid grid-cols-2"/* style={{justifyItems:'center'}}*/>
            {upcomingMatches.map((match, index) => (
              <div key={`${match.team}-${match.date}-${match.opponent}`} 
                   className="p-2 border-b border-neutral-100 last:border-b-0">
                  <div className="text-sm text-neutral-900">
                    {match.opponent}
                  </div>
                <div className="flex justify-left gap-4 text-xs text-neutral-600 mb-1">
                   <span className="font-medium">{formatMatchDate(match.date)}</span>
                  {match.time && (
                    <span className="text-xs text-neutral-500">
                      {match.time}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div style={{height:'60px'}}>
            {/*BOTTOM PADDING*/}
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