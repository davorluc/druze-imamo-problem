import React, { useSyncExternalStore } from 'react';
import { useI18n } from './i18n.jsx';
import { makeTranslator } from './translate.js';
import mixer from './locales/mixer.js';
import { getMix, setVolume, subscribeMix } from './tv-audio.js';
import './mixer.css';

export function Mixer() {
  const { locale } = useI18n();
  const t = makeTranslator(locale, mixer);
  const levels = useSyncExternalStore(subscribeMix, getMix);
  return <details className="tv-mixer"
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}
    onKeyDown={e => {
      if (e.key === 'Escape') {
        e.currentTarget.open = false;
        e.currentTarget.querySelector('summary').focus();
      }
    }}>
    <summary className="icon-button" aria-label={t('Audio mixer')} title={t('Audio mixer')}>
      <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.5" fill="none" aria-hidden="true">
        <path d="M4 2v5m0 4v7M10 2v10m0 4v2M16 2v2m0 4v10" />
        <circle cx="4" cy="9" r="2" /><circle cx="10" cy="14" r="2" /><circle cx="16" cy="6" r="2" />
      </svg>
    </summary>
    <div className="tv-mixer-panel">
      {['music', 'effects'].map(channel => <label key={channel}>
        {t(channel === 'music' ? 'Music' : 'Sound effects')}
        <span aria-hidden="true">{levels[channel]}%</span>
        <input type="range" min="0" max="100" value={levels[channel]} aria-valuetext={`${levels[channel]}%`}
          onChange={e => setVolume(channel, e.target.valueAsNumber)} />
      </label>)}
    </div>
  </details>;
}
