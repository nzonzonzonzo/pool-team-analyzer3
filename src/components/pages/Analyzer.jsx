import React, { useState, useEffect } from "react";
import { GameProvider, useGame } from "../../context/GameContext";
import TeamSelection from "../steps/TeamSelection";
import ProbabilityMatrix from "../steps/ProbabilityMatrix";
import CoinFlip from "../steps/CoinFlip";
import GameSelection from "../steps/GameSelection";
import OpponentSelection from "../steps/OpponentSelection";
import BestPlayerConfirmation from "../steps/BestPlayerConfirmation";
import ManualPlayerSelection from "../steps/ManualPlayerSelection";
import Summary from "../steps/Summary";
import TransitionLoader from "../layout/TransitionLoader";
import { loadAppData } from "../../utils/DataLoader.js";

// Main Analyzer container with GameProvider
function Analyzer() {
  return (
    <GameProvider>
      <AnalyzerContent />
    </GameProvider>
  );
}

// Analyzer content with access to GameContext
function AnalyzerContent() {
  const { state, actions } = useGame();
  const { currentStep, error, loading, isTransitioning } = state;
  
  const [showInfoPopup, setShowInfoPopup] = useState(false);

  // scroll to top on stage change
  useEffect(() => {
    // Scroll to top whenever the step changes
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentStep]);

  // Load data on component mount
  useEffect(() => {
    const initializeData = async () => {
      try {
        actions.setLoading(true);
        const data = await loadAppData();
        actions.setData(data);
      } catch (err) {
        actions.setError(err.message);
      }
    };

    initializeData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Intentionally empty - we only want this to run once on mount

  // Show transition loading screen
  if (isTransitioning) {
    return <TransitionLoader />;
  }

  // Render loading state
  if (loading) {
    return (
      <div className="analyzer-container">
        <div className="text-center p-8">Loading data...</div>
      </div>
    );
  }

  // Render error state
  if (error) {
    return (
      <div className="analyzer-container">
        <div className="text-center p-8">
          <div className="text-red-600 mb-4">{error}</div>
          <div className="text-sm text-gray-500 mb-4">
            This usually means the data files couldn't be loaded from the server.
          </div>
          <button
            className="px-4 py-2 bg-blue-600 text-white rounded"
            onClick={() => {
              actions.setError(null);
              actions.setLoading(true);
              // Retry loading
              setTimeout(async () => {
                try {
                  const data = await loadAppData();
                  actions.setData(data);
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
    );
  }

  // Render current step based on state
  const renderCurrentStep = () => {
    // Match steps to corresponding components
    if (currentStep === "team-selection") {
      return <TeamSelection showInfoPopup={showInfoPopup} setShowInfoPopup={setShowInfoPopup} />;
    }

    if (currentStep === "probability-matrix") {
      return <ProbabilityMatrix showInfoPopup={showInfoPopup} setShowInfoPopup={setShowInfoPopup} />;
    }
    
    if (currentStep === "coin-flip") {
      return <CoinFlip showInfoPopup={showInfoPopup} setShowInfoPopup={setShowInfoPopup} />;
    }
    
    if (currentStep.match(/^game-\d-best-player$/)) {
      const gameNumber = parseInt(currentStep.split('-')[1]);
      return <BestPlayerConfirmation 
        gameNumber={gameNumber} 
        showInfoPopup={showInfoPopup} 
        setShowInfoPopup={setShowInfoPopup} 
      />;
    }
    
    if (currentStep.match(/^game-\d-manual-selection$/)) {
      const gameNumber = parseInt(currentStep.split('-')[1]);
      return <ManualPlayerSelection 
        gameNumber={gameNumber} 
        showInfoPopup={showInfoPopup} 
        setShowInfoPopup={setShowInfoPopup} 
      />;
    }
    
    if (currentStep.match(/^game-\d-opponent$/)) {
      const gameNumber = parseInt(currentStep.split('-')[1]);
      return <OpponentSelection 
        gameNumber={gameNumber} 
        showInfoPopup={showInfoPopup} 
        setShowInfoPopup={setShowInfoPopup} 
      />;
    }
    
    if (currentStep.match(/^game-\d$/)) {
      const gameNumber = parseInt(currentStep.split('-')[1]);
      return <GameSelection 
        gameNumber={gameNumber} 
        showInfoPopup={showInfoPopup} 
        setShowInfoPopup={setShowInfoPopup} 
      />;
    }
    
    if (currentStep === "summary") {
      return <Summary showInfoPopup={showInfoPopup} setShowInfoPopup={setShowInfoPopup} />;
    }
    
    // Fallback for unrecognized states
    return (
      <div className="analyzer-container">
        <div className="container mx-auto p-4 text-center">
          <h1 className="app-title text-3xl font-bold mb-6 text-center">
            Game Night Matchups
          </h1>
          <p>Unrecognized state: {currentStep}</p>
          <button
            className="px-4 py-2 bg-blue-600 text-white rounded mt-4"
            onClick={() => actions.handleReset()}
          >
            Start Over
          </button>
        </div>
      </div>
    );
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

export default Analyzer;