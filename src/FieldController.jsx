import React, { useEffect, useRef, useState } from 'react';
import { GearArt } from './Art.jsx';
import { Checkpoint, CheckpointResult } from './Checkpoint.jsx';
import { Diversion, DiversionStatus } from './Diversion.jsx';
import { DocumentReader, StampChoices } from './Documents.jsx';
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
      {me.wounded && <div className="wounded-notice">{t('✚ You are wounded. You can still act.')} {!medic ? t('No medic in the squad.') : medic.used ? t('Treatment spent.') : medic.id === me.id ? t('You can treat yourself.') : t('Ask {name} for treatment.', { name: medic.name })}</div>}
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
  if (e.type === 'documents' && role === 'operator') instruction = 'Listen to the description, then tap the matching stamp.';
  if (role === 'hold' && e.type !== 'hold') instruction = e.lookoutDone ? 'Cover secured. The operator can act now.' : 'You are the lookout. Hold until cover is confirmed.';
  if (detonation) instruction = 'Charge armed. Everyone press and hold together until detonation.';
  const heading = t(detonation ? 'FINAL / ALL PLAYERS' : role === 'operator' ? 'YOUR PANEL IS LIVE' : role?.toUpperCase() || '');
  return <div className={`phone-event role-${role}${detonation ? ' detonation' : ''}`}>
    <div className="phone-section-heading"><Label>{training ? t('TRAINING / {role}', { role: heading }) : heading}</Label>
      {e.deadline != null && <Clock deadline={e.deadline} now={now} compact />}
    </div>
    <h1>{t(e.title)}</h1>
    {emergency || <>
      {e.type === 'documents' && role === 'reader' ? <DocumentReader target={assignment.target} name={operator?.name} /> :
        <div className="assignment-instruction"><Label>{t(reading ? 'READ THIS ALOUD — DO NOT SHOW YOUR SCREEN' : 'YOUR ORDERS')}</Label><p>{instruction && t(instruction)}</p></div>}
      {role === 'operator' && <OperatorPanel game={game} request={request} />}
      {role === 'hold' && <HoldPanel key={String(game.paused)} game={game} request={request} now={now} detonation={detonation} />}
      {reading && e.type !== 'documents' && <div className="reader-footer"><span>↗</span><p>{t('Find {name}. They have the controls. You have the answer.', { name: operator?.name ?? '' })}</p></div>}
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

function Wire({ color, selected, onSelect }) {
  const { t } = useI18n();
  const cable = selected ? 'M9 21 C34 21 48 4 74 12 M106 30 C132 38 146 21 171 21' : 'M9 21 C80 -9 100 51 171 21';
  return <button aria-label={t(`Select ${color} wire`)} aria-pressed={selected} className={`wire ${color}${selected ? ' cut' : ''}`} onClick={onSelect}>
    <svg viewBox="0 0 180 42" aria-hidden="true" fill="none">
      {selected && <g stroke="#fda662" strokeWidth="2"><path d="M72 10l14 3m-14 0 12 4m-12-1 10 4M108 32l-14-3m14 0-12-4m12 1-10-4" /></g>}
      <path d={cable} stroke="#080d0b" strokeWidth="15" />
      <path d={cable} stroke="currentColor" strokeWidth="12" />
      <path d={cable} stroke="#0005" strokeWidth="4" transform="translate(0 4)" />
      <path d={cable} stroke="#fff7" strokeWidth="2" transform="translate(0 -3)" />
      {[9,171].map(cx => <g key={cx}><circle cx={cx} cy="21" r="8" fill="#a49266" stroke="#141711" strokeWidth="2" /><path d={`M${cx-4} 24l8-6`} stroke="#352e21" strokeWidth="3" /></g>)}
    </svg>
    <b>{selected && '✓ '}{t(color.toUpperCase())}</b>
  </button>;
}

function Scope({ x, y }) {
  const { t } = useI18n();
  return <div className="scope">
    <svg viewBox="0 0 240 110" aria-hidden="true">
      <circle cx="166" cy="26" r="16" fill="#e7eab5" />
      <path fill="#798f70" d="M0 43l40-19 38 24 28-9 38 15 58-30 38 12v74H0Z" />
      <path fill="#435f4c" d="M0 50l56 18 32-14 72 13 80-24v67H0Z" />
      <g fill="#233d34" stroke="#233d34" strokeWidth="3">
        <path d="M81 43h30L96 35ZM84 45h24v10H84Z" />
        <path fill="none" d="M86 54l-6 31 26-30 5 30-25-30M96 36V20M0 70q65 17 117 4t123-6" />
        <path stroke="#eadd93" strokeDasharray="4 3" d="M88 49h16" />
        {[16,33,49,145,188,204,225].map(cx => <path key={cx} transform={`translate(${cx} ${cx%11})`} d="M0 42l-9 21h5l-9 14h26L4 63h5Z" />)}
        <path d="M0 74q64 16 140 2t100 0v34H0Z" />
      </g>
      <g className="reticle" style={{ transform: `translate(${120+(x-5)*17}px, ${55-(y-5)*8}px)` }} fill="none" stroke="#fff2ae">
        <circle r="15" /><circle r="2" fill="#fff2ae" />
        <path d="M-200 0h195M5 0h195M0-95v90M0 5v90" />
        <path strokeWidth="5" strokeDasharray="1 7" d="M-40 0h34M8 0h34M0-40v34M0 8v34" />
      </g>
    </svg>
    <small>{t('W {x} / E {y}', { x, y })}</small>
  </div>;
}

function OperatorPanel({ game, request }) {
  const { t, locale } = useI18n();
  const e = game.event;
  const lookout = lookoutFor(game);
  const [value, setValue] = useState('');
  const [frequency, setFrequency] = useState(450);
  const [x, setX] = useState(5);
  const [y, setY] = useState(5);
  const [pin, setPin] = useState('');
  const [sending, setSending] = useState(false);
  const [fault, reject] = useFault();
  function tune(next, fine = false) {
    if (fine || Math.floor(next / 10) !== Math.floor(frequency / 10)) pulse(6);
    setFrequency(next);
  }
  const needsPin = e.verifier || game.me.assignment.needsPin;
  const blocked = sending || (lookout && !e.lookoutDone) || (needsPin && pin.length !== 3) || (e.type === 'wire' && !value);
  async function submit(data) {
    if (blocked) return;
    setSending(true);
    pulse(18);
    try {
      if (await request('act', { kind: 'submit', eventId: e.id, pin, ...data }) === null) reject();
    }
    finally { setSending(false); }
  }
  const frequencyText = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(frequency / 10);
  return <div className={`machine-panel${fault ? ' fault' : ''}`}>
    <div className="instrument-plate" aria-hidden="true"><i className={`pilot${!blocked ? ' lit' : ''}`} />{t(fault ? 'CHECK INPUT' : sending ? 'SENDING' : blocked ? 'STANDBY' : 'READY')}</div>
    {e.type === 'documents' && <StampChoices options={e.options} disabled={blocked} onChoose={value => submit({ value })} />}
    {e.type === 'wire' && <>
      <Label>{t(e.final ? 'SELECT A WIRE / THEN ARM' : 'SELECT A WIRE / THEN DISABLE ALARM')}</Label>
      <div className="wire-panel">{['red','blue','yellow','green'].map(color => <Wire key={color} color={color} selected={value === color} onSelect={() => { pulse(14); setValue(color); }} />)}</div>
    </>}
    {e.type === 'radio' && <>
      <div className="frequency-display">
        <label htmlFor="frequency">{t('TUNE FREQUENCY')}</label>
        {frequencyText} <small>MHz</small>
        <div className="dial-scale" aria-hidden="true"><i style={{ left: `${frequency-400}%` }} /></div>
        <div className="range-labels" aria-hidden="true">{[40,42,44,46,48,50].map(n => <span key={n}>{n}</span>)}</div>
      </div>
      <input id="frequency" type="range" min="400" max="500" value={frequency} aria-valuetext={`${frequencyText} MHz`} onChange={ev => tune(Number(ev.target.value))} />
      <div className="fine-tune"><button aria-label={t('Decrease frequency')} disabled={frequency === 400} onClick={() => tune(frequency-1, true)}>−</button><span>{t('FINE TUNE / 0.1 MHz')}</span><button aria-label={t('Increase frequency')} disabled={frequency === 500} onClick={() => tune(frequency+1, true)}>+</button></div>
    </>}
    {e.type === 'sniper' && <>
      <Scope x={x} y={y} />
      <label htmlFor="windage">{t('WINDAGE / {x}', { x })}</label><input id="windage" type="range" min="1" max="9" value={x} onChange={ev => { pulse(6); setX(Number(ev.target.value)); }} />
      <label htmlFor="elevation">{t('ELEVATION / {y}', { y })}</label><input id="elevation" type="range" min="1" max="9" value={y} onChange={ev => { pulse(6); setY(Number(ev.target.value)); }} />
    </>}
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
    {e.type === 'wire' && <button className="button danger" disabled={blocked} onClick={() => submit({ value })}>{t(e.final ? 'Arm detonator' : 'Disable alarm')} <span aria-hidden="true">⚡</span></button>}
    {e.type === 'radio' && <button className="button primary" disabled={blocked} onClick={() => submit({ value: frequency })}>{t('Transmit identification')} <span aria-hidden="true">↗</span></button>}
    {e.type === 'sniper' && <button className="button danger" disabled={blocked} onClick={() => submit({ x, y })}>{t('Take the shot')} <span aria-hidden="true">⌖</span></button>}
    {e.type === 'interrupt' && <><Label>{t('RELAY THE ENEMY APPROACH DIRECTION')}</Label><div className="direction-grid">{['NORTH','EAST','SOUTH','WEST'].map(direction => <button className={`button secondary bearing-${direction}`} key={direction} disabled={blocked} onClick={() => submit({ value: direction })}>{t(direction)}</button>)}</div></>}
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
    function cancel() { release(active.current); }
    function visibility() { if (document.hidden) cancel(); }
    window.addEventListener('blur', cancel);
    window.addEventListener('pagehide', cancel);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('blur', cancel);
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
      onKeyUp={ev => { if ([' ', 'Enter'].includes(ev.key)) { ev.preventDefault(); release(ev.key); } }} onBlur={() => release(active.current)}>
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
