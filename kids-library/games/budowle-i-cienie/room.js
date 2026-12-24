"use strict";
// Pokój: podłoga, ekrany, lampy, stół i skrzynka. Nieruchome rzeczy trafiają raz na dolne płótno,
// a stół, klocki, cienie i obrysy na górne.
const ROOM = (() => {
  const {LOOK,S,C,CL,SL,FAR,WIDE,RIM,TALL,DISC,LEG,INK,LAMP,at,plane,flat,wall,pixels,shape,cube,image,sheet} = ART;
  const OUT = WIDE+RIM, LOW = -.28, THICK = .3, TAU = Math.PI*2, COLS = 5;

  const clamp = (low,x,high) => Math.max(low,Math.min(high,x));
  function grad(g,p,q,...stops) {
    const l = g.createLinearGradient(...p,...q);
    stops.forEach((c,i)=>l.addColorStop(i/(stops.length-1),c));
    return l;
  }
  function glowing(g,x,y,r,...stops) {
    const l = g.createRadialGradient(x,y,0,x,y,r);
    stops.forEach((c,i)=>l.addColorStop(i/(stops.length-1),c));
    return l;
  }

  /* ---------- układ ---------- */
  // Scena, skrzynka i wielka lampa: w pionie jedna pod drugą, w poziomie obok siebie.
  function plan(W,H,count,tray) {
    const d = Math.min(2,Math.max(1.5,devicePixelRatio || 1)), rows = Math.ceil(count/COLS), wide = W>H;
    const deep = a => ((rows+.2)*S+DEEP*C+.2)*a;
    if (wide) {
      const a = Math.min((H-12)/7.95,(W-74)/13.4,92), cx = 68+3.82*a, cy = (H-7.95*a)/2+5.38*a;
      const free = W-cx-3.9*a-14, size = Math.min(96,H*.25), ca = Math.min(free/(COLS+.5),(H-size-34)/deep(1),1.35*a);
      const w = (COLS+.24)*ca, x = W-14-(free+w)/2, gap = (H-size-deep(ca))/3;
      return {W,H,v:{a,d,cx,cy},crate:{a:ca,x,y:gap+(DEEP*C+.15)*ca,cols:COLS,rows,count,tray},lamp:{x:x+w/2-size/2,y:H-gap-size,size}};
    }
    const size = Math.min(104,H*.122), a = Math.min(W/7.62,(H-70-size)/11.6,96), ca = Math.min((W-26)/(COLS+.5),1.3*a);
    const free = H-58-8.5*a-deep(ca)-size, cy = 58+clamp(0,free*.2,26)+5.38*a, gap = (H-cy-3.1*a-deep(ca)-size)/3;
    const y = cy+3.1*a+gap;
    return {W,H,v:{a,d,cx:W/2,cy},crate:{a:ca,x:(W-(COLS+.24)*ca)/2,y:y+(DEEP*C+.15)*ca,cols:COLS,rows,count,tray},lamp:{x:W/2-size/2,y:H-gap*.8-size,size}};
  }

  /* ---------- nieruchome tło ---------- */
  function floor(g,v,W,H,dark) {
    flat(g,v,-LEG);
    const wood = g.createPattern(image.podloga,"repeat"), k = 6/640;
    wood.setTransform(new DOMMatrix([k,0,0,k,0,0]));
    g.fillStyle = wood;
    g.fillRect(-60,-60,120,120);
    pixels(g,v);
    g.globalCompositeOperation = "multiply";
    g.fillStyle = dark ? "#4c4684" : "#a493c9";
    g.fillRect(0,0,W,H);
    g.globalCompositeOperation = "source-over";
    const pool = g.createRadialGradient(v.cx,v.cy+v.a,v.a,v.cx,v.cy+v.a,Math.max(W,H)*.75);
    pool.addColorStop(0,dark ? "#1c144000" : "#ffd59a3d");
    pool.addColorStop(.45,dark ? "#1c144038" : "#3a215614");
    pool.addColorStop(1,dark ? "#120c30b0" : "#1d1040a0");
    g.fillStyle = pool;
    g.fillRect(0,0,W,H);
  }
  // Rozmyta plama pod meblem.
  function blot(g,v,blur,alpha,draw) {
    pixels(g,v);
    g.filter = `blur(${blur*v.a*v.d}px)`;
    g.fillStyle = `rgba(22,10,40,${alpha})`;
    draw();
    g.fill();
    g.filter = "none";
  }
  function screen(g,v,side,lit) {
    const {frame,dark,paper} = LAMP[side], A = side==="A";
    // Punkt ekranu: u wzdłuż ściany, w w górę, t za płótnem.
    const p = (u,w,t=0) => A ? at(v,u,-FAR-t,w) : at(v,-FAR-t,u,w);
    blot(g,v,.1,.55,()=>shape(g,[p(-OUT-.1,-LEG,-.35),p(OUT+.1,-LEG,-.35),p(OUT+.1,-LEG,.3),p(-OUT-.1,-LEG,.3)]));
    const box = (u0,u1,w0,w1,t) => {
      // Widać przód, górę i bok bliższy patrzącemu.
      g.fillStyle = dark; shape(g,[p(u1,w0),p(u1,w1),p(u1,w1,t),p(u1,w0,t)]); g.fill();
      shape(g,[p(u0,w1),p(u1,w1),p(u1,w1,t),p(u0,w1,t)]);
      g.fillStyle = frame; g.fill();
      g.fillStyle = grad(g,p(u0,w1),p(u1,w1),"#fff8","#fff2"); g.fill();
      g.fillStyle = grad(g,p(u0,w1),p(u0,w0),frame,dark); shape(g,[p(u0,w0),p(u1,w0),p(u1,w1),p(u0,w1)]); g.fill();
    };
    for (const u of [-OUT+.25,OUT-.45]) box(u,u+.2,-LEG,LOW-RIM,.22);
    box(-OUT,OUT,LOW-RIM,TALL+RIM,.22);
    // Papier jest najjaśniejszy pośrodku, tam gdzie świeci lampa.
    shape(g,[p(-WIDE,LOW),p(WIDE,LOW),p(WIDE,TALL),p(-WIDE,TALL)]);
    const mid = p(0,TALL*.45), shine = g.createRadialGradient(...mid,v.a*.4,...mid,v.a*2.7);
    shine.addColorStop(0,lit ? paper[0] : "#8f8bb0");
    shine.addColorStop(.35,lit ? paper[0] : "#8a86ad");
    shine.addColorStop(1,lit ? paper[1] : "#6b6796");
    g.fillStyle = shine; g.fill();
    // Cień ramy na papierze i ciemny pas, który rzuca blat stołu.
    wall(g,v,side);
    g.fillStyle = "#2b1b3d2e"; g.fillRect(-WIDE,TALL-.07,2*WIDE,.07); g.fillRect(-WIDE,LOW,.05,TALL-LOW);
    if (lit) { g.fillStyle = "#2b1b3dc8"; g.fillRect(-WIDE,LOW,2*WIDE,-LOW); }
    pixels(g,v);
  }
  // Reflektor stoi na podłodze tyłem do nas i świeci na swój ekran.
  function lamp(g,v,side,lit) {
    const {frame,dark,beam} = LAMP[side], A = side==="A", far = FAR+.3, h = .5, r = .46;
    const place = t => A ? at(v,0,far+t,h) : at(v,far+t,0,h);
    const disk = (t,rr) => { A ? plane(g,v,place(t),CL,SL*S,0,-C) : plane(g,v,place(t),-SL,CL*S,0,-C); g.beginPath(); g.arc(0,0,rr,0,TAU); };
    const foot = A ? at(v,0,far+.5,-LEG) : at(v,far+.5,0,-LEG);
    blot(g,v,.12,.6,()=>{ g.beginPath(); g.ellipse(...foot,.75*v.a,.5*v.a,0,0,TAU); });
    g.strokeStyle = "#241834"; g.lineWidth = .1*v.a; g.lineCap = "round";
    for (const [dx,dy] of [[-.42,.12],[.42,.12],[0,.34]]) { g.beginPath(); g.moveTo(...place(.5)); g.lineTo(foot[0]+dx*v.a,foot[1]+dy*v.a); g.stroke(); }
    for (let i=0;i<=26;i++) {
      const t = i/26, rr = t<.16 ? r : r*(1-.16*(t-.16)/.84);
      disk(t*1.05,rr);
      const side = g.createLinearGradient(-rr,0,rr,0);
      side.addColorStop(0,dark); side.addColorStop(.38,t<.16 ? "#ffe2bd" : frame); side.addColorStop(1,dark);
      g.fillStyle = side; g.fill();
    }
    disk(1.05,r*.84);
    g.fillStyle = glowing(g,-.1,.12,r*.84,frame,dark); g.fill();
    g.strokeStyle = "#0003"; g.lineWidth = .03;
    for (const rr of [.12,.22,.32]) { g.beginPath(); g.arc(0,0,rr,0,TAU); g.stroke(); }
    pixels(g,v);
    if (!lit) return;
    const o = place(-.05), R = 1.2*v.a;
    g.globalCompositeOperation = "lighter";
    g.fillStyle = glowing(g,...o,R,`rgba(${beam},.9)`,`rgba(${beam},.28)`,`rgba(${beam},0)`);
    g.fillRect(o[0]-R,o[1]-R,2*R,2*R);
    g.globalCompositeOperation = "source-over";
  }
  function beam(g,v,side) {
    const A = side==="A", far = FAR+.3, h = .5, r = .4, rgb = LAMP[side].beam;
    const p = (u,w,t) => A ? at(v,u,t,w) : at(v,t,u,w);
    pixels(g,v);
    g.globalCompositeOperation = "lighter";
    g.fillStyle = grad(g,p(0,h,far),p(0,TALL/2,-FAR),`rgba(${rgb},.5)`,`rgba(${rgb},.2)`,`rgba(${rgb},0)`);
    shape(g,[p(-r,h-.3,far),p(-WIDE,LOW,-FAR),p(-WIDE,TALL,-FAR),p(WIDE,TALL,-FAR),p(r,h+.4,far),p(r,h-.2,far)]);
    g.fill();
    g.globalCompositeOperation = "source-over";
  }
  // Trzecia lampa wisi pośrodku, nad stołem, w szczelinie między ekranami.
  const PEND = 6.1;
  function pendant(g,v,lit) {
    const {frame,dark,beam} = LAMP.T, [x,y] = at(v,0,0,PEND), r = .62*v.a;
    pixels(g,v);
    if (lit) {
      const [,down] = at(v,0,0,0);
      g.globalCompositeOperation = "lighter";
      g.fillStyle = grad(g,[0,y],[0,down],`rgba(${beam},.55)`,`rgba(${beam},.14)`,`rgba(${beam},.05)`);
      shape(g,[[x-r*.8,y],[x+r*.8,y],[x+2.1*v.a,down],[x-2.1*v.a,down]]);
      g.fill();
      g.globalCompositeOperation = "source-over";
    }
    g.strokeStyle = "#1a1030"; g.lineWidth = 3; g.beginPath(); g.moveTo(x,0); g.lineTo(x,y-r*.9); g.stroke();
    g.fillStyle = grad(g,[x-r,0],[x+r,0],dark,frame,"#e9c6ff",frame,dark);
    g.beginPath(); g.moveTo(x-r,y); g.quadraticCurveTo(x-r*.9,y-r*.95,x-r*.22,y-r); g.lineTo(x+r*.22,y-r); g.quadraticCurveTo(x+r*.9,y-r*.95,x+r,y); g.ellipse(x,y,r,r*S*.42,0,0,Math.PI); g.fill();
    g.fillStyle = lit ? "#fff3ff" : "#3b2158"; g.beginPath(); g.ellipse(x,y+r*.02,r*.86,r*S*.34,0,0,TAU); g.fill();
  }
  function stand(g,v) {
    const ring = (z,r) => { const [x,y] = at(v,0,0,z); return [x,y,r*v.a,r*S*v.a]; };
    blot(g,v,.16,.62,()=>{ g.beginPath(); g.ellipse(...ring(-LEG,DISC+.12),0,0,TAU); });
    const drum = (z0,z1,r,...colours) => {
      const [x,y0,rx,ry] = ring(z0,r), [,y1] = ring(z1,r);
      g.fillStyle = grad(g,[x-rx,0],[x+rx,0],...colours);
      g.beginPath(); g.ellipse(x,y0,rx,ry,0,0,Math.PI); g.lineTo(x-rx,y1); g.ellipse(x,y1,rx,ry,0,Math.PI,0,true); g.closePath(); g.fill();
    };
    drum(-LEG,-THICK,DISC-.35,"#2c1712","#6b3f26","#2c1712");
    drum(-THICK,0,DISC,"#4d2a17","#c98a52","#e8b073","#b97844","#4d2a17");
  }

  /* ---------- skrzynka: stoi przodem do nas, (x,y) to lewy tylny róg jej dna ---------- */
  const SIDE = .13, DEEP = .58;
  const chest = ({x,y,a,cols,rows}) => ({x,y,w:(cols+.24)*a,d:(rows+.2)*S*a,h:DEEP*C*a,t:SIDE*a});
  function plank(g,x,y,w,h,shade,from=0) {
    g.save();
    g.beginPath(); g.roundRect(x,y,w,h,Math.min(w,h)*.28); g.clip();
    g.drawImage(image.stol,0,from,640,clamp(6,640*h/w,600-from),x,y,w,h);
    g.fillStyle = shade; g.fillRect(x,y,w,h);
    g.restore();
  }
  function crate(g,v,spec,holes) {
    const {x,y,w,d,h,t} = chest(spec);
    blot(g,v,.16,.7,()=>{ g.beginPath(); g.roundRect(x-t*1.6,y-t,w+t*3.2,d+t*2.4,t); });
    if (holes) return tray(g,v,spec);
    // Tylna ścianka w cieniu i jaśniejsze dno: widać, że klocki z tylnego rzędu stoją, a nie wiszą.
    plank(g,x,y,w,d,grad(g,[0,y],[0,y+d],"#170a1cb0","#170a1c50"),300);
    plank(g,x,y-h,w,h,"#170a1cc8",90);
    plank(g,x-t,y-h-t*.8,w+2*t,t*.9,grad(g,[0,y-h-t],[0,y-h],"#fff4","#3a1c0a30"),90);
    for (const sx of [x-t,x+w]) plank(g,sx,y-h-t*.8,t,d+t*.8,grad(g,[sx,0],[sx+t,0],"#fff3","#3a1c0a60"),200);
  }
  function crateFront(g,v,spec) {
    const {x,y,w,d,h,t} = chest(spec), top = y+d-h;
    pixels(g,v);
    plank(g,x-t,top,w+2*t,h+t*.5,grad(g,[0,top],[0,top+h],"#fff5","#fff1","#3a1c0a80"),330);
  }
  // Taca ma tyle dołków, ile klocków trzeba zabrać: liczbę widać bez czytania.
  function tray(g,v,spec) {
    const {a,count} = spec, {x,y,w,d,h,t} = chest(spec), top = y-h*.35;
    plank(g,x-t,top+d-t,w+2*t,h*.7+t,"#3a1c0a66",330);
    plank(g,x-t,top-t,w+2*t,d+t*1.4,"#fff2",0);
    for (let k=0;k<count;k++) {
      const [sx,sy] = slot(spec,k), b = a*.88;
      g.fillStyle = "#2a1420"; g.beginPath(); g.roundRect(sx-b/2,sy-b*S/2-h*.35,b,b*S,a*.1); g.fill();
      g.fillStyle = grad(g,[0,sy-b*S/2-h*.35],[0,sy+b*S/2-h*.35],"#0009","#0000"); g.fill();
      g.strokeStyle = "#ffe9c0a0"; g.lineWidth = 1.5; g.stroke();
    }
  }
  // Środek podstawy k-tego klocka. W pudełku pierwsze miejsca są z przodu i pośrodku, następne coraz bliżej brzegów.
  // Taca zapełnia się od tyłu, żeby klocki nie zasłaniały wolnych dołków.
  const slot = ({x,y,a,cols,count,rows,tray},k) => {
    const line = Math.floor(k/cols), here = Math.min(cols,count-line*cols), mid = (here-1)/2;
    const across = Array.from({length:here},(_,i)=>i).sort((p,q)=>Math.abs(p-mid)-Math.abs(q-mid))[k%cols];
    return [x+(.12+(cols-here)/2+.5+across)*a,y+(.1+.5+(tray ? line : rows-1-line))*S*a];
  };

  function paint(g,{W,H,v,crate:box},{sides,plan:above,dark,holes}) {
    floor(g,v,W,H,dark);
    for (const side of sides) screen(g,v,side,!dark);
    if (!dark) for (const side of sides) beam(g,v,side);
    if (above) pendant(g,v,!dark);
    stand(g,v);
    for (const side of sides) lamp(g,v,side,!dark);
    crate(g,v,box,holes);
  }

  /* ---------- ekrany: cień, obrys, ślady ---------- */
  const R = 36;
  let soft;
  // Cień: suma prostokątów o miękkim brzegu, narysowana na papierze.
  function shadow(g,v,side,rects,alpha) {
    if (!rects.length || alpha<=0) return;
    soft ??= sheet(2*WIDE*R,(TALL-LOW)*R);
    const s = soft.getContext("2d");
    s.setTransform(1,0,0,1,0,0);
    s.clearRect(0,0,soft.width,soft.height);
    s.filter = "blur(1.6px)";
    s.fillStyle = INK;
    s.setTransform(R,0,0,-R,WIDE*R,TALL*R);
    s.beginPath();
    for (const [u0,u1,w0,w1] of rects) s.rect(u0,w0,u1-u0,w1-w0);
    s.fill();
    s.filter = "none";
    g.globalAlpha = alpha;
    side==="A" ? plane(g,v,at(v,-WIDE,-FAR,TALL),CL,SL*S,0,C) : plane(g,v,at(v,-FAR,-WIDE,TALL),-SL,CL*S,0,C);
    g.drawImage(soft,0,0,2*WIDE,TALL-LOW);
    g.globalAlpha = 1;
  }
  function grid(g,v,side,n) {
    wall(g,v,side);
    g.strokeStyle = "#2b1b3d24"; g.lineWidth = .022;
    g.beginPath();
    for (let w=1;w<=3;w++) { g.moveTo(-WIDE,w); g.lineTo(WIDE,w); }
    for (let u=-n/2;u<=n/2;u++) { g.moveTo(u,0); g.lineTo(u,TALL); }
    g.stroke();
  }
  // Zamknięty kształt dla każdej grupy stojących obok siebie kolumn.
  function roofline(g,list) {
    const n = list.length;
    g.beginPath();
    for (let i=0;i<n;i++) {
      if (!list[i] || list[i-1]) continue;
      g.moveTo(i-n/2,0);
      for (let k=i;list[k];k++) { g.lineTo(k-n/2,list[k]); g.lineTo(k-n/2+1,list[k]); if (!list[k+1]) g.lineTo(k-n/2+1,0); }
      g.closePath();
    }
  }
  function outline(g,v,side,list,gold) {
    wall(g,v,side);
    roofline(g,list);
    if (gold) { g.fillStyle = "#ffbf35d0"; g.fill(); }
    g.lineJoin = g.lineCap = "round";
    g.strokeStyle = "#fffffff0"; g.lineWidth = .2; g.stroke();
    g.strokeStyle = LAMP[side].line; g.lineWidth = .1; g.stroke();
  }
  // Plan z góry leży na stole i nie obraca się z budowlą, bo świeci go lampa pod sufitem.
  function plot(g,v,T,n,light) {
    flat(g,v,0,0);
    if (light) {
      g.fillStyle = glowing(g,0,0,2.3,`rgba(${LAMP.T.beam},${.42*light})`,`rgba(${LAMP.T.beam},${.2*light})`,`rgba(${LAMP.T.beam},0)`);
      g.beginPath(); g.arc(0,0,2.3,0,TAU); g.fill();
    }
    const has = (r,c) => r>=0 && c>=0 && r<n && c<n && T[r*n+c];
    g.beginPath();
    for (let r=0;r<=n;r++) for (let c=0;c<=n;c++) {
      const x = c-n/2, y = r-n/2;
      if (c<n && !!has(r-1,c)!==!!has(r,c)) { g.moveTo(x,y); g.lineTo(x+1,y); }
      if (r<n && !!has(r,c-1)!==!!has(r,c)) { g.moveTo(x,y); g.lineTo(x,y+1); }
    }
    g.lineCap = "round";
    g.strokeStyle = "#fffffff0"; g.lineWidth = .2; g.stroke();
    g.strokeStyle = LAMP.T.line; g.lineWidth = .1; g.stroke();
  }
  // Ślad próby: przez lukę bije światło, a wystający cień jest zakreskowany.
  function mark(g,v,n,{side,i,w,gap},pulse) {
    if (side==="T") {
      flat(g,v,0,0);
      g.translate(i%n-n/2+.5,Math.floor(i/n)-n/2+.5);
    } else {
      wall(g,v,side);
      g.translate(i-n/2+.5,w+.5);
    }
    if (gap) {
      g.fillStyle = glowing(g,0,0,.62,"#fffde0",`rgba(255,214,64,${.75+.25*pulse})`,"#ffd64000");
      g.fillRect(-.62,-.62,1.24,1.24);
    } else {
      g.save();
      g.beginPath(); g.rect(-.47,-.47,.94,.94); g.clip();
      g.strokeStyle = `rgba(255,92,70,${.7+.3*pulse})`; g.lineWidth = .13;
      g.beginPath();
      for (let k=-1;k<=1;k+=.29) { g.moveTo(k-.5,-.5); g.lineTo(k+.5,.5); }
      g.stroke();
      g.restore();
    }
    g.setLineDash([.16,.12]);
    g.lineCap = "butt";
    g.strokeStyle = gap ? "#d98a00" : "#ff4a34"; g.lineWidth = .07;
    g.strokeRect(-.44,-.44,.88,.88);
    g.setLineDash([]);
  }
  function ring(g,v,n,{side,i,w},pulse) {
    if (side==="T") { flat(g,v,0,0); g.translate(i%n-n/2+.5,Math.floor(i/n)-n/2+.5); }
    else { wall(g,v,side); g.translate(i-n/2+.5,w+.5); }
    g.beginPath(); g.arc(0,0,.5+.12*pulse,0,TAU);
    g.strokeStyle = "#fff"; g.lineWidth = .2; g.stroke();
    g.strokeStyle = "#ffb400"; g.lineWidth = .12; g.stroke();
  }

  // Po wygranej po dachu przechodzi cień kota i siada na najwyższej wieży. t: od 0 (wchodzi) do 1 (siedzi).
  function cat(g,v,list,t,now) {
    const n = list.length, best = list.indexOf(Math.max(...list)), end = best-n/2+.5, from = -WIDE-.35, x = from+(end-from)*t;
    const roof = u => { const i = Math.floor(u+n/2); return i>=0 && i<n ? list[i] : 0; };
    // Skok zaczyna się tuż przed krawędzią wieży i kończy tuż za nią.
    const near = Math.round(x+n/2)-n/2, k = clamp(0,(x-near)/.5+.5,1), low = roof(near-.5), high = roof(near+.5), sits = t>=1;
    const y = low+(high-low)*ease(k)+(low!==high ? Math.sin(Math.PI*k)*.28 : 0), step = Math.sin(x*22)*.07;
    g.save();
    wall(g,v,"A");
    g.beginPath(); g.rect(-WIDE,LOW,2*WIDE,TALL-LOW); g.clip();
    g.translate(x,y+.04);
    g.scale(.84,.84);
    g.fillStyle = g.strokeStyle = "#2b1b3de8";
    g.lineCap = g.lineJoin = "round";
    const oval = (cx,cy,rx,ry,turn=0) => { g.beginPath(); g.ellipse(cx,cy,rx,ry,turn,0,TAU); g.fill(); };
    const line = (w,...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0],p[1]); p.length===4 ? g.lineTo(p[2],p[3]) : g.quadraticCurveTo(p[2],p[3],p[4],p[5]); g.stroke(); };
    const [hx,hy] = sits ? [.05,.5] : [.28,.38];
    oval(hx,hy,.12,.105);
    for (const dx of [-.07,.07]) { g.beginPath(); g.moveTo(hx+dx-.055,hy+.06); g.lineTo(hx+dx*1.25,hy+.19); g.lineTo(hx+dx+.055,hy+.06); g.fill(); }
    if (sits) {
      oval(-.02,.21,.17,.22);
      line(.07,-.12,.05,-.42,.0,-.4,.2+Math.sin(now/260)*.05);
    } else {
      oval(0,.25,.27,.115);
      line(.06,-.24,.3,-.42,.34,-.44,.56);
      for (const [dx,s] of [[-.17,1],[-.1,-1],[.13,-1],[.2,1]]) line(.06,dx,.2,dx+step*s,.02);
    }
    g.restore();
  }

  /* ---------- stół i klocki ---------- */
  function disc(g,v,turn,n) {
    flat(g,v,0,turn);
    g.save();
    g.beginPath(); g.arc(0,0,DISC,0,TAU); g.clip();
    g.drawImage(image.stol,-DISC,-DISC,2*DISC,2*DISC);
    g.restore();
    g.lineWidth = .06; g.strokeStyle = "#fff0cf90"; g.beginPath(); g.arc(0,0,DISC-.05,0,TAU); g.stroke();
    // Kołki na brzegu: po nich widać, że stół się kręci.
    for (let i=0;i<8;i++) {
      const b = i*TAU/8, x = Math.cos(b)*(DISC-.24), y = Math.sin(b)*(DISC-.24);
      g.fillStyle = "#3a1c0a80"; g.beginPath(); g.arc(x+.02,y+.03,.1,0,TAU); g.fill();
      g.fillStyle = "#ffe9bd"; g.beginPath(); g.arc(x,y,.08,0,TAU); g.fill();
    }
    g.fillStyle = "#4a240f"; g.beginPath(); g.roundRect(-n/2-.07,-n/2-.07,n+.14,n+.14,.12); g.fill();
    for (let r=0;r<n;r++) for (let c=0;c<n;c++) {
      g.fillStyle = (r+c)%2 ? "#f0d3a0" : "#fbe8c2";
      g.beginPath(); g.roundRect(c-n/2+.035,r-n/2+.035,.93,.93,.09); g.fill();
    }
  }
  // Wieże w układzie pokoju. rest: klocki, które już stoją, bez tych w locie i w palcach.
  function towers({cells},angle,flights,held) {
    const n = Math.sqrt(cells.length), half = (n-1)/2, c = Math.cos(angle), s = Math.sin(angle);
    return cells.map((ids,i)=>{
      const u = i%n-half, t = Math.floor(i/n)-half, x = u*c-t*s, y = u*s+t*c;
      const rest = ids.filter(id=>!flights?.has(id) && id!==held?.id);
      return {i,u,t,x,y,ids,rest,h:rest.length,near:x*SL+y*CL};
    }).sort((p,q)=>p.near-q.near);
  }
  const skin = (id,nr) => id+nr*3;
  let shaken;
  const shake = what => { shaken = {what,from:performance.now()}; };
  const shaking = () => !!shaken && performance.now()-shaken.from<280;

  function draw(g,view,s) {
    const {v,crate:box} = view, {board,round,angle,light,held,flights,now} = s, n = board.size, psi = LOOK+angle;
    const list = towers(round,angle,flights,held), byCell = new Map(list.map(q=>[q.i,q]));
    const pulse = s.calm ? 1 : .5+.5*Math.sin(now/170);
    const wobble = what => !s.calm && shaken?.what===what && now-shaken.from<280 ? Math.sin((now-shaken.from)/16)*3.2*(1-(now-shaken.from)/280) : 0;
    pixels(g,v);
    g.clearRect(0,0,view.W,view.H);

    /* gdzie są klocki w locie */
    const slotPlace = k => { const [x,y] = slot(box,k); return {x,y,psi:tilt(k),size:box.a/v.a}; };
    const cellPlace = (i,z) => { const q = byCell.get(i), [x,y] = at(v,q.x,q.y,z); return {x,y,psi,size:1,q,z}; };
    const place = ref => ref.slot!==undefined ? slotPlace(ref.slot) : ref.cell!==undefined ? cellPlace(ref.cell,ref.level) : {psi,size:1,...ref};
    const air = [];
    const mix = (p,q,t,lift=0) => ({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t-Math.sin(Math.PI*t)*lift,psi:p.psi+(q.psi-p.psi)*t,size:p.size+(q.size-p.size)*t});
    for (const [id,f] of flights) {
      const i = round.cells.findIndex(ids=>ids.includes(id)), from = place(f.from);
      if (i<0) { air.push({id,...mix(from,slotPlace(round.box.indexOf(id)),ease(f.t),.8*v.a)}); continue; }
      const level = round.cells[i].indexOf(id);
      if (f.from.x!==undefined) { air.push({id,...mix(from,cellPlace(i,level),f.t*f.t),i,z:level}); continue; }
      // Ze skrzynki klocek nadlatuje nad pole, a potem spada.
      if (f.t<.55) air.push({id,...mix(from,cellPlace(i,level+1.7),ease(f.t/.55),.9*v.a)});
      else { const k = (f.t-.55)/.45, z = level+1.7*(1-k*k); air.push({id,...cellPlace(i,z),i,z,falls:true}); }
    }
    const target = held?.aim!==undefined ? byCell.get(held.aim) : undefined;

    /* cienie */
    const half = (Math.abs(Math.cos(angle))+Math.abs(Math.sin(angle)))/2;
    const solid = list.filter(q=>q.h).map(q=>({x:q.x,y:q.y,z0:0,z1:q.h}));
    for (const a of air) if (a.falls) solid.push({x:a.q.x,y:a.q.y,z0:a.z,z1:a.z+1});
    if (target) solid.push({x:target.x,y:target.y,z0:target.h+.6,z1:target.h+1.6});
    const sides = board.B ? ["A","B"] : ["A"];
    for (const side of sides) {
      shadow(g,v,side,solid.map(b=>{ const u = side==="A" ? b.x : b.y; return [u-half,u+half,b.z0,Math.min(b.z1,TALL)]; }),.82*light);
      grid(g,v,side,n);
      for (const m of round.marks) if (m.side===side) mark(g,v,n,m,pulse);
      outline(g,v,side,board[side],s.won);
    }
    if (s.tip?.wall && s.tip.wall.side!=="T") ring(g,v,n,s.tip.wall,pulse);
    if (s.won) cat(g,v,board.A,s.calm ? 1 : clamp(0,(now-s.won)/1900,1),now);
    if (s.glow>0) {
      // Błysk wielkiej lampy na obu ekranach.
      for (const side of sides) { wall(g,v,side); g.fillStyle = `rgba(255,255,255,${.6*s.glow*s.glow})`; g.fillRect(-WIDE,LOW,2*WIDE,TALL-LOW); }
    }

    /* stół */
    const sway = wobble("table");
    if (sway) { v.cx += sway*.4; }
    disc(g,v,angle,n);
    // Smuga cienia na blacie prowadzi od wieży prosto do jej cienia na ekranie.
    if (light) for (const side of sides) {
      flat(g,v);
      g.save();
      g.beginPath(); g.arc(0,0,DISC-.02,0,TAU); g.clip();
      g.beginPath();
      for (const {x,y,z0} of solid) if (!z0) side==="A" ? g.rect(x-half,-DISC,2*half,y+DISC) : g.rect(-DISC,y-half,x+DISC,2*half);
      g.fillStyle = `rgba(43,27,61,${.24*light})`; g.fill();
      g.restore();
    }
    for (const q of list) if (q.h) {
      // Miękki cień pod wieżą.
      flat(g,v,0,angle);
      g.fillStyle = "#3a1c0a38"; g.beginPath(); g.roundRect(q.u-.58,q.t-.58,1.16,1.16,.16); g.fill();
    }
    if (board.T) {
      plot(g,v,board.T,n,light);
      for (const m of round.marks) if (m.side==="T") mark(g,v,n,m,pulse);
      if (s.tip?.wall?.side==="T") ring(g,v,n,s.tip.wall,pulse);
    }

    /* światło na ściankach: promień do lampy przez sąsiednie pola */
    const high = (u,t) => { const m = (n-1)/2, c = Math.round(u+m), r = Math.round(t+m); return c<0 || r<0 || c>=n || r>=n ? 0 : byCell.get(r*n+c).h; };
    const ways = {A:[Math.sin(angle),Math.cos(angle)],B:[Math.cos(angle),-Math.sin(angle)]};
    const free = (q,z,[du,dt]) => {
      let out = 0;
      for (const side of [-.3,0,.3]) {
        let open = 1;
        for (let i=.56;i<3.6;i+=.14) if (high(q.u+du*i-dt*side,q.t+dt*i+du*side)>z) { open = 0; break; }
        out += open/3;
      }
      return out;
    };
    const skinLight = (q,z,top) => ({
      side(k) {
        const nu = Math.cos(k*Math.PI/2), nt = Math.sin(k*Math.PI/2);
        const by = side => !sides.includes(side) || !light ? 0 : light*Math.max(0,nu*ways[side][0]+nt*ways[side][1])*(q ? free(q,z,ways[side]) : 1);
        const A = by("A"), B = by("B"), lit = Math.min(1,A+B);
        return [.62-.12*light-.5*lit,lit>.02 ? (A>B ? `rgba(255,170,60,${.16*A})` : `rgba(90,160,255,${.2*B})`) : ""];
      },
      top:[(top ? .08 : .4)+.32*(1-light),board.T && light && top ? `rgba(214,130,255,${.16*light})` : ""]
    });
    for (const q of list) {
      const dx = wobble(q.i);
      q.rest.forEach((id,k)=>{
        const z = q.ids.indexOf(id), [px,py] = at(v,q.x,q.y,z);
        cube(g,v,px+dx,py,psi,skin(id,board.id),skinLight(q,z,k===q.h-1));
      });
      const hot = s.aim===q.i || s.tip?.cell===q.i || held?.aim===q.i;
      if (hot) highlight(g,v,q,angle,s.tip?.cell===q.i ? pulse : 1);
      for (const a of air) if (a.i===q.i) cube(g,v,a.x,a.y,a.psi,skin(a.id,board.id),skinLight(q,a.z,true));
    }
    if (sway) v.cx -= sway*.4;

    /* skrzynka */
    const jump = wobble("box");
    for (const k of [...round.box.keys()].sort((p,q)=>slot(box,p)[1]-slot(box,q)[1])) {
      const id = round.box[k];
      if (id===null || flights.has(id) || held?.id===id) continue;
      const p = slotPlace(k), up = s.chosen===k ? .28*box.a : 0;
      pixels(g,v);
      g.fillStyle = "#12061a66"; g.beginPath(); g.ellipse(p.x+jump,p.y+.06*box.a,.62*box.a,.47*box.a,0,0,TAU); g.fill();
      cube(g,v,p.x+jump,p.y-up+(board.take ? .1*box.a : 0),p.psi,skin(id,board.id),{size:p.size,side:()=>[.26+.3*(1-light)],top:[.05+.3*(1-light),s.chosen===k ? "#fff4" : ""]});
    }
    if (!board.take) crateFront(g,v,box);
    else if (wobble("holes")) holesGlow(g,v,round,box,pulse);

    /* w powietrzu i w palcach */
    for (const a of air) if (a.i===undefined) cube(g,v,a.x,a.y,a.psi,skin(a.id,board.id),{...skinLight(undefined,9,true),size:a.size});
    if (held) cube(g,v,held.x,held.y,psi,skin(held.id,board.id),{...skinLight(undefined,9,true),size:1.04});
    if (s.lead) hand(g,view,s,byCell);
    pixels(g,v);
  }
  const ease = t => t*t*(3-2*t);
  // Klocki w skrzynce leżą odrobinę krzywo, jak odłożone ręką.
  const tilt = k => [.07,-.05,.03,-.08,.05,-.03,.08,-.06,.02,-.04][k%10];
  function highlight(g,v,q,angle,alpha) {
    plane(g,v,at(v,q.x,q.y,q.h),Math.cos(LOOK+angle),Math.sin(LOOK+angle)*S,-Math.sin(LOOK+angle),Math.cos(LOOK+angle)*S);
    g.beginPath(); g.roundRect(-.5,-.5,1,1,.1);
    g.fillStyle = `rgba(255,214,60,${.55*alpha})`; g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = .1; g.stroke();
    g.strokeStyle = "#ffb400"; g.lineWidth = .05; g.stroke();
  }
  function holesGlow(g,v,round,box,pulse) {
    pixels(g,v);
    round.box.forEach((id,k)=>{
      if (id!==null) return;
      const [x,y] = slot(box,k);
      g.strokeStyle = `rgba(255,212,60,${.4+.6*pulse})`; g.lineWidth = 4;
      g.beginPath(); g.roundRect(x-box.a*.44,y-box.a*.44*S-box.a*.13,box.a*.88,box.a*.88*S,8); g.stroke();
    });
  }
  // Dłoń pokazuje gest na planszy, która uczy czegoś nowego. Znika przy pierwszym ruchu.
  function hand(g,view,{board,round,now,calm},byCell) {
    const {v,crate:box} = view, t = calm ? .5 : (now/2600)%1, e = ease(clamp(0,(t-.18)/.52,1));
    let p, q;
    if (board.lead==="put") {
      const cell = byCell.get(1) ?? byCell.get(0);
      p = slot(box,round.box.findIndex(id=>id!==null)); q = at(v,cell.x,cell.y,0);
    } else if (board.lead==="take") {
      const top = [...byCell.values()].at(-1);
      p = at(v,top.x,top.y,top.h); q = slot(box,0);
    } else if (board.lead==="move") {
      // Z najwyższej wieży na najniższe pole: sam gest, nie rozwiązanie.
      const list = [...byCell.values()].sort((m,k)=>m.h-k.h), low = list[0], top = list.at(-1);
      p = at(v,top.x,top.y,top.h); q = at(v,low.x,low.y,low.h);
    } else {
      p = [v.cx-2.1*v.a,v.cy+1.1*v.a]; q = [v.cx+2.1*v.a,v.cy+1.1*v.a];
    }
    const bow = board.lead==="turn" ? 1.1*v.a : -.4*v.a;
    const x = p[0]+(q[0]-p[0])*e, y = p[1]+(q[1]-p[1])*e+Math.sin(Math.PI*e)*bow, down = t>.12 && t<.8;
    pixels(g,v);
    g.globalAlpha = calm ? 1 : Math.min(1,t*9,(1-t)*7);
    g.translate(x-10,y-4);
    g.scale(down ? .94 : 1.04,down ? .94 : 1.04);
    const path = new Path2D("M15 30V9q0 -6 5 -6t5 6v14l12 3q7 2 6 9l-2 9q-1 7 -8 7H22q-5 0 -8 -5L5 33q-3 -5 1 -7t7 2z");
    g.fillStyle = "#fff"; g.strokeStyle = INK; g.lineWidth = 2.4; g.lineJoin = "round";
    g.shadowColor = "#0008"; g.shadowBlur = 10; g.fill(path); g.shadowColor = "transparent"; g.stroke(path);
    g.lineWidth = 1.5; g.stroke(new Path2D("M25 23v8M31 25v7M37 27v6"));
    g.globalAlpha = 1;
  }

  /* ---------- dotyk ---------- */
  // Punkt ekranu na wysokości z, w układzie obracającego się stołu.
  function under({v},angle,x,y,z) {
    const X = (x-v.cx)/v.a, Y = ((y-v.cy)/v.a+z*C)/S, c = Math.cos(LOOK+angle), s = Math.sin(LOOK+angle);
    return [X*c+Y*s,Y*c-X*s];
  }
  // Co widać w tym miejscu: od wież najbliższych patrzącemu do najdalszych. Drugi przebieg wybacza chybienie o kilka pikseli.
  function tower(view,round,angle,x,y) {
    const list = towers(round,angle).reverse();
    for (const room of [.5,.66]) for (const q of list) for (let z=q.h;z>=0;z-=room===.5 ? .1 : 9) {
      const [u,t] = under(view,angle,x,y,z);
      if (Math.abs(u-q.u)<=room && Math.abs(t-q.t)<=room) return q;
    }
  }
  function hit(view,round,angle,x,y) {
    const {crate:box} = view, c = chest(box), m = box.a*.2;
    if (x>c.x-m && x<c.x+c.w+m && y>c.y-c.h-m*2 && y<c.y+c.d+m) {
      let best, far = Infinity;
      round.box.forEach((id,k)=>{
        if (id===null) return;
        const [sx,sy] = slot(box,k), d = Math.hypot(x-sx,(y-sy+box.a*C*.8));
        if (d<far) { far = d; best = k; }
      });
      return best!==undefined && far<box.a*1.1 ? {kind:"box",slot:best} : {kind:"crate"};
    }
    const q = tower(view,round,angle,x,y);
    if (q) return {kind:q.h ? "cube" : "cell",cell:q.i};
    const {v} = view, lamps = [at(v,0,FAR+.8,.5),at(v,FAR+.8,0,.5),at(v,0,0,PEND+.2)];
    return {kind:lamps.some(([lx,ly])=>Math.hypot(x-lx,y-ly)<.85*v.a) ? "lamp" : "room"};
  }
  // Pole, nad którym wisi trzymany klocek: najbliższy widoczny czubek wieży, na którym jest jeszcze miejsce.
  function target(view,round,angle,held) {
    const {v} = view, seen = {cells:round.cells.map(ids=>ids.filter(id=>id!==held.id))};
    let best, near = 1;
    for (const q of towers(seen,angle)) {
      const [x,y] = at(v,q.x,q.y,q.h), d = Math.hypot((held.x-x)/(v.a*.95),(held.y-y)/(v.a*.8));
      if (q.h<3 && d<near && tower(view,seen,angle,x,y)?.i===q.i) { near = d; best = q.i; }
    }
    return best;
  }
  // O ile obraca stół palec idący z punktu do punktu.
  function twist({v},[x0,y0],[x1,y1]) {
    const X = (x0-v.cx)/v.a, Y = (y0-v.cy)/v.a/S, dX = (x1-x0)/v.a, dY = (y1-y0)/v.a/S;
    return (X*dY-Y*dX)/Math.max(X*X+Y*Y,1.7);
  }

  /* ---------- przyciski i obrazki ---------- */
  function fresh(canvas,w,h) {
    const c = canvas ?? document.createElement("canvas"), d = 2;
    c.width = w*d; c.height = h*d;
    c.style.width = w+"px"; c.style.height = h+"px";
    const g = c.getContext("2d");
    g.scale(d,d);
    return [c,g];
  }
  // Wielka lampa z przodu: szkło z kręgami i promienie, które zapalają się razem z nią.
  function button(canvas,size,on) {
    const [,g] = fresh(canvas,size,size), m = size/2, r = size*.27;
    g.translate(m,m);
    g.fillStyle = "#1a1030"; g.beginPath(); g.arc(0,0,m*.97,0,TAU); g.fill();
    g.fillStyle = grad(g,[0,-m],[0,m],"#8068a8","#45306a"); g.beginPath(); g.arc(0,0,m*.92,0,TAU); g.fill();
    g.fillStyle = grad(g,[0,-m],[0,m],"#4d3875","#35245a"); g.beginPath(); g.arc(0,0,m*.82,0,TAU); g.fill();
    if (on) { g.fillStyle = glowing(g,0,0,m*.82,"#fff2a8","#ffc93fc0","#ffc93f00"); g.beginPath(); g.arc(0,0,m*.82,0,TAU); g.fill(); }
    g.strokeStyle = on ? "#fff6c8" : "#ffd34d"; g.lineWidth = size*.045; g.lineCap = "round";
    for (let i=0;i<12;i++) {
      const c = Math.cos(i*TAU/12), s = Math.sin(i*TAU/12), from = size*.325, to = size*(i%2 ? .35 : .375);
      g.beginPath(); g.moveTo(c*from,s*from); g.lineTo(c*to,s*to); g.stroke();
    }
    g.fillStyle = grad(g,[0,-r],[0,r],"#fff6e0","#a98556"); g.beginPath(); g.arc(0,0,r,0,TAU); g.fill();
    g.fillStyle = on ? glowing(g,0,0,r,"#ffffff","#fff3a0","#ffc02e") : glowing(g,-r*.15,-r*.2,r,"#ffe58c","#f2b632","#b87a16");
    g.beginPath(); g.arc(0,0,r*.88,0,TAU); g.fill();
    g.strokeStyle = on ? "#ffffffc0" : "#fff5cf80"; g.lineWidth = size*.014;
    for (const k of [.3,.52,.72]) { g.beginPath(); g.arc(0,0,r*k,0,TAU); g.stroke(); }
    g.fillStyle = "#ffffffc0"; g.beginPath(); g.ellipse(-r*.36,-r*.44,r*.28,r*.14,-.6,0,TAU); g.fill();
  }
  // Mały obrazek samej budowli albo pustego stołu.
  function portrait(cells,angle,h,nr=0) {
    const n = Math.sqrt(cells.length), tall = Math.max(0,...cells.map(c=>c.length)), wide = tall ? n*1.44 : 2*DISC+.1;
    const a = h/(wide*S+(tall ? tall*C : THICK*C)+.1), [c,g] = fresh(undefined,Math.ceil(wide*a),h), v = {a,d:2,cx:wide*a/2,cy:h-wide/2*S*a-(tall ? 1 : THICK*C*a)};
    if (!tall) {
      stand(g,v);
      disc(g,v,angle,n);
    }
    for (const q of towers({cells},angle)) q.ids.forEach((id,z)=>cube(g,v,...at(v,q.x,q.y,z),LOOK+angle,skin(id,nr),{side:k=>[k%2 ? .12 : .3],top:[.03]}));
    return c;
  }
  // Karta „zbuduj to naprawdę”: prawdziwa latarka stoi blisko, więc cień na ścianie jest większy od budowli.
  function homely(canvas,w,h,cells,angle,nr) {
    const [,g] = fresh(canvas,w,h), n = Math.sqrt(cells.length), a = Math.min(w/9,h/8.4), v = {a,d:2,cx:w*.6,cy:h*.72};
    const base = h*.52, far = RULES.shadows(RULES.turned(cells.map(c=>c.length),Math.round(angle/(TAU/4)))).A, k = Math.min(1.45*a,base*.29), left = w*.62-n*k/2;
    g.fillStyle = grad(g,[0,0],[0,base],"#3a2d63","#57478a"); g.fillRect(0,0,w,base);
    g.fillStyle = glowing(g,w*.62,base*.62,w*.42,"#fff3c9","#ffdf92","#ffdf9200"); g.fillRect(0,0,w,base);
    g.filter = "blur(3px)";
    g.fillStyle = "#2b1b3dd8";
    g.beginPath(); far.forEach((high,i)=>g.rect(left+i*k,base-high*k,k,high*k+9)); g.fill();
    g.filter = "none";
    g.fillStyle = grad(g,[0,base],[0,h],"#7a5236","#a97a50"); g.fillRect(0,base,w,h-base);
    g.strokeStyle = "#5b3a2540"; g.lineWidth = 2;
    for (let i=-6;i<12;i++) { g.beginPath(); g.moveTo(w*.6+(i-3)*w*.09,base); g.lineTo(w*.6+(i-3)*w*.2,h); g.stroke(); }
    // Światło latarki leży na podłodze, a cień biegnie po niej od budowli i dopiero na ścianie staje pionowo.
    g.save();
    g.beginPath(); g.rect(0,base,w,h-base); g.clip();
    g.filter = "blur(5px)";
    g.fillStyle = grad(g,[w*.18,h*.85],[w*.8,base],"#ffe9a0c0","#ffe08a70"); shape(g,[[w*.16,h*.82],[left-k*.7,base],[left+(n+.7)*k,base],[w*.2,h*.9]]); g.fill();
    g.fillStyle = "#1c102a90"; shape(g,[[v.cx-n*.72*a,v.cy],[v.cx,v.cy+n*.56*a],[v.cx+n*.72*a,v.cy],[left+n*k,base-9],[left,base-9]]); g.fill();
    g.restore();
    for (const q of towers({cells},angle)) q.ids.forEach((id,z)=>{
      const [x,y] = at(v,q.x,q.y,z);
      cube(g,v,x,y,LOOK+angle,skin(id,nr),{side:i=>[i%2 ? .1 : .3],top:[.03]});
    });
    // Latarka.
    g.setTransform(2,0,0,2,0,0);
    g.translate(w*.15,h*.86); g.rotate(-.46); g.scale(a/30,a/30);
    g.fillStyle = "#1c102a40"; g.beginPath(); g.ellipse(-14,20,44,8,.2,0,TAU); g.fill();
    g.fillStyle = grad(g,[0,-13],[0,13],"#ff8a70","#d8402f","#8f2320"); g.beginPath(); g.roundRect(-58,-11,52,22,7); g.fill();
    g.fillStyle = grad(g,[0,-19],[0,19],"#f4f0ff","#a79cc0","#6a5f86"); g.beginPath(); g.moveTo(-10,-11); g.lineTo(8,-19); g.lineTo(16,-19); g.lineTo(16,19); g.lineTo(8,19); g.lineTo(-10,11); g.fill();
    g.fillStyle = "#fff6c4"; g.beginPath(); g.ellipse(16,0,5,18,0,0,TAU); g.fill();
    g.fillStyle = "#ffe07a"; g.beginPath(); g.roundRect(-38,-14,14,6,3); g.fill();
  }
  // Mały obrazek rozdziału: ile świeci lamp i co się robi z klockami.
  function badge(chapter,h) {
    const w = h*1.24, [c,g] = fresh(undefined,w,h), a = h/4.6, v = {a,d:2,cx:w/2,cy:h*.7}, dark = chapter===5;
    const pane = (side,u0,u1,w0,w1) => (side==="A" ? [[u0,w0],[u1,w0],[u1,w1],[u0,w1]].map(([u,z])=>at(v,u,-1.25,z)) : [[u0,w0],[u1,w0],[u1,w1],[u0,w1]].map(([u,z])=>at(v,-1.25,u,z)));
    for (const side of chapter<2 ? ["A"] : ["B","A"]) {
      g.fillStyle = LAMP[side].frame; shape(g,pane(side,-1.05,1.15,-.1,2.5)); g.fill();
      g.fillStyle = dark ? "#5d5788" : LAMP[side].paper[0]; shape(g,pane(side,-.8,.9,.15,2.25)); g.fill();
      if (!dark) { g.fillStyle = "#4b3d63"; shape(g,pane(side,-.35,.45,.15,1.15)); g.fill(); }
    }
    if (chapter===4) { g.fillStyle = LAMP.T.frame; g.beginPath(); g.arc(v.cx,h*.2,a*.62,Math.PI,TAU); g.fill(); g.fillStyle = "#e8c4ff90"; shape(g,[[v.cx-a*.5,h*.2],[v.cx+a*.5,h*.2],[v.cx+a,h*.66],[v.cx-a,h*.66]]); g.fill(); }
    const blocks = [[[0,0,0]],[[-.5,-.5,0],[.5,-.5,0],[-.5,.5,0]],[[0,0,0],[0,0,1]],[[0,0,0]],[[0,0,0]],[[0,0,0],[0,0,1]],[[0,0,0],[0,0,1.7]]][chapter];
    blocks.forEach(([x,y,z],i)=>cube(g,v,...at(v,x*1.05,y*1.05,z),LOOK,[0,3,1][i%3]+(chapter===3 ? 5 : 0),{side:k=>[(k%2 ? .1 : .3)+(dark ? .25 : 0)],top:[dark ? .28 : .03]}));
    return c;
  }
  return {plan,paint,draw,hit,target,twist,shake,shaking,button,portrait,homely,badge};
})();
