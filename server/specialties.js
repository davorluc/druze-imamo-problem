const roles = [
  { id: 'scout', name: 'Scout', effect: '+12 s on this obstacle' },
  { id: 'medic', name: 'Corpsman', effect: 'Heal one wound and cut alert by 10' },
  { id: 'jammer', name: 'Radio jammer', effect: 'Cut alert by 15' },
  { id: 'engineer', name: 'Engineer', effect: '+8 s on a panel and −5 alert' },
  { id: 'quartermaster', name: 'Quartermaster', effect: 'Refill a spent flare or medkit' },
  { id: 'decoy', name: 'Pathfinder', effect: 'At 40+ alert, lose the patrol: −20' },
];

function check(ok) {
  if (!ok) throw new Error('Field support unavailable.');
}

export function chooseSpecialty(game, p, data) {
  const id = data?.specialty;
  check(game.phase === 'LOBBY' && p?.connected && game.players.includes(p));
  check(id === null || roles.some(role => role.id === id));
  if (id && game.players.some(other => other !== p && other.specialty === id)) {
    throw new Error('Specialty already taken.');
  }
  p.specialty = id;
}

export function startSpecialties(game) {
  const free = roles.filter(role => !game.players.some(p => p.specialty === role.id));
  for (const p of game.players) {
    p.specialty ??= free.shift().id;
    p.specialtyUsed = p.aidUsed = false;
  }
  game.specialties = { level: 0, rallyUsed: false, rescueUsed: false };
}

export function updateAlert(game) {
  const state = game.specialties;
  if (!state || game.phase !== 'NIGHT_ACTION' || game.paused) return;
  const level = game.alert >= 100 ? 100 : game.alert >= 75 ? 75 : game.alert >= 40 ? 40 : 0;
  if (state.level !== level) {
    state.level = level;
    game.record('alert_threshold', { level, alert: game.alert });
  }
  // The final result normally leaves only six seconds. Grant grace once, not
  // on every tick, and use the phase clock so pauses shift it automatically.
  if (level === 100 && !state.rescueUsed && !state.graceGranted && game.lastEncounterResult?.final) {
    state.graceGranted = true;
    game.deadline = Math.max(game.deadline, game.now() + 12000 * game.speed);
  }
}

// The phone and server use the same eligibility rules. Never expose panel data.
function options(game, p) {
  const e = game.event;
  const live = e && (game.pausedAt ?? game.now()) < e.deadline;
  const wounded = game.players.filter(other => other.wounded);
  const aid = p.aidUsed ? [] : wounded.filter(other => other !== p || game.alert < 40);
  let targets = [];
  let ready = false;
  if (!p.specialtyUsed && (!p.wounded || p.specialty === 'medic')) {
    switch (p.specialty) {
      case 'scout': ready = Boolean(live); break;
      case 'engineer': ready = Boolean(live && e.panel && !e.missingGear); break;
      case 'medic': targets = wounded; break;
      case 'quartermaster': targets = game.players.filter(other => other.used && ['flare_gun', 'medkit'].includes(other.gear)); break;
      case 'jammer': ready = game.alert > 0; break;
      case 'decoy': ready = game.alert >= 40; break;
    }
  }
  return { ready, targets: targets.map(x => x.id), aid: aid.map(x => x.id) };
}

export function specialtyView(game, p) {
  const state = game.specialties;
  return { roles, ...state, ...(state && p && game.phase === 'NIGHT_ACTION' && options(game, p)) };
}

export function specialtyAction(game, p, data) {
  const state = game.specialties;
  check(state && p?.connected && game.players.includes(p) && !game.paused && game.phase === 'NIGHT_ACTION' && game.now() < game.deadline);
  check(data?.missionIndex === game.missionIndex);
  const { ready, targets, aid } = options(game, p);
  const target = game.players.find(other => other.id === data.target);
  let reduction = 0;
  if (data.kind === 'aid') {
    if (data.action === 'rescue') {
      check(game.alert >= 100 && !state.rescueUsed);
      state.rescueUsed = true;
      reduction = 25;
    } else if (data.action === 'rally') {
      check(game.alert >= 75 && game.alert < 100 && !state.rallyUsed);
      state.rallyUsed = true;
      reduction = 10;
    } else {
      check(data.action === undefined && aid.includes(data.target));
      target.wounded = false;
      p.aidUsed = true;
    }
  } else {
    check(data.kind === 'specialty' && (ready ? data.target === undefined : targets.includes(data.target)));
    if (p.specialty === 'scout' || p.specialty === 'engineer') {
      const e = game.event;
      check(data.eventId === e.id && (data.stage ?? null) === (e.stage ?? null));
      const extra = (p.specialty === 'scout' ? 12000 : 8000) * game.speed;
      if (e.windowMs != null) e.windowMs += extra;
      e.deadline += extra;
      game.deadline = Math.max(game.deadline, e.deadline + (e.spec.final ? 0 : 8000 * game.speed));
      if (p.specialty === 'engineer') reduction = 5;
    } else if (p.specialty === 'medic') {
      target.wounded = false;
      reduction = 10;
    } else if (p.specialty === 'quartermaster') target.used = false;
    else reduction = p.specialty === 'jammer' ? 15 : 20;
    p.specialtyUsed = true;
  }
  game.alert = Math.max(0, game.alert - reduction);
  const action = data.kind === 'specialty' ? p.specialty : data.action ?? 'aid';
  game.record('field_support', { playerId: p.id, action, targetId: target?.id, alert: game.alert });
}
