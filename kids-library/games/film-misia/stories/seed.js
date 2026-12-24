"use strict";
// Ziarno i kwiat, w szklanej doniczce, przez którą widać korzeń.
{
const X = 252, TABLE = 214, BASE = 228, SIZE = .8, HOME = 112, FLOOR = 246;
const WEAR = {dungarees:1};
const SKY = [146,26,216,140];

const back = () => backdrop("garden",g => {
  sky(g,["#4fabdb","#a4dbee","#fdf2d4"],150);
  felt(g,hills(142,130,146,134,148,136),"#a9cdbb",{lift:3,fuzz:1.4});
  felt(g,hills(160,150,162,154,158,152),"#8fc08d",{lift:3,fuzz:1.4});
  for (const [x,y,z] of [[176,166,.34],[206,168,.44],[330,168,.5]]) fir(g,x,y,z,false,"#4f9a78");
  felt(g,hills(172,168,172,166,172,170),"#7fb45f",{lift:3,fuzz:2});
});
const wall = () => backdrop("kitchenette",g => windowWall(g,"#f2cd80","#f8dfa6",SKY,"#3f9a94",236));
const table = () => stamp("seedTable",[-60,200,460,345],g => tabletop(g,TABLE));

// Doniczka ze szkła. Ziemia, ziarno i korzeń są za szybą.
const JAR = [[-34,-52],[34,-52],[31,-20],[27,2],[22,6],[-22,6],[-27,2],[-31,-20]];
function pot(g,s,{x=X,y=BASE,soil=s.soil ? 1 : 0,wet=s.wet ? 1 : 0,root=s.sprout ? 1 : 0}={}) {
  g.save();
  g.translate(x,y);
  put(g,stamp("jarBack",[-42,-60,42,14],g => {
    const glass = blob(JAR);
    g.fillStyle = "rgba(206,234,240,.5)";
    g.fill(glass.path);
    g.strokeStyle = "rgba(120,170,190,.55)";
    g.lineWidth = 1.6;
    g.stroke(glass.path);
  }));
  if (soil>0) {
    g.save();
    g.beginPath();
    g.rect(-50,4-46*soil,100,70);
    g.clip();
    put(g,stamp("soil",[-38,-50,38,12],g => {
      felt(g,blob([[-32,-42],[-14,-45],[8,-42],[32,-44],[29,-18],[25,0],[20,4],[-20,4],[-25,0],[-29,-18]]),"#8a5636",{lift:0,fuzz:0});
      const r = dice(6);
      for (let i=0;i<26;i++) { g.fillStyle = i%3 ? "rgba(60,28,14,.5)" : "rgba(226,178,128,.55)"; g.fill(oval(-26+52*r(),-38+38*r(),1+r()*1.6,.8+r()).path); }
    }));
    if (wet) put(g,stamp("soak",[-38,-50,38,12],g => { g.fillStyle = "rgba(38,14,22,.5)"; g.fill(blob([[-32,-42],[-14,-45],[8,-42],[32,-44],[29,-18],[25,0],[20,4],[-20,4],[-25,0],[-29,-18]]).path); }),0,0,{alpha:wet});
    g.restore();
  }
  if (root) for (const [k,pts] of [[1,[[0,-20],[2,-12],[-2,-4],[1,2]]],[.8,[[1,-13],[8,-8],[13,-1]]],[.6,[[-1,-9],[-9,-5],[-14,1]]]]) {
    const grown = clamp(root*1.4-(1-k));
    if (grown>.05) { g.save(); g.translate(0,-20); g.scale(1,grown); g.translate(0,20); yarn(g,pts,"#f4ead2",1.8,{lift:.4}); g.restore(); }
  }
  g.restore();
}
function glassFront(g,x=X,y=BASE) {
  put(g,stamp("jarFront",[-42,-62,42,14],g => {
    const rim = oval(0,-52,35,5);
    g.strokeStyle = "rgba(235,250,255,.95)";
    g.lineWidth = 2.6;
    g.stroke(rim.path);
    g.strokeStyle = "rgba(110,160,180,.5)";
    g.lineWidth = 1;
    g.stroke(rim.path);
    g.fillStyle = "rgba(255,255,255,.55)";
    g.fill(blob([[-28,-44],[-23,-45],[-21,-14],[-24,-10]]).path);
    g.fillStyle = "rgba(255,255,255,.3)";
    g.fill(blob([[24,-42],[28,-42],[23,-6],[20,-6]]).path);
  }),x,y);
}
const grain = (g,x,y,turn=0,size=1,cracked=0) => put(g,stamp("grain"+(cracked ? 1 : 0),[-10,-14,10,14],g => {
  const shape = blob([[0,-10],[5.5,-3],[5,5],[0,9.5],[-5,5],[-5.5,-3]]);
  felt(g,shape,"#4a3a38",{lift:1.2,fuzz:0});
  g.strokeStyle = "#f3e8d2";
  g.lineWidth = 1.5;
  for (const s of [-1,0,1]) { g.beginPath(); g.moveTo(s*1,-8); g.quadraticCurveTo(s*4.6,0,s*1,8); g.stroke(); }
  if (cracked) { g.strokeStyle = "#a9d46a"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0,-10); g.lineTo(0,1); g.stroke(); }
}),x,y,{turn,sx:size});
// Słonecznik: grow 0–1 to wysokość, open to otwarcie kwiatu, ripe to dojrzałe ziarna.
function plant(g,x,y,grow,open=0,ripe=0,sway=0) {
  if (grow<=0) return;
  const tall = 112*grow, top = [x+sway*10,y-tall], mid = [x-5*grow+sway*4,y-tall*.5], thick = 2.6+3.4*grow;
  yarn(g,[[x,y],mid,top],"#4f9a45",thick,{lift:1.4});
  const leaf = (px,py,turn,size) => put(g,stamp("leaf",[-4,-14,44,14],g => {
    felt(g,blob([[0,0],[10,-9],[24,-10],[38,-2],[26,7],[11,7]]),"#6bb35a",{lift:1.6});
    g.strokeStyle = "rgba(38,92,36,.5)";
    g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(3,0); g.quadraticCurveTo(18,-3,34,-1.4); g.stroke();
  }),px,py,{turn,sx:size});
  const up = clamp(grow*2.6);
  leaf(lerp(x,mid[0],1.1),y-tall*.42,-.5,.35+.5*grow);
  g.save(); g.translate(lerp(x,mid[0],1.1),y-tall*(.42+.12*(1-up))); g.scale(-1,1); leaf(0,0,-.5,.35+.5*grow); g.restore();
  if (grow>.5) { leaf(mid[0]+1,y-tall*.68,-.7,.3+.35*grow); g.save(); g.translate(mid[0]-1,y-tall*.6); g.scale(-1,1); leaf(0,0,-.75,.3+.35*grow); g.restore(); }
  if (grow<.5) return;
  bloomAt(g,top[0],top[1]-6,.45+.55*open,open,ripe);
}
function bloomAt(g,x,y,size,open,ripe) {
  if (open<.98) put(g,stamp("bud",[-20,-26,20,18],g => {
    felt(g,blob([[0,-20],[10,-8],[9,8],[0,13],[-9,8],[-10,-8]]),"#ffcb3d",{lift:1.4});
    for (const s of [-1,1]) felt(g,blob([[s*1,14],[s*12,6],[s*11,-8],[s*5,2]]),"#5fa552",{lift:1});
  }),x,y,{sx:1-.5*open,alpha:1-open});
  if (open<=0) return;
  put(g,stamp("petals",[-42,-42,42,42],g => {
    for (const [n,far,c,off] of [[14,35,"#f0a92a",.22],[14,31,"#ffc935",0]]) for (let i=0;i<n;i++) {
      g.save();
      g.rotate(TAU*(i+off)/n);
      felt(g,blob([[-5,-13],[-6,-24],[0,-far],[6,-24],[5,-13]]),c,{lift:1.1,edge:.7});
      g.restore();
    }
  }),x,y,{sx:size*open,turn:(1-open)*-1.2});
  put(g,stamp("heart"+(ripe>.5 ? 1 : 0),[-20,-20,20,20],g => {
    plush(g,oval(0,0,15.5),ripe>.5 ? "#5a3a2a" : "#8a5a2c",{hair:2,lift:1.4});
    for (let i=0;i<34;i++) { const a = i*2.4, d = 2.35*Math.sqrt(i); g.fillStyle = ripe>.5 ? "#f0e2c4" : "#d99a3c"; g.fill(oval(d*Math.cos(a),d*Math.sin(a),1.2,1.7,a).path); }
  }),x,y,{sx:size*open});
}
function bee(g,x,y,clock,face=1,size=1) {
  g.save();
  g.translate(x,y);
  g.scale(face*size,size);
  for (const s of [-1,1]) put(g,stamp("beeWing",[-4,-22,16,4],g => { g.fillStyle = "rgba(235,248,255,.85)"; g.fill(oval(5,-10,6,10,.35).path); g.strokeStyle = "rgba(120,160,190,.7)"; g.lineWidth = 1; g.stroke(oval(5,-10,6,10,.35).path); }),-3+s*3,-6,{turn:.5*Math.sin(clock*70+s)});
  put(g,stamp("bee",[-18,-14,20,14],g => {
    const body = oval(0,0,13,9.5);
    plush(g,body,"#ffc22e",{hair:2,lift:1.6});
    g.save();
    g.clip(body.path);
    g.fillStyle = "rgba(48,28,24,.88)";
    for (const u of [-7,0]) g.fillRect(u-2,-12,4.4,24);
    g.restore();
    glaze(g,oval(7.5,-2,2,2.6),"#2b1712",{lift:0,edge:0});
    g.strokeStyle = "#3a1d18";
    g.lineWidth = 1.2;
    g.beginPath(); g.arc(8.4,2,2.6,.2,1.7); g.moveTo(9,-8); g.quadraticCurveTo(12,-13,15,-12); g.stroke();
    felt(g,oval(4,3.4,2,1.3),"#f0846a",{lift:0,edge:0,fuzz:0});
  }));
  g.restore();
}
const can = (g,x,y,turn) => put(g,stamp("can",[-34,-34,48,28],g => {
  g.lineWidth = 4.4;
  g.strokeStyle = "#3a7ea8";
  g.beginPath(); g.arc(-22,-2,13,1,5.2); g.stroke();
  glaze(g,blob([[16,10],[34,-14],[39,-12],[22,16]]),"#4a93bd",{lift:1.4});
  glaze(g,outline([[31,-22],[44,-14],[39,-8],[30,-14]]),"#3a7ea8",{lift:1.2});
  glaze(g,blob([[-18,-16],[0,-18],[18,-16],[21,14],[16,20],[-16,20],[-21,14]]),"#5aa6cf",{lift:2});
  glaze(g,oval(0,-16,17,4),"#2f6d94",{lift:0});
  g.fillStyle = "rgba(255,255,255,.4)";
  g.fill(blob([[-14,-8],[-10,-9],[-11,12],[-15,10]]).path);
}),x,y,{turn});
const scoop = (g,x,y,turn,full) => put(g,stamp("scoop"+(full ? 1 : 0),[-30,-14,30,16],g => {
  wood(g,pill(-28,0,-8,0,3.6,3.2),"#a66f42",{lift:1.2});
  if (full) felt(g,blob([[-7,0],[4,-9],[16,-8],[26,-2],[10,4]]),"#8a5636",{lift:.8,fuzz:1.6});
  glaze(g,blob([[-9,-4],[24,-3],[28,1],[18,9],[-4,8]]),"#c9d2d8",{lift:1.4});
}),x,y,{turn});
const heap = (g,x,y,size) => put(g,stamp("heap",[-40,-24,40,8],g => felt(g,blob([[-34,2],[-18,-9],[-4,-17],[10,-14],[24,-6],[35,2],[10,5],[-16,5]]),"#8a5636",{lift:1.6,fuzz:1.8})),x,y,{sx:size});
const spill = (g,x,y,size) => put(g,stamp("spill",[-50,-12,50,12],g => { glaze(g,blob([[-42,0],[-20,-7],[14,-8],[40,-3],[44,3],[14,8],[-24,7]]),"#9fd0e8",{lift:0}); g.fillStyle = "rgba(255,255,255,.6)"; g.fill(oval(-10,-2.6,16,1.6,-.05).path); }),x,y,{sx:size});
const toBear = (g,pose,x=HOME) => bear(g,x,FLOOR-SOLE*SIZE,SIZE,{...pose,noLegs:true},WEAR);
const hands = (pose,x=HOME) => grip(x,FLOOR,SIZE,pose);
const over = (g,pose,x=HOME) => pawsOn(g,x,FLOOR,SIZE,pose,WEAR);
const TOP = BASE-42;

// Każda czynność: Miś za stołem, potem blat z doniczką, na końcu to, co trzyma.
const ACTS = {
  pot({t,clock}) {
    const k = span(t,.06,.6), off = span(t,.68,.86), x = lerp(128,X,k), y = lerp(BASE-6,BASE,k)-26*bump(t,.06,.6), pose = {...idle(clock),turn:.5*k,look:[.8,.5],lean:.12*k*(1-off),...mood(true,t>.7)};
    const at = hands(pose,lerp(HOME,158,k));
    pose.right = blend(at(x-32,y-24),REST.right,off);
    return {pose,x:lerp(HOME,158,k),things(g,s) { ground(g,x,BASE+4,34,5,.3*k); pot(g,s,{x,y}); glassFront(g,x,y); },held:off<.5};
  },
  soil({s,t,ok,clock}) {
    const k = span(t,.06,.28), tip = span(t,.28,.4), pour = clamp((t-.36)/.36), off = span(t,.78,.92), x = lerp(150,X-18,k), y = lerp(196,140,k);
    const pose = {...idle(clock),turn:.45,look:[.9,.6],lean:.1*k*(1-off),...mood(ok,t>(ok ? .8 : .56))}, bx = 142, at = hands(pose,bx);
    pose.right = blend(at(x-24,y),REST.right,off);
    return {pose,x:bx,things(g) {
      if (s.pot) { pot(g,s,{soil:pour}); }
      if (pour>0 && pour<1) drops(g,X+4,y+8,ok ? lerp(BASE,TOP,pour) : BASE,clock,9,"#7a4a2e",7);
      if (!ok) heap(g,X+4,BASE+4,.3+.8*pour);
      if (s.pot) glassFront(g);
    },held(g) { if (off<.6) scoop(g,lerp(x,150,off),lerp(y,196,off),tip*.9*(1-off),pour<.9); }};
  },
  // Ziarno wpada do dołka. Bez ziemi dzwoni o szkło albo toczy się po stole.
  seed({s,t,ok,clock}) {
    const k = span(t,.06,.34), d = clamp((t-.4)/.2), off = span(t,.5,.7), bx = 170, px = X, py = 150, pose = {...idle(clock),turn:.45,look:[.9,lerp(.2,.9,d)],lean:.12*k*(1-off),...mood(ok,t>(ok ? .74 : .6))}, at = hands(pose,bx);
    pose.right = blend(at(lerp(189,px-12,k),lerp(191,py-13,k)),REST.right,off);
    const rest = ok ? BASE-22 : BASE-4, bounce = ok ? 0 : 26*Math.abs(Math.sin((t-.6)*16))*Math.exp(-(t-.6)*7), gone = !ok && !s.pot ? clamp((t-.66)/.3) : 0;
    const gx = px+gone*70, gy = t<.4 ? lerp(204,py,k) : t<.6 ? lerp(py,rest,d*d) : rest-(t>.6 ? bounce : 0);
    const draw = g => grain(g,t<.4 ? lerp(200,px,k) : gx,gy,t<.4 ? .3 : ok ? 0 : (t-.4)*9+gone*8,1.6);
    return {pose,x:bx,things(g) {
      if (s.pot) pot(g,s);
      if (t>=.4) draw(g);
      if (ok && t>.58) put(g,stamp("cover",[-16,-6,16,8],g => felt(g,blob([[-13,2],[-5,-3],[6,-3],[13,2],[5,5],[-6,5]]),"#8a5636",{lift:.8,fuzz:1.6})),X,TOP+1,{alpha:span(t,.6,.7)});
      if (s.pot) glassFront(g);
    },held(g) { if (t<.4) draw(g); }};
  },
  // Woda wsiąka w ziemię i dochodzi do ziarna. Bez ziemi przecieka przez dziurkę na stół.
  water({s,t,ok,clock}) {
    const k = span(t,.06,.3), tip = span(t,.26,.38)*(1-span(t,.76,.86)), off = span(t,.82,.94), bx = 118, x = lerp(150,X-45,k), y = lerp(196,134,k), run = clamp((t-.36)/.4);
    const pose = {...idle(clock),turn:.45,look:[.9,.6],lean:.08*k*(1-off),...mood(ok,t>(ok ? .84 : .56))}, at = hands(pose,bx);
    pose.right = blend(at(x-22,y),REST.right,off);
    return {pose,x:bx,things(g) {
      if (!ok) spill(g,X+4,BASE+5,.2+run*1.05);
      if (s.pot) pot(g,s,{wet:ok ? run : 0});
      if (s.seed) grain(g,X,BASE-22,0,1.6+.2*(ok ? run : 0));
      if (tip>.6) drops(g,X-1,y+2,ok ? TOP : BASE+2,clock,10,"#7cc0e6",9);
      if (s.pot) glassFront(g);
    },held(g) { if (off<.7) can(g,lerp(x,140,off),lerp(y,196,off),tip*.62); }};
  },
  // Mija dzień: słońce wędruje, ziarno pęka i kiełkuje. Bez wody albo bez ziarna nic nie rośnie.
  sprout({s,t,ok,clock}) {
    const grown = ok ? span(t,.42,.9) : 0, near = span(t,.1,.34), bx = lerp(140,166,near), pose = {...idle(clock),turn:.5,look:[.9,.5],lean:.16*near,nod:2*near,...mood(ok,t>(ok ? .72 : .66)),brow:!ok && t>.4 ? .3 : 0};
    return {pose,x:bx,things(g) {
      if (s.pot) pot(g,s,{root:ok ? span(t,.3,.7) : 0});
      if (s.seed) grain(g,X,BASE-22,0,1.8,ok && t>.3);
      if (ok) plant(g,X,TOP+2,grown*.3);
      if (s.pot) glassFront(g);
    }};
  },
  bloom({s,t,ok,clock}) {
    const bx = 150, doze = !ok && t>.56, pose = {...idle(clock),turn:.45,look:[.9,lerp(.3,ok ? -.7 : .2,span(t,.1,.7))],...mood(ok,ok && t>.72),nod:doze ? 3 : 0,tilt:doze ? .14 : 0};
    if (doze) Object.assign(pose,{eyes:"shut",mouth:"smile"});
    return {pose,x:bx,things(g) {
      if (s.pot) pot(g,s);
      if (s.seed) grain(g,X,BASE-22,0,1.8,s.sprout);
      if (s.sprout) plant(g,X,TOP+2,lerp(.3,1,ok ? span(t,.06,.6) : 0),ok ? span(t,.56,.86) : 0,0,.4*Math.sin(clock*1.6));
      if (s.pot) glassFront(g);
    }};
  },
  // Pszczoła szuka kwiatu. Gdy go nie ma, siada Misiowi na nosie.
  bee({s,t,ok,clock}) {
    const bx = 144, k = span(t,.04,.6), pose = {...idle(clock),turn:.4,look:[lerp(1,.4,ok ? 0 : k),lerp(-.8,ok ? -.4 : .3,k)],...mood(ok,t>(ok ? .7 : .62)),blink:0};
    const end = ok ? [X+4,TOP-118] : [bx+11,FLOOR-SOLE*SIZE+6], loop = (1-k)*18;
    const x = lerp(430,end[0],k)+loop*Math.sin(t*22), y = lerp(60,end[1],k)+loop*Math.cos(t*22)+(k===1 ? 0 : 2*Math.sin(clock*30));
    return {pose,x:bx,things(g) {
      garden(g,s,clock);
      if (ok) bee(g,x,y,t>.62 ? 0 : clock,-1,1.15);
    },held(g) { if (!ok) bee(g,x,y,t>.62 ? 0 : clock,-1,1.05); }};
  },
  // Dojrzałe ziarna wypadają do miseczki. Bez pszczoły kwiat jest pusty.
  harvest({s,t,ok,clock}) {
    const bx = 158, k = span(t,.08,.3), shake = t>.32 && t<.74 ? Math.sin(t*70)*.5 : 0, pose = {...idle(clock),turn:.45,look:[.9,t<.7 ? -.4 : .7],lean:.12*k,...mood(ok,t>(ok ? .7 : .72))}, at = hands(pose,bx);
    pose.right = blend(at(X-10,TOP-66),REST.right,span(t,.78,.92));
    const fall = clamp((t-.36)/.4);
    return {pose,x:bx,things(g) {
      garden(g,s,clock,shake,ok ? 1 : 0);
      put(g,stamp("bowl",[-30,-14,30,14],g => { glaze(g,blob([[-24,-7],[0,-5],[24,-7],[15,9],[-15,9]]),"#d8583f",{lift:2}); glaze(g,oval(0,-7,24,4),"#a93a2a",{lift:0}); }),X+58,BASE+8);
      if (ok) for (let i=0;i<9;i++) {
        const u = clamp(fall*1.7-i*.08), ex = X+46+(i*7)%25, ey = BASE-1-(i%3)*2;
        if (u>0) grain(g,lerp(X+6,ex,u),lerp(TOP-112,ey,u*u),i+u*3,.62);
      }
    },held:t<.8};
  }
};
// Doniczka z tym, co już w niej jest.
function garden(g,s,clock,shake=0,ripe=s.ripe) {
  if (s.pot) pot(g,s);
  if (s.seed) grain(g,X,BASE-22,0,s.wet ? 1.8 : 1.6,s.sprout);
  if (s.sprout) plant(g,X,TOP+2,s.bloom ? 1 : .3,s.bloom ? 1 : 0,ripe,.4*Math.sin(clock*1.6)+shake);
  if (s.pot) glassFront(g);
}

STORIES.seed = {
  cam:[200,150,1],
  start:{},
  acts:{
    pot:{ms:1900,cam:[206,170,1.4],key:.55,does:{pot:1},sound:[[.6,"thump"]]},
    soil:{ms:2300,cam:[218,172,1.5],key:.55,needs:{pot:1},does:{soil:1},sound:[[.36,"rustle",800]]},
    seed:{ms:2100,cam:[226,172,1.6],key:.36,needs:{soil:1},does:{seed:1},sound:[[.58,"pop"]],oops:[[.58,"tick"],[.7,"tick"],[.78,"boing"]]},
    water:{ms:2400,cam:[214,168,1.45],key:.56,needs:{soil:1},does:{wet:1},sound:[[.36,"pour",900]]},
    sprout:{ms:2800,cam:[222,166,1.5],key:.86,needs:{seed:1,wet:1},does:{sprout:1},sound:[[.1,"sunny",1500],[.42,"pop"]]},
    bloom:{ms:2800,cam:[218,142,1.2],key:.88,needs:{sprout:1},does:{bloom:1},sound:[[.06,"sunny",1700],[.66,"chime"]]},
    bee:{ms:2600,cam:[210,126,1.35],key:.52,needs:{bloom:1},does:{bee:1},sound:[[.02,"buzz",1500]],oops:[[.02,"buzz",1500],[.66,"boing"]]},
    harvest:{ms:2600,cam:[228,150,1.25],key:.62,needs:{bee:1},does:{ripe:1},sound:[[.36,"rustle",900]]}
  },
  things:{
    pot:g => { pot(g,{},{x:0,y:24}); glassFront(g,0,24); },
    soil:g => heap(g,0,8,1.05),
    seed:g => grain(g,0,0,.3,3),
    wet:g => { can(g,-2,6,.2); drops(g,40,4,34,.2,3,"#7cc0e6",3); },
    sprout:g => { heap(g,0,30,.8); plant(g,0,20,.42); },
    bloom:g => bloomAt(g,0,0,.95,1,0),
    bee:g => bee(g,0,4,.1,1,1.8)
  },
  scene(f) {
    const {g,layer,s,act,t,clock} = f, day = act==="sprout" || act==="bloom" ? t : act ? .3 : .25;
    layer(0,() => {
      put(g,back());
      // Słońce przechodzi nad oknem z lewej na prawą.
      const x = lerp(150,350,day), y = 96-50*Math.sin(Math.PI*clamp(day*.9+.05));
      g.save(); g.translate(x,y); g.scale(.62,.62); sunDisc(g,0,0,clock,1); g.restore();
      cloud(g,300+8*Math.sin(clock*.1)-60*day,66,.5);
      cloud(g,196+6*Math.sin(clock*.13),92,.34,.9);
    });
    layer(.75,() => put(g,wall()));
    layer(1,() => {
      const {pose,x=HOME,things,held} = act ? ACTS[act](f) : {pose:{...idle(clock),look:[.7,.3],turn:.3},things:g => garden(g,s,clock)};
      pose.left ??= REST.left;
      pose.right ??= REST.right;
      toBear(g,pose,x);
      put(g,table());
      things(g,s);
      if (typeof held==="function") held(g);
      if (held) over(g,pose,x);
    });
    return ["#ffd98a",.6];
  }
};
}
