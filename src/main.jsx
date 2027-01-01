import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { io } from 'socket.io-client';
import { labSeat, connectLabFrame } from './lab-bridge.js';
import { QRCodeSVG } from 'qrcode.react';
import './styles.css';
import './operations.css';
import { TacticalMap } from './TacticalMap.jsx';
import { Phone } from './Phone.jsx';
import { Debrief } from './Debrief.jsx';
import { GearArt, Portrait, Insignia, Poster } from './Art.jsx';
import { Label, Clock, EncounterResult, lookoutFor, recentEncounterResult, routeName, gearName } from './FieldDisplay.jsx';
import { PlaytestPanel } from './PlaytestPanel.jsx';
import './command.css';
import { OperationOverview } from './OperationOverview.jsx';
import './language.css';
import { Mixer } from './Mixer.jsx';
import { PanelTV } from './Panels.jsx';
import { PuzzleTV } from './FieldPuzzles.jsx';
import { AlertStatus } from './Specialties.jsx';
import { Conditions } from './Conditions.jsx';
import { LanguagePicker, LanguageProvider, useI18n } from './i18n.jsx';
import { PORTRAIT_COUNT } from '../shared/portraits.js';
import { createTvAudio } from './tv-audio.js';

const socket = io({ autoConnect: false });
import { Checkpoint, CheckpointResult } from './Checkpoint.jsx';
import { DiversionStatus } from './Diversion.jsx';

const phases = {
  LOBBY: 'Assemble the squad',
  BRIEFING: 'Mission briefing',
  DAY_PLANNING: 'Daytime planning',
  NIGHT_ACTION: 'Night operation',
  TRAINING: 'Radio practice',
  DEBRIEF: 'After-action report',
};
function Star({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
      <path d="m20 2 5.6 11.5L38 15.3l-9 8.8L31.1 37 20 30.9 8.9 37 11 24.1 2 15.3l12.4-1.8Z" />
    </svg>
  );
}
function Arrow() {
  return <span aria-hidden="true">↗</span>;
}
function App() {
  const { t } = useI18n();
  const isPhone = location.pathname.startsWith('/play');
  const storageKey = labSeat ? `druze-lab-${labSeat}` : isPhone ? 'druze-player' : 'druze-host';
  const session = useRef(null);
  const [game, setGame] = useState(null);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState(new URLSearchParams(location.search).get('room') || '');
  const [name, setName] = useState('');
  const [portrait, setPortrait] = useState(undefined);
  const [fast, setFast] = useState(false);
  const [now, setNow] = useState(Date.now());
  const clock = useRef({ timestamp: Date.now(), received: Date.now(), rate: 1 });
  const [sound, setSound] = useState(false);
  const [tvAudio] = useState(() => isPhone ? null : createTvAudio());
  const [joinOrigin, setJoinOrigin] = useState(location.origin);
  const [addresses, setAddresses] = useState([]);
  function request(event, data = {}) {
    return new Promise((resolve) => {
      if (!socket.connected) {
        setError('Connection lost. Waiting for the field radio to reconnect…');
        resolve(null);
        return;
      }
      socket.timeout(5000).emit(event, data, (err, result) => {
        if (err || !result?.ok) {
          setError(err ? 'No response from headquarters. Please try again.' : result.error);
          resolve(null);
        } else {
          setError('');
          resolve(result);
        }
      });
    });
  }
  function saveSession(value) {
    session.current = value;
    sessionStorage.setItem(storageKey, JSON.stringify(value));
  }
  function clearSession(message = '') {
    tvAudio?.reset();
    session.current = null;
    sessionStorage.removeItem(storageKey);
    setGame(null);
    setError(message);
  }
  useEffect(() => {
    try {
      session.current = JSON.parse(sessionStorage.getItem(storageKey));
    } catch {
      /* invalid local session */
    }
    const bridge = import.meta.env.DEV && labSeat ? connectLabFrame(socket, saveSession) : null;
    let retry;
    let disposed = false;
    const onConnect = () => {
      if (disposed) return;
      clearTimeout(retry);
      setConnected(socket.connected);
      if (!session.current && socket.connected) bridge?.start();
      if (session.current && socket.connected) {
        socket.timeout(5000).emit(isPhone ? 'join' : 'resumeHost', session.current, (err, result) => {
          if (disposed) return;
          if (err) {
            setError('Signal interrupted while restoring your controller. Retrying…');
            retry = setTimeout(onConnect, 2000);
          } else if (!result?.ok) {
            clearSession(result?.error || 'Your session expired. Join or create an operation below.');
          } else setError('');
        });
      }
    };
    const onState = (state) => {
      const timestamp = state.realNow ?? state.serverNow;
      clock.current = { timestamp, received: Date.now(), rate: state.lab?.frozen ? 0 : state.lab?.speed ?? 1 };
      setNow(timestamp);
      setGame(state);
      tvAudio?.accept(state);
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', () => {
      tvAudio?.reset();
      setConnected(false);
    });
    socket.on('state', onState);
    socket.on('removed', () => clearSession('You were removed from this squad by the host.'));
    socket.on('expired', () => clearSession('This room expired. Start a fresh operation.'));
    socket.on('superseded', () => clearSession('This controller is now open in another tab.'));
    socket.connect();
    const tick = setInterval(() => {
      const { timestamp, received, rate } = clock.current;
      setNow(timestamp + (Date.now() - received) * rate);
    }, 100);
    fetch('/api/network')
      .then((r) => r.json())
      .then((data) => {
        setAddresses(data.addresses || []);
        if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && data.addresses?.length)
          setJoinOrigin(
            `${location.protocol}//${data.addresses[0]}:${location.port || (location.protocol === 'https:' ? '443' : '80')}`,
          );
      })
      .catch(() => {});
    return () => {
      disposed = true;
      clearTimeout(retry);
      clearInterval(tick);
      bridge?.dispose();
      socket.removeAllListeners();
      socket.disconnect();
      tvAudio?.dispose();
    };
  }, []);
  const signal = game?.checkpoint?.id ?? (game?.event && `${game.event.id}:${game.event.stage}`);
  useLayoutEffect(() => {
    if (!isPhone) window.scrollTo(0, 0);
  }, [isPhone, game?.phase]);
  const assigned = game?.checkpoint ? 'vote' : game?.diversion?.eligible ? 'diversion' : game?.me?.assignment?.role;
  const outcome = game?.lastEncounterResult;
  useEffect(() => {
    if (!isPhone || !navigator.vibrate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (signal && assigned && assigned !== 'support') navigator.vibrate(45);
    else if (!signal && outcome && game.serverNow - outcome.at < 1000) {
      navigator.vibrate(!outcome.success ? [40, 55, 40] : outcome.final ? 160 : 25);
    }
  }, [isPhone, signal, assigned, outcome?.id]);
  async function host() {
    if (!sound) toggleSound();
    setBusy(true);
    const r = await request('create', { fast });
    if (r) {
      saveSession(r);
      history.replaceState(null, '', '/tv');
    }
    setBusy(false);
  }
  async function join(e) {
    e.preventDefault();
    setBusy(true);
    const r = await request('join', { code, name, portrait });
    if (r) saveSession({ ...r, name });
    setBusy(false);
  }
  async function leave() {
    await request('leave');
    clearSession();
  }
  function toggleSound() {
    if (sound) {
      tvAudio?.mute();
      setSound(false);
    } else {
      setSound(tvAudio?.enable(() => setSound(false)) ?? false);
    }
  }
  const clockNow = game?.paused ? game.serverNow : now;
  const joinUrl = `${joinOrigin}/play?room=${game?.code || ''}`;
  return (
    <div data-phase={game?.phase} className={`app ${isPhone ? 'phone-app' : ''} ${['NIGHT_ACTION','TRAINING'].includes(game?.phase) ? 'night-mode' : ''}`}>
      <header className="topbar">
        <a className="brand" href="/" aria-label={t("Druže home")}>
          <Star />
          <span>
            DRUŽE<span className="brand-dot">.</span>
            <small>{t("RESISTANCE OPERATIONS")}</small>
          </span>
        </a>
        <div className="topbar-right">
          <LanguagePicker />
          {!isPhone && game?.deadline != null && !game.paused && <button className="pause-button" disabled={!connected} onClick={() => request('pause')}>{t("Ⅱ Pause operation")}</button>}
          <span className={`connection ${connected ? '' : 'offline'}`}>
            <i />
            {t(connected ? 'FIELD RADIO ONLINE' : 'CONNECTING…')}
          </span>
          {game && (
            <span className="room-tag">
              {t("ROOM /")} <b>{game.code}</b>
            </span>
          )}
          {!isPhone && <Mixer />}
          {!isPhone && <button
            className="icon-button"
            onClick={toggleSound}
            aria-label={t(sound ? 'Mute sound' : 'Enable sound')}
            title={t(sound ? 'Mute sound' : 'Enable sound')}
          >
            {sound ? '♪' : '♫̸'}
          </button>}
        </div>
      </header>
      {!connected && game && (
        <div className="connection-banner">
          {t("Signal lost. Reconnecting automatically…")}{game.deadline != null && !game.paused && <> {t('The operation clock may still be running.')}</>}
        </div>
      )}
      {error && (
        <div role="alert" className="error-toast">
          <span>{t(error)}</span>
          <button onClick={() => setError('')} aria-label={t("Dismiss error")}>
            ×
          </button>
        </div>
      )}
      {!game ? (
        isPhone ? (
          <main className="join-page">
            <Label>{t("ENCRYPTED FIELD CHANNEL / 1943")}</Label>
            <h1>
              {t('Your squad needs you')}<span className="red">.</span>
            </h1>
            <p>{t("Look up at the TV. Enter the operation code and choose your Partisan codename.")}</p>
            <form onSubmit={join}>
              <label htmlFor="room">{t("OPERATION CODE")}</label>
              <input
                id="room"
                className="code-input"
                value={code}
                onChange={(e) =>
                  setCode(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z]/g, '')
                      .slice(0, 4),
                  )
                }
                placeholder="ABCD"
                autoCapitalize="characters"
                maxLength={4}
                minLength={4}
                required
                autoComplete="off"
              />
              <label htmlFor="name">{t("YOUR CODENAME")}</label>
              <input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("e.g. Sokol")}
                minLength={2}
                maxLength={18}
                required
                autoComplete="nickname"
              />
              <fieldset className="portrait-picker" disabled={busy}>
                <legend>{t('CHOOSE YOUR PORTRAIT (OPTIONAL)')}</legend>
                <div className="portrait-options">
                  {Array.from({ length: PORTRAIT_COUNT }, (_, index) => <label key={index}>
                    <input type="radio" name="portrait" value={index} checked={portrait === index}
                      aria-label={t('Portrait {number}', { number: index + 1 })} onChange={() => setPortrait(index)} />
                    <span className="portrait-option">
                      <Portrait index={index} />
                      <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    </span>
                  </label>)}
                </div>
              </fieldset>
              <button className="button primary" disabled={!connected || busy}>
                {t(busy ? 'Establishing contact…' : 'Join the resistance')} <Arrow />
              </button>
            </form>
            <div className="field-note">
              {t("4–6 COMRADES. ONE SHARED SCREEN.")}
              <br />
              {t("Keep this phone with you. Your intel is yours alone.")}
            </div>
            <a className="text-link" href="/tv">
              {t("Looking for the host screen? →")}
            </a>
          </main>
        ) : (
          <Landing host={host} fast={fast} setFast={setFast} busy={busy || !connected} />
        )
      ) : isPhone ? (
        <Phone Debrief={Debrief} game={game} request={request} now={clockNow} leave={leave} />
      ) : (
        <Host
          game={game} sound={sound} toggleSound={toggleSound}
          request={request}
          now={clockNow}
          connected={connected}
          joinUrl={joinUrl}
          joinOrigin={joinOrigin}
          setJoinOrigin={setJoinOrigin}
          addresses={addresses}
          leave={leave}
        />
      )}
      {game?.paused && <PauseDialog {...{game, request, isPhone, connected, now}} />}
      {!isPhone && (
        <footer className="footer">
          <span>
            {t("YUGOSLAVIA, 1943")} <span className="footer-divider">/</span> {t("A COOPERATIVE RESISTANCE GAME")}
          </span>
          <span>
            {t("4–6 PLAYERS")} <span className="footer-divider">/</span> {t("ONE MISSION. NO LONE HEROES.")}
          </span>
        </footer>
      )}
    </div>
  );
}

function Landing({ host, fast, setFast, busy }) {
  const { t } = useI18n();
  return (
    <main className="landing">
      <section className="landing-copy">
        <Label>
          <span className="red">●</span> {t("CLASSIFIED / PARTISAN COMMAND")}
        </Label>
        <h1 lang="bs">
          Druže,<br />imamo<br />
          <span className="red">problem.</span>
        </h1>
        <div className="title-translation">{t("COMRADE, WE HAVE A PROBLEM.")}</div>
        <p className="intro">
          {t("One screen. A handful of phones.")}
          <br />{t("A plan that only works if you talk.")}
        </p>
        <p className="description">
          {t("Occupied Yugoslavia, 1943. Gather your squad, share your secret intel, and pull off an impossible raid. Nobody has the whole picture. Everybody has a part to play.")}
        </p>
        <div className="landing-actions">
          <button className="button primary" onClick={host} disabled={busy}>
            {t("Establish an operation")} <Arrow />
          </button>
          <a className="button secondary" href="/play">
            {t("Join with a code")} <span>→</span>
          </a>
        </div>
        <label className="check-label">
          <input type="checkbox" checked={fast} onChange={(e) => setFast(e.target.checked)} /> {t("Quick drill")}{' '}
          <span>{t("— 5× faster timers for testing")}</span>
        </label>
        <div className="requirements">
          <span>
            <b>01</b> {t("TV or laptop")}
          </span>
          <span>
            <b>04–06</b> {t("Phones")}
          </span>
          <span>
            <b>00</b> {t("Downloads")}
          </span>
        </div>
      </section>
      <section className="landing-art">
        <div className="dossier-tab">
          {t("OPERATIONS DOSSIER")} <span>№ 043 / IX</span>
        </div>
        <TacticalMap preview />
        <div className="dossier-caption">
          <div>
            <Label>{t("YOUR TWO-NIGHT CAMPAIGN")}</Label>
            <h3>
              {t("First the garrison.")}
              <br />
              {t("Then the iron viaduct.")}
            </h3>
          </div>
          <div className="classified-stamp">
            {t('TOP SECRET')}
          </div>
        </div>
        <div className="tape tape-one" />
        <div className="tape tape-two" />
      </section>
      <section className="how-strip">
        <div>
          <span className="step-number">01 /</span>
          <h3>{t("Assemble")}</h3>
          <p>
            {t("Put this screen on the TV.")}
            <br />
            {t("Your comrades join by phone.")}
          </p>
        </div>
        <div>
          <span className="step-number">02 /</span>
          <h3>{t("Make a plan")}</h3>
          <p>
            {t("Trade intel. Divide the gear.")}
            <br />
            {t("Choose your way in.")}
          </p>
        </div>
        <div>
          <span className="step-number">03 /</span>
          <h3>{t("Trust your squad")}</h3>
          <p>
            {t("Your manual. Their machine.")}
            <br />
            {t("One chance to get it right.")}
          </p>
        </div>
        <div className="strip-warning">
          <Star />
          <p>
            {t('THE MOST IMPORTANT CONTROLLER IS YOUR VOICE.')}
          </p>
        </div>
      </section>
    </main>
  );
}

function PauseDialog({ game, request, isPhone, connected, now }) {
  const { t } = useI18n();
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  const offline = game.players.filter(p => !p.connected);
  return <dialog className="pause-dialog" ref={ref} onCancel={e => e.preventDefault()} aria-labelledby="pause-title">
    <Label>{t("FIELD RADIO /")} {game.code}</Label>
    <h2 id="pause-title">{game.resumeAt ? t('Resuming in {seconds}', { seconds: Math.max(1, Math.ceil((game.resumeAt-now)/1000)) }) : t('Operation paused')}</h2>
    {!connected && <p>{t("Signal lost. Reconnecting…")}</p>}
    {offline.length > 0 && <p>{t('Offline: {names}. Reopen the same tab to reconnect.', { names: offline.map(p => p.name).join(', ') })}</p>}
    <p>{t("Clocks stopped. Release your buttons and start any unfinished holds again on resume.")}</p>
    {!isPhone && !game.resumeAt && <button className="button primary" disabled={!connected} onClick={() => request('resume')}>{t("Resume operation")}</button>}
  </dialog>;
}

function Host({ game, request, now, connected, joinUrl, joinOrigin, setJoinOrigin, addresses, leave, sound, toggleSound }) {
  const { t, locale } = useI18n();
  const lobby = game.phase === 'LOBBY';
  const night = game.phase === 'NIGHT_ACTION';
  const debrief = game.phase === 'DEBRIEF';
  const offline = game.players.filter(p => !p.connected);
  const training = game.phase === 'TRAINING';
  const result = recentEncounterResult(game, now);
  const finale = game.missionIndex === 1 && game.lastEncounterResult?.final && game.lastEncounterResult;
  // A successful demolition and a successful mission aren't necessarily the same.
  const cinematic = finale && (night || (debrief && now < finale.at + 3600));
  const ready = game.players.length >= 4 && game.players.every((p) => p.ready && p.connected);
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <main className={`host-page ${game.event ? 'encounter-active' : ''}`}>
      {cinematic && <div className={`cinematic ${finale.success ? 'demolished' : 'intact'}`} role="status">
        <TacticalMap game={game} now={now} ending={finale.success ? 'success' : 'failure'} />
        <strong>{t(finale.success ? 'The line is broken.' : 'The train got through.')}</strong>
        <span>{finale.success ? <span lang="bs">ZADATAK IZVRŠEN</span> : t(finale.reason)} / {t(game.mission.location)}</span>
      </div>}
      {game.deadline != null && offline.length > 0 && !game.paused && <div className="offline-notice" role="status">
        {t('Radio contact lost: {names}. Clock still running.', { names: offline.map(p => p.name).join(', ') })}
        <button className="text-link" disabled={!connected} onClick={() => request('pause')}>{t("Pause to reconnect")}</button>
      </div>}
      {game.phase === 'OVERVIEW' ? (
        <OperationOverview
          ready={ready}
          connected={connected}
          onBack={() => request('backToLobby')}
          onStart={() => request('start')}
          game={game} onTrain={() => request('train')}
          sound={sound} toggleSound={toggleSound}
        />
      ) : (
        <>
          <div className="operation-heading">
            <div>
              <Label>
                {t("OPERATION")} {String(game.missionIndex + 1).padStart(2, '0')} / {t(phases[game.phase]).toLocaleUpperCase(locale)}
              </Label>
              <h1>{t(training ? 'Practice · No penalties' : game.reviewing ? 'Check the squad plan.' : lobby ? 'No comrade left behind.' : debrief ? 'The morning after.' : game.mission.title)}</h1>
            </div>
            {!lobby && !debrief && (
              <div className="phase-clock">
                {night ? <><Label>{t('FIELD PROGRESS')}</Label><strong className="clock">{game.completedSteps} / {game.totalSteps}</strong></> : <>
                  <Label>{t(game.reviewing ? 'NIGHTFALL IN' : 'TIME REMAINING')}</Label>
                  <Clock deadline={game.deadline} now={now} />
                </>}
              </div>
            )}
            {lobby && <span className="status-stamp">{t("RECRUITING")}</span>}
          </div>
          {lobby ? (
            <div className="lobby-layout">
              <section className="lobby-map">
                <TacticalMap game={game} />
                <div className="mission-teaser">
                  <span className="file-number">01 → 02</span>
                  <div>
                    <Label>{t("THE CAMPAIGN")}</Label>
                    <h3>
                      {t("The Town Garrison")} <span>→</span> {t("Iron Viaduct")}
                    </h3>
                    <p>{t("Steal the charges. Break the supply line. Make it home.")}</p>
                  </div>
                </div>
              </section>
              <aside className="lobby-sidebar">
                <div className="join-card">
                  <div>
                    <Label>{t("JOIN THE OPERATION")}</Label>
                    <div className="room-code">{game.code}</div>
                    <div className="join-address">{new URL(joinUrl).host}/play</div>
                    <button className="text-link" onClick={copy}>
                      {t(copied ? 'Link copied ✓' : 'Copy invite link ↗')}
                    </button>
                  </div>
                  <div className="qr-wrap">
                    <QRCodeSVG value={joinUrl} size={116} bgColor="#f0eadc" fgColor="#202922" level="M" />
                    <span>{t("SCAN TO JOIN")}</span>
                  </div>
                </div>
                <details className="network-settings">
                  <summary>{t("Phones can’t connect? Check network address")}</summary>
                  <p>{t("All devices must be on the same Wi-Fi. Choose your LAN address, or enter your public URL.")}</p>
                  {addresses.length > 1 && (
                    <select
                      aria-label={t("LAN address")}
                      onChange={(e) => setJoinOrigin(`${location.protocol}//${e.target.value}:${location.port || '80'}`)}
                    >
                      {addresses.map((ip) => (
                        <option key={ip}>{ip}</option>
                      ))}
                    </select>
                  )}
                  <input
                    aria-label={t("Join base URL")}
                    value={joinOrigin}
                    onChange={(e) => {
                      try {
                        const url = new URL(e.target.value);
                        if (['http:', 'https:'].includes(url.protocol)) setJoinOrigin(url.origin);
                      } catch {
                        /* keep valid origin */
                      }
                    }}
                  />
                  <p>{t("Guest Wi-Fi / VPN isolation may block phones. Use the printed LAN URL, not localhost.")}</p>
                </details>
                <div className="squad-heading">
                  <Label>{t("SQUAD ROSTER")}</Label>
                  <span>{game.players.length} / 6</span>
                </div>
                <div className="roster">
                  {Array.from({ length: 6 }, (_, i) => {
                    const p = game.players[i];
                    return (
                      <div className={`roster-slot ${p ? 'occupied' : ''}`} key={p?.id || i}>
                        {p && <Portrait index={p.portrait} />}
                        <span className="roster-number" style={p ? { borderColor: p.color } : {}}>
                          {p && <Insignia index={i} />}
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        {p ? (
                          <>
                            <strong>{p.name}</strong>
                            <span className={`ready-tag ${p.ready && p.connected ? 'yes' : ''}`}>
                              {t(!p.connected ? 'OFFLINE' : p.ready ? 'READY' : 'STANDING BY')}
                            </span>
                            <button
                              className="remove-player"
                              aria-label={t('Remove {name}', { name: p.name })}
                              onClick={() => request('remove', { id: p.id })}
                            >
                              ×
                            </button>
                          </>
                        ) : (
                          <span>{t("Awaiting comrade…")}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <button
                  className="button primary start-button"
                  disabled={!ready || !connected}
                  onClick={() => request('overview')}
                >
                  {t("Show how to play")} <Arrow />
                </button>
                <p className="under-button">
                  {t(ready
                    ? 'All comrades accounted for. Ready when you are.'
                    : 'Waiting for 4–6 comrades to ready up on their phones.')}
                </p>
                <button className="text-link muted" onClick={leave}>
                  {t("Close this host screen")}
                </button>
              </aside>
            </div>
          ) : debrief ? (
            <Debrief game={game} now={now} leave={leave} request={request} />
          ) : training ? (
            <section className="radio-practice">
              <LiveEvent game={game} now={now} />
              <button className="button secondary" onClick={() => request('finishTraining')}>{t("End practice")}</button>
            </section>
          ) : (
            <>
              {!night && <div className="stage-strip">
                {['BRIEFING', 'DAY_PLANNING', 'NIGHT_ACTION', 'DEBRIEF'].map((p, i) => (
                  <span className={game.phase === p ? 'active' : ''} key={p}>
                    <b>0{i + 1}</b> {t(phases[p])}
                  </span>
                ))}
              </div>}
              <div className="operation-layout" key={game.phase}>
                {game.phase === 'BRIEFING' ? <section className="dispatch-art"><Poster missionIndex={game.missionIndex} /></section> :
                <section className="map-panel">
                  <TacticalMap game={game} now={now} />
                  <div className="map-legend">
                    {game.mission.routes.map((r) => (
                      <span key={r.id}>
                        <b>{r.label}</b> {t(r.name)} <small>{t(r.risk)}</small>
                      </span>
                    ))}
                  </div>
                </section>}
                <aside className="operations-sidebar">
                  {game.phase === 'BRIEFING' ? (
                    <>
                      <div className="dispatch-seal" lang="bs">POVJERLJIVO</div>
                      <Label>{t("COMMAND DISPATCH /")} {t(game.mission.date)}</Label>
                      <p>{t(game.mission.location)}</p>
                      <h2>{t(game.mission.subtitle)}</h2>
                      <p className="brief-objective">{t(game.mission.objective)}</p>
                      <div className="paper-note">
                        <Label>{t("WHAT’S AT STAKE")}</Label>
                        <p>{t(game.mission.stakes)}</p>
                      </div>
                      <Conditions game={game} />
                      <div className="field-note">
                        {t("Intel arrives on your phones at daybreak. Read it aloud. Agree on routes and carry different gear.")}
                      </div>
                    </>
                  ) : game.phase === 'DAY_PLANNING' ? (
                    <>
                      <Label>{t(game.reviewing ? 'SQUAD ASSEMBLED / FINAL REVIEW' : 'PLAN TOGETHER. COMMIT INDIVIDUALLY.')}</Label>
                      <p>{t(game.reviewing ? 'Check your intel one last time. Unlock on your phone to change the plan.' : 'Share your intel. Lock a route and unique item each to start the final review.')}</p>
                      <div className="plan-roster">
                        {game.players.map(p => <div key={p.id}><strong>{p.name}</strong><span>{t(p.locked ? routeName(p.route) : 'Planning…')}</span><span>{p.locked && t(gearName(p.gear))}</span></div>)}
                      </div>
                      {!game.reviewing && <div className="gear-grid">
                        {game.gearPool.map((g) => {
                          const p = game.players.find((p) => p.gear === g.id);
                          return (
                            <div className={`gear-tile ${p ? 'claimed' : ''}`} key={g.id}>
                              <GearArt id={g.id} />
                              <div>
                                <strong>{t(g.name)}</strong>
                                <small>{p?.name || t('Available')}</small>
                              </div>
                            </div>
                          );
                        })}
                      </div>}
                    </>
                  ) : (
                    <>
                      <div className="alert-heading">
                        <Label>{t("ENEMY ALERT")}</Label>
                        <span className="night-progress">{t('{cleared} cleared · {failed} failed · {avoided} avoided', game.progress)}</span>
                        <strong className={game.alert >= 70 ? 'red' : ''}>
                          {game.alert}
                          <small>%</small>
                        </strong>
                      </div>
                      <div className="alert-bar">
                        <div style={{ width: `${game.alert}%` }} />
                      </div>
                      <AlertStatus game={game} now={now} />
                      {game.checkpoint ? <Checkpoint game={game} now={now} /> : game.event ? (
                        <LiveEvent game={game} now={now} />
                      ) : game.checkpointResult && game.completedSteps === 2 ? (
                        <div className="quiet-field"><CheckpointResult game={game} /></div>
                      ) : result ? (
                        <EncounterResult result={result} players={game.players} />
                      ) : (
                        <div className="quiet-field">
                          <span>⌖</span>
                          <h2>{t("Move quietly.")}</h2>
                          <p>{t("Watch your phones. The next obstacle could arrive at any moment.")}</p>
                        </div>
                      )}
                      {game.completedSteps <= 1 && <DiversionStatus game={game} now={now} />}
                    </>
                  )}
                </aside>
                {night && <div className="field-strip">
                  <SquadStatus game={game} />
                  <div className="field-log">
                    <Label>{t("FIELD LOG")}</Label>
                    <p className={game.log[0]?.text.startsWith('FAILED') ? 'red' : ''}>{t(game.log[0]?.text)}</p>
                  </div>
                </div>}
              </div>
            </>
          )}
        </>
      )}
      <PlaytestPanel key={`${game.code}:${lobby}`} request={request} storage={game.playtestStorage} />
      {game.speed < 1 && <div className="drill-tag">{t("QUICK DRILL · 5× TIMERS · HOLD FOR 0.6s")}</div>}
    </main>
  );
}

function LiveEvent({ game, now }) {
  const { t } = useI18n();
  const e = game.event;
  const hold = e.type === 'hold';
  const flare = game.players.find(p => p.gear === 'flare_gun' && !p.used);
  const roles = hold ? e.participants.map(id => [id, e.holds.includes(id) ? '✓ HOLDING' : 'WAITING'])
    : [[e.operator,'OPERATOR'], [e.reader,'INTEL READER'], [e.verifier,'VERIFIER'], [lookoutFor(game)?.id,'LOOKOUT']];
  const remaining = e.deadline - now;
  const windowMs = e.windowMs ?? (game.phase === 'TRAINING' ? 45000 : 14000) * game.speed;
  return <div key={`${e.id}:${e.stage}`} className={`live-event ${e.stage === 'detonation' ? 'final-hold' : ''}`}
    style={{'--remaining': Math.min(1, Math.max(0, remaining / windowMs)), '--signal': remaining <= 3000 ? 'var(--danger)' : remaining <= 7000 ? '#ffa05a' : 'var(--amber)'}}>
    <Clock deadline={e.deadline} now={now} compact />
    <Label><span className="live-dot" /> {game.phase === 'TRAINING' ? t('PRACTICE / RADIO CONTACT') : hold ? t('{count} / {total} HOLDING', { count: e.holds.length, total: e.participants.length }) : t('OBSTACLE IN PROGRESS')}</Label>
    <h2>{t(e.title)}</h2><div className="fuse" /><p>{t(e.prompt)}</p>
    {e.panel ? (['wire', 'radio'].includes(e.type) ? <PanelTV game={game} now={now} /> : <PuzzleTV game={game} now={now} />) : <div className="event-assignments">
      {roles.filter(([id]) => id).map(([id,label]) => {
        const player = game.players.find(p => p.id === id);
        return <div key={id} className={e.holds.includes(id) ? 'holding' : ''}><Label>{t(label)}</Label><strong>{player.name}{!player.connected && ` · ${t('Offline')}`}</strong></div>;
      })}
      {!e.operator && !hold && flare && <strong>{t('Emergency flare: {name}', { name: flare.name })}</strong>}
    </div>}
    {hold && <p>{t('Keep holding together for {seconds:number} seconds. Wait for the all-clear.', { seconds: 3 * game.speed })}</p>}
  </div>;
}

function SquadStatus({ game }) {
  const { t } = useI18n();
  return (
    <div className="squad-status">
      {game.players.map((p, i) => (
        <div key={p.id} className={[game.event?.operator,game.event?.reader,game.event?.verifier,...(game.event?.participants || [])].includes(p.id) ? 'on-duty' : ''}>
          <Insignia index={i} />
          <span className="player-dot" style={{ background: p.color }}>
            {i + 1}
          </span>
          <strong>
            {p.name}
            {!p.connected && <small> {t("· offline")}</small>}
          </strong>
          <span>
            {t(p.wounded ? '✚ Wounded' : game.phase === 'DAY_PLANNING' ? (p.locked ? '✓ Locked' : 'Planning') : routeName(p.route))}
          </span>
        </div>
      ))}
    </div>
  );
}

const root = createRoot(document.getElementById('root'));
if (import.meta.env.DEV && location.pathname === '/dev') {
  import('./Lab.jsx').then(({ Lab }) => root.render(<Lab />));
} else root.render(<LanguageProvider><App /></LanguageProvider>);
