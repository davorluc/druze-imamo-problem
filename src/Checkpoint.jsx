import React, { useState } from 'react';
import { Clock } from './FieldDisplay.jsx';
import { useI18n } from './i18n.jsx';
import './checkpoint.css';

export function Checkpoint({ game, request, now }) {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const c = game.checkpoint;
  if (!c) return null;

  async function vote(choice) {
    setPending(true);
    try {
      await request('act', { kind: 'vote', checkpointId: c.id, choice });
    } finally {
      setPending(false);
    }
  }

  const options = [
    ['detour', t('Take the detour'), t('Alert +5')],
    ['distract', t('Distract the guards'), t('Alert −5 on success, +15 on failure')],
    ['bluff', t('Bluff your way through'), t('Alert −10 on success, +20 on failure')],
  ];
  return <section className="checkpoint">
    <div className="checkpoint-head">
      <span className="eyebrow">{t('Unexpected checkpoint')}</span>
      <Clock deadline={c.deadline} now={now} compact />
    </div>
    <h2>{t(c.scene)}</h2>
    {game.me && c.intel && <strong className="checkpoint-intel">
      {t('Your report · Post {post:number} · Guards: {guards:number}', c.intel)}
    </strong>}
    <p>{t('Add up all reports. The distraction works against at most {limit:number} guards.', { limit: c.capacity })}</p>
    <p>{t('A bluff works if at most one post has 3 guards.')}</p>
    {options.map(([choice, label, cost]) => {
      const content = <><b>{label}</b><small>{cost}</small></>;
      return game.me ? <button type="button" key={choice} className="checkpoint-option" aria-pressed={c.myVote === choice}
        disabled={pending || !!c.myVote || game.paused || now >= c.deadline} onClick={() => vote(choice)}>{content}</button>
        : <div className="checkpoint-option" key={choice}>{content}</div>;
    })}
    <p role="status">{game.me && c.myVote && <b>{t('Vote locked.')} </b>}
      {t('Votes: {voted:number}/{total:number}', c)}</p>
    <small>{t('Vote once. Without a majority of votes cast, take the detour.')}</small>
  </section>;
}

export function CheckpointResult({ game }) {
  const { t } = useI18n();
  return game.checkpointResult ? <span className="checkpoint-result">{t(game.checkpointResult.text)}</span> : null;
}
