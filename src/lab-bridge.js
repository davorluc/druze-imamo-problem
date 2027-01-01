// Only mounted by development frames inside /dev. Credentials stay in the frame.
export const labSeat = import.meta.env.DEV && window.parent !== window
  ? new URLSearchParams(location.search).get('labSeat') : null;

export function connectLabFrame(socket, saveSession) {
  const params = new URLSearchParams(location.search);
  const host = labSeat === 'tv';
  function send(type, data) {
    window.parent.postMessage({ type, data }, location.origin);
  }
  function command(event, data, done) {
    socket.timeout(6000).emit(event, data, (err, result) => {
      if (err || !result?.ok) send('lab:error', result?.error || 'No lab response. Start the server with npm run dev.');
      else done?.(result);
    });
  }
  function start() {
    if (host) command('lab:create', {}, saveSession);
    else {
      const name = params.get('name');
      command('join', { name, code: params.get('room') }, result => {
        saveSession({ ...result, name });
        command('ready', { ready: true });
      });
    }
  }
  function receive({ origin, source, data }) {
    if (origin !== location.origin || source !== window.parent || !data) return;
    if (data.type === 'lab:connect' && !host) {
      if (data.connected) socket.connect();
      else socket.disconnect();
    }
    if (!host || data.type !== 'lab:command') return;
    if (!socket.connected) return send('lab:error', 'Host disconnected.');
    const { action } = data;
    if (['pause', 'resume', 'playtestNote'].includes(action.type)) {
      command(action.type, { text: action.text }, () => {
        if (action.type === 'playtestNote') send('lab:note', action.text);
      });
    } else command('lab:action', action, result => {
      if (action.type === 'inspect') send('lab:solution', result.solution);
    });
  }
  function state(game) {
    if (!game.lab) return;
    if (host) send('lab:state', game);
    else {
      const { me, event, checkpoint, diversion } = game;
      const report = Array.isArray(event?.panel?.roles) && event.panel.roles.find(r => r.id === me?.id);
      const role = checkpoint ? (checkpoint.myVote ? 'voted' : 'vote')
        : diversion?.eligible ? 'diversion'
        : event?.holds.includes(me?.id) ? 'holding'
        : event?.panel?.role ?? (report ? `${report.key}${report.ready ? ' ✓' : ''}` : me?.assignment?.role)
          ?? (game.phase === 'LOBBY' && me?.ready ? 'ready' : me?.gear?.replaceAll('_', ' '));
      send('lab:role', role);
    }
  }
  window.addEventListener('message', receive);
  socket.on('state', state);
  return { start, dispose() { window.removeEventListener('message', receive); socket.off('state', state); } };
}
