import { randomInt } from 'node:crypto';
import { makeDocuments, makeVariants, stampParts } from '../shared/documents.js';

const posts = {
  Flag: ['Red flag', 'Blue flag'],
  Roof: ['Flat roof', 'Pointed roof'],
  Windows: ['One window', 'Two windows'],
  Landmark: ['Pine', 'Boulder'],
  Mast: ['Dish', 'Aerial'],
};
const bearings = ['NORTH', 'EAST', 'SOUTH', 'WEST'];

function landscape(count) {
  const { target, options } = makeVariants(posts, count);
  const rows = options.length / 2;
  options.forEach((post, id) => Object.assign(post, {
    id, x: (id % 2 ? 71 : 25) + randomInt(-4, 5),
    y: (rows === 2 ? 36 : 25) + Math.floor(id / 2) * (rows === 2 ? 40 : 30),
  }));
  return { target, options };
}

export function setupPuzzle(game, e) {
  const type = e.spec.type;
  const others = game.players.filter(p => p.connected && p.id !== e.operator && p.id !== e.reader);
  if (type === 'sniper' && game.missionIndex === 1 && others.length) others.splice(randomInt(others.length), 1);
  e.participants = others.map(p => game.assign(p));
  e.verifier = null;
  const witnesses = [e.reader, ...e.participants];
  const count = witnesses.length;
  const roles = [{ id: e.operator, key: 'Operator', ready: false }];
  const clues = {};
  const panel = { roles, clues };
  if (type === 'sniper') Object.assign(panel, landscape(count));
  if (type === 'documents') Object.assign(panel, makeDocuments(count));
  if (type === 'interrupt') panel.target = witnesses.map(() => bearings[randomInt(bearings.length)]);
  witnesses.forEach((id, i) => {
    const key = type === 'interrupt' ? `Signal ${i + 1}` : Object.keys(type === 'sniper' ? posts : stampParts)[i];
    const value = type === 'sniper' ? panel.target[key] : type === 'documents' ? panel.target.split('-')[i] : panel.target[i];
    clues[id] = { key, value };
    roles.push({ id, key, ready: false });
  });
  e.panel = panel;
}

export function puzzleView(game, e, p) {
  const { roles, clues, options } = e.panel;
  const view = { roles: roles.map(role => ({ ...role })) };
  if (p?.id === e.operator && options) view.options = options;
  if (p && clues[p.id]) view.clue = clues[p.id];
  return view;
}

export function clearPuzzle(e, id) {
  for (const role of e?.panel?.roles ?? []) {
    if (id === undefined || role.id === id) role.ready = false;
  }
}

export function puzzleAction(game, e, p, data) {
  if (data?.eventId !== e.id) throw new Error('That obstacle has already ended.');
  if (!p?.connected) throw new Error('Reconnect before acting.');
  const { roles, target, options } = e.panel;
  const role = roles.find(r => r.id === p.id);
  if (data.kind === 'ready' && role && p.id !== e.operator) {
    role.ready = true;
    return;
  }
  if (p.id !== e.operator || data.kind !== 'submit') throw new Error('Relay your instructions to the assigned operator.');
  if (!roles.slice(1).every(r => r.ready)) throw new Error('Wait for all reports.');
  const { x, y, value } = data;
  if (e.spec.type === 'sniper') {
    if ([x, y].every(n => Number.isFinite(n) && n >= 0 && n <= 100)) return Math.hypot(x - target.x, y - target.y) <= 10;
  } else if (e.spec.type === 'documents') {
    if (options.includes(value)) return value === target;
  } else if (Array.isArray(value) && value.length === target.length && target.every((_, i) => bearings.includes(value[i]))) {
    return target.every((bearing, i) => bearing === value[i]);
  }
  throw new Error('Check your controls.');
}
