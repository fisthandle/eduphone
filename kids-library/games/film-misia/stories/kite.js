"use strict";
// Latawiec: patyki, papier, ogon i sznurek, a potem wiatr.
{
const HOME = 128, FLOOR = 262, SIZE = .72, WEAR = {sweater:1}, SKYHIGH = [278,70], BOUGH = [336,112];
// Latawiec w budowie stoi obok Misia, w zasięgu łapy.
const DESK = [208,158,1.35], WORK = 112;

const far = () => backdrop("autumnFar",g => {
  sky(g,["#4a9ad2","#9fd0ea","#fdeccb"],200);
  glow(g,60,20,150,"#fff2c4",.6);
  felt(g,hills(172,158,174,164,178,168),"#b7c9b0",{lift:3,fuzz:1.6});
  for (const [x,y,q,c] of [[-16,176,20,"#e39a4a"],[22,170,16,"#d97a45"],[70,172,18,"#e8b64c"],[118,176,14,"#cf6a45"],[158,176,17,"#e39a4a"],[212,172,15,"#e8b64c"],[248,174,19,"#d97a45"]]) {
    wood(g,box(x-2,y-4,4,14,1),"#8c5f40",{lift:.6});
    plush(g,oval(x,y-q*.8,q*.86,q),c,{hair:2.4,lift:1.6});
  }
  felt(g,hills(200,190,202,194,206,198),"#d6bd6c",{lift:3,fuzz:1.8});
});
const near = () => backdrop("autumnNear",g => {
  felt(g,blob([[-90,236],[-10,240],[100,234],[220,238],[330,232],[490,236],[490,380],[-90,380]]),"#a9b856",{lift:3,fuzz:2.4});
  const r = dice(17);
  for (let i=0;i<54;i++) {
    const x = -50+500*r(), y = 246+r()*88;
    g.strokeStyle = r()<.5 ? "#7d8f3c" : "#d2d47c";
    g.lineWidth = 1.2;
    for (const d of [-1,0,1]) { g.beginPath(); g.moveTo(x+d*2,y); g.quadraticCurveTo(x+d*3,y-4,x+d*4.8,y-7-r()*4); g.stroke(); }
  }
  for (let i=0;i<22;i++) autumnLeaf(g,-40+480*r(),252+r()*80,r()*TAU,["#d97a45","#e8b64c","#c9503c"][i%3],.5+.4*r());
  // Drzewo przy prawym brzegu
  ground(g,352,252,44,8,.4);
  wood(g,blob([[338,254],[344,214],[342,176],[350,150],[364,150],[366,180],[366,214],[374,254]]),"#8c5f40",{lift:3,turn:Math.PI/2});
  wood(g,blob([[346,176],[328,154],[316,146],[318,141],[334,146],[352,162]]),"#8c5f40",{lift:2});
  crown(g,0);
});
const autumnLeaf = (g,x,y,turn,c,size=1) => { g.save(); g.translate(x,y); g.rotate(turn); g.scale(size,size); felt(g,blob([[-9,0],[-3,-6],[4,-5],[11,0],[4,5],[-3,6]]),c,{lift:1,fuzz:.5}); g.strokeStyle = "rgba(110,50,20,.5)"; g.lineWidth = 1; g.beginPath(); g.moveTo(-8,0); g.lineTo(9,0); g.stroke(); g.restore(); };
// Korona: tył pod latawcem i kilka kęp przed nim.
function crown(g,front) {
  const tufts = front ? [[316,140,17,"#e39a4a"],[350,146,20,"#d97a45"]] : [[352,96,46,"#d97a45"],[390,112,34,"#c9603c"],[318,112,33,"#e39a4a"],[336,74,31,"#e8b64c"],[376,72,30,"#e39a4a"],[356,122,34,"#e8b64c"],[330,136,22,"#d97a45"],[388,140,24,"#e39a4a"]];
  for (const [x,y,q,c] of tufts) plush(g,oval(x,y,q,q*.88),c,{hair:5,lift:2.4});
  const r = dice(front ? 4 : 8);
  for (let i=0;i<(front ? 6 : 34);i++) { const [x,y,q] = tufts[i%tufts.length], a = r()*TAU, d = q*.72*Math.sqrt(r()); autumnLeaf(g,x+d*Math.cos(a),y+d*Math.sin(a)*.86,r()*TAU,["#f3c65a","#e8823f","#c9503c","#f0a648"][i%4],.62); }
}

/* ---------- latawiec ---------- */
const TOP = 34, SIDE = 25, LOW = 44;
const spar = (g,x1,y1,x2,y2) => wood(g,pill(x1,y1,x2,y2,2.3,2.3),"#b57a48",{lift:1.2});
const cross = () => stamp("spars",[-32,-44,32,54],g => {
  spar(g,0,-TOP-2,0,LOW+2);
  spar(g,-SIDE-2,-6,SIDE+2,-6);
  for (const s of [-1,1]) yarn(g,[[-5,-6-s*5],[5,-6+s*5]],"#fff0cc",2.2,{lift:.5});
});
const cloth = () => stamp("kiteCloth",[-34,-44,34,54],g => {
  const q = [[0,-TOP],[SIDE,-6],[0,LOW],[-SIDE,-6]], mid = [0,-6], tones = ["#3f86c9","#fdf3dc","#e0574a","#2f9fa3"];
  shadow(g,2.4); g.fillStyle = "#e0574a"; g.fill(outline(q).path); g.shadowColor = "transparent";
  q.forEach((p,i) => felt(g,outline([p,q[(i+1)%4],mid]),tones[i],{lift:0,fuzz:.4,edge:.7}));
  sew(g,inset(outline(q),2.6),"#ffd98a",1.1);
  for (const s of [-1,1]) glaze(g,oval(s*6.4,3,2.4,3.1),INK,{lift:0,edge:0});
  g.strokeStyle = INK;
  g.lineWidth = 1.9;
  g.lineCap = "round";
  g.beginPath(); g.moveTo(-5.4,11); g.quadraticCurveTo(0,17.4,5.4,11); g.stroke();
});
const bow = (g,x,y,turn,c,size=1) => put(g,stamp("bow"+c,[-13,-9,13,9],g => { for (const s of [-1,1]) felt(g,outline([[0,0],[s*10,-6],[s*10,6]]),c,{lift:.9,fuzz:.5}); glaze(g,oval(0,0,2.6),dim(c,.25),{lift:.6}); }),x,y,{turn,sx:size});
// Ogon faluje; `n` to liczba przywiązanych kokardek.
function ribbon(g,x,y,clock,n=4,sway=1,down=1) {
  const at = i => [x+sway*(7+i*2.4)*Math.sin(clock*3.4-i*.9)*(i ? 1 : 0),y+i*15*down];
  yarn(g,[0,1,2,3,4].map(at),"#fff0cc",2,{lift:.6});
  for (let i=1;i<=n;i++) bow(g,...at(i),.4*Math.sin(clock*3+i),["#ffc63f","#e0574a","#3f86c9","#ffc63f"][i-1],.95);
}
function kite(g,x,y,size,s,{turn=0,clock=0,sway=1,bows=4,k=1}={}) {
  g.save();
  g.translate(x,y);
  g.rotate(turn);
  g.scale(size,size);
  if (s.tail) ribbon(g,0,LOW,clock,bows,sway);
  if (s.sticks) put(g,cross());
  if (s.paper) put(g,cloth(),0,0,{alpha:k});
  g.restore();
}
const reel = (g,x,y,turn=0) => put(g,stamp("reel",[-16,-14,16,14],g => { wood(g,box(-14,-3,28,6,3),"#a66f42",{lift:1.2}); felt(g,box(-7,-8,14,16,4),"#fff0cc",{lift:1.2}); g.strokeStyle = "rgba(170,120,60,.6)"; g.lineWidth = 1; for (let i=-5;i<8;i+=3) { g.beginPath(); g.moveTo(-7,i); g.lineTo(7,i-2); g.stroke(); } for (const s of [-1,1]) wood(g,box(s*8-1.6,-10,3.2,20,1.4),"#8c5a34",{lift:.8}); }),x,y,{turn});
function thread(g,[x1,y1],[x2,y2],sag=14) {
  g.lineCap = "round";
  for (const [w,c,d] of [[2,"rgba(90,50,30,.35)",1],[1.3,"#fffaf0",0]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(x1,y1+d); g.quadraticCurveTo((x1+x2)/2,(y1+y2)/2+sag+d,x2,y2+d); g.stroke(); }
}
// Podmuch: smugi i liście.
function gust(g,k,clock,strong=1) {
  g.lineCap = "round";
  for (let i=0;i<5;i++) {
    const u = (clock*.9+i*.21)%1, x = -60+500*u, y = 52+i*34+9*Math.sin(i*4);
    g.strokeStyle = "rgba(255,255,255,"+.75*k*Math.sin(Math.PI*u)+")";
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(x,y); g.bezierCurveTo(x+30,y-9,x+58,y+9,x+86,y-1); g.quadraticCurveTo(x+100,y-9,x+92,y-13); g.stroke();
  }
  for (let i=0;i<7*strong;i++) { const u = (clock*.55+i*.145)%1; g.save(); g.globalAlpha *= k; put(g,stamp("flying"+i%3,[-14,-10,14,10],g => autumnLeaf(g,0,0,0,["#e8823f","#f3c65a","#c9503c"][i%3])),-50+500*u,90+((i*53)%130)+16*Math.sin(u*9+i),{turn:clock*3+i,sx:.9}); g.restore(); }
}

const toBear = (g,x,pose,up=0) => stand(g,x,FLOOR,SIZE,pose,WEAR,up);
const over = (g,x,pose,up=0) => pawsOn(g,x,FLOOR,SIZE,pose,WEAR,up);
const at = (x,pose,up=0) => grip(x,FLOOR,SIZE,pose,up);
const onDesk = (g,s,o={}) => { ground(g,DESK[0],FLOOR+3,32,6,.26); kite(g,...DESK,s,{sway:.5,...o}); };
// Lewy róg latawca: za niego Miś go trzyma.
const CORNER = [DESK[0]-SIDE*DESK[2]-1,DESK[1]-6*DESK[2]+2];

const MAKE = {
  // Dwa patyki na krzyż i sznurek dookoła.
  sticks({g,t,clock}) {
    const k = span(t,.08,.44), wind = clamp((t-.5)/.32), off = t>.84, pose = {...idle(clock),turn:.45,look:[.9,.2],lean:.08*k,...mood(true,off)};
    const [x,y,size] = DESK, u = lerp(x-52,x,k), v = lerp(y+44,y,k);
    pose.right = at(WORK,pose)(lerp(u-22,CORNER[0]+2,k),lerp(v+6,CORNER[1],k));
    ground(g,x,FLOOR+3,20,5,.24);
    toBear(g,WORK,pose);
    g.save(); g.translate(x,y); g.scale(size,size);
    if (wind>=1) put(g,cross()); else {
      spar(g,0,-TOP-2,0,LOW+2);
      g.save(); g.translate((u-x)/size,(v-y)/size); g.rotate(lerp(-.7,0,k)); spar(g,-SIDE-2,-6,SIDE+2,-6); g.restore();
      for (let i=0;i<4*wind;i++) { const q = i%2 ? 1 : -1; yarn(g,[[-6,-6-q*(5+i)],[6,-6+q*(5+i)]],"#fff0cc",2.4,{lift:.5}); }
      if (wind>0) { const a = wind*TAU*4; yarn(g,[[0,-6],[13*Math.cos(a),-6+9*Math.sin(a)],[22*Math.cos(a+.5),-2+16*Math.sin(a+.5)]],"#fff0cc",2.2,{lift:.5}); }
    }
    g.restore();
    over(g,WORK,pose);
  },
  // Papier siada na patykach. Bez patyków okleja Misiowi oczy.
  paper({g,s,t,ok,clock}) {
    const k = span(t,.06,.56), pat = t>.58 && t<.84 ? Math.sin(t*44) : 0, off = t>.86, [x,y,size] = DESK, face = FLOOR-SOLE*SIZE;
    const pose = {...idle(clock),turn:ok ? .45 : 0,look:ok ? [.9,lerp(-.5,.2,k)] : [.6,-.8],...mood(ok,ok ? off : t>.78)};
    if (ok) {
      pose.right = at(WORK,pose)(CORNER[0]+4*Math.abs(pat),CORNER[1]);
      toBear(g,WORK,pose);
      onDesk(g,s);
      put(g,cloth(),lerp(x+130,x,k),lerp(y-90,y,k)-16*Math.sin(Math.PI*k),{turn:(1-k)*1.7,sx:size*(1+.04*Math.abs(pat))});
      return over(g,WORK,pose);
    }
    const land = span(t,.06,.4), hold = t<.76, fall = span(t,.76,.97), flap = t>.4 && hold ? Math.sin(t*44) : 0;
    if (t>.42 && hold) { pose.left = [-46-6*flap,28]; pose.right = [46-6*flap,28]; pose.tilt = .1*flap; }
    toBear(g,WORK,pose);
    put(g,cloth(),lerp(lerp(330,WORK+2,land),WORK+70,fall)+1.5*flap+14*Math.sin(fall*7),hold ? lerp(50,face-4,land) : lerp(face-4,FLOOR-2,fall*fall),{turn:(1-land)*2.4+fall*1.4,sx:1.25,sy:1.25*lerp(1,.5,fall)});
    over(g,WORK,pose);
  },
  // Kokardki wskakują na ogon jedna po drugiej. Bez latawca ogon robi się szalikiem.
  tail({g,s,t,ok,clock}) {
    const n = clamp((t-.14)/.62)*4, off = t>.84, pose = {...idle(clock),turn:.45,look:[.9,.9],...mood(ok,ok ? off : t>.7)};
    if (ok) {
      const u = n%1, i = Math.floor(n), spot = [DESK[0],DESK[1]+(LOW+15*(i+1))*DESK[2]], from = [WORK+44,FLOOR-52];
      pose.right = at(WORK,pose)(from[0],from[1]+5*Math.sin(u*Math.PI));
      toBear(g,WORK,pose);
      onDesk(g,{...s,tail:1},{clock,bows:i});
      if (n>0 && n<4) bow(g,lerp(from[0],spot[0],ease(u)),lerp(from[1],spot[1],ease(u))-34*Math.sin(Math.PI*u),u*TAU,["#ffc63f","#e0574a","#3f86c9","#ffc63f"][i],1.3);
      return over(g,WORK,pose);
    }
    const wrap = clamp((t-.2)/.4), y = FLOOR-SOLE*SIZE+54*SIZE;
    Object.assign(pose,{turn:0,look:[.1,1],left:[-34,86],right:[34,lerp(86,66,span(t,.04,.2))+4*Math.sin(t*30)*(wrap>0 && wrap<1 ? 1 : 0)]});
    if (s.sticks) onDesk(g,s);
    toBear(g,WORK,pose);
    if (wrap<=0) ribbon(g,WORK+30,y,clock,4,.6);
    for (let i=0;i<4;i++) if (wrap>i/4) { const v = y+i*12; yarn(g,[[WORK-40+i*2,v-3],[WORK-14,v+5],[WORK+14,v+5],[WORK+40-i*2,v-3]],"#fff0cc",3,{lift:.8}); bow(g,WORK-22+i*15,v+4,.2*i,["#ffc63f","#e0574a","#3f86c9","#ffc63f"][i],1.2); }
    over(g,WORK,pose);
  },
  // Sznurek idzie ze szpulki do środka latawca. Bez patyków plącze się na łapach.
  string({g,s,t,ok,clock}) {
    const k = span(t,.1,.46), spin = t>.46 && t<.84 ? t*30 : 0, off = t>.86, x = ok ? lerp(WORK+16,74,k) : WORK, y = FLOOR-SOLE*SIZE;
    const pose = {...idle(clock),turn:.4,look:[.9,.3],feet:ok && k>0 && k<1 ? steps(t*5) : undefined,...mood(ok,ok ? off : t>.66)};
    pose.right = ok ? [66,lerp(48,66,k)] : [40,lerp(90,78,k)];
    const hand = arm(1,pose.right), spot = [x+(hand[0]+6)*SIZE,y+hand[1]*SIZE];
    if (ok) {
      toBear(g,x,pose);
      onDesk(g,s,{clock});
      thread(g,[DESK[0],DESK[1]-8],spot,4+22*(1-Math.abs(2*k-1))+10*(1-off));
      put(g,stamp("knot",[-8,-8,8,8],g => { for (const s of [-1,1]) yarn(g,[[0,0],[s*5,-5],[s*6,2],[0,0]],"#fffaf0",1.8,{lift:.5}); }),DESK[0],DESK[1]-8,{sx:1.2});
      over(g,x,pose);
      return reel(g,spot[0]+4,spot[1],.3+spin);
    }
    const tangle = clamp((t-.24)/.4);
    toBear(g,x,pose);
    over(g,x,pose);
    for (let i=0;i<6*tangle;i++) yarn(g,[[x-36+i*3,y+48+i*8],[x-8,y+64+i*5],[x+20,y+50+i*8],[x+40-i*2,y+58+i*5]],"#fffaf0",2.4,{lift:.8});
    reel(g,spot[0]+4,spot[1],.3+spin);
  }
};

const LINE = {paper:1,tail:1,string:1,sticks:1};
const FLY = {
  // Miś biegnie, wiatr łapie latawiec. Bez sznurka odlatuje, bez ogona kręci bączki, bez papieru leci tylko w dół.
  fly({g,s,t,ok,lack,clock}) {
    const run = span(t,.02,.5), x = lerp(44,HOME,run), moving = run>0 && run<1, pose = {...idle(clock),lean:moving ? .1 : -.05,feet:moving ? steps(t*7) : undefined,turn:.4,look:[.8,-.8],...mood(ok,t>(ok ? .56 : .7)),left:REST.left};
    if (ok) {
      const up = span(t,.12,.78), kx = lerp(24,SKYHIGH[0],up), ky = lerp(214,SKYHIGH[1],up)-22*Math.sin(Math.PI*up);
      pose.right = [58,34];
      toBear(g,x,pose);
      const hand = arm(1,pose.right), spot = [x+hand[0]*SIZE,FLOOR+(hand[1]-SOLE)*SIZE+(pose.bob || 0)*SIZE];
      kite(g,kx,ky,1.12,s,{turn:.28+.08*Math.sin(t*22),clock});
      thread(g,[kx,ky],spot,20);
      over(g,x,pose);
      return reel(g,spot[0]+3,spot[1],.4);
    }
    const go = clamp((t-.3)/.6), start = [x+34,FLOOR-86];
    let [kx,ky,turn] = [...start,.2];
    if (lack==="string") {
      // Poleciał sam, zatoczył koło i usiadł Misiowi na głowie.
      const u = ease(go), a = -Math.PI*.1+TAU*u;
      kx = u<1 ? start[0]+150*Math.sin(Math.PI*u) : x+4; ky = lerp(start[1],FLOOR-SOLE*SIZE-44,u)-120*Math.sin(Math.PI*u); turn = .3+.5*Math.sin(a);
      if (u>.7) kx = lerp(kx,x+4,(u-.7)/.3);
    } else if (lack==="tail") {
      const u = ease(go); kx = start[0]+96*u; ky = start[1]-70*Math.sin(Math.PI*Math.min(1,u*1.02))+(FLOOR-24-start[1])*u*u; turn = .2+(1-u)*0+TAU*2.5*u*(u<1 ? 1 : 0)+(u===1 ? 1.2 : 0);
    } else {
      const u = clamp(go*1.6); kx = start[0]+44*u; ky = start[1]-26*Math.sin(Math.PI*u)+(FLOOR-14-start[1])*u*u; turn = .2+1.3*u;
    }
    pose.look = [clamp((kx-x)/70,-1,1),clamp((ky-160)/60,-1,1)];
    pose.right = go>0 ? blend([56,40],REST.right,span(go,.2,.6)) : [46,70];
    toBear(g,x,pose);
    if (s.string && s.sticks) thread(g,[kx,ky],[x+44*SIZE,FLOOR+(70-SOLE)*SIZE],16);
    kite(g,kx,ky,1.12,s,{turn,clock});
    if (!go) over(g,x,pose);
  },
  tree({g,s,t,ok,clock}) {
    const blow = bump(t,.04,.8), k = span(t,.22,.62), pose = {...idle(clock),turn:.45,look:[.8,-.6],lean:.07*blow,sway:-.5*blow+.12*Math.sin(clock*18)*blow,...ok ? t>.6 ? {mouth:"o",eyes:"wide"} : {mouth:"open"} : mood(false,t>.6)};
    if (ok) {
      const kx = lerp(SKYHIGH[0],BOUGH[0],k)-34*Math.sin(Math.PI*k), ky = lerp(SKYHIGH[1],BOUGH[1],k)-30*Math.sin(Math.PI*k);
      pose.right = blend([58,34],REST.right,span(t,.7,.86));
      toBear(g,HOME,pose);
      kite(g,kx,ky,1.12,s,{turn:.28+k*TAU+.34*k,clock});
      if (k>.9) put(g,leaves());
      const hand = arm(1,pose.right), spot = [HOME+hand[0]*SIZE,FLOOR+(hand[1]-SOLE)*SIZE];
      thread(g,[kx,ky],spot,18+26*k);
      reel(g,spot[0]+3,spot[1],.4);
    } else { pose.left = [-30,46]; pose.right = [30,46]; toBear(g,WORK,pose); onGrass(g,s,clock,blow); }
    gust(g,blow,clock);
  },
  // Po drabinie na drzewo. Gdy latawca tam nie ma, zostaje jabłko na pocieszenie.
  rescue({g,s,t,ok,clock}) {
    const climb = span(t,.06,.4), up = 62*climb, x = 270, got = t>.52, pose = {...idle(clock),turn:.45,look:[.8,got ? .2 : -.5],feet:climb>0 && climb<1 ? steps(t*6,22) : undefined,...mood(true,t>.6),left:REST.left};
    pose.right = got ? [34,70] : blend(REST.right,at(x,pose,up)(BOUGH[0]-24,BOUGH[1]+4),span(t,.36,.5));
    if (!ok) onGrass(g,s,clock,0);
    if (ok && !got) { kite(g,...BOUGH,1.12,s,{turn:.62,clock}); put(g,leaves()); }
    put(g,ladder());
    toBear(g,x,pose,up);
    if (got) {
      const k = span(t,.52,.66), h = at(x,pose,up), from = ok ? BOUGH : [316,136], spot = [x+34*SIZE,FLOOR-up+(70-SOLE)*SIZE];
      if (ok) { pose.left = h(spot[0]-40,spot[1]-4); kite(g,lerp(from[0],x+8,k),lerp(from[1],spot[1]-4,k),1,s,{turn:.62*(1-k),clock,sway:.6}); }
      else apple(g,lerp(from[0],spot[0]+3,k),lerp(from[1],spot[1]-8,k),1.15);
      over(g,x,pose,up);
    } else if (!ok) apple(g,316,136,1.15);
  }
};
const apple = (g,x,y,size) => put(g,stamp("apple",[-13,-18,13,13],g => { glaze(g,blob([[0,-7],[6,-10],[11,-3],[8,7],[0,10],[-8,7],[-11,-3],[-6,-10]]),sphere(0,0,12,"#ffc0a0","#d8443a","#8c1f22")(g),{lift:1.6}); yarn(g,[[0,-7],[1,-14]],"#6b4030",1.8,{lift:.3}); felt(g,oval(5,-13,5,2.4,-.4),"#7fae4c",{lift:.6,fuzz:0}); }),x,y,{sx:size});
const ladder = () => stamp("ladder",[242,110,340,268],g => { g.translate(-16,0); for (const s of [0,30]) wood(g,pill(276+s,262,306+s,120,3.4,3.2),"#c98d55",{lift:2}); for (let i=0;i<7;i++) wood(g,pill(281+i*3.9,244-i*18.6,305+i*3.9,244-i*18.6,2.4,2.4),"#b57a48",{lift:1}); });
const leaves = () => stamp("bough",[282,108,384,176],g => crown(g,1));
const onGrass = (g,s,clock,blow) => { if (s.sticks) onDesk(g,s,{turn:.05*Math.sin(clock*20)*blow,clock:clock*(1+blow),sway:.5+blow}); };

STORIES.kite = {
  cam:[200,150,1],
  start:{},
  acts:{
    sticks:{ms:2400,cam:[166,186,1.5],key:.4,does:{sticks:1},sound:[[.4,"tick"],[.54,"rustle",600]]},
    paper:{ms:2400,cam:[170,176,1.45],key:.38,needs:{sticks:1},does:{paper:1},sound:[[.06,"rustle",600],[.46,"rustle",500]]},
    tail:{ms:2500,cam:[168,196,1.5],key:.62,needs:{paper:1},does:{tail:1},sound:[[.28,"pop"],[.44,"pop"],[.6,"pop"],[.75,"pop"]],oops:[[.2,"rustle",900],[.7,"boing"]]},
    string:{ms:2400,cam:[150,186,1.45],key:.6,needs:{sticks:1},does:{string:1},sound:[[.44,"reel",850]],oops:[[.24,"reel",800],[.66,"boing"]]},
    fly:{ms:3000,cam:[196,146,1.02],key:.7,needs:{paper:1,tail:1,string:1},does:{flying:1},sound:[[.04,"patter",1100],[.2,"wind",1900]],oops:[[.04,"patter",900],[.3,"wind",1200],[.86,"poof"]]},
    tree:{ms:2800,cam:[226,146,1.12],key:.72,needs:{flying:1},does:{flying:0,stuck:1},sound:[[.02,"wind",2000],[.6,"rustle",500]],oops:[[.02,"wind",2000]]},
    rescue:{ms:2900,cam:[280,156,1.3],key:.48,needs:{stuck:1},does:{stuck:0,saved:1},sound:[[.08,"ladder",1000],[.52,"pop"],[.62,"chime"]],oops:[[.08,"ladder",1000],[.52,"pop"],[.7,"munch",500]]}
  },
  things:{
    sticks:g => put(g,cross()),
    paper:g => put(g,cloth(),0,-4),
    tail:g => ribbon(g,0,-34,.6,4,1),
    string:g => { g.scale(2,2); reel(g,0,0,.4); },
    flying:g => { kite(g,6,-10,.7,LINE,{turn:.28,clock:.5}); },
    stuck:g => { g.scale(.6,.6); g.translate(-338,-122); crown(g,0); kite(g,...BOUGH,1.12,LINE,{turn:.62}); crown(g,1); }
  },
  scene(f) {
    const {g,layer,s,act,clock} = f;
    layer(0,() => { put(g,far()); cloud(g,(90+clock*3)%520-60,46,.8); cloud(g,(300+clock*2.4)%520-60,84,.55,.9); cloud(g,(420+clock*3.6)%520-60,30,.95); });
    layer(1,() => {
      put(g,near());
      if (s.stuck && act!=="rescue") { kite(g,...BOUGH,1.12,s,{turn:.62,clock}); put(g,leaves()); }
      if (MAKE[act]) MAKE[act](f);
      else if (act) FLY[act](f);
            else {
        const pose = {...idle(clock),turn:.3,look:[.7,s.flying ? -.8 : .3]};
        if (s.flying) pose.right = [58,34];
        const x = s.flying || s.stuck ? HOME : WORK;
        if (x===WORK && s.sticks) pose.right = at(x,pose)(...CORNER);
        toBear(g,x,pose);
        if (x===WORK && s.sticks) { onGrass(g,s,clock,0); over(g,x,pose); }
        if (s.flying) { const hand = arm(1,pose.right), spot = [HOME+hand[0]*SIZE,FLOOR+(hand[1]-SOLE)*SIZE]; kite(g,...SKYHIGH,1.12,s,{turn:.28+.06*Math.sin(clock*2),clock}); thread(g,SKYHIGH,spot,20); reel(g,spot[0]+3,spot[1],.4); }
      }
    });
    return ["#ffd98a",.6];
  }
};
}
