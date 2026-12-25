import React from 'react';
import { GEAR, MISSIONS } from '../shared/content.js';

const gearName = (id) => GEAR.find((g) => g.id === id)?.name || 'Unassigned';
const routeName = (id) => MISSIONS[0].routes.find((r) => r.id === id)?.name || 'Awaiting orders';
const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

function Label({ children }) {
  return <div className="eyebrow">{children}</div>;
}
function Clock({ deadline, now, compact = false }) {
  const remaining = deadline - now;
  const level = remaining <= 3000 ? 'critical' : remaining <= 7000 ? 'urgent' : '';
  return (
    <span className={`clock ${compact ? 'compact' : ''} ${level}`}>{mmss(remaining)}</span>
  );
}

function lookoutFor(game) {
  if (!game.event || game.event.type === 'hold') return null;
  return game.players.find((p) => p.id === game.event.participants[0]);
}

function recentEncounterResult(game, now) {
  const result = game.lastEncounterResult;
  return !game.event && result && now < result.at + 4000 ? result : null;
}

function EncounterResult({ result, players = [] }) {
  const victim = players.find(p => p.id === result.woundedPlayerId);
  return (
    <div className={`encounter-result ${result.success ? 'cleared' : 'failed'}`} role="status">
      <Label>{result.success ? '✓ Cleared' : '× Failed'}</Label>
      <h2>{result.title}</h2>
      {result.reason && <p>{result.reason}</p>}
      {!result.success && <p className="casualty">+{result.alertPenalty}% enemy alert{victim && ` · ✚ ${victim.name} wounded`}</p>}
    </div>
  );
}

export { Label, Clock, EncounterResult, lookoutFor, recentEncounterResult, routeName, gearName };
