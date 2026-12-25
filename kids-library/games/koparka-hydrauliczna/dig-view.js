// Scena „Wykopu”: przekrój ziemi, wskaźnik paliwa, dwie łyżki i ładunek wywrotki. Zasady są w digs.js, gest w dig-play.js.
// To, co się nie rusza, rysujemy poza ekranem: tło i wywrotkę raz na rozmiar ekranu, a ziemię, kanister i półkę po zmianie.
const VIEW = {left:7,right:523,top:48,bottom:446};
const DIRT = {s:"#e6bd6b",g:"#ad6a3a",k:"#93a5b2","*":"#ad6a3a"}, SEAM = {s:"#8f611f70",g:"#47220d78",k:"#26343ea0"};
let layers;

function digFit(w, h) {
  k = Math.min(w/(VIEW.right-VIEW.left),h/(VIEW.bottom-VIEW.top));
  const y = clamp(.64*h-315*k,-VIEW.top*k,Math.max(-VIEW.top*k,h-VIEW.bottom*k));
  view = {x:(w-(VIEW.right+VIEW.left)*k)/2,y,w,h};
  layers = null;
}
// Rysuje poza ekranem tymi samymi narzędziami co resztę gry. Wymiary w jednostkach sceny.
function offscreen(w, h, scale, paintIt) {
  const sheet = document.createElement("canvas"), n = canvas.width/W*scale, screen = c;
  sheet.width = Math.ceil(w*n); sheet.height = Math.ceil(h*n);
  c = sheet.getContext("2d");
  c.lineCap = c.lineJoin = "round"; c.scale(n,n);
  paintIt();
  c = screen;
  return sheet;
}
// Obraz z pamięci, w pikselach ekranu. Rysuje się od nowa dopiero wtedy, gdy zmieni się klucz.
function stamp(name, key, x, y, w, h, paintIt) {
  if (layers[name]?.key!==key) layers[name] = {key,sheet:offscreen(w,h,1,() => { c.translate(-x,-y); paintIt(); })};
  c.drawImage(layers[name].sheet,x,y,w,h);
}
// Rozrzut drobin, przy każdym rysowaniu taki sam.
const scatter = (seed, n, each) => {
  const at = q => { const v = Math.sin(q*127.1+seed*311.7)*43758.5453; return v-Math.floor(v); };
  for (let i=0; i<n; i++) each(at(2*i),at(2*i+1),i);
};

// Piasek i glina na cały wykop naraz: porcje wycinają z tego swoje miejsce, więc warstwy biegną przez sąsiednie pola.
function paintSand(w, h) {
  rect(0,0,w,h,0,"#e8c071");
  for (let y=9; y<h; y+=16) path(`M0 ${y} q14 -5 27 0 t31 -1 t24 2 t38 -2 t29 1 t33 0 t30 1`,null,y%32<16 ? "#d6a65370" : "#f8e3a980",3);
  scatter(1,620,(x,y,i) => dot(x*w,y*h,.6+i%4*.3,["#fff4cf","#b98436","#d39d49","#fbe7ae"][i%4]));
}
function paintClay(w, h) {
  rect(0,0,w,h,0,"#ab6838");
  const spot = (x, y, size, color) => { c.beginPath(); c.ellipse(x,y,size,size*.55,.25,0,2*Math.PI); paint(color); };
  scatter(2,70,(x,y,i) => spot(x*w,y*h,6+i%5*2.6,i%2 ? "#bd794552" : "#8d502a4d"));
  scatter(5,190,(x,y,i) => spot(x*w,y*h,.9+i%4*.55,["#6f3b1cb0","#d59a67a0","#82471fb0","#e4b98a90"][i%4]));
}
const ROCKS = [
  ["M0 15 L11 5 L25 9 L42 0 V17 L27 24 L12 21 L0 27Z","M12 21 L27 24 L42 17 V40 H5Z","M11 5 L12 21 L6 38 M25 9 L27 24 L33 38"],
  ["M0 9 L16 3 L30 11 L42 8 V23 L24 27 L9 19 L0 22Z","M9 19 L24 27 L42 23 V40 H14Z","M16 3 L9 19 L13 38 M30 11 L24 27 L28 38"],
  ["M0 20 L9 9 L22 4 L42 12 V25 L28 20 L14 27 L0 30Z","M14 27 L28 20 L42 25 V40 H3Z","M22 4 L28 20 L23 38 M9 9 L14 27"]
];
function paintRock([light, dark, cracks]) {
  rect(0,0,CELL,LAYER,0,gradient(0,0,8,LAYER,"#bccad4","#8fa2b0","#61747f"));
  path(light,"#dce6ec90"); path(dark,"#4c5f6c70"); path(cracks,null,"#3f5260b0",1.7);
}
// Bryłka: tak porcja wygląda w łyżce, na wywrotce i na wskaźniku.
function paintClod(ch) {
  if (ch==="k") { stone(20,20,16); return; }
  c.save(); c.beginPath(); c.moveTo(4,21); c.bezierCurveTo(-1,8,10,3,16,6); c.bezierCurveTo(22,-1,34,3,34,11); c.bezierCurveTo(43,16,38,33,28,32); c.bezierCurveTo(20,38,5,34,4,21);
  paint(null,"#5a331a",3.4); c.clip();
  c.drawImage(layers[ch],0,0,2*CELL*1.6,2*LAYER*1.6*.8);
  dot(9,8,13,"#ffffff30"); dot(30,34,12,"#3a1d0a30");
  c.restore();
}
function paintChest() {
  c.beginPath(); c.ellipse(20,34,17,3.4,0,0,2*Math.PI); paint("#2b170a70");
  rect(4,16,32,18,3,gradient(0,16,0,18,"#b9743b","#7d4420"),ink,2);
  path("M4 18 V14 Q5 5 14 5 H26 Q35 5 36 14 V18Z",gradient(0,5,0,13,"#dd9a55","#a4602f"),ink,2);
  for (const x of [9.5,30.5]) { line(x,6.8,x,32.6,"#8a5a12",5.4); line(x,6.8,x,32.6,"#ffd257",3.2); }
  line(5,17,35,17,ink,2); rect(16,13,8,9.6,2,gradient(0,13,0,9,"#fff0a0","#f0a81c"),ink,1.6);
  dot(20,17,1.5,ink); line(14,8,24,8,"#ffe1b4b0",2);
}
// Darń bez szwów: sąsiednie kawałki tworzą jeden pas trawy.
function turf(x, y) {
  path(`M${x} ${y-3} H${x+40} V${y+4} q-3 6 -7 1 q-3 7 -8 1 q-3 5 -7 0 q-4 8 -9 1 q-4 4 -9 -3 Z`,gradient(0,y-3,0,11,"#a9da68","#5c9a3b"));
  path(`M${x+40} ${y+4} q-3 6 -7 1 q-3 7 -8 1 q-3 5 -7 0 q-4 8 -9 1 q-4 4 -9 -3`,null,"#3f7030",1.5);
  for (let i=0; i<8; i++) line(x+2.5+i*5,y-1,x+1+i*5+i%3*2,y-5-i%2*3,i%2 ? "#8bc956" : "#4e8a34",1.9);
}

function paintLayers() {
  layers = {soilKey:""};
  layers.s = offscreen(COLS*CELL,ROWS*LAYER,k,() => paintSand(COLS*CELL,ROWS*LAYER));
  layers.g = offscreen(COLS*CELL,ROWS*LAYER,k,() => paintClay(COLS*CELL,ROWS*LAYER));
  layers.rock = ROCKS.map(shape => offscreen(CELL,LAYER,k,() => paintRock(shape)));
  layers.clod = Object.fromEntries([..."sgk"].map(ch => [ch,offscreen(CELL,LAYER,k,() => paintClod(ch))]));
  layers.clod["*"] = offscreen(CELL,LAYER,k,digGoal(s.n)==="chest" ? paintChest : () => stone(20,20,17));
  layers.truck = offscreen(152,104,k,() => { c.translate(-332,-218); paintTruck(); });
  layers.back = offscreen(W,H,1,() => { c.translate(view.x,view.y); c.scale(k,k); paintSite(); });
}
// Wszystko, co nie rusza się przez całą planszę.
function paintSite() {
  const deep = (H-view.y)/k, left = -view.x/k, right = (W-view.x)/k;
  backdrop(462);
  for (const [y,color,edge] of [[0,gradient(0,391,0,80,"#96897a","#71685e"),"#4b4239"],[52,"#655c54","#8d8277"],[112,"#554d48","#7a7068"],[190,"#46403d","#655d58"]])
    path(`M${left} ${y+446} Q90 ${y+430} ${y ? 200 : 198} ${y+(y ? 436 : 398)} ${y ? "" : "L238 391 V429 H398"} Q${y ? 330 : 440} ${y+(y ? 446 : 440)} ${right} ${y+(y%4 ? 440 : 424)} V${deep+9} H${left}Z`,color,edge,2.4);
  scatter(4,46,(x,y,i) => {
    const u = left+x*(right-left), v = 462+y*Math.max(0,deep-470);
    path(`M${u} ${v} l${6+i%7} -4 l${7+i%5} 3 l-4 6 l-${9+i%4} 1z`,i%2 ? "#a99e904d" : "#38322b4d");
  });
  if (deep>600) { fossil(112,540,19); fossil(392,612,25); fossil(214,680,15); }
  // Ciemne dno wykopu widać dopiero po nabraniu.
  path("M198 315 H398 V429 H238 V391 H198Z",gradient(0,315,0,114,"#6a4528","#4a2d1a","#362112"));
  scatter(7,60,(x,y,i) => { if (x>.22 || y<.6) dot(200+x*196,318+y*108,1+i%3*.7,i%2 ? "#86593560" : "#25150a70"); });
  path("M198 315 V391 H238 V429 H398 V315",null,"#2d1b0d",3);
  for (let x=198-40*Math.ceil((198-left)/40); x<right; x+=40) if (x<190 || x>390) turf(x,315);
  diggerBase();
}

// Skamieniały amonit głęboko w skale: spirala z żeberkami.
function fossil(x, y, size) {
  const at = a => { const r = size*Math.exp(-.19*a); return [x+r*Math.cos(a),y+r*.86*Math.sin(a)]; };
  for (const [off,color] of [[1.4,"#2b262366"],[0,"#a7998678"]]) {
    c.beginPath();
    for (let a=0; a<18; a+=.25) { const [u,v] = at(a); c.lineTo(u+off,v+off); }
    paint(null,color,size*.13);
    for (let a=.3; a<11; a+=.45) { const [u,v] = at(a), [p,q] = at(a+2*Math.PI); line(u+off,v+off,(u+2*p)/3+off,(v+2*q)/3+off,color,size*.07); }
  }
}

// Ziemia, która leży. Przerysowana dopiero wtedy, gdy coś w niej się zmieni.
function paintSoil(rest) {
  drawFixed();
  const lies = new Set(rest.map(l => l.r*COLS+l.c));
  const full = (q, r) => q<0 || q>=COLS ? r>0 : r>=ROWS || lies.has(r*COLS+q) || r>=0 && !!cellOf(s.ground,q,r).match(/[rpwm#]/);
  const round = ({c:q,r}) => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dy]) => full(q+dx,r) || full(q,r+dy) ? 0 : 11);
  // Najpierw ciemny brzeg, potem same porcje: zostaje obrys tylko tam, gdzie ziemia styka się z powietrzem.
  for (const l of rest) if (soilOf(l)) rect(colX(l.c)-CELL/2-1.6,rowY(l.r)-1.6,CELL+3.2,LAYER+3.2,round(l).map(r => r && r+1.6),"#5a331a");
  for (const l of rest) paintLump(l,colX(l.c)-CELL/2,rowY(l.r),round(l));
  // Porcje dzielą cienkie, krzywe pęknięcia, więc widać, ile weźmie łyżka.
  for (const l of rest) for (const [dx,dy] of [[1,0],[0,1]]) if (soilOf(l) && lies.has((l.r+dy)*COLS+l.c+dx) && l.c+dx<COLS) {
    const x = colX(l.c)-CELL/2+dx*CELL, y = rowY(l.r)+dy*LAYER, bend = (l.c+l.r)%2 ? 3.5 : -3.5;
    for (const [off,color] of [[1.3,"#ffffff38"],[0,SEAM[soilOf(l)]]])
      path(dx ? `M${x+off} ${y} q${bend} ${LAYER/4} 0 ${LAYER/2} t0 ${LAYER/2}` : `M${x} ${y+off} q${CELL/4} ${bend} ${CELL/2} 0 t${CELL/2} 0`,null,color,1.8);
  }
  for (const l of rest) if (l.turf && !full(l.c,l.r-1)) turf(colX(l.c)-CELL/2,rowY(l.r));
}
// Ziemia, w której tkwi porcja. Skarb leżący luzem nie tkwi w niczym.
const soilOf = l => l.ch==="*" ? l.bed : l.ch;
function paintLump(l, x, y, corners = [9,9,9,9]) {
  const n = canvas.width/W*k, soil = soilOf(l), [q,r] = l.home;
  c.save(); c.beginPath(); c.roundRect(x,y,CELL,LAYER,corners); c.clip();
  if (soil==="k") c.drawImage(layers.rock[l.look],x,y,CELL,LAYER);
  else if (soil) c.drawImage(layers[soil],q*CELL*n,r*LAYER*n,CELL*n,LAYER*n,x,y,CELL,LAYER);
  c.restore();
  if (l.ch==="*") c.drawImage(layers.clod["*"],x,y,CELL,LAYER);
  weigh(l.ch,x+CELL/2,y+LAYER/2);
}
// Ciężar porcji w klockach, takich samych jak na skrzyni wywrotki.
function weigh(ch, x, y, size = 10) {
  if (s.dig.load) for (let i=0; i<HEFT[ch]; i++) block(x+(i-(HEFT[ch]-1)/2)*size*1.18,y,size,"#fffdf4");
}
function block(x, y, size, fill) { rect(x-size/2,y-size/2,size,size,size*.2,fill,ink,Math.max(1.2,size*.13)); }
function drawClod(ch, x, y, size = 1) {
  c.drawImage(layers.clod[ch],x-CELL*size/2,y-LAYER*size/2,CELL*size,LAYER*size);
}

// Rura, przewód, korzenie i mur: sąsiednie pola tego samego rodzaju to jedna przeszkoda, obsypana ziemią.
// Krótką rurę i krótki przewód widać od czoła, bo biegną w głąb.
function drawFixed() {
  const n = canvas.width/W*k;
  for (let r=0; r<ROWS; r++) for (let q=0, many; q<COLS; q+=many) {
    const ch = cellOf(s.ground,q,r), x = PIT+q*CELL, y = rowY(r);
    for (many=1; FIXED[ch] && q+many<COLS && cellOf(s.ground,q+many,r)===ch; many++);
    if (!FIXED[ch]) continue;
    const w = many*CELL, around = [cellOf(rowsOf(s.dig.ground),q,r-1),cellOf(rowsOf(s.dig.ground),q+many,r)];
    c.drawImage(layers[around.includes("s") ? "s" : "g"],q*CELL*n,r*LAYER*n,w*n,LAYER*n,x,y,w,LAYER);
    rect(x,y,w,LAYER,3,null,"#5a331a",1.8);
    if (ch==="m") wallAt(x+2,y+6,w-4,LAYER-6);
    else ({r:drawPipe,p:drawCable,w:drawRoots})[ch](x,y,w);
  }
}
function drawPipe(x, y, w) {
  if (w===CELL) {
    dot(x+20,y+19,16,gradient(0,y+3,0,32,"#dcebf2","#8aa7b7","#4b6677"),ink,2.2);
    dot(x+20,y+19,11,gradient(0,y+8,0,22,"#bdf3ff","#2fa8e8","#0b62ae"),ink,1.8);
    path(`M${x+13} ${y+16} q4 -4 7 0 t7 0`,null,"#ffffffb0",2);
    return;
  }
  rect(x+1,y+7,w-2,24,8,gradient(0,y+7,0,24,"#bdf3ff","#2fa8e8","#0b62ae"),ink,2.4);
  line(x+10,y+13,x+w-10,y+13,"#ffffffa0",3);
  for (const u of [x+2,x+w-10]) rect(u,y+3,8,32,2.5,gradient(0,y+3,0,32,"#cfe3ec","#7c9aab","#4b6677"),ink,2);
}
function drawCable(x, y, w) {
  if (w===CELL) dot(x+20,y+19,16,gradient(0,y+3,0,32,"#ff9b63","#e4482c","#9e2416"),ink,2.2);
  else {
    rect(x+1,y+9,w-2,20,10,gradient(0,y+9,0,20,"#ff9b63","#e4482c","#9e2416"),ink,2.4);
    for (let u=x+9; u<x+w-6; u+=7) line(u,y+11,u,y+27,"#8d1f1360",2);
  }
  path(`M${x+w/2+3} ${y+7} l-10 13 h7 l-3 12 l11 -15 h-7 l4 -10z`,"#ffe45c",ink,1.8);
}
function drawRoots(x, y, w) {
  for (let u=x; u<x+w; u+=CELL) turf(u,y);
  const u = x+w/2, n = w/CELL;
  for (const [color,width] of [["#3f2310",7],["#a87443",4]]) for (const [dx,dy] of [[-15*n,30],[-8*n,34],[2,37],[9*n,34],[16*n,28]])
    path(`M${u} ${y-3} Q${u+dx*.3} ${y+16} ${u+dx} ${y+dy}`,null,color,width);
}
// Drzewo stoi nad korzeniami i trzęsie się po uderzeniu.
function drawTrees() {
  for (let i=0, n; i<COLS*ROWS; i+=n) {
    const q = i%COLS, r = Math.floor(i/COLS);
    for (n=1; s.ground[i]==="w" && q+n<COLS && s.ground[i+n]==="w"; n++);
    if (s.ground[i]!=="w") continue;
    const hit = s.scars.some(([,,at]) => now-at<.8) ? Math.sin(now*40)*2 : 0;
    c.save(); c.translate(PIT+(q+n/2)*CELL+hit,rowY(r));
    path("M-8 3 Q-5 -18 -6 -46 H6 Q5 -18 9 3Z",gradient(-8,0,16,0,"#8b5a30","#c08a52","#6f4320"),ink,2);
    for (const [x,y,z] of [[-17,-58,17],[17,-60,18],[0,-76,20],[0,-54,17]]) dot(x,y,z,gradient(0,y-z,0,2*z,"#a4d866","#4c8f3a"),"#2f6329",2);
    dot(-6,-82,5,"#d5f29a80"); c.restore();
  }
}

// Bieżące miejsce porcji: droga to punkty z czasem, a spadanie przyspiesza.
function placeOf({way}) {
  while (way.length>1 && now>=way[1][2]) way.shift();
  const [x,y,t] = way[0], next = way[1];
  if (!next || now<=t) return [x,y];
  const q = (now-t)/(next[2]-t);
  return [x+(next[0]-x)*q,y+(next[1]-y)*q*q];
}
function drawGround() {
  const loose = [], rest = [];
  for (const l of s.lumps) { l.now = placeOf(l); (l.way.length>1 || l.poke>now-.35 ? loose : rest).push(l); }
  // Wycinek ziemi leży co do piksela, bo przeskalowany kosztowałby kilka razy więcej.
  const n = canvas.width/W, x = Math.floor((view.x+(PIT-4)*k)*n), y = Math.floor((view.y+(rowY(0)-12)*k)*n);
  const key = s.ground+rest.map(l => l.c+l.r*COLS);
  if (layers.soilKey!==key) {
    layers.soilKey = key;
    layers.soil = offscreen(COLS*CELL+9,ROWS*LAYER+17,k,() => { c.setTransform(n*k,0,0,n*k,view.x*n-x,view.y*n-y); paintSoil(rest); });
  }
  drawTrees();
  c.save(); c.setTransform(1,0,0,1,0,0); c.drawImage(layers.soil,x,y); c.restore();
  for (const l of loose) {
    const [x,y] = l.now, shake = l.poke>now-.35 ? Math.sin(now*60)*2 : 0;
    if (soilOf(l)) rect(x-CELL/2+shake-1.5,y-1.5,CELL+3,LAYER+3,10,"#5a331a");
    paintLump(l,x-CELL/2+shake,y);
  }
  if (s.dig.pond) drawPond();
  for (const [q,r] of s.scars) drawScar(colX(q),rowY(r)+LAYER/2,FIXED[cellOf(s.ground,q,r)]);
  // Ślad poprzedniej próby: zadrapania zębów tam, gdzie wtedy nabierała łyżka.
  if (!s.scoops.length) for (const {move:[wide,q,r]} of s.past || []) for (const i of inReach(wide,q)) {
    if (cellOf(s.ground,i,r)===".") continue;
    for (let j=-1; j<2; j++) line(colX(i)+j*8+4,rowY(r)+11,colX(i)+j*8-3,rowY(r)+27,"#fffbe9b0",2.8);
  }
}
function drawScar(x, y, kind) {
  if (kind==="water") for (let i=0; i<3; i++) { const q = (now*.8+i/3)%1; c.globalAlpha = 1-q; dot(x-4+i*4,y+10+q*26,2.6,"#5cc9f5"); c.globalAlpha = 1; }
  fracture(x,y);
  if (kind==="crack" && Math.sin(now*9+x)>.86) dot(x+5,y-6,5,"#fff6b0");
}
function drawPond() {
  const cells = rowsOf(s.dig.pond), wet = (i, r) => i>=0 && i<COLS && r>=0 && r<ROWS && cells[r*COLS+i]==="x";
  if (s.won) {
    // Woda napełnia od dna cały wykopany dół.
    const top = rowY(4)-(rowY(4)-rowY(1)-9)*clamp(s.drive/1.4);
    c.save(); c.beginPath();
    for (let i=COLS; i<COLS*ROWS; i++) if (s.ground[i]===".") c.rect(PIT+i%COLS*CELL,rowY(Math.floor(i/COLS)),CELL,LAYER);
    c.clip();
    path(`M190 ${top+3}`+` q10 ${-3-Math.sin(now*4)*2} 20 0 t20 0`.repeat(6)+" V470 H190Z",gradient(0,top,0,150,"#7fe0f2","#2f9fdd","#1464a5"));
    c.restore();
  }
  c.save(); c.setLineDash([9,7]); c.lineDashOffset = -now*9;
  for (const [color,width] of [["#0e4c7a",5.4],["#9ff0ff",3]]) {
    c.beginPath();
    for (let r=0; r<ROWS; r++) for (let i=0; i<COLS; i++) if (wet(i,r)) {
      const x = PIT+i*CELL, y = rowY(r);
      if (!wet(i-1,r)) { c.moveTo(x,y); c.lineTo(x,y+LAYER); }
      if (!wet(i+1,r)) { c.moveTo(x+CELL,y); c.lineTo(x+CELL,y+LAYER); }
      if (!wet(i,r+1)) { c.moveTo(x,y+LAYER); c.lineTo(x+CELL,y+LAYER); }
    }
    paint(null,color,width);
  }
  c.restore();
}

function paintTruck() {
  if (s.dig.high) {
    path("M339 226 H426 V262 H339Z",gradient(0,226,0,36,"#ffc36b","#ee7a26"),ink,2.4);
    for (let x=352; x<424; x+=15) line(x,231,x,256,"#ab4b1b",3);
    rect(337,223,91,6,3,"#ffd17f",ink,2);
  }
  truck();
}
// Wywrotka z ładunkiem. Po wygranej odjeżdża, przeciążona siada na kołach.
function drawTruck() {
  const age = now-(s.rock ?? -9), bounce = age<.5 ? Math.sin(age*26)*3*(1-age*2) : 0, away = 260*(s.drive||0)**2;
  c.save(); c.translate(395+away,315); c.scale(.9,.9); c.translate(-338,bounce+(s.heavy ? 6 : 0)-315);
  const spots = s.bed.map((_,i) => {
    const row = i<4 ? 0 : i<7 ? 1 : i<12 ? 2 : 3, before = [0,4,7,12][row], many = Math.min([4,3,5,9][row],s.bed.length-before);
    return [382+(i-before-(many-1)/2)*(row>1 ? 13 : 19),(s.dig.high ? 226 : 252)-row*11];
  });
  s.bed.forEach((ch,i) => drawClod(ch,...spots[i],.62));
  c.drawImage(layers.truck,332,218,152,104);
  if (isLit()) shine(spots,13);
  c.restore();
  if (s.won && s.drive<1.8) for (let i=0; i<4; i++) { const q = (now*2+i/4)%1; c.globalAlpha = .5*(1-q); dot(396+away-q*30,300-q*14,4+q*9,"#e8eef0"); c.globalAlpha = 1; }
}

// Dwie pierwsze plansze na trasie, na których jest dana rzecz, jeszcze ją pokazują.
const early = what => PATH.filter(n => DIGS[n]?.[what]).slice(0,2).includes(s.n);
// Na dwóch pierwszych planszach z ładownością pierwsza porcja i jej klocki w skrzyni świecą razem, więc widać, ile zważyła.
const isLit = () => now-s.lit<1.8 && early("load");
function shine(spots, half = 8.5) {
  const r = half+Math.sin(now*9);
  for (const [color,width] of [[ink,6],["#fff27a",3.4]]) for (const [x,y] of spots) rect(x-r,y-r,2*r,2*r,5,null,color,width);
}

const NARROW = "M-8 -4 L14 -3 Q39 34 14 49 Q-9 58 -37 39 L-44 30 L-14 32 Q-3 22 -8 -4Z";
function drawBucket(wide) {
  if (wide) {
    path("M-13 -5 H13 L18 12 H-18Z",gradient(0,-5,0,17,"#aec2cc","#526172"),ink,2.4);
    path("M-57 9 H57 L53 28 Q51 35 43 35 H-43 Q-51 35 -53 28Z",gradient(0,9,0,26,"#c4d5dd","#6d8191","#33454f"),ink,2.6);
    for (const x of [-36,-12,12,36]) line(x,13,x,31,"#33454f80",2.4);
    line(-50,34,50,34,"#f7be31",4.5);
  } else {
    c.scale(.66,.66);
    path(NARROW,gradient(0,0,0,52,"#aec2cc","#526172","#283946"),ink,4);
    line(-37,34,-23,41,"#f7be31",7); line(-20,42,5,45,"#97b4bd",4);
  }
}
// Łyżka obraca się zębami w stronę, z której bierze.
function shovel() {
  const n = s.hold.length;
  s.hold.forEach((ch,i) => { const x = (i-(n-1)/2)*34-(s.wide ? 0 : 13), y = s.wide ? 4 : 8; drawClod(ch,x,y,s.wide ? .84 : .86); weigh(ch,x,y-6,8); });
  c.scale(s.push>0 && !s.wide ? -1 : 1,1);
  c.rotate((1-s.curl)*(s.wide ? -.12 : -.94)+(now-(s.rattle ?? -9)<.35 ? Math.sin(now*55)*.12 : 0));
  drawBucket(s.wide);
}

// Przed dotknięciem widać, którą porcję weźmie łyżka. Podpowiedź świeci na żółto.
function drawAim() {
  const ready = !s.hold.length && !s.won && !s.out && !s.pour && now>=(s.settled ?? 0), move = ready && aim();
  if (move) frameCells(move,"#fffdf4","#ffffff2e");
  if (s.won || s.out || !s.hintAt) return;
  // Strzałka przy ramce mówi, z której strony wziąć porcję: z góry, z prawej albo z lewej.
  const {move:hint,side} = s.hintAt, [,q,r] = hint, off = CELL+4*Math.sin(now*5);
  frameCells(hint,"#ffd23c","#ffd23c40");
  c.save(); c.translate(colX(q)+side*off,rowY(r)+LAYER/2-(side ? 0 : off)); c.rotate(side ? (side+1)*Math.PI/2 : Math.PI/2);
  path("M-15 -6 H0 V-13 L15 0 L0 13 V6 H-15Z","#ffd23c",ink,2.6); c.restore();
}
function frameCells([wide,q,r], color, fill) {
  const half = wide ? 1.5 : .5;
  c.save(); c.setLineDash([8,6]); c.lineDashOffset = -now*14;
  rect(colX(q)-half*CELL+1,rowY(r)+1,2*half*CELL-2,LAYER-2,8,fill,ink,5);
  rect(colX(q)-half*CELL+1,rowY(r)+1,2*half*CELL-2,LAYER-2,8,null,color,2.8);
  c.restore();
}

function digScene() {
  if (!layers) paintLayers();
  c.save(); c.setTransform(1,0,0,1,0,0); c.drawImage(layers.back,0,0); c.restore();
  drawTruck(); drawGround(); drawAim();
  // Po dotknięciu łyżka na chwilę wgryza się w porcję, także gdy wisiała wysoko.
  const bite = now-(s.bite?.at ?? -9), q = bite<.3 ? Math.sin(bite/.3*Math.PI) : 0;
  const b = {x:s.sx+(q ? (s.bite.x-s.sx)*q : 0),y:s.sy+(q ? (s.bite.y-s.sy)*q : 0)};
  boom(b,shovel); pin(b,8);
  if (s.pour) {
    const {items,x,y,at} = s.pour, q = clamp((now-at)/.34);
    items.forEach((ch,i) => drawClod(ch,x+(i-(items.length-1)/2)*(30-16*q),y+14+(rimY()-4-y-14)*q*q,.76-.16*q));
  }
  for (const {x,y,r,color} of s.bits) dot(x,y,r,color);
  target("bucket",s.sx,s.sy+16); target("bed",434,rimY()+10); target("pit",colX(2),rowY(1));
  if (!s.won && !s.pour && !s.done && (PATH.indexOf(s.n)<2 || s.dig.show)) beckon();
}
// Dwie pierwsze plansze pokazują gest bez słów: łyżka, droga nad wywrotkę i znowu łyżka. Plansza z show dokłada drogę do kamienia.
function beckon() {
  const way = s.hold.length ? s.at!==TRUCK && toTruck() : s.dig.show && toStone();
  if (!way) { invite(s.sx,s.sy+16,28); return; }
  invite(way.x,way.y,30);
  for (let i=0; i<4; i++) {
    const q = (now*.5+i/4)%1, a = way.at(q), b = way.at(q+.02);
    c.globalAlpha = Math.sin(q*Math.PI); arrow(a.x,a.y,Math.atan2(b.y-a.y,b.x-a.x),"#fffdf4",9); c.globalAlpha = 1;
  }
}
// Droga ma koniec i funkcję, która daje miejsce w jej części t. Nad wywrotkę idzie łukiem.
const toTruck = () => ({x:434,y:rimY()+8,at:t => ({x:s.sx+(434-s.sx)*t,y:s.sy-30+(rimY()-30-s.sy)*t-50*Math.sin(t*Math.PI)})});
// Do kamienia idzie w dół odkrytego dołu, a na jego dnie w bok. Znika, gdy łyżka już go dotyka.
function toStone() {
  const {c:q,r} = s.lumps.find(l => l.ch==="*"), move = [false,q,r], side = sideOf(s.ground,move), over = q+side;
  if (aim()?.join()===move.join()) return null;
  const y = rowY(r)+LAYER/2, stops = [{x:s.sx,y:s.sy+16},...s.at===over ? [] : [{x:colX(over),y:206}],{x:colX(over),y},...side ? [{x:colX(q),y}] : []];
  const legs = stops.slice(1).map((to,i) => Math.hypot(to.x-stops[i].x,to.y-stops[i].y)), all = legs.reduce((sum,leg) => sum+leg);
  return {x:colX(q),y,at:t => {
    let left = t*all, i = 0;
    while (i<legs.length-1 && left>=legs[i]) left -= legs[i++];
    return mix(stops[i],stops[i+1],left/legs[i]);
  }};
}

// Kanister z paliwem: każda kreska to jedno nabranie. W zużytych zostaje to, co wyszło z ziemi, także z poprzedniej próby.
function drawGauge() {
  const n = s.dig.fuel, used = s.scoops.length;
  if (!n) return;
  const part = Math.min(30,(Math.min(H*.62,200)-30)/n), h = part*n;
  s.level = (s.level ?? used)+(used-(s.level ?? used))*.18;
  stamp("gauge",used+" "+s.level.toFixed(2),0,0,100,h+40,() => paintGauge(n,used,part));
  if (s.stuck || s.out==="empty") sign(52,24+h/2);
}
function paintGauge(n, used, part) {
  const x = 16, y = 24, w = 72, h = part*n;
  for (const [color,width] of [[ink,8],["#ff7a5c",4]]) path(`M${x+8} ${y-7} V${y-14} H${x+38} V${y-7}`,null,color,width);
  rect(x+48,y-16,15,12,3,"#33454f",ink,2);
  rect(x-6,y-8,w+12,h+16,12,gradient(x,0,w,0,"#ff7a5c","#e8503a","#b02f20"),ink,2.6);
  rect(x,y,w,h,6,"#fff7e4",ink,2);
  c.save(); c.beginPath(); c.roundRect(x+1,y+1,w-2,h-2,5); c.clip();
  const top = y+s.level*part;
  rect(x,top,w,h,0,gradient(0,top,0,h,"#ffd75e","#f5a21b"));
  path(`M${x} ${top+2}`+` q${w/8} -5 ${w/4} 0 t${w/4} 0`.repeat(2),null,"#fff3b8",2.4);
  for (let i=0; i<n; i++) {
    const got = s.scoops[i]?.got ?? s.past?.[i]?.got ?? [];
    c.globalAlpha = i<used ? 1 : .4;
    got.forEach((ch,j) => drawClod(ch,x+w/2-5+(j-(got.length-1)/2)*18,y+(i+.5)*part,.022*part));
    c.globalAlpha = 1;
  }
  c.restore();
  for (let i=1; i<n; i++) rect(x+w-16,y+i*part-1.5,17,3,1.5,ink);
}
function sign(x, y) {
  targets.push({id:"again",x,y});
  dot(x,y,24+2*Math.sin(now*5),"#fff6e2","#c9462f",4);
  c.beginPath(); c.arc(x,y,11,-1.1,3.9); paint(null,"#c9462f",4.5);
  path(`M${x-14} ${y-12} L${x+1} ${y-13} L${x-7} ${y} Z`,"#c9462f");
}
// Półka z łyżkami zmienia się dopiero po wyborze. Razem z obrazem pamiętamy, gdzie jej dotykać.
function drawRack() {
  const {x,y,w,h,rows} = shelf, before = targets.length;
  if (!rows) return;
  stamp("rack",s.wide+" "+ghost?.id,x,y,w,h,() => { rack(); layers.grips = targets.splice(before); });
  targets.push(...layers.grips);
  // Na dwóch pierwszych planszach z dwiema łyżkami ta druga zaprasza, dopóki dziecko jej nie założy.
  if (!s.swapped && early("wide")) { const {x,y} = layers.grips.find(t => t.id==="wide"); invite(x,y,33); }
}
// Znak „od nowa” staje obok skrzyni, bo to ona pokazuje, dlaczego się nie udało.
function drawCargo() {
  if (!s.dig.load) return;
  const {w,h} = crateSize(), x = W-(shelf.wide ? shelf.w : 0)-w-18, y = 26;
  paintCrate(x,y);
  if (s.out==="heavy") sign(x-44,y+h/2);
}
function crateSize() {
  const cols = Math.min(4,s.dig.load);
  return {cols,w:cols*BRICK,h:Math.ceil(s.dig.load/cols)*BRICK};
}
// Skrzynia wywrotki w klockach: tyle pustych miejsc, ile jeszcze uniesie. Nadmiar jest czerwony i wystaje.
const BRICK = 21;
function paintCrate(x, y) {
  const {load} = s.dig, {cols,w,h} = crateSize(), full = weightOf(s.bed);
  const spots = Array.from({length:Math.max(load,full)},(_,i) => [x+(i%cols+.5)*BRICK,y+h-(Math.floor(i/cols)+.5)*BRICK]);
  for (const u of [x+w*.2,x+w*.8]) wheel(u,y+h+15,9);
  rect(x-8,y-7,w+16,h+15,5,gradient(0,y,0,h,"#ffaf45","#ed651f"),ink,2.6);
  const colors = s.bed.flatMap(ch => Array(HEFT[ch]).fill(ch==="*" ? "#ffd23c" : DIRT[ch]));
  spots.forEach((at,i) => block(...at,BRICK-4,i<load ? colors[i] ?? "#fff7e4" : "#c9462f"));
  if (isLit()) shine(spots.slice(0,full));
}
// Obrazki do pomocy, na kartę startową i dla rozdziałów na liście plansz, rysowane tym samym, co plansza.
const framed = paintIt => () => offscreen(66,56,1,paintIt);
const canister = left => framed(() => {
  path("M20 9 V4 H41 V9",null,ink,7); path("M20 9 V4 H41 V9",null,"#ff7a5c",3.4);
  rect(9,9,48,44,10,gradient(9,0,48,0,"#ff7a5c","#e8503a","#b02f20"),ink,2.6);
  rect(18,15,30,32,4,"#fff7e4",ink,2); rect(19,16+30*(1-left),28,30*left,2,gold);
  for (let y=23; y<46; y+=8) line(39,y,47,y,ink,2.2);
});
const PICTURES = {
  ...Object.fromEntries(["wide","oil","hose","check","c1","s4"].map(id => [id,framed(() => part(id,33,28))])),
  narrow:() => offscreen(62,56,1,() => part("narrow",30,28)),
  tank:() => offscreen(104,30*s.dig.fuel+36,1,() => paintGauge(s.dig.fuel,s.scoops.length,30)),
  crate:() => { const {w,h} = crateSize(); return offscreen(w+24,h+42,1,() => paintCrate(12,12)); },
  // Kamień w ścianie dołu
  side:framed(() => {
    for (const x of [2,42]) { rect(x,9,22,45,[2,2,5,5],gradient(0,9,0,45,"#b87440","#8a4f28"),"#5a331a",2.4); line(x+1,9,x+21,9,"#5c9a3b",5); }
    stone(53,38,9.5); line(28,38,36,38,"#fcb526",5); arrow(38,38,0,"#fcb526",7);
  }),
  fuel:canister(1), last:canister(.22),
  // Bąbel w rurze pod niebieskim korkiem
  air:framed(() => {
    for (const [color,w] of [[ink,30],["#ffc040",24]]) line(1,37,65,37,color,w);
    bubble(33,36,11); rect(25,15,16,10,2,steel,ink); rect(14,5,38,12,5,"#68c4ec",ink,3);
  }),
  green:framed(() => { c.translate(33,28); c.scale(.9,.9); knob(0,0,false,0); }),
  red:framed(() => { c.translate(33,28); c.scale(.9,.9); knob(0,0,true,Math.PI/2); }),
  pipe:framed(() => { rect(1,7,64,46,8,gradient(0,7,0,46,"#b87440","#8a4f28"),"#5a331a",2.4); drawPipe(3,11,60); }),
  pond:framed(() => {
    rect(1,12,64,42,7,"#a5642f","#5a331a",2.4);
    path("M11 17 q5.5 -5 11 0 t11 0 t11 0 t11 0 V38 Q55 47 46 47 H20 Q11 47 11 38Z",gradient(0,14,0,34,"#7fe0f2","#2f9fdd","#1464a5"),ink,2.4);
    c.setLineDash([6,5]); path("M11 9 V38 Q11 47 20 47 H46 Q55 47 55 38 V9",null,"#e8fcff",2.8);
  }),
  blocks:framed(() => {
    for (const x of [16,50]) wheel(x,47,8);
    rect(3,4,60,39,5,gradient(0,4,0,39,"#ffaf45","#ed651f"),ink,2.6);
    for (let i=0; i<6; i++) block(15+i%3*18,33-Math.floor(i/3)*18,15,["#ffd23c","#93a5b2","#ad6a3a","#fff7e4"][Math.min(i,3)]);
  }),
  latch:framed(() => { rect(4,38,58,12,3,"#9c5330",ink); text("🔒",33,22,34); }),
  digger:framed(() => { c.scale(.32,.32); c.translate(2,-141); diggerBase(); }),
  platform:framed(() => {
    stone(33,18,15); line(8,14,8,27,teal,5); arrow(8,30,Math.PI/2,teal,6); line(58,14,58,27,teal,5); arrow(58,30,Math.PI/2,teal,6);
    rect(5,38,56,8,3,"#9ab5bd",ink); rect(12,46,42,8,2,"#596e78",ink);
  })
};
