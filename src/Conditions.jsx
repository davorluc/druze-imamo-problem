import React, { useMemo } from 'react';
import { gearName, routeName } from './FieldDisplay.jsx';
import { useI18n } from './i18n.jsx';
import { makeTranslator } from './translate.js';
import conditions from './locales/conditions.js';
import './conditions.css';

export function Conditions({ game }) {
  const { locale, t } = useI18n();
  const translate = useMemo(() => makeTranslator(locale, conditions), [locale]);
  const c = game.conditions;
  if (!c) return null;
  return <section className="mission-conditions">
    <strong>{translate(c.report)}</strong>
    {c.carryover && <b>{translate(c.carryover)}</b>}
    <span>{translate('Road: gear +4s, searchlights. River escort: wiring +5s, sniper failure +5 alert.')}</span>
    {c.intel ? <div className="condition-intel">
      <small>{translate('Private intel · Share these extra time bonuses')}</small>
      {c.intel.map(r => <b key={r.gear}>{gearName(r.gear, t)} → {routeName(r.route, t)} +{r.seconds}s</b>)}
    </div> : <small>{translate('Compare phone reports before choosing routes.')}</small>}
  </section>;
}
