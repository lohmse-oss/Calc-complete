/* Schreibt docs/PROJEKTAKTE.md aus dem Schema (src/schema.js). Aufruf: node tools/schema-doku.js
   test/schema-test.js prüft, dass die Datei zum Schema passt. */
const path = require('path');
const fs = require('fs');
const S = require('../src/schema.js');

function doku() {
  const zeilen = S.felder(), aus = [];
  aus.push('# Projektakte der Kalkulation: Feldreferenz', '');
  aus.push('Erzeugt aus `src/schema.js` mit `node tools/schema-doku.js`; nicht von Hand ändern. Fachliche Bedeutung und Herkunft der',
    'Bereiche: [KONZEPT-RECHENKERN.md](KONZEPT-RECHENKERN.md), Abschnitt 3.', '');
  aus.push('## Datei', '');
  aus.push('Eine gespeicherte Kalkulation ist eine JSON-Datei mit Hülle:', '', '```json',
    '{ "format": "' + S.FORMAT + '", "formatVersion": ' + S.VERSION + ', "werkzeug": "calc-complete", "gespeichert": "2026-12-10T09:00:00.000Z", "titel": "…", "projekt": { … } }',
    '```', '');
  aus.push('- `datei(P, meta)` baut die Hülle, `lies(text oder objekt)` liest sie: Es erkennt das Format, hebt ältere Versionen schrittweise',
    '  an und prüft die Projektakte. Eine Projektakte ohne Hülle gilt als Version 0 (Testdaten, frühe Dateien).',
    '- Eine Datei mit neuerer Formatversion als das Werkzeug wird abgelehnt, ebenso fremde Formate (z. B. `pzt-uebergabe`, die',
    '  Übergabe aus dem Prozesszeitentool, die `uebernimm` liest).',
    '- `pruefe(P)` meldet **Fehler** (falscher Typ, fehlende Pflichtfelder, unbekannte Auswahlwerte, doppelte Kennungen, Verweise ins',
    '  Leere) und **Hinweise** (unbekannte Felder mit Vorschlag bei Tippfehlern, Felder, die bei dieser Herkunft nicht wirken).',
    '  Fachliche Prüfungen (Tarif im Startjahr, Sätze unter 100 %, Ende nach Start …) macht der Kern vor jeder Rechnung.',
    '- Kennungen von direktem und indirektem Personal, Investitionen und Monatspositionen teilen sich einen Namensraum, weil die Verteilung sie',
    '  über die Kennung anspricht. Preisbausteine, Schichtmodelle, Lose, Stände, Risikoparameter und Ereignisse haben je einen eigenen.',
    '- Zahlen je Jahr sind Objekte mit dem Jahr als Schlüssel, z. B. `{ "2028": 4, "2029": 5 }`. „Zahl oder Zahl je Jahr“ erlaubt',
    '  auch einen Wert für alle Jahre. Anteile und Sätze sind Dezimalzahlen (0,06 = 6 %).', '');
  aus.push('## Felder');
  let block = null;
  zeilen.forEach((z) => {
    const oben = z.pfad.split(/[.[]/)[0];
    if (oben !== block) {
      block = oben;
      const kopf = zeilen.find((x) => x.pfad === oben);
      aus.push('', '### `' + oben + '`', '', kopf.text + '.', '', '| Feld | Typ | Pflicht | Verweis | Erklärung |', '|---|---|---|---|---|');
    }
    const text = z.text + (z.nur ? ' (nur bei ' + z.nur + ')' : '');
    aus.push('| `' + z.pfad + '` | ' + z.typ + ' | ' + (z.pflicht ? 'ja' : '') + ' | ' + (z.verweis ? '`' + z.verweis + '`' : '') + ' | ' + text + ' |');
  });
  aus.push('', 'Verweise: `kostenposition` = Kennung aus direktem und indirektem Personal, Investitionen oder Monatspositionen (dazu `implementierung`);',
    '`funktion` = direktes oder indirektes Personal; `lose` wird nur geprüft, wenn die Liste `lose` angelegt ist.', '');
  return aus.join('\n');
}

if (require.main === module) {
  const ziel = path.join(__dirname, '..', 'docs', 'PROJEKTAKTE.md');
  fs.writeFileSync(ziel, doku());
  console.log('geschrieben: docs/PROJEKTAKTE.md (' + S.felder().length + ' Felder)');
}
module.exports = { doku };
