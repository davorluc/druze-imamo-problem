import React, { useState } from 'react';
import { Clock, Label } from './FieldDisplay.jsx';
import { DocumentReader, StampChoices } from './Documents.jsx';
import { useI18n } from './i18n.jsx';
import './puzzles.css';

const arrows = { NORTH: '↑', EAST: '→', SOUTH: '↓', WEST: '←' };
const orders = {
  sniper: 'Match all reports. Tap or drag the sight onto the post, then fire.',
  documents: 'Listen to the description, then tap the matching stamp.',
  interrupt: 'Enter each bearing in signal number order, then transmit.',
};
const confirmations = { sniper: 'Stabilize scope', documents: 'Confirm fragment', interrupt: 'Lock signal' };

function WatchPost({ post }) {
  const red = post.Flag === 'Red flag';
  return <g transform={`translate(${post.x * 4} ${post.y * 4})`} stroke="#192d29" strokeWidth="3" strokeLinejoin="round">
    <ellipse cy="31" rx="62" ry="8" fill="#22322b" opacity=".5" stroke="none" />
    {post.Landmark === 'Pine' && <path fill="#244632" d="M49 33V16H34L44 1H38L51 -27L64 1H58L68 16H53V33Z" />}
    {post.Landmark === 'Boulder' && <path fill="#96978b" d="M33 31L38 8L53 4L68 19L65 31Z" />}
    <path d="M-22 32L-19 9L20 32L19 9L-22 32M-23 -10V-56" fill="none" strokeWidth="5" />
    <path d={red ? 'M-23 -54H-60V-32H-23Z' : 'M-23 -54H-63L-52 -43L-63 -32H-23Z'} fill={red ? '#ee4930' : '#3a9adc'} stroke="white" strokeWidth="1.5" />
    {post.Mast && <path d={post.Mast === 'Dish' ? 'M21 -13V-39Q35 -28 43 -52L15 -38Z' : 'M21 -13V-57M9 -53H33M9 -45H33M9 -37H33'} fill="#fbf1d4" strokeWidth="4" />}
    <path fill="#bf9865" d="M-26 -13H26V14H-26Z" />
    <path fill="#493b30" d={post.Roof === 'Flat roof' ? 'M-32 -20H32V-12H-32Z' : 'M-33 -12L0 -34L33 -12Z'} />
    {(post.Windows === 'Two windows' ? [-12, 12] : [0]).map(x => <rect key={x} x={x - 7} y="-8" width="14" height="17" fill="#ffe18a" />)}
  </g>;
}

function Scope({ options, reports, blocked, submit }) {
  const { t } = useI18n();
  const [aim, setAim] = useState(null);
  function point(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const percent = n => Math.min(100, Math.max(0, 100 * n / rect.width));
    setAim({ x: percent(event.clientX - rect.left), y: percent(event.clientY - rect.top) });
  }
  return <>
    <div className="puzzle-sight" data-puzzle="scope" onPointerDown={event => {
      event.currentTarget.setPointerCapture(event.pointerId);
      point(event);
    }} onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) point(event); }}>
      <svg viewBox="0 0 400 400" aria-hidden="true">
        <rect width="400" height="400" fill="#9bb4ae" />
        <circle cx="198" cy="42" r="26" fill="#f6e6b4" />
        <path fill="#657e79" d="M0 70L55 16L97 61L143 9L229 84L288 25L320 57L370 6L400 53V400H0Z" />
        <path fill="#435d50" d="M0 56Q95 61 180 95T400 45V400H0Z" />
        <path fill="#75835a" d="M0 113Q80 80 220 121T400 99V400H0Z" />
        <path fill="#596f4b" d="M0 173Q65 213 210 176T400 168V400H0Z" />
        <path fill="#384f40" d="M0 308Q120 253 225 305T400 289V400H0Z" />
        <path d="M207 90C121 170 294 170 190 260S255 354 219 409" fill="none" stroke="#8db1ac" strokeWidth="19" />
        {[155, 280].map(y => <path key={y} d={`M174 ${y}h64`} stroke="#bb996b" strokeWidth="13" />)}
        {options.map(post => <WatchPost key={post.id} post={post} />)}
        {aim && <g transform={`translate(${aim.x * 4} ${aim.y * 4})`}>
          <g className="puzzle-reticle" style={{ '--drift': `${(reports.length - reports.filter(r => r.ready).length) * 4}px` }} fill="none" stroke="#fff8ce" strokeWidth="2">
            <circle r="40" /><path d="M-400 0H-8M8 0H400M0 -400V-8M0 8V400" /><circle r="3" fill="#ef5139" />
          </g>
        </g>}
      </svg>
      {options.map(post => <button className="puzzle-post" key={post.id} style={{ left: `${post.x}%`, top: `${post.y}%` }}
        aria-label={reports.map(r => t(post[r.key])).join(', ')} onClick={() => setAim({ x: post.x, y: post.y })} />)}
    </div>
    <button className="button danger" data-puzzle="fire" disabled={blocked || !aim} onClick={() => submit(aim)}>{t('Take the shot')} ⌖</button>
  </>;
}

function Signal({ count, blocked, submit }) {
  const { t } = useI18n();
  const [sequence, setSequence] = useState([]);
  const full = sequence.length === count;
  return <>
    <div className="puzzle-sequence">{Array.from({ length: count }, (_, i) => <span key={i}>{i + 1} <b>{arrows[sequence[i]] || '·'}</b></span>)}</div>
    <div className="puzzle-bearings">{Object.entries(arrows).map(([value, arrow]) => <button className="button secondary" key={value} data-bearing={value} disabled={full}
      onClick={() => setSequence([...sequence, value])}>{t(value)} <span>{arrow}</span></button>)}</div>
    <button className="button secondary" disabled={!sequence.length} onClick={() => setSequence(sequence.slice(0, -1))}>↶ {t('Undo')}</button>
    <button className="button primary" data-puzzle="send" disabled={blocked || !full} onClick={() => submit({ value: sequence })}>{t('Transmit')}</button>
  </>;
}

function Progress({ game }) {
  const { t } = useI18n();
  const { roles } = game.event.panel;
  const reports = roles.slice(1);
  const done = reports.filter(r => r.ready).length;
  return <div className="puzzle-progress" aria-live="polite">
    <strong>{t(game.event.type === 'sniper' ? 'Stability' : 'Reports')} · {done}/{reports.length}</strong>
    {roles.map(({ id, key, ready }, i) => <span key={id} className={ready ? 'confirmed' : ''}>
      {i === 0 ? '◆' : ready ? '✓' : '○'} {game.players.find(p => p.id === id)?.name} · {t(key)}
    </span>)}
  </div>;
}

export function PuzzleTV({ game, now }) {
  return <Progress game={game} />;
}

export function PuzzlePhone({ game, request, now }) {
  const { t } = useI18n();
  const { event: e, me } = game;
  const { roles, clue, options } = e.panel;
  const role = roles.find(r => r.id === me.id);
  const operator = game.players.find(p => p.id === e.operator);
  const reports = roles.slice(1);
  const blocked = game.paused || !reports.every(r => r.ready);
  const act = data => request('act', { eventId: e.id, ...data });
  const submit = data => act({ kind: 'submit', ...data });
  return <div className="puzzle-phone" key={e.id}>
    <div className="phone-section-heading"><Label>{t(role?.key || 'SUPPORT')}</Label><Clock deadline={e.deadline} now={now} compact /></div>
    <h1>{t(e.title)}</h1>
    {!role && <p>{t('Keep the channel clear. Help relay the message.')}</p>}
    {clue && <>
      <p>{t('Tell {name} your clue aloud, then confirm.', { name: operator.name })}</p>
      {e.type === 'documents' && <DocumentReader target={clue.value} />}
      <div className="puzzle-clue">{t(clue.key)} · {arrows[clue.value]} {t(clue.value)}</div>
      <button className="button primary" data-puzzle="ready" disabled={role.ready || game.paused} onClick={() => act({ kind: 'ready' })}>
        {role.ready ? `✓ ${t('Ready')}` : t(confirmations[e.type])}
      </button>
    </>}
    {me.id === e.operator && <p>{t(orders[e.type])}</p>}
    <Progress game={game} />
    {me.id === e.operator && <>
      {e.type === 'sniper' && <Scope options={options} reports={reports} blocked={blocked} submit={submit} />}
      {e.type === 'documents' && <StampChoices options={options} disabled={blocked} onChoose={value => submit({ value })} />}
      {e.type === 'interrupt' && <Signal count={reports.length} blocked={blocked} submit={submit} />}
    </>}
  </div>;
}
