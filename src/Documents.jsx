import React from 'react';
import { useI18n } from './i18n.jsx';
import './documents.css';

function Animal({ rabbit }) {
  return <g stroke="currentColor" strokeWidth="3" strokeLinejoin="round" fill="none">
    <path d={rabbit ? 'M-10 -9C-28 -43 -7 -44 -4 -12H4C7 -44 28 -43 10 -9C25 9 7 16 0 16S-25 9 -10 -9Z' : 'M-17 0L-16 -22L-6 -13Q0 -15 6 -13L16 -22L17 0Q16 14 0 16Q-16 14 -17 0ZM-9 5L-25 1M-9 8L-24 12M9 5L25 1M9 8L24 12'} />
    <path d="M-8 -3v4M8 -3v4M-3 5H3L0 8Z" />
  </g>;
}

function Emblem({ value }) {
  switch (value) {
    case 'Cat': case 'Rabbit': return <Animal rabbit={value === 'Rabbit'} />;
    case 'Key': return <g stroke="currentColor" strokeWidth="4" fill="none"><circle cx="-12" r="7" /><path d="M-5 0H20M16 0V8M9 0V6" /></g>;
    case 'Anchor': return <g stroke="currentColor" strokeWidth="3.5" fill="none"><circle cy="-13" r="4" /><path d="M0 -9V15M-10 -5H10M-16 2Q0 28 16 2M-16 11V2H-8M16 11V2H8" /></g>;
    case 'One star': case 'Three stars': return (value === 'One star' ? [0] : [-15, 0, 15]).map(x => <path key={x} transform={`translate(${x})`} d="M0 -7L2 -2L7 -2L3 2L4 7L0 4L-4 7L-3 2L-7 -2L-2 -2Z" />);
    case 'Circle': return <circle r="55" stroke="currentColor" strokeWidth="5" fill="none" />;
    case 'Square': return <rect x="-54" y="-54" width="108" height="108" stroke="currentColor" strokeWidth="5" fill="none" />;
    case 'Moon': return <path d="M5 -12A13 13 0 1 0 10 9Q-7 6 5 -12" />;
    case 'Sun': return <><circle r="7" /><circle r="12" fill="none" stroke="currentColor" strokeDasharray="3 4.54" strokeWidth="6" /></>;
  }
}

function Stamp({ stamp }) {
  const [animal, object, stars, border, sky] = stamp.split('-');
  return <svg viewBox="-60 -60 120 120" aria-hidden="true" fill="currentColor">
    <Emblem value={border || 'Circle'} />
    <g transform="translate(-17 -4) scale(.93)"><Emblem value={animal} /></g>
    <g transform="translate(22 -2) rotate(-35)"><Emblem value={object} /></g>
    <g transform="translate(0 32)"><Emblem value={stars} /></g>
    <g transform="translate(16 -32) scale(.78)"><Emblem value={sky} /></g>
  </svg>;
}

export function DocumentReader({ target }) {
  const { t } = useI18n();
  const size = ['Circle', 'Square'].includes(target) ? 60 : 36;
  return <div className="stamp-paper stamp-target">
    <svg viewBox={`${-size} ${-size} ${size * 2} ${size * 2}`} role="img" aria-label={t(target)} fill="currentColor"><Emblem value={target} /></svg>
  </div>;
}

export function StampChoices({ options, disabled, onChoose }) {
  const { t } = useI18n();
  return <div className="stamp-choices">
    {options.map(stamp => <button key={stamp} data-stamp={stamp} className="stamp-paper" aria-label={stamp.split('-').map(part => t(part)).join(', ')}
      disabled={disabled} onClick={() => onChoose(stamp)}><Stamp stamp={stamp} /></button>)}
  </div>;
}
