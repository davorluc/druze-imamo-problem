import React from 'react';
import { MISSIONS } from '../shared/content.js';
import { Label, Clock } from './FieldDisplay.jsx';
import { Medal } from './Art.jsx';
import { useI18n } from './i18n.jsx';
import './debrief.css';
import './stories.css';

function FieldPrint({ final, success }) {
  const hatch = React.useId();
  const broken = final && success;
  return (
    <svg className="field-print" viewBox="0 0 640 245" fill="currentColor" aria-hidden="true">
      <defs>
        <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 5 5 0" stroke="currentColor" strokeWidth="2" />
        </pattern>
      </defs>
      <circle cx="427" cy="88" r="72" fill="var(--print-red)" />
      <path d="M0 52 112 15 179 58 241 35 347 94 458 62 489 73 574 17 640 38V180H0Z" fill={`url(#${hatch})`} />
      <path d="M0 48 57 67 105 54 238 117 162 92 313 163 440 113 396 124 535 61 560 73 640 24V194H0Z" opacity=".46" />
      <path fill="var(--stock)" d="m14 33 221 -4 -46 4 110 2H14ZM334 49l156 -6 -70 6 107 1-193 2ZM0 174h640v71H0Z" />
      {final ? (
        <>
          <path d="M0 181h640l-242 7 88 4-261 1 109-5ZM83 206l273-8-109 7 276 1-335 6ZM204 228l269-12-119 10 58 3-199 8Z" />
          {[false, true].map(right => (
            <g key={String(right)} transform={right ? 'translate(640 0) scale(-1 1)' : undefined}>
              <path d="M175 111h33l7 84-49 6ZM159 107h64v12h-64Z" />
              <path fill="var(--stock)" d="m184 126-9 65 4-61 19-5ZM174 165l27-3-24 6Z" />
              <g stroke="currentColor" fill="none" strokeWidth="6">
                <path d="M40 110h163V75H40ZM43 108l32-32 32 32 32-32 32 32 32-32" />
                <g transform={broken ? 'rotate(31 203 110)' : undefined}>
                  <path d="M203 75h118m-118 35h118M203 76l29 33 30-33 29 33 30-33" />
                </g>
              </g>
            </g>
          ))}
          {broken ? (
            <>
              <path fill="var(--stock)" d="m316 180-62-56 42 17-50-75 58 57-16-116 36 100 31-76-11 97 53-54-40 73 42-12-68 47Z" />
              <path fill="var(--print-red)" d="m321 184-40-42 31 16-12-63 24 49 17-42-6 60 36-25Z" />
              <path d="m267 46 14 12-5 8-13-17ZM351 71l22-35 4 3-18 37ZM310 47l9-28 4 23ZM243 89l20 6-7 6Z" />
            </>
          ) : (
            <path d="M225 50h72v19h-72Zm78-10h32v11h36V38h10v14h7v17h-85Zm70-9q-20 4-34-7Q319 8 273 14L173 4l142-3q56 2 58 30Z" />
          )}
        </>
      ) : (
        <>
          <path d="M0 171h640v74H0ZM136 178V99l50-36h135l56 43v75ZM383 183V70h66v115ZM370 68l46-34 46 34ZM465 179v-63l38-29 63 26v66Z" />
          <path d="M417 36V9" stroke="currentColor" strokeWidth="3" />
          <path fill="var(--print-red)" d="M419 9q12-6 34 3l-9 5 7 7-32-2Z" />
          <path fill="var(--stock)" d="m142 107 44-37 45 37Zm97 6h131v60H239ZM393 78h46v15h-46ZM278 176l-85 69h227l-112-69ZM117 200l130-5-5 4Zm212 8 225 6-210-1Z" />
          <path d="M276 176v-43a17 17 0 0 1 34 0v43ZM249 122h14v21h-14ZM322 122h14v21h-14ZM346 122h14v21h-14ZM409 75h6v24h-6ZM245 228l68-10-37 8 81 1Z" />
          <path fill={success ? 'var(--stock)' : 'var(--print-red)'} d="M158 122h14v21h-14Zm38 0h14v21h-14ZM484 129h14v19h-14Zm34 0h14v19h-14Z" />
          {!success && <path fill="var(--print-red)" opacity=".7" d="M395 84 89 0h151Z" />}
        </>
      )}
      {[false, true].map(right => (
        <g key={String(right)} transform={right ? 'translate(640 0) scale(-1 1)' : undefined}>
          <path d="M0 102 134 129 115 145 156 167 112 166 186 211 150 205 217 245H0Z" />
          <path fill="var(--stock)" d="m18 130 97 9-28 3 51 17ZM4 179l103 24-37-13 90 33Z" />
          {[24, 65, 98].map((x, i) => <path key={x} transform={`translate(${x} 143) scale(${1 - i * .24})`} d="M0-133l22 68-11-7 24 45-17-7L46 0h-90l30-39-15 7 21-43-12 9Z" />)}
        </g>
      ))}
    </svg>
  );
}

// The server sends an English sentence with the player name and count already filled in.
function commendationText(description, name, t, number) {
  const prefix = `${name} `;
  const match = description.startsWith(prefix) && /^(.+) (\d+) (time|times)\.$/.exec(description.slice(prefix.length));
  if (!match) return t(description);
  const [, action, count, unit] = match;
  return t(`{name} ${action} {count} ${unit}.`, { name, count: number.format(Number(count)) });
}

const thresholds = {
  40: 'Patrols closed in. Bandages now had to come from a teammate.',
  75: 'The hunt was on. The squad risked losing its way out.',
  100: 'At full alert, extraction was impossible until alert fell.',
};

const distinctions = {
  alarm: ['Patrol report'],
  rescue: ['A way out', '{name} brought the squad back from full alert.'],
  rally: ['Regrouping', '{name} rallied the squad and lowered the alert.'],
  jammer: ['Radio silence', '{name} jammed enemy signals.'],
  decoy: ['Off the trail', '{name} led the patrol away.'],
  armed: ['A silent fuse', 'The charges were armed, but the squad ran out of time to fire them.'],
  attempts: ['Three tries', 'Three wrong answers left the obstacle uncleared.'],
  timeout: ['Time ran out', 'The squad could not clear the obstacle in time.'],
  gear: ['Left behind', 'The squad arrived without the equipment it needed.'],
  route: ['Wrong approach', 'The charge never came up the riverbed.'],
  setback: ['Setback', 'The obstacle held.'],
  diversionWound: ['Diversion failed', 'The diversion ended in injury.'],
  hero: ['Diversion hero', '{name} pulled off the diversion.'],
  flare: ['Flare rescue', '{name} fired a flare to get the squad past the obstacle.'],
  medic: ['First aid', '{name} treated {target} in the field.'],
  recovery: ['Second wind', '{name} tried again and got the answer right.', 'After a false start, {name} found the answer with {team}.'],
  detonation: ['In unison', 'The whole squad held together to fire the charges.'],
  hold: ['Under cover', 'The road team took cover together as the searchlight swept past.'],
  wire: ['Steady nerves', '{name} cut the right wire.', 'Working with {team}, {name} cut the right wire.'],
  lookout: ['On watch', '{name} kept watch while the panel was in play.'],
  panel: ['At the controls', '{name} entered the right answer.', '{name} worked with {team} to clear the panel.'],
};

function FieldStories({ game, story, phone }) {
  const { t, locale } = useI18n();
  const list = new Intl.ListFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const nameOf = id => game.players.find(p => p.id === id)?.name;
  const me = phone ? game.me?.id : null;
  const featured = item => me && (item.playerId === me || item.targetId === me || item.medicId === me);
  const personal = item => featured(item) || (me && item.teammateIds?.includes(me));
  function rank(item) {
    if (item.kind === 'rescue' || item.medicId || item.kind === 'armed') return 0;
    if (item.obstacleId === 'objective' || item.alertAfter === 100 || item.level === 100) return 1;
    if (item.lastSecond || ['hero', 'recovery', 'flare', 'medic'].includes(item.kind)) return 2;
    if (item.teammateIds || item.targetId || item.alertAfter != null) return 3;
    return item.level === 75 ? 4 : 5;
  }
  const score = item => rank(item) - (featured(item) ? 10 : personal(item) ? 3 : 0);
  const picks = [];
  for (const item of story.filter(s => Object.hasOwn(distinctions, s.kind)).sort((a, b) => score(a) - score(b))) {
    if (picks.some(p => p.kind === item.kind || (item.obstacleId && p.obstacleId === item.obstacleId))) continue;
    picks.push(item);
    if (picks.length === (phone ? 2 : 3)) break;
  }
  picks.sort((a, b) => story.indexOf(a) - story.indexOf(b));
  return (
    <div className="field-stories">
      {picks.map(item => {
        const [title, text, joint] = distinctions[item.kind];
        const team = list.format((item.teammateIds ?? []).map(nameOf).filter(Boolean));
        const names = { name: nameOf(item.playerId), target: nameOf(item.targetId), medic: nameOf(item.medicId), team };
        const injury = item.medicId ? '{medic} treated {target} after the injury.' : 'Wounded: {target}.';
        const obstacle = MISSIONS[game.missionIndex].obstacles.find(o => o.id === item.obstacleId);
        return <article key={item.kind}>
          <Label>{personal(item) && '★ '}{obstacle ? t(obstacle.title) : t('FIELD DISPATCH')}</Label>
          <h3>{t(item.lastSecond ? 'At the last second' : title)}</h3>
          <p>
            {t(team && joint ? joint : text ?? thresholds[item.level], names)}
            {team && !joint && <> {t('On the team: {team}.', names)}</>}
            {item.targetId && item.kind !== 'medic' && <> {t(injury, names)}</>}
          </p>
          {item.alertAfter != null && <small className="story-alert">
            {t(item.alertBefore == null ? 'Alert: {after}' : 'Alert: {before} → {after}', {
              before: percent.format(item.alertBefore / 100), after: percent.format(item.alertAfter / 100),
            })}
          </small>}
        </article>;
      })}
    </div>
  );
}

export function Debrief({ game, now, leave, request, phone = false }) {
  const { t, locale } = useI18n();
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const result = game.results[game.missionIndex];
  const final = game.missionIndex === 1;
  if (!result) return null;
  const mvp = [...game.players].sort((a, b) => b.contributions - a.contributions)[0];
  const first = game.results[0];
  const reason = !result.objective
    ? 'The final objective was not secured.'
    : result.alert >= 100
      ? 'The objective was reached, but full alert prevented extraction.'
      : !result.success
        ? 'Too few obstacles cleared to secure the operation.'
        : 'Objective secured. Squad extracted.';

  return (
    <section className={`debrief dispatch ${phone ? 'phone-debrief' : ''}`}>
      <div className="newspaper" key={game.missionIndex}>
        <header className="newspaper-top">
          <div className="issue-line">
            <span>{t(final ? 'RESISTANCE EDITION' : 'AFTER-ACTION REPORT')}</span>
            <time>{t(MISSIONS[game.missionIndex].date)}</time>
          </div>
          <div className="dispatch-title">{final ? 'THE FREE YUGOSLAV' : 'KOVAČEVAC'} </div>
          <div className="dispatch-rule"><span lang="sh">{final ? 'GLAS OTPORA' : 'IZVJEŠTAJ S TERENA'}</span></div>
        </header>
        <Label>{t(final ? 'SPECIAL DISPATCH FROM THE SOKOL RIVER' : 'REPORT FROM KOVAČEVAC')}</Label>
        <h2>
          {t(final
            ? result.success ? 'THE LINE IS BROKEN.' : result.objective ? 'THE COST OF SABOTAGE.' : 'THE TRAIN GETS THROUGH.'
            : result.success ? 'GARRISON RAID A SUCCESS.' : 'A COSTLY NIGHT AT THE GARRISON.')}
        </h2>
        <div className="dispatch-story">
          <figure>
            <FieldPrint final={final} success={final ? result.objective : result.success} />
            <figcaption lang="sh">{final ? 'Željeznički most · Rijeka Sokol' : 'Garnizon · Kovačevac'}</figcaption>
          </figure>
          <div className="dispatch-copy">
            <p className="newspaper-deck">
              {t(final
                ? result.objective
                  ? 'Partisan squad destroys the iron viaduct. Enemy supplies will not reach the front.'
                  : 'The bridge still stands. The resistance will remember those who tried.'
                : result.success
                  ? 'Explosives and radio codes secured. The viaduct team will have an advantage tomorrow.'
                  : 'The squad regroups. Enemy command is on alert; the next operation starts at +25 alert.')}
            </p>
            {final && <p>{t(first.success
              ? 'The squad came to the Sokol with explosives and radio codes taken in last night’s raid on Kovačevac.'
              : 'After the setback at Kovačevac, the squad approached the river with enemy patrols already on alert.')}</p>}
            <p className="result-reason">{t(reason)}</p>
          </div>
        </div>
        {!!result.story?.length && <FieldStories game={game} story={result.story} phone={phone} />}
        <div className="dispatch-rule"><b className={`outcome-stamp ${result.success ? 'secured' : ''}`}>{t(result.success ? 'MISSION SUCCESS' : 'MISSION FAILED')}</b></div>
        <div className="score-grid">
          <div><strong>{number.format(result.score)}</strong><Label>{t('MISSION SCORE')}</Label>
            {result.bonus > 0 && <small className="hero-bonus">{t('Includes +{points} for the diversion', { points: number.format(result.bonus) })}</small>}
          </div>
          <div><strong>{number.format(result.cleared)}/{number.format(result.total)}</strong><Label>{t('OBSTACLES CLEARED')}</Label></div>
          <div><strong>{percent.format(result.alert / 100)}</strong><Label>{t('FINAL ALERT')}</Label></div>
          <div><strong>{number.format(result.wounded)}</strong><Label>{t('WOUNDED')}</Label></div>
        </div>
        {final && (
          <>
            <div className="mvp-line">
              <svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
                <path d="m20 2 5.6 11.5L38 15.3l-9 8.8L31.1 37 20 30.9 8.9 37 11 24.1 2 15.3l12.4-1.8Z" />
              </svg>
              <div>
                <Label>{t('COMRADE OF THE CAMPAIGN')}</Label>
                <h3>{mvp?.name} {mvp && <small>{t(mvp.contributions === 1 ? '{count} successful action' : '{count} successful actions', { count: number.format(mvp.contributions) })}</small>}</h3>
                <p>{t('Campaign score: {score} · No one wins alone.', { score: number.format(game.results.reduce((sum, r) => sum + r.score, 0)) })}</p>
              </div>
            </div>
            <div className="commendations">
              {result.commendations.map((c, index) => {
                if (phone && c.playerId !== game.me.id) return null;
                const name = game.players.find(p => p.id === c.playerId)?.name;
                return <article key={c.playerId}>
                  <div className="dispatch-medal" aria-hidden="true"><Medal index={index % 6} /></div>
                  <div>
                    <Label>★ {name}</Label>
                    <h3>{t(c.title)}</h3><p>{commendationText(c.description, name, t, number)}</p>
                  </div>
                </article>;
              })}
            </div>
          </>
        )}
      </div>
      {final ? (
        <div className="rematch-actions">
          <p>{t(phone ? 'Stay connected if you want to play again.' : 'Save your playtest report before starting a new campaign.')}</p>
          {!phone && <button className="button primary" onClick={() => request('rematch')}>{t('Play again with this squad')} <span aria-hidden="true">↗</span></button>}
          <button className="text-link" onClick={leave}>{t(phone ? 'Leave operation' : 'Back to command')} <span aria-hidden="true">↗</span></button>
        </div>
      ) : (
        <div className="next-mission">
          <Label>{t('UP NEXT / OPERATION: IRON VIADUCT')}</Label>
          <p>{t('Catch your breath. Next briefing in')} <Clock deadline={game.deadline} now={now} compact /></p>
        </div>
      )}
    </section>
  );
}
