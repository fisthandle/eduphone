"use strict";
// Rekwizyty i kawałki krajobrazu, z których korzysta więcej niż jedna historia.

// Niebo: filc przechodzący od góry do horyzontu.
function sky(g,tones,horizon=210) {
  const [x0,y0,x1,y1] = WIDE, light = g.createLinearGradient(0,y0,0,horizon);
  tones.forEach((c,i) => light.addColorStop(i/(tones.length-1),c));
  g.fillStyle = light;
  g.fillRect(x0,y0,x1-x0,y1-y0);
  g.globalAlpha = .5;
  g.fillStyle = pattern(g,FIBRES(),.4);
  g.fillRect(x0,y0,x1-x0,y1-y0);
  g.globalAlpha = 1;
}
// Pasmo wzgórz od lewego do prawego brzegu tła, aż do dołu.
const hills = (...tops) => blob([[-90,tops[0]],...tops.map((y,i) => [-60+520*i/(tops.length-1),y]),[490,tops.at(-1)],[490,380],[-90,380]]);
// Wata: chmura, śnieg i bałwan. Biel z niebieskim cieniem.
function cotton(g,shape,{light="#ffffff",color="#e9f0fa",dark="#a9bddd",lift=2,hair=2.2}={}) {
  const [x0,y0,x1,y1] = bounds(shape), cx = (x0+x1)/2, cy = (y0+y1)/2, r = Math.max(x1-x0,y1-y0)/2, rnd = dice(Math.round(r*37));
  const shade = g.createRadialGradient(cx-r*.34,cy-r*.42,r*.06,cx-r*.08,cy-r*.1,r*1.18);
  shade.addColorStop(0,light);
  shade.addColorStop(.45,color);
  shade.addColorStop(1,dark);
  g.save();
  if (lift) {
    shadow(g,lift);
    g.shadowColor = "rgba(48,66,120,.4)";
  }
  g.fillStyle = shade;
  g.fill(shape.path);
  g.restore();
  g.save();
  g.clip(shape.path);
  g.globalAlpha = .5;
  g.fillStyle = pattern(g,FIBRES(),.3);
  g.fillRect(x0,y0,x1-x0,y1-y0);
  g.restore();
  // Kłaczki na brzegu: jasne od światła, niebieskie od cienia
  g.lineWidth = .6;
  const tones = [mix(color,dark,.62),mix(color,dark,.25),light], tufts = tones.map(() => new Path2D());
  shape.pts.forEach(([x,y],i) => {
    const [bx,by] = shape.pts[(i+1)%shape.pts.length], out = Math.atan2(by-y,bx-x)-Math.PI/2;
    const shine = .52-.5*(x-cx)/r-.62*(y-cy)/r;
    for (let k=Math.hypot(bx-x,by-y)*5;k>0;k--) {
      const t = rnd(), a = out+(rnd()-.5)*2.4, back = rnd()*hair*1.8, d = back*.6+hair*(.15+.5*rnd());
      const u = lerp(x,bx,t)-Math.cos(out)*back, v = lerp(y,by,t)-Math.sin(out)*back, path = tufts[Math.floor(clamp(shine+(rnd()-.5)*.6,0,.999)*3)];
      path.moveTo(u,v);
      path.quadraticCurveTo(u+Math.cos(a+.9)*d*.6,v+Math.sin(a+.9)*d*.6,u+Math.cos(a)*d,v+Math.sin(a)*d);
    }
  });
  tufts.forEach((path,i) => { g.strokeStyle = see(tones[i],.75); g.stroke(path); });
}
function cloud(g,x,y,size,alpha=1) {
  put(g,stamp("cloud",[-64,-40,64,34],g => cotton(g,blob([[-52,14],[-50,-4],[-32,-12],[-20,-27],[4,-30],[20,-18],[40,-14],[54,2],[50,18],[20,22],[-24,22]]),{hair:4,dark:"#bccbe4"})),x,y,{sx:size,alpha});
}
// Świerk: cztery piętra filcu, na każdym czapa śniegu.
function fir(g,x,y,size,snow=true,color="#2e7565") {
  put(g,stamp("fir"+snow+color,[-46,-128,46,10],g => {
    wood(g,box(-6,-18,12,26,2),"#8a5a3a",{lift:1});
    for (let i=0;i<4;i++) {
      const w = 38-i*8, base = -12-i*26, top = base-40, tone = mix(color,"#bfe0c4",.05+i*.07);
      const hem = Array.from({length:9},(_,k) => [w*(1-k/4),base+(k%2 ? 4.5 : -1.5)-Math.abs(k-4)*.9]);
      felt(g,outline([[0,top],[w*.42,base-15],...hem,[-w*.42,base-15]]),tone,{lift:2.4,turn:i,fuzz:1.2});
      if (snow) cotton(g,blob([[0,top-2],[w*.3,base-22],[w*.62,base-9],[w*.3,base-13],[0,base-18],[-w*.36,base-12],[-w*.74,base-5],[-w*.34,base-22]]),{lift:.8,hair:1.4,dark:"#bccde6"});
    }
  }),x,y,{sx:size});
}
function cottage(g,x,y,size,snow=true) {
  put(g,stamp("cottage"+snow,[-66,-104,66,12],g => {
    felt(g,box(24,-96,13,34,2),"#a5563f",{lift:1.4});
    wood(g,box(-46,-56,92,62,3),"#c98d55",{lift:2});
    g.strokeStyle = "rgba(90,44,18,.35)";
    g.lineWidth = 1.2;
    for (let i=1;i<6;i++) { g.beginPath(); g.moveTo(-46,-56+i*10.4); g.lineTo(46,-56+i*10.4); g.stroke(); }
    wood(g,box(10,-34,22,40,3),"#8c4a33",{lift:1});
    button(g,27,-13,1.7,"#ffd27a");
    felt(g,box(-32,-38,28,25,2),"#7a4630",{lift:1,fuzz:0});
    glaze(g,box(-29.5,-35.5,23,20,1),"#ffd978",{lift:0});
    glow(g,-18,-26,17,"#fff6cf",.8);
    g.strokeStyle = "#7a4630";
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(-18,-36); g.lineTo(-18,-15); g.moveTo(-30,-25.5); g.lineTo(-6,-25.5); g.stroke();
    felt(g,outline([[-62,-50],[-34,-84],[34,-84],[62,-50]]),"#c0503c",{lift:2.4,stitch:"#ffd9a8"});
    if (snow) {
      cotton(g,blob([[-64,-51],[-36,-88],[0,-91],[36,-88],[64,-51],[52,-55],[40,-68],[22,-62],[4,-70],[-16,-62],[-34,-70],[-50,-56]]),{lift:1.6,dark:"#bccde6"});
      cotton(g,oval(30.5,-97,9,4),{lift:.8});
    }
  }),x,y,{sx:size});
}
// Sztachety z czapami śniegu.
function fence(g,x,y,size,snow=true) {
  put(g,stamp("fence"+snow,[-62,-44,62,8],g => {
    for (const v of [-26,-12]) wood(g,box(-60,v,120,5,2),"#b98455",{lift:1});
    for (let i=0;i<7;i++) {
      const u = -51+i*17, h = 32+(i*7)%5;
      wood(g,outline([[u-5,4],[u-5,-h],[u,-h-6],[u+5,-h],[u+5,4]]),mix("#cf9a66","#b57a48",(i*3%5)/5),{lift:1.2,turn:Math.PI/2});
      if (snow) cotton(g,oval(u,-h-4,6.4,3.4),{lift:.6,hair:1.2});
    }
  }),x,y,{sx:size});
}
// Podwórko Misia: to samo miejsce zimą (0) i wiosną (1).
const yardFar = spring => backdrop("yardFar"+spring,g => {
  sky(g,spring ? ["#5db4de","#a9daea","#fdf0cf"] : ["#5fa3d6","#a9cdea","#f7dfdc","#ffe6c4"],185);
  glow(g,40,10,170,"#fff0c4",.6);
  felt(g,hills(150,138,152,140,156,142),spring ? "#a9cdbb" : "#bccfe6",{lift:3,fuzz:1.4});
  for (const [x,y,z] of [[150,158,.2],[172,155,.26],[196,157,.2],[292,156,.24],[318,158,.18]]) fir(g,x,y,z,!spring,"#7ea9a6");
  felt(g,hills(172,163,174,166,176,164),spring ? "#8fc08d" : "#d7e3f2",{lift:3,fuzz:1.4,turn:1});
});
const yardLand = spring => backdrop("yardLand"+spring,g => {
  fir(g,-22,214,1.05,!spring);
  fir(g,128,206,.62,!spring);
  fir(g,376,214,1.12,!spring);
  fir(g,420,222,1.3,!spring);
  cottage(g,64,213,.86,!spring);
  fence(g,316,212,.72,!spring);
  fence(g,398,214,.72,!spring);
  const land = blob([[-90,214],[-10,206],[90,210],[200,203],[310,209],[400,204],[490,212],[490,380],[-90,380]]);
  if (spring) {
    felt(g,land,"#86b765",{lift:3,fuzz:2.4});
    const r = dice(3);
    for (let i=0;i<46;i++) {
      const x = -40+480*r(), y = 214+r()*100, w = 2+r()*3;
      g.strokeStyle = r()<.5 ? "#5f9a4c" : "#a9cf74";
      g.lineWidth = 1.2;
      for (const d of [-1,0,1]) { g.beginPath(); g.moveTo(x+d*w*.5,y); g.quadraticCurveTo(x+d*w*.7,y-4,x+d*w,y-7-r()*4); g.stroke(); }
    }
    for (const [x,y,w] of [[36,232,30],[356,240,36],[180,216,20]]) cotton(g,blob([[x-w,y],[x-w*.5,y-5],[x+w*.3,y-6],[x+w,y-1],[x+w*.6,y+5],[x-w*.4,y+6]]),{lift:1});
    for (const [x,y] of [[34,282],[52,290],[74,280],[334,284],[356,292],[378,282],[206,294]]) snowdrop(g,x,y);
  } else {
    cotton(g,land,{light:"#ffffff",color:"#eef4fc",dark:"#b9cbe8",lift:3,hair:2.6});
    for (const [x,y,w,h] of [[40,238,70,7],[300,232,80,6],[170,276,110,9],[380,284,70,8]]) ground(g,x,y,w,h,.13);
    const r = dice(12);
    for (let i=0;i<70;i++) {
      g.fillStyle = "rgba(255,255,255,"+(.5+r()*.5)+")";
      g.fill(oval(-40+480*r(),212+r()*110,.5+r()*.9).path);
    }
  }
});
// Przebiśnieg: dwa listki, łodyżka zgięta jak laseczka i biały dzwonek z trzech płatków.
function snowdrop(g,x,y) {
  const leaf = (dx,dy) => felt(g,blob([[x,y],[x+dx*.35-1.2,y+dy*.6],[x+dx,y+dy],[x+dx*.35+1.4,y+dy*.55]]),"#5b9c4b",{lift:.5,edge:.4,fuzz:0});
  leaf(-6,-12);
  leaf(5,-8);
  yarn(g,[[x,y],[x-1,y-10],[x+1,y-17],[x+5,y-18],[x+7,y-15]],"#4c8a3f",1.5,{lift:.3});
  for (const [a,c] of [[.45,"#e6edf7"],[-.45,"#eef3fb"],[0,"#ffffff"]]) felt(g,blob([[x+7,y-15.5],[x+9.6-a*4,y-11],[x+7-a*6,y-6.4],[x+4.4-a*4,y-11]]),c,{lift:.5,edge:.5,fuzz:0});
  glaze(g,oval(x+7,y-15,1.9,1.5),"#5b9c4b",{lift:0,edge:0});
}
const yardNear = () => backdrop("yardNear",g => {
  cotton(g,blob([[-90,300],[-30,282],[40,296],[110,312],[110,380],[-90,380]]),{color:"#f3f7fd",dark:"#b4c7e6",lift:4,hair:3});
  cotton(g,blob([[300,318],[360,298],[420,284],[490,292],[490,380],[300,380]]),{color:"#f3f7fd",dark:"#b4c7e6",lift:4,hair:3});
  for (const [x,y,s] of [[22,292,1],[404,292,-1]]) {
    yarn(g,[[x,y],[x+s*4,y-22],[x+s*14,y-42]],"#7a4a35",2.2);
    yarn(g,[[x+s*4,y-20],[x-s*7,y-34]],"#7a4a35",1.6);
    for (const [u,v] of [[14,-43],[10,-38],[17,-37],[-7,-35],[-3,-31],[-10,-30],[8,-31]]) glaze(g,oval(x+s*u,y+v,3.3),sphere(x+s*u,y+v,3.4,"#ff9a86","#d8392c","#8d1c1c")(g),{lift:.8,edge:.5});
  }
});
function flakes(g,clock,n,size,speed) {
  const r = dice(n), dot = stamp("flake",[-5,-5,5,5],g => { glow(g,0,0,4.6,"#ffffff",.95); g.fillStyle = "#fff"; g.fill(oval(0,0,1.7).path); });
  for (let i=0;i<n;i++) {
    const x = 460*r()-30, y = r()*340, k = .7+r()*.6;
    put(g,dot,x+9*Math.sin(clock*.8+i),(y+clock*speed*k)%340-20,{sx:size*k,alpha:.9});
  }
}

function sunDisc(g,x,y,clock,alpha) {
  if (!alpha) return;
  g.save();
  g.globalAlpha *= clamp(alpha*2);
  glow(g,x,y,90,"#ffe58a",.7);
  put(g,stamp("rays",[-52,-52,52,52],g => {
    for (let i=0;i<12;i++) {
      const a = TAU*i/12, c = Math.cos(a), n = Math.sin(a), far = i%2 ? 40 : 46;
      felt(g,outline([[c*28-n*6,n*28+c*6],[c*far,n*far],[c*28+n*6,n*28-c*6]]),i%2 ? "#ffb84a" : "#ffcf5c",{lift:1.4});
    }
  }),x,y,{turn:clock*.12});
  put(g,stamp("disc",[-34,-34,34,34],g => felt(g,oval(0,0,27),"#ffc63f",{lift:2,stitch:"#fff0b8"})),x,y);
  g.restore();
}

/* ---------- zając i drobiazgi ---------- */
const hare = (g,x,y,{ears=0,munch=0,up=0}={}) => {
  g.save();
  g.translate(x,y);
  for (const s of [-1,1]) put(g,stamp("hareEar",[-9,-44,9,6],g => {
    plush(g,oval(0,-19,6.5,20),"#b9a184",{hair:2});
    felt(g,oval(.4,-18,3,14),"#e9a99a",{lift:0,edge:0});
  }),s*7,-47-up,{turn:s*(.16+ears)});
  put(g,stamp("hareTail",[-12,-12,12,12],g => cotton(g,oval(0,0,7),{hair:3})),24,-12);
  put(g,stamp("hareBody",[-34,-44,34,8],g => {
    plush(g,blob([[-17,-24],[-4,-33],[12,-28],[24,-12],[22,1],[-14,2],[-21,-8]]),"#b9a184",{hair:2.6});
    plush(g,oval(11,-5,13,9),"#b9a184",{lift:1,hair:2.4});
    plush(g,oval(-10,-1,11,4.6),"#cdb698",{lift:1,hair:2});
  }),0,0);
  put(g,stamp("hareHead",[-26,-24,26,22],g => {
    plush(g,oval(0,0,18,15.5),"#b9a184",{hair:2.6});
    plush(g,oval(-1,6,10,7),"#efe3cf",{lift:.6,hair:1.8});
    for (const s of [-1,1]) {
      glaze(g,oval(s*8.5-1,-2.6,2.9,3.7),"#2b1712",{lift:0,edge:0});
      g.fillStyle = "#fff";
      g.fill(oval(s*8.5-2,-4,1.1).path);
      felt(g,oval(s*12-1,5,3.4,2.2),"#ee9a80",{lift:0,edge:0});
    }
    glaze(g,blob([[-4,1],[0,-.6],[3,1],[-.5,4]]),"#7a3a34",{lift:.4,edge:.3});
  }),-6,-38-up+munch);
  g.restore();
};
// Kłaczki śniegu albo mąki rozpryskują się na boki.
const burst = (g,x,y,t,n=9,spread=34) => {
  if (t<=0 || t>=1) return;
  const r = dice(n*7);
  for (let i=0;i<n;i++) {
    const a = -Math.PI*(.06+.88*r()), d = spread*(.4+.6*r())*Math.sqrt(t);
    put(g,stamp("fluff",[-8,-8,8,8],g => cotton(g,oval(0,0,4.5),{lift:.8})),x+Math.cos(a)*d,y+Math.sin(a)*d+34*t*t,{sx:Math.sqrt(1-t)*(.5+r()*.9)});
  }
};
// Kilka kropel albo grudek spada z y0 na y1.
function drops(g,x,y0,y1,clock,n,color,spread=8) {
  for (let i=0;i<n;i++) {
    const u = (clock*2.2+i/n)%1;
    put(g,stamp("dropOf"+color,[-4,-6,4,6],g => glaze(g,blob([[0,-5],[2.6,1],[0,4],[-2.6,1]]),color,{lift:.6,edge:.5})),x+spread*Math.sin(i*2.4)*(.3+u),lerp(y0,y1,u*u));
  }
}
// Para: jasne kłębki unoszą się i bledną.
function steam(g,x,y,clock,n=3,size=1) {
  for (let i=0;i<n;i++) {
    const u = (clock*.5+i/n)%1;
    put(g,stamp("steam",[-14,-14,14,14],g => glow(g,0,0,13,"#ffffff",.8)),x+(i-(n-1)/2)*13*size+5*Math.sin(clock*2+i*2),y-34*u*size,{sx:size*(.5+.8*u),alpha:.75*Math.sin(Math.PI*u)});
  }
}

/* ---------- dom ---------- */
// Pokój: tapeta w pasy albo w kwiatki, listwa i deski, które ku nam robią się szersze.
function room(g,wall,stripe,floor="#bd8552",line=218) {
  const [x0,y0,x1] = WIDE, w = x1-x0;
  felt(g,box(x0,y0,w,line-y0+4,0),wall,{lift:0,edge:0,fuzz:0});
  g.save();
  g.globalAlpha = .55;
  g.fillStyle = stripe;
  for (let x=x0+8;x<x1;x+=34) { g.fillRect(x,y0,13,line-y0); g.fillRect(x+17,y0,2,line-y0); }
  g.restore();
  for (let y=line,h=13,i=0;y<350;y+=h,h*=1.35,i++) wood(g,box(x0-4,y,w+8,h+2,1),mix(floor,i%2 ? "#e0a873" : "#8c5a34",.16),{lift:.8});
  wood(g,box(x0-4,line-9,w+8,13,2),"#f1e0be",{lift:1.6});
}
// Okno: widok, rama, parapet i zasłony. Widok maluje historia.
function pane(g,x,y,w,h,view,curtain) {
  g.save();
  g.beginPath();
  g.rect(x,y,w,h);
  g.clip();
  view(g);
  glow(g,x+w*.3,y+h*.2,w*.6,"#ffffff",.35);
  g.restore();
  const bar = (...at) => wood(g,box(...at,2),"#f4ead4",{lift:1.6});
  bar(x-6,y-6,w+12,7); bar(x-6,y-1,7,h+2); bar(x+w-1,y-1,7,h+2); bar(x+w/2-2.5,y,5,h); bar(x,y+h*.42,w,4.5);
  wood(g,box(x-13,y+h-1,w+26,9,3),"#e9d6b2",{lift:2.4});
  if (!curtain) return;
  for (const s of [-1,1]) {
    const c = x+w/2, u = d => c+s*(w/2+d);
    felt(g,blob([[u(12),y-14],[u(-18),y-14],[u(-13),y+h*.3],[u(-1),y+h*.62],[u(-6),y+h+2],[u(13),y+h+2],[u(16),y+h*.4]]),curtain,{lift:2.4,stitch:"#fff0d0"});
    felt(g,box(u(4)-9,y+h*.58,18,6,3),dim(curtain,.25),{lift:1});
  }
  wood(g,box(x-22,y-19,w+44,6,3),"#a66f42",{lift:2});
}
// Dywanik z kolorowych obręczy.
const rug = (g,x,y,rx,ry,colors) => colors.forEach((c,i) => {
  const k = 1-i/colors.length;
  felt(g,oval(x,y,rx*k,ry*k),c,{lift:i ? 0 : 1.6,fuzz:i ? .6 : 2.6,edge:.5});
});
// Obrazek w ramce na ścianie.
function framed(g,x,y,w,h,paint) {
  wood(g,box(x-4,y-4,w+8,h+8,3),"#a66f42",{lift:2});
  felt(g,box(x,y,w,h,1),"#fbf0da",{lift:0,fuzz:0});
  g.save();
  g.translate(x+w/2,y+h/2);
  paint(g);
  g.restore();
}

// Ściana z oknem na wylot: za szybą widać osobną, dalszą warstwę.
function windowWall(g,wall,stripe,[x,y,w,h],curtain,line) {
  room(g,wall,stripe,undefined,line);
  g.clearRect(x,y,w,h);
  glow(g,x+w*.25,y+h*.15,w*.5,"#ffffff",.22);
  const bar = (...at) => wood(g,box(...at,2),"#f4ead4",{lift:1.6});
  bar(x-7,y-7,w+14,9); bar(x-7,y-2,9,h+4); bar(x+w-2,y-2,9,h+4); bar(x+w/2-3,y,6,h); bar(x,y+h*.4,w,5);
  wood(g,box(x-16,y+h-1,w+32,11,3),"#e9d6b2",{lift:2.6});
  for (const s of [-1,1]) {
    const c = x+w/2, u = d => c+s*(w/2+d);
    felt(g,blob([[u(16),y-20],[u(-24),y-20],[u(-15),y+h*.3],[u(2),y+h*.6],[u(-5),y+h+3],[u(17),y+h+3],[u(20),y+h*.4]]),curtain,{lift:2.6,stitch:"#fff0d0"});
    felt(g,box(u(7)-11,y+h*.57,22,7,3),dim(curtain,.25),{lift:1});
  }
  wood(g,box(x-30,y-26,w+60,7,3),"#a66f42",{lift:2});
}
// Blat stołu od krawędzi y w dół, z przodu jaśniejszy rant.
function tabletop(g,y,color="#d39a60") {
  const [x0,,x1,y1] = WIDE;
  wood(g,box(x0-4,y,x1-x0+8,30,2),color,{lift:3});
  wood(g,box(x0-4,y+30,x1-x0+8,y1-y,2),dim(color,.16),{lift:1.6});
}

// Światło z lewej góry, ciemniejsze rogi: na końcu każdego kadru.
function light(g,w,h,warm="#ffd98a",strength=.55) {
  g.save();
  const sun = g.createRadialGradient(w*.14,-h*.12,0,w*.14,-h*.12,w*1.05);
  sun.addColorStop(0,see(warm,strength));
  sun.addColorStop(1,see(warm,0));
  g.globalCompositeOperation = "soft-light";
  g.fillStyle = sun;
  g.fillRect(0,0,w,h);
  const dark = g.createRadialGradient(w*.48,h*.46,w*.4,w*.5,h*.5,w*.74);
  dark.addColorStop(0,"rgba(96,60,110,0)");
  dark.addColorStop(1,"rgba(96,60,110,.42)");
  g.globalCompositeOperation = "multiply";
  g.fillStyle = dark;
  g.fillRect(0,0,w,h);
  g.restore();
}
