'use strict';
/* Gemeinsame Grundlage: Rezepte finden, Zutaten lesen und Karten, Rezeptseiten und Zeichen als HTML bauen.
   Läuft im Browser und beim Erzeugen der öffentlichen Website (website/bauen.mjs), greift deshalb nicht auf die Seite zu. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zeilen = s => String(s || '').split('\n').map(z => z.trim()).filter(Boolean);
const gleich = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const farbe = cat => `data-farbe="${cat}"`; // Farbwelt der Kartenart, siehe css/tokens.css
const KREUZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#kreuz"/></svg>'; // Schließen und Entfernen

/* ---------- Adressen ----------
   PFAD führt auf der öffentlichen Website von jeder Seite zur Startseite, z. B. „../../“. In der Bearbeitungsfassung ist er leer.
   Dort haben Rezepte Adressen mit #, öffentlich eine eigene Seite (url). */
let PFAD = typeof document === 'undefined' ? '' : document.documentElement.dataset.pfad || '';
const link = k => k.url ? PFAD + k.url : (k.karten ? '#set/' : '#rezept/') + k.id; // für Rezepte und Sets
const bildPfad = k => k.bild.startsWith('data:') ? k.bild : PFAD + k.bild;

/* ---------- Karten finden ---------- */
let geaendert = [], geloescht = []; // Änderungen gegenüber karten.js, nur in der Bearbeitungsfassung
const istStart = id => KARTEN.some(k => k.id === id);
const alle = () => [...geaendert.filter(k => !istStart(k.id)), ...KARTEN.filter(k => !geloescht.includes(k.id)).map(k => geaendert.find(a => a.id === k.id) || k)];
const finde = id => alle().find(k => k.id === id);
const nachName = n => alle().find(k => gleich(k.name, n));
const verweise = k => [...k.steps.matchAll(/\[([^\]\n]+)\]/g)].map(m => nachName(m[1])).filter((v, i, l) => v && l.indexOf(v) === i);

/* ---------- Sets ----------
   Ein Set ist eine Schachtel mit mehreren Karten: { id, name, text, rubrik, bild, titel, grund, schrift, karten }
   grund und schrift sind seine Farben, karten die Kennungen der enthaltenen Rezepte, titel: Name steht auch auf dem Cover. */
let sets = typeof SETS === 'undefined' ? [] : SETS;
const findeSet = id => sets.find(s => s.id === id);
const setKarten = s => s.karten.map(finde).filter(Boolean); // gelöschte Karten fallen weg
const setFarbe = s => `data-farbe="set" style="--set-grund:${esc(s.grund)};--set-schrift:${esc(s.schrift)}"`; // Farbwelt eines Sets, siehe css/components/schachtel.css
const setRubrik = s => Object.hasOwn(RUBRIKEN, s.rubrik) ? s.rubrik : Object.keys(RUBRIKEN)[0] || ''; // jedes Set hat eine Rubrik, notfalls die erste
const standardRubrik = () => Object.keys(RUBRIKEN).find(r => sets.some(s => setRubrik(s) === r)) || '';
/* Tabs über den Schachteln. Besucher sehen nur Rubriken, in denen etwas ist, und gar keine Tabs, solange alles in derselben liegt. */
function rubrikTabs(aktiv = standardRubrik(), auchLeere = false) {
  const benutzt = new Set(sets.map(setRubrik)), l = Object.keys(RUBRIKEN).filter(r => auchLeere || benutzt.has(r));
  if (!sets.length || !auchLeere && benutzt.size < 2) return '';
  return l.map(r => `<button type="button" role="tab" id="tab-${esc(r)}" data-rubrik="${esc(r)}" aria-selected="${r === aktiv}" aria-controls="schachteln"${r === aktiv ? '' : ' tabindex="-1"'}>${esc(RUBRIKEN[r].name)}</button>`).join('');
}
const setZahl = n => n === 1 ? '1 Set' : `${n} Sets`;
const kartenZahl = n => n === 1 ? '1 Karte' : `${n} Karten`;

/* ---------- Ernährungsweise, Symbole und Tags ---------- */
/* Ältere Karten haben noch keine Ernährungsweise, bei ihnen zählt das Symbol */
const ernaehrung = k => Array.isArray(k.ern) ? Object.keys(ERNAEHRUNG).filter(e => k.ern.includes(e)) : k.sym === 'vegan' ? ['vegan'] : k.sym === 'blatt' ? ['vegetarisch'] : [];
const passtZu = (k, e) => ernaehrung(k).some(x => x === e || ERNAEHRUNG[e].passt?.includes(x));
function tags(k) { // Kartenart, Symbol und Ernährungsweisen als kleine Chips, Aussehen siehe css/components/chip.css
  const sym = Object.hasOwn(SYMBOLE, k.sym) && k.sym ? SYMBOLE[k.sym] : '';
  const l = [esc(ARTEN[k.cat]), ...(sym ? [symbolBild(k.sym) + esc(sym)] : []), ...ernaehrung(k).map(e => ERNAEHRUNG[e].name).filter(n => !gleich(n, sym)).map(esc)];
  return `<ul class="tags" aria-label="Eigenschaften">${l.map(t => `<li class="tag">${t}</li>`).join('')}</ul>`;
}
/* Symbole mit eigenem Bild liegen unter e-…, die mitgelieferten unter s-… */
const eigeneSymbole = new Set(typeof SYMBOLE_EIGEN === 'undefined' ? [] : SYMBOLE_EIGEN);
/* Eigene Bilder sind Schablonen, durch die die Farbe der Karte scheint */
const symbolMaske = (id, bild) => `<mask id="m-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="14" height="14"><image href="${esc(bild)}" width="14" height="14"/></mask><rect width="14" height="14" fill="currentColor" mask="url(#m-${id})"/>`;
function symbolBild(id, attribute = 'aria-hidden="true"') {
  if (!id || !Object.hasOwn(SYMBOLE, id)) return '';
  return `<svg viewBox="0 0 14 14" ${attribute}><use href="#${eigeneSymbole.has(id) ? 'e' : 's'}-${id}"/></svg>`;
}

/* ---------- Karten rendern ---------- */
/* Zeitbalken: eine Minute ist überall gleich lang, damit sich Karten vergleichen lassen.
   Passt die Zeit nicht in eine Zeile, geht der Balken in der nächsten weiter.
   Nach der dritten Zeile läuft er aus, die genaue Zeit steht im Text. */
const ZEILE = 90, ZEILEN = 3; // Minuten je Zeile auf der Karte, höchstens so viele Zeilen
function zeitbalken(k, jeZeile = ZEILE) {
  const zeilen = [];
  let frei = 0;
  for (const [art, min] of [['aktiv', k.t], ['warten', k.x]]) for (let rest = min; rest > 0;) {
    if (!frei) { zeilen.push(''); frei = jeZeile; }
    const n = Math.min(rest, frei);
    zeilen[zeilen.length - 1] += `<span class="${art}" style="--min:${n}"></span>`;
    rest -= n; frei -= n;
  }
  if (!zeilen.length) return '';
  return `<span class="zeitbalken${zeilen.length > ZEILEN ? ' laenger' : ''}" aria-hidden="true">${zeilen.slice(0, ZEILEN).map((z, i, l) => `<span class="zeile${i < l.length - 1 || !frei ? ' voll' : ''}">${z}</span>`).join('')}</span>`;
}
const dauer = min => min < 100 ? [min, 'Min'] : [Math.floor(min / 60) + (min % 60 ? ':' + String(min % 60).padStart(2, '0') : ''), 'Std'];
/* Ohne breite ist das Bild genau der Rahmen um den organischen Kreis (206 x 198), mit breite liegt es frei darauf */
const lage = (k, f) => k.breite ? `style="width:${k.breite * f}cqw;rotate:${k.dreh || 0}deg"` : 'class="rahmenbild"';
const spaeter = (k, ja) => ja && k.url ? ' loading="lazy"' : ''; // öffentlich: Bilder in der Übersicht erst laden, wenn man sie sieht
function vorne(k, klein) {
  const lang = Math.max(1, ...k.name.split(/[\s-]+/).map(w => w.length));
  const passt = (110 / lang).toFixed(2); // größte Schrift, bei der das längste Wort noch auf die Karte passt
  const bild = k.bild ? `<img src="${esc(bildPfad(k))}" alt="" decoding="async"${spaeter(k, klein)} ${lage(k, 1)}>` : '';
  return `<span class="seite" ${farbe(k.cat)}>
<svg class="fleck" viewBox="0 0 229 346" aria-hidden="true"><use href="#fleck1" fill="var(--main)"/><use href="#fleck2" fill="var(--bg)" opacity=".5"/></svg>
<span class="essen${k.breite ? '' : ' rahmen'}">${bild}</span>
<span class="zeit">${k.t ? `<span><b>${dauer(k.t)[0]}</b><span class="min">${dauer(k.t)[1]}</span></span>` : ''}${k.x ? `<span><span class="plus">+${dauer(k.x).join(' ')}</span></span>` : ''}</span>
${symbolBild(k.sym, `class="symbol" role="img" aria-label="${esc(SYMBOLE[k.sym])}"`)}
<span class="name"><b style="--passt:${passt}cqw">${esc(k.name || 'Name')}</b>${k.sub ? `<i>${esc(k.sub)}</i>` : ''}</span>
<span class="balken">${zeitbalken(k)}</span></span>`;
}
/* Zeichen in der Timeline nach den Figma-Vorlagen: Kreis, eine Mini-Karte oder ein Fächer aus zwei oder drei */
const FAECHER = [[], [[0, 0, 0]], [[0, 1.002, -6.39], [6.847, 0, 12.648]], [[0, 1.998, -12.82], [4, 0, 0], [8.847, 0, 12.648]]];
function zeichen(ziele) {
  const n = Math.min(3, ziele.length), [b, h] = [[5, 5], [9, 13], [16, 15], [18, 15]][n];
  const inhalt = n ? FAECHER[n].map(([x, y, w], i) => `<g transform="translate(${x} ${y}) rotate(${w})" ${farbe(ziele[i].cat)}><use href="#mk" width="9" height="13"/></g>`).join('') : '<circle cx="2.5" cy="2.5" r="2" fill="var(--bg)" stroke="var(--ink)"/>';
  return `<svg class="mk" viewBox="0 0 ${b} ${h}" style="--b:${b};--h:${h}" aria-hidden="true">${inhalt}</svg>`;
}
function zeitleiste(k) {
  let breit = false; // zwei oder drei Mini-Karten brauchen mehr Platz links
  const st = zeilen(k.steps).map(z => {
    const ziele = [], t = z.split(/\[([^\]]+)\]/).map((teil, i) => {
      if (i % 2 === 0) return esc(teil);
      const v = nachName(teil); if (!v || v.id === k.id) return `<b>${esc(teil)}</b>`;
      if (!ziele.includes(v)) ziele.push(v);
      return `<a class="link" href="${esc(link(v))}">${esc(teil)}</a>`;
    }).join('');
    if (ziele.length > 1) breit = true;
    return `<li>${zeichen(ziele)}${t}</li>`;
  }).join('');
  return `<ol class="schritte${breit ? ' breit' : ''}">${st}</ol>`;
}
let gemerkt = []; // Kennungen der gemerkten Rezepte, jeder Besucher hat seine eigenen (seite.js)
const ganzerName = k => k.name + (k.sub ? ' ' + k.sub : '');
const knopf = (k, klein = true) => `<a class="karte${klein ? ' klein-karte' : ''}" href="${esc(link(k))}" data-karte="${esc(k.id)}" aria-label="${esc(ganzerName(k))}${klein && gemerkt.includes(k.id) ? ', gemerkt' : ''}">${vorne(k, klein)}${klein && gemerkt.includes(k.id) ? `<svg class="gemerkt" ${farbe(k.cat)} viewBox="0 0 24 24" aria-hidden="true"><use href="#herz"/></svg>` : ''}</a>`;

/* ---------- Schachtel eines Sets ---------- */
function schachtel(s, klein) { // aus der Öffnung schauen die ersten Karten in ihren Farben heraus
  const karten = setKarten(s), lang = Math.max(1, ...s.name.split(/[\s-]+/).map(w => w.length));
  return `<span class="schachtel" ${setFarbe(s)}><span class="set-stapel" aria-hidden="true">${karten.slice(0, 3).map(k => `<span ${farbe(k.cat)}></span>`).join('')}</span><span class="set-huelle"><span class="set-front">${s.bild ? `<img src="${esc(bildPfad(s))}" alt="" decoding="async"${spaeter(s, klein)}>` : ''}${s.titel || !s.bild ? `<b style="--passt:${(118 / lang).toFixed(2)}cqw">${esc(s.name || 'Name')}</b>` : ''}</span></span></span>`;
}
const setKnopf = s => `<a class="set-karte" href="${esc(link(s))}" data-set="${esc(s.id)}">${schachtel(s, true)}<span class="set-name"><b>${esc(s.name)}</b><span>${kartenZahl(setKarten(s).length)}</span></span></a>`;
/* Zeichen für einen Verweis: Mini-Karte in den Farben des Rezepts, bei Sets eine Mini-Schachtel */
const mini = k => k.karten ? `<span ${setFarbe(k)}><svg class="mk" viewBox="0 0 9 13" style="--b:9;--h:13" aria-hidden="true"><use href="#ms"/></svg></span>` : `<span ${farbe(k.cat)}>${zeichen([k])}</span>`;
const setRaster = s => setKarten(s).map(k => `<div class="stueck">${knopf(k)}</div>`).join('');
/* Die ganze Seite eines Sets, Knöpfe und Ende wie bei rezeptSeite */
function setSeite(s, knoepfe = '', ende = '') {
  const n = setKarten(s).length;
  return `<div class="band r-in">
<div class="set-kopf">${schachtel(s)}<div class="set-text"><h1 id="s-seitentitel" tabindex="-1">${esc(s.name)}</h1>${zeilen(s.text).map(z => `<p>${esc(z)}</p>`).join('')}<p class="set-anzahl">${kartenZahl(n)}</p></div></div>
${n ? `<div class="raster" id="set-raster">${setRaster(s)}</div>` : '<p>In diesem Set sind noch keine Karten.</p>'}
${ende}</div>${knoepfe && `
<div class="ed-fuss">${knoepfe}</div>`}`;
}

/* ---------- „Was habe ich da?“ ---------- */
/* Zutaten einer Karte samt verknüpfter Karten, ohne das, was man immer zu Hause hat */
const zuBesorgen = k => zutatenListe(k, { mit: mitZutaten(k).map(v => v.id) }).filter(z => !findeZutat(z.p)?.v);
/* „Zwiebeln“ passt auch zu „rote Zwiebeln“, aber nicht zu „Frühlingszwiebeln“ */
const istZutat = (z, name) => [z.p, z.s].some(n => ` ${n.toLowerCase()} `.includes(` ${name.toLowerCase()} `));
function vergleiche(k, vorrat) { // passt: so viele der Zutaten kommen vor; fehlt: was noch zu besorgen ist
  const l = zuBesorgen(k);
  return { k, passt: vorrat.filter(n => l.some(z => istZutat(z, n))).length, fehlt: l.filter(z => !vorrat.some(n => istZutat(z, n))).map(z => z.p) };
}
function fehltText(l) {
  if (!l.length) return '<p class="fehlt da">Alles da</p>';
  return `<p class="fehlt">Fehlt: ${l.slice(0, 2).map(esc).join(', ')}${l.length > 2 ? ` <span class="weitere">+${l.length - 2}<span class="vh"> weitere</span></span>` : ''}</p>`;
}

/* ---------- Bausteine der Startseite ---------- */
const faecherKarten = () => [...new Set([finde('lasagne'), finde('bechamel'), ...alle()].filter(Boolean))].slice(0, 2); // die zwei großen Karten oben
const artenChips = art => `<button type="button" class="chip" data-art="" aria-pressed="${!art}">Alle</button>` + Object.entries(ARTEN).map(([id, name]) => `<button type="button" class="chip" data-art="${id}" ${farbe(id)} aria-pressed="${art === id}">${name}</button>`).join('');
/* benutzte: nur, wozu es Karten gibt (öffentliche Website) */
const ernaehrungsWahl = benutzte => '<option value="">Ernährung: alle</option>' + Object.entries(ERNAEHRUNG).filter(([id]) => !benutzte || alle().some(k => passtZu(k, id))).map(([id, e]) => `<option value="${id}">${esc(e.name)}</option>`).join('');

/* ---------- Ofen ----------
   Temperatur und Hitzeart stehen nur im Text der Schritte: „Backofen auf 180 °C Ober-/Unterhitze vorheizen“, „200 °C (Umluft 180 °C)“.
   Ohne Hitzeart im Text wird keine geraten. Öl, Milch und Kerntemperatur zählen nicht. */
const HITZE = { // Muster zum Erkennen, Name und Zeichen wie auf dem Drehknopf
  umluftgrill: ['Umluftgrill|(?:Um|Hei(?:ß|ss))luft-?grill(?:en)?|Grill mit Umluft', 'Umluftgrill', 'M6 5.5 8 8l2-2.5L12 8l2-2.5L16 8l2-2.5', 15],
  beides: ['Ober-? ?(?:/|&|und|-|–|\\+) ?Unter-?hitze|O ?/ ?U(?:-?Hitze)?', 'Ober-/Unterhitze', 'M7 7h10M7 17h10'],
  oben: ['Oberhitze', 'Oberhitze', 'M7 7h10'],
  unten: ['Unterhitze', 'Unterhitze', 'M7 17h10'],
  heissluft: ['Hei(?:ß|ss)luft', 'Heißluft', 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z', 12],
  umluft: ['Umluft', 'Umluft', 'M7 6h10M7 18h10', 12],
  grill: ['(?<!auf dem )(?:Backofen|Ofen)?-?Grill(?:funktion|stufe)?', 'Grill', 'M6 6.5 8 9l2-2.5L12 9l2-2.5L16 9l2-2.5']
};
const HITZE_IM_TEXT = new RegExp(`(?<!\\p{L})(?:${Object.entries(HITZE).map(([id, h]) => `(?<${id}>${h[0]})`).join('|')})(?!\\p{L})`, 'giu');
const GRAD_IM_TEXT = /(?<![\d.,])(\d{2,3})(?:\s*(?:°\s*C?)?\s*(?:-|–|bis)\s*(\d{2,3}))?\s*(?:°\s*C?|Grad(?:\s+Celsius)?)(?!\p{L})/giu;
const IM_OFEN = /(?<!\p{L})(?:im|in (?:den|einem|einen)|ins)\s+(?:\p{L}+\s+)?(?:Back)?(?:ofen|rohr)(?!\p{L})|(?<!\p{L})(?:über)?backen(?!\p{L})/iu;
function ofenImSatz(satz) {
  const hitze = [...satz.matchAll(HITZE_IM_TEXT)].map(m => ({ art: Object.keys(HITZE).find(h => m.groups[h]), von: m.index, bis: m.index + m[0].length }));
  const ofen = /ofen(?!\p{L})|ofengrill|(?<!\p{L})(?:back)?rohr(?!\p{L})/iu.test(satz);
  if (!ofen && !hitze.length && (!/vorheizen|vorgeheizt|(?<!\p{L})(?:über)?backen(?!\p{L})/iu.test(satz) || /öl(?!\p{L})|fett|fritt|pfanne|topf/iu.test(satz))) return [];
  const grad = [...satz.matchAll(GRAD_IM_TEXT)].map(m => ({ grad: m[2] ? `${m[1]}–${m[2]}` : m[1], zahl: +m[1], von: m.index, bis: m.index + m[0].length }))
    .filter(g => g.zahl >= 50 && g.zahl <= 320 && !/kern(?:temperatur)?[^.,;]{0,25}$/i.test(satz.slice(0, g.von)) && !/^\s*kern/i.test(satz.slice(g.bis)));
  if (!grad.length) return ofen && hitze.length === 1 ? [{ grad: '', art: hitze[0].art }] : [];
  const davor = (h, g) => h.bis <= g.von && /^[\s:,(]*(?:(?:auf|bei|mit|ca\.?|etwa|von)\s+)*$/i.test(satz.slice(h.bis, g.von)); // „Umluft 160 °C“
  const danach = (h, g) => h.von >= g.bis && /^[\s:,(/]*(?:(?:mit|bei|im|auf)\s+)*$/i.test(satz.slice(g.bis, h.von)); // „160 °C Umluft“
  for (const g of grad) {
    const h = hitze.find(x => danach(x, g) && !(/[(,/]/.test(satz.slice(g.bis, x.von)) && grad.some(y => davor(x, y)))) || hitze.find(x => !x.weg && davor(x, g));
    if (h) { g.art = h.art; h.weg = true; }
  }
  if (grad.length === 1 && hitze.length === 1) grad[0].art = hitze[0].art; // „Auf Umluft stellen und auf 160 °C vorheizen“
  return grad.map(({ grad, art = '' }) => ({ grad, art }));
}
const ohneDoppelte = l => l.filter((o, i) => l.findIndex(x => x.grad === o.grad && x.art === o.art) === i);
const ofenIn = text => ohneDoppelte(text.replace(/[[\]]/g, '').split(/(?<=[.!?;])\s+(?=\p{Lu})/u).flatMap(ofenImSatz));
/* Ofen für Schritt s (ab 0). Steht dort nur „im vorgeheizten Ofen“, gilt die Angabe aus dem Schritt davor. */
function ofenFuer(schritte, s) {
  const hier = ofenIn(schritte[s]); if (hier.length || !IM_OFEN.test(schritte[s])) return hier;
  for (let i = s - 1; i >= 0; i--) { const l = ofenIn(schritte[i]); if (l.length) return l; }
  return [];
}
function ofenZeichen(art) { // ohne Hitzeart ein Ofen mit Tür
  const [, , strich, rad] = HITZE[art] || [, , 'M3.5 8.5h17M7.5 12.5h9v4.5h-9z'];
  const fluegel = rad ? [0, 120, 240].map(w => `<ellipse cx="12" cy="${rad - 2.3}" rx="1.3" ry="2" transform="rotate(${w} 12 ${rad})" fill="currentColor" stroke="none"/>`).join('') : '';
  return `<svg class="ofen-zeichen" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="${strich}"/>${fluegel}</svg>`;
}
const ofenChips = l => l.map(o => `<li class="ofen">${ofenZeichen(o.art)}<span><span class="vh">Backofen: </span>${[o.grad && `<b>${o.grad} °C</b>`, o.art && HITZE[o.art][1]].filter(Boolean).join(' ')}</span></li>`).join('');

/* ---------- Nährwerte ----------
   Werte und Gewichte stehen in naehrwerte.js. Gerechnet wird beim Erzeugen der Website, die Datei selbst wird nicht veröffentlicht. */
const WERTE = ['kcal', 'eiweiss', 'fett', 'gesaettigt', 'kh', 'zucker', 'ballast', 'salz'];
let naehrListe = null;
function naehrwerteVon(name) {
  if (!naehrListe) {
    naehrListe = new Map();
    for (const z of zeilen(typeof NAEHRWERTE === 'undefined' ? '' : NAEHRWERTE)) {
      if (z.startsWith('//')) continue;
      const [namen, werte, gewichte] = z.split('|'), g = Object.fromEntries(gewichte.split(',').filter(x => x.trim()).map(x => { const [e, n] = x.trim().split(/\s+(?=[\d.]+$)/); return [e, +n]; }));
      const el = g.EL; if (el) Object.assign(g, { TL: el / 3, Tasse: el * 50 / 3, ml: el / 15, l: el * 200 / 3, ...g });
      for (const n of namen.split(',')) naehrListe.set(n.trim().toLowerCase(), { w: werte.trim().split(/\s+/).map(Number), g: { Prise: .3, ...g, g: 1, kg: 1000 } });
    }
  }
  return naehrListe.get(name.toLowerCase());
}
/* Pro Person, mit allen verknüpften Karten. fehlt: Zutaten ohne Nährwerte oder ohne Gewicht für die Einheit, dann wird nichts angezeigt.
   ohne: Zutaten ohne Menge, die nicht mitzählen. Unbekannte Gewürze und Kräuter fallen nicht ins Gewicht. */
function naehrwerte(k, l = [k, ...mitZutaten(k)].flatMap(x => leseListe(x.ing))) {
  const summe = WERTE.map(() => 0), fehlt = [], ohne = [];
  for (const z of l) {
    const n = naehrwerteVon(z.s) || naehrwerteVon(z.p), g = n?.g[z.e];
    if (!z.m) ohne.push(z.p);
    else if (g) { const t = z.m.replace(/^\D*(?=[\d¼½¾⅓⅔])/, '').split('–').map(x => wert(x)), menge = t.reduce((a, b) => a + b, 0) / t.length; n.w.forEach((w, i) => { summe[i] += w * menge * g / 100; }); }
    else if (z.g !== 'gewuerze' && z.g !== 'kraeuter') fehlt.push(n ? `${z.p} (${z.e})` : z.p);
  }
  return l.length ? { ...Object.fromEntries(WERTE.map((w, i) => [w, summe[i] / (k.p || 1)])), fehlt: [...new Set(fehlt)], ohne: [...new Set(ohne)] } : null;
}
const gramm = n => (n < 10 ? Math.round(n * 10) / 10 : Math.round(n)).toLocaleString('de') + ' g';
const kcalText = n => (n < 100 ? Math.round(n) : Math.round(n / 10) * 10).toLocaleString('de', { useGrouping: false });
/* Referenzmengen der EU für einen durchschnittlichen Erwachsenen am Tag (Verordnung 1169/2011, Anhang XIII). Sie stehen auch auf Packungen. */
const TAGESMENGE = { kcal: 2000, eiweiss: 50, kh: 260, zucker: 90, fett: 70, gesaettigt: 20, salz: 6 };
const WERT_NAME = { kcal: 'kcal', eiweiss: 'Eiweiß', kh: 'Kohlenhydrate', zucker: 'davon Zucker', fett: 'Fett', gesaettigt: 'davon gesättigt', ballast: 'Ballaststoffe', salz: 'Salz' };
function naehrwertFeld(k, bearbeiten) {
  const n = naehrwerte(k); if (!n) return '';
  if (n.fehlt.length || !n.kcal) return bearbeiten && n.fehlt.length ? `<section class="d-werte"><h2>Nährwerte</h2><p class="klein">Werden noch nicht angezeigt. Es fehlen Angaben in naehrwerte.js für: ${esc(n.fehlt.join(', '))}.</p></section>` : '';
  const text = w => w === 'kcal' ? kcalText(n.kcal) : gramm(n[w]), anteil = w => TAGESMENGE[w] && k.p ? Math.round(n[w] / TAGESMENGE[w] * 100) : null, mit = mitZutaten(k).map(v => v.name);
  const ring = w => `<li>${anteil(w) === null ? '' : `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="36"/>${anteil(w) ? `<circle class="anteil" cx="40" cy="40" r="36" pathLength="100" stroke-dasharray="${Math.min(100, anteil(w))} 100"/>` : ''}</svg>`}<b>${text(w)}</b><span>${WERT_NAME[w].replace('davon ', '')}</span></li>`;
  const titel = `Nährwerte ${k.p ? 'pro Person' : 'insgesamt'}`;
  return `<section class="d-werte"><div class="w-kopf"><h2>${titel}</h2><button class="link" type="button" data-werte aria-haspopup="dialog" aria-label="Alle Nährwerte anzeigen">Alle anzeigen</button></div>
<ul class="ringe">${['kcal', 'eiweiss', 'kh', 'zucker', 'fett', 'salz'].map(ring).join('')}</ul>
<dialog class="werte" id="werte" aria-labelledby="w-titel"><div class="ed-kopf"><h2 id="w-titel">${titel}</h2><button class="zu" type="button" data-zu aria-label="Schließen">${KREUZ}</button></div><div class="w-inhalt"><table><thead><tr><th scope="col"><span class="vh">Nährwert</span></th><th scope="col">${k.p ? 'pro Person' : 'insgesamt'}</th>${k.p ? '<th scope="col">Anteil am Tag</th>' : ''}</tr></thead><tbody>${Object.keys(WERT_NAME).map(w => `<tr${WERT_NAME[w].startsWith('davon') ? ' class="teil"' : ''}><th scope="row">${w === 'kcal' ? 'Energie' : WERT_NAME[w]}</th><td>${text(w)}${w === 'kcal' ? ' kcal' : ''}</td>${k.p ? `<td>${anteil(w) === null ? '–' : anteil(w) + ' %'}</td>` : ''}</tr>`).join('')}</tbody></table>
<p class="klein">${k.p ? 'Der Ring zeigt den Anteil an der Referenzmenge für einen durchschnittlichen Erwachsenen (8400 kJ/2000 kcal) am Tag. ' : ''}Aus den rohen Zutaten berechnet${mit.length ? `, mit ${esc(mit.join(' und '))}` : ''}. Die Werte sind Richtwerte und nicht für medizinische Zwecke gedacht.${n.ohne.length ? ` Ohne Menge und deshalb nicht dabei: ${esc(n.ohne.join(', '))}.` : ''} Daten: Max Rubner-Institut (2025), Bundeslebensmittelschlüssel 4.0.</p></div></dialog></section>`;
}

/* ---------- Rezeptseite ---------- */
function kartenTeile(k, wahl) { // Bausteine für Rezeptseite, Vorschau im Editor und A4-Blatt
  const bezug = (t, l) => l.length ? `<section class="d-bezug"><h2>${t}</h2><div class="chips">${l.map(a => `<a class="chip" href="${esc(link(a))}">${mini(a)}${esc(a.name)}</a>`).join('')}</div></section>` : '';
  const zutaten = zutatenHtml(k, wahl);
  const ofen = ofenChips(ohneDoppelte(zeilen(k.steps).flatMap(ofenIn)));
  const zeiten = (k.t || k.x ? `<section class="d-zeit">${zeitbalken(k)}<p>${k.t ? `<span class="aktiv"><b>${dauer(k.t).join(' ')}</b> Zubereitungszeit</span>` : ''}${k.x ? `<span class="warten"><b>${dauer(k.x).join(' ')}</b> Wartezeit</span>` : ''}</p></section>` : '') + (ofen && `<ul class="d-ofen" aria-label="Backofen">${ofen}</ul>`);
  return {
    zeiten, zutaten, bezug,
zutatenTitel: `<div class="z-kopf"><h2>Zutaten</h2>${k.p ? `<span class="personen">${PERSON}<span class="vh">für Personen: </span>${wahl?.personen || k.p}</span>` : ''}</div>`,
    art: tags(k),
    bild: k.bild ? `<div class="d-bild"><div><svg viewBox="12 20 206 198" aria-hidden="true"><use href="#fleck1" fill="var(--main)"/><use href="#fleck2" fill="var(--bg)" opacity=".5"/></svg><img src="${esc(bildPfad(k))}" alt="${esc(ganzerName(k))}" ${lage(k, 1.11)}></div></div>` : '',
    schritte: `<section class="d-schritte"><h2>Zubereitung</h2>${zeilen(k.steps).length ? zeitleiste(k) : '<p>Noch keine Schritte eingetragen.</p>'}${zeilen(k.info || '').map(z => `<p class="info">${esc(z)}</p>`).join('')}</section>`
  };
}
const PERSON = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#person"/></svg>';
function zutatenHtml(k, wahl = {}) { // unverändert genau so, wie sie auf der Karte stehen, sonst zusammengezählt und umgerechnet
  const zeile = z => { const m = z.match(MENGE); return `<li>${m ? `<b>${esc(m[1])}</b>` : '<b aria-hidden="true">–</b>'}<span>${esc(m ? m[2] : z)}</span></li>`; };
  const hinweis = faktorFuer(k, wahl.personen) !== 1 && zeilen(k.steps).some(z => MENGE_IM_TEXT.test(z)) ? `<p class="klein z-hinweis">Mengen im Text der Zubereitung gelten weiter für ${k.p} ${k.p === 1 ? 'Person' : 'Personen'}.</p>` : '';
  const l = wahl.mit?.length || faktorFuer(k, wahl.personen) !== 1 ? zutatenListe(k, wahl) : null;
  return Object.entries(GRUPPEN).map(([g, name]) => { const t = l ? l.filter(z => z.g === g).map(alsText) : zeilen(k.ing[g]); return t.length ? `<ul aria-label="${esc(name)}">${t.map(zeile).join('')}</ul>` : ''; }).join('') + hinweis;
}
/* Zutatenfeld der Rezeptseite: Personen wählen und Zutaten verknüpfter Karten weglassen (am Anfang sind alle dabei), die Mengen passen sich an (seite.js) */
const auchFuer = (v, an, id, daten) => `<label class="haken" for="${id}"><input type="checkbox" id="${id}" ${daten}="${esc(v.id)}"${an ? ' checked' : ''} autocomplete="off"><span ${farbe(v.cat)}>${zeichen([v])}</span>Auch Zutaten für ${esc(v.name)}</label>`;
function zutatenFeld(k, wahl = {}) {
  const dazu = mitZutaten(k), { personen = k.p, mit = dazu.map(v => v.id) } = wahl, zahlen = [...new Set([...Array(12).keys()].map(i => i + 1).concat(k.p, personen))].sort((a, b) => a - b);
  const waehler = k.p ? `<label class="personen" for="r-personen">${PERSON}<span class="vh">Personen</span><select id="r-personen" autocomplete="off">${zahlen.map(n => `<option${n === personen ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : '';
  return `<div class="z-kopf"><h2>Zutaten</h2>${waehler}</div>${dazu.length ? `<div class="z-dazu">${dazu.map(v => auchFuer(v, mit.includes(v.id), 'rk-' + esc(v.id), 'data-rkarte')).join('')}</div>` : ''}${zutatenHtml(k, { personen, mit })}<button class="btn dunkel" type="button" data-einkauf="${esc(k.id)}">Auf die Einkaufsliste</button>`;
}
/* Die ganze Seite eines Rezepts. knoepfe: zusätzliche Knöpfe in der Fußzeile, nur in der Bearbeitungsfassung; ende: Links zu Impressum und Datenschutz, nur öffentlich */
function rezeptSeite(k, knoepfe = '', ende = '') {
  const { art, zeiten, zutaten, bezug, bild, schritte } = kartenTeile(k), steckt = alle().filter(a => a.id !== k.id && verweise(a).includes(k));
  return `<div class="band r-in">
<div class="d-name"><h1 id="r-titel" tabindex="-1">${esc(k.name)}</h1>${k.sub ? `<p class="d-sub">${esc(k.sub)}</p>` : ''}</div>
<div class="d-inhalt">
  <div class="d-links">
    ${bild}${art}
    ${zutaten ? `<section class="d-zutaten">${zutatenFeld(k)}</section>` : ''}
  </div>
  <div class="d-rechts">
    ${zeiten}${schritte}
    ${naehrwertFeld(k, !!knoepfe)}
    ${bezug('Steckt in', steckt)}${bezug('In diesen Sets', sets.filter(s => s.karten.includes(k.id)))}
  </div>
</div>
${ende}</div>
<div class="ed-fuss">${knoepfe}${zeilen(k.steps).length ? '<button class="btn hell" type="button" data-drucken>Drucken</button><button class="btn dunkel" type="button" data-kochen>Kochen</button>' : '<button class="btn dunkel" type="button" data-drucken>Drucken</button>'}</div>`;
}

/* ---------- Einheiten und Zutaten lesen ---------- */
let MENGE, MENGE_IM_TEXT; // erkennt „2 EL Butter“, richtet sich nach den Einheiten
function baueMenge() {
  const namen = [...new Set([...Object.values(EINHEITEN).flat().filter(Boolean), 'Zehe', 'Zehen', 'Pck.', 'mg', 'cl', 'dl'])].sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')).join('|');
  MENGE_IM_TEXT = new RegExp(`[\\d¼½¾⅓⅔]\\s*(?:${namen})(?![a-zäöüß])`);
  MENGE = new RegExp(`^((?:ca\\. ?)?[\\d¼½¾⅓⅔][\\d¼½¾⅓⅔.,/–-]*(?:\\s*(?:${namen})(?=\\s))?)\\s+(.+)$`);
}
baueMenge();
/* Ausgangspunkt ist die Liste aus zutaten.js. Die öffentliche Website bringt mit KATALOG eine fertige Liste mit. */
let zGeaendert = [], zGeloescht = [];
const katalog = typeof KATALOG !== 'undefined' ? KATALOG : Object.entries(ZUTATEN).flatMap(([g, text]) => zeilen(text).map(z => {
  const v = z.endsWith('*'), [name, einheiten] = z.replace('*', '').split(':'), [s, p] = name.split('/').map(x => x.trim());
  return { id: 'k:' + (p || s).toLowerCase(), g, s, p: p || s, u: einheiten.split(',').map(e => e.trim()), v }; // v: Vorrat, immer zu Hause
}));
const imKatalog = id => katalog.some(z => z.id === id);
const mitEinheiten = z => z.u.every(e => Object.hasOwn(EINHEITEN, e)) ? z : { ...z, u: z.u.filter(e => Object.hasOwn(EINHEITEN, e)).concat(z.u.some(e => Object.hasOwn(EINHEITEN, e)) ? [] : 'Stück') }; // ohne gelöschte Einheiten
const alleZutaten = () => [...katalog.filter(z => !zGeloescht.includes(z.id)).map(z => zGeaendert.find(x => x.id === z.id) || z), ...zGeaendert.filter(z => !imKatalog(z.id))].map(mitEinheiten);
const findeZutat = name => alleZutaten().find(z => gleich(z.s, name) || gleich(z.p, name));
function wert(t) { // Zahlwert, um zwischen Einzahl und Mehrzahl zu wählen
  const l = t.split('–').at(-1), b = { '¼': .25, '½': .5, '¾': .75, '⅓': .33, '⅔': .67 }[l.at(-1)] || 0;
  return (parseFloat(l.replace(',', '.')) || 0) + b;
}
function zerlege(zeile, g) {
  const t = zeile.match(MENGE), a = t && t[1].match(/^(.*[\d¼½¾⅓⅔])\s*(\D*)$/), name = t ? t[2] : zeile, k = findeZutat(name);
  const e = a && a[2] ? Object.keys(EINHEITEN).find(x => EINHEITEN[x].includes(a[2].trim())) : 'Stück';
  if (!e) return { g, s: zeile, p: zeile, u: [], m: '', e: 'Stück' };
  return { g, s: k ? k.s : name, p: k ? k.p : name, u: k ? k.u : [], m: a ? a[1] : '', e: a ? e : k ? k.u[0] : 'Stück' };
}
const leseListe = ing => Object.keys(GRUPPEN).flatMap(g => zeilen(ing[g]).map(z => zerlege(z, g)));

/* ---------- Mengen zusammenzählen und umrechnen ---------- */
function alsText(z) {
  if (!z.m) return z.p;
  const eins = wert(z.m) <= 1, e = EINHEITEN[z.e][eins ? 0 : 1];
  return [z.m, e, z.e === 'Stück' && eins ? z.s : z.p].filter(Boolean).join(' ');
}
function mitVerweisen(k, schon = []) { // alle Karten, die direkt oder über andere Karten gebraucht werden
  for (const v of verweise(k)) if (v !== k && !schon.includes(v)) { schon.push(v); mitVerweisen(v, schon); }
  return schon.filter(v => v !== k);
}
function zahlText(n) {
  const ganz = Math.floor(n + .005), rest = n - ganz, b = [[.25, '¼'], [.33, '⅓'], [.5, '½'], [.67, '⅔'], [.75, '¾']].find(([w]) => Math.abs(w - rest) < .015);
  return b ? (ganz || '') + b[1] : (Math.round(n * 100) / 100).toLocaleString('de', { useGrouping: false });
}
function sammle(karten) { // gleiche Zutat mit gleicher Einheit zusammenzählen
  const l = [];
  for (const z of karten.flatMap(k => leseListe(k.ing))) {
    const da = l.find(x => gleich(x.p, z.p) && (x.e === z.e || !x.m || !z.m));
    if (!da) l.push({ ...z });
    else if (!da.m) Object.assign(da, { m: z.m, e: z.e });
    else if (z.m) da.m = zahlText(wert(da.m) + wert(z.m));
  }
  const g = Object.keys(GRUPPEN); return l.sort((a, b) => g.indexOf(a.g) - g.indexOf(b.g));
}
/* Rechnet eine Zutat auf eine andere Personenzahl um. Gerundet wird so, wie man in der Küche abmisst. */
const VIERTEL = [0, .25, .33, .5, .67, .75, 1];
function runde(n, e) {
  if (e === 'g' || e === 'ml') return n >= 100 ? Math.round(n / 5) * 5 : Math.max(1, Math.round(n));
  if (e === 'kg' || e === 'l') return Math.round(n * 100) / 100;
  if (n >= 10) return Math.round(n);
  const ganz = Math.floor(n), rest = n - ganz;
  return Math.max(.25, ganz + VIERTEL.reduce((a, b) => Math.abs(b - rest) < Math.abs(a - rest) ? b : a));
}
function rechneUm(z, faktor) {
  if (!z.m || faktor === 1) return z;
  const ca = z.m.match(/^\D*(?=[\d¼½¾⅓⅔])/)[0]; // „ca. “ bleibt stehen
  let e = z.e, f = faktor; const teile = z.m.slice(ca.length).split('–').map(t => wert(t));
  if ((e === 'kg' || e === 'l') && teile[0] * f < 1 && EINHEITEN[e === 'kg' ? 'g' : 'ml']) { e = e === 'kg' ? 'g' : 'ml'; f *= 1000; } // 125 g statt 0,13 kg
  return { ...z, e, m: ca + [...new Set(teile.map(t => zahlText(runde(t * f, e))))].join('–') };
}
/* Zutaten eines Rezepts, wahlweise für andere Personen und mit den Zutaten verknüpfter Karten (mit: Kennungen) */
const faktorFuer = (k, personen) => k.p && personen ? personen / k.p : 1;
const mitZutaten = k => mitVerweisen(k).filter(v => leseListe(v.ing).length);
const zutatenListe = (k, { personen = 0, mit = [] } = {}) => sammle([k, ...mitZutaten(k).filter(v => mit.includes(v.id))]).map(z => rechneUm(z, faktorFuer(k, personen)));
