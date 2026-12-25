import React, { useEffect, useRef, useState } from 'react';
import { GEAR } from '../shared/content.js';
import { Label, Clock, EncounterResult, lookoutFor, recentEncounterResult, routeName, gearName } from './FieldDisplay.jsx';
import './field.css';

export function NightController({ game, request, now }) {
  const { me, event, players } = game;
  const training = game.phase === 'TRAINING';
  const result = recentEncounterResult(game, now);
  const missing = event?.missingGear;
  const carrier = players.find(p => p.gear === 'flare_gun');
  const medic = players.find(p => p.gear === 'medkit');
  const flare = !training && me.gear === 'flare_gun' && <button className={`button ${missing ? 'danger' : 'secondary'}`}
    disabled={me.used || !event || event.final} onClick={() => request('act', { kind: 'flare', eventId: event.id })}>
    {me.used ? 'Flare spent' : 'Fire emergency flare'}
  </button>;

  return <section className={`phone-night field-controller${training ? ' field-training night-mode' : ''}`}>
    {result ? <EncounterResult result={result} /> : <MiniGame key={`${event?.id || 'idle'}:${event?.stage || event?.type}`}
      game={game} request={request} now={now} training={training} emergency={missing && <div className="flare-call" role="alert">
        <strong>Required equipment missing</strong>
        {event.final || !carrier || carrier.used ? <p>Emergency bypass unavailable.</p> : flare || <p>Call for {carrier.name} to fire the emergency flare now!</p>}
      </div>} />}
    {!training && <>
      <div className="phone-section-heading"><Label>NIGHT / {routeName(me.route)}</Label><Clock deadline={game.deadline} now={now} compact /></div>
      <div className="phone-alert"><span>ENEMY ALERT</span><b>{game.alert}%</b></div>
      {me.wounded && <div className="wounded-notice">✚ You are wounded. You can still act. {!medic ? 'No medic in the squad.' : medic.used ? 'Treatment spent.' : medic.id === me.id ? 'You can treat yourself.' : `Ask ${medic.name} for treatment.`}</div>}
      <div className="phone-loadout"><Label>YOUR EQUIPMENT</Label><strong>{GEAR.find(g => g.id === me.gear)?.icon} {gearName(me.gear)}</strong>
        {!missing && flare}
        {me.gear === 'medkit' && (me.used ? <p>Treatment spent.</p> : <>
          <p>One field treatment available. {players.some(p => p.wounded) ? 'Select a wounded comrade.' : 'No one is wounded.'}</p>
          {players.filter(p => p.wounded).map(p => <button className="button secondary" key={p.id} onClick={() => request('act', { kind: 'medkit', target: p.id })}>Treat {p.name}</button>)}
        </>)}
      </div>
      <div className="field-log"><Label>LATEST FIELD REPORT</Label><p>{game.log[0]?.text}</p></div>
    </>}
  </section>;
}

function MiniGame({ game, request, now, training, emergency }) {
  const { event: e, me: { assignment }, players } = game;
  if (!e) return <div className="phone-idle"><div className="radar-icon">⌖</div><Label>{training ? 'TRAINING' : 'KEEP MOVING'}</Label><h1>{training ? 'Stand by for radio practice.' : 'Stay sharp.'}</h1><p>Watch this screen and listen to your squad.</p></div>;
  const detonation = e.stage === 'detonation';
  const role = detonation ? 'hold' : assignment?.role;
  const reading = role === 'reader' || role === 'verifier';
  const operator = players.find(p => p.id === e.operator);
  let instruction = assignment?.instruction;
  if (role === 'hold' && e.type !== 'hold') instruction = e.lookoutDone ? 'Cover secured. The operator can act now.' : 'You are the lookout. Hold until cover is confirmed.';
  if (detonation) instruction = 'Charge armed. Everyone press and hold together until detonation.';
  return <div className={`phone-event role-${role}${detonation ? ' detonation' : ''}`}>
    <div className="phone-section-heading"><Label>{training && 'TRAINING / '}{detonation ? 'FINAL / ALL PLAYERS' : role === 'operator' ? 'YOUR PANEL IS LIVE' : role?.toUpperCase()}</Label>
      {e.deadline != null && <Clock deadline={e.deadline} now={now} compact />}
    </div>
    <h1>{e.title}</h1>
    {emergency || <>
      <div className="assignment-instruction"><Label>{reading ? 'READ THIS ALOUD — DO NOT SHOW YOUR SCREEN' : 'YOUR ORDERS'}</Label><p>{instruction}</p></div>
      {role === 'operator' && <OperatorPanel game={game} request={request} />}
      {role === 'hold' && <HoldPanel key={String(game.paused)} game={game} request={request} now={now} detonation={detonation} />}
      {reading && <div className="reader-footer"><span>↗</span><p>Find <b>{operator?.name}</b>. They have the controls. You have the answer.</p></div>}
      {role === 'support' && <p className="field-note">Keep the channel clear. Help relay the message.</p>}
    </>}
  </div>;
}

function OperatorPanel({ game, request }) {
  const e = game.event;
  const lookout = lookoutFor(game);
  const [value, setValue] = useState('');
  const [frequency, setFrequency] = useState(450);
  const [x, setX] = useState(5);
  const [y, setY] = useState(5);
  const [pin, setPin] = useState('');
  const [sending, setSending] = useState(false);
  const needsPin = e.verifier || game.me.assignment.needsPin;
  const blocked = sending || (lookout && !e.lookoutDone) || (needsPin && pin.length !== 3) || (e.type === 'wire' && !value);
  async function submit(data) {
    if (blocked) return;
    setSending(true);
    try { await request('act', { kind: 'submit', eventId: e.id, pin, ...data }); }
    finally { setSending(false); }
  }
  return <div className="machine-panel">
    {e.type === 'wire' && <>
      <Label>SELECT A WIRE / THEN {e.final ? 'ARM' : 'DISABLE ALARM'}</Label>
      <div className="wire-panel">{['red','blue','yellow','green'].map(color => <button aria-label={`Select ${color} wire`} aria-pressed={value === color} key={color} className={`wire ${color} ${value === color ? 'cut' : ''}`} onClick={() => setValue(color)}><span /><b>{color.toUpperCase()}</b><span>{value === color ? '✂' : '─'}</span></button>)}</div>
    </>}
    {e.type === 'radio' && <>
      <div className="frequency-display">{(frequency/10).toFixed(1)} <small>MHz</small></div>
      <label htmlFor="frequency">TUNE FREQUENCY</label>
      <input id="frequency" type="range" min="400" max="500" value={frequency} aria-valuetext={`${(frequency/10).toFixed(1)} MHz`} onChange={ev => setFrequency(Number(ev.target.value))} />
      <div className="range-labels"><span>40.0</span><span>50.0 MHz</span></div>
      <div className="fine-tune"><button aria-label="Decrease frequency" disabled={frequency === 400} onClick={() => setFrequency(frequency-1)}>−</button><span>FINE TUNE / 0.1 MHz</span><button aria-label="Increase frequency" disabled={frequency === 500} onClick={() => setFrequency(frequency+1)}>+</button></div>
    </>}
    {e.type === 'sniper' && <>
      <div className="scope"><span>⌖</span><small>W {x} / E {y}</small></div>
      <label htmlFor="windage">WINDAGE / {x}</label><input id="windage" type="range" min="1" max="9" value={x} onChange={ev => setX(Number(ev.target.value))} />
      <label htmlFor="elevation">ELEVATION / {y}</label><input id="elevation" type="range" min="1" max="9" value={y} onChange={ev => setY(Number(ev.target.value))} />
    </>}
    {needsPin && <div className="pin-row"><label htmlFor="pin">SECOND READER’S CODE</label>
      <input id="pin" inputMode="numeric" autoComplete="off" enterKeyHint="done" maxLength={3} value={pin} placeholder="000"
        onFocus={ev => ev.currentTarget.select()} onKeyDown={ev => { if (ev.key === 'Enter') ev.currentTarget.blur(); }}
        onChange={ev => {
          const digits = ev.target.value.replace(/\D/g, '');
          setPin(digits);
          if (digits.length === 3) ev.currentTarget.blur();
        }} />
    </div>}
    {lookout && <p className={`cover-status${e.lookoutDone ? ' secured' : ''}`} role="status">{e.lookoutDone ? '✓ Cover secured' : `Waiting for ${lookout.name} to secure cover`}</p>}
    {e.type === 'wire' && <button className="button danger" disabled={blocked} onClick={() => submit({ value })}>{e.final ? 'Arm detonator' : 'Disable alarm'} <span aria-hidden="true">⚡</span></button>}
    {e.type === 'radio' && <button className="button primary" disabled={blocked} onClick={() => submit({ value: frequency })}>Transmit identification <span aria-hidden="true">↗</span></button>}
    {e.type === 'sniper' && <button className="button danger" disabled={blocked} onClick={() => submit({ x, y })}>Take the shot <span aria-hidden="true">⌖</span></button>}
    {e.type === 'interrupt' && <><Label>RELAY THE ENEMY APPROACH DIRECTION</Label><div className="direction-grid">{['NORTH','EAST','SOUTH','WEST'].map(direction => <button className="button secondary" key={direction} disabled={blocked} onClick={() => submit({ value: direction })}>{direction}</button>)}</div></>}
  </div>;
}

function HoldPanel({ game, request, now, detonation }) {
  const { event: e, players, speed } = game;
  const secured = e.type !== 'hold' && e.lookoutDone;
  const duration = 3000 * speed;
  const [holding, setHolding] = useState(false);
  const active = useRef(null);
  const waiting = e.participants.filter(id => !e.holds.includes(id));
  const together = !waiting.length && holding;
  // Use the server timestamp of the last press, not a separate clock on each phone.
  const start = together ? Math.max(...Object.values(e.holdStartedAt)) : null;
  const progress = secured ? 1 : together && start != null ? Math.min(1, Math.max(0, (now - start) / duration)) : 0;

  function press(source) {
    if (secured || active.current !== null) return;
    active.current = source;
    setHolding(true);
    request('act', { kind: 'hold', eventId: e.id, down: true });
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
  const remaining = Math.ceil((1 - progress) * duration / 100) / 10;
  return <>
    <button className={`hold-button${holding ? ' holding' : ''}${secured ? ' secured' : ''}`} style={{ '--progress': progress }}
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
      <span>{secured ? '✓ COVER SECURED' : detonation ? holding ? 'HOLD STEADY…' : 'HOLD TO DETONATE' : holding ? 'STAY DOWN…' : 'PRESS & HOLD'}</span>
      <small>{secured ? 'YOU CAN RELEASE' : progress === 1 ? 'KEEP HOLDING · CONFIRMING…' : `${remaining} SECONDS${group ? ' TOGETHER' : ''}`}</small>
    </button>
    {!secured && <div className="hold-feedback" role="status">
      <strong>{group ? `${e.holds.length} / ${e.participants.length} comrades holding` : holding ? 'Holding cover…' : 'Ready to take cover'}</strong>
      {group && waiting.length > 0 && <p>Not holding: {waiting.map(id => players.find(p => p.id === id)?.name).join(', ')}</p>}
      <p className="field-note">{group ? 'Everyone must hold together. Releasing resets group progress.' : 'Keep holding until confirmed.'}</p>
    </div>}
  </>;
}
