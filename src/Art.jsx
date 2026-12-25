import React from 'react';
import './art.css';

const ink = '#202e29';
const paper = '#f2e5c2';
const red = '#bc402b';
const sage = '#849078';
const gold = '#d59c4e';
const star = 'M0-10 2.4-3.1 9.5-3.1 3.8 1.3 5.9 8.1 0 4 -5.9 8.1 -3.8 1.3 -9.5-3.1 -2.4-3.1Z';

function repeat(count, draw) {
  return Array.from({ length: count }, (_, i) => <React.Fragment key={i}>{draw(i)}</React.Fragment>);
}

const equipment = {
  satchel_charge: <g transform="rotate(-8 80 56)">
    <path fill="none" strokeWidth="7" d="M30 59C4 15 59 1 101 21Q126 32 132 54"/>
    <path fill={sage} d="M22 38 33 27H126L138 38V86L123 95H28L22 88Z"/>
    <path d="M122 39 132 32 138 39V86L122 94ZM23 51H121V72L30 65Z"/>
    <path fill={paper} d="M22 36 32 27H124V54L116 60H30L22 53Z"/>
    <path fill="none" strokeWidth="1.4" strokeDasharray="3 2" d="M26 40V51L32 56H114L120 52V35M30 87H116"/>
    { [40, 97].map(x => <g key={x} transform={`translate(${x} 26)`}>
      <path d="M0 0H10V50L5 55 0 50Z"/><path stroke={paper} fill="none" strokeWidth="2" d="M-1 30H11V39H-1ZM5 31V36M3 3V23"/>
    </g>) }
    <circle cx="73" cy="43" r="13" fill={paper}/>
    <path d="M73 33V43L80 47M64 43H67M73 50V53" fill="none"/>
    <path stroke={red} fill="none" d="M72 29C68 8 103 5 113 29"/>
    <path stroke={paper} strokeWidth="1.6" d="M126 57 134 49M126 63 134 55M126 69 134 61M126 75 134 67M126 81 134 73"/>
  </g>,
  captured_radio: <g transform="rotate(-6 80 56)">
    <path d="M95 42 123 7M94 42 109 22" fill="none" strokeWidth="4"/>
    <path fill="none" strokeWidth="7" d="M51 40V26H88V40M114 87C148 94 144 54 125 54"/>
    <path fill={sage} d="M26 42 37 34H114L125 42V91L114 98H26Z"/>
    <path d="M113 43 122 39 125 43V91L113 98ZM26 42H113V98H26Z"/>
    <rect x="32" y="48" width="75" height="43" rx="2" fill={sage}/>
    <path fill={paper} d="M38 54H78V70H38Z"/>
    {repeat(9, i => <path d={`M${42 + i * 4} 55v${i % 2 ? 4 : 7}`} strokeWidth="1.4"/>)}
    <path stroke={red} d="M55 68 61 58"/>
    {repeat(4, i => <path d={`M39 ${75 + i * 4}h37`} strokeWidth="2"/>)}
    {[61, 81].map(y => <g key={y}><circle cx="93" cy={y} r="7"/><path stroke={paper} strokeWidth="2" d={`M93 ${y}l3 -5`}/></g>)}
    <path stroke={paper} fill="none" strokeWidth="1.5" d="M117 46V89M31 45H99M48 30H85"/>
    <path d="M129 33Q142 28 147 38L143 48 139 49 135 69 138 72 135 84Q123 88 120 79Z"/>
    <path stroke={paper} strokeWidth="2" d="M132 38 124 77"/>
  </g>,
  sniper_rifle: <g transform="translate(80 57) rotate(-31)">
    <path fill="none" d="M-69 11Q-14 49 45 4M-24 5Q-23 22 -6 14L-4 5M-16 5L-14 12"/>
    <path d="M-24-6H84V-2H-24ZM74-6V-13L79-6M-13-6V-16H-8V-6M12-6V-16H17V-6"/>
    <path d="M-26-23H-14L-9-20H14L23-24H32V-12H23L14-15H-9L-14-12H-26ZM0-20V-25H7V-20"/>
    <path fill={gold} d="M-85-2H-57L-38 1-29-5H46V3L31 6H-21L-30 13-40 9-84 21Z"/>
    <path d="M-85-3H-81V20H-85ZM-28-6H9V1H-28ZM-3 3H10V13H-3ZM37-5H41V5H37Z"/>
    <path strokeWidth="1.4" fill="none" d="M-77 14-46 6-71 9M-76 3-59 4M14 0H33"/>
    <path stroke={paper} strokeWidth="1.6" d="M-23-20H-16M-9-18H13M24-21H29M-24-3H4M-78 1-52 3"/>
  </g>,
  wire_cutters: <g transform="translate(91 51) rotate(-23)">
    {[1, -1].map(s => <g key={s} transform={`scale(1 ${s})`}>
      <path fill={sage} d="M-68-19Q-26-25 -5-8L9-11 27-16 52-7 48-2 20-5 11 6H-6Q-25-13 -68-10Z"/>
      <path fill={red} d="M-77-24Q-48-28 -19-19L-24-7Q-47-15 -76-10Q-83-13 -77-24Z"/>
      <path fill={paper} strokeWidth="1" d="M18-10 46-6 25-6 11-1Z"/>
      <path stroke={paper} strokeWidth="2" fill="none" d="M-75-21Q-58-24 -32-19M-71-18L-72-13M-65-18L-66-14M-59-18L-60-14"/>
    </g>)}
    <circle r="12" fill={paper}/><path d="M-6 0-3-5H3L6 0 3 5H-3Z"/><path stroke={paper} strokeWidth="1.5" d="M-3 2 3-2"/>
  </g>,
  flare_gun: <g transform="rotate(-13 80 54)">
    <path fill="none" strokeWidth="5" d="M60 50Q58 86 88 70L94 48M78 50Q73 62 80 65"/>
    <path d="M36 29 29 17 36 15 48 27H82V52L59 61 49 94 18 91Q32 63 34 49L28 40Z"/>
    <path fill={gold} d="M39 51 57 55 45 88 26 86Z"/>
    {repeat(6, i => <path strokeWidth="1.5" d={`M${40 - i * 2} ${55 + i * 5}l10 5`}/>)}
    <path fill={red} d="M58 20H134V48H58Z"/>
    <path d="M126 17H136V51H126ZM53 18H64V50H53ZM69 45H120V49H69Z"/>
    <path stroke={paper} strokeWidth="3" d="M68 26H120M58 23V38M131 21V42M38 32H48"/>
    <circle cx="60" cy="47" r="6" fill={paper}/><path d="M58 49 62 45" strokeWidth="2"/>
    <path fill={red} d="M106 69H123V100H106Z"/><path fill={gold} d="M104 94H125V101H104Z"/><path stroke={paper} d="M111 73V90"/>
  </g>,
  medkit: <g transform="rotate(7 80 56)">
    <path d="M59 33V18Q59 13 65 13H95Q101 13 101 18V33" fill="none" strokeWidth="7"/>
    <rect x="25" y="31" width="112" height="66" rx="9"/>
    <rect x="20" y="26" width="111" height="65" rx="8" fill={paper}/>
    <path fill={sage} d="M31 27H43V90H31ZM108 27H120V90H108Z"/>
    <path fill={red} stroke="none" d="M68 36H83V51H98V66H83V81H68V66H53V51H68Z"/>
    <path fill="none" strokeWidth="1.4" strokeDasharray="3 2" d="M48 31H103M48 86H103M25 38V80M126 38V80"/>
    {[37, 114].map(x => <g key={x}><path d={`M${x - 8} 47h16v16h-16z`}/><path stroke={paper} d={`M${x - 5} 52h10m-10 6h10`}/></g>)}
  </g>,
};

export function GearArt({ id }) {
  return <svg className="gear-art" viewBox="0 0 160 112" aria-hidden="true" fill={ink} stroke={ink} strokeWidth="3" strokeLinejoin="round">
    {equipment[id]}
  </svg>;
}

// Each badge is a single die with the highlights knocked out.
const dies = [
  'M2 11 34 21 43 32 48 22 59 20 66 25 61 26 59 31 55 28 55 37 69 23 98 10 87 32 66 42 86 37 75 51 60 54 74 56 62 65 54 62 64 86 50 80 36 86 46 62 38 65 26 56 40 54 25 51 14 37 34 42 13 32ZM17 23 38 36 32 29ZM83 23 62 36 68 29ZM49 43 43 48 50 66 57 47 51 54Z',
  'M45 4H84L56 37H83L21 97 39 57H15ZM48 12 28 49H43L36 46 54 12Z',
  'M8 6 36 23 50 18 64 23 92 6 85 42 94 62 80 58 72 76 66 71 55 91H45L34 71 28 76 20 58 6 62 15 42ZM17 19 22 39 30 30ZM83 19 78 39 70 30ZM22 40 32 53 43 55 38 48ZM78 40 68 53 57 55 62 48ZM48 42 39 69 45 79 43 70 57 70 55 79 61 69 52 42 50 60Z',
  'M2 84 28 35 37 45 54 10 98 84H69L53 62 60 82 45 75 34 84ZM54 24 36 60 50 48 55 54 58 42 73 57ZM28 48 15 72 29 61 33 66 35 57Z',
  'M42 95C9 86 6 55 25 31Q22 50 34 53C27 30 58 24 46 3Q76 17 64 49Q77 46 77 30C101 68 77 92 57 95Q75 79 61 60Q60 69 54 71Q55 51 48 44C48 59 21 72 42 95Z',
  'M46 96 47 82Q20 86 24 70Q1 63 18 51Q4 29 29 35Q21 11 40 20Q50-8 60 20Q79 11 71 35Q96 29 82 51Q99 63 76 70Q80 86 53 82L54 96ZM48 71 49 79H51L52 71 74 56 53 64 53 50 67 35 52 44 50 23 48 44 33 35 47 50 47 64 26 56Z',
];

export function Die({ index }) {
  return <path fillRule="evenodd" d={dies[index]}/>;
}

export function Insignia({ index = 0 }) {
  return <svg className="insignia" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><Die index={index}/></svg>;
}

export function Medal({ index = 0 }) {
  const ribbon = [red, '#386057', '#53606b', '#59704c', '#9d3528', '#765139'][index];
  return <svg className="medal" viewBox="0 0 120 162" fill={ink} aria-hidden="true">
    <path d="M23 4H97V45L60 68 23 45Z" stroke={ink} strokeWidth="3" fill={ribbon}/>
    {[0, 1].map(i => <g key={i} transform={i ? 'translate(120) scale(-1 1)' : undefined}>
      <path fill={paper} d="M31 5H38V52L31 47ZM42 5H44V55L42 54Z"/>
      <path d="M25 32 60 57V66L25 44Z" opacity=".4"/>
    </g>)}
    <path fill={gold} stroke={ink} strokeWidth="2" d="M20 3H100V11H20Z"/>
    <path stroke={paper} d="M24 5H96"/>
    <circle cx="60" cy="62" r="9" fill="none" stroke={gold} strokeWidth="5"/>
    <g transform="translate(60 106)">
      {repeat(16, i => <g transform={`rotate(${i * 22.5})`}>
        <path fill={gold} stroke={ink} strokeWidth="2" d="M-10-34 0-54 10-34Z"/>
        <path fill={paper} d="M-7-35 0-50 0-36Z"/>
      </g>)}
      <circle r="42" fill={gold} stroke={ink} strokeWidth="3"/>
      <circle r="38" fill="none" stroke={ink} strokeWidth="3" strokeDasharray="1.5 3.47"/>
      <circle r="34" stroke={paper} strokeWidth="2"/>
      <circle r="30" fill={ribbon} stroke={gold}/>
      <g transform="translate(-26 -26) scale(.52)" fill={paper}><Die index={index}/></g>
    </g>
  </svg>;
}

function Cap() {
  return <g>
    <path d="M18 41 15 24 42 6 80 14 85 27 79 39 46 34Z"/>
    <path fill={paper} d="M20 25 42 10 72 16 43 14ZM24 36 50 29 77 34 48 32Z"/>
    <path fill={paper} transform="translate(51 22) scale(.67)" d={star}/>
  </g>;
}

const heads = [
  <><path d="M20 32 24 62 31 54 34 34 71 35 76 56 82 39Z"/><Cap/></>,
  <><path d="M16 80Q20 65 17 42C13 11 42 4 60 12Q90 14 85 57L91 84 68 91 67 64Q79 41 57 27Q49 43 29 45L35 87Z"/>
    <path fill={paper} d="M19 41Q18 15 49 15Q25 19 19 41M31 38Q50 26 55 18Q54 30 31 38M64 18Q82 24 81 47Q76 26 64 18"/></>,
  <><path d="M19 53 16 34 20 25 17 20 42 11 67 10 83 19 85 33 77 58 72 37 60 28 33 35 28 56Z"/>
    <path fill={paper} d="M22 29 49 16 32 27 63 16 40 28 66 21 31 32ZM71 20 80 26 78 42 76 28Z"/></>,
  <><path d="M11 87 21 31Q29 6 51 8L76 19 92 84 68 91 72 50 61 33 34 37 29 65 37 86Z"/>
    <path fill={paper} d="M20 52 26 28 47 12 68 19 50 17 33 26ZM76 37 86 75 78 64ZM16 82 22 58 23 73Z"/>
    <path d={star} fill={paper} transform="translate(50 26) scale(.55)"/></>,
  <><path d="M17 45Q8 28 21 20L47 9Q76 1 89 24L78 44 71 37 33 35 26 55Z"/>
    <path fill={paper} d="M16 33Q17 20 55 12L26 24ZM22 38 37 31 79 33 37 34Z"/><path fill={paper} d={star} transform="translate(66 21) scale(.7)"/></>,
  <><path d="M23 62Q9 56 15 39Q8 27 23 21Q27 7 40 11Q52 1 64 11Q84 9 82 23Q95 32 82 46L76 60 69 39 56 36 49 28Q44 39 29 40Z"/>
    <path fill={paper} d="M20 35Q17 24 34 23Q23 26 20 35M31 21Q34 11 44 16ZM47 15Q57 6 62 18Q55 13 47 15M66 17Q80 14 77 27Z"/></>,
];

const faces = [
  'M25 31H75L73 64 61 82 45 85 29 70Z',
  'M26 26H74L72 60Q68 75 51 83Q32 78 28 59Z',
  'M24 30 70 23 77 52 72 74 59 85 40 84 25 68Z',
  'M27 29H72L73 57 66 73 51 84 35 76 27 58Z',
  'M23 28H77L75 64 65 80 46 88 29 73Z',
  'M25 26H75V57Q73 77 52 82Q30 79 26 59Z',
];

export function Portrait({ index = 0 }) {
  const reverse = index === 1 || index === 4;
  return <svg className="portrait" data-portrait={index} viewBox="0 0 100 120" fill={ink} aria-hidden="true">
    <path fill={paper} d="M0 0H100V120H0Z"/>
    {repeat(19, i => <path d={`M0 ${19 + i * 5}l100 -47v1Z`}/>)}
    <g transform={reverse ? 'translate(100) scale(-1 1)' : undefined}>
      <path d="M0 120 5 101 30 88 35 79V62H68V81L75 90 96 100 103 120Z"/>
      <path fill={paper} d="M38 73 62 83 53 100 39 86ZM2 114 9 103 30 93 13 104ZM65 90 54 111 78 96 59 104ZM27 93 46 105 38 104 46 119Z"/>
      {index % 2 === 1 && <path fill={paper} d="M29 84 52 98 72 85 66 94 51 102 34 94ZM52 105 61 114 50 110 46 120Z"/>}
      <g transform={['rotate(-4 50 55)', 'rotate(5 50 55)', 'translate(-1 -2)', 'rotate(-6 50 55)', 'rotate(3 50 55)', 'translate(1 2)'][index]}>
        <path d="M30 52Q14 39 21 59L30 67ZM70 51Q86 38 79 59L70 65Z"/>
        <path fill={paper} stroke={ink} strokeWidth="3" d={faces[index]}/>
        <path d="M27 34 32 54 30 61 39 72 35 70 50 82 41 83 26 69 23 39ZM60 34 71 44 68 53 58 59 68 57 66 66 59 77 50 83 61 83 75 67 76 34Z"/>
        <path d={index % 2 ? 'M31 46Q35 39 47 45L46 47 36 44ZM55 45Q63 39 70 44L61 44 55 48Z' : 'M30 42 46 44 48 49 31 45ZM54 45 69 41 70 45 54 49Z'}/>
        <path d="M32 51 38 48 46 51 41 51 40 54 37 53 36 51ZM55 51 62 47 69 50 64 50 63 53 59 53 59 50ZM51 48 57 63 51 65 45 62 52 62ZM34 55 44 57 38 57ZM41 70 49 68 53 69 61 68 54 71 47 71ZM46 74 55 73 51 76Z"/>
        {index === 0 && <path d="M36 70 43 65 51 66 58 64 65 70 53 68 51 69 45 68Z"/>}
        {index === 2 && <path fillRule="evenodd" d="M26 53 37 66 48 64 57 64 66 67 75 52 74 76 61 89 42 88 26 74ZM39 70 52 68 62 70 56 73 46 73ZM33 69 39 80 36 72ZM43 76 49 84 48 78Z"/>}
        {index === 4 && <path d="M32 38 54 36 43 39ZM35 60 41 60 34 62ZM44 62 36 72 39 65ZM57 62 64 72 59 69ZM43 79 53 77 48 80Z"/>}
        {index === 5 && <path stroke={ink} strokeWidth="2.5" fill="none" d="M29 47H47Q50 59 39 59Q29 59 29 47ZM54 47H72Q72 59 63 59Q53 59 54 47ZM47 49H54"/>}
        {heads[index]}
      </g>
    </g>
  </svg>;
}

function Garrison() {
  return <g>
    <path fill={paper} d="M257 142 0 26V185ZM260 144 360 85V131Z"/>
    <path d="M0 307V225L48 202 125 213V185L152 166 208 180V251H360V343Z"/>
    <path fill={sage} d="M0 229 48 210V290H0ZM126 189 152 175V274H126ZM211 256H360V307H211Z"/>
    {repeat(9, i => <path fill={paper} d={`M${10 + i * 23} 240h9v17h-9z`}/>)}
    <path d="M218 282 228 168H212V154H221V115H207L252 89 304 115H291V154H300V168H288L303 283Z"/>
    <path fill={sage} d="M232 173H256L259 270H225ZM222 110 252 94 263 109Z"/>
    <path fill={paper} d="M228 119H251V151H228ZM257 119H269V151H257ZM275 119H285V151H275ZM215 157H290V160H215ZM233 177H237L230 252Z"/>
    <path d="M240 143 243 133H249L253 144V154H237ZM245 185H252V207H245ZM272 213H279V236H272Z"/>
    <circle cx="246" cy="131" r="5"/>
    <path stroke={ink} strokeWidth="3" d="M252 92V43M283 103V68M297 255V209M341 255V198M297 219 365 206M297 230 365 217"/>
    <path d="M253 45Q270 39 293 50L314 46 302 58 312 71Q280 62 253 71Z"/>
    <path fill={red} d="M165 268H360V280H165Z"/>
    <path d="M0 289 360 273V294L0 373Z"/>
    <path fill={paper} d="M302 288 360 284 108 377Z"/>
  </g>;
}

function Viaduct() {
  return <g transform="translate(-16 48) rotate(-9)">
    <path d="M0 210H420V405H393V304A40 48 0 0 0 313 304V405H283V304A40 48 0 0 0 203 304V405H173V304A40 48 0 0 0 93 304V405H63V304A40 48 0 0 0-17 304V405H0Z"/>
    {repeat(4, i => <g transform={`translate(${i * 110} 0)`}>
      <path d="M-23 348V306A46 57 0 0 1 69 306V362" stroke={sage} strokeWidth="5" fill="none"/>
      <path fill={sage} d="M74 251H81L85 382H74ZM12 245H34L30 262H16Z"/>
    </g>)}
    <path fill={paper} d="M0 224H420V228H0ZM0 235H420V237H0Z"/>
    <path fill={paper} d="M135 144Q138 121 165 125Q173 96 209 102Q223 69 265 80Q273 33 339 50Q373 16 435 34V140Q381 150 354 126Q318 145 284 121Q250 145 216 124Q201 144 180 137L150 154Z"/>
    <path fill={sage} d="M169 130Q197 110 222 119Q236 94 272 100Q291 70 331 89Q358 56 430 67V104Q359 90 352 114Q298 99 285 115Q243 110 233 121Z"/>
    <path d="M101 207 122 195V166H135L131 143H155L151 164H166Q169 143 184 164H201V141H195V135H250V142H244V187H255V160H313V183H320V144H420V199H122Z"/>
    <path fill={paper} d="M208 146H220V164H208ZM225 146H237V164H225ZM126 168H195V172H126ZM137 149H150V152H137ZM258 165H308V169H258Z"/>
    {repeat(5, i => <path fill={gold} d={`M${326 + i * 19} 152h12v17h-12z`}/>)}
    {[134, 163, 193, 224, 267, 298, 335, 374].map(x => <g key={x} transform={`translate(${x} 197)`}>
      <circle r="14"/><circle r="10" stroke={paper} strokeWidth="2"/><circle r="3" fill={paper}/>
    </g>)}
    <path fill={gold} d="M151 198 230 191V196L151 202Z"/><circle fill={paper} cx="124" cy="178" r="6"/>
    <path fill={paper} d="M116 176 0 153V200L116 181Z"/>
  </g>;
}

// Profile cut from the dark foreground plate, facing the objective.
function Partisan({ x, y, scale, charge }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M-92 230-57 130-16 105-13 77-31 52-33 29-45 10 16-18 55-6 61 19 53 29 55 43 67 60 56 63 57 70 52 73 56 78 51 90 30 91 34 107 67 133 93 229Z"/>
    <path fill={paper} d="M-37 11 16-13 49-5 15-7ZM-26 28 16 12 55 16 10 17ZM18 22 49 22 52 36 31 33 47 41 41 46 51 44 61 57 49 59 51 66 35 69 49 71 44 74 50 79 47 85 30 85 14 70 28 76 19 57 29 49 14 50ZM-9 45-1 42 7 50-2 48-2 60ZM26 94 30 103 11 117Z"/>
    <path fill={red} d={star} transform="translate(31 3) scale(1.12)"/>
    <path fill={red} d="M-27 92 8 109 34 97 47 112 16 139-39 111-86 124-55 104-82 96ZM12 137 31 145 42 200 22 173Z"/>
    <path fill={paper} d="M-37 117-6 143-26 136-48 192-38 141-67 166ZM-8 139 9 151-6 203-13 192 0 154ZM45 118 62 133 75 181 54 140 35 147Z"/>
    {charge ? <g transform="translate(52 150) rotate(-13)">
      <path stroke={paper} strokeWidth="4" fill="none" d="M72 17Q112-15 136 3T184-21"/>
      {[0, 17, 34].map(y => <g key={y} transform={`translate(0 ${y})`}>
        <rect width="85" height="17" rx="7" fill={red} stroke={ink} strokeWidth="2"/>
        <path fill={paper} d="M6 4H73L66 6H6Z"/><ellipse cx="78" cy="8" rx="4" ry="6"/>
      </g>)}
      <path d="M16-2H27V53H16ZM58-2H69V53H58Z"/>
      <path fill={paper} stroke={ink} strokeWidth="3" d="M-15 46-5 21 4 20 1 36 13 23 23 26 19 35 33 33 35 41 45 42 43 53 25 67-5 73Z"/>
    </g> : <g transform="translate(43 184) rotate(32)">
      <path d="M-12 90-10-70-5-88-5-173H5V-144H11V-136H5V-86L11-80 13 90Z"/>
      <path fill={paper} d="M0-169H2V-86H0ZM-6-75H6V-70H-6ZM-5-64H0V26H-5Z"/>
      <path fill={gold} stroke={ink} strokeWidth="3" d="M-20-15-8-29 13-29 21-23 18-17 23-12 20-6 22 1 12 10-13 6Z"/>
      <path d="M-4-21 19-18 17-15ZM-6-12 20-8 18-5ZM-4-3 17 1 14 4Z"/>
    </g>}
  </g>;
}

export function Poster({ missionIndex = 0 }) {
  const bridge = missionIndex === 1;
  return <svg className="poster" viewBox="0 0 360 540" fill={ink} aria-hidden="true">
    <path fill={bridge ? gold : sage} d="M0 0H360V540H0Z"/>
    <g transform={bridge ? 'translate(108 139)' : 'translate(247 152)'}>
      {repeat(15, i => <path transform={`rotate(${24 * i})`} fill={paper} opacity=".47" d="M0 0-32-430H31Z"/>)}
      <circle r="105" fill={red}/>
    </g>
    <path fill={paper} d="M0 185 74 110 135 179 182 155 213 182 291 123 360 174V420H0Z"/>
    <path fill={sage} d="M0 188 74 110 45 167 69 151 57 179 104 156 176 222 291 123 276 162 302 143 360 184V374H0Z"/>
    <path fill={bridge ? '#475c50' : ink} d="M0 216 70 185 119 230 179 216 254 247 325 186 360 217V381H0Z"/>
    <path fill={paper} d="M0 264 134 292 360 215V401H0Z"/>
    {bridge ? <Viaduct/> : <Garrison/>}
    {repeat(13, i => <path transform={`translate(${i * 33 - 12} ${380 - (i * 37) % 49}) scale(${.6 + (i % 4) * .22})`} d="M-27 28-9-3-23 1-8-24-16-21 0-70 16-21 8-24 23 1 9-3 27 28Z"/>)}
    <path d="M0 357 137 398 360 327V540H0Z"/>
    <path fill={red} d="M0 459 360 342V540H0Z"/>
    <path fill={paper} d="M0 488 360 351V363ZM0 520 360 375V380Z"/>
    {!bridge && <Partisan x={236} y={362} scale={.84}/>}
    <Partisan x={bridge ? 108 : 80} y={bridge ? 277 : 258} scale={bridge ? 1.23 : 1.47} charge={bridge}/>
    <path d="M0 509 147 530 360 493V540H0Z"/>
    <path fill="none" stroke={paper} strokeWidth="7" d="M3 3H357V537H3Z"/>
    {repeat(95, i => <path fill={paper} opacity=".38" transform={`translate(${i * 137 % 360} ${i * i * 17 % 539})`} d="M0 0 1 1 5-1Z"/>)}
  </svg>;
}
