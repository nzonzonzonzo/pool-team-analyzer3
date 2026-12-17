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
                Each player-vs-player probability comes from two things: how strong each player has been, and how the handicap gap between them has actually played out in past matches.
              </p>

              <h4 className="font-medium text-neutral-200 mb-2">What goes into it:</h4>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="font-medium">1. Player strength</span>
                  <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                    <li>Each player's rack win rate, using their career record when available and this season otherwise</li>
                    <li>Players with few racks played are pulled toward 50%, so a hot start doesn't produce an extreme prediction</li>
                    <li>The two players are compared as odds rather than simply divided, so a real gap in ability shows up in full</li>
                  </ul>
                </div>

                <div>
                  <span className="font-medium">2. Handicap gap</span>
                  <ul className="list-disc list-inside pl-4 mt-1 space-y-1">
                    <li>Past results show the handicaps don't fully even things out</li>
                    <li>At equal strength, the player with the lower handicap wins about 62% of the time when the gap is 1 point, and about 56% when it is 2</li>
                    <li>At a gap of 3 or more, the higher handicap is favored (about 58-61% at equal strength)</li>
                  </ul>
                </div>
              </div>

              <h4 className="font-medium text-neutral-200 mb-2 mt-4">Good to know:</h4>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="font-medium">How accurate is it?</span> Tested on more than 5,400 past matches, using only earlier results for each prediction, it picked the winner about 60% of the time. Pool matches are noisy, so treat the percentages as a guide, not a guarantee.
                </div>
                <div>
                  <span className="font-medium">Probability Bounds:</span> Final probabilities are kept between 10% and 90%.
                </div>
                <div>
                  <span className="font-medium">What isn't used:</span> Head-to-head history and recent form were tested and did not improve predictions (two players usually meet only once a season), so they are left out. Home or away is not factored in either.
                </div>
              </div>

              <h4 className="font-medium text-neutral-200 mb-2 mt-4">Example Calculation:</h4>
              <div className="bg-neutral-200 p-4 rounded text-xs">
                <div className="font-medium mb-2">Player A (HCP 5, 58% over 120 racks) vs Player B (HCP 4, 52% over 90 racks)</div>
                <ol className="list-decimal list-inside space-y-1">
                  <li><span className="font-medium">Strength:</span> A has the better record, worth about +6 points for Player A on its own</li>
                  <li><span className="font-medium">Handicap gap:</span> A's handicap is 1 higher, which historically costs the higher handicap about 12 points at equal strength</li>
                </ol>
                <div className="font-medium mt-2">Final Probability: 44% chance Player A wins (swap the handicaps and it becomes 67%)</div>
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