// Rysunek krótkich kursów: magazyn w przekroju pod nabrzeżem, winda w cokole, statek z kreskami i barka z masztem.
const BASE = 14, CEILING = 20, TILT = .045;
const STEEL = "#8ba5b5", SHINE = "#e3edf2";
const PAINT = ["","#dca557","#2f9a93","#e8793b","#3d77c4","#d8483a","#7a58b8","#5b9a38","#c43f7d","#b88a12","#2b83a8","#9b5b34","#596879"];
// Najwyższa skrzynia (12 klocków) musi się zmieścić w magazynie także w poziomie.
const brick = () => clamp((H-ground-CEILING-BASE-9)/6,7,10);
const cargoW = () => .96*U;
const cargoH = m => BASE+Math.ceil(m/2)*brick();
const waterline = () => ground+31;
const rung = () => clamp(H*.0125,7,8.4);
const edge = () => yard ? Math.max(yard.mast ? 2.5 : 2.85,yard.legs+.45) : 2.85;

// Odważniki stoją dalej od wody, pod wieszakiem, a skrzynie bliżej windy.
function bay(j) {
  const n = yard.irons.length+yard.set.length, w = Math.max(44,(margin+(MODEL.arm+edge())*U)/n);
  return {x:dir>0 ? (j+.5)*w : W-(j+.5)*w, w, n};
}
// Skrzynia jedzie najpierw po podłodze do windy, a potem w górę na cokół. y to jej spód.
function stockAt(i) {
  const {x} = bay(yard.irons.length+i), floor = H-6, t = yard.rise[i];
  return {x:x+(X(MODEL.start)-x)*ease(clamp(t/.45,0,1)), y:floor+(dock-floor)*ease(clamp((t-.45)/.55,0,1))};
}
// Wierzch pokładu na polu: statek siada o kreskę za każdym klockiem, a barka obraca się wokół stopy masztu.
function berth(x) {
  if (!yard.mast) return {x:X(x),y:yard.line ? waterline()-8-(yard.line-yard.sink)*rung() : ground+6+Math.sin(time*1.6)*1.5};
  const a = heel(), dx = X(x)-X(yard.mast), up = freeboard();
  return {x:X(yard.mast)+dx*Math.cos(a)+up*Math.sin(a), y:waterline()+dx*Math.sin(a)-up*Math.cos(a)};
}
// Różnica jednego klocka też ma być widoczna, dlatego pierwszy przechył jest trochę większy niż następne.
const tilt = turn => TILT*(turn+.7*Math.tanh(turn));
const heel = () => dir*Math.asin(clamp(tilt(yard.turn),-.5,.5));
const freeboard = () => tilt(yard.free)*Math.max(...HULL.map(end => Math.abs(end-yard.mast)))*U;
const stackH = stack => sum(stack.map(i => cargoH(yard.set[i])));
// Spód skrzyni i: na pokładzie albo na cokole.
function footing(i) {
  const f = yard.decks.findIndex(stack => stack.includes(i));
  return f<0 ? dock : berth(yard.at[f]).y-stackH(yard.decks[f].slice(0,yard.decks[f].indexOf(i)));
}
// Hak chwyta za wierzch, więc przy wysokiej skrzyni zatrzymuje się wyżej.
function hookY() {
  const idle = high-55, grip = bottom => bottom-cargoH(mass)-15, p = phase in animated ? progress() : 0;
  const stuck = grip(held<0 ? footing(yard.last) : yard.from);
  const [from,to] = {rolling:[stuck,stuck], catching:[idle,grip(footing(yard.last))], lifting:[grip(yard.from),grip(high)], carrying:[grip(high),0],
    lowering:[grip(high),grip(landing())], returning:[grip(high),grip(dock)], releasing:[grip(yard.from),idle]}[phase] || [idle,0];
  return from+(to-from)*p;
}
const landing = () => berth(x).y-stackH(yard.decks[near(x)] || []);

function drawCargo(cx, bottom, m, iron=false) {
  const w = cargoW(), b = brick(), half = w/2, color = iron ? STEEL : PAINT[m];
  for (let k=0; k<m; k++) {
    const lone = k===m-1 && m%2, left = cx-half+(lone ? half/2 : k%2*half), y = bottom-BASE-(1+(k>>1))*b;
    box(left+.5,y,half-1,b-.5,color,null,2);
    box(left+2,y+1,half-4,1.8,iron ? SHINE : "#ffffff80",null,1);
    box(left+.5,y+b-2.4,half-1,1.9,"#00000033",null,1);
  }
  box(cx-half,bottom-BASE,w,BASE-1,iron ? "#51697a" : "#7d5529",iron ? "#1b2c38" : "#44290d",3);
  label(m,cx,bottom-BASE/2,13,"#fff");
}
// Ślad: tu ta skrzynia przewróciła dźwig albo zalała barkę.
function drawGhost(cx, bottom, m) {
  const h = cargoH(m), w = cargoW();
  ctx.setLineDash([5,4]);
  box(cx-w/2,bottom-h,w,h,"#d9382b22","#d9382b",4);
  ctx.setLineDash([]);
  label(m,cx,bottom-h/2,17,"#b3261b");
}
const marked = what => highlight===what && time<highlightUntil;
const inviting = () => yard.guide && phase==="empty" && want<0 && !drag;
function drawStore() {
  const {w,n} = bay(0), width = w*n, top = ground+CEILING, wall = dir>0 ? 0 : W-width, shaft = X(MODEL.start), sw = cargoW()+8;
  box(wall,ground+9,width,H-ground,"#8ba0a7",ink,0);
  box(wall,top,width,H-top,gradient(top,H-top,"#243d4e","#3d6075"),null,0);
  // Otwarta winda: ten sam ciemny szyb od magazynu po wierzch cokołu.
  box(shaft-sw/2-4,dock,sw+8,ground-dock,"#718796",ink);
  box(shaft-sw/2,dock+3,sw,top-dock-3,gradient(dock,top-dock,"#4d6a7b","#2b4658"),null,0);
  for (const side of [-1,1]) line(shaft+side*(sw/2-3),dock+4,shaft+side*(sw/2-3),top,"#a9bcc5",1.5);
  for (let j=0; j<n; j++) {
    const {x} = bay(j);
    if (j) box(x-dir*w/2-1.5,top,3,H-top,"#1c3240",null,0);
    ctx.fillStyle = "#ffe9a826";
    ctx.beginPath(); ctx.moveTo(x-5,top); ctx.lineTo(x+5,top); ctx.lineTo(x+w/2-3,H-6); ctx.lineTo(x-w/2+3,H-6); ctx.fill();
    box(x-6,top-2,12,4,"#ffd76a",null,1);
  }
  box(wall,H-6,width,6,"#a7b6bb",null,0);
  // Na pierwszej planszy z nową rzeczą świeci to, od czego można zacząć. Przeciwwaga, z którą dźwig poleciał, czeka na zmianę.
  const first = inviting(), ready = yard.open || yard.hung.length>0 && !yard.fell.includes(ballast);
  const outline = (x,m) => {
    ctx.setLineDash([3,4]);
    box(x-cargoW()/2,H-6-cargoH(m),cargoW(),cargoH(m),"#ffffff0f","#9fb8c6",3);
    ctx.setLineDash([]);
  };
  yard.irons.forEach((m,k) => {
    const {x} = bay(k), t = ease(yard.hang[k]);
    if (t>0) outline(x,m);
    if (t<1) {
      glow(x,H-6-cargoH(m)/2,first && !ready || marked("iron"+k));
      const rack = {x:X(-MODEL.arm),y:boom+60};
      drawCargo(x+(rack.x-x)*t,H-6+(rack.y-H+6)*t,m,true);
    }
    else glow(x,H-30,marked("iron"+k));
  });
  yard.set.forEach((m,i) => {
    const at = stockAt(i), home = bay(yard.irons.length+i).x;
    if (i===held || !stored(yard,yard.decks).includes(i)) {
      glow(home,H-30,i===held && marked("crate"+i));
      return outline(home,m);
    }
    if (yard.rise[i]>0) outline(home,m);
    glow(at.x,at.y-cargoH(m)/2,first && ready || marked("crate"+i));
    drawCargo(at.x,at.y,m);
  });
}

function drawVessel() {
  if (yard.mast) drawRaft(); else drawShip();
  yard.at.forEach((u,f) => {
    const {x:cx,y} = berth(u), stack = yard.decks[f], a = yard.mast ? heel() : 0;
    ctx.save(); ctx.translate(cx,y); ctx.rotate(a);
    let bottom = 0;
    // Skrzynia, która stoi tu od początku, też jest do wzięcia.
    if (yard.aboard?.[f] && stack[0]>=yard.crates.length && inviting()) glow(0,-stackH(stack)/2);
    for (const i of stack) { drawCargo(0,bottom,yard.set[i]); bottom -= cargoH(yard.set[i]); }
    const tried = yard.trace?.f===f && phase!=="rolling";
    if (tried) drawGhost(0,bottom,yard.trace.mass);
    if (marked("field"+f) || stack.length && marked("crate"+stack.at(-1))) glow(0,bottom-16);
    // Wolne pole ma obrys. Gdy skrzynia wisi dokładnie nad nim, robi się zielony.
    if (phase!=="done" && !(phase==="lowering" && near(x)===f) && room(yard,yard.decks,f) && (!stack.length || held>=0)) {
      const over = phase==="carrying" && near(x)===f && !danger;
      ctx.setLineDash([5,4]);
      box(-cargoW()/2,bottom-30,cargoW(),29,over ? "#5ee99870" : stack.length ? "#fffbed22" : "#fffbed90",over ? "#098566" : "#156085",4);
      ctx.setLineDash([]);
      if (!stack.length && !tried) label("↓",0,bottom-15+(yard.guide || over ? 3*Math.sin(time*4) : 0),18,over ? "#087357" : "#15597a");
    }
    ctx.restore();
  });
  // Woda przykrywa to, co zeszło pod powierzchnię.
  const wl = waterline(), from = X(edge()), far = dir>0 ? W : 0;
  ctx.fillStyle = "#1b7fa38c";
  ctx.fillRect(Math.min(from,far),wl,Math.abs(far-from),H-wl);
  waves();
  if (yard.amiss) drawAmiss();
  if (yard.trace?.f<0) drawGhost(X(yard.trace.x),high,yard.trace.mass);
}
// Dziób statku wystaje za pokład, a na wąskim ekranie kończy się przy krawędzi.
const bow = () => dir*Math.min(24,Math.abs((dir>0 ? W : 0)-X(7.1))-3);
// Komplet na pokładzie, a coś się nie zgadza: strzałka pod burtą, która opada, albo od czerwonej linii do wody.
function drawAmiss() {
  const beat = Math.sin(time*5), badge = (x,y,sign) => { dot(x,y,12,"#fff4f0"); label(sign,x,y+1,20,"#d9382b"); };
  if (yard.mast) {
    const way = Math.sign(yard.turn), {x,y} = berth(HULL[+(way>0)]);
    return badge(x-dir*way*13,y+30+3*beat,"↓");
  }
  const red = berth(yard.at[0]).y+8;
  line(X(edge()+.1),red,X(7.1)+.8*bow(),red,beat>0 ? "#ff4a3b" : "#ff4a3b80",5);
  const way = Math.sign(waterline()-red);
  badge(X((yard.at[0]+yard.at[1])/2),(red+waterline())/2+3*way*beat,way>0 ? "↓" : "↑");
}
// Kadłub w kreski jak na linijce: pas to jeden klocek, co pięć pasów zmienia się kolor i stoi liczba, a na górze jest czerwona linia.
function drawShip() {
  const y = berth(yard.at[0]).y, a = X(edge()+.08), b = X(7.1), w = b-a, r = rung(), tip = b+bow();
  const red = y+8, deep = yard.line ? yard.line*r+16 : 26, hull = new Path2D();
  hull.moveTo(a,y-3); hull.lineTo(tip,y-3-(yard.line ? 7 : 0)); hull.quadraticCurveTo(b+bow()*.6,red+deep*.6,b-bow()*.4,red+deep);
  hull.lineTo(a+dir*5,red+deep); hull.closePath();
  ctx.fillStyle = gradient(y,deep+8,"#2c6483","#163f57"); ctx.fill(hull);
  ctx.save(); ctx.clip(hull);
  if (yard.line) {
    for (let n=yard.line; n>0; n--) {
      const top = red+(yard.line-n)*r;
      box(Math.min(a,tip)-2,top,Math.abs(w)+30,r,Math.ceil(n/5)%2 ? "#f3e6c3" : "#8cc0d6",null,0);
      box(Math.min(a,tip)-2,top+r-1.5,Math.abs(w)+30,1.5,"#2c5d78",null,0);
    }
    for (let n=5; n<yard.line; n+=5) {
      const x = a+dir*13, level = red+(yard.line-n)*r;
      box(x-9,level-7,18,14,"#fffbea",ink,3);
      label(n,x,level+.5,11);
    }
    box(Math.min(a,tip)-2,red-3,Math.abs(w)+30,4.5,"#ef2f22",null,0);
  } else {
    box(Math.min(a,tip)-2,red+8,Math.abs(w)+30,7,"#e45136",null,0);
    for (let k=0; k<6; k++) dot(a+(k+.6)*w/6,red+1,3,"#ffdf91");
  }
  ctx.restore();
  ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.stroke(hull);
  box(Math.min(a,b),y-3,Math.abs(w),5,"#e3bd83",ink,2);
  // Sterówka na dziobie, za ostatnim polem.
  const cab = b+bow()*.25;
  box(cab-7,y-26,14,23,"#fff9e6",ink,3); box(cab-4,y-22,8,7,"#74d3eb",ink,2); box(cab-9,y-30,18,5,"#de543a",ink,2);
}
// Barka w przekroju leży na wodzie środkiem pod masztem, dlatego kiwa się właśnie wokół niego.
function drawRaft() {
  const wl = waterline(), px = X(yard.mast), up = freeboard(), [l,r] = HULL.map(end => X(end)-px), step = 1.1*U*dir;
  ctx.save(); ctx.translate(px,wl); ctx.rotate(heel());
  ctx.beginPath(); ctx.moveTo(l,-up); ctx.lineTo(r,-up); ctx.lineTo(r-dir*6,-up+9); ctx.quadraticCurveTo(dir*1.5*U,20,dir*.75*U,30);
  ctx.lineTo(-dir*.75*U,30); ctx.quadraticCurveTo(-dir*.95*U,18,l+dir*4,-up+9); ctx.closePath();
  ctx.fillStyle = gradient(-up,up+30,"#2f6a89","#153c53"); ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.stroke();
  box(Math.min(l,r),-up-5,Math.abs(r-l),11,"#e8c384",ink,2);
  // Kropki pod polem liczą, ile pól jest od masztu.
  for (const u of yard.at) {
    const n = Math.round((u-yard.mast)/1.1), many = Math.abs(n);
    for (let k=0; k<many; k++) dot(n*step+(k-(many-1)/2)*9,-up+.5,2.8,"#7a3d12");
  }
  box(-2.5,-up-78,5,76,"#8a5a26",ink,2);
  ctx.fillStyle = "#ef4b32";
  ctx.beginPath(); ctx.moveTo(2,-up-77); ctx.quadraticCurveTo(12,-up-79+3*Math.sin(time*4),22,-up-70); ctx.lineTo(2,-up-62); ctx.fill();
  dot(0,-up-79,3.5,"#ffd257");
  ctx.restore();
  // Tam, gdzie burta dotyka wody, woda się pieni.
  const low = dip(yard,yard.turn);
  if (low>.72) for (let k=0; k<5; k++) {
    const end = berth(HULL[+(yard.turn>0)]).x, way = Math.sign(yard.turn)*dir;
    dot(end-way*(4+k*7),wl-2-Math.abs(Math.sin(time*7+k*1.7))*6*low,2+low*1.6,"#e9fbffcc");
  }
}
// Wieszak na przeciwwagę, w układzie dźwigu: po dwa klocki w rzędzie.
function drawRack() {
  const wx = X(-MODEL.arm), rows = Math.max(3,Math.ceil(sum(yard.irons)/2)), tray = boom+14+rows*7, hung = sum(yard.irons.filter((_,k) => yard.hang[k]===1)) || yard.iron || 0;
  for (const side of [-21,21]) line(wx+side,boom+9,wx+side,tray,ink,3);
  box(wx-25,tray,50,7,"#556f7f",ink,3);
  for (let k=0; k<hung; k++) {
    const y = tray-7*(1+(k>>1)), left = wx-19+k%2*19;
    box(left,y,18.5,6.5,STEEL,"#122434",2);
    line(left+3,y+2.2,left+15,y+2.2,SHINE,1.4);
  }
  box(wx-20,boom-9,40,18,"#fff9e6",ink,6);
  label("⚖"+hung,wx,boom+.5,12.5,hung ? ink : "#6b808c");
}
// Podpowiedź „popatrz, jak szeroko stoją nogi”: miarka rośnie od wieży do stóp. Nóg się tu nie rusza, więc one same nie świecą.
function drawSpan(left, right) {
  const y = ground-61, mid = (left+right)/2, reach = (right-left)/2*ease(clamp(time*1.2%1.7,0,1));
  for (const x of [left,right]) line(x,y-9,x,ground-45,ink,3);
  for (const [color,width,head] of [[ink,8,11],["#ffe14d",4,8]]) {
    line(mid-reach+head,y,mid+reach-head,y,color,width);
    for (const way of [-1,1]) {
      const tip = mid+way*reach;
      ctx.beginPath(); ctx.moveTo(tip,y); ctx.lineTo(tip-way*head,y-head*.8); ctx.lineTo(tip-way*head,y+head*.8); ctx.closePath();
      ctx.fillStyle = color; ctx.fill();
    }
  }
}
// Zaczepy trzymają stopy, dopóki nie ruszy kurs. Potem dźwig stoi już tylko na własnej równowadze.
function drawClamps(feet) {
  for (const fx of feet) {
    const lift = yard.open ? 1 : 0;
    box(fx-19,ground-13+lift*8,38,yard.open ? 5 : 13,yard.open ? "#9db0b8" : "#d9382b",ink,3);
    if (!lift) { dot(fx-13,ground-6,2.2,"#ffe39b"); dot(fx+13,ground-6,2.2,"#ffe39b"); }
  }
}
// Plakietka po nieudanym kursie: z taką przeciwwagą dźwig poleciał w tę stronę.
function drawTags() {
  yard.fell.forEach((iron,front) => {
    if (iron===null) return;
    const rows = Math.max(3,Math.ceil(sum(yard.irons)/2)), cx = front ? X(6.15) : X(-MODEL.arm), y = front ? boom-27 : boom+44+rows*7;
    box(cx-22,y-12,44,24,"#fff4f0","#d9382b",7);
    label(iron,cx-8,y+1,15,ink);
    label("↓",cx+11,y+2*Math.sin(time*4),18,"#d9382b");
  });
}
