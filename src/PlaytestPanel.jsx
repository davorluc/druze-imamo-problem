import React, { useState } from 'react';
import { formatPlaytestReport } from '../shared/playtest-report.js';
import { useI18n } from './i18n.jsx';

export function PlaytestPanel({ request, storage }) {
  const { t, locale } = useI18n();
  const number = new Intl.NumberFormat(locale);
  const durationFormat = new Intl.NumberFormat(locale, {
    style: 'unit', unit: 'second', unitDisplay: locale === 'en' ? 'narrow' : 'short',
    minimumFractionDigits: 1, maximumFractionDigits: 1,
  });
  const seconds = ms => ms == null ? '—' : durationFormat.format(ms / 1000);
  const inactive = ({ longestInactiveMs, longestInactiveNight: night }) => {
    const duration = seconds(longestInactiveMs);
    return night ? t('{duration} (M{mission}, {from}–{to})', {
      duration, mission: number.format(night.missionIndex + 1), from: seconds(night.fromMs), to: seconds(night.toMs),
    }) : duration;
  };
  const [report, setReport] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  async function refresh() {
    setBusy(true);
    const result = await request('exportPlaytest');
    if (result) setReport(result.report);
    setBusy(false);
    return result?.report;
  }
  async function download(format) {
    const latest = await refresh();
    if (!latest) return;
    const content = format === 'json' ? JSON.stringify(latest, null, 2) : formatPlaytestReport(latest);
    const url = URL.createObjectURL(new Blob([content], { type: format === 'json' ? 'application/json' : 'text/markdown' }));
    const a = document.createElement('a');
    a.href = url; a.download = `druze-${latest.roomCode}-${latest.sessionId}.${format}`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function saveNote(e) {
    e.preventDefault(); setBusy(true); setSaved(false);
    const result = await request('playtestNote', { text: note });
    if (result) { setNote(''); setSaved(true); await refresh(); }
    setBusy(false);
  }
  return <details className="playtest-panel" onToggle={e => { if (e.currentTarget.open && !report) refresh(); }}>
    <summary>{t('Playtest tools · logs & metrics')}{storage?.error ? ` · ${t('DISK LOGGING ERROR')}` : ''}</summary>
    <p>{t('Server-side recording is automatic. Download a report before leaving, or find the logs in the server’s playtests folder. No answer values or private intel are recorded.')}</p>
    {storage?.error && <p role="alert" className="red">{t('Disk logging failed: {error}. Download a report now; the in-memory log will not survive a restart.', { error: t(storage.error) })}</p>}
    <div className="playtest-actions">
      <button className="button secondary" disabled={busy} onClick={refresh}>{t('Refresh metrics')}</button>
      <button className="button secondary" disabled={busy} onClick={() => download('md')}>{t('Download report (.md)')}</button>
      <button className="button secondary" disabled={busy} onClick={() => download('json')}>{t('Download data (.json)')}</button>
    </div>
    {report && <>
      <div className="eyebrow">{t(report.status).toLocaleUpperCase(locale)} / {t(report.speed === 1 ? 'NORMAL TIMERS' : 'QUICK DRILL')} / {t('METRICS AS OF {time}', { time: new Date(report.generatedAt).toLocaleTimeString(locale) })}</div>
      <div className="playtest-metrics">{[['Encounters', report.summary.encounters], ['Cleared', report.summary.successes], ['Failures', report.summary.failures], ['Timeouts', report.summary.timeouts], ['Wrong answers', report.summary.incorrectAnswers], ['Rejected commands', report.summary.rejectedCommands], ['Disconnects', report.summary.disconnects], ['Score', report.summary.score]].map(([label, value]) => <div key={label}><strong>{number.format(value)}</strong><span>{t(label)}</span></div>)}</div>
      {report.retention.dropped > 0 && <p className="red">{t('Event limit reached. {count} events omitted; metrics are incomplete.', { count: number.format(report.retention.dropped) })}</p>}
      <p>{t('{count} observer notes saved. Reports include phase timings, loadouts, response times, failure causes, connection history, and a timestamped event timeline.', { count: number.format(report.notes.length) })}</p>
    </>}
    {report?.players.some(p => p.participation) && <>
      <div className="eyebrow">{t('NIGHT PARTICIPATION')}</div>
      {report.players.filter(p => p.participation).map(({ id, name, participation: p }) => <p key={id}>
        <strong>{name}</strong> · {t('{count} encounters · longest inactive: {duration}', { count: number.format(p.encounters), duration: inactive(p) })}<br />
        {t('Operator {operator} · reader {reader} · verifier {verifier} · lookout {lookout} · hold {hold} · missed {missed} · without input {noInput}', {
          operator: number.format(p.roles.operator), reader: number.format(p.roles.reader), verifier: number.format(p.roles.verifier),
          lookout: number.format(p.roles.lookout), hold: number.format(p.roles.hold), missed: number.format(p.missedAssignments), noInput: number.format(p.withoutInput),
        })}
      </p>)}
      <p>{t(report.definitions.participation)} {t(report.definitions.inactivity)}</p>
    </>}
    <form onSubmit={saveNote}>
      <label htmlFor="playtest-note">{t('OBSERVER NOTE · NO SENSITIVE INFORMATION')}</label>
      <textarea id="playtest-note" value={note} maxLength={500} rows={2} placeholder={t('e.g. Radio operator couldn’t find the transmit button')} onChange={e => { setNote(e.target.value); setSaved(false); }} />
      <button className="button secondary" disabled={busy || !note.trim()}>{t('Save timestamped note')}</button>
      {saved && <span role="status"> {t('Note saved.')}</span>}
    </form>
  </details>;
}
