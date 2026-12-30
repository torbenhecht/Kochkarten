'use strict';
/* Prüft alles, was von außen kommt (Browserspeicher, gespeicherte Dateien), und bringt es in eine sichere Form.
   Wird von der Bearbeitungsfassung und beim Erzeugen der öffentlichen Website benutzt, aber nicht veröffentlicht. */
/* Bringt Karten aus Speicher oder Sicherungsdatei in eine sichere Form. */
function pruefe(k) {
  if (!k || typeof k !== 'object' || !String(k.name || '').trim()) return null;
  const zahl = v => Math.min(2880, Math.max(0, Math.round(+v) || 0));
  const bild = String(k.bild || '');
  return {
    id: typeof k.id === 'string' && /^[a-z0-9-]{1,40}$/.test(k.id) ? k.id : neueId(),
    name: String(k.name).trim().slice(0, 40), sub: String(k.sub || '').trim().slice(0, 40),
    cat: Object.hasOwn(ARTEN, k.cat) ? k.cat : 'haupt', t: zahl(k.t), x: zahl(k.x), p: Math.min(99, zahl(k.p)),
    sym: Object.hasOwn(SYMBOLE, k.sym) ? k.sym : '', ern: ernaehrung(k),
    ing: pruefeZutaten(k.ing), steps: String(k.steps || ''), info: String(k.info || ''),
    bild: /^(data:image\/(png|webp|jpeg);base64,|bilder\/[\w.-]+$)/.test(bild) ? bild : '',
    breite: +k.breite ? Math.min(95, Math.max(30, +k.breite)) : 0, dreh: Math.min(180, Math.max(-180, +k.dreh || 0))
  };
}
/* Sets: Farben als #rrggbb. Kennungen von Karten bleiben auch stehen, wenn es die Karte gerade nicht gibt, dann passt es nach „Rückgängig“ wieder. */
const SET_GRUND = '#1f2a52', SET_SCHRIFT = '#fbc250'; // Vorschlag beim Anlegen
function pruefeSet(s) {
  if (!s || typeof s !== 'object' || !String(s.name || '').trim()) return null;
  const hex = (f, sonst) => /^#[0-9a-f]{6}$/i.test(f) ? f.toLowerCase() : sonst, bild = String(s.bild || '');
  return {
    id: typeof s.id === 'string' && /^set-[a-z0-9-]{1,40}$/.test(s.id) ? s.id : 'set-' + neueId(),
    name: String(s.name).trim().slice(0, 40), text: String(s.text || '').trim().slice(0, 400), titel: !!s.titel, rubrik: kennung(s.rubrik) ? s.rubrik : '',
    bild: /^(data:image\/(png|webp|jpeg);base64,|bilder\/[\w.-]+$)/.test(bild) ? bild : '', grund: hex(s.grund, SET_GRUND), schrift: hex(s.schrift, SET_SCHRIFT),
    karten: (Array.isArray(s.karten) ? s.karten : []).filter((id, i, l) => typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id) && l.indexOf(id) === i)
  };
}
/* Zutaten liegen je Gruppe vor. Ältere Karten und Sicherungen haben nur einen Text, der wird hier einsortiert. */
const ERKENNEN = [
  ['vorrat', /tomatenmark|sugo|passiert|gehackte tomaten|kokosmilch|erdnussbutter|\bdosen?\b|kichererbsen|linsen|bohnen|zucker(?!schote)|honig|senf|ketchup|mayo|sojaso|backpulver|natron|hefe|vanille|schokolade|kakao|nüsse|mandeln|kerne|kapern|oliven(?!öl)|tofu/],
  ['kraeuter', /petersilie|basilikum|dill|schnittlauch|koriander(?!samen)|rosmarin|thymian|oregano|majoran|minze|salbei|estragon|kräuter/],
  ['gewuerze', /salz|pfeffer(?!oni)|muskat|paprikapulver|kümmel|curry|kurkuma|zimt|nelke|lorbe|chilipulver|chiliflocken|gewürz|garam|koriandersamen|sternanis|safran|pulver/],
  ['fluessig', /öl(?![a-zäöü])|essig|wasser|wein(?!traube)|saft|brühe|fond|bier/],
  ['milch', /milch|butter(?!nut)|käse|joghurt|quark|sahne|schmand|crème|creme|parmesan|mozz?arella|feta|gouda|ricotta|mascarpone|(^|\s)(ei|eier|eigelb|eiweiß)(?![a-zäöü])/],
  ['fleisch', /hack|fleisch(?!tomate)|rind|schwein|hähnchen|huhn|hühn|pute|lamm|speck|schinken|wurst|salami|lachs|fisch|garnele|shrimp|muschel|kabeljau/],
  ['getreide', /mehl|(^|\s|[a-zäöü])reis(?![a-zäöü])|nudel|pasta|spaghetti|penne|lasagneplatten|brot|brötchen|toast|haferflocken|couscous|bulgur|grieß|polenta|quinoa|stärke/],
];
function sortiereZutaten(text) {
  const o = {};
  for (const z of zeilen(text)) {
    const g = (ERKENNEN.find(([, muster]) => muster.test(z.toLowerCase())) || ['gemuese'])[0];
    o[g] = o[g] ? o[g] + '\n' + z : z;
  }
  return o;
}
function pruefeZutaten(ing) {
  if (!ing || typeof ing !== 'object') return sortiereZutaten(ing);
  return Object.fromEntries(Object.keys(GRUPPEN).filter(g => typeof ing[g] === 'string' && ing[g].trim()).map(g => [g, ing[g]]));
}
function neueId() { return 'e-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/* ---------- Einheiten und Symbole ----------
   Ausgangspunkt sind zutaten.js und karten.js. EINHEITEN und SYMBOLE enthalten immer den aktuellen Stand.
   Die Kennung bleibt beim Umbenennen gleich. */
const E_START = { ...EINHEITEN }, S_START = { ...SYMBOLE }, R_START = { ...ERNAEHRUNG }, T_START = { ...RUBRIKEN };
let eGeaendert = [], eGeloescht = [], sGeaendert = [], sGeloescht = []; // eGeaendert: { id, s, p }, sGeaendert: { id, name, bild }
const kennung = id => typeof id === 'string' && /^[a-zA-Z0-9äöüßÄÖÜ-]{1,40}$/.test(id);
const alleEinheiten = () => Object.keys(EINHEITEN).map(id => id === 'Stück' ? { id, s: id, p: id, fest: true } : { id, s: EINHEITEN[id][0], p: EINHEITEN[id][1] });
const alleSymbole = () => Object.keys(SYMBOLE).filter(Boolean).map(id => ({ id, name: SYMBOLE[id], bild: sGeaendert.find(x => x.id === id)?.bild || '' }));
function setze(ziel, start, neu, weg) { for (const k in ziel) delete ziel[k]; Object.assign(ziel, start, neu); for (const k of weg) delete ziel[k]; }
function baueEinheiten() {
  setze(EINHEITEN, E_START, Object.fromEntries(eGeaendert.map(z => [z.id, [z.s, z.p]])), eGeloescht);
  baueMenge();
}
function baueSymbole() {
  setze(SYMBOLE, S_START, Object.fromEntries(sGeaendert.map(z => [z.id, z.name])), sGeloescht);
  eigeneSymbole.clear(); for (const z of sGeaendert) if (z.bild) eigeneSymbole.add(z.id);
}
const symbolVorlagen = () => sGeaendert.filter(z => z.bild).map(z => `<symbol id="e-${z.id}" viewBox="0 0 14 14">${symbolMaske(z.id, z.bild)}</symbol>`).join('');
/* Ernährungsweisen: rGeaendert enthält { id, name, passt }, passt = Kennungen, die beim Filtern auch erscheinen */
let rGeaendert = [], rGeloescht = [];
const alleErnaehrungen = () => Object.entries(ERNAEHRUNG).map(([id, e]) => ({ id, name: e.name, passt: (e.passt || []).filter(x => Object.hasOwn(ERNAEHRUNG, x)) }));
const baueErnaehrung = () => setze(ERNAEHRUNG, R_START, Object.fromEntries(rGeaendert.map(z => [z.id, { name: z.name, passt: z.passt }])), rGeloescht);
function leseErnaehrung(j) {
  const l = Array.isArray(j?.geaendert) ? j.geaendert : [];
  return [l.filter(z => kennung(z?.id) && String(z.name || '').trim()).map(z => ({ id: z.id, name: String(z.name).trim().slice(0, 30), passt: (Array.isArray(z.passt) ? z.passt : []).filter(x => kennung(x) && x !== z.id) })),
    (Array.isArray(j?.geloescht) ? j.geloescht : []).filter(id => typeof id === 'string' && Object.hasOwn(R_START, id))];
}
/* Rubriken für Sets: tGeaendert enthält { id, name } */
let tGeaendert = [], tGeloescht = [];
const alleRubriken = () => Object.entries(RUBRIKEN).map(([id, r]) => ({ id, name: r.name }));
const baueRubriken = () => setze(RUBRIKEN, T_START, Object.fromEntries(tGeaendert.map(z => [z.id, { name: z.name }])), tGeloescht);
function leseRubriken(j) {
  const l = Array.isArray(j?.geaendert) ? j.geaendert : [];
  return [l.filter(z => kennung(z?.id) && String(z.name || '').trim()).map(z => ({ id: z.id, name: String(z.name).trim().slice(0, 20) })),
    (Array.isArray(j?.geloescht) ? j.geloescht : []).filter(id => typeof id === 'string' && Object.hasOwn(T_START, id))];
}
function leseEinheiten(j) {
  const l = Array.isArray(j?.geaendert) ? j.geaendert : [], text = t => String(t || '').trim().slice(0, 20);
  return [l.filter(z => kennung(z?.id) && z.id !== 'Stück' && text(z.s) && !/[\d¼½¾⅓⅔\[\]]/.test(text(z.s) + text(z.p))).map(z => ({ id: z.id, s: text(z.s), p: text(z.p) || text(z.s) })),
    (Array.isArray(j?.geloescht) ? j.geloescht : []).filter(id => id !== 'Stück' && Object.hasOwn(E_START, id))];
}
function leseSymbole(j) {
  const l = Array.isArray(j?.geaendert) ? j.geaendert : [], bild = b => /^data:image\/png;base64,[\w+/=]+$/.test(b) ? b : '';
  return [l.filter(z => kennung(z?.id) && String(z.name || '').trim() && (bild(z.bild) || Object.hasOwn(S_START, z.id))).map(z => ({ id: z.id, name: String(z.name).trim().slice(0, 30), bild: bild(z.bild) })),
    (Array.isArray(j?.geloescht) ? j.geloescht : []).filter(id => id && Object.hasOwn(S_START, id))];
}

/* ---------- Zutaten ---------- */
function pruefeZutat(z) { // auch für ältere Einträge der Form { n, g, e }
  if (!z || typeof z !== 'object') return null;
  const s = String(z.s || z.n || '').trim().slice(0, 40), p = String(z.p || '').trim().slice(0, 40) || s, u = (Array.isArray(z.u) ? z.u : [z.e]).filter((e, i, l) => Object.hasOwn(EINHEITEN, e) && l.indexOf(e) === i);
  if (!u.length && (Array.isArray(z.u) ? z.u : [z.e]).some(Boolean)) u.push('Stück'); // nur noch gelöschte Einheiten
  const v = typeof z.v === 'boolean' ? z.v : !!katalog.find(x => x.id === z.id)?.v;
  return s && u.length && Object.hasOwn(GRUPPEN, z.g) ? { id: typeof z.id === 'string' && z.id ? z.id.slice(0, 60) : neueId(), g: z.g, s, p, u, v } : null;
}
function leseZutaten(j) { // [geändert, gelöscht], aus Speicher oder Sicherung
  const l = Array.isArray(j) ? j : Array.isArray(j?.geaendert) ? j.geaendert : [];
  return [l.map(pruefeZutat).filter(Boolean), Array.isArray(j?.geloescht) ? j.geloescht.filter(imKatalog) : []];
}
