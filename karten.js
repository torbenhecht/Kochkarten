/* Kartenarten in der Reihenfolge der Filter. Die Farben dazu stehen in css/tokens.css unter demselben Schlüssel. */
const ARTEN = {
  haupt: 'Hauptgerichte',
  beilage: 'Beilagen',
  sosse: 'Soßen',
  salat: 'Salate',
  suppe: 'Suppen',
  fruehstueck: 'Frühstück',
  backen: 'Backen',
  dessert: 'Desserts',
  getraenk: 'Getränke'
};

/* Mitgelieferte Symbole. Die Zeichnungen dazu stehen in index.html (s-blatt, s-vegan, …). */
const SYMBOLE = { '': 'Kein Symbol', blatt: 'Vegetarisch', vegan: 'Vegan', rind: 'Rind', schwein: 'Schwein', schaf: 'Schaf', huhn: 'Huhn', fisch: 'Fisch', meer: 'Meeresfrüchte' };

/* Ernährungsweisen zum Auswählen und Filtern. passt: Wer danach filtert, sieht auch Karten mit diesen Angaben. */
const ERNAEHRUNG = {
  vegan: { name: 'Vegan' },
  vegetarisch: { name: 'Vegetarisch', passt: ['vegan'] },
  pescetarisch: { name: 'Pescetarisch', passt: ['vegan', 'vegetarisch'] },
  lowcarb: { name: 'Low-Carb', passt: ['keto'] },
  protein: { name: 'High-Protein' },
  paleo: { name: 'Paleo' },
  keto: { name: 'Keto' },
  mediterran: { name: 'Mediterran' },
  kinder: { name: 'Für Kinder' }
};

/* Rubriken für Sets. Auf der Startseite werden daraus Tabs, in dieser Reihenfolge. Offen ist zuerst die erste, in der ein Set ist. */
const RUBRIKEN = {
  alltag: { name: 'Alltag' },
  laender: { name: 'Länder' },
  anlaesse: { name: 'Anlässe' },
  saisonal: { name: 'Saisonal' }
};

/* Zutatengruppen wie im Supermarkt, in der Reihenfolge, in der sie auf der Karte stehen.
   Die auswählbaren Zutaten dazu stehen in zutaten.js. */
const GRUPPEN = {
  fleisch:   'Fleisch & Fisch',
  gemuese:   'Gemüse & Obst',
  milch:     'Milchprodukte & Eier',
  getreide:  'Getreide',
  vorrat:    'Vorrat & Konserven',
  fluessig:  'Öle & Flüssigkeiten',
  kraeuter:  'Kräuter',
  gewuerze:  'Gewürze'
};

/* Eine Karte:
   t = Zubereitungszeit in Minuten (aktiv), x = Wartezeit in Minuten (nichts zu tun), sym = blatt (vegetarisch) | vegan | rind | schwein | schaf | huhn | fisch | meer (Meeresfrüchte) | ''
   p = für wie viele Personen die Mengen gelten; weglassen, wenn unbekannt
   ern = Ernährungsweisen, mehrere möglich, z. B. ['vegetarisch', 'protein']
   ing = Zutaten je Gruppe (eine pro Zeile), steps = Schritte (einer pro Zeile)
   info = Infotext unter den Schritten, z. B. zur Haltbarkeit (jede Zeile ein Absatz); weglassen, wenn es keinen gibt
   [Kartenname] in einem Schritt verweist auf eine andere Karte.
   bild = Bilddatei, 1030 x 990 Pixel = genau der Rahmen um den organischen Kreis; mit breite (% der Karte) und dreh (Grad) liegt es frei darauf; ohne bild bleibt der organische Kreis leer. */
const KARTEN = [
  { id: 'lasagne', name: 'Lasagne', sub: 'mit Rind', cat: 'haupt', t: 40, x: 40, sym: 'rind', ern: [],
    bild: 'bilder/lasagne.webp', breite: 81, dreh: -11,
    ing: {
      gemuese: `1 kg Zwiebeln
3 Knoblauchzehen`,
      gewuerze: `3 Lorbeerblätter
3 TL Salz
1 TL Pfeffer`,
      milch: `50 g Parmesan
200 g Mozzarella`,
      getreide: `Lasagneplatten`,
      fleisch: `1 kg Hackfleisch vom Rind`,
      vorrat: `1200 ml Tomatensugo
100 g Tomatenmark`
    },
    steps: `Zwiebeln und Knoblauch fein würfeln und in einer Pfanne etwa 3 Minuten anbraten. Anschließend das Tomatenmark dazugeben und kurz karamellisieren lassen. Das Fleisch hinzufügen und etwa 10 Minuten kräftig anbraten. Mit dem Tomatensugo ablöschen und Lorbeerblätter, 2 TL Salz und etwas Pfeffer hinzufügen. Bei niedriger Hitze etwa 30 Minuten köcheln lassen.
Währenddessen die [Béchamel Sauce] zubereiten.
Mit einer Schicht Bolognese beginnen, darauf Lasagneplatten und anschließend Béchamelsauce und eine weitere Schicht Lasagneplatten geben. Diesen Ablauf wiederholen, bis alle Zutaten aufgebraucht sind. Die letzte Schicht sollte mit Béchamelsauce oder Bolognese abschließen. Den Mozzarella in Scheiben schneiden und gleichmäßig darauf verteilen. Anschließend alles mit Parmesan bestreuen und die Lasagne im vorgeheizten Backofen bei 180 °C etwa 30 Minuten goldbraun backen.` },
  { id: 'bechamel', name: 'Béchamel Sauce', sub: '', cat: 'sosse', t: 20, x: 0, sym: 'blatt', ern: ['vegetarisch'],
    bild: 'bilder/bechamel.webp', breite: 55,
    ing: {
      gewuerze: `2 TL Salz
½ TL Muskat`,
      milch: `4 Tassen Milch
5 EL Butter`,
      getreide: `¼ Tasse Allzweckmehl`
    },
    steps: `Milch in einem Topf erhitzen, bis kurz vor dem Kochen.
Butter in einem mittelgroßen Topf bei mittlerer Hitze erwärmen, bis sie geschmolzen ist. Nach und nach Mehl hinzufügen und glatt rühren. Die Mischung 2–3 Minuten kochen lassen und dabei gut beobachten, damit sie nicht anbrennt. Die heiße Milch unter ständigem Rühren in Portionen von jeweils ½ Tasse zur Buttermischung geben. Unter ständigem Rühren 12 Minuten kochen lassen. Hitze ausschalten. Mit Salz und Muskatnuss würzen.` }
];
