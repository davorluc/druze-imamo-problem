import assert from 'node:assert/strict';

// Coordinate the phones using only the clues and controls in their snapshots.
export function alignRadio(game) {
  const { id: eventId, panel: { roles } } = game.snapshot().event;
  const phone = role => game.snapshot(roles[role]).event.panel;
  const { frequency, bearing } = phone('reader').clue;
  const { call } = phone(roles.caller ? 'caller' : 'operator').clue;
  const response = phone('auth').clue.responses[call];
  game.act(roles.antenna, { kind: 'align', eventId, bearing: roles.scout ? phone('scout').clue.bearing : bearing });
  return { kind: 'submit', eventId, frequency, response };
}

export function solve(game, advance) {
  const { id: eventId, type, operator, participants, panel } = game.snapshot().event;
  const phone = id => game.snapshot(id).event.panel;
  const submit = data => game.act(operator, { kind: 'submit', eventId, ...data });
  if (type === 'hold') {
    for (const id of participants) game.act(id, { kind: 'hold', down: true, eventId });
    advance(3001 * game.speed);
    return;
  }
  if (type === 'radio') return game.act(operator, alignRadio(game));
  const { roles } = panel;
  if (type === 'wire') {
    const clue = role => phone(roles[role]).clue;
    const symbol = roles.symbolKey ? clue('reader').symbols[clue('symbolKey').symbolCode] : clue('reader').symbol;
    const color = roles.colorKey ? clue('color').colors[clue('colorKey').colorCode] : clue('color').color;
    const matches = phone(operator).wires.filter(w => w.symbol === symbol && w.color === color);
    assert.equal(matches.length, 1);
    game.act(roles.power, { kind: 'power', active: true, eventId });
    return submit({ value: matches[0].id });
  }
  const reports = roles.slice(1).map(({ id, key }) => {
    const { clue } = phone(id);
    assert.equal(clue.key, key);
    game.act(id, { kind: 'ready', eventId });
    return clue;
  });
  const values = reports.map(r => r.value);
  if (type === 'interrupt') return submit({ value: values });
  const { options } = phone(operator);
  if (type === 'documents') {
    const value = values.join('-');
    assert.ok(options.includes(value));
    return submit({ value });
  }
  assert.equal(type, 'sniper');
  const matches = options.filter(post => reports.every(({ key, value }) => post[key] === value));
  assert.equal(matches.length, 1);
  const [{ x, y }] = matches;
  submit({ x, y });
}
