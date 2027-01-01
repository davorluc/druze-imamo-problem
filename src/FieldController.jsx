import React, { useEffect, useRef, useState } from 'react';
import { GearArt } from './Art.jsx';
import { Checkpoint, CheckpointResult } from './Checkpoint.jsx';
import { Diversion, DiversionStatus } from './Diversion.jsx';
import { PuzzlePhone } from './FieldPuzzles.jsx';
import { labPress, useLabToggle } from './labHolds.js';
import { PanelPhone } from './Panels.jsx';
import { FieldSkills } from './Specialties.jsx';
import { Label, Clock, EncounterResult, lookoutFor, recentEncounterResult, routeName, gearName } from './FieldDisplay.jsx';
import { useI18n } from './i18n.jsx';
import './field.css';

export function NightController({ game, request, now }) {
  const { t } = useI18n();
  if (game.checkpoint) return <Checkpoint game={game} request={request} now={now} />;
  if (game.diversion?.eligible) return <Diversion game={game} request={request} now={now} />;
  const { me, event, players } = game;
  const training = game.phase === 'TRAINING';
  const result = recentEncounterResult(game, now);
  const missing = event?.missingGear;
  const carrier = players.find(p => p.gear === 'flare_gun');
  const medic = players.find(p => p.gear === 'medkit');
  const flare = !training && me.gear === 'flare_gun' && <button className={`button ${missing ? 'danger' : 'secondary'}`}
    disabled={me.used || !event || event.final} onClick={() => request('act', { kind: 'flare', eventId: event.id })}>
    {t(me.used ? 'Flare spent' : 'Fire emergency flare')}
  </button>;

  return <section className={`phone-night field-controller${training ? ' field-training night-mode' : ''}`}>
    {game.checkpointResult && game.completedSteps === 2 && !event ? <CheckpointResult game={game} /> : result ? <EncounterResult result={result} players={players} /> : <MiniGame key={`${event?.id || 'idle'}:${event?.stage || event?.type}`}
      game={game} request={request} now={now} training={training} emergency={missing && <div className="flare-call" role="alert">
        <strong>{t('Required equipment missing')}</strong>
        {event.final || !carrier || carrier.used ? <p>{t('Emergency bypass unavailable.')}</p> : flare || <p>{t('Call for {name} to fire the emergency flare now!', { name: carrier.name })}</p>}
      </div>} />}
    {!training && <>
      {game.completedSteps <= 1 && game.diversionResult?.playerId === me.id && <DiversionStatus game={game} now={now} />}
      <div className="phone-section-heading"><Label>{t('NIGHT / {route}', { route: routeName(me.route, t) })}</Label><Label>{game.completedSteps} / {game.totalSteps}</Label></div>
      <div className="phone-alert"><span>{t('ENEMY ALERT')}</span><b>{game.alert}%</b></div>
      {me.wounded && <div className="wounded-notice">{t('✚ You are wounded. You can still act.')} {medic && !medic.used && medic.id !== me.id && t('Ask {name} for treatment.', { name: medic.name })}</div>}
      <FieldSkills game={game} request={request} now={now} />
      <div className="phone-loadout"><Label>{t('YOUR EQUIPMENT')}</Label><strong><GearArt id={me.gear} /> {gearName(me.gear, t)}</strong>
        {!missing && flare}
        {me.gear === 'medkit' && (me.used ? <p>{t('Treatment spent.')}</p> : <>
          <p>{t('One field treatment available.')} {t(players.some(p => p.wounded) ? 'Select a wounded comrade.' : 'No one is wounded.')}</p>
          {players.filter(p => p.wounded).map(p => <button className="button secondary" key={p.id} onClick={() => request('act', { kind: 'medkit', target: p.id })}>{t('Treat {name}', { name: p.name })}</button>)}
        </>)}
      </div>
      <div className="field-log"><Label>{t('LATEST FIELD REPORT')}</Label><p>{game.log[0] && t(game.log[0].text)}</p></div>
    </>}
  </section>;
}

function MiniGame({ game, request, now, training, emergency }) {
  const { t } = useI18n();
  const { event: e, me: { assignment }, players } = game;
  if (!e) return <div className="phone-idle"><div className="radar-icon">⌖</div><Label>{t(training ? 'TRAINING' : 'KEEP MOVING')}</Label><h1>{t(training ? 'Stand by for radio practice.' : 'Stay sharp.')}</h1><p>{t('Watch this screen and listen to your squad.')}</p></div>;
  const detonation = e.stage === 'detonation';
  const role = detonation ? 'hold' : assignment?.role;
  const reading = role === 'reader' || role === 'verifier';
  const operator = players.find(p => p.id === e.operator);
  let instruction = assignment?.instruction;
  if (e.panel) {
    const Panel = ['wire', 'radio'].includes(e.type) ? PanelPhone : PuzzlePhone;
    return <div className={`phone-event role-${role}`}><Panel game={game} request={request} now={now} /></div>;
  }
  if (role === 'hold' && e.type !== 'hold') instruction = e.lookoutDone ? 'Cover secured. The operator can act now.' : 'You are the lookout. Hold until cover is confirmed.';
  if (detonation) instruction = 'Charge armed. Everyone press and hold together until detonation.';
  const heading = t(detonation ? 'FINAL / ALL PLAYERS' : role === 'operator' ? 'YOUR PANEL IS LIVE' : role?.toUpperCase() || '');
  return <div className={`phone-event role-${role}${detonation ? ' detonation' : ''}`}>
    <div className="phone-section-heading"><Label>{training ? t('TRAINING / {role}', { role: heading }) : heading}</Label>
      {e.deadline != null && <Clock deadline={e.deadline} now={now} compact />}
    </div>
    <h1>{t(e.title)}</h1>
    {emergency || <>
      <div className="assignment-instruction"><Label>{t(reading ? 'READ THIS ALOUD — DO NOT SHOW YOUR SCREEN' : 'YOUR ORDERS')}</Label><p>{instruction && t(instruction)}</p></div>
      {role === 'operator' && e.type === 'radio' && <RadioPanel game={game} request={request} />}
      {role === 'hold' && <HoldPanel key={`${game.phase}:${game.paused}`} game={game} request={request} now={now} detonation={detonation} />}
      {reading && <div className="reader-footer"><span>↗</span><p>{t('Find {name}. They have the controls. You have the answer.', { name: operator?.name ?? '' })}</p></div>}
      {role === 'support' && <p className="field-note">{t('Keep the channel clear. Help relay the message.')}</p>}
    </>}
  </div>;
}

function pulse(pattern = 10) {
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(pattern);
}

// The request layer owns the error message; echo a rejected action on the instrument.
function useFault() {
  const [fault, setFault] = useState(false);
  useEffect(() => {
    if (!fault) return;
    const timer = setTimeout(() => setFault(false), 650);
    return () => clearTimeout(timer);
  }, [fault]);
  return [fault, () => { setFault(true); pulse([28, 50, 28]); }];
}

function RadioPanel({ game, request }) {
  const { t, locale } = useI18n();
  const e = game.event;
  const lookout = lookoutFor(game);
  const [frequency, setFrequency] = useState(450);
  const [pin, setPin] = useState('');
  const [sending, setSending] = useState(false);
  const [fault, reject] = useFault();
  function tune(next, fine = false) {
    if (fine || Math.floor(next / 10) !== Math.floor(frequency / 10)) pulse(6);
    setFrequency(next);
  }
  const needsPin = e.verifier || game.me.assignment.needsPin;
  const blocked = sending || (lookout && !e.lookoutDone) || (needsPin && pin.length !== 3);
  async function submit() {
    if (blocked) return;
    setSending(true);
    pulse(18);
    try {
      if (await request('act', { kind: 'submit', eventId: e.id, pin, value: frequency }) === null) reject();
    }
    finally { setSending(false); }
  }
  const frequencyText = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(frequency / 10);
  return <div className={`machine-panel${fault ? ' fault' : ''}`}>
    <div className="instrument-plate" aria-hidden="true"><i className={`pilot${!blocked ? ' lit' : ''}`} />{t(fault ? 'CHECK INPUT' : sending ? 'SENDING' : blocked ? 'STANDBY' : 'READY')}</div>

    <div className="frequency-display">
      <label htmlFor="frequency">{t('TUNE FREQUENCY')}</label>
      {frequencyText} <small>MHz</small>
      <div className="dial-scale" aria-hidden="true"><i style={{ left: `${frequency-400}%` }} /></div>
      <div className="range-labels" aria-hidden="true">{[40,42,44,46,48,50].map(n => <span key={n}>{n}</span>)}</div>
    </div>
    <input id="frequency" type="range" min="400" max="500" value={frequency} aria-valuetext={`${frequencyText} MHz`} onChange={ev => tune(Number(ev.target.value))} />
    <div className="fine-tune"><button aria-label={t('Decrease frequency')} disabled={frequency === 400} onClick={() => tune(frequency-1, true)}>−</button><span>{t('FINE TUNE / 0.1 MHz')}</span><button aria-label={t('Increase frequency')} disabled={frequency === 500} onClick={() => tune(frequency+1, true)}>+</button></div>
    {needsPin && <div className="pin-row"><label htmlFor="pin">{t('SECOND READER’S CODE')}</label>
      <input id="pin" inputMode="numeric" autoComplete="off" enterKeyHint="done" maxLength={3} value={pin} placeholder="000"
        onFocus={ev => ev.currentTarget.select()} onKeyDown={ev => { if (ev.key === 'Enter') ev.currentTarget.blur(); }}
        onChange={ev => {
          const digits = ev.target.value.replace(/\D/g, '');
          setPin(digits);
          if (digits.length === 3) ev.currentTarget.blur();
        }} />
    </div>}
    {lookout && <p className={`cover-status${e.lookoutDone ? ' secured' : ''}`} role="status">{e.lookoutDone ? t('✓ Cover secured') : t('Waiting for {name} to secure cover', { name: lookout.name })}</p>}
    <button className="button primary" disabled={blocked} onClick={submit}>{t('Transmit identification')} <span aria-hidden="true">↗</span></button>
  </div>;
}

function Searchlight() {
  return <svg className="searchlight" viewBox="0 0 300 86" aria-hidden="true">
    <path fill="#526652" d="M0 50l54-28 63 29 31-10 54 21 98-30v54H0Z" />
    <path fill="#1a2a24" d="M0 60l61-16 81 20 88-12 70 13v21H0Z" />
    <g stroke="#101d19" strokeWidth="4" fill="#101d19">
      <path d="M32 24h28v10H32ZM28 19L46 9l18 10ZM34 34l-6 40 30-40 6 40-30-40" />
      <path d="M0 72h300M0 81h300" />
    </g>
    <path className="light-beam" fill="#fff5a33d" d="M56 24L300 2v84L56 29Z" />
    <circle cx="56" cy="26" r="4" fill="#fff5b9" />
    <g className="sentry" fill="#101815" stroke="#101815" strokeLinecap="round">
      <circle cx="152" cy="20" r="8" /><path d="M140 20q8-21 22-6Z" />
      <path strokeWidth="15" d="M159 31l9 18" />
      <path strokeWidth="7" fill="none" d="M162 34l-10 11-15-6M168 49l-17 6-6 17M167 50l7 16h16" />
    </g>
    <path fill="#101815" d="M94 86V58h18V47h23v39ZM180 86V55l26-10 8 13 30 8v20Z" />
    <path stroke="#827e55" strokeWidth="2" d="M95 59h16m2-11h21m47 8 24-10" />
  </svg>;
}

function HoldPanel({ game, request, now, detonation }) {
  const { t, locale } = useI18n();
  const { event: e, players, speed } = game;
  const secured = e.type !== 'hold' && e.lookoutDone;
  const duration = 3000 * speed;
  const [holding, setHolding] = useState(false);
  const [fault, reject] = useFault();
  const active = useRef(null);
  const toggle = useLabToggle(game, active, press, release);
  const waiting = e.participants.filter(id => !e.holds.includes(id));
  const together = !waiting.length && holding;
  // Use the server timestamp of the last press, not a separate clock on each phone.
  const start = together ? Math.max(...Object.values(e.holdStartedAt)) : null;
  const progress = secured ? 1 : together && start != null ? Math.min(1, Math.max(0, (now - start) / duration)) : 0;

  async function press(source) {
    if (secured || active.current !== null) return;
    active.current = source;
    setHolding(true);
    pulse(detonation ? 25 : 12);
    const result = await request('act', { kind: 'hold', eventId: e.id, down: true });
    if (result === null && active.current === source) {
      release(source);
      reject();
    }
  }
  function release(source) {
    if (active.current === null || source !== active.current) return;
    active.current = null;
    setHolding(false);
    request('act', { kind: 'hold', eventId: e.id, down: false });
  }
  useEffect(() => {
    if (secured && active.current === labPress) release(labPress);
  }, [secured]);
  useEffect(() => {
    function cancel() { release(active.current); }
    function blur() { if (active.current !== labPress) cancel(); }
    function visibility() { if (document.hidden) cancel(); }
    window.addEventListener('blur', blur);
    window.addEventListener('pagehide', cancel);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('blur', blur);
      window.removeEventListener('pagehide', cancel);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [e.id]);
  const group = e.participants.length > 1;
  const remaining = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(Math.ceil((1 - progress) * duration / 100) / 10);
  return <>
    <button className={`hold-button${holding ? ' holding' : ''}${secured ? ' secured' : ''}${fault ? ' fault' : ''}`} style={{ '--progress': progress }}
      aria-pressed={holding} aria-disabled={secured} onContextMenu={ev => ev.preventDefault()}
      onPointerDown={ev => {
        if (ev.button !== 0 || active.current !== null || secured) return;
        ev.preventDefault();
        ev.currentTarget.setPointerCapture(ev.pointerId);
        press(ev.pointerId);
      }}
      onPointerUp={ev => release(ev.pointerId)} onPointerCancel={ev => release(ev.pointerId)} onLostPointerCapture={ev => release(ev.pointerId)}
      onKeyDown={ev => { if ([' ', 'Enter'].includes(ev.key)) { ev.preventDefault(); if (!ev.repeat) press(ev.key); } }}
      onKeyUp={ev => { if ([' ', 'Enter'].includes(ev.key)) { ev.preventDefault(); release(ev.key); } }} onBlur={() => release(active.current)}
      {...toggle}>
      {detonation ? <i className="plunger" aria-hidden="true" /> : <Searchlight />}
      <span>{t(secured ? '✓ COVER SECURED' : detonation ? holding ? 'HOLD STEADY…' : 'HOLD TO DETONATE' : holding ? 'STAY DOWN…' : 'PRESS & HOLD')}</span>
      <small>{secured ? t('YOU CAN RELEASE') : progress === 1 ? t('KEEP HOLDING · CONFIRMING…') : t(group ? '{seconds} SECONDS TOGETHER' : '{seconds} SECONDS', { seconds: remaining })}</small>
    </button>
    {!secured && <div className="hold-feedback" role="status">
      {group && <div className="relay-lamps" aria-hidden="true">{e.participants.map(id => <i key={id} className={`pilot${e.holds.includes(id) ? ' lit' : ''}`} />)}</div>}
      <strong>{group ? t('{count} / {total} comrades holding', { count: e.holds.length, total: e.participants.length }) : t(holding ? 'Holding cover…' : 'Ready to take cover')}</strong>
      {group && waiting.length > 0 && <p>{t('Not holding: {names}', { names: waiting.map(id => players.find(p => p.id === id)?.name).join(', ') })}</p>}
      <p className="field-note">{t(group ? 'Everyone must hold together. Releasing resets group progress.' : 'Keep holding until confirmed.')}</p>
    </div>}
  </>;
}
