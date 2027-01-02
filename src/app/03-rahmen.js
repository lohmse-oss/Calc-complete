  /* Rahmen: Arbeitsschritte (Seitenleiste), Kopfzeile, Kennzahlenleiste, Fußzeile, Suche, Menüs und die gemeinsamen Ereignisse.
   * Gemeinsames Design der drei Werkzeuge: docs/OBERFLAECHE.md. */
  var GRUPPEN = [
    // „Leistung“ ist keine eigene Gruppe mehr: eine Gruppe mit nur einem Eintrag trägt keine eigene Entscheidung (ENTSCHEIDUNGEN Nr. 44)
    { id: 'rahmen', titel: 'Rahmen', zweck: 'Laufzeit, Übergaben der Planungswerkzeuge, Kalender, Lohn und Schichtmodelle und was abgerechnet wird (Preisbausteine mit Mengen je Jahr): die Grundlagen jeder Kostenrechnung' },
    { id: 'ressourcen', titel: 'Ressourcen', zweck: 'Was die Leistung kostet: Personal, Investitionen, Betrieb, Flächen, Fremdleistungen' },
    { id: 'preisbildung', titel: 'Preisbildung', zweck: 'Wie aus Kosten Preise werden: Zuschläge, Verteilung, Preisblatt' },
    { id: 'bewertung', titel: 'Bewertung', zweck: 'Wie robust das Angebot ist: Kipppunkte, Tornado, Monte-Carlo, Varianten und Verhandlung' },
    { id: 'abgabe', titel: 'Abgabe', zweck: 'Ob und wie das Angebot rausgeht: Prüfungen, Summary, Stände mit Freigabe nach vier Augen, Angebotsunterlage' }
  ];
  // Register (Arbeitsschritte), durchgehend nummeriert. hilfe steht über den Kennzahlen.
  var REG = [
    { id: 'projekt', g: 'rahmen', titel: 'Projekt & Zeitraum', kurz: 'Kopfdaten, Laufzeit, Preisregel, Ziel-EBITA-Marge', hilfe: 'Kopfdaten und Laufzeit festlegen. SOP und Ende bestimmen die Projektjahre; Teiljahre werden nach Monaten gerechnet. Die Preisregel gilt für alle Preisbausteine, sofern ein Baustein keine eigene hat.' },
    { id: 'uebernahme', g: 'rahmen', titel: 'Übernahme & Abgleich', kurz: 'Prozesszeitentool, Lagerplaner, Herkunft, Übersteuerungen', hilfe: 'Die Kalkulation pflegt, was nur sie kennt. Übergaben aus dem Prozesszeitentool (Personal) und dem Lagerplaner (Halle, Stückliste, Flurförderzeuge) laden. Vor dem Übernehmen zeigt ein Dialog jede Änderung. Werte, die in der Kalkulation abweichen, sind übersteuert: Sie bleiben bei einer neuen Übernahme und brauchen eine Begründung.' },
    { id: 'kalender', g: 'rahmen', titel: 'Kalender, Lohn & Schicht', tab: 'Kalender & Lohn', kurz: 'Abwesenheiten, Inflation, Tarif, Lohnnebenkosten', hilfe: 'Feiertage, Urlaub und Krankheit bestimmen die produktiven Stunden und die Soziallöhne. Der Tarif je Lohngruppe gilt im Startjahr und steigt mit der Lohnsteigerung.' },
    { id: 'schicht', g: 'rahmen', teil: 'kalender', titel: 'Schichtmodelle', kurz: 'Wochenraster, Leistungsstunden, Zuschlag', hilfe: 'Belegte Stunden im Wochenraster anklicken oder mit gedrückter Maustaste ziehen. Daraus folgen Leistungsstunden, Bruttofaktor (Grobkalkulation) und der gewichtete Schichtzuschlag.' },
    { id: 'werte', g: 'rahmen', teil: 'kalender', titel: 'Werte & Indizes', kurz: 'Quellen, jährliche Prüfung, Preisindizes, Sozialversicherung', hilfe: 'Quelle, Gültigkeit und Freigabe zentraler Werte, Preisindizes je Kostenart und das Beitragsregelwerk der Sozialversicherung. Vorschläge wirken erst nach Freigabe.' },
    { id: 'preise', g: 'rahmen', titel: 'Preisbausteine & Mengen', kurz: 'Abrechnungsart, Mengen je Jahr, Status', hilfe: 'Jeder Preisbaustein ist ein Kostenträger. Planmengen je Jahr eintragen; leere Jahre gelten wie das Vorjahr. Abruf, unverbindliche Mengen und Optionen stehen nicht im Laufzeitumsatz.' },
    { id: 'personal', g: 'ressourcen', titel: 'Personal', tab: 'Personal direkt', kurz: 'Funktionen, FTE, Lohnkette', hilfe: 'Eine Zeile je Funktion. FTE netto je Tag im Verlauf pflegen; Brutto-FTE kommen mit Planung aus dem Prozesszeitentool, sonst rechnet der Kern den Bruttofaktor aus dem Schichtmodell.' },
    { id: 'overhead', g: 'ressourcen', teil: 'personal', titel: 'Indirekte Personalkosten', kurz: 'Standortteam mit Jahresgehalt', hilfe: 'Indirektes Personal mit Jahresgehalt, Zuschlag und FTE je Jahr. Die Gehaltssteigerung steht unter Kalender & Lohn.' },
    { id: 'lohnkosten', g: 'ressourcen', teil: 'personal', titel: 'Lohnkosten', kurz: 'Kette vom Tariflohn bis zum Verkaufssatz', hilfe: 'Was eine Stunde je Funktion kostet und zu welchem Satz sie verkauft wird, je Jahr oder im Mittel der Laufzeit. Reine Ansicht; geändert wird unter Kalender & Lohn und Zuschläge.' },
    { id: 'massnahmen', g: 'ressourcen', teil: 'personal', titel: 'Maßnahmen', kurz: 'Produktivität mit Ausgangswert, Wirkung und Einmalkosten', hilfe: 'Benannte Maßnahmen, die den Bedarf einer Funktion senken. Angesetzt werden nur ganze Stufen, um die die Kosten tatsächlich sinken.' },
    { id: 'sachkosten', g: 'ressourcen', titel: 'Sachkosten & Investitionen', tab: 'Übersicht', kurz: 'Investitionen, Betrieb, Flächen, Fremdleistungen, Sonderprozesse', hilfe: 'Alle Sachkosten in einer Ansicht: die Übersicht zeigt jede Position mit Kostenblock und Kosten, die Reiter filtern nach Block. Ein Klick auf eine Zeile öffnet sie im Reiter ihres Blocks.' },
    { id: 'capex', g: 'ressourcen', teil: 'sachkosten', titel: 'Investitionen', kurz: 'Abschreibung, Zinsen, Wartung, Restwert', hilfe: 'Investitionen werden über die Jahre der Abschreibung monatlich umgelegt. Zinsen und Wartung kommen dazu, der Restwert wird abgezogen. Stückpreise bis zur GWG-Grenze gelten als GWG.' },
    { id: 'opex', g: 'ressourcen', teil: 'sachkosten', titel: 'Betrieb & Leasing', kurz: 'Leasing und Verbräuche je Monat', hilfe: 'Monatspositionen für Leasing und Verbräuche. Leasing zählt in den OtO-Wert „Leasing p. a.“. Vorlauf: Monate vor SOP in der Projektierungsphase.' },
    { id: 'miete', g: 'ressourcen', teil: 'sachkosten', titel: 'Flächen & Miete', kurz: 'Hallen, Büros, Freiflächen', hilfe: 'Mietflächen als Monatspreis × Menge. Hinweis aus den Lessons Learned: Eine Mietkaution verursacht Avalkosten.' },
    { id: 'fremd', g: 'ressourcen', teil: 'sachkosten', titel: 'Fremdleistungen', kurz: 'Reinigung, Wachdienst, Dienstleister', hilfe: 'Leistungen Dritter als Monatsposition. Fremdpersonal mit Stundensatz steht unter Personal direkt (Herkunft Fremdpersonal).' },
    { id: 'sopro', g: 'ressourcen', teil: 'sachkosten', titel: 'Sonderprozesse', kurz: 'zusätzliche Prozesse je Monat', hilfe: 'Sonderprozesse als Monatsposition mit eigenem Kostenblock und eigenen Sätzen.' },
    { id: 'impl', g: 'ressourcen', titel: 'Implementierung', kurz: 'Projektierungsphase, Teams, Verrechnung', hilfe: 'Miete und Betrieb laufen in der Projektierungsphase vor SOP an, dazu Implementierungsteams. Standard ist ein Einmalpreis; eine Umlage auf die Preise oder keine Verrechnung braucht eine Begründung.' },
    { id: 'zuschlaege', g: 'preisbildung', titel: 'Zuschläge', kurz: 'Satzmatrix und Wasserfall', hilfe: 'Zuschläge im Hundert: Umsatz = Kosten ÷ (1 − Gewinn − Risiko − Umlagen). Leere Felder gelten wie der Standard der Gesellschaft (COCKPIT der Mappe); die Schnellwahl setzt eine ganze Zeile. Abweichungen sind fett mit Eckmarke markiert und brauchen eine Begründung.' },
    { id: 'verteilung', g: 'preisbildung', titel: 'Verteilung', kurz: 'Kostenpositionen auf Preisbausteine', hilfe: 'Je Kostenposition die Anteile auf die Preisbausteine (Zeilensumme 100 %) und den Fixanteil. Gewichte statt Anteile (Treiber) verteilen nach Gewicht × Menge. Fehlerzeile: nicht oder nicht ganz verteilt – dieser Umsatz fehlt in den Preisen.' },
    { id: 'preisblatt', g: 'preisbildung', titel: 'Preisblatt', tab: 'Preise', kurz: 'Preise, fix/variabel, Preis-Mengen-Kurve', hilfe: 'Preise je Baustein aus Kosten, Zuschlägen und Verteilung, gerundet (unter 10 € auf vier Stellen, sonst auf Cent). Fix und variabel zeigen, welcher Teil bei anderer Menge bleibt; die Kurve zeigt, wie sich der kalkulierte Preis dann ändert.' },
    { id: 'ziele', g: 'preisbildung', teil: 'preisblatt', titel: 'Zielvorgaben', kurz: 'Budget, Obergrenzen und Einzelpreise des Kunden', hilfe: 'Vorgaben des Kunden erfassen und zurückrechnen: Lücke in Umsatz, Gross Profit und EBITA, Zielpreise und Kostenziel. Der Angebotspreis ändert sich dadurch nicht.' },
    { id: 'vorschlaege', g: 'preisbildung', teil: 'preisblatt', titel: 'Preisvorschläge', kurz: 'Preisstruktur, Jahrespreise, Rundung, Staffeln', hilfe: 'Vorschläge zu Preisstruktur, Jahrespreisen, Rundung und Staffeln unter den Vorgaben des Kunden, jeweils mit Wirkung auf Umsatz und Gross Profit. Übernommen wird nur, was Sie wählen.' },
    { id: 'risiko', g: 'bewertung', titel: 'Risiko & Szenarien', kurz: 'Kipppunkte, Tornado, Spannen, Ereignisse, Monte-Carlo', hilfe: 'Kipppunkte zeigen, ab welchem Wert eines Parameters die Ziel-EBITA-Marge bzw. das Ergebnis kippt. Der Tornado ordnet die Parameter nach Wirkung. Spannen und Ereignisse lassen sich je Projekt setzen; die Simulation prüft, ob der Risikosatz reicht. Ein Urteil gibt es erst mit Spannen aus der Nachkalkulation.' },
    { id: 'varianten', g: 'bewertung', titel: 'Varianten & Verhandlung', kurz: 'Hebel, Vergleich, Verhandlungsspielraum', hilfe: 'Eine Variante ist eine Änderung gegenüber dem Arbeitsstand (Mengen, Tarif, Inflation, Sätze, Personal, Miete). Die Tabelle stellt sie nebeneinander. Der Verhandlungsspielraum reicht vom Angebot bis zum Walkaway (Preis ohne Verhandlungsaufschlag); darunter beginnt die Freigabe durch Vertriebsleitung oder Geschäftsführung.' },
    { id: 'pruefung', g: 'abgabe', titel: 'Prüfungen & Überleitung', kurz: 'Ampel, Überleitung, Freigabestufe', hilfe: 'Fehler sperren die Freigabe. Die Überleitung erklärt jeden Euro zwischen kalkuliertem Umsatz und Laufzeitumsatz (Preis × Menge).' },
    { id: 'summary', g: 'abgabe', titel: 'Management-Summary', kurz: 'OtO-Werte, GuV je Jahr, FTE, Umsatz je Stunde, Option', hilfe: 'Die Werte für die Entscheidungsvorlage (OtO): Umsatz und EBITA p. a., Investitionen, Leasing, FTE, Umsatz je Stunde, Regiesätze und der Optionszeitraum. Druckbar.' },
    { id: 'staende', g: 'abgabe', titel: 'Stände & Freigabe', kurz: 'Einfrieren, vier Augen, Angebotsrunden, Ausgang', hilfe: 'Abgegeben wird ein eingefrorener Stand, nie der Arbeitsstand. Einfrieren hält Eingaben, Kennzahlen und Freigabestufe mit Prüfsumme fest. Freigeben kann nur eine zweite Person mit der Rolle, die die Freigabestufe verlangt. Stände lassen sich vergleichen (Angebotsrunden). Nach der Entscheidung des Kunden den Ausgang festhalten.' },
    { id: 'angebot', g: 'abgabe', titel: 'Angebotsunterlage', kurz: 'Preisanlage, Kostenausweis, Druck', hilfe: 'Preisanlage aus einem freigegebenen Stand (mit Vermerk) oder als Entwurf aus dem Arbeitsstand. Der Kostenausweis im Format des Kunden (Open Book) ordnet die Kosten seinen Kategorien zu.' }
  ];
  // U18 (ENTSCHEIDUNGEN Nr. 39): Ein Eintrag mit teil ist ein Reiter des Schritts teil, keine eigene Nummer in der Navigation.
  // Die Kennung bleibt Ansicht, Adresse und Ziel von „Gehe zu“, Arbeitsliste, Suche und Prüfhinweisen.
  var REG_BY = {}; REG.forEach(function (r) { REG_BY[r.id] = r; });
  // Nummern ohne Lücke: Ein in „Einfach“ ausgeblendeter Schritt zählt nicht mit (n = 0). Gilt je Zeichnung, denn eine genutzte Funktion bleibt sichtbar.
  function nummeriere() { var n = 0; REG.forEach(function (r) { r.n = r.teil ? REG_BY[r.teil].n : schrittSichtbar(r.id) ? ++n : 0; }); }
  function haupt(id) { var r = REG_BY[id]; return r && r.teil ? r.teil : id; }
  function teileVon(id) { var h = haupt(id); return REG.filter(function (r) { return r.id === h || r.teil === h; }); }
  // Verweis auf einen Arbeitsschritt im Text („Schritt 6“, bei einem Reiter „Schritt 6, Investitionen“)
  function schritt(id) { var r = REG_BY[id]; return 'Schritt ' + (r.n || '„' + r.titel + '“') + (r.teil ? ', ' + r.titel : ''); }
  REG_BY.start = { id: 'start', titel: 'Start', hilfe: 'Neue Kalkulation anlegen, eine Datei öffnen oder das Beispiel laden. Der Arbeitsablauf führt von oben nach unten durch die Schritte.' };
  REG_BY.ueber = { id: 'ueber', titel: 'Über', hilfe: 'Version, Rechenkern und Hinweise zur Nutzung.' };
  var ANSICHTEN = {};   // id → function () → html (in den Teildateien 04–09 belegt)

  // ───── Zeichnen ─────
  var zeichnenGeplant = false;
  function zeichne() {
    if (zeichnenGeplant) return;
    zeichnenGeplant = true;
    requestAnimationFrame(function () { zeichnenGeplant = false; zeichneJetzt(); });
  }
  // Tabellen, die seitlich scrollen und nichts Fokussierbares enthalten, mit der Tastatur erreichbar machen (WCAG 2.1.1)
  function scrollTabellenErreichbar() {
    $$('#main .tw').forEach(function (tw) {
      if (tw.scrollWidth > tw.clientWidth + 1 && !tw.querySelector('input, button, select, a[href], [tabindex]')) {
        var k = tw.closest('.card'), t = k && k.querySelector('h3');
        tw.tabIndex = 0; tw.setAttribute('role', 'region'); tw.setAttribute('aria-label', (t ? textOhneTipp(t) : 'Tabelle') + ' (seitlich scrollbar)');
      }
    });
  }
  function zeichneJetzt() {
    nummeriere();
    var main = $('#main'), ae = document.activeElement, fk = ae && ae !== document.body ? (ae.getAttribute('data-p') || ae.id || '') : '';
    var sel = ae && typeof ae.selectionStart === 'number' ? [ae.selectionStart, ae.selectionEnd] : null, imPop = !!(ae && ae.closest && ae.closest('#ue-pop'));
    var scroll = main.scrollTop, gleich = main.getAttribute('data-view') === S.view;
    // U12: Was im aktiven Feld getippt, aber noch nicht übernommen ist (schnelle Eingabe, während ein Neuzeichnen ansteht), bleibt erhalten
    // Fokus ohne Pfad und Kennung (Auswahlliste, Knopf): nach dem Neuzeichnen dasselbe Element über seine Position in der Ansicht
    var FOKUSBAR = 'input, select, textarea, button, a[href], summary, [tabindex]', fkPos = ae && main.contains(ae) ? Array.prototype.indexOf.call(main.querySelectorAll(FOKUSBAR), ae) : -1;
    var offen = ae && ae.tagName === 'INPUT' && ae.type === 'text' && main.contains(ae) && ae.value !== ae.defaultValue && ae.uebernommen !== ae.value ? ae.value : null;
    zeichneKopf(); zeichneNav(); zeichneKennzahlen(); zeichneFuss();
    var f = ANSICHTEN[S.view] || ANSICHTEN.start, html;
    if (!S.P) html = ANSICHTEN.start();
    else { try { html = f(); } catch (e) { html = '<div class="card"><h3>Ansicht konnte nicht gezeichnet werden</h3><p class="hinweis">' + esc(e.message) + '</p></div>'; console.error(e); } }
    main.innerHTML = (S.P && S.streifen ? S.streifen : '') + html;
    main.setAttribute('data-view', S.view);
    main.scrollTop = gleich ? scroll : 0;
    begriffeMachen(main); feldLegende(main);
    if (NACH_ZEICHNEN[S.view]) NACH_ZEICHNEN[S.view]();
    scrollTabellenErreichbar();
    uePopNachZeichnen(main);   // schwebender Abgleich (09b-uebernahme.js)
    var el = null;
    if (fk) {
      var fkSel = '[data-p="' + fk.replace(/"/g, '\\"') + '"]';
      el = (imPop && main.querySelector('#ue-pop ' + fkSel)) || main.querySelector(fkSel) || document.getElementById(fk);
      if (el && el !== document.activeElement) {
        if (offen !== null && el.tagName === 'INPUT' && el.type === 'text' && !el.disabled) el.value = offen;
        el.focus({ preventScroll: true }); if (sel && typeof el.setSelectionRange === 'function' && el.type === 'text') try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* */ }
      }
    }
    // Auch ein Feld, das die Änderung verschwinden ließ: weiter mit dem, was jetzt an seiner Stelle steht
    if (fkPos >= 0 && gleich && !el) fokusStelle(main.querySelectorAll(FOKUSBAR), fkPos, erklIst(ae));
    fokusAuftrag(main);
    schnellNachZeichnen(main);   // Y3 geänderte Felder, Z2 Blättern im Detail (03f-schnell.js)
    uePopFokus(main, imPop);
  }
  // Erklärungen sind kein Halt für den Fokus, außer er stand schon auf einer (F1)
  function fokusStelle(L, i, aufErklaerung) {
    while (L[i] && L[i].tabIndex < 0 && !aufErklaerung) i++;
    if (L[i]) L[i].focus({ preventScroll: true });
  }
  // Fokus, den eine Aktion für nach dem Zeichnen bestellt hat: Reiter (Pfeiltasten) oder Feld („Gehe zu“)
  function fokusAuftrag(main) {
    if (S.fokusReiter) { var rt = main.querySelector('.reiter [data-go="' + S.fokusReiter + '"]'); S.fokusReiter = null; if (rt) rt.focus({ preventScroll: true }); }
    if (S.fokusZeile) { var fz = S.fokusZeile; S.fokusZeile = null; zeilenFokusSetzen(fz[0], fz[1], fz[2]); }
    if (S.fokusNach) { var ziel = fokusZiel(S.fokusNach); S.fokusNach = null; if (ziel) { ziel.focus({ preventScroll: true }); ziel.scrollIntoView({ block: 'center' }); } }
  }
  // „Gehe zu“ (U4): das Feld der Prüfung; fehlt es (z. B. Wert je Jahr), das nächste Feld darüber im Pfad, sonst das Detail der Auswahl
  function fokusZiel(p) {
    var main = $('#main'), teile = String(p).split('.');
    for (var n = teile.length; n >= 1; n--) {
      var el = main.querySelector('[data-p="' + teile.slice(0, n).join('.').replace(/"/g, '\\"') + '"]:not([disabled])');
      if (el) return el;
    }
    var knopf = document.getElementById(p); if (knopf) return knopf;
    var d = main.querySelector('.card.detail');
    if (d) { d.tabIndex = -1; return d; }
    return null;
  }
  var NACH_ZEICHNEN = {};

  function geheZu(view, sel) {
    if (!REG_BY[view]) view = 'start';
    if (sel !== undefined) S.sel[view] = sel;
    if (location.hash !== '#/' + view) history.pushState(null, '', '#/' + view);
    S.view = view; if (REG_BY[view].g) S.reiter[haupt(view)] = view;
    document.body.classList.remove('sb-auf'); $('#sb-backdrop').hidden = true;
    zeichne();
    $('#main').scrollTop = 0;
    if (view === 'uebernahme') mappeStillLesen();
  }
  window.addEventListener('popstate', function () { var v = (location.hash || '').replace(/^#\/?/, ''); S.view = REG_BY[v] ? v : 'start'; zeichne(); });

  // Verlauf als Liste: oben die rückgängig gemachten Schritte (wiederholbar), dann der aktuelle Stand, darunter die früheren Stände.
  // Ein Klick stellt den Stand nach dieser Änderung her (mehrere Schritte auf einmal).
  function zeichneVerlauf() {
    var U = S.undo, Rd = S.redo, MAX = 60, h = '', uhr = function (t) { return t ? new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : ''; };
    var zeile = function (e, n, kl) {
      var r = e.ort && REG_BY[e.ort.view];
      return '<button type="button" role="menuitem" class="vl ' + kl + '" data-act="verlauf" data-n="' + n + '"' + (n === 0 ? ' aria-current="true" disabled' : '') + '><b>' + esc(e.text || 'Änderung') + '</b><span>' + esc([r ? r.titel : '', uhr(e.zeit)].filter(Boolean).join(' · ')) + '</span></button>';
    };
    if (Rd.length) { h += '<div class="vl-kopf">Wiederholen bis …</div>'; for (var i = Math.max(0, Rd.length - MAX); i < Rd.length; i++) h += zeile(Rd[i], Rd.length - i, 'vor'); }
    h += '<div class="vl-kopf">' + (U.length ? 'Aktueller Stand und zurück bis …' : 'Aktueller Stand') + '</div>';
    for (var k = U.length - 1; k >= Math.max(0, U.length - MAX); k--) h += zeile(U[k], -(U.length - 1 - k), k === U.length - 1 ? 'jetzt' : 'zurueck');
    if (U.length > MAX) h += '<div class="vl-kopf">… ' + (U.length - MAX) + ' ältere Schritte</div>';
    else h += '<button type="button" role="menuitem" class="vl zurueck' + (U.length ? '' : ' jetzt') + '" data-act="verlauf" data-n="' + (-U.length) + '"' + (U.length ? '' : ' aria-current="true" disabled') + '><b>' + (S.undo.length >= 200 ? 'Ältester gespeicherter Schritt' : 'Ausgangsstand') + '</b><span>vor der ersten Änderung</span></button>';
    $('#vl-menu').innerHTML = h;
  }
  $('#dd-verlauf').addEventListener('toggle', function () { if (this.open) zeichneVerlauf(); });

  function zeichneKopf() {
    var r = REG_BY[S.view] || REG_BY.start;
    var gr = GRUPPEN.filter(function (x) { return x.id === r.g; })[0];
    if (r.teil) r = REG_BY[r.teil];
    $('#h-titel').innerHTML = r.n ? '<span class="num">' + r.n + '</span>' + esc(r.titel) : esc(r.titel);
    $('#h-titel').title = gr ? gr.titel + ' · Schritt ' + r.n : '';
    var t = titel(), k = S.P && S.P.kopf || {};
    $('#proj').innerHTML = S.P ? esc(t || 'Neue Kalkulation') + (k.kunde ? ' · ' + esc(k.kunde) : '') : '';
    $('#proj').title = S.P ? 'Projektbezeichnung ändern (Klick)' : '';
    $('#btn-undo').hidden = !S.undo.length; $('#btn-redo').hidden = !S.redo.length; zeichneStufe();
    var dv = $('#dd-verlauf'); dv.hidden = !S.undo.length && !S.redo.length; if (dv.hidden) dv.open = false; else if (dv.open) zeichneVerlauf();
    $('#btn-undo').title = 'Rückgängig' + (S.undo.length && S.undo[S.undo.length - 1].text ? ': ' + S.undo[S.undo.length - 1].text : '') + ' (Strg+Z)';
    var js = jahre(), sl = $('#jahr-sel'), soll = ['lz'].concat(js).join(',');
    if (sl.getAttribute('data-js') !== soll) {
      sl.innerHTML = '<option value="lz">Laufzeit</option>' + js.map(function (j) { return '<option value="' + j + '">' + j + '</option>'; }).join('');
      sl.setAttribute('data-js', soll);
    }
    sl.value = String(S.jahr);
    var sv = $('#saved');
    if (!S.P) { sv.textContent = ''; sv.className = 'saved'; }
    else if (S.dirty) { sv.textContent = 'Nicht gespeichert'; sv.className = 'saved dirty'; }
    else if (S.gespeichertUm) { sv.textContent = 'Gespeichert ' + S.gespeichertUm; sv.className = 'saved'; }
    else { sv.textContent = S.meta.datei ? 'Geöffnet: ' + S.meta.datei : 'Unverändert'; sv.className = 'saved'; }
    sv.title = S.P && S.dirty ? 'Nicht als Datei gespeichert; ein Entwurf liegt im Browser' : sv.textContent;
    // schmale Fenster blenden den Vermerk aus: der Speichern-Knopf trägt den Zustand mit (Punkt und Tooltip)
    var bs = $('#btn-save'); bs.classList.toggle('dirty', !!(S.P && S.dirty)); bs.title = (sv.title ? sv.title + ' – ' : '') + 'Kalkulation speichern (Strg+S)';
  }

  function zeichneNav() {
    var nav = $('#nav'), zaehl = {};
    (S.pruef || []).forEach(function (c) { if (!c.reg || c.ampel === 'info' || c.ampel === 'gruen') return; var k = REG_BY[c.reg] ? haupt(c.reg) : c.reg, z = zaehl[k] = zaehl[k] || { rot: 0, gelb: 0 }; z[c.ampel]++; });
    function eintrag(r, top) {
      var z = zaehl[r.id], badge = z && z.rot ? '<span class="badge rot" title="' + z.rot + ' Fehler">' + z.rot + '</span>' : (z && z.gelb ? '<span class="badge gelb" title="' + z.gelb + ' zu prüfen">' + z.gelb + '</span>' : '');
      var an = S.view === r.id || (REG_BY[S.view] && haupt(S.view) === r.id), ziel = S.reiter[r.id] && REG_BY[S.reiter[r.id]] ? S.reiter[r.id] : r.id;
      return '<button type="button" class="nav' + (top ? ' top' : '') + (an ? ' on' : '') + '" data-go="' + ziel + '"' + (an ? ' aria-current="page"' : '') + '>' +
        (r.n ? '<span class="n">' + r.n + '</span>' : '') + '<span class="t">' + esc(r.titel) + '</span>' + badge + '</button>';
    }
    var h = '<button type="button" class="sb-brand" data-go="start"><b>Kalkulationstool</b><span class="sb-ver">v' + esc(VERSION) + '</span><span class="tag">Kosten · Preise · Angebot</span></button>';
    h += eintrag(REG_BY.start, true);
    GRUPPEN.forEach(function (g) {
      // Fortschritt der Gruppe (U1): ein Punkt je Schritt, rot/gelb nach Prüfungen
      var rs = REG.filter(function (r) { return r.g === g.id && !r.teil && schrittSichtbar(r.id); }), am = S.P ? rs.map(function (r) { return schrittAmpel(r.id, true); }) : [];
      var nR = am.filter(function (a) { return a === 'rot'; }).length, nG = am.filter(function (a) { return a === 'gelb'; }).length;
      h += '<div class="nav-grp"><span>' + esc(g.titel) + '</span>' + (S.P ? '<span class="grp-pkt" aria-hidden="true">' + am.map(function (a) { return '<i class="' + (a || 'ok') + '"></i>'; }).join('') + '</span>' +
        '<span class="sr-only">' + (nR || nG ? [nR ? nR + ' Schritte mit Fehlern' : '', nG ? nG + ' zu prüfen' : ''].filter(Boolean).join(', ') : 'ohne Befund') + '</span>' : '') + '</div>';
      rs.forEach(function (r) { h += eintrag(r); });
    });
    h += '<div class="sb-sep"></div><button type="button" class="nav top" data-act="hilfe"><span class="t">Hilfe</span></button>' + eintrag(REG_BY.ueber, true);
    h += '<div class="sb-foot">Kalkulation und Preisbildung, lokal im Browser · Version ' + esc(VERSION) + '</div>';
    nav.innerHTML = h;
  }

  // ───── Kennzahlenleiste ─────
  function zelle(l, v, o) {
    o = o || {};
    return '<div class="ks-cell" role="button" tabindex="0" data-go="' + (o.go || 'pruefung') + '" title="' + esc(o.titel || l) + '"><span class="l">' + esc(l) + '</span><span class="v' + (o.farbe ? ' ' + o.farbe : '') + '">' + v + '</span>' +
      (o.s ? '<span class="s">' + o.s + '</span>' : '') + (o.d || '') + '</div>';
  }
  function paar(a, b) { return '<div class="ks-pair' + (b ? '' : ' ks-full') + '">' + a + (b || '') + '</div>'; }
  function kennzahlen(R, P) {
    // Werte für Leiste, Startseite und Prüfung; R/P ohne Angabe: Arbeitsstand
    var heuteStufe = null;
    if (!R) { if (!ok()) return null; R = S.R; P = S.P; heuteStufe = freigabeJetzt(); }
    if (!R || R.gesperrt) return null;
    var U = R.ueberleitung, L = R.laufzeitumsatz, js = R.jahre, lzJ = R.laufzeitMonate / 12;
    var kosten = 0, ag = [], fteB = 0, fteN = 0, j0 = S.jahr === 'lz' ? js[0] : +S.jahr;
    js.forEach(function (j) { kosten += kostenJahr(j, R); });
    R.personal.forEach(function (p) { var z = p.jahre[j0]; if (!z) return; if (p.herkunft === 'eigen') { fteB += z.fteBrutto || 0; fteN += z.fteNetto || 0; ag.push([z.agLohnStunde, z.fteBrutto]); } });
    var agS = summe(ag.map(function (x) { return x[1]; })), agM = agS ? summe(ag.map(function (x) { return x[0] * x[1]; })) / agS : null;
    var rot = U.zeilen.filter(function (z) { return z.ampel === 'rot'; }), luecke = -summe(rot.map(function (z) { return z.betrag; }));
    return { angebot: L.angebot, walkaway: L.walkaway, pa: L.angebot / lzJ, spanne: L.angebot - L.walkaway, marge: U.marge, margeW: U.margeWalkaway, ebita: U.ebita,
      ziel: U.zielWirksam, zielRoh: P.zielmarge, gp: U.gpMarge, gpW: U.gpMargeWalkaway, gpMin: P.gpMindest, gpUnter: U.gpUnterschritten, freigabe: heuteStufe || U.freigabe, kosten: kosten, kostenSicht: S.jahr === 'lz' ? kosten : kostenJahr(+S.jahr, R), fteB: fteB, fteN: fteN, ag: agM, jahrFte: j0,
      jahrDa: js.indexOf(j0) >= 0, luecke: luecke, rot: rot.length, kalkuliert: U.kalkuliert };
  }

  // ───── Abweichung zu einer Basis (U2, ENTSCHEIDUNGEN Nr. 36) ─────
  // Basis: zuletzt gespeichert/geöffnet, letzter eingefrorener Stand oder letzte gültig freigegebene Angebotsrunde
  var VGL_ARTEN = [['gespeichert', 'gespeichert'], ['stand', 'letzter Stand'], ['runde', 'letzte Runde'], ['aus', 'aus']];
  function vergleichsBasis(art) {
    art = art || S.vgl;
    if (art === 'aus' || !S.P) return null;
    if (art === 'gespeichert') {
      if (!S.gespeichertP) return { art: art, fehlt: 'Der Entwurf wurde noch nicht gespeichert' };
      return { art: art, key: S.gespeichertP, titel: 'zuletzt gespeichert' + (S.gespeichertUm ? ' (' + S.gespeichertUm + ')' : ' bzw. geöffnet'), P: function () { return JSON.parse(S.gespeichertP); }, opt: {} };
    }
    var L = (S.P.staende || []).filter(function (x) { return art === 'stand' || (x.freigabe && V.freigabeGueltig(x)); }), st = L[L.length - 1];
    if (!st) return { art: art, fehlt: art === 'stand' ? 'Noch kein Stand eingefroren' : 'Noch keine Runde freigegeben' };
    return { art: art, key: 'stand:' + st.id + ':' + st.pruefsumme, titel: (art === 'runde' ? 'Runde ' : 'Stand ') + '„' + (st.titel || st.id) + '“', P: function () { return st.eingaben; }, opt: { excel: st.excel }, stand: st };
  }
  function basisKennzahlen(b) {
    var key = b.key + '|' + S.jahr, c = S.vglCache;
    if (c && c.key === key) return c;
    var P = b.P(), R;
    try { R = K.rechne(P, b.opt); } catch (e) { R = null; }
    S.vglCache = { key: key, P: P, k: R && !R.gesperrt ? kennzahlen(R, P) : null };
    return S.vglCache;
  }
  // Abweichung als Zeile unter dem Wert: ▲/▼ mit Betrag, nichts bei unveränderter Kennzahl
  function dlt(a, b, art) {
    if (!istZahl(a) || !istZahl(b)) return '';
    var d = a - b, grenze = art === 'pp' ? 0.00005 : art === 'fte' ? 0.005 : art === 'h' ? 0.005 : 0.5;
    if (Math.abs(d) < grenze) return '';
    var t = art === 'pp' ? zahl(d * 100, 2) + ' Pp.' : art === 'fte' ? zahl(d, 2) : art === 'h' ? euro(d, 2) + '/h' : euroK(d);
    return '<span class="d" data-vz="' + (d > 0 ? '+' : '-') + '">' + (d > 0 ? '▲ +' : '▼ ') + t + '</span>';
  }
  var FREIGABE = { regulaer: 'regulär', pruefen: 'Zu prüfen', vertriebsleitung: 'Vertriebsleitung', geschaeftsfuehrung: 'Geschäftsführung', gesperrt: 'gesperrt' };
  // Der Zustand der Marge steht auch als Wort im Tooltip, nicht nur in der Markierung
  function gpFarbe(k) { return k.gpUnter ? 'amber' : ''; }
  function gpZustand(k) { return !istZahl(k.gpMin) ? 'Mindestwert nicht gesetzt' : k.gpUnter ? 'unter ' + pct(k.gpMin) + ', Freigabe nötig' : 'mindestens ' + pct(k.gpMin); }
  function gpTitel(k) { return 'Gross Profit = EBITA + HV + BU, vom angebotenen Umsatz; Walkaway ' + pct(k.gpW) + ' (' + gpZustand(k) + ')'; }
  function zielTitel(k) { return istZahl(k.zielRoh) ? 'Ziel-EBITA-Marge der Gesellschaft ' + pct(k.zielRoh) + ' + Risikozuschlag ' + pct(k.ziel - k.zielRoh) + ' vom Umsatz; das EBITA zieht den Risikozuschlag nicht ab' : 'Ziel-EBITA-Marge der Gesellschaft fehlt'; }
  function margeZustandWort(farbe) { return { red: ' – negativ', amber: ' – unter der Ziel-EBITA-Marge', green: ' – Ziel-EBITA-Marge erreicht' }[farbe] || ''; }
  // Kennzahlenstreifen über dem Arbeitsbereich bei eingeklappter Spalte (U17)
  function streifenHtml(k, D, farbeM, B, bk, anz) {
    var margeWort = margeZustandWort(farbeM);
    return '<div class="ks-streifen" role="region" aria-label="Kennzahlen">' +
      '<button type="button" class="kst" data-go="preisblatt" title="Laufzeitumsatz: Preise × Planmengen ' + esc(euro(k.angebot)) + '"><span class="l">Angebot</span><b>' + euroK(k.angebot) + '</b>' + D('angebot') + '</button>' +
      '<button type="button" class="kst" data-go="zuschlaege" title="EBITA vom Laufzeitumsatz' + (istZahl(k.ziel) ? ', Ziel-EBITA-Marge ' + esc(pct(k.ziel)) : '') + margeWort + '"><span class="l">EBITA</span><b class="' + farbeM + '">' + pct(k.marge) + '</b>' + D('marge', 'pp') + '</button>' +
      '<button type="button" class="kst" data-go="zuschlaege" title="' + esc(gpTitel(k)) + '"><span class="l">GP</span><b class="' + gpFarbe(k) + '">' + pct(k.gp) + '</b></button>' +
      '<button type="button" class="kst" data-go="pruefung" title="' + esc(k.freigabe.grund || '') + '"><span class="l">Freigabe</span><b class="' + (k.freigabe.stufe === 'gesperrt' ? 'red' : (k.freigabe.stufe === 'regulaer' ? 'green' : 'amber')) + '">' + esc(FREIGABE[k.freigabe.stufe] || k.freigabe.stufe) + '</b></button>' +
      (k.luecke > 0.5 ? '<button type="button" class="kst" data-go="verteilung"><span class="l">Nicht in Preisen</span><b class="red">' + euroK(k.luecke) + '</b></button>' : '') +
      (B ? '<button type="button" class="kst vgl" data-act="vgl-zeigen"' + (B.fehlt || !bk ? ' disabled' : '') + ' title="' + esc(B.fehlt || 'Abweichung zu ' + B.titel) + '"><span class="l">Abweichung</span><b>' + (B.fehlt ? '–' : !bk ? 'nicht rechenbar' : anz ? anz + ' geändert' : 'unverändert') + '</b></button>' : '') +
      '<button type="button" class="kst auf" data-act="leiste" aria-label="Alle Kennzahlen einblenden">Alle Kennzahlen ›</button></div>';
  }
  function zeichneKennzahlen() {
    var a = $('#status'), r = REG_BY[S.view] || REG_BY.start, zu = $('#shell').classList.contains('status-zu');
    var h = '<div class="reg-hilfe"><b>' + esc(r.n ? r.n + ' ' + r.titel : r.titel) + '</b>' + esc(r.hilfe || '') + '</div>';
    h += '<div class="st-head"><h2 class="st-title">Kennzahlen</h2><button type="button" class="st-tg" id="st-tg" data-act="leiste" aria-expanded="' + (!zu) + '" aria-label="Kennzahlenleiste ' + (zu ? 'ausklappen' : 'einklappen') + '" title="Kennzahlenleiste ' + (zu ? 'ausklappen' : 'einklappen') + '">' + (zu ? '‹' : '›') + '</button></div>';
    var k = S.P && hatEingaben() ? kennzahlen() : null;
    if (!k) {
      var g = S.R && S.R.gesperrt;
      h += '<div class="st-body ks-empty">' + (g ? '<h3 class="ks-group">Rechnung gesperrt</h3>' + paar(zelle('Fehler', '<span class="red">' + S.R.fehler.length + '</span>', { s: 'siehe Prüfungen' })) : '') +
        '<h3 class="ks-group">Angebot</h3>' + paar(zelle('Angebot', '–'), zelle('Walkaway', '–')) + '<h3 class="ks-group">Marge</h3>' + paar(zelle('EBITA', '–'), zelle('Ziel-EBITA-Marge', '–')) + '</div>';
      a.innerHTML = h; S.streifen = ''; return;
    }
    var farbeM = k.marge === null ? '' : (k.marge < 0 ? 'red' : (istZahl(k.ziel) ? (K.haeltZiel(k.marge, k.ziel) ? 'green' : 'amber') : ''));
    var margeWort = margeZustandWort(farbeM);
    var B = vergleichsBasis(), bk = B && !B.fehlt ? basisKennzahlen(B).k : null, D = function (f, art) { return bk && (f !== 'kostenSicht' || bk.jahrDa) && !(art === 'jahr' && (!bk.jahrDa || !k.jahrDa)) ? dlt(k[f], bk[f], art === 'jahr' ? undefined : art) : ''; };
    var Dj = function (f, art) { return bk && bk.jahrDa && k.jahrDa ? dlt(k[f], bk[f], art) : ''; };
    h += '<div class="st-body">';
    var anz = bk ? ['angebot', 'walkaway', 'marge', 'margeW', 'kostenSicht', 'luecke'].filter(function (f) { return D(f, f.indexOf('marge') === 0 ? 'pp' : undefined); }).length + ['fteB', 'ag'].filter(function (f) { return Dj(f, f === 'ag' ? 'h' : 'fte'); }).length : 0;
    h += '<div class="ks-vgl"><label for="ks-basis">Abweichung zu</label><select id="ks-basis">' + VGL_ARTEN.map(function (x) { return '<option value="' + x[0] + '"' + (S.vgl === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
      (B ? '<button type="button" class="ks-vgl-st" data-act="vgl-zeigen" title="' + esc(B.fehlt || 'Geänderte Eingaben und Kennzahlen gegenüber ' + B.titel) + '"' + (B.fehlt || !bk ? ' disabled' : '') + '>' +
        (B.fehlt ? esc(B.fehlt) : !bk ? 'Basis nicht rechenbar' : anz ? anz + ' Kennzahl' + (anz === 1 ? '' : 'en') + ' geändert' : 'unverändert') + '</button>' : '') + '</div>';
    // U17 (ENTSCHEIDUNGEN Nr. 39): Ist die Spalte eingeklappt, steht oben im Arbeitsbereich ein Streifen mit den wichtigsten Kennzahlen
    S.streifen = zu ? streifenHtml(k, D, farbeM, B, bk, anz) : '';
    h += '<h3 class="ks-group">Angebot</h3>' + paar(zelle('Angebot', euroK(k.angebot), { go: 'preisblatt', s: 'Laufzeit · ' + euroK(k.pa) + ' p. a.', titel: 'Laufzeitumsatz: Preise × Planmengen ' + euro(k.angebot), d: D('angebot') }),
      zelle('Walkaway', euroK(k.walkaway), { go: 'zuschlaege', s: 'Spanne ' + euroK(k.spanne), titel: 'Umsatz ohne Verhandlungsaufschlag ' + euro(k.walkaway), d: D('walkaway') }));
    h += '<h3 class="ks-group">Marge</h3>' + paar(zelle('EBITA', pct(k.marge), { farbe: farbeM, go: 'zuschlaege', s: euroK(k.ebita), titel: 'EBITA vom Laufzeitumsatz (mit Verhandlungsaufschlag)' + margeWort, d: D('marge', 'pp') }),
      zelle('Walkaway', pct(k.margeW), { go: 'zuschlaege', s: 'EBITA ohne Verhandlung', d: D('margeW', 'pp') }));
    h += paar(zelle('GP-Marge', pct(k.gp), { go: 'zuschlaege', s: 'EBITA + HV + BU', titel: gpTitel(k), d: D('gp', 'pp') }),
      zelle('GP Walkaway', pct(k.gpW), { farbe: gpFarbe(k), go: 'projekt', s: gpZustand(k), titel: gpTitel(k), d: D('gpW', 'pp') }));
    var fgAlt = bk && bk.freigabe.stufe !== k.freigabe.stufe ? '<span class="d">vorher ' + esc(FREIGABE[bk.freigabe.stufe] || bk.freigabe.stufe) + '</span>' : '';
    h += paar(zelle('Ziel-EBITA-Marge', istZahl(k.ziel) ? zielWert(k.zielRoh, k.ziel) : '–', { farbe: istZahl(k.ziel) ? '' : 'amber', go: 'projekt', titel: zielTitel(k), s: istZahl(k.ziel) ? zielText(k.marge, k.ziel) : 'nicht gesetzt' }),
      zelle('Freigabe', esc(FREIGABE[k.freigabe.stufe] || k.freigabe.stufe), { farbe: k.freigabe.stufe === 'gesperrt' ? 'red' : (k.freigabe.stufe === 'regulaer' ? 'green' : 'amber'), go: 'pruefung', s: esc(k.freigabe.grund), titel: k.freigabe.grund, d: fgAlt }));
    h += '<h3 class="ks-group">Kosten · ' + (S.jahr === 'lz' ? 'Laufzeit' : S.jahr) + '</h3>' + paar(zelle('Selbstkosten', euroK(k.kostenSicht), { go: 'zuschlaege', titel: 'Selbstkosten des Projekts: Kosten aller Kostenpositionen, ohne Umlagen für Hauptverwaltung, Business Unit und Niederlassung', d: D('kostenSicht') }),
      zelle('FTE brutto', zahl(k.fteB, 2), { go: 'personal', s: k.jahrFte + ' · netto ' + zahl(k.fteN, 2), d: Dj('fteB', 'fte') }));
    h += paar(zelle('AG-Lohn Ø', k.ag === null ? '–' : euro(k.ag, 2) + '/h', { go: 'personal', s: 'direktes Personal ' + k.jahrFte + ', nach FTE gewichtet', d: Dj('ag', 'h') }),
      zelle('Nicht in Preisen', k.luecke > 0.5 ? euroK(k.luecke) : '0 €', { farbe: k.luecke > 0.5 ? 'red' : '', go: 'verteilung', s: k.rot ? k.rot + ' Fehlerzeile' + (k.rot === 1 ? '' : 'n') : 'alles verteilt', titel: 'Umsatz, der in keinem Preis steckt (Fehlerzeilen der Überleitung)', d: D('luecke') }));
    h += '</div>';
    a.innerHTML = h;
  }
  // Änderungen gegenüber der Basis: Kennzahlen und geänderte Eingaben (Pfade wie im Vergleich der Angebotsrunden)
  function zeigeVergleich() {
    var B = vergleichsBasis(); if (!B || B.fehlt) return;
    var c = basisKennzahlen(B), k = kennzahlen(), bk = c.k; if (!k || !bk) return;
    var E = aendTabelle(c.P, S.P, 'Basis', 'Arbeitsstand', 80);
    var zeile = function (l, a, b, f, df) { return '<tr><td>' + l + '</td><td class="z">' + f(a) + '</td><td class="z">' + f(b) + '</td><td class="z">' + (istZahl(a) && istZahl(b) ? df(b - a) : '–') + '</td></tr>'; };
    var eu = function (v) { return euro(v); }, ev = function (d) { return euroVz(d); }, pp = function (d) { return ppVz(d); };
    var h = '<p class="hinweis">Basis: ' + esc(B.titel) + '. Abweichung = Arbeitsstand − Basis.</p><div class="tw"><table class="tb"><thead><tr><th>Kennzahl</th><th class="z">Basis</th><th class="z">Arbeitsstand</th><th class="z">Abweichung</th></tr></thead><tbody>' +
      zeile('Angebot (Laufzeit)', bk.angebot, k.angebot, eu, ev) + zeile('Walkaway', bk.walkaway, k.walkaway, eu, ev) + zeile('EBITA-Marge', bk.marge, k.marge, pct, pp) +
      zeile('EBITA', bk.ebita, k.ebita, eu, ev) + zeile('Selbstkosten (' + (S.jahr === 'lz' ? 'Laufzeit' : S.jahr) + ')', bk.kostenSicht, k.kostenSicht, eu, ev) + zeile('Nicht in Preisen', bk.luecke, k.luecke, eu, ev) +
      '</tbody></table></div><h4 style="margin:12px 0 6px">Geänderte Eingaben (' + E.anzahl + ')</h4>' + E.html;
    frage('Abweichung zu ' + B.titel, h, [{ wert: true, text: 'Schließen', prim: true }]);
  }
  function kostenJahr(j, R) { R = R || S.R; var s = 0; K.BLOECKE.forEach(function (b) { s += R.bloecke[b][j] ? R.bloecke[b][j].kosten : 0; }); var o = R.ueberleitung.optionen; return o && o.jeJahr[j] ? s - o.jeJahr[j].kosten : s; }
  function hatEingaben() { var P = S.P; return !!P && ['personal', 'overhead', 'capex', 'positionen', 'preise'].some(function (l) { return (P[l] || []).length; }); }

  function zeichneFuss() {
    var b = $('#fs-amp'), q = qualitaet();
    b.className = 'fs-amp amp-' + q.stufe;
    b.innerHTML = '<span class="fs-label">Qualitätsstatus</span><b>' + esc(q.text) + '</b><span class="grund">' + esc(q.grund) + '</span>';
  }

  // ───── Suche ─────
  function suchTreffer(q) {
    q = q.trim().toLowerCase(); if (!q) return [];
    var t = [];
    // X3: eine Zahl springt zum Schritt dieser Nummer („/ 7 Enter“)
    if (/^\d{1,2}$/.test(q)) REG.filter(function (r) { return !r.teil && r.n === +q && schrittSichtbar(r.id); }).forEach(function (r) { t.push({ text: r.titel, wo: 'Schritt ' + r.n, view: r.id }); });
    // Reihenfolge (Abnahme Tastatur): Titel beginnt mit der Eingabe, Titel enthält sie, nur die Beschreibung enthält sie; Enter nimmt den ersten
    var rang = function (r) { var ti = r.titel.toLowerCase(); return ti.indexOf(q) === 0 ? 0 : ti.indexOf(q) > 0 ? 1 : 2; };
    REG.concat([REG_BY.start, REG_BY.ueber]).filter(function (r) { return (r.titel + ' ' + (r.kurz || '')).toLowerCase().indexOf(q) >= 0; })
      .map(function (r, i) { return { r: r, k: rang(r) * 1000 + i }; }).sort(function (x, y) { return x.k - y.k; })
      .forEach(function (o) { var r = o.r; t.push({ text: r.titel, wo: r.n ? 'Schritt ' + r.n : '', view: r.id }); });
    if (S.P) {
      var L = [['preise', 'preise', 'Preisbaustein'], ['personal', 'personal', 'Personal'], ['overhead', 'overhead', 'Indirekte Personalkosten'], ['capex', 'capex', 'Investition']];
      L.forEach(function (l) { (S.P[l[0]] || []).forEach(function (x) { if (String(x.name || x.id).toLowerCase().indexOf(q) >= 0) t.push({ text: x.name || x.id, wo: l[2], view: l[1], sel: x.id }); }); });
      (S.P.positionen || []).forEach(function (x) { if (String(x.name || x.id).toLowerCase().indexOf(q) >= 0) t.push({ text: x.name || x.id, wo: TEXTE.block[x.block] || x.block, view: x.block, sel: x.id }); });
    }
    return t.slice(0, 12);
  }
  function zeigeSuche() {
    var q = $('#q').value, pop = $('#qs-pop'), t = suchTreffer(q);
    if (!q.trim()) { pop.hidden = true; $('#q').setAttribute('aria-expanded', 'false'); return; }
    pop.innerHTML = t.length ? t.map(function (x, i) { return '<button type="button" role="option" class="' + (i === 0 ? 'on' : '') + '" data-go="' + x.view + '"' + (x.sel ? ' data-sel="' + esc(x.sel) + '"' : '') + '>' + esc(x.text) + '<span>' + esc(x.wo) + '</span></button>'; }).join('') : '<div class="leer">Nichts gefunden</div>';
    pop.hidden = false; $('#q').setAttribute('aria-expanded', 'true');
  }

  // ───── Ereignisse ─────
  // Zahlenfeld lesen und rechnen: „+10 %“ und „*2“ beziehen sich auf den geltenden Wert; in Mengen ist ein Punkt immer ein Tausenderpunkt
  function geltenderWert(el) {
    var v = hole(S.P, el.getAttribute('data-p')), vl = el.getAttribute('data-vl');
    if (v === undefined && vl) v = hole(S.P, vl);
    return !istZahl(v) ? null : el.getAttribute('data-t') === 'pct' ? v * 100 : v;
  }
  function liesZahlFeld(el, t, roh) {
    var r = ZF.feld(roh, geltenderWert(el), { prozent: t === 'pct', relativ: t !== 'pct', menge: t === 'ganz' || /^preise\.\d+\.(mengen|mindestmengen)\b/.test(el.getAttribute('data-p') || ''), einheit: ZF.umfeld(el) });
    if (r.fehler || r.leer) return { fehler: r.fehler };
    return { wert: t === 'pct' ? Math.round(r.wert * 1e8) / 1e10 : t === 'ganz' ? Math.round(r.wert) : r.wert };
  }
  ZF.anzeige(window, 'input[inputmode="decimal"]');
  function liesEingabe(el, text) {
    var t = el.getAttribute('data-t'), roh = text !== undefined ? text : (el.type === 'checkbox' ? el.checked : el.value), v;
    if (t === 'bool') v = el.hasAttribute('data-std-ja') ? (roh ? undefined : false) : (roh ? true : undefined);
    else if (t === 'text' || t === 'textlang' || t === 'datum') v = String(roh).trim() === '' ? undefined : String(roh).trim();
    else if (t === 'wahl') v = roh === '' ? undefined : roh;
    else if (t === 'textzahl') { var n = liesZahl(roh); v = String(roh).trim() === '' ? undefined : (istZahl(n) && /^\s*\d+\s*$/.test(roh) ? n : String(roh).trim()); }
    else {
      var z = liesZahlFeld(el, t, roh); if (z.fehler) return z;
      v = z.wert;
      // Wertebereich aus dem Schema der Projektakte: falsche Werte gar nicht erst annehmen
      var d = istZahl(v) && SC.feldAn ? SC.feldAn(el.getAttribute('data-p')) : null, zeig = function (x) { return t === 'pct' ? zahl(x * 100, 2) + ' %' : zahl(x, 2); };
      if (d && d.min !== undefined && v < d.min) return { fehler: zeig(v) + ' ist zu klein (mindestens ' + zeig(d.min) + ')' };
      if (d && d.max !== undefined && v > d.max) return { fehler: zeig(v) + ' ist zu groß (höchstens ' + zeig(d.max) + ')' };
      if (d && d.groesser !== undefined && !(v > d.groesser)) return { fehler: zeig(v) + ': muss größer als ' + zeig(d.groesser) + ' sein' };
    }
    return { wert: v };
  }
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'jahr-sel') { S.jahr = el.value === 'lz' ? 'lz' : +el.value; zeichne(); return; }
    if (el.id === 'ks-basis') { S.vgl = el.value; try { localStorage.setItem(VGL_KEY, S.vgl); } catch (x) { /* */ } zeichneKennzahlen(); var f = $('#ks-basis'); if (f) f.focus(); return; }
    if (el.id === 'file-open') { if (el.files && el.files[0]) oeffneDatei(el.files[0]); el.value = ''; return; }
    if (el.id === 'file-ue') { if (el.files && el.files[0]) ladeUebergabeDatei(el.files[0]); el.value = ''; return; }
    if (!el.hasAttribute('data-p') || !S.P) return;
    el.uebernommen = el.value;   // U12: dieser Stand ist gelesen; beim Neuzeichnen nicht als offene Eingabe übertragen
    var r = liesEingabe(el);
    if (r.fehler) { el.classList.add('fehl'); melde(r.fehler); return; }
    el.classList.remove('fehl');
    var p = el.getAttribute('data-p'), vl = el.getAttribute('data-vl'), lbl = el.getAttribute('aria-label') || (el.id && $('label[for="' + el.id + '"]') ? textOhneTipp($('label[for="' + el.id + '"]')) : '');
    var alt = hole(S.P, p); if ((alt === undefined || alt === null) && vl && typeof hole(S.P, vl) === 'number') alt = hole(S.P, vl);
    aendere(function (P) { setzeFeld(P, el, r.wert); }, lbl ? lbl.trim() + ': ' + wertText(el, alt) + ' → ' + wertText(el, r.wert) : '');
  });
  // Strg+S mitten in der Eingabe: Der getippte Wert gehört mit in die Datei. Verlassen löst die Übernahme aus, danach steht die Schreibmarke wieder im Feld
  function eingabeAbschliessen(el) {
    if (!el || !el.hasAttribute || !el.hasAttribute('data-p') || !/INPUT|TEXTAREA/.test(el.tagName) || el.value === el.defaultValue) return;
    var p = el.getAttribute('data-p'); el.blur();
    var neu = document.contains(el) ? el : $$('#main [data-p]').filter(function (x) { return x.getAttribute('data-p') === p; })[0];
    if (neu) neu.focus();
  }
  // Wert eines Eingabefelds in die Projektakte schreiben (auch für Ausfüllen und Einfügen mehrerer Felder in einem Schritt)
  function setzeFeld(P, el, wert) {
    var p = el.getAttribute('data-p'), vl = el.getAttribute('data-vl');
    if (vl) {
      var m = hole(P, vl);
      // Einzelwert in Jahreswerte auflösen: „wie Vorjahr“ braucht nur das Startjahr, Sätze (data-jall) alle Jahre, weil ein leeres
      // Jahr dort wie die nächste Stufe gilt
      if (typeof m === 'number') { var o = {}, all = el.getAttribute('data-jall'); (all ? all.split(',') : [el.getAttribute('data-j0')]).forEach(function (j) { o[j] = m; }); setze(P, vl, o); }
    }
    setze(P, p, wert); vtVonHand(P, pfad(p));
    if (el.hasAttribute('data-nach')) NACH_AENDERUNG[el.getAttribute('data-nach')](P, p, wert);
  }
  // Gewichte und Anteile von Hand: Die Verteilung gilt dann als eigene, die nächste Übernahme aus dem Prozesszeitentool ersetzt sie nicht mehr
  function vtVonHand(P, p) { if (p[0] === 'verteilung' && (p[2] === 'treiber' || p[2] === 'anteile')) delete ((P.verteilung || {})[p[1]] || {}).quelle; }
  var NACH_AENDERUNG = {};
  // Wert für Verlauf und Meldung, wie ihn das Feld zeigt: Prozent mit %, Euro mit €, Auswahl mit ihrem Text, leer als „leer“
  function wertText(el, v) {
    var t = el.getAttribute('data-t') || (el.type === 'checkbox' ? 'bool' : 'text');
    if (v === undefined || v === null || v === '') return el.placeholder && /\d/.test(el.placeholder) && /^(pct|zahl|euro|ganz)$/.test(t) ? el.placeholder + (t === 'pct' ? ' %' : t === 'euro' ? ' €' : '') + ' (Vorgabe)' : 'leer';
    if (t === 'bool' || typeof v === 'boolean') return v ? 'ja' : 'nein';
    if (typeof v === 'object') return 'je Jahr';
    if (t === 'wahl' && el.options) { for (var i = 0; i < el.options.length; i++) if (el.options[i].value === String(v)) return el.options[i].textContent.trim(); return String(v); }
    if (t === 'datum') return datumDe(v);
    var w = zeigWert(v, t);
    if (t === 'textlang' || t === 'text') w = kuerze(String(w), 40);
    return w + (t === 'pct' ? ' %' : t === 'euro' ? ' €' : '');
  }
  // U13: Enter übernimmt die Eingabe und springt in Tabellen eine Zeile tiefer in dieselbe Spalte, Umschalt+Enter eine höher (wie Excel);
  // außerhalb von Tabellen wie Tab zum nächsten Feld. In der letzten Zeile bleibt der Fokus im Feld.
  function spalteVon(td) { var x = 0; for (var c = td.previousElementSibling; c; c = c.previousElementSibling) x += c.colSpan || 1; return x; }
  // Felder in einem zugeklappten Block haben eine Fläche, lassen sich aber nicht ansteuern
  function sichtbar(e) { return e.checkVisibility ? e.checkVisibility() : e.offsetParent !== null; }
  function feldIn(td) { var f = td && td.querySelector('input:not([type=hidden]):not([disabled]), select:not([disabled])'); return f && f.offsetParent !== null ? f : null; }
  function zelleBei(tr, x) { for (var c = tr.firstElementChild, a = 0; c; c = c.nextElementSibling) { var w = c.colSpan || 1; if (x >= a && x < a + w) return c; a += w; } return null; }
  function enterZiel(el, rueck) {
    var td = el.closest('td, th'), tr = el.closest('tr'), tab = el.closest('table');
    if (td && tr && tab) {
      var zeilen = Array.prototype.slice.call(tab.rows), x = spalteVon(td), i = zeilen.indexOf(tr);
      for (var k = i + (rueck ? -1 : 1); k >= 0 && k < zeilen.length; k += rueck ? -1 : 1) {
        if (zeilen[k].closest('table') !== tab) continue;
        var f = feldIn(zelleBei(zeilen[k], x)); if (f) return f;
      }
      return null;
    }
    var main = $('#main'), alle = Array.prototype.filter.call(main.querySelectorAll('input:not([type=hidden]), select, textarea'), function (f) { return !f.disabled && sichtbar(f) && f.tabIndex >= 0; });
    var j = alle.indexOf(el); return j < 0 ? null : alle[j + (rueck ? -1 : 1)] || null;
  }
  document.addEventListener('keydown', function (e) {
    var el = e.target;
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey && el.tagName === 'INPUT' && el.hasAttribute('data-p') && (el.type === 'text' || el.type === 'date')) {
      e.preventDefault();
      var ziel = enterZiel(el, e.shiftKey);
      el.blur();
      if (ziel && document.contains(ziel)) { ziel.focus(); if (ziel.select) ziel.select(); } else el.focus();
    }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(el.tagName)) { e.preventDefault(); $('#q').focus(); }
    // Alt+N: neuer Eintrag in dieser Ansicht (erster sichtbarer Knopf „+ …“); der Fokus geht in sein Namensfeld (Abnahme Tastatur)
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'n' || e.key === 'N') && S.P && !$('#dlg').open) {
      var neu = Array.prototype.filter.call(document.querySelectorAll('#main [data-act$="-neu"]'), function (b) { return b.offsetParent !== null && !b.disabled && /^\+/.test(b.textContent.trim()); })[0];
      if (neu) { e.preventDefault(); neu.click(); }
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      // In einem Feld mit ungespeicherter Eingabe gilt das Rückgängig des Browsers; sonst das der Kalkulation
      var k = e.key.toLowerCase(), nativ = /INPUT|TEXTAREA/.test(el.tagName) && !(el.hasAttribute('data-p') && el.value === el.defaultValue);
      if (k === 'k') { e.preventDefault(); $('#q').focus(); $('#q').select(); }
      else if (k === 's') { e.preventDefault(); eingabeAbschliessen(el); speichern(); }
      else if (k === 'z' && !nativ) { e.preventDefault(); if (e.shiftKey) wiederholen(); else rueckgaengig(); }
      else if (k === 'y' && !nativ) { e.preventDefault(); wiederholen(); }
    }
    if (e.key === 'Escape') { $$('details.dd[open]').forEach(function (d) { d.open = false; }); $('#qs-pop').hidden = true; }
    if ((e.key === 'Enter' || e.key === ' ') && el.classList.contains('ks-cell')) { e.preventDefault(); el.click(); }
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-go],[data-act]');
    $$('details.dd[open]').forEach(function (d) { if (!d.contains(e.target)) d.open = false; });
    if (!e.target.closest('.qs')) $('#qs-pop').hidden = true;
    if (!t) return;
    if (t.closest('.dd-menu') && t.getAttribute('data-act') !== 'dd-gruppe') { var dd = t.closest('details.dd'); if (dd) dd.open = false; }
    if (t.hasAttribute('data-go')) {
      // Eingabefeld in einer Zeile, die zur Position führt (U19): der Klick gilt dem Feld
      if (t.tagName === 'TR' && e.target.closest('input, select, textarea, label')) return;
      e.preventDefault();
      if (t.closest('.qs-pop')) { $('#q').value = ''; $('#qs-pop').hidden = true; }
      S.fokusNach = t.getAttribute('data-feld') || null;
      geheZu(t.getAttribute('data-go'), t.hasAttribute('data-sel') ? t.getAttribute('data-sel') : undefined);
      return;
    }
    // Eingabefeld in einer wählbaren Zeile (Mengen der Preisbausteine): der Klick gilt dem Feld, nicht der Auswahl
    if (t.tagName === 'TR' && e.target.closest('input, select, textarea, label')) return;
    var act = t.getAttribute('data-act'), f = AKTIONEN[act];
    if (f) { e.preventDefault(); f(t, e); }
  });
  var AKTIONEN = {
    'vgl-zeigen': zeigeVergleich,
    undo: rueckgaengig, redo: wiederholen, verlauf: function (t) { var n = +t.getAttribute('data-n'); if (n) verlaufGehe(n); },
    leiste: function () {
      var s = $('#shell'); s.classList.toggle('status-zu'); try { localStorage.setItem(LEISTE_KEY, s.classList.contains('status-zu') ? 'zu' : 'auf'); } catch (e) { /* */ }
      // ganz neu zeichnen: der Kennzahlenstreifen im Arbeitsbereich (U17) kommt oder geht mit der Spalte; der Fokus bleibt am Schalter der Spalte
      zeichneJetzt(); var t = $('#st-tg'); if (t) t.focus();
    },
    sel: function (t) { var v = t.getAttribute('data-view') || S.view, id = t.getAttribute('data-id'); S.sel[v] = S.sel[v] === id && t.hasAttribute('data-toggle') ? undefined : id; zeichne(); },
    zu: function (t) { S.sel[t.getAttribute('data-view') || S.view] = undefined; zeichne(); }
  };
  $('#sb-toggle').addEventListener('click', function () {
    if (window.matchMedia('(max-width: 1024px)').matches) { var auf = document.body.classList.toggle('sb-auf'); $('#sb-backdrop').hidden = !auf; }
    else document.body.classList.toggle('sb-zu');
  });
  $('#sb-backdrop').addEventListener('click', function () { document.body.classList.remove('sb-auf'); $('#sb-backdrop').hidden = true; });
  $('#q').addEventListener('input', zeigeSuche);
  $('#q').addEventListener('keydown', function (e) {
    var pop = $('#qs-pop'), bs = $$('button', pop), i = bs.findIndex(function (b) { return b.classList.contains('on'); });
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!bs.length) return; if (i >= 0) bs[i].classList.remove('on'); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length; bs[i].classList.add('on'); }
    if (e.key === 'Enter' && i >= 0) { e.preventDefault(); bs[i].click(); $('#q').blur(); }
  });
  // Projektbezeichnung im Kopf: Klick macht daraus ein Eingabefeld
  $('#proj').addEventListener('click', function () {
    if (!S.P || $('#proj input')) return;
    var p = $('#proj'), alt = (S.P.kopf && S.P.kopf.name) || '';
    p.innerHTML = '<input type="text" aria-label="Projektbezeichnung" value="' + esc(alt) + '">';
    var i = p.querySelector('input'); i.focus(); i.select();
    var fertig = function (uebernehmen) { var v = i.value.trim(); i.onblur = null; if (uebernehmen && v !== alt) aendere(function (P) { setze(P, 'kopf.name', v || undefined); }, 'Projektbezeichnung geändert'); else zeichneKopf(); };
    i.onblur = function () { fertig(true); };
    i.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); fertig(true); } if (e.key === 'Escape') { e.preventDefault(); fertig(false); } };
  });
