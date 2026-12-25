// Krótkie plansze „Wykop”: przekrój ziemi ma 5 kolumn i 4 rzędy, górny rząd leży nad ziemią. Kolejność jest w missions.js.
// s = piasek, g = glina, k = kamień, * = to, co trzeba wydobyć, r = rura, p = przewód, w = drzewo z korzeniami, m = stary mur, # = skała.
// fuel: na ile nabrań starczy paliwa. Na wejściu w nową zasadę jest jedno w zapasie, dalej tylko tam, gdzie nie wystarcza
// kopanie na ślepo (reguły w tests/digging_flow.mjs). wide: jest też szeroka łyżka, pond: kształt stawu,
// high: wywrotka z wysoką burtą, load: ile klocków uniesie wywrotka. Skarb ma wtedy najkrótszą drogę za ciężką,
// a bez skarbu wywrotkę ładuje się do pełna. show: gest bez słów prowadzi do kamienia.
// practice: nie da się tu przegrać albo wystarcza kopanie na ślepo, więc plansza liczy się tylko do trasy.
const DIGS = {
  // I. Nabierz i wsyp
  14:{ground:"..*../ggggg/ggggg/#gggg", practice:true},
  15:{ground:"..s../gg*gg/ggggg/#gggg", practice:true},
  16:{ground:"...../sssgg/ss*gg/#gggg", high:true, practice:true},
  17:{ground:"...../sssgg/ggsgg/#g*gg", practice:true},
  // Z boku: dół jest gotowy, a kamienie tkwią w jego ścianach
  44:{ground:"...../gg.gg/gg.gg/#g.*g", show:true, practice:true},
  45:{ground:"...../gg.gg/g*.gg/#g.*g", practice:true},
  46:{ground:"gg.gg/gg.gg/gg.gg/#*g*g", practice:true},
  // Paliwo
  47:{ground:"..g../g.*g*/ggggg/#gggg", fuel:4, practice:true},
  65:{ground:"g..s./g.ggs/ggggs/#g*gg", fuel:5, practice:true},   // piasek z górki zsuwa się na kamień i zjada paliwo
  18:{ground:"ss.../sssgs/ggggg/#gg*g", fuel:5},
  19:{ground:"ss.gg/ssggg/sgg**/#gggg", fuel:5},
  20:{ground:"...../.g.gg/.gggg/#*g*g", fuel:5},
  21:{ground:".sgss/ggggg/gg*gg/#*ggg", fuel:6, high:true},
  // II. Uwaga, rura!
  22:{ground:".g.../ggrr./gg*gg/#gggg", fuel:5},
  23:{ground:"...ww/.gsss/ggggg/#**gg", fuel:5},
  24:{ground:"gggg./gmggg/g*ggg/#gggg", fuel:4},
  25:{ground:"ss.../sss../sp*gg/#gg*g", fuel:4},
  26:{ground:"ggg.s/ggggg/m**pp/#gggg", fuel:5},
  27:{ground:"...gg/ggggp/gmgg*/#gggg", fuel:4},
  28:{ground:"wwggg/ggppg/ggggg/#gg*g", fuel:5, high:true},
  29:{ground:".gg../gpgm./gg*mg/#gg*g", fuel:5},
  // III. Która łyżka?
  30:{ground:"...../..g../ggg**/#g*pp", fuel:4, wide:true},
  31:{ground:"..ggg/ggggg/ggrrg/#gggg", pond:"...../xxx../.x.../.....", fuel:4, wide:true},
  32:{ground:"..sss/*ssgg/sp*gg/#gggg", fuel:3, wide:true},
  33:{ground:"...../ggggg/ggrgg/#gggg", pond:"...../xxxxx/.x.x./.....", fuel:4, wide:true},
  34:{ground:"gss../grsss/g*g*g/#gggg", fuel:4, wide:true},
  35:{ground:"...../sssgg/ggggr/#gggg", pond:"...../xxxxx/xx.../.x...", fuel:4, wide:true},
  36:{ground:"..gss/ggggg/g*ggg/#ggg*", fuel:6, wide:true},
  // IV. Pełna wywrotka
  37:{ground:"...../ssks./gg*ss/#ggss", load:3},
  38:{ground:"...../..rrg/kkggs/#kggk", load:7},
  39:{ground:"...../k.s../kksps/#*sss", load:4},
  40:{ground:"...../.s..w/kkkkk/#kkks", load:8},
  41:{ground:"...../ms.../*sksp/#s*ss", load:5},
  42:{ground:"kkkkw/kkkkk/kkksg/#ksgg", load:11},
  43:{ground:"..sg./kwsgg/k*kr*/#kkkk", load:9, high:true}
};

const COLS = 5, ROWS = 4;
// Ile klocków waży porcja. Wszystko, co ma wagę, da się nabrać.
const HEFT = {s:1, g:2, k:3, "*":1};
const cellOf = (ground, c, r) => ground[r*COLS+c];
const rowsOf = text => text.replaceAll("/","");
// Pierwszy zajęty rząd kolumny, licząc od góry.
function topOf(ground, c) {
  let r = 0;
  while (r<ROWS && cellOf(ground,c,r)===".") r++;
  return r;
}
const inReach = (wide, c) => wide ? [c-1,c,c+1] : [c];
// Co da się teraz nabrać: [szeroka?, kolumna, rząd]. Wąska bierze z góry albo z boku, gdy obok jest równie głęboki dół.
// Szeroka zdziera rząd trzech porcji i staje na najwyższej z nich.
function scoopsIn(ground, wide) {
  const out = [], top = Array.from({length:COLS},(_,c) => topOf(ground,c));
  for (let c=0; c<COLS; c++) for (let r=top[c]; r<ROWS; r++)
    if (HEFT[cellOf(ground,c,r)] && (r===top[c] || top[c-1]>r || top[c+1]>r)) out.push([false,c,r]);
  if (wide) for (let c=1; c<COLS-1; c++) {
    const r = Math.min(top[c-1],top[c],top[c+1]);
    if (r<ROWS && inReach(true,c).every(i => cellOf(ground,i,r)==="." || HEFT[cellOf(ground,i,r)])) out.push([true,c,r]);
  }
  return out;
}
// Skąd łyżka bierze porcję: 0 z góry, a 1 i -1 z głębszego dołu po jej prawej i lewej.
function sideOf(ground, [wide,c,r]) {
  return wide || topOf(ground,c)===r ? 0 : c<COLS-1 && topOf(ground,c+1)>r ? 1 : -1;
}
// Ziemia po nabraniu: co jest w łyżce (got) i jak po kolei przesypały się porcje (falls: [z kolumny, z rzędu, do kolumny, do rzędu]).
// Wszystko spada w dół, a piasek zsuwa się też do sąsiedniego dołu głębszego o dwie porcje.
function scoop(ground, [wide,c,r]) {
  const g = [...ground], got = [], falls = [];
  const move = (c,r,to,row) => { g[row*COLS+to] = g[r*COLS+c]; g[r*COLS+c] = "."; falls.push([c,r,to,row]); };
  for (const i of inReach(wide,c)) if (cellOf(g,i,r)!==".") { got.push([i,cellOf(g,i,r)]); g[r*COLS+i] = "."; }
  for (let slide=true; slide;) {
    for (let i=0; i<COLS; i++) for (let j=ROWS-2; j>=0; j--) {
      let to = j;
      while (HEFT[cellOf(g,i,j)] && cellOf(g,i,to+1)===".") to++;
      if (to>j) move(i,j,i,to);
    }
    slide = null;
    for (let i=0; i<COLS; i++) {
      const top = topOf(g,i);
      if (cellOf(g,i,top)==="s") for (const to of [i-1,i+1]) {
        const drop = to<0 || to>=COLS ? 0 : topOf(g,to)-top;
        if (drop>=2 && !(slide?.drop>=drop)) slide = {i,top,to,drop};
      }
    }
    if (slide) move(slide.i,slide.top,slide.to,topOf(g,slide.to)-1);
  }
  return {ground:g.join(""),got,falls};
}
// Ile jeszcze brakuje: sztuk do wydobycia, porcji w zaznaczonym stawie albo klocków do pełnej wywrotki. Poniżej zera jest za ciężko.
function missingIn({pond, load}, ground, weight) {
  const left = [...ground].filter((ch,i) => pond ? rowsOf(pond)[i]==="x" && ch!=="." : ch==="*").length;
  return load && (weight>load || !left) ? load-weight : left;
}
// Najkrótsza droga z bieżącego stanu: lista nabrań albo null, gdy paliwa już nie starczy.
function digPlan(board, ground, weight, fuel = 6) {
  const most = (board.load ? 3 : 1)*(board.wide ? 3 : 1), seen = new Set([ground]);
  let edge = [{ground,weight,path:[]}];
  for (let left=fuel; left>0; left--) {
    const next = [];
    for (const at of edge) for (const move of scoopsIn(at.ground,board.wide)) {
      const {ground,got} = scoop(at.ground,move), weight = at.weight+got.reduce((sum,[,ch]) => sum+HEFT[ch],0);
      const missing = missingIn(board,ground,weight), path = [...at.path,move];
      if (!missing) return path;
      if (missing<0 || missing>most*(left-1) || seen.has(ground)) continue;
      seen.add(ground);
      next.push({ground,weight,path});
    }
    edge = next;
  }
  return null;
}
