"use strict";
// Jedna rycina na gatunek (150 px na pole) służy za kość w dołku, nadruk na folii, kartę na sznurku i okaz w muzeum.
const ART = (() => {
  const RES=150, PITS=6, PIT=216;
  const images={}, prints={}, maps={}, frames={};
  const canvas = (w,h) => Object.assign(document.createElement("canvas"),{width:Math.max(1,Math.round(w)),height:Math.max(1,Math.round(h))});
  const load = name => new Promise(done=>{
    const image=new Image();
    image.onload=()=>{ images[name]=image; done(); };
    image.onerror=done;
    image.src=name+".webp";
  });
  const image = name => images[name];

  /* ---------- części szkieletu ---------- */
  const partsOf = kind => Object.keys(ANIMALS[kind].parts);
  // Numer części dla każdego punktu ryciny: najbliższa oś z animals.js. Siatka co 1/50 pola.
  function map(kind) {
    if (maps[kind]) return maps[kind];
    const {w,h,parts}=ANIMALS[kind], step=50, cols=w*step, rows=h*step, near=new Float32Array(cols*rows).fill(99), owner=new Uint8Array(cols*rows);
    Object.values(parts).forEach((text,part)=>text.split(";").forEach(stroke=>{
      const [radius,...points]=stroke.trim().split(" "), at=points.map(p=>p.split(",").map(Number));
      if (at.length===1) at.push(at[0]);
      for (let i=1;i<at.length;i++) {
        const [ax,ay]=at[i-1], dx=at[i][0]-ax, dy=at[i][1]-ay, long=dx*dx+dy*dy || 1;
        for (let r=0,n=0;r<rows;r++) for (let c=0;c<cols;c++,n++) {
          const x=(c+.5)/step-ax, y=(r+.5)/step-ay, t=Math.max(0,Math.min(1,(x*dx+y*dy)/long));
          const far=Math.hypot(x-t*dx,y-t*dy)-radius;
          if (far<near[n]) { near[n]=far; owner[n]=part; }
        }
      }
    }));
    return maps[kind]={cols,rows,step,owner};
  }
  const partAt = (kind,x,y) => {
    const {cols,rows,step,owner}=map(kind), c=Math.floor(x*step), r=Math.floor(y*step);
    return c<0 || r<0 || c>=cols || r>=rows ? undefined : partsOf(kind)[owner[r*cols+c]];
  };
  // Przemalowuje rycinę punkt po punkcie. tone(ciemność kreski 0–1, część) zwraca [r,g,b,krycie] albo nic (zostaje oryginał).
  function repaint(kind,res,tone) {
    const {w,h}=ANIMALS[kind], el=canvas(w*res,h*res), c=el.getContext("2d",{willReadFrequently:true});
    c.imageSmoothingQuality="high";
    c.drawImage(image(kind),0,0,el.width,el.height);
    const data=c.getImageData(0,0,el.width,el.height), px=data.data, {cols,step,owner}=map(kind), names=partsOf(kind);
    for (let y=0,i=0;y<el.height;y++) {
      const row=Math.floor(y/res*step)*cols;
      for (let x=0;x<el.width;x++,i+=4) {
        if (!px[i+3]) continue;
        const light=(px[i]+px[i+1]+px[i+2])/765, ink=Math.max(0,Math.min(1,(.66-light)/.36));
        const out=tone(ink,names[owner[row+Math.floor(x/res*step)]]);
        if (!out) continue;
        px[i]=out[0]; px[i+1]=out[1]; px[i+2]=out[2]; px[i+3]*=out[3];
      }
    }
    c.putImageData(data,0,0);
    return el;
  }
  const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t);
  // Nadruk: niebieski tusz na folii, brązowy na papierze. Czaszka jest złota, żeby było wiadomo, czego szukać.
  function print(kind,paper) {
    const key=kind+(paper ? "p" : "f");
    return prints[key] ??= repaint(kind,RES,(ink,part)=>{
      const gold=part==="skull";
      return paper ? mix(gold ? [255,205,92,1] : [255,250,232,1],gold ? [104,52,8,1] : [74,46,24,1],ink)
        : mix(gold ? [255,199,64,.8] : [255,255,255,.42],gold ? [104,52,8,1] : [16,58,112,1],ink);
    });
  }
  // Ramka szkieletu bez pustych brzegów, w polach karty: okaz ma stać na cokole, a nie nad nim.
  function frame(kind) {
    if (frames[kind]) return frames[kind];
    const {w,h}=ANIMALS[kind], step=50, el=canvas(w*step,h*step), c=el.getContext("2d",{willReadFrequently:true});
    c.drawImage(image(kind),0,0,el.width,el.height);
    const [x0,y0,x1,y1]=extent(c);
    return frames[kind]={x:x0/step,y:y0/step,w:(x1-x0)/step,h:(y1-y0)/step};
  }
  // Skrajne nieprzezroczyste punkty rysunku: [lewo, góra, prawo, dół].
  function extent(c) {
    const {width,height}=c.canvas, px=c.getImageData(0,0,width,height).data, box=[width,height,0,0];
    for (let y=0,i=3;y<height;y++) for (let x=0;x<width;x++,i+=4) if (px[i]>60) {
      box[0]=Math.min(box[0],x); box[1]=Math.min(box[1],y); box[2]=Math.max(box[2],x+1); box[3]=Math.max(box[3],y+1);
    }
    return box;
  }
  // Okaz: kości, które już są, prześwit po brakujących i ewentualnie jedna część w złocie.
  function exhibit(kind,res,{have,gold,ghost=[24,16,8,.2]}) {
    const all=repaint(kind,res,(ink,part)=>part===gold ? mix([255,214,110,1],[122,66,8,1],ink) : have.has(part) ? undefined : ghost);
    const {x,y,w,h}=frame(kind), el=canvas(w*res,h*res);
    el.getContext("2d").drawImage(all,-x*res,-y*res);
    return el;
  }
  // Sama czaszka, przycięta do ramki size × size; w cieniu, dopóki nie jest znaleziona.
  function skull(kind,size,shade) {
    const tone = (ink,part) => part!=="skull" ? [0,0,0,0] : shade && mix([222,182,122,.62],[30,16,5,.8],ink);
    const [x0,y0,x1,y1]=extent(repaint(kind,60,tone).getContext("2d"));
    const out=canvas(size,size), c=out.getContext("2d"), k=Math.min(size/(x1-x0),size/(y1-y0));
    const res=60*k, big=repaint(kind,Math.min(RES,res),tone), s=res/Math.min(RES,res);
    c.drawImage(big,(size-(x1-x0)*k)/2-x0*k,(size-(y1-y0)*k)/2-y0*k,big.width*s,big.height*s);
    return out;
  }

  /* ---------- karta: folia albo papier na siatce pól ---------- */
  const RIM=.16;
  function sheet(kind,unit,paper) {
    const {w,h}=ANIMALS[kind], el=canvas((w+2*RIM)*unit,(h+2*RIM)*unit), c=el.getContext("2d"), m=RIM*unit;
    const W=el.width, H=el.height, round=unit*(paper ? .06 : .14);
    c.beginPath();
    c.roundRect(1,1,W-2,H-2,round);
    if (paper) {
      const tint=c.createLinearGradient(0,0,W,H);
      tint.addColorStop(0,"#e9d6a8"); tint.addColorStop(.5,"#dcc48f"); tint.addColorStop(1,"#cfb37a");
      c.fillStyle=tint; c.fill();
      c.save(); c.clip();
      for (let i=0;i<W*H/260;i++) {
        const x=(i*7919)%W, y=(i*104729/7)%H;
        c.fillStyle=i%2 ? "#8c6a3414" : "#fff6da1f"; c.fillRect(x,y,2+i%5,1+i%2);
      }
      c.restore();
      c.strokeStyle="#8d6d3b"; c.lineWidth=Math.max(1,unit*.02); c.stroke();
    } else {
      c.fillStyle="#d9f0fb26"; c.fill();
      c.save(); c.clip();
      const shine=c.createLinearGradient(0,0,W,H*.8);
      shine.addColorStop(.08,"#ffffff00"); shine.addColorStop(.18,"#ffffff66"); shine.addColorStop(.26,"#ffffff12"); shine.addColorStop(.33,"#ffffff4d");
      shine.addColorStop(.36,"#ffffff00"); shine.addColorStop(.8,"#ffffff00"); shine.addColorStop(.9,"#ffffff3d"); shine.addColorStop(1,"#ffffff00");
      c.fillStyle=shine; c.fillRect(0,0,W,H);
      c.restore();
      c.strokeStyle="#ffffffd9"; c.lineWidth=unit*.045; c.stroke();
      c.strokeStyle="#2f7fa8b3"; c.lineWidth=Math.max(1,unit*.018); c.stroke();
    }
    c.strokeStyle=paper ? "#7b572a8c" : "#1f6f9ca6"; c.lineWidth=Math.max(1,unit*.022); c.setLineDash([unit*.09,unit*.06]);
    c.beginPath();
    for (let i=0;i<=w;i++) { c.moveTo(m+i*unit,m); c.lineTo(m+i*unit,m+h*unit); }
    for (let i=0;i<=h;i++) { c.moveTo(m,m+i*unit); c.lineTo(m+w*unit,m+i*unit); }
    c.stroke();
    c.imageSmoothingQuality="high";
    c.drawImage(print(kind,paper),m,m,w*unit,h*unit);
    return el;
  }

  /* ---------- stanowisko: piasek, dołki, kości, sznurki ---------- */
  const dice = seed => () => {
    seed=seed+0x6D2B79F5|0;
    let t=Math.imul(seed^seed>>>15,1|seed);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
  // Gładszy, trochę zagłębiony piasek stanowiska; edge to margines na paliki.
  function sand(unit,edge,seed) {
    const side=6*unit, el=canvas(side+2*edge,side+2*edge), c=el.getContext("2d"), roll=dice(seed);
    c.save();
    c.beginPath(); c.roundRect(edge-1,edge-1,side+2,side+2,unit*.05); c.clip();
    const grain=c.createPattern(image("piasek"),"repeat"), size=unit/150*1.15;
    grain.setTransform(new DOMMatrix().translate(-roll()*300,-roll()*300).scale(size,size));
    c.fillStyle=grain; c.fillRect(0,0,el.width,el.height);
    for (let r=0;r<6;r++) for (let k=0;k<6;k++) {
      c.fillStyle=(r+k)%2 ? "#fff3cf1f" : "#7d521a14";
      c.fillRect(edge+k*unit,edge+r*unit,unit,unit);
    }
    c.shadowColor="#4a2c08b3"; c.shadowBlur=unit*.16; c.shadowOffsetX=c.shadowOffsetY=unit*.07; c.lineWidth=unit*.2; c.strokeStyle="#6b4314";
    c.strokeRect(edge-unit*.11,edge-unit*.11,side+unit*.22,side+unit*.22);
    c.restore();
    return el;
  }
  function pit(c,x,y,unit,variant) {
    c.drawImage(image("dolki"),variant*PIT,0,PIT,PIT,x-.1*unit,y-.1*unit,1.2*unit,1.2*unit);
  }
  // Fragment kości z cieniem, przycięty do wnętrza dołka.
  function chip(site,cell,unit,variant) {
    const n=Math.round(1.2*unit), el=canvas(n,n), c=el.getContext("2d"), {kind,flip,turn}=site;
    c.imageSmoothingQuality="high";
    c.shadowColor="#0f0601d9"; c.shadowBlur=.055*unit; c.shadowOffsetX=.022*unit; c.shadowOffsetY=.042*unit;
    c.translate(n/2,n/2); c.rotate(turn*Math.PI/2); c.scale(flip ? -1 : 1,1);
    c.filter="brightness(1.12)";
    c.drawImage(image(kind),cell[1]*RES,cell[0]*RES,RES,RES,-unit/2,-unit/2,unit,unit);
    c.setTransform(1,0,0,1,0,0); c.shadowColor="transparent"; c.filter="none";
    c.globalCompositeOperation="destination-in";
    c.drawImage(image("dolki"),variant*PIT,PIT,PIT,PIT,0,0,n,n);
    return el;
  }
  function strings(c,unit,edge,seed) {
    const side=6*unit, roll=dice(seed+9), sag=Array.from({length:14},()=>(roll()-.5)*unit*.035);
    const lines = (dx,dy) => {
      c.beginPath();
      for (let i=0;i<7;i++) {
        const at=edge+i*unit;
        c.moveTo(edge-unit*.04+dx,at+dy); c.quadraticCurveTo(edge+side/2+dx,at+sag[i]+dy,edge+side+unit*.04+dx,at+dy);
        c.moveTo(at+dx,edge-unit*.04+dy); c.quadraticCurveTo(at+sag[i+7]+dx,edge+side/2+dy,at+dx,edge+side+unit*.04+dy);
      }
      c.stroke();
    };
    c.lineCap="butt";
    c.strokeStyle="#3c22075c"; c.lineWidth=unit*.034; lines(unit*.022,unit*.036);
    c.strokeStyle="#8a6330"; c.lineWidth=unit*.04; lines(0,0);
    c.strokeStyle="#f5e8c6"; c.lineWidth=unit*.03; lines(0,0);
    c.strokeStyle="#c9a869"; c.setLineDash([unit*.035,unit*.05]); lines(0,0); c.setLineDash([]);
    const peg=image("palik"), size=unit*.27;
    if (peg) for (let i=0;i<7;i++) for (const [x,y] of [[i,0],[i,6],[0,i],[6,i]]) c.drawImage(peg,edge+x*unit-size/2,edge+y*unit-size/2,size,size);
  }
  return {RES,RIM,PITS,canvas,load,image,partsOf,partAt,frame,exhibit,skull,sheet,sand,pit,chip,strings};
})();
