import { randomInt, randomUUID } from 'node:crypto';

export function startCheckpoint(game) {
  if (game.checkpoint || game.checkpointResult) return;
  const mill = randomInt(2) === 0;
  const reports = new Map(game.players.map((player, i) => [player.id, { post: i + 1, guards: randomInt(1, 4) }]));
  const windowMs = 24000 * game.speed;
  game.checkpoint = {
    id: randomUUID(), deadline: game.now() + windowMs,
    scene: mill ? 'Roadblock at the mill' : 'Roadblock at the ferry',
    capacity: reports.size * 2 - (mill ? 0 : 1), reports, votes: new Map(),
  };
  game.addLog(game.checkpoint.scene);
  game.record('checkpoint_started', { checkpointId: game.checkpoint.id, windowMs });
}

export function checkpointView(game, player) {
  const c = game.checkpoint;
  if (!c) return null;
  const view = { id: c.id, deadline: c.deadline, scene: c.scene, capacity: c.capacity, voted: c.votes.size, total: c.reports.size };
  if (player && c.reports.has(player.id)) {
    view.intel = { ...c.reports.get(player.id) };
    view.myVote = c.votes.get(player.id) ?? null;
  }
  return view;
}

export function voteCheckpoint(game, player, data) {
  const c = game.checkpoint;
  if (!c || data?.checkpointId !== c.id || game.now() >= c.deadline) throw new Error('Checkpoint vote closed.');
  if (!c.reports.has(player?.id) || !['detour', 'distract', 'bluff'].includes(data.choice)) throw new Error('Invalid checkpoint vote.');
  if (c.votes.has(player.id)) throw new Error('Your vote is already locked.');
  c.votes.set(player.id, data.choice);
  if (c.votes.size === c.reports.size) resolveCheckpoint(game);
}

export function tickCheckpoint(game) {
  if (game.checkpoint && game.now() >= game.checkpoint.deadline) resolveCheckpoint(game);
}

function resolveCheckpoint(game) {
  const c = game.checkpoint;
  const votes = [...c.votes.values()];
  const choice = ['distract', 'bluff'].find(option => votes.filter(v => v === option).length > votes.length / 2) ?? 'detour';
  const reports = [...c.reports.values()];
  const guards = reports.reduce((sum, report) => sum + report.guards, 0);
  const reinforced = reports.filter(report => report.guards === 3).length;
  const { success, cost, outcome } = {
    detour: { success: true, cost: 5, outcome: 'Detour taken' },
    distract: guards <= c.capacity
      ? { success: true, cost: -5, outcome: 'Guards distracted' }
      : { success: false, cost: 15, outcome: 'Distraction failed' },
    bluff: reinforced <= 1
      ? { success: true, cost: -10, outcome: 'Bluff worked' }
      : { success: false, cost: 20, outcome: 'Bluff exposed' },
  }[choice];
  const before = game.alert;
  game.alert = Math.max(0, Math.min(100, before + cost));
  const delta = game.alert - before;
  const change = `${delta > 0 ? '+' : ''}${delta}`;
  const evidence = choice === 'bluff' ? `Reinforced posts ${reinforced}/1` : `${guards}/${c.capacity}`;
  const text = `Checkpoint: ${outcome} · ${evidence} · Alert ${change}`;
  game.checkpointResult = { choice, success, guards, reinforced, capacity: c.capacity, delta, text };
  game.checkpoint = null;
  game.addLog(text);
  game.record('checkpoint_resolved', { checkpointId: c.id, choice, success, voted: c.votes.size, alertBefore: before, alertAfter: game.alert });
}
