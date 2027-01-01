'use strict';
/* Bearbeitungsfassung: Ablage für alles, was Bilder enthält (Karten, Sets, Entwürfe). Wird nicht veröffentlicht.
   Der einfache Browserspeicher (localStorage) fasst nur etwa 5 MB, die Datenbank im Browser (IndexedDB) ein Vielfaches davon.
   Beim Start wird alles einmal geladen, danach liest und schreibt app.js ohne zu warten. app.js startet erst, wenn die Ablage bereit ist. */
const ablage = (() => {
  const MARKE = 'kochkarten.ablage'; // steht im einfachen Speicher, sobald die Datenbank gilt
  const ORTE = ['kochkarten.eigene.v1', 'kochkarten.geloescht.v1', 'kochkarten.sets.v1', 'kochkarten.entwuerfe.v1'];
  const werte = new Map(), offen = new Map(); // offen: noch nicht in der Datenbank
  let art = 'einfach', db = null, laeuft = false; // art: datenbank, einfach (zur Not wie früher) oder gesperrt (Karten sind da, lassen sich aber nicht lesen)

  const oeffne = () => new Promise((gut, schlecht) => {
    const uhr = setTimeout(() => schlecht(new Error('Zeit abgelaufen')), 5000), a = indexedDB.open('kochkarten', 1);
    a.onupgradeneeded = () => a.result.createObjectStore('daten');
    a.onsuccess = () => { clearTimeout(uhr); db = a.result; db.onclose = () => { db = null; }; db.onversionchange = () => { db?.close(); db = null; }; gut(); };
    a.onerror = a.onblocked = () => { clearTimeout(uhr); schlecht(a.error); };
  });
  const auftrag = (weise, tu) => new Promise((gut, schlecht) => { // ganz oder gar nicht
    const t = db.transaction('daten', weise), erg = tu(t.objectStore('daten'));
    t.oncomplete = () => gut(erg); t.onabort = t.onerror = () => schlecht(t.error);
  });
  /* Jedes Bild liegt einmal für sich unter „bild/<Kennung>“, in den Texten steht nur der Verweis „bild:<Kennung>“. So muss beim Speichern nicht jedes Mal alles neu geschrieben werden. */
  const kennungVon = new Map(), bilder = new Map(), knapp = new Map(); // Bild -> Kennung, Kennung -> Bild, Ort -> Text mit Verweisen
  const nurBilder = () => IDBKeyRange.bound('bild/', 'bild/\uffff');
  function kuerze(text) {
    return text.replace(/"(data:image\/[^"]+)"/g, (g, bild) => {
      let k = kennungVon.get(bild);
      if (!k) { k = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2); kennungVon.set(bild, k); bilder.set(k, bild); }
      return `"bild:${k}"`;
    });
  }
  async function trageEin(l) {
    for (const [ort, text] of l) if (text === null) knapp.delete(ort); else knapp.set(ort, kuerze(text));
    const benutzt = new Set([...knapp.values()].flatMap(text => [...text.matchAll(/"bild:([\w-]+)"/g)].map(t => 'bild/' + t[1])).filter(ort => bilder.has(ort.slice(5))));
    await auftrag('readwrite', o => {
      const q = o.getAllKeys(nurBilder()); // nachsehen statt merken: ein anderer Tab kann Bilder hinzugefügt oder entfernt haben
      q.onsuccess = () => {
        const da = new Set(q.result);
        for (const ort of benutzt) if (!da.has(ort)) o.put(bilder.get(ort.slice(5)), ort);
        for (const [ort] of l) if (knapp.has(ort)) o.put(knapp.get(ort), ort); else o.delete(ort);
        for (const ort of da) if (!benutzt.has(ort)) o.delete(ort);
      };
    });
  }
  async function liesAlle() {
    const [l, kennungen, inhalte] = await auftrag('readonly', o => [ORTE.map(ort => [ort, o.get(ort)]), o.getAllKeys(nurBilder()), o.getAll(nurBilder())]);
    kennungen.result.forEach((ort, i) => { const k = ort.slice(5), bild = inhalte.result[i]; bilder.set(k, bild); kennungVon.set(bild, k); });
    const da = new Map();
    for (const [ort, a] of l) if (typeof a.result === 'string') { knapp.set(ort, a.result); da.set(ort, a.result.replace(/"bild:([\w-]+)"/g, (g, k) => bilder.has(k) ? `"${bilder.get(k)}"` : g)); }
    return da;
  }

  async function starte() {
    let markiert = false; try { markiert = localStorage.getItem(MARKE) === 'datenbank'; } catch { }
    try {
      await oeffne(); let da = await liesAlle();
      const alt = ORTE.map(ort => [ort, localStorage.getItem(ort)]).filter(([, text]) => text !== null);
      if (!markiert || !da.size) { // Umzug: kopieren, zurücklesen, vergleichen
        const fehlt = alt.filter(([ort]) => !da.has(ort));
        if (fehlt.length) { await trageEin(fehlt); da = await liesAlle(); if (fehlt.some(([ort, text]) => da.get(ort) !== text)) throw new Error('Umzug unvollständig'); }
        try { localStorage.setItem(MARKE, 'datenbank'); } catch { for (const [ort] of alt) localStorage.removeItem(ort); localStorage.setItem(MARKE, 'datenbank'); } // alter Speicher randvoll
      } else for (const [ort] of alt) localStorage.removeItem(ort); // erst beim nächsten Start, wenn die Datenbank sicher funktioniert
      for (const [ort, text] of da) werte.set(ort, text);
      art = 'datenbank';
    } catch { db = null; art = markiert ? 'gesperrt' : 'einfach'; }
  }

  async function leere() { // schreibt alles Offene, Neues kommt in die nächste Runde
    if (laeuft) return; laeuft = true;
    while (offen.size) {
      const l = [...offen]; offen.clear();
      try { if (!db) await oeffne(); await trageEin(l); }
      catch {
        db = null; // Safari trennt die Verbindung manchmal, dann hilft neu öffnen
        try { await oeffne(); await trageEin(l); }
        catch { for (const [ort, text] of l) if (!offen.has(ort)) offen.set(ort, text); laeuft = false; ablage.beiFehler(); return; }
      }
    }
    laeuft = false; ablage.beiErfolg();
  }
  addEventListener('beforeunload', e => { if (offen.size || laeuft) e.preventDefault(); }); // dauert nur Millisekunden, hält aber auf, wenn etwas nicht gespeichert ist

  return {
    starte,
    get gesperrt() { return art === 'gesperrt'; },
    lies: ort => art === 'einfach' ? localStorage.getItem(ort) : werte.get(ort) ?? null,
    schreibe(ort, text) { // text null: löschen. Wirft einen Fehler, wenn sich nichts speichern lässt
      if (art === 'gesperrt') throw new Error('gesperrt');
      if (art === 'einfach') { if (text === null) localStorage.removeItem(ort); else localStorage.setItem(ort, text); return; }
      if (text === null) werte.delete(ort); else werte.set(ort, text);
      offen.set(ort, text); queueMicrotask(leere);
    },
    beiFehler() { }, beiErfolg() { } // setzt app.js
  };
})();
ablage.starte().finally(() => { const s = document.createElement('script'); s.src = 'app.js'; document.body.append(s); });
