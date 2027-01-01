/* Nährwerte und Gewichte der Zutaten. Daraus rechnet basis.js die Nährwerte pro Person aus.
   Quelle: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0. Karlsruhe. Frei nutzbar.

   Eine Zutat pro Zeile, Namen wie in den Einstellungen, mehrere mit Komma:
   Namen | je 100 g essbarem Anteil: kcal, Eiweiß, Fett, gesättigte Fettsäuren, Kohlenhydrate, Zucker, Ballaststoffe, Salz | Gewicht je Einheit in g | Kennung im BLS
   TL, Tasse, ml und l ergeben sich aus dem Gewicht eines EL (15 ml), wenn sie nicht dastehen; eine Tasse hat 250 ml.
   ≈ vor der Kennung: Die Zutat selbst steht nicht im BLS, es gelten die Werte einer ähnlichen. Gewichte sind übliche Küchenmaße. */
const NAEHRWERTE = `
// Gemüse und Obst
Apfel | 58 0.42 0.5 0.2 11.7 10.5 2.3 0 | Stück 150 | F110100
Aubergine | 19 0.57 0.18 0.04 3 2.7 1.4 0.01 | Stück 250 | G510100
Avocado | 132 1.4 12.5 2.6 1.4 1.4 4.1 0.01 | Stück 150 | F502100
Banane | 79 1.3 0.4 0.07 15.9 13.9 2 0 | Stück 120 | F503100
Beeren | 51 0.93 0.37 0.02 8.4 6.8 4.3 0 | EL 15, Tasse 130 | F302100+F304100+F303100
Blumenkohl | 35 2.4 0.28 0.04 5.3 2.2 2.9 0.03 | Stück 600 | G311100
Brokkoli | 35 3.6 0.6 0.12 2.3 1.4 3 0.07 | Stück 350 | G312100
Champignon | 28 3.7 0.27 0.05 2.9 0.2 1.9 0.1 | Stück 20 | K701100
Chilischote | 40 1.9 0.44 0.04 6.2 6.2 1.5 0.02 | Stück 10 | G554100
Erbsen | 77 4.9 0.7 0.14 10 5.4 5.3 0.01 | EL 12, Tasse 140 | G760200
Frühlingszwiebel | 27 1.9 0.19 0.03 3 2.8 2.6 0.03 | Stück 20, Bund 120 | G482100
Granatapfel | 79 0.7 0.6 0 16.1 16.1 2.2 0.01 | Stück 150 | F506100
grüne Bohnen | 28 2.2 0.24 0.07 3.4 2.3 1.9 0 |  | G710100
Hiziki-Algen | 261 38.3 4.4 0.89 1.8 0.48 30.6 1.8 | TL 1.5 | ≈ G995000
Ingwer | 48 1.9 0.75 0.2 6.8 0.53 1.9 0.03 | cm 5, TL 3, EL 8 | R211200
Karotte | 40 0.84 0.4 0.09 6.5 6.4 2.9 0.06 | Stück 80 | G620100
Kartoffel, festkochende Kartoffeln, mehlige Kartoffeln | 83 1.9 0.1 0.04 17.9 0.9 1.4 0.01 | Stück 100 | K110100
Khaki, Kaki | 67 0.7 0.3 0.05 14.1 14.1 2.5 0 | Stück 180 | F507100
Kirschtomaten | 22 0.95 0.11 0.02 3.2 3.2 1.3 0.01 | Stück 12 | G561100
Knoblauchzehe, Knoblauch | 97 6 0.42 0.06 3 2 28.3 0.02 | Stück 3, TL 3 | G490100
Kohlrabi | 28 1.9 0.16 0.03 3.9 3.7 1.5 0.05 | Stück 250 | G331100
Kopfsalat | 18 1.5 0.22 0.04 1.7 1.7 1.4 0.08 | Stück 250 | G105100
Kürbis | 30 1.4 0.2 0.05 5.3 4.6 0.78 0.02 | Stück 900 | G581000
Lauch | 36 2.1 0.25 0.04 5 3.8 2.2 0 | Stange 200, Stück 200 | G470100
Limette | 28 0.5 0.2 0 1.9 1.9 1.3 0.01 | Stück 50 | F602100
Orange | 49 1 0.2 0.03 8.8 8.8 2.2 0.01 | Stück 150 | F603100
Papaya | 46 0.7 0.09 0.03 9.6 9.6 1.9 0.04 | Stück 400 | F517100
Paprika | 36 1 0.2 0.03 6.2 6.2 2.2 0 | Stück 150 | G543100
Radieschen | 18 1.1 0.14 0.03 2.3 2.1 1.5 0.06 | Stück 10, Bund 150 | G691100
Rucola | 21 3.6 0.4 0.07 0 0 1.7 0.07 | Bund 80 | G130100
Salatgurke | 16 1.1 0.2 0.07 2 2 0.9 0.01 | Stück 400 | G520100
Schalotte | 33 2 0.1 0.02 3.2 3.2 5.4 0.03 | Stück 30 | G485100
Sellerie, Staudensellerie | 17 1.2 0.1 0 1.5 1.4 2.6 0.2 | Stange 60, Stück 60 | G220100
Spargel | 28 2 0.16 0.03 4 3.8 1.4 0.01 | Stange 50 | G450100
Spinat | 18 2.1 0.3 0.03 0.93 0.75 1.8 0.12 |  | G211100
Süßkartoffel | 119 1.6 0.6 0 25.2 5.5 3.1 0.01 | Stück 250 | K420100
Tomate | 22 0.95 0.11 0.02 3.2 3.2 1.3 0.01 | Stück 90 | G561100
Weißkohl | 32 1.4 0.19 0.03 4.5 4.4 3 0.01 | Stück 1000 | G342100
Zitrone | 40 0.7 0.4 0.13 3.2 3.2 1.3 0.01 | Stück 60 | F601100
Zucchini | 22 1.3 0.29 0.07 3 2 1.1 0 | Stück 200 | G582100
Zuckerschoten | 38 3.6 0.2 0 4.4 3.2 2 0.04 | Stück 3 | G761100
Zwiebel, rote Zwiebel | 34 1.2 0.15 0.03 6 6 1.4 0.02 | Stück 90 | G480100
// Gewürze. Der Bundeslebensmittelschlüssel kennt nur Pfeffer und Salz, die anderen rechnen mit den Werten von Pfeffer
Pfeffer | 304 10.9 2.8 0.78 46.1 0.67 25.5 0.03 | EL 7.5, TL 2.5, Prise 0.3 | R258100
Chiliflocken, Currypulver, Garam Masala, Kreuzkümmel, Kümmel, Kurkuma, Muskat, Paprikapulver, Paprika Edelsüß, Weißer Pfeffer, Zimt | 304 10.9 2.8 0.78 46.1 0.67 25.5 0.03 | EL 7.5, TL 2.5, Prise 0.3 | ≈ R258100
Bohnenkraut | 211 23 4.1 2.2 1.7 1.7 37.7 0.19 | TL 1 | ≈ R231000
Lorbeerblatt | 211 23 4.1 2.2 1.7 1.7 37.7 0.19 | Stück 0.2, Blatt 0.2 | ≈ R231000
Nelkenköpfe, Nelke | 304 10.9 2.8 0.78 46.1 0.67 25.5 0.03 | Stück 0.1 | ≈ R258100
Wacholderbeeren, Wacholderbeere | 304 10.9 2.8 0.78 46.1 0.67 25.5 0.03 | Stück 0.2 | ≈ R258100
Salz | 0 0 0 0 0 0 0 95.4 | TL 5, EL 15, Prise 0.4 | R111000
// Kräuter, frisch. Fehlende Kräuter rechnen mit den Werten von Petersilie
Basilikum | 23 3.1 0.64 0.04 0.31 0.31 1.6 0.01 | Bund 30, EL 3, Blatt 0.5 | G061000
Petersilie | 33 4.1 0.36 0.04 1.3 0.85 4.2 0.31 | Bund 30, EL 4 | G250100
Schnittlauch | 29 2.6 0.74 0.09 1.5 1.5 2.6 0.02 | Bund 25, EL 3 | G081100
Dill, Koriander, Minze, Oregano, Salbei | 33 4.1 0.36 0.04 1.3 0.85 4.2 0.31 | Bund 30, EL 3, TL 1, Zweig 2, Blatt 0.5 | ≈ G250100
Rosmarin, Thymian | 33 4.1 0.36 0.04 1.3 0.85 4.2 0.31 | Zweig 1, TL 1, Bund 20 | ≈ G250100
// Milchprodukte und Eier
Butter | 747 1.2 82.2 52.7 0.57 0.57 0 0.03 | EL 12 | Q611000
Crème fraîche | 265 2.4 27 18.5 2.5 2.5 0 0.08 | EL 15, Becher 200 | M176800
Ei | 135 13.2 9 2.4 0.34 0.34 0 0.39 | Stück 55 | E111100
Feta | 284 15.7 24.1 16.1 0 0 0 2.4 | Packung 200 | M012200
Frischkäse | 252 6.6 23.2 14.8 3.7 3.7 0 0.71 | EL 20, Packung 175 | M710800
Gouda, geriebener Käse | 379 22.5 31.6 22.5 0 0 0 2.2 | Scheibe 30, EL 7 | M402600
Mascarpone | 395 4.5 40.3 27 3.4 3.4 0 0.11 | EL 20, Becher 250 | M7A6800
Milch | 62 3.5 3.5 2.2 4 4 0 0.09 | EL 15 | M111300
Mozzarella | 259 17.1 21 14.3 0 0 0 0.47 | Packung 125, Stück 125 | M032100
Naturjoghurt | 67 4 3.5 2.3 4.1 4.1 0 0.1 | EL 15, Becher 150 | M141300
Parmesan | 391 35.6 27.4 17.8 0.06 0.06 0 1.7 | EL 6 | M306400
Quark, Speisequark | 110 12.2 5.1 2.8 3 3 0 0.09 | EL 20 | M713300
Magerquark | 66 11.8 0.18 0.11 3.7 3.7 0 0.08 | EL 20 | M713100
Ricotta | 159 8.6 12.3 8.2 3.4 3.4 0 0.46 | EL 20, Becher 250 | M741600
Sahne | 308 2.3 31.7 16.9 3.3 3.3 0 0.09 | EL 15, Becher 200 | M173800
Schmand | 206 2.8 20 10.4 3 3 0 0.1 | EL 15, Becher 200 | M172700
// Flüssiges
Apfeldicksaft | 302 0.67 0 0 72.6 65.8 2.1 0.1 | EL 21 | S155000
Apfelessig | 18 0.2 0 0 0.15 0.15 0 0.04 | EL 15 | R123100
Balsamico, Balsamessig | 95 0 0 0 20 20 0 0.06 | EL 16 | R125000
Essig, Weißweinessig | 25 0 0 0 0 0 0 0.21 | EL 15 | R121000
Fischfond | 8 1 0.4 0.1 0 0 0 0.74 | EL 15 | X4A1000
Gemüsebrühe | 4 0.32 0.1 0.1 0.54 0.54 0 0.67 | EL 15 | X416243
Hühnerbrühe | 5 0.5 0.3 0.1 0 0 0 0.85 | EL 15 | X411243
Rinderbrühe | 3 0.4 0.2 0.1 0 0 0 0.56 | EL 15 | Y183013
Limettensaft | 24 0.45 0.2 0 1.5 1.5 0.13 0 | EL 15 | F602600
Zitronensaft | 30 0.63 0.3 0.1 1.7 1.7 0.13 0.01 | EL 15 | F601600
Orangensaft | 41 0.75 0 0 8.5 8.5 0.31 0.01 | EL 15 | F603600
Margarine | 718 0.11 79.6 22.9 0.16 0.16 0 0.22 | EL 12 | Q400000
Olivenöl, Knoblauchöl | 899 0 99.9 12 0 0 0 0 | EL 13.8 | Q120000
Öl, Rapsöl | 900 0 100 7.2 0 0 0 0 | EL 13.8 | Q180000
Leinöl | 900 0 100 9.5 0 0 0 0 | EL 13.8 | Q160000
Sesamöl | 900 0 100 14.8 0 0 0 0 | EL 13.8 | Q230000
Sonnenblumenöl | 900 0 100 11 0 0 0 0 | EL 13.8 | Q320000
Rotwein | 70 0.22 0 0 0.7 0.67 0 0 | EL 15 | P2A3000
Weißwein | 64 0.1 0 0 0.33 0.32 0 0.01 | EL 15 | P210000
Sojasoße, Tamari | 66 6.3 0.88 0.34 5.5 4.9 1.1 11.5 | EL 16 | R143000
Wasser | 0 0 0 0 0 0 0 0.01 | EL 15 | N110000
// Getreide, Nudeln und Brot, immer roh und trocken gewogen
Mehl, Weizenmehl, Allzweckmehl | 348 10.5 0.93 0.12 71.8 0.31 5.3 0 | EL 10, Tasse 125 | C214100
Brot | 207 8.6 1.5 0.1 37.3 0.84 4.6 1.3 | Scheibe 50 | B251000
Brötchen | 280 10.1 1.8 0.39 54 3.1 3.6 1.8 | Stück 50 | B511000
Bulgur | 353 12.4 2 0.28 68 1.9 6.7 0.03 | EL 12, Tasse 190 | C119100
Couscous | 350 11.7 1.7 0.24 68.9 1.1 6.2 0.02 | EL 12, Tasse 190 | C119200
Haferflocken | 348 13.2 6.7 1.3 53.3 0.74 11 0 | EL 8, Tasse 90 | C133000
Langkornreis, Reis, Risottoreis | 351 7.9 0.62 0.13 77.1 0.28 2.5 0.04 | EL 15, Tasse 200 | C352000
Lasagneplatten | 346 12.4 1.6 0.23 68.8 2 3.4 0.01 | Stück 18, Packung 250 | E401000
Nudeln, Spaghetti | 346 12.4 1.6 0.23 68.8 2 3.4 0.01 | Packung 500 | E401000
Paniermehl | 364 11.6 4 0.91 67.5 5.3 5.3 1.9 | EL 8 | B821000
Polenta | 330 8.7 2.8 0.36 62.8 1.4 9.4 0 | EL 12, Tasse 170 | C346000
Quinoa | 361 12.6 6.3 0.64 59.6 1.8 7.6 0.01 | EL 12, Tasse 180 | C118000
Speisestärke | 348 0.43 0.08 0.01 85.9 0 1 0.01 | EL 9 | C446000
Tortilla | 296 8.8 7.8 2.8 46.6 1.3 1.2 1.5 | Stück 60 | B783012
// Fleisch und Fisch, roh gewogen
Bratwurst | 292 15.2 25.6 6.5 0.08 0 0.05 1.9 | Stück 100 | W222100
Entenbrustfilet | 227 18.1 17.2 5.7 0 0 0 0.1 | Stück 300 | V464100
Garnelen | 87 18.6 1.4 0.32 0 0 0 0.36 | Stück 10 | T753100
gemischtes Hackfleisch | 248 18.5 19.3 7.4 0 0 0 0.14 |  | U010100+U020100
Hackfleisch vom Rind | 224 19.1 16.4 7.4 0 0 0 0.14 |  | U010100
Hähnchenbrust | 109 23.2 1.8 0.41 0 0 0 0.13 | Stück 160 | V416100
Hähnchenschenkel | 182 17.9 12.3 2.7 0 0 0 0.21 | Stück 180 | V4A5100+V4B5100
Kabeljau | 79 17.8 0.84 0.19 0 0 0 0.18 |  | T204100
Lachsfilet | 180 19.9 11.2 2.4 0 0 0 0.08 | Stück 150 | T410100
Lammfleisch | 121 19.8 4.6 1.6 0 0 0 0.17 |  | U867100
Gekochte Miesmuscheln | 61 9.9 2.4 0.74 0 0 0 0.79 |  | T792132
Putenbrust | 105 24.1 0.99 0.36 0 0 0 0.12 |  | V486100
Rindfleisch | 128 20.2 5.3 2.3 0 0 0 0.12 |  | U261100
Schinken | 130 22.5 3.7 1.3 0.74 0.74 0 2.3 | Scheibe 25 | W424000
Schweinefleisch | 135 20.5 5.8 1.8 0 0 0 0.16 |  | U665100
Speck | 304 16.6 26.2 9.4 0.49 0.49 0 4.5 | Scheibe 15 | W411300
Thunfisch | 95 22.9 0.41 0.16 0 0 0 0.9 | Dose 140 | T121902
// Vorrat
Backpulver | 88 0.09 0.12 0 21.6 0 0 29.5 | TL 4, Packung 16 | R421100
gehackte Tomaten | 24 1.2 0.3 0 3.2 3.2 0.9 0.01 | Dose 400 | G568900
passierte Tomaten, Tomatensugo | 29 1.2 0.1 0.02 3.9 3.6 1.8 0.31 | EL 15, Dose 400, Glas 400 | R161200
getrocknete Tomaten | 276 12.2 1.4 0.28 41.7 41.7 16.7 0.13 | Stück 5 | G560400
Hefe | 128 16.7 1.2 0.16 10 0 5.2 0.09 | Würfel 42 | R459000
Trockenhefe | 334 40.4 7.6 1 14.3 0 23.3 0.13 | TL 3, Packung 7 | R458000
Hanfsamen | 553 31.6 48.8 4.6 4.7 1.5 4 0 | EL 10 | USDA FoodData Central
Honig, Akazienhonig | 305 0.4 0 0 74.1 70.8 0 0.01 | EL 20 | S120000
Kakao | 365 22.6 19.8 12.4 10.9 0.9 26.3 0.73 | EL 7 | S711000
Kichererbsen | 136 7.5 2.7 0.36 15.5 1.2 9.8 0.56 | Dose 250, Glas 250 | H720902
Kidneybohnen | 128 8.5 1 0.05 15.1 0.9 11.2 0.62 | Dose 250, Glas 250 | H742902
Kokosmilch | 227 2.8 21.9 19.1 2.1 2.1 5 0.06 | EL 15, Dose 400 | H154000
Kürbiskerne | 588 35.5 46.3 7.7 2.8 1.3 8.7 0.07 | EL 10 | H310100
Leinsamen | 470 22.3 36.5 3.6 1.7 1.2 22.7 0.14 | EL 10 | H410100
Linsen, Beluga Linsen | 323 23.4 1.7 0.24 44.8 1.3 17.6 0.02 | EL 13, Tasse 200 | H725100
Mais | 79 2.7 1.9 0.38 10.8 6.2 3.6 0.37 | Dose 285 | G570902
Mandeln | 544 22.3 46.6 4 3.9 3.6 10 0.01 | EL 10 | H210100
Mandeln gerieben | 538 22.3 46.6 4 3.9 3.6 7 0.01 | EL 7 | H210400
Oliven | 132 1.2 13.6 2.4 0 0 2.4 4.2 | Stück 4, Glas 150 | H510802
Pinienkerne | 660 16.4 61.9 4.3 6.2 4 6.4 0.45 | EL 10 | H320100
Puderzucker | 400 0 0 0 100 100 0 0.01 | EL 10 | S111100
Sauerkirschen | 52 0.84 0.21 0 11.1 10.1 1.1 0 | EL 20 | F212902
Schokolade | 520 5.5 28.4 16.9 57.5 55.4 6.6 0.02 |  | S500000
Zartbitterschokolade | 534 6.6 32.3 19.4 49.6 46.9 9.3 0.02 |  | S560000
Senf, Senf mittelscharf | 111 5.5 7 0.5 2.9 2.8 4.5 3.3 | EL 15 | R132000
Sesam | 565 20.9 50.4 7.5 1.4 1.2 11.2 0.11 | EL 9 | H420100
Sesampaste | 595 18 56 8.4 0.7 0.3 8.2 0.14 | EL 18 | Q901000
Tofu | 115 15.5 5.6 0.92 0 0 1.3 0.03 | Packung 200 | H861000
Tomatenmark | 81 3.4 0.2 0.04 13.2 12.9 4.7 0.8 | EL 18 | R160000
Walnüsse | 721 16.1 70.6 6.5 3 2.7 4.6 0 | Stück 5 | H120100
Zucker | 400 0 0 0 100 100 0 0.01 | EL 13 | S111000
`;
