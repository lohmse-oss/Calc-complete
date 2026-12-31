/* Grobkalkulation aus Fläche, Mengen und Richtwerten (U7 b, ENTSCHEIDUNGEN Nr. 40).
 * Das Werkzeug liefert eine Richtwerttabelle mit Quelle und Stand je Wert. Alle Werte sind vorläufig und vom Fachbereich zu bestätigen.
 * Leistungswerte (Minuten je Einheit) sind Summen von Katalogzeiten des PCF-Katalogs über einen Standardablauf je Prozessart; die
 * Häufigkeit je Einheit steht an jedem Schritt (je Einheit, je LKW, je Auftrag, je Nachschub). Die übrigen Werte kommen aus Fall C
 * (anonymisiert), Fall A (Excel-Vorlage V6.1) und dem Prozesszeitentool. Miete und Fläche sind Eingaben: Keine Quelle trägt einen Mietwert.
 * Reine Funktionen ohne Oberfläche; Browser: window.PZKALKGROB (lädt nach window.PZKALK), Node: require.
 *
 *   STAND, STATUS                 Stand und Status der Richtwerttabelle
 *   ANNAHMEN, PROZESSE, WERTE     Richtwerttabelle (Wert, Einheit, Quelle)
 *   minuten(p, a)                 Minuten je Einheit einer Prozessart aus ihren Schritten → { minuten, schritte: [{ ta, name, sekunden, je, faktor }] }
 *   tabelle()                     alle Richtwerte als Zeilen { id, name, wert, einheit, quelle } für die Anzeige
 *   erzeuge(e)                    Projektakte aus den Eingaben → { projekt, hinweise }
 *                                 e: { name, kunde, sop, eop, zielmarge, flaeche, miete, nebenkosten, schichten (1–3), mengen: { Prozess-Kennung: Zahl je Jahr oder { Jahr: Zahl } } }
 *   anteil(P, R)                  Anteil der Kosten aus Richtwerten über die Laufzeit → { anteil, kosten, gesamt, eintraege: [Name] }
 */
(function (root) {
  'use strict';
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  var STAND = '15.12.2026', STATUS = 'vorläufig, vom Fachbereich zu bestätigen';
  var PCF = 'PCF-Katalog (Logistics Process Framework 2.8a, Stand 03.12.2026)';
  var FALL_C = 'Fall C (echter Fall, anonymisiert)';

  // Häufigkeit eines Schritts je Einheit der Prozessart
  var ANNAHMEN = {
    leJeLkw: { name: 'Ladeeinheiten je LKW', wert: 33, einheit: 'LE', quelle: 'Sattelauflieger mit 33 Europaletten' },
    posJeAuftrag: { name: 'Positionen je Kommissionierauftrag', wert: 10, einheit: 'Positionen', quelle: 'Annahme' },
    picksJeNachschub: { name: 'Picks je Nachschub-Ladeeinheit', wert: 20, einheit: 'Picks', quelle: 'Annahme' }
  };
  var JE = { e: null, lkw: 'leJeLkw', auftrag: 'posJeAuftrag', nachschub: 'picksJeNachschub' };
  var JE_TEXT = { e: 'je Einheit', lkw: 'je LKW', auftrag: 'je Auftrag', nachschub: 'je Nachschub' };

  // Standardablauf je Prozessart: [Tätigkeit im PCF-Katalog, Sekunden, Häufigkeit, Bezeichnung]. Regelfälle ohne Alternativen;
  // Sonderfälle (Prüflos, Lademitteltausch, Charge, Gefahrstoff, Container, Bahn) gehören nicht zum Standard.
  var PROZESSE = [
    { id: 'we', name: 'Wareneingang', einheit: 'Ladeeinheit', funktion: 'lager', hinweis: 'eine Wareneingangsposition je Ladeeinheit', schritte: [
      ['TA-IN-03-01', 48, 'lkw', 'Anlieferdaten prüfen'], ['TA-IN-03-08', 58, 'lkw', 'Lieferschein abgleichen'], ['TA-IN-03-11', 38, 'lkw', 'Bestellbezug prüfen'],
      ['TA-IN-03-02', 135, 'lkw', 'Bereitstellungsfläche räumen'], ['TA-IN-03-03', 42, 'lkw', 'Entlademittel bereitstellen'], ['TA-IN-03-18', 55, 'lkw', 'LKW an der Rampe andocken und Tor öffnen'],
      ['TA-IN-03-04', 40, 'lkw', 'Ladungssicherung lösen'], ['TA-IN-03-07', 4, 'lkw', 'Entladung quittieren'], ['TA-IN-03-09', 3, 'lkw', 'Sendung scannen'],
      ['TA-IN-03-10', 15, 'lkw', 'Mengen zählen'], ['TA-IN-03-12', 8, 'lkw', 'Anzahl Ladungsträger erfassen'], ['TA-IN-03-13', 13, 'lkw', 'Mitgeführtes Leergut erfassen'],
      ['TA-IN-03-21', 45, 'lkw', 'Lieferschein abzeichnen'], ['TA-IN-03-05', 14, 'e', 'Ladungsträger entnehmen'],
      ['TA-IN-04-01', 18, 'e', 'Wareneingangsbeleg aufrufen'], ['TA-IN-04-02', 21, 'e', 'Wareneingang im ERP buchen'], ['TA-IN-04-03', 20, 'e', 'WE-Etiketten generieren'],
      ['TA-IN-04-04', 7, 'e', 'Etiketten an Ladungsträger anbringen'], ['TA-IN-04-05', 38, 'e', 'Prüflospflicht im System prüfen'], ['TA-IN-04-08', 53, 'e', 'Sichtprüfung Verpackung vornehmen'],
      ['TA-IN-04-15', 21, 'e', 'Wareneingangsabschluss melden'], ['TA-IN-04-13', 75, 'e', 'Palette auf Einlagerübergabeplatz verfahren'], ['TA-IN-04-14', 3, 'e', 'Übergabescan an Lager durchführen']
    ] },
    { id: 'einlagerung', name: 'Einlagerung', einheit: 'Ladeeinheit', funktion: 'stapler', schritte: [
      ['TA-WH-01-01', 18, 'e', 'Einlagerstrategie im WMS abrufen'], ['TA-WH-01-02', 21, 'e', 'Lagerplatz systemisch reservieren'], ['TA-WH-01-03', 43, 'e', 'Fachhöhen- und Restriktionsprüfung'],
      ['TA-WH-01-04', 14, 'e', 'Ladungsträger mit FFZ aufnehmen'], ['TA-WH-01-05', 45, 'e', 'Transportfahrt zur Lagergasse'], ['TA-WH-01-06', 13, 'e', 'Lagerfach anfahren und Last auf Fachhöhe heben'],
      ['TA-WH-01-07', 11, 'e', 'Ladungsträger im Regalfach absetzen'], ['TA-WH-01-08', 3, 'e', 'Lagerplatzbarcode scannen'], ['TA-WH-01-09', 1, 'e', 'Einlagerung im WMS bestätigen']
    ] },
    { id: 'kommission', name: 'Kommissionierung', einheit: 'Pickposition', funktion: 'lager', hinweis: 'Person zur Ware mit Kommissionierwagen, mit Nachschub', schritte: [
      ['TA-WH-04-05', 10, 'e', 'Entnahmefach anfahren'], ['TA-WH-04-06', 3, 'e', 'Lagerfach scannen'], ['TA-WH-04-07', 10, 'e', 'Artikelmenge aus Fach greifen'],
      ['TA-WH-04-08', 7, 'e', 'Artikelbarcode scannen'], ['TA-WH-04-09', 2, 'e', 'Ware in Sammelbehälter ablegen'], ['TA-WH-04-11', 6, 'e', 'Pickauftrag im WMS schließen'],
      ['TA-WH-04-01', 43, 'auftrag', 'Picklisten nach Priorität bündeln'], ['TA-WH-04-02', 20, 'auftrag', 'Auftrag auf MDE-Terminal zuweisen'],
      ['TA-WH-04-04', 28, 'auftrag', 'Kommissionierroute im WMS erzeugen'], ['TA-WH-04-03', 50, 'auftrag', 'Kommissionierwagen rüsten'],
      ['TA-WH-04-12', 16, 'nachschub', 'Nachschubbedarf am Kommissionierplatz auslösen'], ['TA-WH-04-13', 72, 'nachschub', 'Nachschubeinheit aus dem Reservelager entnehmen'],
      ['TA-WH-04-14', 61, 'nachschub', 'Nachschubeinheit am Kommissionierplatz einstellen'], ['TA-WH-04-15', 3, 'nachschub', 'Nachschub per Scan bestätigen']
    ] },
    { id: 'bereitstellung', name: 'Auftragsbereitstellung', einheit: 'Ladeeinheit', funktion: 'stapler', schritte: [
      ['TA-WH-05-01', 55, 'e', 'Bereitstellbedarf ermitteln'], ['TA-WH-05-02', 36, 'e', 'Fahrauftrag zur Fläche erzeugen'], ['TA-WH-05-03', 48, 'e', 'Dringlichkeit prüfen und freigeben'],
      ['TA-WH-05-04', 14, 'e', 'Kommissionierte Einheiten aufnehmen'], ['TA-WH-05-05', 45, 'e', 'Transport zur Übergabezone'], ['TA-WH-05-06', 16, 'e', 'Waren an Pufferplatz abstellen'],
      ['TA-WH-05-07', 3, 'e', 'Bereitstellplatz scannen'], ['TA-WH-05-11', 7, 'e', 'Zusatzetikett anbringen'], ['TA-WH-05-08', 21, 'e', 'Bereitstellstatus im System setzen'],
      ['TA-WH-05-09', 58, 'e', 'Vollständigkeit der Übergabe prüfen'], ['TA-WH-05-10', 6, 'e', 'Übergabeprotokoll quittieren']
    ] },
    { id: 'verladung', name: 'Verladung', einheit: 'Ladeeinheit', funktion: 'stapler', schritte: [
      ['TA-OB-03-01', 75, 'e', 'Versandeinheit in Spur verfahren'], ['TA-OB-03-05', 75, 'e', 'Paletten per FFZ in LKW einbringen'], ['TA-OB-03-14', 5, 'e', 'Versandetikett und Lieferschein per Scan abgleichen'],
      ['TA-OB-03-31', 55, 'lkw', 'LKW an der Rampe andocken und Tor öffnen'], ['TA-OB-03-21', 83, 'lkw', 'Laderaum vor Beladung prüfen'], ['TA-OB-03-22', 33, 'lkw', 'Ladungssicherungsmittel am Fahrzeug prüfen'],
      ['TA-OB-03-23', 4, 'lkw', 'Laderaumprüfung bestätigen und Beladung freigeben'], ['TA-OB-03-02', 3, 'lkw', 'Spur-Barcode scannen'], ['TA-OB-03-03', 45, 'lkw', 'Verladereihenfolge im Tourenplan abgleichen'],
      ['TA-OB-03-15', 43, 'lkw', 'Packstückanzahl gegen Tourenplan prüfen'], ['TA-OB-03-06', 10, 'lkw', 'Formschluss und Antirutschmatten legen'], ['TA-OB-03-07', 40, 'lkw', 'Zurrgurte spannen und Sicherung prüfen'],
      ['TA-OB-03-08', 38, 'lkw', 'Ladungssicherungsprotokoll erstellen'], ['TA-OB-03-10', 36, 'lkw', 'Warenausgang im ERP buchen'], ['TA-OB-03-13', 21, 'lkw', 'Tor im System freigeben'],
      ['TA-OB-03-09', 1, 'lkw', 'Verladescan im System abschließen'], ['TA-OB-03-11', 45, 'lkw', 'Versandpapiere an den Fahrer übergeben'], ['TA-OB-03-12', 20, 'lkw', 'Überladebrücke einfahren und Tor schließen'],
      ['TA-OB-03-17', 18, 'lkw', 'Abfahrt dokumentieren']
    ] },
    { id: 'verpackung', name: 'Versandverpackung', einheit: 'Packstück', funktion: 'lager', schritte: [
      ['TA-OB-02-01', 7, 'e', 'Pick-Einheiten an Packstation übernehmen'], ['TA-OB-02-02', 3, 'e', 'Packstück-Barcode scannen'], ['TA-OB-02-03', 43, 'e', 'Sendungsvollständigkeit gegen Schein prüfen'],
      ['TA-OB-02-04', 7, 'e', 'Versandkarton oder Palette bestücken'], ['TA-OB-02-05', 50, 'e', 'Kantenschutz und Stretchfolie anbringen'], ['TA-OB-02-06', 20, 'e', 'Umreifung mit Spannband durchführen'],
      ['TA-OB-02-07', 38, 'e', 'Versandpackstück wiegen und vermessen'], ['TA-OB-02-08', 20, 'e', 'Versand- und Routingetikett drucken'], ['TA-OB-02-09', 7, 'e', 'Etikett normgerecht aufbringen'],
      ['TA-OB-02-10', 1, 'e', 'Packstückdaten im WMS abschließen'], ['TA-OB-02-11', 18, 'e', 'Sendungsdaten an den Spediteur übermitteln']
    ] }
  ];

  // Übrige Richtwerte. Fall C: 22,4 Brutto-FTE 2029; Verbräuche ohne Leasing 72.902 € im Jahr 2029.
  var WERTE = {
    feiertage: { name: 'Feiertage an Werktagen je Jahr', wert: 10, einheit: 'Tage', quelle: FALL_C + ': 10 Feiertage an Werktagen 2029–2031 (2028: 9); je Bundesland und Jahr prüfen' },
    verteilzeit: { name: 'Verteilzeit (Anteil an der Anwesenheit)', wert: 0.07, einheit: '%', quelle: 'Prozesszeitentool: Standard-Verteilzeit, Plausibilitätsbereich 6–8 %' },
    leistungsfaktor: { name: 'Leistungsfaktor', wert: 1, einheit: '%', quelle: 'Annahme; der Hochlauf steht in der Anlaufkurve' },
    tarifLager: { name: 'Tarif Lager (Lohngruppe 4)', wert: 17.59, einheit: '€/h', quelle: FALL_C + ': Tarif der Lohngruppe 4 im Startjahr' },
    tarifStapler: { name: 'Tarif Staplerfahrer (Lohngruppe 6)', wert: 19.43, einheit: '€/h', quelle: FALL_C + ': Tarif der Lohngruppe 6 im Startjahr' },
    svAG: { name: 'Sozialversicherung Arbeitgeber', wert: 0.2386, einheit: '%', quelle: 'Fall A und Fall C' },
    praemien: { name: 'Prämien vom Lohn', wert: 0.027, einheit: '%', quelle: 'Fall A und Fall C' },
    lohnnebengemeinkosten: { name: 'Lohnnebengemeinkosten', wert: 0.005, einheit: '%', quelle: 'Fall A und Fall C' },
    steigerung: { name: 'Lohn- und Gehaltssteigerung je Jahr', wert: 0.025, einheit: '%', quelle: 'Fall A und Fall C' },
    overheadJe: { name: 'direkte Brutto-FTE je indirekte FTE', wert: 22.4, einheit: 'FTE', quelle: FALL_C + ': 1 indirekte FTE auf 22,4 Brutto-FTE (2029)' },
    overheadGehalt: { name: 'Jahresgehalt Teamleitung', wert: 65000, einheit: '€', quelle: FALL_C },
    staplerLeasing: { name: 'Leasing je Stapler und Monat', wert: 1500, einheit: '€', quelle: FALL_C + ': größte Leasingposition (Gerät im Fall nicht benannt)' },
    staplerJe: { name: 'Stapler je gleichzeitig eingesetzter Fahrkraft', wert: 1, einheit: 'Stück', quelle: 'Annahme: ein Gerät je Fahrkraft in der Schicht, aufgerundet' },
    sachkosten: { name: 'Verbräuche und Betrieb je Brutto-FTE und Monat', wert: 271, einheit: '€', quelle: FALL_C + ': Verbräuche ohne Leasing 2029 ÷ Brutto-FTE ÷ 12' }
  };
  // Zuschlagszonen und Sätze der Excel-Vorlage V6.1 (wie Fall A): A Montag–Freitag, B Samstag, C Sonntag; 1 Früh (6–14), 2 Spät (14–23), 3 Nacht
  var ZONEN_SATZ = { A1: 0, A2: 0, A3: 0.3, B1: 0.25, B2: 0.25, B3: 0.3, C1: 0.8, C2: 0.8, C3: 0.8 };
  function zonen() {
    return ['A', 'A', 'A', 'A', 'A', 'B', 'C'].map(function (t) {
      var z = []; for (var h = 0; h < 24; h++) z.push(t + (h >= 6 && h < 14 ? '1' : (h >= 14 && h < 23 ? '2' : '3'))); return z;
    });
  }
  // Schichtmodell Montag bis Freitag mit 1–3 Schichten zu 8 Stunden (Früh ab 6, Spät ab 14, Nacht ab 22)
  function belegung(n) {
    var von = 6, bis = 6 + 8 * n;
    return [0, 1, 2, 3, 4, 5, 6].map(function (d) {
      var z = []; for (var h = 0; h < 24; h++) z.push(0);
      if (d > 4) return z;
      for (var t = von; t < bis; t++) { if (t < 24) z[t] = 1; }
      return z;
    }).map(function (z, d, alle) {
      // Nacht über Mitternacht: die Stunden 0–6 gehören zum Folgetag (Dienstag bis Samstag früh)
      if (n === 3 && d >= 1 && d <= 5) for (var h = 0; h < 6; h++) z[h] = 1;
      return z;
    });
  }

  // Drei Schichten: Der Samstagmorgen gehört zur Nachtschicht vom Freitag und ist kein sechster Betriebstag; ohne Korrektur gäbe es 41,7 Wochen
  function schichtmodell(n) {
    var m = { id: 'sm-grob', name: 'MO-FR ' + n, belegung: belegung(n) }; if (n === 3) m.wochenKorrektur = 250 / 5;
    return m;
  }

  var num = function (v) { return typeof v === 'number' && isFinite(v) ? v : 0; };
  var r6 = function (x) { return Math.round(x * 1e6) / 1e6; };

  function minuten(p, a) {
    a = a || {};
    var schritte = p.schritte.map(function (s) {
      var k = JE[s[2]], n = k ? (a[k] !== undefined ? a[k] : ANNAHMEN[k].wert) : 1, f = n > 0 ? 1 / n : 0;
      return { ta: s[0], name: s[3], sekunden: s[1], je: JE_TEXT[s[2]], faktor: f };
    });
    var sek = schritte.reduce(function (x, s) { return x + s.sekunden * s.faktor; }, 0);
    return { minuten: r6(sek / 60), schritte: schritte };
  }

  function tabelle() {
    var z = PROZESSE.map(function (p) { return { id: 'prozess.' + p.id, name: p.name + ' je ' + p.einheit, wert: minuten(p).minuten, einheit: 'min', quelle: PCF + ', ' + p.schritte.length + ' Schritte' + (p.hinweis ? '; ' + p.hinweis : '') }; });
    Object.keys(ANNAHMEN).forEach(function (k) { var a = ANNAHMEN[k]; z.push({ id: 'annahme.' + k, name: a.name, wert: a.wert, einheit: a.einheit, quelle: a.quelle }); });
    Object.keys(WERTE).forEach(function (k) { var w = WERTE[k]; z.push({ id: k, name: w.name, wert: w.wert, einheit: w.einheit, quelle: w.quelle }); });
    z.push({ id: 'schichtzonen', name: 'Schichtzuschläge: Nacht 30 %, Samstag 25 %, Sonntag 80 %', wert: null, einheit: '', quelle: 'Excel-Vorlage V6.1 (wie Fall A)' });
    return z;
  }

  // Menge eines Jahres: Zahl = Jahresmenge, in Teiljahren anteilig; { Jahr: Zahl } = Menge des Jahres
  function mengeJahr(m, j, monate) {
    if (typeof m === 'number') return m * monate / 12;
    if (m && typeof m === 'object') return num(m[j]);
    return 0;
  }
  // Anteile normiert, Summe genau 1 (Rest auf den größten Anteil)
  function anteile(gew) {
    var ks = Object.keys(gew).filter(function (k) { return gew[k] > 0; }), s = ks.reduce(function (x, k) { return x + gew[k]; }, 0), o = {};
    if (!s) return null;
    ks.forEach(function (k) { o[k] = r6(gew[k] / s); });
    var g = ks.reduce(function (a, k) { return o[k] > o[a] ? k : a; }, ks[0]), sum = ks.reduce(function (x, k) { return x + o[k]; }, 0);
    o[g] = r6(o[g] + 1 - sum);
    return o;
  }

  function erzeuge(e) {
    e = e || {};
    var hin = [], j0 = new Date().getFullYear() + 1;
    var sop = /^\d{4}-\d{2}-\d{2}$/.test(e.sop || '') ? e.sop : j0 + '-01-01', eop = /^\d{4}-\d{2}-\d{2}$/.test(e.eop || '') && e.eop >= sop ? e.eop : (+sop.slice(0, 4) + 2) + '-12-31';
    var n = [1, 2, 3].indexOf(e.schichten) >= 0 ? e.schichten : 1, W = function (k) { return WERTE[k].wert; };
    var P = {
      kopf: { name: e.name || 'Grobkalkulation', kunde: e.kunde || undefined },
      zeitraum: { sop: sop, eop: eop },
      kalender: { feiertage: WERTE.feiertage.wert, urlaub: 30, krankheit: 15, freistellung: 0, stundenTag: 8, azSchicht: 8, kundenAT: 250, inflation: 0.02 },
      saetze: { standard: {} },
      anlauf: { leistungsgrad: K.ANLAUF_VORGABE.leistungsgrad, monate: K.ANLAUF_VORGABE.monate },
      lohn: { tarif: { 4: {}, 6: {} }, steigerungStandard: W('steigerung'), steigerungOverhead: W('steigerung'), praemien: W('praemien'), svAG: W('svAG'), lohnnebengemeinkosten: W('lohnnebengemeinkosten') },
      schichtzonen: { zonen: zonen(), zuschlaege: JSON.parse(JSON.stringify(ZONEN_SATZ)) },
      schichtmodelle: [schichtmodell(n)],
      grob: { stand: STAND, schichten: n, feiertage: WERTE.feiertage.wert },
      preise: [], personal: [], overhead: [], capex: [], positionen: [], verteilung: {}
    };
    if (!P.kopf.kunde) delete P.kopf.kunde;
    if (typeof e.zielmarge === 'number' && e.zielmarge >= 0 && e.zielmarge < 1) P.zielmarge = e.zielmarge;
    var y0 = sop.slice(0, 4); P.lohn.tarif[4][y0] = W('tarifLager'); P.lohn.tarif[6][y0] = W('tarifStapler');
    // erster Durchlauf: Kalender, Schichtmodell und Monate je Jahr
    var F = [{ id: 'p-lager', name: 'Lager', lg: 4, funktion: 'lager' }, { id: 'p-stapler', name: 'Staplerfahrer', lg: 6, funktion: 'stapler' }];
    P.personal = F.map(function (f) { return { id: f.id, name: f.name, lg: f.lg, schichtmodell: 'sm-grob', fteNetto: 1, richtwert: 'funktion.' + f.funktion }; });
    var R0 = K.rechne(P), js = R0.jahre, mon = R0.monate, prod = {}, ls = R0.schicht && R0.schicht['sm-grob'] ? R0.schicht['sm-grob'].leistungsstunden : 0;
    js.forEach(function (j) { prod[j] = R0.kalender[j].prodStunden; });
    if (!ls) hin.push('Schichtmodell ohne Leistungsstunden');
    // Stunden je Prozess und Jahr: Grundzeit ÷ ((1 − Verteilzeit) × Leistungsfaktor), wie im Prozesszeitentool
    var teiler = (1 - W('verteilzeit')) * W('leistungsfaktor'), mengen = e.mengen || {}, H = {}, aktiv = [];
    PROZESSE.forEach(function (p) {
      var m = mengen[p.id], mi = minuten(p).minuten, h = {}, summe = 0;
      js.forEach(function (j) { var q = Math.max(0, mengeJahr(m, j, mon[j])); h[j] = q * mi / 60 / teiler; summe += h[j]; });
      if (!summe) return;
      aktiv.push(p); H[p.id] = h;
      P.preise.push({ id: 'pb-' + p.id, name: p.name + ' je ' + p.einheit, mengen: js.reduce(function (o, j) { o[j] = Math.round(mengeJahr(m, j, mon[j])); return o; }, {}) });
    });
    if (!aktiv.length) hin.push('Keine Mengen: Ohne Mengen entsteht kein Preisbaustein und kein Personal');
    // Personal: FTE netto je Jahr = Stunden × 12 ÷ (Leistungsstunden des Schichtmodells × Monate); brutto rechnet der Kern
    var brutto = {}, netto = {};
    js.forEach(function (j) { brutto[j] = 0; });
    P.personal = [];
    F.forEach(function (f) {
      var ps = aktiv.filter(function (p) { return p.funktion === f.funktion; }); if (!ps.length) return;
      var fte = {}, gew = {}; netto[f.funktion] = {};
      js.forEach(function (j) {
        var h = ps.reduce(function (x, p) { return x + H[p.id][j]; }, 0);
        fte[j] = ls && mon[j] ? r6(h * 12 / (ls * mon[j])) : 0; netto[f.funktion][j] = fte[j];
        brutto[j] += prod[j] && mon[j] ? h * 12 / (prod[j] * mon[j]) : 0;
      });
      ps.forEach(function (p) { gew['pb-' + p.id] = js.reduce(function (x, j) { return x + H[p.id][j]; }, 0); });
      P.personal.push({ id: f.id, name: f.name, lg: f.lg, schichtmodell: 'sm-grob', fteNetto: fte, richtwert: 'funktion.' + f.funktion });
      P.verteilung[f.id] = { fix: 0, anteile: anteile(gew) };
    });
    var alle = {}; aktiv.forEach(function (p) { alle['pb-' + p.id] = js.reduce(function (x, j) { return x + H[p.id][j]; }, 0); });
    var umlage = anteile(alle);
    var fest = function (id) { if (umlage) P.verteilung[id] = { fix: 1, anteile: umlage }; };
    // Overhead nach dem Verhältnis aus Fall C
    if (aktiv.length) {
      P.overhead.push({ id: 'oh-grob', name: 'Teamleitung', jahresgehalt: W('overheadGehalt'), fte: js.reduce(function (o, j) { o[j] = r6(brutto[j] / W('overheadJe')); return o; }, {}), richtwert: 'overheadJe' });
      fest('oh-grob');
    }
    // Stapler: ein Gerät je gleichzeitig eingesetzter Fahrkraft (FTE netto je Schicht, aufgerundet)
    if (netto.stapler) {
      var geraete = js.reduce(function (o, j) { o[j] = Math.ceil(netto.stapler[j] / n * W('staplerJe') - 1e-9); return o; }, {});
      P.positionen.push({ id: 'op-stapler', block: 'opex', art: 'leasing', name: 'Leasing Stapler', preisMonat: W('staplerLeasing'), menge: geraete, inflation: false, richtwert: 'staplerLeasing' });
      var gs = {}; aktiv.forEach(function (p) { if (p.funktion === 'stapler') gs['pb-' + p.id] = alle['pb-' + p.id]; });
      P.verteilung['op-stapler'] = { fix: 1, anteile: anteile(gs) };
    }
    if (aktiv.length) {
      P.positionen.push({ id: 'op-sachkosten', block: 'opex', art: 'verbrauch', name: 'Verbräuche und Betrieb', preisMonat: W('sachkosten'), menge: js.reduce(function (o, j) { o[j] = Math.round(brutto[j] * 10) / 10; return o; }, {}), inflation: true, richtwert: 'sachkosten' });
      fest('op-sachkosten');
    }
    // Fläche und Miete sind Eingaben, keine Richtwerte
    var fl = num(e.flaeche), mi = num(e.miete), nk = num(e.nebenkosten);
    if (fl > 0) {
      P.grob.flaeche = fl;
      if (mi > 0) { P.grob.miete = mi; P.positionen.push({ id: 'mi-halle', block: 'miete', name: 'Halle', preisMonat: mi, menge: fl, inflation: true }); fest('mi-halle'); }
      else hin.push('Miete fehlt: Fläche ohne Mietkosten angelegt');
      if (nk > 0) { P.grob.nebenkosten = nk; P.positionen.push({ id: 'mi-nebenkosten', block: 'miete', name: 'Nebenkosten Halle', preisMonat: nk, menge: fl, inflation: true }); fest('mi-nebenkosten'); }
    } else hin.push('Keine Fläche: ohne Miete angelegt');
    return { projekt: P, hinweise: hin };
  }

  // Anteil der Kosten aus Richtwerten über die Laufzeit (Vermerk in Summary und Angebotsunterlage)
  function anteil(P, R) {
    if (!P || !R || R.gesperrt) return null;
    var rw = {}, namen = [];
    ['personal', 'overhead', 'positionen', 'capex'].forEach(function (l) { (P[l] || []).forEach(function (x) { if (x && x.richtwert) { rw[x.id] = true; namen.push(x.name || x.id); } }); });
    var kosten = 0, gesamt = 0;
    ['personal', 'overhead', 'positionen', 'capex'].forEach(function (l) {
      (R[l] || []).forEach(function (x) { var s = R.jahre.reduce(function (a, j) { return a + num(x.kosten && x.kosten[j]); }, 0); gesamt += s; if (rw[x.id]) kosten += s; });
    });
    return { anteil: gesamt > 0 ? kosten / gesamt : 0, kosten: kosten, gesamt: gesamt, eintraege: namen };
  }

  var API = { STAND: STAND, STATUS: STATUS, PCF: PCF, ANNAHMEN: ANNAHMEN, PROZESSE: PROZESSE, WERTE: WERTE, ZONEN_SATZ: ZONEN_SATZ, minuten: minuten, tabelle: tabelle, erzeuge: erzeuge, anteil: anteil };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKGROB = API;
})(typeof window !== 'undefined' ? window : this);
