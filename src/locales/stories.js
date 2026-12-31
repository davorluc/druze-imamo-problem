// English source, German, Spanish, Bosnian.
const rows = [
  ['FIELD DISPATCH', 'FELDMELDUNG', 'PARTE DEL FRENTE', 'VIJEST S TERENA'],
  ['At the last second', 'In letzter Sekunde', 'En el último segundo', 'U posljednjoj sekundi'],
  ['Diversion hero', 'Heldenmut beim Ablenkungsmanöver', 'Hazaña de distracción', 'Podvig na diverziji'],
  ['{name} pulled off the diversion.', '{name} gelang das Ablenkungsmanöver.', '{name} logró distraer al enemigo.', '{name} uspješno izvodi diverziju.'],
  ['Includes +{points} for the diversion', 'Davon +{points} für die Ablenkung', 'Incluye +{points} por la distracción', 'Uključeno +{points} za diverziju'],
  ['Flare rescue', 'Rettendes Leuchtsignal', 'Bengala salvadora', 'Spas signalnom raketom'],
  ['{name} fired a flare to get the squad past the obstacle.', '{name} feuerte eine Leuchtkugel ab. So kam der Trupp am Hindernis vorbei.', '{name} lanzó una bengala para que la unidad pudiera sortear el obstáculo.', '{name} ispaljuje signalnu raketu i tako omogućava odredu da zaobiđe prepreku.'],
  ['First aid', 'Erste Hilfe', 'Primeros auxilios', 'Prva pomoć'],
  ['{name} treated {target} in the field.', '{name} versorgte {target} im Einsatz.', '{name} atendió a {target} en el frente.', '{name} pruža prvu pomoć na terenu. Zbrinuti saborac: {target}.'],
  ['Second wind', 'Neuer Anlauf', 'Un nuevo impulso', 'Novi zamah'],
  ['{name} tried again and got the answer right.', '{name} versuchte es erneut und fand die richtige Lösung.', '{name} volvió a intentarlo y acertó.', '{name} pokušava ponovo i daje tačan odgovor.'],
  ['In unison', 'Im Gleichklang', 'Al unísono', 'Svi zajedno'],
  ['The whole squad held together to fire the charges.', 'Der ganze Trupp löste gemeinsam die Sprengung aus.', 'Toda la unidad mantuvo pulsado el detonador para activar las cargas.', 'Cijeli odred zajedno aktivira eksplozivna punjenja.'],
  ['Under cover', 'In Deckung', 'A cubierto', 'U zaklonu'],
  ['The road team took cover together as the searchlight swept past.', 'Als der Lichtkegel vorbeizog, ging die Gruppe auf der Straße gemeinsam in Deckung.', 'El grupo de la carretera se puso a cubierto al pasar el haz del reflector.', 'Dok reflektor prelazi preko ceste, cijela grupa na cesti sklanja se u zaklon.'],
  ['Steady nerves', 'Nervenstärke', 'Nervios de acero', 'Čelični živci'],
  ['{name} cut the right wire.', '{name} durchtrennte den richtigen Draht.', '{name} cortó el cable correcto.', '{name} presijeca pravu žicu.'],
  ['On watch', 'Auf Wache', 'De guardia', 'Na straži'],
  ['{name} kept watch while the panel was in play.', '{name} hielt während des Einsatzes am Bedienfeld Wache.', '{name} montó guardia durante la operación del panel.', '{name} čuva stražu tokom rada na panelu.'],
  ['At the controls', 'Am Bedienfeld', 'A los mandos', 'Za komandama'],
  ['{name} entered the right answer.', '{name} gab die richtige Antwort ein.', '{name} introdujo la respuesta correcta.', '{name} unosi tačan odgovor.'],
];

const catalog = column => Object.fromEntries(rows.map(row => [row[0], row[column]]));
export default { de: catalog(1), es: catalog(2), bs: catalog(3) };
