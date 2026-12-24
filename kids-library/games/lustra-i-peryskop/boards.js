"use strict";
// Plansze od 17: rozdział stoi na trasie za planszą `after`, która wprowadziła jego zasadę.
// Mapka to pięć rzędów po pięć pól:
//   >     w tym rzędzie świeci latarka
//   K S L kryształ, skarb, statek; R N czerwony i niebieski klejnot
//   #     mur; r n czerwony i niebieski filtr
//   a…l   lustro na stałe pod kątem 0°, 15°, … 165°
//   x 1–3 rozdzielacz i lustra dziecka: gdzie stoją w jednym z rozwiązań (dla żarówki, nie do oceny)
// Każdej z nich nie da się przejść mniejszą liczbą przyrządów.
const CHAPTERS = [
  {from:17, after:6, title:["Dwa lustra","Two mirrors"], hints:["h9","h3"], boards:[
    "..... ..... >1#.K. ..... 2....",
    "..... >.1#.. #.#.. S2#.. .....",
    "..... >1#L.. ..... ..... ..2..",
    ".#..K ..... .2... >.1#.. ..#..",
    ".2... ..... >1#... .#.S. .....",
    "..... L2#.. #.#.. ..#.. >.1...",
    "K.### ..2.. ##... >..1.. .....",
    "....2 ..... .#... >..1#S .....",
    "..#.L ..#.. ..... ..2#. >..1#.",
    "..#.K >.1#.. ..... ..2.. .....",
  ]},
  {from:27, after:7, title:["Lustro na stałe","A fixed mirror"], hints:["h3","h6"], boards:[
    ">d...# ..##. ..... 1...K .....",
    "..... S.1.. #.... #.... >..j..",
    "..... >c#... ..L.. ..... ..1..",
    "..... ..... >c#... K.... .1...",
    "..... ....S >.1#.. ..... ..a..",
    "..1.# >..j.# ..#.# ....L .....",
    "..... >.1... ..#.. e.K.. .....",
    "..... S...e ###.. >...1. .....",
    "..L.. ..#.. >....d ....1 .....",
    ">.1... ....# f..#. ..... ....K",
  ]},
  {from:37, after:10, title:["Dwie wiązki","Two beams"], hints:["h19","h20"], boards:[
    "K.... ..... x.K.. >1.##. .....",
    ".K... K.... x.... >1#... .#...",
    ">1#... ..... x.... K.K.. .....",
    ".K... ..... ..### >x1... K....",
    "..... >.x.1. ..#K. ..... .K...",
    "..... ..... 1.... ..... >xK.K.",
    "..... ....K >..x.1 ....K .....",
    ">.x1## ..... ..... .K..K .....",
    "...K. ..x.. .K... >.1#.. .....",
    "..... ...K. .#... >1#... 2..xK",
  ]},
  {from:47, after:11, title:["Trzy lustra","Three mirrors"], hints:["h9","h11"], boards:[
    "..... #.... .#... >1#.K. 2..3.",
    "..... >1#... 2...3 ###.. ....S",
    ".#... .#..L >1#... 23.## .....",
    "..... >.1#.. ..#.K 2...3 .#...",
    ".#.3S >1#..# ..... .2#.. ..#..",
    "2...3 >..1#. .#.#K ..... .....",
    ">1#... .#.K. .#... 2.3## .....",
    ">..1#. #.... K#... 3.2.. .....",
    ".2#.. ..... >1#... #L.3. .....",
    "K##.. 3.2#. ##.#. >..1.. .....",
  ]},
  {from:57, after:12, title:["Kolorowe szkła","Coloured glass"], hints:["h21","h22"], boards:[
    "..... >r1n.R ..... .2... .....",
    "..... ..... >..xrR ..... Nn1#.",
    "....R ..r.. 2.... ..... >.1.n.",
    "..... .R.n. 2r.3. >1#... .....",
    "..... ....R >.xr.1 #.... .2n.N",
  ]},
];
