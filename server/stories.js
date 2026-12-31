// Public debrief facts only. Never copy event payloads, assignments or answers.
export function buildStory(game) {
  const { missionIndex, diversionResult } = game;
  const now = game.now();
  const players = new Set(game.players.map(p => p.id));
  const cleared = new Set((game.outcomes ?? []).filter(o => o.mission === missionIndex && o.success).map(o => o.id));
  const encounters = new Map();
  const story = [];
  if (missionIndex === 1 && diversionResult?.success && players.has(diversionResult.playerId)) {
    story.push({ kind: 'hero', playerId: diversionResult.playerId });
  }

  for (const e of game.playtest.events) {
    if (e.missionIndex !== missionIndex || e.phase !== 'NIGHT_ACTION' || e.at > now) continue;
    if (e.type === 'medkit_used' && players.has(e.playerId) && players.has(e.targetId)) {
      story.push({ kind: 'medic', playerId: e.playerId, targetId: e.targetId });
    }
    if (e.type === 'encounter_started' && e.eventId && cleared.has(e.obstacleId)) {
      encounters.set(e.eventId, { obstacleId: e.obstacleId, operator: e.operator, type: e.encounterType });
    }
    const run = encounters.get(e.eventId);
    if (!run) continue;
    if (e.type === 'action_submitted' && e.kind === 'flare') run.flare = e.playerId;
    if (e.type === 'answer_checked' && e.playerId === run.operator) {
      if (e.correct === false) run.retry = true;
      if (e.correct === true) run.solved = true;
    }
    if (e.type === 'lookout_completed') run.lookouts = e.participants;
    if (e.type === 'detonation_started') run.detonation = true;
    if (e.type !== 'encounter_resolved') continue;
    encounters.delete(e.eventId);
    if (!e.success || run.obstacleId !== e.obstacleId) continue;

    // This is the engine's pause-adjusted, normal-speed window, not wall time.
    const fact = { obstacleId: run.obstacleId };
    if (Number.isFinite(e.remainingMs) && e.remainingMs >= 0 && e.remainingMs <= 1000) fact.lastSecond = true;
    if (e.cause === 'flare') {
      // Submissions precede validation; only the submission immediately responsible
      // for a confirmed flare bypass earns a mention.
      if (players.has(run.flare)) story.push({ kind: 'flare', playerId: run.flare, ...fact });
    } else if (e.cause === 'completed') {
      if (run.detonation) story.push({ kind: 'detonation', ...fact });
      else if (run.type === 'hold' && run.obstacleId === 'searchlight') story.push({ kind: 'hold', ...fact });
      if (run.solved && players.has(run.operator)) {
        // The wire and squad detonation share an event id, but not a clock.
        const kind = run.retry ? 'recovery' : run.type === 'wire' ? 'wire' : 'panel';
        story.push({ kind, playerId: run.operator, ...(run.detonation ? { obstacleId: run.obstacleId } : fact) });
      }
      for (const id of run.lookouts ?? []) {
        if (players.has(id)) story.push({ kind: 'lookout', playerId: id, obstacleId: run.obstacleId });
      }
    }
  }
  return story;
}
