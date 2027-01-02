/* Schema der Projektakte (KONZEPT-RECHENKERN.md Abschnitt 3), Muster: src/schema.js im Prozessplaner.
 * Reine Funktionen ohne Oberfläche; Browser: window.PZKALKSCHEMA (lädt nach window.PZKALK), Node: require.
 *
 *   SCHEMA                 Beschreibung aller Felder: Typ, Pflicht, Wertebereich, Auswahlwerte, Verweise, Erklärung
 *   pruefe(P)              → { ok, fehler, hinweise }: Typen, Pflichtfelder, Auswahlwerte, eindeutige Kennungen (auch über
 *                          Listen hinweg), Verweise zwischen Listen, unbekannte Felder (Hinweis mit Vorschlag bei Tippfehlern).
 *                          Verändert nichts. Fachliche Prüfungen (Tarif im Startjahr, Sätze unter 100 % …) macht der Kern
 *                          mit pruefe(P) vor jeder Rechnung; beide zusammen ergeben die volle Prüfung beim Laden.
 *   datei(P, meta)         Dateihülle zum Speichern: { format: 'calc-projekt', formatVersion, werkzeug, gespeichert, titel, projekt }
 *   lies(x)                Datei (Text oder Objekt) lesen: Hülle erkennen, ältere Versionen heben, prüfen
 *                          → { projekt, version, migriert, meta, fehler, hinweise }
 *   felder()               flache Liste aller Felder für Doku und Oberfläche (docs/PROJEKTAKTE.md entsteht daraus)
 *   feldAn(pfad)           Beschreibung des Felds an einem konkreten Pfad (Wertebereich für die Prüfung einer Eingabe)
 *
 * Kennungen: Personal, Overhead, Investitionen und Monatspositionen teilen sich einen Namensraum (Kostenpositionen), weil die
 * Verteilung sie über die Kennung anspricht. Preisbausteine, Schichtmodelle, Lose, Stände, Risikoparameter und Ereignisse haben
 * je einen eigenen.
 */
(function (root) {
  'use strict';
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  var FORMAT = 'calc-projekt', VERSION = 1, WERKZEUG = 'calc-complete';
  var UMLAGEN = ['jahr1', 'laufzeit'], TEAMS = ['standort', 'anlauf'];
  // Kennungen werden zu Schlüsseln (Verteilung, Pfade der Oberfläche): Namen des Objektprototyps sind tabu
  var VERBOTEN = /^(__proto__|constructor|prototype)$/;

  // ───────────── Beschreibung ─────────────
  function feld(typ, text, o) { var d = { typ: typ, text: text }; Object.keys(o || {}).forEach(function (k) { d[k] = o[k]; }); return d; }
  function objekt(text, felder, o) { return feld('objekt', text, mit({ felder: felder }, o)); }
  function liste(text, eintrag, o) { return feld('liste', text, mit({ eintrag: eintrag }, o)); }
  function je(text, schluessel, wert, o) { return feld('je', text, mit({ schluessel: schluessel, wert: wert }, o)); }
  function mit(a, b) { Object.keys(b || {}).forEach(function (k) { a[k] = b[k]; }); return a; }
  var Z = function (text, o) { return feld('zahl', text, o); };
  var ANTEIL = function (text, o) { return feld('zahl', text, mit({ min: 0, max: 1 }, o)); };
  var SATZ = function (text, o) { return feld('zahl', text, mit({ min: 0 }, o)); };
  var T = function (text, o) { return feld('text', text, o); };
  var JW = function (text, o) { return feld('zahlJahre', text, o); };
  var LOS = function () { return T('Los oder Bereich (Kennung aus `lose`)', { verweis: 'lose' }); };
  var NUR_FREMD = { feld: 'herkunft', werte: ['fremd'], stufe: 'hinweis' }, NUR_EIGEN = { feld: 'herkunft', werte: ['eigen', undefined], stufe: 'hinweis' };

  // Sätze (Nr. 26): jeder Satz eine Zahl oder je Jahr; ein Jahr ohne Wert gilt wie die nächste Stufe (Position → Block → Standard)
  var SATZFELDER = {};
  ['gewinn', 'risiko', 'hv', 'bu', 'nl', 'verhandlung'].forEach(function (f) {
    SATZFELDER[f] = JW({ gewinn: 'Gewinn', risiko: 'Risiko', hv: 'Umlage Hauptverwaltung', bu: 'Umlage Business Unit', nl: 'Umlage Niederlassung', verhandlung: 'Verhandlungsaufschlag' }[f] + ', Anteil im Hundert, eine Zahl oder je Jahr', { min: 0 });
  });
  var HANDLING = JW('Handling: Aufschlag auf die Kosten (Preis = Kosten × (1 + Satz)); Umlagen bleiben, Risiko und Verhandlung 0, Gewinn ist der Rest', { min: 0 });
  var ISTKOSTEN = feld('bool', 'Abrechnung nach Ist-Kosten (Nr. 102), nur mit Handling: Der Kunde erstattet die tatsächlichen Kosten; in der Risikobewertung folgt der Preis dann den Kosten');
  var SATZ_POSITION = function () {
    var f = mit({}, SATZFELDER); f.handling = HANDLING; f.istkosten = ISTKOSTEN; f.begruendung = T('Begründung der Abweichung vom Kostenblock');
    return objekt('Zuschlagssätze dieser Kostenposition; ein fehlender Satz gilt wie der Kostenblock (Nr. 26)', f);
  };

  // Übernahme aus Prozesszeitentool und Lagerplaner (src/uebernahme.js): Stand der letzten Lieferung und Übersteuerungen
  var ABGLEICH = function () {
    return objekt('Abgleich mit dem Werkzeug: Werte der führenden Felder bei der letzten Übernahme', {
      werte: je('gelieferte Werte; weicht die Kalkulation ab, ist der Wert übersteuert', { art: 'text', name: 'Feld' }, JW('Wert, eine Zahl oder je Jahr'))
    });
  };
  var UEBERSTEUERT = function () { return je('Begründung je übersteuertem Feld', { art: 'text', name: 'Feld' }, T('Begründung')); };
  var QUELLSTAND = function (w, extra) {
    return objekt('Letzte Übernahme aus dem ' + w, mit({ uebernommen: T('Zeitpunkt der Übernahme'), datei: T('Dateiname'), erstellt: T('Zeitpunkt, zu dem das Werkzeug die Datei erstellt hat'), preisstand: T('Preisstand der Stückliste'),
      freigabe: objekt('Freigabe in der Projektmappe, aus der die Übernahme stammt', { zeit: T('Zeitpunkt der Freigabe'), von: T('Kürzel der Person, die freigegeben hat') }) }, extra || {}));
  };
  // Nutzungsszenario des Lagerplaners (ENTSCHEIDUNGEN Nr. 44): nur vermerkt und angezeigt, der Kern rechnet nicht damit
  var NUTZUNG = objekt('Nutzungsszenario der Lagerplanung', { id: T('Kennung des Szenarios (warehouse, crossdock, production, spares, ecom, sorting)'), name: T('Bezeichnung'),
    abweichungen: liste('Eingaben, die von den Prämissen des Szenarios abweichen', T('Abweichung')) });

  // Palettenplätze und Bestand des Lagerplaners: Basis des Preisbausteins Lagerung (belegter Palettenplatz × Monat, Nr. 89)
  var LAGERBASIS = objekt('Lagerbasis der Lagerplanung', { stellplaetze: feld('zahl', 'Palettenplätze (Kapazität)', { min: 0 }), bestand: feld('zahl', 'Bestand in Paletten, für den das Lager ausgelegt ist (Höchstbestand)', { min: 0 }), bestandMittel: feld('zahl', 'Mittelbestand in Paletten; fehlt, wenn der Lagerplaner keinen Spitzenfaktor nennt', { min: 0 }) });
  // Machbarkeit und Hinweise der Übergabe: nur vermerkt und angezeigt (Prüfungen, Übernahme & Abgleich)
  var PLATZBEDARF = function (t) { return objekt(t, { benoetigt: feld('zahl', 'benötigte Plätze'), vorhanden: feld('zahl', 'vorhandene Plätze'), fehlend: feld('zahl', 'fehlende Plätze') }); };
  var LAGERSTAND = { machbarkeit: objekt('Ergebnis der Machbarkeitsprüfung im Lagerplaner', { machbar: feld('bool', 'Planung im Modell machbar'),
    gruende: liste('harte Konflikte', T('Grund')), plaetze: objekt('Plätze je Lagerart', { regal: PLATZBEDARF('Regal'), block: PLATZBEDARF('Block') }) }),
    hinweise: liste('Hinweise des Lagerplaners aus der Übergabe', T('Hinweis')),
    fehlt: objekt('Angaben, die im Lagerplaner fehlen (nicht 0)', { investitionen: feld('bool', 'Investitionen fehlen, weil es kein machbares Layout gibt'), ffz: liste('Flurförderzeuge ohne eingetragene Anzahl', T('Gerät')) }) };
  // Bewusst nicht übernommene Positionen und Stände (Nr. 107): Der Leitstand zeigt den Grund und rechnet sie aus dem Vergleich heraus
  var AUSGELASSEN = liste('Positionen des Lagerplaners, die bewusst nicht übernommen sind', objekt('Position', { lp: T('Kennung im Lagerplaner'), name: T('Bezeichnung'), art: feld('wahl', 'Art der Position', { werte: ['flaeche', 'investition', 'fahrzeug'] }),
    m2: Z('Fläche in m²', { min: 0 }), wert: Z('Investition in €', { min: 0 }), typ: T('Fahrzeugtyp'), anzahl: Z('Anzahl', { min: 0 }), grund: T('Grund, z. B. vom Kunden gestellt') }));
  var SATZBLOCK = mit({}, SATZFELDER); SATZBLOCK.handling = HANDLING; SATZBLOCK.istkosten = ISTKOSTEN; SATZBLOCK.begruendung = T('Begründung der Abweichung vom Standard (Satzmatrix)');

  var SCHEMA = objekt('Projektakte der Kalkulation', {
    kopf: objekt('Kopfdaten des Angebots (Anzeige, Dateiname, Summary)', {
      name: T('Bezeichnung des Projekts'), kunde: T('Kunde'), standort: T('Standort'), nummer: T('Angebots- oder Projektnummer'),
      bearbeiter: T('Bearbeiter der Kalkulation'), kennung: T('Projektkennung des Leitstands, bleibt bei Umbenennung gleich'),
      preiseBis: feld('datum', 'Die angebotenen Preise gelten bis zu diesem Tag (Nr. 106); steht in der Preisanlage'),
      frei: feld('bool', 'Projektkopf vom Leitstand gelöst: Projekt, Kunde, Standort und Nummer pflegt die Kalkulation')
    }),
    quellen: objekt('Stand der Übernahmen aus den Planungswerkzeugen', { verzicht: liste('Stände, die bewusst nicht übernommen sind (Nr. 107); je Werkzeug und Standort der letzte', objekt('Stand', { quelle: feld('wahl', 'Werkzeug', { werte: ['leitstand', 'prozesszeitentool', 'lagerplaner'] }),
      zeit: T('Zeitpunkt der Freigabe, ohne Freigabe der Erstellung'), standort: T('Kennung des Standorts (Lagerplaner)'), grund: T('Grund') })), leitstand: QUELLSTAND('Leitstand', { kopf: objekt('Projektkopf laut Vorgaben des Leitstands', { name: T('Projekt'), kunde: T('Kunde'), standort: T('Standort'), nummer: T('Nummer') }), laufzeit: objekt('Laufzeit laut Vorgaben des Leitstands, zum Vergleich mit der Laufzeit der Kalkulation', { sop: T('Start (SOP)'), eop: T('Ende (EOP)') }) }), prozesszeitentool: QUELLSTAND('Prozesszeitentool', { mengenVariante: T('Variante des Mengengerüsts im Prozesszeitentool, aus der die Übergabe stammt'),
      zuordnung: liste('Zuordnung der Preisbausteine bei der letzten Übernahme, soweit die Kennungen abweichen', objekt('Zuordnung', { pzt: T('Kennung im Prozesszeitentool'), preis: T('Kennung in der Kalkulation') })),
      pause: objekt('Pausenregelung der Planung im Prozesszeitentool (Übergabe ohne Tarif)', { regel: feld('wahl', 'gemeinsam: alle pausieren zugleich, die Arbeit ruht; versetzt: die Pause wird abgelöst', { werte: ['gemeinsam', 'versetzt'] }),
        minutenJeSchicht: Z('Pause je Schicht in Minuten', { min: 0 }), schichtzeit: Z('Arbeitszeit je Schicht ohne Pause in Stunden', { min: 0 }) }),
      betrieb: objekt('Land und Region der Feiertage in der Planung, Vorschlag für den Kalender (Nr. 68)', { land: T('Land (Kürzel)'), region: T('Region bzw. Bundesland (Kürzel)') }),
      zeitstruktur: objekt('Zeitstruktur der letzten Übernahme (Nr. 122): Daraus rechnet der Schichtzuschlag neu, wenn sich das Zuschlagswerk ändert', { betrieb: feld('roh', 'Betriebszeiten aus dem Prozesszeitentool', { art: 'objekt' }),
        einsatz: feld('roh', 'Personenstunden je Funktion, Jahr und Schicht', { art: 'objekt' }), werk: T('Zuschlagswerk, mit dem zuletzt gerechnet wurde') }) }), lagerplaner: QUELLSTAND('Lagerplaner', { nutzung: NUTZUNG, lager: LAGERBASIS, machbarkeit: LAGERSTAND.machbarkeit, hinweise: LAGERSTAND.hinweise, fehlt: LAGERSTAND.fehlt, ausgelassen: AUSGELASSEN,
      standorte: je('Übernahmen je Standort (je Standort eine Planungsdatei); lager ist dann die Summe über die Standorte', { art: 'text', name: 'Standort' },
        QUELLSTAND('Lagerplaner für einen Standort', { name: T('Name des Standorts'), nutzung: NUTZUNG, lager: LAGERBASIS, machbarkeit: LAGERSTAND.machbarkeit, hinweise: LAGERSTAND.hinweise, fehlt: LAGERSTAND.fehlt, ausgelassen: AUSGELASSEN })) }) }),
    zeitraum: objekt('Laufzeit des Angebots', {
      sop: feld('datum', 'Start der Produktion (Start of Production)', { pflicht: true }),
      eop: feld('datum', 'Ende der Laufzeit (End of Production)', { pflicht: true }),
      vergabe: feld('datum', 'geplante Vergabe, nur Information'),
      optionBis: feld('datum', 'Ende des Optionszeitraums über EOP: getrennt bewertet, nicht im Laufzeitumsatz (Nr. 27)')
    }, { pflicht: true }),
    kalender: objekt('Kalender und Inflation', {
      land: T('Land (Kürzel, z. B. DE, AT, FR) für Feiertage und die Hilfsrechnung Schichtplan'), region: T('Region bzw. Bundesland (Kürzel, z. B. NW) für die Feiertage'),
      feiertage: JW('Feiertage auf Werktagen, ein Wert oder je Jahr (aus Land/Bundesland)'),
      urlaub: SATZ('Urlaubstage je Jahr'), freistellung: SATZ('Freistellungstage je Jahr'), krankheit: SATZ('Krankheitstage je Jahr'),
      stundenTag: SATZ('Arbeitsstunden je Tag', { groesser: 0 }), kundenAT: SATZ('Arbeitstage des Kunden je Jahr: Mittel aus dem Prozesszeitentool, sonst von Hand', { groesser: 0 }),
      azSchicht: SATZ('Arbeitszeit je Schicht in Stunden', { groesser: 0 }), inflation: JW('Inflation, ein Satz oder je Jahr'),
      overhead: objekt('eigene Abwesenheiten des indirekten Personals (FTE_OH); ohne Angabe wie beim direkten Personal', {
        urlaub: SATZ('Urlaubstage'), freistellung: SATZ('Freistellungstage'), krankheit: SATZ('Krankheitstage'), stundenTag: SATZ('Stunden je Tag', { groesser: 0 })
      }),
      abgleich: ABGLEICH(), uebersteuert: UEBERSTEUERT()
    }),
    saetze: je('Zuschlagssätze: `standard` und je Kostenblock; ein fehlender Satz gilt wie der Standard',
      { werte: ['standard'].concat(K.BLOECKE) }, objekt('Sätze eines Kostenblocks', SATZBLOCK)),
    zielmarge: SATZ('Ziel-EBITA-Marge (EBITA vor kalkulatorischen Zinsen und nach Risikozuschlag, vom Umsatz) der Gesellschaft für die Freigabe; verglichen wird mit Ziel-EBITA-Marge + Risikoanteil am Umsatz (Nr. 6)'),
    gpMindest: SATZ('Mindest-GP-Marge im Walkaway (Preis ohne Verhandlungsaufschlag) (GP = EBITA + HV + BU, vom Umsatz) der Gesellschaft; darunter Freigabe der Geschäftsführung (Nr. 11)'),
    abruf: objekt('Abrufstunden (Nr. 24)', {
      gemeinkosten: ANTEIL('Gemeinkostenzuschlag auf den Stundensatz; ohne Angabe indirekte ÷ direkte Personalkosten (Vollkosten)'),
      begruendung: T('Begründung, wenn der Satz unter dem kalkulierten liegt'),
      ueberstunden: SATZ('Überstundenzuschlag der Regiesätze je Rolle, ohne Angabe 25 % (Nr. 109)'),
      ffzAuslastung: ANTEIL('Auslastung der Geräte für den Regiesatz: geplante Belastung (Einsatzstunden ÷ verfügbare Stunden), nicht die technische Verfügbarkeit; ohne Angabe 40 % (V6.1 OPEX AI5)'),
      ffzBetriebskosten: SATZ('Betriebskostenzuschlag auf den Regiesatz, ohne Angabe 20 % (V6.1 OPEX AJ5)'),
      ffzSchichten: SATZ('Schichten je Tag für den Regiesatz, ohne Angabe 1 (V6.1 COCKPIT D22)')
    }),
    nachkommastellen: Z('Nachkommastellen der Preise (0–4); ohne Angabe automatisch: unter 10 € vier, sonst zwei', { min: 0, max: 4 }),
    risikoschwelle: ANTEIL('höchste Wahrscheinlichkeit, die Ziel-EBITA-Marge zu verfehlen (Monte-Carlo); ein Urteil gibt es nur mit Spannen aus der Nachkalkulation'),
    lohn: objekt('Lohnkette des direkten Personals', {
      tarif: je('Stundenlohn je Lohngruppe', { art: 'text', name: 'Lohngruppe' }, JW('Tarif, ein Wert oder je Jahr', { min: 0 })),
      steigerung: je('Lohnsteigerung je Lohngruppe', { art: 'text', name: 'Lohngruppe' }, JW('Steigerung, ein Satz oder je Jahr')),
      steigerungStandard: SATZ('Lohnsteigerung, wenn für die Lohngruppe keine angegeben ist'),
      steigerungOverhead: SATZ('Gehaltssteigerung des indirekten Personals'),
      praemien: SATZ('Prämien vom Lohn'), svAG: SATZ('Sozialversicherung Arbeitgeber'), lohnnebengemeinkosten: SATZ('Lohnnebengemeinkosten'),
      uvAG: SATZ('davon Unfallversicherung: zählt auch auf steuerfreie Zuschläge'),
      beitraege: objekt('Beitragsregelwerk der Sozialversicherung für Land und Gesellschaft (Nr. 85); ersetzt svAG und uvAG. Ohne Bestandteile gilt svAG als Grobannahme', {
        land: T('Land'), gesellschaft: T('Gesellschaft'), quelle: T('Quelle'), stand: feld('datum', 'Stand der Quelle'), gueltigAb: feld('datum', 'gültig ab'), gueltigBis: feld('datum', 'gültig bis'),
        bestandteile: liste('Bestandteile des Arbeitgeberbeitrags', objekt('Bestandteil', { name: T('Bezeichnung, z. B. Rentenversicherung'), satz: SATZ('Beitragssatz des Arbeitgebers'),
          grenzeJahr: JW('Beitragsbemessungsgrenze je Jahr in €; wirkt auf Jahresgehälter des indirekten Personals', { min: 0 }), aufSteuerfrei: feld('bool', 'auch auf steuerfreie Zuschläge (Unfallversicherung)') }))
      }),
      abwesenheitBasis: feld('wahl', 'Basis der bezahlten Abwesenheit: ohne Angabe Grundlohn, Schichtzuschlag und Prämien (Lohnausfallprinzip); grundlohn wie V6.1', { werte: ['voll', 'grundlohn'] }),
      pause: feld('wahl', 'Bezahlung der Pause für Funktionen, deren Bedarf aus den Personenstunden des Prozesszeitentools rechnet (Nr. 58): ohne Angabe unbezahlt; bezahlt: die Pausenstunden zählen zur bezahlten Zeit, mit Schichtzuschlag; bezahltOhneZuschlag: ebenso, der Schichtzuschlag gilt nur für die Arbeitsstunden', { werte: ['unbezahlt', 'bezahlt', 'bezahltOhneZuschlag'] })
    }),
    zuschlagswerk: objekt('Zuschlagswerk für die Hilfsrechnung Schichtplan (Aufbau wie im Prozesszeitentool); ohne Angabe rechnet die Hilfsrechnung keinen Schichtzuschlag', {
      id: T('Kennung'), name: T('Bezeichnung, z. B. Tarifvertrag'), land: T('Land des Tarifwerks (Kürzel); der steuerfreie Teil nach § 3b EStG nur für DE'),
      nachtVon: Z('Beginn der Nachtzeit in Stunden', { min: 0, max: 24 }), nachtBis: Z('Ende der Nachtzeit in Stunden (über Mitternacht möglich)', { min: 0, max: 24 }),
      saetze: objekt('Zuschlagssätze vom Grundlohn', { nacht: SATZ('Nacht'), samstag: SATZ('Samstag'), sonntag: SATZ('Sonntag'), feiertag: SATZ('Feiertag') }),
      sonder: liste('Sondertage mit eigenem Satz (z. B. Weihnachten)', objekt('Sondertag', { name: T('Bezeichnung'), f: liste('Monat und Tag, z. B. [12, 25]', Z('Monat bzw. Tag', { min: 1, max: 31 })), satz: SATZ('Satz') })),
      kumulieren: feld('wahl', 'Nacht und Tagesart: höchster Satz oder Summe', { werte: ['hoechster', 'summe'] }),
      quelle: T('Quelle und Stand der Sätze')
    }),
    schichtzonen: objekt('Zuschlagszonen der Schichtzuschläge', {
      zonen: feld('matrix', 'Zone je Wochentag (Montag bis Sonntag) und Stunde', { zeilen: 7, spalten: 24, wert: 'text' }),
      zuschlaege: je('Zuschlagssatz je Zone', { art: 'text', name: 'Zone' }, SATZ('Zuschlag')),
      steuerfrei: je('steuerfreier Satz je Zone (§ 3b EStG); ohne Angabe je Stunde der kleinere Wert aus Zuschlag und Höchstsatz', { art: 'text', name: 'Zone' }, SATZ('steuerfreier Satz'))
    }),
    schichtmodelle: liste('Schichtmodelle (Betriebsregime)', objekt('Schichtmodell', {
      id: T('Kennung', { pflicht: true }), name: T('Bezeichnung, z. B. MO-FR 2'),
      belegung: feld('matrix', 'Besetzte Stunden je Wochentag (Montag bis Sonntag) und Stunde', { zeilen: 7, spalten: 24, wert: 'zahl', pflicht: true }),
      wochenKorrektur: SATZ('Arbeitswochen je Jahr von Hand (sonst Kunden-Arbeitstage ÷ Betriebstage)')
    }), { raum: 'schichtmodelle' }),
    personal: liste('Direktes Personal: Eigenpersonal mit Lohnkette oder Fremdpersonal mit Stundensatz des Dienstleisters', objekt('Funktion', {
      id: T('Kennung (Namensraum der Kostenpositionen)', { pflicht: true }), name: T('Bezeichnung der Funktion'),
      herkunft: feld('wahl', 'Eigen- oder Fremdpersonal, ohne Angabe eigen', { werte: K.HERKUNFT }),
      lg: feld('textZahl', 'Lohngruppe (Schlüssel in `lohn.tarif`)', { nur: NUR_EIGEN }),
      zulage: SATZ('Zulage je Stunde in €/h', { nur: NUR_EIGEN }),
      schichtmodell: T('Schichtmodell (Kennung)', { verweis: 'schichtmodelle' }),
      bedarf: feld('wahl', 'Bedarf (ENTSCHEIDUNGEN Abschnitt N): `pzt` Übernahme aus dem Prozesszeitentool, `brutto` Brutto-FTE von Hand, `netto` FTE netto je Tag mit Bruttofaktor, `stunden` Einsatzstunden je Jahr; ohne Angabe aus den vorhandenen Werten', { werte: K.BEDARF, nur: NUR_EIGEN }),
      fteNetto: JW('FTE netto je Tag (Bedarf netto; bei Brutto-FTE von Hand zur Gegenprobe)', { min: 0 }),
      fteBrutto: JW('Brutto-FTE je Jahr (Übernahme aus der Abdeckungsrechnung oder von Hand)', { min: 0 }),
      arbeitszeit: je('Arbeitszeit und Ausfall je Kopf aus dem Prozesszeitentool je Jahr (Übernahme, Abschnitt N): produktive Stunden und bezahlte Abwesenheit der Funktion', { art: 'jahr', name: 'Jahr' }, objekt('Arbeitszeit je Kopf', {
        soll: Z('Sollstunden je Kopf im ganzen Jahr', { min: 0 }), anwesenheit: Z('Anwesenheit je Kopf im ganzen Jahr (produktive Stunden)', { min: 0 }),
        stundenTag: Z('Stunden je Arbeitstag', { min: 0 }), werktage: Z('Werktage im Jahr', { min: 0 }), tageWoche: Z('Arbeitstage je Woche', { min: 0 }),
        urlaub: Z('Urlaubstage', { min: 0 }), krank: Z('Krankheitstage', { min: 0 }), schulung: Z('Schulungstage', { min: 0 }), freistellung: Z('Freistellungstage', { min: 0 }),
        feiertage: Z('Feiertage auf Werktagen', { min: 0 }), pauschal: Z('pauschale Ausfallquote vom Soll', { min: 0 }),
        sollZeitraum: Z('Sollstunden je Kopf zwischen SOP und EOP', { min: 0 }), anwesenheitZeitraum: Z('Anwesenheit je Kopf zwischen SOP und EOP', { min: 0 })
      }), { nur: NUR_EIGEN }),
      hilfsrechnung: objekt('Hilfsrechnung Schichtplan: Schichten mit Köpfen ergeben Einsatzstunden und Schichtzuschlag je Jahr (Land, Feiertage und Zuschlagswerk aus dem Rahmen)', {
        schichten: liste('Schichten', objekt('Schicht', { name: T('Bezeichnung, z. B. Früh'), von: T('Beginn, z. B. 06:00'), bis: T('Ende, z. B. 15:30; bis vor Beginn heißt über Mitternacht'),
          tage: T('Wochentage, an denen die Schicht beginnt, z. B. Mo–Fr, So–Do, Mo, Mi, Fr'), koepfe: SATZ('Köpfe je Schicht') })),
        feiertage: feld('wahl', 'An Feiertagen: ruhe (ohne Angabe) oder betrieb', { werte: ['ruhe', 'betrieb'] }),
        uebernommen: feld('bool', 'Ergebnis in die Funktion übernommen; die Prüfung meldet, wenn Schichtplan und Felder auseinanderlaufen')
      }, { nur: NUR_EIGEN }),
      schichtzuschlag: JW('gewichteter Schichtzuschlag je Jahr (sonst aus dem Schichtmodell)'),
      schichtzuschlagSteuerfrei: JW('steuerfreier Teil des Schichtzuschlags je Jahr nach § 3b EStG (sonst aus dem Schichtmodell)', { nur: NUR_EIGEN }),
      stunden: JW('Einsatz- bzw. Abdeckungsstunden je Jahr', { min: 0 }),
      pausenStunden: JW('Pausenstunden je Jahr aus dem Prozesszeitentool (Übergabe ohne Tarif); sie liegen außerhalb der Einsatzstunden und zählen nur bei bezahlter Pause (`lohn.pause`) zur bezahlten Zeit', { nur: NUR_EIGEN, min: 0 }),
      mindestbesetzungStunden: JW('davon Stunden der Mindestbesetzung je Jahr aus dem Prozesszeitentool (Nr. 93); sie bleiben bei weniger Menge', { min: 0 }),
      zeitarten: je('Einsatzstunden je Jahr und Zeitart aus dem Prozesszeitentool (Übergabe ohne Tarif, Nr. 67); Summe = Einsatzstunden; beim Fremdpersonal Grundlage der vereinbarten Zuschläge (Nr. 81), sonst nur zur Anzeige', { art: 'jahr', name: 'Jahr' }, objekt('Stunden je Zeitart', {
        werktag: Z('Werktag, Tag', { min: 0 }), werktagNacht: Z('Werktag, Nacht', { min: 0 }), samstag: Z('Samstag, Tag', { min: 0 }), samstagNacht: Z('Samstag, Nacht', { min: 0 }),
        sonntag: Z('Sonntag, Tag', { min: 0 }), sonntagNacht: Z('Sonntag, Nacht', { min: 0 }), feiertag: Z('Feiertag, Tag', { min: 0 }), feiertagNacht: Z('Feiertag, Nacht', { min: 0 })
      })),
      stundensatz: JW('Stundensatz des Dienstleisters', { nur: NUR_FREMD, min: 0 }),
      steigerung: JW('Steigerung des Stundensatzes', { nur: NUR_FREMD }),
      zuschlag: SATZ('Zuschlag auf den Stundensatz (Steuerung, indirektes Personal des Dienstleisters)', { nur: NUR_FREMD }),
      abrechnung: objekt('Vereinbarung zur Abrechnung mit dem Dienstleister (Nr. 81); ohne Angabe werden die geplanten Einsatzstunden abgerechnet', {
        einsatzdauer: SATZ('geplante Dauer eines Einsatzes in Stunden'), mindestdauer: SATZ('Mindestbuchung je Einsatz in Stunden'), pause: SATZ('vergütete Pause je Einsatz in Stunden'),
        rundung: SATZ('Abrechnungseinheit in Stunden; angefangene Einheiten zählen voll'), mindestJahr: SATZ('Mindestabnahme in Stunden je vollem Jahr'),
        zuschlaege: objekt('Zuschläge auf den Stundensatz nach Zeitart; treffen mehrere zusammen, gilt der höhere', { nacht: SATZ('Nacht'), samstag: SATZ('Samstag'), sonntag: SATZ('Sonntag'), feiertag: SATZ('Feiertag') })
      }, { nur: NUR_FREMD }),
      dienstleister: T('Dienstleister', { nur: NUR_FREMD }),
      los: LOS(), bereiche: liste('Bereiche aus dem Prozesszeitentool', T('Bereich')),
      bereichStunden: je('Einsatzstunden je Jahr und Bereich aus dem Prozesszeitentool (Nr. 105), nur zur Aufteilung je Bereich', { art: 'jahr' }, je('Einsatzstunden je Bereich', { art: 'text', name: 'Bereich' }, Z('Stunden', { min: 0 }))),
      pzt: T('Zeilen-Kennung im Prozesszeitentool (Übernahme)'), quelleFte: T('Herkunft der FTE (Übernahme)'),
      funktionPzt: T('Bezeichnung im Prozesszeitentool'), schichtmodellName: T('Schichtmodell im Prozesszeitentool'), land: T('Land der Zeile im Prozesszeitentool'),
      saetze: SATZ_POSITION(), abgleich: ABGLEICH(), uebersteuert: UEBERSTEUERT(), richtwert: T('Kennung des Richtwerts, aus dem die Grobkalkulation den Eintrag erzeugt hat (Nr. 40), oder lagerplaner (Richtwert für Kaufpreis bzw. Leasingrate aus dem Lagerplaner); entfällt, wenn der Wert bestätigt ist')
    }), { raum: 'kostenposition' }),
    overhead: liste('Indirekte Personalkosten (Standortteam)', objekt('Funktion', {
      id: T('Kennung (Namensraum der Kostenpositionen)', { pflicht: true }), name: T('Bezeichnung'),
      jahresgehalt: SATZ('Jahresgehalt'), zuschlag: SATZ('Zuschlag auf das Gehalt'), fte: JW('FTE, ein Wert oder je Jahr', { min: 0 }),
      zulageFrei: SATZ('Zulagen ohne Beitrag zur Sozialversicherung je Stelle und Jahr in €'), vertreten: feld('bool', 'Funktion wird bei Abwesenheit vertreten (Nr. 82); nur dann kostet die Abwesenheit zusätzlich'), los: LOS(), saetze: SATZ_POSITION(),
      richtwert: T('Kennung des Richtwerts, aus dem die Grobkalkulation den Eintrag erzeugt hat (Nr. 40), oder lagerplaner (Richtwert für Kaufpreis bzw. Leasingrate aus dem Lagerplaner); entfällt, wenn der Wert bestätigt ist')
    }), { raum: 'kostenposition' }),
    kapital: objekt('Kapitalkosten', {
      zins: SATZ('kalkulatorischer Zins'), wartung: SATZ('Wartung vom Anschaffungswert je Jahr'),
      roce: SATZ('ROCE (nur Excel-Modus; entfällt nach Befund B10)'), gwgGrenze: SATZ('Stückpreis bis zu dem eine Investition GWG ist, Standard 1.000 €'),
      umlauf: objekt('Kapitalbindung des Umlaufvermögens aus Zahlungszielen, monatlich gerechnet (Nr. 73); ohne Angabe keine', {
        zahlungsziel: SATZ('Zahlungsziel des Kunden in Tagen ab Rechnung am Monatsende'), lieferantenziel: SATZ('Zahlungsziel der Lieferanten in Tagen; Löhne ohne Ziel'),
        imPreis: feld('bool', 'Zinsen in die Preise rechnen; ohne Angabe nur zeigen')
      })
    }),
    capex: liste('Investitionen', objekt('Investition', {
      id: T('Kennung (Namensraum der Kostenpositionen)', { pflicht: true }), name: T('Bezeichnung'), kategorie: T('Kategorie'),
      preis: SATZ('Stückpreis'), menge: SATZ('Menge'), vonJahr: feld('ganz', 'erstes Jahr der Abschreibung', { pflicht: true }), bisJahr: feld('ganz', 'letztes Jahr der Abschreibung; entfällt mit Nutzungsdauer'),
      nutzungsdauer: SATZ('wirtschaftliche Nutzungsdauer in Monaten (Nr. 60); ohne Angabe Abschreibung über vonJahr bis bisJahr im Vertrag'),
      verwertung: feld('wahl', 'Was nach dem Einsatz geschieht: weiter (Weiterverwendung, nur Wertverzehr im Vertrag; nur wenn das Gerät ohne Umbau bei einem anderen Kunden einsetzbar ist), verkauf (Verkauf oder Rücknahme zum Restwert), keine (Vertrag trägt alles); ohne Angabe aus Restwert und Nutzungsdauer', { werte: K.VERWERTUNG }),
      einsatzBisJahr: feld('ganz', 'Einsatz bis zu diesem Jahr; ohne Angabe bis zum Ende des Projekts, auch über die Abschreibung hinaus (Nr. 17)'), restwert: SATZ('Nettoerlös bei Verkauf oder Rücknahme am Ende des Einsatzes, nach Kosten der Verwertung'),
      zinsen: feld('bool', 'kalkulatorische Zinsen rechnen'), los: LOS(), saetze: SATZ_POSITION(),
      lp: T('Kennung im Lagerplaner (Übernahme), bei Standorten Standort/Kennung'), lpStandort: T('Standort im Lagerplaner (Übernahme mehrerer Standorte)'),
      pzt: T('Kennung des Geräts im Prozesszeitentool (Übernahme)'), einsatzstunden: JW('Einsatzstunden aller Geräte je Jahr aus dem Prozesszeitentool (Nr. 104); Grundlage des Regiesatzes und der Positionen je Einsatzstunde', { min: 0 }), lpMenge: Z('Anzahl laut Lagerplaner, solange das Prozesszeitentool die Anzahl führt', { min: 0 }), ffzTyp: T('Typ des Flurförderzeugs wie im Lagerplaner (aus dem Prozesszeitentool)'), abgleich: ABGLEICH(), uebersteuert: UEBERSTEUERT(),
      teile: liste('Teile des Anlageguts laut Lagerplaner, z. B. Rahmen und Traversen der Regalanlage (Nr. 108)', T('Teil')),
      richtwert: T('lagerplaner: Kaufpreis ist ein Richtwert des Lagerplaners je Fahrzeugtyp; entfällt, wenn der Wert bestätigt ist')
    }), { raum: 'kostenposition' }),
    positionen: liste('Monatspositionen: Leasing, Verbräuche, Fremdleistungen, Miete, Sonderprozesse', objekt('Position', {
      id: T('Kennung (Namensraum der Kostenpositionen)', { pflicht: true }), name: T('Bezeichnung'),
      block: feld('wahl', 'Kostenblock', { werte: K.POS_BLOECKE, pflicht: true }),
      art: feld('wahl', 'Art bei OPEX (Leasing zählt in den OtO-Wert „Leasing p. a.“)', { werte: K.OPEX_ARTEN, nur: { feld: 'block', werte: ['opex'], stufe: 'fehler' } }),
      preisMonat: SATZ('Preis je Einheit und Bezug (Standard je Monat)'), menge: JW('Menge im Bezug, ein Wert oder je Jahr; bei Bezug jahr die Menge eines vollen Jahres', { min: 0 }),
      bezug: feld('wahl', 'Berechnungsart (Nr. 61, 80): monat (Standard), jahr, einmalig, leistung (Verbrauch je Einheit eines Preisbausteins), nutzung (je Einsatzstunde einer Funktion oder eines Geräts), ereignis (Anzahl im Projektjahr), pauschal (Betrag über den Vertrag), kilometer (je gefahrenen Kilometer, Nr. 90)', { werte: K.BEZUG }), bezugsgroesse: T('Kennung des Preisbausteins (leistung), der Funktion (nutzung) oder der Verbindung (kilometer, ohne Angabe alle)'), index: T('Preisindex dieser Position (Nr. 84); ohne Angabe der Index des Kostenblocks', { verweis: 'indizes' }),
      jahr: feld('ganz', 'Jahr der einmaligen Kosten; ohne Angabe das erste'), inflation: feld('bool', 'Preis steigt mit der Inflation'),
      vorlaufMonate: SATZ('Monate vor SOP in der Projektierungsphase (höchstens die Monate des Blocks)'), los: LOS(), saetze: SATZ_POSITION(),
      lp: T('Kennung im Lagerplaner (Übernahme), bei Standorten Standort/Kennung'), lpStandort: T('Standort im Lagerplaner (Übernahme mehrerer Standorte)'),
      pzt: T('Kennung des Geräts im Prozesszeitentool (Übernahme)'), einsatzstunden: JW('Einsatzstunden aller Geräte je Jahr aus dem Prozesszeitentool (Nr. 104); Grundlage des Regiesatzes und der Positionen je Einsatzstunde', { min: 0 }), lpMenge: Z('Anzahl laut Lagerplaner, solange das Prozesszeitentool die Anzahl führt', { min: 0 }), ffzTyp: T('Typ des Flurförderzeugs wie im Lagerplaner (aus dem Prozesszeitentool)'), abgleich: ABGLEICH(), uebersteuert: UEBERSTEUERT(), richtwert: T('Kennung des Richtwerts, aus dem die Grobkalkulation den Eintrag erzeugt hat (Nr. 40), oder lagerplaner (Richtwert für Kaufpreis bzw. Leasingrate aus dem Lagerplaner); entfällt, wenn der Wert bestätigt ist')
    }), { raum: 'kostenposition' }),
    fahrten: liste('Verbindungen aus dem Fahrtenrechner des Prozesszeitentools (Nr. 90); jede Übernahme mit diesem Block ersetzt sie', objekt('Verbindung', {
      id: T('Kennung im Prozesszeitentool', { pflicht: true }), name: T('Bezeichnung'), preisbaustein: T('Preisbaustein, dessen Menge gefahren wird', { verweis: 'preise' }),
      fahrten: JW('Fahrten je Jahr', { min: 0 }), kilometer: JW('Kilometer je Jahr, hin und zurück', { min: 0 })
    }), { raum: 'fahrten' }),
    grob: objekt('Grobkalkulation aus Richtwerten (U7 b, Nr. 40): Eingaben und Stand der Richtwerttabelle', {
      stand: T('Stand der Richtwerttabelle'), flaeche: SATZ('Fläche in m²'), miete: SATZ('Miete in € je m² und Monat'),
      nebenkosten: SATZ('Nebenkosten in € je m² und Monat'), schichten: feld('ganz', 'Schichten je Tag, Montag bis Freitag'),
      feiertage: SATZ('Feiertage je Jahr aus der Richtwerttabelle; entfällt, wenn der Kalender bestätigt ist')
    }),
    implementierung: objekt('Projektierungsphase und Implementierung', {
      monate: SATZ('Projektierungsmonate vor SOP'),
      monateBlock: objekt('Monate je Block, ohne Angabe die Projektierungsmonate', { opex: SATZ('Monate für OPEX'), miete: SATZ('Monate für Miete') }),
      umlage: feld('wahl', 'Umlage der Kosten: erstes Jahr oder anteilig über die Laufzeit', { werte: UMLAGEN }),
      verrechnung: feld('wahl', 'Verrechnung: Einmalpreis, Umlage auf die Preise, Kombination aus beidem oder keine (mit Begründung)', { werte: K.VERRECHNUNG }),
      einmalAnteil: ANTEIL('Anteil als Einmalpreis bei Verrechnung `kombination` (Nr. 71); der Rest wird auf die laufenden Preise umgelegt, zusammen 100 %'),
      begruendung: T('Begründung, wenn nicht verrechnet wird'),
      abschluss: objekt('Einmalige Kosten am Vertragsende (Nr. 71), fallen im letzten Projektjahr an', {
        posten: liste('Kosten am Vertragsende', objekt('Posten', { name: T('Bezeichnung, z. B. Rückbau'), kosten: SATZ('Kosten in €') })),
        verrechnung: feld('wahl', 'Verrechnung wie bei der Implementierung, ohne Angabe Einmalpreis im letzten Jahr', { werte: K.VERRECHNUNG }),
        einmalAnteil: ANTEIL('Anteil als Einmalpreis bei Verrechnung `kombination`'), begruendung: T('Begründung, wenn nicht verrechnet wird')
      }),
      zinsen: feld('bool', 'entfallen seit 23.12.2026 (keine Vorfinanzierungszinsen, Nr. 20); ältere Dateien, ohne Wirkung'),
      team: liste('Implementierungsteams', objekt('Teammitglied', {
        name: T('Bezeichnung'), team: feld('wahl', 'Standortteam oder Anlaufteam', { werte: TEAMS }),
        funktion: T('Funktion aus direktem oder indirektem Personal für die Selbstkosten je Stunde', { verweis: 'funktion' }),
        mannwochen: SATZ('Mann-Wochen'), wochenstunden: SATZ('Wochenstunden (beim direkten Personal aus dem Kalender)'),
        stundensatz: SATZ('Stundensatz, wenn keine Funktion angegeben ist')
      }))
    }),
    lose: liste('Lose oder Bereiche als Dimension der Positionen und Preisbausteine; ohne Liste bleibt `los` eine freie Bezeichnung',
      objekt('Los', { id: T('Kennung', { pflicht: true }), name: T('Bezeichnung') }), { raum: 'lose' }),
    preise: liste('Preisbausteine (Kostenträger)', objekt('Preisbaustein', {
      id: T('Kennung', { pflicht: true }), name: T('Bezeichnung'), pcf: T('Kennung im PCF-Katalog'), ls: T('Kennung in den Vorgaben des Leitstands (Übernahme)'),
      abgleich: ABGLEICH(), uebersteuert: UEBERSTEUERT(),
      art: feld('wahl', 'Abrechnungsart', { werte: K.ARTEN }), einheit: T('Einheit'),
      mengen: feld('jahreswerte', 'Planmenge je Jahr', { min: 0 }), mindestmengen: feld('jahreswerte', 'Mindestmenge je Jahr', { min: 0 }),
      status: feld('wahl', 'Mengenstatus: Plan, Abruf, unverbindlich', { werte: K.STATUS }),
      gruppe: T('Alternativgruppe'), aktiv: feld('bool', 'aktive Position der Alternativgruppe'), option: feld('bool', 'Option, nicht im Laufzeitumsatz'),
      los: LOS(), preisregel: feld('wahl', 'Preisregel (sonst die des Angebots)', { werte: K.REGELN }),
      nachkommastellen: Z('Nachkommastellen des Preises (0–4), übersteuert die Angabe des Projekts', { min: 0, max: 4 }),
      rundung: feld('wahl', 'Rundung des Preises (Nr. 78): ohne Angabe kaufmännisch, sonst immer auf oder immer ab', { werte: K.RUNDUNG }),
      staffel: objekt('Staffelpreis (Nr. 77) statt eines Preises je Einheit; die Prüfung verlangt eindeutige Grenzen ab 0', {
        art: feld('wahl', 'gesamt: erreichte Stufe gilt für die ganze Menge; intervall: jede Teilmenge zum Preis ihrer Stufe; grundpreis: fester Betrag je Bezugsperiode und Preis der erreichten Stufe', { werte: K.STAFFEL_ARTEN, pflicht: true }),
        periode: feld('wahl', 'Bezugsperiode der Grenzen und des Grundpreises, ohne Angabe jahr', { werte: K.STAFFEL_PERIODEN }),
        grundpreis: SATZ('Grundpreis je Bezugsperiode in €'),
        stufen: liste('Stufen, aufsteigend', objekt('Stufe', { ab: SATZ('Menge, ab der die Stufe gilt (einschließlich)', { pflicht: true }), preis: SATZ('Preis je Einheit in der Stufe') }))
      }),
      preisVonHand: JW('Preis von Hand, ein Wert oder je Jahr', { min: 0 }), begruendung: T('Begründung des Preises von Hand'),
      bezug: objekt('Preis als Bezug auf einen anderen Preisbaustein', {
        id: T('Preisbaustein (Kennung)', { pflicht: true, verweis: 'preise' }), prozent: Z('Anteil am Preis des Bezugs'), aufschlag: Z('Aufschlag je Einheit')
      }),
      funktion: T('Funktion für den Stundensatz bei Abruf', { verweis: 'personal' }),
      geraet: T('Gerät (Monatsposition oder Investition) für den Regiesatz bei Abruf', { verweis: 'kostenposition' }),
      saison: liste('Saisonprofil: 12 Monatsfaktoren Januar bis Dezember, relativ (ENTSCHEIDUNGEN Nr. 32); ohne Angabe gleichmäßig', SATZ('Monatsfaktor')),
      baender: liste('Mengenbänder als Anteil der Planmenge', objekt('Band', { von: SATZ('Untergrenze', { pflicht: true }), bis: SATZ('Obergrenze', { pflicht: true }) }))
    }), { raum: 'preise' }),
    verteilung: je('Verteilung je Kostenposition (Kennung) auf die Preisbausteine; `implementierung` für die Implementierung, `abschluss` für die Kosten am Vertragsende',
      { art: 'text', name: 'Kostenposition', verweis: 'kostenposition', stufe: 'hinweis' }, objekt('Verteilung einer Kostenposition', {
        anteile: je('feste Anteile je Preisbaustein', { art: 'text', name: 'Preisbaustein', verweis: 'preise' }, SATZ('Anteil')),
        treiber: je('Gewicht je Preisbaustein (z. B. Stunden je Einheit)', { art: 'text', name: 'Preisbaustein', verweis: 'preise' }, SATZ('Gewicht')),
        korrektur: je('Korrektur von Hand je Preisbaustein', { art: 'text', name: 'Preisbaustein', verweis: 'preise' }, Z('Korrektur')),
        schluessel: feld('wahl', 'Schlüssel für Gemeinkosten statt fester Anteile: `personal` im Verhältnis der Personalkosten, `stunden` der betreuten Einsatzstunden, `kosten` der direkt verteilten Kosten je Preisbaustein (je Jahr, aus der Planverteilung)', { werte: K.SCHLUESSEL }),
        wie: T('Verteilt wie die genannte Kostenposition (Kennung), z. B. Stapler wie Staplerfahrer', { verweis: 'kostenposition' }),
        fix: ANTEIL('Fixanteil als gesetzte Übersteuerung'), mindest: SATZ('Mindestbesetzung der Ressource'), stufe: SATZ('Stufe der Ressource (Rundung)'),
        begruendung: T('Begründung des Schlüssels, bei indirektem Personal auf mehrere Preisbausteine erwartet (Nr. 82)'),
        quelle: T('Herkunft: `prozesszeitentool` für den Vorschlag der Übernahme (eine neue Übernahme ersetzt ihn), ohne Angabe von Hand')
      })),
    preisregel: feld('wahl', 'Preisregel des Angebots', { werte: K.REGELN }),
    preisformel: objekt('Gleitklausel und Kundenformel', {
      personalanteil: ANTEIL('Personalanteil der Formel, ohne Angabe je Preisbaustein aus der Kalkulation'),
      festanteil: ANTEIL('Festanteil der Gleitklausel (gleitet nicht), ohne Angabe je Preisbaustein aus der Kalkulation: Investitionen, Positionen ohne Inflation, Implementierung'), abschlag: Z('Abschlag'), lohnsteigerung: JW('Lohnsteigerung der Formel'), inflation: JW('Inflation der Formel')
    }),
    kundenformat: objekt('Kostenausweis im Format des Kunden (CBD, Open Book)', {
      kategorien: je('Kategorie des Kunden je Kostenposition, Typ oder Kostenart', { art: 'text', name: 'Kostenposition, Typ oder Kostenart' }, T('Kategorie')),
      ausweis: feld('wahl', 'Regel des Kostenausweises', { werte: K.AUSWEIS }),
      saetze: je('Sätze des Kunden je Kategorie', { art: 'text', name: 'Kategorie' }, SATZ('Satz')),
      begruendungen: je('Begründung der Differenz je Kategorie', { art: 'text', name: 'Kategorie' }, T('Begründung')),
      ohneZuordnung: T('Kategorie für Kosten ohne Zuordnung')
    }),
    massnahmen: liste('Maßnahmen zur Produktivität (Nr. 83); Kosten sinken nur in ganzen Stufen', objekt('Maßnahme', {
      id: T('Kennung', { pflicht: true }), name: T('Bezeichnung'), ziel: T('Funktion, deren Bedarf sinkt', { verweis: 'kostenposition' }), ausgangswert: SATZ('Bedarf ohne Maßnahme bei der Bewertung: Brutto-FTE, beim Fremdpersonal Stunden je Jahr'),
      beginn: feld('datum', 'Beginn der Wirkung; ohne Angabe ab SOP'), wirkung: SATZ('Minderung des Bedarfs: Brutto-FTE, beim Fremdpersonal Stunden je Jahr'), stufe: SATZ('Stufe, in der Kosten sinken; ohne Angabe eine ganze Stelle, beim Fremdpersonal jede Stunde'),
      imPzt: feld('bool', 'Wirkung steckt schon in der Planung des Prozesszeitentools; sie wird gezeigt, aber nicht noch einmal abgezogen'), einmalkosten: SATZ('Einmalkosten in €'), quelle: T('Beleg der Wirkung; ohne Angabe eine vorläufige Annahme')
    })),
    indizes: liste('Preisindizes (Nr. 84)', objekt('Index', {
      id: T('Kennung', { pflicht: true }), name: T('Bezeichnung'), quelle: T('Quelle'), bezugsjahr: feld('ganz', 'Bezugsjahr der Quelle'), werte: JW('Veränderung zum Vorjahr, ein Satz oder je Jahr; fehlende Jahre wie das Jahr davor'),
      freigabe: objekt('Freigabe', { von: T('freigegeben durch'), datum: feld('datum', 'Datum') })
    }), { raum: 'indizes' }),
    indexZuordnung: je('Index je Kostenart: lohn, overhead, fremdpersonal, opex, miete, fremd, sopro', { art: 'text', name: 'Kostenart' }, T('Index', { verweis: 'indizes' })),
    werteregister: je('Nachweis zentraler Werte (Nr. 86)', { art: 'text', name: 'Pfad' }, objekt('Nachweis', { wert: feld('roh', 'nachgewiesener Wert; ändert er sich, gilt der Nachweis nicht mehr', { art: 'alles' }), quelle: T('Quelle'), stand: T('Stand der Quelle'), gueltigBis: T('gültig bis'), von: T('geprüft durch'), datum: T('geprüft am') })),
    wertVorschlaege: liste('Vorschläge für zentrale Werte (Nr. 86); wirksam erst nach Freigabe', objekt('Vorschlag', {
      id: T('Kennung', { pflicht: true }), pfad: T('Pfad des Werts in der Projektakte'), wert: Z('vorgeschlagener Wert'), quelle: T('Quelle'), stand: T('Stand der Quelle'), gueltigBis: T('gültig bis'), begruendung: T('Begründung'),
      herkunft: feld('wahl', 'Herkunft', { werte: ['ki', 'hand'] }), status: feld('wahl', 'Status', { werte: ['offen', 'freigegeben', 'abgelehnt'] }), von: T('entschieden durch'), datum: T('entschieden am'), vorher: feld('roh', 'Wert vor der Freigabe', { art: 'alles' })
    })),
    zielvorgaben: liste('Zielvorgaben des Kunden für die Rückrechnung (Target Pricing, Nr. 70); sie ändern keinen Preis', objekt('Zielvorgabe', {
      id: T('Kennung', { pflicht: true }), art: feld('wahl', 'Gesamtbudget, Preisobergrenze oder vorgegebener Einzelpreis', { werte: ['budget', 'obergrenze', 'einzelpreis'], pflicht: true }),
      preisbaustein: T('Preisbaustein bei Obergrenze und Einzelpreis', { verweis: 'preise' }), wert: SATZ('Budget bzw. Preis je Einheit in €'),
      zeitraum: feld('wahl', 'Bezug des Budgets, ohne Angabe Laufzeit', { werte: ['laufzeit', 'jahr'] }),
      herkunft: feld('wahl', 'Herkunft: Ausschreibung, Aussage des Kunden oder Annahme', { werte: ['ausschreibung', 'kunde', 'annahme'] }), quelle: T('Fundstelle, Gesprächspartner oder Begründung der Annahme')
    })),
    nlVorschlag: objekt('Umlage der Niederlassung als Vorschlag (Nr. 72): (lokale Managementkosten − direkt kalkulierte indirekte Personalkosten) ÷ geplanter Umsatz', {
      managementkosten: SATZ('lokale Managementkosten der Niederlassung je Jahr'), umsatz: SATZ('geplanter Umsatz der Niederlassung je Jahr'),
      overhead: SATZ('davon in dieser Kalkulation direkt kalkulierte indirekte Personalkosten je Jahr; ohne Angabe die ganzen indirekten Personalkosten der Kalkulation'), quelle: T('Quelle und Stand der Zahlen')
    }),
    annahmen: je('Bestätigte Startwerte (Nr. 69); ein Startwert ohne Bestätigung ist eine vorläufige Planungsannahme', { art: 'text', name: 'Startwert' }, objekt('Bestätigung', {
      wert: Z('bestätigter Wert'), von: T('bestätigende Stelle oder Person', { pflicht: true }), herkunft: T('Herkunft des Werts'), datum: feld('datum', 'Datum der Bestätigung')
    })),
    angebot: objekt('Angebotswährung für die OtO-Werte', {
      waehrung: T('Währung (ISO-Code, z. B. USD)'), kurs: Z('Wechselkurs, Einheiten der Währung je €', { groesser: 0 })
    }),
    spitze: objekt('Abdeckung der Saisonspitze des eigenen Personals (ENTSCHEIDUNGEN Nr. 32); Vorgabe Fremdpersonal', mit({
        art: feld('wahl', 'Abdeckung der Spitze: Fremdpersonal zum Stundensatz, Überstunden mit Zuschlag, befristete Einstellung', { werte: K.SPITZE_ARTEN }),
        stundensatz: SATZ('Stundensatz des Fremdpersonals für die Spitze (steigt wie der Tarif der Lohngruppe)'),
        zuschlag: SATZ('Überstundenzuschlag vom Grundlohn, ohne Angabe 25 %'),
        auchPzt: feld('bool', 'Saisonprofil auch auf FTE und Stunden aus dem Prozesszeitentool (Nr. 62); ohne Angabe nicht, die Planung gilt dort als vollständig')
      }, {
        lohngruppen: je('Regel je Lohngruppe, übersteuert die Vorgabe', { art: 'text', name: 'Lohngruppe' }, objekt('Regel der Lohngruppe', {
        art: feld('wahl', 'Abdeckung der Spitze: Fremdpersonal zum Stundensatz, Überstunden mit Zuschlag, befristete Einstellung', { werte: K.SPITZE_ARTEN }),
        stundensatz: SATZ('Stundensatz des Fremdpersonals für die Spitze (steigt wie der Tarif der Lohngruppe)'),
        zuschlag: SATZ('Überstundenzuschlag vom Grundlohn, ohne Angabe 25 %')
      }))
      })),
    anlauf: objekt('Anlaufkurve des direkten Personals (ENTSCHEIDUNGEN Nr. 33): Leistungsgrad steigt ab SOP linear auf 100 %; ohne Angabe kein Anlauf, neue Kalkulationen setzen 80 % in 3 Monaten', {
      leistungsgrad: ANTEIL('Leistungsgrad zu Beginn, z. B. 0,8', { groesser: 0 }),
      monate: Z('Monate bis 100 %; 0 = kein Anlauf', { min: 0, max: 60 }),
      auchPzt: feld('bool', 'Anlauf auch auf FTE und Stunden aus dem Prozesszeitentool (Abschnitt N); ohne Angabe nicht, die Abdeckungsplanung gilt dort als vollständig')
    }),
    risiko: objekt('Risiko: Spannen, Ereignisse und Korrelationen für Kipppunkte, Tornado und Monte-Carlo (src/risiko.js)', {
      parameter: liste('Spannen, die den Vorschlag ersetzen (gleiche Kennung) oder ergänzen', objekt('Spanne', {
        id: T('Parameter: `menge.alle`, `menge.pb.<Preisbaustein>`, `tarif`, `personal`, `krankheit`, `inflation`, `block.<Kostenblock>`, `capex`, `fremdsatz`, `anlauf`, `saison`', { pflicht: true }),
        lo: Z('untere Grenze: Faktor (1 = Plan), Prozentpunkte als Anteil (Tarif, Inflation) oder Tage (Krankheit)', { pflicht: true }),
        hi: Z('obere Grenze, gleiche Einheit', { pflicht: true }),
        modus: Z('häufigster Wert, ohne Angabe der Planwert'),
        verteilung: feld('wahl', 'Verteilung, ohne Angabe Dreieck', { werte: ['dreieck', 'pert', 'gleich'] }),
        an: feld('bool', 'in der Rechnung, ohne Angabe ja'),
        quelle: feld('wahl', 'Herkunft: Nachkalkulation laufender Projekte (Voraussetzung für ein Urteil zum Risikosatz) oder im Projekt gesetzt; ohne Angabe Projekt',
          { werte: ['nachkalkulation', 'projekt'] }),
        stand: T('Stand der Nachkalkulation'),
        begruendung: T('Begründung; Pflicht bei schiefer Spanne aus dem Projekt')
      }), { raum: 'risikoparameter' }),
      ereignisse: liste('Ereignisrisiken mit Eintrittswahrscheinlichkeit (z. B. längerer Anlauf, Mengeneinbruch, vorzeitige Kündigung)', objekt('Ereignis', {
        id: T('Kennung', { pflicht: true }), name: T('Bezeichnung'),
        wahrscheinlichkeit: ANTEIL('Wahrscheinlichkeit, dass das Ereignis in der Laufzeit eintritt', { pflicht: true }),
        wirkung: feld('wahl', 'Wirkung auf Mengen, Personalbedarf oder Kosten; malus = Betrag je Vorfall, malusAnteil = Anteil am Monatsumsatz (Nr. 117)', { werte: ['menge', 'personal', 'kosten', 'malus', 'malusAnteil'], pflicht: true }),
        faktor: SATZ('Faktor auf Mengen oder Personalbedarf in den betroffenen Jahren, z. B. 0,8', { nur: { feld: 'wirkung', werte: ['menge', 'personal'], stufe: 'fehler' } }),
        betrag: Z('Kosten je betroffenem Jahr in €, z. B. Anlaufverlust oder nicht erstatteter Restbuchwert; bei Malus je Vorfall', { nur: { feld: 'wirkung', werte: ['kosten', 'malus'], stufe: 'fehler' } }),
        satz: ANTEIL('Malus als Anteil am Monatsumsatz, z. B. 2 %', { nur: { feld: 'wirkung', werte: ['malusAnteil'], stufe: 'fehler' } }),
        anzahl: Z('Malus: erwartete Vorfälle oder betroffene Monate je vollem Jahr', { nur: { feld: 'wirkung', werte: ['malus', 'malusAnteil'], stufe: 'fehler' } }),
        abJahr: feld('ganz', 'erstes betroffenes Jahr, ohne Angabe das erste der Laufzeit'),
        bisJahr: feld('ganz', 'letztes betroffenes Jahr; ohne Angabe das Ende der Laufzeit, bei Kosten das erste betroffene Jahr'),
        preise: liste('betroffene Preisbausteine, ohne Angabe alle mit Planmenge', T('Preisbaustein', { verweis: 'preise' }),
          { nur: { feld: 'wirkung', werte: ['menge'], stufe: 'fehler' } }),
        begruendung: T('Begründung und Quelle der Schätzung')
      }), { raum: 'ereignisse' }),
      vorschlag: objekt('Risikosatz-Vorschlag der Simulation (ENTSCHEIDUNGEN Nr. 31): übernommen oder mit Begründung abgewichen', {
        satz: SATZ('vorgeschlagener Standard-Risikosatz (Anteil im Hundert)', { pflicht: true }),
        bisher: SATZ('Standard-Risikosatz, mit dem die Simulation begann'),
        betrag: Z('nötiger Risikobetrag bei der Sicherheit in €'),
        sicherheit: ANTEIL('Sicherheit, mit der das geplante EBITA gehalten wird'),
        laeufe: feld('ganz', 'Läufe je Simulation'), seed: feld('ganz', 'Startwert'),
        grundlage: feld('wahl', 'Herkunft der Spannen', { werte: ['annahmen', 'nachkalkulation'] }),
        datum: feld('datum', 'Datum des Vorschlags'),
        uebernommen: feld('bool', 'Satz übernommen'),
        begruendung: T('Begründung, wenn der Standard-Risikosatz vom Vorschlag abweicht')
      }),
      korrelationen: liste('Rangkorrelationen zwischen Parametern; ohne Angabe Tarif und Inflation mit 0,5', objekt('Korrelation', {
        a: T('Parameter (Kennung wie in `parameter`)', { pflicht: true }), b: T('Parameter', { pflicht: true }),
        rho: Z('Rangkorrelation', { min: -1, max: 1, pflicht: true })
      }))
    }),
    stammdatenStand: T('Stand der Stammdaten, mit dem gerechnet wird'),
    preisuntergrenze: objekt('Preisuntergrenze je Preisbaustein aus der letzten Simulation (Nr. 95, 97, 101); zählt nicht zu den Eingaben', {
      datum: feld('datum', 'Datum der Simulation'), sicherheit: ANTEIL('Sicherheit'), laeufe: SATZ('Läufe'),
      preise: je('Preisuntergrenze je Preisbaustein', { art: 'text', name: 'Preisbaustein' }, Z('Preis in €')),
      selbstkosten: je('Selbstkosten je Preisbaustein bei dieser Sicherheit (Nr. 101)', { art: 'text', name: 'Preisbaustein' }, Z('Selbstkosten in €')),
      risikosatzNoetig: Z('Nötiger Risikosatz bei dieser Sicherheit (Nr. 101)')
    }),
    pruefvermerke: liste('Abgehakte Prüfungen (src/pzt/pruefvermerke.js): gelten, solange die Prüfung denselben Text hat', objekt('Vermerk', {
      stufe: T('Stufe der Prüfung (gelb, info)'), text: T('Text der Prüfung', { pflicht: true }), ort: T('Arbeitsschritt und Kennung des Eintrags'),
      grund: T('Grund', { pflicht: true }), von: T('Kürzel der Person'), zeit: T('Zeitpunkt (ISO)', { pflicht: true })
    })),
    varianten: liste('Varianten als Änderung gegenüber der Basis (src/varianten.js)', objekt('Variante', {
      name: T('Bezeichnung', { pflicht: true }), patch: feld('roh', 'Änderung gegenüber der Basis (Format wie src/delta.js im Prozessplaner)', { art: 'objekt' }),
      hebel: feld('roh', 'Hebel, aus denen die Variante entstand (Oberfläche: Mengen, Tarif, Inflation, Gewinn, Verhandlung, Personal, Miete)', { art: 'objekt' })
    })),
    staende: liste('Eingefrorene Stände (src/varianten.js)', objekt('Stand', {
      id: T('Kennung', { pflicht: true }), titel: T('Titel, z. B. Angebotsrunde'), datum: feld('datum', 'Datum des Einfrierens'),
      bearbeiter: T('Bearbeiter'), stammdaten: T('Stand der Stammdaten'), excel: feld('bool', 'im Excel-Modus gerechnet'),
      eingaben: feld('roh', 'Kopie der Eingaben', { art: 'objekt', pflicht: true }), pruefsumme: T('Prüfsumme der Eingaben', { pflicht: true }),
      kennzahlen: feld('roh', 'Kennzahlen beim Einfrieren', { art: 'objekt' }),
      stufe: feld('wahl', 'Freigabestufe der Überleitung beim Einfrieren', { werte: ['gesperrt', 'regulaer', 'pruefen', 'vertriebsleitung', 'geschaeftsfuehrung'] }),
      grund: T('Grund der Freigabestufe'),
      freigabepunkte: objekt('Punkte, die beim Einfrieren zu prüfen waren (Nr. 97)', {
        offen: liste('ohne Begründung', T('Text der Prüfung')),
        begruendet: liste('mit Begründung', objekt('Punkt', { text: T('Text der Prüfung'), grund: T('Begründung'), von: T('Kürzel der Person') }))
      }),
      freigabe: objekt('Freigabe nach vier Augen (Nr. 28)', {
        durch: T('freigebende Person (nicht der Bearbeiter)', { pflicht: true }),
        rolle: feld('wahl', 'Rolle der freigebenden Person', { werte: ['kalkulation', 'vertriebsleitung', 'geschaeftsfuehrung'], pflicht: true }),
        datum: feld('datum', 'Datum der Freigabe'), stufe: T('Stufe zum Zeitpunkt der Freigabe'),
        pruefsumme: T('Prüfsumme des freigegebenen Stands', { pflicht: true }), kommentar: T('Kommentar'),
        annahmen: T('Entscheidung zu den Startwerten, die bei der Freigabe nicht bestätigt waren (Nr. 69)'),
        begruendung: T('Begründung zu den offenen Punkten der Freigabe (Nr. 97)')
      })
    }), { raum: 'staende' }),
    ergebnis: objekt('Ausgang des Angebots für Richtwerte und Nachkalkulation (Nr. 29)', {
      status: feld('wahl', 'Ausgang', { werte: ['offen', 'gewonnen', 'verloren', 'zurueckgezogen'] }),
      datum: feld('datum', 'Datum der Entscheidung des Kunden'),
      stand: T('abgegebener Stand (Kennung)', { verweis: 'staende' }),
      wettbewerbspreis: Z('Laufzeitumsatz oder Preisniveau des Wettbewerbs, soweit bekannt (€)'),
      wettbewerber: T('Wettbewerber, soweit bekannt'),
      begruendung: T('Gründe des Kunden')
    })
  });

  // ───────────── Prüfung ─────────────
  function istObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function leer(x) { return x === undefined || x === null; }
  function zahlOk(v) { return typeof v === 'number' && isFinite(v); }
  function datumOk(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    var d = new Date(v + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }
  function zeig(v) { var s = typeof v === 'string' ? '„' + v + '“' : JSON.stringify(v); return s && s.length > 40 ? s.slice(0, 37) + '…' : s; }
  // Ähnlichstes bekanntes Feld (Tippfehler): Editierdistanz höchstens 2
  function abstand(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? 0 : 1));
    return d[a.length][b.length];
  }
  function vorschlag(k, bekannt) {
    var best = null, bd = 3;
    bekannt.forEach(function (b) { var d = abstand(k, b); if (d < bd) { bd = d; best = b; } });
    return best;
  }

  function rohOk(art, v) { return { alles: true, objekt: !!v && typeof v === 'object' && !Array.isArray(v), liste: Array.isArray(v) }[art || 'liste'] === true; }
  function pruefe(P) {
    var fehler = [], hinweise = [], zaehler = {}, raeume = { indizes: {}, kostenposition: {}, preise: {}, schichtmodelle: {}, lose: {}, fahrten: {}, staende: {}, risikoparameter: {}, ereignisse: {} }, verweise = [];
    function melde(stufe, regel, text) {
      var a = stufe === 'fehler' ? fehler : hinweise, k = stufe + regel;
      zaehler[k] = (zaehler[k] || 0) + 1;
      if (zaehler[k] <= 5) a.push(text); else if (zaehler[k] === 6) a.push('… weitere Meldungen dieser Art (' + regel + ') unterdrückt');
    }
    if (!istObj(P)) return { ok: false, fehler: ['Keine Projektakte (kein Objekt)'], hinweise: [] };

    function typ(v, d, pfad) {
      var t = d.typ, ok = true, erwartet = '';
      if (t === 'text') { ok = typeof v === 'string'; erwartet = 'ist kein Text'; }
      else if (t === 'textZahl') { ok = typeof v === 'string' || zahlOk(v); erwartet = 'ist weder Text noch Zahl'; }
      else if (t === 'bool') { ok = typeof v === 'boolean'; erwartet = 'ist nicht ja/nein (true/false)'; }
      else if (t === 'datum') { ok = datumOk(v); erwartet = 'ist kein Datum (JJJJ-MM-TT)'; }
      else if (t === 'zahl' || t === 'ganz') {
        ok = zahlOk(v) && (t !== 'ganz' || Math.floor(v) === v); erwartet = t === 'ganz' ? 'ist keine ganze Zahl' : 'ist keine Zahl';
        if (ok && d.min !== undefined && v < d.min) { melde('fehler', 'Bereich', pfad + ': ' + v + ' liegt unter ' + d.min); return; }
        if (ok && d.max !== undefined && v > d.max) { melde('fehler', 'Bereich', pfad + ': ' + v + ' liegt über ' + d.max); return; }
        if (ok && d.groesser !== undefined && !(v > d.groesser)) { melde('fehler', 'Bereich', pfad + ': muss größer als ' + d.groesser + ' sein'); return; }
      } else if (t === 'wahl') {
        if (d.werte.indexOf(v) < 0) { melde('fehler', 'Auswahl', pfad + ': ' + zeig(v) + ' ist kein erlaubter Wert (' + d.werte.join(', ') + ')'); return; }
      }
      if (!ok) melde('fehler', 'Typ', pfad + ': ' + zeig(v) + ' ' + erwartet);
    }

    function pruefeFeld(v, d, pfad, eltern) {
      if (leer(v)) { if (d.pflicht) melde('fehler', 'Pflicht', pfad + ': fehlt'); return; }
      if (d.nur && eltern && d.nur.werte.indexOf(eltern[d.nur.feld]) < 0) {
        melde(d.nur.stufe, 'Feld passt nicht', pfad + ': wirkt nur bei ' + d.nur.feld + ' ' + d.nur.werte.filter(function (x) { return x !== undefined; }).join('/') +
          (d.nur.stufe === 'hinweis' ? ', wird hier nicht gerechnet' : ''));
      }
      if (d.typ === 'objekt') {
        if (!istObj(v)) { melde('fehler', 'Typ', pfad + ': ist kein Objekt'); return; }
        var bekannt = Object.keys(d.felder);
        Object.keys(v).forEach(function (k) {
          if (!d.felder[k]) {
            var vs = vorschlag(k, bekannt);
            melde('hinweis', 'unbekanntes Feld', (pfad ? pfad + '.' : '') + k + ': unbekanntes Feld, wird nicht gerechnet' + (vs ? ' (gemeint: ' + vs + '?)' : ''));
          } else pruefeFeld(v[k], d.felder[k], pfad ? pfad + '.' + k : k, v);
        });
        bekannt.forEach(function (k) { if (d.felder[k].pflicht && !(k in v)) pruefeFeld(undefined, d.felder[k], pfad ? pfad + '.' + k : k, v); });
      } else if (d.typ === 'liste') {
        if (!Array.isArray(v)) { melde('fehler', 'Typ', pfad + ': ist keine Liste'); return; }
        v.forEach(function (x, i) {
          var p = pfad + '[' + i + ']' + (istObj(x) && typeof x.name === 'string' && x.name ? ' (' + x.name + ')' : '');
          pruefeFeld(x, d.eintrag, p, null);
          if (d.raum && istObj(x) && typeof x.id === 'string' && x.id) {
            var r = raeume[d.raum];
            if (VERBOTEN.test(String(x.id))) { melde('fehler', 'Kennung', p + ': Kennung „' + x.id + '“ ist reserviert und nicht erlaubt'); return; }
            if (Object.prototype.hasOwnProperty.call(r, x.id)) melde('fehler', 'Kennung doppelt', p + ': Kennung „' + x.id + '“ gibt es schon (' + r[x.id] + ')');
            else r[x.id] = pfad + '[' + i + ']';
          } else if (d.raum && istObj(x) && zahlOk(x.id)) melde('fehler', 'Typ', p + '.id: Kennung als Text angeben');
        });
      } else if (d.typ === 'je') {
        if (!istObj(v)) { melde('fehler', 'Typ', pfad + ': ist kein Objekt'); return; }
        Object.keys(v).forEach(function (k) {
          var s = d.schluessel;
          if (s.werte && s.werte.indexOf(k) < 0) melde('fehler', 'Schlüssel', pfad + '.' + k + ': unbekannter Schlüssel (' + s.werte.join(', ') + ')');
          if (s.verweis) verweise.push({ raum: s.verweis, id: k, pfad: pfad + '.' + k, stufe: s.stufe || 'fehler' });
          pruefeFeld(v[k], d.wert, pfad + '.' + k, v);
        });
      } else if (d.typ === 'jahreswerte' || (d.typ === 'zahlJahre' && istObj(v))) {
        if (!istObj(v)) { melde('fehler', 'Typ', pfad + ': erwartet Zahl je Jahr, z. B. { "2028": 1 }'); return; }
        Object.keys(v).forEach(function (j) {
          if (!/^\d{4}$/.test(j)) melde('fehler', 'Schlüssel', pfad + '.' + j + ': Schlüssel ist kein Jahr');
          if (!leer(v[j]) && !zahlOk(v[j])) melde('fehler', 'Typ', pfad + '.' + j + ': ' + zeig(v[j]) + ' ist keine Zahl');
          else if (zahlOk(v[j]) && d.min !== undefined && v[j] < d.min) melde('fehler', 'Bereich', pfad + '.' + j + ': ' + v[j] + ' liegt unter ' + d.min);
        });
      } else if (d.typ === 'zahlJahre') {
        if (!zahlOk(v)) melde('fehler', 'Typ', pfad + ': ' + zeig(v) + ' ist keine Zahl und keine Zahl je Jahr');
        else if (d.min !== undefined && v < d.min) melde('fehler', 'Bereich', pfad + ': ' + v + ' liegt unter ' + d.min);
      } else if (d.typ === 'matrix') {
        var okM = Array.isArray(v) && v.length === d.zeilen && v.every(function (z) { return Array.isArray(z) && z.length === d.spalten; });
        if (!okM) { melde('fehler', 'Typ', pfad + ': erwartet ' + d.zeilen + ' Zeilen mit je ' + d.spalten + ' Werten'); return; }
        v.forEach(function (z, i) { z.forEach(function (x, j) {
          if (leer(x) || x === '') return;
          if (d.wert === 'zahl' ? !zahlOk(x) || x < 0 : typeof x !== 'string') melde('fehler', 'Typ', pfad + '[' + i + '][' + j + ']: ' + zeig(x) + (d.wert === 'zahl' ? ' ist keine Zahl ≥ 0' : ' ist kein Text'));
        }); });
      } else if (d.typ === 'roh') {
        if (!rohOk(d.art, v)) melde('fehler', 'Typ', pfad + ': ist ' + (d.art === 'objekt' ? 'kein Objekt' : 'keine Liste'));
      } else typ(v, d, pfad);
      if (d.verweis && (typeof v === 'string' || zahlOk(v))) verweise.push({ raum: d.verweis, id: String(v), pfad: pfad, stufe: 'fehler' });
    }
    pruefeFeld(P, SCHEMA, '', null);

    // Verweise zwischen den Listen
    var funktionen = {};
    [['personal', P.personal], ['overhead', P.overhead]].forEach(function (l) { (Array.isArray(l[1]) ? l[1] : []).forEach(function (x) { if (istObj(x) && x.id) funktionen[x.id] = l[0]; }); });
    var NAMEN = { schichtmodelle: 'Schichtmodell', preise: 'Preisbaustein', lose: 'Los', funktion: 'Funktion im direkten oder indirekten Personal',
      personal: 'Funktion im Personal', kostenposition: 'Kostenposition', staende: 'Stand' };
    verweise.forEach(function (w) {
      var ok;
      if (w.raum === 'funktion') ok = !!funktionen[w.id];
      else if (w.raum === 'personal') ok = funktionen[w.id] === 'personal';
      else if (w.raum === 'lose') ok = !Array.isArray(P.lose) || !!raeume.lose[w.id];   // ohne Liste: freie Bezeichnung
      else if (w.raum === 'kostenposition') ok = !!raeume.kostenposition[w.id] || w.id === 'implementierung';
      else if (w.raum === 'preise') ok = !!raeume.preise[w.id] || (w.id === 'implementierung' && /^verteilung\.implementierung\./.test(w.pfad));
      else ok = Object.prototype.hasOwnProperty.call(raeume[w.raum], w.id);
      if (!ok) melde(w.stufe, 'Verweis', w.pfad + ': ' + NAMEN[w.raum] + ' „' + w.id + '“ gibt es nicht' +
        (w.stufe === 'hinweis' ? ', wirkt nicht' : ''));
    });

    // Schichtzonen: jede verwendete Zone braucht einen Zuschlag (sonst rechnet sie still mit 0)
    var SZ = P.schichtzonen;
    if (istObj(SZ) && Array.isArray(SZ.zonen)) {
      var ohne = {};
      SZ.zonen.forEach(function (z) { (Array.isArray(z) ? z : []).forEach(function (x) { if (typeof x === 'string' && x && !(istObj(SZ.zuschlaege) && Object.prototype.hasOwnProperty.call(SZ.zuschlaege, x))) ohne[x] = 1; }); });
      if (Object.keys(ohne).length) melde('fehler', 'Schichtzonen', 'schichtzonen: kein Zuschlag für Zone ' + Object.keys(ohne).sort().join(', '));
    }
    // Angebotswährung als ISO-Code
    if (istObj(P.angebot) && typeof P.angebot.waehrung === 'string' && !/^[A-Z]{3}$/.test(P.angebot.waehrung)) melde('hinweis', 'Währung', 'angebot.waehrung: „' + P.angebot.waehrung + '“ ist kein ISO-Code aus drei Großbuchstaben');
    // Kundenformat: Kategorien für unbekannte Kostenpositionen
    if (istObj(P.kundenformat) && istObj(P.kundenformat.kategorien)) Object.keys(P.kundenformat.kategorien).forEach(function (k) {
      var bekannt = Object.prototype.hasOwnProperty.call(raeume.kostenposition, k) || K.BLOECKE.indexOf(k) >= 0 || (K.KOSTENARTEN && Object.prototype.hasOwnProperty.call(K.KOSTENARTEN, k)) || ['personal', 'overhead', 'capex', 'position', 'implementierung'].indexOf(k) >= 0;
      if (!bekannt) melde('hinweis', 'Verweis', 'kundenformat.kategorien.' + k + ': weder Kostenposition noch Typ oder Kostenart, wirkt nicht');
    });
    return { ok: !fehler.length, fehler: fehler, hinweise: hinweise };
  }

  // ───────────── Datei ─────────────
  // Hebt ältere Fassungen schrittweise an: MIGRATIONEN[v] macht aus Version v die Version v + 1.
  // Version 0 ist die Projektakte ohne Hülle (Testdaten, frühe Dateien); ihr Inhalt entspricht Version 1.
  var MIGRATIONEN = { 0: function (P) { return P; } };
  function datei(P, meta) {
    meta = meta || {};
    var o = { format: FORMAT, formatVersion: VERSION, werkzeug: WERKZEUG, gespeichert: meta.gespeichert || new Date().toISOString(), titel: meta.titel || '' };
    if (meta.ergebnis) o.ergebnis = meta.ergebnis;   // Zeit der zuletzt bekannten Freigabe des Ergebnisses in der Projektmappe (Nr. 115)
    o.projekt = P; return o;
  }
  function huelle(x) {
    return { titel: x.titel || '', gespeichert: x.gespeichert || '', werkzeug: x.werkzeug || '', ergebnis: typeof x.ergebnis === 'string' && isFinite(Date.parse(x.ergebnis)) ? x.ergebnis : '' };
  }
  function lies(x) {
    var aus = { projekt: null, version: null, migriert: [], meta: {}, fehler: [], hinweise: [] };
    if (typeof x === 'string') { try { x = JSON.parse(x); } catch (e) { aus.fehler.push('Datei ist kein gültiges JSON: ' + e.message); return aus; } }
    if (!istObj(x)) { aus.fehler.push('Datei enthält kein Objekt'); return aus; }
    var P, v;
    if (x.format !== undefined) {
      if (x.format !== FORMAT) {
        aus.fehler.push('Format „' + x.format + '“ ist keine Projektakte der Kalkulation' + (x.format === 'pzt-uebergabe' ? ' (Übergabe aus dem Prozesszeitentool: mit uebernimm einlesen)' : ''));
        return aus;
      }
      v = x.formatVersion;
      if (typeof v !== 'number' || Math.floor(v) !== v || v < 1) { aus.fehler.push('Formatversion „' + v + '“ ist ungültig'); return aus; }
      if (v > VERSION) { aus.fehler.push('Formatversion ' + v + ' ist neuer als dieses Werkzeug (' + VERSION + '); bitte das Werkzeug aktualisieren'); return aus; }
      P = x.projekt;
      aus.meta = huelle(x);
      if (!istObj(P)) { aus.fehler.push('Datei enthält keine Projektakte (Feld projekt)'); return aus; }
    } else if ('zeitraum' in x || 'preise' in x || 'personal' in x) {
      v = 0; P = x; aus.hinweise.push('Projektakte ohne Dateihülle gelesen (Version 0)');
    } else { aus.fehler.push('Datei enthält keine Projektakte (weder Hülle „' + FORMAT + '“ noch zeitraum/preise/personal)'); return aus; }
    P = JSON.parse(JSON.stringify(P));
    for (; v < VERSION; v++) { P = MIGRATIONEN[v](P); aus.migriert.push(v + ' → ' + (v + 1)); }
    var r = pruefe(P);
    aus.projekt = P; aus.version = VERSION;
    aus.fehler = aus.fehler.concat(r.fehler); aus.hinweise = aus.hinweise.concat(r.hinweise);
    return aus;
  }

  // ───────────── Feldliste für Doku und Oberfläche ─────────────
  function typText(d) {
    var t = { text: 'Text', textZahl: 'Text oder Zahl', bool: 'ja/nein', datum: 'Datum JJJJ-MM-TT', ganz: 'ganze Zahl', jahreswerte: 'Zahl je Jahr',
      zahlJahre: d.min === 0 ? 'Zahl ≥ 0 oder je Jahr' : 'Zahl oder Zahl je Jahr', objekt: 'Objekt', liste: 'Liste', roh: d.art === 'objekt' ? 'Objekt (frei)' : 'Liste (frei)' }[d.typ];
    if (d.typ === 'zahl') t = d.min !== undefined && d.max !== undefined ? (d.min < 0 ? 'Zahl ' + String(d.min).replace('-', '−') + ' bis ' + d.max : 'Zahl ' + d.min + '–' + d.max) : d.groesser === 0 ? 'Zahl > 0' : d.min === 0 ? 'Zahl ≥ 0' : 'Zahl';
    if (d.typ === 'wahl') t = 'Auswahl: ' + d.werte.join(', ');
    if (d.typ === 'matrix') t = (d.wert === 'zahl' ? 'Zahlen' : 'Texte') + ' ' + d.zeilen + ' × ' + d.spalten;
    if (d.typ === 'je') t = 'je ' + (d.schluessel.werte ? d.schluessel.werte.join(', ') : d.schluessel.name);
    return t;
  }
  function felder() {
    var zeilen = [];
    (function lauf(d, pfad, ebene) {
      if (pfad) zeilen.push({ pfad: pfad, ebene: ebene, typ: typText(d), pflicht: !!d.pflicht, verweis: d.verweis || (d.schluessel && d.schluessel.verweis) || '',
        nur: d.nur ? d.nur.feld + ' ' + d.nur.werte.filter(function (x) { return x !== undefined; }).join('/') : '', text: d.text });
      if (d.typ === 'objekt') Object.keys(d.felder).forEach(function (k) { lauf(d.felder[k], pfad ? pfad + '.' + k : k, ebene + 1); });
      if (d.typ === 'liste' && d.eintrag.typ === 'objekt') Object.keys(d.eintrag.felder).forEach(function (k) { lauf(d.eintrag.felder[k], pfad + '[].' + k, ebene + 1); });
      if (d.typ === 'je' && d.wert.typ === 'objekt') Object.keys(d.wert.felder).forEach(function (k) { lauf(d.wert.felder[k], pfad + '.*.' + k, ebene + 1); });
    })(SCHEMA, '', 0);
    return zeilen;
  }

  // feldAn(pfad): Beschreibung des Felds an einem konkreten Pfad der Projektakte ('preise.2.mengen.2029', ['saetze', 'opex', 'gewinn'])
  // oder null; Zahl je Jahr liefert für ein Jahr die Zahl mit demselben Wertebereich. Für die Prüfung einer Eingabe vor dem Ändern.
  function feldAn(pfad) {
    var t = Array.isArray(pfad) ? pfad.map(String) : String(pfad).split('.'), d = SCHEMA;
    for (var i = 0; i < t.length && d; i++) {
      if (d.typ === 'objekt') d = d.felder[t[i]];
      else if (d.typ === 'liste') d = /^\d+$/.test(t[i]) ? d.eintrag : null;
      else if (d.typ === 'je') d = d.wert;
      else if (d.typ === 'zahlJahre' || d.typ === 'jahreswerte') d = /^\d{4}$/.test(t[i]) ? feld('zahl', d.text, { min: d.min, max: d.max }) : null;
      else d = null;
    }
    return d || null;
  }

  var api = { FORMAT: FORMAT, VERSION: VERSION, SCHEMA: SCHEMA, UMLAGEN: UMLAGEN, TEAMS: TEAMS, pruefe: pruefe, datei: datei, lies: lies, felder: felder, feldAn: feldAn };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PZKALKSCHEMA = api;
})(typeof window !== 'undefined' ? window : globalThis);
