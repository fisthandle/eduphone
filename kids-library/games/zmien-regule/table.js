// Rozdział „Tabelka”: karta leży tam, gdzie spotykają się jej wiersz i kolumna.
// Plansze są w boards.js, a dźwięk, dziennik i wspólne kształty w index.html.
function readCard(code) {
  const find = letters => { const i = [...letters].findIndex(letter => code.includes(letter)); return i<0 ? undefined : i; };
  return {color:find("RBYG"),shape:find("sctq"),count:Number(code.match(/\d/)) || undefined};
}
const TABLES = Object.fromEntries(Object.entries(LESSONS).flatMap(([goal,boards]) => Object.entries(boards).map(([n,board],i) => {
  const [rows,cols,lying,belt,bin] = board.split("|").map(part => part.trim());
  return [n,{goal,first:!i,rows:rows.split(" "),cols:cols.split(" "),lying:lying.split(" / ").map(row => row.split(" ")),
    belt:belt.split(" / ").map(cards => cards.split(" ")),bin:!!bin}];
})));

let table, view, picked, tip, script, shown, still, pictures;
const tabling = () => phase === "table";
const later = (ms,run) => { script.push({at:performance.now()+ms,run}); animate(); };
const SCALE = [1,1.125,1.25,1.333,1.5,1.667,1.875,2];
const agrees = (plate,card) => ["color","shape","count"].every(key => plate[key]===undefined || plate[key]===card[key]);
// Pole karty wynika z obu tabliczek. Karta, która nie ma pola, należy do kosza.
function fieldOf(card) {
  const r = table.rows.findIndex(row => agrees(row,card)), c = table.cols.findIndex(col => agrees(col,card));
  return r<0 || c<0 ? undefined : [r,c];
}
const cardOn = ([r,c]) => table.cards.find(card => !card.loose && card.at?.[0]===r && card.at[1]===c);
const waiting = () => table.cards.filter(card => !card.at || card.loose);
const freeFields = () => table.rows.flatMap((_,r) => table.cols.map((_,c) => [r,c])).filter(field => !cardOn(field));
// Haczyk sprawdza gotową tabelkę: wszystkie karty leżą albo nie ma już wolnego pola.
const ready = () => !waiting().length || !table.bin && !freeFields().length;
const right = card => card.at==="bin" ? !fieldOf(card) : !!card.at && !card.loose && String(card.at)===String(fieldOf(card));

function openTable(board) {
  const plate = code => ({...readCard(code),code,hidden:code[0]==="?",shut:Number(code[0]==="?"),glow:0});
  const card = (code,at) => ({count:1,...Object.fromEntries(Object.entries(readCard(code)).filter(([,v]) => v!==undefined)),code,at,fixed:!!at,clamp:at ? 1 : 0});
  table = {...board,rows:board.rows.map(plate),cols:board.cols.map(plate),
    cards:board.lying.flatMap((row,r) => row.flatMap((code,c) => code==="." ? [] : [card(code,[r,c])])),
    next:(board.belt[1] || []).map(code => card(code)),invite:round.practice};
  for (const code of board.belt[0]) arrive(card(code));
  picked = tip = null;
  script = [];
}
// Karta wraca na swoje miejsce na taśmie, a gdy jest zajęte, na pierwsze wolne.
function seat(card) {
  const taken = table.cards.filter(other => other!==card && !other.at).map(other => other.slot);
  card.at = card.loose = undefined;
  for (let i=0;card.slot===undefined || taken.includes(card.slot);i++) card.slot = i;
}
function arrive(card) {
  table.cards.push(card);
  seat(card);
  card.riding = true;
}

function layoutTable() {
  const m = table.rows.length, n = table.cols.length, frame = 11, tag = .7, spare = .24;
  // Po dzwonku na taśmę może trafić każda karta, także ta, która leżała od początku.
  const movable = table.belt[1] ? table.cards.length+table.next.length : table.belt[0].length;
  const lines = movable>(wide ? 4 : 5) ? 2 : 1, across = Math.ceil(movable/lines), foot = table.bin ? 118 : 78;
  // W pionie tabelka zostawia każdej taśmie 90 px, żeby karty były duże także na niskim ekranie.
  const s = wide ? Math.min((H-2*frame-12)/(m+tag+spare),(W*.56-2*frame)/(n+tag+spare),118)
    : Math.min((W-2*frame-8)/(n+tag+2*spare),(H-foot-90*lines-20-2*frame)/(m+tag+spare),118);
  const p = tag*s, w = n*s+p+2*frame, h = m*s+p+2*frame;
  // Niska tabelka wisi niżej, bliżej kart. Pod nią zostaje miejsce na kartę wysuniętą w pół drogi.
  const x = wide ? 10 : (W-w)/2, y = wide ? Math.max(8,(H-h-spare*s)/2) : 20+Math.max(0,H-foot-h-lines*(s+56)-60)*.6;
  const left = wide ? x+w+spare*s+10 : 0, top = wide ? 6 : y+h+spare*s, room = (H-foot-top)/lines, thick = Math.min(26,room*.26);
  const card = s*.87, k = Math.min(card,(W-left-12)/across-8,room-thick-12);
  const bin = table.bin && {x:left+16,y:H-foot+6,w:Math.min(104,(W-left)*.3),h:foot-12};
  view = {x,y,w,h,s,p,card,gx:x+frame+p,gy:y+frame+p,left,top,room,thick,k,across,lines,foot,bin,step:Math.min((W-left-12)/across,k+20)};
  $("action").style.left = (wide || bin ? (left+W+(bin ? bin.w : 0))/2 : W/2)+"px";
  still = picture(W,H,cabinet);
  pictures = new Map();
  for (const card of table.cards) Object.assign(card,spotOf(card),card.riding && {x:spotOf(card).x+W-left});
  for (const plate of [...table.rows,...table.cols]) Object.assign(plate,plateSpot(plate));
}
const fieldSpot = ([r,c]) => ({x:view.gx+(c+.5)*view.s,y:view.gy+(r+.5)*view.s});
function plateSpot(plate) {
  const {gx,gy,s,p} = view, r = table.rows.indexOf(plate), c = table.cols.indexOf(plate);
  return r<0 ? {x:gx+(c+.5)*s,y:gy-p/2,turn:0} : {x:gx-p/2,y:gy+(r+.5)*s,turn:-Math.PI/2};
}
function spotOf(card) {
  const {s,k,left,top,room,thick,across,step,bin} = view;
  if (card.at==="bin") return {x:bin.x+bin.w/2,y:bin.y+2,k:bin.w*.56};
  if (card.at) {
    const {x,y} = fieldSpot(card.at);
    // Jedna dobra cecha: karta wysuwa się w pół drogi wzdłuż swojego wiersza albo swojej kolumny.
    return card.loose ? {x:x+(card.loose==="row" ? s/2 : 0),y:y+(card.loose==="col" ? s/2 : 0),k:s*.62} : {x,y,k:view.card};
  }
  const line = Math.floor(card.slot/across), i = card.slot%across;
  return {x:(left+W)/2+(i-(across-1)/2)*step,y:top+room*(line+1)-thick-8-k/2,k};
}

// --- Dotyk: przeciąganie albo dotknięcie karty, a potem pola ---
const LIFT = 20; // karta w ręce wystaje nad palec
function targetAt({x,y}) {
  const {gx,gy,s,bin} = view, edge = .22, c = (x-gx)/s, r = (y-gy)/s, m = table.rows.length, n = table.cols.length;
  if (bin && x>bin.x-12 && x<bin.x+bin.w+12 && y>bin.y-30) return "bin";
  if (r<-edge || c<-edge || r>m+edge || c>n+edge) return undefined;
  return [Math.max(0,Math.min(m-1,Math.floor(r))),Math.max(0,Math.min(n-1,Math.floor(c)))];
}
function cardAt({x,y}) {
  // Każda karta ma dla palca co najmniej 52 px. Wygrywa ta pod palcem, wysunięta przed zwykłą, bo leży na wierzchu.
  const gap = card => Math.max(0,Math.max(Math.abs(card.x-x),Math.abs(card.y-y))-card.k/2);
  return table.cards.filter(card => !card.fixed && card.at!=="bin" && gap(card)<=Math.max(2,26-card.k/2))
    .sort((a,b) => gap(a)-gap(b) || !!b.loose-!!a.loose)[0];
}
function pressTable(ev,p,follow) {
  if (table.demo) endDemo();
  if (script.length) return;
  table.invite = false;
  const card = cardAt(p), before = picked;
  if (!card) { touchSpot(p); return; }
  picked = card;
  held = {x:p.x,y:p.y};
  sound(2,2.3,false);
  drag = KidsSafeDrag.begin(ev,{
    onMove(e) { held = follow(e); animate(); },
    onCancel() { held = picked = null; animate(); },
    onEnd(e,{dx,dy}) {
      const spot = follow(e);
      held = null;
      if (Math.hypot(dx,dy)>14) place(card,targetAt({x:spot.x,y:spot.y-LIFT}),true);
      else if (before===card) picked = null;
      else if (before && Array.isArray(card.at) && !card.loose) place(before,card.at);
      animate();
    }
  });
  if (!drag) held = picked = null;
}
// Dotknięcie tabliczki, dzwonka, pola albo kosza. Tabliczki pokazują, czym rządzą, a wybrana karta czeka na swoje pole.
function touchSpot(p) {
  const {x,y,gx,gy,s} = view, r = Math.floor((p.y-gy)/s), c = Math.floor((p.x-gx)/s);
  const strip = p.x>x && p.y>y && (r<0 ? c<table.cols.length : c<0 && r<table.rows.length), spot = strip ? [r,c] : targetAt(p);
  if (strip && r<0 && c<0) {
    // Dzwonek w rogu dzwoni na próbę.
    if (table.next.length) { table.bell = performance.now(); sound(1,.8,false); }
  } else if (picked && spot && !strip) place(picked,spot);
  else if (spot==="bin") {
    const last = table.cards.findLast(card => card.at==="bin");
    if (last) place(last);
    else { table.lid = performance.now(); sound(2,1.1,false); }
  } else if (spot) {
    for (const [plate,note] of [[table.rows[spot[0]],spot[0]],[table.cols[spot[1]],spot[1]+4]]) if (plate) nod(plate,note);
  } else if (picked) { picked = null; sound(2,1.4,false); }
}
function nod(plate,note,ms=750) {
  plate.until = performance.now()+ms;
  sound(0,SCALE[note],false);
}
function place(card,spot,dragged=false) {
  const from = card.loose ? undefined : card.at;
  const there = Array.isArray(spot) && table.cards.find(other => other!==card && String(other.at)===String(spot));
  if (dragged) picked = null;
  if (there?.fixed) { there.hop = performance.now(); sound(2,.9,false); return; }
  picked = null;
  // Dwie karty zamieniają się miejscami. Ślad poprzedniej próby ustępuje nowej karcie.
  if (there) { if (Array.isArray(from) && !there.loose) there.at = from; else seat(there); }
  if (spot) { card.at = spot; card.loose = undefined; }
  else seat(card);
  if (tip?.card===card) tip = null;
  moves++;
  log("place",{card:card.code,at:spot || "belt",dragged});
  sound(2,spot ? 1.8 : 1.4,false);
  hud();
}

// --- Sprawdzanie ---
function checkTable() {
  const now = performance.now();
  if (table.demo) endDemo();
  if (script.length || held) return;
  if (!ready()) {
    for (const card of waiting()) card.hop = now;
    sound(2,1.3,false);
    animate();
    return;
  }
  picked = tip = null;
  const tried = table.cards.filter(card => card.at && !card.loose && !card.fixed), wrong = tried.filter(card => !right(card));
  tried.filter(right).forEach((card,i) => later(120+i*95,() => { card.fixed = true; sound(0,SCALE[i%8],false); }));
  const end = 160+(tried.length-wrong.length)*95;
  log("check",{wrong:wrong.length});
  if (wrong.length) {
    // Samo nietrafione sprawdzenie też jest pomyłką: bez błędu jest tylko tabelka dobra za pierwszym razem.
    mistakes += wrong.length+1;
    later(end+120,() => { wrong.forEach(giveBack); sound(2,.8,false); hud(); });
    KB.logLevel(state.level,false,mistakes,KidsHints.finish(state,state.level,state.hints[state.level],false),moves,(now-started)/1000);
  } else if (table.next.length) later(end+350,ring);
  else {
    later(end+80,() => {
      for (const plate of [...table.rows,...table.cols]) Object.assign(plate,{hidden:false,until:performance.now()+1000});
      table.cards.filter(card => card.loose).forEach(seat);
      [1,1.25,1.5].forEach((pitch,i) => later(i*130,() => sound(1,pitch,false)));
    });
    later(end+1150,win);
  }
  animate();
}
function giveBack(card) {
  const [row,col] = card.at==="bin" ? [] : [table.rows[card.at[0]],table.cols[card.at[1]]].map(plate => agrees(plate,card) && plate);
  if (!row && !col) { seat(card); return; }
  card.loose = row ? "row" : "col";
  (row || col).until = performance.now()+1300;
}
// Dzwonek: tabliczki wierszy i kolumn zamieniają się miejscami, klamry puszczają, a na taśmę wjeżdża reszta kart.
function ring() {
  sound(1,.8,false);
  log("rule_change",{from:"rows",to:"cols"});
  table.bell = performance.now();
  later(450,() => {
    [table.rows,table.cols] = [table.cols,table.rows];
    for (const card of table.cards) card.fixed = false;
    table.next.splice(0).forEach(card => { arrive(card); Object.assign(card,spotOf(card),{x:W+view.k}); });
    hud();
  });
  later(1100,() => sound(1,1,false));
}
// Pokaz na pierwszej planszy: zapala się wiersz, potem kolumna, a karta wpada tam, gdzie się spotkały.
function showMeeting() {
  if (state.level!==FIRST_TABLE) return;
  const card = table.cards[0], [r,c] = fieldOf(card);
  table.demo = true;
  later(700,() => { card.hop = performance.now(); sound(2,2.3,false); });
  later(1250,() => nod(table.rows[r],0,2100));
  later(1900,() => nod(table.cols[c],4,1450));
  later(2550,() => { card.at = [r,c]; sound(2,1.8,false); });
  later(3000,() => { sound(0,1.5,false); endDemo(); });
}
function endDemo() {
  const card = table.cards[0];
  table.demo = false;
  script = [];
  for (const plate of [...table.rows,...table.cols]) plate.until = 0;
  card.at = fieldOf(card);
  card.fixed = true;
  hud();
}
// Żarówka zapala wiersz jednej karty, a za drugim razem jej kolumnę. Dla zbędnej karty uchyla kosz. Kładzie dziecko.
function tipTable() {
  if (table.demo) endDemo();
  const placed = field => { const card = cardOn(field); return card && right(card); };
  const lost = [...waiting(),...table.cards.filter(card => card.at && !card.loose && !right(card))]
    .filter(card => fieldOf(card) ? !placed(fieldOf(card)) : table.bin);
  const told = tip && (!fieldOf(tip.card) || tip.row && tip.col);
  const card = !told && lost.find(card => card===tip?.card) || lost.find(card => card===picked && card!==tip?.card) || lost.find(card => card!==tip?.card);
  sound(1,1.25,false);
  if (!card) {
    // Nie ma już czego podpowiadać: zostaje haczyk albo karta, o której żarówka powiedziała wszystko.
    if (lost.length) tip.card.hop = performance.now();
    else $("action").animate({scale:[1,1.12,1]},{duration:350,iterations:2});
    animate();
    return false;
  }
  if (tip?.card===card) tip.row = tip.col = true;
  else tip = {card,row:card.loose!=="row",col:card.loose==="row"};
  return true;
}

// --- Rysunek ---
// Rysunek robiony raz na osobnym płótnie, żeby palec prowadził kartę płynnie.
function picture(w,h,draw) {
  const main = ctx, scale = canvas.width/W, sheet = document.createElement("canvas");
  sheet.width = Math.ceil(w*scale);
  sheet.height = Math.ceil(h*scale);
  ctx = sheet.getContext("2d");
  ctx.scale(scale,scale);
  ctx.lineCap = ctx.lineJoin = "round";
  draw();
  ctx = main;
  return sheet;
}
// Znak tabliczki i awers karty powstają raz na rozmiar planszy.
function sprite(name,draw) {
  const size = view.s;
  if (!pictures.has(name)) pictures.set(name,picture(size,size,() => { ctx.translate(size/2,size/2); draw(size); }));
  return pictures.get(name);
}
function cabinet() {
  const {x,y,w,h,gx,gy,s,foot} = view;
  hall();
  counter(H-foot);
  for (const pos of [x+w*.2,x+w*.8]) {
    line(pos,0,pos,y+6,"#3d473f",9);
    line(pos-2,0,pos-2,y+6,"#eab16c",3);
  }
  box(x,y+6,w,h,20,"#301c1980");
  box(x,y,w,h,20,grad(0,y,0,y+h,"#ffeda1","#d69449","#ffda80"),"#694624",2);
  box(x+6,y+6,w-12,h-12,15,grad(0,y,0,y+h,"#13383e","#22605a"),"#714328",2);
  for (const a of [x+15,x+w-15]) for (const b of [y+15,y+h-15]) screw(a,b,3);
  table.rows.forEach((_,r) => table.cols.forEach((_,c) => {
    const a = gx+c*s+3, b = gy+r*s+3, q = s-6;
    box(a,b,q,q,q*.15,grad(0,b,0,b+q,"#0a252b","#184a4b"),"#071c21",1.5);
    box(a+2,b+2,q-4,q*.2,q*.1,grad(0,b,0,b+q*.22,"#00000070","#00000000"));
    line(a+q*.16,b+q-1,a+q*.84,b+q-1,"#ffffff38",1.6);
  }));
}
// Każda farba ma własną fakturę, żeby dało się ją poznać także bez barwy: kropki, fale, skosy, kratka.
function grain(color,x,y,r) {
  const gap = Math.max(5.2,r*.4), n = Math.ceil(r*1.3/gap);
  ctx.save();
  ctx.clip();
  ctx.globalAlpha = .66;
  for (let i=-n;i<=n;i++) {
    const d = i*gap;
    if (color===0) for (let j=-n;j<=n;j++) dot(x+(j+Math.abs(i%2)/2)*gap*1.1,y+d,gap*.23,shade[0]);
    else if (color===1) {
      ctx.beginPath();
      for (let j=-r*1.2;j<=r*1.2;j+=2) ctx.lineTo(x+j,y+d+Math.sin(j*4/gap)*gap*.2);
      fill(null,shade[1],gap*.3);
    } else if (color===2) line(x+d*1.25-r*1.2,y+r*1.2,x+d*1.25+r*1.2,y-r*1.2,shade[2],gap*.36);
    else {
      line(x+d*1.15,y-r*1.2,x+d*1.15,y+r*1.2,shade[3],gap*.22);
      line(x-r*1.2,y+d*1.15,x+r*1.2,y+d*1.15,shade[3],gap*.22);
    }
  }
  ctx.restore();
}
function splat(color,r) {
  const reach = [1.2,.66,1.08,.62,1.22,.7,1.02,.64,1.16,.68,1.1,.62], at = i => {
    const a = i*tau/12-.35, d = r*reach[i%12];
    return [d*Math.cos(a),d*Math.sin(a)];
  };
  const path = () => {
    ctx.beginPath();
    for (let i=0;i<=12;i++) {
      const [x,y] = at(i), [X,Y] = at(i+1);
      if (i) ctx.quadraticCurveTo(x,y,(x+X)/2,(y+Y)/2);
      else ctx.moveTo((x+X)/2,(y+Y)/2);
    }
  };
  dot(r*.98,-r*.86,r*.16,paint[color],shade[color],1.2);
  dot(-r*.98,r*.8,r*.12,paint[color],shade[color],1.2);
  path();
  fill(grad(-r,-r,r,r,"#fff9c7",paint[color],paint[color],shade[color]),shade[color],2);
  path();
  grain(color,0,0,r);
}
function plateShape(a,b) {
  // Strzałka wskazuje pola, którymi rządzi tabliczka.
  const x = a/2, y = b/2, neck = y-7;
  ctx.beginPath();
  ctx.moveTo(-x+9,-y);
  ctx.arcTo(x,-y,x,neck,9);
  ctx.arcTo(x,neck,9,neck,8);
  ctx.lineTo(9,neck);
  ctx.lineTo(0,y);
  ctx.lineTo(-9,neck);
  ctx.arcTo(-x,neck,-x,-y,8);
  ctx.arcTo(-x,-y,0,-y,9);
  ctx.closePath();
}
function drawPlate(plate) {
  const {s,p} = view, a = s-8, b = p-3, r = Math.min(a,b)*.31, {turn,glow,color,shape:figure,count} = plate;
  ctx.save();
  ctx.translate(plate.x,plate.y);
  ctx.rotate(turn);
  if (glow>.02) {
    ctx.globalAlpha = glow;
    plateShape(a+9,b+9);
    fill("#fff38a");
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.rotate(-turn);
  ctx.translate(0,4);
  ctx.rotate(turn);
  plateShape(a,b);
  fill("#06191d80");
  ctx.restore();
  plateShape(a,b);
  fill(grad(0,-b/2,0,b/2,"#fffef4","#f4dfae"),"#8a5a2a",2);
  ctx.translate(0,-3);
  ctx.rotate(-turn);
  ctx.drawImage(sprite("znak "+plate.code,() => {
    if (color!==undefined) splat(color,r*(count ? 1.12 : 1));
    if (figure!==undefined) shape(figure,0,0,r*1.02,"#fffefa",ink,3);
    if (!count) return;
    const size = r*(color===undefined && figure===undefined ? 2.1 : 1.35), white = color!==undefined;
    label(count,0,size*.06,size,ink,a,900);
    if (!white) return;
    ctx.lineWidth = 5;
    ctx.strokeStyle = ink;
    ctx.strokeText(count,0,size*.06);
    label(count,0,size*.06,size,"#fff",a,900);
  }),-s/2,-s/2,s,s);
  ctx.rotate(turn);
  ctx.translate(0,3);
  if (plate.shut>.02) {
    plateShape(a-3,b-3);
    ctx.clip();
    ctx.translate(0,(plate.shut-1)*b);
    box(-a/2,-b/2,a,b,0,grad(-a/2,0,a/2,0,"#7f9c9d","#dbe8e2","#8aa6a6","#5f7e82"));
    for (let i=-2;i<=3;i++) line(-a/2,i*b/5,a/2,i*b/5,"#3c5d62",1.5);
    ctx.rotate(-turn);
    label("?",0,1,r*2.2,"#17393f",a,900);
  }
  ctx.restore();
}
const cardFace = ({code,color,shape:figure,count}) => sprite(code,size => {
  const q = size-3, places = [,[[0,0,.33]],[[-.2,-.19,.215],[.2,.19,.215]],[[0,-.22,.19],[-.225,.19,.19],[.225,.19,.19]]][count];
  box(-q/2,-q/2+3,q,q-2,q*.16,"#c9b98f");
  box(-q/2,-q/2,q,q-3,q*.16,grad(0,-q/2,0,q/2,"#fffef6","#fbf1d6"),"#65938d",1.4);
  for (const [x,y,r] of places) {
    token({color,shape:figure},x*q,y*q-1,r*q);
    shape(figure,x*q,y*q-1,r*q*.94);
    grain(color,x*q,y*q-1,r*q);
  }
});
function drawCard(card) {
  const inHand = card===picked, up = inHand ? (held ? 1 : .5) : 0, k = card.k*(1+up*.1);
  const hop = Math.sin(Math.PI*Math.min(1,Math.max(0,(clock-(card.hop || 0))/300)))*13;
  ctx.save();
  ctx.translate(card.x,card.y-hop-(inHand && !held ? 7 : 0));
  if (card.loose) ctx.rotate(.06);
  box(-k/2+1,-k/2+4+up*9,k-2,k,k*.16,"#04181d"+(up ? "50" : "66"));
  if (inHand && !held || tip?.card===card) box(-k/2-5,-k/2-5,k+10,k+10,k*.2,"#ffe94d");
  ctx.drawImage(cardFace(card),-k/2,-k/2,k,k);
  if (card.clamp>.02) for (const a of [-1,1]) for (const b of [-1,1]) {
    const d = k/2+(1-card.clamp)*8, x = a*d, y = b*d, arm = k*.2;
    ctx.globalAlpha = card.clamp;
    for (const [color,width] of [["#5d3a14",7],["#ffd46b",4]]) {
      ctx.beginPath();
      ctx.moveTo(x-a*arm,y);
      ctx.lineTo(x,y);
      ctx.lineTo(x,y-b*arm);
      fill(null,color,width);
    }
  }
  ctx.restore();
}
function drawTable() {
  const dt = Math.min(40,clock-(shown || clock)), due = script.filter(step => step.at<=clock);
  shown = clock;
  script = script.filter(step => step.at>clock);
  for (const step of due) step.run();
  const {rows,cols,cards,next} = table, {gx,gy,s,p,left,top,room,thick,lines,bin:basket} = view, plates = [...rows,...cols];
  let alive = !!(script.length || held || tip || table.invite);
  const glide = (thing,goal,ms) => {
    for (const key in goal) {
      const gap = goal[key]-thing[key];
      if (Math.abs(gap)<.02) thing[key] = goal[key];
      else { thing[key] += gap*(1-Math.exp(-dt/ms)); alive = true; }
    }
  };

  const lit = new Set(plates.filter(plate => clock<plate.until)), over = held && targetAt({x:held.x,y:held.y-LIFT});
  if (Array.isArray(over)) lit.add(rows[over[0]]).add(cols[over[1]]);
  const goal = tip && fieldOf(tip.card);
  if (goal && tip.row) lit.add(rows[goal[0]]);
  if (goal && tip.col) lit.add(cols[goal[1]]);
  alive ||= lit.size>0;
  for (const plate of plates) glide(plate,{...plateSpot(plate),glow:lit.has(plate) ? 1 : 0,shut:plate.hidden ? 1 : 0},130);
  for (const card of cards) {
    const spot = spotOf(card);
    if (card===picked && held) Object.assign(spot,{x:held.x,y:held.y-LIFT,k:view.card});
    glide(card,{...spot,clamp:card.fixed ? 1 : 0},card.riding ? 170 : 60);
    if (card.riding && Math.abs(card.x-spot.x)<1) card.riding = false;
    alive ||= clock-(card.hop || -999)<320;
  }
  const calling = tip?.card || table.invite && !table.demo && !held && !picked && waiting()[0];
  if (calling && clock-(calling.hop || 0)>1900) calling.hop = clock;

  ctx.drawImage(still,0,0,W,H);
  // Światło biegnie od tabliczki przez jej pola. Tam, gdzie spotkają się dwa, pole świeci mocniej.
  for (const plate of plates) if (plate.glow>.02) {
    const r = rows.indexOf(plate), c = cols.indexOf(plate);
    ctx.globalAlpha = .34*plate.glow;
    if (r>=0) box(gx,gy+r*s+3,cols.length*s*plate.glow-3,s-6,s*.14,"#c4ffe2");
    else box(gx+c*s+3,gy,s-6,rows.length*s*plate.glow-3,s*.14,"#c4ffe2");
    ctx.globalAlpha = 1;
  }
  if (Array.isArray(over)) {
    const {x,y} = fieldSpot(over);
    box(x-s/2+3,y-s/2+3,s-6,s-6,s*.14,null,"#fff38a",4);
  }
  // Ślad próby: karta z jedną dobrą cechą wisi na linii od tabliczki, która się zgadza.
  for (const card of cards) if (card.loose) {
    const plate = card.loose==="row" ? rows[card.at[0]] : cols[card.at[1]];
    line(plate.x,plate.y,card.x,card.y,"#fff2a066",13);
    line(plate.x,plate.y,card.x,card.y,"#fff6c0",4.5);
  }
  plates.forEach(drawPlate);
  if (next.length || clock-(table.bell || -9999)<1600) {
    const age = clock-(table.bell || -9999), v = age<1600 ? Math.sin(age*.03)*(1-age/1600) : 0;
    ctx.save();
    ctx.translate(gx-p/2,gy-p/2);
    ctx.scale(p*.0074,p*.0074);
    ctx.translate(-50,-54);
    instrument(1,v);
    ctx.restore();
    alive ||= age<1600;
  }
  const riding = cards.find(card => card.riding);
  for (let i=0;i<lines;i++) belt(left-12,top+room*(i+1)-thick-4,thick,riding ? riding.x-spotOf(riding).x : 0);
  if (basket) {
    // Na pierwszej planszy z koszem klapa dwa razy się uchyla: tu też można coś włożyć.
    const wave = table.first && clock-started<2400;
    const lid = over==="bin" || tip && !goal || clock-(table.lid || -999)<300 || wave && Math.sin((clock-started)*.0052)<-.2;
    alive ||= lid || wave;
    bin(basket,4,lid);
  }
  const layer = card => card===picked ? 3 : card.loose ? 2 : 1;
  for (const card of cards.toSorted((a,b) => layer(a)-layer(b))) {
    if (card.at!=="bin" || card===picked) { drawCard(card); continue; }
    // Z kosza wystaje tylko górna połowa karty.
    ctx.save();
    ctx.beginPath();
    ctx.rect(basket.x-20,0,basket.w+40,basket.y+basket.h*.11);
    ctx.clip();
    drawCard(card);
    ctx.restore();
  }
  table.alive = alive;
}
