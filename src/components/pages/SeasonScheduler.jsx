import React, { useEffect } from 'react';
import { SeasonSchedulerProvider, useSeasonScheduler } from '../../context/SeasonSchedulerContext';
import SeasonTeamSelection from '../steps/season/season_team_selection';
import SeasonAvailability from '../steps/season/season_availability';
import SeasonLineupRecommendations from '../steps/season/season_lineup_recommendations';
import TransitionLoader from '../layout/TransitionLoader';

// Main SeasonScheduler container with SeasonSchedulerProvider
function SeasonScheduler() {
  return (
    <SeasonSchedulerProvider>
      <SeasonSchedulerContent />
    </SeasonSchedulerProvider>
  );
}

// SeasonScheduler content with access to context
function SeasonSchedulerContent() {
  const { state, actions } = useSeasonScheduler();
  const { currentStep, error, loading, isTransitioning } = state;

  // Load data on component mount
  useEffect(() => {
    const initializeData = async () => {
      try {
        await actions.loadScheduleData();
        await actions.loadMatchResults();
      } catch (err) {
        actions.setError(err.message);
      }
    };

    initializeData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty dependency array - only run once on mount

  // Scroll to top on stage change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentStep]);

  // Show transition loading screen
  if (isTransitioning) {
    return <TransitionLoader />;
  }

  // Render loading state
  if (loading) {
    return (
      <div className="analyzer-container">
        <div className="text-center p-8">
          <div className="loading"><div></div><div></div></div>
          <p className="mt-4">Loading season schedule...</p>
        </div>
      </div>
    );
  }

  // Render error state
  if (error) {
    return (
      <div className="analyzer-container">
        <div className="text-center p-8">
          <div className="text-center p-8">
            <div className="p-6 bg-red-50 border rounded-lg">
              <h2 className="text-xl font-semibold mb-2 text-danger">Error Loading Schedule</h2>
              <p className="text-danger mb-4">{error}</p>
              <button
                className="bg-danger text-white"
                onClick={() => {
                  actions.setError(null);
                  actions.setLoading(true);
                  // Retry loading
                  setTimeout(async () => {
                    try {
                      await actions.loadScheduleData();
                      await actions.loadMatchResults();
                    } catch (err) {
                      actions.setError(err.message);
                    }
                  }, 1000);
                }}
              >
                Retry Loading Data
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render current step based on state
  const renderCurrentStep = () => {
    switch (currentStep) {
      case "team-selection":
        return <SeasonTeamSelection />;
        
      case "availability-management":
        return <SeasonAvailability />;
        
      case "lineup-recommendations":
        return <SeasonLineupRecommendations />;
        
      default:
        return (
          <div className="analyzer-container">
            <div className="container mx-auto p-4 text-center">
              <h1 className="app-title text-3xl font-bold mb-6 text-center">
                Season Scheduler
              </h1>
              <p>Unrecognized step: {currentStep}</p>
              <button
                className="px-4 py-2 bg-blue-600 text-white rounded mt-4"
                onClick={() => actions.handleReset()}
              >
                Start Over
              </button>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="analyzer-container">
      {renderCurrentStep()}
      {/* Mobile spacer to prevent content from being hidden by browser controls */}
      <div className="mobile-bottom-spacer" style={{ 
        height: 'env(safe-area-inset-bottom, 80px)',
        minHeight: '80px'
      }}></div>
    </div>
  );
}

export default SeasonScheduler;