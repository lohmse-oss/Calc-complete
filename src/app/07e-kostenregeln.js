  /* Regeln an den Kosten: Berechnungsart der Positionen (Nr. 80), Abrechnung des Fremdpersonals (Nr. 81), indirektes Personal (Nr. 82) und
   * Maßnahmen zur Produktivität (Nr. 83). Gerechnet in src/kalk-kern.js und src/kosten-zusatz.js. */
  function ohneNull(t) { return t.replace(/,00$/, ''); }

  // ───── Berechnungsart ─────
  var POS_TEXT = {
    monat: { preis: 'Preis je Monat', menge: 'Menge', formel: ' × Monate im Jahr', zeit: function (j) { return ' × ' + zahl(S.R.monate[j], 1) + ' Mon.'; } },
    jahr: { preis: 'Preis je Einheit', menge: 'Menge je Jahr', erkl: '; Menge eines vollen Jahres, angebrochene Jahre zählen anteilig', formel: ' × Anteil des Jahres im Vertrag', zeit: function (j) { return ' × ' + zahl(S.R.monate[j] / 12, 2) + ' Jahr'; } },
    einmalig: { preis: 'Preis einmalig', menge: 'Menge', formel: ' im genannten Jahr', zeit: function () { return ' einmalig'; } },
    leistung: { preis: 'Preis je Verbrauchseinheit', menge: 'Verbrauch je Leistungseinheit', formel: ' × Planmenge des Preisbausteins', zeit: function () { return ' verbraucht'; } },
    nutzung: { preis: 'Preis je Verbrauchseinheit', menge: 'Verbrauch je Einsatzstunde', formel: ' × Einsatzstunden der Funktion oder des Geräts', zeit: function () { return ' verbraucht'; } },
    kilometer: { preis: 'Preis je Verbrauchseinheit', menge: 'Verbrauch je Kilometer', erkl: '; Diesel 30 l auf 100 km: 0,3; Maut: 1 oder der mautpflichtige Anteil', formel: ' × Kilometer je Jahr aus dem Prozesszeitentool', zeit: function () { return ' verbraucht'; } },
    ereignis: { preis: 'Preis je Ereignis', menge: 'Anzahl im Projektjahr', erkl: '; angebrochene Jahre werden nicht gekürzt', formel: ' × Anzahl im Projektjahr', zeit: function () { return ' Ereignisse'; } },
    pauschal: { preis: 'Betrag über den Vertrag', menge: 'Menge', erkl: '; Jahre mit Menge 0 bekommen keinen Anteil, der Betrag verteilt sich auf die übrigen', formel: ', nach Monaten auf die Jahre mit Menge verteilt', zeit: function () { return ' pauschal'; } }
  };
  function posArt(x) { return POS_TEXT[x.bezug || 'monat'] || POS_TEXT.monat; }
  // Geräte mit Einsatzstunden aus dem Prozesszeitentool stehen bei „je Einsatzstunde“ unter den Funktionen (Nr. 104)
  function geraeteMitStunden(P) { return (P.positionen || []).concat(P.capex || []).filter(function (g) { return g.pzt && g.einsatzstunden; }); }
  function bezugsWahl(P, art) { return ((art === 'leistung' ? P.preise : art === 'kilometer' ? K.KM.linien(P) : (P.personal || []).concat(geraeteMitStunden(P))) || []).map(function (y) { return [y.id, y.name || y.id]; }); }
  // „je Kilometer“ steht oben, aber nur bei Positionen, die zum Fahren gehören (Nr. 90)
  function bezugsArten(x) {
    var L = K.BEZUG.slice(1).filter(function (b) { return b !== 'kilometer'; });
    return werteVon(TEXTE.bezug, K.KM.passt(S.P, x) ? ['kilometer'].concat(L) : L);
  }
  function bezugsFeld(b, bz) {
    if (K.BEZUG_VERBRAUCH.indexOf(bz) < 0) return '';
    var L = bezugsWahl(S.P, bz), km = bz === 'kilometer';
    if (km && L.length < 2 && !hole(S.P, b).bezugsgroesse) return '';
    return feld(b.concat('bezugsgroesse'), km ? 'Verbindung' : bz === 'leistung' ? 'Preisbaustein' : 'Funktion oder Gerät', 'wahl', { werte: L, leer: km ? 'alle Verbindungen' : 'wählen', nach: 'bezugsgroesse' });
  }
  function posPreisFelder(b, x) {
    var bz = x.bezug || 'monat';
    return feld(b.concat('bezug'), 'Berechnungsart', 'wahl', { werte: bezugsArten(x), leer: 'je Monat', nach: 'bezugWechsel', erkl: 'gilt für Preis und Menge; je Leistungseinheit folgt der Menge eines Preisbausteins, je Einsatzstunde dem Personal oder einem Gerät, etwa Strom je Gerätestunde' }) +
      bezugsFeld(b, bz) +
      feld(b.concat('preisMonat'), posArt(x).preis, 'euro', { dez: K.BEZUG_VERBRAUCH.indexOf(bz) >= 0 ? 4 : 2 }) +
      (bz === 'einmalig' ? feld(b.concat('jahr'), 'fällt an im Jahr', 'wahl', { werte: jahre().map(function (j) { return [j, String(j)]; }), leer: 'erstes Jahr', nach: 'jahrZahl' }) : '');
  }
  function posBezug(x) { return TEXTE.bezug[x.bezug || 'monat'] + (x.bezug === 'einmalig' ? ' ' + (x.jahr || jahre()[0] || '') : ''); }
  function posMenge(b, x) { return verlauf(b.concat('menge'), posArt(x).menge, 'zahl', { standard: 1, dez: K.BEZUG_VERBRAUCH.indexOf(x.bezug) >= 0 ? 4 : undefined, erkl: 'leer im Startjahr: 1' + (posArt(x).erkl || '') }); }
  function posFormel(x) { return 'Kosten = Preis' + (x.inflation || x.index ? ' (ab dem zweiten Jahr mit ' + (x.index ? 'dem Index' : 'Inflation') + ')' : '') + ' × Menge' + posArt(x).formel + '.'; }
  // Kontrolle unter den Kosten: Bezugsmenge × Verbrauch je Einheit = Verbrauch
  function posZeit(x, j) {
    var r = rVon('positionen', x.id), b = r && r.bezugsmenge && r.bezugsmenge[j];
    return posArt(x).zeit(j) + (b ? '<br>' + zahl(b.menge, 0) + (x.bezug === 'kilometer' ? ' km' : '') + ' × ' + ohneNull(zahl(b.je, 4).replace(/0+$/, '').replace(/,$/, '')) : '');
  }
  function posIndexFeld(b, x) { return (S.P.indizes || []).length ? feld(b.concat('index'), 'Preisindex', 'wahl', { werte: indexWahl(), leer: 'wie Kostenart', erkl: 'geht vor Index der Kostenart und Inflation' }) : ''; }
  NACH_AENDERUNG.bezugWechsel = function (P, p, v) {
    var x = hole(P, pfad(p).slice(0, -1)), verbrauch = K.BEZUG_VERBRAUCH.indexOf(v) >= 0, L = verbrauch ? bezugsWahl(P, v) : [];
    if (v !== 'einmalig') delete x.jahr;
    if (!L.some(function (y) { return y[0] === x.bezugsgroesse; })) delete x.bezugsgroesse;
    if (L.length === 1 && v !== 'kilometer') x.bezugsgroesse = L[0][0];
    verteileNachBezug(P, x);
  };
  function verteileNachKm(P, x) { var V = P.verteilung, v = K.KM.verteilung(P, x); if (v && (!V[x.id] || V[x.id].quelle === v.quelle)) V[x.id] = v; }
  // Verbrauch je Leistungseinheit gehört ganz zu seinem Preisbaustein; eine vorhandene Verteilung bleibt
  function verteileNachBezug(P, x) {
    var V = P.verteilung = P.verteilung || {}; if (x.bezug === 'kilometer') { verteileNachKm(P, x); return; }
    if (x.bezug !== 'leistung' || !x.bezugsgroesse || V[x.id]) return;
    V[x.id] = { anteile: {} }; V[x.id].anteile[x.bezugsgroesse] = 1;
  }
  NACH_AENDERUNG.bezugsgroesse = function (P, p) { verteileNachBezug(P, hole(P, pfad(p).slice(0, -1))); };

  // ───── Fremdpersonal: Vereinbarung zur Abrechnung ─────
  function abrechnungBox(f, i, r) {
    if (!zeige('abrechnung')) return '';
    var b = ['personal', i, 'abrechnung'], h = '<h3 style="margin-top:14px">Abrechnung mit dem Dienstleister' + lightMarke('abrechnung') + '</h3><p class="hinweis tt" data-an="Abrechnung mit dem Dienstleister">Das Prozesszeitentool liefert geplante Einsatzstunden. Bezahlt wird, was vereinbart ist: Dauer und vergütete Pause je Einsatz, aufgerundet auf die Abrechnungseinheit, mindestens die Mindestbuchung und die Mindestabnahme. Leere Felder ändern nichts.</p><div class="felder eng">';
    h += feld(b.concat('einsatzdauer'), 'Dauer je Einsatz', 'zahl', { einheit: 'h', erkl: 'geplante Einsatzzeit einer Kraft je Buchung' }) + feld(b.concat('mindestdauer'), 'Mindestbuchung', 'zahl', { einheit: 'h' }) + feld(b.concat('pause'), 'Vergütete Pause', 'zahl', { einheit: 'h', erkl: 'je Einsatz' }) +
      feld(b.concat('rundung'), 'Abrechnungseinheit', 'zahl', { einheit: 'h', erkl: 'angefangene Einheiten zählen voll' }) + feld(b.concat('mindestJahr'), 'Mindestabnahme je Jahr', 'zahl', { einheit: 'h' }) +
      [['nacht', 'Zuschlag Nacht'], ['samstag', 'Zuschlag Samstag'], ['sonntag', 'Zuschlag Sonntag'], ['feiertag', 'Zuschlag Feiertag']].map(function (z) { return feld(b.concat('zuschlaege', z[0]), z[1], 'pct', z[0] === 'nacht' ? { erkl: 'auf die Stunden je Zeitart aus dem Prozesszeitentool; treffen mehrere zusammen, gilt der höhere' } : {}); }).join('') + '</div>';
    var js = r ? jahre().filter(function (j) { return r.jahre[j].abrechnung; }) : [];
    if (!js.length) return h;
    return h + '<div class="tw" style="margin-top:10px"><table class="tb" id="fp-abrechnung"><thead><tr><th>Jahr</th><th class="z">geplante Stunden</th><th class="z">Einsätze</th><th class="z">Stunden je Einsatz</th><th class="z">abgerechnet</th><th class="z" title="Auffüllung bis zur Mindestabnahme">davon Mindestabnahme</th><th class="z">Zuschläge</th><th class="z">Kosten</th></tr></thead><tbody>' + js.map(function (j) {
      var z = r.jahre[j], a = z.abrechnung;
      return '<tr><td>' + j + '</td><td class="z">' + zahl(z.stunden, 0) + '</td><td class="z">' + (a.einsaetze === null ? '–' : zahl(a.einsaetze, 0)) + '</td><td class="z">' + (a.jeEinsatz ? zahl(a.jeEinsatz, 2) : '–') + '</td><td class="z"><b>' + zahl(a.stunden, 0) + '</b></td><td class="z">' + zahl(a.auffuellung, 0) + '</td><td class="z">' + pct(a.zuschlagSatz) + '</td><td class="z">' + euro(z.kosten) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function fremdRechenweg(z, jv, r) {
    var a = z.abrechnung;
    return '<details class="rw" open><summary>Rechenweg ' + jv + '</summary><div class="rechenweg">Kosten ' + jv + ' = Stundensatz <code>' + euro(z.stundensatz, 2) + '</code> × ' + (a && a.zuschlagSatz ? '((1 + Zuschlag <code>' + pct(z.zuschlag) + '</code>) × abgerechnete Stunden <code>' + zahl(a.stunden, 0) + ' h</code> + Zeitzuschläge <code>' + pct(a.zuschlagSatz) + '</code> × <code>' + zahl(a.einsatz, 0) + ' h</code>)'
      : '(1 + Zuschlag <code>' + pct(z.zuschlag) + '</code>) × ' + (a ? 'abgerechnete Stunden <code>' + zahl(a.stunden, 0) : 'Einsatzstunden <code>' + zahl(z.stunden, 0)) + ' h</code>') + ' = <b>' + euro(z.kosten) + '</b>' + massnahmeText(z, 'h') +
      (r.quelleStunden === 'fte' ? '<br>Einsatzstunden aus FTE × produktive Stunden geschätzt; mit Planung kommen die Abdeckungsstunden aus dem Prozesszeitentool.' : '') + '</div></details>';
  }
  function massnahmeText(z, e) { var m = z.massnahme; return m ? '<br>Maßnahmen: <code>' + zahl(m.vorher, 2) + '</code> − <code>' + zahl(m.angesetzt, 2) + ' ' + e + '</code>' + (m.rechnerisch > m.angesetzt + 1e-9 ? ' (rechnerisch ' + zahl(m.rechnerisch, 2) + ')' : '') : ''; }

  // ───── Indirektes Personal ─────
  function vtMehrere(P, id) { var v = (P.verteilung || {})[id]; return !!v && (!!v.schluessel || !!v.wie || Object.keys(v.anteile || {}).filter(function (k) { return v.anteile[k] > 0; }).length > 1); }
  function overheadFelder(b, f) {
    return feld(b.concat('zulageFrei'), 'Zulage ohne Beitrag', 'euro', { einheit: '€/Jahr', dez: 0, erkl: 'je Stelle und Jahr, ohne Sozialversicherung' }) + feld(b.concat('vertreten'), 'Vertretung', 'bool', { text: 'wird bei Abwesenheit vertreten', erkl: 'nur dann kostet die Abwesenheit zusätzlich' }) +
      (vtMehrere(S.P, f.id) ? feld(['verteilung', f.id, 'begruendung'], 'Begründung des Verteilschlüssels', 'text', { breit: true, platzhalter: 'z. B. betreute Personen je Bereich', erkl: 'ganz auf einen Preisbaustein ist direkt zugeordnet und braucht keine Begründung' }) : '');
  }
  function overheadRechenweg(r, jv, L) {
    var z = r.jahre[jv]; if (!z) return '';
    return '<details class="rw" open><summary>Rechenweg ' + jv + '</summary><div class="rechenweg">Kosten = (Gehalt mit Zuschlag <code>' + euro(z.gehalt) + '</code> + Sozialversicherung <code>' + euro(z.sv) + '</code>' + (z.zulageFrei ? ' + Zulage ohne Beitrag <code>' + euro(z.zulageFrei) + '</code>' : '') + ')' + (z.vertretung ? ' × (1 + Vertretung <code>' + pct(z.vertretung) + '</code>)' : '') +
      ' × FTE <code>' + zahl(r.ressource[jv], 2) + '</code> × <code>' + zahl(S.R.monate[jv], 1) + '/12</code> = <b>' + euro(r.kosten[jv]) + '</b>' + (typeof L.steigerungOverhead === 'number' && !(S.P.indexZuordnung || {}).overhead ? '<br>Gehalt steigt je Jahr um ' + pct(L.steigerungOverhead) + '.' : '') + '</div></details>';
  }

  // ───── Maßnahmen ─────
  function massnahmeZiel(P, m) { return (P.personal || []).filter(function (f) { return f.id === m.ziel; })[0]; }
  function bedarfOhne(id) { var r = rVon('personal', id), j = jahre()[0], z = r && r.jahre[j]; if (!z) return null; return z.massnahme ? z.massnahme.vorher : r.typ === 'fremdpersonal' ? z.stunden : z.fteBrutto; }
  // Wirkung einer Maßnahme: dieselbe Kalkulation ohne sie
  function massnahmeWirkung(i) {
    var Q = JSON.parse(JSON.stringify(S.P)); Q.massnahmen.splice(i, 1);
    var A = K.rechne(Q, { ohneOption: true }), R = S.R; if (A.gesperrt) return null;
    var k = function (x) { return summe(x.jahre.map(function (j) { return x.gv[j].kosten; })); };
    return { kosten: k(R) - k(A), umsatz: R.ueberleitung.laufzeitumsatz - A.ueberleitung.laufzeitumsatz, gp: R.ueberleitung.grossProfit - A.ueberleitung.grossProfit };
  }
  ANSICHTEN.massnahmen = function () {
    var P = S.P, L = P.massnahmen || [], sel = S.sel.massnahmen, h = ansichtKopf(REG_BY.massnahmen, 'Benannte Maßnahmen senken den Bedarf; Kosten sinken in ganzen Stufen.', '<button type="button" class="btn" data-act="mn-neu">+ Maßnahme</button>');
    h += '<div class="card"><p class="hinweis tt" data-an="Maßnahmen">Angesetzt wird nur, was Kosten tatsächlich senkt: beim eigenen Personal ganze Stellen, beim Fremdpersonal Stunden. Mehrere Maßnahmen an einer Funktion zählen zusammen. Steckt die Wirkung schon in der Planung des Prozesszeitentools, wird sie nicht noch einmal abgezogen.</p><div class="tw"><table class="tb"><thead><tr><th>Maßnahme</th><th>Funktion</th><th>Beginn</th><th class="z">Wirkung</th><th class="z">Einmalkosten</th><th class="z" title="Änderung der Selbstkosten über die Laufzeit gegenüber der Kalkulation ohne diese Maßnahme, mit Einmalkosten. Maßnahmen an derselben Funktion wirken zusammen; die Werte lassen sich nicht addieren">Kosten Laufzeit</th><th class="z">Gross Profit</th><th>Stand</th></tr></thead><tbody>';
    L.forEach(function (m, i) {
      var f = massnahmeZiel(P, m), w = ok() ? massnahmeWirkung(i) : null, e = f && f.herkunft === 'fremd' ? ' h/Jahr' : ' FTE';
      h += wahlZeile('massnahmen', m.id, sel, '<td class="name">' + esc(m.name || m.id) + '</td><td>' + esc(f ? f.name : '–') + '</td><td>' + (m.beginn ? datumDe(m.beginn) : 'SOP') + '</td><td class="z">' + (istZahl(m.wirkung) ? ohneNull(zahl(m.wirkung, 2)) + e : '–') + '</td><td class="z">' + euro(m.einmalkosten || 0) + '</td><td class="z">' + (w ? euroVz(w.kosten) : '–') + '</td><td class="z">' + (w ? euroVz(w.gp) : '–') + '</td><td>' +
        (m.imPzt ? '<span class="chip">in der Planung</span>' : m.quelle ? '<span class="chip ok">belegt</span>' : '<span class="chip gelb">Annahme</span>') + '</td>');
    });
    h += (L.length ? '' : '<tr><td colspan="9" class="leer-text">Noch keine Maßnahme.</td></tr>') + '</tbody></table></div></div>';
    var i = L.findIndex(function (m) { return m.id === sel; });
    return h + (i >= 0 ? massnahmeDetail(L[i], i) : '');
  };
  function massnahmeDetail(m, i) {
    var b = ['massnahmen', i], f = massnahmeZiel(S.P, m), fremd = f && f.herkunft === 'fremd', e = fremd ? 'h/Jahr' : 'FTE', r = f && rVon('personal', f.id);
    var h = '<div class="card detail">' + detailKopf(m.name || m.id, 'massnahmen', 'mn-weg', i, '') + '<div class="felder">' + feld(b.concat('name'), 'Bezeichnung', 'text') + feld(b.concat('ziel'), 'wirkt auf', 'wahl', { werte: (S.P.personal || []).map(function (x) { return [x.id, x.name || x.id]; }), leer: 'wählen', nach: 'massnahmeZiel' }) +
      feld(b.concat('ausgangswert'), 'Ausgangswert', 'zahl', { einheit: e, erkl: 'Bedarf ohne die Maßnahme im ersten Jahr, bei der Bewertung festgehalten' }) + feld(b.concat('wirkung'), 'Minderung', 'zahl', { einheit: e }) + feld(b.concat('beginn'), 'Beginn', 'datum', { erkl: 'leer: ab SOP' }) + feld(b.concat('einmalkosten'), 'Einmalkosten', 'euro', { dez: 0, erkl: 'im Jahr des Beginns, nach Einzelkosten verteilt' }) +
      feld(b.concat('stufe'), 'Kosten sinken je', 'zahl', { einheit: e, platzhalter: fremd ? 'Stunde' : '1', erkl: 'eigenes Personal: ganze Stelle; 0,5 bei Teilzeit' }) + feld(b.concat('imPzt'), 'Planung', 'bool', { text: 'schon im Prozesszeitentool enthalten' }) + feld(b.concat('quelle'), 'Beleg der Wirkung', 'text', { breit: true, platzhalter: 'z. B. Zeitaufnahme, Pilot; leer: vorläufige Annahme' }) + '</div>';
    if (r && !m.imPzt) h += '<div class="kacheln" style="margin-top:12px">' + jahre().map(function (j) { var z = r.jahre[j].massnahme; return kachel(String(j), z ? '− ' + zahl(z.angesetzt, 2) + ' ' + e : 'keine Wirkung', z ? 'rechnerisch ' + zahl(z.rechnerisch, 2) + ', alle Maßnahmen an ' + esc(f.name) : ''); }).join('') + '</div>';
    return h + '</div>';
  }
  NACH_AENDERUNG.massnahmeZiel = function (P, p, v) { var m = hole(P, pfad(p).slice(0, -1)), a = v && bedarfOhne(v); if (istZahl(a)) m.ausgangswert = Math.round(a * 100) / 100; else delete m.ausgangswert; };
  AKTIONEN['mn-neu'] = function () {
    var n = 1, ids = (S.P.massnahmen || []).map(function (m) { return m.id; }); while (ids.indexOf('mn' + n) >= 0) n++;
    aendere(function (P) { (P.massnahmen = P.massnahmen || []).push({ id: 'mn' + n, name: 'Neue Maßnahme' }); }, 'Maßnahme angelegt'); S.sel.massnahmen = 'mn' + n; S.fokusNach = 'massnahmen.' + (S.P.massnahmen.length - 1) + '.name'; zeichne();
  };
  AKTIONEN['mn-weg'] = function (t) { var i = +t.getAttribute('data-i'); aendere(function (P) { P.massnahmen.splice(i, 1); if (!P.massnahmen.length) delete P.massnahmen; }, 'Maßnahme gelöscht'); };

  // ───── Prüfungen ─────
  function gleicherName(t) { return String(t || '').toLowerCase().replace(/[^a-zäöüß0-9]/g, ''); }
  function overheadPruefung(P, add) {
    var ohne = (P.overhead || []).filter(function (f) { return vtMehrere(P, f.id) && !P.verteilung[f.id].begruendung; }), direkt = {};
    if (ohne.length) add('gelb', 'Verteilschlüssel des indirekten Personals ohne Begründung: ' + ohne.map(function (f) { return f.name || f.id; }).join(', '), 'overhead', 'Regel', { sel: ohne[0].id });
    (P.personal || []).forEach(function (f) { direkt[gleicherName(f.name)] = 1; });
    (P.overhead || []).forEach(function (f) { if (f.name && direkt[gleicherName(f.name)]) add('gelb', f.name + ' steht im direkten und im indirekten Personal; prüfen, ob die Funktion doppelt gerechnet ist', 'overhead', 'Regel', { sel: f.id }); });
  }
  function massnahmenPruefung(P, add) {
    var L = P.massnahmen || [], offen = L.filter(function (m) { return !m.imPzt && m.wirkung && !m.quelle; });
    if (offen.length) add('gelb', 'Maßnahmen ohne Beleg der Wirkung: ' + offen.map(function (m) { return m.name || m.id; }).join(', '), 'massnahmen', 'Regel', { sel: offen[0].id });
    L.forEach(function (m) {
      var a = m.ziel && ok() ? bedarfOhne(m.ziel) : null; if (m.imPzt || !istZahl(m.ausgangswert) || !istZahl(a) || Math.abs(a - m.ausgangswert) <= Math.max(0.02, 0.01 * m.ausgangswert)) return;
      add('gelb', (m.name || m.id) + ': Ausgangswert ' + zahl(m.ausgangswert, 2) + ', der Bedarf ohne Maßnahme beträgt jetzt ' + zahl(a, 2) + '. Enthält die neue Planung die Wirkung schon?', 'massnahmen', 'Regel', { sel: m.id });
    });
  }
  function abrechnungPruefung(P, add) {
    if (!ok()) return;
    S.R.personal.forEach(function (r) {
      if (r.typ === 'fremdpersonal' && jahre().some(function (j) { var a = r.jahre[j].abrechnung; return a && a.ohneZeitarten; })) add('gelb', r.name + ': Zeitzuschläge vereinbart, aber keine Stunden je Zeitart aus dem Prozesszeitentool; die Zuschläge fehlen in den Kosten', 'personal', 'Regel', { sel: r.id });
    });
  }
