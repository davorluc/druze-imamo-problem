import React, { useEffect, useRef, useState } from 'react';
import './lab.css';

const names = ['Marko', 'Ana', 'Emir', 'Vesna', 'Ivan', 'Mira'];
const scenarios = {
  Preparation: { lobby: 'Lobby & specialties', guide: 'Field guide', practice: 'Practice radio', briefing: 'Mission briefing', planning: 'Equipment & routes' },
  Encounters: { searchlight: 'Searchlight sweep', radio: 'Radio interception', sniper: 'Sniper', wire: 'Wire cutting', intercept: '01 · Intercepted orders', documents: '02 · Documents', diversion: '02 · Diversion', checkpoint: '02 · Checkpoint', wiring: 'Explosive wiring' },
  Conditions: { missing: 'Missing equipment', wounded: 'Wounded player', alert: 'High alert', flare: 'Emergency flare' },
  Finale: { detonation: 'Synchronized detonation', victory: 'Mission success', defeat: 'Mission failure', debrief: 'Campaign debrief' },
};

function display(seat) {
  return document.querySelector(`.lab iframe[data-seat="${seat}"]`)?.contentWindow;
}
function post(seat, message) { display(seat)?.postMessage(message, location.origin); }

function Screen({ seat, room, role, holds, width, offline }) {
  const tv = seat === 'tv';
  const viewport = useRef(null);
  const [scale, setScale] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const w = tv ? 1366 : width;
  const h = tv ? 820 : width === 320 ? 640 : 844;
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect: rect }]) => setScale(Math.min(rect.width / w, rect.height / h, 1)));
    observer.observe(viewport.current);
    return () => observer.disconnect();
  }, [w, h]);
  useEffect(() => {
    if (!tv) post(seat, { type: 'lab:holds', enabled: holds });
  }, [holds, seat, tv]);
  const name = tv ? 'TV' : names[seat];
  return <section className={`lab-screen ${tv ? 'lab-tv' : ''} ${expanded ? 'lab-expanded' : ''}`}>
    <header><b>{name}</b><small>{offline ? 'offline' : role}</small>
      {!tv && <button onClick={() => post(seat, { type: 'lab:connect', connected: offline })}>{offline ? 'Reconnect' : 'Disconnect'}</button>}
      <button onClick={() => setExpanded(!expanded)} aria-label={`${expanded ? 'Shrink' : 'Expand'} ${name}`}>{expanded ? 'Close' : '↗'}</button>
    </header>
    <div className="lab-viewport" ref={viewport}>
      <iframe title={name} data-seat={seat} width={w} height={h} style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
        onLoad={() => !tv && post(seat, { type: 'lab:holds', enabled: holds })}
        src={tv ? '/tv?labSeat=tv' : `/play?labSeat=${seat}&name=${name}&room=${room}`} />
    </div>
  </section>;
}

function Inspector({ game, act, solution, noteSaved }) {
  const [, refresh] = useState(0);
  const [note, setNote] = useState('');
  const [alert, setAlert] = useState(game.alert);
  useEffect(() => setAlert(game.alert), [game.alert]);
  const namesById = new Map(game.players.map(p => [p.id, p.name]));
  useEffect(() => {
    const timer = setInterval(() => refresh(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const deadline = game.checkpoint?.deadline ?? game.event?.deadline ?? game.deadline;
  const elapsed = game.paused || game.lab.frozen ? 0 : (Date.now() - game.received) * game.lab.speed;
  return <div className="lab-inspector">
    <strong>0{game.missionIndex + 1} / {game.phase.replaceAll('_', ' ')}</strong>
    <div>{game.checkpoint ? 'Checkpoint' : game.event?.title} {deadline != null && <b>{Math.max(0, (deadline - game.serverNow - elapsed) / 1000).toFixed(1)} s</b>}</div>
    <label>Alert {alert} <input type="range" min="0" max="100" value={alert} onChange={e => setAlert(Number(e.target.value))}
      onPointerUp={e => act('condition', { alert: Number(e.currentTarget.value) })}
      onKeyUp={e => act('condition', { alert: Number(e.currentTarget.value) })}/></label>
    <div className="lab-row">{game.players.map(p => <button key={p.id} title={p.wounded ? 'Heal' : 'Wound'} aria-pressed={p.wounded} onClick={() => act('condition', { playerId: p.id, wounded: !p.wounded })}>{p.wounded ? 'Heal' : 'Wound'} {p.name}</button>)}</div>
    <button onClick={() => act('inspect')}>Reveal solution</button>
    {solution != null && <pre>{JSON.stringify(solution, (_, value) => namesById.get(value) ?? value, 2)}</pre>}
    <details open><summary>Recent reports</summary>{game.log.map(({ text }, i) => <div key={i}>{text}</div>)}</details>
    <form onSubmit={e => { e.preventDefault(); act('playtestNote', { text: note }); }}>
      <textarea aria-label="Observer note" placeholder="Observer note" required maxLength={500} value={note} onChange={e => setNote(e.target.value)} />
      <button disabled={!note.trim() || noteSaved === note}>{note && noteSaved === note ? 'Saved' : 'Add note'}</button>
    </form>
  </div>;
}

export function Lab() {
  const [count, setCount] = useState(4);
  const [run, setRun] = useState(null);
  const [game, setGame] = useState(null);
  const [roles, setRoles] = useState({});
  const [error, setError] = useState('');
  const [scenario, setScenario] = useState('radio');
  const [mission, setMission] = useState(0);
  const [holds, setHolds] = useState(true);
  const [width, setWidth] = useState(390);
  const [solution, setSolution] = useState(null);
  const [noteSaved, setNoteSaved] = useState('');
  useEffect(() => {
    document.title = 'Playtest lab · Druže';
    function receive({ origin, source, data }) {
      if (origin !== location.origin || !data) return;
      const frame = [...document.querySelectorAll('.lab iframe')].find(f => f.contentWindow === source);
      if (!frame) return;
      const seat = frame.dataset.seat;
      if (data.type === 'lab:error') setError(data.data);
      if (data.type === 'lab:role') setRoles(old => ({ ...old, [seat]: data.data }));
      if (seat !== 'tv') return;
      if (data.type === 'lab:state') setGame({ ...data.data, received: Date.now() });
      if (data.type === 'lab:solution') setSolution(data.data ?? 'No solution for this state.');
      if (data.type === 'lab:note') setNoteSaved(data.data);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);
  useEffect(() => setSolution(null), [game?.event?.id, game?.event?.stage, game?.checkpoint?.id, game?.phase]);
  function start() {
    for (const seat of ['tv', ...names.keys()]) sessionStorage.removeItem(`druze-lab-${seat}`);
    setGame(null); setRoles({}); setError(''); setNoteSaved('');
    setRun({ id: Date.now(), count });
  }
  function act(type, options = {}) {
    setError('');
    if (['jump', 'retry', 'reroll'].includes(type)) setSolution(null);
    post('tv', { type: 'lab:command', action: { type, ...options } });
  }
  const ready = game && game.players.length === run.count;
  const fixedMission = ['detonation', 'documents', 'checkpoint', 'diversion', 'debrief'].includes(scenario) ? 1
    : ['lobby', 'guide', 'practice', 'intercept'].includes(scenario) ? 0 : null;
  return <main className="lab">
    <header className="lab-row">
      <h1>Playtest lab</h1>
      <select aria-label="Squad size" value={count} onChange={e => setCount(Number(e.target.value))}>{[4,5,6].map(n => <option key={n} value={n}>{n} players</option>)}</select>
      <button className="lab-primary" onClick={start}>{run ? 'New room' : 'Start room'}</button>
      {game && <><b>{game.code}</b>
        <button disabled={game.deadline == null || !!game.resumeAt} onClick={() => act(game.paused ? 'resume' : 'pause')}>{game.paused ? 'Resume' : 'Pause'}</button>
        <button aria-pressed={game.lab.frozen} onClick={() => act('freeze', { frozen: !game.lab.frozen })}>{game.lab.frozen ? 'Unfreeze timers' : 'Freeze timers'}</button>
        <select aria-label="Clock speed" value={game.lab.speed} onChange={e => act('speed', { speed: Number(e.target.value) })}>{[0.25,0.5,1,2,5].map(n => <option key={n} value={n}>{n}×</option>)}</select>
        <label><input type="checkbox" checked={holds} onChange={e => setHolds(e.target.checked)}/> Click to hold</label>
        <select aria-label="Phone size" value={width} onChange={e => setWidth(Number(e.target.value))}>{[320,390,430,768].map(n => <option key={n} value={n}>{n}px</option>)}</select>
      </>}
    </header>
    {error && <div role="alert">{error} <button onClick={() => setError('')}>Dismiss</button></div>}
    {!run ? <section className="lab-intro"><h2>One screen, the whole squad.</h2><p>Start a local TV and ready every phone automatically. Jump into a scene or run the campaign from the TV.</p><p>Freeze timers to inspect clues without blocking input. With click-to-hold, click once to hold and again to release.</p></section> :
      <div key={run.id} className="lab-grid" style={{ '--seats': run.count }}>
        <Screen seat="tv" role={game ? `${game.players.length} / ${run.count}` : 'Connecting…'} />
        <aside>
          <div className="lab-row">
            <select aria-label="Mission" disabled={fixedMission != null} value={fixedMission ?? mission} onChange={e => setMission(Number(e.target.value))}><option value="0">01 · Garrison</option><option value="1">02 · Viaduct</option></select>
            <select aria-label="Scenario" value={scenario} onChange={e => setScenario(e.target.value)}>{Object.entries(scenarios).map(([group, items]) => <optgroup key={group} label={group}>{Object.entries(items).map(([id, title]) => <option key={id} value={id}>{title}</option>)}</optgroup>)}</select>
            <button className="lab-primary" disabled={!ready} onClick={() => act('jump', { scenario, mission: fixedMission ?? mission })}>Jump</button>
          </div>
          <div className="lab-row">{Object.entries({ retry: 'Retry', reroll: 'Reroll', success: 'Force success', failure: 'Force failure' }).map(([type,title]) => <button key={type} disabled={!ready || (['success', 'failure'].includes(type) && !game.event && !game.checkpoint && !game.diversion)} onClick={() => act(type)}>{title}</button>)}</div>
          {game && <Inspector game={game} act={act} solution={solution} noteSaved={noteSaved} />}
        </aside>
        {game && names.slice(0,run.count).map((name, i) => <Screen key={i} seat={i} room={game.code} role={roles[i]} holds={holds} width={width} offline={game.players.find(p => p.name === name)?.connected === false} />)}
      </div>}
  </main>;
}
