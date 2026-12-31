import React from 'react';
import { Label } from './FieldDisplay.jsx';
import { useI18n } from './i18n.jsx';
import './documents.css';

const descriptions = {
  'loop-1': 'Loop above a hook, one dot below',
  'loop-3': 'Loop above a hook, three dots below',
  'fork-1': 'Fork above a hook, one dot below',
  'fork-3': 'Fork above a hook, three dots below',
};

function Stamp({ stamp, label }) {
  const [symbol, dots] = stamp.split('-');
  return <svg viewBox="-60 -60 120 120" role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label} fill="currentColor">
    <g fill="none" stroke="currentColor">
      <circle r="55" strokeWidth="5" />
      <circle r="48" strokeWidth="2" />
      <path d="M-29 -31Q0 -52 29 -31" strokeWidth="5" strokeDasharray="3 3" />
    </g>
    {[-1, 1].map(side => <path key={side} transform={`scale(${side} 1)`} d="M20 -16H43L38 -9H20ZM20 -5H37L31 2H20ZM20 6H30L24 13H20Z" />)}
    <g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M-13 3L10 -4Q17 14 3 18Q-8 21 -8 10M-11 16L-5 8L1 13" />
      <path d={symbol === 'loop' ? 'M-6 1C-7 -14 18 -11 10 -24C3 -34 -18 -21 -6 -12L9 -4' : 'M-6 1L-8 -12L-15 -23M-8 -12L4 -28M-8 -12L14 -17L10 -4'} />
    </g>
    {(dots === '3' ? [-16, 0, 16] : [0]).map(x => <circle key={x} cx={x} cy="31" r="5.5" />)}
  </svg>;
}

export function DocumentReader({ target, name }) {
  const { t } = useI18n();
  return <>
    <div className="assignment-instruction document-orders">
      <Label>{t('DO NOT SHOW YOUR SCREEN')}</Label>
      <p>{t('Describe the symbol and the dots aloud to {name}.', { name })}</p>
    </div>
    <div className="stamp-paper stamp-target"><Stamp stamp={target} label={t(descriptions[target])} /></div>
  </>;
}

export function StampChoices({ options, disabled, onChoose }) {
  const { t } = useI18n();
  return <div className="stamp-choices">
    {options.map(stamp => <button key={stamp} className="stamp-paper" aria-label={t(descriptions[stamp])}
      disabled={disabled} onClick={() => onChoose(stamp)}><Stamp stamp={stamp} /></button>)}
  </div>;
}
