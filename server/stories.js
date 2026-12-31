const failures = new Map([
  ['incorrect_attempts', 'attempts'], ['missing_gear', 'gear'], ['wrong_route', 'route'],
  ['timeout', 'timeout'], ['phase_ended', 'timeout'],
]);
const validAlert = value => Number.isFinite(value) && value >= 0 && value <= 100;

// Public debrief facts only. Never copy event payloads, assignments or answers.
export function buildStory(game) {
  const { missionIndex, diversionResult } = game;
  const now = game.now();
  const players = new Set(game.players.map(p => p.id));
  const outcomes = new Map((game.outcomes ?? []).filter(o => o.mission === missionIndex).map(o => [o.id, o.success]));
  const encounters = new Map();
  const wounds = new Map();
  const story = [];
  let level = 0;
  if (missionIndex === 1 && diversionResult?.success && players.has(diversionResult.playerId)) {
    story.push({ kind: 'hero', playerId: diversionResult.playerId });
  }

  function team(ids, operator) {
    const teammateIds = [...new Set(ids)].filter(id => id !== operator && players.has(id));
    return teammateIds.length ? { teammateIds } : {};
  }

  for (const e of game.playtest.events) {
    if (e.missionIndex !== missionIndex || e.phase !== 'NIGHT_ACTION' || e.at > now) continue;
    if (e.type === 'alert_threshold' && [0, 40, 75, 100].includes(e.level)) {
      if (e.level > level) story.push({ kind: 'alarm', level: e.level });
      level = e.level;
    }
    const support = e.type === 'field_support' && players.has(e.playerId);
    if (support && validAlert(e.alert) && ['rescue', 'rally', 'jammer', 'decoy'].includes(e.action)) {
      story.push({ kind: e.action, playerId: e.playerId, alertAfter: e.alert });
    }
    const treated = e.type === 'medkit_used' || (support && ['aid', 'medic'].includes(e.action));
    if (treated && players.has(e.playerId) && players.has(e.targetId)) {
      const injury = wounds.get(e.targetId);
      if (injury) injury.medicId = e.playerId;
      else story.push({ kind: 'medic', playerId: e.playerId, targetId: e.targetId });
      wounds.delete(e.targetId);
    }
    if (e.type === 'diversion_resolved' && missionIndex === 1 && e.success === false && players.has(e.playerId)) {
      const injury = { kind: 'diversionWound', targetId: e.playerId };
      wounds.set(e.playerId, injury);
      story.push(injury);
    }
    if (e.type === 'encounter_started' && e.eventId && outcomes.has(e.obstacleId)) {
      const crew = Array.isArray(e.participants) && e.encounterType !== 'hold'
        ? [e.reader, e.verifier, ...e.participants] : [];
      encounters.set(e.eventId, { start: e, crew, assists: new Set() });
    }
    const run = encounters.get(e.eventId);
    if (!run) continue;
    const { start } = run;
    if (e.type === 'action_submitted' && e.kind === 'flare') run.flare = e.playerId;
    if (e.type === 'answer_checked' && e.playerId === start.operator) {
      if (e.correct === false) run.retry = true;
      if (e.correct === true) run.solved = true;
    }
    if (e.type === 'panel_assisted' && run.crew.includes(e.playerId)) run.assists.add(e.playerId);
    if (e.type === 'lookout_completed') run.lookouts = e.participants;
    if (e.type === 'detonation_started') run.detonation = e;
    if (e.type !== 'encounter_resolved') continue;
    encounters.delete(e.eventId);
    if (typeof e.success !== 'boolean' || start.obstacleId !== e.obstacleId || outcomes.get(e.obstacleId) !== e.success) continue;

    const fact = { obstacleId: start.obstacleId };
    // Net movement across the encounter, including any concurrent diversion.
    const before = start.alertBefore, after = e.alertAfter;
    if (validAlert(before) && validAlert(after) && before !== after) {
      fact.alertBefore = before;
      fact.alertAfter = after;
    }
    if (e.success === false) {
      const kind = run.detonation ? 'armed' : failures.get(e.cause) ?? 'setback';
      // Name recorded work even when the squad never cleared the obstacle.
      const active = run.detonation && run.solved ? [start.operator, ...run.crew] : run.assists;
      const loss = { kind, ...fact, ...team(active) };
      if (players.has(e.woundedPlayerId)) {
        loss.targetId = e.woundedPlayerId;
        wounds.set(loss.targetId, loss);
      }
      story.push(loss);
      continue;
    }
    // This is the engine's pause-adjusted, normal-speed window, not wall time.
    if (Number.isFinite(e.remainingMs) && e.remainingMs >= 0 && e.remainingMs <= 1000) fact.lastSecond = true;
    if (e.cause === 'flare') {
      if (players.has(run.flare)) story.push({ kind: 'flare', playerId: run.flare, ...fact });
    } else if (e.cause === 'completed') {
      if (run.detonation) story.push({ kind: 'detonation', ...team(run.detonation.participants), ...fact });
      else if (start.encounterType === 'hold' && start.obstacleId === 'searchlight') {
        story.push({ kind: 'hold', ...team(start.participants), ...fact });
      }
      if (run.solved && players.has(start.operator)) {
        // The wire and squad detonation share an event id, but not a clock.
        const kind = run.retry ? 'recovery' : start.encounterType === 'wire' ? 'wire' : 'panel';
        const crew = team(run.crew, start.operator);
        story.push({ kind, playerId: start.operator, ...crew, ...(run.detonation ? { obstacleId: start.obstacleId } : fact) });
      }
      for (const id of run.lookouts ?? []) {
        if (players.has(id)) story.push({ kind: 'lookout', playerId: id, obstacleId: start.obstacleId });
      }
    }
  }
  return story;
}
