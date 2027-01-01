/* Baut aus den Rezepten die öffentliche Website in den Ordner „oeffentlich“.
   Aufruf: node website/bauen.mjs   (GitHub macht das bei jeder Änderung selbst, siehe ANLEITUNG.md)

   Zutaten:   index.html als Vorlage, karten.js, zutaten.js und naehrwerte.js als Ausgangspunkt, daten/rezepte.json mit deinen Änderungen
   Ergebnis:  Startseite, eine Seite je Rezept, Bilder, Sitemap. Editor und Einstellungen sind nicht enthalten.
   Adresse:   BASIS_URL, z. B. https://meine-domain.de. GitHub setzt sie automatisch. Ohne sie fehlen Sitemap und feste Adressen. */
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..'), ZIEL = join(WURZEL, 'oeffentlich');
const lies = pfad => readFileSync(join(WURZEL, pfad), 'utf8');
const schreibe = (pfad, inhalt) => { mkdirSync(dirname(join(ZIEL, pfad)), { recursive: true }); writeFileSync(join(ZIEL, pfad), inhalt); };
const abbruch = text => { console.error('Abgebrochen: ' + text); process.exit(1); };

const { name: SEITE, beschreibung: BESCHREIBUNG, autor: AUTOR, beiGoogle: GOOGLE, impressum: IMPRESSUM = {} } = JSON.parse(lies('website/angaben.json'));
let BASIS = (process.env.BASIS_URL || '').trim().replace(/\/+$/, '');
if (BASIS && !/^https?:\/\/[^\s"<>]+$/.test(BASIS)) abbruch(`BASIS_URL „${BASIS}“ ist keine Webadresse.`);
BASIS = BASIS.replace(/^http:/, 'https:');
/* Ohne Impressum geht die Website nicht online */
const fehlt = ['name', 'ort', 'email'].filter(f => !String(IMPRESSUM[f] || '').trim());
if (fehlt.length) abbruch(`In website/angaben.json fehlt unter „impressum“ noch: ${fehlt.join(', ')}.`);
if (!/^[^\s@"<>]+@[^\s@"<>]+\.[a-z]{2,}$/i.test(IMPRESSUM.email.trim())) abbruch(`Die E-Mail-Adresse „${IMPRESSUM.email}“ in website/angaben.json stimmt nicht.`);

/* ---------- Rezepte laden: derselbe Code wie im Browser, dieselben Prüfungen ---------- */
const welt = vm.createContext({ structuredClone, console });
const tu = (code, was = 'bauen.mjs') => vm.runInContext(code, welt, { filename: was });
for (const datei of ['karten.js', 'zutaten.js', 'naehrwerte.js', 'basis.js', 'pruefen.js']) tu(lies(datei), datei);
if (existsSync(join(WURZEL, 'daten/rezepte.json'))) {
  try { welt.STAND = JSON.parse(lies('daten/rezepte.json')); } catch { abbruch('daten/rezepte.json ist beschädigt. Speichere die Datei in der Bearbeitungsfassung noch einmal.'); }
  if (!Array.isArray(welt.STAND?.karten)) abbruch('daten/rezepte.json enthält keine Kochkarten.');
  tu(`[eGeaendert, eGeloescht] = leseEinheiten(STAND.einheiten); [sGeaendert, sGeloescht] = leseSymbole(STAND.symbole); [rGeaendert, rGeloescht] = leseErnaehrung(STAND.ernaehrung); [tGeaendert, tGeloescht] = leseRubriken(STAND.rubriken); baueEinheiten(); baueSymbole(); baueErnaehrung(); baueRubriken();
[zGeaendert, zGeloescht] = leseZutaten(STAND.zutaten);
geaendert = STAND.karten.map(pruefe).filter(Boolean); geloescht = (Array.isArray(STAND.geloescht) ? STAND.geloescht : []).filter(id => typeof id === 'string');
sets = (Array.isArray(STAND.sets) ? STAND.sets : []).map(pruefeSet).filter(Boolean);`);
}
tu('ordneEin()'); // Symbol und Ernährungsweise nach den Zutaten
for (const [name, zutaten] of tu('alle().map(k => [k.name, einordnung(k)]).filter(([, e]) => e && !e.klar).map(([n, e]) => [n, e.unklar.join(", ")])')) console.warn(`Hinweis: Bei „${name}“ ist noch nicht festgelegt, ob diese Zutaten vegan sind: ${zutaten}.`);
const karten = tu('alle()');
if (!karten.length) abbruch('Es gibt keine Karten.');
const { esc, zeilen, dauer, ganzerName } = tu('({ esc, zeilen, dauer, ganzerName })');

/* ---------- Adressen und Bilder ---------- */
const kurz = t => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
rmSync(ZIEL, { recursive: true, force: true }); mkdirSync(ZIEL, { recursive: true });
const vergeben = new Set();
function legeBildAb(bild, adresse, name) { // eigene Bilder als Datei; die Prüfsumme im Namen sorgt dafür, dass Browser neue Bilder sofort laden
  const daten = bild.match(/^data:image\/(png|webp|jpeg);base64,(.+)$/);
  if (daten) {
    const inhalt = Buffer.from(daten[2], 'base64'), datei = `bilder/${adresse}-${createHash('sha256').update(inhalt).digest('hex').slice(0, 8)}.${daten[1] === 'jpeg' ? 'jpg' : daten[1]}`;
    schreibe(datei, inhalt); return datei;
  }
  if (bild && !existsSync(join(WURZEL, bild))) { console.warn(`Hinweis: ${bild} fehlt, „${name}“ erscheint ohne Bild.`); return ''; }
  if (bild) { mkdirSync(join(ZIEL, 'bilder'), { recursive: true }); cpSync(join(WURZEL, bild), join(ZIEL, bild)); }
  return bild;
}
const fertig = karten.map(k => {
  const adresse = [kurz(k.name), kurz(ganzerName(k)), kurz(k.name + '-' + k.id)].find(a => a && !vergeben.has(a)) || k.id;
  vergeben.add(adresse);
  const bild = legeBildAb(k.bild || '', adresse, k.name);
  return { ...k, bild, url: `rezepte/${adresse}/` };
});
welt.FERTIG = fertig;
tu('geaendert = FERTIG; geloescht = KARTEN.map(k => k.id).filter(id => !FERTIG.some(k => k.id === id));');

/* Sets ohne Karten erscheinen nicht */
const setAdressen = new Set();
const fertigeSets = tu('sets.map(s => ({ ...s, karten: setKarten(s).map(k => k.id) }))').filter(s => s.karten.length).map(s => {
  const adresse = [kurz(s.name), kurz(s.name + '-' + s.id)].find(a => a && !setAdressen.has(a)) || s.id; setAdressen.add(adresse);
  return { ...s, bild: legeBildAb(s.bild, 'set-' + adresse, s.name), url: `sets/${adresse}/` };
});
welt.FERTIGE_SETS = fertigeSets; tu('sets = FERTIGE_SETS;');

/* ---------- Dateien für alle Seiten ---------- */
cpSync(join(WURZEL, 'schriften'), join(ZIEL, 'schriften'), { recursive: true });
for (const b of ['symbol.svg', 'app-symbol-180.png', 'app-symbol-192.png', 'app-symbol-512.png', 'app-symbol-maske.png']) cpSync(join(WURZEL, 'bilder', b), join(ZIEL, 'bilder', b)); // app-symbol: für den Home-Bildschirm
const KUECHE = 'kochkarten-kueche.pdf'; cpSync(join(WURZEL, 'website', KUECHE), join(ZIEL, KUECHE)); // Karte mit QR-Code zum Aufhängen, Vorlage: website/kueche.html
schreibe('app.webmanifest', JSON.stringify({ name: SEITE, start_url: './', display: 'standalone', icons: [[192, 192], [512, 512], ['maske', 512]].map(([name, n]) => ({ src: `bilder/app-symbol-${name}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: name === 'maske' ? 'maskable' : 'any' })) })); // damit Android und Chrome die Seite als App hinzufügen können. maske: mit mehr Rand für runde Symbole
for (const datei of ['start.js', 'basis.js', 'seite.js', 'kochen.js']) schreibe('js/' + datei, lies(datei));
const css = [...lies('style.css').matchAll(/@import url\("([^"]+)"\)/g)].map(m => lies(m[1]).replace(/url\((["']?)(?:\.\.\/)+schriften/g, 'url($1../schriften')).join('\n');
schreibe('css/kochkarten.css', css);
const alsJs = o => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
const auswahl = tu('({ ARTEN, RUBRIKEN, ERNAEHRUNG, GRUPPEN, EINHEITEN, SYMBOLE, SYMBOLE_EIGEN: [...eigeneSymbole], KATALOG: alleZutaten() })');
schreibe('js/daten.js', `'use strict';\n` + Object.entries({ ...auswahl, KARTEN: fertig, SETS: fertigeSets }).map(([n, w]) => `const ${n} = ${alsJs(w)};`).join('\n') + '\n');

/* ---------- Seiten ---------- */
const vorlage = lies('index.html').replace(/<!-- nur bearbeiten -->[\s\S]*?<!-- \/nur bearbeiten -->\n?/g, '').replace(/<!-- Bearbeitungsfassung[\s\S]*?-->\n/, '');
const nimm = (html, was) => html.replace(new RegExp(`<!-- ${was} -->[\\s\\S]*?<!-- /${was} -->\\n?`, 'g'), '');
const ersetze = (html, alt, neu) => { if (html.split(alt).length !== 2) abbruch(`In index.html fehlt „${alt.slice(0, 60)}“ oder kommt mehrfach vor.`); return html.replace(alt, () => neu); };
const benutzt = new Set(fertig.map(k => k.sym).filter(Boolean));
const SCHUTZ = `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'`;
const rechtliches = pfad => `<nav class="rechtliches" aria-label="Rechtliches"><a href="${pfad}impressum/">Impressum</a><a href="${pfad}datenschutz/">Datenschutz</a></nav>`;
/* schlicht: Textseite ohne Rezeptfarben, z. B. Impressum; set: das Set, wenn es eine Set-Seite ist
   pfad: Weg von der Seite zurück zur Startseite; ort: Adresse der Seite, null = nicht für Suchmaschinen */
function seite({ pfad, ort, titel, text, bild, daten, start, inhalt = '', art = 'haupt', kennung = '', schlicht = false, set = null }) {
  let h = nimm(vorlage, start ? 'rezept' : 'start');
  const welche = set ? tu('setFarbe')(set) : `data-farbe="${esc(art)}"`;
  if (!kennung) h = nimm(h, 'aktionen'); // teilen gibt es bei Rezepten und Sets, merken nur bei Rezepten
  if (set) h = nimm(h, 'merken');
  if (!fertigeSets.length) h = nimm(h, 'sets');
  h = h.replace(/<!-- \/?(start|rezept|aktionen|merken|sets) -->\n?/g, '');
  h = h.replace(/<symbol id="s-([\w-]+)"[\s\S]*?<\/symbol>\n?/g, (s, id) => benutzt.has(id) ? s : ''); // nur gebrauchte Symbole mitschicken
  h = ersetze(h, 'id="eigene-symbole" width="0" height="0" style="position:absolute" aria-hidden="true">', 'id="eigene-symbole" width="0" height="0" style="position:absolute" aria-hidden="true">' + tu('symbolVorlagen()'));
  const adresse = BASIS && ort !== null ? `${BASIS}/${ort}` : '';
  const kopf = [`<title>${esc(titel)}</title>`, `<meta name="description" content="${esc(text)}">`, ort === null || GOOGLE !== true ? '<meta name="robots" content="noindex">' : '',
    `<meta http-equiv="Content-Security-Policy" content="${SCHUTZ}">`, '<meta name="referrer" content="strict-origin-when-cross-origin">',
    adresse && `<link rel="canonical" href="${esc(adresse)}">`, `<meta property="og:site_name" content="${esc(SEITE)}">`, '<meta property="og:locale" content="de_DE">',
    `<meta property="og:type" content="${daten?.['@type'] === 'Recipe' ? 'article' : 'website'}">`, `<meta property="og:title" content="${esc(titel)}">`, `<meta property="og:description" content="${esc(text)}">`,
    adresse && `<meta property="og:url" content="${esc(adresse)}">`, BASIS && bild && `<meta property="og:image" content="${esc(`${BASIS}/${bild}`)}">`,
    start && `<meta name="apple-mobile-web-app-title" content="${esc(SEITE)}">`, // Name unter dem Symbol
    daten && `<script type="application/ld+json">${alsJs(daten)}</script>`].filter(Boolean).join('\n');
  h = h.replace(/<!-- kopf -->[\s\S]*?<!-- \/kopf -->/, () => kopf);
  h = ersetze(h, '<html lang="de">', `<html lang="de" data-pfad="${esc(pfad)}">`);
  h = ersetze(h, 'href="bilder/symbol.svg"', `href="${pfad}bilder/symbol.svg"`);
  h = ersetze(h, 'href="bilder/app-symbol-180.png">', `href="${pfad}bilder/app-symbol-180.png">\n<link rel="manifest" href="${pfad}app.webmanifest">`);
  h = ersetze(h, 'src="start.js"', `src="${pfad}js/start.js"`);
  h = ersetze(h, 'href="style.css"', `href="${pfad}css/kochkarten.css"`);
  h = ersetze(h, 'id="logo" href="#"', `id="logo" href="${pfad || './'}"`);
  if (start) h = ersetze(h, 'href="website/kochkarten-kueche.pdf"', `href="${KUECHE}"`);
  if (!start) {
    h = ersetze(h, 'id="nav-alle" href="#sammlung" hidden', `id="nav-alle" href="${pfad}#sammlung"`);
    if (kennung) h = ersetze(h, 'id="nav-aktionen" hidden', 'id="nav-aktionen"');
    if (!schlicht) h = ersetze(h, '<header class="band kopf">', `<header class="band kopf" ${welche}>`);
  }
  h = ersetze(h, '<section class="rezept" id="rezept" hidden></section>\n', schlicht ? `<section class="band textseite">${inhalt}</section>\n` : inhalt && `<section class="rezept${set ? ' setseite' : ''}" id="${set ? 'set' : 'rezept'}"${kennung && ` data-id="${esc(kennung)}"`} ${welche}>${inhalt}</section>\n`);
  if (start || schlicht) h = ersetze(h, '</main>\n', `</main>\n<footer class="band ende">${rechtliches(pfad)}</footer>\n`);
  return ersetze(h, '</body>', ['daten', 'basis', 'seite', ...(h.includes('data-kochen') ? ['kochen'] : [])].map(d => `<script src="${pfad}js/${d}.js"></script>\n`).join('') + '</body>').replace(/\n{2,}/g, '\n');
}
const mitPfad = (pfad, code) => { welt.WEG = pfad; return tu(`PFAD = WEG; ${code}`); };

/* Startseite */
const aufzaehlung = BASIS && fertig.length > 1 ? { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: fertig.map((k, i) => ({ '@type': 'ListItem', position: i + 1, url: `${BASIS}/${k.url}` })) } : null;
let start = seite({ pfad: '', ort: '', titel: SEITE + ' – Rezepte, die ineinandergreifen', text: BESCHREIBUNG, bild: fertig[0].bild, daten: aufzaehlung, start: true });
start = ersetze(start, 'id="faecher"></div>', 'id="faecher">' + mitPfad('', `faecherKarten().map(k => knopf(k, false)).join('')`) + '</div>');
if (fertigeSets.length) start = ersetze(start, 'id="schachteln"></div>', 'id="schachteln">' + mitPfad('', `sets.map(s => !rubrikTabs() || setRubrik(s) === standardRubrik() ? setKnopf(s) : setKnopf(s).replace('<a ', '<a hidden ')).join('')`) + '</div>');
if (tu('rubrikTabs()')) start = ersetze(start, 'aria-label="Sets nach Rubrik" hidden></div>', 'aria-label="Sets nach Rubrik">' + tu('rubrikTabs()') + '</div>');
start = ersetze(start, 'aria-live="polite"></div>', 'aria-live="polite">' + mitPfad('', `alle().map(k => '<div class="stueck">' + knopf(k) + '</div>').join('')`) + '</div>');
start = ersetze(start, 'aria-label="Kartenart"></div>', 'aria-label="Kartenart">' + tu(`artenChips('')`) + '</div>');
start = ersetze(start, '<select id="ern"></select>', '<select id="ern">' + tu('ernaehrungsWahl(true)') + '</select>');
schreibe('index.html', start);

/* Rezeptseiten */
const DIAET = { vegan: 'VeganDiet', vegetarisch: 'VegetarianDiet', glutenfrei: 'GlutenFreeDiet', halal: 'HalalDiet', koscher: 'KosherDiet' }; // was Google kennt, nach Namen
for (const k of fertig) {
  welt.K = k;
  const { zutaten, alle, weisen, art } = tu(`({ zutaten: Object.keys(GRUPPEN).flatMap(g => zeilen(K.ing[g])), alle: mitZutaten(K).length ? zutatenListe(K, { mit: mitZutaten(K).map(v => v.id) }).map(alsText) : null, weisen: ernaehrung(K), art: ARTEN[K.cat] })`);
  const diaeten = weisen.map(e => DIAET[auswahl.ERNAEHRUNG[e].name.toLowerCase()]).filter(Boolean);
  const schritte = zeilen(k.steps).map(z => z.replace(/\[([^\]]+)\]/g, '$1')), voll = ganzerName(k);
  const namen = tu('leseListe(K.ing).map(z => z.p)');
  const zeit = [k.t && `${dauer(k.t).join(' ')} Zubereitungszeit`, k.x && `${dauer(k.x).join(' ')} Wartezeit`].filter(Boolean).join(', ');
  let text = `${voll}${zeit ? ': ' + zeit : ''}.`;
  if (namen.length) { let mit = ''; for (const n of namen) { const mehr = mit ? `${mit}, ${n}` : n; if ((text + ' Mit ' + mehr + '.').length > 155) break; mit = mehr; } if (mit) text += ` Mit ${mit}.`; }
  const n = tu('naehrwerte(K)'), g = x => `${Math.round(x * 10) / 10} g`;
  if (n?.fehlt.length) console.warn(`Hinweis: „${voll}“ erscheint ohne Nährwerte, in naehrwerte.js fehlt: ${n.fehlt.join(', ')}.`);
  const daten = {
    '@context': 'https://schema.org', '@type': 'Recipe', name: voll, description: text, inLanguage: 'de',
    ...(k.bild && BASIS && { image: [`${BASIS}/${k.bild}`] }), ...(AUTOR && { author: { '@type': 'Person', name: AUTOR } }),
    recipeCategory: art, ...(k.t + k.x > 0 && { totalTime: `PT${k.t + k.x}M` }), ...(k.p > 0 && { recipeYield: `${k.p} ${k.p === 1 ? 'Person' : 'Personen'}` }),
    ...(weisen.length && { keywords: weisen.map(e => auswahl.ERNAEHRUNG[e].name).join(', ') }),
    ...(diaeten.length && { suitableForDiet: diaeten.map(d => 'https://schema.org/' + d) }),
    ...(n?.kcal && k.p > 0 && !n.fehlt.length && { nutrition: { '@type': 'NutritionInformation', servingSize: '1 Person', calories: `${Math.round(n.kcal)} kcal`, proteinContent: g(n.eiweiss), carbohydrateContent: g(n.kh), sugarContent: g(n.zucker), fatContent: g(n.fett), saturatedFatContent: g(n.gesaettigt), fiberContent: g(n.ballast) } }),
    recipeIngredient: alle || zutaten, // wie auf der Seite: mit den Zutaten verknüpfter Karten
    recipeInstructions: schritte.map(t => ({ '@type': 'HowToStep', text: t }))
  };
  schreibe(k.url + 'index.html', seite({ pfad: '../../', ort: k.url, titel: `${voll} – ${SEITE}`, text, bild: k.bild, daten, inhalt: mitPfad('../../', `rezeptSeite(K, '', ${JSON.stringify(rechtliches('../../'))})`), art: k.cat, kennung: k.id }));
}

/* Seiten der Sets */
for (const s of fertigeSets) {
  welt.S = s; const drin = tu('setKarten(S)');
  let text = zeilen(s.text).join(' ') || `Set mit ${tu('kartenZahl')(drin.length)}: ${drin.map(k => k.name).join(', ')}.`;
  if (text.length > 155) text = text.slice(0, 154).replace(/\s+\S*$/, '') + '…';
  const daten = BASIS && drin.length > 1 ? { '@context': 'https://schema.org', '@type': 'ItemList', name: s.name, itemListElement: drin.map((k, i) => ({ '@type': 'ListItem', position: i + 1, url: `${BASIS}/${k.url}` })) } : null;
  schreibe(s.url + 'index.html', seite({ pfad: '../../', ort: s.url, titel: `${s.name} – ${SEITE}`, text, bild: s.bild || drin.find(k => k.bild)?.bild, daten, inhalt: mitPfad('../../', `setSeite(S, '', ${JSON.stringify(rechtliches('../../'))})`), kennung: s.id, set: s }));
}

/* Impressum und Datenschutz: Texte in website/impressum.html und website/datenschutz.html, die Angaben dazu in angaben.json */
for (const [ort, titel] of [['impressum', 'Impressum'], ['datenschutz', 'Datenschutz']]) {
  const inhalt = lies(`website/${ort}.html`).replace(/\{\{(\w+)\}\}/g, (_, f) => esc(f === 'seite' ? SEITE : IMPRESSUM[f]?.trim() ?? abbruch(`Unbekannter Platzhalter {{${f}}} in website/${ort}.html.`)));
  schreibe(`${ort}/index.html`, seite({ pfad: '../', ort: null, titel: `${titel} – ${SEITE}`, text: `${titel} von ${SEITE}`, schlicht: true, inhalt }));
}

/* Seite nicht gefunden: kann unter jeder Adresse erscheinen, braucht deshalb einen festen Weg zur Startseite */
const fest = (BASIS ? new URL(BASIS).pathname.replace(/\/+$/, '') : '') + '/';
schreibe('404.html', seite({ pfad: fest, ort: null, titel: `Seite nicht gefunden – ${SEITE}`, text: 'Diese Seite gibt es nicht.',
  inhalt: `<div class="band r-in"><div class="d-name"><h1>Diese Karte gibt es nicht</h1></div><p>Vielleicht wurde sie umbenannt oder entfernt.</p>${rechtliches(fest)}</div>` }));

/* Für Suchmaschinen */
/* Solange beiGoogle auf false steht, bittet jede Seite Suchmaschinen, sie nicht aufzunehmen. robots.txt sperrt nichts, sonst könnten sie das nicht lesen. */
const SITEMAP = BASIS && GOOGLE === true;
if (SITEMAP) schreibe('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', ...fertigeSets.map(s => s.url), ...fertig.map(k => k.url)].map(u => `<url><loc>${esc(`${BASIS}/${u}`)}</loc></url>`).join('\n')}\n</urlset>\n`);
schreibe('robots.txt', `User-agent: *\nAllow: /\n${SITEMAP ? `Sitemap: ${BASIS}/sitemap.xml\n` : ''}`);
schreibe('.nojekyll', '');

console.log(`${fertig.length} ${fertig.length === 1 ? 'Rezept' : 'Rezepte'} gebaut für ${BASIS || 'eine Vorschau ohne feste Adresse'}:`);
for (const k of fertig) console.log(`  /${k.url}  ${ganzerName(k)}`);
for (const s of fertigeSets) console.log(`  /${s.url}  Set „${s.name}“, ${tu('kartenZahl')(s.karten.length)}`);
if (GOOGLE !== true) console.log('Suchmaschinen: noch nicht freigegeben (beiGoogle in website/angaben.json).');
if (!BASIS) console.log('Hinweis: Ohne BASIS_URL gibt es keine Sitemap.');
