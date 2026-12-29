# Kochkarten veröffentlichen

Es gibt zwei Fassungen:

- **Bearbeitungsfassung:** `index.html` auf deinem Mac. Hier legst du Rezepte an, änderst und löschst sie.
- **Öffentliche Website:** fertige Seiten, eine je Rezept. GitHub baut sie aus diesem Ordner. Bearbeiten kann dort niemand.

## Einmal einrichten

1. **Konto:** Leg auf github.com ein Konto an und schalte die Zwei-Faktor-Anmeldung ein. Wer in dein Konto kommt, kann die Website ändern.
2. **E-Mail schützen:** Auf GitHub unter „Settings > Emails“ den Haken bei „Keep my email addresses private“ setzen. Dort steht auch eine Ersatzadresse, die auf `@users.noreply.github.com` endet. Wähle sie in GitHub Desktop unter „Settings > Git“ aus, sonst steht deine echte Adresse öffentlich an jeder Änderung.
3. **Projekt:** Installiere GitHub Desktop (desktop.github.com) und melde dich an. Wähle „File > Add Local Repository“, dann diesen Ordner und „create a repository“.
4. **Ablauf aktivieren:** Die Datei `veroeffentlichen.yml` muss im Ordner `.github/workflows` liegen. Nur dort führt GitHub sie aus. (Erledigt)
5. **Impressum:** Trag in `website/angaben.json` unter `impressum` deinen Namen, deinen Wohnort (nur den Ort) und eine E-Mail-Adresse ein. Ohne diese Angaben bricht der Bau ab, und die Website geht nicht online. Die Texte stehen in `website/impressum.html` und `website/datenschutz.html`.
6. **Hochladen:** Klicke auf „Publish repository“ und nimm den Haken bei „Keep this code private“ weg. Mit einem kostenlosen Konto geht die Website nur mit einem öffentlichen Projekt. Leg also nichts Privates in diesen Ordner.
7. **Website einschalten:** Öffne das Projekt auf github.com, dann „Settings > Pages“, und stelle „Source“ auf „GitHub Actions“.
8. **Erster Lauf:** Unter „Actions“ steht „Website veröffentlichen“. Der erste Lauf ist vermutlich rot, weil Schritt 7 noch fehlte. Starte ihn mit „Run workflow“ neu. Wird er grün, steht dort die Adresse deiner Website.

## Deine Domain verbinden

1. **Bestätigen:** Auf GitHub oben rechts „Settings“ (die deines Kontos) „> Pages > Add a domain“. Das verhindert, dass jemand anderes deine Domain bei GitHub benutzt.
2. **Eintragen:** Im Projekt unter „Settings > Pages > Custom domain“ deine Domain eintragen und speichern.
3. **DNS beim Anbieter deiner Domain:**
   - Für `kochkarte.de` vier A-Einträge: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - Für `www` einen CNAME-Eintrag: `DEIN-GITHUB-NAME.github.io`
   - Alte A- oder AAAA-Einträge für dieselbe Adresse entfernen. Keine Platzhalter-Einträge (`*`) anlegen.
   - Einträge für E-Mail (MX) nicht anfassen.
4. **Warten:** Das kann bis zu 24 Stunden dauern. Danach „Enforce HTTPS“ einschalten.
5. **Neu bauen:** Unter „Actions“ noch einmal „Run workflow“, damit deine Domain in allen Seiten und in der Sitemap steht.

Anleitung von GitHub: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site

## Für Google freigeben

Am Anfang bittet jede Seite Suchmaschinen, sie nicht aufzunehmen. Wer den Link kennt, kann sie trotzdem öffnen.

Wenn alles fertig ist, auch Impressum und Datenschutzerklärung: In `website/angaben.json` bei `"beiGoogle"` aus `false` ein `true` machen, dann „Commit“ und „Push“. Erst danach gibt es auch die Sitemap.

## Rezepte online stellen

1. In der Bearbeitungsfassung unter „Alle Karten“ auf **„Als Datei speichern“** klicken.
2. Die Datei `rezepte.json` in den Ordner **`daten`** legen und die alte ersetzen. Sie muss genau so heißen, nicht `rezepte (1).json`.
3. In GitHub Desktop unten links kurz beschreiben, was neu ist, dann „Commit to main“ und „Push origin“.

Nach ein bis zwei Minuten ist die Website aktuell. Die Datei ist zugleich deine Sicherung: Mit „Datei laden“ holst du die Rezepte in einen anderen Browser.

**Rückgängig machen:** In GitHub Desktop unter „History“ die Änderung mit rechts anklicken und „Revert Changes in Commit“ wählen, dann „Push origin“.

## Gut zu wissen

- Impressum und Datenschutz passen zu einer Website ohne Einnahmen, ohne Statistik und ohne fremde Dienste. Kommt Werbung, ein Verkauf oder ein neuer Dienst dazu, müssen sie vorher angepasst werden. Bei Einnahmen brauchst du in Österreich auch eine zustellfähige Anschrift.
- Die Adresse eines Rezepts kommt aus seinem Namen. Benennst du es um, ändert sich die Adresse, und alte Links führen ins Leere.
- Name, Beschreibung und Autor der Website stehen in `website/angaben.json`. Der Autor erscheint nur in den Daten für Google. Bleibt er leer, wird er weggelassen.
- Auf dem eigenen Rechner bauen (nur mit Node.js): `node website/bauen.mjs`. Das Ergebnis liegt im Ordner `oeffentlich`.
