"use strict";
// Miejsce akcji: chata zbójców o siedmiu porach, zbójcy (szopy, które boją się hałasu) i ich ucieczki.
// Tło maluje się raz na rozdział i układ ekranu. Ruszają się tylko okno, drzwi, zbójcy i zwierzęta.

/* ---------- układ ekranu ---------- */
// k: skala wieży albo orszaku, kg: skala czekających na trawie, base: stopy najniższego zwierzęcia albo tego, kto idzie pierwszy,
// step: odstęp w orszaku, homes: miejsca na trawie, lamp i wall: promień i środek kręgu światła na chacie.
function plan(w,h,{march=false,count=5,size=count}={}) {
  const wide = w>h, L = {w,h,wide,march};
  if (wide) {
    const floor = h-(march ? 14 : 22), big = clamp(w/840,1,1.7);
    L.k = march ? .95*big : clamp(Math.min((floor-22)/310,w/760),.9,2);
    L.kg = march ? L.k : .78*L.k;
    L.base = march ? [w*.7,h*.62] : [w*.47,floor];
    L.hut = {k:clamp(w/800,.9,1.7),y:h*(march ? .545 : .755)};
    L.hut.x = w-200*L.hut.k;
    L.horizon = L.hut.y-24;
    if (march) {
      L.pitch = (w-72)/count;
      L.step = Math.min(126*L.k,(L.base[0]-66-50*L.k)/Math.max(1,size-1));
      L.homes = Array.from({length:count},(_,i) => [72+L.pitch*(i+.44),floor]);
    } else {
      // Dwa miejsca przed wieżą, reszta za nią.
      const left = Math.floor(count/2.4), right = count-left, first = L.base[0]+90*L.k+58*L.kg;
      L.pitch = Math.min(126*L.kg,right>1 ? (w-8-82*L.kg-first)/(right-1) : 999);
      L.homes = [...Array.from({length:left},(_,i) => [L.base[0]-30-(left-i)*126*L.kg,floor]),...Array.from({length:right},(_,i) => [first+L.pitch*i,floor])];
    }
  } else {
    L.k = clamp(Math.min((h*.675-135)/310,w/300),.95,2.2);
    L.kg = Math.min(.92*L.k,(w-14)/382);
    L.base = [64*L.k+6,h*.675];
    const hut = L.base[0]+84*L.k, back = count>3 ? Math.ceil(count/2) : 0;
    L.hut = {x:hut,y:L.base[1]-38,k:(w-hut)/184};
    L.pitch = clamp((w-10)/L.kg/Math.max(2,back || count),122,150)*L.kg;
    const row = (n,y) => Array.from({length:n},(_,i) => [w/2-14*L.kg+(i-(n-1)/2)*L.pitch,y]);
    L.homes = back ? [...row(back,h-14-102*L.kg),...row(count-back,h-14)] : row(count,h-52);
    if (march) {
      L.hut.y = h*.655-120;
      L.k = Math.min(1,w/360)*[1,1,.95,.84,.72][size-1];
      L.base = [w-8-80*L.k,h*.655];
      L.step = Math.min(112*L.k,(w-16-132*L.k)/Math.max(1,size-1));
    }
    L.horizon = L.hut.y-20;
  }
  const {x,y,k} = L.hut;
  L.win = {x:x+WINDOW[0]*k,y:y+WINDOW[1]*k,w:WINDOW[2]*k,h:WINDOW[3]*k};
  L.door = [x+(DOOR[0]+DOOR[2]/2)*k,y];
  L.lamp = Math.min(94*k,wide ? 999 : (w-x)/2+12);
  L.wall = [Math.min(w-L.lamp-4,x+92*k),y-118*k];
  return L;
}
// Okno i drzwi w jednostkach chaty; jej lewy dolny róg to (0,0).
const WINDOW = [20,-168,80,66], DOOR = [118,-114,58,114];

/* ---------- pory i miejsca ---------- */
const THEMES = [
  {sky:["#4d5fa3","#8d83bd","#e79f93","#ffd194"],sun:[.17,1,40,"#ffd98a"],hills:["#8c7fa6","#8ea077"],trees:"#5f7f78",grass:"#84a65b",road:1,sign:1,light:["#ffcf80",.62]},
  {sky:["#2f4080","#6272b4","#c79bb0","#f3c49a"],moon:[.2,.42,21],stars:9,hills:["#5d7f8a","#58866a"],trees:"#3f6a78",grass:"#6fa05c",light:["#ffd9a0",.55]},
  {sky:["#141d4d","#2b3b80","#4e62ab","#8d97c8"],moon:[.24,.4,24,1],stars:34,hills:["#3f5a7c","#41695f"],trees:"#2b5162",grass:"#558457",light:["#cfd6ff",.4]},
  {sky:["#2c4260","#587489","#a3b8bb","#dfe3d2"],moon:[.26,.44,27],halo:1,stars:4,hills:["#86a0a8","#73938b"],trees:"#5b8086",grass:"#648f6a",mist:1,flies:9,light:["#f2f6d8",.42]},
  {sky:["#3a4a8c","#8089c6","#e3b2ba","#ffdcab"],moon:[.12,.4,18],stars:7,hills:["#6f7fa8","#6f9474"],trees:"#456f78",grass:"#79a55e",road:2,sign:2,lamps:1,light:["#ffd9a0",.5]},
  {sky:["#1b1f57","#42448f","#7f6bb0","#cf9ab8"],moon:[.34,.62,92],stars:16,hills:["#434f80","#3f6a63"],trees:"#2c4f63",grass:"#527f59",flies:5,light:["#ffe9b8",.45]},
  {room:1,light:["#ffcf80",.7]}
];

function sky(g,{w,h,horizon},tones) {
  const light = g.createLinearGradient(0,0,0,horizon);
  tones.forEach((c,i) => light.addColorStop(i/(tones.length-1),c));
  g.fillStyle = light;
  g.fillRect(0,0,w,h);
  g.globalAlpha = .5;
  g.fillStyle = pattern(g,FIBRES(),.4);
  g.fillRect(0,0,w,h);
  g.globalAlpha = 1;
}
function star(g,x,y,r,color) {
  const pts = Array.from({length:10},(_,i) => [x+(i%2 ? r*.48 : r)*Math.sin(TAU*i/10),y-(i%2 ? r*.48 : r)*Math.cos(TAU*i/10)]);
  felt(g,outline(pts),color,{lift:.6,edge:.4,fuzz:0});
}
// Pasmo wzgórz od lewego do prawego brzegu, aż do dołu.
const ridge = ({w,h},...tops) => blob([[-60,tops[0]],...tops.map((y,i) => [-30+(w+60)*i/(tops.length-1),y]),[w+60,tops.at(-1)],[w+60,h+60],[-60,h+60]]);
function fir(g,x,y,size,color) {
  put(g,stamp("fir"+color,[-46,-128,46,10],g => {
    wood(g,box(-6,-18,12,26,2),"#8a5a3a",{lift:1});
    for (let i=0;i<4;i++) {
      const w = 38-i*8, base = -12-i*26, top = base-40;
      const hem = Array.from({length:9},(_,k) => [w*(1-k/4),base+(k%2 ? 4.5 : -1.5)-Math.abs(k-4)*.9]);
      felt(g,outline([[0,top],[w*.42,base-15],...hem,[-w*.42,base-15]]),mix(color,"#bfe0c4",.05+i*.07),{lift:2.4,turn:i,fuzz:1.2});
    }
  }),x,y,{sx:size});
}
function moon(g,x,y,r,crescent,halo) {
  glow(g,x,y,r*(halo ? 6 : 3.8),"#fff0c0",halo ? .7 : .5);
  if (crescent) {
    const pts = [];
    for (let i=0;i<=24;i++) { const a = -Math.PI*.42+i/24*Math.PI*1.34; pts.push([x+r*Math.cos(a),y+r*Math.sin(a)]); }
    for (let i=24;i>=0;i--) { const a = -Math.PI*.42+i/24*Math.PI*1.34, [u,v] = [x+r*Math.cos(a),y+r*Math.sin(a)], k = Math.sin(Math.PI*i/24); pts.push([lerp(u,x+r*.5,k*.62),lerp(v,y-r*.42,k*.62)]); }
    return felt(g,outline(pts),"#ffedb4",{lift:0,fuzz:1});
  }
  felt(g,oval(x,y,r),"#ffedb4",{lift:0,fuzz:1.2});
  g.fillStyle = "rgba(212,170,96,.32)";
  for (const [u,v,s] of [[-.34,-.25,.2],[.33,.25,.15],[.17,-.42,.1],[-.25,.42,.11],[.5,-.08,.08],[-.02,.06,.07]]) g.fill(oval(x+u*r,y+v*r,s*r).path);
}
function tufts(g,{w,h},from,n,seed=9) {
  const r = dice(seed);
  for (let i=0;i<n;i++) {
    const x = w*r(), y = from+(h-from)*r();
    g.strokeStyle = r()<.5 ? "rgba(48,92,52,.55)" : "rgba(196,224,140,.6)";
    g.lineWidth = 1.2;
    for (const d of [-1,0,1]) { g.beginPath(); g.moveTo(x+d*2,y); g.quadraticCurveTo(x+d*3,y-4,x+d*4.6,y-7-r()*4); g.stroke(); }
  }
}
const heart = (x,y,r) => outline(Array.from({length:28},(_,i) => { const a = TAU*i/28; return [x+r*Math.sin(a)**3,y-r*(.81*Math.cos(a)-.31*Math.cos(2*a)-.125*Math.cos(3*a)-.06*Math.cos(4*a))]; }));
// Chata: bale, dach w ścieg, komin, okiennice w serduszka i drzwi.
function cabin(g) {
  wood(g,box(138,-296,24,60,2),"#8f5d48",{lift:2});
  wood(g,box(0,-198,190,198,3),"#a8693f",{lift:3});
  g.strokeStyle = "rgba(66,28,12,.45)";
  g.lineWidth = 1.6;
  for (let y=-182;y<-2;y+=16) { g.beginPath(); g.moveTo(0,y); g.lineTo(190,y); g.stroke(); }
  felt(g,outline([[-20,-188],[38,-272],[206,-272],[226,-188]]),"#a5443c",{lift:3.4,stitch:"#ffd9a8"});
  const [x,y,w,h] = WINDOW;
  for (const u of [x-23,x+w+3]) { wood(g,box(u,y-3,19,h+8,2),"#4f8f86",{lift:1.6}); felt(g,heart(u+9.5,y+32,6),"#ffd98a",{lift:.6,fuzz:0}); }
  wood(g,box(DOOR[0]-5,DOOR[1]-6,DOOR[2]+10,-DOOR[1]+6,3),"#e4c792",{lift:1.6});
  leaf(g);
}
function leaf(g) {
  const [x,y,w,h] = DOOR;
  wood(g,box(x,y,w,h,3),"#7a4630",{lift:1.4,turn:Math.PI/2});
  for (const v of [y+16,y+h-26]) wood(g,box(x+3,v,w-6,8,2),"#97603f",{lift:.8});
  felt(g,heart(x+w/2,y+48,9),"#d8583f",{lift:.8,fuzz:.4});
  glaze(g,oval(x+9,y+h*.55,3.2),"#ffc145",{lift:1});
}
// Drogowskaz: strzałka i wieże Bremy, bo napisu dziecko nie przeczyta.
function signpost(g,x,y,size) {
  put(g,stamp("sign",[-40,-104,56,8],g => {
    wood(g,box(-4,-88,8,92,2),"#8a5a3a",{lift:1.4,turn:Math.PI/2});
    wood(g,outline([[-30,-92],[34,-92],[50,-74],[34,-56],[-30,-56]]),"#d9a868",{lift:2});
    g.fillStyle = "#6b3a22";
    for (const [u,top] of [[-20,-80],[-8,-86],[4,-80]]) { g.fillRect(u,top,8,-62-top); g.beginPath(); g.moveTo(u-1,top); g.lineTo(u+4,top-5); g.lineTo(u+9,top); g.fill(); }
    g.fillRect(-20,-70,32,8);
    g.strokeStyle = "#6b3a22";
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(20,-74); g.lineTo(38,-74); g.moveTo(31,-81); g.lineTo(38,-74); g.lineTo(31,-67); g.stroke();
  }),x,y,{sx:size});
}
// Światło z lewej góry i ciemniejsze rogi: na końcu, na całym tle.
function light(g,{w,h},warm,strength) {
  g.save();
  const sun = g.createRadialGradient(w*.14,-h*.12,0,w*.14,-h*.12,Math.hypot(w,h)*.9);
  sun.addColorStop(0,see(warm,strength));
  sun.addColorStop(1,see(warm,0));
  g.globalCompositeOperation = "soft-light";
  g.fillStyle = sun;
  g.fillRect(0,0,w,h);
  const far = Math.hypot(w,h), dark = g.createRadialGradient(w*.5,h*.5,far*.3,w*.5,h*.5,far*.62);
  dark.addColorStop(0,"rgba(96,60,110,0)");
  dark.addColorStop(1,"rgba(96,60,110,.4)");
  g.globalCompositeOperation = "multiply";
  g.fillStyle = dark;
  g.fillRect(0,0,w,h);
  g.restore();
}

/* ---------- tło ---------- */
// g ma już jednostkę 1 px ekranu; RES mówi, ile punktów płótna na nią przypada.
// Tło powstaje po kawałku (yield), żeby malowanie nie zatrzymywało ekranu na dłużej.
function* backdrop(g,L,chapter) {
  const T = THEMES[chapter], {w,h,hut,horizon,base,wide} = L;
  if (T.room) yield* den(g,L); else {
    sky(g,L,T.sky);
    yield;
    const r = dice(5+chapter);
    for (let i=0;i<(T.stars || 0);i++) star(g,w*r(),horizon*.72*r()+(wide ? 0 : 40),1.4+2.2*r(),"#fff3c4");
    if (T.sun) { const [x,,s,c] = T.sun; glow(g,w*x,horizon-22,s*3.6,"#ffe2a0",.8); felt(g,oval(w*x,horizon-22,s),c,{lift:0,fuzz:1.4}); }
    if (T.moon) { const [x,y,s,crescent] = T.moon; moon(g,w*x+(wide ? 34 : 0),wide ? Math.max(s+6,horizon*(y+.06)) : horizon*(y+(s>50 ? .02 : 0)),s,crescent,T.halo); }
    yield;
    const lift = wide ? .6 : 1;
    felt(g,ridge(L,horizon-26*lift,horizon-44*lift,horizon-28*lift,horizon-40*lift,horizon-24*lift,horizon-34*lift),T.hills[0],{lift:3,fuzz:1.6});
    yield;
    for (const [x,z] of [[.03,.62],[.16,.5],[.29,.42],[.46,.56],[.6,.4],[.93,.5]]) fir(g,w*x,horizon-8*lift,z*(wide ? .8 : 1),T.trees);
    felt(g,ridge(L,horizon,horizon-10,horizon-2,horizon-12,horizon-4,horizon-8),T.hills[1],{lift:3,fuzz:1.8});
    yield;
    fir(g,hut.x-26*hut.k,hut.y-2,.98*hut.k,mix(T.trees,"#1f4a4a",.3));
    if (wide) fir(g,hut.x-92*hut.k,hut.y-8,.74*hut.k,T.trees);
    felt(g,ridge(L,hut.y-8,hut.y-14,hut.y-6,hut.y-10,hut.y-4,hut.y-8),T.grass,{lift:3,fuzz:2.4});
    yield;
    if (T.road) road(g,L,T);
    tufts(g,L,hut.y+8,wide ? 70 : 84,9+chapter);
    if (T.sign) signpost(g,...T.road===2 ? (wide ? [118,base[1]-34] : [40,base[1]-46]) : wide ? [hut.x-60,hut.y+26] : [w-50,hut.y+94],wide ? .8 : .74);
    yield;
    house(g,L);
    yield;
  }
  if (!L.march) stone(g,L,T.room);
  light(g,L,...T.light);
  if (!T.room) windowLight(g,L);
}
// Ciepłe światło z okna: poświata na ścianie i jasna plama na trawie.
function windowLight(g,{win,hut,w}) {
  g.save();
  g.globalCompositeOperation = "soft-light";
  glow(g,win.x+win.w/2,win.y+win.h/2,win.w*1.7,"#ffd070",.95);
  const x = win.x-win.w*.2, y = hut.y+4, beam = g.createLinearGradient(0,y,0,y+win.h*1.5);
  beam.addColorStop(0,"rgba(255,216,120,.95)");
  beam.addColorStop(1,"rgba(255,216,120,0)");
  g.fillStyle = beam;
  g.filter = "blur(6px)";
  g.beginPath();
  g.moveTo(x+win.w*.1,y);
  g.lineTo(x+win.w*1.1,y);
  g.lineTo(x+win.w*.9,y+win.h*1.5);
  g.lineTo(x-win.w*.9,y+win.h*1.5);
  g.fill();
  g.restore();
}
function house(g,{hut}) {
  const sharp = RES;
  RES *= hut.k;
  g.save();
  g.translate(hut.x,hut.y);
  g.scale(hut.k,hut.k);
  ground(g,95,2,120,12,.4);
  cabin(g);
  g.restore();
  RES = sharp;
}
function road(g,L,{road}) {
  const {w,h,door,base} = L, sand = "#d8b98a";
  if (road===2) {
    // Droga orszaku: szeroki pas aż pod drzwi.
    const y = base[1];
    felt(g,blob([[-30,y-20],[w*.3,y-26],[w*.6,y-22],[w+30,y-26],[w+30,y+20],[w*.6,y+18],[w*.3,y+16],[-30,y+20]]),sand,{lift:2,fuzz:2});
    return;
  }
  const [x,y] = door;
  felt(g,blob([[x-16,y-2],[x+16,y-2],[x+6,y+26],[x-60,y+52],[w*.3,h*.9],[w*.2,h+40],[-50,h+40],[-50,h*.93],[w*.16,h*.84],[x-110,y+40],[x-30,y+18]]),sand,{lift:1.6,fuzz:2.2});
}
// Płaski kamień, na którym rośnie wieża. W izbie zastępuje go skrzynka.
function stone(g,{base:[x,y],k},room) {
  ground(g,x+8*k,y+13*k,100*k,16*k,.45);
  if (room) {
    wood(g,box(x-58*k,y-2*k,124*k,18*k,3),"#b57a48",{lift:2.4});
    wood(g,box(x-62*k,y-8*k,132*k,9*k,3),"#dba56a",{lift:1.6});
    return;
  }
  felt(g,blob([[x-62*k,y+3*k],[x-52*k,y-5*k],[x-10*k,y-8*k],[x+40*k,y-7*k],[x+66*k,y-2*k],[x+70*k,y+8*k],[x+54*k,y+17*k],[x+4*k,y+19*k],[x-46*k,y+17*k],[x-62*k,y+10*k]]),"#83869c",{lift:2.6,fuzz:.6});
  felt(g,blob([[x-58*k,y+1*k],[x-46*k,y-5*k],[x-6*k,y-7.4*k],[x+42*k,y-6*k],[x+62*k,y],[x+44*k,y+6*k],[x,y+7*k],[x-42*k,y+6*k]]),"#b4b7c8",{lift:0,edge:.7,fuzz:.6});
  for (const [u,v] of [[-50,12],[-36,16],[52,14]]) felt(g,oval(x+u*k,y+v*k,9*k,4*k),"#7f9f58",{lift:.6,fuzz:1.6});
}
// Izba po uczcie: tapeta, deski, stół z kolacją i te same drzwi, tylko od środka.
function* den(g,L) {
  const {w,h,hut,base,wide} = L, line = hut.y;
  felt(g,box(-4,-4,w+8,line+8,0),"#6f93a8",{lift:0,edge:0,fuzz:0});
  g.save();
  g.globalAlpha = .55;
  g.fillStyle = "#7fa3b6";
  for (let x=4;x<w;x+=34) { g.fillRect(x,0,13,line); g.fillRect(x+17,0,2,line); }
  g.restore();
  for (let y=line,d=15,i=0;y<h;y+=d,d*=1.3,i++) wood(g,box(-4,y,w+8,d+2,1),mix("#bd8552",i%2 ? "#e0a873" : "#8c5a34",.16),{lift:.8});
  wood(g,box(-4,line-9,w+8,13,2),"#f1e0be",{lift:1.6});
  yield;
  // Dywanik pod wieżą i półka z garnkami
  const [x,y] = base;
  ["#c9503f","#f0d9a8","#4f8f86","#f0d9a8"].forEach((c,i) => felt(g,oval(x+6,y+4,(118-i*22)*L.k*(wide ? 1 : .82),(20-i*4)*L.k),c,{lift:i ? 0 : 1.6,fuzz:i ? .6 : 2.6,edge:.5}));
  const sx = wide ? 86 : 16, sy = wide ? line-132 : line-196;
  wood(g,box(sx,sy,wide ? 178 : 128,8,3),"#7d4f2e",{lift:2.4});
  [["#5fa9b8",20],["#f6d36b",52],["#d8583f",84],["#7fae5c",112],["#b48ac0",146]].slice(0,wide ? 5 : 4).forEach(([c,u]) => glaze(g,blob([[sx+u-12,sy-24],[sx+u,sy-28],[sx+u+12,sy-24],[sx+u+10,sy-2],[sx+u-10,sy-2]]),c,{lift:1.6}));
  supper(g,wide ? 92 : 6,line+(wide ? 6 : 10),wide ? 1 : .82);
  yield;
  const sharp = RES;
  RES *= hut.k;
  g.save();
  g.translate(hut.x,hut.y);
  g.scale(hut.k,hut.k);
  const [u,v,ww,hh] = WINDOW;
  for (const s of [-1,1]) { const c = u+ww/2, at = d => c+s*(ww/2+d); felt(g,blob([[at(20),v-16],[at(-10),v-16],[at(-3),v+hh*.4],[at(6),v+hh*.7],[at(2),v+hh+8],[at(21),v+hh+8],[at(24),v+hh*.4]]),"#c9503f",{lift:2.4,stitch:"#fff0d0"}); }
  wood(g,box(u-26,v-22,ww+52,7,3),"#a66f42",{lift:2});
  wood(g,box(DOOR[0]-5,DOOR[1]-6,DOOR[2]+10,-DOOR[1]+6,3),"#e4c792",{lift:1.6});
  leaf(g);
  g.restore();
  RES = sharp;
}
function supper(g,x,y,size) {
  g.save();
  g.translate(x,y);
  g.scale(size,size);
  for (const u of [14,170]) wood(g,box(u,-54,10,58,2),"#8a5230",{lift:1.6,turn:Math.PI/2});
  wood(g,box(-2,-64,200,14,3),"#b57a48",{lift:3});
  felt(g,blob([[18,-64],[18,-80],[32,-88],[58,-88],[70,-79],[68,-64]]),sphere(38,-82,34,"#ffd9a0","#cf8a44","#8f5526")(g),{lift:2,fuzz:0});
  for (const u of [32,45,58]) yarn(g,[[u-4,-86],[u+3,-77]],"#fbe3b8",2.2,{lift:0});
  felt(g,outline([[84,-63],[84,-83],[124,-76],[124,-63]]),"#ffd050",{lift:2,fuzz:0});
  for (const [u,v,r] of [[94,-72,3.6],[106,-68,2.8],[114,-72,2.3]]) felt(g,oval(u,v,r),"#e0a52c",{lift:0,fuzz:0,edge:.4});
  for (const [u,v,c] of [[140,-71,"#d8443a"],[156,-70,"#8fbf4a"]]) { glaze(g,oval(u,v,8.4,7.8),sphere(u,v,9,"#ffd0b0",c,dim(c,.4))(g),{lift:1.6}); yarn(g,[[u,v-7],[u+2,v-12]],"#6b4030",1.6,{lift:.3}); }
  glaze(g,box(176,-92,9,28,3),"#fdf3dc",{lift:1.4});
  glow(g,180,-98,40,"#ffd98a",.7);
  felt(g,blob([[180.5,-108],[185,-98],[180.5,-92],[176,-98]]),"#ffb52e",{lift:0,fuzz:0});
  g.restore();
}

/* ---------- zbójcy ---------- */
function hat(g,x=0,y=0,turn=0) {
  put(g,stamp("coonHat",[-26,-22,26,8],g => {
    felt(g,blob([[-19,2],[-14,-8],[0,-12],[14,-8],[19,2],[0,-3]]),"#c9443c",{lift:1.2,fuzz:.6});
    g.fillStyle = "#fff3dc";
    for (const [u,v] of [[-10,-4],[0,-7.6],[10,-4]]) g.fill(oval(u,v,1.7).path);
  }),x,y,{turn});
}
function raccoon(g,x,y,size,{walk=0,arms=0,mood="open",look=0,mouth=0,face=1,bare=false}={}) {
  g.save();
  g.translate(x,y);
  g.scale(size*face,size);
  put(g,stamp("coonTail",[-40,-36,-4,-4],g => { for (let i=0;i<4;i++) plush(g,oval(-15-i*4.4,-15-i*4,6.6-i*.7,5.4,.7),i%2 ? "#3c3846" : "#8d8a96",{lift:.8,hair:1.6}); }));
  legs(g,"Coon",[[-6,-12],[6,-12]],13,4.6,"#6f6c79","#3c3846",walk);
  put(g,stamp("coonBody",[-24,-46,24,0],g => { const shape = blob([[-13,-38],[13,-38],[16,-20],[12,-7],[-12,-7],[-16,-20]]); knit(g,shape,"#f7efe0",{lift:1.6}); g.save(); g.clip(shape.path); for (const v of [-35,-26,-17]) knit(g,box(-20,v,40,4.6,1),"#4a5f9c",{lift:0,edge:0}); g.restore(); }));
  put(g,stamp("coonHead",[-28,-72,28,-28],g => {
    for (const s of [-1,1]) { plush(g,oval(s*15,-61,6.6,7),"#8d8a96",{lift:1,hair:1.6}); felt(g,oval(s*15,-60,3.4,3.8),"#3c3846",{lift:0,edge:0}); }
    plush(g,oval(0,-48,20,16.4),"#9a96a4",{hair:2.2,lift:1.6});
    for (const s of [-1,1]) felt(g,blob([[s*2,-50],[s*8,-56],[s*18,-49],[s*14,-42],[s*5,-44]]),"#34303f",{lift:0,edge:0,fuzz:1.4});
    plush(g,oval(0,-41,9,7),"#f3eee6",{lift:.6,hair:1.4});
    glaze(g,oval(0,-44,3.2,2.4),"#2b1712",{lift:.4,edge:.3});
  }));
  if (!bare) hat(g,0,-58);
  for (const s of [-1,1]) {
    const k = Math.abs(arms), u = s*22+s*4*k, v = lerp(-22,-54+4*Math.sin(walk*TAU+s),k);
    put(g,stamp("coonArm",[-9,-9,25,9],g => { plush(g,pill(0,0,14,0,4),"#8d8a96",{lift:1,hair:1.6}); plush(g,oval(15.5,0,4.8),"#3c3846",{lift:.6,hair:1.4}); }),s*12,-32,{turn:Math.atan2(v+32,u-s*12),sx:Math.hypot(u-s*12,v+32)/14,sy:1});
  }
  eyes(g,[[-8,-49],[8,-49]],4.4,mood,look);
  if (mouth) gape(g,0,-36.6,3.4,2+2*mouth);
  g.restore();
}
// Okno. calm: jedzą i gadają, wave: śmieją się z fałszu, fright: wielki strach, empty: już ich nie ma.
function pane(g,{hut},room,mode,clock,t=0,far) {
  const [x,y,w,h] = WINDOW, mid = x+w/2;
  g.save();
  g.translate(hut.x,hut.y);
  g.scale(hut.k,hut.k);
  g.save();
  g.beginPath();
  g.rect(x,y,w,h);
  g.clip();
  put(g,stamp("view"+!!room,[x,y,x+w,y+h],g => {
    if (room) {
      const night = g.createLinearGradient(0,y,0,y+h);
      night.addColorStop(0,"#1f2a66"); night.addColorStop(1,"#6a78b8");
      g.fillStyle = night;
      g.fillRect(x,y,w,h);
      for (const [u,v,r] of [[12,12,3],[34,8,2],[58,16,2.6],[70,7,1.8],[24,26,1.8]]) star(g,x+u,y+v,r,"#fff3c4");
      felt(g,blob([[x-10,y+46],[x+18,y+38],[x+44,y+44],[x+70,y+37],[x+w+10,y+42],[x+w+10,y+h+10],[x-10,y+h+10]]),"#3f6a63",{lift:1});
    } else {
      g.fillStyle = "#ffd98a";
      g.fillRect(x,y,w,h);
      glow(g,mid,y+26,56,"#fff6d0",.95);
    }
  }));
  far?.(g,x,y,w,h);
  if (mode!=="empty") {
    const scared = mode==="fright", hop = scared ? 4*Math.abs(Math.sin(clock*22)) : 0, chew = Math.abs(Math.sin(clock*5)), laugh = Math.abs(Math.sin(clock*11));
    const duck = scared && room ? 60*span(t,.35,.6) : 0, low = y+h+(room ? 34 : 27);
    raccoon(g,mid-21,low-hop+duck,.98,{mood:scared ? "wide" : mode==="wave" ? "happy" : "open",mouth:scared ? 1 : mode==="wave" ? laugh : room ? 0 : chew*.6,arms:scared ? 1 : 0});
    raccoon(g,mid+22,low+3-hop*.7+duck,.94,{mood:scared ? "wide" : mode==="wave" ? "happy" : "open",mouth:scared ? 1 : mode==="wave" ? 1-laugh : room ? 0 : (1-chew)*.6,arms:scared ? 1 : mode==="wave" ? .5+.5*Math.sin(clock*9) : 0,face:-1});
  }
  g.restore();
  put(g,stamp("bars",[x-12,y-12,x+w+12,y+h+14],g => {
    const bar = (...at) => wood(g,box(...at,2),"#f0dcb4",{lift:1.6});
    bar(x-5,y-6,w+10,8); bar(x-5,y-2,7,h+4); bar(x+w-2,y-2,7,h+4); bar(mid-2.3,y,4.6,h); bar(x,y+h*.4,w,4);
    wood(g,box(x-9,y+h-1,w+18,9,3),"#e4c792",{lift:2.4});
  }));
  g.restore();
}
// Uchylone drzwi: jasna izba w środku, a skrzydło kręci się na zawiasie z prawej.
function doorway(g,{hut},open) {
  if (open<=0) return;
  const [x,y,w,h] = DOOR;
  g.save();
  g.translate(hut.x,hut.y);
  g.scale(hut.k,hut.k);
  g.fillStyle = "#5a3222";
  g.fillRect(x,y,w,h);
  glow(g,x+w/2,y+h*.45,w,"#ffd98a",.9);
  put(g,stamp("leaf",[0,0,w+8,h+4],g => { g.translate(-x,-y); leaf(g); }),x+w-w*Math.cos(open*1.35),y,{sx:Math.max(.12,Math.cos(open*1.35)),sy:1});
  g.restore();
}
const quaver = c => stamp("note"+c,[-12,-26,16,10],g => { wood(g,box(4,-22,2.6,24,1),c,{lift:1}); felt(g,oval(0,2,6.4,4.8,-.3),c,{lift:1.4,fuzz:.6}); felt(g,blob([[5,-22],[14,-15],[13,-8],[9,-13],[5,-15]]),c,{lift:.8,fuzz:.5}); });
const note = (g,x,y,c,turn,size=1,alpha=1) => put(g,quaver(c),x,y,{turn,sx:size,alpha});
// Pęknięta nuta: dwie połówki rozchodzą się i spadają.
function broken(g,x,y,t,size=1) {
  for (const side of [0,1]) {
    g.save();
    g.translate(x+(side ? 1 : -1)*(1.5+7*t)*size,y+(side ? 6 : 10)*t*t*size);
    g.rotate((side ? 1 : -1)*(.08+.5*t));
    g.beginPath();
    // Zygzak pęknięcia dzieli nutę na górę i dół.
    const cut = [[-14,-6],[-3,-10],[1,-5],[7,-12],[10,-7],[18,-11]].map(([u,v]) => [u*size,v*size]);
    cut.forEach(([u,v],i) => i ? g.lineTo(u,v) : g.moveTo(u,v));
    const edge = side ? -40*size : 30*size;
    g.lineTo(30*size,edge); g.lineTo(-30*size,edge);
    g.closePath();
    g.clip();
    put(g,quaver("#b8566a"),0,0,{sx:size});
    g.restore();
  }
}

/* ---------- ucieczki: co rozdział dalej i śmieszniej ---------- */
// t biegnie od 0 do 1. Zbójcy wypadają z drzwi i biegną w lewo za wieżą, coraz dalej w las.
const flee = (L,k,lane=0) => {
  const [x,y] = L.door, z = lerp(1.02,.62,k)*L.hut.k;
  return [lerp(x,-50,k),lerp(y+6,L.horizon+16,ease(clamp(k*1.6)))+lane,z];
};
const dash = (g,L,k,pose,lane) => {
  if (k<=0 || k>=1) return;
  const [x,y,z] = flee(L,k,lane), hop = 8*Math.abs(Math.sin(k*34+(lane || 0)));
  ground(g,x,y,18*z,5*z,.3);
  raccoon(g,x,y-hop*z,z,{walk:k*13,arms:1,mood:"wide",mouth:1,face:-1,...pose});
};
const ESCAPES = [
  (g,L,t) => { for (let i=0;i<2;i++) dash(g,L,clamp((t-.1-i*.13)/.74)); },
  // Ostatni gubi czapkę i musi po nią wrócić.
  (g,L,t) => {
    for (let i=0;i<2;i++) dash(g,L,clamp((t-.08-i*.1)/.62));
    const lost = .42, back = t>.56 && t<.68, k = t<.5 ? clamp((t-.24)/.26)*.56 : t<.56 ? .56 : t<.68 ? lerp(.56,lost,(t-.56)/.12) : lerp(lost,1,span(t,.7,1));
    const has = t>.68, [x,y,z] = flee(L,lost);
    if (t>.43 && !has) { g.save(); g.translate(x,y-6*z); g.scale(z,z); hat(g,0,0,.2+.4*Math.sin(clamp((t-.43)/.1)*9)); g.restore(); }
    dash(g,L,k,{bare:t>.43 && !has,face:back ? 1 : -1,arms:back ? 0 : 1});
  },
  // Trzej pod jedną kołdrą. Widać tylko oczy i sześć łap.
  (g,L,t) => {
    const k = clamp((t-.08)/.84);
    if (k<=0 || k>=1) return;
    const [x,y,z] = flee(L,k), hop = 5*Math.abs(Math.sin(k*30));
    ground(g,x,y,46*z,7*z,.32);
    g.save();
    g.translate(x,y-hop*z);
    g.scale(-z,z);
    legs(g,"Coon",[[-34,-12],[-24,-12],[-5,-12],[5,-12],[24,-12],[34,-12]],13,4.6,"#6f6c79","#3c3846",k*13);
    put(g,stamp("quilt",[-58,-74,58,2],g => {
      const shape = blob([[-50,-10],[-48,-44],[-32,-60],[-16,-50],[0,-64],[16,-52],[32,-66],[48,-50],[52,-10],[36,-14],[18,-8],[0,-13],[-18,-8],[-34,-14]]);
      felt(g,shape,"#5fa9b8",{lift:2.4,stitch:"#fff0d0"});
      g.save(); g.clip(shape.path);
      for (let i=0;i<6;i++) for (let j=0;j<4;j++) if ((i+j)%2) felt(g,box(-54+i*19,-68+j*17,17,15,2),["#f6d36b","#e07a68","#8fbf7a"][(i+2*j)%3],{lift:0,stitch:"#fff6e0",seam:1.8,fuzz:.4});
      g.restore();
    }));
    eyes(g,[[28,-44],[42,-43]],4.6,"wide");
    g.restore();
  },
  // Taczka: jeden pcha, drugi siedzi w garnku na głowie.
  (g,L,t) => {
    const k = clamp((t-.08)/.86);
    if (k<=0 || k>=1) return;
    const [x,y,z] = flee(L,k), jolt = 3*Math.abs(Math.sin(k*46));
    ground(g,x-10*z,y,50*z,7*z,.32);
    raccoon(g,x+32*z,y-3*z*Math.abs(Math.sin(k*34)),z,{walk:k*13,mood:"wide",mouth:1,face:-1});
    raccoon(g,x-20*z,y-(18+jolt)*z,z*.96,{arms:1,mood:"wide",mouth:1,face:-1,bare:true,walk:k*5});
    g.save();
    g.translate(x-20*z,y);
    g.scale(z,z);
    put(g,stamp("pot",[-26,-30,30,8],g => { glaze(g,blob([[-17,2],[-17,-14],[-10,-20],[10,-20],[17,-14],[17,2]]),"#8fa3b8",{lift:1.6}); glaze(g,box(16,-8,16,5,2),"#6d8096",{lift:1}); }),0,-74-jolt,{turn:.1*Math.sin(k*40)});
    put(g,stamp("barrow",[-44,-40,66,8],g => { wood(g,outline([[-34,-34],[30,-34],[20,-12],[-22,-12]]),"#c9704a",{lift:2.4}); wood(g,box(18,-28,42,5,2),"#a66f42",{lift:1.2}); wood(g,box(14,-16,5,16,2),"#a66f42",{lift:1}); }),0,-jolt);
    put(g,stamp("wheel",[-14,-14,14,14],g => { wood(g,oval(0,0,11),"#7a4630",{lift:1.6}); wood(g,oval(0,0,7),"#d9a868",{lift:0}); g.fillStyle = "#7a4630"; g.fillRect(-9,-1.4,18,2.8); g.fillRect(-1.4,-9,2.8,18); }),-30,-11,{turn:-k*60});
    g.restore();
  },
  // Beczka toczy się sama, a zbójca musi po niej biec.
  (g,L,t) => {
    const k = clamp((t-.06)/.8);
    dash(g,L,clamp((t-.2)/.78));
    if (k<=0 || k>=1) return;
    const [x,y,z] = flee(L,k), bob = 2*Math.sin(k*50);
    ground(g,x,y,34*z,7*z,.34);
    raccoon(g,x+4*Math.sin(k*26)*z,y-(42+bob)*z,z,{walk:k*22,arms:1,mood:"wide",mouth:1,face:1});
    g.save();
    g.translate(x,y-22*z);
    g.scale(z,z);
    put(g,stamp("barrel",[-28,-28,28,28],g => { wood(g,oval(0,0,23),"#a8693f",{lift:2}); g.strokeStyle = "rgba(66,28,12,.5)"; g.lineWidth = 1.4; for (const v of [-13,-5,5,13]) { g.beginPath(); g.moveTo(-20,v); g.lineTo(20,v); g.stroke(); } g.strokeStyle = "#8d9aa8"; g.lineWidth = 4; g.beginPath(); g.arc(0,0,21,0,TAU); g.stroke(); }),0,0,{turn:-k*34});
    g.restore();
  },
  // Balia pod balonem z prześcieradeł. Odlatują nad dachem, aż znikną.
  (g,L,t) => {
    if (t<.26) dash(g,L,clamp((t-.05)/.24)*.26);
    const k = span(t,.2,1);
    if (k<=0 || k>=1) return;
    const {w,door,horizon,wide} = L, z = lerp(.95,.16,k)*L.hut.k*span(t,.2,.3), x = lerp(door[0]-w*.18,w*(wide ? .66 : .5),k)+14*Math.sin(k*8), y = lerp(horizon+20,wide ? 60 : 184,k);
    g.save();
    g.translate(x,y);
    g.scale(z,z);
    g.rotate(.09*Math.sin(k*14));
    for (const [u,v] of [[-20,-52],[20,-52],[-7,-58],[7,-58]]) yarn(g,[[u*.9,-20],[u*1.5,v]],"#8a5a3a",1.6,{lift:0});
    put(g,stamp("balloon",[-62,-168,62,-46],g => {
      const shape = blob([[0,-162],[36,-150],[54,-118],[44,-80],[20,-54],[-20,-54],[-44,-80],[-54,-118],[-36,-150]]);
      felt(g,shape,"#f3ead8",{lift:3});
      g.save(); g.clip(shape.path);
      for (const [u,c] of [[-46,"#d8583f"],[-8,"#f6c14a"],[30,"#5fa9b8"]]) felt(g,box(u,-170,18,130,0),c,{lift:0,edge:0,stitch:"#fff6e0",seam:2.4});
      g.restore();
    }));
    raccoon(g,-14,8,.78,{arms:1,mood:"wide",mouth:1,walk:k*9});
    raccoon(g,15,8,.78,{arms:.4,mood:"wide",mouth:1,face:-1,walk:k*7});
    put(g,stamp("tub",[-40,-28,40,14],g => { wood(g,outline([[-32,-22],[32,-22],[25,8],[-25,8]]),"#c08a52",{lift:2.4}); g.strokeStyle = "#8d9aa8"; g.lineWidth = 3; for (const v of [-14,0]) { g.beginPath(); g.moveTo(-31+(v+22)*.23,v); g.lineTo(31-(v+22)*.23,v); g.stroke(); } }));
    g.restore();
  },
  () => {}
];
// Ostatni rozdział: ucieczkę widać przez okno, maleńką, za siódmą górą.
function faraway(g,x,y,w,h,t) {
  for (let i=0;i<3;i++) {
    const k = clamp((t-.52-i*.07)/.34);
    if (k<=0 || k>=1) continue;
    const z = lerp(.42,.12,k), u = x+lerp(8+i*6,w-14,k), v = y+lerp(h+6,41,Math.sqrt(k))-5*Math.abs(Math.sin(k*26+i))*z;
    raccoon(g,u,v,z,{walk:k*13,arms:1,mood:"wide"});
  }
}
// Robaczki świętojańskie i mgła przed nogami.
function weather(g,L,chapter,clock) {
  const {mist,flies} = THEMES[chapter];
  if (mist) for (let i=0;i<3;i++) put(g,stamp("mist",[-190,-34,190,34],g => { g.scale(1,.18); glow(g,0,0,188,"#eef4ee",.5); }),L.w*(.2+.32*i)+26*Math.sin(clock*.22+i*2),L.hut.y+22+i*26,{alpha:.7});
  for (let i=0;i<(flies || 0);i++) {
    const x = L.w*(.5+.48*Math.sin(clock*.13*(1+i*.07)+i*2.1)), y = L.horizon+6+(L.h-L.horizon)*.5*(.5+.5*Math.sin(clock*.21+i*1.7));
    put(g,stamp("fly",[-12,-12,12,12],g => { glow(g,0,0,11,"#fff3a0",.9); g.fillStyle = "#fffbe0"; g.fill(oval(0,0,1.8).path); }),x,y,{alpha:.35+.6*Math.abs(Math.sin(clock*1.3+i*2.6))});
  }
}

/* ---------- dymki wskazówek ---------- */
// Ucho i nutka, na każdym dymku te same: kto i gdzie stoi, tylko słychać. Po koncercie nutka jest złota albo pęknięta.
function bubble(g,mark) {
  felt(g,blob([[4,27],[9,10],[33,3],[57,10],[62,27],[55,43],[38,48],[27,59],[25,48],[11,43]]),mark==="bad" ? "#f3dcd8" : mark==="good" ? "#fff0b0" : "#fff6de",{lift:1.6,stitch:mark==="bad" ? "#c98a86" : "#e0a95c",seam:3.2,fuzz:.7});
  felt(g,blob([[13,23],[16,14],[24,11],[31,16],[31,24],[26,29],[24,36],[18,38],[15,33]]),"#f0b48f",{lift:1,fuzz:.4});
  yarn(g,[[17,23],[19,17],[25,16],[27,21],[23,25],[22,30]],"#c4775a",2.1,{lift:0});
  medal(g,45,34,mark,.95);
}
function medal(g,x,y,mark,size) {
  if (mark==="bad") return broken(g,x-5,y,.1,size*1.1);
  note(g,x-2,y,mark ? "#ffb52e" : "#4a93bd",0,size);
  if (mark) for (const [u,v,r] of [[-11,-17,3.4],[15,-24,2.6]]) star(g,x+u*size,y+v*size,r,"#ffd75a");
}
