import React, { createContext, useContext, useReducer, useCallback } from 'react';

// Initial state
const initialState = {
  // Data states
  scheduleData: null,
  matchResults: [],
  teamPlayers: [],
  filteredTeamPlayers: [], // 🆕 ADD THIS LINE - Only active players for lineup calculations
  ignoredPlayers: new Set(), // 🆕 ADD THIS LINE - Players that are ignored/inactive
  playerAvailability: {},
  
  // Current selections
  selectedTeam: '',
  
  // Stage management
  currentStep: "team-selection", // team-selection, availability-management, lineup-recommendations
  
  // UI states
  loading: true,
  error: null,
  isTransitioning: false,
};

// Action types
const actionTypes = {
  SET_SCHEDULE_DATA: 'SET_SCHEDULE_DATA',
  SET_MATCH_RESULTS: 'SET_MATCH_RESULTS',
  SET_LOADING: 'SET_LOADING',
  SET_ERROR: 'SET_ERROR',
  SET_SELECTED_TEAM: 'SET_SELECTED_TEAM',
  SET_TEAM_PLAYERS: 'SET_TEAM_PLAYERS',
  SET_FILTERED_TEAM_PLAYERS: 'SET_FILTERED_TEAM_PLAYERS', // 🆕 ADD THIS LINE
  SET_IGNORED_PLAYERS: 'SET_IGNORED_PLAYERS', // 🆕 ADD THIS LINE
  SET_PLAYER_AVAILABILITY: 'SET_PLAYER_AVAILABILITY',
  TOGGLE_PLAYER_AVAILABILITY: 'TOGGLE_PLAYER_AVAILABILITY',
  SET_CURRENT_STEP: 'SET_CURRENT_STEP',
  SET_TRANSITIONING: 'SET_TRANSITIONING',
  RESET_SCHEDULER: 'RESET_SCHEDULER',
};

// Reducer
const seasonSchedulerReducer = (state, action) => {
  switch (action.type) {
    case actionTypes.SET_SCHEDULE_DATA:
      return {
        ...state,
        scheduleData: action.payload,
        loading: false,
      };
      
    case actionTypes.SET_MATCH_RESULTS:
      return {
        ...state,
        matchResults: action.payload,
      };
      
    case actionTypes.SET_LOADING:
      return { ...state, loading: action.payload };
      
    case actionTypes.SET_ERROR:
      return { ...state, error: action.payload, loading: false };
      
    case actionTypes.SET_SELECTED_TEAM:
      return {
        ...state,
        selectedTeam: action.payload,
      };
      
    case actionTypes.SET_TEAM_PLAYERS:
      return {
        ...state,
        teamPlayers: action.payload,
        filteredTeamPlayers: action.payload, // 🆕 ADD THIS LINE - Initially all players are active
        // Initialize availability for all players
        playerAvailability: action.payload.reduce((acc, player) => {
          acc[player.name] = {};
          return acc;
        }, {}),
      };
      
    // 🆕 ADD THIS ENTIRE NEW CASE - SET_FILTERED_TEAM_PLAYERS
    case actionTypes.SET_FILTERED_TEAM_PLAYERS:
      return {
        ...state,
        filteredTeamPlayers: action.payload,
        // Update availability to only include active players
        playerAvailability: action.payload.reduce((acc, player) => {
          acc[player.name] = state.playerAvailability[player.name] || {};
          return acc;
        }, {}),
      };
      
    // 🆕 ADD THIS ENTIRE NEW CASE - SET_IGNORED_PLAYERS
    case actionTypes.SET_IGNORED_PLAYERS:
      return {
        ...state,
        ignoredPlayers: action.payload,
      };
      
    case actionTypes.SET_PLAYER_AVAILABILITY:
      return {
        ...state,
        playerAvailability: action.payload,
      };
      
    case actionTypes.TOGGLE_PLAYER_AVAILABILITY:
      const { playerName, matchDate } = action.payload;
      return {
        ...state,
        playerAvailability: {
          ...state.playerAvailability,
          [playerName]: {
            ...state.playerAvailability[playerName],
            [matchDate]: !(state.playerAvailability[playerName]?.[matchDate] ?? true),
          },
        },
      };
      
    case actionTypes.SET_CURRENT_STEP:
      return { ...state, currentStep: action.payload };
      
    case actionTypes.SET_TRANSITIONING:
      return { ...state, isTransitioning: action.payload };
      
    case actionTypes.RESET_SCHEDULER:
      return {
        ...initialState,
        // Preserve loaded data
        scheduleData: state.scheduleData,
        matchResults: state.matchResults,
        loading: false,
      };
      
    default:
      return state;
  }
};

// Context
const SeasonSchedulerContext = createContext();

// Provider component
export const SeasonSchedulerProvider = ({ children }) => {
  const [state, dispatch] = useReducer(seasonSchedulerReducer, initialState);
  
  // Action creators - ADD THE NEW ACTIONS HERE
  const actions = {
    // Data loading
    setScheduleData: useCallback((data) => {
      dispatch({ type: actionTypes.SET_SCHEDULE_DATA, payload: data });
    }, []),
    
    setMatchResults: useCallback((results) => {
      dispatch({ type: actionTypes.SET_MATCH_RESULTS, payload: results });
    }, []),
    
    setLoading: useCallback((loading) => {
      dispatch({ type: actionTypes.SET_LOADING, payload: loading });
    }, []),
    
    setError: useCallback((error) => {
      dispatch({ type: actionTypes.SET_ERROR, payload: error });
    }, []),
    
    setTransitioning: useCallback((transitioning) => {
      dispatch({ type: actionTypes.SET_TRANSITIONING, payload: transitioning });
    }, []),
    
    // Team selection
    setSelectedTeam: useCallback((team) => {
      dispatch({ type: actionTypes.SET_SELECTED_TEAM, payload: team });
    }, []),
    
    setTeamPlayers: useCallback((players) => {
      dispatch({ type: actionTypes.SET_TEAM_PLAYERS, payload: players });
    }, []),
    
    // 🆕 ADD THESE TWO NEW ACTION CREATORS
    setFilteredTeamPlayers: useCallback((players) => {
      dispatch({ type: actionTypes.SET_FILTERED_TEAM_PLAYERS, payload: players });
    }, []),
    
    setIgnoredPlayers: useCallback((ignoredSet) => {
      dispatch({ type: actionTypes.SET_IGNORED_PLAYERS, payload: ignoredSet });
    }, []),
    
    // Availability management
    togglePlayerAvailability: useCallback((playerName, matchDate) => {
      dispatch({ 
        type: actionTypes.TOGGLE_PLAYER_AVAILABILITY, 
        payload: { playerName, matchDate } 
      });
    }, []),
    
    // Navigation
    goToStep: useCallback((step) => {
      dispatch({ type: actionTypes.SET_CURRENT_STEP, payload: step });
    }, []),
    
    handleTeamSelection: useCallback(() => {
      if (!state.selectedTeam) {
        dispatch({ type: actionTypes.SET_ERROR, payload: "Please select a team first." });
        return;
      }
      
      // Navigate to availability management
      dispatch({ type: actionTypes.SET_CURRENT_STEP, payload: "availability-management" });
    }, [state.selectedTeam]),
    
    handleAvailabilityManagement: useCallback(() => {
      // Navigate to lineup recommendations
      dispatch({ type: actionTypes.SET_CURRENT_STEP, payload: "lineup-recommendations" });
    }, []),
    
    handleReset: useCallback(() => {
      dispatch({ type: actionTypes.RESET_SCHEDULER });
    }, []),
    
    // Data loading functions
    loadScheduleData: useCallback(async () => {
      try {
        dispatch({ type: actionTypes.SET_LOADING, payload: true });
        const response = await fetch('/data/season_schedule_latest.json');
        if (!response.ok) {
          throw new Error('Failed to load schedule data');
        }
        const data = await response.json();
        dispatch({ type: actionTypes.SET_SCHEDULE_DATA, payload: data });
      } catch (err) {
        dispatch({ type: actionTypes.SET_ERROR, payload: err.message });
      }
    }, []),
    
    loadMatchResults: useCallback(async () => {
      try {
        const response = await fetch('/data/all_matches_latest.json');
        if (response.ok) {
          const matches = await response.json();
          dispatch({ type: actionTypes.SET_MATCH_RESULTS, payload: matches });
        }
      } catch (err) {
        console.log('Match results not available:', err);
        dispatch({ type: actionTypes.SET_MATCH_RESULTS, payload: [] });
      }
    }, []),
    
    loadTeamPlayers: useCallback(async (teamName) => {
      try {
        const response = await fetch('/data/player_stats_latest.json');
        if (!response.ok) {
          throw new Error('Failed to load player data');
        }
        const allPlayers = await response.json();
        
        const teamRoster = allPlayers.filter(player => player.team === teamName);
        dispatch({ type: actionTypes.SET_TEAM_PLAYERS, payload: teamRoster });
        
      } catch (err) {
        console.error('Error loading team players:', err);
        dispatch({ type: actionTypes.SET_TEAM_PLAYERS, payload: [] });
      }
    }, []),
  };
  
  // Helper functions that components might need
 const isPlayerAvailable = useCallback((playerName, matchDate) => {
    return state.playerAvailability[playerName]?.[matchDate] ?? true;
  }, [state.playerAvailability]);
  
  const getTeams = useCallback(() => {
    return state.scheduleData ? Object.keys(state.scheduleData.team_schedules).sort() : [];
  }, [state.scheduleData]);
  
  const getSelectedTeamSchedule = useCallback(() => {
    return state.selectedTeam && state.scheduleData ? 
      state.scheduleData.team_schedules[state.selectedTeam] : null;
  }, [state.selectedTeam, state.scheduleData]);
  
  const getNonByeMatches = useCallback(() => {
    const schedule = getSelectedTeamSchedule();
    return schedule ? schedule.schedule.filter(match => !match.is_bye) : [];
  }, [getSelectedTeamSchedule]);
  
  // 🆕 MODIFY THIS EXISTING HELPER TO USE FILTERED PLAYERS
  const getAvailablePlayersForDate = useCallback((matchDate) => {
    // Use filtered players if available, otherwise fall back to all team players
    const playersToCheck = state.filteredTeamPlayers.length > 0 ? state.filteredTeamPlayers : state.teamPlayers;
    return playersToCheck.filter(player => 
      isPlayerAvailable(player.name, matchDate)
    );
  }, [state.filteredTeamPlayers, state.teamPlayers, isPlayerAvailable]);
  
  // 🆕 ADD THIS NEW HELPER FUNCTION
  const getActiveTeamPlayers = useCallback(() => {
    return state.filteredTeamPlayers.length > 0 ? state.filteredTeamPlayers : state.teamPlayers;
  }, [state.filteredTeamPlayers, state.teamPlayers]);
  
  const helpers = {
    isPlayerAvailable,
    getAvailablePlayersForDate,
    getActiveTeamPlayers, // 🆕 ADD THIS LINE
    getTeams,
    getSelectedTeamSchedule,
    getNonByeMatches,
  };
  
  return (
    <SeasonSchedulerContext.Provider value={{ state, actions, helpers }}>
      {children}
    </SeasonSchedulerContext.Provider>
  );
};

// Hook to use the context
export const useSeasonScheduler = () => {
  const context = useContext(SeasonSchedulerContext);
  if (!context) {
    throw new Error('useSeasonScheduler must be used within a SeasonSchedulerProvider');
  }
  return context;
};