// Misje warsztatu i budowy oraz trasa całej gry. Wykopy są w digs.js.
// Czego misja nie wymienia, to jest założone i działa: olej, wąż, klapka, stalowa sprężyna i najcieńszy cylinder.
// lifts: [ładunek, ciężar, wysokość kreski, więcej]. Pełny skok tłoka to 124. at: ładunek stoi już na tej wysokości,
// once: trzyma się dopiero na samej górze, level: most ma stanąć przy kresce, najwyżej o tyle od niej, choć da się go podnieść wyżej.
// area: cylinder przy tłoku, hand: siła ręki, simple: prasa bez zbiornika i klapki, red: czerwony kurek spuszcza olej,
// latch: pierwszy ładunek jest zablokowany, dopóki drugi nie stanie na kresce, glass: szklana rura pęka powyżej 5.
// arm: budowa z ramieniem. cargo: co leży na kopcu, weight: ile waży, y: jak wysoko czeka łyżka, wall: mur, water: niebieska rura, platform: odłóż nisko.
// goal i tips: klucze celu i dwóch podpowiedzi, bez nich g, a i b z numerem misji. calls: co woła obwódką, dopóki dziecko tego nie użyje.
// practice: planszy nie da się przegrać albo wygrywa ją „wszystko na maksa”, więc liczy się tylko do trasy (reguły w tests/digging_flow.mjs).
const cylinders = ["c1","c2","c4"], springs = ["s2","s4","s8"], PRESS = {simple:true, area:4, hand:8};
const MISSIONS = {
  // Olej: tłok pcha, a w powietrzu tylko syczy
  48:{...PRESS, lifts:[["crate",2,124]], goal:"g2", tips:["pump","pump"], calls:["pump"], practice:true},
  1:{...PRESS, lifts:[["rock",2,124]], shelf:["oil"], oil:false, calls:["oil","pump"], practice:true},
  // Wąż
  49:{...PRESS, lifts:[["barrier",2,124]], shelf:["hose"], hose:false, goal:"lift", tips:["a3","parts"], calls:["hose"], practice:true},
  3:{...PRESS, lifts:[["bridge",2,124]], shelf:["hose","oil"], hose:false, oil:false, practice:true},
  // Bąbel
  50:{...PRESS, lifts:[["rock",2,124]], bubble:true, goal:"g1", tips:["a2","cork"], calls:["vent"], practice:true},
  2:{...PRESS, lifts:[["crate",2,124]], shelf:["oil"], oil:false, bubble:true, practice:true},
  // Klapka: trzyma ładunek, kiedy tłok wraca po następną porcję oleju
  51:{lifts:[["truck",2,124]], area:2, goal:"lift", tips:["a6","pump"], calls:["pump"], practice:true},
  6:{lifts:[["car",4,93]], shelf:["check"], check:false, practice:true},
  52:{lifts:[["bridge",2,124]], shelf:["hose","check"], hose:false, check:false, area:2, goal:"g3", tips:["a3","parts"], practice:true},
  // Cylinder: cienki podniesie więcej, ale wolniej
  53:{lifts:[["truck",4,62]], shelf:["c1"], area:4, goal:"lift", tips:["a4","b4"], calls:["c1"], practice:true},
  4:{lifts:[["rock",4,93]], shelf:cylinders, area:4},
  54:{lifts:[["flag",2,62,{once:true}]], shelf:cylinders, area:4, goal:"lift", tips:["a5","a4"]},
  // Zielony kurek: jeden tłok, dwa ładunki
  55:{lifts:[["crate",1,62,{at:62}],["car",2,62]], area:2, goal:"both", tips:["tap","pump"], calls:["route"], practice:true},
  56:{lifts:[["crate",1,62],["truck",4,62]], shelf:cylinders, area:4, goal:"both", tips:["a4","tap"]},
  5:{lifts:[["flag",1,124,{once:true}],["rock",4,93]], shelf:cylinders, area:2},
  // Sprężyna zaworu
  57:{lifts:[["rock",4,62]], shelf:["s8"], spring:2, goal:"g4", tips:["a7","b7"], calls:["s8"], practice:true},
  7:{lifts:[["car",4,93]], shelf:springs, spring:2, practice:true},
  58:{lifts:[["truck",4,62]], shelf:[...cylinders,...springs], area:4, spring:2, goal:"lift", tips:["a4","b7"]},
  // Rygiel
  59:{lifts:[["rock",2,62],["crate",2,62]], area:2, latch:true, goal:"g8", tips:["a8","tap"], calls:["route"], practice:true},
  60:{lifts:[["car",4,62],["crate",1,62]], shelf:cylinders, area:4, latch:true, goal:"g8", tips:["a8","a4"]},
  8:{lifts:[["rock",3,62],["crate",3,62]], shelf:springs, spring:2, glass:true, latch:true, hand:8},
  // Most do kreski
  61:{lifts:[["bridge",4,77,{level:12,at:124}]], red:true, goal:"lower", tips:["tap","b9"], calls:["drain"]},
  62:{lifts:[["bridge",4,77,{level:8}]], shelf:["check"], check:false, red:true, goal:"lift", tips:["a6","b9"]},
  66:{lifts:[["bridge",4,77,{level:6}],["car",4,62]], shelf:["check"], check:false, red:true, goal:"both", tips:["b9","tap"]},
  9:{lifts:[["bridge",4,77,{level:5}],["truck",4,93]], shelf:["check",...springs], check:false, bubble:true, spring:2, red:true},
  // Znów na budowie, teraz z olejem
  10:{arm:true, cargo:"soil", shelf:["hose"], hose:false, practice:true},
  11:{arm:true, cargo:"stones", y:180, wall:true, water:true, practice:true},
  // Platforma: ciężki głaz trzeba odłożyć nisko
  63:{arm:true, weight:6, platform:true, shelf:["hose"], hose:false, goal:"g12", tips:["a10","gentle"]},
  64:{arm:true, weight:6, platform:true, wall:true, shelf:["check",...springs], check:false, spring:2, goal:"g12", tips:["b11","b12"]},
  12:{arm:true, weight:6, platform:true, wall:true, shelf:["oil","check",...springs], oil:false, bubble:true, check:false, spring:2},
  // Swobodny warsztat, poza trasą
  13:{lifts:[["rock",4,124]], shelf:["mode","weight","glass","oil","air","hose",...cylinders,"check",...springs], hand:8}
};
// Trasa: obrazek rozdziału z PICTURES i plansze. Rozdział wprowadza jedną nową rzecz, a wykopy i warsztat idą dużymi blokami,
// żeby dziecko nie dostawało na przemian dwóch różnych gier. Numer planszy zostaje na zawsze, bo trzyma go zapis.
const CHAPTERS = [
  ["narrow", [14,15,16,17]],
  ["side", [44,45,46]],               // porcja z boku, z głębszego dołu
  ["fuel", [47,65,18,19,20,21]],      // kanister liczy nabrania
  ["oil", [48,1]],
  ["hose", [49,3]],
  ["air", [50,2]],
  ["check", [51,6,52]],
  ["c1", [53,4,54]],
  ["green", [55,56,5]],
  ["pipe", [22,23,26]],               // to, w co nie wolno uderzyć
  ["last", [24,25,27,28,29]],         // paliwa co do nabrania
  ["wide", [30,32,34,36]],
  ["pond", [31,33,35]],
  ["blocks", [37,38,39,40,41,42,43]],  // wywrotka uniesie tyle a tyle
  ["s4", [57,7,58]],
  ["latch", [59,60,8]],
  ["red", [61,62,66,9]],
  ["digger", [10,11]],
  ["platform", [63,64,12]]
];
const PATH = CHAPTERS.flatMap(([,boards]) => boards);
