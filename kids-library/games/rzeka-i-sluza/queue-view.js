// Scena kolejki przy śluzie: gdzie stoją łódki i zbiornik oraz jak wyglądają. Zasady gry są w index.html i queue.js.
const GATE = 24;
let scene;

function queueBoats({left, right, inside = [], start}) {
  const row = (kinds, dir, zone) => [...kinds].map(kind => ({kind,dir,zone}));
  const berths = inside.map(([kind,dir,zone],j) => ({kind,dir,zone,seat:kind === "b" ? 0 : j && inside[j-1][2] === zone ? 1 : -1}));
  return [...row(left,1,0), ...row(right,-1,start.length+1), ...berths]
    .map((s,id) => ({...s, id, size:s.kind === "b" ? 2 : 1, way:s.dir, travel:0, arrived:false, lean:0}));
}

function queueScene() {
  const key = [W,H,lock.n].join();
  if (scene?.key === key) return scene;
  const {n} = lock, tall = H > W, bank = W*(n === 1 ? .3 : .18), chamber = (W-2*bank)/n;
  const walls = Array.from({length:n+1},(_,i) => bank+i*chamber);
  const high = waterLevelToY(1), low = waterLevelToY(0);
  const unit = Math.min(64,(chamber-GATE-6)/2);
  // W pionie zbiornik wisi nad ostatnią komorą, w poziomie obok łódek.
  const right = walls[n]-34, wide = tall ? Math.min(100,chamber-68) : 70;
  const tank = {x:right-(tall ? (chamber-68+wide)/2 : wide), y:22, w:wide, h:(tall ? high-58*unit/60-34 : high-8)-22};
  tank.h = Math.min(tank.h,170);
  scene = {key,tall,bank,chamber,walls,high,low,unit,scale:unit/60,tank,row:tall ? 46 : 40,
    bed:high+(tall ? 92 : 62), sill:waterLevelToY(.45)+27};
  scene.land = paintLand(scene);
  return scene;
}
const seatX = (z,seat) => {
  const {walls,chamber,unit,tall} = scene;
  const middle = !tall && z === lock.n ? GATE/2+4+unit : chamber/2;
  return walls[z-1]+middle+seat*unit/2;
};
const boatLength = kind => (kind === "b" ? 116 : 56)*queueScene().scale;

// Pierwsza łódka płynie na dalsze miejsce w komorze, druga staje obok, a barka zajmuje oba.
function freeSeat(s, zone) {
  const mate = lock.ships.find(o => o !== s && !o.arrived && bound(o) === zone);
  return s.size === 2 ? 0 : -(mate?.travel ? mate.next : mate?.seat) || Math.sign(zone-s.zone);
}
// Miejsce łódki w danej strefie: jedno z dwóch w komorze, rząd na brzegu albo wyjście po drugiej stronie.
function queueBerth(s, zone) {
  const {walls,scale,row,bank} = queueScene(), {n,ships} = lock;
  if (zone > 0 && zone <= n) return {x:seatX(zone,zone === s.zone ? s.seat : freeSeat(s,zone)),up:0,scale:1};
  const left = zone === 0, edge = left ? walls[0] : walls[n], way = left ? -1 : 1;
  if (zone === (s.dir > 0 ? n+1 : 0)) return {x:edge+way*(GATE/2+8+boatLength(s.kind)/2),up:0,scale:1};
  // Rzędy zapełniają się od bramy, następne stoją dalej na rzece: wyżej i trochę mniejsze.
  const rows = [[]], size = line => .87**line, width = (list,line) => list.reduce((sum,o) => sum+boatLength(o.kind)*size(line)+6,-6);
  for (const o of ships) {
    if (o !== s && (o.arrived || o.zone !== zone)) continue;
    const line = rows.length-1, last = rows[line];
    if (width([...last,o],line) > (line ? bank+4 : bank-GATE/2-2) && (last.length || !line)) rows.push([o]);
    else last.push(o);
  }
  const line = rows.findIndex(list => list.includes(s)), list = rows[line], before = list.slice(0,list.indexOf(s));
  const spare = bank-width(list,line), start = line ? Math.min(spare/2,spare-4) : Math.min(GATE/2+6,spare);
  return {x:edge+way*(start+(before.length ? width(before,line)+6 : 0)+boatLength(s.kind)*size(line)/2),up:line*row,scale:size(line)};
}
// Łódka płynie po linii od miejsca do miejsca, a czekające podsuwają się bliżej bramy.
function glide(dt) {
  const {heights,ships} = lock;
  for (const s of ships) {
    s.half = boatLength(s.kind)/2;
    s.at ||= {...queueBerth(s,s.zone)};
    const before = s.at.x;
    let zone = s.zone;
    if (s.arrived) s.at.x += s.dir*dt*Math.max(130,W*.3);
    else if (s.travel) {
      const from = s.from ||= {...s.at}, to = queueBerth(s,s.zone+s.way), t = s.travel, k = Math.min(1,t*3);
      s.at = {x:from.x+(to.x-from.x)*t, up:from.up+(to.up-from.up)*(from.up ? k : t), scale:from.scale+(to.scale-from.scale)*k};
      if (t > .5) zone += s.way;
    } else {
      s.from = null;
      const to = queueBerth(s,s.zone), k = 1-Math.exp(-dt*9);
      for (const key of ["x","up","scale"]) s.at[key] += (to[key]-s.at[key])*k;
    }
    s.at.y = waterLevelToY(heights[zone])-s.at.up;
    s.lean += (clamp((s.at.x-before)/Math.max(dt,.008)/900,-.14,.14)-s.lean)*Math.min(1,dt*8);
  }
}
function queueBoatAt(p) {
  let best, near = Infinity;
  for (const s of lock.ships) {
    if (s.arrived) continue;
    const k = s.at.scale*queueScene().scale, dx = p.x-s.at.x, dy = p.y-(s.at.y-14*k);
    if (Math.abs(dx) > Math.max(25,s.half*s.at.scale+5) || dy < -Math.max(28,46*k) || dy > 30) continue;
    const far = Math.hypot(dx/s.size,dy);
    if (far < near) { near = far; best = s; }
  }
  return best;
}

const onTank = p => { const {x,y,w,h} = lock.queue ? queueScene().tank : {x:W/2-41,y:8,w:82,h:30}; return p.x>x-6 && p.x<x+w+6 && p.y>y-6 && p.y<y+h+10; };

function path(points, fill, edge = ink, weight = 2) {
  ctx.beginPath();
  points.forEach((p,i) => p.length === 2 ? i ? ctx.lineTo(...p) : ctx.moveTo(...p) : ctx.quadraticCurveTo(...p));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = weight; ctx.lineJoin = "round"; ctx.stroke(); }
}
function shade(x0,y0,x1,y1,...colors) {
  const g = ctx.createLinearGradient(x0,y0,x1,y1);
  colors.forEach((c,i) => g.addColorStop(i/(colors.length-1),c));
  return g;
}

function drawKayak(tint, t, effort) {
  const a = Math.sin(t*(effort ? 9 : 1.6))*(effort ? .75 : .22);
  path([[-29,-7],[-13,-2,0,-2],[14,-2,29,-8],[21,6,3,7],[-19,7,-29,-7]],shade(0,-7,0,7,tint[0],tint[1]));
  ctx.beginPath(); ctx.moveTo(-23,-1); ctx.quadraticCurveTo(0,4,24,-2); ctx.strokeStyle = "#fffdf4cc"; ctx.lineWidth = 1.8; ctx.stroke();
  path([[-9,-3],[-8,-15,-2,-18],[5,-18,6,-3]],shade(-9,0,6,0,"#2f7fb8","#5cb6e4"));
  ctx.save();
  ctx.translate(5,-11); ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(-23,4); ctx.lineTo(23,-4); ctx.strokeStyle = "#7a4a22"; ctx.lineWidth = 2.6; ctx.stroke();
  for (const side of [-1,1]) { ctx.save(); ctx.translate(side*23,-side*4); ctx.rotate(-.17); box(-5,-3.4,10,6.8,3.4,"#ffe37c",ink,1.4); ctx.restore(); }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-4,-13); ctx.lineTo(4+a*4,-9); ctx.moveTo(2,-14); ctx.lineTo(10,-12-a*6); ctx.strokeStyle = "#e9b48a"; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.stroke();
  disk(-1,-23,5.6,"#f3c49c",ink,1.6);
  path([[-7,-24],[-7,-31,-1,-31],[6,-31,6,-24],[2,-26,-7,-24]],"#fffdf4",ink,1.6);
}
function drawSail(tint, t, effort) {
  const flap = Math.sin(t*3)*1.6+(effort ? 3 : 0);
  ctx.beginPath(); ctx.moveTo(0,-6); ctx.lineTo(0,-57); ctx.strokeStyle = "#6d4524"; ctx.lineWidth = 3; ctx.stroke();
  path([[-2,-54],[-16-flap,-34,-23,-14],[-2,-13]],shade(-23,0,-2,0,tint[1],tint[0]));
  path([[-10,-37],[-14-flap*.6,-30,-16.5,-27],[-2,-26],[-2,-36]],"#fffdf4d9",null);
  path([[3,-50],[13+flap,-28,24,-11],[3,-12]],shade(3,0,24,0,"#fffdf4","#dfe9ec"));
  path([[0,-57],[9,-54+flap*.5],[0,-51]],tint[0],ink,1.2);
  disk(-16,-13,4.4,"#f3c49c",ink,1.5);
  path([[-21,-14],[-20,-19,-16,-19],[-11,-19,-11,-14]],"#2f7fb8",ink,1.3);
  path([[-27,-8],[28,-8],[24,6,8,8],[-18,8],[-26,6,-27,-8]],shade(0,-8,0,8,"#ffffff","#cfdde3"));
  path([[-26.5,-5],[27,-5],[25.5,-1],[-26,-1]],tint[0],null);
}
function drawBarge(tint, t) {
  path([[-27,-15],[-20,-31,-8,-29],[0,-41,11,-37],[20,-40,27,-29],[38,-28,43,-15]],shade(0,-40,0,-14,"#ffe7a4","#d9a04b"));
  for (let j=0;j<26;j++) { const x = -20+(j*37%58), y = -17-(j*23%11); disk(x,y,.9,j%2 ? "#a8702a" : "#fff3c8",null); }
  ctx.beginPath(); ctx.moveTo(-18,-24); ctx.quadraticCurveTo(-13,-30,-7,-27); ctx.moveTo(5,-35); ctx.quadraticCurveTo(11,-38,17,-35); ctx.strokeStyle = "#fff8dc"; ctx.lineWidth = 2; ctx.stroke();
  box(-54,-36,24,25,3,shade(-54,0,-30,0,"#fffdf4","#d8e4e6"));
  box(-50,-31,7,8,1.5,"#5cc0ea",ink,1.4); box(-41,-31,7,8,1.5,"#5cc0ea",ink,1.4);
  box(-57,-40,30,6,2.5,tint[0]);
  path([[-59,-13],[42,-13],[60,-20],[54,4,40,11],[-50,11],[-58,9,-59,-13]],shade(0,-14,0,11,"#4d6577","#263c4c"));
  path([[-58.6,-12],[42,-12],[58,-18],[56,-12],[42,-7],[-58,-7]],tint[0],null);
  box(-29,-17,74,5,2,"#8a9aa3",ink,1.6);
  for (const x of [-36,-6,24]) { disk(x,1,4.6,"#1c2932",ink,1.2); disk(x,1,1.9,"#617786",null); }
  disk(50,-14,1.8,"#ffe37c",ink,1.1);
}
// Czerwone płyną w górę rzeki, żółte w dół, jak statki z pierwszych plansz.
const TINTS = {1:["#f2604a","#c93a2a"], "-1":["#ffd84a","#e7a81e"]};
function drawBoat(kind, dir, t, effort = 0) {
  ctx.scale(dir,1);
  (kind === "k" ? drawKayak : kind === "s" ? drawSail : drawBarge)(TINTS[dir],t,effort);
}

// Nieruchome tło rysujemy raz na rozmiar ekranu.
function paintLand(s) {
  ctx.clearRect(0,0,W,H);
  const {walls,high,low,bed,sill,tank,bank,tall} = s, n = lock.n, end = walls[n];
  // Zbocze za śluzą: nisko po lewej, wysoko po prawej.
  path([[0,low-(tall ? 170 : 96)],[bank,low-(tall ? 200 : 104),W*.5,(low+high)/2-60],[W*.72,high-96,W,high-(tall ? 128 : 84)],[W,H],[0,H]],shade(0,high-120,0,low,"#a9d9a4","#7fc286"),null);
  path([[0,low-(tall ? 120 : 70)],[bank*.8,low-(tall ? 132 : 78),bank+30,low-60],[bank+30,H],[0,H]],shade(0,low-120,0,low,"#9ad38f","#6fb873"),null);
  path([[end-30,high-50],[end+bank*.3,high-(tall ? 116 : 72),W,high-(tall ? 108 : 66)],[W,H],[end-30,H]],shade(0,high-110,0,high,"#9ad38f","#6fb873"),null);
  river(0,low,1); river(W,high,-1);
  // Rzeka wije się w głąb: im dalej, tym węższa. Na niej czekają kolejne rzędy łódek.
  function river(edge, y, way) {
    const top = tall ? 124 : 78, depth = 18;
    const side = (d, wide) => [edge+way*bank*(.52+.17*Math.sin(d*4.4)+wide*(.08+.62*(1-d)**1.15)),y+4-(top+4)*d];
    const shape = extra => [...Array.from({length:depth+1},(_,j) => side(j/depth,-1-extra)),...Array.from({length:depth+1},(_,j) => side(1-j/depth,1+extra))];
    path(shape(.12),"#d9cf9a",null);
    path(shape(.05),"#eadfb0",null);
    path(shape(0),shade(0,y-top,0,y,"#c9eef4","#7fdcec","#45c8e4"),null);
    for (let j=0;j<11;j++) {
      const d = .08+(j*37%83)/100, [a] = side(d,-1), [b,at] = side(d,1), k = 1-d*.7;
      box(Math.min(a,b)+Math.abs(b-a)*(.12+(j*53%71)/100),at,16*k,1.8*k,1,"#f3fdffb0",null);
    }
    for (let j=0;j<7;j++) {
      const d = .3+j*.095, [x,at] = side(d,j%2 ? 1.22 : -1.22), k = 1-d*.55;
      for (let q=-1;q<=1;q++) { ctx.beginPath(); ctx.moveTo(x+q*3*k,at+2); ctx.quadraticCurveTo(x+q*4*k,at-8*k,x+q*7*k,at-15*k); ctx.strokeStyle = q ? "#4f9a5c" : "#3f8450"; ctx.lineWidth = 2.4*k; ctx.lineCap = "round"; ctx.stroke(); }
    }
  }
  // Ziemia pod górnym kanałem w przekroju.
  box(end,bed,W-end,H-bed,0,shade(0,bed,0,H,"#b98a5a","#7c5637"),null);
  for (let j=0;j<26;j++) disk(end+(j*47%100)/100*(W-end),bed+16+(j*61%97)/100*(H-bed-20),2+j%4,j%3 ? "#d2ab7d" : "#8f6a49","#6d4b30",1);
  box(end,bed-6,W-end,10,2,"#93a5ad",ink,1.5);
  for (let z=1;z<=n;z++) {
    const top = (z === n ? high : waterLevelToY(.55))-30, floor = z === 2 ? sill : H;
    stones(walls[z-1],top+8,s.chamber,H-top,"#a9b7bd","#8c9ca4");
    if (floor < H) { stones(walls[z-1],floor,s.chamber,H-floor,"#8d9ba2","#74848c"); box(walls[z-1],floor-4,s.chamber,7,2,"#c3ced2",ink,1.5); }
    box(walls[z-1]-6,top,s.chamber+12,10,3,"#dfe6e7",ink,1.8);
    // Dwie prowadnice pływających pachołków: tyle małych łódek mieści komora.
    for (const seat of [-1,1]) {
      const x = seatX(z,seat);
      box(x-5,top+13,10,floor-top-(floor < H ? 20 : 26),4,"#566a75","#3b4d58",1.4);
      box(x-1.5,top+15,3,floor-top-(floor < H ? 24 : 30),1.5,"#2b3a44",null);
    }
  }
  walls.forEach((x,i) => { const foot = gateFoot(i); if (foot < H-76) stones(x-GATE/2-3,foot,GATE+6,H-76-foot,"#93a2a9","#7a8a92"); });
  // Kładka, na której wisi zbiornik.
  box(walls[0]-22,6,end-walls[0]+44,9,3,"#5f7a89",ink,1.6);
  for (const x of [tank.x+8,tank.x+tank.w-8]) box(x-3,12,6,tank.y-8,1,"#5f7a89",ink,1.2);
  pipe("#163d50",15); pipe("#7fa3b3",11); pipe("#a9c6d1",4);
  const land = document.createElement("canvas");
  land.width = canvas.width; land.height = canvas.height;
  land.getContext("2d").drawImage(canvas,0,0);
  return land;
}
function pipe(color, width, dash) {
  const {tank,walls} = scene, x = walls[lock.n]+GATE/2+13, y = tank.y+tank.h+7;
  ctx.beginPath();
  ctx.moveTo(tank.x+tank.w-14,tank.y+tank.h); ctx.lineTo(tank.x+tank.w-14,y); ctx.lineTo(x-8,y);
  ctx.quadraticCurveTo(x,y,x,y+8); ctx.lineTo(x,H-47); ctx.quadraticCurveTo(x,H-39,x-8,H-39); ctx.lineTo(x-16,H-39);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "butt"; ctx.lineJoin = "round";
  if (dash !== undefined) { ctx.setLineDash([9,13]); ctx.lineDashOffset = dash; }
  ctx.stroke();
  ctx.setLineDash([]);
}
function stones(x, y, w, h, light, dark) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
  ctx.fillStyle = dark; ctx.fillRect(x,y,w,h);
  for (let r=0;r*17<h;r++) for (let c=-1;c*30<w+30;c++) {
    const v = (r*7+c*13+99)%5;
    box(x+c*30+(r%2)*15+1,y+r*17+1,28,15,3,v<2 ? light : v<4 ? "#9dacb3" : "#b9c5ca",null);
    ctx.fillStyle = "#ffffff30"; ctx.fillRect(x+c*30+(r%2)*15+3,y+r*17+2,24,2);
  }
  ctx.restore();
}
// Dolna krawędź zamkniętej bramy: brama stoi na progu komory albo kanału, do którego prowadzi.
function gateFoot(i) {
  const {bed,sill} = scene;
  return i === lock.n ? bed : i ? sill : H-76;
}

// Zbiornik ma zawsze trzy kreski, więc widać, że na trudniejszych planszach wody jest mało.
function drawReservoir(t) {
  const {x,y,w,h} = scene.tank, {n,rides,past} = lock, marks = 3;
  const part = h/(marks+.35), left = lock.tank*n, top = y+h-left*part, level = j => y+h-(j+.35)*part;
  box(x-5,y-5,w+10,h+12,9,"#4f6b7a",ink,2);
  box(x,y,w,h,5,shade(x,0,x+w,0,"#dff1f6","#f7fcfd","#d3e8ef"),ink,1.6);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x+1,y+1,w-2,h-2,4); ctx.clip();
  if (left > .02) drawWaterZone(x,x+w,top,y+h,"#41cce6","#1a78b8",t,Math.abs(lock.walls[n].q)*2);
  for (let p=1;p<=lock.marks;p++) {
    const now = rides[p] || [], list = now.length ? now : past[p] || [];
    ctx.globalAlpha = now.length ? 1 : .55;
    passengers(list,x+11,level(lock.marks-p),w-13,part);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = "#ffffff55"; ctx.fillRect(x+w-11,y+6,4,h-12);
  ctx.restore();
  for (let j=0;j<=marks;j++) {
    const lit = highlighted("tank",0) && Math.sin(t*12) > 0;
    box(x-1,level(j)-2,j ? 12 : 9,4,2,lit ? gold : j ? ink : "#c9462f",lit ? ink : "#ffffffaa",1);
  }
  if (lock.walls[n].q > .05) pipe("#e9fbffe0",3.5,-t*70);
  if (lock.empty) {
    const cx = x+w/2, cy = y+h*.36;
    disk(cx,cy,23+2*Math.sin(t*5),"#fff6e2","#c9462f",4);
    ctx.beginPath(); ctx.arc(cx,cy,11,-1.1,3.9); ctx.strokeStyle = "#c9462f"; ctx.lineWidth = 4.5; ctx.lineCap = "round"; ctx.stroke();
    path([[cx-14,cy-12],[cx+1,cy-13],[cx-7,cy]],"#c9462f",null);
  }
}
// Mali pasażerowie jednej kreski: ci w górę po lewej, ci w dół po prawej.
function passengers(ids, x, bottom, w, part) {
  const k = Math.min(.42,part/2/56,w/2/60);
  for (const dir of [1,-1]) ids.map(id => lock.ships[id]).filter(s => s.dir === dir).forEach((s,j,all) => {
    ctx.save();
    ctx.translate(x+w*(dir > 0 ? .25 : .76),bottom-part*((j+.5)/all.length)+(s.kind === "s" ? 24 : 12)*k);
    ctx.scale(k*(s.size === 2 ? .52 : 1),k*(s.size === 2 ? .52 : 1));
    drawBoat(s.kind,dir,0);
    ctx.restore();
  });
}

// Dopóki woda się nie wyrówna, brama nie zaprasza do dotknięcia.
const steady = cue => cue.line === "pressure" ? null : cue;

function drawQueue(t) {
  const s = queueScene(), {walls:X,high,low,bed,sill,scale} = s, {n,heights,walls,ships} = lock, end = X[n];
  drawSkyAndHills(t,.9);
  ctx.drawImage(s.land,0,0,W,H);
  drawReservoir(t);
  const cue = !won && !ships.some(o => o.travel) && (level === 17 ? steady(queueCue()) : pulse);
  // Strzałki pokazują, kto może teraz przepłynąć: po jednej łódce z każdej strony bramy.
  const ready = won ? [] : ships.filter(o => !o.arrived && !o.travel && clearWay(o,o.dir));
  const first = [1,-1].map(dir => ready.filter(o => o.dir === dir).sort((a,b) => dir*(b.at.x-a.at.x))[0]);
  const asked = cue?.kind === "boat" && ships[cue.index];
  const boats = back => ships.filter(o => (o.at.up > 4) === back).sort((a,b) => b.at.up-a.at.up || a.travel-b.travel);
  for (const o of boats(true)) boat(o);
  // Woda w komorach jest przejrzysta, żeby było widać mur i boje.
  drawWaterZone(0,X[0]+1,low,H,"#41cce6","#12639f",t,walls[0].q > .05 ? .8 : 0);
  drawWaterZone(end-1,W,high,bed-5,"#41cce6","#1b7ab8",t);
  ctx.globalAlpha = .86;
  for (let z=1;z<=n;z++) drawWaterZone(X[z-1],X[z]+1,waterLevelToY(heights[z]),z === 2 ? sill-4 : H,"#41cce6","#12639f",t,Math.max(Math.abs(walls[z-1].q),Math.abs(walls[z].q))*1.6);
  ctx.globalAlpha = 1;
  if (lock.spill) label(X[0]-24,waterLevelToY(.55),"💦",26);
  for (let z=1;z<=n;z++) for (const seat of [-1,1]) {
    const x = seatX(z,seat), y = waterLevelToY(heights[z])-8+Math.sin(t*2.6+seat)*1.3;
    box(x-5,y,10,13,3,"#ffca48",ink,1.6); box(x-8,y-3,16,5,2.5,"#ffe48a",ink,1.6);
  }
  // Woda wypuszczona z komory odpływa z rzeką i już nie wróci.
  if (walls[0].q > .05 || walls[0].through > .06) for (let j=0;j<3;j++) {
    const f = (t*.7+j/3)%1;
    ctx.globalAlpha = Math.min(1,3*Math.sin(f*Math.PI));
    arrow(X[0]-26-f*(X[0]-34),low+30+j%2*18,-1,8);
    ctx.globalAlpha = 1;
  }
  if (ships.some(o => o.dir > 0 && !o.arrived)) drawGoalFlag(W-27,high-3,"#ed523c",t);
  if (ships.some(o => o.dir < 0 && !o.arrived)) drawGoalFlag(6,low-3,"#ffd131",t);
  walls.forEach((w,i) => drawWall(w,i,t,cue));
  for (const o of boats(false)) boat(o);
  function boat(o) {
    const {x,y} = o.at, k = o.at.scale*scale;
    if (x < -o.half*2 || x > W+o.half*2) return;
    if (asked === o) ring(x,y-12*k,t);
    const rough = o.zone > 0 && o.zone <= n ? Math.abs(walls[o.zone-1].q)+Math.abs(walls[o.zone].q) : 0;
    ctx.save();
    ctx.translate(x,y+Math.sin(t*2.6+o.id*1.7)*(1.3+rough*2));
    ctx.rotate(-o.lean+Math.sin(t*2.1+o.id)*(.02+rough*.06));
    ctx.scale(k,k);
    drawBoat(o.kind,o.dir,t+o.id,o.travel || o.arrived ? 1 : 0);
    ctx.restore();
    // Kadłub siedzi w wodzie: przód przykrywa cienka fala.
    ctx.fillStyle = o.at.up > 4 ? "#6fd3e8aa" : "#3dc3e199";
    ctx.beginPath(); ctx.ellipse(x,y+9*k,(o.size === 2 ? 62 : 32)*k,5.5*k,0,0,Math.PI*2); ctx.fill();
    const way = asked === o && cue.way || o.dir;
    if (first.includes(o) || asked === o) for (let j=0;j<3;j++) {
      ctx.globalAlpha = clamp(Math.sin(t*5-j*.9)*.6+.5);
      arrow(x+way*((o.size === 2 ? 66 : 38)*k+j*15),y-8*k-way*10,way,7); // w górę wyżej, w dół niżej, bo łódki się mijają
    }
    ctx.globalAlpha = 1;
  }
}
