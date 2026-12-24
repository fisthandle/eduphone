"use strict";
// Miś z „Popraw Misia!”: te same proporcje, chustka i ogrodniczki, uszyty z pluszu i filcu.
// Jednostki: głowa ma środek w (0,0), brzuch w (0,76), stopy stoją na y = 156.

const FUR = "#b56d38", CREAM = "#f6dcaa", INK = "#3a1d18";
const HIP = [22,116], SOLE = 156;

/* ---------- twarz ---------- */
function face(g,{turn=0,look=[0,0],eyes="open",mouth="smile",brow=0,blink=0,coat=FUR,snout=CREAM}) {
  const dx = turn*15;
  for (const s of [-1,1]) {
    const near = 1-.16*Math.max(0,-s*turn), x = s*27*near+dx, cheek = s*43*near+dx*.8;
    g.globalAlpha = .62;
    put(g,stamp("cheek",[-14,-9,14,9],g => felt(g,oval(0,0,11,6.4),"#ee8468",{lift:0,edge:0,fuzz:1.2})),cheek,18);
    g.globalAlpha = 1;
    // Brew z włóczki
    const up = -27-(eyes==="wide" ? 7 : 0)-(eyes==="happy" ? 3 : 0);
    g.lineCap = "round";
    g.lineWidth = 3.6;
    g.strokeStyle = dim(coat,.72);
    g.beginPath();
    g.moveTo(x-8,up+3-s*brow*5);
    g.quadraticCurveTo(x,up-3,x+8,up+3+s*brow*5);
    g.stroke();
    if (eyes==="happy" || eyes==="shut" || blink>.6) {
      const bow = eyes==="happy" ? -13 : 8;
      g.lineWidth = 4;
      g.strokeStyle = INK;
      g.beginPath();
      g.moveTo(x-9,-3);
      g.quadraticCurveTo(x,-3+bow,x+9,-3);
      g.stroke();
      continue;
    }
    const big = eyes==="wide" ? 1.22 : 1;
    put(g,stamp("eye",[-14,-16,14,16],g => glaze(g,oval(0,0,11,13),"#fff4df",{lift:1})),x,-5,{sx:big});
    const px = x+dx*.12+clamp(look[0],-1,1)*3.4, py = -5+clamp(look[1],-1,1)*3.6;
    put(g,stamp("pupil",[-10,-12,10,12],g => {
      glaze(g,oval(0,0,8.2,9.6),sphere(0,0,10,"#7b4a3c","#33180f","#170806")(g),{lift:0,edge:0});
      g.fillStyle = "#fff";
      g.fill(oval(-2.8,-4,2.7,3).path);
      g.fillStyle = "#ffffffa0";
      g.fill(oval(2.8,3.6,1.5,1.7).path);
    }),px,py,{sx:big});
  }
  const mx = turn*22;
  put(g,stamp("snout"+snout,[-40,-28,40,28],g => plush(g,oval(0,0,32,22.5),snout,{hair:2.4,lift:1.6})),mx,22);
  smile(g,mx,mouth);
  put(g,stamp("nose",[-16,-12,16,12],g => {
    glaze(g,blob([[-11,-4],[0,-7],[11,-4],[7,4],[0,7],[-7,4]]),sphere(0,-2,12,"#8d5a4b","#3b1b16","#1d0b0a")(g),{lift:1.2,edge:.6});
    g.fillStyle = "#ffffffb8";
    g.fill(oval(-3.6,-3.4,3.4,1.5,-.2).path);
  }),mx*1.08,11.5);
}
function smile(g,x,kind) {
  const line = (...p) => {
    g.beginPath();
    g.moveTo(x+p[0],p[1]);
    for (let i=2;i<p.length;i+=4) g.quadraticCurveTo(x+p[i],p[i+1],x+p[i+2],p[i+3]);
    g.stroke();
  };
  g.lineCap = g.lineJoin = "round";
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  line(0,17,0,20,0,23);
  if (kind==="open" || kind==="o") {
    const w = kind==="o" ? 6.5 : 12, h = kind==="o" ? 7 : 9;
    g.save();
    g.beginPath();
    g.ellipse(x,30,w,h,0,0,TAU);
    g.fillStyle = "#4a1719";
    g.fill();
    g.clip();
    g.fillStyle = "#ee7f73";
    g.beginPath();
    g.ellipse(x,30+h*.75,w*.8,h*.6,0,0,TAU);
    g.fill();
    g.restore();
  } else if (kind==="wave") line(-11,29,-7,24,-3.5,28,0,32,4,28,8,24,11,28);
  else if (kind==="flat") line(-8,28,0,26.5,8,28);
  else line(-12.5,23.5,-7,31,0,23.5,7,31,12.5,23.5);
}
function head(g,pose) {
  const {turn=0,coat=FUR} = pose;
  for (const s of [-1,1]) put(g,stamp("ear"+coat,[-32,-32,32,32],g => {
    plush(g,oval(0,0,24,24),coat);
    felt(g,oval(1,3,13,14),"#8a4430",{lift:0,fuzz:1.4});
    felt(g,oval(1.5,6,9.5,9.5),"#d98663",{lift:0,edge:0,fuzz:1.4});
  }),s*50-turn*5,-38,{sx:s*(1-.12*Math.max(0,s*turn)),sy:1,turn:s*.08});
  put(g,stamp("head"+coat,[-80,-72,80,72],g => {
    plush(g,oval(0,0,67,57),coat,{hair:4.4});
    // Niesforny kosmyk
    g.lineCap = "round";
    for (const [i,c] of [[-1,dim(coat,.25)],[0,coat],[1,lit(coat,.25)]]) {
      g.strokeStyle = c;
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(i*5-3,-53);
      g.quadraticCurveTo(i*5-3,-63,i*6+5,-65);
      g.stroke();
    }
  }));
  face(g,pose);
}

/* ---------- ubrania ---------- */
// Z czego są rękawy i nogawki; dalsza rzecz na liście przykrywa wcześniejszą.
const SLEEVES = {pyjamas:["felt","#8fbfe0"],sweater:["knit","#3f8f6b"],jacket:["puff","#f2b233"]};
const LEGS = {pyjamas:["felt","#8fbfe0"],trousers:["felt","#3b6ea8"],dungarees:["felt","#2f7f97"]};
const cover = (kinds,wear) => Object.keys(kinds).reduce((found,name) => wear[name] ? kinds[name] : found,["plush",FUR]);
const SEW = {
  felt:(g,s,c) => felt(g,s,c,{lift:1.6,edge:.6}),
  knit:(g,s,c) => knit(g,s,c,{lift:1.6}),
  puff:(g,s,c) => felt(g,s,c,{lift:2,edge:1.1,fuzz:0}),
  plush:(g,s,c) => plush(g,s,c)
};
// Kawałek ręki albo nogi od stawu do stawu. Gotowy odcinek rozciąga się do potrzebnej długości.
function limb(g,x1,y1,x2,y2,r,[how,color],long=30) {
  const s = stamp("limb"+how+color+r,[-r-6,-r-6,long+r+6,r+6],g => {
    SEW[how](g,pill(0,0,long,0,r,r),color);
    if (how==="puff") for (const x of [long*.25,long*.75]) {
      g.strokeStyle = "rgba(90,40,10,.35)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x,-r+2);
      g.quadraticCurveTo(x+4,0,x,r-2);
      g.stroke();
    }
  });
  put(g,s,x1,y1,{turn:Math.atan2(y2-y1,x2-x1),sx:Math.hypot(x2-x1,y2-y1)/long || .01,sy:1});
}
function paw(g,x,y,{turn=0,palm=false,glove,coat=FUR}={}) {
  if (glove) return put(g,stamp("glove"+glove,[-24,-24,24,24],g => {
    knit(g,blob([[-13,-12],[4,-15],[15,-6],[15,8],[4,16],[-12,13],[-16,0]]),glove,{lift:1.8});
    knit(g,oval(-9,-12,6,8,-.5),glove,{lift:1});
  }),x,y,{turn});
  put(g,stamp("paw"+palm+coat,[-24,-24,24,24],g => {
    plush(g,oval(0,0,16.5,16.5),coat);
    if (palm) {
      felt(g,oval(0,5,8,6.5),"#8a4430",{lift:0,edge:.5});
      for (const i of [-1,0,1]) felt(g,oval(i*7,-6+Math.abs(i)*2,3,3.6),"#8a4430",{lift:0,edge:.4});
    } else for (const i of [-1,0,1]) {
      g.strokeStyle = see(dim(coat,.6),.75);
      g.lineWidth = 1.7;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(i*6,15);
      g.lineTo(i*5.2,9);
      g.stroke();
    }
  }),x,y,{turn});
}
// Stopa z boku, palcami w prawo: goła, w skarpetce albo w bucie.
function foot(g,x,y,side,wear={},turn=0,size=1) {
  const kind = shoe(wear);
  put(g,stamp("foot"+kind,[-28,-40,46,28],g => {
    if (kind==="bare") {
      plush(g,blob([[-13,-10],[0,-13],[13,-8],[25,0],[29,9],[22,16],[0,17],[-14,15],[-17,3]]),FUR,{lift:1.6});
      felt(g,blob([[-6,13],[8,11],[22,11],[16,16],[0,17]]),"#d79a63",{lift:0,edge:0});
    } else if (kind==="sock") {
      knit(g,blob([[-14,-12],[0,-14],[13,-10],[26,-1],[30,8],[23,16],[0,17],[-14,15],[-18,3]]),"#e5e0ef",{lift:1.6});
      knit(g,blob([[16,-7],[26,-1],[30,8],[23,16],[14,16],[17,4]]),"#d8493a",{lift:0});
      knit(g,box(-17,-24,33,14,6),"#d8493a",{lift:1});
    } else {
      felt(g,blob([[-16,-28],[0,-30],[15,-28],[15,-8],[28,-1],[33,9],[30,15],[0,16],[-17,15],[-18,-4]]),"#7a4a2c",{lift:2,edge:1.8,fuzz:.3});
      felt(g,box(-20,12,54,8,4),"#4b2a20",{lift:1.4,fuzz:0});
      felt(g,box(-19,-33,37,11,5.5),"#f4ead6",{lift:1.2,fuzz:2.2});
      yarn(g,[[4,-14],[14,-10]],"#f4c95a",2.2);
      yarn(g,[[6,-6],[17,-2]],"#f4c95a",2.2);
    }
  }),x,y,{sx:side*size,sy:size,turn:turn*side});
}
// Ubrania na tułów w kolejności od spodu. Ta sama sztuka może być założona albo trzymana w łapach.
const CLOTHES = {
  pyjamas:[[-76,14,76,150],g => {
    felt(g,blob([[-38,36],[0,28],[38,36],[59,64],[61,96],[48,126],[0,135],[-48,126],[-61,96],[-59,64]]),"#8fbfe0",{lift:1.6});
    const r = dice(4);
    for (let i=0;i<16;i++) star(g,-44+88*r(),44+80*r(),4.2,"#fff6cf");
    felt(g,box(-5,34,10,96,5),"#79abd0",{lift:.6});
    for (const y of [56,78,100]) button(g,0,y,4,"#fff6df");
  }],
  trousers:[[-68,78,68,150],g => {
    felt(g,blob([[-54,92],[0,99],[54,92],[60,106],[54,126],[48,143],[4,143],[0,130],[-4,143],[-48,143],[-54,126],[-60,106]]),"#3b6ea8",{lift:1.6});
    felt(g,blob([[-56,90],[0,97],[56,90],[57,99],[0,107],[-57,99]]),"#315d91",{lift:1,stitch:"#cfe0f2",seam:2.4});
    button(g,0,102,3.8,"#ffc145");
  }],
  sweater:[[-76,14,76,150],g => {
    knit(g,blob([[-38,36],[0,28],[38,36],[59,64],[61,94],[48,120],[0,128],[-48,120],[-61,94],[-59,64]]),"#3f8f6b",{lift:1.6});
    for (const [y,c] of [[66,"#f6e7c4"],[78,"#d8493a"],[90,"#f6e7c4"]]) yarn(g,[[-55,y],[-20,y+5],[20,y+5],[55,y]],c,4,{lift:0});
  }],
  dungarees:[[-76,30,76,156],g => {
    felt(g,blob([[-58,88],[-34,92],[0,94],[34,92],[58,88],[60,108],[46,130],[20,141],[0,137],[-20,141],[-46,130],[-60,108]]),"#2f7f97",{lift:1.6});
    felt(g,box(-31,60,62,44,9),"#2f7f97",{lift:1.6,stitch:"#f7d583"});
    felt(g,box(-15,76,30,20,6),"#276f86",{lift:.8,stitch:"#f7d583",seam:2.6});
    for (const s of [-1,1]) {
      felt(g,blob([[s*36,36],[s*46,42],[s*31,72],[s*21,70]]),"#2f7f97",{lift:1.2});
      button(g,s*25,69,5,"#ffc145");
    }
  }],
  jacket:[[-80,10,80,156],g => {
    felt(g,blob([[-42,34],[0,26],[42,34],[63,64],[65,98],[54,124],[0,132],[-54,124],[-65,98],[-63,64]]),"#f2b233",{lift:2.4,edge:1.4,fuzz:0});
    for (const y of [56,78,100]) {
      g.strokeStyle = "rgba(120,60,10,.32)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-63+(y<60 ? 7 : 0),y);
      g.quadraticCurveTo(0,y+11,63-(y<60 ? 7 : 0),y);
      g.stroke();
    }
    felt(g,box(-5,30,10,100,5),"#d9942a",{lift:.8,fuzz:0});
    for (const y of [54,77,100]) button(g,0,y,4.6,"#7a4a2c");
    for (const s of [-1,1]) felt(g,box(s*36-14,92,28,20,6),"#e6a42c",{lift:1.2,fuzz:0,stitch:"#fff0c0",seam:2.6});
  }],
  apron:[[-70,30,70,152],g => {
    felt(g,blob([[-24,50],[0,48],[24,50],[32,72],[50,82],[52,126],[0,138],[-52,126],[-50,82],[-32,72]]),"#fdf3e0",{lift:1.6,stitch:"#d8493a"});
    felt(g,box(-20,92,40,24,7),"#d8493a",{lift:1,stitch:"#fdf3e0",seam:2.6});
    for (const s of [-1,1]) yarn(g,[[s*24,52],[s*33,42],[s*36,34]],"#d8493a",3.4);
  }]
};
// Skarpetka naciągnięta na but: wygląda głupio i o to chodzi.
function overSole(g) {
  knit(g,blob([[-25,4],[-24,-14],[-13,-28],[0,-31],[13,-28],[24,-14],[25,4],[12,9],[0,6],[-12,9]]),"#e5e0ef",{lift:2});
  knit(g,blob([[-21,-15],[-13,-27],[0,-31],[13,-27],[21,-15],[0,-11]]),"#d8493a",{lift:0});
}
const soleOver = () => stamp("soleOver",[-34,-36,34,14],overSole);
const overSock = (g,x,y,side) => put(g,stamp("footOver",[-10,-20,44,26],g => {
  knit(g,blob([[2,-12],[15,-14],[29,-5],[37,8],[34,18],[14,20],[0,18],[4,4]]),"#e5e0ef",{lift:2});
  knit(g,blob([[22,-9],[30,-4],[37,8],[34,18],[22,19],[26,4]]),"#d8493a",{lift:0});
}),x,y,{sx:side,sy:1});
const garment = name => stamp(name,...CLOTHES[name]);
function torso(g,wear) {
  put(g,stamp("body",[-72,8,72,146],g => {
    plush(g,oval(0,76,57,55),FUR,{hair:4});
    plush(g,oval(0,84,35,36),"#dba566",{lift:0,hair:3,glow:.6});
  }));
  for (const name in CLOTHES) if (wear[name]) put(g,garment(name));
}
// Stopa siedzącego Misia: podeszwa w naszą stronę, palce do góry.
function sole(g,x,y,kind,turn=0) {
  put(g,stamp("sole"+kind,[-30,-34,30,32],g => {
    if (kind==="bare") {
      plush(g,oval(0,0,19,22),FUR,{hair:3});
      felt(g,oval(0,6,9.5,8.5),"#d98663",{lift:0,edge:.5});
      for (const i of [-1.5,-.5,.5,1.5]) felt(g,oval(i*7.4,-8+Math.abs(i)*2.6,3,3.5),"#d98663",{lift:0,edge:.4});
    } else if (kind==="sock") {
      knit(g,oval(0,0,19.5,22.5),"#e5e0ef",{lift:2});
      knit(g,blob([[-18,-7],[-12,-18],[0,-22.5],[12,-18],[18,-7],[0,-3]]),"#d8493a",{lift:0});
      knit(g,oval(0,13,8.5,6),"#d8493a",{lift:0});
    } else {
      felt(g,oval(0,-2,22,25),"#7a4a2c",{lift:2.2,edge:1.4,fuzz:.3});
      felt(g,blob([[-16,-16],[0,-21],[16,-16],[18,4],[13,20],[0,24],[-13,20],[-18,4]]),"#4b2a20",{lift:1,fuzz:0});
      for (let i=0;i<5;i++) felt(g,box(-11+(i===0 || i===4 ? 2.5 : 0),-14+i*7,22-(i===0 || i===4 ? 5 : 0),3.4,1.6),"#6b4030",{lift:.4,fuzz:0,edge:.4});
    }
  }),x,y,{turn});
}
const shoe = wear => wear.boots ? "boot" : wear.socks ? "sock" : "bare";
function button(g,x,y,r,color) {
  glaze(g,oval(x,y,r),sphere(x,y,r,lit(color,.6),color,dim(color,.35))(g),{lift:.9,edge:.7});
  g.fillStyle = see(INK,.75);
  for (const s of [-1,1]) g.fill(oval(x+s*r*.3,y,r*.16).path);
}
function star(g,x,y,r,color) {
  const pts = Array.from({length:10},(_,i) => [x+(i%2 ? r*.48 : r)*Math.sin(TAU*i/10),y-(i%2 ? r*.48 : r)*Math.cos(TAU*i/10)]);
  felt(g,outline(pts),color,{lift:.6,edge:.4,fuzz:0});
}
function scarf(g,sway=0) {
  put(g,stamp("tail",[-12,-6,24,44],g => felt(g,blob([[-6,0],[7,-2],[14,20],[17,36],[3,33],[-3,16]]),"#c93a2c",{lift:1.8,stitch:"#ffe2b0",seam:2.8})),19,50,{turn:-.12+sway});
  put(g,stamp("scarf",[-56,28,56,74],g => {
    felt(g,blob([[-46,36],[-24,46],[0,49],[24,46],[46,36],[49,46],[28,62],[0,68],[-28,62],[-49,46]]),"#dc4a35",{lift:2.4,stitch:"#ffe2b0",seam:3});
    felt(g,oval(21,56,9,8,.4),"#c93a2c",{lift:1.6});
  }));
}
function hat(g,x=0,y=0,turn=0,size=1) {
  put(g,stamp("hat",[-72,-104,72,-8],g => {
    knit(g,blob([[-56,-24],[-54,-50],[-32,-74],[0,-82],[32,-74],[54,-50],[56,-24],[0,-32]]),"#d8493a",{lift:2});
    knit(g,blob([[-61,-34],[0,-45],[61,-34],[62,-17],[0,-28],[-62,-17]]),"#fff0cc",{lift:2});
    plush(g,oval(0,-86,14,13),"#f6ecd8",{hair:5});
  }),x,y,{turn,sx:size});
}

/* ---------- cały Miś ---------- */
// Łokieć albo kolano między stawem a celem, wygięte na zewnątrz.
function bend(x1,y1,x2,y2,len,side) {
  const dx = x2-x1, dy = y2-y1, d = Math.max(1,Math.hypot(dx,dy)), h = Math.sqrt(Math.max(0,len*len-d*d/4));
  return [(x1+x2)/2+side*dy/d*h,(y1+y2)/2-side*dx/d*h];
}
// Pozycja łap i stóp w jednostkach Misia. Łapa left/right to łapa po tej stronie ekranu.
function bear(g,x,y,size,pose={},wear={}) {
  const {left=[-54,92],right=[54,92],feet=[[-26,SOLE],[26,SOLE]],lean=0,bob=0,tilt=0,nod=0,over,hold,noLegs=pose.sit,palms=""} = pose;
  g.save();
  g.translate(x,y);
  g.scale(size,size);
  const cloth = cover(SLEEVES,wear), trousers = cover(LEGS,wear);
  if (!noLegs) for (const [i,s] of [[0,-1],[1,1]]) {
    const [fx,fy,ft=0] = feet[i];
    limb(g,s*HIP[0],HIP[1]+bob,fx,fy-26,16.5,trousers,24);
    foot(g,fx,fy-17,s,wear,ft);
    if (wear.sockOver) overSock(g,fx,fy-17,s);
  }
  g.translate(0,bob+HIP[1]);
  g.rotate(lean);
  g.translate(0,-HIP[1]);
  torso(g,wear);
  g.save();
  g.translate(turnShift(pose),nod*4);
  g.rotate(tilt);
  head(g,pose);
  if (wear.hat) hat(g);
  g.restore();
  if (wear.scarf!==false) scarf(g,pose.sway);
  if (pose.sit) for (const s of [-1,1]) {
    limb(g,s*24,112,s*36,122,17,trousers,24);
    sole(g,s*38,126,shoe(wear),s*.16);
    if (wear.sockOver) put(g,soleOver(),s*38,126,{turn:s*.16});
  }
  hold?.(g);
  for (const [s,paws] of [[-1,left],[1,right]]) {
    const sx = s*41, sy = 58, [px,py,pt] = arm(s,paws), [ex,ey] = bend(sx,sy,px,py,27,s);
    limb(g,sx,sy,ex,ey,14.5,cloth,27);
    limb(g,ex,ey,px,py,13,cloth,27);
    paw(g,px,py,{turn:pt,palm:palms.includes(s<0 ? "l" : "r"),glove:wear.mittens && "#d8493a"});
  }
  over?.(g);
  g.restore();
}
// Ręka jest tak długa, jak jest: dalszego celu nie dosięgnie, tylko się ku niemu wyciągnie.
const ARM = 60;
const arm = (s,[x,y,turn=0]) => {
  const k = Math.min(1,ARM/(Math.hypot(x-s*41,y-58) || 1));
  return [s*41+(x-s*41)*k,58+(y-58)*k,turn];
};
const turnShift = ({turn=0}) => turn*4;

/* ---------- Miś na scenie: x i podłoga zamiast własnego środka ---------- */
// Punkt sceny w jednostkach Misia: łapa trafia dokładnie w trzymaną rzecz, także gdy Miś się pochyla.
// `up` to wysokość stołka albo podskoku.
const grip = (x,floor,size,{lean=0,bob=0}={},up=0) => (wx,wy,turn=0) => {
  const u = (wx-x)/size, v = (wy-floor+up)/size+SOLE-bob-HIP[1];
  return [u*Math.cos(lean)+v*Math.sin(lean),v*Math.cos(lean)-u*Math.sin(lean)+HIP[1],turn];
};
function stand(g,x,floor,size,pose,wear,up=0) {
  ground(g,x,floor+1,46*size,9*size,.4*(1-clamp(up/90)));
  bear(g,x,floor-up-SOLE*size,size,pose,wear);
}
// Same łapy jeszcze raz, na wierzchu trzymanej rzeczy.
function pawsOn(g,x,floor,size,pose,wear,up=0) {
  g.save();
  g.translate(x,floor-up-SOLE*size);
  g.scale(size,size);
  g.translate(0,(pose.bob || 0)+HIP[1]);
  g.rotate(pose.lean || 0);
  g.translate(0,-HIP[1]);
  for (const s of [-1,1]) {
    const [px,py,turn] = arm(s,(s<0 ? pose.left : pose.right) || REST[s<0 ? "left" : "right"]);
    paw(g,px,py,{turn,palm:(pose.palms || "").includes(s<0 ? "l" : "r"),glove:wear.mittens && "#d8493a"});
  }
  g.restore();
}
// Ręce przy bokach i przejście z jednej pozy w drugą.
const REST = {left:[-54,92,0],right:[54,92,0]};
const blend = (a,b,t) => a.map((v,i) => lerp(v,b[i] || 0,t));
// Mina przed skutkiem, po udanym i po nieudanym.
const mood = (ok,late) => late ? ok ? {mouth:"open",eyes:"happy"} : {mouth:"o",eyes:"wide"} : {mouth:"smile",eyes:"open"};
// Spokojne stanie: oddech i mrugnięcie. Kroki: raz jedna, raz druga stopa.
const idle = clock => ({blink:clock%3.7<.13 ? 1 : 0,bob:1.1*Math.sin(clock*2.1)});
const steps = (phase,width=26) => [-1,1].map(s => {
  const swing = Math.sin(phase*TAU+(s>0 ? Math.PI : 0));
  return [s*width+swing*7,SOLE-Math.max(0,Math.cos(phase*TAU+(s>0 ? Math.PI : 0)))*9,0];
});
