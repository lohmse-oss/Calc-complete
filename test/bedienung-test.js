/* Bedienung wie im Prozesszeitentool und im Leitstand (ENTSCHEIDUNGEN Nr. 66): Zeilenknöpfe ↑ ↓ ⧉ ✕ mit Kürzeln in allen
 * Listen der Kosten und Preisbausteine, Datei-Menü mit zweiter Ebene, kein seitliches Rollen durch die neue Spalte. */
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright fehlt: Bedientest übersprungen'); process.exit(0); }
let n = 0, fehler = 0;
function ok(c, t) { if (c) n++; else { fehler++; console.log('FEHLER: ' + t); } }
const LISTEN = [['preise', 'preise'], ['personal', 'personal'], ['overhead', 'overhead'], ['capex', 'capex'], ['opex', 'positionen'], ['miete', 'positionen'], ['fremd', 'positionen'], ['sopro', 'positionen']];

(async () => {
  const browser = await chromium.launch(), pg = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  pg.on('pageerror', (e) => ok(false, 'Seitenfehler: ' + e.message));
  await pg.addInitScript(() => { window.KALK_TEST = {}; });
  await pg.goto('file://' + path.join(__dirname, '..', 'dist', 'kalkulationstool.html'));
  await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); }); await pg.reload();
  const ruhe = () => pg.waitForTimeout(80);
  const geh = async (v) => { await pg.evaluate((x) => { location.hash = '#/' + x; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await ruhe(); };
  const P = (f, a) => pg.evaluate(new Function('a', 'const S = window.KALK_TEST.S; return (' + f + ')(S.P, a, S);'), a);

  // ---------- Datei-Menü ----------
  await pg.focus('#dd-datei summary'); await pg.keyboard.press('ArrowDown'); await ruhe();
  const fokus = () => pg.evaluate(() => { const e = document.activeElement; return e.getAttribute('data-act') || e.tagName; });
  ok(await fokus() === 'neu', 'Datei-Menü: ↓ öffnet und steht auf dem ersten Eintrag (' + await fokus() + ')');
  ok(await pg.$$eval('#dd-datei .dd-menu > button', (b) => b.map((x) => x.querySelector('b').textContent).join('|')) === 'Neue Kalkulation|Öffnen …|Speichern|Projektmappe …|Importieren|Exportieren|Beispiel laden|Hilfe', 'Datei-Menü: Reihenfolge der ersten Ebene');
  for (let i = 0; i < 4; i++) await pg.keyboard.press('ArrowDown');
  await pg.keyboard.press('ArrowRight'); ok(await pg.isVisible('#dd-import'), '→ öffnet „Importieren“');
  await pg.keyboard.press('ArrowDown'); ok(await fokus() === 'ue-laden', '↓ führt in die Gruppe');
  await pg.keyboard.press('ArrowLeft'); ok(!(await pg.isVisible('#dd-import')) && await fokus() === 'dd-gruppe', '← klappt zu und führt auf den Kopf zurück');
  await pg.click('[aria-controls="dd-import"]'); await pg.click('[aria-controls="dd-export"]');
  ok(!(await pg.isVisible('#dd-import')) && await pg.isVisible('#dd-export'), 'höchstens eine Gruppe ist offen');
  await pg.keyboard.press('Escape'); ok(!(await pg.isVisible('#dd-datei .dd-menu')) && await fokus() === 'SUMMARY', 'Esc schließt das Menü, Fokus auf „Datei“');
  await pg.click('#dd-datei summary'); await ruhe(); ok(!(await pg.isVisible('#dd-export')), 'beim nächsten Öffnen ist alles zugeklappt');
  await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(200);

  // ---------- Zeilenknöpfe je Liste ----------
  for (const [view, liste] of LISTEN) {
    const block = liste === 'positionen' ? view : null, ids = () => P('(P, a) => P[a[0]].filter((x) => !a[1] || x.block === a[1]).map((x) => x.id)', [liste, block]);
    await geh(view);
    while ((await ids()).length < 2) { const b = await pg.$('#main [data-act$="-neu"]:not([data-act="v-neu"])'); await b.click(); await ruhe(); }
    await pg.evaluate((v) => { window.KALK_TEST.S.sel[v] = undefined; }, view); await geh('start'); await geh(view);
    const v = await ids(), tr = (id) => '#main tr.wahl[data-id="' + id + '"]', k = (id, a) => tr(id) + ' [data-act="z-' + a + '"]', letzte = v[v.length - 1];
    ok(await pg.$$eval(tr(v[0]) + ' .zk button', (b) => b.map((x) => x.textContent).join('')) === '↑↓⧉✕' && await pg.isDisabled(k(v[0], 'hoch')) && await pg.isDisabled(k(letzte, 'runter')), view + ': vier Knöpfe, am Rand gesperrt');
    const m = await pg.evaluate(() => { const t = document.querySelector('#main tr.wahl').closest('table'), w = t.parentElement, sp = (r) => [...r.cells].reduce((s, c) => s + c.colSpan, 0); return { rollt: w.scrollWidth - w.clientWidth, spalten: [...new Set([...t.rows].map(sp))] }; });
    ok(m.rollt <= 1 && m.spalten.length === 1, view + ': Tabelle passt bei 1440 px, alle Zeilen gleich viele Spalten ' + JSON.stringify(m));
    await pg.click(k(v[1], 'hoch')); await ruhe();
    let nun = await ids(); ok(nun[0] === v[1] && nun[1] === v[0] && await P('(P, a, S) => S.sel[a] === undefined', view), view + ': ↑ verschiebt, ohne die Zeile zu öffnen');
    ok(await pg.evaluate((id) => document.activeElement.closest('tr') && document.activeElement.closest('tr').getAttribute('data-id') === id, v[1]), view + ': Fokus bleibt in der verschobenen Zeile');
    await pg.focus(tr(v[1])); await pg.keyboard.press('Alt+ArrowDown'); await ruhe();
    ok(await pg.evaluate((id) => document.activeElement.getAttribute('data-id') === id && document.activeElement.tagName === 'TR', v[1]), view + ': Fokus bleibt auf der Zeile');
    ok(JSON.stringify(await ids()) === JSON.stringify(v), view + ': Alt+↓ auf der Zeile verschiebt zurück');
    await pg.focus(tr(v[0])); await pg.keyboard.press('Control+d'); await ruhe();
    nun = await ids(); const kopie = nun[1];
    ok(nun.length === v.length + 1 && nun[0] === v[0] && nun[2] === v[1] && v.indexOf(kopie) < 0, view + ': Strg+D legt die Kopie unter die Zeile');
    const q = await P('(P, a) => { const o = P[a[0]].find((x) => x.id === a[1]), c = P[a[0]].find((x) => x.id === a[2]), V = P.verteilung || {}; return { name: c.name === (o.name || o.id) + " (Kopie)", v: a[0] === "preise" ? !Object.values(V).some((z) => JSON.stringify(z).includes(a[2])) : JSON.stringify(V[a[1]]) === JSON.stringify(V[a[2]]), frei: ["pzt", "lp", "ls", "abgleich", "uebersteuert"].every((f) => !(f in c)) }; }', [liste, v[0], kopie]);
    ok(q.name && q.v && q.frei, view + ': Kopie mit Namen „(Kopie)“, Verteilung und ohne Verknüpfung ' + JSON.stringify(q));
    ok(await pg.evaluate(() => /\.name$/.test(document.activeElement.getAttribute('data-p') || '')), view + ': Fokus im Namensfeld der Kopie');
    await pg.focus(tr(kopie)); await pg.keyboard.press('Delete'); await ruhe();
    if (view === 'preise') { ok(await pg.evaluate(() => document.querySelector('#dlg').open), 'preise: Entfernen fragt nach'); await pg.click('#dlg .btn.prim'); await ruhe(); }
    ok(JSON.stringify(await ids()) === JSON.stringify(v), view + ': Entf entfernt die Zeile');
    ok(await P('(P, a) => !((P.verteilung || {})[a])', kopie), view + ': Verteilung der Kopie ist mit entfernt');
  }

  // Rückgängig nimmt das Verschieben zurück; in einem Feld bleiben die Tasten beim Feld
  await geh('personal'); const vor = await P('(P) => P.personal.map((x) => x.id)');
  await pg.click('#main tr.wahl >> nth=0 >> [data-act="z-runter"]'); await ruhe(); await pg.keyboard.press('Control+z'); await ruhe();
  ok(JSON.stringify(await P('(P) => P.personal.map((x) => x.id)')) === JSON.stringify(vor), 'Strg+Z nimmt das Verschieben zurück');
  await pg.click('#main tr.wahl >> nth=0'); await ruhe(); await pg.focus('#main .card.detail input[data-p$=".name"]'); await pg.keyboard.press('Delete'); await ruhe();
  ok((await P('(P) => P.personal.length')) === vor.length, 'Entf im Feld löscht keine Zeile');
  // Strg+S mitten in der Eingabe: Der getippte Wert steht in der Datei, die Schreibmarke bleibt im Feld
  const feld = '#main .card.detail input[data-p$=".name"]'; if (!(await pg.isVisible(feld))) { await pg.click('#main tr.wahl >> nth=0'); await ruhe(); }
  await pg.fill(feld, 'Mit Strg+S'); const [dl] = await Promise.all([pg.waitForEvent('download'), pg.keyboard.press('Control+s')]);
  const text = require('fs').readFileSync(await dl.path(), 'utf8'); ok(/"Mit Strg\+S"/.test(text), 'Strg+S speichert die laufende Eingabe mit');
  await ruhe(); ok(await pg.evaluate(() => /\.name$/.test(document.activeElement.getAttribute('data-p') || '')), 'Strg+S: Schreibmarke bleibt im Feld');
  await browser.close();
  console.log(fehler ? fehler + ' FEHLER' : n + ' Prüfungen bestanden'); process.exit(fehler ? 1 : 0);
})().catch((e) => { console.log('FEHLER: ' + e.stack); process.exit(1); });
