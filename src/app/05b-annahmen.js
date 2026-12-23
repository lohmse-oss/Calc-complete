  /* Vorläufige Planungsannahmen (GOV-E02, Nr. 69; src/annahmen.js): Kennzeichen am Feld, Karte mit Herkunft und Bestätigung, Prüfung und
   * Entscheidung bei der Freigabe. Dazu die Abweichungen der Planung im Prozesszeitentool: Feiertage und Stunden je Tag (Nr. 68). */
  function annahmeWert(a) { return a.typ === 'pct' ? pct(a.wert, a.wert * 1000 % 10 ? 1 : 0) : zahl(a.wert, a.wert % 1 ? 1 : 0) + (a.typ === 'monate' ? ' Monate' : ' Tage'); }
  function annahmenText(L) { return L.map(function (a) { return a.label + ' ' + annahmeWert(a); }).join(', '); }
  function annahmeChip(p) {
    var t = Array.isArray(p) ? p.join('.') : p, a = S.P ? AN.offene(S.P).filter(function (x) { return x.feld === t; })[0] : null;
    return a ? '<span class="fa-annahme" title="' + esc('Vorläufige Planungsannahme. Herkunft: ' + a.herkunft + '. Bestätigen unter Projekt & Zeitraum oder eigenen Wert eintragen.') + '">Vorläufige Planungsannahme</span>' : '';
  }
  function annahmenKarte(P) {
    var L = AN.liste(P), offen = L.filter(function (a) { return a.offen; }).length;
    if (!L.length) return '';
    return '<div class="card" id="annahmen-karte"><div class="card-kopf"><h3>Planungsannahmen</h3><div class="aktionen">' + (offen ? '<span class="chip gelb">' + offen + ' offen</span><button type="button" class="btn klein" id="an-alle" data-act="an-alle">Alle bestätigen …</button>' : '<span class="chip ok">bestätigt</span>') + '</div></div>' +
      '<p class="hinweis tt" data-an="Planungsannahmen">Startwerte, die das Werkzeug vorgibt. Bestätigt sie niemand, sind sie vorläufig, und die Freigabe verlangt eine Entscheidung dazu. Ein eigener Wert im Feld ersetzt die Annahme.</p>' +
      '<div class="tw"><table class="tb"><thead><tr><th>Startwert</th><th class="z">Wert</th><th>Stand</th></tr></thead><tbody>' + L.map(function (a) {
        var b = a.bestaetigung, her = 'Herkunft: ' + (b && b.herkunft || (a.eigen ? 'Eingabe' : a.herkunft)), von = b ? 'bestätigt: ' + b.von + (b.datum ? ', ' + datumDe(b.datum) : '') : '';
        return '<tr data-annahme="' + a.id + '"><td class="name" title="' + esc(her) + '"><span class="tt-an">' + esc(a.label) + '</span></td><td class="z">' + annahmeWert(a) + '</td><td class="kurz-t" title="' + esc(von) + '">' +
          (a.eigen ? 'eigener Wert' : b ? esc(von) : '<button type="button" class="btn klein" data-act="an-ok" data-id="' + a.id + '">Bestätigen</button>') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }
  function annahmenBestaetigen(L) {
    if (!L.length) return;
    var html = '<p>' + esc(annahmenText(L)) + '</p><div class="felder eng"><div class="feld"><label for="an-von">Bestätigt durch</label><input type="text" id="an-von" value="' + esc((S.P.kopf || {}).bearbeiter || '') + '" autocomplete="off"></div>' +
      '<div class="feld breit"><label for="an-her">Herkunft</label><input type="text" id="an-her" placeholder="z. B. Tarifvertrag, Controlling, Vorjahreswerte des Standorts" autocomplete="off"></div></div>';
    frage(L.length === 1 ? 'Planungsannahme bestätigen' : 'Planungsannahmen bestätigen', html, [{ wert: true, text: 'Bestätigen', prim: true }, { wert: null, text: 'Abbrechen' }]).then(function (w) {
      if (!w) return;
      var von = $('#an-von').value.trim(), her = $('#an-her').value.trim();
      if (!von) { melde('Nicht bestätigt: Wer bestätigt, fehlt'); return; }
      aendere(function (P) {
        P.annahmen = P.annahmen || {};
        L.forEach(function (a) { P.annahmen[a.id] = { wert: a.wert, von: von, herkunft: her || a.herkunft, datum: new Date().toISOString().slice(0, 10) }; });
      }, L.length === 1 ? L[0].label + ' bestätigt' : L.length + ' Planungsannahmen bestätigt');
    });
  }
  AKTIONEN['an-ok'] = function (t) { var id = t.getAttribute('data-id'); annahmenBestaetigen(AN.offene(S.P).filter(function (a) { return a.id === id; })); };
  AKTIONEN['an-alle'] = function () { annahmenBestaetigen(AN.offene(S.P)); };
  function annahmenPruefung(P, add) {
    var L = AN.offene(P);
    if (L.length) add('gelb', 'Vorläufige Planungsannahme' + (L.length > 1 ? 'n' : '') + ' ohne Bestätigung: ' + annahmenText(L), 'projekt', 'Regel', { feld: 'an-alle' });
  }

  // ───── Feiertage und Stunden je Tag aus der Planung ─────
  function pztStand(P) { return (P.quellen || {}).prozesszeitentool || {}; }
  function feiertagVorschlag(P) {
    var b = pztStand(P).betrieb, k = P.kalender || {}; if (!b || !b.land) return null;
    var land = b.land.toUpperCase(), gleich = String(k.land || '').toUpperCase() === land && String(k.region || '') === String(b.region || '');
    return gleich ? null : { land: land, region: b.region || '', text: land + (b.region ? '-' + b.region : ''), bekannt: !!SH && SH.hatFeiertage(land) };
  }
  function feiertageSetzen(P, v, js) {
    P.kalender = P.kalender || {}; P.kalender.land = v.land;
    if (v.region) P.kalender.region = v.region; else delete P.kalender.region;
    if (v.bekannt && js.length) { P.kalender.feiertage = {}; js.forEach(function (j) { P.kalender.feiertage[j] = SH.feiertageWerktage(v.land, v.region, j); }); }
    if (P.grob) delete P.grob.feiertage;
  }
  AKTIONEN['kal-pzt'] = function () {
    var v = feiertagVorschlag(S.P), js = jahre(); if (!v) return;
    aendere(function (P) { feiertageSetzen(P, v, js); }, 'Land' + (v.bekannt ? ' und Feiertage' : '') + ' ' + v.text + ' aus dem Prozesszeitentool übernommen');
  };
  function stundenAusPlanung(P) {
    var h = (pztStand(P).pause || {}).schichtzeit, k = P.kalender || {}, tag = istZahl(k.stundenTag) ? k.stundenTag : 8;
    var trifft = (P.personal || []).some(function (f) { return f.pzt && f.herkunft !== 'fremd' && K.bedarfVon(f) === 'stunden'; });
    return istZahl(h) && h > 0 && trifft && Math.abs(h - tag) > 0.005 ? { planung: h, kalkulation: tag } : null;
  }
  function planungPruefungen(P, add) {
    var v = feiertagVorschlag(P), h = stundenAusPlanung(P), js = jahre();
    if (v) add('gelb', 'Feiertage: Das Prozesszeitentool plant mit ' + v.text + ', die Kalkulation ' + ((P.kalender || {}).land ? 'mit ' + P.kalender.land + (P.kalender.region ? '-' + P.kalender.region : '') : 'nennt kein Land'), 'kalender', 'Regel',
      { feld: 'kalender.land', fix: { text: v.text + ' übernehmen', tu: function (Q) { feiertageSetzen(Q, v, js); } } });
    if (h) add('gelb', 'Stunden je Tag: Kalkulation ' + zahl(h.kalkulation, 2) + ' h, Prozesszeitentool ' + zahl(h.planung, 2) + ' h Arbeitszeit je Schicht (ohne Pause); die Brutto-FTE passen dann nicht zur Planung', 'kalender', 'Regel',
      { feld: 'kalender.stundenTag', fix: { text: zahl(h.planung, 2) + ' h übernehmen', tu: function (Q) { Q.kalender = Q.kalender || {}; Q.kalender.stundenTag = h.planung; } } });
  }
