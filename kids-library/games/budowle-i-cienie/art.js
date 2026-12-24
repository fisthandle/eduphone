"use strict";
// Rysunek: rzut równoległy z góry, drewniane klocki, obrotowy stół, ekrany z cieniami i lampy.
// 1 jednostka to bok klocka. x rośnie wzdłuż ekranu A (z tyłu po prawej), y wzdłuż ekranu B (z tyłu po lewej), z w górę.
// Drewno: zdjęcia Poly Haven na licencji CC0 (cherry_veneer, silver_oak_veneer_01, oak_veneer_01, oak_veneer_03, wood_floor).
const ART = (() => {
  const LOOK = Math.PI/4, TILT = 48*Math.PI/180;
  const CL = Math.cos(LOOK), SL = Math.sin(LOOK), S = Math.sin(TILT), C = Math.cos(TILT);
  const FAR = 3.4, WIDE = 1.75, RIM = .15, TALL = 3.62, DISC = 2.35, LEG = .6;
  const INK = "#2b1b3d";
  // Kolor lampy, ramy i obrysu. Każda lampa ma swój ekran w tym samym kolorze.
  const LAMP = {
    A:{line:"#e0620d", frame:"#f08a24", dark:"#a24d0e", paper:["#fffaf0","#ffe3ad"], beam:"255,196,92"},
    B:{line:"#1467c4", frame:"#3f8fe0", dark:"#1f4f92", paper:["#f7fcff","#bfe0ff"], beam:"120,190,255"},
    T:{line:"#a02bd0", frame:"#b45be0", dark:"#6d2496", paper:["#fdf5ff","#e8c4ff"], beam:"225,150,255"}
  };
  // Surowe drewno i cztery bejce. Kolor jest ozdobą, niczego nie oznacza.
  const TINTS = ["#ffffff","#ff8a70","#ffffff","#6db3f2","#fff3da","#ffd35a","#8fd17c"];
  const image = {};
  const load = () => Promise.all(["klocki","stol","podloga"].map(name=>{
    image[name] = new Image();
    image[name].src = name+".webp";
    return image[name].decode();
  })).then(()=>{ faces = undefined; }); // obrazek zamówiony przed wczytaniem drewna był bez słojów
  const sheet = (w,h) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

  /* ---------- rzut ---------- */
  const at = (v,x,y,z=0) => [v.cx+(x*CL-y*SL)*v.a, v.cy+((x*SL+y*CL)*S-z*C)*v.a];
  const plane = (g,v,[ox,oy],ux,uy,wx,wy) => g.setTransform(v.d*ux*v.a,v.d*uy*v.a,v.d*wx*v.a,v.d*wy*v.a,v.d*ox,v.d*oy);
  const flat = (g,v,z=0,turn=0) => {
    const c = Math.cos(LOOK+turn), s = Math.sin(LOOK+turn);
    plane(g,v,at(v,0,0,z),c,s*S,-s,c*S);
  };
  // Na ekranie u biegnie w prawo wzdłuż x (A) albo w lewo wzdłuż y (B), w biegnie w górę.
  const wall = (g,v,side) => side==="A" ? plane(g,v,at(v,0,-FAR),CL,SL*S,0,-C) : plane(g,v,at(v,-FAR,0),-SL,CL*S,0,-C);
  const pixels = (g,v) => g.setTransform(v.d,0,0,v.d,0,0);
  function shape(g,points) {
    g.beginPath();
    points.forEach(([x,y],i)=>i ? g.lineTo(x,y) : g.moveTo(x,y));
    g.closePath();
  }

  /* ---------- klocek ---------- */
  let faces;
  function woods() {
    faces ??= TINTS.map(tint=>Array.from({length:6},(_,i)=>{
      const N = 128, c = sheet(N,N), g = c.getContext("2d");
      // Pod bejcą słoje są szare, bo pomarańczowe drewno zrobiłoby z niebieskiego brąz.
      if (!/^#fff/.test(tint)) g.filter = "grayscale(1) brightness(1.22) contrast(1.25)";
      g.drawImage(image.klocki,i*N,0,N,N,0,0,N,N);
      g.filter = "none";
      g.globalCompositeOperation = "multiply";
      g.fillStyle = tint;
      g.fillRect(0,0,N,N);
      g.globalCompositeOperation = "source-over";
      // Sfazowane krawędzie: ciemna szczelina na styku, jasny grzbiet tuż obok.
      g.lineWidth = 7;
      g.strokeStyle = "#5a2a1059";
      g.strokeRect(0,0,N,N);
      const shine = g.createLinearGradient(0,0,N,N);
      shine.addColorStop(0,"#ffffffb0"); shine.addColorStop(.45,"#ffffff30"); shine.addColorStop(1,"#4a1f0c50");
      g.strokeStyle = shine;
      g.lineWidth = 5;
      g.beginPath(); g.roundRect(6,6,N-12,N-12,10); g.stroke();
      g.globalCompositeOperation = "destination-in";
      g.beginPath(); g.roundRect(0,0,N,N,13); g.fill();
      return c;
    }));
    return faces;
  }
  const hull = TINTS.map(t=>{
    const [r,g,b] = [1,3,5].map(i=>parseInt(t.slice(i,i+2),16)/255);
    return /^#fff/.test(t) ? `rgb(${150*r|0},${98*g|0},${58*b|0})` : `rgb(${150*r|0},${135*g|0},${125*b|0})`;
  });
  // light: [ciemność, kolor poświaty, siła poświaty]
  function face(g,tile,dark,glow) {
    g.drawImage(tile,0,0,1,1);
    g.beginPath(); g.roundRect(0,0,1,1,.1);
    if (dark>.01) { g.fillStyle = `rgba(30,14,52,${dark.toFixed(3)})`; g.fill(); }
    if (glow) { g.fillStyle = glow; g.fill(); }
  }
  // Klocek w dowolnym miejscu ekranu: (px,py) to środek jego podstawy.
  function cube(g,v,px,py,psi,id,look={}) {
    const a = v.a*(look.size ?? 1), cp = Math.cos(psi), sp = Math.sin(psi), tint = woods()[id%TINTS.length];
    const w = {...v,a}, lift = C*a, corner = (u,t)=>[px+(u*cp-t*sp)*a,py+(u*sp+t*cp)*S*a];
    const ring = [corner(-.5,-.5),corner(.5,-.5),corner(.5,.5),corner(-.5,.5)];
    // Spód pod ściankami, żeby między nimi nie prześwitywało tło.
    pixels(g,v);
    g.lineJoin = "round";
    g.fillStyle = g.strokeStyle = hull[id%TINTS.length];
    g.lineWidth = Math.max(1,a*.03);
    for (let k=0;k<4;k++) {
      const b = k*Math.PI/2+psi;
      if (Math.sin(b)<=.002) continue;
      const [p,q] = [[2,1],[3,2],[0,3],[1,0]][k].map(i=>ring[i]);
      shape(g,[p,q,[q[0],q[1]-lift],[p[0],p[1]-lift]]);
      g.fill();
    }
    shape(g,ring.map(([x,y])=>[x,y-lift]));
    g.fill(); g.stroke();
    for (let k=0;k<4;k++) {
      const b = k*Math.PI/2+psi, sin = Math.sin(b), cos = Math.cos(b);
      if (sin<=.002) continue;
      // Oś ścianki idzie w prawo ekranu, żeby słoje nie były odbite.
      plane(g,w,[px+(cos-sin)*.5*a,py+(sin+cos)*.5*S*a-lift],sin,-cos*S,0,C);
      const [dark,glow] = look.side?.(k) ?? [.3];
      face(g,tint[(id+k)%6],dark,glow);
    }
    plane(g,w,[corner(-.5,-.5)[0],corner(-.5,-.5)[1]-lift],cp,sp*S,-sp,cp*S);
    const [dark,glow] = look.top ?? [.04];
    face(g,tint[(id*5+4)%6],dark,glow);
    look.shade?.(g);
  }

  return {LOOK,TILT,S,C,CL,SL,FAR,WIDE,RIM,TALL,DISC,LEG,INK,LAMP,TINTS,image,load,sheet,at,plane,flat,wall,pixels,shape,cube};
})();
