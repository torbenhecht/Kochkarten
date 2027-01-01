'use strict';
/* Bearbeitungsfassung: Speicher, Editor, Einstellungen und Ansichten. Wird nicht veröffentlicht. */

const optionen = o => Object.entries(o).map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');

/* ---------- Speicher ----------
   Ausgangspunkt sind die Karten aus karten.js. Neue, geänderte und gelöschte Karten merkt sich der Browser,
   sodass sich jede Karte bearbeiten und löschen lässt. Karten, Sets und Entwürfe liegen in der Ablage (speicher.js). */
const SPEICHER = 'kochkarten.eigene.v1';
const GELOESCHT = 'kochkarten.geloescht.v1';
let speicherOk = true;
function ladeEigene() {
  try { geaendert = JSON.parse(ablage.lies(SPEICHER) || '[]').map(pruefe).filter(Boolean); }
  catch { geaendert = []; }
  try { geloescht = JSON.parse(ablage.lies(GELOESCHT) || '[]').filter(id => typeof id === 'string'); }
  catch { geloescht = []; }
}
function speichere() {
  ordneEin(); // Symbol und Ernährungsweise nach den Zutaten, auch bei Karten, die auf diese verweisen
  try { ablage.schreibe(SPEICHER, JSON.stringify(geaendert)); ablage.schreibe(GELOESCHT, JSON.stringify(geloescht)); speicherOk = true; }
  catch { speicherOk = false; }
  return speicherOk;
}
/* Die Ablage schreibt im Hintergrund und meldet sich, wenn etwas nicht geklappt hat */
ablage.beiFehler = () => { speicherOk = false; maleVerwaltung(); melde('Das wurde nicht gespeichert, der Speicher im Browser ist voll oder gesperrt. Sichere deine Rezepte jetzt mit „Als Datei speichern“.'); };
ablage.beiErfolg = () => { if (!speicherOk) { speicherOk = true; maleVerwaltung(); } };
function uebernimm(k) { // neue Karte vorn einreihen, bestehende ersetzen
  const i = geaendert.findIndex(a => a.id === k.id);
  if (i < 0) geaendert.unshift(k); else geaendert[i] = k;
  geloescht = geloescht.filter(id => id !== k.id);
}
function loesche(id) { // gibt eine Funktion zurück, die das Löschen rückgängig macht
  const i = geaendert.findIndex(k => k.id === id), k = geaendert[i];
  if (k) geaendert.splice(i, 1);
  if (istStart(id)) geloescht.push(id);
  speichere();
  return () => { geloescht = geloescht.filter(x => x !== id); if (k) geaendert.splice(i, 0, k); speichere(); };
}
maleVerwaltung = () => {
  $('#status').textContent = ablage.gesperrt ? 'Deine Karten konnten gerade nicht geladen werden. Sie sind noch da: Schließe andere Tabs mit Kochkarten und lade die Seite neu.' : speicherOk ? 'Neue und geänderte Karten liegen nur in diesem Browser. Mit der Datei rezepte.json bringst du sie auf die Website und auf andere Geräte.'
    : 'Dieser Browser kann gerade nichts speichern. Speichere deine Rezepte als Datei, bevor du die Seite schließt.';
  $('#sichern').hidden = !sets.length && !geaendert.length && !geloescht.length && ![zGeaendert, zGeloescht, eGeaendert, eGeloescht, sGeaendert, sGeloescht, rGeaendert, rGeloescht, tGeaendert, tGeloescht].some(l => l.length);
};

/* ---------- Editor ---------- */
let liste = [], gewaehlt = null; // Zutaten im Editor und die im Fenster gewählte
let entwurf = null, seite = 1; // seite: 1 = Basisdaten, 2 = Zutaten, 3 = Schritte
const FELDER = { 'f-name': 'name', 'f-sub': 'sub', 'f-t': 't', 'f-x': 'x', 'f-p': 'p' };
const leereKarte = cat => ({ name: '', sub: '', cat: cat || 'haupt', t: '', x: '', p: '', sym: '', ern: [], ing: {}, steps: '', info: '', bild: '', breite: 0 });
const karteFrisch = k => ({ ...structuredClone(k), ern: ernaehrung(k), info: k.info || '' });
function oeffneKarte(e) { // füllt die Felder
  entwurf = e; $('#f-fehler').textContent = '';
  for (const [id, f] of Object.entries(FELDER)) $('#' + id).value = entwurf[f] || '';
  liste = leseListe(entwurf.ing); maleListe();
  schritte = [...zeilen(entwurf.steps), ...zeilen(entwurf.info).map(z => INFO + z)]; sRest = ''; maleSchritte();
}
function zeigeSeite(n) {
  seite = n;
  for (const s of [1, 2, 3]) $('#schritt-' + s).hidden = s !== n;
  $('#f-abbruch').hidden = n > 1; $('#f-zurueck').hidden = n === 1;
  $('#f-direkt').hidden = n === 3 || !entwurf.id; // bestehende Karten lassen sich in jedem Schritt speichern
  $('#f-weiter').textContent = ['Weiter zu den Zutaten', 'Weiter zu den Schritten', 'Karte speichern'][n - 1];
  maleEntwurf();
}
function vorschauFeld(k) { // Schritt 2 zeigt nur die Zutaten, Schritt 3 nur die Zubereitung
  const { zutaten, zutatenTitel, schritte } = kartenTeile(k);
  return seite === 2 ? `<div class="v-feld d-zutaten" ${farbe(k.cat)}>${zutatenTitel}${zutaten || '<p>Noch keine Zutaten eingetragen.</p>'}</div>` : `<div class="v-feld" ${farbe(k.cat)}>${schritte}</div>`;
}
let autoStand = '';
function maleEinordnung() { // Symbol und Ernährungsweise ergeben sich aus den Zutaten und ändern sich mit ihnen
  const e = einordnung(entwurf), eigene = Object.entries(ERNAEHRUNG).filter(([id]) => !AUTOMATISCH.includes(id)); // zum Auswählen sind nur eigene aus den Einstellungen
  wendeAn(entwurf, e);
  const sym = entwurf.sym ? SYMBOLE[entwurf.sym] : '', l = [...(sym ? [symbolBild(entwurf.sym) + esc(sym)] : []), ...entwurf.ern.filter(x => AUTOMATISCH.includes(x)).map(x => ERNAEHRUNG[x].name).filter(n => !gleich(n, sym)).map(esc)].map(x => `<li class="tag">${x}</li>`).join('');
  if (autoStand !== l) $('#f-auto').innerHTML = autoStand = l; // nur bei Änderungen, sonst liest es der Screenreader jedes Mal vor
  $('#f-unklar').textContent = e && !e.klar ? `Bei ${e.unklar.join(', ')} ist noch nicht festgelegt, ob es vegan ist. Das geht in den Einstellungen unter „Zutaten“.` : '';
  $('#f-auto-feld').hidden = !l && !$('#f-unklar').textContent;
  $('#f-ern-feld').hidden = !eigene.length;
  $('#f-ern').innerHTML = eigene.map(([id, w]) => `<button type="button" class="chip" id="fe-${id}" data-fern="${id}" aria-pressed="${entwurf.ern.includes(id)}">${esc(w.name)}</button>`).join('');
}
function maleEntwurf() {
  maleEinordnung();
  const k = { ...entwurf, t: +entwurf.t || 0, x: +entwurf.x || 0, p: +entwurf.p || 0 };
  $('#f-arten').innerHTML = Object.entries(ARTEN).map(([id, name]) => `<button type="button" class="chip" id="fa-${id}" data-fart="${id}" ${farbe(id)} aria-pressed="${k.cat === id}">${name}</button>`).join('');
  $('#vorschau').innerHTML = seite === 1 ? `<div class="karte">${vorne(k)}</div>` : vorschauFeld(k);
  for (const a of $('#vorschau').querySelectorAll('a')) a.removeAttribute('href'); // in der Vorschau nicht klickbar
  $('#f-bildweg').hidden = !k.bild; $('#f-bildwahl').textContent = k.bild ? 'Anderes Bild wählen' : 'Bild wählen';
  merkeEntwurf();
}
function pruefeName() {
  const name = entwurf.name.trim();
  const fehler = !name ? 'Gib der Karte einen Namen.' : /[\[\]]/.test(name) ? 'Eckige Klammern sind im Namen nicht möglich.' : alle().some(k => k.id !== entwurf.id && gleich(k.name, name)) ? 'Diesen Namen gibt es schon. Wähle einen anderen, damit Verweise eindeutig bleiben.' : '';
  $('#f-fehler').textContent = fehler; if (fehler) { if (seite !== 1) geheZu(1); $('#f-name').focus(); }
  return !fehler;
}
function sichereEntwurf() {
  if (!pruefeName()) return;
  const k = pruefe(entwurf), vorher = finde(k.id)?.name, alt = [geaendert.slice(), geloescht.slice()];
  vergissEntwurf(); uebernimm(k); // der Entwurf macht erst Platz im Speicher
  if (vorher && vorher !== k.name) for (const a of alle()) { // Verweise in anderen Karten mit umbenennen
    const steps = a.steps.replace(/\[([^\]\n]+)\]/g, (g, n) => gleich(n, vorher) ? `[${k.name}]` : g);
    if (steps !== a.steps) uebernimm({ ...a, steps });
  }
  if (!speichere() && k.bild) { [geaendert, geloescht] = alt; speichere(); schreibeEntwurf(); geheZu(1); $('#f-fehler').textContent = 'Der Speicher im Browser ist voll. Entferne das Bild oder lösche eine andere Karte mit Bild.'; $('#f-fehler').scrollIntoView({ block: 'center' }); return; }
  art = ''; vorrat = []; $('#suche').value = ''; $('#ern').value = ''; nurGemerkt = false;
  maleSammlung(); beende(link(k)); melde('Karte gespeichert');
}
/* Eigene Bilder: höchstens 824 Pixel breit und als WebP gespeichert, damit viele Karten in den Speicher passen */
const BILD_MAX = 824, BILD_ZEICHEN = 200000; // 200.000 Zeichen sind etwa 150 KB
let webpLader;
const ladeWebp = () => webpLader ||= new Promise((gut, schlecht) => { // nur für Browser wie Safari, die selbst kein WebP schreiben
  const s = document.createElement('script'); s.src = 'bibliothek/webp.js'; s.onload = gut; s.onerror = () => { webpLader = null; s.remove(); schlecht(); };
  document.head.append(s);
});
async function alsWebp(c) {
  let url = '';
  for (const q of [.82, .7, .55]) { // erst bei großen Dateien stärker komprimieren
    url = c.toDataURL('image/webp', q);
    if (!url.startsWith('data:image/webp')) {
      await ladeWebp();
      const daten = await macheWebp(c.getContext('2d').getImageData(0, 0, c.width, c.height), q);
      url = await new Promise((gut, schlecht) => { const l = new FileReader(); l.onload = () => gut(l.result); l.onerror = schlecht; l.readAsDataURL(new Blob([daten], { type: 'image/webp' })); });
    }
    if (url.length <= BILD_ZEICHEN) break;
  }
  return url;
}
async function leseBild(datei, max = BILD_MAX) { // verkleinert das Bild und gibt es als WebP zurück
  const url = URL.createObjectURL(datei);
  try {
    const b = new Image(); b.src = url; await b.decode();
    const f = Math.min(1, max / Math.max(b.naturalWidth, b.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(b.naturalWidth * f)); c.height = Math.max(1, Math.round(b.naturalHeight * f));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height);
    return await alsWebp(c).catch(() => c.toDataURL('image/png')); // zur Not ohne WebP
  } finally { URL.revokeObjectURL(url); }
}
const KEIN_BILD = 'Dieses Bild lässt sich nicht öffnen. Nimm eine PNG-, JPG- oder WebP-Datei.';
async function nimmBild(datei) {
  if (!datei) return; const karte = entwurf;
  try {
    const bild = await leseBild(datei);
    if (!entwurf || entwurf !== karte) return; // Editor inzwischen geschlossen
    entwurf.bild = bild; entwurf.breite = 0; /* 0: das Bild ist genau der Rahmen um den Kreis */ entwurf.dreh = 0; $('#f-fehler').textContent = ''; maleEntwurf();
  } catch { $('#f-fehler').textContent = KEIN_BILD; $('#f-fehler').scrollIntoView({ block: 'center' }); }
}

/* ---------- Sets anlegen und bearbeiten ---------- */
const SETSPEICHER = 'kochkarten.sets.v1', COVER_MAX = 900;
function ladeSets() { try { sets = JSON.parse(ablage.lies(SETSPEICHER) || '[]').map(pruefeSet).filter(Boolean); } catch { sets = []; } }
function speichereSets() { try { ablage.schreibe(SETSPEICHER, JSON.stringify(sets)); return true; } catch { return false; } }
let setEntwurf = null, setSchritt = 1; // setSchritt: 1 = Basisdaten, 2 = Karten
const leeresSet = () => ({ name: '', text: '', rubrik: offeneRubrik(), bild: '', titel: false, grund: SET_GRUND, schrift: SET_SCHRIFT, karten: [] });
function oeffneSet(e) {
  setEntwurf = e; $('#se-fehler').textContent = '';
  $('#se-rubrik').innerHTML = alleRubriken().map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('');
  $('#se-rubrik').value = setRubrik(e);
  for (const f of ['name', 'text', 'grund', 'schrift']) $('#se-' + f).value = setEntwurf[f];
  $('#se-aufdruck').checked = setEntwurf.titel; $('#se-suche').value = '';
}
function zeigeSetSchritt(n) {
  setSchritt = n;
  for (const s of [1, 2]) $('#se-schritt-' + s).hidden = s !== n;
  $('#se-abbruch').hidden = n > 1; $('#se-zurueck').hidden = n === 1;
  $('#se-direkt').hidden = n > 1 || !setEntwurf.id; // bestehende Sets lassen sich in jedem Schritt speichern
  $('#se-weiter').textContent = n === 1 ? 'Weiter zu den Karten' : 'Set speichern';
  maleSetEntwurf();
}
function kontrast(a, b) { // nach WCAG, ab 4,5 ist Text gut lesbar
  const hell = f => [1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16) / 255).map(w => w <= .04045 ? w / 12.92 : ((w + .055) / 1.055) ** 2.4).reduce((s, w, i) => s + w * [.2126, .7152, .0722][i], 0);
  const [x, y] = [hell(a), hell(b)].sort((m, n) => n - m); return (x + .05) / (y + .05);
}
function maleSetEntwurf() {
  const s = setEntwurf, q = $('#se-suche').value.trim().toLowerCase(), l = alle().filter(k => !q || ganzerName(k).toLowerCase().includes(q)), n = setKarten(s).length;
  $('#se-vorschau').innerHTML = `<div class="karte">${schachtel(s)}</div>`;
  $('#se-karten').innerHTML = l.length ? l.map(k => `<button type="button" class="chip" id="sek-${esc(k.id)}" data-sekarte="${esc(k.id)}" ${farbe(k.cat)} aria-pressed="${s.karten.includes(k.id)}">${zeichen([k])}${esc(k.name)}</button>`).join('') : '<p>Keine passende Karte.</p>';
  $('#se-anzahl').textContent = n ? `(${n})` : '';
  $('#se-bildweg').hidden = $('#se-aufdruckfeld').hidden = !s.bild; $('#se-bildwahl').textContent = s.bild ? 'Anderes Bild wählen' : 'Bild wählen';
  $('#se-kontrast').textContent = kontrast(s.grund, s.schrift) < 4.5 ? 'Diese Farben sind sich zu ähnlich, der Text ist schwer zu lesen.' : '';
  merkeEntwurf();
}
function pruefeSetName() {
  const name = setEntwurf.name.trim(), fehler = !name ? 'Gib dem Set einen Namen.' : sets.some(s => s.id !== setEntwurf.id && gleich(s.name, name)) ? 'Ein Set mit diesem Namen gibt es schon.' : '';
  $('#se-fehler').textContent = fehler; if (fehler) { if (setSchritt !== 1) geheZu(1); $('#se-name').focus(); }
  return !fehler;
}
function sichereSet() {
  if (!pruefeSetName()) return;
  const s = pruefeSet(setEntwurf), alt = sets, i = sets.findIndex(x => x.id === s.id);
  sets = i < 0 ? [...sets, s] : sets.with(i, s);
  vergissEntwurf();
  if (!speichereSets()) { sets = alt; schreibeEntwurf(); geheZu(1); $('#se-fehler').textContent = 'Der Speicher im Browser ist voll. Entferne das Cover oder lösche eine Karte mit Bild.'; $('#se-fehler').scrollIntoView({ block: 'center' }); return; }
  rubrik = setRubrik(s); // damit man es auf der Startseite gleich sieht
  maleSets(); maleVerwaltung(); beende(link(s)); melde('Set gespeichert');
}
function loescheSet(id) {
  const alt = sets, s = findeSet(id); sets = sets.filter(x => x.id !== id); speichereSets(); location.hash = '#sets'; maleSets(); maleVerwaltung();
  melde(`${s.name} gelöscht`, 'Rückgängig', () => { sets = alt; speichereSets(); maleSets(); maleVerwaltung(); });
}
$('#seform').addEventListener('submit', e => { e.preventDefault(); if (setSchritt === 2) sichereSet(); else geheZu(2); });
$('#se-suche').addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); }); // sucht nur, speichert nicht
$('#seform').addEventListener('input', e => {
  const f = e.target.id.slice(3); if (!setEntwurf) return;
  if (['name', 'text', 'rubrik', 'grund', 'schrift'].includes(f)) setEntwurf[f] = e.target.value;
  else if (f === 'aufdruck') setEntwurf.titel = e.target.checked;
  else if (f !== 'suche') return;
  $('#se-fehler').textContent = ''; maleSetEntwurf();
});
$('#seform').addEventListener('click', e => {
  const b = e.target.closest('button'), id = b?.dataset.sekarte; if (!b) return;
  if (id) { const s = setEntwurf; s.karten = s.karten.includes(id) ? s.karten.filter(x => x !== id) : [...s.karten, id]; maleSetEntwurf(); $('#sek-' + CSS.escape(id)).focus({ preventScroll: true }); }
  else if (b.id === 'se-direkt') sichereSet();
  else if (b.id === 'se-bildwahl') $('#se-bild').click();
  else if (b.id === 'se-bildweg') { setEntwurf.bild = ''; maleSetEntwurf(); $('#se-bildwahl').focus(); }
});
$('#se-bild').addEventListener('change', async e => {
  const datei = e.target.files[0], s = setEntwurf; e.target.value = ''; if (!datei) return;
  try { const bild = await leseBild(datei, COVER_MAX); if (!setEntwurf || setEntwurf !== s) return; s.bild = bild; $('#se-fehler').textContent = ''; maleSetEntwurf(); }
  catch { $('#se-fehler').textContent = KEIN_BILD; $('#se-fehler').scrollIntoView({ block: 'center' }); }
});

/* ---------- Einheiten und Symbole ----------
   Ausgangspunkt sind zutaten.js und die Liste SYMBOLE. Änderungen aus den Einstellungen merkt sich der Browser.
   EINHEITEN und SYMBOLE enthalten immer den aktuellen Stand. Die Kennung bleibt beim Umbenennen gleich. */
const ESPEICHER = 'kochkarten.einheiten.v1', SSPEICHER = 'kochkarten.symbole.v1';
const einheitName = e => e === 'Stück' ? e : EINHEITEN[e]?.[0] || e;
function sichere(ort, geaendert, geloescht) { try { localStorage.setItem(ort, JSON.stringify({ geaendert, geloescht })); return true; } catch { return false; } }
function speichereEinheiten() { baueEinheiten(); return sichere(ESPEICHER, eGeaendert, eGeloescht); }
function maleSymbole() { $('#eigene-symbole').innerHTML = symbolVorlagen(); }
function speichereSymbole() { baueSymbole(); maleSymbole(); return sichere(SSPEICHER, sGeaendert, sGeloescht); }
const RSPEICHER = 'kochkarten.ernaehrung.v1';
function speichereErnaehrungen() { baueErnaehrung(); $('#ern').innerHTML = ernaehrungsWahl(); return sichere(RSPEICHER, rGeaendert, rGeloescht); }
const ersetze = (l, z) => l.some(x => x.id === z.id) ? l.map(x => x.id === z.id ? z : x) : [...l, z];
function uebernimmEinheit(id, [s, p]) { eGeaendert = ersetze(eGeaendert, { id, s, p }); eGeloescht = eGeloescht.filter(x => x !== id); return speichereEinheiten(); }
function uebernimmSymbol(z) { sGeaendert = ersetze(sGeaendert, z); sGeloescht = sGeloescht.filter(x => x !== z.id); return speichereSymbole(); }
function loescheEinheit(id) { // wie beim Löschen von Karten: gibt eine Funktion zurück, die es rückgängig macht
  const alt = [eGeaendert, eGeloescht];
  eGeaendert = eGeaendert.filter(z => z.id !== id); if (Object.hasOwn(E_START, id)) eGeloescht = [...eGeloescht, id]; speichereEinheiten();
  return () => { [eGeaendert, eGeloescht] = alt; speichereEinheiten(); };
}
function uebernimmErnaehrung(z) { rGeaendert = ersetze(rGeaendert, z); rGeloescht = rGeloescht.filter(x => x !== z.id); return speichereErnaehrungen(); }
function loescheErnaehrung(id) {
  const alt = [rGeaendert, rGeloescht];
  rGeaendert = rGeaendert.filter(z => z.id !== id); if (Object.hasOwn(R_START, id)) rGeloescht = [...rGeloescht, id]; speichereErnaehrungen();
  return () => { [rGeaendert, rGeloescht] = alt; speichereErnaehrungen(); };
}
const TSPEICHER = 'kochkarten.rubriken.v1';
function speichereRubriken() { baueRubriken(); return sichere(TSPEICHER, tGeaendert, tGeloescht); }
function uebernimmRubrik(z) { tGeaendert = ersetze(tGeaendert, z); tGeloescht = tGeloescht.filter(x => x !== z.id); return speichereRubriken(); }
function loescheRubrik(id) {
  const alt = [tGeaendert, tGeloescht];
  tGeaendert = tGeaendert.filter(z => z.id !== id); if (Object.hasOwn(T_START, id)) tGeloescht = [...tGeloescht, id]; speichereRubriken();
  return () => { [tGeaendert, tGeloescht] = alt; speichereRubriken(); };
}
function loescheSymbol(id) {
  const alt = [sGeaendert, sGeloescht];
  sGeaendert = sGeaendert.filter(z => z.id !== id); if (Object.hasOwn(S_START, id)) sGeloescht = [...sGeloescht, id]; speichereSymbole();
  return () => { [sGeaendert, sGeloescht] = alt; speichereSymbole(); };
}
try { [eGeaendert, eGeloescht] = leseEinheiten(JSON.parse(localStorage.getItem(ESPEICHER))); } catch { }
try { [sGeaendert, sGeloescht] = leseSymbole(JSON.parse(localStorage.getItem(SSPEICHER))); } catch { }
try { [rGeaendert, rGeloescht] = leseErnaehrung(JSON.parse(localStorage.getItem(RSPEICHER))); } catch { }
try { [tGeaendert, tGeloescht] = leseRubriken(JSON.parse(localStorage.getItem(TSPEICHER))); } catch { }
baueEinheiten(); baueSymbole(); maleSymbole(); baueErnaehrung(); baueRubriken();

/* ---------- Zutaten: Katalog, Liste im Editor, Auswahlfenster ---------- */
const ZSPEICHER = 'kochkarten.zutaten.v2';
try { [zGeaendert, zGeloescht] = leseZutaten(JSON.parse(localStorage.getItem(ZSPEICHER) || localStorage.getItem('kochkarten.zutaten.v1'))); } catch { }
function speichereZutaten() { ordneEin(); try { localStorage.setItem(ZSPEICHER, JSON.stringify({ geaendert: zGeaendert, geloescht: zGeloescht })); } catch { speicherOk = false; } }
function uebernimmZutat(z) {
  const i = zGeaendert.findIndex(x => x.id === z.id);
  if (i < 0) zGeaendert.push(z); else zGeaendert[i] = z;
  zGeloescht = zGeloescht.filter(id => id !== z.id); speichereZutaten();
}
function loescheZutat(id) { // gibt eine Funktion zurück, die das Löschen rückgängig macht
  const z = zGeaendert.find(x => x.id === id);
  zGeaendert = zGeaendert.filter(x => x.id !== id); if (imKatalog(id)) zGeloescht.push(id); speichereZutaten();
  return () => { zGeloescht = zGeloescht.filter(x => x !== id); if (z) zGeaendert.push(z); speichereZutaten(); };
}
/* Anzahl: 0,5 und 1/2 werden zu ½, alles außer Zahlen fällt weg */
const BRUCH = { '25': '¼', '5': '½', '50': '½', '75': '¾', '1/4': '¼', '1/2': '½', '3/4': '¾', '1/3': '⅓', '2/3': '⅔' };
function saubereAnzahl(t) {
  t = String(t).replace(/[^\d.,\/¼½¾⅓⅔\s–-]/g, '').trim().replace(/\s*[-–]\s*/g, '–');
  t = t.replace(/(\d+)?\s*(?<!\d)([123]\/[234])$/, (a, ganz, b) => (ganz || '') + (BRUCH[b] || b)).replace(/\s+/g, '');
  t = t.replace(/^(\d*)[.,](25|50?|75)$/, (_, ganz, b) => (+ganz ? +ganz : '') + BRUCH[b]).replace('.', ',');
  return /^[\d¼½¾⅓⅔]/.test(t) && !/^0+$/.test(t) ? t.slice(0, 9) : '';
}
function alsZutaten(l) { // Liste wieder in die Rubriken der Karte schreiben
  const ing = {};
  for (const g in GRUPPEN) { const t = l.filter(z => z.g === g); if (t.length) ing[g] = t.map(alsText).join('\n'); }
  return ing;
}
const schreibeListe = () => { entwurf.ing = alsZutaten(liste); };
function einheitenWahl(u, aktiv) {
  const o = e => `<option value="${esc(e)}"${e === aktiv ? ' selected' : ''}>${esc(einheitName(e))}</option>`, passend = [...new Set([...u, aktiv])].filter(Boolean);
  return `<optgroup label="Passend">${passend.map(o).join('')}</optgroup><optgroup label="Weitere">${Object.keys(EINHEITEN).filter(e => !passend.includes(e)).map(o).join('')}</optgroup>`;
}
function maleListe() {
  $('#f-zutaten').innerHTML = liste.length ? Object.entries(GRUPPEN).map(([g, name]) => {
    const l = liste.map((z, i) => [z, i]).filter(([z]) => z.g === g);
    return l.length ? `<div><h3>${esc(name)}</h3>${l.map(([z, i]) => `<div class="zzeile"><input id="zm-${i}" value="${esc(z.m)}" inputmode="decimal" autocomplete="off" aria-label="Anzahl ${esc(z.p)}"><select id="ze-${i}" aria-label="Einheit ${esc(z.p)}">${einheitenWahl(z.u, z.e)}</select><span>${esc(z.p)}</span><button class="zu" type="button" data-zweg="${i}" aria-label="${esc(z.p)} entfernen">${KREUZ}</button></div>`).join('')}</div>` : '';
  }).join('') : '<p>Noch keine Zutaten auf der Karte.</p>';
}
/* Schritt 1 im Auswahlfenster: Zutat wählen */
let zFilter = ''; // gewählte Rubrik, leer = alle
function oeffneWahl() { zFilter = ''; $('#zutatwahl').showModal(); zeigeWahl(); }
function zeigeWahl(meldung = '') {
  gewaehlt = null;
  $('#z-titel').textContent = 'Zutat wählen';
  $('#z-inhalt').innerHTML = `<div class="zsuche"><label for="z-suche"><span class="vh">Zutat suchen</span><input id="z-suche" type="search" placeholder="Zutat suchen" autocomplete="off"></label><div class="zfilter" id="z-filter" role="group" aria-label="Rubrik"></div></div><div id="z-treffer"></div>`;
  $('#z-fuss').innerHTML = `<p class="klein" role="status">${esc(meldung)}</p><button class="btn dunkel" type="button" data-zu>Fertig</button>`;
  $('#z-filter').innerHTML = [['', 'Alle'], ...Object.entries(GRUPPEN)].map(([g, name]) => `<button type="button" data-zfilter="${g}">${esc(name)}</button>`).join('');
  maleTreffer(); $('#z-filter [aria-pressed="true"]').scrollIntoView({ block: 'nearest', inline: 'center' }); $('#z-inhalt').scrollTop = 0; $('#z-suche').focus({ preventScroll: true });
}
function treffer() {
  const q = $('#z-suche').value.trim().toLowerCase(), vorn = z => +(z.p.toLowerCase().startsWith(q) || z.s.toLowerCase().startsWith(q));
  return alleZutaten().filter(z => (!zFilter || z.g === zFilter) && (!q || z.s.toLowerCase().includes(q) || z.p.toLowerCase().includes(q))).sort((a, b) => vorn(b) - vorn(a) || a.p.localeCompare(b.p, 'de'));
}
function maleTreffer() {
  const q = $('#z-suche').value.trim(), l = treffer();
  const chip = z => { const drauf = liste.some(x => gleich(x.p, z.p)); return `<button type="button" class="chip${drauf ? ' drauf' : ''}" data-zutat="${esc(z.p)}"${drauf ? ' aria-label="' + esc(z.p) + ', schon auf der Karte"' : ''}>${esc(z.p)}</button>`; };
  const neuKnopf = q && !findeZutat(q) ? `<div class="zneu"><button type="button" class="btn dunkel" id="z-neu">„${esc(q)}“ neu anlegen</button></div>` : '';
  $('#z-treffer').innerHTML = `<section class="chips">${l.map(chip).join('')}</section>` + neuKnopf;
  for (const b of $('#z-filter').children) b.setAttribute('aria-pressed', b.dataset.zfilter === zFilter);
}
/* Auswahl, ob eine Zutat vegan ist. Bei neuen Zutaten passt sich der Vorschlag an Name und Gruppe an, bis man selbst wählt. */
const herkunftFeld = (id, a) => `<label for="${id}">Vegan oder nicht?<select id="${id}" required><option value="">Bitte wählen</option>${Object.entries(HERKUNFT).map(([h, n]) => `<option value="${h}"${h === a ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
$('#zform').addEventListener('change', e => { if (e.target.id === 'z-herkunft') gewaehlt.a = 1; else if (e.target.id === 'z-gruppe' && !gewaehlt.a) $('#z-herkunft').value = rateHerkunft(gewaehlt.p, e.target.value); });
/* Schritt 2: Einheit steht schon da, nur noch die Anzahl eingeben */
function waehle(z, neu) {
  const i = liste.findIndex(x => gleich(x.p, z.p)), da = liste[i];
  gewaehlt = { ...z, i, neu };
  $('#z-titel').textContent = neu ? 'Neue Zutat' : da ? 'Anzahl ändern' : 'Wie viel?';
  $('#z-inhalt').innerHTML = `<div class="zmenge"><p class="name-gross">${esc(z.p)}</p>
${neu ? `<label for="z-gruppe">Gruppe<select id="z-gruppe">${Object.entries(GRUPPEN).map(([g, n]) => `<option value="${g}"${g === z.g ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${herkunftFeld('z-herkunft', rateHerkunft(z.p, z.g))}` : ''}
<div class="paar"><label for="z-anzahl">Anzahl<input id="z-anzahl" inputmode="decimal" autocomplete="off" placeholder="z. B. 2" value="${esc(da ? da.m : '')}"></label><label for="z-einheit">Einheit<select id="z-einheit">${neu ? optionen(Object.fromEntries(Object.keys(EINHEITEN).map(e => [e, einheitName(e)]))) : einheitenWahl(z.u, da ? da.e : z.u[0])}</select></label></div>
<p class="klein">Ohne Anzahl steht nur der Name auf der Karte.</p></div>`;
  $('#z-fuss').innerHTML = `<p></p><button class="btn hell" type="button" id="z-zurueck">Zurück</button><button class="btn dunkel" type="submit">${da ? 'Übernehmen' : 'Hinzufügen'}</button>`;
  $('#z-inhalt').scrollTop = 0; $('#z-anzahl').focus(); $('#z-anzahl').select();
}
function neueZutat() {
  const n = $('#z-suche').value.trim().replace(/^[\d\s.,]+/, '').slice(0, 40); if (!n) return;
  if (findeZutat(n)) return waehle(findeZutat(n));
  waehle({ g: zFilter || Object.keys(sortiereZutaten(n))[0], s: n, p: n, u: ['Stück'] }, true);
}
$('#zform').addEventListener('submit', e => {
  e.preventDefault();
  if (!gewaehlt) { const q = $('#z-suche').value.trim(), l = treffer(); if (q) { const z = findeZutat(q) || l[0]; z ? waehle(z) : neueZutat(); } return; }
  const { i, neu, id, a, ...z } = gewaehlt;
  z.m = saubereAnzahl($('#z-anzahl').value); z.e = $('#z-einheit').value;
  if (!z.m && $('#z-anzahl').value.trim()) { $('#z-anzahl').value = ''; $('#z-anzahl').placeholder = 'Bitte eine Zahl'; return; }
  if (neu) { z.g = $('#z-gruppe').value; z.u = [z.e]; uebernimmZutat({ id: neueId(), g: z.g, s: z.s, p: z.p, u: z.u, a: $('#z-herkunft').value }); }
  if (i < 0) liste.push(z); else liste[i] = { ...liste[i], m: z.m, e: z.e };
  schreibeListe(); maleListe(); maleEntwurf(); zeigeWahl(`${alsText(z)} ${i < 0 ? 'hinzugefügt' : 'übernommen'}`);
});
$('#zform').addEventListener('input', e => { if (e.target.id === 'z-suche') { zFilter = ''; maleTreffer(); } }); // Suche geht immer über alle Rubriken
$('#zform').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('zfilter' in b.dataset) { zFilter = b.dataset.zfilter; maleTreffer(); $('#z-inhalt').scrollTop = 0; b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  else if (b.dataset.zutat) waehle(findeZutat(b.dataset.zutat));
  else if (b.id === 'z-neu') neueZutat();
  else if (b.id === 'z-zurueck') zeigeWahl();
});
$('#f-zutaten').addEventListener('click', e => {
  const b = e.target.closest('[data-zweg]'); if (!b) return;
  liste.splice(+b.dataset.zweg, 1); schreibeListe(); maleListe(); maleEntwurf(); $('#f-zutat').focus();
});
$('#f-zutaten').addEventListener('change', e => { const m = e.target.id.match(/^zm-(\d+)$/); if (m) e.target.value = liste[m[1]].m; });
$('#f-zutaten').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } });

/* ---------- Schritte: Liste im Editor, Fenster für Text oder andere Karten ---------- */
/* Infotexte stehen in derselben Liste, immer nach den Schritten. INFO am Anfang der Zeile kennzeichnet sie, gespeichert werden sie getrennt. */
const INFO = '\u2139', istInfo = z => z.startsWith(INFO);
const INFOZEICHEN = '<svg class="mk" viewBox="0 0 10 10" style="--b:10;--h:10" aria-hidden="true"><circle cx="5" cy="5" r="4.4" fill="none" stroke="currentColor"/><path d="M5 4.6v2.7M5 2.8v.1" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>';
let schritte = [], sSchritt = null, sRest = '', sRestArt = 'text'; // sSchritt: { i, art, text, karten }; sRest: nicht gespeicherter Text
const ohneKlammern = t => t.replace(/[\[\]\u2139]/g, '');
const linkZiele = z => [...z.matchAll(/\[([^\]]+)\]/g)].map(m => nachName(m[1])).filter((v, i, l) => v && v.id !== entwurf?.id && l.indexOf(v) === i);
const kartenSatz = l => l.length ? (l.length > 1 ? l.slice(0, -1).map(k => k.name).join(', ') + ' und ' : '') + l.at(-1).name + ' zubereiten.' : '';
function schreibeSchritte() {
  const infos = schritte.filter(istInfo), nur = schritte.filter(z => !istInfo(z)); schritte = [...nur, ...infos];
  entwurf.steps = nur.join('\n'); entwurf.info = infos.map(ohneKlammern).join('\n');
  maleSchritte(); maleEntwurf();
}
function maleSchritte() {
  const erste = schritte.findIndex(istInfo), wort = i => istInfo(schritte[i]) ? `Info ${i - erste + 1}` : `Schritt ${i + 1}`, passt = (i, j) => j in schritte && istInfo(schritte[i]) === istInfo(schritte[j]);
  $('#f-schritte').innerHTML = schritte.length ? schritte.map((z, i) => `<li ${farbe(entwurf.cat)}>${istInfo(z) ? INFOZEICHEN : zeichen(linkZiele(z))}<button type="button" class="s-text" data-sbearbeiten="${i}" aria-label="${wort(i)} bearbeiten: ${esc(ohneKlammern(z))}"><span>${esc(z.replace(INFO, '')).replace(/\[([^\]]+)\]/g, '<b>$1</b>')}</span></button><span class="s-knoepfe"><button type="button" class="zu" id="s-hoch-${i}" data-shoch="${i}" aria-label="${wort(i)} nach oben"${passt(i, i - 1) ? '' : ' disabled'}>↑</button><button type="button" class="zu" id="s-runter-${i}" data-srunter="${i}" aria-label="${wort(i)} nach unten"${passt(i, i + 1) ? '' : ' disabled'}>↓</button><button type="button" class="zu" data-sweg="${i}" aria-label="${wort(i)} entfernen">${KREUZ}</button></span></li>`).join('') : '<li class="s-leer">Noch keine Schritte auf der Karte.</li>';
}
function tausche(i, um) {
  const j = i + um; [schritte[i], schritte[j]] = [schritte[j], schritte[i]]; schreibeSchritte();
  const b = $(`#s-${um < 0 ? 'hoch' : 'runter'}-${j}`); (b.disabled ? $(`#s-${um < 0 ? 'runter' : 'hoch'}-${j}`) : b).focus();
}
function oeffneSchritt(i = -1, meldung = '') {
  const z = i < 0 ? '' : schritte[i], karten = linkZiele(z);
  sSchritt = { i, art: i < 0 ? sRest ? sRestArt : 'text' : istInfo(z) ? 'info' : karten.length ? 'karten' : 'text', text: i < 0 ? sRest : ohneKlammern(z), karten, auto: false };
  $('#s-titel').textContent = i < 0 ? 'Schritt hinzufügen' : istInfo(z) ? 'Info bearbeiten' : 'Schritt bearbeiten';
  $('#s-meldung').textContent = meldung; $('#s-suche').value = '';
  $('#s-weiter').hidden = i >= 0; $('#s-fertig').textContent = i < 0 ? 'Hinzufügen' : 'Übernehmen';
  if (!$('#schrittwahl').open) $('#schrittwahl').showModal();
  maleSchrittwahl(); $('#s-inhalt').scrollTop = 0; $('#s-text').focus();
}
function maleSchrittwahl() {
  const mitKarten = sSchritt.art === 'karten', info = sSchritt.art === 'info';
  for (const a of ['text', 'karten', 'info']) $('#s-art-' + a).setAttribute('aria-pressed', sSchritt.art === a);
  $('#s-karten').hidden = !mitKarten;
  $('#s-label').textContent = mitKarten ? 'Text auf der Karte' : info ? 'Was ist gut zu wissen?' : 'Was ist zu tun?';
  $('#s-hilfe').textContent = mitKarten ? 'Du kannst den Text anpassen, zum Beispiel „Währenddessen die Béchamel Sauce zubereiten.“' : info ? 'Steht unter den Schritten, zum Beispiel wie lange sich das Gericht hält.' : sSchritt.i < 0 ? 'Jede neue Zeile wird ein eigener Schritt.' : '';
  if ($('#s-text').value !== sSchritt.text) $('#s-text').value = sSchritt.text;
  const q = $('#s-suche').value.trim().toLowerCase(), l = alle().filter(k => k.id !== entwurf.id && (!q || (k.name + ' ' + k.sub).toLowerCase().includes(q)));
  $('#s-treffer').innerHTML = l.length ? l.map(k => `<button type="button" class="chip" id="sk-${esc(k.id)}" data-skarte="${esc(k.id)}" ${farbe(k.cat)} aria-pressed="${sSchritt.karten.includes(k)}">${zeichen([k])}${esc(k.name)}</button>`).join('') : '<p>Keine passende Karte.</p>';
}
function waehleKarte(id) {
  const k = finde(id), s = sSchritt, war = kartenSatz(s.karten), auto = !s.text.trim() || s.text === war, drin = s.karten.includes(k);
  s.karten = drin ? s.karten.filter(x => x !== k) : [...s.karten, k];
  if (auto) s.text = kartenSatz(s.karten);
  else if (!drin && !nameImText(k.name).test(s.text)) s.text = s.text.trimEnd() + ' ' + kartenSatz([k]);
  $('#s-meldung').textContent = ''; maleSchrittwahl(); $('#sk-' + CSS.escape(id)).focus();
}
const nameImText = n => new RegExp('(?<![\\p{L}\\d])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\d])', 'iu');
function verknuepfe(text, karten) { // Kartennamen im Text zu Verweisen machen, längste zuerst
  let t = text; const marke = [];
  for (const k of [...karten].sort((a, b) => b.name.length - a.name.length)) {
    if (nameImText(k.name).test(t)) t = t.replace(nameImText(k.name), () => `\u0001${marke.push(k.name) - 1}\u0002`);
    else t = (t + ` \u0001${marke.push(k.name) - 1}\u0002 zubereiten.`).trim();
  }
  return t.replace(/\u0001(\d+)\u0002/g, (_, n) => `[${marke[n]}]`);
}
function nimmSchritt(noch) {
  const s = sSchritt, mitKarten = s.art === 'karten', info = s.art === 'info', l = zeilen(ohneKlammern(s.text));
  if (mitKarten && !s.karten.length) { $('#s-meldung').textContent = 'Wähle mindestens eine Karte aus.'; return; }
  if (!mitKarten && !l.length) { $('#s-meldung').textContent = info ? 'Schreib einen Infotext.' : 'Schreib, was in diesem Schritt zu tun ist.'; $('#s-text').focus(); return; }
  const neu = mitKarten ? [verknuepfe(l.join(' '), s.karten)] : info ? l.map(z => INFO + z) : l;
  if (s.i < 0) schritte.push(...neu); else schritte.splice(s.i, 1, ...neu);
  sRest = ''; sSchritt = null; schreibeSchritte();
  if (noch) oeffneSchritt(-1, info ? 'Info hinzugefügt' : neu.length > 1 ? `${neu.length} Schritte hinzugefügt` : 'Schritt hinzugefügt'); else $('#schrittwahl').close();
}
$('#sform').addEventListener('submit', e => { e.preventDefault(); if (e.submitter?.id !== 's-weiter' && document.activeElement?.id === 's-suche') return; nimmSchritt(e.submitter?.id === 's-weiter'); });
$('#sform').addEventListener('input', e => {
  if (e.target.id === 's-text') { sSchritt.text = e.target.value; $('#s-meldung').textContent = ''; }
  else if (e.target.id === 's-suche') maleSchrittwahl();
});
$('#sform').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.sart) { sSchritt.art = b.dataset.sart; $('#s-meldung').textContent = ''; maleSchrittwahl(); }
  else if (b.dataset.skarte) waehleKarte(b.dataset.skarte);
});
$('#schrittwahl').addEventListener('close', () => { if (sSchritt && sSchritt.i < 0) { sRest = sSchritt.art === 'karten' ? '' : sSchritt.text; sRestArt = sSchritt.art; } sSchritt = null; });
$('#f-schritte').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.sbearbeiten) oeffneSchritt(+d.sbearbeiten);
  else if (d.shoch) tausche(+d.shoch, -1);
  else if (d.srunter) tausche(+d.srunter, 1);
  else if (d.sweg) { schritte.splice(+d.sweg, 1); schreibeSchritte(); $('#f-schritt').focus(); }
});

/* ---------- Seite „Einstellungen“: Zutaten, Einheiten, Symbole, Ernährungsweisen und Rubriken ----------
   Adressen: #einstellungen/<Bereich>, #einstellungen/<Bereich>/neu und #einstellungen/<Bereich>/<Kennung>.
   So funktionieren Zurück-Taste, Neuladen und Lesezeichen. */
let kBereich = 'zutaten', kOffen = null, kFilter = '', kSuche = '', kRoll = 0, startRoll = 0;
const schmal = matchMedia('(max-width: 700px)'); // auf dem Handy Liste und Eintrag nacheinander, sonst nebeneinander
const BEREICHE = {
  zutaten: { name: 'Zutaten', text: 'Diese Zutaten kannst du beim Anlegen einer Karte auswählen.', neu: 'Neue Zutat', leer: ['Keine Zutat geöffnet', 'Wähle links eine Zutat aus, um sie zu ändern.'], eintraege: () => alleZutaten(), liste: zutatenZeilen, bearbeite: bearbeiteZutat, speichere: speichereZutat },
  einheiten: { name: 'Einheiten', text: 'Damit gibst du bei jeder Zutat die Menge an.', neu: 'Neue Einheit', leer: ['Keine Einheit geöffnet', 'Wähle links eine Einheit aus, um sie zu ändern.'], eintraege: () => alleEinheiten(), liste: einheitenZeilen, bearbeite: bearbeiteEinheit, speichere: speichereEinheit },
  symbole: { name: 'Symbole', text: 'Ein Symbol zeigt oben auf der Karte, was drinsteckt. Welches es ist, ergibt sich aus den Zutaten. Hier änderst du Namen und Bilder.', neu: '', leer: ['Kein Symbol geöffnet', 'Wähle links ein Symbol aus, um es zu ändern.'], eintraege: () => alleSymbole(), liste: symbolZeilen, bearbeite: bearbeiteSymbol, speichere: speichereSymbol },
  ernaehrung: { name: 'Ernährungsweisen', text: 'Auf der Startseite kann man danach filtern. Die automatischen ergeben sich aus den Zutaten, eigene wählst du auf jeder Karte aus.', neu: 'Neue Ernährungsweise', leer: ['Keine Ernährungsweise geöffnet', 'Wähle links eine aus, um sie zu ändern.'], eintraege: () => alleErnaehrungen(), liste: ernaehrungsZeilen, bearbeite: bearbeiteErnaehrung, speichere: speichereErnaehrung },
  rubriken: { name: 'Rubriken', text: 'Damit ordnest du deine Sets. Auf der Startseite werden daraus Tabs.', neu: 'Neue Rubrik', leer: ['Keine Rubrik geöffnet', 'Wähle links eine Rubrik aus, um sie zu ändern.'], eintraege: () => alleRubriken(), liste: rubrikZeilen, bearbeite: bearbeiteRubrik, speichere: speichereRubrik }
};
const adresse = (id, bereich = kBereich) => `#einstellungen/${bereich}` + (id ? '/' + encodeURIComponent(id) : '');
/* ---------- Anlegen und bearbeiten: eigene Seiten in mehreren Schritten ----------
   Adresse: #bearbeiten/karte/<Kennung oder neu>/<Schritt>, für Sets genauso. So führt die Zurück-Taste zum vorigen Schritt.
   Was noch nicht gespeichert ist, merkt sich der Browser als Entwurf, auch wenn man die Seite neu lädt oder verlässt. */
const ABLAUF = {
  karte: { seite: '#editor', stepper: '#f-stepper', wort: 'Karte', schritte: [['basisdaten', 'Basisdaten', '#f-name'], ['zutaten', 'Zutaten', '#f-zutat'], ['schritte', 'Schritte', '#f-schritt']],
    finde, frisch: id => karteFrisch(finde(id) || leereKarte(art)), oeffne: oeffneKarte, zeige: zeigeSeite, stand: () => entwurf, leere: () => { entwurf = null; }, pruefeName, standard: '#sammlung' },
  set: { seite: '#seteditor', stepper: '#se-stepper', wort: 'Set', schritte: [['basisdaten', 'Basisdaten', '#se-name'], ['karten', 'Karten', '#se-suche']],
    finde: findeSet, frisch: id => structuredClone(findeSet(id) || leeresSet()), oeffne: oeffneSet, zeige: zeigeSetSchritt, stand: () => setEntwurf, leere: () => { setEntwurf = null; }, pruefeName: pruefeSetName, standard: '#sets' }
};
let ablauf = null, fokusFeld = ''; // ablauf: { was, id, schritt, original, verlauf }
const ablaufAdresse = (n, was = ablauf.was, id = ablauf.id) => `#bearbeiten/${was}/${id}/${ABLAUF[was].schritte[n - 1][0]}`;
function starteAblauf(was, id = 'neu', feld = '') { fokusFeld = feld; location.hash = ablaufAdresse(1, was, id); }
function geheZu(n) { // Schritt 1 verlässt man nur mit gültigem Namen
  if (n === ablauf.schritt || ablauf.schritt === 1 && !ABLAUF[ablauf.was].pruefeName()) return;
  if (n < ablauf.schritt && history.state?.von === n) history.back(); else location.hash = ablaufAdresse(n);
}
function zeigeAblauf(was, id, name, vorherige) {
  const a = ABLAUF[was]; let n = Math.max(1, a.schritte.findIndex(s => s[0] === name) + 1);
  if (!ablauf) {
    const frisch = a.frisch(id), gemerkterEntwurf = leseEntwuerfe()[`${was}:${id}`];
    ablauf = { was, id, original: JSON.stringify(frisch), schritt: 0, verlauf: null }; a.oeffne(gemerkterEntwurf ? { ...frisch, ...gemerkterEntwurf } : frisch);
    if (gemerkterEntwurf) melde('Dein Entwurf ist wieder da', 'Verwerfen', () => { if (ablauf?.was !== was || ablauf.id !== id) return; vergissEntwurf(); a.oeffne(a.frisch(id)); a.zeige(ablauf.schritt); });
  }
  if (n > 1 && id === 'neu' && !a.stand().name.trim()) return location.replace(ablaufAdresse(1));
  /* Jeder Eintrag im Verlauf weiß, der wievielte Schritt er ist (nr) und ob davor noch eine Seite der Website kommt (davor) */
  if (!history.state?.nr) history.replaceState({ nr: (ablauf.verlauf?.nr || 0) + 1, davor: ablauf.verlauf ? ablauf.verlauf.davor : !!vorherige, von: ablauf.schritt }, '');
  ablauf.verlauf = history.state; ablauf.schritt = n;
  const titel = `${a.wort} ${id === 'neu' ? 'anlegen' : 'bearbeiten'}`; $('#ein-text').textContent = titel; document.title = `${titel} – Kochkarten`;
  $(a.stepper).innerHTML = a.schritte.map(([, text], i) => `<li${i + 1 < n ? ' class="fertig"' : ''}><button type="button" data-schritt="${i + 1}"${i + 1 === n ? ' aria-current="step"' : ''}><span class="nr">${i + 1 < n ? HAKEN : i + 1}</span>${text}</button></li>`).join('');
  a.zeige(n); scrollTo({ top: 0, behavior: 'instant' });
  $(fokusFeld ? '#' + fokusFeld : schmal.matches ? `${a.stepper} [aria-current]` : a.schritte[n - 1][2]).focus({ preventScroll: !fokusFeld }); fokusFeld = '';
}
const HAKEN = '<svg viewBox="0 0 24 24" role="img" aria-label="erledigt"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const istGeaendert = () => JSON.stringify(ABLAUF[ablauf.was].stand()) !== ablauf.original;
/* Verlässt den Ablauf über den Verlauf, damit die Zurück-Taste danach nicht wieder in den Schritten landet */
let danach = null; // { ziel, ersetzen }
function beende(ziel) {
  const a = ABLAUF[ablauf.was], { nr, davor } = ablauf.verlauf; a.leere(); ablauf = null;
  if (davor) { danach = { ziel }; history.go(-nr); }
  else if (nr > 1) { danach = { ziel: ziel || a.standard, ersetzen: true }; history.go(1 - nr); }
  else location.replace(ziel || a.standard);
}
addEventListener('popstate', () => {
  if (!danach) return; const { ziel, ersetzen } = danach; danach = null;
  if (ersetzen) location.replace(ziel); else if (ziel && location.hash !== ziel) location.hash = ziel;
});
function brichAb() {
  if (!istGeaendert()) return verwirf();
  $('#v-text').textContent = ablauf.id === 'neu' ? `${ablauf.was === 'set' ? 'Das Set' : 'Die Karte'} wurde noch nicht gespeichert. Was du eingetragen hast, geht verloren.` : 'Deine Änderungen wurden noch nicht gespeichert und gehen verloren.';
  $('#verwerfen').showModal();
}
function verwirf() { vergissEntwurf(); beende(ablauf.id === 'neu' ? '' : link(ABLAUF[ablauf.was].finde(ablauf.id))); }
function verlasseAblauf() { // z. B. mit der Zurück-Taste: Entwurf bleibt liegen
  schreibeEntwurf(); if (istGeaendert()) melde('Entwurf gemerkt. Beim nächsten Öffnen machst du dort weiter.');
  ABLAUF[ablauf.was].leere(); ablauf = null;
}
const ENTWURFSPEICHER = 'kochkarten.entwuerfe.v1'; let entwurfUhr;
function leseEntwuerfe() {
  try { return Object.fromEntries(Object.entries(JSON.parse(ablage.lies(ENTWURFSPEICHER)) || {}).filter(([k, e]) => { const [was, id] = k.split(':'); return Object.hasOwn(ABLAUF, was) && (id === 'neu' || ABLAUF[was].finde(id)) && typeof e?.name === 'string' && (was === 'set' || Object.hasOwn(ARTEN, e.cat)); })); } catch { return {}; }
}
function sichereEntwuerfe(l) { const text = Object.keys(l).length ? JSON.stringify(l) : null; try { if (text !== ablage.lies(ENTWURFSPEICHER)) ablage.schreibe(ENTWURFSPEICHER, text); } catch { } }
function schreibeEntwurf() {
  clearTimeout(entwurfUhr); if (!ablauf) return; const l = leseEntwuerfe(), k = `${ablauf.was}:${ablauf.id}`;
  if (istGeaendert()) l[k] = ABLAUF[ablauf.was].stand(); else delete l[k];
  sichereEntwuerfe(l);
}
function merkeEntwurf() { clearTimeout(entwurfUhr); entwurfUhr = setTimeout(schreibeEntwurf, 400); }
function vergissEntwurf() { clearTimeout(entwurfUhr); const l = leseEntwuerfe(); delete l[`${ablauf.was}:${ablauf.id}`]; sichereEntwuerfe(l); }
addEventListener('pagehide', schreibeEntwurf);

let ansicht = '', davor = ''; // davor: Adresse, zu der das Kreuz in den Einstellungen zurückführt
function zeigeAnsicht() {
  const [seite, bereich, kennung, stelle] = location.hash.slice(1).split('/'), rezept = seite === 'rezept' && finde(bereich), set = seite === 'set' && findeSet(bereich), offen = rezept || set,
    schritt = seite === 'bearbeiten' && Object.hasOwn(ABLAUF, bereich) && (kennung === 'neu' || ABLAUF[bereich].finde(kennung)) ? stelle || ABLAUF[bereich].schritte[0][0] : '';
  const vorherige = ansicht, war = ansicht === 'einstellungen', ein = seite === 'einstellungen';
  for (const d of document.querySelectorAll('dialog[open]')) d.close(); // Zurück-Taste bei offenem Fenster
  if (vorherige === 'start') startRoll = scrollY;
  if (ablauf && !(schritt && ablauf.was === bereich && ablauf.id === kennung)) verlasseAblauf();
  ansicht = ein ? 'einstellungen' : schritt ? 'bearbeiten' : rezept ? 'rezept' : set ? 'set' : 'start';
  $('#seite-einstellungen').hidden = !ein; $('#ein-titel').hidden = !ein && !schritt; $('#w-zu').hidden = !schritt;
  $('#rezept').hidden = !rezept; $('#set').hidden = !set;
  for (const s of ['.hero', '#sets', '#sammlung']) $(s).hidden = ansicht !== 'start';
  for (const w in ABLAUF) $(ABLAUF[w].seite).hidden = !schritt || w !== bereich;
  $('#logo').hidden = ein || !!schritt; $('#nav-alle').hidden = $('#nav-aktionen').hidden = !offen; $('#merken').hidden = !rezept;
  $('#nav-sets').hidden = $('#nav-karten').hidden = ansicht !== 'start'; $('#einstellen').hidden = !!offen || !!schritt;
  if (offen) $('.kopf').dataset.farbe = set ? 'set' : rezept.cat; else { delete $('.kopf').dataset.farbe; if (!ein && !schritt) setzeWeg([]); }
  for (const f of ['grund', 'schrift']) for (const wo of ['.kopf', '#set']) $(wo).style.setProperty('--set-' + f, set ? set[f] : '');
  maleGrund();
  if (schritt) return zeigeAblauf(bereich, kennung, schritt, vorherige);
  $('#ein-text').textContent = 'Einstellungen';
  const knopf = $('#einstellen'), text = ein ? 'Einstellungen schließen' : 'Einstellungen';
  knopf.classList.toggle('offen', ein); knopf.href = ein ? davor || '#' : '#einstellungen'; knopf.title = text; knopf.setAttribute('aria-label', text);
  document.title = (ein ? 'Einstellungen – ' : offen ? ganzerName(offen) + ' – ' : '') + 'Kochkarten';
  if (!ein) {
    davor = location.hash; kOffen = null;
    if (rezept) return maleRezept(rezept);
    if (set) return maleSet(set);
    if (vorherige && vorherige !== 'start') { maleSammlung(); maleSets(); if (['sammlung', 'sets'].includes(seite) && !startRoll) $('#' + seite).scrollIntoView({ behavior: 'instant' }); else scrollTo({ top: startRoll, behavior: 'instant' }); }
    return;
  }
  const vorher = kBereich, hatte = !!kOffen;
  kBereich = Object.hasOwn(BEREICHE, bereich) ? bereich : 'zutaten';
  const b = BEREICHE[kBereich]; let id = kennung || ''; try { id = decodeURIComponent(id); } catch { }
  const z = b.eintraege().find(x => x.id === id && !x.fest), wechsel = vorher !== kBereich;
  if (!hatte && !wechsel) kRoll = scrollY;
  kOffen = null;
  if (id === 'neu' || z) b.bearbeite(z); else $('#kform').innerHTML = `<div class="leer"><strong>${b.leer[0]}</strong><span>${b.leer[1]}</span></div>`;
  $('#k-seite').classList.toggle('offen', !!kOffen);
  $('#k-titel').textContent = b.name; $('#k-text').textContent = b.text; $('#k-neu').textContent = b.neu; $('#k-neu').hidden = !b.neu; $('#k-neu').href = adresse('neu');
  $('#k-suchfeld').hidden = kBereich !== 'zutaten';
  maleKListe();
  if (!war || wechsel) { kRoll = 0; scrollTo({ top: 0, behavior: 'instant' }); }
  else if (schmal.matches && !!kOffen !== hatte) scrollTo({ top: kOffen ? 0 : kRoll, behavior: 'instant' });
  if (kOffen && !schmal.matches) $('#k-s').focus({ preventScroll: true });
}
function maleSet(s) {
  const e = $('#set'); e.dataset.id = s.id;
  e.innerHTML = setSeite(s, `<button class="btn hell" type="button" data-setweg="${s.id}">Löschen</button><button class="btn dunkel" type="button" data-setbearbeiten="${s.id}">Bearbeiten</button>`);
  const tiefe = weg.length; maleWeg();
  scrollTo({ top: weg.length < tiefe && rollstand[s.id] || 0, behavior: 'instant' });
  $('#s-seitentitel').focus({ preventScroll: true });
}
function maleRezept(k) {
  const r = $('#rezept'), neu = r.dataset.id !== k.id;
  r.dataset.id = k.id; r.dataset.farbe = k.cat; wahl = {}; // Personen und verknüpfte Zutaten wieder auf Anfang
  r.innerHTML = rezeptSeite(k, `<button class="btn hell" type="button" data-weg="${k.id}">Löschen</button><button class="btn hell" type="button" data-bearbeiten="${k.id}">Bearbeiten</button>`);
  if (!k.p && $('#rezept .z-kopf')) $('#rezept .z-kopf').insertAdjacentHTML('beforeend', `<button class="link klein" type="button" data-bearbeiten="${k.id}" data-feld="f-p">Personen angeben</button>`);
  const tiefe = weg.length; maleWeg(); maleHerz(); maleZeit();
  if (neu || scrollY > r.offsetHeight) scrollTo({ top: weg.length < tiefe && rollstand[k.id] || 0, behavior: 'instant' });
  $('#r-titel').focus({ preventScroll: true });
}
function maleKListe() {
  $('#k-nav').innerHTML = Object.entries(BEREICHE).map(([id, b]) => `<a href="${adresse('', id)}"${id === kBereich ? ' aria-current="page"' : ''}>${b.name}<small>${b.eintraege().length}</small></a>`).join('');
  $('#k-liste').innerHTML = BEREICHE[kBereich].liste();
}
/* Eine Zeile der Liste. Feste Einträge lassen sich nicht öffnen. */
const kZeile = (z, name, rechts) => z.fest ? `<div class="k-zeile"><span>${name}</span><small>${rechts}</small></div>` : `<a class="k-zeile" href="${esc(adresse(z.id))}"${kOffen?.id === z.id ? ' aria-current="true"' : ''}><span>${name}</span><small>${rechts}</small></a>`;
/* Rahmen für das Formular rechts. gesperrt: Grund, warum sich der Eintrag nicht löschen lässt */
function maleFormular(titel, felder, gesperrt) {
  $('#kform').innerHTML = `<a class="k-zurueck" href="${adresse()}">← Alle ${BEREICHE[kBereich].name}</a><div class="zmenge"><h3>${esc(titel || BEREICHE[kBereich].neu)}</h3><p class="fehler" id="k-fehler" role="alert"></p>
${felder}
<div class="reihe"><button class="btn dunkel" type="submit">Speichern</button>${!titel ? `<a class="btn hell" href="${adresse()}">Abbrechen</a>` : gesperrt ? '' : '<button class="btn hell" type="button" id="k-loeschen">Löschen</button>'}</div>${titel && gesperrt ? `<p class="klein">${esc(gesperrt)}</p>` : ''}</div>`;
}
const nameFelder = (s, p, bs, bp, max) => `<div class="paar"><label for="k-s">Einzahl<input id="k-s" maxlength="${max}" autocomplete="off" placeholder="z. B. ${bs}" value="${esc(s)}"></label><label for="k-p">Mehrzahl<input id="k-p" maxlength="${max}" autocomplete="off" placeholder="z. B. ${bp}" value="${esc(p === s ? '' : p)}"></label></div>`;
function kFehler(text) { $('#k-fehler').textContent = text; if (text) $('#k-fehler').scrollIntoView({ block: 'center' }); return !!text; }
function fertig(text) { location.hash = adresse(); melde(text); }
function geloeschtMelden(text, zurueck) { location.hash = adresse(); melde(text, 'Rückgängig', () => { zurueck(); zeigeAnsicht(); }); }
function belegt(l) { // Einheiten und Symbole, die auf Karten stehen, bleiben erhalten
  const n = l.slice(0, 3).map(k => `„${k.name}“`).join(', ');
  return l.length ? `Löschen geht erst, wenn keine Karte das mehr verwendet. Zurzeit: ${n}${l.length > 3 ? ` und ${l.length - 3} weitere` : ''}.` : '';
}
/* Zutaten */
function zutatenZeilen() {
  const q = kSuche.trim().toLowerCase(), l = alleZutaten().filter(z => (!kFilter || (kFilter === 'immer' ? z.v : z.g === kFilter)) && (!q || z.s.toLowerCase().includes(q) || z.p.toLowerCase().includes(q))).sort((a, b) => a.p.localeCompare(b.p, 'de'));
  $('#k-anzahl').textContent = l.length === 1 ? '1 Zutat' : `${l.length} Zutaten`;
  for (const b of $('#k-filter').children) b.setAttribute('aria-pressed', b.dataset.kfilter === kFilter);
  return l.map(z => kZeile(z, esc(z.p), (herkunft(z) ? '' : '<b>vegan?</b>') + (z.v ? '<b>immer da</b>' : '') + esc(z.u.map(einheitName).join(', ')))).join('') || '<p>Keine passende Zutat. Leg sie mit „Neue Zutat“ an.</p>';
}
function bearbeiteZutat(z) {
  kOffen = z ? { ...z, u: [...z.u] } : { id: '', s: kSuche.trim(), p: '', g: Object.hasOwn(GRUPPEN, kFilter) ? kFilter : 'gemuese', u: ['Stück'], v: kFilter === 'immer' };
  maleFormular(z?.p, `${nameFelder(kOffen.s, kOffen.p, 'Zwiebel', 'Zwiebeln', 40)}
<p class="klein">Die Mehrzahl kann leer bleiben, wenn es keine gibt, zum Beispiel bei Milch.</p>
<label for="k-g">Rubrik<select id="k-g">${Object.entries(GRUPPEN).map(([g, n]) => `<option value="${g}"${g === kOffen.g ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
${herkunftFeld('k-a', z ? herkunft(z) : rateHerkunft(kOffen.s, kOffen.g))}
<p class="klein">Danach richten sich auf jeder Karte das Symbol und die Ernährungsweise.</p>
<fieldset><legend>Passende Einheiten</legend><div class="chips" id="k-einheiten"></div></fieldset>
<label for="k-e">Vorausgewählte Einheit<select id="k-e"></select></label>
<div><label class="haken" for="k-v"><input type="checkbox" id="k-v"${kOffen.v ? ' checked' : ''}>Habe ich immer zu Hause</label><p class="klein">Die Zutat ist dann auf der Einkaufsliste nicht ausgewählt.</p></div>`);
  maleEinheiten();
}
function maleEinheiten() {
  $('#k-einheiten').innerHTML = Object.keys(EINHEITEN).map(e => `<button type="button" class="chip" id="kh-${esc(e)}" data-keinheit="${esc(e)}" aria-pressed="${kOffen.u.includes(e)}">${esc(einheitName(e))}</button>`).join('');
  $('#k-e').innerHTML = kOffen.u.map(e => `<option value="${esc(e)}">${esc(einheitName(e))}</option>`).join('');
}
const kartenMit = z => alle().filter(k => leseListe(k.ing).some(x => gleich(x.p, z.p))).length;
function speichereZutat() {
  const name = $('#k-s').value.trim(), z = pruefeZutat({ ...kOffen, id: kOffen.id || neueId(), s: name, p: $('#k-p').value, g: $('#k-g').value, v: $('#k-v').checked, a: $('#k-a').value });
  const doppelt = z && alleZutaten().find(x => x.id !== z.id && [x.s, x.p].some(n => gleich(n, z.s) || gleich(n, z.p)));
  if (kFehler(!name ? 'Gib der Zutat einen Namen.' : /^[\d¼½¾⅓⅔]/.test(name) ? 'Der Name darf nicht mit einer Zahl beginnen.' : !$('#k-a').value ? 'Wähle aus, ob die Zutat vegan ist.' : !z ? 'Wähle mindestens eine Einheit aus.' : doppelt ? `„${doppelt.p}“ gibt es schon.` : '')) return;
  const alt = alleZutaten().find(x => x.id === z.id), karten = alt ? alle().map(k => [k, leseListe(k.ing)]) : [];
  uebernimmZutat(z);
  let n = 0;
  if (alt && (alt.s !== z.s || alt.p !== z.p || alt.g !== z.g)) { // Name und Rubrik auf den Karten nachziehen
    for (const [k, l] of karten) if (l.some(x => gleich(x.p, alt.p))) {
      uebernimm({ ...k, ing: alsZutaten(l.map(x => gleich(x.p, alt.p) ? { ...x, s: z.s, p: z.p, g: z.g } : x)) }); n++;
    }
    if (n) speichere();
  }
  kSuche = $('#k-suche').value = ''; if (kFilter && !(kFilter === 'immer' && z.v)) kFilter = z.g;
  fertig(`${z.p} gespeichert` + (n ? `, ${kartenZahl(n)} angepasst` : ''));
}
/* Einheiten */
function einheitenZeilen() { return alleEinheiten().map(z => kZeile(z, esc(z.s), z.fest ? 'immer dabei' : z.p === z.s ? '' : `Mehrzahl: ${esc(z.p)}`)).join(''); }
const kartenMitEinheit = id => alle().filter(k => leseListe(k.ing).some(x => x.m && x.e === id));
function bearbeiteEinheit(z) {
  kOffen = z ? { ...z } : { id: '', s: '', p: '' };
  maleFormular(z?.s, `${nameFelder(kOffen.s, kOffen.p, 'Handvoll', 'Handvoll', 20)}
<p class="klein">Die Mehrzahl kann leer bleiben, wenn sie gleich ist, zum Beispiel bei g oder EL.</p>${z ? '' : '\n<p class="klein">Danach kannst du die Einheit bei den passenden Zutaten auswählen.</p>'}`, z && belegt(kartenMitEinheit(z.id)));
}
function speichereEinheit() {
  const s = $('#k-s').value.trim(), p = $('#k-p').value.trim() || s, id = kOffen.id || neueId(), alt = EINHEITEN[id];
  const doppelt = alleEinheiten().find(x => x.id !== id && [x.s, x.p].some(n => gleich(n, s) || gleich(n, p)));
  if (kFehler(!s ? 'Gib der Einheit einen Namen.' : /[\d¼½¾⅓⅔\[\]]/.test(s + p) ? 'Der Name darf keine Zahlen oder eckigen Klammern enthalten.' : doppelt ? `„${doppelt.s}“ gibt es schon.` : '')) return;
  const karten = alt ? kartenMitEinheit(id).map(k => [k, leseListe(k.ing)]) : [], neuerName = alt && (alt[0] !== s || alt[1] !== p);
  uebernimmEinheit(id, [s, p]);
  if (neuerName && karten.length) { for (const [k, l] of karten) uebernimm({ ...k, ing: alsZutaten(l) }); speichere(); } // auf den Karten nachziehen
  fertig(`${s} gespeichert` + (neuerName && karten.length ? `, ${kartenZahl(karten.length)} angepasst` : ''));
}
/* Symbole */
function symbolZeilen() { return alleSymbole().map(z => kZeile(z, symbolBild(z.id) + esc(z.name), '')).join(''); }
function bearbeiteSymbol(z) {
  kOffen = z ? { ...z } : { id: '', name: '', bild: '' };
  maleFormular(z?.name, `<label for="k-s">Name<input id="k-s" maxlength="30" autocomplete="off" placeholder="z. B. Scharf" value="${esc(kOffen.name)}"></label>
<div class="k-symbol"><span id="k-vorschau"></span><button class="btn hell" type="button" id="k-bildwahl"></button><input type="file" id="k-datei" accept="image/png,image/svg+xml,image/webp" hidden></div>
<p class="klein">Am besten ein einfarbiges PNG oder SVG mit durchsichtigem oder weißem Hintergrund. Das Symbol nimmt die Farbe der Karte an.</p>`, z && belegt(alle().filter(k => k.sym === z.id)));
  maleVorschau();
}
function maleVorschau() {
  $('#k-vorschau').innerHTML = kOffen.bild ? `<svg viewBox="0 0 14 14" aria-hidden="true">${symbolMaske('vorschau', kOffen.bild)}</svg>` : kOffen.id ? symbolBild(kOffen.id) : '';
  $('#k-bildwahl').textContent = kOffen.bild || kOffen.id ? 'Anderes Bild wählen' : 'Bild wählen';
}
async function nimmSymbol(datei) { // macht aus dem Bild eine Schablone: weiß, wo später die Farbe der Karte steht
  if (!datei) return;
  const url = URL.createObjectURL(datei), offen = kOffen;
  try {
    const b = new Image(); b.src = url; await b.decode();
    const G = 256, bw = b.naturalWidth || G, bh = b.naturalHeight || G, f = G / Math.max(bw, bh), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    c.width = c.height = G; x.drawImage(b, (G - bw * f) / 2, (G - bh * f) / 2, bw * f, bh * f);
    const d = x.getImageData(0, 0, G, G), p = d.data, w = Math.floor(bw * f), h = Math.floor(bh * f), x0 = Math.ceil((G - w) / 2), y0 = Math.ceil((G - h) / 2);
    const deckend = [[x0 + 2, y0 + 2], [x0 + w - 3, y0 + 2], [x0 + 2, y0 + h - 3], [x0 + w - 3, y0 + h - 3]].every(([a, e]) => p[(Math.max(0, e) * G + Math.max(0, a)) * 4 + 3] > 200); // Hintergrund nicht durchsichtig: Helles weglassen
    let l = G, r = -1, o = G, u = -1;
    for (let i = 0; i < p.length; i += 4) {
      if (deckend) p[i + 3] *= 1 - (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) / 255;
      p[i] = p[i + 1] = p[i + 2] = 255;
      if (p[i + 3] > 24) { const a = i / 4 % G, e = Math.floor(i / 4 / G); l = Math.min(l, a); r = Math.max(r, a); o = Math.min(o, e); u = Math.max(u, e); }
    }
    if (r < 0) throw 0;
    x.putImageData(d, 0, 0);
    const z = document.createElement('canvas'), n = 128, innen = 120, g = innen / Math.max(r - l + 1, u - o + 1), zb = (r - l + 1) * g, zh = (u - o + 1) * g; // auf das Motiv zuschneiden
    z.width = z.height = n; z.getContext('2d').drawImage(c, l, o, r - l + 1, u - o + 1, (n - zb) / 2, (n - zh) / 2, zb, zh);
    if (kOffen !== offen) return;
    kOffen.bild = z.toDataURL('image/png'); kFehler(''); maleVorschau();
  } catch { if (kOffen === offen) kFehler('Auf diesem Bild ist kein Symbol zu erkennen. Nimm ein dunkles Motiv als PNG oder SVG.'); }
  finally { URL.revokeObjectURL(url); }
}
function speichereSymbol() {
  const name = $('#k-s').value.trim(), id = kOffen.id || neueId(), doppelt = alleSymbole().find(x => x.id !== id && gleich(x.name, name));
  if (kFehler(!name ? 'Gib dem Symbol einen Namen.' : doppelt ? `„${doppelt.name}“ gibt es schon.` : !kOffen.id && !kOffen.bild ? 'Wähle ein Bild für das Symbol aus.' : '')) return;
  const alt = sGeaendert.slice(), altWeg = sGeloescht.slice();
  if (!uebernimmSymbol({ id, name, bild: kOffen.bild })) { sGeaendert = alt; sGeloescht = altWeg; speichereSymbole(); kFehler('Der Speicher dieses Browsers ist voll. Lösche eine Karte mit eigenem Bild und versuche es noch einmal.'); return; }
  fertig(`${name} gespeichert`);
}
/* Ernährungsweisen */
function ernaehrungsZeilen() { return alleErnaehrungen().map(z => kZeile(z, esc(z.name), AUTOMATISCH.includes(z.id) ? 'automatisch' : z.passt.length ? 'auch ' + esc(z.passt.map(x => ERNAEHRUNG[x].name).join(', ')) : '')).join(''); }
function bearbeiteErnaehrung(z) {
  kOffen = z ? { ...z, passt: [...z.passt] } : { id: '', name: '', passt: [] };
  maleFormular(z?.name, `<label for="k-s">Name<input id="k-s" maxlength="30" autocomplete="off" placeholder="z. B. Glutenfrei" value="${esc(kOffen.name)}"></label>
<fieldset><legend>Beim Filtern auch zeigen</legend><div class="chips" id="k-passt"></div></fieldset>
<p class="klein">Beispiel: Wer nach „Vegetarisch“ filtert, soll auch vegane Rezepte sehen.</p>`);
  malePasst();
}
function malePasst() {
  $('#k-passt').innerHTML = alleErnaehrungen().filter(z => z.id !== kOffen.id).map(z => `<button type="button" class="chip" id="kp-${esc(z.id)}" data-kpasst="${esc(z.id)}" aria-pressed="${kOffen.passt.includes(z.id)}">${esc(z.name)}</button>`).join('');
}
function speichereErnaehrung() {
  const name = $('#k-s').value.trim(), id = kOffen.id || neueId(), doppelt = alleErnaehrungen().find(x => x.id !== id && gleich(x.name, name));
  if (kFehler(!name ? 'Gib der Ernährungsweise einen Namen.' : doppelt ? `„${doppelt.name}“ gibt es schon.` : '')) return;
  uebernimmErnaehrung({ id, name, passt: kOffen.passt });
  fertig(`${name} gespeichert`);
}

/* Rubriken für Sets */
const setsIn = id => sets.filter(s => setRubrik(s) === id).length;
function rubrikZeilen() { return alleRubriken().map(z => kZeile(z, esc(z.name), setsIn(z.id) ? setZahl(setsIn(z.id)) : '')).join(''); }
function bearbeiteRubrik(z) {
  kOffen = z ? { ...z } : { id: '', name: '' };
  maleFormular(z?.name, `<label for="k-s">Name<input id="k-s" maxlength="20" autocomplete="off" placeholder="z. B. Grillen" value="${esc(kOffen.name)}"></label>
<p class="klein">Zu welcher Rubrik ein Set gehört, wählst du beim Anlegen des Sets. Besucher sehen nur Rubriken, in denen ein Set ist.</p>`);
}
function speichereRubrik() {
  const name = $('#k-s').value.trim(), id = kOffen.id || neueId(), doppelt = alleRubriken().find(x => x.id !== id && gleich(x.name, name));
  if (kFehler(!name ? 'Gib der Rubrik einen Namen.' : doppelt ? `„${doppelt.name}“ gibt es schon.` : '')) return;
  uebernimmRubrik({ id, name }); fertig(`${name} gespeichert`);
}

$('#k-filter').innerHTML = [['', 'Alle'], ...Object.entries(GRUPPEN), ['immer', 'Immer zu Hause']].map(([g, name]) => `<button type="button" data-kfilter="${g}">${esc(name)}</button>`).join('');
$('#kform').addEventListener('submit', e => { e.preventDefault(); if (kOffen) BEREICHE[kBereich].speichere(); });
$('#k-suche').addEventListener('input', e => { kSuche = e.target.value; kFilter = ''; maleKListe(); });
$('#k-filter').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { kFilter = b.dataset.kfilter; maleKListe(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } });
function schlageHerkunftVor() { if (kBereich === 'zutaten' && kOffen && !kOffen.id && !kOffen.aSelbst) $('#k-a').value = rateHerkunft($('#k-s').value.trim(), $('#k-g').value); }
$('#kform').addEventListener('input', e => { if (e.target.id === 'k-s') schlageHerkunftVor(); });
$('#kform').addEventListener('change', e => {
  if (e.target.id === 'k-a') kOffen.aSelbst = true; else if (e.target.id === 'k-g') schlageHerkunftVor();
  if (e.target.id === 'k-e') kOffen.u = [e.target.value, ...kOffen.u.filter(x => x !== e.target.value)];
  else if (e.target.id === 'k-datei') { nimmSymbol(e.target.files[0]); e.target.value = ''; }
});
$('#kform').addEventListener('click', e => {
  const b = e.target.closest('button'), einheit = b?.dataset.keinheit; if (!b) return;
  if (einheit) { kOffen.u = kOffen.u.includes(einheit) ? kOffen.u.filter(x => x !== einheit) : [...kOffen.u, einheit]; maleEinheiten(); $('#' + CSS.escape(b.id)).focus(); }
  else if (b.dataset.kpasst) { const p = b.dataset.kpasst; kOffen.passt = kOffen.passt.includes(p) ? kOffen.passt.filter(x => x !== p) : [...kOffen.passt, p]; malePasst(); $('#' + CSS.escape(b.id)).focus(); }
  else if (b.id === 'k-bildwahl') $('#k-datei').click();
  else if (b.id === 'k-loeschen') {
    const z = kOffen;
    if (kBereich === 'einheiten') geloeschtMelden(`${z.s} gelöscht`, loescheEinheit(z.id));
    else if (kBereich === 'ernaehrung') { const n = alle().filter(k => ernaehrung(k).includes(z.id)).length; geloeschtMelden(`${z.name} gelöscht` + (n ? ` und von ${kartenZahl(n)} entfernt` : ''), loescheErnaehrung(z.id)); }
    else if (kBereich === 'rubriken') { if (alleRubriken().length < 2) return kFehler('Eine Rubrik muss bleiben, jedes Set braucht eine.'); const n = setsIn(z.id), zurueck = loescheRubrik(z.id); geloeschtMelden(`${z.name} gelöscht` + (n ? `, ${setZahl(n)} jetzt in ${alleRubriken()[0].name}` : ''), zurueck); }
    else if (kBereich === 'symbole') geloeschtMelden(`${z.name} gelöscht`, loescheSymbol(z.id));
    else { const n = kartenMit(z); geloeschtMelden(`${z.p} gelöscht` + (n ? `, bleibt auf ${kartenZahl(n)} stehen` : ''), loescheZutat(z.id)); }
  }
});
addEventListener('hashchange', zeigeAnsicht);

/* ---------- Sicherung ---------- */
function sichern() {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify({ kochkarten: 1, karten: geaendert, geloescht, sets, zutaten: { geaendert: zGeaendert, geloescht: zGeloescht }, einheiten: { geaendert: eGeaendert, geloescht: eGeloescht }, symbole: { geaendert: sGeaendert, geloescht: sGeloescht }, ernaehrung: { geaendert: rGeaendert, geloescht: rGeloescht }, rubriken: { geaendert: tGeaendert, geloescht: tGeloescht } }, null, 1)], { type: 'application/json' }));
  a.href = u; a.download = 'rezepte.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
function ladeStamm(j) { // Einheiten und Symbole zuerst, die Karten und Zutaten beziehen sich darauf
  const [en] = leseEinheiten(j.einheiten), [sn] = leseSymbole(j.symbole), [rn] = leseErnaehrung(j.ernaehrung), [tn] = leseRubriken(j.rubriken);
  for (const z of tn) if (!alleRubriken().some(x => x.id !== z.id && gleich(x.name, z.name))) uebernimmRubrik(z);
  for (const z of rn) if (!alleErnaehrungen().some(x => x.id !== z.id && gleich(x.name, z.name))) uebernimmErnaehrung(z);
  for (const z of en) if (!alleEinheiten().some(x => x.id !== z.id && [x.s, x.p].some(n => gleich(n, z.s) || gleich(n, z.p)))) uebernimmEinheit(z.id, [z.s, z.p]);
  for (const z of sn) if (!alleSymbole().some(x => x.id !== z.id && gleich(x.name, z.name))) uebernimmSymbol(z);
}
async function ladeSicherung(datei) {
  if (!datei) return; let l, neueZ, wegZ, weg, neueS;
  try { const j = JSON.parse(await datei.text()); if (!Array.isArray(j.karten)) throw 0; ladeStamm(j); l = j.karten.map(pruefe).filter(Boolean).reverse(); weg = Array.isArray(j.geloescht) ? j.geloescht : []; neueS = (Array.isArray(j.sets) ? j.sets : []).map(pruefeSet).filter(Boolean); [neueZ, wegZ] = leseZutaten(j.zutaten); } catch { melde('In dieser Datei sind keine Kochkarten.'); return; }
  const alt = [geaendert.slice(), geloescht.slice()]; let n = 0;
  for (const k of l) { // gleiche Karte ersetzen, fremde Namensgleichheit überspringen
    if (alle().some(a => a.id !== k.id && gleich(a.name, k.name))) continue;
    uebernimm(k); n++;
  }
  for (const id of weg) if (istStart(id) && !l.some(k => k.id === id) && !geloescht.includes(id)) geloescht.push(id);
  if (!speichere()) { [geaendert, geloescht] = alt; speichere(); melde('Die Rezepte passen nicht in den Speicher dieses Browsers.'); return; }
  for (const z of neueZ) if (!alleZutaten().some(x => x.id !== z.id && (gleich(x.s, z.s) || gleich(x.p, z.p)))) uebernimmZutat(z);
  for (const id of wegZ) if (!zGeloescht.includes(id)) zGeloescht.push(id);
  speichereZutaten();
  const altS = sets; for (const s of neueS) { const i = sets.findIndex(x => x.id === s.id); if (i >= 0) sets = sets.with(i, s); else if (!sets.some(x => gleich(x.name, s.name))) sets = [...sets, s]; }
  if (!speichereSets()) { sets = altS; melde('Die Karten sind geladen, für die Sets reicht der Speicher dieses Browsers nicht.'); maleSammlung(); return; }
  maleSammlung(); maleSets();
  melde(`${kartenZahl(n)}${neueS.length ? ` und ${neueS.length} ${neueS.length === 1 ? 'Set' : 'Sets'}` : ''} geladen` + (l.length > n ? `, ${l.length - n} mit schon vergebenem Namen übersprungen` : ''));
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('neu' in d) starteAblauf('karte');
  else if ('setneu' in d) starteAblauf('set');
  else if (d.setbearbeiten) starteAblauf('set', d.setbearbeiten);
  else if (d.schritt) geheZu(+d.schritt);
  else if ('zurueck' in d) geheZu(ablauf.schritt - 1);
  else if ('abbrechen' in d) brichAb();
  else if (b.id === 'v-ja') { $('#verwerfen').close(); verwirf(); }
  else if (d.setweg) loescheSet(d.setweg);
  else if (d.fart) { entwurf.cat = d.fart; maleEntwurf(); $('#fa-' + d.fart).focus(); }
  else if (d.fern) { entwurf.ern = entwurf.ern.includes(d.fern) ? entwurf.ern.filter(e => e !== d.fern) : [...entwurf.ern, d.fern]; maleEntwurf(); $('#fe-' + d.fern).focus(); }
  else if (d.bearbeiten) starteAblauf('karte', d.bearbeiten, d.feld);
  else if (d.weg) {
    const k = finde(d.weg), zurueck = loesche(k.id); location.hash = '#sammlung'; maleSammlung();
    melde(`${k.name} gelöscht`, 'Rückgängig', () => { zurueck(); maleSammlung(); });
  }
  else if (b.id === 'sichern') sichern();
  else if (b.id === 'laden') $('#datei').click();
  else if (b.id === 'f-zutat') oeffneWahl();
  else if (b.id === 'f-schritt') oeffneSchritt();
  else if (b.id === 'f-direkt') sichereEntwurf();
  else if (b.id === 'f-bildwahl') $('#f-bild').click();
  else if (b.id === 'f-bildweg') { entwurf.bild = ''; maleEntwurf(); }
});
$('#form').addEventListener('submit', e => { e.preventDefault(); if (seite === 3) sichereEntwurf(); else geheZu(seite + 1); });
$('#form').addEventListener('input', e => {
  const id = e.target.id; if (!entwurf) return;
  $('#f-fehler').textContent = '';
  if (FELDER[id]) entwurf[FELDER[id]] = e.target.value;
  else if (/^z[me]-\d+$/.test(id)) { const z = liste[id.slice(3)]; if (id[1] === 'm') z.m = saubereAnzahl(e.target.value); else z.e = e.target.value; schreibeListe(); }
  else return;
  maleEntwurf();
});
$('#f-bild').addEventListener('change', e => { nimmBild(e.target.files[0]); e.target.value = ''; });
$('#datei').addEventListener('change', e => { ladeSicherung(e.target.files[0]); e.target.value = ''; });
$('#ern').innerHTML = ernaehrungsWahl();
ladeEigene(); ordneEin(); ladeSets();
maleSammlung(); maleSets();
zeigeAnsicht(); setzeKochenFort();
if (ablage.gesperrt) melde('Deine Karten konnten gerade nicht geladen werden. Schließe andere Tabs mit Kochkarten und lade die Seite neu.');
else if (geaendert.length && !/Firefox/.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => { }); // bittet den Browser, die Karten nie von selbst zu löschen (Firefox würde nachfragen)
