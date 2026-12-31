import React, { memo, useId } from 'react';
import { MISSIONS } from '../shared/content.js';
import { recentEncounterResult } from './FieldDisplay.jsx';
import { Die } from './Art.jsx';
import { useI18n } from './i18n.jsx';
import './map.css';
import { Finale } from './Finale.jsx';

const camp = [94, 410];
const objective = [620, 175];
const sheets = [
  {
    river: 'M-200 535 Q130 416 270 460 C545 545 540 322 689 278 S700 27 987 -94',
    rail: 'translate(620 175) rotate(23) translate(0 63)',
    woods: 'M-90 210 Q120 234 195 141 T404 103 Q575 125 490 -90 H-90Z M381 650 Q391 479 564 426 T950 321 V650Z',
    curves: [[276, 212, 432, 365], [120, 71, 387, 38], [385, 521, 535, 366]],
    labels: [[320, 246], [297, 77], [432, 436]],
    towers: [[385, 288], [684, 265]],
  },
  {
    river: 'M-150 572 C250 425 285 556 455 395 S657 308 620 175 S544 32 773 -180',
    rail: 'translate(620 175) rotate(-12)',
    woods: 'M-80 -90 H630 Q461 21 489 123 T278 193 Q67 178 -80 381Z M714 239 Q540 401 579 660 H945 V210Z',
    curves: [[230, 376, 406, 203], [205, 57, 488, 69], [321, 465, 603, 339]],
    labels: [[307, 268], [334, 89], [465, 394]],
    towers: [[433, 245], [534, 141]],
  },
];

function position(curve, t) {
  const u = 1 - t;
  return camp.map((n, i) => n*u**3 + 3*curve[i]*t*u*u + 3*curve[i+2]*u*t*t + objective[i]*t**3);
}

function Engine() {
  return <g fill="currentColor">
    {[-116, -80].map(x => <g key={x} transform={`translate(${x} 0)`}>
      <path d="M0 -5v-17h33v17zM2 -7l29 -13M2 -20L31 -7" stroke="currentColor" strokeWidth="2" />
      <path d="M5 -17h6m4 0h6m4 0h4" stroke="#f8c47a" strokeWidth="3" />
    </g>)}
    <path d="M-119 -6H0l-5 -11h-3v-8h-8v9h-9v-11h-18v21" />
    <path d="M-38 -21h7" stroke="#ffe4a2" strokeWidth="6" />
    {[-110,-90,-74,-53,-37,-24,-11].map(x => <circle key={x} cx={x} cy="-4" r="4" stroke="#ccb791" />)}
    <path d="M-3 -13L72 -24V-5Z" fill="#ffe8a1" opacity=".42" />
  </g>;
}

const Survey = memo(function Survey({ bridge, uid, target }) {
  const { t, locale } = useI18n();
  const sheet = sheets[+bridge];
  const paint = name => `url(#${uid}-${name})`;
  const village = [[0,0],[32,0],[68,4],[105,0],[5,39],[54,40],[91,45],[130,42],[0,76],[37,80],[78,82],[114,74]];
  return <>
    <defs>
      <pattern id={`${uid}-grid`} width="80" height="80" patternUnits="userSpaceOnUse">
        <path d="M80 0H0V80M35 40h10m-5 -5v10" stroke="currentColor" strokeWidth=".9" fill="none" opacity=".29" />
      </pattern>
      <pattern id={`${uid}-pines`} width="39" height="33" patternUnits="userSpaceOnUse">
        <path d="M10 1L4 12h3l-5 8h16l-5 -8h3ZM29 12l-8 16h16Z" fill="var(--pine)" />
        <path d="M10 10v14m19 -5v12" stroke="currentColor" />
      </pattern>
      <linearGradient id={`${uid}-beam`}><stop stopColor="#fff5b0" stopOpacity=".85"/><stop offset="1" stopColor="#fff5b0" stopOpacity=".12"/></linearGradient>
      <g id={`${uid}-tower`} stroke="currentColor" strokeWidth="3" fill="var(--map-bg)">
        <path d="M-11 0l5 -29H6L11 0M-9 -4L7 -21M9 -4L-7 -21M-10 -22v-14h20v14ZM-14 -36L0 -45l14 9Z" />
        <path d="M-6 -29H6" stroke="var(--lamp)" strokeWidth="5" />
      </g>
    </defs>
    <g fill="none" stroke="currentColor" opacity=".29" transform={bridge ? 'translate(110 0) skewX(-15)' : undefined}>
      {Array.from({length: 15}, (_, i) => <path key={i} strokeWidth={i%5 ? .8 : 1.6}
        d={`M-200 ${420-i*16} C90 ${430-i*25} 110 ${130-i*12} 322 ${186-i*14} S509 ${-10-i*18} 804 ${49-i*16} M-120 ${610+i*13} Q110 ${365+i*15} 334 ${431+i*13} T681 ${311+i*18} T1010 ${199+i*16}`} />)}
    </g>
    <path d={sheet.woods} fill="var(--pine)" opacity=".19" />
    <path d={sheet.woods} fill={paint('pines')} opacity=".55" />
    <g fill="none" stroke="var(--water)">
      <path d={sheet.river} strokeWidth="53" />
      <path d={sheet.river} stroke="var(--river)" strokeWidth="49" />
      <path className="survey-flow" d={sheet.river} strokeWidth="2" strokeDasharray="35 12 8 21" />
      <path d={sheet.river} transform="translate(10 9)" stroke="white" opacity=".35" strokeDasharray="14 18 52 9" />
    </g>
    <path d="M-70 338Q72 357 170 314T346 294L511 197 761 60 882 49M518 196L809 394" fill="none" stroke="currentColor" strokeWidth="7" opacity=".3" />
    <g className="buildings" transform={bridge ? 'translate(188 310) rotate(-19) scale(.66)' : 'translate(512 97) rotate(-13)'}>
      {village.map(([x,y], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${i%3 ? 0 : 90} 12 9)`}>
        <path d="M4 4h26v18H4Z" opacity=".28" fill="currentColor" />
        <path d="M0 0h25v17H0ZM0 0l7 8 -7 9M7 8h18" fill="var(--map-bg)" stroke="currentColor" strokeWidth="2" />
        <path d="M2 15l6 -6h16v6Z" fill="var(--roof)" />
      </g>)}
      {!bridge && <path d="M39 61V22h76v42ZM44 27h65v32H44Z" fill="currentColor" fillRule="evenodd" />}
    </g>
    <g transform={sheet.rail}>
      <g stroke="currentColor">
        <path d="M-1100 0H460" strokeWidth="16" strokeDasharray="3 7" />
        <path d="M-1100 -4H460M-1100 4H460" strokeWidth="2.5" />
        {bridge && <path d="M-95 -13H95V13H-95ZM-95 12l24 -24 24 24 24 -24 23 24 23 -24 24 24 24 -24 24 24" fill="var(--map-bg)" strokeWidth="4" />}
      </g>
      {bridge && <g className="survey-train"><Engine /></g>}
    </g>
    <rect x="-400" y="-300" width="1600" height="1120" fill={paint('grid')} />
    {sheet.towers.map(([x,y]) => <use className="hazard" key={x} href={`#${uid}-tower`} x={x} y={y} />)}
    <g className="survey-notes">
      <text x="34" y="65" transform="rotate(-13 34 65)">▲ {bridge ? '942 · VIS' : '714 · DRAGOVA'}</text>
      <text x="550" y="472">{t('S O K O L   /   RIVER')}</text>
      <text x={bridge ? 180 : 487} y={bridge ? 380 : 43}>{bridge ? t('RAIL DEPOT') : 'KOVAČEVAC'}</text>
    </g>
    {sheet.curves.map((curve, i) => {
      const d = `M${camp} C${curve} ${objective}`;
      const [x,y] = sheet.labels[i];
      const route = MISSIONS[0].routes[i];
      return <g key={route.id} className={`survey-route survey-${route.id}`}>
        <path d={d} stroke="var(--map-bg)" strokeWidth="8" fill="none" />
        <path d={d} className={`route-path route-${route.label.toLowerCase()}`} />
        <g className="map-route-label" transform={`translate(${x} ${y})`}>
          <rect x="-83" y="-15" width="166" height="30" rx="3" />
          <text textAnchor="middle" y="5">{route.label} · {t(route.name.toUpperCase()).toLocaleUpperCase(locale)}</text>
        </g>
      </g>;
    })}
    <g className="objective-marker" transform={`translate(${objective})`}>
      <circle r="36"/><circle r="29"/><path d="M-46 0h23M23 0h23M0 -46v23M0 23v23" />
      <text y="-56" textAnchor="middle">{target}</text>
    </g>
    <g className="camp-marker" transform={`translate(${camp})`}>
      <circle r="14"/><path d="M-8 5L0 -7 8 5Z" fill="var(--map-bg)"/><text y="34" textAnchor="middle">{t('BASE CAMP')}</text>
    </g>
    <g className="compass" transform="translate(744 65)">
      <circle r="26" fill="var(--map-bg)" stroke="currentColor" strokeDasharray="2 3" strokeWidth="4" />
      <path d="M0 -25L7 7 0 3 -7 7ZM0 23l-4 -13 4 -2 4 2Z"/><text y="-33" textAnchor="middle">N</text>
    </g>
    <g className="scale" transform="translate(28 482)"><path d="M0 -8V0H110V-8M55 -8V0"/><text y="17">0</text><text x="74" y="17">500 M</text></g>
  </>;
});

// Keep a leader to the true route position when several counters share a waypoint.
function counters(players, sheet, t) {
  const occupied = [];
  return players.map(player => {
    const route = MISSIONS[0].routes.findIndex(r => r.id === player.route);
    const [x,y] = route < 0 ? camp : position(sheet.curves[route], t);
    const options = [];
    for (let row = -3; row <= 3; row++) {
      for (let col = -2; col <= 2; col++) {
        const cx = Math.max(57, Math.min(743, x + col*112));
        const cy = Math.max(31, Math.min(468, y + row*82));
        if (occupied.some(([a,b]) => Math.abs(cx-a)<108 && Math.abs(cy-b)<79)) continue;
        options.push({cx, cy, distance: Math.hypot(cx-x,cy-y)});
      }
    }
    const spot = options.sort((a,b) => a.distance-b.distance)[0];
    occupied.push([spot.cx, spot.cy]);
    return {player, x, y, ...spot};
  });
}

function Contact({ event, flare, sheet, markers, uid }) {
  if (!event && !flare) return null;
  const sweep = event?.type === 'hold' && !event.final;
  const shot = event?.type === 'sniper';
  const [x,y] = sheet.towers[shot ? 1 : 0];
  const focus = markers.find(({player}) => sweep ? player.route === 'road' : shot ? player.route === 'river' : player.id === event?.operator);
  const [tx,ty] = event?.final ? objective : [focus?.x ?? 400, focus?.y ?? 260];
  const angle = Math.atan2(ty-y+29,tx-x)*180/Math.PI;
  const range = Math.max(100,Math.hypot(tx-x,ty-y+29));
  if (flare) return <g transform="translate(392 225)"><g className="survey-flare">
    <circle r="130" fill="#ff6844" opacity=".23"/><circle r="50" fill="#ff9952" opacity=".6"/><circle r="13" fill="#fff4c0"/>
    <path d="M0 0q18 40 -12 94t-8 79" fill="none" stroke="#ffcc87" strokeDasharray="8 6" strokeWidth="4"/>
  </g></g>;
  if (shot || sweep) return <g transform={`translate(${x} ${y-29}) rotate(${angle})`}>
    {sweep ? <path className="survey-beam" d={`M0 0L${range+90} -70v140Z`} fill={`url(#${uid}-beam)`}/> :
      <path className="survey-tracer" d={`M0 0H${range}`} stroke="#ffab70" strokeWidth="4" strokeDasharray="36 64"/>}
    <circle r="7" fill="#fff2b5" />
  </g>;
  return <g transform={`translate(${tx} ${ty})`} fill="none" stroke="#ffcc86" strokeWidth="3">
    <circle className="survey-signal" r="48"/><circle className="survey-signal" r="48" style={{animationDelay:'-.9s'}}/>
    {event.type === 'interrupt' && <path d="M-66 0h132M0 -66V66M-58 -8l-8 8 8 8M58 -8l8 8 -8 8M-8 -58l8 -8 8 8M-8 58l8 8 8 -8" />}
  </g>;
}

function Viaduct({ ending, uid, trainX, children }) {
  const broken = ending === 'success';
  return <>
      <defs>
        <linearGradient id={`${uid}-sky`} x2="0" y2="1"><stop stopColor="#374956"/><stop offset=".72" stopColor="#e1996c"/><stop offset="1" stopColor="#f9ce86"/></linearGradient>
        <pattern id={`${uid}-fir`} width="26" height="60" patternUnits="userSpaceOnUse"><path d="M0 60l13 -55 13 55Z" fill="#16292a"/></pattern>
      </defs>
      <rect width="800" height="310" fill={`url(#${uid}-sky)`}/>
      <circle cx="558" cy="103" r="53" fill="#ffdc96"/>
      <path d="M0 72L110 99 230 56 300 109 359 91 493 151 666 81 800 103V270H0Z" fill="#665c58" />
      <path d="M0 82L169 147 246 122 403 198 622 116 711 138 800 81V270H0Z" fill="#3a4946"/>
      <path d="M0 240H800V310H0Z" fill="#51706c"/>
      <path d="M233 254h298m-158 9h204m-266 14h165m-118 11h199" stroke="#fec581" strokeWidth="3" opacity=".6"/>
      <g fill="#16292a">
        <path d="M0 127H187L256 228 339 310H0ZM800 127H613L542 242 461 310H800Z"/>
        <path d="M0 68H145V128H0ZM655 68H800V128H655Z" fill={`url(#${uid}-fir)`}/>
        <path d="M239 140h23l9 111h-39ZM538 140h23l7 111h-38Z"/>
        <g className="iron-pier"><path d="M388 140h24l10 126h-44Z"/></g>
      </g>
      {[0,250,400,550].map((x,i) => <g key={x} transform={`translate(${x} 126)`}>
        <g className={['','iron-left','iron-right',''][i]} stroke="#152326" fill="none" strokeWidth="6">
          <path d={`M0 0h${i===0||i===3 ? 250 : 150}M0 23h150M0 0l25 23 25 -23 25 23 25 -23 25 23 25 -23`}/>
          {i===0 && <path d="M150 23h100M150 0l25 23 25 -23 25 23 25 -23"/>}
        </g>
      </g>)}
      <g className="iron-engine" transform={`translate(${trainX} 123)`} color="#101e22">
        <g className={ending === 'failure' ? 'iron-crossing' : ''}>
          <g transform="scale(1.45)"><Engine /></g>
          {[-18,-35,-58,-85].map((x,i) => <circle key={x} className="iron-steam" cx={x} cy={-42-i*7} r={6+i*3} fill="#ede3c5" style={{animationDelay:`${-i*.36}s`}}/>)}
        </g>
      </g>
      <path d="M0 206L172 310H0ZM800 180L631 310H800Z" fill="#0e2021"/>
      {children}
      {broken &&
        <g transform="translate(400 135)">
          <circle className="iron-flash" r="120" fill="#fff3ba"/>
          {[-74,-50,-31,-14,9,28,45,68].map((angle,i) => <g key={angle} transform={`rotate(${angle})`}>
            <path className="iron-spark" d="M-3 0L0 -34 4 0Z" fill={i % 2 ? '#ff9247' : '#fff0a6'}/>
          </g>)}
          {[-63,0,48,-24,73].map((x,i) => <circle key={x} className="iron-smoke" style={{animationDelay:`${.65+i*.16}s`}} cx={x} cy={69-i*10} r={35+i*6} fill={i%2 ? '#283033' : '#5d5349'}/>)}
        </g>}
  </>;
}

export function TacticalMap({ game, preview = false, now, ending }) {
  const { t } = useI18n();
  const uid = useId().replace(/:/g,'');
  const night = game?.phase === 'NIGHT_ACTION';
  const mission = game?.mission ?? MISSIONS[game?.missionIndex ?? 0];
  const bridge = mission.id === 'iron_viaduct';
  const target = t(mission.target);
  const sheet = sheets[+bridge];
  const clock = game?.paused ? game.serverNow : now ?? game?.serverNow;
  const event = night ? game.event : null;
  if (ending || (bridge && event?.final)) {
    return <Finale game={game} now={clock} ending={ending} uid={uid} Scene={Viaduct} />;
  }
  const flare = night && recentEncounterResult(game, clock)?.reason === 'Emergency flare deployed.';
  const progress = night ? (game.completedSteps + (event ? 1 : 0)) / game.totalSteps : 0;
  const markers = counters(game?.players ?? [], sheet, progress);
  const active = new Set([event?.operator,event?.reader,event?.verifier,...(event?.participants ?? [])]);
  return <div className={`tactical-map survey ${night ? 'night' : ''} ${preview ? 'preview-map' : ''} ${game?.paused ? 'survey-paused' : ''}`}>
    <div className="map-topline"><span>{t('FIELD SURVEY / SECTOR {sector}', { sector: bridge ? '08' : '07' })}</span><span>1 : 12 500</span></div>
    <svg viewBox="0 0 800 520" role="img" aria-label={t('Tactical map showing the main road, forest ridge, and riverbed routes to the objective: {target}', { target })}>
      <Survey bridge={bridge} uid={uid} target={target}/>
      <Contact event={event} flare={flare} sheet={sheet} markers={markers} uid={uid}/>
      {markers.map(({player,x,y,cx,cy}) => <path key={player.id} d={`M${x} ${y}L${cx} ${cy}`} stroke={player.color} strokeWidth="3"/>)}
      {markers.map(({player:p,cx,cy},i) => <g key={p.id} transform={`translate(${cx} ${cy})`} className="player-marker" textAnchor="middle">
        <title>{p.wounded ? t('{name} · Wounded', { name: p.name }) : p.name}</title>
        {active.has(p.id) && <circle className="active-ring" r="25" fill="none"/>}
        <circle r="19" fill={p.color}/><text y="7">{i+1}</text>
        <rect x="-51" y="23" width="102" height="24" rx="4" fill="#142421"/>
        <text className="counter-label" y="40">{Array.from(p.name).slice(0,9).join('')}</text>
        <g transform="translate(-20 -13)"><circle r="12" fill="#142421"/><g fill={p.color} transform="translate(-9 -9) scale(.18)"><Die index={i}/></g></g>
        {p.wounded && <g transform="translate(16 -15)"><circle r="10" fill="#b43929"/><path d="M-6 0H6M0 -6V6" stroke="white" strokeWidth="4"/></g>}
      </g>)}
    </svg>
    <div className="map-bottomline"><span><i/> {t(night ? 'LIVE FIELD POSITIONS' : 'RECONNAISSANCE · UNVERIFIED')}</span><span>{bridge ? '43° 22′ N / 17° 49′ E' : '43° 18′ N / 17° 42′ E'}</span></div>
  </div>;
}
