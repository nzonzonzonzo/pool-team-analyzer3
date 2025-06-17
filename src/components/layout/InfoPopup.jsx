import React, { useState } from 'react';
import CloseIcon from './icons/CloseIcon';

const InfoPopup = ({ isOpen, onClose }) => {
  const [openSections, setOpenSections] = useState({});

  const toggleSection = (sectionId) => {
    setOpenSections(prev => {
      const newState = {};
      // Close all sections first
      Object.keys(prev).forEach(key => {
        newState[key] = false;
      });
      // Then open the clicked section (or close it if it was already open)
      newState[sectionId] = !prev[sectionId];
      return newState;
    });
  };

  if (!isOpen) return null;

  const AccordionSection = ({ id, title, children }) => {
    const isOpen = openSections[id] || false;
    
    return (
      <div className="border-b border-neutral-600 last:border-b-0">
        <button
          className="w-full p-4 text-left flex justify-between items-center hover:bg-neutral-700 transition-colors appearance-none border-none bg-transparent cursor-pointer info-popup-accordion-button"
          onClick={() => toggleSection(id)}
        >
          <h3 className="text-lg font-medium text-neutral-700">{title}</h3>
          <span className="text-neutral-700 text-sm">
            <svg
  width="16"
  height="16"
  viewBox="0 0 16 16"
  /*className="info-popup-plus-minus-icon"*/
>
  {/* Horizontal line (always visible) */}
  <line
    x1="4"
    y1="8"
    x2="12"
    y2="8"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
  />
  
  {/* Group for vertical line, animated */}
  <g
    style={{
      transition: 'transform 1s ease',
      transformOrigin: 'center',
      transformBox: 'fill-box',
      transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)'
    }}
  >
    <line
      x1="8"
      y1="4"
      x2="8"
      y2="12"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </g>
</svg>
          </span>
        </button>
        {isOpen && (
          <div className="px-4 py-4 text-neutral-300 animate-accordion-in">
            {children}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-start z-50 info-popup-backdrop overflow-y-auto pt-8" onClick={onClose}>
      <div className="bg-neutral-800 p-6 border rounded-lg max-w-3xl max-h-[85vh] overflow-y-auto m-4 w-full info-popup-container" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start mb-6">
          <h2 className="text-2xl font-semibold text-neutral-700">How the Pool Team Stats Analyzer Works</h2>
          <button className="bg-transparent hover:opacity-80 transition-opacity" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        
        <p className="mb-6 text-neutral-300">
          The Pool Team Stats Analyzer combines sophisticated probability calculations with mathematical optimization to give your team the best possible strategic advantage.
        </p>
        
        <div className="space-y-0 border border-neutral-600 rounded-lg overflow-hidden">
          <AccordionSection id="data-sources" title="Data Sources">
            <div className="space-y-4">
              <h4 className="font-medium text-neutral-200 mb-2">Current Season Data:</h4>
              <ul className="list-disc list-inside pl-4 space-y-2 text-sm">
                <li><span className="font-medium">Live Statistics:</span> Win-loss records, handicaps, team assignments from league standings</li>
                <li><span className="font-medium">Match Results:</span> Individual game outcomes with scores and opponent details</li>
                <li><span className="font-medium">Performance Trends:</span> Recent form and consistency patterns</li>
              </ul>
              
              <h4 className="font-medium text-neutral-200 mb-2">Historical Archives:</h4>
              <ul className="list-disc list-inside pl-4 space-y-2 text-sm">
                <li><span className="font-medium">Multi-Season Tracking:</span> Player performance across Spring, Summer, and Fall seasons</li>
                <li><span className="font-medium">Career Progression:</span> Handicap evolution and skill development over time</li>
                <li><span className="font-medium">Experience Classification:</span> Automatic categorization based on seasons played and total matches</li>
              </ul>
              
              <h4 className="font-medium text-neutral-200 mb-2">Continuous Updates:</h4>
              <ul className="list-disc list-inside pl-4 space-y-2 text-sm">
                <li><span className="font-medium">Automated Collection:</span> Web scrapers run weekly after game nights to collect the latest match results</li>
                <li><span className="font-medium">Real-Time Integration:</span> New data is automatically processed and integrated into calculations</li>
                <li><span className="font-medium">Evolving Accuracy:</span> Predictions improve over time as more match data becomes available</li>
              </ul>
            </div>
          </AccordionSection>

          <AccordionSection id="probabilities" title="How Win Probabilities Are Calculated">
            <div className="space-y-4">
              <p>
                The system combines multiple performance factors using dynamic weighting - components with more reliable data get higher influence in the final calculation.
              </p>
              
              <h4 className="font-medium text-neutral-200 mb-2">Primary Calculation Components:</h4>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="font-medium">1. Smoothed Base Probability (60-70% weight)</span>
                  <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                    <li>Uses current season win-loss records and historical career data when available</li>
                    <li>Applies logistic smoothing to prevent extreme predictions from small sample sizes</li>
                    <li>Players with fewer than 10 matches have stats blended toward 50% baseline</li>
                  </ul>
                </div>
                
                <div>
                  <span className="font-medium">2. Head-to-Head Analysis (up to 30% weight)</span>
                  <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                    <li>Direct matchup history between specific players</li>
                    <li>Requires minimum 3 head-to-head games to activate</li>
                    <li>More games = higher confidence and weight in calculation</li>
                  </ul>
                </div>
                
                <div>
                  <span className="font-medium">3. Handicap Performance Analysis (up to 40% weight)</span>
                  <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                    <li>Analyzes how players perform against higher, equal, and lower handicapped opponents</li>
                    <li>Requires minimum 5 relevant handicap matchups to activate</li>
                    <li>Identifies players who consistently over/under-perform against certain skill levels</li>
                  </ul>
                </div>
                
                <div>
                  <span className="font-medium">4. Recent Form Analysis (up to 5% weight)</span>
                  <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                    <li>Examines last 8 games for trend detection</li>
                    <li>Both players must have 8+ recent games to activate</li>
                    <li>Deliberately limited weight to avoid overreacting to short-term variance</li>
                  </ul>
                </div>
                
                <div>
                  <span className="font-medium">5. Experience Adjustments (up to 5% weight)</span>
                  <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                    <li>Veteran players (4+ seasons, 60+ matches): +1.5% bonus</li>
                    <li>Experienced players (3+ seasons or 40+ matches): +0.8% bonus</li>
                    <li>Novice players: -0.5% penalty</li>
                    <li>Recent handicap changes trigger temporary adaptation factors</li>
                  </ul>
                </div>
              </div>

              <h4 className="font-medium text-neutral-200 mb-2 mt-4">Data Quality Safeguards:</h4>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="font-medium">Logistic Smoothing:</span> Confidence in player data follows a curve where 50% confidence occurs at 10 total matches. Example: A player with 5 matches at 80% win rate gets smoothed to ~65% effective rate.
                </div>
                <div>
                  <span className="font-medium">Sample Size Protection:</span> Components with confidence below 10% are excluded from calculation. Progressive weighting gives more influence to larger data samples.
                </div>
                <div>
                  <span className="font-medium">Probability Bounds:</span> Final probabilities constrained between 20% and 80% to prevent extreme predictions while maintaining realistic uncertainty.
                </div>
              </div>

              <h4 className="font-medium text-neutral-200 mb-2 mt-4">Example Calculation:</h4>
              <div className="bg-neutral-200 p-4 rounded text-xs">
                <div className="font-medium mb-2">Player A (7 HCP, 75% win rate, 25 matches) vs Player B (5 HCP, 60% win rate, 40 matches)</div>
                <ol className="list-decimal list-inside space-y-1">
                  <li><span className="font-medium">Base Probability:</span> A's smoothed rate (73%) vs B's smoothed rate (59%) = 55% for Player A</li>
                  <li><span className="font-medium">Handicap Analysis:</span> A performs 65% vs lower handicaps; B performs 45% vs higher = 57% for Player A</li>
                  <li><span className="font-medium">Head-to-Head:</span> Only 2 previous games (below minimum) = No adjustment</li>
                  <li><span className="font-medium">Recent Form:</span> A won 6/8 recent, B won 4/8 recent = Boost to 58% for Player A</li>
                  <li><span className="font-medium">Experience:</span> Both intermediate players = No adjustment</li>
                </ol>
                <div className="font-medium mt-2">Final Probability: 58% chance Player A wins</div>
              </div>
            </div>
          </AccordionSection>

          <AccordionSection id="lineups" title="How Optimal Lineups Are Calculated">
            <div className="space-y-4">
              <p>
                The system uses the Hungarian Algorithm - a proven mathematical method - to find lineups that maximize your team's overall win probability.
              </p>
              
              <h4 className="font-medium text-neutral-200 mb-2">Strategic Context:</h4>
              <ul className="list-disc list-inside pl-4 space-y-1 text-sm">
                <li><span className="font-medium">Pool Team Match Structure:</span> 4 individual games per team match</li>
                <li><span className="font-medium">Winning Conditions:</span> Win 3+ games OR 2 games with positive total score differential</li>
                <li><span className="font-medium">Selection Order:</span> Determined by coin flip, alternating between blind and response selections</li>
                <li><span className="font-medium">Strategic Interdependence:</span> Each player can only be used once, making choices affect future options</li>
              </ul>

              <h4 className="font-medium text-neutral-200 mb-2">Game Flow Types:</h4>
              <ul className="list-disc list-inside pl-4 space-y-1 text-sm">
                <li><span className="font-medium">Blind Selection:</span> Choose without knowing opponent (Games 1,4 if you lost flip; Games 2,3 if you won)</li>
                <li><span className="font-medium">Response Selection:</span> Choose after seeing opponent's choice</li>
                <li><span className="font-medium">Strategic Interdependence:</span> Current choices affect future options</li>
              </ul>

              <h4 className="font-medium text-neutral-200 mb-2">Optimization Methods:</h4>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="font-medium">1. Hungarian Algorithm (Response Situations)</span>
                  <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                    <li>Creates matrix of win probabilities for all possible player pairings</li>
                    <li>Converts to "cost matrix" where lower cost = higher win probability</li>
                    <li>Finds mathematically optimal assignment that minimizes total cost</li>
                    <li>Guarantees the best possible overall lineup</li>
                  </ul>
                </div>
                
                <div>
                  <span className="font-medium">2. Scenario Analysis (Blind Situations)</span>
                  <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                    <li>Tests each potential blind choice against all possible opponent responses</li>
                    <li>Runs Hungarian optimization for remaining players in each scenario</li>
                    <li>Calculates expected team win probability across all opponent choices</li>
                    <li>Selects player with highest expected overall outcome</li>
                  </ul>
                </div>
                
                <div>
                  <span className="font-medium">3. Strategic Considerations</span>
                  <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                    <li><span className="font-medium">Punting Strategy:</span> Deliberately choose weaker player against tough opponent to save stronger players for winnable games</li>
                    <li><span className="font-medium">Versatility Weighting:</span> Players who perform consistently across many opponent types get preference for blind selections</li>
                    <li><span className="font-medium">Risk Management:</span> Balances individual game win probability with overall team strategy</li>
                  </ul>
                </div>
              </div>

              <h4 className="font-medium text-neutral-200 mb-2 mt-4">Advanced Features:</h4>
              <ul className="list-disc list-inside pl-4 space-y-1 text-sm">
                <li><span className="font-medium">Real-Time Adaptation:</span> Updates available player pools as selections are made and recalculates probability matrices</li>
                <li><span className="font-medium">Computational Efficiency:</span> Hungarian algorithm solves complex assignments in polynomial time with guaranteed optimal solutions</li>
                <li><span className="font-medium">State Management:</span> Maintains game state and selection history throughout match</li>
              </ul>

              <h4 className="font-medium text-neutral-200 mb-2 mt-4">Example Optimization:</h4>
              <div className="bg-neutral-200 p-4 rounded text-xs">
                <div className="font-medium mb-2">Situation: Game 2 blind selection (lost coin flip), tied 0-0</div>
                <div className="mb-2">
                  <span className="font-medium">Available:</span> Your team has Alice (6 HCP), Bob (8 HCP), Carol (4 HCP)<br/>
                  <span className="font-medium">Opponents:</span> Dan (7 HCP), Eve (5 HCP), Frank (9 HCP)
                </div>
                <div className="space-y-1">
                  <div><span className="font-medium">Carol blind:</span> 68% average vs opponents, 71% projected team win</div>
                  <div><span className="font-medium">Alice blind:</span> 65% average vs opponents, 68% projected team win</div>
                  <div><span className="font-medium">Bob blind:</span> 55% average vs opponents, 62% projected team win</div>
                </div>
                <div className="font-medium mt-2">Recommendation: Select Carol (71% team win probability)</div>
              </div>

              <p className="text-sm text-neutral-400 mt-3">
                This mathematical approach ensures lineup recommendations are based on proven optimization rather than guesswork, maximizing your team's chances of success.
              </p>
            </div>
          </AccordionSection>
        </div>

        <div className="bg-neutral-50 p-4 rounded text-sm">
          <p className="text-sm text-neutral-300 italic">
            <span className="font-medium text-neutral-200">Bottom Line:</span> The Pool Team Stats Analyzer combines comprehensive multi-season data collection, 
            sophisticated probability modeling using logistic smoothing, and proven mathematical optimization to give your team a significant competitive advantage 
            based on data-driven insights rather than guesswork.
          </p>
        </div>
      </div>
    </div>
  );
};

export default InfoPopup;