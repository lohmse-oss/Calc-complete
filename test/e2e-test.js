/* End-to-End-Volltest der Oberfläche (Playwright, Chromium): dist/kalkulationstool.html
 *   npm run build && node test/e2e-test.js [--bericht]
 * 1 Feld-Durchlauf: in jeder Ansicht (und im Detail der ersten Zeilen) jedes sichtbare Eingabefeld mit data-p ändern und prüfen:
 *   Projektakte an genau diesem Pfad geändert, Ergebnis = Rechenkern auf derselben Akte, kein „NaN“, keine Konsolenfehler;
 *   Strg+Z stellt die Akte byte-gleich her, Strg+Umschalt+Z und Strg+Y wiederholen byte-gleich.
 * 2 Ungültige Eingaben: Meldung, Akte unverändert.
 * 3 Aktionen: Anlegen und Löschen je Liste, jeweils mit Rückgängig/Wiederholen.
 * 4 Kette: 60 zufällige Änderungen über alle Ansichten (fester Startwert), dann alles zurück und wieder vor.
 * 5 Verlauf: Grenze von 200 Schritten, Neu leert den Verlauf, „ungespeichert“ nach Rückgängig zum gespeicherten Stand.
 * 6 Ablauf ohne Beispiel: leere Kalkulation bis Preisanlage.
 * 7 Darstellung und Zeit je Ansicht bei 1.440, 1.024 und 390 px.
 * 8 Dateien: Speichern → Öffnen byte-gleich, fehlerhafte Dateien, Schemafehler, eingeschleustes HTML, Prototyp-Verschmutzung, Druck.
 * 9 Verlauf: Liste mit Sprung über mehrere Schritte, Meldung mit altem und neuem Wert, Variante, Stand, Fokus im Feld, Entwurf. */
const path = require('path'), fs = require('fs'), assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright fehlt: E2E-Test übersprungen'); process.exit(0); }
const { baue } = require('../build.js');
const DATEI = path.join(__dirname, '..', 'dist', 'kalkulationstool.html'), URL = 'file://' + DATEI;
const BERICHT = process.argv.includes('--bericht');

let n = 0;
const befunde = [], hinweise = [];
function ok(cond, text) { n++; if (!cond) befunde.push(text); }
const VIEWS = ['projekt', 'kalender', 'schicht', 'preise', 'personal', 'overhead', 'capex', 'opex', 'miete', 'fremd', 'sopro', 'sachkosten', 'lohnkosten', 'ziele', 'vorschlaege', 'werte', 'massnahmen', 'impl',
  'zuschlaege', 'verteilung', 'preisblatt', 'risiko', 'varianten', 'pruefung', 'summary', 'staende', 'angebot', 'uebernahme', 'start'];

// Im Browser: Hilfen für den Feld-Durchlauf (synchron, echte Ereignisse)
function seiteHilfen() {
  const T = window.KALK_TEST, K = window.PZKALK;
  const H = window.E2E = {};
  H.akte = () => JSON.stringify(T.S.P);
  H.hole = (o, p) => String(p).split('.').reduce((a, k) => (a === null || a === undefined ? undefined : a[k]), o);
  // Gezeichnet wird im nächsten Animation-Frame (zeichne): danach erst die Ansicht lesen
  H.warte = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  H.geh = async (v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); await H.warte(); };
  H.taste = async (key, shift) => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, shiftKey: !!shift, bubbles: true })); await H.warte(); };
  H.sichtbar = (el) => !!(el.offsetParent || el.getClientRects().length) && !el.disabled;
  H.felder = () => Array.from(document.querySelectorAll('#main [data-p]')).filter(H.sichtbar);
  H.zahlLesen = (s) => { const t = String(s || '').replace(/\s|€|%/g, '').replace(/\./g, '').replace(',', '.'); return t === '' ? null : Number(t); };
  H.neuerWert = (el) => {
    const t = el.getAttribute('data-t') || (el.type === 'checkbox' ? 'bool' : 'text');
    if (t === 'bool') return { bool: !el.checked };
    if (t === 'wahl') { const o = Array.from(el.options).find((x) => !x.disabled && x.value !== el.value && x.value !== ''); return o ? { wert: o.value } : null; }
    if (t === 'datum') { if (!el.value) return { wert: '2031-06-30' }; const d = new Date(el.value + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return { wert: d.toISOString().slice(0, 10) }; }
    if (t === 'text' || t === 'textlang') return { wert: (el.value || '') + ' T' };
    let z = H.zahlLesen(el.value); if (z === null || isNaN(z)) z = H.zahlLesen(el.placeholder);
    if (z === null || isNaN(z)) z = 0;
    const neu = t === 'ganz' ? Math.round(z) + 1 : t === 'pct' ? (z >= 100 ? z - 0.5 : Math.round(z * 100 + 50) / 100) : t === 'euro' ? Math.round(z * 1.05 + 10) : Math.round((z * 1.1 + 1) * 100) / 100;
    return { wert: String(neu).replace('.', ',') };
  };
  H.setze = async (el, w) => {
    if (w.bool !== undefined) el.checked = w.bool; else el.value = w.wert;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await H.warte();
  };
  H.kernGleich = () => {
    const S = T.S, R = K.rechne(S.P);
    if (R.gesperrt || !S.R || S.R.gesperrt) return !!R.gesperrt === !!(S.R && S.R.gesperrt);
    return Math.abs(R.laufzeitumsatz.angebot - S.R.laufzeitumsatz.angebot) < 1e-6 && Math.abs(R.ueberleitung.ebita - S.R.ueberleitung.ebita) < 1e-6;
  };
  H.nan = () => /\bNaN\b|undefined €|Infinity/.test(document.querySelector('#main').textContent + document.querySelector('#status').textContent);
  // Ein Feld prüfen; i: Index in H.felder(). Ergebnis: Liste von Befunden (leer = gut)
  H.pruefeFeld = async (i, view) => {
    const els = H.felder(), el = els[i]; if (!el) return { fehlt: true };
    const p = el.getAttribute('data-p'), name = view + ' · ' + p + (el.getAttribute('aria-label') ? ' (' + el.getAttribute('aria-label') + ')' : '');
    const w = H.neuerWert(el); if (!w) return { name, uebersprungen: 'keine andere Auswahl' };
    const vor = H.akte(), b = [];
    await H.setze(el, w);
    const nach = H.akte();
    if (nach === vor) return { name, ohneWirkung: true, wert: w };
    const pv = H.hole(JSON.parse(vor), p), pn = H.hole(JSON.parse(nach), p);
    if (JSON.stringify(pv) === JSON.stringify(pn)) b.push('Pfad unverändert, anderes geändert');
    if (!H.kernGleich()) b.push('Ergebnis ≠ Rechenkern');
    if (H.nan()) b.push('NaN/undefined in der Anzeige');
    if (document.querySelector('#main').textContent.includes('konnte nicht gezeichnet werden')) b.push('Ansicht zeichnet nicht');
    await H.taste('z'); if (H.akte() !== vor) b.push('Strg+Z nicht byte-gleich');
    if (H.nan()) b.push('NaN nach Rückgängig');
    await H.taste('z', true); if (H.akte() !== nach) b.push('Strg+Umschalt+Z nicht byte-gleich');
    await H.taste('z'); await H.taste('y'); if (H.akte() !== nach) b.push('Strg+Y wiederholt nicht');
    await H.taste('z'); if (H.akte() !== vor) b.push('zurück zum Ausgang nicht möglich');
    return { name, befunde: b };
  };
}

(async () => {
  assert.strictEqual(fs.readFileSync(DATEI, 'utf8'), baue(), 'dist/kalkulationstool.html ist nicht aktuell: npm run build');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const pg = await ctx.newPage();
  const konsole = [];
  pg.on('console', (m) => { if (m.type() === 'error') konsole.push(m.text()); });
  pg.on('pageerror', (e) => konsole.push(e.message));
  await pg.addInitScript(() => { window.KALK_TEST = {}; });
  await pg.goto(URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); }); await pg.reload();   // Light: Abschnitt 17
  await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(150);
  await pg.evaluate(seiteHilfen);
  // U17: unter 1.500 px startet die Kennzahlenspalte zu, oben steht der Streifen; „Alle Kennzahlen“ öffnet die Spalte (bleibt gespeichert)
  {
    const st = await pg.evaluate(() => ({ zu: document.querySelector('#shell').classList.contains('status-zu'), kst: [...document.querySelectorAll('#main > .ks-streifen .kst .l')].map((x) => x.textContent) }));
    ok(st.zu && ['Angebot', 'EBITA', 'Freigabe'].every((x) => st.kst.includes(x)), 'U17: bei 1.440 px Spalte zu, Streifen mit Angebot, EBITA, Freigabe (' + JSON.stringify(st) + ')');
    await pg.click('#main > .ks-streifen [data-act="leiste"]'); await pg.waitForTimeout(120);
    const st2 = await pg.evaluate(() => ({ zu: document.querySelector('#shell').classList.contains('status-zu'), streifen: !!document.querySelector('#main > .ks-streifen'), ls: localStorage.getItem('kalk-kennzahlen'), fokus: document.activeElement.id }));
    ok(!st2.zu && !st2.streifen && st2.ls === 'auf' && st2.fokus === 'st-tg', 'U17: „Alle Kennzahlen“ öffnet die Spalte, der Streifen entfällt (' + JSON.stringify(st2) + ')');
  }
  const AUSGANG = await pg.evaluate(() => E2E.akte());

  // ── 1 Feld-Durchlauf ──
  const stat = { felder: 0, ohneWirkung: [], uebersprungen: 0, ansichten: {} };
  const durchlauf = async (view, detail) => {
    const anzahl = await pg.evaluate(() => E2E.felder().length);
    for (let i = 0; i < anzahl; i++) {
      const k0 = konsole.length;
      const r = await pg.evaluate(([i, v]) => E2E.pruefeFeld(i, v), [i, view + (detail ? ' (Detail)' : '')]);
      if (r.fehlt) { befunde.push(view + ': Feld ' + i + ' verschwunden'); break; }
      if (r.uebersprungen) { stat.uebersprungen++; continue; }
      stat.felder++; stat.ansichten[view] = (stat.ansichten[view] || 0) + 1;
      if (r.ohneWirkung) { stat.ohneWirkung.push(r.name + ' → ' + JSON.stringify(r.wert)); continue; }
      ok(!r.befunde.length, r.name + ': ' + r.befunde.join('; '));
      ok(konsole.length === k0, r.name + ': Konsolenfehler ' + konsole.slice(k0).join(' | '));
      // Meldungsdialog (z. B. „Gesperrt“) schließen
      await pg.evaluate(() => { const d = document.querySelector('#dlg'); if (d.open) d.close(''); });
    }
  };
  for (const v of VIEWS) {
    await pg.evaluate((v) => E2E.geh(v), v);
    await durchlauf(v, false);
    // Detail: erste drei Zeilen mit Auswahl
    const zeilen = await pg.evaluate(() => document.querySelectorAll('#main tr.wahl').length);
    for (let z = 0; z < Math.min(3, zeilen); z++) {
      if (!(await pg.evaluate(async (z) => { const r = document.querySelectorAll('#main tr.wahl')[z]; if (r) { r.click(); await E2E.warte(); } return !!r; }, z))) break;
      await durchlauf(v, true);
    }
    ok(await pg.evaluate((a) => E2E.akte() === a, AUSGANG), v + ': Akte nach dem Durchlauf wie am Anfang');
  }
  // Jahressicht: dieselben Ansichten für ein einzelnes Jahr
  await pg.selectOption('#jahr-sel', '2029');
  for (const v of ['personal', 'overhead', 'opex', 'zuschlaege', 'verteilung', 'preisblatt']) { await pg.evaluate((v) => E2E.geh(v), v); await durchlauf(v + '@2029', false); }
  await pg.selectOption('#jahr-sel', 'lz');
  ok(stat.felder > 300, 'Feld-Durchlauf deckt über 300 Felder ab: ' + stat.felder);

  // ── 2 Ungültige Eingaben: Meldung, Akte unverändert ──
  for (const [v, sel, wert] of [['zuschlaege', '[data-p="saetze.standard.gewinn"]', 'abc'], ['zuschlaege', '[data-p="saetze.standard.gewinn"]', '-5'],
    ['projekt', '[data-p="zielmarge"]', '1e400'], ['projekt', '[data-p="zielmarge"]', '-1'], ['kalender', '[data-p="kalender.krankheit"]', '-3']]) {
    await pg.evaluate((v) => E2E.geh(v), v);
    const vor = await pg.evaluate(() => E2E.akte());
    const da = await pg.$('#main ' + sel); if (!da) { befunde.push('Feld fehlt: ' + v + ' ' + sel); continue; }
    await pg.fill('#main ' + sel, wert); await pg.press('#main ' + sel, 'Enter'); await pg.waitForTimeout(60);
    const nach = await pg.evaluate(() => E2E.akte());
    ok(nach === vor, 'Ungültig „' + wert + '“ in ' + sel + ' ändert die Akte nicht');
    ok(await pg.evaluate(() => document.querySelector('#toast').classList.contains('an') || !!document.querySelector('#main .fehl')), 'Ungültig „' + wert + '“: Meldung oder Markierung');
    if (nach !== vor) await pg.evaluate(() => E2E.taste('z'));
    await pg.evaluate(() => E2E.geh('start'));
  }

  // ── 3 Aktionen: Anlegen und Löschen je Liste ──
  for (const v of ['preise', 'personal', 'overhead', 'capex', 'opex', 'miete', 'fremd', 'sopro', 'impl']) {
    await pg.evaluate((v) => E2E.geh(v), v);
    const vor = await pg.evaluate(() => E2E.akte());
    const neu = await pg.evaluate(async () => { const b = document.querySelector('#main [data-act$="-neu"]:not([data-act="band-neu"]):not([data-act="ev-neu"])'); if (b) { b.click(); await E2E.warte(); } return b ? b.getAttribute('data-act') : null; });
    if (!neu) { befunde.push(v + ': kein Knopf zum Anlegen gefunden'); continue; }
    await pg.waitForTimeout(80);
    await pg.evaluate(() => { const d = document.querySelector('#dlg'); if (d.open) d.querySelector('button.prim') && d.querySelector('button.prim').click(); });
    await pg.waitForTimeout(80);
    const nach = await pg.evaluate(() => E2E.akte());
    ok(nach !== vor, v + ': Anlegen ändert die Akte');
    ok(await pg.evaluate(() => E2E.kernGleich() && !E2E.nan()), v + ': nach Anlegen Ergebnis = Kern, kein NaN');
    await pg.evaluate(() => E2E.taste('z')); ok(await pg.evaluate((a) => E2E.akte() === a, vor), v + ': Anlegen rückgängig');
    await pg.evaluate(() => E2E.taste('y')); ok(await pg.evaluate((a) => E2E.akte() === a, nach), v + ': Anlegen wiederholt');
    // Löschen (letzte Zeile): Knopf in der Liste oder im Detail
    const weg = await pg.evaluate(async () => { const L = document.querySelectorAll('#main .card.detail [data-act$="-weg"], #main [data-act="team-weg"]'), b = L[L.length - 1]; if (b) { b.click(); await E2E.warte(); } return !!b; });
    if (weg) {
      await pg.waitForTimeout(80);
      await pg.evaluate(() => { const d = document.querySelector('#dlg'); if (d.open) { const b = d.querySelector('button.prim'); if (b) b.click(); } });
      await pg.waitForTimeout(80);
      const nachWeg = await pg.evaluate(() => E2E.akte());
      ok(nachWeg !== nach, v + ': Löschen ändert die Akte');
      ok(await pg.evaluate(() => !E2E.nan()), v + ': nach Löschen kein NaN');
      await pg.evaluate(() => E2E.taste('z')); ok(await pg.evaluate((a) => E2E.akte() === a, nach), v + ': Löschen rückgängig');
    } else befunde.push(v + ': kein Knopf zum Löschen gefunden');
    await pg.evaluate(() => E2E.taste('z'));
    ok(await pg.evaluate((a) => E2E.akte() === a, vor), v + ': zurück zum Ausgang');
  }

  // ── 4 Kette: 60 zufällige Änderungen über alle Ansichten, alles zurück und wieder vor ──
  {
    let s = 4711; const zufall = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    const stände = [await pg.evaluate(() => E2E.akte())];
    let versuche = 0;
    while (stände.length < 61 && versuche < 400) {
      versuche++;
      const v = VIEWS[Math.floor(zufall() * (VIEWS.length - 1))];
      await pg.evaluate((v) => E2E.geh(v), v);
      const r = await pg.evaluate(async (x) => { const els = E2E.felder(); if (!els.length) return null; const el = els[Math.floor(x * els.length)], w = E2E.neuerWert(el); if (!w) return null; const vor = E2E.akte(); await E2E.setze(el, w); const d = document.querySelector('#dlg'); if (d.open) d.close(''); return E2E.akte() === vor ? null : E2E.akte(); }, zufall());
      if (r) stände.push(r);
    }
    ok(stände.length === 61, 'Kette: 60 Änderungen erzeugt (' + (stände.length - 1) + ')');
    let rueckOk = true, vorOk = true;
    for (let i = stände.length - 2; i >= 0; i--) { await pg.evaluate(() => E2E.taste('z')); if (await pg.evaluate(() => E2E.akte()) !== stände[i]) { rueckOk = false; befunde.push('Kette: Rückgängig bei Schritt ' + i + ' nicht byte-gleich'); break; } }
    ok(rueckOk, 'Kette: 60 × Rückgängig führt Schritt für Schritt zum Ausgang');
    for (let i = 1; i < stände.length; i++) { await pg.evaluate(() => E2E.taste('y')); if (await pg.evaluate(() => E2E.akte()) !== stände[i]) { vorOk = false; befunde.push('Kette: Wiederholen bei Schritt ' + i + ' nicht byte-gleich'); break; } }
    ok(vorOk, 'Kette: 60 × Wiederholen führt Schritt für Schritt zum Ende');
    ok(await pg.evaluate(() => E2E.kernGleich() && !E2E.nan()), 'Kette: Ergebnis = Kern');
    for (let i = 0; i < 60; i++) await pg.evaluate(() => E2E.taste('z'));
    ok(await pg.evaluate((a) => E2E.akte() === a, AUSGANG), 'Kette: wieder am Ausgang');
  }

  // ── 5 Verlauf ──
  {
    await pg.evaluate(() => E2E.geh('zuschlaege'));
    const u0 = await pg.evaluate(() => window.KALK_TEST.S.undo.length);
    await pg.evaluate(async () => { for (let i = 0; i < 210; i++) { const el = document.querySelector('#main [data-p="saetze.standard.gewinn"]'); el.value = String(5 + (i % 2)); el.dispatchEvent(new Event('change', { bubbles: true })); await E2E.warte(); } });
    ok(await pg.evaluate(() => window.KALK_TEST.S.undo.length) === 200, 'Verlauf hält höchstens 200 Schritte (vorher ' + u0 + ')');
    // gespeicherter Stand: Speichern, ändern, Rückgängig → nicht mehr „ungespeichert“
    await pg.evaluate(() => { const S = window.KALK_TEST.S; S.undo = []; S.redo = []; });
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-act="save"]')]);
    await dl.path();
    ok(await pg.evaluate(() => !window.KALK_TEST.S.dirty), 'Nach dem Speichern gespeichert');
    await pg.evaluate(async () => { const el = document.querySelector('#main [data-p="saetze.standard.gewinn"]'); el.value = '9'; el.dispatchEvent(new Event('change', { bubbles: true })); await E2E.warte(); });
    ok(await pg.evaluate(() => window.KALK_TEST.S.dirty), 'Nach Änderung ungespeichert');
    await pg.evaluate(() => E2E.taste('z'));
    ok(await pg.evaluate(() => !window.KALK_TEST.S.dirty), 'Rückgängig zum gespeicherten Stand: wieder gespeichert');
    await pg.evaluate(() => E2E.taste('y'));
    ok(await pg.evaluate(() => window.KALK_TEST.S.dirty), 'Wiederholen: wieder ungespeichert');
    // Neu leert den Verlauf
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="neu"]'); await pg.waitForTimeout(100);
    if (await pg.evaluate(() => document.querySelector('#dlg').open && !document.querySelector('#ss'))) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(100); }
    ok(await pg.evaluate(() => !!document.querySelector('#dlg[open] #ss')), 'U7: Neu öffnet den Schnellstart');
    await pg.fill('#ss-name', 'Schnellstart-Test'); await pg.fill('#ss-ziel', '7,5'); await pg.fill('#ss-sop', '2028-01-01'); await pg.fill('#ss-eop', '2029-12-31');
    await pg.press('#ss-name', 'Enter'); await pg.waitForTimeout(120);
    const ss = await pg.evaluate(() => { const S = window.KALK_TEST.S; return { name: S.P.kopf.name, ziel: S.P.zielmarge, z: S.P.zeitraum, view: S.view, offen: document.querySelector('#dlg').open }; });
    ok(ss.name === 'Schnellstart-Test' && ss.ziel === 0.075 && ss.z.sop === '2028-01-01' && ss.z.eop === '2029-12-31' && ss.view === 'start' && !ss.offen, 'U7: Leer anlegen übernimmt Projekt, Zielmarge und Laufzeit; Enter wählt „leer“ (' + JSON.stringify(ss) + ')');
    ok(await pg.evaluate(() => window.KALK_TEST.S.undo.length === 0 && window.KALK_TEST.S.redo.length === 0), 'Neu leert den Verlauf');
    ok(await pg.evaluate(() => JSON.stringify(window.KALK_TEST.S.P.anlauf) === JSON.stringify(window.PZKALK.ANLAUF_VORGABE)), 'Neu: Anlauf mit der Vorgabe 80 % in 3 Monaten (K3)');
  }

  // ── 6 Ablauf ohne Beispiel: leere Kalkulation bis Preisanlage ──
  {
    const T = (sel, w) => pg.evaluate(async ([s, w]) => { const el = document.querySelector(s); if (!el) throw new Error('fehlt: ' + s); el.value = w; el.dispatchEvent(new Event('change', { bubbles: true })); await E2E.warte(); }, [sel, w]);
    await pg.evaluate(() => E2E.geh('projekt'));
    const projFelder = await pg.evaluate(() => E2E.felder().map((e) => e.getAttribute('data-p')));
    ok(projFelder.includes('zeitraum.sop') && projFelder.includes('zeitraum.eop'), 'Leere Kalkulation: Laufzeit eingebbar');
    await T('#main [data-p="zeitraum.sop"]', '2028-01-01'); await T('#main [data-p="zeitraum.eop"]', '2029-12-31');
    const leer = await pg.evaluate(() => ({ text: document.querySelector('#main').textContent, nan: E2E.nan() }));
    ok(!leer.nan, 'Leere Kalkulation: kein NaN');
    // Ansichten ohne Daten: alle zeichnen, keine Fehler
    const k0 = konsole.length;
    for (const v of VIEWS) { await pg.evaluate((v) => E2E.geh(v), v); const t = await pg.textContent('#main'); ok(!t.includes('konnte nicht gezeichnet werden') && !/\bNaN\b/.test(t), 'Leere Kalkulation: ' + v + ' zeichnet'); }
    ok(konsole.length === k0, 'Leere Kalkulation: keine Konsolenfehler ' + konsole.slice(k0).join(' | '));
  }

  // ── 7 Darstellung und Zeit je Ansicht ──
  await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
  if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
  const zeiten = {};
  for (const w of [1440, 1024, 390]) {
    await pg.setViewportSize({ width: w, height: 860 });
    for (const v of VIEWS) {
      const t = await pg.evaluate(async (v) => { const t0 = performance.now(); await E2E.geh(v); return performance.now() - t0; }, v);
      if (w === 1440) zeiten[v] = Math.round(t);
      await pg.waitForTimeout(250);
      const breit = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 ? document.documentElement.scrollWidth : 0);
      ok(!breit, 'Kein seitliches Scrollen bei ' + w + ' px in ' + v + (breit ? ' (' + breit + ' px)' : ''));
      const abgeschnitten = await pg.evaluate(() => Array.from(document.querySelectorAll('#main button, #main select, #main input')).filter((e) => {
        if (!(e.offsetParent)) return false; const r = e.getBoundingClientRect(); let p = e.parentElement;
        while (p && p.id !== 'main') { const s = getComputedStyle(p); if (/auto|scroll|hidden/.test(s.overflowX)) { const q = p.getBoundingClientRect(); if (r.right > q.right + 1 || r.left < q.left - 1) return true; } p = p.parentElement; }
        return false; }).length);
      // Bei 390 px scrollen breite Tabellen bewusst seitlich (nur Hinweis); ab 1.024 px soll alles sichtbar sein
      if (w >= 1024) ok(!abgeschnitten, w + ' px, ' + v + ': ' + abgeschnitten + ' Bedienelemente außerhalb des sichtbaren Bereichs ihrer Tabelle');
      else if (abgeschnitten) hinweise.push(w + ' px, ' + v + ': ' + abgeschnitten + ' Bedienelemente erst nach seitlichem Scrollen der Tabelle');
    }
  }
  const langsam = Object.entries(zeiten).filter(([, t]) => t > 150);
  ok(!langsam.length, 'Ansichten unter 150 ms: ' + langsam.map(([v, t]) => v + ' ' + t + ' ms').join(', '));

  // ── 8 Dateien: Speichern → Öffnen, fehlerhafte Dateien, eingeschleustes HTML, Druckansicht ──
  {
    await pg.setViewportSize({ width: 1440, height: 900 });
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'kalk-e2e-'));
    const dialog = () => pg.evaluate(() => { const d = document.querySelector('#dlg'); return d.open ? d.textContent : null; });
    const schliesse = async (wahl) => { if (await dialog() !== null) { await pg.click(wahl ? '#dlg button.prim' : '#dlg button:not(.prim)'); await pg.waitForTimeout(100); } };
    const oeffne = async (name, inhalt) => {
      const f = path.join(tmp, name); fs.writeFileSync(f, inhalt);
      await pg.setInputFiles('#file-open', f); await pg.waitForTimeout(250);
      const d = await dialog(); if (d !== null && /Verwerfen/.test(d)) { await schliesse(true); await pg.waitForTimeout(250); }
      return dialog();
    };
    const akte = () => pg.evaluate(() => E2E.akte());
    // Speichern → Öffnen: Akte byte-gleich, Verlauf leer, gespeichert
    const vorher = await akte();
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-act="save"]')]);
    const gespeichert = fs.readFileSync(await dl.path(), 'utf8');
    let d = await oeffne('rund.calc.json', gespeichert); await schliesse(true);
    ok(await akte() === vorher, 'Speichern → Öffnen: Akte byte-gleich');
    ok(await pg.evaluate(() => !window.KALK_TEST.S.dirty && !window.KALK_TEST.S.undo.length), 'Nach Öffnen: gespeichert, Verlauf leer');
    // Fehlerhafte Dateien: Meldung, offene Kalkulation unverändert, keine Konsolenfehler
    const k0 = konsole.length;
    for (const [name, inhalt] of [['kaputt.json', '{ "format": '], ['liste.json', '[]'], ['leer.json', ''], ['zahl.json', '42'], ['fremd.json', '{"hallo": "welt"}']]) {
      d = await oeffne(name, inhalt);
      ok(d !== null && /nicht öffnen|Fehlern/.test(d), 'Fehlerhafte Datei ' + name + ': Meldung (' + String(d).slice(0, 60) + ')');
      await schliesse(true);
      ok(await akte() === vorher, 'Fehlerhafte Datei ' + name + ': Kalkulation unverändert');
    }
    // Schemaverletzung: geöffnet mit Fehlern, Rechnen gesperrt, alle Ansichten zeichnen
    const J = JSON.parse(gespeichert), P = J.projekt || J;
    P.zielmarge = 'viel'; d = await oeffne('schema.calc.json', JSON.stringify(J)); await schliesse(true);
    for (const v of VIEWS) { await pg.evaluate((v) => E2E.geh(v), v); const t = await pg.textContent('#main'); ok(!t.includes('konnte nicht gezeichnet werden') && !/\bNaN\b/.test(t), 'Schemafehler: ' + v + ' zeichnet'); }
    // Eingeschleustes HTML in allen Texten und Prototyp-Verschmutzung: nichts wird ausgeführt
    const nutz = '<img src=x onerror="window.__xss=(window.__xss||0)+1"><svg onload="window.__xss=1">"\'&';
    const J2 = JSON.parse(gespeichert);
    (function streue(o) { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { if (typeof o[k] === 'string' && /^(name|titel|kunde|text|notiz|begruendung|bezeichnung|label|kommentar|ort|standort)$/.test(k)) o[k] = nutz + o[k]; else streue(o[k]); } })(J2);
    const roh = JSON.stringify(J2).replace(/^\{/, '{"__proto__": {"verschmutzt": 1}, ');
    d = await oeffne('xss.calc.json', roh); await schliesse(true);
    for (const v of VIEWS) { await pg.evaluate((v) => E2E.geh(v), v); }
    for (const v of ['personal', 'preise', 'capex']) { await pg.evaluate((v) => E2E.geh(v), v); await pg.evaluate(async () => { const r = document.querySelector('#main tr.wahl'); if (r) { r.click(); await E2E.warte(); } }); }
    const xss = await pg.evaluate(() => ({ lief: window.__xss || 0, tags: document.querySelectorAll('#main img[onerror], #main svg[onload], #status img[onerror]').length, proto: ({}).verschmutzt }));
    ok(!xss.lief && !xss.tags, 'Eingeschleustes HTML wird nicht ausgeführt (' + JSON.stringify(xss) + ')');
    ok(xss.proto === undefined, 'Keine Prototyp-Verschmutzung aus der Datei');
    ok(konsole.length === k0, 'Dateien: keine Konsolenfehler ' + konsole.slice(k0).join(' | '));
    // CSV: Text, den Excel als Formel läse, wird entschärft
    const J3 = JSON.parse(gespeichert), P3 = J3.projekt || J3; P3.preise[0].name = '=HYPERLINK("http://x","y")'; P3.preise[1].name = '@SUMME(1)';
    await oeffne('formel.calc.json', JSON.stringify(J3)); await schliesse(true);
    await pg.click('#dd-datei summary'); await pg.click('[aria-controls="dd-export"]');
    const [dlc] = await Promise.all([pg.waitForEvent('download'), pg.click('#dd-export [data-act="csv-preisblatt"]')]);
    const csvText = fs.readFileSync(await dlc.path(), 'utf8');
    ok(csvText.includes("'=HYPERLINK") && csvText.includes("'@SUMME") && !/(^|;)"?=HYPERLINK/m.test(csvText), 'CSV: Formeln in Namen entschärft');
    // sehr große Datei: Meldung statt Lesen
    const gross = path.join(tmp, 'gross.calc.json'); fs.writeFileSync(gross, Buffer.alloc(26 * 1048576, 32));
    await pg.setInputFiles('#file-open', gross); await pg.waitForTimeout(200);
    d = await dialog(); ok(d !== null && /zu groß/.test(d), 'Datei über 25 MB: Meldung'); await schliesse(true);
    // Druckansicht der Angebotsunterlage: Bedienleisten ausgeblendet, Inhalt sichtbar
    await oeffne('rund2.calc.json', gespeichert); await schliesse(true);
    await pg.evaluate(() => E2E.geh('angebot')); await pg.emulateMedia({ media: 'print' });
    const druck = await pg.evaluate(() => ({ kopf: getComputedStyle(document.querySelector('header.top')).display, leiste: document.querySelector('.sidebar') ? getComputedStyle(document.querySelector('.sidebar')).display : 'none', text: document.querySelector('#main').innerText.length }));
    ok(druck.kopf === 'none' && druck.leiste === 'none' && druck.text > 500, 'Druckansicht: nur die Unterlage (' + JSON.stringify(druck) + ')');
    const pdf = await pg.pdf({ format: 'A4' }); ok(pdf.length > 20000, 'Druck als PDF erzeugt (' + pdf.length + ' Byte)');
    await pg.emulateMedia({ media: 'screen' });
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  // ── 8b Monte-Carlo im Hintergrund: Oberfläche bleibt flüssig, Ergebnis wie im Hauptfaden ──
  {
    await pg.evaluate(() => E2E.geh('risiko'));
    const mc = await pg.evaluate(() => new Promise((fertig) => {
      const S = window.KALK_TEST.S; S.mc = null; let luecke = 0, last = performance.now(); const t0 = last;
      const tick = () => { const n = performance.now(); luecke = Math.max(luecke, n - last); last = n; if (S.mc) fertig({ luecke: Math.round(luecke), dauer: Math.round(n - t0) }); else if (n - t0 > 30000) fertig({ zeit: true }); else requestAnimationFrame(tick); };
      document.querySelector('#main [data-act="mc-rechnen"]').click(); requestAnimationFrame(tick);
    }));
    ok(!mc.zeit && mc.luecke < 120, 'Monte-Carlo hält die Oberfläche nicht an (längste Pause ' + mc.luecke + ' ms bei ' + mc.dauer + ' ms Rechnung)');
    ok(await pg.evaluate(() => JSON.stringify(window.KALK_TEST.S.mc.r) === JSON.stringify(window.PZKALKMC.simuliere(window.KALK_TEST.S.P, null, { n: 2000, seed: 4711 }))), 'Monte-Carlo im Worker = Hauptfaden');
    ok(await pg.evaluate(() => !/rechnet …/.test(document.querySelector('#main').textContent)), 'Monte-Carlo: Ergebnis angezeigt');
  }

  // ── 8c Barrierefreiheit (axe-core, wenn installiert: npm i --no-save axe-core): keine ernsten oder kritischen Verstöße ──
  {
    let axePfad = null; try { axePfad = require.resolve('axe-core/axe.min.js'); } catch (e) { hinweise.push('axe-core nicht installiert: Prüfung der Barrierefreiheit übersprungen'); }
    if (axePfad) {
      await pg.addScriptTag({ content: fs.readFileSync(axePfad, 'utf8') });
      // Ohne Übergänge: axe sähe sonst die Meldung (#toast) halb eingeblendet mit Mischfarbe; sichtbar wird sie mitgeprüft
      await pg.emulateMedia({ reducedMotion: 'reduce' });
      for (const v of VIEWS) {
        await pg.evaluate((v) => E2E.geh(v), v); await pg.waitForTimeout(80);
        const vs = await pg.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => x.id + ' (' + x.nodes.length + ': ' + x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ') + ')'));
        ok(!vs.length, 'Barrierefreiheit ' + v + ': ' + vs.join(', '));
      }
      await pg.emulateMedia({ reducedMotion: 'no-preference' });
    }
  }

  // ── 9 Verlauf: Liste mit Sprung, Meldung mit Werten, Sonderfälle ──
  {
    const akte = () => pg.evaluate(() => E2E.akte());
    const st = () => pg.evaluate(() => { const S = window.KALK_TEST.S; return { undo: S.undo.length, redo: S.redo.length, view: S.view, dirty: S.dirty, text: S.undo.length ? S.undo[S.undo.length - 1].text : '' }; });
    const toast = () => pg.textContent('#toast');
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
    const A = [await akte()], orte = [];
    for (const v of ['projekt', 'kalender', 'zuschlaege']) {
      const r = await pg.evaluate(async (v) => { await E2E.geh(v); const el = E2E.felder().find((e) => /^(pct|zahl|euro|ganz)$/.test(e.getAttribute('data-t'))); await E2E.setze(el, E2E.neuerWert(el)); return el.getAttribute('aria-label') || el.getAttribute('data-p'); }, v);
      A.push(await akte()); orte.push(v);
      const s = await st();
      ok(/: .+ → .+/.test(s.text), 'Verlauf nennt alten und neuen Wert (' + s.text + ')');
    }
    ok((await st()).undo === 3, 'Drei Änderungen im Verlauf');
    await pg.evaluate(() => E2E.geh('start'));
    // Liste: drei Stände + Ausgangsstand, der neueste ist der aktuelle
    await pg.click('#dd-verlauf summary'); await pg.waitForTimeout(50);
    const liste = await pg.evaluate(() => Array.from(document.querySelectorAll('#vl-menu button.vl')).map((b) => ({ n: +b.getAttribute('data-n'), jetzt: b.classList.contains('jetzt'), text: b.textContent })));
    ok(liste.length === 4 && liste[0].jetzt && liste[0].n === 0 && liste[3].n === -3 && /Ausgangsstand/.test(liste[3].text), 'Verlaufsliste: aktueller Stand oben, Ausgangsstand unten (' + liste.map((x) => x.n).join(',') + ')');
    ok(/Zuschläge/.test(liste[0].text) && /Projekt/.test(liste[2].text), 'Verlaufsliste nennt die Ansicht');
    await pg.click('#vl-menu [data-n="-3"]'); await pg.waitForTimeout(100);
    let s = await st();
    ok(await akte() === A[0] && s.undo === 0 && s.redo === 3 && s.view === orte[0], 'Sprung zum Ausgangsstand: Akte wie vorher, Ansicht der ersten Änderung (' + s.view + ')');
    ok(/3 Schritte/.test(await toast()), 'Meldung nennt die Zahl der Schritte');
    ok(!s.dirty, 'Ausgangsstand ist nicht ungespeichert');
    await pg.click('#dd-verlauf summary'); await pg.waitForTimeout(50);
    ok(await pg.evaluate(() => document.querySelectorAll('#vl-menu button.vl.vor').length) === 3, 'Rückgängig gemachte Schritte stehen als „Wiederholen bis“ in der Liste');
    await pg.click('#vl-menu [data-n="2"]'); await pg.waitForTimeout(100);
    s = await st(); ok(await akte() === A[2] && s.undo === 2 && s.redo === 1 && s.view === orte[1], 'Sprung vor um zwei Schritte');
    await pg.click('#dd-verlauf summary'); await pg.click('#vl-menu [data-n="1"]'); await pg.waitForTimeout(100);
    ok(await akte() === A[3], 'Sprung zum neuesten Stand');
    await pg.click('#dd-verlauf summary'); await pg.click('#vl-menu [data-n="-1"]'); await pg.waitForTimeout(100);
    ok(await akte() === A[2] && (await st()).redo === 1, 'Sprung einen Schritt zurück');
    await pg.evaluate(() => E2E.taste('y')); ok(await akte() === A[3], 'Strg+Y nach dem Sprung');
    // Variante sichern und übernehmen: je ein Schritt
    await pg.evaluate(() => E2E.geh('varianten'));
    await pg.evaluate(async () => { const el = document.querySelector('#main input[data-hebel]:not([data-hebel="name"])'); el.value = '5'; el.dispatchEvent(new Event('change', { bubbles: true })); await E2E.warte(); });
    const u0 = (await st()).undo, V0 = await akte();
    await pg.evaluate(async () => { document.querySelector('#main [data-act="vr-sichern"]').click(); await E2E.warte(); });
    const V1 = await akte();
    await pg.evaluate(async () => { document.querySelector('#main [data-act="vr-uebernehmen"][data-k="0"]').click(); await E2E.warte(); });
    await pg.click('#dlg button.prim'); await pg.waitForTimeout(100);
    const V2 = await akte();
    ok(V1 !== V0 && V2 !== V1 && (await st()).undo === u0 + 2, 'Variante sichern und übernehmen: je ein Schritt');
    await pg.evaluate(() => E2E.taste('z')); ok(await akte() === V1, 'Rückgängig nach Übernahme der Variante: Arbeitsstand wie vorher');
    await pg.evaluate(() => E2E.taste('z')); ok(await akte() === V0, 'Rückgängig nach Sichern: Variante weg');
    // Stand einfrieren: ein Schritt
    await pg.evaluate(() => E2E.geh('staende'));
    const F0 = await akte();
    await pg.evaluate(async () => { const b = document.querySelector('#main [data-act="st-frieren"]'); if (b) { document.querySelector('#st-bearb').value = 'Anna Kalk'; b.click(); await E2E.warte(); } });
    ok(await akte() !== F0 && JSON.parse(await akte()).staende.length >= 1, 'Stand eingefroren');
    await pg.evaluate(() => E2E.taste('z')); ok(await akte() === F0, 'Rückgängig nimmt das Einfrieren zurück');
    // Fokus im Eingabefeld: Strg+Z gehört dem Feld, nicht dem Projekt
    await pg.evaluate(() => E2E.geh('projekt'));
    const f0 = await akte(), uF = (await st()).undo;
    const sel = await pg.evaluate(() => { const el = E2E.felder().find((e) => e.getAttribute('data-t') === 'text'); el.id = el.id || 'e2e-fokus'; return '#' + el.id; });
    await pg.click(sel); await pg.keyboard.type('XYZ'); await pg.keyboard.press('Control+z');
    ok(await akte() === f0 && (await st()).undo === uF, 'Strg+Z im Feld mit ungespeicherter Eingabe: Projekt unberührt');
    await pg.keyboard.press('Control+a'); await pg.keyboard.press('Delete');
    await pg.evaluate((s) => document.querySelector(s).blur(), sel); await pg.waitForTimeout(80);
    if ((await st()).undo > uF) await pg.evaluate(() => E2E.taste('z'));
    ok(await akte() === f0, 'Feld zurückgesetzt');
    // Entwurf nach Neuladen: Akte bleibt, ungespeichert, Verlauf beginnt neu
    await pg.evaluate(async () => { await E2E.geh('kalender'); const el = E2E.felder().find((e) => e.getAttribute('data-t') === 'zahl'); await E2E.setze(el, E2E.neuerWert(el)); });
    const E0 = await akte();
    await pg.reload(); await pg.waitForTimeout(300);
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
    await pg.evaluate(seiteHilfen);
    s = await st();
    ok(await akte() === E0 && s.dirty && s.undo === 0, 'Entwurf nach Neuladen: Akte gleich, ungespeichert, Verlauf leer (' + JSON.stringify(s) + ')');
    ok(await pg.evaluate(() => document.querySelector('#dd-verlauf').hidden), 'Ohne Verlauf keine Verlaufsliste');
  }

  // ── 10 UX-Block 1: Abweichung an den Kennzahlen (U2), Jahreswerte (U6), Wochenraster per Tastatur (U8) ──
  {
    const akte = () => pg.evaluate(() => E2E.akte());
    const S_ = (f) => pg.evaluate(f);
    const geh = async (v) => { await pg.evaluate((v) => E2E.geh(v), v); };
    const hole = (p) => pg.evaluate((p) => { let o = window.KALK_TEST.S.P; for (const k of p.split('.')) o = o == null ? o : o[k]; return o === undefined ? null : o; }, p);
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
    await pg.evaluate(seiteHilfen);
    // U2: gespeichert = unverändert; Satz ändern → Abweichung an Angebot und Marge; Dialog listet die Eingabe; Basis „Stand“ ohne Stand
    await pg.selectOption('#ks-basis', 'gespeichert'); await pg.evaluate(() => E2E.warte());
    ok((await pg.textContent('.ks-vgl-st')).includes('unverändert'), 'U2: nach dem Öffnen unverändert');
    ok(!(await pg.$$('.ks-cell .d')).length, 'U2: ohne Änderung keine Abweichung');
    await geh('zuschlaege');
    await pg.evaluate(async () => { const el = document.querySelector('#main input[data-p="saetze.standard.gewinn"]'); await E2E.setze(el, { wert: '9' }); });
    const d = await pg.$$eval('.ks-cell .d', (a) => a.map((x) => x.textContent));
    ok(d.length >= 3 && d.every((x) => /^[▲▼]/.test(x)), 'U2: Abweichung an den Kennzahlen (' + d.join(', ') + ')');
    const k = await S_(() => { const R = window.PZKALK.rechne(window.KALK_TEST.S.P), B = window.PZKALK.rechne(JSON.parse(window.KALK_TEST.S.gespeichertP)); return [R.laufzeitumsatz.angebot - B.laufzeitumsatz.angebot]; });
    const dA = await pg.$eval('.ks-cell[data-go="preisblatt"] .d', (x) => x.textContent);
    ok(k[0] > 0 && dA.startsWith('▲'), 'U2: Richtung der Abweichung stimmt mit dem Kern (' + dA + ', ' + Math.round(k[0]) + ' €)');
    await pg.click('[data-act="vgl-zeigen"]'); await pg.waitForTimeout(120);
    const dlg = await pg.textContent('#dlg');
    ok(/Zuschläge · Standard · Gewinn/.test(dlg) && !dlg.includes('saetze.standard') && dlg.includes('Geänderte Eingaben (1)'), 'U2: Dialog nennt die geänderte Eingabe');
    await pg.click('#dlg button.prim'); await pg.waitForTimeout(80);
    await pg.selectOption('#ks-basis', 'stand'); await pg.evaluate(() => E2E.warte());
    ok((await pg.textContent('.ks-vgl-st')).includes('Noch kein Stand') && !(await pg.$$('.ks-cell .d')).length, 'U2: Basis „letzter Stand“ ohne Stand: Hinweis, keine Abweichung');
    await pg.selectOption('#ks-basis', 'aus'); await pg.evaluate(() => E2E.warte());
    ok(!(await pg.$('.ks-vgl-st')) && !(await pg.$$('.ks-cell .d')).length, 'U2: Basis „aus“');
    ok(await pg.evaluate(() => localStorage.getItem('kalk-vergleich')) === 'aus', 'U2: Wahl der Basis bleibt gespeichert');
    await pg.selectOption('#ks-basis', 'gespeichert'); await pg.evaluate(() => E2E.warte());

    // U6: nach rechts ausfüllen (Verlaufszeile leert spätere Jahre; Sätze je Jahr setzen sie), fortschreiben, Bereich einfügen
    await geh('kalender');
    const inp = await pg.$$('#main .verlauf input'), vl = await inp[0].getAttribute('data-vl');
    const js = await pg.evaluate(() => [...document.querySelectorAll('#main .verlauf')[0].querySelectorAll('input')].map((x) => x.getAttribute('data-p').split('.').pop())), nV = js.length;
    let A0 = await akte(), u0 = await S_(() => window.KALK_TEST.S.undo.length);
    await inp[0].click();
    // U20: beim Fokus nur das Zeichen ⋯; Alt+↓ öffnet die Leiste, Esc führt ins Feld zurück (vor dem Tippen: der Fokuswechsel übernimmt den Wert)
    ok(await pg.isVisible('#jw-mehr') && !(await pg.isVisible('#jw-tools')), 'U20: beim Fokus nur das Zeichen ⋯, keine Leiste');
    await pg.keyboard.press('Alt+ArrowDown');
    ok(await pg.isVisible('#jw-tools') && await pg.evaluate(() => !!document.activeElement.closest('#jw-tools')), 'U20: Alt+↓ öffnet die Werkzeugleiste');
    await pg.keyboard.press('Escape');
    ok(await pg.evaluate(() => document.activeElement.getAttribute('data-vl') !== null), 'U20: Esc führt ins Feld zurück');
    await inp[0].fill('31');
    await pg.keyboard.press('Control+r'); await pg.evaluate(() => E2E.warte());
    let m = await hole(vl);
    ok(m && m[js[0]] === 31 && Object.keys(m).length === 1, 'U6: Strg+R in der Verlaufszeile: Startjahr 31, spätere Jahre folgen (' + JSON.stringify(m) + ')');
    ok(await S_(() => window.KALK_TEST.S.undo.length) === u0 + 1, 'U6: Ausfüllen ist ein Schritt');
    await pg.click('#jw-mehr'); ok(await pg.isVisible('#jw-tools'), 'U20: Klick auf ⋯ öffnet die Werkzeugleiste');
    await pg.click('#jw-tools [data-jw="steig"]'); await pg.fill('#jw-tools .jw-steig input', '10'); await pg.keyboard.press('Enter'); await pg.evaluate(() => E2E.warte());
    m = await hole(vl);
    ok(m && nV > 1 && Math.abs(m[js[1]] - 34.1) < 1e-9 && (nV < 3 || Math.abs(m[js[2]] - 37.51) < 1e-9), 'U6: Fortschreiben mit 10 %/Jahr (' + JSON.stringify(m) + ')');
    if (nV > 1) {
      const u21 = await pg.evaluate(() => { const v = document.querySelectorAll('#main .verlauf')[0], z = v.querySelectorAll('.vj'); return { vm: document.querySelectorAll('#main .verlauf .vm').length, d0: !!z[0].querySelector('.vd'), d1: !!z[1].querySelector('.vd'), a1: z[1].querySelector('input').getAttribute('aria-label'), t0: z[0].querySelector('input').getAttribute('data-tip') }; });
      ok(!u21.vm && !u21.d0 && u21.d1 && /geändert gegenüber Vorjahr/.test(u21.a1) && /Startwert/.test(u21.t0), 'U21: Δ am geänderten Jahr, keine Statuszeile, Startwert im Tooltip (' + JSON.stringify(u21) + ')');
    }
    const el0 = (await pg.$$('#main .verlauf input'))[0]; await el0.focus();
    const u1 = await S_(() => window.KALK_TEST.S.undo.length);
    await pg.evaluate(() => { const el = document.activeElement, dt = new DataTransfer(); dt.setData('text/plain', '30\t29\t28\t27\t26\n1,5\t2\n'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
    await pg.evaluate(() => E2E.warte());
    m = await hole(vl); const vl2 = await pg.evaluate(() => document.querySelectorAll('#main .verlauf')[1].querySelector('input').getAttribute('data-vl')), m2 = await hole(vl2);
    ok(m[js[0]] === 30 && (nV < 2 || m[js[1]] === 29) && m2 && Math.abs(m2[js[0]] - 0.015) < 1e-12, 'U6: Excel-Bereich über zwei Zeilen eingefügt (' + JSON.stringify(m) + ' / ' + JSON.stringify(m2) + ')');
    ok(await S_(() => window.KALK_TEST.S.undo.length) === u1 + 1, 'U6: Einfügen ist ein Schritt');
    const A1 = await akte();
    await pg.evaluate(() => { const el = document.querySelectorAll('#main .verlauf input')[0], dt = new DataTransfer(); el.focus(); dt.setData('text/plain', '30\tabc'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
    await pg.evaluate(() => E2E.warte());
    ok(await akte() === A1, 'U6: fehlerhafter Bereich wird nicht eingefügt');
    for (let i = 0; i < 3; i++) await pg.evaluate(() => E2E.taste('z'));
    ok(await akte() === A0, 'U6: drei Rückgängig führen zum Ausgang zurück');
    await geh('zuschlaege'); await pg.click('[data-act="satz-jahre"][data-b="personal"]'); await pg.evaluate(() => E2E.warte());
    const si = await pg.$('.satz-jahre input[data-p^="saetze.personal.gewinn"]'); await si.click(); await si.fill('7'); await pg.keyboard.press('Control+r'); await pg.evaluate(() => E2E.warte());
    const g = await hole('saetze.personal.gewinn');
    ok(g && Object.keys(g).length === nV && Object.values(g).every((x) => x === 0.07), 'U6: Sätze je Jahr: alle späteren Jahre gesetzt (' + JSON.stringify(g) + ')');
    await pg.evaluate(() => E2E.taste('z'));

    // U8: Wochenraster per Tastatur
    await geh('schicht');
    ok(await pg.$$eval('.raster[data-i="0"] .rc[tabindex="0"]', (a) => a.length) === 1, 'U8: eine Zelle je Raster in der Tab-Reihenfolge');
    const bel = () => hole('schichtmodelle.0.belegung');
    const B0 = JSON.stringify(await bel());
    await pg.focus('#rc-0-0-0'); const v0 = (await bel())[0][0];
    await pg.keyboard.press('Space'); await pg.evaluate(() => E2E.warte());
    ok((await bel())[0][0] === (v0 >= 1 ? 0 : 1) && await pg.evaluate(() => document.activeElement.id) === 'rc-0-0-0', 'U8: Leertaste schaltet um, Fokus bleibt');
    await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('Shift+ArrowRight'); await pg.keyboard.press('Shift+ArrowDown');
    ok(await pg.$$eval('.raster[data-i="0"] .rc.mark', (a) => a.length) === 4, 'U8: Umschalt+Pfeil markiert 2 × 2 Stunden');
    await pg.keyboard.press('Space'); await pg.evaluate(() => E2E.warte());
    const b1 = await bel(), z = [[0, 1], [0, 2], [1, 1], [1, 2]].map(([d, s]) => b1[d][s]);
    ok(z.every((x) => x === z[0]), 'U8: Bereich einheitlich belegt (' + z.join(',') + ')');
    ok(await pg.getAttribute('#' + await pg.evaluate(() => document.activeElement.id), 'aria-checked') !== null, 'U8: Zelle meldet ihren Zustand (aria-checked)');
    await pg.evaluate(() => E2E.taste('z')); await pg.evaluate(() => E2E.taste('z'));
    ok(JSON.stringify(await bel()) === B0, 'U8: Rückgängig stellt das Raster wieder her');
  }

  // ── 11 Risikosatz aus der Simulation (K1, ENTSCHEIDUNGEN Nr. 31) ──
  {
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
    await pg.evaluate(seiteHilfen);
    await pg.evaluate(() => E2E.geh('risiko'));
    const r0 = await pg.evaluate(() => window.KALK_TEST.S.P.saetze.standard.risiko);
    await pg.click('[data-act="mc-rechnen"]'); await pg.click('[data-act="rk-kalibrieren"]');   // beide gleichzeitig im Hintergrund
    await pg.waitForSelector('.rk-vs', { timeout: 60000 }); await pg.waitForFunction(() => !!window.KALK_TEST.S.mc, null, { timeout: 60000 });
    ok(true, 'K1: Simulation und Vorschlag laufen gleichzeitig, beide Ergebnisse kommen an');
    const vText = await pg.textContent('.rk-vs');
    ok(/Vorschlag: [\d,]+ % Standard-Risikosatz/.test(vText) && /bestätigt/.test(vText), 'K1: Vorschlag angezeigt (' + vText.slice(0, 90) + ')');
    const kern = await pg.evaluate(() => { const P = window.KALK_TEST.S.P, k = window.PZKALKMC.kalibriereRisikosatz(P, { n: 2000, seed: 4711 }); return k.satz; });
    const u0 = await pg.evaluate(() => window.KALK_TEST.S.undo.length);
    await pg.click('[data-act="rk-uebernehmen"]'); await pg.evaluate(() => E2E.warte());
    const st = await pg.evaluate(() => ({ r: window.KALK_TEST.S.P.saetze.standard.risiko, v: window.KALK_TEST.S.P.risiko.vorschlag, u: window.KALK_TEST.S.undo.length }));
    ok(st.r === kern && st.v.satz === kern && st.v.uebernommen === true && st.u === u0 + 1, 'K1: Übernehmen setzt den Satz wie der Kern im Hauptfaden (' + st.r + ') in einem Schritt');
    const main = await pg.textContent('#main');
    ok(!main.includes('seit der letzten Simulation geändert') && /im Angebot gedeckt/.test(main), 'K1: Simulation passt ohne neues Rechnen zum übernommenen Satz');
    ok(!(await pg.$('[data-act="rk-uebernehmen"]')), 'K1: nach dem Übernehmen kein zweites Übernehmen');
    await pg.evaluate(() => { window.KALK_TEST.aendere((P) => { P.risiko.vorschlag.begruendung = 'Vermerk'; }, 'Vermerk'); return E2E.warte(); });
    ok(!(await pg.textContent('#main')).includes('seit der letzten Simulation geändert'), 'K1: ein Vermerk am Vorschlag macht die Simulation nicht ungültig');
    await pg.evaluate(() => E2E.taste('z'));
    await pg.evaluate(() => E2E.taste('z'));
    ok(await pg.evaluate(() => window.KALK_TEST.S.P.saetze.standard.risiko) === r0 && !(await pg.evaluate(() => (window.KALK_TEST.S.P.risiko || {}).vorschlag)), 'K1: Rückgängig stellt Satz und Vermerk zurück');
    await pg.evaluate(() => E2E.taste('y'));
    await pg.evaluate(async () => { await E2E.geh('zuschlaege'); const el = document.querySelector('#main input[data-p="saetze.standard.risiko"]'); await E2E.setze(el, { wert: '2' }); });
    const warn = () => pg.evaluate(() => (window.KALK_TEST.S.pruef || []).filter((c) => /Vorschlag der Simulation/.test(c.text)).map((c) => c.ampel));
    ok((await warn()).join() === 'gelb', 'K1: abweichender Satz ohne Begründung ist gelb');
    await pg.evaluate(() => E2E.geh('risiko'));
    await pg.evaluate(async () => { const el = document.querySelector('#main input[data-p="risiko.vorschlag.begruendung"]'); await E2E.setze(el, { wert: 'Kunde trägt das Mengenrisiko' }); });
    ok(!(await warn()).length, 'K1: mit Begründung kein Hinweis');
  }

  // ── 12 Anlaufkurve (K3, ENTSCHEIDUNGEN Nr. 33) ──
  {
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
    await pg.evaluate(seiteHilfen);
    const info = () => pg.evaluate(() => (window.KALK_TEST.S.pruef || []).filter((c) => /^Kein Anlauf angesetzt/.test(c.text)).map((c) => c.ampel + ':' + c.reg));
    await pg.evaluate(() => E2E.geh('projekt'));
    ok(!(await pg.evaluate(() => window.KALK_TEST.S.P.anlauf)) && (await info()).join() === 'info:projekt', 'K3: ältere Akte ohne Anlauf, Hinweis als Info');
    const lz0 = await pg.evaluate(() => window.KALK_TEST.S.R.laufzeitumsatz.angebot), u0 = await pg.evaluate(() => window.KALK_TEST.S.undo.length);
    await pg.click('[data-act="anlauf-vorgabe"]'); await pg.evaluate(() => E2E.warte());
    const a1 = await pg.evaluate(() => ({ a: window.KALK_TEST.S.P.anlauf, R: window.KALK_TEST.S.R.anlauf, lz: window.KALK_TEST.S.R.laufzeitumsatz.angebot, u: window.KALK_TEST.S.undo.length }));
    ok(a1.a.leistungsgrad === 0.8 && a1.a.monate === 3 && a1.R.aktiv && a1.lz > lz0 && a1.u === u0 + 1, 'K3: Vorgabe ansetzen in einem Schritt, Preise steigen (' + Math.round(a1.lz - lz0) + ' €)');
    ok(!(await info()).length, 'K3: mit Anlauf kein Hinweis');
    const karte = await pg.textContent('#anlauf-karte');
    ok(/Mehrkosten des Anlaufs/.test(karte) && /Mehrbedarf \d{4}/.test(karte) && /FTE \d{4}/.test(karte) && /davon [\d,]+ Anlauf/.test(karte), 'K3: Karte zeigt Mehrkosten und FTE (' + karte.replace(/\s+/g, ' ').slice(0, 140) + ')');
    await pg.evaluate(async () => { await E2E.setze(document.querySelector('#main input[data-p="anlauf.leistungsgrad"]'), { wert: '90' }); });
    const f90 = await pg.evaluate(() => window.KALK_TEST.S.R.anlauf.faktor[window.KALK_TEST.S.R.jahre[0]]);
    ok(f90 > 1 && f90 < a1.R.faktor[Object.keys(a1.R.faktor)[0]], 'K3: höherer Leistungsgrad, kleinerer Mehrbedarf');
    await pg.evaluate(async () => { await E2E.setze(document.querySelector('#main input[data-p="anlauf.leistungsgrad"]'), { wert: '0' }); });
    const abg = await pg.evaluate(() => ({ g: window.KALK_TEST.S.P.anlauf.leistungsgrad, fehl: document.querySelector('#main input[data-p="anlauf.leistungsgrad"]').classList.contains('fehl') }));
    ok(abg.g === 0.9 && abg.fehl, 'K3: Leistungsgrad 0 weist das Feld ab, der Wert bleibt (' + JSON.stringify(abg) + ')');
    ok(await pg.evaluate(() => { const P = JSON.parse(JSON.stringify(window.KALK_TEST.S.P)); P.anlauf.leistungsgrad = 0; return window.PZKALK.pruefe(P).fehler.some((t) => /^Anlauf: Leistungsgrad/.test(t)); }), 'K3: Kern sperrt Leistungsgrad 0 aus einer Datei');
    await pg.evaluate(() => E2E.taste('z')); await pg.evaluate(() => E2E.taste('z'));
    ok(!(await pg.evaluate(() => window.KALK_TEST.S.P.anlauf)) && await pg.evaluate(() => window.KALK_TEST.S.R.laufzeitumsatz.angebot) === lz0, 'K3: Rückgängig bis ohne Anlauf, Preise wie zuvor');
  }

  // ── 13 Arbeitsliste bis zur Abgabe (U1) und Prüfhinweise am Feld (U4) ──
  {
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
    await pg.evaluate(seiteHilfen);
    // Befunde aus einer Datei: Zielmarge fehlt, Verteilung über 100 %, Zulage negativ (die Eingabe ließe das nicht zu)
    const vtId = await pg.evaluate(() => { const T = window.KALK_TEST; let id; T.aendere((P) => { delete P.zielmarge; id = Object.keys(P.verteilung).find((k) => P.verteilung[k].anteile && !P.verteilung[k].korrektur); const v = P.verteilung[id]; v.anteile[Object.keys(v.anteile)[0]] += 0.2; P.personal[0].zulage = -1; }, 'Befunde'); return id; });
    await pg.evaluate(() => E2E.geh('start'));
    const al = await pg.evaluate(() => ({ da: !!document.querySelector('#arbeitsliste'), ms: document.querySelectorAll('#arbeitsliste .ms li').length, ok: document.querySelectorAll('#arbeitsliste .ms li.ok').length,
      jetzt: (document.querySelector('#arbeitsliste .ms li.jetzt') || {}).textContent || '', zeilen: document.querySelectorAll('#arbeitsliste .pz').length, klapp: !document.querySelector('details.klapp').open }));
    ok(al.da && al.ms === 6 && al.ok === 1 && /Keine Fehler/.test(al.jetzt) && al.zeilen >= 3 && al.klapp, 'U1: Arbeitsliste mit 6 Meilensteinen, nächster „Keine Fehler“, Schritte eingeklappt (' + JSON.stringify(al) + ')');
    const ord = await pg.evaluate(() => [...document.querySelectorAll('#arbeitsliste .pl')[0].querySelectorAll('.pz small')].map((x) => +(/Schritt (\d+)/.exec(x.textContent) || [0, 99])[1]));
    ok(ord.length && ord.every((n, i) => !i || n >= ord[i - 1]), 'U1: Fehler in der Reihenfolge der Arbeitsschritte (' + ord.join(',') + ')');
    ok(await pg.evaluate(() => document.querySelectorAll('#nav .grp-pkt i.rot').length >= 2 && document.querySelectorAll('#nav .grp-pkt i.gelb').length >= 1), 'U1: Punkte je Gruppe in der Navigation');
    ok(await pg.evaluate(() => /Lager · Zulage je Stunde in €\/h: -1/.test(document.querySelector('#arbeitsliste').textContent)), 'U4: Schemafehler lesbar statt Pfad');
    // Gehe zu: Feld im Detail einer Liste
    await pg.click('#arbeitsliste [data-feld="personal.0.zulage"]'); await pg.evaluate(() => E2E.warte());
    const z = await pg.evaluate(() => { const a = document.activeElement; const h = a && document.getElementById((a.getAttribute('aria-describedby') || '-').split(' ')[0]); return { view: window.KALK_TEST.S.view, p: a && a.getAttribute('data-p'), inv: a && a.getAttribute('aria-invalid'), rand: a && a.classList.contains('pf-rot'), hint: h && h.textContent }; });
    ok(z.view === 'personal' && z.p === 'personal.0.zulage' && z.inv === 'true' && z.rand && /Zulage/.test(z.hint || ''), 'U4: Gehe zu öffnet das Detail, Fokus auf dem Feld, roter Rand und Hinweis (' + JSON.stringify(z) + ')');
    await pg.evaluate(() => E2E.geh('start'));
    await pg.click('#arbeitsliste [data-feld="zielmarge"]'); await pg.evaluate(() => E2E.warte());
    const zm = await pg.evaluate(() => { const a = document.activeElement; return { p: a && a.getAttribute('data-p'), gelb: a && a.classList.contains('pf-gelb'), inv: a && a.getAttribute('aria-invalid') }; });
    ok(zm.p === 'zielmarge' && zm.gelb && zm.inv === null, 'U4: Gelb am Feld ohne aria-invalid (' + JSON.stringify(zm) + ')');
    await pg.evaluate(async () => { await E2E.setze(document.activeElement, { wert: '8' }); });
    ok(await pg.evaluate(() => !document.querySelector('#main [data-p="zielmarge"]').classList.contains('pf-gelb') && !document.querySelector('#main .pf-hint')), 'U4: Hinweis am Feld verschwindet mit der Eingabe');
    // Beheben: Verteilung anteilig auf 100 %
    await pg.evaluate(() => E2E.geh('start'));
    const u0 = await pg.evaluate(() => window.KALK_TEST.S.undo.length);
    const fx = await pg.$$('#arbeitsliste [data-act="pf-fix"]');
    ok(fx.length >= 1, 'U4: Beheben angeboten');
    await pg.click('#arbeitsliste [data-act="pf-fix"]'); await pg.evaluate(() => E2E.warte());
    const nach = await pg.evaluate((id) => { const S = window.KALK_TEST.S, a = S.P.verteilung[id].anteile; return { s: Object.values(a).reduce((x, y) => x + y, 0), u: S.undo.length, rest: S.pruef.filter((c) => /Teamleiter|Verteilung/.test(c.text) && c.ampel === 'rot').length }; }, vtId);
    ok(Math.abs(nach.s - 1) < 1e-9 && nach.u === u0 + 1 && nach.rest === 0, 'U4: Beheben bringt die Verteilung auf 100 % in einem Schritt (' + JSON.stringify(nach) + ')');
    await pg.evaluate(() => E2E.taste('z'));
    ok(await pg.evaluate((id) => Object.values(window.KALK_TEST.S.P.verteilung[id].anteile).reduce((x, y) => x + y, 0) > 1.1, vtId), 'U4: Rückgängig stellt die Verteilung zurück');
    // Prüfungsseite: dieselben Zeilen mit Gehe zu
    await pg.evaluate(() => E2E.geh('pruefung'));
    ok(await pg.evaluate(() => document.querySelectorAll('#main [data-feld]').length >= 3), 'U4: Prüfungsseite mit Gehe zu');
    // Ohne Fehler und Hinweise: nächster Meilenstein ist das Risiko
    await pg.evaluate(() => { window.KALK_TEST.aendere((P) => { P.personal[0].zulage = 0; P.zielmarge = 0.08; const v = Object.values(P.verteilung).find((x) => x.anteile && Object.values(x.anteile).reduce((a, b) => a + b, 0) > 1.0001); if (v) { const k = Object.keys(v.anteile)[0]; v.anteile[k] -= 0.2; } ['capex', 'opex'].forEach((b) => { if (P.saetze[b]) P.saetze[b].begruendung = 'Test'; }); }, 'aufräumen'); return E2E.geh('start'); });
    const j2 = await pg.evaluate(() => (document.querySelector('#arbeitsliste .ms li.jetzt') || {}).textContent || '');
    ok(/Risiko bewertet/.test(j2), 'U1: ohne Befunde ist der nächste Schritt die Risikobewertung (' + j2 + ')');
  }

  // ── 14 Wirkung am Zahlenfeld (U3) ──
  {
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
    await pg.evaluate(seiteHilfen);
    await pg.evaluate(() => E2E.geh('zuschlaege'));
    const sel = '#main input[data-p="saetze.standard.gewinn"]';
    const kern = (d) => pg.evaluate((d) => { const S = window.KALK_TEST.S, Q = JSON.parse(JSON.stringify(S.P)); Q.saetze.standard.gewinn = d; const R = window.PZKALK.rechne(Q); return R.laufzeitumsatz.angebot - S.R.laufzeitumsatz.angebot; }, d);
    const euroIn = (t) => { const m = /Angebot ([+−-]?[\d.]+(?:,\d+)?) €/.exec(t); return m ? +m[1].replace(/\./g, '').replace(',', '.').replace('−', '-') : NaN; };
    const g0 = await pg.evaluate(() => window.KALK_TEST.S.P.saetze.standard.gewinn), u0 = await pg.evaluate(() => window.KALK_TEST.S.undo.length);
    await pg.focus(sel); await pg.waitForTimeout(50);
    const t1 = await pg.textContent('#wk-tip'), k1 = await kern(Math.round((g0 + 0.01) * 1e10) / 1e10);
    ok(await pg.isVisible('#wk-tip') && /^\+1 Pp\. →/.test(t1) && Math.abs(euroIn(t1) - k1) <= 1, 'U3: Fokus zeigt die Wirkung von +1 Pp. wie der Kern (' + t1 + ' / ' + Math.round(k1) + ')');
    await pg.fill(sel, '8'); await pg.waitForTimeout(250);
    const t2 = await pg.textContent('#wk-tip'), k2 = await kern(0.08);
    ok(/^Vorschau/.test(t2) && Math.abs(euroIn(t2) - k2) <= 1 && await pg.evaluate(() => window.KALK_TEST.S.undo.length) === u0, 'U3: Vorschau beim Tippen ohne Änderung der Kalkulation (' + t2.slice(0, 70) + ')');
    await pg.fill(sel, 'abc'); await pg.waitForTimeout(250);
    ok(/keine Zahl/.test(await pg.textContent('#wk-tip')), 'U3: ungültige Eingabe in der Vorschau benannt');
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(50);
    ok(await pg.inputValue(sel) === await pg.evaluate((s) => document.querySelector(s).defaultValue, sel) && /^\+1 Pp\./.test(await pg.textContent('#wk-tip')) && await pg.evaluate(() => window.KALK_TEST.S.undo.length) === u0, 'U3: Esc verwirft die Eingabe');
    await pg.fill(sel, '8'); await pg.keyboard.press('Enter'); await pg.evaluate(() => E2E.warte());
    ok(await pg.evaluate(() => window.KALK_TEST.S.P.saetze.standard.gewinn) === 0.08 && await pg.evaluate(() => window.KALK_TEST.S.undo.length) === u0 + 1, 'U3: Enter übernimmt in einem Schritt');
    await pg.evaluate(() => E2E.taste('z'));
    // leeres Jahresfeld: Wirkung vom geltenden Wert (Platzhalter) aus
    await pg.evaluate(() => E2E.geh('kalender'));
    const leer = await pg.evaluate(() => { const el = [...document.querySelectorAll('#main .verlauf input[data-t="pct"]')].find((x) => !x.value && x.placeholder); if (!el) return null; el.focus(); return el.getAttribute('data-p'); });
    await pg.waitForTimeout(50);
    ok(leer && /^\+1 Pp\. →/.test(await pg.textContent('#wk-tip')), 'U3: leeres Jahresfeld rechnet vom geltenden Wert (' + leer + ')');
    await pg.evaluate(() => document.activeElement.blur()); await pg.waitForTimeout(30);
    ok(!(await pg.isVisible('#wk-tip')), 'U3: Hinweis verschwindet beim Verlassen');
    // Mengen: Der Hinweis nennt, dass der kalkulierte Preis mitgeht (Nr. 98)
    await pg.evaluate(() => E2E.geh('preise')); const mg = await pg.evaluate(() => { const S = window.KALK_TEST.S, el = [...document.querySelectorAll('#main input[data-p^="preise."][data-p*=".mengen"]')].find((x) => { const p = S.P.preise[+x.getAttribute('data-p').split('.')[1]], k = S.R.kostentraeger.find((q) => q.id === p.id); return x.value && k.quelle === 'kalkulation'; }); if (el) el.focus(); return !!el; });
    await pg.waitForTimeout(80); ok(mg && /Preis neu kalkuliert/.test(await pg.textContent('#wk-tip')), 'Menge: Hinweis nennt den neu kalkulierten Preis (' + mg + ')'); await pg.evaluate(() => document.activeElement.blur());
  }

  // ── 15 Schnellstart aus einer Übergabe (U7 a) ──
  {
    const LPU = require('./daten/lp-uebergabe-beispiel.json');
    const neuSchnell = async () => {
      await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="neu"]'); await pg.waitForTimeout(100);
      if (await pg.evaluate(() => document.querySelector('#dlg').open && !document.querySelector('#ss'))) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(100); }
    };
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
    // Abbruch der Dateiauswahl: nichts angelegt, das Beispiel bleibt
    await neuSchnell();
    let [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('#dlg button.prim')]);
    await pg.evaluate(() => document.querySelector('#file-ue').dispatchEvent(new Event('cancel')));
    ok(await pg.evaluate(() => window.KALK_TEST.S.P.kopf.name === 'Referenzfall A' && !window.KALK_TEST.S.neuAusUebergabe), 'U7: abgebrochene Dateiauswahl legt nichts an');
    // Übergabe gewählt: neue Kalkulation mit Laufzeit und Projekt der Übergabe
    await neuSchnell();
    [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('#dlg button.prim')]);
    await fc.setFiles({ name: 'lager.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(LPU)) }); await pg.waitForTimeout(200);
    const neu = await pg.evaluate(() => { const S = window.KALK_TEST.S; return { name: S.P.kopf.name || '', preise: (S.P.preise || []).length, z: S.P.zeitraum, dlg: document.querySelector('#dlg').open, flag: !!S.neuAusUebergabe }; });
    ok(neu.name !== 'Referenzfall A' && neu.preise === 0 && neu.dlg && !neu.flag && (!LPU.projekt || !LPU.projekt.sop || neu.z.sop === LPU.projekt.sop), 'U7: Übergabe gewählt: neue Kalkulation mit Daten der Übergabe, Abgleich offen (' + JSON.stringify(neu) + ')');
    await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(150);
    ok(await pg.evaluate(() => (window.KALK_TEST.S.P.capex || []).length + (window.KALK_TEST.S.P.positionen || []).length > 0), 'U7: Übernahme füllt die neue Kalkulation');
  }

  // ── 16 Saisonprofil und Spitzen (K2, ENTSCHEIDUNGEN Nr. 32) ──
  {
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
    const R0 = await pg.evaluate(() => window.KALK_TEST.S.R.laufzeitumsatz.angebot);
    await pg.evaluate(async () => { await E2E.geh('personal'); });
    ok(await pg.evaluate(() => /Ohne Saisonprofil/.test(document.querySelector('#spitze-karte').textContent)), 'K2: ohne Profil Hinweis in der Personalansicht');
    await pg.evaluate(async () => { await E2E.geh('preise'); document.querySelector('#main tr.wahl').click(); await E2E.warte(); document.querySelector('[data-act="saison-neu"]').click(); await E2E.warte(); });
    ok(await pg.evaluate(() => { const S = window.KALK_TEST.S; return S.P.preise[0].saison.length === 12 && S.R.spitze.aktiv && S.R.spitze.kostenSumme === 0; }), 'K2: Profil angelegt, flach ohne Spitze');
    ok(await pg.evaluate(() => document.querySelectorAll('#main table.saison input[data-p]').length === 12), 'K2: 12 Monatsfelder');
    await pg.evaluate(async () => { const el = document.querySelector('#main [data-p="preise.0.saison.11"]'); await E2E.setze(el, { wert: '1,5' }); });
    const sp = await pg.evaluate(() => { const S = window.KALK_TEST.S; return { k: S.R.spitze.kostenSumme, u: S.R.laufzeitumsatz.angebot, rot: S.pruef.some((c) => c.ampel === 'rot' && c.feld === 'spitze.stundensatz') }; });
    ok(sp.k > 0 && sp.u > R0 && sp.rot, 'K2: Spitze im Dezember kostet, Preis steigt, fehlender Stundensatz rot (' + JSON.stringify(sp) + ')');
    await pg.evaluate(async () => { const el = document.querySelector('#main [data-p="preise.0.saison.10"]'); await E2E.setze(el, { wert: '' }); });
    ok(await pg.evaluate(() => { const a = window.KALK_TEST.S.P.preise[0].saison; return a.length === 12 && a[10] === 1 && a[11] === 1.5; }), 'K2: geleerter Monat gilt als 1, Liste bleibt bei 12');
    await durchlauf('preise (Saison)', true);
    await pg.evaluate(async () => { await E2E.geh('personal'); });
    ok(await pg.evaluate(() => { const el = document.querySelector('#spitze-karte [data-p="spitze.stundensatz"]'); return !!el && el.classList.contains('pf-rot'); }), 'K2: Stundensatz-Feld trägt den roten Hinweis');
    await pg.evaluate(async () => { const el = document.querySelector('#spitze-karte [data-p="spitze.stundensatz"]'); await E2E.setze(el, { wert: '38' }); });
    ok(await pg.evaluate(() => !window.KALK_TEST.S.pruef.some((c) => c.feld === 'spitze.stundensatz')), 'K2: mit Stundensatz kein Hinweis');
    const lgSel = await pg.evaluate(() => { const el = document.querySelector('#spitze-karte select[data-p^="spitze.lohngruppen."]'); return el && el.getAttribute('data-p'); });
    ok(!!lgSel, 'K2: Regel je Lohngruppe wählbar');
    await pg.evaluate(async (p) => { const el = document.querySelector('#spitze-karte [data-p="' + p + '"]'); await E2E.setze(el, { wert: 'ueberstunden' }); }, lgSel);
    ok(await pg.evaluate((p) => { const lg = p.split('.')[2]; return window.KALK_TEST.S.R.spitze.je.some((e) => String(e.lg) === lg && e.art === 'ueberstunden') && !!document.querySelector('#spitze-karte [data-p="spitze.lohngruppen.' + lg + '.zuschlag"]'); }, lgSel), 'K2: Überstunden je Lohngruppe mit Zuschlagsfeld');
    await durchlauf('personal (Spitzen)', false);
    if (await pg.evaluate(() => typeof axe !== 'undefined')) {
      await pg.emulateMedia({ reducedMotion: 'reduce' });
      for (const v of ['personal', 'preise']) {
        await pg.evaluate(async (v) => { await E2E.geh(v); if (v === 'preise' && !document.querySelector('#main .card.detail')) { document.querySelector('#main tr.wahl').click(); await E2E.warte(); } }, v); await pg.waitForTimeout(80);
        const vs = await pg.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => x.id + ' (' + x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ') + ')'));
        ok(!vs.length, 'K2 Barrierefreiheit ' + v + ': ' + vs.join(', '));
      }
      await pg.emulateMedia({ reducedMotion: 'no-preference' });
    }
    await pg.evaluate(async () => { await E2E.geh('preise'); if (!document.querySelector('#main .card.detail')) { document.querySelector('#main tr.wahl').click(); await E2E.warte(); } document.querySelector('[data-act="saison-weg"]').click(); await E2E.warte(); });
    ok(await pg.evaluate(() => { const S = window.KALK_TEST.S; return S.P.preise[0].saison === undefined && !S.R.spitze.aktiv; }), 'K2: Profil entfernt, keine Spitzenrechnung');
    await pg.evaluate(() => E2E.taste('z'));
    ok(await pg.evaluate(() => (window.KALK_TEST.S.P.preise[0].saison || []).length === 12), 'K2: Rückgängig stellt das Profil wieder her');
  }

  // ── 17 Light-Modus (U11, ENTSCHEIDUNGEN Nr. 38) ──
  {
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
    const vor = await pg.evaluate(() => ({ akte: E2E.akte(), undo: window.KALK_TEST.S.undo.length, u: window.KALK_TEST.S.R.laufzeitumsatz.angebot }));
    await pg.click('#stufe [data-s="light"]'); await pg.waitForTimeout(100);
    const nach = await pg.evaluate(() => ({ akte: E2E.akte(), undo: window.KALK_TEST.S.undo.length, u: window.KALK_TEST.S.R.laufzeitumsatz.angebot, ls: localStorage.getItem('kalk-stufe'), pr: document.querySelector('#stufe [data-s="light"]').getAttribute('aria-pressed') }));
    ok(nach.ls === 'light' && nach.pr === 'true' && nach.akte === vor.akte && nach.undo === vor.undo && nach.u === vor.u, 'U11: Umschalten gemerkt, kein Schritt im Verlauf, Akte und Rechnung gleich');
    const nav = await pg.evaluate(() => Array.from(document.querySelectorAll('#nav [data-go]')).map((b) => b.getAttribute('data-go')));
    // Schichtmodelle und Sonderprozesse sind seit Block 6 Reiter (Kalender, Lohn & Schicht; Sachkosten & Investitionen)
    const tabs = await pg.evaluate(async () => { const r = {}; await E2E.geh('kalender'); r.k = [...document.querySelectorAll('#main .reiter [data-go]')].map((b) => b.getAttribute('data-go')); await E2E.geh('sachkosten'); r.s = [...document.querySelectorAll('#main .reiter [data-go]')].map((b) => b.getAttribute('data-go')); return r; });
    nav.push(...tabs.k, ...tabs.s);
    ok(!nav.includes('sopro') && !nav.includes('varianten') && nav.includes('schicht') && nav.includes('risiko'), 'U11: Light blendet Sonderprozesse und Varianten aus, Schichtmodelle bleiben ohne Übergabe (' + nav.join(',') + ')');
    for (const v of VIEWS) { await pg.evaluate((v) => E2E.geh(v), v); const t = await pg.textContent('#main'); ok(!t.includes('konnte nicht gezeichnet werden') && !/\bNaN\b/.test(t), 'U11 Light: ' + v + ' zeichnet'); }
    const aus = await pg.evaluate(async () => {
      const r = {};
      await E2E.geh('risiko'); r.ev = !!document.querySelector('[data-act="ev-neu"]');
      await E2E.geh('angebot'); r.kf = !!document.querySelector('#main [data-p^="kundenformat."]'); r.kfHinweis = /In „Einfach“ ausgeblendet/.test(document.querySelector('#main').textContent);
      await E2E.geh('zuschlaege'); r.jw = !!document.querySelector('[data-act="satz-jahre"]');
      await E2E.geh('projekt'); r.opt = !!document.querySelector('[data-p="zeitraum.optionBis"]');
      await E2E.geh('personal'); if (!document.querySelector('#main .card.detail')) { document.querySelector('#main tr.wahl').click(); await E2E.warte(); }
      r.los = !!document.querySelector('#main [data-p$=".los"]'); r.zb = /Zuschläge/.test(Array.from(document.querySelectorAll('#main .card.detail h3')).map((h) => h.textContent).join('|')); r.sp = !!document.querySelector('#spitze-karte');
      await E2E.geh('preise'); if (!document.querySelector('#main .card.detail')) { document.querySelector('#main tr.wahl').click(); await E2E.warte(); }
      r.saison = !!document.querySelector('[data-act="saison-neu"]'); r.band = !!document.querySelector('[data-act="band-neu"]');
      return r;
    });
    ok(!aus.ev && !aus.kf && aus.kfHinweis && !aus.jw && !aus.opt && !aus.los && !aus.zb && !aus.sp && !aus.saison && !aus.band, 'U11: Light blendet Ereignisse, Kundenformat, Sätze je Jahr und Position, Option, Lose, Saison und Bänder aus (' + JSON.stringify(aus) + ')');
    // genutzt: bleibt sichtbar und trägt die Marke
    await pg.evaluate(async () => { window.KALK_TEST.aendere((P) => { P.preise[0].saison = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1.1, 1.2, 1.3]; P.risiko = P.risiko || {}; P.risiko.ereignisse = [{ name: 'Test', wahrscheinlichkeit: 0.1, wirkung: 'kosten', betrag: 1000 }]; P.positionen.push({ id: 'sp-x', name: 'Sonder', block: 'sopro', preisMonat: 10, menge: 1 }); }, 'Light-Test'); await E2E.warte(); });
    const mit = await pg.evaluate(async () => {
      const r = {}; await E2E.geh('sachkosten'); r.nav = Array.from(document.querySelectorAll('#main .reiter [data-go]')).map((b) => b.getAttribute('data-go')).includes('sopro');
      await E2E.geh('risiko'); r.ev = !!document.querySelector('[data-act="ev-neu"]') && !!document.querySelector('#main .chip.lm');
      await E2E.geh('preise'); if (!document.querySelector('#main .card.detail')) { document.querySelector('#main tr.wahl').click(); await E2E.warte(); }
      r.saison = document.querySelectorAll('#main table.saison input[data-p]').length === 12 && !!document.querySelector('#main .chip.lm');
      await E2E.geh('personal'); r.sp = !!document.querySelector('#spitze-karte .chip.lm');
      await E2E.geh('sopro'); r.marke = !!document.querySelector('#main .lb .chip.lm');
      return r;
    });
    ok(mit.nav && mit.ev && mit.saison && mit.sp && mit.marke, 'U11: genutzte Funktionen bleiben in Light sichtbar und markiert (' + JSON.stringify(mit) + ')');
    await pg.evaluate(() => E2E.taste('z'));
    // ausgeblendeter Schritt über die Adresse: Hinweis mit Umschalter
    await pg.evaluate(() => E2E.geh('varianten'));
    ok(await pg.evaluate(() => /in „Einfach“ ausgeblendet/.test(document.querySelector('#main .lb').textContent) && Array.from(document.querySelectorAll('#nav [data-go]')).some((b) => b.getAttribute('data-go') === 'varianten')), 'U11: Schritt über die Adresse erreichbar, mit Hinweis');
    if (await pg.evaluate(() => typeof axe !== 'undefined')) {
      await pg.emulateMedia({ reducedMotion: 'reduce' });
      for (const v of ['start', 'varianten', 'angebot']) {
        await pg.evaluate((v) => E2E.geh(v), v); await pg.waitForTimeout(80);
        const vs = await pg.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => x.id + ' (' + x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ') + ')'));
        ok(!vs.length, 'U11 Barrierefreiheit Light ' + v + ': ' + vs.join(', '));
      }
      await pg.emulateMedia({ reducedMotion: 'no-preference' });
    }
    await pg.evaluate(() => E2E.geh('varianten'));
    await pg.click('#main .lb [data-act="stufe"]'); await pg.waitForTimeout(100);
    ok(await pg.evaluate(() => window.KALK_TEST.S.stufe === 'voll' && !document.querySelector('#main .lb') && localStorage.getItem('kalk-stufe') === 'voll'), 'U11: „Alles anzeigen“ schaltet um');
    // neue Nutzer starten in Light
    const pn = await ctx.newPage(); await pn.goto(URL); await pn.evaluate(() => localStorage.removeItem('kalk-stufe')); await pn.reload(); await pn.waitForTimeout(150);
    ok(await pn.evaluate(() => document.querySelector('#stufe [data-s="light"]').getAttribute('aria-pressed') === 'true'), 'U11: ohne gemerkte Wahl Start in Light');
    await pn.evaluate(() => localStorage.setItem('kalk-stufe', 'voll')); await pn.close();
  }

  // ── 18 Erläuterungen als ⓘ (U9, ENTSCHEIDUNGEN Nr. 38) ──
  {
    // jede Erläuterung: Knopf mit Namen, Tooltip mit Text, Eingaben binden ihn an; keine sichtbare Erläuterung unter Eingabefeldern
    const bau = await pg.evaluate(async (views) => {
      const r = { tipps: 0, fehler: [], erklUnterEingabe: 0 };
      for (const v of views) {
        await E2E.geh(v);
        if (document.querySelector('#main tr.wahl') && !document.querySelector('#main .card.detail')) { document.querySelector('#main tr.wahl').click(); await E2E.warte(); }
        document.querySelectorAll('#main .tipp').forEach((b) => {
          r.tipps++;
          const id = b.getAttribute('aria-describedby'), t = document.getElementById(id), f = b.closest('.feld');
          const ein = f ? Array.from(f.querySelectorAll('input, select, textarea')) : [];
          if (!t || t.getAttribute('role') !== 'tooltip' || !t.textContent.trim()) r.fehler.push(v + ': ' + id + ' ohne Text');
          else if (getComputedStyle(t).display !== 'none') r.fehler.push(v + ': ' + id + ' ohne Zeigen sichtbar');
          if (!/^Erläuterung zu /.test(b.getAttribute('aria-label') || '') && !(b.classList.contains('begriff') && b.textContent.trim())) r.fehler.push(v + ': ' + id + ' ohne Namen');
          if (ein.length && !ein.every((e) => (e.getAttribute('aria-describedby') || '').split(' ').includes(id))) r.fehler.push(v + ': ' + id + ' nicht an der Eingabe');
        });
        r.erklUnterEingabe += Array.from(document.querySelectorAll('#main .feld .erkl')).filter((e) => e.closest('.feld').querySelector('input, select, textarea')).length;
      }
      return r;
    }, VIEWS);
    ok(bau.tipps >= 20 && !bau.fehler.length && !bau.erklUnterEingabe, 'U9: ' + bau.tipps + ' Erläuterungen als ⓘ, angebunden und verborgen bis zum Zeigen (' + bau.fehler.slice(0, 3).join('; ') + ')');
    // Zeigen, Tastaturfokus, Esc, Klick hält offen, Klick daneben schließt
    await pg.evaluate(() => E2E.geh('projekt'));
    const sicht = (sel) => pg.evaluate((s) => { const t = document.querySelector(s); return t ? getComputedStyle(t.nextElementSibling).display !== 'none' : null; }, sel);
    const b0 = '#main .tipp';
    await pg.hover(b0); const hov = await sicht(b0);
    await pg.mouse.move(5, 5); const weg = await sicht(b0);
    await pg.focus(b0); await pg.keyboard.press('F1'); await pg.keyboard.press('Shift+F1');
    const fok = await pg.evaluate(() => document.activeElement.classList.contains('tipp') && getComputedStyle(document.activeElement.nextElementSibling).display !== 'none');
    await pg.keyboard.press('Escape'); const esc = await sicht(b0);
    await pg.click(b0); await pg.mouse.move(5, 5); const offen = await pg.evaluate((s) => document.querySelector(s).getAttribute('aria-expanded') === 'true' && getComputedStyle(document.querySelector(s).nextElementSibling).display !== 'none', b0);
    await pg.click('#main h3'); const zu = await pg.evaluate((s) => document.querySelector(s).getAttribute('aria-expanded') === 'false', b0) && !(await sicht(b0));
    ok(hov && !weg && fok && !esc && offen && zu, 'U9: Tooltip beim Zeigen und bei Tastaturfokus, Esc schließt, Klick hält offen (' + [hov, weg, fok, esc, offen, zu].join(',') + ')');
    // Kopftexte: höchstens ein Satz
    const koepfe = await pg.evaluate(async (views) => { const r = []; for (const v of views) { await E2E.geh(v); const p = document.querySelector('#main .ak p'); const t = p ? p.textContent.replace(/\b(z\. B\.|p\. a\.|d\. h\.|u\. a\.)/g, '') : ''; if ((t.match(/[.?!](\s|$)/g) || []).length > 1) r.push(v); } return r; }, VIEWS);
    ok(!koepfe.length, 'U9: Kopftexte mit einem Satz (' + koepfe.join(', ') + ')');
    if (await pg.evaluate(() => typeof axe !== 'undefined')) {
      await pg.emulateMedia({ reducedMotion: 'reduce' });
      for (const v of ['projekt', 'kalender']) {
        await pg.evaluate((v) => E2E.geh(v), v); await pg.click('#main .tipp'); await pg.waitForTimeout(60);
        const vs = await pg.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => x.id + ' (' + x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ') + ')'));
        ok(!vs.length, 'U9 Barrierefreiheit ' + v + ' mit offenem Tooltip: ' + vs.join(', '));
        await pg.keyboard.press('Escape');
      }
      await pg.emulateMedia({ reducedMotion: 'no-preference' });
    }
  }

  // ── 19 Block 5a: Zahlenparser (R4) und schnelle Eingabe beim Neuzeichnen (U12) ──
  {
    const lz = await pg.evaluate(() => ['0.500', '0.125', '1.500', '1.500,50', '12.345.678', '-1.000', '0,5', '2.5', '1.5'].map((s) => [s, window.KALK_TEST.liesZahl(s)]));
    const soll = { '0.500': 0.5, '0.125': 0.125, '1.500': 1500, '1.500,50': 1500.5, '12.345.678': 12345678, '-1.000': -1000, '0,5': 0.5, '2.5': 2.5, '1.5': 1.5 };
    ok(lz.every(([s, v]) => v === soll[s]), 'R4: liesZahl ' + lz.map(([s, v]) => s + '→' + v).join(', '));
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
    // Tastendrücke ohne Pause: jede Eingabe landet in ihrem Feld, der Fokus springt nicht zurück
    for (const [v, sel] of [['zuschlaege', '#main table.matrix td.satz input'], ['kalender', '#main input[data-p="kalender.urlaub"]']]) {
      await pg.evaluate((v) => E2E.geh(v), v);
      await pg.click(sel); await pg.keyboard.press('Control+A');
      const log = [];
      for (let i = 0; i < 10; i++) {
        const p = await pg.evaluate(() => { const a = document.activeElement; return a.tagName === 'INPUT' && a.type === 'text' ? a.getAttribute('data-p') : null; });
        if (p) { const w = String(3 + i); await pg.keyboard.type(w, { delay: 0 }); log.push([p, +w]); }
        await pg.keyboard.press('Tab', { delay: 0 });
      }
      await pg.waitForTimeout(400);
      const falsch = await pg.evaluate((log) => log.filter(([p, w]) => {
        const x = p.split('.').reduce((o, k) => (o == null ? o : o[k]), window.KALK_TEST.S.P);
        return !(x === w || Math.abs(x - w / 100) < 1e-12);
      }).map(([p, w]) => p + '=' + w), log);
      const doppelt = log.length !== new Set(log.map((l) => l[0])).size;
      ok(log.length >= 6 && !falsch.length && !doppelt, 'U12 ' + v + ': ' + log.length + ' Eingaben ohne Pause, alle im richtigen Feld (' + falsch.join(', ') + (doppelt ? '; Fokus sprang zurück' : '') + ')');
    }
    await pg.evaluate(() => E2E.taste('z'));
  }

  // ── 20 Block 5b: Enter wie Excel (U13), ein Titel im Seitenkopf (U14), Rest auf 100 % (U15) ──
  {
    // U14: Titel nur in der Kopfzeile; im Seitenkopf bleibt die Überschrift für Vorleser
    await pg.evaluate(() => E2E.geh('kalender'));
    const kopf = await pg.evaluate(() => { const ak = document.querySelector('#main .ak'), h2 = ak && ak.querySelector('h2'); return { eyebrow: !!(ak && ak.querySelector('.eyebrow')), sr: !!(h2 && h2.classList.contains('sr-only')), hoehe: ak ? ak.getBoundingClientRect().height : 0, titel: document.querySelector('#h-titel').textContent }; });
    ok(!kopf.eyebrow && kopf.sr && /Kalender/.test(kopf.titel) && kopf.hoehe < 60, 'U14: Seitenkopf ohne doppelten Titel (' + JSON.stringify(kopf) + ')');
    // Der Titel steht nur noch in der Kopfzeile: bei 1.280 px auch mit Rückgängig-Knöpfen ganz und ohne Überlauf
    const vp = pg.viewportSize(); await pg.setViewportSize({ width: 1280, height: 900 });
    await pg.evaluate(() => window.KALK_TEST.aendere((P) => { P.kalender.urlaub = 29; }, 'Test U14'));
    const gekuerzt = await pg.evaluate(async (views) => { const r = []; for (const v of views) { await E2E.geh(v); const h = document.querySelector('#h-titel'), hd = document.querySelector('header.top'); if (h.scrollWidth > h.clientWidth || hd.scrollWidth > hd.clientWidth) r.push(v); } return r; }, VIEWS);
    ok(!gekuerzt.length, 'U14: Titel bei 1.280 px in allen Ansichten ganz (' + gekuerzt.join(', ') + ')');
    await pg.evaluate(() => E2E.taste('z')); await pg.setViewportSize(vp);
    await pg.evaluate(() => E2E.geh('kalender'));
    // U13: Enter springt in der Tabelle in dieselbe Spalte der nächsten Zeile, Umschalt+Enter zurück; der Wert ist übernommen
    await pg.evaluate(() => E2E.geh('zuschlaege'));
    const lage = () => pg.evaluate(() => { const a = document.activeElement, td = a.closest('td'), tr = a.closest('tr'); return a.tagName === 'INPUT' && td ? { p: a.getAttribute('data-p'), z: Array.prototype.indexOf.call(a.closest('table').rows, tr), s: td.cellIndex } : null; });
    await pg.click('#main table.matrix td.satz input'); await pg.keyboard.press('Control+A');
    const l0 = await lage();
    await pg.keyboard.type('7', { delay: 0 }); await pg.keyboard.press('Enter', { delay: 0 });
    await pg.waitForTimeout(200);
    const l1 = await lage();
    const w0 = await pg.evaluate((p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), window.KALK_TEST.S.P), l0 && l0.p);
    ok(l0 && l1 && l1.z > l0.z && l1.s === l0.s && Math.abs(w0 - 0.07) < 1e-12, 'U13: Enter übernimmt 7 % und springt eine Zeile tiefer in dieselbe Spalte (' + JSON.stringify([l0, l1, w0]) + ')');
    await pg.keyboard.press('Shift+Enter'); await pg.waitForTimeout(200);
    const l2 = await lage();
    ok(l2 && l2.z === l0.z && l2.s === l0.s, 'U13: Umschalt+Enter springt zurück (' + JSON.stringify(l2) + ')');
    await pg.evaluate(() => E2E.taste('z'));
    // außerhalb von Tabellen wie Tab
    await pg.evaluate(() => E2E.geh('kalender'));
    await pg.click('#main input[data-p="kalender.urlaub"]'); await pg.keyboard.press('Control+A');
    const vorher = await pg.evaluate(() => { const f = Array.prototype.filter.call(document.querySelectorAll('#main input:not([type=hidden]), #main select, #main textarea, #main button, #main a[href]'), (x) => !x.disabled && x.offsetParent !== null && x.tabIndex >= 0); const i = f.indexOf(document.activeElement); return f[i + 1] && (f[i + 1].getAttribute('data-p') || f[i + 1].textContent); });
    const inTab = await pg.evaluate(() => !!document.activeElement.closest('table'));
    await pg.keyboard.type('27', { delay: 0 }); await pg.keyboard.press('Enter'); await pg.waitForTimeout(200);
    const nach = await pg.evaluate(() => { const a = document.activeElement; return { p: a.getAttribute('data-p') || a.textContent, u: window.KALK_TEST.S.P.kalender.urlaub }; });
    ok(inTab || (nach.u === 27 && nach.p === vorher), 'U13: außerhalb von Tabellen springt Enter wie Tab (' + JSON.stringify([vorher, nach]) + ')');
    await pg.evaluate(() => E2E.taste('z'));
    // U15: Rest auf 100 % je Zeile
    const id = await pg.evaluate(() => {
      const S = window.KALK_TEST.S, x = (S.P.personal || [])[0], pb = (S.P.preise || [])[0];
      window.KALK_TEST.aendere((P) => { P.verteilung[x.id] = { anteile: { [pb.id]: 0.3 } }; }, 'Test U15');
      return x.id;
    });
    await pg.evaluate(() => E2E.geh('verteilung')); await pg.waitForTimeout(150);
    const knopf = await pg.$('#main [data-act="vt-rest"][data-id="' + id + '"]');
    ok(!!knopf, 'U15: Knopf „Rest“ bei 30 %');
    if (knopf) { await knopf.click(); await pg.waitForTimeout(200); }
    const vt = await pg.evaluate((id) => window.KALK_TEST.S.P.verteilung[id].anteile, id);
    const sum = Object.values(vt).reduce((s, x) => s + x, 0);
    ok(Math.abs(sum - 1) < 1e-9 && Object.keys(vt).length > 1, 'U15: Rest verteilt, Summe 100 % (' + JSON.stringify(vt) + ')');
    ok(!(await pg.$('#main [data-act="vt-rest"][data-id="' + id + '"]')), 'U15: Knopf verschwindet bei 100 %');
    await pg.evaluate(async () => { await E2E.taste('z'); await E2E.taste('z'); });
  }

  // ── 21 Block 6: 16 Schritte mit Reitern (U18), Sachkosten-Übersicht (U19), kein seitliches Scrollen bei geschlossener Spalte ──
  {
    const nav = await pg.$$eval('.sidebar button.nav[data-go]', (a) => a.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
    ok(nav.some((t) => /^5\s*Personal/.test(t)) && nav.some((t) => /^6\s*Sachkosten & Investitionen/.test(t)) && !nav.some((t) => /Indirekte Personalkosten$|^Investitionen|Flächen/.test(t) && !/Personal/.test(t)), 'U18: Navigation bündelt Personal & Overhead und die Sachkosten (' + nav.join(' | ') + ')');
    await pg.evaluate(() => E2E.geh('sachkosten'));
    const reiter = await pg.$$eval('#main .reiter [role="tab"]', (a) => a.map((x) => [x.getAttribute('data-go'), x.getAttribute('aria-selected')]));
    ok(reiter.length >= 5 && reiter[0][0] === 'sachkosten' && reiter[0][1] === 'true', 'U18: Reiter der Sachkosten, Übersicht gewählt (' + JSON.stringify(reiter) + ')');
    await pg.focus('#main .reiter [aria-selected="true"]'); await pg.keyboard.press('ArrowRight'); await pg.evaluate(() => E2E.warte());
    const r2 = await pg.evaluate(() => ({ v: window.KALK_TEST.S.view, f: document.activeElement.getAttribute('data-go') }));
    ok(r2.v === 'capex' && r2.f === 'capex', 'U18: Pfeil rechts wechselt den Reiter, Fokus bleibt am Reiter (' + JSON.stringify(r2) + ')');
    await pg.evaluate(() => E2E.geh('kalender')); await pg.click('.sidebar button.nav[data-go="capex"]'); await pg.evaluate(() => E2E.warte());
    ok(await pg.evaluate(() => window.KALK_TEST.S.view) === 'capex', 'U18: Navigation öffnet den zuletzt gewählten Reiter');
    // U19: Preis in der Übersicht bearbeiten; der Klick ins Feld öffnet die Position nicht
    await pg.evaluate(() => E2E.geh('sachkosten'));
    const pi = await pg.$('#main tr.wahl input[data-p="capex.0.preis"]');
    await pi.click(); await pi.fill('12345'); await pg.keyboard.press('Tab'); await pg.evaluate(() => E2E.warte());
    const u19 = await pg.evaluate(() => ({ v: window.KALK_TEST.S.view, preis: window.KALK_TEST.S.P.capex[0].preis }));
    ok(u19.v === 'sachkosten' && u19.preis === 12345, 'U19: Preis in der Übersicht geändert, Ansicht bleibt (' + JSON.stringify(u19) + ')');
    await pg.evaluate(() => E2E.taste('z'));
    await pg.click('#main tr.wahl[data-sel] td.name'); await pg.evaluate(() => E2E.warte());
    ok(await pg.evaluate(() => window.KALK_TEST.S.view) !== 'sachkosten', 'U19: Klick auf die Zeile öffnet die Position im Reiter');
    // Abnahme Breite: 1.366 und 1.440 px mit geschlossener Spalte ohne seitliches Scrollen
    const vp = pg.viewportSize(); await pg.evaluate(() => { if (!document.querySelector('#shell').classList.contains('status-zu')) document.querySelector('#st-tg').click(); });
    for (const w of [1366, 1440]) {
      await pg.setViewportSize({ width: w, height: 800 });
      const quer = await pg.evaluate(async (views) => { const r = []; for (const v of views) { await E2E.geh(v); const m = document.querySelector('#main'); if (m.scrollWidth > m.clientWidth + 1 || [...m.querySelectorAll('.tw')].some((t) => t.scrollWidth > t.clientWidth + 1)) r.push(v); } return r; }, VIEWS);
      ok(!quer.length, 'Block 6: bei ' + w + ' px kein seitliches Scrollen (' + quer.join(', ') + ')');
      // Bündige Eingabefelder: in jeder Zeile eines Formularrasters beginnen die Eingaben auf gleicher Höhe, auch wenn eine Beschriftung umbricht
      const schief = await pg.evaluate(async (views) => { const r = []; for (const v of views) { await E2E.geh(v);
        document.querySelectorAll('#main .felder').forEach((g) => { const zeilen = {};
          [...g.children].forEach((f) => { const e = f.children[1]; if (!e || !f.offsetParent) return; const t = Math.round(f.getBoundingClientRect().top), k = Object.keys(zeilen).find((y) => Math.abs(y - t) <= 2) || t;
            (zeilen[k] = zeilen[k] || []).push(Math.round(e.getBoundingClientRect().top)); });
          Object.values(zeilen).forEach((z) => { if (Math.max(...z) - Math.min(...z) > 1) r.push(v); }); }); } return [...new Set(r)]; }, VIEWS);
      ok(!schief.length, 'Bündig: bei ' + w + ' px alle Eingabefelder einer Zeile auf gleicher Höhe (' + schief.join(', ') + ')');
    }
    await pg.setViewportSize(vp); await pg.evaluate(() => document.querySelector('#st-tg').click());
  }

  // ── 22 Block 7: Grobkalkulation aus Fläche, Mengen und Richtwerten (U7 b, ENTSCHEIDUNGEN Nr. 40) ──
  {
    const S = () => pg.evaluate(() => { const P = window.KALK_TEST.S.P; return { name: P.kopf.name, ziel: P.zielmarge, preise: P.preise.map((p) => p.id), rw: [].concat(P.personal, P.overhead, P.positionen).filter((x) => x.richtwert).map((x) => x.id), view: window.KALK_TEST.S.view, undo: window.KALK_TEST.S.undo.length }; });
    await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="neu"]'); await pg.waitForTimeout(100);
    if (await pg.evaluate(() => document.querySelector('#dlg').open && !document.querySelector('#ss'))) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(100); }
    ok(await pg.evaluate(() => [...document.querySelectorAll('#dlg button')].map((b) => b.textContent).join('|')) === 'Übergabe wählen …|Leer anlegen|Grobkalkulation …|Abbrechen', 'Block 7: Schnellstart bietet die Grobkalkulation an');
    await pg.fill('#ss-name', 'Grob-Test'); await pg.fill('#ss-ziel', '8');
    await pg.click('#dlg button[value="2"]'); await pg.waitForTimeout(100);
    ok(await pg.evaluate(() => !!document.querySelector('#dlg[open] #gk') && document.querySelectorAll('#gk input[id^="gk-m-"]').length === 6), 'Block 7: Eingabe mit Fläche, Miete, Schichten und sechs Mengen');
    // Zurück behält die Angaben des ersten Dialogs
    await pg.click('#dlg button[value="1"]'); await pg.waitForTimeout(100);
    ok(await pg.evaluate(() => document.querySelector('#ss-name').value === 'Grob-Test' && document.querySelector('#ss-ziel').value === '8'), 'Block 7: Zurück behält Projekt und Zielmarge');
    await pg.click('#dlg button[value="2"]'); await pg.waitForTimeout(100);
    await pg.fill('#gk-flaeche', '5.000'); await pg.fill('#gk-miete', '6,50'); await pg.fill('#gk-nk', 'abc'); await pg.selectOption('#gk-schichten', '2');
    await pg.fill('#gk-m-we', '40.000'); await pg.fill('#gk-m-einlagerung', '40000'); await pg.fill('#gk-m-kommission', '300000'); await pg.fill('#gk-m-verladung', '30000');
    await pg.press('#gk-m-verladung', 'Enter'); await pg.waitForTimeout(200);
    const g = await S();
    ok(g.name === 'Grob-Test' && g.ziel === 0.08 && g.preise.join() === 'pb-we,pb-einlagerung,pb-kommission,pb-verladung' && g.view === 'projekt' && g.undo === 0, 'Block 7: Enter legt die Grobkalkulation an (' + JSON.stringify(g) + ')');
    ok(g.rw.join() === 'p-lager,p-stapler,oh-grob,op-stapler,op-sachkosten', 'Block 7: erzeugte Einträge als Richtwert gekennzeichnet, Miete nicht');
    ok(await pg.evaluate(() => /Nebenkosten „abc“ nicht übernommen/.test(document.querySelector('#toast') ? document.querySelector('#toast').textContent : document.body.textContent)), 'Block 7: ungültige Eingabe gemeldet');
    ok(await pg.evaluate(() => document.querySelectorAll('#grob-karte > .tw tbody tr').length === 5 && /\d+ % der Kosten/.test(document.querySelector('#grob-karte').textContent)), 'Block 7: Karte mit Anteil und fünf Einträgen');
    // Chip in der Liste, Bestätigen im Detail, Rückgängig
    await pg.click('#grob-karte button[data-act="rw-zeige"][data-l="personal"][data-i="0"]'); await pg.evaluate(() => E2E.warte());
    ok(await pg.evaluate(() => window.KALK_TEST.S.view === 'personal' && document.querySelectorAll('#main .chip.rw').length >= 2), 'Block 7: Öffnen führt zum Eintrag, Liste zeigt „Richtwert“');
    await pg.click('#main .detail button[data-act="rw-ok"]'); await pg.evaluate(() => E2E.warte());
    ok((await S()).rw.indexOf('p-lager') < 0, 'Block 7: Richtwert bestätigt');
    await pg.evaluate(() => E2E.taste('z'));
    ok((await S()).rw.indexOf('p-lager') === 0, 'Block 7: Bestätigen ist rückgängig zu machen');
    // Vermerk in Summary und Angebotsunterlage; Freigabestufe unverändert
    await pg.evaluate(() => E2E.geh('summary'));
    const sumText = await pg.evaluate(() => (document.querySelector('#sum-rw') || {}).textContent || '');
    ok(/^Grobkalkulation: \d+ % der Kosten aus Richtwerten/.test(sumText), 'Block 7: Vermerk in der Summary (' + sumText + ')');
    await pg.evaluate(() => E2E.geh('angebot'));
    ok(await pg.evaluate(() => /^Grobkalkulation: \d+ % der Kosten aus Richtwerten/.test((document.querySelector('#ang-rw') || {}).textContent || '')), 'Block 7: Vermerk in der Angebotsunterlage');
    const stufe = await pg.evaluate(() => { const T = window.KALK_TEST, P = JSON.parse(JSON.stringify(T.S.P)); [].concat(P.personal, P.overhead, P.positionen).forEach((x) => delete x.richtwert); return [T.S.R.ueberleitung.freigabe.stufe, window.PZKALK.rechne(P).ueberleitung.freigabe.stufe]; });
    ok(stufe[0] === stufe[1], 'Block 7: Freigabestufe hängt nicht an den Richtwerten (' + stufe.join(' / ') + ')');
    // Prüfung: zur Kenntnis, Feiertage mit Bestätigen
    await pg.evaluate(() => E2E.geh('pruefung'));
    ok(await pg.evaluate(() => /Grobkalkulation: 5 Einträge aus Richtwerten/.test(document.querySelector('#main').textContent) && /10 Feiertage je Jahr als Richtwert/.test(document.querySelector('#main').textContent)), 'Block 7: Prüfung nennt Richtwerte und Feiertage zur Kenntnis');
    // Breite: Projekt mit Grobkalkulation ohne seitliches Scrollen
    const vp = pg.viewportSize(); await pg.evaluate(() => { if (!document.querySelector('#shell').classList.contains('status-zu')) document.querySelector('#st-tg').click(); });
    await pg.setViewportSize({ width: 1366, height: 800 }); await pg.evaluate(() => E2E.geh('projekt'));
    await pg.click('#grob-karte details.rw summary');
    ok(await pg.evaluate(() => { const m = document.querySelector('#main'); return m.scrollWidth <= m.clientWidth + 1 && [...m.querySelectorAll('#grob-karte .tw')].every((t) => t.scrollWidth <= t.clientWidth + 1); }), 'Block 7: Karte und Richtwerttabelle bei 1.366 px ohne seitliches Scrollen');
    ok(await pg.evaluate(() => document.querySelectorAll('#grob-karte details.rw tbody tr').length >= 20), 'Block 7: Richtwerttabelle mit Quelle je Wert');
    await pg.setViewportSize(vp); await pg.evaluate(() => document.querySelector('#st-tg').click());
  }

  // ── 23 Abnahme vor dem Pilot: Durchlauf nur mit der Tastatur, Breite mit offener Kennzahlenspalte ──
  {
    const kc = await browser.newContext({ viewport: { width: 1366, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const kp = await kc.newPage(), kf = [];
    kp.on('pageerror', (e) => kf.push(e.message)); kp.on('console', (m) => { if (m.type() === 'error') kf.push(m.text()); });
    await kp.addInitScript(() => { window.KALK_TEST = {}; try { localStorage.clear(); } catch (e) { /* */ } });
    await kp.goto(URL); await kp.waitForTimeout(250);
    let tasten = 0;
    const taste = async (k) => { tasten++; await kp.keyboard.press(k); await kp.waitForTimeout(20); };
    const tippe = async (t) => { tasten += t.length; await kp.keyboard.type(t); };
    const tabZu = async (test, arg, rueck) => { for (let i = 0; i < 120; i++) { if (await kp.evaluate(test, arg)) return true; await taste(rueck ? 'Shift+Tab' : 'Tab'); } return false; };
    const dp = (re) => (a) => new RegExp(a).test(document.activeElement.getAttribute('data-p') || '');
    const gehe = async (w) => { await kp.evaluate(() => document.activeElement && document.activeElement.blur()); await taste('/'); await tippe(w); await taste('Enter'); await kp.waitForTimeout(60); };
    // Neu → leer
    await taste('Tab'); await taste('Enter');
    ok(await tabZu(() => document.activeElement.tagName === 'BUTTON' && /Neue Kalkulation/.test(document.activeElement.textContent)), 'Abnahme Tastatur: „Neue Kalkulation“ erreichbar');
    await taste('Enter'); await kp.waitForTimeout(80);
    await tabZu(() => document.activeElement.id === 'ss-name'); await tippe('Tastatur-Test'); await taste('Enter'); await kp.waitForTimeout(120);
    ok(await kp.evaluate(() => window.KALK_TEST.S.P.kopf.name === 'Tastatur-Test'), 'Abnahme Tastatur: leer angelegt');
    // Suche: Enter nimmt den ersten Treffer, Titel vor Beschreibung
    await gehe('Preisbausteine');
    ok(await kp.evaluate(() => window.KALK_TEST.S.view) === 'preise', 'Abnahme Tastatur: Suche „Preisbausteine“ → Schritt 4');
    // fünf Preisbausteine mit Alt+N; der Fokus steht im Namensfeld
    for (let i = 1; i <= 5; i++) {
      await taste('Alt+n'); await kp.waitForTimeout(60);
      ok(await kp.evaluate((i) => document.activeElement.getAttribute('data-p') === 'preise.' + (i - 1) + '.name', i), 'Abnahme Tastatur: Alt+N setzt den Fokus in den Namen von Baustein ' + i);
      await kp.keyboard.press('Control+A'); await tippe('Leistung ' + i); await taste('Enter'); await kp.waitForTimeout(40);
    }
    ok(await kp.evaluate(() => window.KALK_TEST.S.P.preise.map((p) => p.name).join() === 'Leistung 1,Leistung 2,Leistung 3,Leistung 4,Leistung 5'), 'Abnahme Tastatur: fünf Bausteine benannt');
    // Excel-Bereich 5 × 3 in die Mengen der Tabelle
    const j0 = await kp.evaluate(() => window.KALK_TEST.S.R.jahre[0]);
    ok(await tabZu((p) => document.activeElement.getAttribute('data-p') === p, 'preise.0.mengen.' + j0, true), 'Abnahme Tastatur: erstes Mengenfeld der Tabelle erreichbar');
    await kp.evaluate(() => navigator.clipboard.writeText('1000\t1100\t1200\n2000\t2100\t2200\n3000\t3100\t3200\n4000\t4100\t4200\n5000\t5100\t5200\n'));
    await taste('Control+V'); await kp.waitForTimeout(120);
    const mg = await kp.evaluate(() => window.KALK_TEST.S.P.preise.map((x) => Object.values(x.mengen || {}).join('/')).join(' | '));
    ok(mg === '1000/1100/1200 | 2000/2100/2200 | 3000/3100/3200 | 4000/4100/4200 | 5000/5100/5200', 'Abnahme Tastatur: Excel-Bereich Bausteine × Jahre eingefügt (' + mg + ')');
    ok(await kp.evaluate(() => window.KALK_TEST.S.undo.length && /15 Werte eingefügt/.test(window.KALK_TEST.S.undo[window.KALK_TEST.S.undo.length - 1].text)), 'Abnahme Tastatur: Einfügen ist ein Schritt');
    // Kostenposition und Verteilung
    await gehe('Betrieb');
    ok(await kp.evaluate(() => window.KALK_TEST.S.view) === 'opex', 'Abnahme Tastatur: Suche „Betrieb“ → Betrieb & Leasing');
    await taste('Alt+n'); await kp.waitForTimeout(60);
    ok(await tabZu(dp(), '^positionen\\.\\d+\\.preisMonat$'), 'Abnahme Tastatur: Preis der neuen Position erreichbar');
    await kp.keyboard.press('Control+A'); await tippe('5000'); await taste('Enter'); await kp.waitForTimeout(40);
    await gehe('Verteilung');
    ok(await tabZu(() => document.activeElement.id === 'vt-s-art'), 'Abnahme Tastatur: Sammelaktion erreichbar');
    await kp.selectOption('#vt-s-art', 'gleich'); tasten += 2;
    await tabZu(() => document.activeElement.getAttribute('data-act') === 'vt-sammel'); await taste('Enter'); await kp.waitForTimeout(100);
    const er = await kp.evaluate(() => { const R = window.KALK_TEST.S.R; return R.gesperrt ? null : { u: R.laufzeitumsatz.angebot, n: R.kostentraeger.filter((k) => k.preis > 0).length }; });
    ok(er && er.n === 5 && Math.abs(er.u - 180000) < 10, 'Abnahme Tastatur: fünf Preise, Umsatz = Kosten 180.000 € (' + JSON.stringify(er) + ')');
    ok(tasten < 250, 'Abnahme Tastatur: ganzer Durchlauf mit ' + tasten + ' Tasten (Grenze 250)');
    // Breite mit offener Kennzahlenspalte: 1.366 px, alle Ansichten
    await kp.evaluate(() => { window.KALK_TEST.S.dirty = false; document.querySelector('[data-act="beispiel"]').click(); }); await kp.waitForTimeout(150);
    if (await kp.evaluate(() => document.querySelector('#dlg').open)) { await kp.click('#dlg button.prim'); await kp.waitForTimeout(150); }
    ok(await kp.evaluate(() => window.KALK_TEST.S.P.kopf.name === 'Referenzfall A'), 'Abnahme Breite: Beispiel geladen');
    await kp.evaluate(() => { if (document.querySelector('#shell').classList.contains('status-zu')) document.querySelector('#st-tg').click(); });
    const quer = await kp.evaluate(async (views) => { const r = []; for (const v of views) { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); await new Promise((f) => setTimeout(f, 30)); const m = document.querySelector('#main'); if (m.scrollWidth > m.clientWidth + 1 || [...m.querySelectorAll('.tw')].some((t) => t.offsetParent && t.scrollWidth > t.clientWidth + 1)) r.push(v); } return r; }, VIEWS);
    ok(!quer.length, 'Abnahme: 1.366 px mit offener Kennzahlenspalte ohne seitliches Scrollen (' + quer.join(', ') + ')');
    ok(!kf.length, 'Abnahme Tastatur: keine Konsolenfehler ' + kf.slice(0, 2).join(' | '));
    await kc.close();
  }

  // ── 24 Jahresraster (Nr. 41): Liste | Jahre, Einfügen, Pfeile, Strg+D/R, Rückgängig, Summe, Name → Detail ──
  {
    const rc = await browser.newContext({ viewport: { width: 1366, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const rp = await rc.newPage(), rf = [];
    rp.on('pageerror', (e) => rf.push(e.message)); rp.on('console', (m) => { if (m.type() === 'error') rf.push(m.text()); });
    await rp.addInitScript(() => { window.KALK_TEST = {}; try { localStorage.clear(); } catch (e) { /* */ } });
    await rp.goto(URL); await rp.waitForTimeout(250);
    await rp.evaluate(() => document.querySelector('[data-act="beispiel"]').click()); await rp.waitForTimeout(150);
    if (await rp.evaluate(() => document.querySelector('#dlg').open)) { await rp.click('#dlg button.prim'); await rp.waitForTimeout(150); }
    await rp.evaluate(() => window.KALK_TEST.aendere((P) => { P.zeitraum.eop = '2037-12-31'; P.personal.push({ id: 'p9', name: 'Versand', lg: 6, schichtmodell: P.schichtmodelle[0].id, fteNetto: 2 }); }, '10 Jahre'));
    await rp.evaluate(() => { if (!document.querySelector('#shell').classList.contains('status-zu')) document.querySelector('#st-tg').click(); });
    const geh = (v) => rp.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v);
    const fte = () => rp.evaluate(() => window.KALK_TEST.S.P.personal.map((x) => JSON.stringify(x.fteNetto)));
    const quer = () => rp.evaluate(() => { const t = document.querySelector('.jraster .tw'); return t.scrollWidth - t.clientWidth; });
    await geh('personal'); await rp.waitForTimeout(60);
    ok(await rp.$$eval('.umsch button', (a) => a.length) === 2, 'Raster: Umschalter „Liste | Jahre“ in Personal');
    await rp.click('.umsch button[data-an="1"]'); await rp.waitForTimeout(80);
    ok(await rp.$$eval('table.jraster tbody input', (a) => a.length) === 30, 'Raster: 3 Funktionen × 10 Jahre = 30 Zellen');
    ok(await quer() <= 1, 'Raster: 10 Jahre bei 1.366 px ohne seitliches Scrollen (' + await quer() + ')');
    await rp.focus('table.jraster tbody tr:nth-child(2) input');
    await rp.evaluate(() => navigator.clipboard.writeText('2\t2\t3\t3\t3\t4\t4\t4\t4\t4\n1\t1\t1\t2\t2\t2\t2\t2\t2\t2\n'));
    await rp.keyboard.press('Control+V'); await rp.waitForTimeout(150);
    let f = await fte();
    ok(f[1] === '{"2028":2,"2029":2,"2030":3,"2031":3,"2032":3,"2033":4,"2034":4,"2035":4,"2036":4,"2037":4}' && f[2] === '{"2028":1,"2029":1,"2030":1,"2031":2,"2032":2,"2033":2,"2034":2,"2035":2,"2036":2,"2037":2}', 'Raster: Block 2 × 10 aus Excel eingefügt (' + f.slice(1).join(' | ') + ')');
    await rp.focus('table.jraster tbody tr:nth-child(1) input');
    await rp.keyboard.press('ArrowDown'); await rp.keyboard.press('ArrowRight'); await rp.keyboard.press('ArrowRight');
    ok(await rp.evaluate(() => document.activeElement.getAttribute('data-p')) === 'personal.1.fteNetto.2030', 'Raster: Pfeiltasten wandern durch Zeilen und Jahre');
    await rp.keyboard.type('9'); await rp.keyboard.press('ArrowDown'); await rp.waitForTimeout(100);
    ok(await rp.evaluate(() => document.activeElement.getAttribute('data-p')) === 'personal.2.fteNetto.2030' && (await fte())[1].includes('"2030":9'), 'Raster: Eingabe + Pfeil übernimmt und geht eine Zeile tiefer');
    await rp.keyboard.press('Control+d'); await rp.waitForTimeout(100);
    ok((await fte())[2].includes('"2030":9'), 'Raster: Strg+D übernimmt den Wert der Zelle darüber');
    await rp.keyboard.press('Control+r'); await rp.waitForTimeout(100);
    ok((await fte())[2] === '{"2028":1,"2029":1,"2030":9,"2031":9,"2032":9,"2033":9,"2034":9,"2035":9,"2036":9,"2037":9}', 'Raster: Strg+R füllt nach rechts aus (' + (await fte())[2] + ')');
    ok(await rp.evaluate(() => [...document.querySelectorAll('table.jraster tfoot td')].map((t) => t.textContent).slice(1, 4).join(' ')) === '7,00 7,00 22,00', 'Raster: Summenzeile aus den geltenden Werten');
    await rp.keyboard.press('Control+z'); await rp.keyboard.press('Control+z'); await rp.waitForTimeout(100);
    f = await fte();
    ok(f[2] === '{"2028":1,"2029":1,"2030":1,"2031":2,"2032":2,"2033":2,"2034":2,"2035":2,"2036":2,"2037":2}', 'Raster: zweimal Rückgängig stellt den Stand vor Strg+D her');
    for (const [v, z] of [['overhead', 'FTE je Jahr'], ['miete', 'Menge je Jahr'], ['preise', 'Planmenge je Jahr']]) {
      await geh(v); await rp.waitForTimeout(60); await rp.click('.umsch button[data-an="1"]'); await rp.waitForTimeout(60);
      ok(await rp.evaluate(() => document.querySelector('.jraster h3 .tipp.begriff').textContent) === z && await quer() <= 1, 'Raster: ' + v + ' „' + z + '“ ohne seitliches Scrollen');
    }
    await rp.click('table.jraster .btn-link'); await rp.waitForTimeout(80);
    ok(await rp.evaluate(() => !!document.querySelector('.card.detail') && !document.querySelector('table.jraster')), 'Raster: Name öffnet das Detail in der Liste');
    ok(await rp.evaluate(() => JSON.parse(localStorage.getItem('kalk-raster') || '{}').personal === true), 'Raster: Umschaltung je Ansicht im Browser gespeichert');
    ok(!rf.length, 'Raster: keine Konsolenfehler ' + rf.slice(0, 2).join(' | '));
    await rc.close();
  }

  // ── 25 Erklärtexte am Begriff (Nr. 42): Tooltip beim Zeigen und bei Fokus, Esc schließt, Pflichttexte bleiben sichtbar ──
  {
    const tc = await browser.newContext({ viewport: { width: 1366, height: 800 } });
    const tp = await tc.newPage(), tf = [];
    tp.on('pageerror', (e) => tf.push(e.message)); tp.on('console', (m) => { if (m.type() === 'error') tf.push(m.text()); });
    await tp.addInitScript(() => { window.KALK_TEST = {}; });
    await tp.goto(URL); await tp.evaluate(() => { localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); }); await tp.reload(); await tp.waitForTimeout(250);
    await tp.evaluate(() => document.querySelector('[data-act="beispiel"]').click()); await tp.waitForTimeout(150);
    if (await tp.evaluate(() => document.querySelector('#dlg').open)) { await tp.click('#dlg button.prim'); await tp.waitForTimeout(150); }
    const geh = async (v) => { await tp.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await tp.waitForTimeout(50); };
    const rest = [];
    for (const v of VIEWS) { await geh(v); if (await tp.evaluate(() => document.querySelectorAll('.hinweis.tt').length)) rest.push(v); }
    ok(!rest.length, 'Begriff: jeder markierte Erklärtext hat seinen Begriff gefunden (' + rest.join(', ') + ')');
    await geh('zuschlaege');
    const sichtbar = () => tp.evaluate(() => { const t = document.querySelector('.tipp.begriff') && [...document.querySelectorAll('.bgw > .tipp-text')].find((x) => /HV, BU, NL/.test(x.textContent)); return t ? getComputedStyle(t).display !== 'none' && getComputedStyle(t).visibility === 'visible' : null; });
    ok(await sichtbar() === false, 'Begriff: Formel der Satzmatrix ist zunächst verborgen');
    await tp.hover('.tipp.begriff >> text=Satzmatrix'); await tp.waitForTimeout(60);
    ok(await sichtbar() === false, 'Begriff: Beim Zeigen erst nach kurzer Wartezeit');
    await tp.waitForTimeout(600);
    ok(await sichtbar() === true, 'Begriff: Zeigen auf „Satzmatrix“ öffnet die Formel ohne Klick');
    await tp.mouse.move(5, 790); await tp.focus('.tipp.begriff >> text=Satzmatrix'); await tp.keyboard.press('F1'); await tp.keyboard.press('Shift+F1'); await tp.waitForTimeout(40);
    ok(await sichtbar() === true, 'Begriff: Tastaturfokus öffnet die Formel');
    await tp.keyboard.press('Escape'); await tp.waitForTimeout(40);
    ok(await sichtbar() === false, 'Begriff: Esc schließt');
    await geh('personal');
    ok(await tp.evaluate(() => { const b = document.querySelector('#h-titel .tipp.begriff'); return !!b && /Funktionen mit Schichtmodell/.test(document.getElementById(b.getAttribute('aria-describedby')).textContent) && !document.querySelector('#main .ak p'); }), 'Begriff: Einleitungssatz am Titel der Ansicht, nicht mehr im Inhalt');
    await geh('risiko');
    ok(await tp.evaluate(() => [...document.querySelectorAll('#main p.hinweis')].some((p) => p.offsetParent && /Ergebnis im Plan/.test(p.textContent))), 'Begriff: Texte mit Ergebnissen bleiben sichtbar (Kipppunkte)');
    await geh('staende');
    ok(await tp.evaluate(() => [...document.querySelectorAll('#main p.hinweis')].some((p) => p.offsetParent && /Freigabestufe heute/.test(p.textContent))), 'Begriff: Freigaberegel bleibt sichtbar');
    ok(!tf.length, 'Begriff: keine Konsolenfehler ' + tf.slice(0, 2).join(' | '));
    await tc.close();
  }

  // ── 26 UX-Schnellgewinne (PRUEFUNG-MISTRAL.md): E2 Entwurf verzögert, Z2 Blättern im Detail, X3 Schrittnummer und F8, Y3 geändert ──
  {
    const uc = await browser.newContext({ viewport: { width: 1366, height: 800 } });
    const up = await uc.newPage(), uf = [];
    up.on('pageerror', (e) => uf.push(e.message)); up.on('console', (m) => { if (m.type() === 'error') uf.push(m.text()); });
    await up.addInitScript(() => { window.KALK_TEST = {}; });
    await up.goto(URL); await up.evaluate(() => { localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); }); await up.reload(); await up.waitForTimeout(250);
    await up.evaluate(() => document.querySelector('[data-act="beispiel"]').click()); await up.waitForTimeout(150);
    if (await up.evaluate(() => document.querySelector('#dlg').open)) { await up.click('#dlg button.prim'); await up.waitForTimeout(150); }
    const geh = async (v) => { await up.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await up.waitForTimeout(60); };
    const entwurfZeit = () => up.evaluate(() => JSON.parse(localStorage.getItem('kalk-entwurf')).zeit);
    // Y3 und E2
    await geh('personal'); await up.click('#main tr.wahl >> nth=0'); await up.waitForTimeout(80);
    ok(await up.evaluate(() => !document.querySelector('#main .geaendert')), 'Y3: frisch geöffnet ist kein Feld markiert');
    const z0 = await entwurfZeit();
    await up.click('#main .card.detail [data-info="personal"] > summary'); await up.waitForTimeout(60); await up.fill('#main .card.detail input[data-p="personal.0.los"]', 'Halle 2'); await up.keyboard.press('Enter'); await up.waitForTimeout(80);
    const y3 = await up.evaluate(() => [...document.querySelectorAll('#main .geaendert')].map((e) => [e.getAttribute('data-p'), e.getAttribute('data-tip')]));
    ok(y3.length === 1 && y3[0][0] === 'personal.0.los' && /vorher: leer/.test(y3[0][1]), 'Y3: genau das geänderte Feld markiert, mit altem Wert ' + JSON.stringify(y3));
    ok(await entwurfZeit() === z0, 'E2: Entwurf nicht je Eingabe gesichert');
    await up.waitForTimeout(950);
    ok(await entwurfZeit() !== z0 && await up.evaluate(() => localStorage.getItem('kalk-entwurf').indexOf('Halle 2') >= 0), 'E2: Entwurf nach der Eingabepause gesichert');
    await up.evaluate(() => window.KALK_TEST.aendere((P) => { P.personal.splice(0, 0, { id: 'p-neu', name: 'Neu' }); }, 'Test: Zeile davor'));
    await up.evaluate(() => { window.KALK_TEST.S.sel.personal = 'p-lager'; }); await geh('personal'); await geh('personal');
    ok(await up.evaluate(() => { const e = document.querySelector('#main .card.detail input[data-p="personal.1.los"]'); return !!e && e.classList.contains('geaendert') && document.querySelectorAll('#main .card.detail .geaendert').length === 1; }), 'Y3: Vergleich über die Kennung, nicht über die Zeilennummer');
    await up.evaluate(() => { document.activeElement.blur(); }); await up.keyboard.press('Control+z'); await up.keyboard.press('Control+z'); await up.waitForTimeout(80);
    ok(await up.evaluate(() => !document.querySelector('#main .geaendert')), 'Y3: nach Rückgängig zum gespeicherten Stand keine Markierung');
    // Z2
    await up.evaluate(() => { window.KALK_TEST.S.sel.personal = 'p-lager'; }); await geh('personal'); await geh('personal');
    await up.focus('#main .card.detail input[data-p="personal.0.los"]');
    await up.keyboard.press('Alt+ArrowDown'); await up.waitForTimeout(100);
    const z2 = await up.evaluate(() => ({ sel: window.KALK_TEST.S.sel.personal, pos: (document.querySelector('.det-pos') || {}).textContent, f: document.activeElement.getAttribute('data-p') }));
    ok(z2.sel === 'p-stapler' && z2.pos === '2 / 2' && z2.f === 'personal.1.los', 'Z2: Alt+↓ zur nächsten Position, Fokus im selben Feld ' + JSON.stringify(z2));
    await up.click('.det-nb[data-r="-1"]'); await up.waitForTimeout(100);
    ok(await up.evaluate(() => window.KALK_TEST.S.sel.personal === 'p-lager' && document.querySelector('.det-nb[data-r="-1"]').disabled && document.activeElement.getAttribute('data-r') === '1'), 'Z2: Knopf ‹ zurück; am Anfang gesperrt, Fokus auf ›');
    // X3
    await up.focus('#q'); await up.keyboard.type('9'); await up.waitForTimeout(60); await up.keyboard.press('Enter'); await up.waitForTimeout(100);
    ok(await up.evaluate(() => window.KALK_TEST.S.view === 'verteilung'), 'X3: „/ 9 Enter“ springt zu Schritt 9');
    await up.evaluate(() => document.activeElement.blur());
    const bs = await up.evaluate(() => window.KALK_TEST.S.pruef.filter((c) => c.ampel === 'rot' || c.ampel === 'gelb').length);
    await up.keyboard.press('F8'); await up.waitForTimeout(120);
    const x3 = await up.evaluate(() => ({ t: document.querySelector('#toast').textContent, v: window.KALK_TEST.S.view, f: document.activeElement.getAttribute('data-p') || document.activeElement.id }));
    ok(bs ? /^Befund 1 von \d+/.test(x3.t) && x3.v !== 'verteilung' && !!x3.f : /Keine offenen Befunde/.test(x3.t), 'X3: F8 springt zum ersten Befund und setzt den Fokus ins Feld ' + JSON.stringify(x3));
    await up.keyboard.press('Shift+F8'); await up.waitForTimeout(120);
    ok(!bs || /^Befund \d+ von/.test(await up.evaluate(() => document.querySelector('#toast').textContent)), 'X3: Umschalt+F8 zurück');
    // E2: Neuladen direkt nach einer Änderung verliert nichts (pagehide sichert den geplanten Entwurf)
    await geh('personal'); await up.fill('#main .card.detail input[data-p="personal.0.los"]', 'Halle 3'); await up.keyboard.press('Enter'); await up.waitForTimeout(30);
    await up.reload(); await up.waitForTimeout(300);
    ok(await up.evaluate(() => window.KALK_TEST.S.P.personal[0].los === 'Halle 3'), 'E2: Neuladen sofort nach der Eingabe stellt sie aus dem Entwurf wieder her');
    ok(!uf.length, 'Schnellgewinne: keine Konsolenfehler ' + uf.slice(0, 2).join(' | '));
    await uc.close();
  }

  ok(!konsole.length, 'Keine Konsolenfehler: ' + konsole.slice(0, 5).join(' | '));
  await browser.close();

  const summe = Object.entries(stat.ansichten).map(([v, k]) => v + ' ' + k).join(', ');
  if (BERICHT || befunde.length) {
    console.log('Felder geprüft: ' + stat.felder + ' (' + summe + '); übersprungen ' + stat.uebersprungen);
    console.log('Zeit je Ansicht (ms): ' + Object.entries(zeiten).map(([v, t]) => v + ' ' + t).join(', '));
    if (hinweise.length) console.log('Hinweise:\n  ' + hinweise.join('\n  '));
    if (stat.ohneWirkung.length) console.log('Ohne Wirkung (' + stat.ohneWirkung.length + '):\n  ' + stat.ohneWirkung.join('\n  '));
  }
  if (befunde.length) { console.log('BEFUNDE (' + befunde.length + ' von ' + n + '):\n  ' + befunde.join('\n  ')); process.exit(1); }
  console.log('E2E-Volltest: ' + n + ' Prüfungen bestanden, ' + stat.felder + ' Felder mit Rückgängig/Wiederholen');
})().catch((e) => { console.error(e); process.exit(1); });
