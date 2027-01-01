'use strict';
/* Alles, was Besucher tun können: filtern, Einkaufsliste, drucken. Gehört zur Bearbeitungsfassung und zur öffentlichen Website. */

/* Das gerade geöffnete Rezept, falls eins offen ist */
const aktuell = () => { const r = $('#rezept'); return r && !r.hidden ? finde(r.dataset.id) : undefined; };
const aktuellesSet = () => { const s = $('#set'); return s && !s.hidden ? findeSet(s.dataset.id) : undefined; };
const ort = () => aktuell() || aktuellesSet(), findeOrt = id => finde(id) || findeSet(id);
/* Auswahl im Zutatenfeld, am Anfang mit den Zutaten aller verknüpften Karten. Sie gilt für das geöffnete Rezept, auch auf der Einkaufsliste und beim Drucken. */
let wahl = {};
const wahlFuer = k => wahl.id === k.id ? wahl : (wahl = { id: k.id, personen: k.p, mit: mitZutaten(k).map(v => v.id) });
document.addEventListener('change', e => {
  const k = aktuell(), t = e.target; if (!k || !t.closest('#rezept .d-zutaten')) return;
  const w = wahlFuer(k);
  if (t.id === 'r-personen') w.personen = +t.value;
  else if (t.dataset.rkarte) { w.mit = t.checked ? [...w.mit, t.dataset.rkarte] : w.mit.filter(id => id !== t.dataset.rkarte); }
  $('#rezept .d-zutaten').innerHTML = zutatenFeld(k, w); $('#' + CSS.escape(t.id)).focus();
});
function maleGrund() { // Farbe hinter der Seite, siehe css/basis.css
  const kopf = $('.kopf'), farbe = kopf.dataset.farbe && getComputedStyle(kopf).backgroundColor;
  if (farbe) document.documentElement.style.setProperty('--grund', farbe); else document.documentElement.style.removeProperty('--grund');
}
maleGrund();
let maleVerwaltung = () => { }; // die Bearbeitungsfassung ergänzt hier Speicherhinweis und Knöpfe

/* ---------- Merken und Teilen ----------
   Gemerkte Rezepte bleiben im Browser des Besuchers, es wird nichts übertragen. */
const MERKSPEICHER = 'kochkarten.gemerkt.v1';
let nurGemerkt = false;
function ladeGemerkt() { try { const l = JSON.parse(localStorage.getItem(MERKSPEICHER)); gemerkt = Array.isArray(l) ? l.filter(id => typeof id === 'string') : []; } catch { gemerkt = []; } }
ladeGemerkt();
function maleHerz() {
  const k = aktuell(), b = $('#merken'); if (!k || !b) return;
  const an = gemerkt.includes(k.id); b.setAttribute('aria-pressed', an); b.title = an ? 'Nicht mehr merken' : 'Merken';
}
function merke(k) {
  ladeGemerkt(); const an = !gemerkt.includes(k.id); // frisch laden, falls in einem anderen Tab etwas gemerkt wurde
  gemerkt = an ? [...gemerkt, k.id] : gemerkt.filter(id => id !== k.id);
  let ok = true; try { localStorage.setItem(MERKSPEICHER, JSON.stringify(gemerkt)); } catch { ok = false; }
  maleHerz(); melde(!ok ? 'Dieser Browser kann nichts speichern.' : an ? `${k.name} gemerkt. Auf der Startseite unter „Gemerkt“.` : `${k.name} nicht mehr gemerkt`);
}
async function teile(k) {
  if (!k.url) return melde('Teilen geht auf der veröffentlichten Website. Hier gibt es noch keine Adresse, die andere öffnen können.');
  const url = $('link[rel=canonical]')?.href || location.href.split('#')[0];
  if (navigator.share) { try { await navigator.share({ title: ganzerName(k), url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  melde(await kopiere(url) ? 'Link kopiert' : 'Der Link ließ sich nicht kopieren. Du findest ihn in der Adresszeile.');
}

/* ---------- „Mehr anzeigen“ ----------
   Gezählt wird in ganzen Reihen, damit bei jeder Fensterbreite keine Lücke bleibt. Hier lässt sich einstellen, wie viele es sind. */
const REIHEN = { karten: 4 }; // am Anfang zu sehen, jeder Klick zeigt noch einmal so viele
const reihen = { ...REIHEN, ...history.state?.reihen }; // mit der Zurück-Taste bleibt offen, was offen war
const rasterVon = { karten: $('#raster') };
function zeigeReihen(was) {
  const r = rasterVon[was], knopf = $('#mehr-' + was); if (!r || !r.offsetWidth) return; // gerade nicht zu sehen
  const spalten = getComputedStyle(r).gridTemplateColumns.split(' ').length, zahl = reihen[was] * spalten;
  [...r.children].forEach((e, i) => { e.hidden = i >= zahl; });
  knopf.hidden = r.children.length <= zahl;
}
function zeigeMehr(was) {
  const erste = [...rasterVon[was].children].find(e => e.hidden); reihen[was] += REIHEN[was];
  history.replaceState({ ...history.state, reihen }, ''); zeigeReihen(was);
  (erste?.matches('a') ? erste : erste?.querySelector('a'))?.focus({ preventScroll: true }); // mit der Tastatur bei der ersten neuen weitermachen
}
for (const was in REIHEN) if (rasterVon[was]) new ResizeObserver(() => zeigeReihen(was)).observe(rasterVon[was]); // Fenster verändert oder Handy gedreht

/* ---------- Sammlung ---------- */
let art = '', faecherStand = '';
let rubrik = null; // gewählter Tab bei den Sets, null: noch nichts gewählt
const offeneRubrik = () => Object.hasOwn(RUBRIKEN, rubrik) ? rubrik : standardRubrik();
let vorrat = []; // Zutaten, die man da hat, über die Suche gewählt
const filterText = () => [art, $('#suche').value.trim().toLowerCase(), $('#ern').value, nurGemerkt, ...vorrat].join('|');
/* Nach der Zurück-Taste sind Kartenart, Zutaten und Tab noch gewählt */
if ($('#sammlung') && history.state?.filter) {
  const f = history.state.filter; if (Object.hasOwn(ARTEN, f.art)) art = f.art;
  if (Array.isArray(f.vorrat)) vorrat = f.vorrat.filter(n => typeof n === 'string');
  if (typeof f.rubrik === 'string') rubrik = f.rubrik;
}
let filterStand = $('#sammlung') ? filterText() : '';
function merkeFilter() { // im Verlauf, nicht dauerhaft
  const f = { art, vorrat, rubrik };
  if (!$('#sammlung').offsetWidth || JSON.stringify(history.state?.filter || { art: '', vorrat: [], rubrik: null }) === JSON.stringify(f)) return;
  try { history.replaceState({ ...history.state, filter: f }, ''); } catch { }
}

/* ---------- Sets auf der Startseite ----------
   Eine Reihe zum seitlichen Scrollen. Mit der Maus gibt es dafür Pfeile, sobald nicht alle Sets nebeneinander passen. */
const schiene = $('#schachteln');
let schienenStand = history.state?.sets || 0; // mit der Zurück-Taste steht die Reihe wieder an derselben Stelle
function pruefeSchiene() {
  if (!schiene.offsetWidth) return; // gerade nicht zu sehen
  const ende = schiene.scrollWidth - schiene.clientWidth, [vor, nach] = $('#blaettern').children;
  $('#blaettern').hidden = ende < 2; vor.disabled = schiene.scrollLeft < 2; nach.disabled = schiene.scrollLeft > ende - 2;
}
function stelleSchiene() { schiene.scrollTo({ left: schienenStand, behavior: 'instant' }); pruefeSchiene(); }
function blaettere(richtung) { // so weit, wie ganze Schachteln zu sehen sind
  const [a, b] = schiene.children, schritt = b ? b.offsetLeft - a.offsetLeft : schiene.clientWidth, innen = schiene.clientWidth - 2 * parseFloat(getComputedStyle(schiene).paddingLeft);
  schiene.scrollBy({ left: richtung * schritt * Math.max(1, Math.floor((innen + 1) / schritt)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}
if (schiene) {
  let warte; schiene.addEventListener('scroll', () => {
    pruefeSchiene(); clearTimeout(warte);
    warte = setTimeout(() => { if (!schiene.offsetWidth || schienenStand === schiene.scrollLeft) return; schienenStand = schiene.scrollLeft; try { history.replaceState({ ...history.state, sets: schienenStand }, ''); } catch { } }, 150);
  }, { passive: true });
  new ResizeObserver(pruefeSchiene).observe(schiene); // Fenster verändert oder Handy gedreht
}
function maleSets() {
  if (!$('#schachteln')) return; const eigene = !!$('[data-setneu]'); // nur in der Bearbeitungsfassung
  const tabs = rubrikTabs(offeneRubrik(), eigene), offen = tabs ? offeneRubrik() : '', l = sets.filter(s => !offen || setRubrik(s) === offen);
  $('#rubriken').hidden = !tabs; $('#rubriken').innerHTML = tabs;
  if (tabs) { $('#schachteln').setAttribute('role', 'tabpanel'); $('#schachteln').setAttribute('aria-labelledby', 'tab-' + offen); }
  $('#schachteln').innerHTML = l.map(setKnopf).join('') || (offen
    ? `<p class="sets-leer">In „${esc(RUBRIKEN[offen].name)}“ ist noch kein Set. Leere Rubriken sehen Besucher nicht.</p>`
    : '<p class="sets-leer">Fasse Karten zu einem Set zusammen, zum Beispiel für eine Länderküche. Es liegt dann hier als Schachtel.</p>');
  stelleSchiene();
}
function waehleRubrik(r) {
  rubrik = r; schienenStand = 0; maleSets(); merkeFilter();
  const tab = $('#rubriken [aria-selected=true]'); tab.focus({ preventScroll: true });
  $('#rubriken').scrollTo({ left: tab.offsetLeft - ($('#rubriken').clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' }); // am Handy in die Mitte
}
$('#rubriken')?.addEventListener('keydown', e => { // Pfeiltasten wie bei Tabs üblich
  const l = [...$('#rubriken').children], i = l.indexOf(document.activeElement), n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: l.length - 1 }[e.key];
  if (n === undefined || i < 0) return; e.preventDefault(); waehleRubrik(l[(n + l.length) % l.length].dataset.rubrik);
});
if ($('#rubriken') && !$('#rubriken').hidden) maleSets(); // öffentlich: im HTML stehen alle Sets, damit Suchmaschinen sie finden
else if (schiene) stelleSchiene();
function maleSammlung() { // Beim Filtern darf die Seite nicht springen: Chips und Karten oben bleiben stehen, nur das Raster wird neu gebaut
  if (!$('#arten').children.length) $('#arten').innerHTML = artenChips(art);
  for (const b of $('#arten').children) b.setAttribute('aria-pressed', b.dataset.art === art);
  const faecher = faecherKarten().map(k => knopf(k, false)).join('');
  if (faecher !== faecherStand) $('#faecher').innerHTML = faecherStand = faecher;
  const q = $('#suche').value.trim().toLowerCase();
  let l = alle().filter(k => (!art || k.cat === art) && (!nurGemerkt || gemerkt.includes(k.id)) && (!$('#ern').value || passtZu(k, $('#ern').value)) && (!q || (k.name + ' ' + k.sub + ' ' + Object.values(k.ing).join(' ')).toLowerCase().includes(q)));
  const vergleich = new Map(vorrat.length ? l.map(k => [k.id, vergleiche(k, vorrat)]) : []);
  if (vorrat.length) l = [...vergleich.values()].filter(v => v.passt).sort((a, b) => b.passt - a.passt || a.fehlt.length - b.fehlt.length).map(v => v.k); // was am besten passt, steht vorn
  maleVorrat();
  const gefiltert = q || $('#ern').value || vorrat.length, leerHerz = nurGemerkt && !gefiltert && !art, zahl = alle().filter(k => gemerkt.includes(k.id)).length;
  $('#nur-gemerkt').setAttribute('aria-pressed', nurGemerkt); $('#gemerkt-zahl').textContent = zahl || '';
  const filter = filterText(); merkeFilter();
  if (filter !== filterStand) reihen.karten = REIHEN.karten; // neue Auswahl beginnt wieder oben
  filterStand = filter;
  const raster = $('#raster'), seite = document.documentElement, ende = Math.min(scrollY + innerHeight, seite.scrollHeight); // so weit muss die Seite mindestens reichen, damit sie stehen bleibt
  raster.style.minHeight = raster.offsetHeight + 200 + 'px';
  raster.innerHTML = l.length
    ? l.map(k => `<div class="stueck">${knopf(k)}${vorrat.length ? fehltText(vergleich.get(k.id).fehlt) : ''}</div>`).join('')
    : `<div class="leer" ${art ? farbe(art) : ''}><strong>${leerHerz ? 'Noch nichts gemerkt' : gefiltert || nurGemerkt ? 'Keine passende Karte' : art ? 'Noch keine Karte in ' + ARTEN[art] : 'Noch keine Karten'}</strong><span>${leerHerz ? 'Öffne ein Rezept und tippe oben rechts auf das Herz.' : gefiltert || nurGemerkt ? 'Ändere die Suche oder die Filter.' : 'Schau bald wieder vorbei.'}</span>${$('#karte-neu') ? '<button class="btn" type="button" data-neu>Karte anlegen</button>' : ''}</div>`;
  zeigeReihen('karten');
  raster.style.minHeight = Math.max(0, ende - (seite.scrollHeight - raster.offsetHeight)) + 'px'; // bei wenigen Treffern nur so weit kürzen, dass die Seite stehen bleibt
  maleVerwaltung();
}

/* ---------- „Was habe ich da?“: Zutaten über die Suche wählen ---------- */
let aktiv = -1; // mit den Pfeiltasten gewählter Vorschlag
function maleVorrat() {
  $('#vorrat').hidden = !vorrat.length;
  $('#vorrat').innerHTML = vorrat.length ? '<span class="v-titel">Ich habe da:</span>' + vorrat.map(n => `<button type="button" class="chip" data-vorratweg="${esc(n)}" aria-label="${esc(n)} entfernen">${esc(n)}${KREUZ}</button>`).join('') : '';
}
function vorschlaege() { // nur Zutaten, die in den Karten vorkommen; zuerst, was mit der Eingabe beginnt
  const q = $('#suche').value.trim().toLowerCase(); if (q.length < 2) return [];
  const namen = [...new Set(alle().flatMap(zuBesorgen).filter(z => [z.p, z.s].some(n => n.toLowerCase().includes(q))).map(z => z.p))].filter(n => !vorrat.includes(n));
  const rang = n => n.toLowerCase().startsWith(q) ? 0 : n.toLowerCase().includes(' ' + q) ? 1 : 2;
  return namen.sort((a, b) => rang(a) - rang(b) || a.localeCompare(b, 'de')).slice(0, 6);
}
function maleVorschlaege(zu = false) {
  const l = zu ? [] : vorschlaege(), feld = $('#suche'); aktiv = -1;
  $('#vorschlaege').hidden = !l.length; feld.setAttribute('aria-expanded', !!l.length); feld.removeAttribute('aria-activedescendant');
  $('#vorschlaege').innerHTML = l.length ? '<p aria-hidden="true">Hast du das da?</p>' + l.map((n, i) => `<div role="option" id="vo-${i}" aria-selected="false" data-vorrat="${esc(n)}">${esc(n)}<span aria-hidden="true">+</span></div>`).join('') : '';
}
function nimmVorrat(name) { vorrat = [...vorrat, name]; $('#suche').value = ''; maleVorschlaege(true); maleSammlung(); }
if ($('#sammlung')) {
  $('#suche').addEventListener('input', () => maleVorschlaege());
  $('#suche').addEventListener('focus', () => maleVorschlaege());
  $('#suche').addEventListener('blur', () => maleVorschlaege(true));
  $('#suche').addEventListener('keydown', e => {
    const l = [...$('#vorschlaege').querySelectorAll('[role=option]')];
    if (e.key === 'Escape' && l.length) { e.preventDefault(); maleVorschlaege(true); }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && l.length) {
      e.preventDefault(); aktiv = (aktiv + (e.key === 'ArrowDown' ? 1 : aktiv < 0 ? 0 : -1) + l.length) % l.length;
      l.forEach((o, i) => o.setAttribute('aria-selected', i === aktiv)); $('#suche').setAttribute('aria-activedescendant', 'vo-' + aktiv);
    }
    else if (e.key === 'Enter') { // sonst nur, wenn die Zutat ganz dasteht: „Lasagne“ soll nicht „Lasagneplatten“ wählen
      const o = l[aktiv] || l.find(x => gleich(x.dataset.vorrat, $('#suche').value)); if (o) nimmVorrat(o.dataset.vorrat); else maleVorschlaege(true);
    }
    else if (e.key === 'Backspace' && !e.repeat && !$('#suche').value && vorrat.length) { vorrat = vorrat.slice(0, -1); maleSammlung(); }
  });
  $('#vorschlaege').addEventListener('mousedown', e => e.preventDefault()); // das Feld bleibt aktiv, man kann gleich weitertippen
  $('#vorschlaege').addEventListener('click', e => { const o = e.target.closest('[data-vorrat]'); if (o) nimmVorrat(o.dataset.vorrat); });
  if (art || vorrat.length) maleSammlung();
}

/* ---------- Zurück zum vorigen Rezept oder Set ----------
   weg merkt sich, worüber man gekommen ist, z. B. Set > Lasagne > Béchamel.
   Er gilt nur für diesen Tab und beginnt auf der Startseite neu. */
const WEG = 'kochkarten.weg', rollstand = {};
let weg = [];
try { weg = JSON.parse(sessionStorage.getItem(WEG)) || []; if (!Array.isArray(weg)) weg = []; } catch { }
function setzeWeg(l) { weg = l; try { sessionStorage.setItem(WEG, JSON.stringify(l)); } catch { } }
function maleWeg() {
  const k = ort(), i = k ? weg.lastIndexOf(k.id) : -1;
  setzeWeg(i < 0 ? (k ? [k.id] : []) : weg.slice(0, i + 1)); // auch nach der Zurück-Taste des Browsers richtig
  const davor = findeOrt(weg.at(-2));
  const knopf = $('#nav-alle'); if (!knopf || !k) return; // in der Kopfzeile: „Alle Karten“ oder zurück zum vorigen Rezept
  knopf.href = davor ? link(davor) : PFAD + '#sammlung';
  knopf.innerHTML = '<span class="pfeil" aria-hidden="true">←</span>' + (davor ? `<span class="mini">${mini(davor)}</span><span class="text"><span class="lang">Zurück zu </span>${esc(davor.name)}</span>` : 'Alle Karten');
}
document.addEventListener('click', e => {
  const a = e.target.closest('#rezept a, #set a, #nav-alle'), k = ort(); if (!a || !k || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const ziel = [...alle(), ...sets].find(v => link(v) === a.getAttribute('href')); if (!ziel) return;
  if (weg.at(-2) === ziel.id) { e.preventDefault(); history.back(); return; } // dorthin zurück, wo man herkam, auch an dieselbe Stelle
  rollstand[k.id] = scrollY; setzeWeg([...weg, ziel.id]);
});
addEventListener('pageshow', e => { // auch wenn der Browser die Seite beim Zurückgehen aus dem Zwischenspeicher holt
  maleWeg(); ladeGemerkt(); maleHerz();
  if ($('#raster') && (gemerkt.length || e.persisted || filterText() !== '|||false')) maleSammlung(); // Suche und Ernährung setzt der Browser beim Zurückgehen und Neuladen selbst wieder ein
  if ($('#set-raster') && aktuellesSet()) $('#set-raster').innerHTML = setRaster(aktuellesSet()); // Herzen bei gemerkten Rezepten
});

/* ---------- Zeitbalken auf der Rezeptseite ----------
   Hier ist eine Minute immer gleich viele Pixel lang (--zeit-minute). Wie viele in eine Zeile passen, ergibt die Breite. */
function maleZeit() {
  const box = $('#rezept .d-zeit'), k = aktuell(); if (!box || !k || !box.clientWidth) return;
  const minute = parseFloat(getComputedStyle(box).getPropertyValue('--zeit-minute')) || 3.2;
  box.firstElementChild.outerHTML = zeitbalken(k, Math.max(30, Math.floor(box.clientWidth / minute)));
}
let rezeptBreite = 0;
if ($('#rezept')) new ResizeObserver(() => { // Fenster verändert oder Handy gedreht
  const b = $('#rezept').clientWidth; if (b === rezeptBreite) return;
  rezeptBreite = b; maleZeit();
}).observe($('#rezept'));

/* ---------- Drucken: das geöffnete Rezept füllt ein A4-Blatt, siehe css/bereiche/druck.css ---------- */
const BLATT_HOEHE = 1115; // A4 hat bei 96 dpi 1123 Pixel, etwas Luft für Rundungen
const STUFE_MAX = 1.13; // größte Schrift: Zubereitung 14pt, Zutaten 12,7pt
function maleBlatt() {
  const k = aktuell(), blatt = $('#druck');
  if (!k) { blatt.innerHTML = ''; return false; }
  const { art, zeiten, zutaten, zutatenTitel, bild, schritte } = kartenTeile(k, wahlFuer(k));
  blatt.dataset.farbe = k.cat;
  blatt.innerHTML = `<header><div class="d-name"><h1>${esc(k.name)}</h1>${k.sub ? `<p class="d-sub">${esc(k.sub)}</p>` : ''}</div>${art}</header>
<div class="d-inhalt"><div class="d-links">${bild}${zutaten ? `<section class="d-zutaten">${zutatenTitel}${zutaten}</section>` : ''}</div>
<div class="d-rechts">${zeiten}${schritte}</div></div>`;
  document.documentElement.style.setProperty('--druck-grund', getComputedStyle(blatt).getPropertyValue('--bg'));
  const zeit = blatt.querySelector('.d-zeit');
  blatt.style.removeProperty('--stufe-schritte');
  /* So groß wie möglich, sodass alles auf ein Blatt passt. Reicht die kleinste Stufe nicht, geht es auf dem nächsten Blatt weiter. */
  for (const stufe of [STUFE_MAX, 1.1, 1.05, 1, .95, .9, .85, .8]) {
    blatt.style.setProperty('--stufe', stufe);
    if (zeit) zeit.firstElementChild.outerHTML = zeitbalken(k, Math.max(30, Math.floor(zeit.clientWidth / 3.2)));
    if (blatt.scrollHeight > BLATT_HOEHE) continue;
    const schrift = n => blatt.style.setProperty('--stufe-schritte', n);
    for (let n = STUFE_MAX; n > stufe; n -= .03) { schrift(n.toFixed(2)); if (blatt.scrollHeight <= BLATT_HOEHE) return true; } // freien Platz rechts nutzen
    schrift(stufe); return true;
  }
  blatt.style.setProperty('--stufe', 1); // mehrere Blätter: dann in normaler Größe
  return true;
}
const IN_APP = !!navigator.standalone; // App vom Home-Bildschirm auf iPhone und iPad
let druckt = false;
async function drucke() {
  if (!maleBlatt()) return;
  if (geraet.startsWith('ios')) { // dort muss print() sofort kommen, sonst passiert nichts
    druckt = false; try { print(); } catch { }
    if (IN_APP) setTimeout(() => { if (!druckt && document.visibilityState === 'visible') frageSafari(); }, 700); // iOS druckt aus der App nicht immer und meldet das nicht
    return;
  }
  await Promise.all([...$('#druck').querySelectorAll('img')].map(b => b.decode().catch(() => { })));
  print();
}
/* Aus der App nach Safari wechseln. Apple beschreibt „x-safari-https:“ nicht offiziell, deshalb ein Hinweis, falls es nicht klappt. */
function oeffneSafari(adresse) {
  location.href = adresse.replace(/^http/, 'x-safari-http');
  setTimeout(() => { if (document.visibilityState === 'visible') melde('Safari hat sich nicht geöffnet. Öffne die Seite dort selbst.'); }, 2000);
}
function frageSafari() { // dieselbe Personenzahl und Auswahl auch in Safari
  const k = aktuell(); if (!k || $('#druckhilfe').open) return; const w = wahlFuer(k), ohne = mitZutaten(k).map(v => v.id).filter(id => !w.mit.includes(id));
  $('#dh-titel').textContent = 'In Safari drucken'; $('#dh-text').textContent = 'Aus der App vom Home-Bildschirm kann dieses Gerät nicht drucken. In Safari geht es.';
  const b = $('#dh-weiter'); b.textContent = 'In Safari öffnen'; b.onclick = () => { $('#druckhilfe').close(); oeffneSafari(`${location.origin}${location.pathname}#drucken?${new URLSearchParams({ personen: w.personen || '', ohne: ohne.join(',') })}`); };
  $('#druckhilfe').showModal();
}
function kommeZumDrucken() { // in Safari angekommen: Drucken braucht dort noch ein Antippen
  const k = aktuell(); if (!k || !location.hash.startsWith('#drucken?')) return;
  const p = new URLSearchParams(location.hash.slice(9)), n = +p.get('personen'), ohne = (p.get('ohne') || '').split(','), w = wahlFuer(k);
  if (k.p && n >= 1 && n <= 99 && Number.isInteger(n)) w.personen = n; w.mit = w.mit.filter(id => !ohne.includes(id));
  if ($('#rezept .d-zutaten')) $('#rezept .d-zutaten').innerHTML = zutatenFeld(k, w);
  history.replaceState(history.state, '', location.pathname);
  $('#dh-titel').textContent = 'Bereit zum Drucken'; $('#dh-text').textContent = `${ganzerName(k)}${w.personen ? ` für ${w.personen} ${w.personen === 1 ? 'Person' : 'Personen'}` : ''}`;
  const b = $('#dh-weiter'); b.textContent = 'Drucken'; b.onclick = () => { $('#druckhilfe').close(); drucke(); };
  $('#druckhilfe').showModal();
}
let titelVorher = '';
addEventListener('beforeprint', () => { // auch beim Drucken über das Browsermenü
  druckt = true;
  if (maleBlatt()) { titelVorher = document.title; document.title = ganzerName(aktuell()); } // wird zum Dateinamen des PDFs
});
addEventListener('afterprint', () => { if (titelVorher) document.title = titelVorher; titelVorher = ''; });

/* ---------- Einkaufsliste: Zutaten kopieren oder an Apple „Erinnerungen“ übergeben ---------- */
const KURZBEFEHL = 'Kochkarten Einkauf'; // so muss der Kurzbefehl auf iPhone und Mac heißen
let einkauf = null; // weg: abgewählte Zutaten. Am Anfang alle, die als „immer zu Hause“ markiert sind
const mengeText = z => z.m ? [z.m, EINHEITEN[z.e][wert(z.m) <= 1 ? 0 : 1]].filter(Boolean).join(' ') : '';
const einkaufZeile = z => z.p + (z.m ? ', ' + mengeText(z) : ''); // Name zuerst, dann sortiert „Erinnerungen“ besser ein
function oeffneEinkauf(id) {
  const k = finde(id), dazu = mitZutaten(k), w = wahlFuer(k);
  einkauf = { k, dazu, personen: w.personen, mit: new Set(w.mit), weg: new Set(alleZutaten().filter(z => z.v).flatMap(z => [z.s.toLowerCase(), z.p.toLowerCase()])) };
  $('#e-meldung').textContent = ''; $('#e-anleitung').open = false;
  $('#e-personen').innerHTML = w.personen ? PERSON + `<span class="vh">für Personen: </span>${w.personen}` : '';
  $('#einkauf').showModal(); history.pushState({ einkauf: 1 }, ''); maleEinkauf(); $('#e-inhalt').scrollTop = 0;
}
/* Die Zurück-Taste schließt nur die Einkaufsliste und bleibt beim Rezept */
addEventListener('popstate', () => { if ($('#einkauf').open) $('#einkauf').close(); });
$('#einkauf').addEventListener('close', () => { if (history.state?.einkauf) history.back(); });
const einkaufListe = () => zutatenListe(einkauf.k, { personen: einkauf.personen, mit: [...einkauf.mit] });
function maleEinkauf() {
  const l = einkaufListe(), dabei = z => !einkauf.weg.has(z.p.toLowerCase());
  $('#e-karten').innerHTML = einkauf.dazu.map(v => auchFuer(v, einkauf.mit.has(v.id), 'ek-' + esc(v.id), 'data-ekarte')).join('');
  $('#e-liste').innerHTML = Object.entries(GRUPPEN).map(([g, name]) => {
    const t = l.map((z, i) => [z, i]).filter(([z]) => z.g === g);
    return t.length ? `<section><h3>${esc(name)}</h3>${t.map(([z, i]) => `<label class="haken" for="ez-${i}"><input type="checkbox" id="ez-${i}" data-ezutat="${esc(z.p)}"${dabei(z) ? ' checked' : ''}><span>${esc(z.p)}</span><b>${esc(mengeText(z))}</b></label>`).join('')}</section>` : '';
  }).join('');
  const n = l.filter(dabei).length;
  $('#e-anzahl').textContent = n === 1 ? '1 Zutat ausgewählt' : `${n} Zutaten ausgewählt`;
  for (const b of ['#e-kopieren', '#e-senden']) $(b).disabled = !n;
}
const einkaufText = () => einkaufListe().filter(z => !einkauf.weg.has(z.p.toLowerCase())).map(einkaufZeile).join('\n');
async function kopiere(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* ohne https gesperrt, dann der alte Weg */ }
  const t = document.createElement('textarea'); t.value = text; t.className = 'vh'; (document.querySelector('dialog[open]') || document.body).append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { } t.remove(); return ok;
}
$('#einkauf').addEventListener('change', e => {
  const d = e.target.dataset, an = e.target.checked, id = e.target.id;
  if (d.ekarte) an ? einkauf.mit.add(d.ekarte) : einkauf.mit.delete(d.ekarte);
  else if (d.ezutat) {
    const n = d.ezutat.toLowerCase(); an ? einkauf.weg.delete(n) : einkauf.weg.add(n);
  }
  $('#e-meldung').textContent = ''; maleEinkauf(); $('#' + CSS.escape(id)).focus();
});
$('#e-kopieren').addEventListener('click', async () => {
  $('#e-meldung').textContent = await kopiere(einkaufText()) ? 'Kopiert. Öffne deine Liste in „Erinnerungen“ und füge ein.' : 'Kopieren hat nicht geklappt. Erlaube der Seite den Zugriff auf die Zwischenablage.';
});
$('#e-senden').addEventListener('click', () => {
  $('#e-meldung').textContent = 'Passiert nichts? Richte zuerst den Kurzbefehl ein, die Anleitung steht oben.';
  location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(KURZBEFEHL)}&input=text&text=${encodeURIComponent(einkaufText())}`;
});
$('#e-senden').hidden = $('#e-anleitung').hidden = !/Mac|iPhone|iPad/.test(navigator.userAgent); // Kurzbefehle gibt es nur bei Apple
$('#e-name').textContent = KURZBEFEHL;

/* ---------- Meldung ---------- */
let uhr;
function melde(text, aktion, tu) {
  const t = $('#toast'); clearTimeout(uhr); t.textContent = '';
  (document.querySelector('dialog[open]') || document.body).append(t); // sonst läge die Meldung hinter dem Dialog
  t.append(text); if (aktion) { const b = document.createElement('button'); b.type = 'button'; b.textContent = aktion; b.onclick = () => { t.textContent = ''; tu(); }; t.append(b); }
  uhr = setTimeout(() => { t.textContent = ''; }, aktion ? 9000 : 3500);
}

/* ---------- Als App auf den Home-Bildschirm ----------
   Chrome, Edge und Samsung Internet melden mit „beforeinstallprompt“, dass sie die Seite direkt hinzufügen können. Dann öffnet der Knopf ihren Dialog.
   Apple und Firefox bieten das nicht an, dort zeigt der Knopf die Schritte für das jeweilige Gerät. */
const TEILEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#teilen"/></svg>';
const geraet = (() => {
  const u = navigator.userAgent, hat = r => r.test(u);
  if (hat(/iPhone|iPod|iPad/) || hat(/Macintosh/) && navigator.maxTouchPoints > 1) return !hat(/Safari\//) || hat(/FBA[NV]|Instagram|GSA\//) ? 'ios-in-app' : hat(/CriOS|FxiOS|EdgiOS|OPiOS|OPT\//) ? 'ios-andere' : 'ios'; // das iPad gibt sich als Mac aus
  if (hat(/Android/)) return hat(/; wv\)|FBA[NV]|Instagram/) ? 'android-in-app' : hat(/SamsungBrowser/) ? 'samsung' : 'android';
  return hat(/Firefox/) ? 'andere' : hat(/Chrome/) ? 'chrome' : hat(/Macintosh.*Safari/) ? 'mac' : 'andere';
})();
const HOME = { knopf: 'Zum Home-Bildschirm', titel: 'Auf den Home-Bildschirm', text: 'Dann öffnest du Kochkarten wie eine App. Das geht in wenigen Schritten:' };
const START = { ...HOME, knopf: 'Zum Startbildschirm', titel: 'Auf den Startbildschirm' };
const RECHNER = { ...HOME, knopf: 'Als App hinzufügen', titel: 'Als App hinzufügen', text: 'Dann öffnest du Kochkarten in einem eigenen Fenster:' };
const SCHON = 'Fehlt der Eintrag, ist Kochkarten wahrscheinlich schon hinzugefügt.';
const ANLEITUNG = {
  ios: { ...HOME, schritte: [`Tippe in Safari auf <b>Teilen</b> ${TEILEN}. Fehlt es, tippe zuerst auf <b>•••</b>.`, 'Scrolle nach unten und wähle <b>Zum Home-Bildschirm</b>. Manchmal steht es unter „Mehr“.', 'Tippe auf <b>Hinzufügen</b>.'] },
  'ios-andere': { ...HOME, schritte: [`Tippe bei der Adresse oder im Menü auf <b>Teilen</b> ${TEILEN}.`, 'Scrolle nach unten und wähle <b>Zum Home-Bildschirm</b>.', 'Tippe auf <b>Hinzufügen</b>.'], hinweis: 'Fehlt der Eintrag, öffne die Seite in Safari.' },
  'ios-in-app': { ...HOME, text: 'In dieser App geht das nicht, in Safari schon:', schritte: ['Öffne das Menü und wähle <b>Im Browser öffnen</b> oder <b>In Safari öffnen</b>.', 'Tippe dort noch einmal auf <b>Zum Home-Bildschirm</b>.'] },
  android: { ...START, schritte: ['Öffne das <b>Menü</b> des Browsers, meist drei Punkte <b>⋮</b>.', 'Wähle <b>Zum Startbildschirm hinzufügen</b> oder <b>App installieren</b>.', 'Bestätige mit <b>Hinzufügen</b> oder <b>Installieren</b>.'], hinweis: SCHON },
  samsung: { ...START, schritte: ['Öffne unten rechts das <b>Menü</b> mit den drei Strichen <b>☰</b>.', 'Wähle <b>Seite hinzufügen zu</b> und dann <b>Startbildschirm</b>.', 'Tippe auf <b>Hinzufügen</b>.'], hinweis: SCHON },
  'android-in-app': { ...START, text: 'In dieser App geht das nicht, im Browser schon:', schritte: ['Öffne das Menü und wähle <b>Im Browser öffnen</b> oder <b>In Chrome öffnen</b>.', 'Tippe dort noch einmal auf <b>Zum Startbildschirm</b>.'] },
  mac: { ...RECHNER, schritte: ['Klicke oben in der Menüleiste auf <b>Ablage</b>.', 'Wähle <b>Zum Dock hinzufügen</b>.', 'Bestätige mit <b>Hinzufügen</b>.'] },
  chrome: { ...RECHNER, schritte: ['Öffne oben rechts das <b>Menü</b> des Browsers.', 'Suche nach <b>Seite als App installieren</b>. In Chrome steht es unter „Streamen, speichern und teilen“, in Edge unter „Apps“.', 'Bestätige mit <b>Installieren</b>.'], hinweis: SCHON },
  andere: { ...RECHNER, text: 'Dieser Browser kann das nicht überall. So geht es trotzdem:', schritte: ['Öffne die Seite in <b>Chrome</b>, <b>Edge</b> oder <b>Safari</b> und klicke dort noch einmal auf <b>Als App hinzufügen</b>.', 'Oder öffne sie auf dem <b>Handy</b> und leg sie dort auf den Home-Bildschirm.'] }
}[geraet];
let angebot = null; // das gemerkte „beforeinstallprompt“, gilt für einen Klick
async function installiere() {
  if (angebot) { const a = angebot; angebot = null; try { await a.prompt(); return; } catch { } } // sonst die Anleitung
  $('#i-titel').textContent = ANLEITUNG.titel; $('#i-text').textContent = ANLEITUNG.text; $('#i-hinweis').textContent = ANLEITUNG.hinweis || ''; $('#i-hinweis').hidden = !ANLEITUNG.hinweis;
  $('#i-schritte').innerHTML = ANLEITUNG.schritte.map(s => `<li><span>${s}</span></li>`).join(''); $('#installation').showModal();
}
if ($('#installieren')) {
  $('#installieren').textContent = ANLEITUNG.knopf;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); angebot = e; });
  addEventListener('appinstalled', () => { angebot = null; $('#installieren').hidden = true; melde('Kochkarten ist hinzugefügt'); });
  $('#installation').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); }); // neben das Fenster getippt
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', e => {
  if (e.target.id === 'werte') e.target.close(); // neben das Fenster getippt
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('zu' in d) b.closest('dialog').close();
  else if ('werte' in d) $('#werte').showModal();
  else if (d.einkauf) oeffneEinkauf(d.einkauf);
  else if (d.mehr) zeigeMehr(d.mehr);
  else if (d.blaettern) blaettere(+d.blaettern);
  else if ('drucken' in d) drucke();
  else if ('merken' in d) merke(aktuell());
  else if ('teilen' in d) teile(ort());
  else if ('installieren' in d) installiere();
  else if (b.id === 'nur-gemerkt') { nurGemerkt = !nurGemerkt; maleSammlung(); }
  else if (d.vorratweg) { vorrat = vorrat.filter(n => n !== d.vorratweg); maleSammlung(); ($('#vorrat .chip') || $('#suche')).focus({ preventScroll: true }); }
  else if ('rubrik' in d) waehleRubrik(d.rubrik);
  else if ('art' in d) { art = d.art === art ? '' : d.art; maleSammlung(); } // noch einmal antippen: wieder alle
});
if ($('#sammlung')) { for (const id of ['suche', 'ern']) $('#' + id).addEventListener('input', maleSammlung); $('#ern').addEventListener('change', maleSammlung); }
maleZeit();
kommeZumDrucken();

/* QR-Karte in der App vom Home-Bildschirm: Ein PDF füllt dort das ganze Fenster, ohne Weg zurück. Deshalb geht das Menü zum Teilen auf, mit Drucken und Sichern. */
if (IN_APP && $('#kueche')) {
  const a = $('#kueche'); let datei = null;
  const lade = async () => { const r = await fetch(a.href); if (!r.ok) throw new Error(r.status); datei = new File([await r.blob()], 'Kochkarten für die Küche.pdf', { type: 'application/pdf' }); };
  lade().catch(() => { }); // schon vorher laden, das Menü darf nur direkt nach dem Antippen aufgehen
  a.addEventListener('click', async e => {
    e.preventDefault();
    try {
      if (!datei) await lade();
      if (!navigator.canShare?.({ files: [datei] })) return oeffneSafari(a.href);
      await navigator.share({ files: [datei] });
    } catch (f) { if (f.name === 'NotAllowedError') melde('Die Karte ist geladen. Tippe bitte noch einmal.'); else if (f.name !== 'AbortError') oeffneSafari(a.href); }
  });
}
