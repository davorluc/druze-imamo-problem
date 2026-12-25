import React, { useEffect, useRef } from 'react';

const steps = [
  {
    title: 'Get the objective',
    phase: 'Briefing',
    icon: 'M4 5h16v11H4z M9 20h6 M12 16v4 M8 9h8 M8 12h5',
    text: 'Look at the shared screen for the mission goal and map. Keep your phone open: it’s your controller.',
  },
  {
    title: 'Make a plan',
    phase: 'Day planning',
    icon: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2z M9 4v14 M15 6v14',
    text: 'Read your private clues aloud. Agree on who goes where and who brings what. Lock one route and one unique item each. Check the plan on the TV and unlock to change it before nightfall.',
  },
  {
    title: 'Talk through obstacles',
    phase: 'Night action',
    icon: 'M3 5h18v11h-9l-5 4v-4H3z M7 9h10 M7 12h6',
    text: 'Follow the role on your phone and speak up fast. Mistakes and timeouts raise alert. To win, clear at least half the obstacles you face, finish the final objective, and stay below 100% alert.',
  },
];

export function OperationOverview({ ready, connected, onBack, onStart, game, onTrain, sound, toggleSound }) {
  const extra = game.players.length >= 5;
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);

  return <section className="overview" aria-labelledby="overview-title">
    <header className="overview-heading">
      <div className="eyebrow">FIELD GUIDE / BEFORE MISSION 01</div>
      <h1 id="overview-title" tabIndex={-1} ref={heading}>How to play</h1>
      <p>Work as one squad across two missions: raid the garrison for supplies, then stop the supply train at Iron Viaduct.</p>
    </header>
    <ol className="overview-steps">
      {steps.map(({ title, phase, icon, text }, i) => <li key={phase}>
        <div className="overview-step-heading">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>
          <div className="eyebrow">0{i + 1} / {phase}</div>
        </div>
        <h2>{title}</h2>
        <p>{text}</p>
      </li>)}
    </ol>
    <div className="overview-example">
      <div><div className="eyebrow">EXAMPLE / RADIO CHECK</div><p>{extra ? 'Four phones work together.' : 'One phone has the answer. Another has the controls.'}</p></div>
      <div className="overview-exchange">
        <div><span className="eyebrow">Reader says</span><strong>“Tune to 43.7 MHz.”</strong></div>
        {extra && <>
          <div><span className="eyebrow">Verifier says</span><strong>“Code 582!”</strong></div>
          <div><span className="eyebrow">Lookout</span><strong>Holds cover for {3000 * game.speed / 1000}s.</strong></div>
        </>}
        <span className="overview-arrow" aria-hidden="true">→</span>
        <div><span className="eyebrow">Operator does</span><strong>Sets 43.7{extra && ', enters 582'} and transmits.</strong></div>
      </div>
    </div>
    <div className="overview-actions">
      <div>
        <p role="status">{ready ? game.trainingResult === 'completed' ? 'Radio contact established. The next one counts.' : game.trainingResult === 'timeout' ? 'Practice timed out. Try again or start the mission.' : 'Optional practice uses your phones. No penalties.' : 'Waiting for all comrades to reconnect. You can go back to the lobby to change the squad.'}</p>
        <button className="text-link" disabled={!connected} onClick={onBack}>Back to lobby</button>
      </div>
      {!sound && <button className="text-link" onClick={toggleSound}>Enable radio cues</button>}
      <button className="button secondary" disabled={!ready || !connected} onClick={onTrain}>{game.trained ? 'Practice again' : 'Practice radio'}</button>
      <button className="button primary" disabled={!ready || !connected} onClick={onStart}>Start mission briefing <span aria-hidden="true">↗</span></button>
    </div>
  </section>;
}
