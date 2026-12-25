// Numer planszy zostaje w zapisie na zawsze, a 16 to warsztat. Nowa plansza dostaje następny wolny numer,
// a jej miejsce na trasie podaje CHAPTERS.
//
// Karty: bins kosze, cards karty, rule pierwsza reguła (bez niej losowa), bell po ilu kartach dzwonek ją zmienia,
// sign co zostaje z reguły na tablicy po chwili („pale” blade figury, „gone” nic), stops karty ze znakiem STOP,
// frames złote ramki: kolejność reguł albo `true` na los.
// Melodie: tunes ich długości, back od końca, drums ile razy wtrąca się bębenek, meet najpierw pokaz instrumentów.
// Karty razem z melodią to dwa zadania naraz. Plansza `practice` tylko pokazuje nowość.
const ROUNDS = {
  1:{bins:2,cards:5,rule:"color"},
  2:{bins:2,cards:5,rule:"shape"},
  3:{bins:2,cards:6,rule:"color",bell:[3]},
  4:{bins:3,cards:6,bell:[3]},
  5:{bins:3,cards:8,bell:[3,6],sign:"pale"},
  6:{bins:3,cards:6,bell:[3],sign:"gone",stops:4},
  7:{bins:3,cards:8,frames:true,sign:"gone"},
  8:{bins:3,cards:6,frames:true,sign:"gone",stops:4},
  9:{tunes:[2,3],meet:true},
  10:{tunes:[5]},
  11:{tunes:[3],back:true},
  12:{tunes:[4],back:true},
  13:{tunes:[4],drums:2},
  14:{tunes:[3],bins:2,cards:4,bell:[2],sign:"gone"},
  15:{tunes:[3],back:true,bins:3,cards:4,bell:[2],sign:"gone"},
  49:{bins:3,cards:6},
  50:{bins:3,cards:8,bell:[3,6]},
  51:{bins:2,cards:6,bell:[3],sign:"pale"},
  52:{bins:3,cards:6,bell:[3],sign:"gone"},
  53:{bins:2,cards:3,stops:1,practice:true},
  54:{bins:3,cards:5,stops:3},
  55:{tunes:[4]},
  56:{bins:2,cards:4,frames:["color","color","shape","shape"],practice:true},
  57:{bins:2,cards:6,frames:true},
  58:{tunes:[2,2],back:true},
  59:{tunes:[3,3],back:true},
  60:{tunes:[2],drums:1},
  61:{tunes:[3],drums:1},
  62:{tunes:[2],bins:2,cards:2,practice:true},
  63:{tunes:[3],bins:2,cards:4}
};

// Tabelki: wiersze | kolumny | leżące karty | karty na taśmie | + kosz.
// Kolor: R czerwony, B niebieski, Y żółty, G zielony. Figura: s gwiazda, c koło, t trójkąt, q kwadrat. Cyfra to liczba figur.
// „?” zakrywa tabliczkę, a „/” oddziela wiersze regału albo karty, które przyjadą dopiero po dzwonku.
const LESSONS = {
  table:{
    17:"s c | R B | . . / . . | Rs Bc Bs Rc",
    18:"Y B | q s | . . / . . | Bs Yq Ys Bq",
    19:"t c | B R Y | Bt . . / . . . | Rt Yt Rc Yc",
    20:"B G Y | q c t | Bq Bc . / . . . / . Yc . | Bt Gq Yq Gt",
    21:"q t c | Y R G | . Rq . / . . . / . . . | Gc Gt Yc Rt Yq",
    22:"G B R | t s c | . Gs . / . . . / . . . | Gt Rt Rs Rc Bc Bt"
  },
  blank:{
    23:"c q t | R G ?B | . . . / . Gq Bq / . . . | Rc Rt Gc Bt Gt",
    24:"R ?G Y | c q t | . . . / . . Gt / Yc . . | Rq Rc Yq Gq Rt",
    25:"t c ?q | ?G B Y | . . . / . . . / Gq . . | Gt Bt Yc Bq Yq Gc",
    26:"?s ?t ?c | Y G R B | . . Rs . / Yt Gt . . / . Gc . . | Bt Bs Yc Rt Bc",
    27:"?G ?Y ?R ?B | ?t ?q ?s ?c | . . Gs Gc / . . Ys . / . Rq Rs . / Bt . Bs . | Yq Bc Rt Yc Gt Yt",
    64:"?s ?q ?t | ?G R B ?Y | . . Bs Ys / Gq . Bq . / . . Bt . | Gs Rt Yt Rq Yq"
  },
  odd:{
    28:"R B Y | t s c | . . . / . Bs . / . . . | Rs Bc Yt Rq Rt Rc | +",
    29:"c ?q t | R B G | . . . / . . Gq / . . Gt | Bq Bc Rc Bt Yc Rt | +",
    30:"?Y G B | c q ?s | . . Ys / . . . / Bc . . | Yq Bs Gc Bt Gs Bq | +",
    31:"?t ?c ?s ?q | ?G Y B | Gt . . / . . Bc / . . Bs / . . Bq | Yt Rq Gs Gq Bt Yq | +"
  },
  gap:{
    32:"?R ?Y ?G | s t q | Rs . . / Ys . . / Gs Gt Gq | Bt Rc Rq Bq Yq Rt Yc Yt",
    33:"?q ?t ?c | ?G ?R ?B | Gq . . / Gt Rt Bt / Gc . . | Yc Yq Rq Bc Bs Bq Rc Rs",
    34:"?G ?R ?B | ?t ?c ?s | . Gc Gs / Rt . Rs / . . Bs | Bc Gq Yt Gt Yc Rc Bq Bt Rq",
    35:"?B ?G ?Y ?R | ?q ?t ?s | Bq . . / Gq . . / Yq . . / Rq Rt Rs | Yc Rc Ys Gt Bc Bt Yt Gs Bs",
    36:"?t ?c ?s | ?B ?G ?Y | . Gt . / Bc . Yc / . . Ys | Gc Bq Rt Bt Bs Yq Yt Gq Gs Rs",
    37:"?s ?t ?q ?c | ?Y ?B ?R | . . Rs / . . Rt / Yq . Rq / . Bc Rc | Ys Bq Gc Bs Yc Gs Gt Gq Bt Yt"
  },
  count:{
    38:"3 2 1 | G B R | . . . / Gc2 . . / . . . | Gt Rs3 Rt2 Bq Bs3",
    39:"c q t | 2 ?3 1 | . Rc3 . / . Gq3 . / . . . | Rc2 Gt3 Bq Bt2 Bc",
    40:"Y1 B2 B1 | t q c | . . . / . . . / . Bq . | Yq Yt Yc Bq2 Bt2 Bc",
    41:"B G Y | q2 q3 c3 | Bq2 . . / . Gq3 . / . . . | Bc3 Gc2 Yq3 Bq3 Gq2 Gc3 | +",
    42:"?3 ?1 ?2 | ?s ?t ?q | . Bt3 Gq3 / Bs . Gq / Ys2 . . | Rs2 Gt Gq2 Gt2 Bq3 Ys3 Gs2 Yt3"
  },
  flip:{
    43:"t c q | Y B G | . . . / . . . / . . . | Gt Yc Bq / Yq Bt",
    44:"G R B | c q s | . . . / Rc . . / . Bq . | Gs Bc / Gq Rq",
    45:"2 3 1 | q s c | Bq2 . . / . . . / . . . | Bc3 Bq3 Ys2 / Yc Gs",
    46:"R G ?Y | s ?c q | . . . / . . Gq / . Yc . | Gc Ys Rq / Rc Rs",
    47:"s ?q t | Y ?B G | . . . / . . Gq / . Bt . | Yq Gs Bs Bc / Ys Gt | +",
    48:"B3 ?B1 Y1 | c q ?t | . . Bt3 / . . Bt / Yc . . | Yq Bq3 Bc Yt3 / Bq Bc3 | +"
  }
};

// Trasa. Rozdział dokłada jedną rzecz i zaczyna się łatwiej, niż skończył się poprzedni tego samego rodzaju.
const CHAPTERS = [
  ["🧺",[1,2,49]],                 // kolor albo kształt
  ["🔔",[3,4,50]],                 // dzwonek zmienia regułę
  ["▦",[17,18,19,20,21,22]],       // tabelka: wiersz i kolumna
  ["💭",[51,5,52]],                // reguła znika z tablicy
  ["❔",[23,24,25,26,64,27]],      // zakryte tabliczki
  ["🛑",[53,54,6]],                // STOP: ta karta odjeżdża sama
  ["🎵",[9,55,10]],                // melodia po kolei
  ["🗑️",[28,29,30,31]],            // karta, która nigdzie nie pasuje
  ["🖼️",[56,57,7,8]],              // złota ramka mówi, która reguła
  ["⏪",[58,11,59,12]],            // melodia od końca
  ["🧩",[32,33,34,35,36,37]],      // których kart brakuje
  ["🥁",[60,61,13]],               // bez bębenka
  ["🔢",[38,39,40,41,42]],         // liczba figur na karcie
  ["🎵🧺",[62,63,14,15]],          // melodia w pamięci, a w rękach karty
  ["🔄",[43,44,45,46,47,48]]       // tabelka się obraca
];
const PATH = CHAPTERS.flatMap(([,boards]) => boards), stepOf = n => PATH.indexOf(n)+1;
const WORKSHOP = 16, FIRST_TABLE = 17;
