import { randomInt } from 'node:crypto';

const pick = list => list[randomInt(list.length)];
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function codebook(keys, values) {
  const shuffled = shuffle(values);
  return Object.fromEntries(keys.map((key, i) => [key, shuffled[i]]));
}

function radio(roles) {
  const frequencies = shuffle(['40.2', '41.5', '42.1', '43.8', '45.3', '46.9', '47.4', '48.6']).slice(0, 4).sort();
  const bearings = ['045', '090', '135', '180', '225', '270', '315', '360'];
  const responses = ['LIMA', 'OSCAR', 'DELTA', 'TANGO'];
  const book = codebook(['ALFA', 'BRAVO', 'ECHO', 'KILO'], responses);
  const call = pick(Object.keys(book));
  const frequency = pick(frequencies);
  const bearing = pick(bearings);
  const clues = { operator: {}, reader: { frequency }, auth: { responses: book }, antenna: {} };
  clues[roles.caller ? 'caller' : 'operator'] = { call };
  if (roles.scout) clues.scout = { bearing };
  else clues.reader.bearing = bearing;
  return { clues, frequencies, responses, bearings, frequency, response: book[call], bearing, dial: null };
}

function wire(roles) {
  const symbols = codebook(['A', 'B', 'C'], ['circle', 'triangle', 'square']);
  const colors = codebook(['1', '2', '3'], ['red', 'blue', 'yellow']);
  const symbolCode = pick(Object.keys(symbols));
  const colorCode = pick(Object.keys(colors));
  const symbol = symbols[symbolCode];
  const color = colors[colorCode];
  // Every individual clue matches several wires; only the intersection is unique.
  const pairs = Object.values(symbols).flatMap(symbol => Object.values(colors).map(color => ({ symbol, color })));
  const wires = shuffle(pairs).map((pair, i) => ({ id: `W${i + 1}`, ...pair }));
  const clues = { operator: {}, power: {}, reader: { symbol }, color: { color } };
  if (roles.symbolKey) {
    clues.symbolKey = { symbolCode };
    clues.reader = { symbols };
  }
  if (roles.colorKey) {
    clues.colorKey = { colorCode };
    clues.color = { colors };
  }
  return { clues, wires, target: wires.find(w => w.symbol === symbol && w.color === color).id };
}

export function setupPanel(game, e) {
  const isRadio = e.spec.type === 'radio';
  const jobs = isRadio ? ['auth', 'antenna', 'caller', 'scout'] : ['color', 'power', 'symbolKey', 'colorKey'];
  const roles = { operator: e.operator, reader: e.reader };
  const others = shuffle(game.players.filter(p => p.id !== e.operator && p.id !== e.reader));
  e.participants = others.map((p, i) => {
    const id = game.assign(p);
    roles[jobs[i]] = id;
    return id;
  });
  e.verifier = null;
  e.panel = { roles, ready: false, ...(isRadio ? radio(roles) : wire(roles)) };
}

function roleOf(panel, p) {
  return Object.keys(panel.roles).find(role => panel.roles[role] === p.id);
}

export function panelView(game, e, p) {
  const panel = e.panel;
  const view = { roles: { ...panel.roles }, ready: panel.ready };
  const role = p && roleOf(panel, p);
  if (!role) return view;
  view.role = role;
  view.clue = panel.clues[role];
  if (role === 'antenna') Object.assign(view, { bearings: panel.bearings, dial: panel.dial });
  if (role === 'operator') {
    if (panel.wires) view.wires = panel.wires;
    else Object.assign(view, { frequencies: panel.frequencies, responses: panel.responses });
  }
  return view;
}

export function clearPanel(e, id) {
  const panel = e?.panel;
  if (!panel || (id != null && id !== (panel.roles.power ?? panel.roles.antenna))) return;
  panel.ready = false;
  if (panel.bearings) panel.dial = null;
}

export function panelAction(game, e, p, data) {
  if (!e?.panel || !data?.eventId || data.eventId !== e.id) throw new Error('That obstacle has already ended.');
  if (!p?.connected) throw new Error('Reconnect before acting.');
  if (game.paused) throw new Error('The operation is paused.');
  const panel = e.panel;
  const role = roleOf(panel, p);
  if (role === 'antenna' && data.kind === 'align' && panel.bearings.includes(data.bearing)) {
    panel.dial = data.bearing;
    panel.ready = panel.dial === panel.bearing;
    return;
  }
  if (role === 'power' && data.kind === 'power' && typeof data.active === 'boolean') {
    panel.ready = data.active;
    return;
  }
  if (role === 'operator' && data.kind === 'submit') {
    if (!panel.ready) throw new Error(panel.wires ? 'Hold the power switch first.' : 'Align the antenna first.');
    if (panel.wires) {
      if (panel.wires.some(w => w.id === data.value)) return data.value === panel.target;
    } else if (panel.frequencies.includes(data.frequency) && panel.responses.includes(data.response)) {
      return data.frequency === panel.frequency && data.response === panel.response;
    }
  }
  throw new Error('Invalid panel action.');
}
