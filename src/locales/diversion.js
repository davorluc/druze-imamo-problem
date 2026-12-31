const rows = [
  ['Diversion', 'Ablenkung', 'Maniobra de distracción', 'Odvlačenje pažnje'],
  ['Draw the patrol away?', 'Die Patrouille weglocken?', '¿Atraer a la patrulla para alejarla?', 'Odvući patrolu?'],
  ['Repeat six signals for −10 alert and +100 points. A mistake or timeout wounds you. No penalty for skipping.', 'Wiederhole sechs Signale für −10 Alarm und +100 Punkte. Bei einem Fehler oder Zeitablauf wirst du verwundet. Aussetzen kostet nichts.', 'Repite seis señales para conseguir −10 de alerta y +100 puntos. Si fallas o se acaba el tiempo, sufrirás una herida. Pasar no tiene penalización.', 'Ponovi šest signala za −10 uzbune i +100 bodova. Greška ili istek vremena znači ranjavanje. Možeš preskočiti bez kazne.'],
  ['Volunteer', 'Freiwillig melden', 'Me ofrezco', 'Prijavljujem se'],
  ['Tap the signals from left to right.', 'Tippe die Signale von links nach rechts an.', 'Pulsa las señales de izquierda a derecha.', 'Dodirni signale slijeva nadesno.'],
  ['Diversion: one volunteer needed.', 'Ablenkung: Wer meldet sich freiwillig?', 'Distracción: se busca a alguien que se ofrezca.', 'Odvlačenje pažnje: traži se dobrovoljac.'],
  ['{name} is distracting the patrol.', '{name} lenkt die Patrouille ab.', '{name} está distrayendo a la patrulla.', '{name} odvlači pažnju patrole.'],
  ['{name} drew the patrol away. +100 points.', '{name} hat die Patrouille weggelockt. +100 Punkte.', '{name} alejó a la patrulla. +100 puntos.', '{name} uspješno odvlači patrolu. +100 bodova.'],
  ['{name} was wounded during the diversion.', '{name} wurde beim Ablenkungsmanöver verwundet.', '{name} sufrió una herida durante la distracción.', '{name} je zadobio/la ranu pri odvlačenju pažnje.'],
  ['No volunteer. No penalty.', 'Niemand hat sich gemeldet. Keine Strafe.', 'Nadie se ofreció. Sin penalización.', 'Nema dobrovoljaca. Nema kazne.'],
  ['Diversion failed.', 'Ablenkung gescheitert.', 'Falló la distracción.', 'Odvlačenje pažnje nije uspjelo.'],
  ['Diversion closed.', 'Die Ablenkungsaktion ist vorbei.', 'La maniobra de distracción ha terminado.', 'Vrijeme za odvlačenje pažnje je isteklo.'],
  ['Diversion unavailable.', 'Ablenkung nicht verfügbar.', 'Distracción no disponible.', 'Odvlačenje pažnje nije dostupno.'],
  ['Invalid diversion action.', 'Ungültige Eingabe bei der Ablenkung.', 'Acción de distracción no válida.', 'Nevažeći potez pri odvlačenju pažnje.'],
];

const dictionary = column => Object.fromEntries(rows.map(row => [row[0], row[column]]));

export default { de: dictionary(1), es: dictionary(2), bs: dictionary(3) };
