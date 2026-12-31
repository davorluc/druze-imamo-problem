import React from 'react';
import { Portrait } from './Art.jsx';
import { GEAR, MISSIONS } from '../shared/content.js';
import { useI18n } from './i18n.jsx';

const gearName = (id, t = text => text) => t(GEAR.find((g) => g.id === id)?.name || 'Unassigned');
const routeName = (id, t = text => text) => t(MISSIONS[0].routes.find((r) => r.id === id)?.name || 'Awaiting orders');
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
  if (!game.event || game.event.panel || game.event.type === 'hold') return null;
  return game.players.find((p) => p.id === game.event.participants[0]);
}

function recentEncounterResult(game, now) {
  const result = game.lastEncounterResult;
  return !game.event && !game.checkpoint && result && (result.final || now < result.at + 4000) ? result : null;
}

function EncounterResult({ result, players = [] }) {
  const { t } = useI18n();
  const actor = players.find(p => p.id === result.actorId);
  const victim = players.find(p => p.id === result.woundedPlayerId);
  return (
    <div className={`encounter-result ${result.success ? 'cleared' : 'failed'}`} role="status">
      <Label>{t(result.success ? '✓ Cleared' : '× Failed')}</Label>
      {actor && <div className="result-actor"><Portrait index={actor.portrait} /><strong>{actor.name}</strong></div>}
      <h2>{t(result.title)}</h2>
      {result.reason && <p>{t(result.reason)}</p>}
      {!result.success && <p className="casualty">{victim
        ? t('+{penalty}% enemy alert · ✚ {name} wounded', { penalty: result.alertPenalty, name: victim.name })
        : t('+{penalty}% enemy alert', { penalty: result.alertPenalty })}</p>}
    </div>
  );
}

export { Label, Clock, EncounterResult, lookoutFor, recentEncounterResult, routeName, gearName };
