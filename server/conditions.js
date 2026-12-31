import { randomInt } from 'node:crypto';
import { FIELD_CONDITIONS } from '../shared/content.js';

export function setupConditions(game) {
  const weather = FIELD_CONDITIONS[randomInt(FIELD_CONDITIONS.length)];
  const intel = new Map(game.players.map(p => [p.id, []]));
  const recipients = [...intel.values()];
  let next = randomInt(recipients.length);
  // Two distinct approaches per mobile kit. Split the alternatives across phones.
  for (const obstacle of game.mission.obstacles) {
    if (!obstacle.gear || obstacle.requiredRoute || obstacle.final) continue;
    const routes = game.mission.routes.map(r => r.id);
    for (const seconds of [8, 2]) {
      const [route] = routes.splice(randomInt(routes.length), 1);
      recipients[next++ % recipients.length].push({ gear: obstacle.gear, route, seconds });
    }
  }
  game.conditions = { weather, intel };
}

export function conditionView(game, player) {
  const c = game.conditions;
  if (!c) return null;
  const view = { report: c.weather.report };
  if (game.missionIndex === 1) view.carryover = game.results[0]?.success
    ? 'Garrison secured · −5 alert per failed encounter'
    : 'Garrison lost · +25 starting alert';
  const reports = c.intel.get(player?.id);
  if (reports) view.intel = reports.map(report => ({ ...report }));
  return view;
}

export function applyConditions(game, e) {
  const c = game.conditions;
  if (!c || e.missingGear) return;
  const carrier = e.spec.gear && game.players.find(p => p.gear === e.spec.gear);
  const report = carrier && [...c.intel.values()].flat().find(r => r.gear === carrier.gear && r.route === carrier.route);
  const seconds = (e.spec.id === c.weather.obstacle ? c.weather.seconds : 0) + (report?.seconds ?? 0);
  // The engine already includes the road and river escort in the base window.
  const extra = seconds * 1000 * game.speed;
  e.windowMs += extra;
  e.deadline += extra;
}
