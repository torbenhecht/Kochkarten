'use strict';
/* Kochmodus: ein Schritt nach dem anderen in großer Schrift, mit Zutaten, Timern und verknüpften Karten.
   Gehört zur Bearbeitungsfassung und zur öffentlichen Website. Aussehen: css/bereiche/kochen.css */

/* ---------- Text eines Schritts lesen ---------- */
/* Zeiten im Text: „30 Minuten“, „2–3 Minuten“, „20 bis 25 Min.“, „1 Stunde und 30 Minuten“, „eine halbe Stunde“. Bei einer Spanne klingelt es nach der kürzeren Zeit, dann schaut man nach. */
const ZAHLWORT = { ein: 1, eine: 1, einer: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwölf: 12, fünfzehn: 15, zwanzig: 20, dreißig: 30, halbe: .5, halben: .5, anderthalb: 1.5, eineinhalb: 1.5 };
const ZEIT_IM_TEXT = (() => {
  const zahl = `(?:\\d+(?:[.,]\\d+)?[¼½¾]?|[¼½¾]|(?:(?:einer|eine) (?=halben? |viertel))?(?:${Object.keys(ZAHLWORT).sort((a, b) => b.length - a.length).join('|')}|viertel))`;
  return new RegExp(`(?<![\\p{L}\\d.,])(${zahl})(?:\\s*(?:-|–|bis(?: zu)?)\\s*(${zahl}))?[\\s-]*(stunden?|std\\.?|h|minuten?|min\\.?|sekunden?|sek\\.?)(?!\\p{L})`, 'giu');
})();
function zahlAus(t) {
  t = t.toLowerCase().replace(/^eine?r? (?=halb|viertel)/, '');
  if (t === 'viertel') return .25;
  return ZAHLWORT[t] ?? wert(t.replace('.', ','));
}
function zeitenIn(text) { // Sekunden; was direkt zusammengehört („1 Stunde und 30 Minuten“), wird ein Timer
  const l = [];
  for (const m of text.matchAll(ZEIT_IM_TEXT)) {
    const e = m[3].toLowerCase(), mal = /^(st|h)/.test(e) ? 3600 : e.startsWith('m') ? 60 : 1, s = Math.round(zahlAus(m[1]) * mal), davor = l.at(-1);
    if (!s || s > 86400) continue;
    if (davor?.mal === 3600 && mal === 60 && /^\s*(und|,)?\s*$/.test(text.slice(davor.ende, m.index))) { davor.s += s; davor.ende = m.index + m[0].length; continue; }
    l.push({ s, mal, ende: m.index + m[0].length });
  }
  return [...new Set(l.map(z => z.s))].slice(0, 4);
}
const zeitText = s => s < 60 ? `${s} Sek` : s < 3600 ? `${zahlText(s / 60)} Min` : `${Math.floor(s / 3600)} Std${s % 3600 ? ` ${Math.round(s % 3600 / 60)} Min` : ''}`;
const uhrText = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].filter((n, i) => i || n).map((n, i) => i ? String(n).padStart(2, '0') : n).join(':');

/* Zutaten, die in einem Schritt vorkommen: „Knoblauch“ findet „Knoblauchzehen“, „Mehl“ findet „Weizenmehl“, „Zitronensaft“ findet „Zitronen“.
   Gibt es ein Wort genau so als Zutat, zählt nur diese: „Zucker“ findet dann nicht auch „Puderzucker“. */
const stamm = w => { w = w.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u'); return w.length > 3 ? w.replace(/(ern|en|er|n|e|(?<!s)s)$/, '') : w; };
const ANHANG = /^(n|en)?(zeh|saft|schal|abrieb|nuss|pulv|kern|blatt|zweig|stang|knoll|wurfel|scheib|filet)$/;
/* Andere Wörter für dieselbe Zutat. Im Text steht „Eigelb“, in der Liste „Eier“. Hier lassen sich weitere Reihen ergänzen. */
const GLEICHES = [['Ei', 'Eigelb', 'Eigelbe', 'Eiweiß', 'Eiweiße', 'Eiklar', 'Eischnee', 'Eidotter', 'Dotter'], ['Sesampaste', 'Sesammus', 'Tahin', 'Tahini', 'Tahina'], ['Öl', 'Bratöl', 'Frittieröl', 'Speiseöl'],
  ['Sahne', 'Schlagsahne', 'Rahm', 'Obers', 'Schlagobers'], ['Quark', 'Topfen'], ['Hackfleisch', 'Hack', 'Faschiertes'], ['Kartoffel', 'Erdapfel', 'Erdäpfel'], ['Tomate', 'Paradeiser'], ['Aubergine', 'Melanzani'],
  ['Möhre', 'Karotte'], ['Frühlingszwiebel', 'Lauchzwiebel', 'Jungzwiebel'], ['Champignon', 'Champignons', 'Pilz'], ['Hefe', 'Germ'], ['Puderzucker', 'Staubzucker'], ['Blumenkohl', 'Karfiol'], ['Brühe', 'Bouillon', 'Suppenwürfel'], ['Muskat', 'Muskatnuss'],
  ['Mais', 'Kukuruz'], ['Pfifferling', 'Eierschwammerl'], ['Aprikose', 'Marille'], ['Pflaume', 'Zwetschge', 'Zwetschke'], ['Rosenkohl', 'Kohlsprossen'], ['Johannisbeere', 'Ribisel'], ['Meerrettich', 'Kren']].map(l => l.map(w => stamm(w)));
const woerter = t => t.match(/\p{Lu}\p{L}+/gu) || [];
function zutatenIm(text, l) {
  if (/^alle zutaten/i.test(text)) return l;
  const namen = l.map(z => [...new Set([z.s, z.p].flatMap(n => woerter(n.split(/ (?:vom|von|mit|aus|in) /)[0]).map(stamm)))]), treffer = new Set();
  for (const w of new Set(woerter(text).filter(w => w.length > 3 || /^(öl|ei)$/i.test(w)).map(stamm))) {
    if (w === 'gewurz') l.forEach((z, i) => { if (z.g === 'gewuerze') treffer.add(i); }); // „mit den Gewürzen mischen“
    for (const x of [w, ...GLEICHES.filter(r => r.includes(w)).flat()]) { // zuerst das Wort selbst, dann die anderen Wörter dafür
      const passt = n => x.startsWith(n) && ANHANG.test(x.slice(n.length)) || n.startsWith(x) && ANHANG.test(n.slice(x.length)) || x !== 'ei' && n.endsWith(x);
      const genau = namen.some(n => n.includes(x)), da = namen.flatMap((n, i) => (genau ? n.includes(x) : n.some(passt)) ? [i] : []);
      da.forEach(i => treffer.add(i)); if (da.length) break;
    }
  }
  return l.filter((z, i) => treffer.has(i));
}

/* ---------- Zustand ----------
   Liegt auch im Speicher dieses Tabs, damit nach dem Neuladen alles noch da ist. Das Handy lädt Seiten im Hintergrund manchmal neu. */
const KOCHSPEICHER = 'kochkarten.kochen';
let koch = null; // id, f: Umrechnung auf die Personen, personen, mit, ab: abgehakte Zutaten, fertig: erledigte Karten, timer, stapel: offene Karten mit Schritt (0 = Zutaten)
const sichereKoch = () => { try { if (koch) sessionStorage.setItem(KOCHSPEICHER, JSON.stringify({ ...koch, zeit: Date.now() })); else sessionStorage.removeItem(KOCHSPEICHER); } catch { } };
const kochSchritte = k => zeilen(k.steps);
const kochZutaten = k => sammle([k]).map(z => rechneUm(z, koch.f));
const laeuft = () => koch.timer.some(t => !t.um);

function starteKochen(k) {
  const w = wahlFuer(k);
  koch = { id: k.id, f: faktorFuer(k, w.personen), personen: w.personen, mit: w.mit, ab: [], fertig: [], timer: [], stapel: [{ id: k.id, s: zutatenListe(k, w).length ? 0 : 1 }] };
  oeffneKochen();
}
function oeffneKochen() {
  $('#kochen').showModal(); if (!history.state?.koch) history.pushState({ koch: 1 }, '');
  haltWach(); maleKochen(); takte();
}
function setzeKochenFort() { // nach dem Neuladen der Seite
  if (!$('#kochen') || $('#kochen').open) return;
  let alt = null; try { alt = JSON.parse(sessionStorage.getItem(KOCHSPEICHER)); } catch { }
  if (!alt || !Array.isArray(alt.stapel) || !alt.stapel.length || !Array.isArray(alt.timer) || !(Date.now() - alt.zeit < 432e5) || alt.stapel.some(x => !finde(x.id)) || aktuell()?.id !== alt.id) return;
  koch = alt; oeffneKochen();
}
function schliesseKochen() { if ($('#ko-ende').open) $('#ko-ende').close(); $('#kochen').close(); }
function beendeKochen() { // mit laufendem Timer erst nachfragen
  if (koch && laeuft()) $('#ko-ende').showModal(); else schliesseKochen();
}

/* ---------- Anzeige ---------- */
const kochListe = l => Object.entries(GRUPPEN).map(([g, name]) => {
  const t = l.filter(z => z.g === g);
  return t.length ? `<section><h3>${esc(name)}</h3>${t.map(z => { const n = z.p.toLowerCase(), id = 'ko-z-' + esc(n.replace(/[^\p{L}\d]+/gu, '-')) + '-' + esc(z.e.replace(/\W/g, '')); return `<label class="haken" for="${id}"><input type="checkbox" id="${id}" data-kozutat="${esc(n)}"${koch.ab.includes(n) ? ' checked' : ''} autocomplete="off"><span>${esc(z.p)}</span><b>${esc(mengeText(z))}</b></label>`; }).join('')}</section>` : '';
}).join('');
function maleKochen(fokus = true) {
  const oben = koch.stapel.at(-1), k = finde(oben.id), l = kochSchritte(k), haupt = koch.stapel.length === 1; oben.s = Math.min(Math.max(oben.s, haupt ? 0 : 1), l.length);
  const s = oben.s, liste = !s, d = $('#kochen'), zurueckZu = haupt ? null : finde(koch.stapel.at(-2).id);
  if (d.dataset.farbe !== k.cat || !$('.ko-rand')) { // iOS färbt die Statusleiste nach dem obersten festen Element und liest die Farbe nur neu, wenn es ein anderes ist
    d.dataset.farbe = k.cat; $('.ko-rand')?.remove();
    const rand = document.createElement('div'); rand.className = 'ko-rand'; d.prepend(rand);
  }
  $('#ko-titel').textContent = k.name; $('#ko-stand').textContent = liste ? 'Zutaten' : `Schritt ${s} von ${l.length}`;
  $('#ko-weg').innerHTML = l.map((_, i) => `<span${!liste && i < s ? ' class="an"' : ''}></span>`).join('');
  const inhalt = $('#ko-inhalt');
  if (liste) {
    const z = zutatenListe(k, koch), personen = k.p ? koch.personen : 0;
    inhalt.innerHTML = `<div class="ko-liste"><h2>Das brauchst du${personen ? `<span class="personen">${PERSON}<span class="vh">für Personen: </span>${personen}</span>` : ''}</h2><p>Hake ab, was schon bereitliegt.</p>${kochListe(z)}${!wach.geht ? '<p class="klein">Dieser Browser kann den Bildschirm nicht anlassen. Stell ihn am Gerät selbst auf eine längere Zeit.</p>' : ''}</div>`;
  } else {
    const roh = l[s - 1], text = roh.replace(/\[([^\]]+)\]/g, '$1'), zutaten = kochZutaten(k), hier = zutatenIm(text, zutaten), karten = verweise({ steps: roh }).filter(v => v.id !== k.id && !koch.stapel.some(x => x.id === v.id) && kochSchritte(v).length);
    const ofen = ofenChips(ofenFuer(l, s - 1));
    const schonDa = new Set(l.slice(0, s - 1).flatMap(t => zutatenIm(t.replace(/[[\]]/g, ''), zutaten))), menge = z => z.m && !schonDa.has(z); // die Menge steht nur beim ersten Mal, danach ist es dieselbe Zutat
    inhalt.innerHTML = `<div class="ko-schritt"><p class="ko-text${text.length > 320 ? ' lang' : text.length > 170 ? ' mittel' : ''}">${roh.split(/\[([^\]]+)\]/).map((t, i) => i % 2 ? `<b>${esc(t)}</b>` : esc(t)).join('')}</p>
${ofen ? `<ul class="ko-hier" aria-label="Backofen">${ofen}</ul>` : ''}
${hier.length ? `<ul class="ko-hier" aria-label="Zutaten für diesen Schritt">${hier.map(z => `<li>${menge(z) ? `<b>${esc(mengeText(z))}</b> ` : ''}${esc(z.m && z.e === 'Stück' && wert(z.m) <= 1 ? z.s : z.p)}</li>`).join('')}</ul>` : ''}
${koch.f !== 1 && MENGE_IM_TEXT.test(text) ? `<p class="klein">Mengen im Text gelten für ${k.p} ${k.p === 1 ? 'Person' : 'Personen'}.</p>` : ''}
${karten.length ? `<div class="ko-knoepfe">${karten.map(v => `<button class="btn hell" type="button" data-kokarte="${esc(v.id)}">${mini(v)}<span>${esc(v.name)} ${koch.fertig.includes(v.id) ? 'ist fertig ✓' : 'zubereiten'}</span></button>`).join('')}</div>` : ''}
${zeitenIn(text).length ? `<div class="ko-knoepfe">${zeitenIn(text).map(t => { const an = koch.timer.some(x => x.id === k.id && x.s === s && x.dauer === t && !x.um); return `<button class="btn hell" type="button" data-kotimer="${t}"${an ? ' disabled' : ''}>${WECKER}<span>${an ? `${zeitText(t)} läuft` : `Timer ${zeitText(t)}`}</span></button>`; }).join('')}</div>` : ''}
${s === l.length ? zeilen(k.info || '').map(z => `<p class="info">${esc(z)}</p>`).join('') : ''}</div>`;
  }
  $('#ko-zurueck').hidden = liste && haupt;
  $('#ko-weiter').textContent = !s ? 'Los geht’s' : s < l.length ? 'Weiter' : haupt ? 'Fertig' : `Fertig, zurück zu ${zurueckZu.name}`;
  if (s === 1 && haupt && !zutatenListe(k, koch).length) $('#ko-zurueck').hidden = true;
  maleTimer(); sichereKoch();
  if (fokus) { inhalt.scrollTop = 0; inhalt.focus({ preventScroll: true }); }
}
function weiter() {
  const oben = koch.stapel.at(-1);
  if (oben.s < kochSchritte(finde(oben.id)).length) oben.s++;
  else if (koch.stapel.length > 1) { if (!koch.fertig.includes(oben.id)) koch.fertig.push(oben.id); koch.stapel.pop(); }
  else return beendeKochen();
  maleKochen();
}
function zurueck() {
  const oben = koch.stapel.at(-1);
  if (koch.stapel.length > 1 && oben.s < 2) koch.stapel.pop();
  else if (oben.s) oben.s--;
  maleKochen();
}

/* ---------- Timer ----------
   Gerechnet wird mit der Uhrzeit, so stimmt es auch, wenn das Handy die Seite zwischendurch anhält. */
const WECKER = '<svg class="ko-wecker" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.500V13l3 2M5 3.500 2.500 6M19 3.500 21.500 6M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z"/></svg>'.replaceAll('.500', '.5');
let takt = 0, ton = null, klang = 0;
function starteTimer(sekunden) {
  const { id, s } = koch.stapel.at(-1); bereiteTon();
  koch.timer.push({ nr: Date.now(), id, s, dauer: sekunden, ende: Date.now() + sekunden * 1000, um: false });
  const g = document.activeElement?.dataset?.kotimer; maleKochen(false); if (g) $('#ko-inhalt').focus({ preventScroll: true }); takte();
}
function maleTimer() {
  const box = $('#ko-timer'), ort = t => `${finde(t.id)?.name || ''}, Schritt ${t.s}`;
  box.hidden = !koch.timer.length;
  box.innerHTML = koch.timer.map(t => t.um
    ? `<div class="ko-uhr um" role="alert"><span><b>Zeit um</b> ${esc(ort(t))}</span><button class="btn hell" type="button" data-koplus="${t.nr}">+1 Min</button><button class="btn dunkel" type="button" data-kostopp="${t.nr}">Stopp</button></div>`
    : `<div class="ko-uhr"><button type="button" data-kozu="${t.nr}"><b data-uhr="${t.nr}">${uhrText(rest(t))}</b><span>${esc(ort(t))}</span></button><button class="zu" type="button" data-kostopp="${t.nr}" aria-label="Timer für ${esc(ort(t))} löschen">${KREUZ}</button></div>`).join('');
}
const rest = t => Math.max(0, Math.ceil((t.ende - Date.now()) / 1000));
function takte() {
  clearInterval(takt); takt = 0; if (!koch?.timer.length) return klingle(false);
  const tick = () => {
    let neu = false;
    for (const t of koch.timer) if (!t.um && Date.now() >= t.ende) { t.um = neu = true; }
    if (neu) { maleKochen(false); } else for (const t of koch.timer) { const b = $(`#ko-timer [data-uhr="${t.nr}"]`); if (b) b.textContent = uhrText(rest(t)); }
    klingle(koch.timer.some(t => t.um && Date.now() - t.ende < 3e5)); // höchstens fünf Minuten lang
  };
  tick(); takt = setInterval(tick, 250);
}
function bereiteTon() { // Browser erlauben Ton nur nach einem Antippen
  try { ton ||= new AudioContext(); if (ton.state !== 'running') ton.resume().catch(() => { }); } catch { }
}
function klingle(an) {
  if (!an) { if (klang) { clearInterval(klang); klang = 0; navigator.vibrate?.(0); try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { } } return; }
  if (klang) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } // iPhone: auch hörbar, wenn es auf lautlos steht
  const laeute = () => {
    navigator.vibrate?.([250, 120, 250]); if (ton?.state !== 'running') { ton?.resume?.().catch(() => { }); return; }
    for (const [i, hz] of [880, 1109, 1319].entries()) {
      const o = ton.createOscillator(), g = ton.createGain(), t = ton.currentTime + i * .22;
      o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .5);
      o.connect(g).connect(ton.destination); o.start(t); o.stop(t + .55);
    }
  };
  laeute(); klang = setInterval(laeute, 1800);
}

/* ---------- Bildschirm anlassen ---------- */
const wach = { geht: 'wakeLock' in navigator, sperre: null };
async function haltWach() {
  if (!wach.geht || wach.sperre && !wach.sperre.released || document.visibilityState !== 'visible') return;
  try { wach.sperre = await navigator.wakeLock.request('screen'); if (!koch) lassSchlafen(); } catch { } // z. B. im Stromsparmodus
}
function lassSchlafen() { wach.sperre?.release().catch(() => { }); wach.sperre = null; }
document.addEventListener('visibilitychange', () => { if (koch) { haltWach(); takte(); } }); // der Browser gibt ihn frei, wenn man kurz woanders ist

/* ---------- Ereignisse ---------- */
if ($('#kochen')) {
  const d = $('#kochen');
  d.addEventListener('close', () => { koch = null; clearInterval(takt); klingle(false); lassSchlafen(); sichereKoch(); if (history.state?.koch) history.back(); });
  d.addEventListener('cancel', e => { if (e.target !== d) return; e.preventDefault(); beendeKochen(); }); // Esc
  /* Die Zurück-Taste geht erst aus einer verknüpften Karte heraus und beendet dann den Kochmodus */
  addEventListener('popstate', () => {
    if (!d.open || history.state?.koch) return;
    if ($('#ko-ende').open) { $('#ko-ende').close(); history.pushState({ koch: 1 }, ''); }
    else if (koch.stapel.length > 1) { koch.stapel.pop(); history.pushState({ koch: 1 }, ''); maleKochen(); }
    else if (laeuft()) { history.pushState({ koch: 1 }, ''); beendeKochen(); }
    else schliesseKochen();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const t = b.dataset;
    if ('kochen' in t) return starteKochen(aktuell());
    if (!koch) return; if (koch.timer.length) bereiteTon();
    const uhr = nr => koch.timer.find(x => x.nr === +nr);
    if (b.id === 'ko-weiter') weiter();
    else if (b.id === 'ko-zurueck') zurueck();
    else if (b.id === 'ko-zu') beendeKochen();
    else if (b.id === 'ko-ja') schliesseKochen();
    else if (t.kokarte) { koch.stapel.push({ id: t.kokarte, s: 1 }); maleKochen(); }
    else if (t.kotimer) starteTimer(+t.kotimer);
    else if (t.kostopp) { koch.timer = koch.timer.filter(x => x.nr !== +t.kostopp); maleKochen(false); takte(); $('#ko-inhalt').focus({ preventScroll: true }); }
    else if (t.koplus) { const x = uhr(t.koplus); x.um = false; x.ende = Date.now() + 60000; maleKochen(false); takte(); $('#ko-inhalt').focus({ preventScroll: true }); }
    else if (t.kozu) { // zum Schritt springen, zu dem der Timer gehört
      const x = uhr(t.kozu), i = koch.stapel.findIndex(y => y.id === x.id);
      if (i < 0) koch.stapel.push({ id: x.id, s: x.s }); else { koch.stapel.length = i + 1; koch.stapel[i].s = x.s; }
      maleKochen();
    }
  });
  d.addEventListener('change', e => {
    const n = e.target.dataset.kozutat; if (!n) return;
    koch.ab = e.target.checked ? [...koch.ab, n] : koch.ab.filter(x => x !== n); sichereKoch();
  });
  d.addEventListener('keydown', e => {
    if ($('#ko-ende').open || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); const o = koch.stapel.at(-1); if (o.s < kochSchritte(finde(o.id)).length) weiter(); }
    else if (e.key === 'ArrowLeft' && !$('#ko-zurueck').hidden) { e.preventDefault(); zurueck(); }
  });
  /* Wischen blättert. Am Rand nicht, dort geht der Browser selbst zurück. Der letzte Wisch beendet nichts aus Versehen. */
  let von = null; const inhalt = $('#ko-inhalt');
  inhalt.addEventListener('touchstart', e => { const t = e.touches[0]; von = e.touches.length === 1 && t.clientX > 24 && t.clientX < innerWidth - 24 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
  inhalt.addEventListener('touchend', e => {
    if (!von) return; const t = e.changedTouches[0], x = t.clientX - von.x, y = t.clientY - von.y, o = koch.stapel.at(-1); von = null;
    if (Math.abs(x) < 60 || Math.abs(x) < 2 * Math.abs(y)) return;
    if (x < 0 && o.s < kochSchritte(finde(o.id)).length) weiter(); else if (x > 0 && !$('#ko-zurueck').hidden) zurueck();
  }, { passive: true });
  setzeKochenFort();
}
