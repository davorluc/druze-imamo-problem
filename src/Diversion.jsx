import React, { useState } from 'react';
import { Clock, Label } from './FieldDisplay.jsx';
import { useI18n } from './i18n.jsx';
import './diversion.css';

export function Diversion({ game, request, now }) {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const { diversion: d, me, event, players } = game;
  if (!d?.eligible) return null;
  const disabled = pending || game.paused || now >= d.deadline;
  async function send(action, signal) {
    setPending(true);
    try {
      await request('act', { kind: 'diversion', diversionId: d.id, action, signal, step: d.step });
    } finally { setPending(false); }
  }

  return <section className="diversion">
    <div className="phone-section-heading">
      <Label>{t('Diversion')}</Label><Clock deadline={d.deadline} now={now} compact />
    </div>
    {d.sequence ? <>
      <p>{t('Tap the signals from left to right.')}</p>
      <div className="diversion-code">{d.sequence.map((signal, i) =>
        <b key={i} aria-current={i === d.step ? 'step' : undefined}>{i < d.step ? '✓' : signal}</b>)}</div>
      <div className="diversion-keys">{[1, 2, 3].map(signal =>
        <button key={signal} disabled={disabled} onClick={() => send('tap', signal)}>{signal}</button>)}</div>
    </> : <>
      <h2>{t('Draw the patrol away?')}</h2>
      <p>{t('Repeat six signals for −10 alert and +100 points. A mistake or timeout wounds you. No penalty for skipping.')}</p>
      <button className="button diversion-join" disabled={disabled} onClick={() => send('volunteer')}>{t('Volunteer')}</button>
    </>}
    {!me.used && me.gear === 'flare_gun' && event && !event.final &&
      <button className="button secondary" disabled={game.paused || now >= event.deadline}
        onClick={() => request('act', { kind: 'flare', eventId: event.id })}>{t('Fire emergency flare')}</button>}
    {!me.used && me.gear === 'medkit' && players.filter(p => p.wounded).map(p =>
      <button className="button secondary" key={p.id} disabled={game.paused}
        onClick={() => request('act', { kind: 'medkit', target: p.id })}>{t('Treat {name}', { name: p.name })}</button>)}
  </section>;
}

export function DiversionStatus({ game, now }) {
  const { t } = useI18n();
  const { diversion: d, diversionResult: result, players } = game;
  if (!d && !result) return null;
  const name = players.find(p => p.id === (d || result).playerId)?.name;
  const message = d ? (d.playerId ? '{name} is distracting the patrol.' : 'Diversion: one volunteer needed.')
    : result.success ? '{name} drew the patrol away. +100 points.' : '{name} was wounded during the diversion.';
  return <aside className="diversion-status">
    <strong role="status">{!name && !d ? t('Diversion failed.') : t(message, { name })}</strong>
    {d && <Clock deadline={d.deadline} now={now} compact />}
  </aside>;
}
