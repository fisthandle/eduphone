"use strict";
// Bałwan i słońce.
{
const X = 268, LAND = 262, SIZE = .66, HOME = 158, STOOL = 40;
const WEAR = {sweater:1,jacket:1,hat:1,boots:1,mittens:1};
const R = {base:45,mid:33,head:24.5}, BASE = LAND-R.base+3, MID = BASE-R.base-R.mid+12;
const FLOOR = LAND-4;

const ball = (g,x,y,r,turn=0) => put(g,stamp("ball",[-50,-50,50,50],g => {
  cotton(g,oval(0,0,40),{lift:2.4,hair:1.7});
  // Odciski łap w ulepionym śniegu: ciemniejszy brzeg od góry, jaśniejszy od dołu
  const rnd = dice(8);
  for (let i=0;i<7;i++) {
    const a = rnd()*TAU, d = 29*Math.sqrt(rnd()), x = d*Math.cos(a), y = d*Math.sin(a), w = 3+rnd()*3;
    glow(g,x,y,w,"#8fabd8",.3);
    glow(g,x+.6,y+w*.7,w*.8,"#ffffff",.7);
  }
}),x,y,{sx:r/40,turn});
const carrot = (g,x,y,turn=0,size=1) => put(g,stamp("carrot",[-10,-10,34,10],g => {
  felt(g,blob([[-6,-6],[4,-6],[18,-3],[29,0],[18,3.6],[4,6],[-6,6],[-8,0]]),"#ef7f2d",{lift:1.4,turn:1});
  g.strokeStyle = "rgba(140,50,10,.5)";
  g.lineWidth = 1;
  for (const x of [2,9,16]) { g.beginPath(); g.moveTo(x,-4.6+x*.1); g.quadraticCurveTo(x+2,-2,x+.5,0); g.stroke(); }
}),x,y,{turn,sx:size});
const coal = (g,x,y,size=1) => put(g,stamp("coal",[-6,-6,6,6],g => glaze(g,blob([[-4,-1],[-1,-4],[3,-3],[4,1],[1,4],[-3,3]]),sphere(0,0,5,"#8b8794","#34303c","#17141c")(g),{lift:.8})),x,y,{sx:size});
const bonnet = (g,x,y,turn=0,size=1) => put(g,stamp("bonnet",[-34,-46,34,14],g => {
  knit(g,blob([[-24,0],[-22,-16],[-12,-28],[0,-31],[12,-28],[22,-16],[24,0],[0,-4]]),"#2b8f96",{lift:1.6});
  knit(g,blob([[-27,-3],[0,-8],[27,-3],[27,6],[0,2],[-27,6]]),"#ffc857",{lift:1.4});
  plush(g,oval(0,-34,8,7.5),"#ffc857",{hair:3.4});
}),x,y,{turn,sx:size});
// Ile centymetrów nad ziemią leży kula na tym, co już stoi.
const top = s => s.mid ? MID-R.mid+9 : BASE-R.base+10;
const headAt = s => top(s)-R.head;

function snowman(g,s,melt=0) {
  if (!s.base) return;
  const flat = 1-.95*melt, tip = headAt(s)-R.head+8;
  g.save();
  g.globalAlpha = 1-span(melt,.86,1);
  g.translate(X,LAND);
  g.scale(1+.6*melt,flat);
  g.translate(-X,-LAND);
  ball(g,X,BASE,R.base);
  if (s.mid) ball(g,X,MID,R.mid,1.1);
  if (s.mid && s.head) for (const y of [MID-9,MID+6]) coal(g,X-2,y,.9);
  if (s.head) ball(g,X,headAt(s),R.head,2.2);
  if (s.face && !melt) face(g,X,headAt(s));
  g.restore();
  // Marchewka, węgielki i czapka nie topnieją: zjeżdżają razem ze śniegiem i zostają w kałuży.
  if (s.face && melt) relics(g,s,span(melt,.35,.95),LAND-(LAND-headAt(s))*flat);
  if (s.hat) {
    const off = span(melt,.4,.95);
    bonnet(g,lerp(X,HAT[0],off),lerp(LAND-(LAND-tip)*flat,HAT[1],off),lerp(.04,HAT[2],off));
  }
}
function face(g,x,y,shown=9) {
  [[-9,-5,.95],[7,-6,.95],[-8,9,.5],[-3,12,.5],[3,12,.5],[8,9,.5]].forEach(([dx,dy,size],i) => { if (shown>i*.8+.3) coal(g,x+dx,y+dy,size); });
  carrot(g,x-3,y+1,.05,.95);
}
const HAT = [X+38,LAND-7,.25], CARROT = [X-34,LAND-6,-.15];
const relics = (g,s,off=1,y=0) => {
  carrot(g,lerp(X-3,CARROT[0],off),lerp(y+1,CARROT[1],off),lerp(.05,CARROT[2],off),.95);
  coal(g,lerp(X-9,X+9,off),lerp(y-5,LAND-2,off),.95);
  coal(g,lerp(X+7,X-3,off),lerp(y-6,LAND+3,off),.9);
};
function puddle(g,grown=1) {
  if (grown<=0) return;
  put(g,stamp("puddle",[-76,-16,76,16],g => {
    glaze(g,blob([[-66,2],[-48,-8],[-12,-10],[30,-9],[62,-3],[68,5],[30,10],[-22,11],[-54,8]]),"#93c6e6",{lift:0});
    g.fillStyle = "rgba(255,255,255,.55)";
    g.fill(oval(-20,-4,24,2.2,-.05).path);
    g.fill(oval(30,3,14,1.4,-.05).path);
  }),X,LAND-3,{sx:.35+.65*grown,sy:.3+.7*grown,alpha:clamp(grown*2)});
}
// Miś stoi na śniegu albo na stołku, żeby sięgnąć bałwanowi do głowy.
const toBear = (g,x,pose,up=0) => stand(g,x,FLOOR,SIZE,pose,WEAR,up);
const hands = (x,pose,up=0) => grip(x,FLOOR,SIZE,pose,up);
function stool(g,x) {
  ground(g,x,FLOOR+3,34,6,.35);
  put(g,stamp("stool",[-34,-6,34,48],g => {
    for (const s of [-1,1]) wood(g,outline([[s*16-4,4],[s*16+4,4],[s*23+4,42],[s*23-4,42]]),"#a66f42",{lift:1.4,turn:Math.PI/2});
    wood(g,box(-22,22,44,5,2),"#94603a",{lift:1});
    wood(g,box(-29,-2,58,9,4),"#c98d55",{lift:1.8});
  }),x,FLOOR-STOOL+2);
}

const ACTS = {
  roll({g,t,ok,clock}) {
    if (!ok) return grass({g,t,clock});
    // Miś idzie za kulą i toczy ją obiema łapami; na każdym metrze kula zbiera więcej śniegu.
    const k = span(t,.08,.8), r = lerp(9,R.base,k), x = lerp(84,X,k), by = LAND-r+3*k, walk = k>0 && k<1, off = span(t,.82,.98);
    const bx = lerp(x-lerp(4,26,k),X-88,off), low = lerp(20,0,clamp(r/30));
    if (k>.02) put(g,stamp("track",[0,-8,180,8],g => {
      const s = g.createLinearGradient(0,0,180,0);
      s.addColorStop(0,"rgba(120,150,200,0)");
      s.addColorStop(1,"rgba(120,150,200,.55)");
      g.fillStyle = s;
      g.fill(blob([[0,-1],[60,-2],[180,-6],[180,6],[60,3],[0,1]]).path);
    }),84,LAND-2,{sx:(x-84)/180 || .01,sy:.4+.9*k});
    const pose = {bob:low*(1-off)+(walk ? 1.5*Math.sin(k*TAU*8) : 0),lean:.09*bump(t,0,.95),nod:2,look:off>.4 ? [.7,.3] : [.5,1],turn:.35,feet:walk ? steps(k*4) : undefined,mouth:off>.3 ? "open" : "smile",eyes:off>.5 ? "happy" : "open"};
    const at = hands(bx,pose), press = 2.5*Math.sin(k*TAU*4);
    pose.left = blend(at(x-r*.62,by-r*.7+press,.2),REST.left,off);
    pose.right = blend(at(x+r*.34,by-r*.86-press,-.2),REST.right,off);
    const all = () => { ground(g,x,LAND,r*1.1,r*.2,.32); ball(g,x,by,r,k*7); };
    if (off>.5) { all(); toBear(g,bx,pose); } else { toBear(g,bx,pose); all(); pawsOn(g,bx,FLOOR,SIZE,pose,WEAR); }
    if (walk) burst(g,x+r*.7,LAND-2,(k*5)%1,6,16);
  },
  mid(f) { lift(f,R.mid,MID,1.1,0); },
  head(f) { lift(f,R.head,headAt(f.s),2.2,STOOL); },
  // Marchewka prosto w środek, potem węgielki jeden po drugim.
  face({g,s,t,ok,clock}) {
    const y = ok ? headAt(s) : MID-R.mid-R.head+9, x = 194, k = span(t,.1,.36), done = span(t,.86,.98), free = span(t,.6,.8);
    const pose = {...idle(clock),lean:.1*k*(1-done),turn:.6,look:[1,ok || t<.5 ? .1 : .9],...mood(ok,t>(ok ? .88 : .46)),left:REST.left};
    const at = hands(x,pose,STOOL), cx = lerp(210,X-3+(ok ? 3*bump(t,.34,.44) : 0),k), cy = lerp(y+44,y+1,k), drop = ok ? 0 : clamp((t-.44)/.24);
    const spot = [[-9,-5],[7,-6],[-8,9],[1,12],[9,9]][clamp(Math.floor((t-.44)/.084),0,4)];
    if (ok && t>.42) {
      face(g,X,y,clamp((t-.44)/.42)*5);
      pose.right = blend(at(X+spot[0]-3,y+spot[1]+3+4*Math.abs(Math.sin((t-.44)/.084*Math.PI))),REST.right,done);
    } else pose.right = ok ? at(cx-1,cy+1) : blend(at(cx-1,cy+1),REST.right,free);
    stool(g,x);
    toBear(g,x,pose,STOOL);
    if (ok && t>.42) return;
    if (!drop) carrot(g,cx,cy,.05,.95);
    else {
      carrot(g,X+2,lerp(y,LAND-13,drop*drop),.05+drop*drop*1.5,.95);
      burst(g,X+2,LAND-3,(t-.67)/.2,6,16);
    }
  },
  hat({g,s,t,ok,clock}) {
    const y = (ok ? headAt(s) : MID-R.mid-R.head+9)-R.head+8, x = 192, k = span(t,.1,.42), off = span(t,.5,.66), drop = ok ? 0 : clamp((t-.52)/.26);
    const pose = {...idle(clock),lean:.1*k*(1-off),turn:.5,look:[1,ok || t<.55 ? -.5 : .9],...mood(ok,t>.56)};
    const at = hands(x,pose,STOOL), hx = lerp(206,X,k), hy = lerp(y+62,y,k)-14*bump(t,.14,.44), tilt = lerp(-.12,.04,k);
    pose.left = blend(at(hx-24,hy+4),REST.left,span(t,.18,.34));
    pose.right = blend(at(hx+4,hy+5),REST.right,off);
    stool(g,x);
    const cap = () => {
      if (!drop) return bonnet(g,hx,hy,tilt,1+.12*bump(t,.42,.54));
      // Bez głowy czapka leci w dół, a z niższej kuli zsuwa się na śnieg.
      const rest = s.mid ? MID-R.mid+4 : s.base ? BASE-R.base+4 : LAND-5, d = drop*drop, slide = s.base ? span(t,.76,.96) : 0;
      bonnet(g,X+slide*62,lerp(lerp(y,rest,d),LAND-5,slide*slide),.04+d*.3+slide*.5);
    };
    if (k<.5) { toBear(g,x,pose,STOOL); cap(); pawsOn(g,x,FLOOR,SIZE,pose,WEAR,STOOL); } else { cap(); toBear(g,x,pose,STOOL); }
  },
  sun({g,t,clock}) {
    const wave = t>.3 && t<.85;
    toBear(g,HOME-4,{...idle(clock),turn:.2,look:[-.2,-.9],eyes:t>.25 ? "happy" : "open",mouth:"open",left:wave ? [-62,20+7*Math.sin(t*34),-.3] : REST.left,palms:wave ? "l" : "",right:[50,94]});
  },
  hare({g,s,t,ok,clock}) {
    const k = span(t,0,.42), hop = k<1 ? Math.abs(Math.sin(k*Math.PI*3))*16 : 0;
    toBear(g,HOME-20,{...idle(clock),turn:.6,look:[1,.5],...mood(true,ok && t>.6)});
    if (ok) {
      const x = lerp(430,X-2,k), up = span(t,.46,.62), gone = span(t,.66,.98), munch = t>.66 ? Math.sin(t*90)*1.1 : 0;
      hare(g,x,FLOOR+3-hop,{ears:.08*Math.sin(clock*5),munch});
      carrot(g,lerp(CARROT[0],x-24,up),lerp(CARROT[1],FLOOR-31,up)+munch,lerp(CARROT[2],.35,up),.95*(1-.62*gone));
    } else {
      // Marchewka jest za wysoko albo wcale jej nie ma: zając skacze i węszy.
      const x = lerp(440,s.base ? X+56 : X+14,k), jump = s.base ? 40*(bump(t,.44,.6)+bump(t,.62,.78)) : 0;
      hare(g,x,FLOOR+3-hop-jump,{ears:t>.8 ? .5 : .08,munch:!s.base && t>.44 && t<.8 ? 5+Math.sin(t*50)*2 : 0});
    }
  }
};
// Druga i trzecia kula: podnieść, donieść, wrzucić na górę. Bez kuli pod spodem spada w śnieg.
function lift({g,s,t,ok,lack,clock},r,y,turn,up) {
  if (lack==="snow") return grass({g,t,clock});
  const k = span(t,.02,.26), dip = bump(t,.28,.44), over = clamp((t-.4)/.22), off = span(t,.62,.78), x = lerp(up ? 180 : 92,up ? 190 : 180,k);
  const spot = ok ? y : lack==="head" ? headAt(s)-R.head-r+7 : s.base ? top(s)-r : up ? MID-R.mid-r+9 : MID;
  const sx = x+6+4*k, sy = FLOOR-up-r-20+9*dip, bx = lerp(sx,X,over), by = lerp(sy,spot,over)-46*over*(1-over), fell = !ok && t>.64;
  const pose = {...idle(clock),bob:6*dip,turn:.3+.25*over,look:[.9,over ? fell ? .9 : -.7 : .3],lean:.1*over*(1-off),feet:!up && k<1 && k>0 ? steps(k*2) : undefined,
    ...mood(ok,ok ? off>.3 : fell)};
  const at = hands(x,pose,up);
  pose.left = blend(at(bx-r*.88,by+r*.3,.3),REST.left,off);
  pose.right = blend(at(bx+r*lerp(.88,.1,over),by+r*lerp(.3,.9,over),-.3),REST.right,off);
  const drawBall = () => {
    if (ok || t<.62) return ball(g,bx,by+(ok ? 4*bump(t,.62,.72) : 0),r,turn+(1-over)*-1.4);
    if (lack==="head") {
      // Kula na małej głowie: zachwiała się i zjechała.
      const tip = span(t,.62,.74), slide = clamp((t-.72)/.16);
      if (slide<1) ball(g,X+4*Math.sin(t*70)*(1-tip)+tip*20+slide*36,lerp(by,LAND-r*.8,slide*slide),r*(1-.2*slide),turn+tip*1.4+slide*2);
      burst(g,X+56,LAND-4,(t-.86)/.14,10,34);
    } else {
      const d = clamp((t-.64)/.18);
      if (d<1) ball(g,X,lerp(by,LAND-r*.7,d*d),r,turn);
      burst(g,X,LAND-4,(t-.81)/.19,12,40);
    }
  };
  if (up) stool(g,x);
  if (over<.3) { toBear(g,x,pose,up); drawBall(); pawsOn(g,x,FLOOR,SIZE,pose,WEAR,up); }
  else { drawBall(); toBear(g,x,pose,up); }
}
// Śniegu już nie ma: w łapach zostaje przebiśnieg.
function grass({g,t,clock}) {
  const down = bump(t,.08,.62), up = span(t,.5,.72), x = 196;
  const pose = {...idle(clock),bob:24*down,nod:3*down,look:[.2,1-1.1*up],turn:.1,...mood(false,up>.5),left:[-15,lerp(118,90,up)],right:[17,lerp(118,90,up)]};
  toBear(g,x,pose);
  if (up>.05) { g.save(); g.translate(x,FLOOR-72*SIZE); g.scale(1.5*up,1.5*up); snowdrop(g,-4,4); g.restore(); }
}

STORIES.snowman = {
  cam:[200,150,1],
  start:{snow:1},
  // Kiedy słońce stopi bałwana, w scenie zostaje kałuża (melted), a śniegu już nie ma.
  acts:{
    roll:{ms:2300,cam:[[150,190,1.45],[216,190,1.45]],key:.6,needs:{snow:1},does:{base:1},sound:[[.1,"crunch",1600],[.82,"thump"]]},
    mid:{ms:2100,cam:[214,184,1.55],key:.32,needs:{snow:1,base:1,head:0},does:{mid:1},sound:[[.06,"crunch",460],[.62,"thump"]],oops:[[.06,"crunch",460],[.64,"boing"],[.82,"poof"]]},
    head:{ms:2100,cam:[222,164,1.45],key:.34,needs:{snow:1,base:1},does:{head:1},sound:[[.06,"crunch",460],[.62,"thump"]],oops:[[.06,"crunch",460],[.64,"boing"],[.82,"poof"]]},
    face:{ms:2500,cam:[230,130,2],wide:[222,166,1.35],key:.33,needs:{head:1},does:{face:1},sound:[[.36,"pop"],[.5,"tick"],[.58,"tick"],[.66,"tick"],[.75,"tick"]],oops:[[.44,"boing"],[.68,"poof"]]},
    hat:{ms:2000,cam:[226,128,1.7],wide:[226,166,1.35],key:.37,needs:{head:1},does:{hat:1},sound:[[.1,"rustle",400],[.42,"pop"]],oops:[[.1,"rustle",400],[.52,"drop"],[.78,"poof"]]},
    sun:{ms:2800,cam:[200,150,1],key:.55,sound:[[.04,"sunny",1700],[.4,"drip",1400]],does:{snow:0,base:0,mid:0,head:0,melted:1}},
    hare:{ms:2600,cam:[234,206,1.7],wide:[244,164,1.3],key:.7,needs:{face:1,melted:1},does:{face:0,eaten:1},sound:[[.04,"crunch",700],[.66,"munch",800]],oops:[[.04,"crunch",700],[.5,"boing"]]}
  },
  things:{
    snow:g => { for (const [x,y,size] of [[-18,12,.42],[20,14,.36],[0,-10,.5]]) ball(g,x,y,40*size); },
    base:g => ball(g,0,2,36),
    head:g => ball(g,0,2,26),
    face:g => carrot(g,-20,0,.2,2),
    melted:g => { g.scale(.8,.8); sunDisc(g,0,0,0,1); }
  },
  scene(f) {
    const {g,layer,s,act,t,clock} = f, thaw = act==="sun" ? span(t,.28,.92) : s.snow ? 0 : 1;
    const shine = act==="sun" ? span(t,.02,.3) : s.melted ? 1 : 0;
    const swap = paint => {
      if (thaw<1) put(g,paint(0));
      if (thaw>0) put(g,paint(1),0,0,{alpha:thaw});
    };
    layer(0,() => {
      swap(yardFar);
      sunDisc(g,lerp(60,86,shine),lerp(150,48,shine),clock,shine);
      cloud(g,70+8*Math.sin(clock*.12)-60*shine,58,.8,1-.4*shine);
      cloud(g,300+10*Math.sin(clock*.1+2),42,.95);
      cloud(g,196+7*Math.sin(clock*.14+4),30,.5,.85);
    });
    layer(.7,() => swap(yardLand));
    layer(1,() => {
      if (s.melted || s.base) puddle(g,s.melted ? 1 : thaw);
      if (s.base) { ground(g,X,LAND,52,10,.32*(1-thaw)); snowman(g,s,thaw); }
      if (s.melted && s.hat) bonnet(g,...HAT);
      if (s.melted && s.face && !(act==="hare" && f.ok)) relics(g,s);
      if (act) ACTS[act](f);
      else toBear(g,112,{...idle(clock),look:[.6,.1],turn:.25,left:[-54,92],right:[54,90]});
    });
    if (thaw<1) {
      layer(1.25,() => { put(g,yardNear(),0,0,{alpha:1-thaw}); });
      layer(.6,() => { g.globalAlpha = 1-thaw; flakes(g,clock,34,.8,16); g.globalAlpha = 1; });
      layer(1.2,() => { g.globalAlpha = 1-thaw; flakes(g,clock+9,8,1.3,26); g.globalAlpha = 1; });
    }
    return ["#ffd98a",.5+.3*shine];
  }
};
}
