const rows = [
  ['Unexpected checkpoint', 'Unerwartete Kontrolle', 'Control inesperado', 'Iznenadna kontrola'],
  ['Roadblock at the mill', 'Sperre an der Mühle', 'Barrera en el molino', 'Blokada kod mlina'],
  ['Roadblock at the ferry', 'Sperre an der Fähre', 'Barrera en el embarcadero', 'Blokada kod skele'],
  ['Your report · Post {post:number} · Guards: {guards:number}', 'Dein Bericht · Posten {post:number} · Wachen: {guards:number}', 'Tu informe · Puesto {post:number} · Guardias: {guards:number}', 'Tvoj izvještaj · Punkt {post:number} · Broj stražara: {guards:number}'],
  ['Add up all reports. The distraction works against at most {limit:number} guards.', 'Zählt alle Wachen zusammen. Ihr könnt höchstens {limit:number} Wachen ablenken.', 'Sumad todos los informes. Podéis distraer a un máximo de {limit:number} guardias.', 'Saberite sve izvještaje. Možete odvući pažnju najviše {limit:number} stražara.'],
  ['Take the detour', 'Umweg nehmen', 'Dar un rodeo', 'Kreni obilaznicom'],
  ['Alert +5', 'Alarm +5', 'Alerta +5', 'Uzbuna +5'],
  ['Distract the guards', 'Wachen ablenken', 'Distraer a los guardias', 'Odvuci pažnju stražara'],
  ['Alert −5 on success, +15 on failure', 'Alarm −5 bei Erfolg, +15 bei Fehlschlag', 'Alerta −5 si funciona, +15 si falla', 'Uzbuna −5 za uspjeh, +15 za neuspjeh'],
  ['Vote locked.', 'Stimme abgegeben.', 'Voto registrado.', 'Glas zabilježen.'],
  ['Votes: {voted:number}/{total:number}', 'Stimmen: {voted:number}/{total:number}', 'Votos: {voted:number}/{total:number}', 'Glasovi: {voted:number}/{total:number}'],
  ['Vote once on your phone. A tie or no votes means a detour.', 'Stimmt einmal am Handy ab. Bei Gleichstand oder ohne Stimmen nehmt ihr den Umweg.', 'Vota una vez en el móvil. Si hay empate o nadie vota, daréis un rodeo.', 'Glasaj jednom na telefonu. Ako je neriješeno ili nema glasova, idete obilaznicom.'],
  ['Checkpoint vote closed.', 'Die Abstimmung zur Sperre ist beendet.', 'La votación del control ha terminado.', 'Glasanje na kontrolnom punktu je završeno.'],
  ['Invalid checkpoint vote.', 'Ungültige Stimme zur Sperre.', 'Voto no válido en el control.', 'Nevažeći glas na kontrolnom punktu.'],
  ['Your vote is already locked.', 'Du hast schon abgestimmt.', 'Ya has votado.', 'Tvoj glas je već zabilježen.'],
  ['Detour taken', 'Umweg genommen', 'Rodeo realizado', 'Prošli ste obilaznicom'],
  ['Guards distracted', 'Wachen abgelenkt', 'Guardias distraídos', 'Stražarima je odvraćena pažnja'],
  ['Distraction failed', 'Ablenkung gescheitert', 'Distracción fallida', 'Odvraćanje pažnje nije uspjelo'],
  ['Checkpoint: {outcome:label} · {guards:number}/{limit:number} · Alert {delta}', 'Kontrolle: {outcome:label} · {guards:number}/{limit:number} · Alarm {delta}', 'Control: {outcome:label} · {guards:number}/{limit:number} · Alerta {delta}', 'Kontrola: {outcome:label} · {guards:number}/{limit:number} · Uzbuna {delta}'],
];

export default Object.fromEntries(['de', 'es', 'bs'].map((locale, i) => [locale, Object.fromEntries(rows.map(([source, ...translations]) => [source, translations[i]]))]));
