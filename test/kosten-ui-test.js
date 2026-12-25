/* Oberfläche zu ENTSCHEIDUNGEN Nr. 80 bis 86: Berechnungsart, Abrechnung Fremdpersonal, Maßnahmen, Indizes, Beiträge, Werteregister. Aufruf: node test/kosten-ui-test.js */
'use strict';
const path = require('path'), { chromium } = require('playwright'), A = require('./fall-a.js');
let n = 0, fails = 0;
function ok(b, t) { n++; if (!b) { fails++; console.log('FEHLER: ' + t); } }
(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}), pg = await b.newPage({ viewport: { width: 1360, height: 900 } }), fehler = [];
  pg.setDefaultTimeout(5000); pg.on('pageerror', (e) => fehler.push(e.message)); await pg.addInitScript(() => { window.KALK_TEST = {}; });
  await pg.goto('file://' + path.join(__dirname, '../dist/kalkulationstool.html'));
  const warte = () => pg.waitForTimeout(200), P = () => pg.evaluate(() => JSON.parse(JSON.stringify(window.KALK_TEST.S.P))), R = () => pg.evaluate(() => JSON.parse(JSON.stringify(window.KALK_TEST.S.R))), pruef = () => pg.evaluate(() => window.KALK_TEST.S.pruef.map((c) => c.ampel + ' ' + c.text).join('\n'));
  const geh = async (v, id) => { await pg.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await warte(); if (id && !(await pg.$('tr.wahl.sel[data-id="' + id + '"], tr.wahl[aria-selected="true"][data-id="' + id + '"]'))) { await pg.click('tr.wahl[data-id="' + id + '"] td'); await warte(); } };
  const setze = async (p, v) => { const s = '[data-p="' + p + '"]'; if (await pg.$eval(s, (e) => e.tagName) === 'SELECT') await pg.selectOption(s, v); else { await pg.fill(s, v); await pg.press(s, 'Tab'); } await warte(); };
  const F = A.projekt(); F.positionen.push({ id: 'fo', block: 'opex', art: 'verbrauch', name: 'Folie', preisMonat: 0.5, menge: 0.2 }); F.personal.push({ id: 'fp', name: 'Leihkräfte', herkunft: 'fremd', stundensatz: 30, stunden: { 2028: 1500, 2029: 1500, 2030: 750 } }); F.verteilung.fp = { anteile: { pb1: 1 } };
  await pg.setInputFiles('#file-open', { name: 'a.calc.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(F)) }); await warte(); const w = await pg.$('#dlg button.prim'); if (w && await w.isVisible()) { await w.click(); await warte(); }
  await pg.click('[data-act="stufe"][data-s="light"]'); await warte(); await geh('personal', 'fp'); ok(!(await pg.$('[data-p="personal.2.abrechnung.pause"]')), 'Light ohne Vereinbarung'); await pg.click('[data-act="stufe"][data-s="voll"]'); await warte();

  await geh('opex', 'fo'); await setze('positionen.5.bezug', 'leistung'); ok(/rot .*Bezugsgröße fehlt/.test(await pruef()), 'Bezugsgröße verlangt'); await setze('positionen.5.bezugsgroesse', 'pb1');
  let p = await P(); ok(p.verteilung.fo && p.verteilung.fo.anteile.pb1 === 1, 'dem Preisbaustein zugeordnet'); ok(/40\.000 × 0,2/.test(await pg.innerText('#main .detail')), 'Bezugsmenge × Verbrauch gezeigt'); await setze('positionen.5.bezug', ''); ok(!(await P()).positionen[5].bezugsgroesse, 'Bezugsgröße entfällt mit der Berechnungsart');

  // Je Kilometer (Nr. 90): nur mit Kilometern und nur bei Positionen rund ums Fahren, dort an erster Stelle
  const arten = () => pg.$$eval('[data-p="positionen.5.bezug"] option', (L) => L.map((o) => o.textContent)), kmLinien = (L) => pg.evaluate((L) => { window.KALK_TEST.S.P.fahrten = L; }, L);
  const km = (id, v) => ({ id, name: 'Werk ' + id, preisbaustein: 'pb1', fahrten: { 2028: 100 }, kilometer: { 2028: v } });
  await setze('positionen.5.name', 'Diesel'); ok(!(await arten()).includes('je Kilometer'), 'ohne Kilometer nicht angeboten');
  await kmLinien([km('a', 100000)]); await setze('positionen.5.name', 'Folien'); const lang = await arten(); ok(!lang.includes('je Kilometer'), 'bei anderen Positionen bleibt die Auswahl kurz');
  await setze('positionen.5.name', 'Diesel'); ok((await arten())[1] === 'je Kilometer' && (await arten()).length === lang.length + 1, 'bei Diesel an erster Stelle nach dem Standard');
  await setze('positionen.5.bezug', 'kilometer'); ok(!(await pg.$('[data-p="positionen.5.bezugsgroesse"]')) && /100\.000 km × 0,2/.test(await pg.innerText('#main .detail')), 'eine Verbindung: keine weitere Wahl, Kilometer gezeigt');
  await kmLinien([km('a', 100000), km('b', 50000)]); await setze('positionen.5.preisMonat', '1,5'); ok(/150\.000 km × 0,2/.test(await pg.innerText('#main .detail')), 'mehrere Verbindungen zählen zusammen');
  await setze('positionen.5.bezugsgroesse', 'b'); ok((await R()).positionen[5].kosten[2028] === 15000, 'eine Verbindung gewählt: 50.000 km × 0,2 × 1,50 €');
  await setze('positionen.5.bezug', ''); await kmLinien(undefined);

  await geh('personal', 'fp'); await setze('personal.2.abrechnung.einsatzdauer', '7,5'); await setze('personal.2.abrechnung.pause', '0,25'); await setze('personal.2.abrechnung.rundung', '0,5');
  ok(/1\.500\s+200\s+8,00\s+1\.600/.test(await pg.innerText('#fp-abrechnung')), 'geplante und abgerechnete Stunden'); ok((await R()).personal[2].kosten[2028] === 48000, 'abgerechnet'); await setze('personal.2.abrechnung.zuschlaege.nacht', '25'); ok(/keine Stunden je Zeitart/.test(await pruef()), 'fehlende Zeitarten gemeldet');

  await geh('massnahmen'); await pg.click('[data-act="mn-neu"]'); await warte(); await setze('massnahmen.0.name', 'Pickliste'); await setze('massnahmen.0.ziel', 'p-lager'); p = await P(); ok(p.massnahmen[0].ausgangswert > 0, 'Ausgangswert festgehalten');
  await setze('massnahmen.0.wirkung', '0,6'); ok(/keine Wirkung|− 0,00 FTE/.test(await pg.innerText('#main .detail')), 'unter einer Stelle keine Minderung'); await setze('massnahmen.0.wirkung', '1'); ok(/− 1,00 FTE/.test(await pg.innerText('#main .detail')), 'ganze Stelle'); ok(/ohne Beleg der Wirkung/.test(await pruef()), 'Annahme gemeldet');
  await setze('massnahmen.0.quelle', 'Pilot'); ok(!/ohne Beleg|Ausgangswert/.test(await pruef()), 'belegt und Ausgangswert stimmt'); await geh('personal', 'p-lager'); ok(/Maßnahmen: .*1,00 FTE/.test(await pg.innerText('#main .detail')), 'im Rechenweg');
  await geh('massnahmen', 'mn1'); await pg.click('[data-act="mn-weg"]'); await warte(); ok(!(await P()).massnahmen, 'Maßnahme gelöscht');

  await geh('overhead', 'oh-tl'); const k0 = (await R()).overhead[0].kosten[2028]; await pg.check('[data-p="overhead.0.vertreten"]'); await warte(); ok((await R()).overhead[0].kosten[2028] > k0 && /Vertretung/.test(await pg.innerText('#main .detail .rechenweg')), 'Vertretung im Rechenweg');

  await geh('werte'); await pg.click('[data-act="ix-neu"]'); await warte(); await setze('indizes.0.werte.2029', '5'); await setze('indexZuordnung.lohn', 'ix1'); let r = await R(); ok(Math.abs(r.personal[0].jahre[2029].grundlohn / r.personal[0].jahre[2028].grundlohn - 1.05) < 1e-9, 'Index wirkt auf den Lohn'); ok(/Preisindizes ohne Freigabe/.test(await pruef()), 'Freigabe fehlt');
  await pg.click('[data-act="ix-frei"]'); await warte(); ok(!(await P()).indizes[0].freigabe, 'ohne Quelle keine Freigabe'); await setze('indizes.0.quelle', 'Statistikamt'); await setze('indizes.0.bezugsjahr', '2026'); await pg.click('[data-act="ix-frei"]'); await pg.fill('#w-von', 'Prüfer'); await pg.click('#dlg button.prim'); await warte(); ok((await P()).indizes[0].freigabe.von === 'Prüfer', 'Index freigegeben');
  await pg.click('[data-act="ix-weg"]'); await warte(); p = await P(); ok(!p.indizes && !(p.indexZuordnung || {}).lohn, 'Index mit Zuordnung gelöscht');
  await pg.click('[data-act="bt-neu"]'); await warte(); await setze('lohn.beitraege.bestandteile.0.satz', '20'); await setze('lohn.beitraege.bestandteile.0.grenzeJahr', '50000'); r = await R(); ok(Math.abs(r.overhead[0].jahre[2028].sv - 10000) < 0.01, 'Bemessungsgrenze wirkt'); ok(/ohne Land oder Quelle/.test(await pruef()), 'Quelle verlangt'); await pg.click('[data-act="bt-weg"]'); await warte(); ok(!(await P()).lohn.beitraege && /Grobannahme/.test(await pg.innerText('#beitraege')), 'zurück zur Grobannahme');
  await pg.click('[data-act="wr-lesen"]'); await pg.fill('#wr-antwort', '[{"pfad":"kalender.inflation","wert":0.021,"quelle":"Amt","stand":"2026-11-01"}]'); await pg.click('#dlg button.prim'); await warte(); ok((await P()).kalender.inflation === 0.02 && await pg.$('#wr-offen'), 'Vorschlag wartet');
  await pg.click('[data-act="wr-frei"]'); await pg.fill('#w-von', 'Prüfer'); await pg.click('#dlg button.prim'); await warte(); p = await P(); ok(p.kalender.inflation === 0.021 && p.werteregister['kalender.inflation'].von === 'Prüfer', 'freigegeben und nachgewiesen');
  await pg.click('[data-act="wr-nachweis"][data-pfad="kapital.zins"]'); await pg.fill('#w-quelle', 'Treasury'); await pg.fill('#w-von', 'Prüfer'); await pg.click('#dlg button.prim'); await warte(); ok((await P()).werteregister['kapital.zins'].quelle === 'Treasury', 'Nachweis gespeichert');
  ok(await pg.$$eval('#werteregister tbody td:first-child', (L) => L.every((e) => e.scrollWidth <= e.clientWidth + 1)), 'Bezeichnungen ungekürzt');
  await geh('verteilung'); ok(!fehler.length, 'keine Laufzeitfehler: ' + fehler.join('; ')); await b.close();
  console.log('kosten-ui-test: ' + (n - fails) + '/' + n + ' bestanden'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FEHLER: ' + e.message); process.exit(1); });
