import { isIPv4 } from 'node:net';
import { labInspect, labScenario } from './lab-scenarios.js';
import { updateAlert } from './specialties.js';

function loopback(address) {
  if (address === '::1') return true;
  const ip = address?.replace(/^::ffff:/, '');
  return isIPv4(ip) && ip.startsWith('127.');
}

export function requireLabAccess(socket) {
  // Vite also connects from loopback. Its proxy appends the actual client IP.
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  const origin = socket.handshake.headers.origin;
  if (process.env.LAB !== '1' || process.env.NODE_ENV === 'production' ||
      (origin && !['localhost', '[::1]', '127.0.0.1'].includes(new URL(origin).hostname)) ||
      !loopback(socket.handshake.address) ||
      (forwarded !== undefined && !forwarded.split(',').every(ip => loopback(ip.trim())))) {
    throw new Error('Lab access requires a local development connection.');
  }
}

export function labClock() {
  let anchor = performance.now();
  let time = Date.now();
  let speed = 1;
  let frozen = false;
  const at = wall => time + (frozen ? 0 : (wall - anchor) * speed);
  function update(nextSpeed, nextFrozen) {
    const wall = performance.now();
    time = at(wall);
    anchor = wall;
    speed = nextSpeed;
    frozen = nextFrozen;
  }
  return {
    now: () => Math.floor(at(performance.now())),
    snapshot: now => ({ speed, frozen, now }),
    setSpeed(value) {
      if (!Number.isFinite(value) || value <= 0 || value > 100) throw new Error('Choose a speed above 0 and at most 100.');
      update(value, frozen);
    },
    freeze(value) {
      if (typeof value !== 'boolean') throw new Error('Specify whether to freeze the clock.');
      update(speed, value);
    }
  };
}

function setCondition(game, { alert, wounded, playerId = game.event?.operator ?? game.players[0]?.id }) {
  if (alert === undefined && wounded === undefined) throw new Error('Specify alert or wounded.');
  if (alert !== undefined && (!Number.isInteger(alert) || alert < 0 || alert > 100)) throw new Error('Choose alert from 0 to 100.');
  if (wounded !== undefined) {
    const player = game.players.find(p => p.id === playerId);
    if (!player || typeof wounded !== 'boolean') throw new Error('Choose a player and wound status.');
    player.wounded = wounded;
  }
  if (alert !== undefined) {
    game.alert = alert;
    updateAlert(game);
  }
}

export function labAction(game, action) {
  const clock = game.labClock;
  if (!clock) throw new Error('Create a lab room first.');
  switch (action.type) {
    case 'speed': return clock.setSpeed(action.speed);
    case 'freeze': return clock.freeze(action.frozen);
    case 'inspect': return { solution: labInspect(game) };
    case 'condition': return setCondition(game, action);
    case 'jump': case 'retry': case 'reroll': case 'success': case 'failure':
      if (action.mission !== undefined && ![0, 1].includes(action.mission)) throw new Error('Choose mission 0 or 1.');
      return { solution: labScenario(game, action, game.now()) };
    default: throw new Error('Unknown lab action.');
  }
}
