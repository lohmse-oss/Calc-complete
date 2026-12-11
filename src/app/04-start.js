  /* Startseite (Hero, Arbeitsablauf, Rechenschema, Verfahrensanweisung), Seite „Über“ und Hilfe. */
  function ansichtKopf(r, text, aktionen) {
    var g = GRUPPEN.filter(function (x) { return x.id === r.g; })[0];
    return '<div class="ak"><div><div class="eyebrow">' + (g ? esc(g.titel) + ' · Schritt ' + r.n : '') + '</div><h2>' + esc(r.titel) + '</h2>' + (text ? '<p>' + text + '</p>' : '') + '</div>' +
      (aktionen ? '<div class="aktionen">' + aktionen + '</div>' : '') + '</div>';
  }
  // Kurzer Stand je Arbeitsschritt (Kachel auf der Startseite)
  function regStand(id) {
    var P = S.P, R = ok() ? S.R : null, n = function (l) { return (P[l] || []).length; }, lz = function (liste) { return R ? summe(liste.map(function (x) { return summe(R.jahre.map(function (j) { return x.kosten[j]; })); })) : null; };
    var pos = function (b) { return (P.positionen || []).filter(function (x) { return x.block === b; }); };
    var posR = function (b) { return R ? R.positionen.filter(function (x) { return x.block === b; }) : []; };
    switch (id) {
      case 'projekt': return P.zeitraum && P.zeitraum.sop ? (R ? R.jahre[0] + '–' + R.jahre[R.jahre.length - 1] + ' · ' + zahl(R.laufzeitMonate, 1) + ' Monate' : 'Laufzeit prüfen') : 'Laufzeit fehlt';
      case 'uebernahme': return ueStand();
      case 'kalender': return Object.keys((P.lohn || {}).tarif || {}).length + ' Lohngruppen · Inflation ' + verlaufKurz((P.kalender || {}).inflation, 'pct');
      case 'schicht': return n('schichtmodelle') + ' Modelle';
      case 'preise': return n('preise') + ' Bausteine' + (R ? ' · ' + euroK(R.laufzeitumsatz.angebot) : '');
      case 'personal': return n('personal') + ' Funktionen' + (R ? ' · ' + euroK(lz(R.personal)) : '');
      case 'overhead': return n('overhead') + ' Funktionen' + (R ? ' · ' + euroK(lz(R.overhead)) : '');
      case 'capex': return n('capex') + ' Investitionen' + (R ? ' · ' + euroK(lz(R.capex)) : '');
      case 'opex': case 'miete': case 'fremd': case 'sopro': return pos(id).length + ' Positionen' + (R ? ' · ' + euroK(lz(posR(id))) : '');
      case 'impl': return R && R.implementierung.length ? euroK(lz(R.implementierung)) + ' · ' + TEXTE.verrechnung[(P.implementierung || {}).verrechnung || 'einmalpreis'] : 'keine Kosten';
      case 'zuschlaege': return R ? 'EBITA ' + pct(R.ueberleitung.marge) : 'gesperrt';
      case 'verteilung': var k = kennzahlen(); return k ? (k.luecke > 0.5 ? euroK(k.luecke) + ' nicht in Preisen' : 'vollständig verteilt') : '–';
      case 'preisblatt': return R ? R.kostentraeger.filter(function (p) { return p.imLaufzeitumsatz; }).length + ' Preise im Laufzeitumsatz' : '–';
      case 'pruefung': var q = qualitaet(); return q.text + (q.anzahl ? ' · ' + q.anzahl : '');
      case 'risiko': var nE = ((P.risiko || {}).ereignisse || []).length, nS = ((P.risiko || {}).parameter || []).length; return (nS ? nS + ' Spannen gesetzt' : 'Spannen: Vorschlag') + (nE ? ' · ' + nE + ' Ereignisse' : '');
      case 'varianten': return n('varianten') ? n('varianten') + ' Varianten' : 'keine Varianten';
      case 'summary': return R ? 'EBITA p. a. ' + euroK(R.oto.angebot.ebita) + ' · ' + zahl(R.oto.fte.gesamt, 1) + ' FTE' : '–';
      case 'staende': var fg = (P.staende || []).filter(function (s) { return V.freigabeGueltig(s); }).length; return n('staende') ? n('staende') + ' Stände · ' + (fg ? fg + ' freigegeben' : 'keiner freigegeben') : 'kein Stand';
      case 'angebot': return (P.staende || []).some(function (s) { return V.freigabeGueltig(s); }) ? 'aus freigegebenem Stand' : 'nur Entwurf';
    }
    return '';
  }
  function gruppenStatus(g) {
    var regs = REG.filter(function (r) { return r.g === g.id; }).map(function (r) { return r.id; }), c = (S.pruef || []).filter(function (x) { return regs.indexOf(x.reg) >= 0; });
    if (c.some(function (x) { return x.ampel === 'rot'; })) return ['gelb', 'Prüfbedarf'];
    if (c.some(function (x) { return x.ampel === 'gelb'; })) return ['info', 'In Bearbeitung'];
    return hatEingaben() ? ['ok', 'Vollständig'] : ['', 'Offen'];
  }

  ANSICHTEN.start = function () {
    var h = '';
    if (!S.P) {
      h += '<section class="hero"><div><h2>Kalkulation und Preisbildung</h2><p>Kosten erfassen, Zuschläge setzen, auf Preisbausteine verteilen und das Angebot prüfen. Alles rechnet im Browser, ohne Excel; gespeichert wird als Datei.</p></div>' +
        '<div class="hero-akt"><button type="button" data-act="neu">Neue Kalkulation</button><button type="button" data-act="oeffnen">Datei öffnen …</button><button type="button" data-act="ue-laden">Übergabe übernehmen …</button><button type="button" data-act="beispiel">Beispiel öffnen</button></div></section>';
    } else {
      var k = S.P.kopf || {}, q = qualitaet(), R = ok() ? S.R : null;
      var meta = [k.kunde, k.standort, k.nummer].filter(Boolean).map(esc);
      if (R) meta.push('Laufzeit ' + esc(S.P.zeitraum.sop) + ' bis ' + esc(S.P.zeitraum.eop) + ' (' + zahl(R.laufzeitMonate, 1) + ' Monate)');
      var stand = S.gespeichertUm ? 'gespeichert ' + S.gespeichertUm : (S.meta.gespeichert ? 'Stand ' + new Date(S.meta.gespeichert).toLocaleDateString('de-DE') : 'noch nicht gespeichert');
      h += '<section class="hero"><div><h2>' + esc(titel() || 'Neue Kalkulation') + '</h2><p>' + (meta.join(' · ') || 'Kopfdaten unter ' + schritt('projekt') + ' erfassen') + '</p>' +
        '<div class="meta"><span><i class="dot ' + (q.stufe === 'neutral' ? 'info' : q.stufe) + '"></i>' + esc(q.text) + ': ' + esc(q.grund) + '</span><span>' + esc(stand) + (S.dirty ? ' · Änderungen nur im Browser' : '') + '</span></div></div>' +
        '<div class="hero-akt">' + (R ? '<button type="button" data-go="' + (q.reg || 'pruefung') + '">' + (q.stufe === 'gruen' ? 'Zu den Prüfungen' : 'Nächster offener Punkt') + '</button>' : '') +
        '<button type="button" data-act="oeffnen">Datei öffnen …</button><button type="button" data-act="neu">Neu</button></div></section>';
    }
    h += '<div class="card"><h3>Arbeitsablauf</h3><div class="flow">' + GRUPPEN.map(function (g) {
      var st = S.P ? gruppenStatus(g) : ['', 'Offen'];
      return '<div class="flow-row"><div class="flow-t"><b>' + esc(g.titel) + '</b><span>' + esc(g.zweck) + '</span>' + (S.P ? '<span class="chip ' + st[0] + '" style="margin-top:6px">' + st[1] + '</span>' : '') + '</div><div class="flow-tiles">' +
        REG.filter(function (r) { return r.g === g.id; }).map(function (r) {
          return '<button type="button" class="tile" data-go="' + r.id + '"><b><span class="n">' + r.n + '</span>' + esc(r.titel) + '</b><span>' + esc(S.P ? regStand(r.id) : r.kurz) + '</span></button>';
        }).join('') + '</div></div>';
    }).join('') + '</div></div>';
    h += '<div class="card"><h3>Rechenschema</h3><div class="schema">' +
      '<div><b>1 Mengen</b>Preisbausteine mit Planmenge je Jahr; Teiljahre nach Monaten</div>' +
      '<div><b>2 Kosten</b>Personal: AG-Lohn × produktive Stunden × Brutto-FTE; Investitionen: AfA + Zinsen + Wartung − Restwert; Monatspositionen: Preis × Menge × Monate</div>' +
      '<div><b>3 Zuschläge</b>im Hundert: <code>Umsatz = Kosten ÷ (1 − Gewinn − Risiko − Umlagen)</code>, Verhandlung darauf</div>' +
      '<div><b>4 Verteilung</b>Anteile je Kostenposition auf die Preisbausteine, fix und variabel</div>' +
      '<div><b>5 Preis</b><code>Umsatz des Bausteins ÷ Menge</code> nach Preisregel, gerundet (unter 10 € auf vier Stellen, sonst auf Cent)</div>' +
      '<div><b>6 Überleitung</b><code>Laufzeitumsatz = Σ Preis × Menge</code>; EBITA = Laufzeitumsatz − Selbstkosten ohne kalkulatorische Zinsen − Risiko − Umlagen</div>' +
      '</div><p class="hinweis">Rechenregeln: KONZEPT-RECHENKERN.md, Abschnitte 4 und 5. Standard ist die Kostenträger-Stückkostenrechnung (Entscheidungen vom 09.12.2026).</p></div>';
    h += '<div class="card"><h3>Verfahrensanweisung</h3><ol class="va">' +
      '<li><b>Kopfdaten und Laufzeit</b> erfassen, Preisregel und Zielmarge der Gesellschaft setzen (' + schritt('projekt') + ').</li>' +
      '<li><b>Übergaben</b> aus Prozesszeitentool und Lagerplaner übernehmen; jede Änderung vorher ansehen, Übersteuerungen begründen (' + schritt('uebernahme') + ').</li>' +
      '<li><b>Kalender und Lohn</b> prüfen: Feiertage des Bundeslands, Tarif je Lohngruppe im Startjahr, Steigerungen (' + schritt('kalender') + ').</li>' +
      '<li><b>Schichtmodelle</b> im Wochenraster belegen; Arbeitswochen unter 48 korrigieren (' + schritt('schicht') + ').</li>' +
      '<li><b>Preisbausteine</b> aus dem PCF bzw. Mengengerüst mit Planmengen je Jahr anlegen; Abruf und Optionen kennzeichnen (' + schritt('preise') + ').</li>' +
      '<li><b>Ressourcen</b> erfassen: Personal, Overhead, Investitionen, Betrieb, Flächen, Fremdleistungen, Sonderprozesse, Implementierung (Schritte ' + REG_BY.personal.n + '–' + REG_BY.impl.n + ').</li>' +
      '<li><b>Zuschläge</b>: Standardsätze der Gesellschaft übernehmen, Abweichungen je Kostenblock begründen (' + schritt('zuschlaege') + ').</li>' +
      '<li><b>Verteilen</b>, bis keine Kostenposition mehr rot ist; Fixanteile bewusst setzen (' + schritt('verteilung') + ').</li>' +
      '<li><b>Preisblatt</b> prüfen: Preise, fix/variabel, Preis-Mengen-Kurve; Preise von Hand begründen (' + schritt('preisblatt') + ').</li>' +
      '<li><b>Bewerten</b>: Kipppunkte und Tornado ansehen, Ereignisse erfassen, Simulation rechnen; Varianten und Verhandlungsspielraum klären (' + schritt('risiko') + ', ' + schritt('varianten') + ').</li>' +
      '<li><b>Prüfungen</b> abarbeiten: Rot sperrt die Freigabe, Gelb ist zu prüfen; Freigabestufe beachten (' + schritt('pruefung') + ').</li>' +
      '<li><b>Management-Summary</b> für die Entscheidungsvorlage prüfen (' + schritt('summary') + ').</li>' +
      '<li><b>Einfrieren und freigeben</b> nach vier Augen: Eine zweite Person mit der nötigen Rolle gibt den Stand frei (' + schritt('staende') + ').</li>' +
      '<li><b>Angebotsunterlage</b> aus dem freigegebenen Stand erzeugen, Kostenausweis im Format des Kunden prüfen (' + schritt('angebot') + '); als Datei speichern.</li>' +
      '<li>Nach der Entscheidung des Kunden den <b>Ausgang</b> festhalten (' + schritt('staende') + ').</li></ol></div>';
    return h;
  };

  ANSICHTEN.ueber = function () {
    return '<div class="ak"><div><h2>Über das Kalkulationstool</h2><p>Version ' + esc(VERSION) + '</p></div></div>' +
      '<div class="cards"><div class="card"><h3>Zweck</h3><p>Kalkulation und Preisbildung für Angebote der Kontraktlogistik: Kosten je Ressource, Zuschläge im Hundert, Verteilung auf Preisbausteine (Kostenträger), Preise und Überleitung zum Laufzeitumsatz. Die Oberfläche ersetzt die Excel-Mappe V6.1; Kalkulationen aus Excel werden neu erfasst (Entscheidung 15).</p>' +
      '<p class="hinweis">Die Ergebnisse sind vom Anwender zu prüfen. Rechenregeln und Entscheidungen: docs/KONZEPT-RECHENKERN.md und docs/ENTSCHEIDUNGEN.md im Repository calc-complete.</p></div>' +
      '<div class="card"><h3>Daten</h3><p>Alles bleibt lokal im Browser. Die Kalkulation wird als Datei gespeichert (Format <code>calc-projekt</code>, Version ' + SC.VERSION + '); ein Entwurf hält den letzten Stand im Browser fest, bis eine andere Datei geöffnet wird.</p>' +
      '<p class="hinweis">Feldreferenz der Datei: docs/PROJEKTAKTE.md.</p></div>' +
      '<div class="card"><h3>Stand der Umsetzung</h3><p>Rahmen, Kostenpositionen, Satzmatrix, Verteilung, Preisblatt und Prüfungen; Übernahme aus Prozesszeitentool und Lagerplaner mit Abgleich; Risiko, Szenarien, Varianten und Verhandlung; Management-Summary, Stände mit Freigabe nach vier Augen und Angebotsunterlage.</p>' +
      '<p class="hinweis">Noch nicht freigeschaltet: Stammdaten je Gesellschaft (technisch vorhanden, die Werte fehlen). Offene Punkte: docs/OFFENE-PUNKTE.md.</p></div></div>';
  };

  AKTIONEN.hilfe = function () {
    frage('Hilfe', '<ul>' +
      '<li><b>Arbeitsschritte</b> links von oben nach unten bearbeiten. Rote Zahlen in der Seitenleiste sind Fehler, orange Hinweise.</li>' +
      '<li><b>Werte je Jahr</b> (Verlaufszeile): Ein leeres Feld gilt wie das Vorjahr, der grau vorgeschlagene Wert ist der geltende. Abweichungen sind orange.</li>' +
      '<li><b>Zahlen</b> im deutschen Format eingeben, z. B. <code>1.234,5</code>; Prozentfelder in Prozent (<code>6</code> = 6 %).</li>' +
      '<li><b>Kennzahlen</b> rechts rechnen bei jeder Eingabe neu; ein Klick springt in den zuständigen Schritt.</li>' +
      '<li><b>Tasten</b>: <code>/</code> Suche · <code>Strg+Z</code> Rückgängig · <code>Strg+Umschalt+Z</code> Wiederholen · <code>Strg+S</code> Speichern · Enter übernimmt eine Eingabe.</li>' +
      '<li><b>Speichern</b> lädt die Kalkulation als Datei herunter. Bis dahin hält der Browser einen Entwurf.</li></ul>');
  };
