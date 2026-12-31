const rows = [
  ['Low fog · Searchlight cover +6s', 'Bodennebel · Deckung vor Suchscheinwerfern +6s', 'Niebla baja · Cobertura ante los focos +6s', 'Niska magla · Zaklon od reflektora +6s'],
  ['Late patrol · Orders or papers +6s', 'Verspätete Patrouille · Befehle oder Papiere +6s', 'Patrulla retrasada · Órdenes o documentos +6s', 'Patrola kasni · Naredbe ili dokumenti +6s'],
  ['Power cuts · Alarm circuit +6s', 'Stromausfälle · Alarmschaltung +6s', 'Cortes de luz · Circuito de alarma +6s', 'Nestanci struje · Alarmni krug +6s'],
  ['Garrison secured · −5 alert per failed encounter', 'Garnison gesichert · −5 Alarm pro gescheiterter Begegnung', 'Guarnición asegurada · −5 de alerta por cada encuentro fallido', 'Garnizon osiguran · −5 uzbune po neuspjelom susretu'],
  ['Garrison lost · +25 starting alert', 'Garnison verloren · +25 Alarm zu Beginn', 'Guarnición perdida · +25 de alerta inicial', 'Garnizon izgubljen · +25 početne uzbune'],
  ['Road: gear +4s, searchlights. River escort: wiring +5s, sniper failure +5 alert.', 'Straße: Ausrüstung +4s, Suchscheinwerfer. Flusseskorte: Verkabelung +5s, Scheitern des Scharfschützen +5 Alarm.', 'Carretera: equipo +4s, focos. Escolta por el río: cableado +5s, fallo del tirador +5 de alerta.', 'Cesta: oprema +4s, reflektori. Pratnja uz rijeku: spajanje žica +5s, neuspjeh snajperiste +5 uzbune.'],
  ['Private intel · Share these extra time bonuses', 'Geheimbericht · Sagt die Zeitboni weiter', 'Informe privado · Comparte estas ventajas de tiempo', 'Tajni izvještaj · Podijeli podatke o dodatnom vremenu'],
  ['Compare phone reports before choosing routes.', 'Vergleicht vor der Routenwahl die Berichte auf euren Handys.', 'Comparad los informes de los móviles antes de elegir rutas.', 'Uporedite izvještaje na telefonima prije izbora ruta.'],
];

export default Object.fromEntries(['de', 'es', 'bs'].map((locale, i) => [locale, Object.fromEntries(rows.map(([source, ...translations]) => [source, translations[i]]))]));
