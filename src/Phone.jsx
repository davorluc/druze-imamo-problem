import React, { useLayoutEffect, useState } from 'react';
import { GearArt, Insignia, Portrait, Poster } from './Art.jsx';
import { NightController } from './FieldController.jsx';
import { Clock, Label, gearName, routeName } from './FieldDisplay.jsx';
import { ScreenAwake } from './ScreenAwake.jsx';
import { useI18n } from './i18n.jsx';
import './phone.css';

import { SpecialtyPicker } from './Specialties.jsx';
import { Conditions } from './Conditions.jsx';

function Lobby({ game, index, request, leave }) {
  const { t } = useI18n();
  const { me, players } = game;
  return (
    <section className="phone-waiting phone-lobby">
      <div className="phone-pass">
        <div className="pass-band"><span>{t('FIELD IDENTIFICATION')}</span> {t('NO. 0{number}', { number: index + 1 })}</div>
        <div className="pass-body">
          <div className="pass-photo" aria-hidden="true"><Portrait index={me.portrait} /></div>
          <div>
            <Label>{t('COMRADE')}</Label>
            <h2>{me.name}</h2>
            <span className="phone-stamp" key={String(me.ready)}>{t(me.ready ? 'Ready' : 'Checked in')}</span>
          </div>
          <div className="pass-seal" style={{ color: me.color }} aria-hidden="true"><Insignia index={index} /></div>
        </div>
      </div>
      <h1>{t('You’re in.')}</h1>
      <SpecialtyPicker game={game} request={request} />
      <p role="status">{t('{count} of 6 comrades have answered.', { count: players.length })} <strong>{t('{count} ready.', { count: players.filter(p => p.ready).length })}</strong></p>
      <button className={`button ${me.ready ? 'secondary' : 'primary'}`} aria-pressed={me.ready}
        onClick={() => request('ready', { ready: !me.ready })}>
        {t(me.ready ? 'Ready for orders' : 'I’m ready')}
        <span aria-hidden="true">{me.ready ? t('Undo') : '→'}</span>
      </button>
      <p className="field-note">{t(me.ready
        ? 'Keep this screen open. Your host will show the field guide next.'
        : 'Ready up when you can see the shared screen and hear your comrades.')}</p>
      <button className="text-link muted" onClick={leave}>{t('Disconnect controller')}</button>
    </section>
  );
}

function Planning({ game, request }) {
  const { t } = useI18n();
  const { me } = game;
  const [route, setRoute] = useState('');
  const [gear, setGear] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const carriedBy = id => game.players.find(p => p.id !== me.id && p.gear === id);
  const owner = gear && carriedBy(gear);

  async function lock() {
    setSubmitting(true);
    if (me.locked) {
      setRoute(me.route);
      setGear(me.gear);
    }
    try {
      await request('plan', me.locked ? { lock: false } : { route, gear, lock: true });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="phone-plan">
      {me.locked ? (
        <div className="locked-loadout">
          <span className="phone-stamp">{t('Loadout locked')}</span>
          <h2>{routeName(me.route, t)}</h2>
          <p>{gearName(me.gear, t)}</p>
          <button className="button secondary" disabled={submitting} onClick={lock}>{t('Unlock route & gear')}</button>
          <p className="field-note">{t('Check the squad plan on the TV before nightfall.')}</p>
        </div>
      ) : <h1>{t('Your piece of the puzzle.')}</h1>}
      <style>{`
        .phone-plan .intel-stack > summary::after { content: attr(data-show); }
        .phone-plan .intel-stack[open] > summary::after { content: attr(data-fold); }
      `}</style>
      <Conditions game={game} />
      <details className="intel-stack" open>
        <summary data-show={t('Show +')} data-fold={t('Fold −')}>{t('Private intel / Read aloud')}</summary>
        {me.clues.map((clue, i) => (
          <div className="intel-card" key={clue}><span>0{i + 1}</span><p>{t(clue)}</p></div>
        ))}
      </details>
      {!me.locked && <>
        <Label>{t('01 / CHOOSE YOUR ROUTE')}</Label>
        <div className="route-options">
          {game.mission.routes.map(r => (
            <button key={r.id} aria-pressed={route === r.id} className={route === r.id ? 'selected' : ''}
              onClick={() => setRoute(r.id)}>
              <b>{t(r.label)}</b> <span>{t(r.name)}</span>
              <small>{t(r.risk)}</small>
            </button>
          ))}
        </div>
        <p className="field-note">{t('Ridge: the first wrong answer on your gear costs no alert. You still lose an attempt.')}</p>
        <Label>{t('02 / CLAIM YOUR GEAR')}</Label>
        <div className="gear-options">
          {game.gearPool.map(item => {
            const carrier = carriedBy(item.id);
            const selected = gear === item.id && !carrier;
            return (
              <button key={item.id} disabled={Boolean(carrier)} aria-pressed={selected}
                className={selected ? 'selected' : ''} onClick={() => setGear(item.id)}>
                <span className="phone-gear-art" aria-hidden="true"><GearArt id={item.id} /></span>
                <b>{t(item.name)}</b>
                <small>{carrier ? t('Carried by {name}', { name: carrier.name }) : t(item.desc)}</small>
                {(carrier || selected) && <span className="phone-stamp">{t(carrier ? 'Taken' : 'Selected')}</span>}
              </button>
            );
          })}
        </div>
        <p className="field-note">{t('You can unlock until nightfall. Unclaimed loadouts are assigned automatically when time runs out.')}</p>
        <div className={`phone-confirm ${route || gear ? 'has-choice' : ''}`}>
          {owner ? <p role="alert" className="red">{t('{name} claimed {gear}. Choose another item.', { name: owner.name, gear: gearName(gear, t) })}</p>
            : <p aria-live="polite">{t('{route} / {gear}', {
              route: route ? routeName(route, t) : t('Choose route'),
              gear: gear ? gearName(gear, t) : t('Choose gear'),
            })}</p>}
          <button className="button primary sticky-action" disabled={!route || !gear || submitting || Boolean(owner)} onClick={lock}>
            {t('Lock route & gear')} <span aria-hidden="true">→</span>
          </button>
        </div>
      </>}
    </section>
  );
}

export function Phone({ game, request, now, leave, Debrief }) {
  const { t } = useI18n();
  const { me, phase, missionIndex } = game;
  const night = ['NIGHT_ACTION', 'TRAINING'].includes(phase);
  useLayoutEffect(() => {
    if (me) window.scrollTo(0, 0);
  }, [phase, me?.locked, game.event?.id, game.event?.stage, game.checkpoint?.id, game.diversion?.eligible, game.lastEncounterResult?.id]);
  if (!me) return <main className="phone-main"><p>{t('Restoring your field controller…')}</p></main>;

  const index = game.players.findIndex(p => p.id === me.id);
  const timed = phase === 'BRIEFING' || phase === 'DAY_PLANNING';
  return (
    <main className="phone-main field-phone">
      {night && <NightController game={game} request={request} now={now} />}
      {phase !== 'LOBBY' && (
        <header className={`phone-identity ${timed ? 'phone-section-heading' : ''}`}>
          <span className="phone-badge" style={{ color: me.color }} aria-hidden="true"><Insignia index={index} /></span>
          <div>
            <Label>{phase === 'DAY_PLANNING' ? t(game.reviewing ? 'FINAL REVIEW / NIGHTFALL IN' : 'DAY PLANNING') : t('COMRADE 0{number}', { number: index + 1 })}</Label>
            <h2>{me.name}</h2>
          </div>
          {timed && <Clock deadline={game.deadline} now={now} compact />}
        </header>
      )}
      {!(phase === 'DEBRIEF' && missionIndex === 1) && <ScreenAwake />}
      {night ? null : phase === 'LOBBY' ? (
        <Lobby game={game} index={index} request={request} leave={leave} />
      ) : phase === 'OVERVIEW' ? (
        <section className="phone-waiting phone-guide">
          <div className="phone-poster" aria-hidden="true"><Poster missionIndex={missionIndex} /></div>
          <Label>{t('BEFORE MISSION 01')}</Label>
          <h1>{t(game.trainingResult === 'completed' ? 'Radio contact established.' : 'Look at the shared screen.')}</h1>
          <p>{t('Read the field guide with your squad. Keep this phone open; your host will start the mission when everyone’s ready.')}</p>
        </section>
      ) : phase === 'BRIEFING' ? (
        <section className="phone-briefing">
          <div className="phone-poster" aria-hidden="true"><Poster missionIndex={missionIndex} /></div>
          <Label>{t('OPERATION 0{number} / BRIEFING', { number: missionIndex + 1 })}</Label>
          <h1>{t(game.mission.title)}</h1>
          <p>{t(game.mission.objective)}</p>
          <div className="paper-note">
            <Label>{t('LOOK AT THE SHARED SCREEN')}</Label>
            <p>{t('Your private intel arrives when the briefing ends. Don’t make a plan without your squad.')}</p>
          </div>
        </section>
      ) : phase === 'DAY_PLANNING' ? (
        <Planning key={missionIndex} game={game} request={request} />
      ) : <Debrief game={game} now={now} leave={leave} phone />}
      {game.speed < 1 && <div className="drill-tag">{t('QUICK DRILL · HOLD FOR 0.6s')}</div>}
    </main>
  );
}
