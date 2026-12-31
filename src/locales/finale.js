const rows = [
  ['Train approaching', 'Zug nähert sich', 'Se acerca el tren', 'Voz se približava'],
  ['Arm the charges', 'Ladungen scharf machen', 'Armad las cargas', 'Pripremite punjenja za detonaciju'],
  ['Charges armed', 'Ladungen scharf', 'Cargas armadas', 'Punjenja spremna za detonaciju'],
  ['Hold together', 'Gemeinsam gedrückt halten', 'Mantened pulsado a la vez', 'Držite pritisnuto zajedno'],
  ['Power on', 'Strom an', 'Corriente conectada', 'Napajanje uključeno'],
  ['Power off', 'Strom aus', 'Corriente desconectada', 'Napajanje isključeno'],
  ['Squad positions', 'Trupppositionen', 'Posiciones del pelotón', 'Položaji odreda'],
  ['The supply train approaches the squad on the viaduct', 'Der Nachschubzug nähert sich dem Trupp auf dem Viadukt', 'El tren de suministros se acerca al pelotón en el viaducto', 'Voz sa zalihama približava se odredu na vijaduktu'],
];

const dictionary = column => Object.fromEntries(rows.map(row => [row[0], row[column]]));
export default { de: dictionary(1), es: dictionary(2), bs: dictionary(3) };
