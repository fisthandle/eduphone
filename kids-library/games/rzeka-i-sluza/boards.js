// Plansze śluzy i rzeki. Numer planszy zostaje na zawsze, bo trzyma go zapis.
// 16 to swobodna zabawa, a najwyższy dawny numer to 40, więc nowe plansze mają numery od 41.
// practice: planszy nie da się naprawdę przegrać, więc nie liczy się do oceny, tylko do trasy.

// Holowniki. W śluzie mieści się jeden. start: poziom wody w kolejnych komorach, ships: [kierunek, strefa],
// open: oba koła są na starcie odkręcone, tank: na ile napełnień starczy wody (bez tego jest jej dowolnie dużo).
const TUGS = {
  1:{start:[1], ships:[[1,1]], practice:true},
  2:{start:[0], ships:[[1,1]], practice:true},
  3:{start:[1], ships:[[-1,1]], practice:true},
  4:{start:[.5], ships:[[1,1]], open:true, practice:true},
  5:{start:[1], ships:[[1,0]], tank:1},
  6:{start:[0], ships:[[1,0],[-1,2]], practice:true},
  7:{start:[0,1], ships:[[1,1]], practice:true},
  8:{start:[0,1], ships:[[1,0]], tank:1},
  14:{start:[0], ships:[[1,1]], tank:1},
  15:{start:[0,1], ships:[[1,0],[-1,3]], tank:1},
  16:{start:[0,1], ships:[[1,0]]}
};

// Kolejka: na brzegach czekają łódki, w komorze mieszczą się dwie małe albo jedna duża.
// Każde napełnienie zabiera ze zbiornika jedną kreskę. Od planszy 41 na trasie kresek jest dokładnie tyle, ile trzeba.
// k = kajak, s = żaglówka, b = barka z piaskiem. Pierwsza litera stoi najbliżej bramy.
// start: poziom wody w kolejnych komorach, inside: [łódka, kierunek, komora], tank: liczba kresek.
const QUEUE = {
  17:{start:[0], left:"k", right:"", tank:3, practice:true},
  18:{start:[0], left:"ks", right:"", tank:3, practice:true},
  19:{start:[0], left:"", right:"s", tank:3, practice:true},
  20:{start:[1], left:"s", right:"k", tank:3, practice:true},

  21:{start:[1], left:"ks", right:"", inside:[["k",-1,1]], tank:1},
  22:{start:[0], left:"s", right:"kk", tank:1},
  23:{start:[0], left:"", right:"ks", inside:[["s",1,1],["k",-1,1]], tank:1},
  24:{start:[0], left:"ks", right:"sk", tank:1},
  25:{start:[1], left:"", right:"sks", tank:1},
  26:{start:[0], left:"ksk", right:"", tank:2},
  27:{start:[0], left:"s", right:"ks", inside:[["k",1,1],["s",-1,1]], tank:1},
  28:{start:[1], left:"k", right:"sks", tank:1},

  29:{start:[0], left:"b", right:"ks", tank:1},
  30:{start:[0], left:"kbs", right:"", tank:2},
  31:{start:[1], left:"k", right:"ss", inside:[["b",-1,1]], tank:1},
  32:{start:[0], left:"sbk", right:"b", tank:2},
  33:{start:[1], left:"ks", right:"sb", inside:[["k",-1,1]], tank:1},
  34:{start:[1], left:"ks", right:"kbs", tank:1},

  35:{start:[0,1], left:"ks", right:"", tank:1},
  36:{start:[0,1], left:"", right:"sk", tank:0},
  37:{start:[0,1], left:"ks", right:"", inside:[["k",-1,2]], tank:1},
  38:{start:[0,.5], left:"sk", right:"s", tank:2},
  39:{start:[0,1], left:"s", right:"k", inside:[["k",1,1],["s",-1,2]], tank:1},
  40:{start:[0,1], left:"k", right:"bs", tank:1},

  41:{start:[0], left:"s", right:"", tank:1},
  42:{start:[0], left:"s", right:"", inside:[["k",1,1]], tank:1},
  43:{start:[1], left:"", right:"k", inside:[["s",1,1]], tank:0},
  52:{start:[1], left:"ks", right:"", tank:1}
};

// Rzeka: wąskie górne ramię (0) kręci młynem, a dolne (1) jest szersze. Kamień to [ramię, kolumna, rząd].
// goal: numer misji, od której plansza bierze zdanie z celem, upper: przepustowość górnego ramienia, need: ile wody ma płynąć górą i dołem,
// stones: ile jest kamieni razem z tymi, które na starcie leżą już w wodzie (rocks),
// shutter: ustawienie zastawki na starcie (0 otwarta, 1 w połowie, 2 zamknięta), a bez niego nie ma zastawki,
// boulder: głaz w bystrzu [kolumna, rząd], rząd 3 to brzeg pod dolnym pasem, invite: co na początku zaprasza do dotknięcia.
const RIVERS = {
  9:{upper:.55, need:[.54,.22], stones:3},
  10:{upper:.55, need:[.47,.22], stones:3, boulder:[1,3]},
  11:{upper:.55, need:[.54,.415], stones:3, fish:true},
  12:{upper:.86, need:[.56,.38], stones:4, shutter:2, saw:true},
  13:{upper:.84, need:[.56,.34], stones:4, shutter:0, pond:true},
  14:{upper:.55, need:[.54,.22], stones:4, shutter:0},
  15:{upper:.86, need:[.56,.38], stones:5, shutter:0, fish:true, village:true},
  16:{upper:.55, need:[.54,.22], stones:5, shutter:0, saw:true},

  44:{goal:9, upper:.55, need:[.40,.22], stones:1, invite:"stone", practice:true},
  45:{goal:9, upper:.55, need:[.54,.22], stones:3, rocks:[[1,1,0],[1,1,1],[1,1,2]], practice:true},
  46:{goal:10, upper:.55, need:[.46,.22], stones:2, boulder:[1,3], rocks:[[1,1,2]]},
  47:{goal:10, upper:.55, need:[.585,.22], stones:3, boulder:[2,1]},
  48:{goal:11, upper:.55, need:[.40,.55], stones:2, rocks:[[1,0,0],[1,2,2]], fish:true, practice:true},
  49:{goal:12, upper:.86, need:[.34,.58], stones:0, shutter:2, saw:true, invite:"shutter", practice:true},
  50:{goal:12, upper:.86, need:[.50,.40], stones:1, shutter:2, saw:true, practice:true},
  51:{goal:13, upper:.86, need:[.56,.34], stones:2, shutter:1, rocks:[[1,2,1]], pond:true, practice:true}
};

// Trasa: obrazek rozdziału z PICTURES i plansze. Rozdział wprowadza jedną rzecz, a pierwsza plansza pokazuje ją samą.
// Najpierw cała śluza, potem cała rzeka, żeby dziecko nie dostawało na przemian dwóch różnych gier. Na końcu rzeka napełnia śluzę.
const CHAPTERS = [
  ["gate", [1]],
  ["valve", [2,3,4]],
  ["enter", [17,18]],
  ["above", [19,20,6]],                    // ktoś czeka na górze
  ["tank", [41,5]],                        // ostatnia kreska wody
  ["pair", [42,52,25,26]],                 // jedna kreska wiezie dwoje
  ["swap", [43,21,22,23,24,27,28]],        // jedni wypływają, drudzy wpływają na tej samej wodzie
  ["barge", [29,30,31,32,33,34]],
  ["stairs", [7,8,35,36,37,38,39,40]],     // dwie komory
  ["stone", [44,45,9]],
  ["rapids", [46,47,10]],
  ["fish", [48,11]],                       // dolne ramię też potrzebuje wody
  ["shutter", [49,50,12]],
  ["pond", [51,13]],
  ["supply", [14,15]]
];
// Numer w trasie jest pozycją, a w zapisie i dzienniku zostaje stałe id planszy.
const PATH = CHAPTERS.flatMap(([,boards]) => boards);
