  /* Startseite (Hero, Arbeitsablauf, Rechenschema, Verfahrensanweisung), Seite „Über“ und Hilfe. */
  // U18: Reiter eines gebündelten Schritts (Kalender, Lohn & Schicht; Personal & Overhead; Sachkosten & Investitionen)
  function reiter(r) {
    var ts = teileVon(r.id).filter(function (t) { return t.id === r.id || schrittSichtbar(t.id); });
    if (ts.length < 2) return '';
    return '<div class="reiter" role="tablist" aria-label="' + esc(REG_BY[haupt(r.id)].titel) + '">' + ts.map(function (t) {
      var an = t.id === r.id, am = S.P ? schrittAmpel(t.id) : '';
      return '<button type="button" role="tab" class="' + (an ? 'on' : '') + '" aria-selected="' + an + '" tabindex="' + (an ? 0 : -1) + '" data-go="' + t.id + '">' + esc(t.tab || t.titel) +
        (am ? ' <i class="dot ' + am + '" aria-label="' + (am === 'rot' ? 'mit Fehlern' : 'zu prüfen') + '"></i>' : '') + '</button>';
    }).join('') + '</div>';
  }
  // Pfeiltasten wechseln den Reiter (Muster „Tabs“)
  document.addEventListener('keydown', function (e) {
    var t = e.target; if (!t.matches || !t.matches('.reiter [role=tab]') || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End')) return;
    var ts = $$('[role=tab]', t.parentNode), i = ts.indexOf(t), n = e.key === 'Home' ? 0 : e.key === 'End' ? ts.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + ts.length) % ts.length;
    e.preventDefault(); S.fokusReiter = ts[n].getAttribute('data-go'); ts[n].click();
  });
  function ansichtKopf(r, text, aktionen) {
    var g = GRUPPEN.filter(function (x) { return x.id === r.g; })[0];
    // U14: Der Titel steht in der Kopfzeile; hier nur Satz und Aktionen in einer Zeile (Überschrift für Vorleser bleibt)
    return reiter(r) + '<div class="ak"><div><h2 class="sr-only">' + esc(r.titel) + (g ? ' (' + esc(g.titel) + ', Schritt ' + r.n + ')' : '') + '</h2>' + (text ? '<p class="hinweis tt" data-an="@titel">' + text + '</p>' : '') + '</div>' +
      (aktionen ? '<div class="aktionen">' + aktionen + '</div>' : '') + '</div>' + lightBanner(r.id);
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
      case 'sachkosten': return '';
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
    if (c.some(function (x) { return x.ampel === 'rot'; })) return ['rot', 'Fehler'];
    if (c.some(function (x) { return x.ampel === 'gelb'; })) return ['gelb', 'Zu prüfen'];
    return hatEingaben() ? ['ok', 'In Ordnung'] : ['', 'Offen'];
  }

  // Arbeitsliste bis zur Abgabe (U1, ENTSCHEIDUNGEN Nr. 36): Meilensteine, dann was die Freigabe sperrt und was zu prüfen ist, jeweils in der
  // Reihenfolge der Arbeitsschritte. Jeder Punkt springt an sein Feld; „Beheben“, wo die Korrektur eindeutig ist.
  function meilensteine() {
    var P = S.P, R = ok() ? S.R : null, rot = S.pruef.filter(function (c) { return c.ampel === 'rot'; });
    var fg = (P.staende || []).filter(function (x) { return V.freigabeGueltig(x); }), jetzt = fg.length ? V.pruefsumme(stripVerwaltung(P)) : null;
    var nk = ((P.risiko || {}).parameter || []).filter(function (x) { return x.quelle === 'nachkalkulation'; }).length, vs = (P.risiko || {}).vorschlag;
    return [
      { t: 'Preise kalkuliert', ok: !!(R && R.laufzeitumsatz.angebot > 0), go: R ? ((P.preise || []).length ? 'verteilung' : 'preise') : (rot[0] ? rot[0].reg : 'projekt'),
        offen: R ? 'Noch kein Laufzeitumsatz: Preisbausteine anlegen und Kosten verteilen' : 'Die Rechnung ist gesperrt' },
      { t: 'Keine Fehler', ok: !!R && !rot.length, go: rot[0] ? rot[0].reg : 'pruefung', offen: rot.length + (rot.length === 1 ? ' Fehler sperrt' : ' Fehler sperren') + ' die Freigabe' },
      { t: 'Risiko bewertet', ok: !!vs, go: 'risiko', offen: 'Risikosatz noch nicht aus der Simulation abgeleitet',
        erkl: vs ? (vs.grundlage === 'nachkalkulation' || nk ? '' : 'Spannen beruhen auf Annahmen; ein Urteil gibt es erst mit Spannen aus der Nachkalkulation') : '' },
      { t: 'Stand eingefroren', ok: (P.staende || []).length > 0, go: 'staende', offen: 'Den Angebotsstand einfrieren' },
      { t: 'Freigabe nach vier Augen', ok: fg.length > 0, go: 'staende', offen: 'Eine zweite Person gibt den Stand frei' },
      { t: 'Angebot aus aktuellem Stand', ok: fg.some(function (x) { return x.pruefsumme === jetzt; }), go: fg.length ? 'angebot' : 'staende',
        offen: fg.length ? 'Der Arbeitsstand weicht vom freigegebenen Stand ab' : 'Angebotsunterlage kommt aus dem freigegebenen Stand' }
    ].concat(meilensteinLeitstand());
  }
  function arbeitsliste() {
    var ms = meilensteine(), erledigt = ms.filter(function (m) { return m.ok; }).length, naechst = ms.filter(function (m) { return !m.ok; })[0];
    var ord = function (c) { var r = REG_BY[c.reg]; return r ? REG.indexOf(r) : REG.length; };
    var nach = function (a) { return S.pruef.filter(function (c) { return c.ampel === a; }).sort(function (x, y) { return ord(x) - ord(y); }); };
    var rot = nach('rot'), gelb = nach('gelb'), info = nach('info');
    var h = '<div class="card al" id="arbeitsliste"><div class="card-kopf"><h3>Bis zur Abgabe</h3><span class="chip' + (erledigt === ms.length ? ' ok' : '') + '">' + erledigt + ' von ' + ms.length + '</span></div>';
    h += '<ol class="ms">' + ms.map(function (m) {
      var jetzt = m === naechst;
      return '<li class="' + (m.ok ? 'ok' : jetzt ? 'jetzt' : '') + '"><span class="dot ' + (m.ok ? 'gruen' : jetzt ? 'gelb' : '') + '" aria-hidden="true"></span><span class="ms-t">' + esc(m.t) +
        '<span class="sr-only">' + (m.ok ? ': erledigt' : jetzt ? ': nächster Schritt' : ': offen') + '</span></span>' + (m.ok && m.erkl ? '<small>' + esc(m.erkl) + '</small>' : '') + '</li>';
    }).join('') + '</ol>';
    var nh = naechsterHinweis(naechst);
    if (nh) h += '<div class="ms-naechst"><span><b>Nächster Schritt:</b> ' + esc(nh.text) + '</span>' + nh.knopf + '</div>';
    else h += '<div class="ms-naechst"><span>Alles erledigt: Das Angebot kommt aus dem freigegebenen Stand.' + (MAPPE ? ' Weiter im Leitstand: dort Abweichungen klären und den Bericht ansehen.' : '') + '</span>' + (MAPPE ? leitstandKnopf() : '') + '</div>';
    if (rot.length) h += '<h4 class="al-h">Sperrt die Freigabe (' + rot.length + ')</h4>' + pruefListe(rot, true);
    if (gelb.length) h += '<h4 class="al-h">Zu prüfen (' + gelb.length + ')</h4>' + pruefListe(gelb, true);
    if (!rot.length && !gelb.length) h += '<p class="leer-text">Keine offenen Prüfungen.</p>';
    if (info.length) h += '<details class="al-info"><summary>Zur Kenntnis (' + info.length + ')</summary>' + pruefListe(info, true) + '</details>';
    return h + '</div>';
  }
  // Fortschritt je Gruppe für die Navigation (Punkte je Schritt): rot, gelb oder bearbeitet
  function schrittAmpel(id, mitTeilen) {
    var ids = mitTeilen ? teileVon(id).map(function (t) { return t.id; }) : [id];
    var c = (S.pruef || []).filter(function (x) { return ids.indexOf(x.reg) >= 0; });
    return c.some(function (x) { return x.ampel === 'rot'; }) ? 'rot' : c.some(function (x) { return x.ampel === 'gelb'; }) ? 'gelb' : '';
  }

  // Eine Gruppe im Stand je Arbeitsschritt: nur Schritte, die auch im Menü stehen
  function standZeile(g) {
    var st = gruppenStatus(g);
    return '<div class="flow-row"><div class="flow-t"><b>' + esc(g.titel) + '</b><span>' + esc(g.zweck) + '</span><span class="chip ' + st[0] + '" style="margin-top:6px">' + st[1] + '</span></div><div class="flow-tiles">' +
      REG.filter(function (r) { return r.g === g.id && !r.teil && schrittSichtbar(r.id); }).map(function (r) {
        var t = teileVon(r.id).filter(function (x) { return schrittSichtbar(x.id); }).map(function (x) { return regStand(x.id); }).filter(Boolean).join(' · ');
        return '<button type="button" class="tile" data-go="' + r.id + '"><b><span class="n">' + r.n + '</span>' + esc(r.titel) + '</b><span>' + esc(t) + '</span></button>';
      }).join('') + '</div></div>';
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
        '<div class="hero-akt"><button type="button" data-act="oeffnen">Datei öffnen …</button><button type="button" data-act="neu">Neu</button></div></section>';
      h += arbeitsliste();
    }
    // Ohne Kalkulation wäre die Übersicht nur das Menü ein zweites Mal (ENTSCHEIDUNGEN Nr. 124); mit ihr zeigt sie den Stand je Schritt
    if (S.P) h += '<details class="card klapp" id="schritt-stand"><summary><h3>Stand je Arbeitsschritt</h3></summary><div class="flow">' + GRUPPEN.map(standZeile).join('') + '</div></details>';
    h += '<details class="card klapp"><summary><h3>Rechenschema</h3></summary><div class="schema">' +
      '<div><b>1 Mengen</b>Preisbausteine mit Planmenge je Jahr; Teiljahre nach Monaten</div>' +
      '<div><b>2 Kosten</b>Personal: AG-Lohn × produktive Stunden × Brutto-FTE; Investitionen: AfA + Zinsen + Wartung − Restwert; Monatspositionen: Preis × Menge × Monate</div>' +
      '<div><b>3 Zuschläge</b>im Hundert: <code>Umsatz = Kosten ÷ (1 − Gewinn − Risiko − Umlagen)</code>, Verhandlung darauf</div>' +
      '<div><b>4 Verteilung</b>Anteile je Kostenposition auf die Preisbausteine, fix und variabel</div>' +
      '<div><b>5 Preis</b><code>Umsatz des Bausteins ÷ Menge</code> nach Preisregel, gerundet (unter 10 € auf vier Stellen, sonst auf Cent)</div>' +
      '<div><b>6 Überleitung</b><code>Laufzeitumsatz = Σ Preis × Menge</code>; EBITA = Laufzeitumsatz − Selbstkosten ohne kalkulatorische Zinsen − Umlagen; Gross Profit = EBITA + HV + BU</div>' +
      '</div><p class="hinweis">Rechenregeln: KONZEPT-RECHENKERN.md, Abschnitte 4 und 5. Standard ist die Kostenträger-Stückkostenrechnung (Entscheidungen vom 09.12.2026).</p></details>';
    h += '<details class="card klapp"' + (S.P && hatEingaben() ? '' : ' open') + '><summary><h3>Verfahrensanweisung</h3></summary><ol class="va">' +
      '<li><b>Kopfdaten und Laufzeit</b> erfassen, Preisregel und Ziel-EBITA-Marge der Gesellschaft setzen (' + schritt('projekt') + ').</li>' +
      '<li><b>Übergaben</b> aus Prozesszeitentool und Lagerplaner übernehmen; jede Änderung vorher ansehen, Übersteuerungen begründen (' + schritt('uebernahme') + ').</li>' +
      '<li><b>Kalender und Lohn</b> prüfen: Feiertage des Bundeslands, Tarif je Lohngruppe im Startjahr, Steigerungen (' + schritt('kalender') + ').</li>' +
      '<li><b>Schichtmodelle</b> im Wochenraster belegen; Arbeitswochen unter 48 korrigieren (' + schritt('schicht') + ').</li>' +
      '<li><b>Preisbausteine</b> aus dem PCF bzw. Mengengerüst mit Planmengen je Jahr anlegen; Abruf und Optionen kennzeichnen (' + schritt('preise') + ').</li>' +
      '<li><b>Ressourcen</b> erfassen: Personal, indirekte Personalkosten, Investitionen, Betrieb, Flächen, Fremdleistungen, Sonderprozesse, Implementierung (Schritte ' + REG_BY.personal.n + '–' + REG_BY.impl.n + ').</li>' +
      '<li><b>Zuschläge</b>: Standardsätze der Gesellschaft übernehmen, Abweichungen je Kostenblock begründen (' + schritt('zuschlaege') + ').</li>' +
      '<li><b>Verteilen</b>, bis keine Kostenposition mehr als Fehler markiert ist; Fixanteile bewusst setzen (' + schritt('verteilung') + ').</li>' +
      '<li><b>Preisblatt</b> prüfen: Preise, fix/variabel, Preis-Mengen-Kurve; Preise von Hand begründen (' + schritt('preisblatt') + ').</li>' +
      '<li><b>Bewerten</b>: Kipppunkte und Tornado ansehen, Ereignisse erfassen, Simulation rechnen; Varianten und Verhandlungsspielraum klären (' + schritt('risiko') + ', ' + schritt('varianten') + ').</li>' +
      '<li><b>Prüfungen</b> abarbeiten: Fehler sperren die Freigabe, „Zu prüfen“ ist anzusehen; Freigabestufe beachten (' + schritt('pruefung') + ').</li>' +
      '<li><b>Management-Summary</b> für die Entscheidungsvorlage prüfen (' + schritt('summary') + ').</li>' +
      '<li><b>Einfrieren und freigeben</b> nach vier Augen: Eine zweite Person mit der nötigen Rolle gibt den Stand frei (' + schritt('staende') + ').</li>' +
      '<li><b>Angebotsunterlage</b> aus dem freigegebenen Stand erzeugen, Kostenausweis im Format des Kunden prüfen (' + schritt('angebot') + '); als Datei speichern.</li>' +
      '<li>Nach der Entscheidung des Kunden den <b>Ausgang</b> festhalten (' + schritt('staende') + ').</li></ol></details>';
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
      '<li><b>Arbeitsschritte</b> links von oben nach unten bearbeiten. Zahlen in der Seitenleiste zählen Fehler (gefüllt) und Hinweise (Umriss).</li>' +
      '<li><b>Werte je Jahr</b> (Verlaufszeile): Ein leeres Feld gilt wie das Vorjahr, der blass vorgeschlagene Wert ist der geltende. Abweichungen sind fett mit Eckmarke.</li>' +
      '<li><b>Zahlen</b> im deutschen Format eingeben, z. B. <code>1.234,5</code>; Prozentfelder in Prozent (<code>6</code> = 6 %). Datum: <code>1.4.28</code> oder <code>010428</code>.</li>' +
      '<li><b>Kennzahlen</b> rechts rechnen bei jeder Eingabe neu; ein Klick springt in den zuständigen Schritt.</li>' +
      '<li><b>Tasten</b>: <code>/</code> Suche (eine Zahl springt zum Schritt) · <code>F8</code> nächster Befund (<code>Umschalt+F8</code> voriger) · <code>Alt+↑</code>/<code>Alt+↓</code> verschiebt die Zeile, im Detail vorige/nächste Position · auf der Zeile <code>Strg+D</code> dupliziert, <code>Entf</code> entfernt · <code>Strg+Z</code> Rückgängig · <code>Strg+Umschalt+Z</code> Wiederholen · <code>Strg+S</code> Speichern · <code>Alt+N</code> neuer Eintrag in der Ansicht · <code>Strg+R</code> nach rechts ausfüllen · <code>Strg+D</code> von oben übernehmen · <code>Strg+V</code> Bereich aus Excel einfügen · Enter übernimmt eine Eingabe und geht zum nächsten Feld · <code>F1</code> zeigt die Erklärung zum Feld, Esc führt zurück · im Jahresraster Pfeiltasten zwischen Zellen.</li>' +
      '<li><b>Speichern</b> lädt die Kalkulation als Datei herunter. Bis dahin hält der Browser einen Entwurf.</li></ul>');
  };
