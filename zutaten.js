/* Einheiten: Einzahl und Mehrzahl. "Stück" wird auf der Karte nicht ausgeschrieben (3 Zwiebeln). */
const EINHEITEN = {
  'Stück': ['', ''], g: ['g', 'g'], kg: ['kg', 'kg'], ml: ['ml', 'ml'], l: ['l', 'l'],
  EL: ['EL', 'EL'], TL: ['TL', 'TL'], Prise: ['Prise', 'Prisen'], Tasse: ['Tasse', 'Tassen'],
  Bund: ['Bund', 'Bund'], Zweig: ['Zweig', 'Zweige'], Blatt: ['Blatt', 'Blätter'], Stange: ['Stange', 'Stangen'],
  Scheibe: ['Scheibe', 'Scheiben'], Dose: ['Dose', 'Dosen'], Glas: ['Glas', 'Gläser'], Becher: ['Becher', 'Becher'],
  Packung: ['Packung', 'Packungen'], 'Würfel': ['Würfel', 'Würfel'], cm: ['cm', 'cm']
};

/* Zutatenliste zum Auswählen, sortiert nach den Gruppen aus karten.js.
   Eine Zutat pro Zeile: Einzahl/Mehrzahl: Einheiten. Die erste Einheit ist vorausgewählt.
   Ein * am Ende: immer zu Hause, auf der Einkaufsliste also nicht ausgewählt. */
const ZUTATEN = {
  gemuese: `
Apfel/Äpfel: Stück, g
Aubergine/Auberginen: Stück, g
Avocado/Avocados: Stück
Banane/Bananen: Stück
Beeren: g
Blumenkohl: Stück, g
Brokkoli: Stück, g
Champignon/Champignons: g, Stück
Chilischote/Chilischoten: Stück
Erbsen: g
Frühlingszwiebel/Frühlingszwiebeln: Bund, Stück
grüne Bohnen: g
Ingwer: cm, g
Karotte/Karotten: Stück, g
Kartoffel/Kartoffeln: g, kg, Stück
festkochende Kartoffeln: g, kg
Knoblauchzehe/Knoblauchzehen: Stück
Kohlrabi: Stück
Kopfsalat: Stück
Kürbis: g, kg, Stück
Lauch: Stange, g
Limette/Limetten: Stück
Orange/Orangen: Stück
Paprika: Stück, g
Radieschen: Bund, Stück
rote Zwiebel/rote Zwiebeln: Stück, g
Rucola: g, Bund
Salatgurke/Salatgurken: Stück
Schalotte/Schalotten: Stück
Sellerie: Stange, g
Spargel: g, kg, Stange
Spinat: g
Süßkartoffel/Süßkartoffeln: Stück, g
Tomate/Tomaten: Stück, g
Kirschtomaten: g
Weißkohl: g, Stück
Zitrone/Zitronen: Stück
Zucchini: Stück, g
Zuckerschoten: g
Zwiebel/Zwiebeln: Stück, g, kg`,
  gewuerze: `
Chiliflocken: TL, Prise
Currypulver: TL, EL
Garam Masala: TL
Kreuzkümmel: TL
Kümmel: TL
Kurkuma: TL
Lorbeerblatt/Lorbeerblätter: Stück
Muskat: Prise, TL
Paprikapulver: TL, EL
Pfeffer: TL, Prise *
Salz: TL, Prise, EL *
Zimt: TL, Prise`,
  kraeuter: `
Basilikum: Bund, EL
Dill: Bund, EL
Koriander: Bund, EL
Minze: Bund, Zweig
Oregano: TL, Bund
Petersilie: Bund, EL
Rosmarin: Zweig, TL
Salbei: Blatt, Bund
Schnittlauch: Bund, EL
Thymian: Zweig, TL`,
  milch: `
Butter: g, EL, TL
Crème fraîche: g, Becher, EL
Ei/Eier: Stück
Feta: g, Packung
Frischkäse: g, EL
Gouda: g, Scheibe
Mascarpone: g
Milch: ml, l, EL, Tasse
Mozzarella: g, Packung
Naturjoghurt: g, EL, Becher
Parmesan: g, EL
Quark: g
Ricotta: g
Sahne: ml, Becher, EL
Schmand: g, Becher
geriebener Käse: g`,
  fluessig: `
Apfelessig: EL, ml
Balsamico: EL, ml
Essig: EL, ml
Gemüsebrühe: ml, l
Hühnerbrühe: ml, l
Limettensaft: EL, ml
Olivenöl: EL, TL, ml *
Öl: EL, TL, ml *
Rinderbrühe: ml, l
Rotwein: ml
Sesamöl: EL, TL
Wasser: ml, l, EL, Tasse *
Weißwein: ml
Weißweinessig: EL, ml
Zitronensaft: EL, TL, ml`,
  getreide: `
Allzweckmehl: g, EL, Tasse
Brot: Scheibe, g
Brötchen: Stück
Bulgur: g
Couscous: g
Haferflocken: g, EL
Langkornreis: g, Tasse
Lasagneplatten: g, Stück, Packung
Mehl: g, EL, Tasse
Nudeln: g, Packung
Paniermehl: g, EL
Polenta: g
Quinoa: g, Tasse
Reis: g, Tasse
Risottoreis: g
Spaghetti: g, Packung
Speisestärke: EL, TL, g
Tortilla/Tortillas: Stück`,
  fleisch: `
Bratwurst/Bratwürste: Stück
Garnelen: g
gemischtes Hackfleisch: g, kg
Hackfleisch vom Rind: g, kg
Hähnchenbrust: g, Stück
Hähnchenschenkel: Stück, g
Kabeljau: g
Lachsfilet/Lachsfilets: g, Stück
Lammfleisch: g, kg
Putenbrust: g
Rindfleisch: g, kg
Schinken: g, Scheibe
Schweinefleisch: g, kg
Speck: g, Scheibe
Thunfisch: Dose, g`,
  vorrat: `
Backpulver: TL, Packung
gehackte Tomaten: Dose, g
getrocknete Tomaten: g, Stück
Hefe: Würfel, Packung, g
Honig: EL, TL
Kakao: EL, g
Kichererbsen: Dose, g
Kidneybohnen: Dose, g
Kokosmilch: Dose, ml
Linsen: g, Dose
Mais: Dose, g
Mandeln: g
Oliven: g, Glas
passierte Tomaten: g, ml, Dose
Pinienkerne: g, EL
Schokolade: g
Senf: TL, EL
Sojasoße: EL, TL, ml
Tofu: g, Packung
Tomatenmark: EL, g
Tomatensugo: ml, Glas
Walnüsse: g
Zucker: g, EL, TL, Prise *`
};

/* Ist eine Zutat vegan, vegetarisch oder von welchem Tier? Daraus ergeben sich auf jeder Karte das Symbol und Vegan, Vegetarisch und Pescetarisch.
   Festlegen lässt es sich je Zutat in den Einstellungen. Hier steht, was ohne eigene Angabe gilt: Zutaten von oben, die nicht genannt sind, zählen als vegan. */
const HERKUNFT = {
  vegan: 'Vegan', blatt: 'Vegetarisch, nicht vegan (Milch, Ei, Honig)', fisch: 'Fisch', meer: 'Meeresfrüchte', rind: 'Rind', schwein: 'Schwein',
  schaf: 'Lamm oder Schaf', huhn: 'Huhn, Pute oder anderes Geflügel', ente: 'Ente', wild: 'Wild (Hirsch, Reh, Wildschwein)', tier: 'Sonst nicht vegetarisch (Gelatine, Parmesan, Kaninchen)'
};
const HERKUNFT_NAMEN = {
  blatt: `Butter, Crème fraîche, Ei, Feta, Frischkäse, Gouda, Mascarpone, Milch, Mozzarella, Naturjoghurt, Quark, Speisequark, Magerquark, Ricotta, Sahne, Schmand, geriebener Käse, Honig, Akazienhonig, Schokolade, Zartbitterschokolade`,
  fisch: `Kabeljau, Lachsfilet, Thunfisch, Fischfond`,
  meer: `Garnelen, Gekochte Miesmuscheln`,
  rind: `Hackfleisch vom Rind, Rindfleisch, Rinderbrühe`,
  schwein: `Bratwurst, gemischtes Hackfleisch, Schinken, Schweinefleisch, Speck`,
  schaf: `Lammfleisch`,
  huhn: `Hähnchenbrust, Hähnchenschenkel, Hühnerbrühe, Putenbrust`,
  ente: `Entenbrustfilet`,
  tier: `Parmesan`, // wird mit Lab vom Kalb gemacht
  vegan: `Sesampaste, Balsamessig, Senf mittelscharf, Hanfsamen, Leinsamen, Kürbiskerne, Leinöl, Sesam, Apfeldicksaft, Margarine, Mandeln gerieben, Puderzucker, Sauerkirschen, Weizenmehl, Trockenhefe, Sonnenblumenöl, Knoblauchöl, Orangensaft, Rapsöl, Beluga Linsen, Tamari`
};
