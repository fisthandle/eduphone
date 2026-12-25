// Misje i trasa. Numer misji zostaje na zawsze, bo trzyma go zapis, a kolejność ustalają rozdziały na dole.
// Czego misja nie wymienia, to jest w porządku (stan wyjściowy w `experiment`). Klucz braku jest zarazem zdaniem lektora.
const CASES = {
  // Jeden brak
  breathless:{oxygen:.14}, thirsty:{water:.12}, hungry:{energy:.1,gut:0}, overheat:{heat:.88,effort:2}, cold:{heat:.04},
  dark:{light:"shade",sugar:.04}, drought:{soil:.06}, closed:{open:false,sugar:.04}, flood:{soil:1}, poor:{mineral:.08},
  // Dwa braki naraz
  m1:{oxygen:.15,water:.14}, m2:{soil:.08,light:"shade"}, m3:{oxygen:.14,water:.14,bpm:142}, m4:{energy:.12,oxygen:.16,gut:0},
  thirst:{energy:.12,water:.14,gut:0}, m5:{heat:.88,water:.14,coat:1,effort:2}, pant:{heat:.88,oxygen:.16,effort:2,coat:1},
  m9:{light:"shade",soil:.08}, shade:{light:"shade",open:false}, m10:{soil:1,mineral:.08}, pale:{soil:1,open:false},
  m11:{soil:.08,mineral:.08}, yellow:{light:"shade",mineral:.08}, m12:{soil:1,light:"shade"}
};
const CLINIC = ["breath","drink","food","coat","legs"], BED = ["can","leaf","drain","sun","compost"];
const RUNNER = {energy:.23,water:.22,gut:0};
// body, garden: czym da się coś zmienić u człowieka i u rośliny. Gdy są oba, dziecko przełącza widok.
// cases: co dolega. Drugie jest osobną obserwacją, a kolejność wypada losowo. start: stan wyjściowy, którego brak nie opisuje.
// changes: ile zmian przed próbą, bez tego dwie. plan: odcinki trasy, na którą wszystko ustawia się przed startem.
// live: odcinki, na których zmiany działają także w drodze. pace: ile wody i ciepła zabiera sekunda planu.
// exchange: ile gazów musi przejść między liściem a płucami. menu: posiłki do wyboru, layers: ubranie na cebulkę.
// win: co lektor mówi po wygranej, hints: dwie podpowiedzi. invite: narzędzia mrugają, bo jest tu coś nowego.
// practice: planszy nie da się przegrać albo wygrywa ją klikanie po kolei, więc liczy się tylko do trasy (reguły w tests/body_flow.mjs).
const BOARDS = {
  // Ciało: najpierw jeden brak i jedno narzędzie, potem wybór między znanymi
  18:{body:["breath"], cases:["breathless"], changes:1, win:"alive", hints:["hbreath","hblood"], invite:true, practice:true},
  19:{body:["drink"], cases:["thirsty"], changes:1, win:"alive", hints:["hdrink","hblood"], invite:true, practice:true},
  20:{body:["breath","drink"], cases:["breathless","thirsty"], changes:1, win:"alive", hints:["hblood","hgut"], practice:true},
  21:{body:["food"], cases:["hungry"], changes:1, menu:["oats","apple"], hints:["hfood","hgut"], invite:true, practice:true},
  22:{body:["breath","drink","food"], cases:["hungry","thirsty"], changes:1, hints:["hgut","hfood"]},
  23:{body:["coat"], cases:["overheat"], start:{coat:1,effort:0}, changes:1, hints:["hcoat","hgut"], invite:true, practice:true},
  24:{body:["legs"], cases:["overheat"], changes:1, hints:["hlegs","htemp"], invite:true, practice:true},
  25:{body:["breath","coat","legs"], cases:["cold","overheat"], changes:1, hints:["htemp","hcoat"]},
  // Dwa braki naraz
  1:{body:["breath","drink","legs"], cases:["m1"], win:"alive", hints:["hblood","hgut"], invite:true, practice:true},
  26:{body:["breath","drink","food"], cases:["m4","thirst"], hints:["hblood","hgut"]},
  3:{body:CLINIC, cases:["m3","thirst"], hints:["hblood","hgut"]},
  4:{body:CLINIC, cases:["m4","m3"], hints:["hblood","hgut"]},
  5:{body:CLINIC, cases:["m5","pant"], hints:["htemp","hgut"]},
  // Roślina, tak samo
  27:{garden:["sun"], cases:["dark"], changes:1, hints:["hsun","hgreen"], invite:true, practice:true},
  28:{garden:["can"], cases:["drought"], changes:1, hints:["hcan","hgreen"], invite:true, practice:true},
  29:{garden:["can","sun"], cases:["dark","drought"], changes:1, hints:["hgreen","hroot"], practice:true},
  30:{garden:["leaf"], cases:["closed"], changes:1, hints:["hleaf","hgreen"], invite:true, practice:true},
  31:{garden:["drain"], cases:["flood"], changes:1, hints:["hdrain","hroot"], invite:true, practice:true},
  32:{garden:["can","leaf","drain"], cases:["closed","flood"], changes:1, hints:["hroot","hleaf"]},
  33:{garden:["compost"], cases:["poor"], changes:1, hints:["hcompost","hgreen"], invite:true, practice:true},
  34:{garden:["can","sun","compost"], cases:["poor","dark"], changes:1, hints:["hgreen","hcompost"]},
  2:{garden:BED, cases:["m2"], invite:true},
  12:{garden:BED, cases:["m12"]},
  9:{garden:BED, cases:["m9","shade"]},
  10:{garden:BED, cases:["m10","pale"]},
  11:{garden:BED, cases:["m11","yellow"]},
  // Pszczoła i kwiaty
  35:{garden:["bee"], cases:["hbee"], start:{blooms:[false,true,true]}, changes:Infinity, win:"seeded", hints:["hpollen","hbee"], invite:true, practice:true},
  44:{garden:["flower","bee"], cases:["hflower"], start:{blooms:[false,true,false],beeTo:1,pollen:true}, changes:4, win:"seeded", hints:["hpollen","hbee"], invite:true},
  13:{garden:["flower","bee"], cases:["m13"], changes:5, win:"seeded", hints:["hpollen","hbee"]},
  // Plan przed startem: sam bidon, sam posiłek, potem oba
  36:{body:["drink"], cases:["hplan"], plan:["run","finish"], start:{...RUNNER,meal:"oats",gut:.68}, pace:{water:.03,heat:.008}, hints:["hdrink","htemp"], invite:true, practice:true},
  37:{body:["food"], cases:["m6"], plan:["run","finish"], start:{...RUNNER,bottle:2,water:.98}, pace:{water:.03,heat:.008}, hints:["htrack","hfood"], practice:true},
  6:{body:["food","drink"], cases:["m6"], plan:["run","hill","finish"], start:RUNNER, pace:{water:.03,heat:.008}, practice:true},
  7:{body:["food","drink","coat"], cases:["m7"], plan:["hill","hot","hill"], start:{...RUNNER,coat:1}},
  // Zmiany w drodze
  38:{body:["drink"], cases:["hlive"], live:["run"], start:{water:.39,effort:2}, hints:["hdrink","hgut"], invite:true, practice:true},
  39:{body:["breath","drink","coat","legs"], cases:["hlive"], live:["run","rest"], start:{oxygen:.48,water:.39,effort:2}, hints:["hgut","hlegs"]},
  8:{body:["breath","drink","coat","legs"], cases:["m8"], live:["run","hill","rest"], start:{oxygen:.48,water:.39,effort:2}, hints:["htemp","hgut"]},
  // Roślina od rana do świtu
  40:{garden:["leaf"], cases:["hloss"], live:["hot","night"], start:{soil:.6,sugar:.5}, win:"cycle", hints:["hleaf","hloss"], invite:true, practice:true},
  41:{garden:["can","leaf","sun"], cases:["hgreen"], live:["morning","night"], start:{open:false,light:"shade",soil:.56}, win:"cycle", hints:["hgreen","hsun"]},
  14:{garden:["can","leaf","drain","sun"], cases:["m14"], live:["morning","hot","night"], start:{open:false,light:"shade",soil:.56}, win:"cycle", hints:["hgreen","hloss"]},
  // Warstwy na górską wyprawę
  42:{body:["coat"], cases:["hcoat"], plan:["dawn","hill","summit"], start:{...RUNNER,meal:"oats",gut:.68,bottle:2,water:.98}, layers:true, pace:{water:.054,heat:.024}, hints:["hcoat","htemp"], invite:true, practice:true},
  15:{body:["food","drink","coat"], cases:["m15"], plan:["dawn","hill","summit"], start:RUNNER, layers:true, pace:{water:.054,heat:.024}},
  // Człowiek i roślina razem
  43:{body:["legs"], garden:["leaf"], cases:["hleaf"], live:["day","night"], start:{open:false,effort:2,water:.57,soil:.78}, exchange:.2, win:"together", hints:["hgas","hlegs"], invite:true},
  45:{body:["drink","legs"], garden:["can","leaf","sun"], cases:["m16"], live:["day","night"], start:{open:false,light:"shade",effort:2,water:.52,soil:.78}, exchange:.2, win:"together", hints:["hgas","htemp"]},
  16:{body:["drink","legs"], garden:["can","leaf","drain","sun"], cases:["m16"], live:["morning","day","night"], start:{open:false,light:"shade",effort:2,water:.57,soil:.59}, exchange:.46, win:"together", hints:["hgas","htemp"]},
  // Wolne laboratorium, poza trasą
  17:{body:CLINIC, garden:[...BED,"night","flower","bee"], cases:["m17"], changes:Infinity}
};
// Trasa: obrazek rozdziału i plansze. Rozdział wprowadza jedną nową rzecz, a potem każe wybierać między już znanymi.
const CHAPTERS = [
  ["breath", [18]],
  ["drink", [19,20]],
  ["food", [21,22]],
  ["coat", [23]],
  ["legs", [24,25]],
  ["body", [1,26,3,4,5]],             // dwa braki naraz
  ["sun", [27]],
  ["can", [28,29]],
  ["leaf", [30]],
  ["drain", [31,32]],
  ["compost", [33,34]],
  ["plant", [2,12,9,10,11]],
  ["bee", [35]],
  ["flower", [44,13]],
  ["start", [36,37,6,7]],             // plan na całą trasę
  ["check", [38,39,8]],               // zmiany w drodze
  ["night", [40,41,14]],              // zapas na noc
  ["layers", [42,15]],
  ["both", [43,45,16]]
];
const PATH = CHAPTERS.flatMap(([,boards]) => boards), FREE = 17;
const stepOf = id => PATH.indexOf(id)+1;
