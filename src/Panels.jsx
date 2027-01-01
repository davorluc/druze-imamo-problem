import React, { useEffect, useRef, useState } from 'react';
import { labPress, useLabToggle } from './labHolds.js';
import { Clock, Label } from './FieldDisplay.jsx';
import { Portrait } from './Art.jsx';
import { useI18n } from './i18n.jsx';
import './panels.css';

const radioRoles = { operator: 'Radio operator', reader: 'Frequency reader', auth: 'Authenticator', antenna: 'Antenna', caller: 'Callsign relay', scout: 'Bearing scout' };
const wireRoles = { operator: 'Wire cutter', reader: 'Symbol reader', color: 'Color reader', power: 'Power switch', symbolKey: 'Symbol key', colorKey: 'Color key' };
const symbols = { circle: '●', triangle: '▲', square: '■' };
const symbolNames = { circle: 'Circle', triangle: 'Triangle', square: 'Square' };

function useCrew(game) {
  const { t } = useI18n();
  const { panel, type } = game.event;
  const radio = type === 'radio';
  const player = role => game.players.find(p => p.id === panel.roles[role]);
  const name = role => player(role)?.name;
  const title = role => t((radio ? radioRoles : wireRoles)[role]);
  const gate = radio ? 'antenna' : 'power';
  const status = panel.ready ? t(radio ? 'Signal locked' : 'Power isolated') : t(radio ? 'Align the antenna' : 'Hold the switch');
  return { t, panel, radio, player, name, title, gate, status };
}

function Mark({ symbol, color, t }) {
  return symbol ? <><span aria-hidden="true">{symbols[symbol]}</span> {t(symbolNames[symbol])}</> :
    <><i className={`sp-cable sp-${color}`} /> {t(color)}</>;
}

function Relay({ crew }) {
  const { t, name, panel: { role, roles, clue: c } } = crew;
  const tell = target => t('Say aloud to {name}', { name: name(target) });
  function message(target, value) {
    return <div className="sp-message"><Label>{tell(target)}</Label><strong>{value}</strong></div>;
  }
  if (c.responses) return <>
    <p>{t('Ask {name} for the callsign.', { name: name(roles.caller ? 'caller' : 'operator') })}</p>
    <b>{t('Tell {name} the matching reply.', { name: name('operator') })}</b>
    <div className="sp-book">{Object.entries(c.responses).map(([key, value]) =>
      <div key={key} data-call-row={key} data-response={value}>{key} → <strong>{value}</strong></div>)}</div>
  </>;
  if (c.symbols || c.colors) return <>
    <p>{t('Ask {name} for the code.', { name: name(c.symbols ? 'symbolKey' : 'colorKey') })}</p>
    <b>{t('Tell {name} the matching result.', { name: name('operator') })}</b>
    <div className="sp-book">{Object.entries(c.symbols || c.colors).map(([key, value]) =>
      <div key={key} data-symbol-row={c.symbols && key} data-symbol={c.symbols?.[key]} data-color-row={c.colors && key} data-color={c.colors?.[key]}>
        {key} → <strong><Mark t={t} symbol={c.symbols?.[key]} color={c.colors?.[key]} /></strong>
      </div>)}</div>
  </>;
  return <>
    {c.frequency && message('operator', `${c.frequency} MHz`)}
    {c.bearing && message('antenna', `${c.bearing}°`)}
    {role === 'caller' && message('auth', c.call)}
    {c.symbolCode && message('reader', c.symbolCode)}
    {c.colorCode && message('color', c.colorCode)}
    {(c.symbol || c.color) && message('operator', <Mark t={t} symbol={c.symbol} color={c.color} />)}
  </>;
}

function Antenna({ crew, send }) {
  const { panel, name, t } = crew;
  return <>
    <p>{t('Ask {name} for the bearing. Tap that angle.', { name: name(panel.roles.scout ? 'scout' : 'reader') })}</p>
    <div className="sp-compass">{panel.bearings.map(b => <button key={b} data-bearing-choice={b} aria-pressed={panel.dial === b}
      onClick={() => send({ kind: 'align', bearing: b })}><span style={{ transform: `rotate(${b}deg)` }}>↑</span>{b}°</button>)}</div>
    {panel.dial && !panel.ready && <p role="alert">{t('No signal. Check the bearing.')}</p>}
  </>;
}

function Power({ crew, send, game }) {
  const { panel, t, name } = crew;
  const held = useRef(null);
  const toggle = useLabToggle(game, held, key => change(key, true), key => change(key, false));
  function change(key, active) {
    if (active ? held.current !== null : held.current !== key || key === null) return;
    held.current = active ? key : null;
    const result = send({ kind: 'power', active });
    if (key === labPress && active) result.then(reply => {
      if (reply === null && held.current === key) held.current = null;
    });
  }
  useEffect(() => {
    const release = () => change(held.current, false);
    const blur = () => { if (held.current !== labPress) release(); };
    window.addEventListener('blur', blur);
    const hide = () => { if (held.current === labPress) release(); };
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', release);
    return () => {
      window.removeEventListener('blur', blur);
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', release);
    };
  }, []);
  return <>
    <p>{t('Hold until {name} cuts the wire. Releasing restores power.', { name: name('operator') })}</p>
    <button className="sp-power" data-panel-power aria-pressed={panel.ready} onContextMenu={e => e.preventDefault()}
      onPointerDown={e => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        change(e.pointerId, true);
      }} onPointerUp={e => change(e.pointerId, false)} onPointerCancel={e => change(e.pointerId, false)}
      onLostPointerCapture={e => change(e.pointerId, false)} onBlur={() => change(held.current, false)}
      onKeyDown={e => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); change(e.key, true); } }}
      onKeyUp={e => change(e.key, false)} {...toggle}>ϟ {t(panel.ready ? 'Keep holding' : 'Hold to isolate power')}</button>
  </>;
}

function Operator({ crew, send, paused }) {
  const { t, panel, radio, name, title } = crew;
  const [frequency, tune] = useState('');
  const [response, reply] = useState('');
  const [wire, select] = useState(null);
  const [busy, setBusy] = useState(false);
  const label = role => <Label>{title(role)} · {name(role)}</Label>;
  const selected = radio ? frequency && response : wire;
  async function confirm() {
    setBusy(true);
    try { await send(radio ? { kind: 'submit', frequency, response } : { kind: 'submit', value: wire.id }); }
    finally { setBusy(false); }
  }
  return <>
    {radio ? <>
      {panel.clue.call && <p>{t('Say aloud to {name}', { name: name('auth') })}: <strong>{panel.clue.call}</strong></p>}
      <p>{t('Select the frequency and reply, then confirm.')}</p>
      {label('reader')}
      <div className="sp-options">{panel.frequencies.map(f => <button key={f} data-frequency-choice={f} aria-pressed={frequency === f} onClick={() => tune(f)}>{f}</button>)}</div>
      {label('auth')}
      <div className="sp-options">{panel.responses.map(r => <button key={r} data-response-choice={r} aria-pressed={response === r} onClick={() => reply(r)}>{r}</button>)}</div>
    </> : <>
      {label('reader')}{label('color')}
      <p>{t('Select the wire matching both clues.')}</p>
      <div className="sp-wires">{panel.wires.map(w => <button key={w.id} data-wire-symbol={w.symbol} data-wire-color={w.color}
        aria-pressed={wire?.id === w.id} onClick={() => select(w)}>
        <span aria-label={t(symbolNames[w.symbol])} role="img">{symbols[w.symbol]}</span>
        <Mark t={t} color={w.color} />
      </button>)}</div>
    </>}
    <button className="sp-confirm" data-panel-confirm disabled={!selected || !panel.ready || busy || paused} onClick={confirm}>
      {t(radio ? 'Confirm transmission' : 'Confirm cut')}
      {selected && <strong>{radio ? `${frequency} MHz · ${response}` : `${t(symbolNames[wire.symbol])} · ${t(wire.color)}`}</strong>}
    </button>
  </>;
}

export function PanelPhone({ game, request, now }) {
  const crew = useCrew(game);
  const { t, title, name, panel: { role, ready, clue }, gate, status } = crew;
  const e = game.event;
  const send = data => request('act', { eventId: e.id, ...data });
  return <div className="sp-phone" data-panel-role={role} data-call={clue.call} data-frequency={clue.frequency} data-bearing={clue.bearing}
    data-symbol={clue.symbol} data-color={clue.color} data-symbol-code={clue.symbolCode} data-color-code={clue.colorCode}>
    <div className="phone-section-heading"><Label>{t(e.title)}</Label><Clock deadline={e.deadline} now={now} compact /></div>
    <h1>{title(role)}</h1>
    <div role="status" className={`sp-status${ready ? ' sp-ready' : ''}`}>{ready ? '✓' : '○'} {name(gate)} · {status}</div>
    {role === 'operator' ? <Operator key={e.id} crew={crew} send={send} paused={game.paused} /> :
      role === 'antenna' ? <Antenna crew={crew} send={send} /> :
      role === 'power' ? <Power key={`${game.phase}:${e.id}:${game.paused}`} crew={crew} send={send} game={game} /> : <Relay crew={crew} />}
  </div>;
}

export function PanelTV({ game, now }) {
  const { panel, radio, gate, name, title, status, player } = useCrew(game);
  const remaining = Math.max(0, Math.min(1, (game.event.deadline - now) / game.event.windowMs));
  return <div className={`sp-tv${panel.ready ? ' sp-ready' : ''}`}>
    <div className="sp-scope">
      <Portrait index={player(gate)?.portrait} />
      <svg className="sp-trace" viewBox="0 0 112 44" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5">
        {radio ? <path d={panel.ready ? 'M0 22H12L20 4 32 40 44 4 56 40 68 4 80 40 92 4 100 22H112' : 'M0 22H16L19 18 24 27 27 22H50L54 15 60 29 64 22H112'} /> : <>
          <path d="M0 24H40M72 24H112M8 16V32M104 16V32" /><circle cx="44" cy="24" r="4" /><circle cx="68" cy="24" r="4" />
          <path d={panel.ready ? 'M48 22L67 5' : 'M48 24H64'} />
        </>}
      </svg>
      <div>{name(gate)} · {status}</div>
      <i style={{ transform: `scaleX(${remaining})` }} />
    </div>
    <div className="sp-roster">{Object.keys(panel.roles).map(role => <div key={role} style={{ borderColor: player(role)?.color }}>
      <span>{title(role)}</span><strong>{role === gate && panel.ready && '✓ '}{name(role)}</strong>
    </div>)}</div>
  </div>;
}
