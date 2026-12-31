import { randomInt, randomUUID } from 'node:crypto';

export function startDiversion(game) {
  const e = game.event;
  if (game.missionIndex !== 1 || e?.spec.type !== 'sniper' || e.missingGear || game.diversion || game.diversionResult) return;
  const windowMs = 18000 * game.speed;
  // Keep the original assignments even after the sniper encounter is gone.
  game.diversion = {
    id: randomUUID(), deadline: game.now() + windowMs, playerId: null,
    assigned: [e.operator, e.reader, e.verifier, ...e.participants],
    sequence: Array.from({ length: 6 }, () => randomInt(1, 4)), step: 0,
  };
  game.diversionResult = null;
  game.record('diversion_started', { diversionId: game.diversion.id, eventId: e.id, windowMs });
  game.addLog('Diversion: one volunteer needed.');
}

function eligible(d, player) {
  return player?.connected && !d.assigned.includes(player.id) && (!d.playerId || d.playerId === player.id);
}

export function diversionView(game, player) {
  const d = game.diversion;
  if (!d) return null;
  const view = { id: d.id, deadline: d.deadline, playerId: d.playerId };
  if (eligible(d, player)) {
    view.eligible = true;
    if (d.playerId) Object.assign(view, { sequence: [...d.sequence], step: d.step });
  }
  return view;
}

function finish(game, cause) {
  const { id, playerId } = game.diversion;
  game.diversion = null;
  const success = cause === 'completed';
  const bonus = success ? 100 : 0;
  if (playerId) {
    const player = game.players.find(p => p.id === playerId);
    game.diversionResult = { playerId, success, bonus };
    if (success) {
      game.alert = Math.max(0, game.alert - 10);
      game.credit(playerId, 'diversion');
      game.addLog(`${player.name} drew the patrol away. +100 points.`);
    } else {
      if (player) player.wounded = true;
      game.addLog(player ? `${player.name} was wounded during the diversion.` : 'Diversion failed.');
    }
  } else game.addLog('No volunteer. No penalty.');
  game.record('diversion_resolved', { diversionId: id, playerId, cause, success, bonus, alertAfter: game.alert });
}

export function tickDiversion(game) {
  const d = game.diversion;
  if (!d) return;
  if (d.playerId && !game.players.some(p => p.id === d.playerId && p.connected)) finish(game, 'disconnect');
  else if (game.now() >= d.deadline) finish(game, d.playerId ? 'timeout' : 'unclaimed');
}

export function actDiversion(game, player, data) {
  const d = game.diversion;
  if (!d || data.diversionId !== d.id || game.now() >= d.deadline) throw new Error('Diversion closed.');
  if (!eligible(d, player)) throw new Error('Diversion unavailable.');
  if (data.action === 'volunteer' && !d.playerId) {
    d.playerId = player.id;
    // Reading the offer and deciding to volunteer must not consume the code window.
    const windowMs = 18000 * game.speed;
    d.deadline = game.now() + windowMs;
    game.record('diversion_claimed', { diversionId: d.id, playerId: player.id, windowMs });
    game.addLog(`${player.name} is distracting the patrol.`);
    return;
  }
  if (!d.playerId || data.action !== 'tap' || data.step !== d.step || ![1, 2, 3].includes(data.signal)) {
    throw new Error('Invalid diversion action.');
  }
  if (data.signal !== d.sequence[d.step]) finish(game, 'wrong_signal');
  else if (++d.step === d.sequence.length) finish(game, 'completed');
}
