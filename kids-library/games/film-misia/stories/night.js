"use strict";
// Mycie zębów i spanie: łazienka i sypialnia.
{
const FLOOR = 262, SIZE = .84, X = 190, SINK = 300, BED = [236,272,.74];
const wearing = s => ({pyjamas:s.pyjamas,scarf:false});

const bathroom = () => backdrop("bathroom",g => {
  room(g,"#f0b48e","#f5c6a4","#9db9cb",220);
  for (let row=0;row<4;row++) for (let i=0;i<24;i++) glaze(g,box(-62+i*23+.6,122+row*23+.6,21.8,21.8,2.5),(i+row)%2 ? "#d3ebf2" : "#eef8f8",{lift:.3,edge:.5});
  wood(g,box(-64,114,530,8,2),"#5fa9b8",{lift:1.4});
  wood(g,box(-64,212,530,9,2),"#5fa9b8",{lift:1.4});
  // Lustro i półka z kubkiem
  wood(g,oval(SINK,82,44,48),"#a66f42",{lift:3});
  glaze(g,oval(SINK,82,37,41),"#cfe8f2",{lift:0});
  g.save(); g.clip(oval(SINK,82,37,41).path); g.fillStyle = "rgba(255,255,255,.55)"; g.fill(outline([[272,120],[318,40],[332,40],[284,128]]).path); g.fill(outline([[296,130],[338,58],[342,62],[302,132]]).path); g.restore();
  // Ręcznik i kaczuszka na wannie
  wood(g,box(28,100,66,5,2.5),"#a66f42",{lift:2});
  felt(g,box(36,102,48,62,4),"#e0765c",{lift:2.4,stitch:"#ffe9c8",fuzz:2});
  felt(g,box(36,146,48,8,1),"#ffe0a8",{lift:0,fuzz:0});
  glaze(g,blob([[-80,214],[-10,212],[64,214],[60,250],[44,280],[-80,284]]),"#fbf7ee",{lift:3,edge:1.6});
  glaze(g,box(-80,208,150,11,5.5),"#ffffff",{lift:2});
  duck(g,24,206);
  rug(g,X,268,92,17,["#5fa9b8","#eaf4f2","#5fa9b8"]);
});
const duck = (g,x,y) => {
  felt(g,blob([[x-16,y-10],[x-18,y-2],[x-8,y+3],[x+8,y+3],[x+15,y-3],[x+10,y-9],[x-4,y-6]]),"#ffcb3d",{lift:1.6,fuzz:1.6});
  felt(g,oval(x+8,y-15,8.4),"#ffcb3d",{lift:1.4,fuzz:1.6});
  felt(g,blob([[x+15,y-17],[x+23,y-14],[x+15,y-11]]),"#ef7f2d",{lift:.8});
  glaze(g,oval(x+10,y-17,1.5),INK,{lift:0,edge:0});
};
const sink = () => stamp("sink",[238,120,362,300],g => {
  glaze(g,blob([[288,206],[312,206],[314,250],[322,268],[278,268],[286,250]]),"#eef1f2",{lift:2});
  glaze(g,outline([...Array.from({length:19},(_,i) => [SINK-50*Math.cos(Math.PI*i/18),186+12*Math.sin(Math.PI*i/18)]),[340,204],[318,216],[282,216],[260,204]]),"#ffffff",{lift:3,edge:1.6});
  glaze(g,oval(SINK,186,50,11),"#ffffff",{lift:0});
  glaze(g,oval(SINK,187,41,7.5),"#c3dbe4",{lift:0});
  g.lineCap = "round";
  for (const [w,c] of [[8,"#8795a0"],[4.6,"#dfe7ec"]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(SINK+22,180); g.lineTo(SINK+22,158); g.quadraticCurveTo(SINK+20,146,SINK+4,150); g.lineTo(SINK+4,156); g.stroke(); }
  for (const s of [-1,1]) glaze(g,oval(SINK+22+s*11,172,4.6),s<0 ? "#e0765c" : "#5fa9b8",{lift:1});
});

const pillow = g => cotton(g,blob([[192,206],[190,176],[204,164],[236,162],[266,168],[276,186],[272,206],[232,212]]),{color:"#fdf6ea",dark:"#cdbfd8",lift:2.4,hair:1});
const bedroom = () => backdrop("bedroom",g => {
  room(g,"#7683c4","#8590cd","#a8734a",222);
  pane(g,286,38,82,76,g => {
    const s = g.createLinearGradient(0,30,0,120);
    s.addColorStop(0,"#1d2a66");
    s.addColorStop(1,"#4a5cae");
    g.fillStyle = s;
    g.fillRect(280,30,100,96);
    glow(g,344,62,44,"#ffeeb0",.55);
    felt(g,oval(344,62,12.5),"#ffe9a4",{lift:0,fuzz:1});
    g.fillStyle = "rgba(210,170,90,.4)";
    for (const [u,v,r] of [[340,59,2.6],[348,66,2],[347,57,1.4]]) g.fill(oval(u,v,r).path);
    for (const [u,v,r] of [[300,52,3],[316,70,2.3],[304,88,2.6],[326,48,2],[358,92,2.6],[334,98,2]]) star(g,u,v,r,"#fff3c4");
  },"#e0765c");
  framed(g,40,58,62,48,g => { glow(g,0,0,30,"#ffe0a0",.5); star(g,0,2,15,"#ffc63f"); star(g,-20,-10,6,"#f0a05a"); star(g,20,12,6,"#f0a05a"); });
  rug(g,96,290,92,18,["#e0765c","#ffe2b0","#5fa9b8","#ffe2b0"]);
  // Łóżko: wezgłowie, materac, poduszka i nogi
  wood(g,blob([[166,150],[178,136],[196,150],[196,264],[166,264]]),"#a66f42",{lift:3,turn:Math.PI/2});
  wood(g,box(180,236,196,18,4),"#94603a",{lift:2});
  felt(g,box(184,208,190,32,8),"#fbf3e3",{lift:2});
  pillow(g);
  wood(g,box(370,178,14,86,5),"#a66f42",{lift:3,turn:Math.PI/2});
  // Stolik nocny
  for (const x of [106,142]) wood(g,box(x-3,214,6,54,2),"#7d4f2e",{lift:1.2});
  wood(g,box(98,204,52,26,4),"#b57a48",{lift:2.4});
  button(g,124,217,3.4,"#ffc145");
  wood(g,box(94,198,60,8,3),"#c98d55",{lift:2});
});
const LAMP = [124,152], CORD = [139,182];
function lamp(g,on,pulled=0) {
  if (on) { glow(g,...LAMP,120,"#ffd070",.42); glow(g,LAMP[0],186,44,"#ffe7a0",.5); }
  put(g,stamp("lampFoot",[96,120,152,204],g => { glaze(g,oval(124,196,15,4.6),"#e0765c",{lift:1.6}); glaze(g,blob([[121,194],[120,184],[117,177],[124,166],[131,177],[128,184],[127,194]]),"#e0765c",{lift:1.6}); }));
  yarn(g,[[137,166],[139,174],[CORD[0],CORD[1]+pulled*9]],"#fff0cc",1.6);
  glaze(g,oval(CORD[0],CORD[1]+3+pulled*9,3.4),"#ffc145",{lift:.8});
  put(g,stamp("shade"+on,[90,124,158,176],g => {
    const c = g.createLinearGradient(0,130,0,170);
    c.addColorStop(0,on ? "#ffe9a8" : "#b9a27a");
    c.addColorStop(1,on ? "#ffc94f" : "#98805c");
    felt(g,outline([[110,132],[138,132],[152,168],[96,168]]),c,{lift:2});
    felt(g,box(94,164,60,6,3),on ? "#ef9a4a" : "#87613f",{lift:.6});
    if (on) glow(g,124,154,26,"#ffffff",.5);
  }));
}
// Kołdra z łatek. Odsłonięta leży zwinięta w nogach łóżka.
const quilt = () => stamp("quilt",[168,178,392,280],g => {
  const shape = blob([[196,204],[220,196],[252,199],[290,195],[330,198],[372,194],[384,206],[384,248],[366,256],[330,252],[296,258],[258,253],[224,258],[198,250]]);
  felt(g,shape,"#d8583f",{lift:3,fuzz:2});
  g.save();
  g.clip(inset(shape,2).path);
  const tones = ["#e0765c","#f6d36b","#5fa9b8","#fbf0da","#7fae5c","#c97fae"];
  for (let row=0;row<4;row++) for (let i=0;i<13;i++) {
    const x = 190+i*16+(row%2)*3, y = 190+row*17, c = tones[(i*5+row*3)%6];
    felt(g,box(x,y,15.4,16.4,2),c,{lift:.5,stitch:"#fffaf0",seam:2,fuzz:0,edge:.6});
    if ((i*3+row)%5===0) star(g,x+7.7,y+8.2,4,"#fffaf0");
  }
  g.restore();
  felt(g,blob([[194,202],[220,193],[252,196],[290,192],[330,195],[374,191],[380,199],[330,206],[290,203],[252,207],[220,204],[198,212]]),"#fbf0da",{lift:1.4,stitch:"#e0765c",seam:2.6});
});
const cover = (g,k) => { g.save(); g.translate(386,0); g.scale(lerp(.3,1,k),lerp(1.16,1,k)); g.translate(-386,lerp(-33,0,k)); put(g,quilt()); g.restore(); };

/* ---------- rzeczy ---------- */
// Szczoteczka: włosie z lewej, trzonek w prawo. Środek obrotu jest przy łapie.
const brush = (g,x,y,turn,paste=0) => put(g,stamp("tooth"+Math.round(paste*6),[-82,-26,14,14],g => {
  glaze(g,blob([[-76,-3],[-60,-5],[-40,-3],[-10,-5],[8,-4],[10,2],[-10,5],[-40,3],[-60,4],[-76,4]]),"#ef7f2d",{lift:1.8});
  for (let i=0;i<7;i++) felt(g,box(-76+i*4.2,-14,3.6,11,1.4),i%2 ? "#ffffff" : "#bfe0ee",{lift:.4,fuzz:0,edge:.4});
  if (paste) for (const [dy,c] of [[0,"#ffffff"],[2.4,"#ef8a86"],[-2.4,"#8fd0e8"]]) yarn(g,[[-76,-17+dy],[-76+15*paste,-19+dy],[-76+28*paste,-16+dy]],c,3.4,{lift:.4});
}),x,y,{turn});
const tube = (g,x,y,turn,pressed) => put(g,stamp("tube",[-34,-18,34,18],g => {
  felt(g,outline([[-30,-14],[14,-11],[18,-5],[18,5],[14,11],[-30,14]]),"#fdf6e8",{lift:2,fuzz:0});
  g.save();
  g.clip(outline([[-30,-14],[14,-11],[18,-5],[18,5],[14,11],[-30,14]]).path);
  for (const [u,c] of [[-22,"#e0574a"],[-8,"#5fa9b8"]]) { g.fillStyle = c; g.fillRect(u,-16,8,32); }
  g.restore();
  felt(g,box(-33,-15,5,30,1.5),"#d9cdb8",{lift:.6,fuzz:0});
  glaze(g,box(17,-5,9,10,2),"#e0574a",{lift:1});
}),x,y,{turn,sy:1-.24*pressed,sx:1});
const cup = (g,x,y,turn) => put(g,stamp("cup",[-20,-22,24,20],g => {
  g.lineWidth = 4;
  g.strokeStyle = "#4a93a6";
  g.beginPath(); g.arc(13,-1,8,-1.3,1.3); g.stroke();
  glaze(g,blob([[-14,-15],[0,-16],[14,-15],[12,10],[8,14],[-8,14],[-12,10]]),"#5fa9b8",{lift:2});
  glaze(g,oval(0,-15,14,3.6),"#2f6f80",{lift:0});
  star(g,-1,0,6,"#fff3c4");
}),x,y,{turn});
const foam = (g,x,y,size) => put(g,stamp("foam",[-34,-22,34,22],g => cotton(g,blob([[-26,-2],[-20,-12],[-8,-10],[0,-14],[9,-10],[21,-12],[27,-1],[20,11],[8,10],[-2,15],[-11,10],[-21,11]]),{hair:1.2,lift:1.6})),x,y,{sx:size});
function bubbles(g,x,y,clock,n,rise=60) {
  for (let i=0;i<n;i++) {
    const u = (clock*.42+i/n)%1, r = 3+(i*5)%4;
    put(g,stamp("bubble",[-12,-12,12,12],g => { glow(g,0,0,10,"#ffffff",.28); g.lineWidth = 1.2; g.strokeStyle = "rgba(255,255,255,.95)"; g.stroke(oval(0,0,9).path); g.fillStyle = "#fff"; g.fill(oval(-3,-3.6,2.4,1.5,-.7).path); }),x+(i-(n-1)/2)*11+7*Math.sin(clock*1.7+i*2),y-rise*u,{sx:r/9,alpha:Math.sin(Math.PI*u)});
  }
}
// Otwarta książka z obrazkami; `leaf` to kartka w połowie przewracania.
function book(g,x,y,size,leaf=0) {
  g.save();
  g.translate(x,y);
  g.scale(size,size);
  put(g,stamp("book",[-50,-34,50,36],g => {
    felt(g,blob([[-46,-24],[0,-20],[46,-24],[47,26],[0,31],[-47,26]]),"#c9443c",{lift:2.4});
    for (const s of [-1,1]) felt(g,blob([[0,-19],[s*20,-25],[s*42,-23],[s*43,22],[s*20,20],[0,26]]),"#fdf6e4",{lift:1,fuzz:0});
    star(g,-24,-3,9,"#ffc63f");
    felt(g,hillock(22,8),"#7fae5c",{lift:.6,fuzz:0});
    felt(g,oval(30,-10,5.5),"#ef7f2d",{lift:.5,fuzz:0});
    g.strokeStyle = "rgba(120,80,50,.35)";
    g.lineWidth = 1.6;
    for (const v of [11,16]) { g.beginPath(); g.moveTo(-36,v); g.lineTo(-10,v+2); g.stroke(); }
  }));
  if (leaf>0 && leaf<1) put(g,stamp("leafPage",[-2,-30,46,28],g => felt(g,blob([[0,-19],[20,-26],[42,-24],[43,21],[20,20],[0,26]]),"#fffaf0",{lift:1.4,fuzz:0})),0,0,{sx:Math.cos(Math.PI*leaf) || .01,sy:1+.12*Math.sin(Math.PI*leaf)});
  g.restore();
}
const hillock = (x,y) => blob([[x-16,y+8],[x-8,y-4],[x,y-8],[x+9,y-3],[x+17,y+7],[x,y+10]]);
// Chrapnięcia: litery „z” z filcu.
function snore(g,x,y,clock) {
  for (let i=0;i<3;i++) {
    const u = (clock*.32+i/3)%1;
    put(g,stamp("zed",[-12,-12,12,12],g => felt(g,outline([[-7,-8],[7,-8],[7,-4.5],[-1.5,4.5],[7,4.5],[7,8],[-7,8],[-7,4.5],[1.5,-4.5],[-7,-4.5]]),"#fff0c4",{lift:1.4,fuzz:.6})),x+34*u+4*Math.sin(u*9),y-46*u,{sx:.4+.6*u,turn:.2*Math.sin(u*7),alpha:Math.sin(Math.PI*u)});
  }
}

/* ---------- czynności ---------- */
const toBear = (g,pose,s,x=X) => stand(g,x,FLOOR,SIZE,pose,wearing(s));
const paws = (g,pose,s,x=X) => pawsOn(g,x,FLOOR,SIZE,pose,wearing(s));
const on = (g,pose,paint,x=X) => { g.save(); g.translate(x,FLOOR-SOLE*SIZE); g.scale(SIZE,SIZE); g.translate(0,pose.bob || 0); paint(g); g.restore(); };
// Miś w łóżku: tułów wystaje spod kołdry, łapy leżą na wierzchu.
function inBed(g,pose,s,{top}={}) {
  const [x,floor,size] = BED, full = {left:[-34,64],right:[34,64],...pose,noLegs:true};
  bear(g,x,floor-SOLE*size,size,full,wearing(s));
  cover(g,1);
  g.save(); g.translate(x,floor-SOLE*size); g.scale(size,size); g.translate(0,pose.bob || 0); top?.(g); g.restore();
  pawsOn(g,x,floor,size,full,wearing(s));
}
const WASH = {
  paste({g,s,t,clock}) {
    const k = span(t,.04,.26), squeeze = span(t,.34,.66), off = span(t,.72,.9), pose = {...idle(clock),look:[-.3,1-off],nod:2*(1-off),...mood(true,t>.74)};
    pose.right = blend(REST.right,blend([42,88],[56,40],off),k);
    pose.left = blend(REST.left,[lerp(-76,-54,squeeze),36],k*(1-off));
    toBear(g,pose,s);
    on(g,pose,g => {
      const r = arm(1,pose.right), l = arm(-1,pose.left);
      brush(g,r[0],r[1],lerp(0,.5,off),squeeze);
      if (off<.6 && k>.3) tube(g,l[0]+26,l[1]+16,.52,squeeze*(1-span(t,.66,.74)));
    });
    paws(g,pose,s);
  },
  // Z pastą pieni się po same uszy, bez pasty tylko drapie.
  brush({g,s,t,ok,clock}) {
    const k = span(t,.04,.2), go = t>.2 && t<.8 ? Math.sin(t*92) : 0, grown = ok ? span(t,.2,.62) : 0, off = ok ? span(t,.86,.98) : span(t,.6,.76);
    const pose = {...idle(clock),tilt:.03*go,look:[ok ? .2 : off>.5 ? .8 : .2,off>.5 ? .7 : .2],...ok ? {eyes:t>.4 ? "happy" : "open",mouth:"flat"} : mood(false,t>.62)};
    pose.right = blend(REST.right,blend([62+go*6,36],[60,62],off),k);
    toBear(g,pose,s);
    on(g,pose,g => {
      if (grown) foam(g,0,30,.35+.95*grown);
      const r = arm(1,pose.right);
      brush(g,r[0],r[1],lerp(.02,-.5,off),ok ? 1-grown : 0);
      if (ok) bubbles(g,4,4,clock,5,70);
    });
    paws(g,pose,s);
  },
  // Łyk z kubka i łuk wody do umywalki. Gdy nie ma czego płukać, woda tryska do góry.
  rinse({g,s,t,ok,clock}) {
    const drink = span(t,.04,.18)*(1-span(t,.34,.44)), spit = clamp((t-.46)/.34), jet = t>.44 && t<.82, clean = t>.84, pose = {...idle(clock),turn:ok ? .7*span(t,.36,.48) : 0,tilt:-.09*drink,look:ok ? [.6,.5] : [0,jet ? -1 : 0]};
    Object.assign(pose,ok ? clean ? {mouth:"open",eyes:"happy"} : {mouth:jet ? "o" : "smile"} : t>.6 ? {mouth:"o",eyes:"wide"} : {mouth:"smile"});
    pose.left = blend(REST.left,[-20,38],drink);
    toBear(g,pose,s);
    on(g,pose,g => {
      if (ok && t<.52) foam(g,pose.turn*20,30,1.3*(1-span(t,.42,.52)));
      if (drink>.05) { const l = arm(-1,pose.left); cup(g,l[0]+13,l[1]-5,.7*drink); }
    });
    paws(g,pose,s);
    const from = [X+(ok ? 15 : 0),FLOOR-SOLE*SIZE+25];
    if (jet) water(g,from,ok ? [SINK-6,186] : [X+4,FLOOR-SOLE*SIZE-44],ok ? 34 : 96,span(spit,0,.2),clock);
    if (ok && t>.84) sparkle(g,X+18,FLOOR-SOLE*SIZE+20,bump(t,.84,1));
    if (!ok && t>.62) drops(g,X,FLOOR-SOLE*SIZE-40,FLOOR-60,clock,8,"#8fcfee",46);
  }
};
function water(g,[x0,y0],[x1,y1],high,run,clock) {
  const n = 20, pts = Array.from({length:Math.max(3,Math.round(n*run)+2)},(_,i) => { const u = i/(n+1); return [lerp(x0,x1,u),lerp(y0,y1,u)-4*high*u*(1-u)+.7*Math.sin(clock*40+i)]; });
  g.save();
  g.lineCap = g.lineJoin = "round";
  for (const [w,c] of [[7,"#6db9df"],[3,"#d8f1fb"]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); pts.forEach(([x,y],i) => i ? g.lineTo(x,y) : g.moveTo(x,y)); g.stroke(); }
  g.restore();
  if (run>=1) for (let i=0;i<5;i++) { const u = (clock*3+i/5)%1; glaze(g,oval(x1+(i-2)*9*u,y1-14*Math.sin(Math.PI*u),1.8),"#a9dcf2",{lift:0,edge:0}); }
}
const sparkle = (g,x,y,k) => put(g,stamp("sparkle",[-16,-16,16,16],g => { glow(g,0,0,14,"#ffffff",.9); g.fillStyle = "#fff"; g.fill(outline([[0,-14],[2,-2],[14,0],[2,2],[0,14],[-2,2],[-14,0],[-2,-2]]).path); }),x,y,{sx:k,turn:.3,alpha:k});

const SLEEP = {
  pyjamas({g,s,t,clock}) {
    const x = 262, k = span(t,.08,.34)*.45+span(t,.42,.7)*.55, y = lerp(-172,0,k), off = span(t,.74,.9), pose = {...idle(clock),...mood(true,t>.7),look:[0,k<.3 ? -1 : 0]};
    pose.left = blend(k<.62 ? [-54,lerp(-2,20,k)] : [-56,lerp(20,92,(k-.62)/.38)],REST.left,off);
    pose.right = blend(k<.62 ? [54,lerp(-2,20,k)] : [56,lerp(20,92,(k-.62)/.38)],REST.right,off);
    if (k>.99) return toBear(g,pose,{pyjamas:1},x);
    toBear(g,pose,s,x);
    on(g,pose,g => {
      g.translate(0,y);
      for (const q of [-1,1]) limb(g,q*48,56,q*lerp(74,62,k),lerp(96,84,k),14.5,["felt","#8fbfe0"],27);
      for (const q of [-1,1]) limb(g,q*22,120,q*26,lerp(168,132,k),16,["felt","#8fbfe0"],27);
      put(g,garment("pyjamas"));
      felt(g,oval(0,34,24,8),"#5f8fb4",{lift:0});
    },x);
    paws(g,pose,s,x);
  },
  // Hop do łóżka i kołdra pod brodę. Bez piżamy kołdra łaskocze, z pianą robią się bańki.
  bed({g,s,t,ok,lack,clock}) {
    const go = clamp((t-.12)/.3), dip = bump(t,0,.14), out = ok ? 0 : clamp((t-.76)/.2), pull = span(t,.44,.66)*(1-span(t,.7,.8)*(ok ? 0 : 1));
    if (go<1 || out>0) {
      const u = out>0 ? 1-out : go, x = lerp(out>0 ? 316 : 330,BED[0],u), y = lerp(FLOOR+4,BED[1]-22,u)-40*Math.sin(Math.PI*u), size = lerp(SIZE,BED[2],u);
      const pose = {...idle(clock),bob:8*dip,left:[-60,lerp(80,22,Math.sin(Math.PI*u))],right:[60,lerp(80,22,Math.sin(Math.PI*u))],...out>0 ? {mouth:"o",eyes:"wide"} : {mouth:"open"}};
      cover(g,0);
      if (u===0) stand(g,x,y,size,pose,wearing(s)); else bear(g,x,y-SOLE*size,size,pose,wearing(s));
      return;
    }
    const tickle = !ok && lack==="pyjamas" && t>.52, pose = {...idle(clock),bob:-7*bump(t,.42,.5),tilt:tickle ? .1*Math.sin(t*46) : 0,...ok ? mood(true,t>.6) : tickle ? {mouth:"open",eyes:"happy"} : mood(false,t>.56)};
    const [x,floor,size] = BED;
    bear(g,x,floor-SOLE*size,size,{...pose,left:[-34,64],right:[34,64],noLegs:true},wearing(s));
    if (lack==="foam") { g.save(); g.translate(x,floor-SOLE*size); g.scale(size,size); foam(g,0,30,1.25); bubbles(g,6,14,clock,6,96); g.restore(); }
    g.save(); g.translate(tickle ? 2*Math.sin(t*60) : 0,0); cover(g,pull); g.restore();
    if (pull>.4) pawsOn(g,x,floor,size,{...pose,left:[-34,64],right:[34,64]},wearing(s));
  },
  book({g,s,t,ok,clock}) {
    const leaf = [clamp((t-.26)/.16),clamp((t-.56)/.16)].find(u => u>0 && u<1) || 0, late = t>.78;
    if (ok) return inBed(g,{...idle(clock),look:[.5*Math.sin(t*22),.9],left:[-44,66],right:[44,66],...late ? {eyes:"shut",mouth:"o"} : {mouth:"smile"}},s,{top:g => book(g,0,62,1.02,leaf)});
    // Na stojąco oczy same się zamykają.
    const doze = span(t,.4,.6), x = 262, pose = {...idle(clock),nod:doze*3,tilt:.16*doze*Math.sin(t*9),lean:.05*doze*Math.sin(t*9),look:[.4*Math.sin(t*22),.9],left:[-43,86],right:[43,86],...t>.46 ? {eyes:"shut",mouth:t>.7 ? "flat" : "o"} : {}};
    cover(g,0);
    toBear(g,pose,s,x);
    on(g,pose,g => book(g,0,84,1,leaf),x);
    paws(g,pose,s,x);
    if (t>.6) snore(g,x+34,FLOOR-SOLE*SIZE-30,clock);
  },
  lamp({g,s,t,clock}) {
    const reach = span(t,.06,.26)*(1-span(t,.44,.6)), off = t>.34;
    if (s.bed) {
      const pose = {...idle(clock),lean:-.14*reach,look:reach>.1 && !off ? [-1,.3] : [0,0],...t>.56 ? {eyes:"shut",mouth:"smile",bob:1.6*Math.sin(clock*1.6)} : {}};
      pose.left = blend([-34,64],grip(...BED,pose)(CORD[0]+5,CORD[1]+4),reach);
      inBed(g,pose,s);
      if (t>.62) snore(g,BED[0]+34,BED[1]-SOLE*BED[2]-26,clock);
    } else {
      const x = 196, pose = {...idle(clock),lean:-.08*reach,look:off ? [Math.sin(t*16),0] : [-1,.4],...off ? {eyes:"wide",mouth:"flat"} : {}};
      pose.left = blend(REST.left,grip(x,FLOOR,SIZE,pose)(CORD[0]+5,CORD[1]+4),reach);
      cover(g,0);
      toBear(g,pose,s,x);
    }
  }
};
// Po ciemku nic się nie udaje: Miś idzie z łapami przed sobą i maca, gdzie co jest.
function groping({g,s,t,clock}) {
  if (s.bed) return inBed(g,{...idle(clock),look:[Math.sin(t*14),-.3],eyes:"wide",mouth:t>.5 ? "o" : "flat"},s);
  const k = clamp(t/.6), sweep = 9*Math.sin(t*20), pose = {...idle(clock),eyes:"wide",mouth:t>.62 ? "o" : "flat",look:[t>.62 ? .9 : Math.sin(t*12),0],feet:k<1 ? steps(k*2.5) : undefined,left:[-26,44+sweep],right:[34,44-sweep]};
  cover(g,0);
  toBear(g,pose,s,lerp(120,262,k));
}
// W łóżku nie ma umywalki.
function noSink({g,s,t,clock},id) {
  const pose = {...idle(clock),look:[t>.2 && t<.7 ? 1.2*Math.sin(t*16) : 0,0],...mood(false,t>.6),right:[52,44],left:[-34,64]};
  inBed(g,pose,s);
  g.save(); g.translate(BED[0],BED[1]-SOLE*BED[2]); g.scale(BED[2],BED[2]);
  if (s.foam) foam(g,0,30,1.25);
  if (id==="rinse") cup(g,54,34,.2+.1*Math.sin(t*20)); else brush(g,52,44,.5+.1*Math.sin(t*20),id==="brush" && s.paste ? 1 : 0);
  g.restore();
  pawsOn(g,...BED,pose,wearing(s));
}

STORIES.night = {
  cam:[200,150,1],
  start:{},
  acts:{
    paste:{ms:2200,cam:[190,176,1.75],key:.6,needs:{dark:0,bed:0},does:{paste:1},sound:[[.36,"squish",600]]},
    brush:{ms:2600,cam:[194,150,1.8],key:.56,needs:{dark:0,bed:0,paste:1},does:{paste:0,foam:1},sound:[[.2,"scrub",1500]],oops:[[.2,"scrub",900],[.62,"boing"]]},
    rinse:{ms:2700,cam:[232,164,1.4],wide:[220,152,1.15],key:.64,needs:{dark:0,bed:0,foam:1},does:{foam:0,clean:1},sound:[[.16,"gurgle",600],[.46,"pour",800],[.85,"chime"]],oops:[[.16,"gurgle",600],[.46,"pour",800],[.8,"boing"]]},
    pyjamas:{ms:2300,cam:[262,176,1.35],key:.42,needs:{dark:0},does:{pyjamas:1},sound:[[.1,"rustle",500],[.44,"rustle",600]]},
    bed:{ms:2600,cam:[260,176,1.35],wide:[250,166,1.2],key:.7,needs:{dark:0,pyjamas:1,foam:0},does:{bed:1},sound:[[.12,"whoosh"],[.42,"thump"],[.5,"rustle",500]],oops:[[.12,"whoosh"],[.42,"thump"],[.78,"boing"]]},
    book:{ms:2800,cam:[240,190,1.65],wide:[250,170,1.3],key:.5,needs:{dark:0,bed:1},does:{read:1},sound:[[.26,"rustle",260],[.56,"rustle",260]],oops:[[.26,"rustle",260],[.6,"snore",900]]},
    lamp:{ms:3000,cam:[222,160,1.25],key:.8,does:{dark:1},sound:[[.33,"tick"],[.62,"snore",1000]]}
  },
  things:{
    paste:g => { g.scale(.9,.9); brush(g,34,14,-.2,1); },
    foam:g => { brush(g,36,18,.05); foam(g,-24,4,.85); bubbles(g,-14,4,.55,4,40); },
    pyjamas:g => { g.scale(.52,.52); g.translate(0,-80); for (const q of [-1,1]) { limb(g,q*48,56,q*68,92,14.5,["felt","#8fbfe0"],27); limb(g,q*22,120,q*26,156,16,["felt","#8fbfe0"],27); } put(g,garment("pyjamas")); },
    bed:g => { g.scale(.37,.37); g.translate(-276,-212); wood(g,box(168,136,24,128,8),"#a66f42",{lift:3,turn:Math.PI/2}); pillow(g); put(g,quilt()); },
    dark:g => { g.scale(.8,.8); g.translate(-124,-162); lamp(g,true); }
  },
  scene(f) {
    const {g,layer,s,act,t,lack,clock} = f, wash = act && WASH[act] && lack!=="dark" && lack!=="bed", home = wash || !act && !s.pyjamas && !s.bed && !s.dark;
    const night = act==="lamp" ? span(t,.33,.42) : s.dark ? 1 : 0;
    if (home) {
      layer(.8,() => put(g,bathroom()));
      layer(1,() => { put(g,sink()); if (act) WASH[act](f); else toBear(g,{...idle(clock),look:[.6,-.2],turn:.2},s); });
      return ["#ffd08a",.6];
    }
    layer(.8,() => put(g,bedroom()));
    layer(1,() => {
      lamp(g,!night,act==="lamp" ? bump(t,.2,.46) : 0);
      if (lack==="dark") groping(f);
      else if (lack==="bed" && WASH[act]) noSink(f,act);
      else if (act) SLEEP[act](f);
      else if (s.bed) inBed(g,s.dark ? {...idle(clock),eyes:"shut",bob:1.6*Math.sin(clock*1.6)} : idle(clock),s);
      else { cover(g,0); toBear(g,{...idle(clock),look:[-.5,0]},s,262); }
    });
    if (night) {
      // Ciemno: granat na wszystko, a potem srebrna smuga z okna i oczy Misia.
      layer(1,() => {
        const [x0,y0,x1,y1] = WIDE;
        g.save();
        g.globalAlpha = night;
        g.globalCompositeOperation = "multiply";
        g.fillStyle = "#6f7ccb";
        g.fillRect(x0,y0,x1-x0,y1-y0);
        g.globalCompositeOperation = "screen";
        const beam = g.createLinearGradient(330,60,210,270);
        beam.addColorStop(0,"rgba(170,185,255,.34)");
        beam.addColorStop(1,"rgba(130,150,240,0)");
        g.fillStyle = beam;
        // Kilka coraz węższych smug daje miękki brzeg.
        for (const k of [0,6,12,18]) { g.globalAlpha = night*.36; g.fill(outline([[284+k,40],[372-k,40],[318-k*1.6,300],[118+k*2,300]]).path); }
        g.globalAlpha = night;
        glow(g,344,62,60,"#fff0b8",.5);
        g.restore();
      });
      return ["#c9d2ff",.4*night];
    }
    return ["#ffc86a",.75];
  }
};
}
