"use strict";
// Mosty według numerów. Numer zostaje na zawsze, bo pod nim zapis pamięta zaliczenie i zużyte podpowiedzi.
// Miejsce „x,y” liczymy w polach kratki (po trzy metry): droga leży na y=0, a y rośnie w dół.
// n — długość drogi, road — ile jej pól już leży, licząc od lewej, lower — druga droga pod spodem.
// bolts — złote śruby, joints — gotowe kółka, grid — od którego do którego wiersza są kropki na własne węzły.
// Belka to materiał (D drewno, S stal, L lina) i dwa końce. start już stoi, spare stoi i tylko kosztuje, a build
// to brakująca część przykładowego mostu, z której korzysta podpowiedź. Wynik liczy model sił, więc przechodzi każdy most, który wytrzyma.
// coins — ile jest monet, hang — ciężar mają nieść liny z wieży, frame — kwadraty bez przekątnych,
// goal — numer nagranego celu, gdy inny niż numer mostu, practice — most „zobacz”: przejdzie go nawet ktoś, kto łączy kółka na ślepo.
const BOARDS = {
  1:{name:["Kwadrat czy trójkąt?","Square or triangle?"],n:1,vehicle:0,road:1,bolts:"0,1 1,1",
    start:"D0,0:0,1 D1,0:1,1 D0,1:1,1",build:"D0,0:1,1",frame:true,practice:true},
  2:{name:["Nad strumykiem","Over the brook"],n:2,vehicle:0,road:1,bolts:"0,0 2,0 0,1 2,1",build:"D1,0:0,1",coins:4},
  3:{name:["Próba drewna","Testing timber"],n:2,vehicle:1,road:2,bolts:"0,0 2,0 0,1 2,1",start:"D1,0:0,1",build:"S1,0:0,1",coins:12},
  4:{name:["Ciężka stal","Heavy steel"],n:3,vehicle:1,road:3,bolts:"0,0 3,0",joints:"1.5,-1 1,-1.7 2,-1.7",
    build:"S0,0:1.5,-1 D1,0:1.5,-1 D2,0:1.5,-1 S3,0:1.5,-1",coins:37},
  5:{name:["Lina tylko ciągnie","Cables only pull"],n:3,vehicle:3,road:3,bolts:"0,0 3,0 0,-2 3,-2 0,1",
    build:"L1,0:0,-2 L2,0:3,-2",hang:true,coins:8},
  6:{name:["Pierwszy węzeł","First joint"],n:2,vehicle:0,bolts:"0,0 2,0",grid:[-2,0],build:"D0,0:1,-1 D1,0:1,-1 D2,0:1,-1",coins:10},
  7:{name:["Autobus","Bus route"],n:3,vehicle:3,bolts:"0,0 3,0",grid:[-2,2],
    build:"S0,0:1,-1 D1,0:1,-1 D2,0:1,-1 S3,0:1,-1",coins:37},
  8:{name:["Wyspa","Island pier"],n:4,vehicle:3,bolts:"0,0 2,0 4,0",grid:[-2,2],
    build:"S0,0:1,-1 D1,0:1,-1 S2,0:1,-1 S2,0:3,-2 D3,0:3,-2 S4,0:3,-2",coins:65},
  9:{name:["Kamienny wąwóz","Arch bridge"],n:4,vehicle:3,bolts:"0,0 4,0 0,2 4,2",grid:[0,2],
    build:"S1,1:0,2 D1,0:1,1 S2,0:1,1 D0,0:1,1 S3,1:4,2 D3,0:3,1 S2,0:3,1 D4,0:3,1",coins:58},
  10:{name:["Wysokie pylony","Tall towers"],n:4,vehicle:1,bolts:"0,0 4,0 0,-2 4,-2",grid:[-2,2],
    build:"L1,0:0,-2 L2,0:0,-2 L3,0:4,-2",hang:true,coins:12},
  11:{name:["Pociąg towarowy","Freight train"],n:4,vehicle:2,bolts:"0,0 4,0",grid:[-2,2],
    build:"L1,0:1,-1 D2,0:1,-1 D2,0:2,-1 S1,-1:2,-1 L3,0:3,-1 S2,-1:3,-1 D2,0:3,-1 S0,0:1,-1 S4,0:3,-1",coins:50},
  12:{name:["Droga dla żagli","Room for sails"],n:4,vehicle:1,bolts:"0,0 4,0",grid:[-2,0],ship:"sail",
    build:"L1,0:1,-1 D2,0:1,-1 D2,0:2,-1 S1,-1:2,-1 L3,0:3,-1 S2,-1:3,-1 D2,0:3,-1 S0,0:1,-1 S4,0:3,-1",coins:50},
  13:{name:["Skalna półka","Rock ledge"],n:3,vehicle:3,bolts:"0,0 0,-2",grid:[-2,2],rock:true,
    build:"D1,0:0,-2 D2,0:0,-2 D3,0:0,-2",coins:24},
  14:{name:["Dwa piętra","Two decks"],n:3,vehicle:0,lower:true,bolts:"0,0 3,0 0,1 3,1",grid:[-2,2],
    build:"D1,0:1,1 D0,0:1,1 D1,0:2,1 D2,0:2,1 D2,0:3,1",coins:17},
  15:{name:["Oszczędny most","Thrifty bridge"],n:6,vehicle:1,bolts:"0,0 6,0",grid:[-2,2],
    build:"L1,0:1,-1 D2,0:1,-1 S2,0:2,-1 S1,-1:2,-1 D3,0:2,-1 D3,0:3,-1 S2,-1:3,-1 S4,0:4,-1 S3,-1:4,-1 D3,0:4,-1 L5,0:5,-1 S4,-1:5,-1 D4,0:5,-1 S0,0:1,-1 S6,0:5,-1",coins:84},
  16:{name:["Wielki kanion","Grand canyon"],n:6,vehicle:2,bolts:"0,0 6,0 0,-2 6,-2",grid:[-2,0],ship:"steam",
    build:"L0,-2:3,-1 L6,-2:3,-1 L1,0:0,-2 L2,0:0,-2 L3,0:3,-1 L4,0:6,-2 L5,0:6,-2",hang:true,coins:27},
  // Warsztat. Ma numer na liście, więc następne mosty idą od 18.
  17:{name:["Wolna budowa","Free build"],n:6,vehicle:0,bolts:"0,0 6,0 0,-2 6,-2",grid:[-2,2]},
  18:{name:["Pierwsza belka","First beam"],n:2,vehicle:0,road:2,bolts:"0,0 2,0 0,1 2,1",build:"D1,0:0,1",goal:1,practice:true},
  19:{name:["Dwie podpory","Two props"],n:3,vehicle:0,road:3,bolts:"0,0 3,0 0,1 3,1",build:"D1,0:0,1 D2,0:3,1",goal:2},
  // Długa belka zabiera najwięcej monet i łamie się pierwsza. Na krótką starczy dopiero, gdy długa zniknie.
  20:{name:["Długa czy krótka?","Long or short?"],n:3,vehicle:0,road:3,bolts:"0,0 3,0 0,1 3,1",start:"D1,0:0,1",spare:"D2,0:0,1",
    build:"D2,0:3,1",goal:4,coins:8},
  // Monet wystarcza na trzy krótkie belki: po jednej do każdego kółka.
  21:{name:["Dwa filary","Two piers"],n:4,vehicle:0,road:4,bolts:"0,0 4,0 1,1 3,1",build:"D1,0:1,1 D3,0:3,1 D2,0:1,1",goal:4,coins:9},
  22:{name:["Kładka na palach","Footbridge"],n:4,vehicle:4,bolts:"0,0 4,0 1,1 2,1 3,1",start:"D1,0:1,1 D2,0:2,1 D3,0:3,1",goal:6,coins:8,practice:true},
  23:{name:["Wieża z kwadratów","Tower of squares"],n:1,vehicle:0,road:1,bolts:"0,2 1,2",joints:"0,1 1,1",
    start:"D0,0:0,1 D1,0:1,1 D0,1:0,2 D1,1:1,2 D0,1:1,1",build:"D0,0:1,1 D0,1:1,2",goal:1,frame:true},
  24:{name:["Cięższy pojazd","Heavier load"],n:2,vehicle:3,road:2,bolts:"0,0 2,0 0,1 2,1",start:"D1,0:0,1",build:"D1,0:2,1",goal:7,coins:8,practice:true},
  // Boczne kółka potrzebują drugiej belki, i to krótkiej: z dolnych śrub jest za daleko.
  25:{name:["Po dwie belki","Two by two"],n:4,vehicle:3,bolts:"0,0 4,0 0,1 2,1 4,1 0,2 4,2",start:"D1,0:0,1 D2,0:2,1 D3,0:4,1",
    build:"D1,0:2,1 D3,0:2,1",goal:7,coins:18},
  // Stal potrzebna jest tylko na długą belkę, a na obie nie starczy.
  26:{name:["Jedna ze stali","One of steel"],n:3,vehicle:0,bolts:"0,0 3,0 0,1",build:"D1,0:0,1 S2,0:0,1",goal:4,coins:22},
  27:{name:["Trójkąt nad drogą","Triangle above"],n:2,vehicle:0,road:2,bolts:"0,0 2,0",joints:"1,-1",start:"D0,0:1,-1 D2,0:1,-1",
    build:"D1,0:1,-1",goal:2,coins:10,practice:true},
  28:{name:["Druga połowa","The other half"],n:4,vehicle:0,road:4,bolts:"0,0 4,0",joints:"1,-1 2,-1 3,-1",
    start:"D0,0:1,-1 D1,0:1,-1 D2,0:1,-1 D1,-1:2,-1 D2,0:2,-1 D2,-1:3,-1",build:"D2,0:3,-1 D3,0:3,-1 D4,0:3,-1",goal:2,coins:28},
  // Lina pod drogą zwisa. Pociąg urwie też drewno zawieszone na wieży.
  29:{name:["Lina nie pcha","Ropes can’t push"],n:2,vehicle:2,road:2,bolts:"0,0 2,0 0,-2 2,-2 0,1",start:"L1,0:0,1",build:"L1,0:0,-2",goal:5,coins:7},
  30:{name:["Maszt na wyspie","Island mast"],n:4,vehicle:2,bolts:"0,0 2,0 4,0 2,-2",build:"L1,0:2,-2 L3,0:2,-2",goal:11,coins:8},
  // Śruby są głęboko i długie belki pękają. Z węzłem w połowie wystarczą krótkie.
  31:{name:["Drzewko","Little tree"],n:2,vehicle:3,road:2,bolts:"0,0 2,0 0,2 2,2",grid:[1,1],build:"D0,2:1,1 D2,2:1,1 D1,0:1,1",goal:7,coins:10}
};
// Trasa. Rozdział dokłada jedną rzecz i zaczyna się od mostu, na którym widać tylko ją. Narzędzie, od którego rozdział ma nazwę, zostaje już na zawsze.
const CHAPTERS = [
  ["wood",[18,19]], ["triangle",[1,23]], ["remove",[20,21]], ["road",[22,2]], ["bus",[24,25]], ["steel",[3,26]],
  ["truss",[27,28,4]], ["cable",[29,5,30]], ["joint",[31,6,7]], ["place",[13,10,8,9,14]], ["finish",[12,11,16,15]]
];
const PATH = CHAPTERS.flatMap(([,boards]) => boards), FREE = 17;
const stepOf = id => PATH.indexOf(id)+1;
