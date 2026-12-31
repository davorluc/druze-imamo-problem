// English source: [German, Spanish, Bosnian].
const messages = {
  'RAILWAY PAPERS': ['BAHNPAPIERE', 'DOCUMENTOS FERROVIARIOS', 'ŽELJEZNIČKI DOKUMENTI'],
  'Describe the stamp aloud so the operator can match it.': ['Beschreibe den Stempel laut, damit die Person am Pult den richtigen auswählen kann.', 'Describe el sello en voz alta para que el operador elija el correcto.', 'Opiši pečat naglas da operater može izabrati odgovarajući.'],
  'Listen to the description, then tap the matching stamp.': ['Hör genau zu und tippe auf den passenden Stempel.', 'Escucha la descripción y toca el sello correspondiente.', 'Saslušaj opis pa dodirni odgovarajući pečat.'],
  'DO NOT SHOW YOUR SCREEN': ['ZEIG DEIN DISPLAY NICHT', 'NO MUESTRES TU PANTALLA', 'NE POKAZUJ EKRAN'],
  'Describe the symbol and the dots aloud to {name}.': ['Beschreibe das Symbol und die Punkte laut für {name}.', 'Describe el símbolo y los puntos en voz alta para que te oiga {name}.', 'Opiši simbol i tačke naglas da te čuje {name}.'],
  'Loop above a hook, one dot below': ['Schlaufe über einem Haken, ein Punkt darunter', 'Lazo sobre un gancho, un punto debajo', 'Petlja iznad kuke, jedna tačka ispod'],
  'Loop above a hook, three dots below': ['Schlaufe über einem Haken, drei Punkte darunter', 'Lazo sobre un gancho, tres puntos debajo', 'Petlja iznad kuke, tri tačke ispod'],
  'Fork above a hook, one dot below': ['Gabel über einem Haken, ein Punkt darunter', 'Horquilla sobre un gancho, un punto debajo', 'Viljuška iznad kuke, jedna tačka ispod'],
  'Fork above a hook, three dots below': ['Gabel über einem Haken, drei Punkte darunter', 'Horquilla sobre un gancho, tres puntos debajo', 'Viljuška iznad kuke, tri tačke ispod'],
};

const catalog = index => Object.fromEntries(Object.entries(messages).map(([source, translations]) => [source, translations[index]]));

export default { de: catalog(0), es: catalog(1), bs: catalog(2) };
