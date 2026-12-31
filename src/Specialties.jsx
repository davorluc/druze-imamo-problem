import React from 'react';
import { useI18n } from './i18n.jsx';
import './specialties.css';

export function SpecialtyPicker({ game, request }) {
  const { t } = useI18n();
  const { me, players, specialties } = game;
  if (!specialties || !me) return null;
  return <section className="specialty-picker">
    <strong>{t('Squad specialty · once per mission')}</strong>
    <small>{t('Applies to both missions. Skip to auto-assign.')}</small>
    <div>{specialties.roles.map(role => {
      const owner = players.find(p => p.specialty === role.id);
      const selected = owner?.id === me.id;
      return <button type="button" key={role.id} aria-pressed={selected} disabled={Boolean(owner && !selected)}
        onClick={() => request('specialty', { specialty: selected ? null : role.id })}>
        <b>{selected && '✓ '}{t(role.name)}</b>
        <small>{owner && !selected ? owner.name : t(role.effect)}</small>
      </button>;
    })}</div>
  </section>;
}

export function AlertStatus({ game, now }) {
  const { t } = useI18n();
  const s = game.specialties;
  if (!s || game.phase !== 'NIGHT_ACTION') return null;
  const seconds = Math.max(0, Math.ceil((game.deadline - now) / 1000));
  let message = 'At 40 alert, only teammates can bandage you.';
  if (s.level >= 40) message = 'Patrol nearby · no self-bandaging';
  if (s.level >= 75) message = s.rallyUsed ? 'Hunted · 100 alert risks defeat!' : 'Hunted · rally on any phone for −10 alert';
  if (s.level >= 100) message = s.rescueUsed ? 'Rescue spent · reduce alert before night ends!' : 'Last chance · rescue on any phone for −25 alert!';
  return <aside className={`alert-status${s.level >= 75 ? ' red' : ''}`} role="status">
    {t(message)}{s.level === 100 && game.lastEncounterResult?.final && ` · ${seconds} s`}
  </aside>;
}

export function FieldSkills({ game, request, now }) {
  const { t } = useI18n();
  const { specialties: s, me, event, players, missionIndex } = game;
  const role = s?.roles.find(r => r.id === me?.specialty);
  if (!role || game.phase !== 'NIGHT_ACTION') return null;
  const disabled = game.paused || now >= game.deadline;
  const act = data => request('act', { missionIndex, ...data });
  const name = id => players.find(p => p.id === id)?.name;
  const timed = ['scout', 'engineer'].includes(role.id);
  return <section className="field-skills">
    <AlertStatus game={game} now={now} />
    {s.level === 100 && !s.rescueUsed && <button disabled={disabled} onClick={() => act({ kind: 'aid', action: 'rescue' })}>{t('Rescue squad · −25 alert')}</button>}
    {s.level === 75 && !s.rallyUsed && <button disabled={disabled} onClick={() => act({ kind: 'aid', action: 'rally' })}>{t('Rally squad · −10 alert')}</button>}
    <strong>{t(role.name)} · {t(me.specialtyUsed ? 'Spent' : 'Once per mission')}</strong>
    {!me.specialtyUsed && <>
      {me.wounded && role.id !== 'medic' && <small>{t('Wounded · heal to restore your specialty. You can still play.')}</small>}
      {s.targets.length ? s.targets.map(target => <button key={target} disabled={disabled}
        onClick={() => act({ kind: 'specialty', target })}>{t(role.effect)} · {name(target)}</button>) :
        <button disabled={disabled || !s.ready || (timed && now >= event?.deadline)}
          onClick={() => act({ kind: 'specialty', eventId: event?.id, stage: event?.stage })}>{t(role.effect)}</button>}
    </>}
    {players.some(p => p.wounded) && <small>{t('−75 per wound · one bandage each. At 40+, bandage others only.')}</small>}
    {s.aid.map(target => <button key={target} disabled={disabled} onClick={() => act({ kind: 'aid', target })}>
      {t('Bandage {name}', { name: name(target) })}
    </button>)}
  </section>;
}
