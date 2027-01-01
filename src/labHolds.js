import { useEffect, useSyncExternalStore } from 'react';

const seat = import.meta.env.DEV && new URLSearchParams(location.search).has('labSeat');
const listeners = new Set();
let enabled = true;

// The dashboard sends the preference on iframe load, before the phone joins.
if (seat) {
  function receive({ origin, source, data }) {
    if (origin !== location.origin || source !== window.parent) return;
    if (data?.type !== 'lab:holds' || typeof data.enabled !== 'boolean') return;
    enabled = data.enabled;
    listeners.forEach(notify => notify());
  }
  window.addEventListener('message', receive);
  import.meta.hot?.dispose(() => window.removeEventListener('message', receive));
}

function subscribe(notify) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export const labPress = Symbol('lab press');

export function useLabToggle(game, active, press, release) {
  const toggle = useSyncExternalStore(subscribe, () => !!(seat && game.lab && enabled));
  useEffect(() => {
    // Switching modes must not leave a press without a matching release.
    if (active.current !== null && (active.current === labPress) !== toggle) release(active.current);
  }, [toggle]);
  if (!toggle) return null;
  // Native clicks support touch, mouse, Space and Enter, without capturing focus.
  return {
    onPointerDown: undefined,
    onBlur: undefined,
    onKeyDown: e => { if (e.repeat) e.preventDefault(); },
    onKeyUp: undefined,
    onClick: () => {
      if (game.paused) return;
      if (active.current === labPress) release(labPress);
      else press(labPress);
    },
  };
}
