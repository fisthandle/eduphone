"use strict";
// Gąsienica i motyl: ten sam listek, ta sama gałązka, a na nich coraz to ktoś inny.
{
const X = 112, FLOOR = 304, SIZE = .86, WEAR = {dungarees:1};
const EGG = [238,170], PERCH = [250,60];

const meadow = () => backdrop("meadow",g => {
  sky(g,["#63bfe0","#b4e2de","#fbf3cf"],190);
  glow(g,40,0,210,"#fff3b8",.75);
  felt(g,hills(170,158,174,164,176,166),"#b4d79a",{lift:3,fuzz:1.6});
  felt(g,hills(208,198,206,200,212,204),"#8dc26c",{lift:3,fuzz:1.8});
  // Kwiaty daleko na łące są nieostre.
  const r = dice(14);
  for (let i=0;i<40;i++) {
    const x = -50+500*r(), y = 184+r()*130, q = 3+(y-184)*.09+r()*4, c = ["#ffd45a","#f38c9c","#ffffff","#b58be0"][i%4];
    glow(g,x,y,q*2,c,.6);
    glow(g,x,y,q,c,.95);
  }
});
const leafShape = () => blob([[338,198],[306,170],[258,158],[212,163],[180,182],[208,204],[254,216],[304,212]]);
const BITES = [[180,184,15],[196,168,12],[197,199,12],[212,160,9],[215,206,10]];
// Listek; każdy kęs to okrągła dziura na brzegu.
const leaf = (g,bites=0) => put(g,stamp("bigLeaf"+bites,[168,146,350,228],g => {
  felt(g,leafShape(),"#5fae52",{lift:3,fuzz:1.2,edge:1.4});
  g.save();
  g.clip(leafShape().path);
  const shine = g.createLinearGradient(0,156,0,216);
  shine.addColorStop(0,"rgba(220,255,170,.4)");
  shine.addColorStop(.5,"rgba(220,255,170,0)");
  shine.addColorStop(1,"rgba(20,70,40,.35)");
  g.fillStyle = shine;
  g.fillRect(168,146,182,82);
  g.restore();
  g.save();
  g.clip(inset(leafShape(),2).path);
  g.strokeStyle = "rgba(226,246,178,.85)";
  g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(336,197); g.quadraticCurveTo(262,180,188,183); g.stroke();
  g.lineWidth = 1.3;
  for (const [x,y] of [[304,191],[276,187],[248,185],[222,184]]) for (const s of [-1,1]) { g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x-12,y+s*8,x-20,y+s*(s<0 ? 17 : 20)); g.stroke(); }
  g.restore();
  g.globalCompositeOperation = "destination-out";
  for (const [x,y,q] of BITES.slice(0,bites)) for (const [dx,dy,k] of [[0,0,1],[-7,3,.8],[-9,-4,.9]]) g.fill(oval(x+dx,y+dy,q*k).path);
}));
const stalk = () => stamp("stalk",[130,-45,460,345],g => {
  yarn(g,[[352,360],[344,280],[338,198],[336,120],[344,40],[352,-60]],"#6f9a45",9,{lift:3});
  yarn(g,[[338,66],[306,54],[262,56],[216,48],[190,52]],"#8c6a45",6.4,{lift:2.4});
  yarn(g,[[216,49],[204,38],[196,34]],"#8c6a45",3.4,{lift:1.4});
  for (const [x,y,turn,size] of [[342,250,-.5,.62],[344,262,3.5,.7],[346,40,-.35,.6],[196,34,3.7,.3],[192,52,2.9,.32],[306,54,-1.2,.3]]) {
    g.save();
    g.translate(x,y);
    g.rotate(turn);
    g.scale(size,size);
    felt(g,blob([[0,0],[28,-22],[70,-26],[112,-4],[76,20],[30,18]]),"#6fbb5c",{lift:2.4,fuzz:1.2,edge:1.4});
    g.strokeStyle = "rgba(226,246,178,.8)";
    g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(4,0); g.quadraticCurveTo(56,-8,104,-4); g.stroke();
    g.restore();
  }
});
// Trawa tuż przed nami: zasłania dół Misia i dodaje głębi.
const grass = () => backdrop("grassNear",g => {
  const r = dice(31);
  for (let i=0;i<120;i++) {
    const x = -60+520*r(), h = 26+r()*44, lean = (r()-.5)*30, w = 3+r()*3.4;
    felt(g,blob([[x-w,350],[x-w*.7+lean*.4,330-h*.5],[x+lean,322-h],[x+w*.7+lean*.4,330-h*.5],[x+w,350]]),mix("#4f9a45","#8cc85a",r()),{lift:1.4,fuzz:0,edge:.7});
  }
  for (const [x,y,c] of [[24,276,"#ffffff"],[172,284,"#ffd45a"],[196,292,"#ffffff"],[376,282,"#f38c9c"],[402,292,"#ffd45a"]]) daisy(g,x,y,c);
});
const daisy = (g,x,y,c) => {
  for (let i=0;i<9;i++) { const a = TAU*i/9; felt(g,oval(x+6.4*Math.cos(a),y+5.4*Math.sin(a),4.4,2.6,a),c,{lift:.6,edge:.5,fuzz:0}); }
  plush(g,oval(x,y,4),"#f0a030",{hair:1,lift:.4});
};

/* ---------- mieszkańcy listka ---------- */
const eggDot = (g,x,y,size=1,crack=0) => put(g,stamp("pearl"+(crack ? 1 : 0),[-10,-12,10,11],g => {
  glaze(g,oval(0,0,6.6,8.4),sphere(0,0,9,"#ffffff","#f6eec6","#b9ae70")(g),{lift:1.4,edge:.5});
  g.strokeStyle = "rgba(150,140,80,.4)";
  g.lineWidth = .8;
  for (const s of [-3.4,0,3.4]) { g.beginPath(); g.moveTo(s*.4,-8); g.quadraticCurveTo(s*1.4,0,s*.4,8); g.stroke(); }
  if (crack) { g.strokeStyle = "#5a4a30"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-6,-2); g.lineTo(-2.4,1); g.lineTo(.6,-3); g.lineTo(3.4,1); g.lineTo(6.4,-2); g.stroke(); }
}),x,y,{sx:size});
const wormHead = g => put(g,stamp("wormHead",[-20,-28,18,16],g => {
  for (const s of [-1,1]) { yarn(g,[[s*4-2,-9],[s*6-3,-17],[s*9-3,-21]],"#5a3a24",1.6,{lift:.4}); felt(g,oval(s*9-3,-22,2.7),"#f08a3a",{lift:.6}); }
  plush(g,oval(0,0,12.5,11.5),"#e8c23f",{hair:2,lift:1.6});
  for (const s of [-1,1]) {
    glaze(g,oval(s*5-3,-2,3.6,4.4),"#ffffff",{lift:.5,edge:0});
    glaze(g,oval(s*5-3.8,-1.4,2,2.6),"#2b1712",{lift:0,edge:0});
    felt(g,oval(s*8.4-2.4,4,2.4,1.6),"#ee8468",{lift:0,edge:0,fuzz:0});
  }
  g.strokeStyle = INK;
  g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(-6,5); g.quadraticCurveTo(-3,8.4,1,5); g.stroke();
}));
const ring = (g,i,x,y,turn=0) => put(g,stamp("ring"+i%2,[-14,-14,14,17],g => {
  for (const s of [-1,1]) felt(g,oval(s*3,9.4,2.4,3.4),"#c76b2c",{lift:.6,fuzz:0});
  plush(g,oval(0,0,10),i%2 ? "#8fc648" : "#aedb5c",{hair:2,lift:1.4});
  felt(g,oval(0,-3,3,2.8),"#f08a3a",{lift:0,edge:.4,fuzz:.6});
}),x,y,{turn});
// Gąsienica: siedem kółek za głową. `trail(i)` mówi, gdzie jest kółko numer i.
function worm(g,x,y,size,{turn=0,wave=0,bite=0,leaves=0,trail}={}) {
  g.save();
  g.translate(x,y);
  g.rotate(turn);
  g.scale(size,size);
  const at = trail || (i => [i*11.4,-2.6*Math.sin(wave+i*1.05)-(i ? 0 : bite)]);
  for (let i=6;i>0;i--) ring(g,i,...at(i),trail ? 1.4 : 0);
  if (leaves) for (const s of [-1,1]) put(g,stamp("wingLeaf",[-4,-16,44,14],g => felt(g,blob([[0,0],[12,-11],[28,-12],[40,-3],[28,8],[12,8]]),"#5fae52",{lift:1.6,stitch:"#e2f6b2",seam:2.6})),28,-9,{turn:-Math.PI/2+s*(.75+leaves*.5),sx:.9});
  const [u,v] = at(0);
  g.translate(u-3,v-4);
  if (trail) g.rotate(-turn);
  wormHead(g);
  g.restore();
}
const pod = (g,turn=0,empty=0,alpha=1) => put(g,stamp("pod"+empty,[-22,-6,22,72],g => {
  yarn(g,[[0,-4],[0,8]],"#e9dcc0",2.4);
  felt(g,blob([[0,4],[9,12],[14,28],[11,48],[2,64],[-8,50],[-13,30],[-9,12]]),empty ? "#c9b98a" : "#7fae4c",{lift:2.4,fuzz:.8,edge:1.6});
  g.strokeStyle = empty ? "rgba(110,86,50,.5)" : "rgba(38,80,30,.5)";
  g.lineWidth = 1.4;
  for (const v of [22,32,42]) { g.beginPath(); g.moveTo(-12,v); g.quadraticCurveTo(0,v+6,12.6,v-1); g.stroke(); }
  if (empty) felt(g,blob([[-1,18],[7,26],[7,46],[1,58],[-5,44],[-6,28]]),"#6d5836",{lift:0,fuzz:0});
  else for (const [u,v] of [[-6,16],[6,15],[-9,24],[9,23]]) glaze(g,oval(u,v,1.7),"#ffd45a",{lift:.5,edge:.4});
}),...PERCH,{turn,alpha});
// Motyl z rozłożonymi albo pomiętymi skrzydłami; `flap` to machnięcie.
const wing = g => {
  const pair = [[[1,-5],[14,-32],[38,-43],[55,-34],[50,-12],[26,3]],[[2,0],[24,3],[42,12],[40,30],[24,38],[8,20]]];
  for (const pts of pair) {
    const shape = blob(pts);
    felt(g,shape,"#4a2620",{lift:1.8,fuzz:.8});
    felt(g,inset(shape,4),"#f59a2f",{lift:0,fuzz:.5});
  }
  g.save();
  g.clip(inset(blob(pair[0]),4).path);
  glow(g,14,-14,30,"#ffe27a",.85);
  g.restore();
  g.strokeStyle = "rgba(74,38,32,.75)";
  g.lineWidth = 1.5;
  for (const [u,v] of [[40,-35],[46,-22],[36,-8]]) { g.beginPath(); g.moveTo(4,-5); g.quadraticCurveTo(u*.5,v*.75,u,v); g.stroke(); }
  for (const [u,v,q] of [[49,-34,1.7],[51.6,-27,1.5],[50.4,-19,1.5],[40,-40,1.6]]) felt(g,oval(u,v,q),"#fff6dc",{lift:0,edge:0,fuzz:0});
  felt(g,oval(28,20,5.6),"#3f86c9",{lift:.5,fuzz:.6});
  felt(g,oval(28,20,2.4),"#fff6dc",{lift:0,edge:0,fuzz:0});
};
function moth(g,x,y,size,{open=1,flap=0,turn=0}={}) {
  g.save();
  g.translate(x,y);
  g.rotate(turn);
  g.scale(size,size);
  const wide = lerp(.36,1,open)*(1-.72*Math.abs(Math.sin(flap))), tall = lerp(.62,1,open);
  for (const s of [-1,1]) { g.save(); g.scale(s,1); g.rotate((1-open)*1.05); put(g,stamp("mothWing",[-6,-50,62,46],wing),0,0,{sx:wide,sy:tall}); g.restore(); }
  put(g,stamp("mothBody",[-14,-36,14,28],g => {
    for (const s of [-1,1]) { yarn(g,[[s*2,-17],[s*6,-26],[s*10,-31]],"#4a2620",1.4,{lift:.3}); felt(g,oval(s*10,-31.6,2),"#4a2620",{lift:.3}); }
    plush(g,blob([[0,-10],[5,-4],[4.4,12],[0,24],[-4.4,12],[-5,-4]]),"#7a4a2c",{hair:1.6,lift:1.4});
    plush(g,oval(0,-14,7,6.6),"#8c5a34",{hair:1.6,lift:1});
    for (const s of [-1,1]) glaze(g,oval(s*2.7,-15,1.6,2.1),"#1d0b0a",{lift:0,edge:0});
  }));
  g.restore();
}
// Kto teraz mieszka na listku albo na gałązce.
function dweller(g,s,clock,skip) {
  if (s.shell) pod(g,0,1);
  if (skip) return;
  if (s.egg) eggDot(g,...EGG);
  if (s.cat) worm(g,228,166,.55,{wave:clock*3});
  if (s.big) worm(g,226,158,.95,{wave:clock*3});
  if (s.pupa) pod(g,.05*Math.sin(clock*1.7));
  if (s.out && !s.flown) moth(g,PERCH[0]+6,PERCH[1]+58,.92,{open:s.dry ? 1 : 0,flap:s.dry ? .22+.2*Math.sin(clock*2) : 0});
}

/* ---------- Miś z lupą ---------- */
const toBear = (g,pose) => stand(g,X,FLOOR,SIZE,{...pose,noLegs:true},WEAR);
const over = (g,pose) => pawsOn(g,X,FLOOR,SIZE,pose,WEAR);
const hand = (pose,x,y) => grip(X,FLOOR,SIZE,pose)(x,y);
// Lupa: w szkiełku widać to samo, tylko większe.
function lens(g,x,y,paint) {
  const r = 27;
  put(g,stamp("handle",[-46,-6,4,46],g => wood(g,pill(-4,4,-34,34,4.4,5.4),"#a66f42",{lift:2.2})),x-15,y+15);
  g.save();
  g.beginPath();
  g.arc(x,y,r,0,TAU);
  g.fillStyle = "#cfeaf0";
  g.fill();
  g.clip();
  g.translate(x,y);
  g.scale(2.1,2.1);
  g.translate(-x,-y);
  paint(g);
  g.restore();
  put(g,stamp("rim",[-34,-34,34,34],g => {
    g.fillStyle = "rgba(255,255,255,.4)";
    g.fill(blob([[-19,-8],[-10,-19],[-3,-21],[-13,-7],[-17,4]]).path);
    g.lineWidth = 5.4;
    shadow(g,2);
    g.strokeStyle = "#d9a03c";
    g.beginPath(); g.arc(0,0,r+1,0,TAU); g.stroke();
    g.shadowColor = "transparent";
    g.lineWidth = 1.6;
    g.strokeStyle = "rgba(255,246,200,.9)";
    g.beginPath(); g.arc(-.6,-.8,r+2,2.6,5.2); g.stroke();
  }),x,y);
}
// Miś przykłada lupę do miejsca (x,y); k to jak bardzo już ją wyciągnął.
function look(g,pose,x,y,k,paint) {
  const lx = lerp(150,x,k), ly = lerp(240,y,k);
  pose.right = hand(pose,lx-44,ly+44);
  toBear(g,pose);
  lens(g,lx,ly,paint);
  over(g,pose);
}
const silk = (g,k,x,y0,y1) => { for (let i=0;i<6*k;i++) { const v = lerp(y0,y1,(i+.5)/6); yarn(g,[[x-11,v+3],[x+2,v+5],[x+15,v-3]],"#fffaf0",2.6,{lift:.7}); } };

const ACTS = {
  egg({g,s,t,clock}) {
    const come = span(t,0,.32), go = span(t,.7,1), x = lerp(lerp(420,286,come),430,go), y = lerp(lerp(20,146,come),-10,go)-24*Math.sin(Math.PI*come), laid = t>.46, k = span(t,.34,.5);
    leaf(g); eggs();
    function eggs() { if (laid) eggDot(g,...EGG,ease(clamp((t-.46)/.08))); }
    moth(g,x,y,.8,{flap:come<1 || go>0 ? clock*16 : .12+.3*Math.abs(Math.sin(clock*2.4-3.1)),turn:.12});
    look(g,{...idle(clock),turn:.5,look:[.9,lerp(-.6,.2,k)],...mood(true,t>.62)},...EGG,k,g => { leaf(g); eggs(); });
  },
  // Jajko pęka i wychyla się głowa. Bez jajka w lupie jest tylko listek.
  hatch({g,s,t,ok,clock}) {
    const near = span(t,.02,.24)*(1-span(t,.76,.94)), pop = span(t,.36,.5), walk = span(t,.6,.96), rock = t<.38 ? .16*Math.sin(t*70)*span(t,.2,.36) : 0;
    const spot = ok ? EGG : [lerp(EGG[0]-26,EGG[0]+34,.5+.5*Math.sin(t*9)),EGG[1]];
    const life = g => {
      leaf(g,s.holes ? 5 : 0);
      if (!ok) return;
      if (walk>0) worm(g,lerp(EGG[0]+2,228,walk),lerp(EGG[1]-2,166,walk),lerp(.3,.55,walk),{wave:clock*8});
      g.save(); g.translate(...EGG); g.rotate(rock); g.translate(-EGG[0],-EGG[1]);
      if (walk<.4 && pop>0) { g.save(); g.translate(EGG[0],EGG[1]-7*pop); g.scale(.52*pop,.52*pop); wormHead(g); g.restore(); }
      put(g,stamp("halfPearl"+(pop>0 ? 1 : 0),[-10,-12,10,11],g => { if (pop>0) { g.beginPath(); g.moveTo(-10,-1); g.lineTo(-5,-3); g.lineTo(-2,1); g.lineTo(1.6,-3); g.lineTo(5,1); g.lineTo(10,-2); g.lineTo(10,12); g.lineTo(-10,12); g.closePath(); g.clip(); } glaze(g,oval(0,0,6.6,8.4),sphere(0,0,9,"#ffffff","#f6eec6","#b9ae70")(g),{lift:1.4,edge:.5}); }),...EGG,{alpha:1-span(t,.8,.96)});
      g.restore();
    };
    life(g);
    look(g,{...idle(clock),turn:.5,look:[.9,.2],...mood(ok,t>(ok ? .44 : .62))},...spot,near,life);
  },
  // Chrup, chrup: w listku przybywa dziur, a gąsienica rośnie.
  eat({g,s,t,ok,clock}) {
    const pose = {...idle(clock),turn:.5,look:[.9,.2],...mood(ok,t>.7)};
    if (ok) {
      const k = clamp((t-.1)/.72), bites = Math.min(5,Math.floor(k*6)), size = lerp(.55,.95,span(t,.1,.86));
      leaf(g,bites);
      worm(g,lerp(228,226,k),lerp(166,158,k),size,{wave:clock*3,bite:k>0 && k<1 ? 3*Math.sin(t*70) : 0});
      for (let i=0;i<4;i++) { const u = (clock*1.7+i/4)%1; if (k>0 && k<1) put(g,stamp("crumb",[-4,-4,4,4],g => felt(g,oval(0,0,2.6,1.8),"#7cc65c",{lift:.6,fuzz:0})),212-8*i*u,170+44*u*u,{turn:u*5}); }
      return toBear(g,pose);
    }
    // Nie ma kto jeść, więc Miś próbuje sam. Fe.
    const bite = span(t,.18,.4), yuck = t>.56;
    Object.assign(pose,yuck ? {mouth:"wave",eyes:"wide",brow:.4,look:[.4,.6]} : {mouth:t>.3 ? "flat" : "smile",lean:.2*bite},{nod:!yuck && t>.36 ? 1.6*Math.abs(Math.sin(t*50)) : 0});
    leaf(g,yuck || t>.42 ? 1 : 0);
    dweller(g,s,clock);
    pose.right = hand(pose,lerp(150,172,bite),lerp(240,204,bite));
    toBear(g,pose);
  },
  // Gąsienica wspina się na gałązkę i owija nitką.
  pupa({g,s,t,ok,clock}) {
    const up = span(t,.04,.34), wrap = span(t,.4,.7), done = span(t,.7,.84), pose = {...idle(clock),turn:.45,look:[.8,-.6],...mood(ok,t>(ok ? .8 : .6))};
    leaf(g,s.holes ? 5 : 0);
    toBear(g,pose);
    if (ok) {
      const x = lerp(226,PERCH[0]-4,up), y = lerp(158,PERCH[1]+64,up)-30*Math.sin(Math.PI*up), hang = i => [7*Math.sin(i*.5)+1.5*Math.sin(clock*3+i),-i*9.6];
      if (done<1) { g.save(); g.globalAlpha = 1-done; worm(g,x,y,.95,up>.55 ? {trail:hang} : {wave:clock*7,turn:up*1.4}); silk(g,wrap,PERCH[0],PERCH[1]+4,PERCH[1]+50); g.restore(); }
      if (done>0) pod(g,.12*Math.sin(t*30)*(1-done),0,done);
    } else {
      // Sama nitka albo mała gąsienica na huśtawce.
      const a = .5*Math.sin(t*13), n = Math.sin(a), c = Math.cos(a), end = [PERCH[0]+66*n,PERCH[1]+66*c], down = span(t,.02,.2);
      yarn(g,[PERCH,[lerp(PERCH[0],end[0],.5),lerp(PERCH[1],end[1],.5)*1],[PERCH[0]+66*n*down,PERCH[1]+66*c*down]],"#fffaf0",2.4);
      if (s.cat && down===1) worm(g,end[0]-16,end[1]+2,.55,{wave:clock*3,turn:-a*.6});
      else dweller(g,s,clock);
    }
  },
  emerge({g,s,t,ok,clock}) {
    const shake = t<.42 ? .13*Math.sin(t*62)*span(t,.06,.3) : 0, out = span(t,.42,.72), pose = {...idle(clock),turn:.45,look:[.8,-.4],...mood(ok,t>(ok ? .62 : .6))};
    leaf(g,s.holes ? 5 : 0);
    toBear(g,pose);
    if (!ok) return pretend({g,s,t,clock});
    pod(g,shake,out>0 ? 1 : 0);
    if (out>0) moth(g,PERCH[0]+6,PERCH[1]+lerp(34,58,out),.92*lerp(.5,1,out),{open:0,flap:0,turn:.05*Math.sin(t*20)});
  },
  // Słońce suszy skrzydła. Kto skrzydeł nie ma, ten się tylko opala.
  dry({g,s,t,ok,clock}) {
    const pose = {...idle(clock),turn:.45,look:[.8,-.4],...mood(ok,t>(ok ? .7 : .62))};
    leaf(g,s.holes ? 5 : 0);
    toBear(g,pose);
    if (ok) { pod(g,0,1); return moth(g,PERCH[0]+6,PERCH[1]+58,.92,{open:span(t,.24,.76),flap:t>.76 ? .4*Math.abs(Math.sin(t*26)) : 0}); }
    if (s.big || s.cat) return worm(g,s.big ? 224 : 230,s.big ? 158 : 166,s.big ? .95 : .55,{wave:clock*1.2});
    dweller(g,s,clock);
  },
  fly({g,s,t,ok,clock}) {
    leaf(g,s.holes ? 5 : 0);
    if (s.shell) pod(g,0,1);
    const start = [PERCH[0]+6,PERCH[1]+58];
    if (ok) {
      const k = clamp((t-.12)/.88), way = [start,[214,92],[172,104],[166,66],[214,34],[300,20],[440,-40]], n = k*(way.length-1), i = Math.min(way.length-2,Math.floor(n)), [a,b] = [way[i],way[i+1]], u = n-i;
      const x = lerp(a[0],b[0],u), y = lerp(a[1],b[1],u)+5*Math.sin(t*26);
      const pose = {...idle(clock),turn:.35,look:[clamp((x-X)/90,-1,1),clamp((y-150)/70,-1,1)],mouth:"open",eyes:t>.5 ? "happy" : "open",right:t>.3 ? [58,22+5*Math.sin(t*30),.2] : [54,92],palms:t>.3 ? "r" : ""};
      toBear(g,pose);
      return moth(g,x,y,.95,{flap:(t-.42)*46,turn:.25*Math.sin(t*9)});
    }
    const pose = {...idle(clock),turn:.45,look:[.8,t>.5 ? .3 : -.4],...mood(false,t>.6)};
    toBear(g,pose);
    if (!s.out) return pretend({g,s,t,clock});
    // Mokre skrzydła nie niosą: motyl zjeżdża na listek jak na spadochronie.
    const slide = span(t,.36,.7), flap = t<.7 ? Math.sin(t*60)*.3 : 0;
    moth(g,lerp(start[0],250,slide)+12*Math.sin(slide*9)*(1-slide),lerp(start[1],152,slide)-8*bump(t,.14,.36),.92,{open:.12,flap,turn:.1*Math.sin(t*20)*(1-slide)});
  }
};
// Gąsienica udaje motyla: dwa listki, podskok i miękkie plaśnięcie.
function pretend({g,s,t,clock}) {
  if (!s.big && !s.cat) return dweller(g,s,clock);
  const jump = bump(t,.3,.56)+.4*bump(t,.58,.72), k = s.big ? .95 : .55, on = span(t,.08,.22);
  worm(g,s.big ? 226 : 228,(s.big ? 158 : 166)-46*jump,k,{wave:clock*4,leaves:on*(1+.5*Math.sin(t*80)*(jump>0 ? 1 : 0))});
}

STORIES.butterfly = {
  cam:[200,150,1],
  start:{},
  acts:{
    egg:{ms:2700,cam:[222,146,1.3],key:.6,does:{egg:1},sound:[[.02,"flutter",700],[.46,"plop"],[.7,"flutter",600]]},
    hatch:{ms:2700,cam:[208,172,1.55],key:.55,needs:{egg:1},does:{egg:0,cat:1},sound:[[.22,"tick"],[.3,"tick"],[.38,"crack"],[.5,"pop"]]},
    eat:{ms:2700,cam:[208,172,1.5],key:.7,needs:{cat:1},does:{cat:0,big:1,holes:1},sound:[[.12,"munch",1600]],oops:[[.34,"munch",500],[.62,"boing"]]},
    pupa:{ms:2700,cam:[212,124,1.5],key:.62,needs:{big:1},does:{big:0,pupa:1},sound:[[.06,"rustle",500],[.42,"rustle",700],[.74,"pop"]]},
    emerge:{ms:2600,cam:[212,124,1.5],key:.72,needs:{pupa:1},does:{pupa:0,out:1,shell:1},sound:[[.1,"rustle",600],[.42,"crack"],[.62,"pop"]]},
    dry:{ms:2700,cam:[212,116,1.35],key:.74,needs:{out:1},does:{dry:1},sound:[[.06,"sunny",1700],[.74,"chime"]]},
    fly:{ms:2900,cam:[204,122,1.25],key:.42,needs:{dry:1},does:{flown:1},sound:[[.06,"flutter",1900],[.5,"chime"]],oops:[[.14,"flutter",700],[.68,"boing"]]}
  },
  things:{
    egg:g => eggDot(g,0,0,3.2),
    cat:g => worm(g,-14,8,.62),
    big:g => worm(g,-24,8,.95),
    pupa:g => { g.translate(-PERCH[0],-PERCH[1]-32); pod(g); },
    out:g => moth(g,0,0,.95,{open:0}),
    dry:g => moth(g,0,4,.8)
  },
  scene(f) {
    const {g,layer,s,act,t,clock} = f, sun = act==="dry" ? span(t,.02,.26) : 0;
    layer(0,() => { put(g,meadow()); cloud(g,300+9*Math.sin(clock*.1),54,.7,.9); cloud(g,120+7*Math.sin(clock*.13+2),34,.5,.8); });
    if (sun) layer(.3,() => sunDisc(g,140,lerp(-30,56,sun),clock,sun));
    layer(1,() => {
      put(g,stalk());
      if (act) { if (s.shell && act!=="dry" && act!=="fly") pod(g,0,1); ACTS[act](f); }
      else { leaf(g,s.holes ? 5 : 0); dweller(g,s,clock); toBear(g,{...idle(clock),turn:.4,look:[.8,0]}); }
    });
    layer(1.15,() => put(g,grass()));
    return ["#fff0a8",.6+.25*sun];
  }
};
}
