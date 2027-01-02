  /* Prüfungen mit Ampel (Schema, Kern, Überleitung, Regeln der Oberfläche), Qualitätsstatus und Freigabe. */
  function regVon(t) {
    var m = /^positionen\[(\d+)\]/.exec(t), mp = /^Position (.+?):/.exec(t);
    if (m && S.P.positionen && S.P.positionen[+m[1]]) return S.P.positionen[+m[1]].block;
    if (mp) { var x = (S.P.positionen || []).filter(function (p) { return (p.name || p.id) === mp[1]; })[0]; if (x) return x.block; }
    var regeln = [
      [/^(zeitraum|kopf|annahmen|preisregel|preisformel|angebot|anlauf|zielmarge|risikoschwelle|stammdatenStand)\b|^(Zeitraum|Angebot|Preisregel|Anlauf)|Angebotswährung|^Optionszeitraum/, 'projekt'],
      [/^(zielvorgaben)\b/, 'ziele'],
      [/^(risiko)\b|^Risiko|^Spanne/, 'risiko'],
      [/^(varianten)\b/, 'varianten'],
      [/^(staende|ergebnis)\b|^Stand /, 'staende'],
      [/^(kundenformat)\b|^Kostenausweis/, 'angebot'],
      [/^(kalender|lohn)\b|Feiertage/, 'kalender'],
      [/^(schichtmodelle|schichtzonen)\b|^Schichtmodell/, 'schicht'],
      [/^(saetze|nlVorschlag)\b|^Sätze/, 'zuschlaege'],
      [/^(verteilung)\b|^Verteilung|^Fixanteil|keinem Preisbaustein zugeordnet/, 'verteilung'],
      [/^(implementierung)\b|^Implementierung|^Vertragsende/, 'impl'],
      [/^(personal)\b|^Personal|Brutto-FTE|Einsatzstunden/, 'personal'],
      [/^(overhead)\b|^Indirekte Personalkosten/, 'overhead'],
      [/^(capex|kapital)\b|^Investition|ROCE/, 'capex'],
      [/^(preise)\b|^Preisbaustein|^Alternativgruppe|Bandpreise|Bezug/, 'preise']
    ];
    for (var i = 0; i < regeln.length; i++) if (regeln[i][0].test(t)) return regeln[i][1];
    // Hinweise des Kerns, die mit dem Namen einer Zeile beginnen („Lager FTE 2029: wie Vorjahr übernommen“)
    var L = [['personal', 'personal'], ['overhead', 'overhead'], ['capex', 'capex'], ['preise', 'preise'], ['positionen', null]];
    for (var a = 0; a < L.length; a++) {
      var zeile = (S.P[L[a][0]] || []).filter(function (y) { return t.indexOf((y.name || y.id) + ' ') === 0; })[0];
      if (zeile) return L[a][1] || zeile.block;
    }
    return 'pruefung';
  }
  // Ort einer Prüfung (U4, ENTSCHEIDUNGEN Nr. 36): Feld (data-p) und Eintrag der Liste, damit „Gehe zu“ den Fokus setzt und das Feld
  // den Hinweis trägt. Schemafehler beginnen mit dem Pfad („personal[0] (Lager).zulage: …“), Fehler des Kerns mit Art und Namen
  // („Personal Lager: Lohngruppe fehlt“); Schlüsselwörter danach wählen das Feld im Detail.
  var ORT_LISTEN = [['personal', /^(Personal|Fremdpersonal) /], ['overhead', /^Indirekte Personalkosten /], ['capex', /^Investition /], ['positionen', /^Position /], ['preise', /^Preisbaustein /]];
  var ORT_FELDER = [[/Lohngruppe/, 'lg'], [/Schichtmodell/, 'schichtmodell'], [/Stundensatz/, 'stundensatz'], [/Einsatzstunden/, 'stunden'], [/Brutto-FTE/, 'fteBrutto'], [/FTE/, 'fteNetto'],
    [/Jahresgehalt/, 'jahresgehalt'], [/Zulage/, 'zulage'], [/Stückpreis|Preis je Monat/, 'preis'], [/Menge/, 'menge'], [/Abschreibung/, 'vonJahr'], [/Name|Bezeichnung/, 'name']];
  function ortVon(t) {
    var P = S.P, i = t.indexOf(': ');
    if (i > 0) {
      var pfad = t.slice(0, i).replace(/ \([^)]*\)/g, '');
      if (/^[a-z][A-Za-z0-9_]*(\[\d+\]|\.[A-Za-z0-9_-]+)*$/.test(pfad)) {
        var feld = pfad.replace(/\[(\d+)\]/g, '.$1'), seg = feld.split('.'), x = Array.isArray(P[seg[0]]) && /^\d+$/.test(seg[1] || '') ? P[seg[0]][+seg[1]] : null;
        // lesbar statt Pfad: „Lager · Zulage je Stunde in €/h: -1 liegt unter 0“
        var d = SC.feldAn(feld), name = x ? String(x.name || x.id || '') : '', lbl = d && d.text ? String(d.text).split(/ \(|, /)[0] : '';
        return { feld: feld, sel: x && x.id !== undefined ? x.id : undefined, anzeige: lbl ? (name && seg.length > 2 ? name + ' · ' : '') + lbl + t.slice(i) : undefined };
      }
    }
    for (var a = 0; a < ORT_LISTEN.length; a++) {
      var L = P[ORT_LISTEN[a][0]] || [], rest = t.replace(ORT_LISTEN[a][1], '');
      if (rest === t && a > 0) continue;
      for (var k = 0; k < L.length; k++) {
        var nm = String(L[k].name || L[k].id);
        if (rest.indexOf(nm + ':') === 0 || rest.indexOf(nm + ' ') === 0) {
          var nach = rest.slice(nm.length), f = ORT_FELDER.filter(function (z) { return z[0].test(nach); })[0];
          return { feld: f ? ORT_LISTEN[a][0] + '.' + k + '.' + f[1] : undefined, sel: L[k].id };
        }
      }
    }
    return {};
  }
  // Feld → schwerste Prüfung (rot vor gelb), für Rand und Hinweis am Feld
  function feldKarte(liste) {
    var m = {};
    (liste || []).forEach(function (c) {
      if (!c.feld || (c.ampel !== 'rot' && c.ampel !== 'gelb')) return;
      if (!m[c.feld] || (m[c.feld].ampel === 'gelb' && c.ampel === 'rot')) m[c.feld] = c;
    });
    return m;
  }
  var INFO_HINWEISE = [/wie Vorjahr übernommen$/, /^Anlauf wirkt nicht auf Funktionen aus dem Prozesszeitentool/, /^Fixanteil von Hand gesetzt/, /^Überleitung: /];
  function gpPruefung(P, add) {
    if (typeof P.gpMindest !== 'number') add('info', 'Mindest-GP-Marge fehlt: Der Walkaway wird nicht geprüft; Wert der Gesellschaft unter Projekt & Zeitraum eintragen', 'projekt', 'Regel', { feld: 'gpMindest' });
  }
  // Nutzungsdauer länger als der Vertrag ohne Angabe zur Verwertung: Der Kern leitet „Weiterverwendung“ ab, der Rest steckt nicht im Angebot
  function restbuchwertPruefung(P, add) {
    ((S.R && S.R.capex) || []).forEach(function (r) {
      var i = (P.capex || []).findIndex(function (c) { return c.id === r.id; }), c = P.capex[i];
      if (!c || c.verwertung || !(r.restbuchwert >= 1)) return;
      add('gelb', (c.name || c.id) + ': ' + euro(r.restbuchwert) + ' Restbuchwert am Vertragsende trägt das Angebot nicht. Die Weiterverwendung ist nur abgeleitet; „Nach dem Einsatz“ bitte wählen', 'capex', 'Regel', { feld: 'capex.' + i + '.verwertung', sel: c.id });
    });
  }
  // Laufzeit der Kalkulation gegen die Vorgaben des Leitstands: Die Kalkulation führt, die Abweichung bleibt aber sichtbar
  function laufzeitPruefung(P, add) {
    var v = ((P.quellen || {}).leitstand || {}).laufzeit, z = P.zeitraum || {};
    if (!v || !z.sop || !z.eop || (v.sop === z.sop && v.eop === z.eop)) return;
    add('gelb', 'Laufzeit weicht von den Vorgaben des Leitstands ab: gerechnet wird ' + datumDe(z.sop) + ' bis ' + datumDe(z.eop) + ', vorgegeben ist ' + datumDe(v.sop) + ' bis ' + datumDe(v.eop), 'projekt', 'Regel', { feld: 'zeitraum.sop' });
  }
  // Einsatzstunden nachts, am Wochenende oder an Feiertagen aus dem Prozesszeitentool, aber kein Schichtzuschlag an der Funktion
  function ohneZuschlag(f) {
    if (f.herkunft === 'fremd' || f.schichtmodell || (f.schichtzuschlag !== undefined && f.schichtzuschlag !== null)) return false;
    var a = f.zeitarten || {};
    return Object.keys(a).some(function (j) { return Object.keys(a[j] || {}).some(function (k) { return k !== 'werktag' && a[j][k] > 0; }); });
  }
  // Nur Tagstunden an Werktagen und Nacht erst ab 22 Uhr: Das Zuschlagswerk ergäbe auch nach erneuter Übernahme nichts
  function nurTag(f) {
    var w = S.P.zuschlagswerk || {}, a = f.zeitarten || {}, J = Object.keys(a);
    return J.length > 0 && !(w.nachtVon < 22) && !(w.nachtBis > 6) && J.every(function (j) { return Object.keys(a[j] || {}).every(function (k) { return k === 'werktag' || !(a[j][k] > 0); }); });
  }
  function werkWirktNicht(f) {
    var Z = (((S.P.quellen || {}).prozesszeitentool) || {}).zeitstruktur;
    return f.herkunft !== 'fremd' && !!f.pzt && f.bedarf === 'stunden' && !(Z && Z.einsatz && Z.einsatz[f.pzt]) && (f.schichtzuschlag === undefined || f.schichtzuschlag === null) && !nurTag(f);
  }
  function zuschlagPruefung(P, add) {
    // Ältere Übernahme ohne gemerkte Zeitstruktur: Das Zuschlagswerk kam erst danach und gilt für diese Funktionen nicht (Nr. 122)
    var alt = P.zuschlagswerk ? (P.personal || []).filter(werkWirktNicht) : [];
    if (alt.length) { add('gelb', 'Zuschlagswerk gilt nicht für ' + anz(alt.length, 'Funktion', 'Funktionen') + ' aus dem Prozesszeitentool: Es wurde nach der Übernahme eingetragen. Übergabe des Prozesszeitentools erneut übernehmen', 'uebernahme', 'Freigabe prüfen', { freigabe: true }); return; }
    var L = (P.personal || []).filter(ohneZuschlag); if (!L.length) return;
    add('gelb', 'Schichtzuschlag fehlt: ' + anz(L.length, 'Funktion arbeitet', 'Funktionen arbeiten') + ' nachts, am Wochenende oder an Feiertagen, gerechnet wird ohne Zuschlag. ' +
      (P.zuschlagswerk ? 'Sätze im Zuschlagswerk unter Kalender, Lohn & Schicht eintragen' : 'Zuschlagswerk unter Kalender, Lohn & Schicht wählen'), 'kalender', 'Regel');
  }
  function pruefungen() {
    var P = S.P, out = [], R = S.R;
    if (!P) return out;
    function add(ampel, text, reg, quelle, o) {
      o = o || ortVon(text);
      out.push({ ampel: ampel, text: o.anzeige || text, reg: reg || regVon(text), quelle: quelle || '', feld: o.feld, sel: o.sel, fix: o.fix, freigabe: o.freigabe });
    }
    (S.pr && S.pr.fehler || []).forEach(function (t) { add('rot', t, null, 'Projektakte'); });
    (S.pr && S.pr.hinweise || []).forEach(function (t) { add('gelb', t, null, 'Projektakte'); });
    if (R && R.gesperrt) R.fehler.forEach(function (t) { if (!out.some(function (c) { return c.text === t; })) add('rot', t, null, 'Rechenkern'); });
    (R && R.hinweise || []).forEach(function (t) {
      // Spitze (Nr. 32): ohne Stundensatz wäre die Spitze zu billig gerechnet
      if (/^Spitze ohne Stundensatz/.test(t)) return add('rot', t, 'personal', 'Rechenkern', { feld: 'spitze.stundensatz' });
      if (/^Spitze über Überstunden/.test(t)) return add('gelb', t, 'personal', 'Rechenkern', { feld: 'spitze.art' });
      add(INFO_HINWEISE.some(function (r) { return r.test(t); }) ? 'info' : 'gelb', t, null, 'Rechenkern');
    });
    if (R && !R.gesperrt) {
      var REG_ART = { 'nicht-verteilt': 'verteilung', hand: 'preise', staffel: 'preise', getrennt: 'verteilung', 'nicht-verrechnet': 'impl', menge: 'preise', offen: 'pruefung', zinsen: 'capex', bezug: 'preise', abruf: 'zuschlaege', tarif: 'kalender' };
      R.ueberleitung.zeilen.forEach(function (z) {
        if (z.ampel === 'gruen') return;
        add(z.ampel, z.text + (OHNE_BETRAG[z.art] ? '' : ': ' + euro(z.betrag)) + (z.begruendung && z.begruendung !== 'automatisch' ? ' – „' + z.begruendung + '“' : ''), REG_ART[z.art] || 'pruefung', 'Überleitung', ortUeberleitung(z));
      });
      var f = R.ueberleitung.freigabe;
      if (f.stufe === 'vertriebsleitung' || f.stufe === 'geschaeftsfuehrung') add('gelb', 'Freigabe durch die ' + FREIGABE[f.stufe] + ': ' + f.grund, 'pruefung', 'Freigabe');
    }
    // Abgleich mit den Werkzeugen (09b-uebernahme.js)
    S.ueber = UE.uebersteuerungen(P);
    ueberPruefungen(add);
    // Regeln der Oberfläche (Checkliste CU+LL als Prüfung)
    if (!hatEingaben()) return out;
    if (!(P.preise || []).length) add('gelb', 'Noch kein Preisbaustein: Ohne Preise gibt es keinen Laufzeitumsatz', 'preise', 'Regel');
    if (typeof P.zielmarge !== 'number') add('gelb', 'Ziel-EBITA-Marge der Gesellschaft fehlt: Die Freigabe kann Preise unter der Kalkulation nicht einstufen', 'projekt', 'Regel', { feld: 'zielmarge' });
    gpPruefung(P, add);
    [laufzeitPruefung, restbuchwertPruefung, zuschlagPruefung, doppeltPruefung, annahmenPruefung, planungPruefungen, wertePruefung, indexPruefung, beitragPruefung, overheadPruefung, massnahmenPruefung, abrechnungPruefung].forEach(function (f) { f(P, add); });
    [untergrenzePruefung, mengenPruefung, zielPruefungen, vorschlagPruefungen, einmaligPruefungen, guvPruefung, deckungPruefung, angebotPruefung].forEach(function (f) { f(P, R, add); });
    var st = (P.saetze || {}).standard || {};
    if (!K.SATZ_FELDER.some(function (f) { return st[f]; })) add('gelb', 'Standardsätze der Gesellschaft fehlen: Gewinn, Risiko und Umlagen sind 0', 'zuschlaege', 'Regel', { feld: 'saetze.standard.gewinn' });
    // Sozialversicherung des Arbeitgebers: ohne Satz rechnet der Kern mit 0 %. Bewusst keine Vorbelegung, weil die Sätze je Land
    // verschieden sind (europaweite Kalkulation); der deutsche Richtwert steht nur als Orientierung im Text
    var eigen = (P.personal || []).some(function (f) { return f.herkunft !== 'fremd'; }) || (P.overhead || []).length > 0;
    if (eigen && !svBekannt(P)) add('gelb', 'Sozialversicherung des Arbeitgebers fehlt: Die Lohnkosten enthalten keinen Arbeitgeberanteil. Satz des Landes eintragen ' +
      '(Orientierung Deutschland 2026: rund 21 % aus Renten-, Kranken-, Pflege- und Arbeitslosenversicherung mit Insolvenzgeldumlage, zuzüglich Berufsgenossenschaft und Umlagen U1/U2)', 'kalender', 'Regel', { feld: 'lohn.svAG' });
    // Hilfsrechnung Schichtplan (07a-schichthilfe.js): übernommenes Ergebnis passt nicht mehr zu den Feldern der Funktion
    if (SH) (P.personal || []).forEach(function (f, i) {
      if (f.herkunft === 'fremd' || !f.hilfsrechnung || !f.hilfsrechnung.uebernommen) return;
      var ab = shAbweichung(P, f, shErgebnis(P, f));
      if (ab.length) add('gelb', (f.name || f.id) + ': Einsatzstunden bzw. Schichtzuschlag weichen von der übernommenen Hilfsrechnung Schichtplan ab (' + shAbText(ab) + ')', 'personal', 'Regel', { feld: 'personal.' + i + '.stunden', sel: f.id });
    });
    // Anlauf (Nr. 33): ältere Kalkulationen ohne P.anlauf rechnen mit voller Leistung ab Start
    if (!P.anlauf && (P.personal || []).length) add('info', 'Kein Anlauf angesetzt: volle Leistung ab Start. Vorgabe für neue Kalkulationen ' + pct(K.ANLAUF_VORGABE.leistungsgrad, 0) + ' → 100 % in ' + K.ANLAUF_VORGABE.monate + ' Monaten', 'projekt', 'Regel',
      { fix: { text: 'Vorgabe ansetzen', tu: function (Q) { Q.anlauf = { leistungsgrad: K.ANLAUF_VORGABE.leistungsgrad, monate: K.ANLAUF_VORGABE.monate }; } } });
    // Grobkalkulation (Nr. 40): Einträge aus Richtwerten zur Kenntnis, bis sie bestätigt sind
    var rwz = rwEintraege(P);
    if (rwz.length) add('info', (P.grob ? 'Grobkalkulation: ' : 'Richtwerte: ') + rwz.length + ' Eintr' + (rwz.length === 1 ? 'ag' : 'äge') + ' aus Richtwerten (' + rwz.map(function (o) { return o.x.name || o.x.id; }).join(', ') + '), vom Fachbereich zu bestätigen', 'projekt', 'Regel');
    if (P.grob && typeof P.grob.feiertage === 'number' && (P.kalender || {}).feiertage === P.grob.feiertage) add('info', 'Grobkalkulation: ' + zahl(P.grob.feiertage, 0) + ' Feiertage je Jahr als Richtwert; je Bundesland und Jahr prüfen', 'kalender', 'Regel',
      { feld: 'kalender.feiertage', fix: { text: 'Bestätigen', tu: function (Q) { delete Q.grob.feiertage; } } });
    // Risikosatz und Vorschlag der Simulation (Nr. 31): Abweichung nur mit Begründung
    var vs = (P.risiko || {}).vorschlag;
    if (vs && typeof vs.satz === 'number' && R && !R.gesperrt) {
      var rAkt = K.saetze(P, 'standard', R.jahre[0]).risiko;
      if (Math.abs(rAkt - vs.satz) >= 0.00005 && !(vs.begruendung && String(vs.begruendung).trim()))
        add('gelb', 'Risikosatz ' + pct(rAkt, 2) + ' weicht vom Vorschlag der Simulation ab (' + pct(vs.satz, 2) + (vs.datum ? ', ' + datumDe(vs.datum) : '') + ') ohne Begründung', 'risiko', 'Regel',
          { feld: 'risiko.vorschlag.begruendung', fix: { text: 'Vorschlag ' + pct(vs.satz, 2) + ' ansetzen', tu: function (Q) { Q.saetze.standard.risiko = vs.satz; } } });
    }
    // Abweichende Sätze je Kostenblock und Kostenposition (Nr. 26): Begründung, Umlagen auf 0, Handling unter den Umlagen
    function satzText(o, art) {
      if (art !== 'individuell') return SATZ_ART_TEXT[art] + (art === 'handling' ? ' ' + pct(typeof o.handling === 'number' ? o.handling : NaN, 1) : '');
      return K.SATZ_FELDER.filter(function (f) { return o[f] !== undefined && o[f] !== null && o[f] !== st[f]; })
        .map(function (f) { return TEXTE.satz[f] + ' ' + (typeof o[f] === 'object' ? 'je Jahr' : pct(o[f], 1)); }).join(', ');
    }
    if (R && !R.gesperrt) R.saetzeAbweichungen.forEach(function (a) {
      var blk = a.ebene === 'block', o = blk ? P.saetze[a.block] : kostenpositionQuelle(a.id) || {}, reg = blk ? 'zuschlaege' : ansichtVon(a), wo = blk ? { feld: 'saetze.' + a.block + '.begruendung' } : ortPosition(a.id, 'saetze.begruendung');
      if (!blk) o = o.saetze || {};
      var wer = blk ? 'Sätze ' + TEXTE.block[a.block] + ' weichen vom Standard ab' : 'Zuschläge ' + (a.name || a.id) + ' weichen vom Kostenblock ab';
      if (!a.begruendung) add('gelb', wer + ' (' + satzText(o, a.art) + (a.umlagenNull ? ', Umlagen 0' : '') + ') ohne Begründung', reg, 'Regel', wo);
      if (a.unterdeckung < -0.5) add('gelb', (blk ? TEXTE.block[a.block] : a.name || a.id) + ': Handling ' + pct(a.handling, 1) + ' deckt die Umlagen nicht, Beitrag ' + euro(a.unterdeckung), reg, 'Regel',
        blk ? { feld: 'saetze.' + a.block + '.handling' } : ortPosition(a.id, 'saetze.handling'));
    });
    Object.keys(P.verteilung || {}).forEach(function (id) {
      var v = P.verteilung[id]; if (!v || v.treiber || !v.anteile) return;
      var s = summe(Object.keys(v.anteile).map(function (k) { return v.anteile[k]; })) + summe(Object.keys(v.korrektur || {}).map(function (k) { return v.korrektur[k]; }));
      var x = kostenpositionen().filter(function (y) { return y.id === id; })[0];
      if (s > 1 + 1e-6) add('rot', 'Verteilung ' + (x ? x.name : id) + ' ergibt ' + pct(s, 1) + ' statt 100 %: Kosten werden doppelt verrechnet', 'verteilung', 'Regel',
        { feld: 'verteilung.' + id + '.anteile.' + Object.keys(v.anteile)[0], fix: v.korrektur && Object.keys(v.korrektur).length ? undefined : { text: 'Anteilig auf 100 % kürzen', tu: function (Q) { anteileAufHundert(Q.verteilung[id]); } } });
    });
    (P.personal || []).forEach(function (f) {
      // Bedarf netto ohne Schichtmodell: Bruttofaktor aus Kunden-Arbeitstagen × Stunden je Tag; fehlen die Kunden-Arbeitstage, ist Brutto = Netto
      var kat = (P.kalender || {}).kundenAT;
      if (f.herkunft !== 'fremd' && K.bedarfVon(f) === 'netto' && !f.schichtmodell && !(typeof kat === 'number' && kat > 0))
        add('gelb', 'Personal ' + (f.name || f.id) + ': FTE netto ohne Schichtmodell und ohne Kunden-Arbeitstage, kein Bruttofaktor (Brutto = Netto)', 'personal', 'Regel');
    });
    // Abgabe: freigegebener Stand und Arbeitsstand; Optionszeitraum unter der Zielmarge
    var fg = (P.staende || []).filter(function (s) { return V.freigabeGueltig(s); });
    if (fg.length) {
      var jetzt = V.pruefsumme(stripVerwaltung(P));
      if (!fg.some(function (s) { return s.pruefsumme === jetzt; })) add('info', 'Der Arbeitsstand weicht vom freigegebenen Stand „' + (fg[fg.length - 1].titel || fg[fg.length - 1].id) + '“ ab; die Angebotsunterlage kommt aus dem Stand', 'staende', 'Abgabe');
    }
    (P.staende || []).forEach(function (s) { if (s.freigabe && !V.freigabeGueltig(s)) add('rot', 'Stand „' + (s.titel || s.id) + '“: Freigabe ungültig, der Stand wurde nach der Freigabe verändert', 'staende', 'Abgabe'); });
    if (R && !R.gesperrt && R.option && !R.option.fehler && istZahl(P.zielmarge) && R.option.marge !== null && R.option.marge < R.ueberleitung.zielWirksam)
      add('gelb', 'Optionszeitraum: EBITA-Marge ' + pct(R.option.marge) + ' unter der Ziel-EBITA-Marge ' + pct(R.ueberleitung.zielWirksam) + '; Preisfortschreibung der Option prüfen', 'summary', 'Regel');
    if ((P.positionen || []).some(function (p) { return p.block === 'miete'; })) add('info', 'Lessons Learned: Eine Mietkaution verursacht Avalkosten – als Position unter Betrieb oder Fremdleistungen erfassen, falls vereinbart', 'miete', 'Regel');
    return out;
  }
  // Ort einer Kostenposition (Personal, Overhead, Investition, Monatsposition) über ihre Kennung
  function ortPosition(id, rest) {
    var P = S.P, L = ['personal', 'overhead', 'capex', 'positionen'];
    for (var a = 0; a < L.length; a++) for (var i = 0; i < (P[L[a]] || []).length; i++) if (P[L[a]][i].id === id) return { feld: L[a] + '.' + i + (rest ? '.' + rest : ''), sel: id };
    return {};
  }
  // Überleitung: nicht verteilte Kosten springen in die Zeile der Verteilung; teilweise verteilte lassen sich anteilig auf 100 % ergänzen
  var OHNE_BETRAG = { abruf: 1, tarif: 1 };
  function ortTarif(lg) {
    var t = ((S.P.lohn || {}).tarif || {})[lg], R = S.R, j0 = R && R.jahre && R.jahre[0];
    return { feld: 'lohn.tarif.' + lg + (t && typeof t === 'object' && j0 ? '.' + j0 : '') };
  }
  function ortUeberleitung(z) {
    if (z.art === 'tarif') return ortTarif(z.lg);
    if (z.art === 'nicht-verrechnet') return { feld: 'implementierung.' + (/^abschluss/.test(z.id || '') ? 'abschluss.' : '') + 'begruendung' };
    if (z.art !== 'nicht-verteilt' || !z.id) return {};
    var v = (S.P.verteilung || {})[z.id], pbs = S.P.preise || [], ids = v && v.anteile ? Object.keys(v.anteile).filter(function (k) { return v.anteile[k] > 0; }) : [];
    var o = { feld: 'verteilung.' + z.id + '.anteile.' + (ids[0] || (pbs[0] && pbs[0].id)) };
    var su = summe(ids.map(function (k) { return v.anteile[k]; }));
    if (ids.length && !v.treiber && !(v.korrektur && Object.keys(v.korrektur).length)) o.fix = { text: su > 1 ? 'Anteilig auf 100 % kürzen' : 'Rest anteilig verteilen', tu: function (Q) { anteileAufHundert(Q.verteilung[z.id]); } };
    return o;
  }
  // Anteile einer Kostenposition im gleichen Verhältnis auf 100 % bringen (auf 6 Stellen, der Rest auf den größten Anteil)
  function anteileAufHundert(v) {
    var ks = Object.keys(v.anteile).filter(function (k) { return v.anteile[k] > 0; }), s = summe(ks.map(function (k) { return v.anteile[k]; }));
    if (!s) return;
    var groesster = ks.reduce(function (a, k) { return v.anteile[k] > v.anteile[a] ? k : a; }, ks[0]), rest = 1;
    ks.forEach(function (k) { v.anteile[k] = Math.round(v.anteile[k] / s * 1e6) / 1e6; rest -= v.anteile[k]; });
    v.anteile[groesster] = Math.round((v.anteile[groesster] + rest) * 1e6) / 1e6;
  }
  // „Beheben“: eindeutige Korrektur einer Prüfung als ein Schritt im Verlauf
  AKTIONEN['pf-fix'] = function (t) {
    var c = (S.pruef || [])[+t.getAttribute('data-i')];
    if (c && c.fix) { if (c.fix.frage) c.fix.frage(); else aendere(c.fix.tu, c.fix.text); }
  };
  // Zeile einer Prüfung mit „Gehe zu“ (Fokus auf das Feld) und „Beheben“
  function pruefZeile(c, kurz) {
    var r = REG_BY[c.reg], i = S.pruef.indexOf(c), geh = r && r.g && c.reg !== 'pruefung', sicht = geh ? (c.feld ? 'Gehe zu' : (kurz ? '' : 'Zu ') + schritt(haupt(r.id))) : '';
    return '<div class="pz ' + c.ampel + '"><span class="dot ' + c.ampel + '"></span><div class="tx">' + esc(c.text) + '<small>' + esc(c.quelle) + (r && r.n ? ' · Schritt ' + r.n + ' ' + r.titel : '') + '</small></div>' +
      '<div class="pz-akt">' + (c.fix ? '<button type="button" class="btn klein prim" data-act="pf-fix" data-i="' + i + '">' + esc(c.fix.text) + '</button>' : '') +
      (geh ? '<button type="button" class="btn klein" data-go="' + c.reg + '"' + (c.sel !== undefined ? ' data-sel="' + esc(c.sel) + '"' : '') + (c.feld ? ' data-feld="' + esc(c.feld) + '"' : '') +
        ' aria-label="' + esc(sicht + ': ' + kuerze(c.text, 80)) + '">' + sicht + '</button>' : '') + hakKnopf([c], 'Abhaken') + '</div></div>';
  }
  function qualitaet() {
    if (!S.P || !hatEingaben()) return { stufe: 'neutral', text: 'Noch keine Eingaben', grund: 'Preisbausteine und Kosten erfassen', anzahl: '' };
    var rot = S.pruef.filter(function (c) { return c.ampel === 'rot'; }), gelb = S.pruef.filter(function (c) { return c.ampel === 'gelb'; });
    var anzahl = [rot.length ? rot.length + ' Fehler' : '', gelb.length ? gelb.length + ' zu prüfen' : ''].filter(Boolean).join(', ');
    if (rot.length) return { stufe: 'rot', text: 'Fehler', grund: rot[0].text + (rot.length > 1 ? ' (+' + (rot.length - 1) + ' weitere)' : ''), reg: rot[0].reg, anzahl: anzahl };
    if (gelb.length) return { stufe: 'gelb', text: 'Zu prüfen', grund: gelb[0].text + (gelb.length > 1 ? ' (+' + (gelb.length - 1) + ' weitere)' : ''), reg: gelb[0].reg, anzahl: anzahl };
    return { stufe: 'gruen', text: 'In Ordnung', grund: 'plausibel; Freigabe ' + (ok() ? FREIGABE[freigabeJetzt().stufe] : ''), reg: 'pruefung', anzahl: '' };
  }

  // Optionen stehen neben dem Angebot: Umsatz, zugeordnete Kosten und Ergebnis je Option (Nr. 92)
  function optionenTabelle(O) {
    if (!O) return '';
    var zeile = function (z) { return '<td class="z">' + euro(z.umsatz) + '</td><td class="z">' + euro(z.selbstkosten) + '</td><td class="z">' + euro(z.umlagen) + '</td><td class="z' + (z.ebita < 0 ? ' neg' : '') + '">' + euro(z.ebita) + '</td><td class="z">' + pct(z.marge) + '</td></tr>'; };
    return '<h3 style="margin-top:14px">Optionen, nicht im Angebot</h3><div class="tw"><table class="tb" id="optionen-tabelle"><thead><tr><th>Option</th><th class="z">Umsatz</th><th class="z" title="Der Option zugeordnete Kosten ohne kalkulatorische Zinsen">Selbstkosten</th><th class="z">Umlagen</th><th class="z">EBITA</th><th class="z">Marge</th></tr></thead><tbody>' +
      O.posten.map(function (p) { return '<tr><td class="name">' + esc(p.name) + '</td>' + zeile(p); }).join('') + '</tbody>' + (O.posten.length > 1 ? '<tfoot><tr><td>Summe</td>' + zeile(O) + '</tfoot>' : '') + '</table></div>' +
      (O.bleibt > 0.5 ? '<p class="hinweis"><span class="dot gelb"></span> ' + euro(O.bleibt) + ' davon fallen auch ohne Abruf an und fehlen im EBITA des Angebots.</p>' : '');
  }
  ANSICHTEN.pruefung = function () {
    var R = ok() ? S.R : null, q = qualitaet();
    var h = ansichtKopf(REG_BY.pruefung, 'Automatische Prüfungen statt Checkliste: Fehler sperren die Freigabe, „Zu prüfen“ ist anzusehen.');
    if (R) {
      var f = freigabeJetzt();
      h += '<div class="card"><div class="freigabe"><span class="dot ' + (f.stufe === 'gesperrt' ? 'rot' : f.stufe === 'regulaer' ? 'gruen' : 'gelb') + '" style="width:14px;height:14px"></span><div><div class="stufe">Freigabe: ' + esc(FREIGABE[f.stufe] || f.stufe) + '</div><div class="dim">' + esc(f.grund) + '</div></div></div>' +
        '<p class="hinweis">Regulär: keine Preise unter der Kalkulation. Zu prüfen: Preis unter den Selbstkosten der Simulation bei der gewählten Sicherheit, neuer Stand noch nicht übernommen oder Menge wahrscheinlich vertippt; Punkt unten mit Begründung abhaken. Vertriebsleitung: Preise unter der Kalkulation bei gehaltener Ziel-EBITA-Marge. Geschäftsführung: Preise von Hand, im Staffelpreis oder durch Rundung unter der Kalkulation, und die Ziel-EBITA-Marge ist unterschritten oder nicht gesetzt; außerdem immer bei einer GP-Marge im Walkaway unter dem Mindestwert. Gesperrt: Fehlerzeilen in der Überleitung.</p></div>';
    }
    var gruppen = [['rot', 'Fehler'], ['gelb', 'Zu prüfen'], ['info', 'Hinweise']];
    h += '<div class="card"><div class="card-kopf"><h3>Prüfungen</h3><div class="aktionen"><span class="chip ' + (q.stufe === 'rot' ? 'rot' : q.stufe === 'gelb' ? 'gelb' : q.stufe === 'gruen' ? 'ok' : '') + '">' + esc(q.text) + '</span></div></div>';
    var leer = true;
    gruppen.forEach(function (g) {
      var cs = S.pruef.filter(function (c) { return c.ampel === g[0]; });
      if (!cs.length) return;
      leer = false;
      h += '<h3 style="margin:10px 0 6px;font-size:13px">' + esc(g[1]) + ' (' + cs.length + ')</h3>' + pruefListe(cs);
    });
    if (leer) h += '<p class="leer-text">' + (hatEingaben() ? 'Keine offenen Prüfungen.' : 'Noch keine Eingaben.') + '</p>';
    h += '</div>' + geprueftKarte();
    if (R) {
      var U = R.ueberleitung;
      h += '<div class="card"><h3>Überleitung</h3><div class="tw"><table class="tb"><thead><tr><th><span class="sr-only">Status</span></th><th>Position</th><th class="z">Betrag</th><th>Begründung</th></tr></thead><tbody>' +
        '<tr><td></td><td class="name">Kalkulierter Umsatz (alle Kosten mit Zuschlägen)</td><td class="z">' + euro(U.kalkuliert) + '</td><td></td></tr>' +
        U.zeilen.map(function (z) { return '<tr><td class="c"><span class="dot ' + z.ampel + '"></span></td><td>' + esc(z.text) + '</td><td class="z' + (z.betrag < 0 ? ' neg' : '') + '">' + (OHNE_BETRAG[z.art] ? '–' : (z.betrag > 0 ? '+ ' : '') + euro(z.betrag)) + '</td><td>' + esc(z.begruendung === 'automatisch' ? '' : z.begruendung || '') + '</td></tr>'; }).join('') +
        '</tbody><tfoot><tr><td></td><td>Laufzeitumsatz (Preis × Planmenge)</td><td class="z">' + euro(U.laufzeitumsatz) + '</td><td></td></tr>' +
        '<tr><td></td><td>EBITA (Laufzeitumsatz − Selbstkosten ohne kalkulatorische Zinsen − Umlagen)</td><td class="z">' + euro(U.ebita) + '</td><td>' + pct(U.marge) + ' · ohne Verhandlung ' + pct(U.margeWalkaway) + '</td></tr><tr><td></td><td>Gross Profit (EBITA + HV + BU)</td><td class="z">' + euro(U.grossProfit) + '</td><td>' + pct(U.gpMarge) + ' · ohne Verhandlung ' + pct(U.gpMargeWalkaway) + '</td></tr></tfoot></table></div>' +
        optionenTabelle(U.optionen) + '<h3 style="margin-top:14px">EBITA je Jahr</h3><div class="tw"><table class="tb"><thead><tr><th>Jahr</th><th class="z">Umsatz</th><th class="z" title="ohne kalkulatorische Zinsen">Selbstkosten</th><th class="z" title="HV, BU und NL vom angebotenen Umsatz">Umlagen</th><th class="z">EBITA</th><th class="z">Marge</th><th class="z" title="Gross Profit = EBITA + HV + BU">GP</th><th class="z">GP-Marge</th><th class="z" title="Zuschlag im Preis, kein Aufwand">Risiko im Preis</th></tr></thead><tbody>' +
        R.jahre.map(function (j) { var m = U.margeJahr[j]; return '<tr><td>' + j + '</td><td class="z">' + euro(m.umsatz) + '</td><td class="z">' + euro(m.selbstkosten) + '</td><td class="z">' + euro(m.umlagen) + '</td><td class="z' + (m.ebita < 0 ? ' neg' : '') + '">' + euro(m.ebita) + '</td><td class="z">' + pct(m.marge) + '</td><td class="z">' + euro(m.grossProfit) + '</td><td class="z">' + pct(m.gpMarge) + '</td><td class="z">' + euro(m.risiko) + '</td></tr>'; }).join('') +
        '</tbody></table></div><p class="hinweis tt">Selbstkosten ohne kalkulatorische Zinsen' + (U.zinsen ? ' (' + euro(U.zinsen) + ' über die Laufzeit; sie stecken in den Preisen, sind aber keine Aufwendungen)' : '') + '. Die Implementierung im ersten Jahr drückt dort die Marge; über die Laufzeit gleicht der Einmalpreis sie aus.</p></div>';
    }
    return h;
  };
