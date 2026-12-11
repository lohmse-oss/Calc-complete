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
 * 8 Dateien: Speichern → Öffnen byte-gleich, fehlerhafte Dateien, Schemafehler, eingeschleustes HTML, Prototyp-Verschmutzung, Druck. */
const path = require('path'), fs = require('fs'), assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright fehlt: E2E-Test übersprungen'); process.exit(0); }
const { baue } = require('../build.js');
const DATEI = path.join(__dirname, '..', 'dist', 'kalkulationstool.html'), URL = 'file://' + DATEI;
const BERICHT = process.argv.includes('--bericht');

let n = 0;
const befunde = [], hinweise = [];
function ok(cond, text) { n++; if (!cond) befunde.push(text); }
const VIEWS = ['projekt', 'kalender', 'schicht', 'preise', 'personal', 'overhead', 'capex', 'opex', 'miete', 'fremd', 'sopro', 'impl',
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
  await pg.goto(URL); await pg.evaluate(() => localStorage.clear()); await pg.reload();
  await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(150);
  await pg.evaluate(seiteHilfen);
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
    if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(100); }
    ok(await pg.evaluate(() => window.KALK_TEST.S.undo.length === 0 && window.KALK_TEST.S.redo.length === 0), 'Neu leert den Verlauf');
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
    // Druckansicht der Angebotsunterlage: Bedienleisten ausgeblendet, Inhalt sichtbar
    await oeffne('rund2.calc.json', gespeichert); await schliesse(true);
    await pg.evaluate(() => E2E.geh('angebot')); await pg.emulateMedia({ media: 'print' });
    const druck = await pg.evaluate(() => ({ kopf: getComputedStyle(document.querySelector('header.top')).display, leiste: document.querySelector('.sidebar') ? getComputedStyle(document.querySelector('.sidebar')).display : 'none', text: document.querySelector('#main').innerText.length }));
    ok(druck.kopf === 'none' && druck.leiste === 'none' && druck.text > 500, 'Druckansicht: nur die Unterlage (' + JSON.stringify(druck) + ')');
    const pdf = await pg.pdf({ format: 'A4' }); ok(pdf.length > 20000, 'Druck als PDF erzeugt (' + pdf.length + ' Byte)');
    await pg.emulateMedia({ media: 'screen' });
    fs.rmSync(tmp, { recursive: true, force: true });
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
