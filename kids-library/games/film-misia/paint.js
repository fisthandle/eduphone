"use strict";
// Materiały filcowego teatrzyku: filc, futro, wełna, drewno i wata.
// Każda część maluje się raz do pamięci (stamp). Ruch to już tylko przesuwanie gotowych części.

const TAU = Math.PI*2;
const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x));
const lerp = (a,b,t) => a+(b-a)*t;
const ease = t => t*t*(3-2*t);
// Od 0 do 1 w tym kawałku czasu, łagodnie na obu końcach.
const span = (t,a,b) => ease(clamp((t-a)/(b-a)));
// Tam i z powrotem: 0 → 1 → 0.
const bump = (t,a,b) => Math.sin(Math.PI*clamp((t-a)/(b-a)));

function dice(seed) {
  return () => {
    seed = seed+0x6d2b79f5|0;
    let t = Math.imul(seed^seed>>>15,seed|1);
    t ^= t+Math.imul(t^t>>>7,t|61);
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
const mix = (a,b,t) => {
  const [p,q] = [rgb(a),rgb(b)];
  return "#"+p.map((v,i) => Math.round(lerp(v,q[i],t)).toString(16).padStart(2,"0")).join("");
};
const see = (hex,alpha) => "rgba("+rgb(hex).join()+","+alpha+")";
const lit = (color,t=.3) => mix(color,"#fff3d0",t);
const dim = (color,t=.3) => mix(color,"#3a1a1e",t);

/* ---------- kształty: gęsta łamana, z której da się zrobić ścieg i meszek ---------- */
function outline(pts,closed=true) {
  // Zawsze zgodnie z ruchem wskazówek zegara: brzeg, meszek i ścieg wiedzą wtedy, gdzie jest środek.
  if (closed && pts.reduce((sum,[x,y],i) => { const [u,v] = pts[(i+1)%pts.length]; return sum+x*v-u*y; },0)<0) pts = [...pts].reverse();
  const path = new Path2D();
  pts.forEach(([x,y],i) => i ? path.lineTo(x,y) : path.moveTo(x,y));
  if (closed) path.closePath();
  return {pts,path,closed};
}
// Gładka krzywa przez punkty (Catmull–Rom).
function blob(ctrl,closed=true) {
  const n = ctrl.length, pts = [];
  const at = i => closed ? ctrl[(i+n)%n] : ctrl[clamp(i,0,n-1)];
  for (let i=0;i<(closed ? n : n-1);i++) {
    const [a,b,c,d] = [at(i-1),at(i),at(i+1),at(i+2)];
    const steps = Math.max(3,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/2.5));
    for (let k=0;k<steps;k++) {
      const t = k/steps;
      pts.push([0,1].map(j => .5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)));
    }
  }
  if (!closed) pts.push(ctrl[n-1]);
  return outline(pts,closed);
}
function oval(x,y,rx,ry=rx,turn=0) {
  const n = Math.max(16,Math.ceil((rx+ry)*1.3)), c = Math.cos(turn), s = Math.sin(turn);
  return outline(Array.from({length:n},(_,i) => {
    const a = TAU*i/n, u = rx*Math.cos(a), v = ry*Math.sin(a);
    return [x+u*c-v*s,y+u*s+v*c];
  }));
}
function box(x,y,w,h,r=4) {
  const pts = [];
  [[x+w-r,y+r,-1],[x+w-r,y+h-r,0],[x+r,y+h-r,1],[x+r,y+r,2]].forEach(([cx,cy,q]) => {
    for (let k=0;k<=5;k++) {
      const a = (q+k/5)*Math.PI/2;
      pts.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);
    }
  });
  return outline(pts);
}
// Pigułka od A do B: rękaw, nogawka, łapa.
function pill(x1,y1,x2,y2,r1,r2=r1) {
  const a = Math.atan2(y2-y1,x2-x1), pts = [];
  for (let k=0;k<=12;k++) pts.push([x1+r1*Math.cos(a+Math.PI/2+Math.PI*k/12),y1+r1*Math.sin(a+Math.PI/2+Math.PI*k/12)]);
  for (let k=0;k<=12;k++) pts.push([x2+r2*Math.cos(a-Math.PI/2+Math.PI*k/12),y2+r2*Math.sin(a-Math.PI/2+Math.PI*k/12)]);
  return outline(pts);
}
function inset({pts,closed},d) {
  const n = pts.length;
  return outline(pts.map(([x,y],i) => {
    const [ax,ay] = pts[(i-1+n)%n], [bx,by] = pts[(i+1)%n], len = Math.hypot(bx-ax,by-ay) || 1;
    return [x-(by-ay)/len*d,y+(bx-ax)/len*d];
  }),closed);
}
function bounds({pts}) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
}

/* ---------- pamięć gotowych części ---------- */
// RES to liczba pikseli na jednostkę świata (scena ma 400 × 300 jednostek).
let RES = 3;
const stamps = new Map(), tiles = {};
let era = 0;
// Nowa plansza: części, których nikt nie używał przez dwie ostatnie, zwalniają pamięć.
function forget() {
  era++;
  for (const [key,s] of stamps) if (s.era<era-2) stamps.delete(key);
}
function sharpness(res) {
  if (res===RES) return;
  RES = res;
  stamps.clear();
}
function sheet(w,h) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  return canvas;
}
// Część o prostokącie [x0,y0,x1,y1] wokół własnego środka obrotu.
function stamp(key,[x0,y0,x1,y1],paint) {
  let s = stamps.get(key);
  if (!s) {
    const canvas = sheet((x1-x0)*RES,(y1-y0)*RES), g = canvas.getContext("2d");
    g.scale(RES,RES);
    g.translate(-x0,-y0);
    g.lineCap = g.lineJoin = "round";
    paint(g);
    s = {canvas,x0,y0,w:canvas.width/RES,h:canvas.height/RES};
    stamps.set(key,s);
  }
  s.era = era;
  return s;
}
// Tło namalowane raz, trochę większe od kadru, żeby kamera i głębia miały zapas.
const WIDE = [-60,-45,460,345];
const backdrop = (key,paint) => stamp(key,WIDE,paint);
function put(g,s,x=0,y=0,{turn=0,sx=1,sy=sx,alpha=1}={}) {
  if (alpha<=0 || !sx || !sy) return;
  g.save();
  g.translate(x,y);
  if (turn) g.rotate(turn);
  if (sx!==1 || sy!==1) g.scale(sx,sy);
  if (alpha<1) g.globalAlpha *= alpha;
  g.drawImage(s.canvas,s.x0,s.y0,s.w,s.h);
  g.restore();
}

/* ---------- faktury ---------- */
function tile(name,size,paint) {
  if (!tiles[name]) {
    const canvas = sheet(size,size), g = canvas.getContext("2d");
    g.lineCap = "round";
    paint(g,size);
    tiles[name] = canvas;
  }
  return tiles[name];
}
// Wzór zszywa się na brzegach: każdy włos rysujemy też po drugiej stronie.
function wrap(size,x,y,draw) {
  for (const dx of [0,-size,size]) for (const dy of [0,-size,size]) {
    if (x+dx>-24 && x+dx<size+24 && y+dy>-24 && y+dy<size+24) draw(x+dx,y+dy);
  }
}
const FIBRES = () => tile("felt",256,(g,size) => {
  const r = dice(5);
  for (let i=0;i<5200;i++) {
    const x = r()*size, y = r()*size, a = r()*TAU, len = 5+r()*11, bend = (r()-.5)*9;
    g.strokeStyle = i%2 ? "rgba(255,250,235,"+(.05+r()*.13)+")" : "rgba(50,22,20,"+(.04+r()*.1)+")";
    g.lineWidth = .6+r()*.9;
    wrap(size,x,y,(u,v) => {
      g.beginPath();
      g.moveTo(u,v);
      g.quadraticCurveTo(u+Math.cos(a)*len/2-Math.sin(a)*bend,v+Math.sin(a)*len/2+Math.cos(a)*bend,u+Math.cos(a)*len,v+Math.sin(a)*len);
      g.stroke();
    });
  }
});
// Ściągacz i oczka: rzędy małych „v”.
const LOOPS = () => tile("knit",128,(g,size) => {
  for (let row=0;row<16;row++) for (let col=0;col<16;col++) for (const s of [-1,1]) {
    const x = col*8+4, y = row*8+4;
    g.lineWidth = 4.2;
    g.strokeStyle = "rgba(60,8,20,.3)";
    g.beginPath(); g.moveTo(x+s*3.6,y-3.6); g.lineTo(x+s*.8,y+4.4); g.stroke();
    g.lineWidth = 2.6;
    g.strokeStyle = "rgba(255,226,190,.24)";
    g.beginPath(); g.moveTo(x+s*3.2,y-4); g.lineTo(x+s*.9,y+3); g.stroke();
  }
});
const GRAIN = () => tile("wood",256,(g,size) => {
  const r = dice(11);
  for (let i=0;i<150;i++) {
    const y = r()*size, amp = 1+r()*3, dark = r()<.6;
    g.strokeStyle = dark ? "rgba(70,28,8,"+(.05+r()*.15)+")" : "rgba(255,232,180,"+(.05+r()*.12)+")";
    g.lineWidth = .7+r()*2;
    wrap(size,0,y,(_,v) => {
      g.beginPath();
      for (let x=0;x<=size;x+=16) g.lineTo(x,v+amp*Math.sin(TAU*x/size+i));
      g.stroke();
    });
  }
});
function pattern(g,canvas,unit,turn=0) {
  const p = g.createPattern(canvas,"repeat");
  p.setTransform(new DOMMatrix().rotate(turn*180/Math.PI).scale(unit));
  return p;
}

/* ---------- materiały ---------- */
function shadow(g,lift) {
  g.shadowColor = "rgba(66,30,22,.42)";
  g.shadowBlur = lift*1.9*RES;
  g.shadowOffsetX = lift*.45*RES;
  g.shadowOffsetY = lift*.95*RES;
}
// Wycięty kawałek materiału: cień pod spodem, włókna, jaśniejszy brzeg od światła i ciemniejszy od cienia.
function cut(g,shape,color,{lift=2,weave=FIBRES,unit=.25,turn=0,edge=1,stitch,seam=3.4,fuzz=.9}={}) {
  g.save();
  if (lift) shadow(g,lift);
  g.fillStyle = color;
  g.fill(shape.path);
  g.restore();
  const tint = typeof color==="string" ? color : "#a07860";
  if (fuzz) {
    const r = dice(shape.pts.length*7+3);
    g.strokeStyle = tint;
    g.lineWidth = .35;
    g.beginPath();
    shape.pts.forEach(([x,y],i) => {
      const [bx,by] = shape.pts[(i+1)%shape.pts.length], len = Math.hypot(bx-x,by-y);
      if (len>8) return;
      for (let k=0;k<len*1.4;k++) {
        const t = r(), u = lerp(x,bx,t), v = lerp(y,by,t), a = Math.atan2(by-y,bx-x)-Math.PI/2+(r()-.5)*2.4, d = fuzz*(.4+r());
        g.moveTo(u,v);
        g.lineTo(u+Math.cos(a)*d,v+Math.sin(a)*d);
      }
    });
    g.stroke();
  }
  g.save();
  g.clip(shape.path);
  if (weave) {
    g.fillStyle = pattern(g,weave(),unit,turn);
    g.fill(shape.path);
  }
  if (edge) {
    g.lineWidth = 2.2*edge;
    g.translate(.55*edge,.8*edge);
    g.strokeStyle = "rgba(255,248,225,.4)";
    g.stroke(shape.path);
    g.translate(-1.1*edge,-1.7*edge);
    g.strokeStyle = "rgba(52,16,24,.3)";
    g.stroke(shape.path);
  }
  g.restore();
  if (stitch) sew(g,inset(shape,seam),stitch);
}
const felt = cut;
const knit = (g,shape,color,o={}) => cut(g,shape,color,{weave:LOOPS,unit:.42,edge:.9,fuzz:1.1,...o});
const wood = (g,shape,color,o={}) => cut(g,shape,color,{weave:GRAIN,unit:.4,fuzz:0,edge:.8,...o});
// Gładkie rzeczy: emalia, szkło, guzik.
const glaze = (g,shape,color,o={}) => cut(g,shape,color,{weave:null,fuzz:0,...o});

function sew(g,shape,color,width=1) {
  g.save();
  g.lineCap = "round";
  g.setLineDash([3.2,2.9]);
  g.lineWidth = width;
  g.translate(.3,.55);
  g.strokeStyle = "rgba(50,16,20,.4)";
  g.stroke(shape.path);
  g.translate(-.3,-.55);
  g.strokeStyle = color;
  g.stroke(shape.path);
  g.restore();
}
// Skręcona nitka albo sznurek.
function yarn(g,ctrl,color,width=2,{lift=1,closed=false}={}) {
  const {path} = blob(ctrl,closed);
  g.save();
  g.lineCap = g.lineJoin = "round";
  if (lift) shadow(g,lift);
  g.lineWidth = width;
  g.strokeStyle = color;
  g.stroke(path);
  g.restore();
  g.save();
  g.lineCap = "butt";
  g.lineWidth = width*.8;
  g.setLineDash([width*.35,width*.55]);
  g.strokeStyle = "rgba(255,246,220,.3)";
  g.stroke(path);
  g.restore();
}
function glow(g,x,y,r,color,alpha=.6) {
  const light = g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,see(color,alpha));
  light.addColorStop(1,see(color,0));
  g.fillStyle = light;
  g.fillRect(x-r,y-r,2*r,2*r);
}
// Miękki cień na podłodze.
function ground(g,x,y,rx,ry=rx*.2,alpha=.35) {
  g.save();
  g.translate(x,y);
  g.scale(1,ry/rx);
  glow(g,0,0,rx,"#3a1a1e",alpha);
  g.restore();
}
function sphere(x,y,r,light,color,dark) {
  return g => {
    const s = g.createRadialGradient(x-r*.35,y-r*.42,r*.08,x,y,r*1.02);
    s.addColorStop(0,light);
    s.addColorStop(.5,color);
    s.addColorStop(1,dark);
    return s;
  };
}

// Plusz: krótkie kędzierzawe włosy. Kafelek niesie fakturę, a światło, cień i meszek na brzegu dochodzą do każdej części osobno.
const TUFTS = () => tile("plush",384,(g,size) => {
  const r = dice(21);
  // Kierunek włosów skręca się łagodnie i zszywa na brzegach kafelka.
  const flow = (x,y) => Math.PI/2+1.1*Math.sin(TAU*(x/size+.3*Math.sin(TAU*y/size)))+.9*Math.cos(TAU*(2*y/size-x/size));
  for (let i=0;i<9000;i++) {
    const x = r()*size, y = r()*size, a = flow(x,y)+(r()-.5)*1.1, len = 9+r()*15, bend = (r()-.5)*1.5, k = i/9000;
    g.strokeStyle = r()<.66-.4*k ? "rgba(58,14,10,"+(.07+r()*.17)+")" : "rgba(255,216,152,"+(.05+r()*.22)+")";
    g.lineWidth = 1+r()*1.5;
    wrap(size,x,y,(u,v) => {
      g.beginPath();
      g.moveTo(u,v);
      g.quadraticCurveTo(u+Math.cos(a+bend)*len/2,v+Math.sin(a+bend)*len/2,u+Math.cos(a)*len,v+Math.sin(a)*len);
      g.stroke();
    });
  }
});
function plush(g,shape,color,{lift=2,turn=0,hair=3.6,glow=1,unit=.17}={}) {
  const [x0,y0,x1,y1] = bounds(shape), cx = (x0+x1)/2, cy = (y0+y1)/2, rx = (x1-x0)/2, ry = (y1-y0)/2;
  const r = dice(Math.round(rx*31+ry*17)), body = inset(shape,1.6), far = Math.max(rx,ry);
  g.save();
  if (lift) shadow(g,lift);
  g.fillStyle = color;
  g.fill(body.path);
  g.restore();
  g.save();
  g.clip(body.path);
  const shade = g.createRadialGradient(cx-rx*.32,cy-ry*.5,far*.08,cx-rx*.06,cy-ry*.1,far*1.22);
  shade.addColorStop(0,mix(color,"#ffdc9c",.42*glow));
  shade.addColorStop(.42,mix(color,"#ffc070",.12*glow));
  shade.addColorStop(.72,mix(color,"#5a1c0c",.14));
  shade.addColorStop(1,mix(color,"#2a0a0c",.5));
  g.fillStyle = shade;
  g.fillRect(x0,y0,x1-x0,y1-y0);
  g.fillStyle = pattern(g,TUFTS(),unit,turn);
  g.fillRect(x0,y0,x1-x0,y1-y0);
  g.restore();
  // Włosy na brzegu wyrastają ze środka, więc nie widać, gdzie kończy się kafelek.
  const tones = [mix(color,"#34100c",.42),mix(color,"#4a1a0c",.24),mix(color,"#5a1c0c",.06),mix(color,"#ffc880",.16),mix(color,"#ffe2a8",.34)];
  const hairs = tones.map(() => new Path2D());
  shape.pts.forEach(([x,y],i) => {
    const [bx,by] = shape.pts[(i+1)%shape.pts.length], out = Math.atan2(by-y,bx-x)-Math.PI/2;
    const shine = .5-.26*(x-cx)/rx-.36*(y-cy)/ry;
    for (let k=Math.hypot(bx-x,by-y)*8;k>0;k--) {
      const t = r(), a = out+(r()-.5)*1.7, back = 1+r()*hair*1.7, d = back*.75+hair*(.2+.75*r());
      const u = lerp(x,bx,t)-Math.cos(out)*back, v = lerp(y,by,t)-Math.sin(out)*back;
      const path = hairs[Math.floor(clamp(shine+(r()-.5)*.95,0,.999)*5)];
      path.moveTo(u,v);
      path.quadraticCurveTo(u+Math.cos(a+.5)*d*.6,v+Math.sin(a+.5)*d*.6,u+Math.cos(a)*d,v+Math.sin(a)*d);
    }
  });
  g.save();
  g.lineCap = "round";
  g.lineWidth = .5;
  g.globalAlpha *= .85;
  hairs.forEach((path,i) => { g.strokeStyle = tones[i]; g.stroke(path); });
  g.restore();
}
