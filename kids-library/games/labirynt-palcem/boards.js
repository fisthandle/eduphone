"use strict";
// Plansze 1–24 losuje gra, od 25 są narysowane tutaj. Co drugi znak w wierszu i co drugi wiersz to pola:
// . puste, * gwiazdka, g i b klucze, s przycisk, @ wir, + wiadukt, $ skrzynia. Bohater rusza z lewego górnego rogu.
// Między polami: - albo | przejście, G i B brama, = most, spacja ściana.
// say to nagrane zdanie, a practice plansza, na której uda się nawet błądząc na oślep.
const DRAWN = {
  // Gwiazdka w krótkim zaułku: trzeba wejść i wrócić.
  25:{world:0,say:"m3_intro",practice:true,map:[
    ".-.-.-.",
    "| | | |",
    ". . . .",
    "| | |",
    ". * .-.",
    "    | |",
    ".-.-. $"
  ]},
  // Gwiazdka jest tuż za ścianą, a wejście do niej dużo wcześniej.
  26:{world:0,say:"m3_intro",map:[
    ".-.-.-.-.",
    "    |   |",
    ".-. .-. .",
    "  | |   |",
    ".-.-.-* .",
    "| |     |",
    ". .-. .-.",
    "| |   | |",
    ". . .-. $"
  ]},
  // Klucz na drodze, brama zaraz za nim.
  27:{world:1,say:"m7_intro",practice:true,map:[
    ". . .G.-.",
    "| | |   |",
    ". . g . .",
    "| | | | |",
    ".-.-. .-.",
    "  |   | |",
    ".-.-. . .",
    "| |   | |",
    ". .-. . $"
  ]},
  // Obie bramy przy jednym rozwidleniu: otwiera się tylko ta w kolorze klucza.
  28:{world:1,say:"m10_intro",map:[
    ".-.-g .-. .",
    "|   | |   |",
    ".-. . . b .",
    "|   | | | |",
    ".-. .G.-.-.",
    "    B",
    ".-. . .-.-.",
    "  | |   |",
    ".-.-.-.-.-.",
    "  | |   |",
    ".-. .-. .-$"
  ]},
  // Z małego pokoju wychodzi się tylko wirem.
  29:{world:2,say:"m13_intro",practice:true,map:[
    ".-.-. . .",
    "|   | | |",
    ".-. @ .-.",
    "      |",
    ".-.-.-.-.",
    "|   |   |",
    ". .-.-. .",
    "| | | |",
    ". @ . .-$"
  ]},
  // Gwiazdka i wir czekają w różnych zaułkach.
  30:{world:2,say:"m16_intro",map:[
    ".-. * .-. .",
    "| | | |   |",
    ". .-. . @ .",
    "  | | | | |",
    ". . . .-.-.",
    "| | | | | |",
    ".-. . . . .",
    "| | | | |",
    ". @ . . .-.",
    "|   | | | |",
    ".-. . . . $"
  ]},
  // Skrzynia stoi obok, a po gwiazdkę trzeba przejść wirem tam i z powrotem.
  31:{world:2,say:"m1_intro",map:[
    ".-. .-.-.-$",
    "| |     |",
    ". .-.-.-.-.",
    "  |   | |",
    ".-.-. @ .-.",
    "",
    ".-.-. .-.-.",
    "|   |   |",
    ". @ .-.-.-.",
    "  | |   | |",
    ".-.-.-* . ."
  ]},
  // Przycisk na drodze, most dwa pola dalej.
  32:{world:2,say:"m15_intro",practice:true,map:[
    ".-.-s-. .",
    "      | |",
    ".-.-.-.-.",
    "      =",
    ".-. . . .",
    "  | | | |",
    ".-.-.-.-.",
    "  | |   |",
    ".-. .-. $"
  ]},
  // Skrzynia zaraz za zerwanym mostem, a przycisk daleko.
  33:{world:2,say:"m15_intro",map:[
    ".-.=.-$ .-.",
    "| | |   |",
    ". . .-.-.-.",
    "|",
    ".-.-.-. . .",
    "|   |   | |",
    ". .-.-.-.-.",
    "| | | | | |",
    ". . . s . .",
    "| | |   | |",
    ". . .-. . ."
  ]},
  // Jedna droga: raz górą, raz dołem tego samego wiaduktu.
  34:{world:3,say:"m19_intro",practice:true,map:[
    ". . .-.-.",
    "| | |   |",
    ". .-.-. .",
    "|   |   |",
    ".-.-+-.-.",
    "    |",
    ".-.-.-.-.",
    "  | |",
    ".-. .-.-$"
  ]},
  // Po gwiazdkę górą, z powrotem, a do skrzyni dołem.
  35:{world:3,say:"m19_intro",map:[
    ".-. .-. .-.",
    "| |   | |",
    ". .-. . .-.",
    "| | | | |",
    ". .-+-.-.-*",
    "    | | |",
    ". .-. . . .",
    "|   |     |",
    ".-.-.-.-.-.",
    "  | |   |",
    ".-. .-. .-$"
  ]},
  // Dwie gwiazdki, każda po innej stronie wiaduktu.
  36:{world:3,say:"m5_intro",map:[
    ".-.-.-.-.-. .",
    "      |     |",
    ".-.-. .-. * .",
    "    | | | | |",
    ".-.-.-. . .-.",
    "      |   |",
    ". .-.-+-.-. .",
    "| |   |   | |",
    ".-.-.-. . . .",
    "| |   | | | |",
    ". . .-.-. .-.",
    "| | | |   |",
    ". * . .-. .-$"
  ]},
  // Od bramy prowadzą dwie drogi: górą krótsza, dołem dłuższa.
  37:{world:3,say:"m23_intro",map:[
    ".-. .-g .-.-.-.-.",
    "|   |   |       |",
    ".-.-. . .-.-. .-.",
    "    | | |       |",
    ".-.-. .-.-.-.-. .",
    "  | G   | |",
    ".-. .-.-. . .-.-.",
    "  | |   |   |   |",
    ". . .-.-+-.-. .-.",
    "|       |   |   |",
    ". .-.-.-. .-. .-.",
    "| |           |",
    ".-.-. .-.-.-.-.-.",
    "  | |       |   |",
    ".-. . .-. .-.-. .",
    "  |   | | |   |",
    ".-.-.-. .-. .-.-$"
  ]}
};
// Trasa: każdy rozdział dokłada jedną rzecz. Numery plansz zostają na zawsze, bo pod nimi gra pamięta zaliczenia i podpowiedzi.
const CHAPTERS = [
  [["hero"],[1,2]],
  [["star"],[25,3,26]],
  [["star","star"],[4,6,5]],
  [["gold"],[27,8,7,9]],
  [["gold","blue"],[28,12,10,11]],
  [["ring"],[29,30,31]],
  [["switch"],[32,33]],
  [["ring","switch"],[13,16,15,14,18,17]],
  [["overpass"],[34,35,36]],
  [["chest"],[37,20,21,19,22,23,24]]
];
const PATH = CHAPTERS.flatMap(([,boards]) => boards);
