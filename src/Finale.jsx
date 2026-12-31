import React from 'react';
import { useI18n } from './i18n.jsx';
import messages from './locales/finale.js';
import './finale.css';

const fraction = value => Math.max(0, Math.min(1, value));

function Placements({ players, armed, powered, holds }) {
  return <g textAnchor="middle">
    {players.map((player, i) => {
      const offset = i - (players.length - 1) / 2;
      const x = 400 + offset * 48;
      const labelX = 400 + offset * 130;
      const holding = armed && holds.includes(player.id);
      const signal = holding ? '#c0ee99' : armed ? '#ffab68' : '#ffdf9e';
      return <g key={player.id} className="iron-placement" style={{ animationDelay: `${i * .12}s` }}>
        <title>{player.name}</title>
        <path d={`M${x} 161v25L${labelX} 253v35`} fill="none" stroke="#101e22" strokeWidth="6"/>
        <path d={`M${x} 161v25L${labelX} 253v35`} fill="none" stroke={signal} strokeWidth="3" strokeDasharray={armed || powered ? undefined : '6 5'}/>
        <g transform={`translate(${x} 153)`}>
          {armed && <circle className="iron-pulse" r="20" fill={signal}/>}
          <rect x="-16" y="-10" width="32" height="20" rx="3" fill="#192825" stroke={signal} strokeWidth="3"/>
          <path d="M-9 -8V8M9 -8V8" stroke={signal} strokeWidth="4"/>
          <circle r="4" fill={armed || powered ? signal : '#455b54'}/>
        </g>
        <g transform={`translate(${labelX} 278)`}>
          <circle r="20" fill={holding ? signal : player.color} stroke="#101e22" strokeWidth="4"/>
          <text y="8" className="iron-number">{holding ? '✓' : i + 1}</text>
          <text y="51" className="iron-name">{Array.from(player.name).slice(0, 9).join('')}</text>
        </g>
      </g>;
    })}
  </g>;
}

export function Finale({ game, now, ending, uid, Scene }) {
  const { locale, t } = useI18n();
  const label = key => messages[locale]?.[key] ?? key;
  if (ending) return <div className={`tactical-map survey finale ${ending}`}>
    <svg key={ending} viewBox="0 0 800 310" role="img" aria-label={t(ending === 'success' ? 'The iron viaduct collapses into the Sokol River' : 'The supply train crosses the intact viaduct')}>
      <Scene uid={uid} ending={ending} trainX={245}/>
    </svg>
  </div>;

  const { event, speed, players } = game;
  const armed = event.stage === 'detonation' || event.type === 'hold';
  const windowMs = event.windowMs ?? (armed ? 14000 : 50000) * speed;
  const remaining = Math.max(0, event.deadline - now);
  const progress = fraction(1 - remaining / windowMs);
  const seconds = Math.ceil(remaining / 1000);
  const timer = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  // Reserve the final approach for the hold, even if the puzzle is solved early.
  const trainX = armed ? 200 + progress * 45 : 65 + progress * 135;
  const { participants, holds, holdStartedAt } = event;
  const together = armed && participants.length > 0 && participants.every(id => holds.includes(id));
  const overlap = together ? Math.min(now, event.deadline) - Math.max(...participants.map(id => holdStartedAt[id])) : 0;
  const power = event.panel && !event.missingGear ? label(event.panel.ready ? 'Power off' : 'Power on') : t(game.mission.location);
  const stage = event.missingGear ? t(event.prompt) : label(armed ? 'Charges armed' : 'Arm the charges');
  return <div className={`tactical-map survey night finale ${armed ? 'armed' : 'arming'} ${game.paused ? 'survey-paused' : ''}`}>
    <div className="iron-header">
      <div><small>{armed ? '02' : '01'} / {label('Train approaching')}</small><b>{stage}</b></div>
      <time>{timer}</time>
    </div>
    <div className="iron-meter"><i style={{ transform: `scaleX(${1 - progress})` }}/></div>
    <svg viewBox="0 0 800 348" role="img" aria-label={label('The supply train approaches the squad on the viaduct')}>
      <Scene uid={uid} trainX={trainX}>
        <Placements players={players} armed={armed} powered={event.panel?.ready} holds={holds}/>
      </Scene>
    </svg>
    <div className="iron-footer">
      <b>{label(armed ? 'Hold together' : 'Squad positions')}</b>
      <span>{armed ? t('{count} / {total} HOLDING', { count: holds.length, total: participants.length }) : power}</span>
    </div>
    {armed && <div className="iron-meter"><i style={{ transform: `scaleX(${fraction(overlap / (3000 * speed))})` }}/></div>}
  </div>;
}
