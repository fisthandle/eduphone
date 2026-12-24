// Gest i jego skutki na planszach „Wykop”. Zasady ziemi są w digs.js, rysunek w dig-view.js.
// Łyżka idzie za palcem po wolnym miejscu: nad ziemią i w dołach. Dotknięta nabiera to, co ma pod sobą albo z boku,
// a pełna wysypuje nad wywrotką. `s.at` to kolumna, nad którą wisi (5 = wywrotka), `s.push` to strona, na którą napiera.
const CELL = 40, LAYER = 38, PIT = 198, REST = 35, TRUCK = 5;
const colX = c => PIT+CELL*(c+.5), rowY = r => 277+LAYER*r;
const rimY = () => s.dig.high ? 236 : 262;
const FIXED = {r:"water",p:"crack",w:"leaves",m:"brick"};

// Tam, gdzie nabranie coś kosztuje, łyżka czeka nad wywrotką. Pierwsze dotknięcie tylko pokazuje wtedy wykop.
function digState(n) {
  const dig = DIGS[n], ground = rowsOf(dig.ground), at = dig.fuel || dig.load ? TRUCK : 2, x = at===TRUCK ? 434 : colX(at);
  return {
    dig, ground, wide:false, hold:[], bed:[], scoops:[], push:0, at, x, y:190, sx:x, sy:190, scars:[], bits:[],
    lumps:[...ground].flatMap((ch,i) => HEFT[ch] ? [newLump(ch,i%COLS,Math.floor(i/COLS),ground)] : [])
  };
}
// Porcja ziemi na ekranie. Droga (way) to kolejne miejsca z czasem, bo spada i zsuwa się na oczach dziecka.
// home to miejsce, z którego ma fakturę, a bed to ziemia, w której tkwi skarb. Leżący luzem nie tkwi w niczym.
function newLump(ch, c, r, ground) {
  const near = [[c-1,r],[c+1,r],[c,r-1]].filter(([x]) => x>=0 && x<COLS).map(([x,y]) => cellOf(ground,x,y)).find(ch => ch==="s" || ch==="g");
  return {ch,c,r,home:[c,r],look:(c+r)%3,bed:near ?? "",turf:ch==="g" && r===topOf(ground,c),way:[[colX(c),rowY(r),0]]};
}
const fuelLeft = () => s.dig.fuel===undefined ? 6 : s.dig.fuel-s.scoops.length;
const weightOf = list => list.reduce((sum,ch) => sum+HEFT[ch],0);
const digMissing = () => missingIn(s.dig,s.ground,weightOf(s.bed));

// Najniższe miejsce zawiasu łyżki nad kolumną.
function floorAt(c) {
  if (c===TRUCK) return rimY()-REST-3;
  return rowY(Math.min(...inReach(s.wide,c).map(i => topOf(s.ground,i))))-REST;
}
// Rząd, w którym jest łyżka. Ujemny oznacza, że wisi wysoko.
const rowAt = y => Math.floor((y+18-rowY(0))/LAYER);
const openAt = (c, r) => c===TRUCK ? false : inReach(s.wide,c).every(i => topOf(s.ground,i)>r);
const barrier = (c, r) => inReach(s.wide,c).map(i => [i,r]).find(([i,r]) => FIXED[cellOf(s.ground,i,r)] && topOf(s.ground,i)===r);

// Prowadzi łyżkę do palca (px, py). W dole zatrzymuje ją ściana, a palec o dwie kolumny dalej przenosi ją górą.
// Na wywrotkę wchodzi nad burtą, z niewielkim zapasem dla drżącej ręki.
function steer(px, py) {
  const lo = s.wide ? 1 : 0, hi = s.wide ? 3 : 4, y0 = s.y;
  px = clamp(px,206,446); py = clamp(py,140,420);
  const past = px>=388, over = past && (s.at===TRUCK || py<=floorAt(TRUCK)+14);
  const goal = over ? TRUCK : clamp(Math.floor((px-PIT)/CELL),lo,hi);
  s.push = 0;
  if (s.at===TRUCK && !over) s.at = hi;
  while (s.at!==goal) {
    const way = Math.sign(goal-s.at), next = s.at===hi && way>0 ? TRUCK : s.at+way, row = rowAt(Math.min(py,floorAt(s.at)));
    // W ścianę trzeba wyraźnie wejść palcem. Samo drżenie zostawia łyżkę na dnie.
    if (next!==TRUCK && Math.abs(goal-s.at)<2 && row>=0 && !openAt(next,row)) { s.push = (px-colX(s.at))*way>27 ? way : 0; break; }
    s.at = next;
  }
  const floor = floorAt(s.at), y = Math.min(py,floor), row = rowAt(y), mid = s.at===TRUCK ? px : colX(s.at);
  const near = side => s.at!==TRUCK && row>=0 && s.at+side>=lo && s.at+side<=hi && !openAt(s.at+side,row);
  const room = y>floor-12 ? 14 : 60, bump = past && s.at===hi;
  s.x = s.at===TRUCK ? Math.max(px,404) : clamp(px,mid-(near(-1) ? 5 : room),mid+(near(1) || bump ? 5 : room));
  s.y = y;
  s.flow = y<y0 ? 1 : -1; s.flap = s.flow>0 ? 1 : 0;
  if (bump) nudgeTruck();
  // Mocno dociśnięta do rury łyżka w nią uderza: z boku, gdy palec minie jej środek, a z góry po dwóch trzecich warstwy.
  const side = s.push && !s.wide && barrier(s.at+s.push,row), under = s.at!==TRUCK && py>floor+LAYER*.7 && barrier(s.at,rowAt(floor)+1);
  if (side && (px-colX(s.at+s.push))*s.push>0) strike(side);
  else if (under) strike(under);
}
// Porcja, którą łyżka weźmie po dotknięciu: [szeroka?, kolumna, rząd], albo null nad wywrotką i nad skałą.
function aim() {
  if (s.at===TRUCK) return null;
  const c = s.at+(s.wide ? 0 : s.push), r = s.push && !s.wide ? rowAt(s.y) : Math.min(...inReach(s.wide,s.at).map(i => topOf(s.ground,i)));
  return scoopsIn(s.ground,s.dig.wide).find(([wide,x,y]) => wide===s.wide && x===c && y===r) ?? null;
}
// Uderzenie w rurę, przewód, korzeń albo mur: widać je i słychać, łyżka odskakuje, a plansza trwa dalej.
function strike([c,r]) {
  const kind = FIXED[cellOf(s.ground,c,r)], x = colX(c), y = rowY(r)+LAYER/2;
  s.hit = true; s.scars.push([c,r,now]);
  if (kind==="water" || kind==="crack") effect(kind,x,y);
  else crumble(x,y,kind==="leaves" ? "#5fa04e" : "#b65c39",16);
  sound("crack"); sound({water:"splash",crack:"zap",leaves:"rustle",brick:"thud"}[kind]);
  s.y = Math.min(s.y,floorAt(s.at))-22; s.push = 0;
  miss(kind);
}
function crumble(x, y, color, n) {
  for (let i=0; i<n; i++) s.bits.push({x,y,vx:(Math.random()-.5)*150,vy:-40-Math.random()*130,r:1.6+Math.random()*2.6,color,born:now});
}
let nudged = 0;
function nudgeTruck() {
  if (now<nudged) return;
  nudged = now+.8; s.rock = now; sound("clack");
}

function digTap(p, x, y) {
  const idle = slot => { s.rattle = now; sound("clack"); if (slot) showMissing(x,y,slot); };
  if (s.out) return idle("again");
  if (s.hold.length) return s.at===TRUCK ? pour() : idle("bed");
  if (s.at===TRUCK) return idle("pit");
  // Dotknięta porcja tuż obok łyżki wygrywa z tą, na którą łyżka akurat napiera.
  if (!s.wide && rowAt(s.y)>=0 && Math.abs(p.x-s.x)>28 && Math.abs(p.y-s.y-18)<LAYER*.7) {
    const side = Math.sign(p.x-s.x), c = s.at+side;
    if (c>=0 && c<COLS && !openAt(c,rowAt(s.y))) s.push = side;
  }
  const move = aim();
  if (move) return dig(move);
  const row = s.push ? rowAt(s.y) : rowAt(floorAt(s.at))+1, hard = barrier(s.at+(s.wide ? 0 : s.push),row);
  if (hard) strike(hard); else idle();
}
function dig(move) {
  const {ground,got,falls} = scoop(s.ground,move);
  s.scoops.push({move,got:got.map(([,ch]) => ch)});
  s.hold = got.map(([,ch]) => ch); s.push = s.cue = 0; s.hintAt = null;
  for (const [c,ch] of got) {
    s.lumps.splice(s.lumps.findIndex(l => l.c===c && l.r===move[2]),1);
    crumble(colX(c),rowY(move[2])+LAYER*.4,DIRT[ch],7);
  }
  s.bite = {at:now,x:colX(move[1]),y:rowY(move[2])+4-REST*.4};
  let t = now+.16;
  for (const [c,r,to,row] of falls) {
    const l = s.lumps.find(l => l.c===c && l.r===r), last = l.way.at(-1), slip = to!==c;
    l.way.push([last[0],last[1],Math.max(t,last[2])]);
    if (slip) { l.way.push([colX(to),rowY(r)+8,t+.16]); l.turf = false; }
    t += .1*Math.sqrt(row-r)+(slip ? .2 : .07);
    l.way.push([colX(to),rowY(row),t]);
    l.c = to; l.r = row;
  }
  s.ground = ground; s.settled = t;
  s.y = Math.min(s.y,floorAt(s.at));
  s.flow = 1;
  sound("scoop"); if (falls.length) sound(falls.some(([c,,to]) => c!==to) ? "trickle" : "thud");
}
function pour() {
  s.pour = {items:s.hold,x:s.x,y:s.y,at:now}; s.hold = []; s.flow = -1; s.cue = 0;
  sound("trickle");
}
function land() {
  if (!s.bed.length) s.lit = now;
  s.bed.push(...s.pour.items); s.pour = null; s.rock = now;
  sound("thud");
  const left = digMissing();
  if (!left) { s.done = true; return; }
  if (left<0) { s.heavy = true; sound("groan"); giveUp("heavy"); }
  else if (fuelLeft()<=0) giveUp("empty");
}
// Koniec paliwa albo za ciężko. Na wskaźniku pojawia się ↺, a plansza czeka na dotknięcie.
// Nieudane podejście policzy dopiero ↺, inaczej jedno liczyłoby się podwójnie.
function giveUp(why) {
  s.out = why; miss(why,false);
  if (KidsVoice.remind(phrase(why))) speak(why);
}

// Podpowiedź: pierwsza pokazuje ostatnie nabranie planu i stronę, z której je wziąć, a druga pierwsze. Środek zostaje
// dla dziecka. Oddaje klucz zdania. Gdy na tym paliwie już się nie uda, żarówka zostaje na później, a na wskaźniku czeka ↺.
function digHint(first) {
  const weight = weightOf([...s.bed,...s.hold,...s.pour?.items ?? []]);
  if (s.won || s.out) return "";
  if (!missingIn(s.dig,s.ground,weight)) { showMissing(W/2,H/2,"bed"); return ""; }
  const plan = digPlan(s.dig,s.ground,weight,fuelLeft());
  if (!plan) { s.stuck = true; speak("reset"); return ""; }
  const before = first ? plan.slice(0,-1) : [], move = plan[before.length];
  s.hintAt = {move,side:sideOf(before.reduce((ground,move) => scoop(ground,move).ground,s.ground),move)};
  return before.length ? "last" : "here";
}

// Odległość punktu od odcinka, czyli palca od ramienia.
function offLine(p, a, b) {
  const dx = b.x-a.x, dy = b.y-a.y, t = clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy));
  return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t);
}
// Ramię prowadzi się za łyżkę albo za dowolne miejsce na nim, wtedy palec nie zasłania kopania.
function onArm(p) {
  const elbow = elbowOf(s);
  return Math.hypot(p.x-s.x,p.y-s.y-16)<Math.max(s.wide ? 60 : 0,36/k) ? "bucket"
    : Math.min(offLine(p,s,elbow),offLine(p,elbow,boomPivot))<24/k ? "arm" : "";
}
function digTouch(e, x, y, t) {
  const p = {x:(x-view.x)/k,y:(y-view.y)/k}, part = t?.part && t.id, grip = part || onArm(p), start = structuredClone(s);
  if (nearest(x,y,t => t.id==="again",40)) { $("btnReset").onclick(); return; }
  if (!grip) { poke(p,x,y); return; }
  let moving = false;
  drag = KidsSafeDrag.begin(e,{
    captureEl:canvas,
    onMove:(_,{dx,dy,moved}) => {
      if (!moved || s.hit) return;
      if (!moving) sound(s.out ? "groan" : "whoosh");
      moving = true;
      if (part) ghost = {id:part,x:x+dx,y:y+dy};
      else if (s.out) showMissing(x,y,"again");
      else steer(start.x+dx/k,start.y+dy/k);
    },
    onEnd:(_,g) => {
      drag = ghost = null;
      if (part) swap(part==="wide",x,y);
      else if (!g.moved) { if (grip==="bucket") digTap(p,x,y); else { sound("clack"); showMissing(x,y,"bucket"); } }
      s.hit = false; s.moves++;
      KB.logAction("move",{level:s.n,control:grip});
    },
    onCancel:() => { s = start; drag = ghost = null; }
  });
}
// Szybkozłącze: druga łyżka zakłada się jednym dotknięciem, ale tylko na pustą.
function swap(wide, x, y) {
  if (s.hold.length) { s.rattle = now; sound("clack"); showMissing(x,y,"bed"); return; }
  if (s.wide===wide) { s.rattle = now; sound("clack"); return; }
  s.wide = wide; s.push = 0; s.swapped = true;
  if (s.at!==TRUCK) { s.at = clamp(s.at,wide ? 1 : 0,wide ? 3 : 4); s.y = Math.min(s.y,floorAt(s.at)-24); s.x = colX(s.at); }
  sound("clack"); sound("hiss");
}
// Każde inne dotknięte miejsce też odpowiada i pokazuje, że kopie się łyżką.
function poke(p, x, y) {
  const c = Math.floor((p.x-PIT)/CELL), r = Math.floor((p.y-rowY(0))/LAYER), lump = s.lumps.find(l => l.c===c && l.r===r);
  if (lump) { lump.poke = now; crumble(colX(c),rowY(r)+6,DIRT[lump.ch],5); sound("thud"); }
  else if (p.x>396 && p.x<522 && p.y>rimY()-24 && p.y<322) { s.rock = now; sound("horn"); }
  else sound(p.x>8 && p.x<192 && p.y>150 && p.y<318 ? "horn" : "clack");
  showMissing(x,y,s.out ? "again" : "bucket");
}

function digTick(dt) {
  const [x,y] = [s.x,s.y], ease = 1-Math.exp(-dt*22);
  s.sx += (x-s.sx)*ease; s.sy += (y-s.sy)*ease;
  s.curl += ((s.hold.length ? 1 : 0)-s.curl)*(1-Math.exp(-dt*14));
  if (s.pour && now-s.pour.at>.34) land();
  if (s.done && !drag && now-s.rock>.25) finish();
  if (s.won) s.drive = Math.min(1.8,(s.drive||0)+dt);
  for (const b of s.bits) { b.vy += 520*dt; b.x += b.vx*dt; b.y += b.vy*dt; }
  s.bits = s.bits.filter(b => now-b.born<.8);
}
