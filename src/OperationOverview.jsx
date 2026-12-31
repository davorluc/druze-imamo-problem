import React, { useEffect, useRef } from 'react';
import { useI18n } from './i18n.jsx';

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
  const { t, locale } = useI18n();
  const number = new Intl.NumberFormat(locale);
  const frequency = number.format(43.7);
  const extra = game.players.length >= 5;
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);

  return <section className="overview" aria-labelledby="overview-title">
    <header className="overview-heading">
      <div className="eyebrow">{t('FIELD GUIDE / BEFORE MISSION 01')}</div>
      <h1 id="overview-title" tabIndex={-1} ref={heading}>{t('How to play')}</h1>
      <p>{t('Work as one squad across two missions: raid the garrison for supplies, then stop the supply train at Iron Viaduct.')}</p>
    </header>
    <ol className="overview-steps">
      {steps.map(({ title, phase, icon, text }, i) => <li key={phase}>
        <div className="overview-step-heading">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>
          <div className="eyebrow">0{i + 1} / {t(phase)}</div>
        </div>
        <h2>{t(title)}</h2>
        <p>{t(text)}</p>
      </li>)}
    </ol>
    <div className="overview-example">
      <div><div className="eyebrow">{t('Practice / Radio basics')}</div><p>{t('In the field, combine everyone’s clues. Check your phone for a switch, antenna or report button.')}</p></div>
      <div className="overview-exchange">
        <div><span className="eyebrow">{t('Reader says')}</span><strong>{t('“Tune to {frequency} MHz.”', { frequency })}</strong></div>
        {extra && <>
          <div><span className="eyebrow">{t('Verifier says')}</span><strong>{t('“Code 582!”')}</strong></div>
          <div><span className="eyebrow">{t('Lookout')}</span><strong>{t('Holds cover for {seconds}s.', { seconds: number.format(3 * game.speed) })}</strong></div>
        </>}
        <span className="overview-arrow" aria-hidden="true">→</span>
        <div><span className="eyebrow">{t('Operator does')}</span><strong>{t(extra ? 'Sets {frequency}, enters 582 and transmits.' : 'Sets {frequency} and transmits.', { frequency })}</strong></div>
      </div>
    </div>
    <div className="overview-actions">
      <div>
        <p role="status">{t(ready ? game.trainingResult === 'completed' ? 'Radio contact established. The next one counts.' : game.trainingResult === 'timeout' ? 'Practice timed out. Try again or start the mission.' : 'Optional practice uses your phones. No penalties.' : 'Waiting for all comrades to reconnect. You can go back to the lobby to change the squad.')}</p>
        <button className="text-link" disabled={!connected} onClick={onBack}>{t('Back to lobby')}</button>
      </div>
      {!sound && <button className="text-link" onClick={toggleSound}>{t('Enable radio cues')}</button>}
      <button className="button secondary" disabled={!ready || !connected} onClick={onTrain}>{t(game.trained ? 'Practice again' : 'Practice radio')}</button>
      <button className="button primary" disabled={!ready || !connected} onClick={onStart}>{t('Start mission briefing')} <span aria-hidden="true">↗</span></button>
    </div>
  </section>;
}
