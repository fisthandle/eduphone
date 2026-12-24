"use strict";
// Ubieranie na śnieg.
{
const FLOOR = 262, SIZE = .84, X = 200;
const inside = () => backdrop("hall",g => {
  room(g,"#8fb7a1","#a9c9b3");
  pane(g,42,56,84,84,g => {
    const s = g.createLinearGradient(0,50,0,140);
    s.addColorStop(0,"#7fb8dd");
    s.addColorStop(1,"#f8e6d8");
    g.fillStyle = s;
    g.fillRect(36,50,100,100);
    felt(g,blob([[20,116],[60,106],[100,114],[140,106],[150,160],[20,160]]),"#c9d8ec",{lift:1.6});
    fir(g,62,124,.34);
    fir(g,108,126,.46);
    cotton(g,blob([[20,126],[70,121],[110,126],[150,120],[150,170],[20,170]]),{lift:1.4});
  },"#d9694a");
  // Wieszak z kołkami
  wood(g,box(272,58,134,13,4),"#a66f42",{lift:2.2});
  for (const x of [292,338,384]) wood(g,box(x-2.5,66,5,11,2.5),"#7d4f2e",{lift:1.6});
  // Zydelek na spodnie i dywanik
  for (const q of [-1,1]) wood(g,outline([[74+q*20-3,206],[74+q*20+3,206],[74+q*25+3,250],[74+q*25-3,250]]),"#a66f42",{lift:1.4});
  wood(g,box(42,200,64,9,4),"#c98d55",{lift:2});
  rug(g,200,268,104,20,["#c9503c","#f0c987","#c9503c","#f3dcb2"]);
});
// Rzeczy, których Miś jeszcze nie ma na sobie, czekają na swoich miejscach.
function hall(g,s) {
  const hang = (name,x,y,size) => put(g,garment(name),x,y-30*size,{sx:size});
  if (!s.sweater) hang("sweater",292,78,.42);
  if (!s.jacket) hang("jacket",338,78,.44);
  if (!s.hat) hat(g,384,108,0,.38);
  if (!s.trousers) put(g,garment("trousers"),74,200-143*.44,{sx:.5,sy:.44});
  if (!s.boots) for (const x of [322,350]) foot(g,x,240,1,{boots:1},0,.8);
}
const wearing = s => ({trousers:s.trousers,socks:s.socks,sweater:s.sweater,boots:s.boots,jacket:s.jacket,hat:s.hat,scarf:!!s.hat,mittens:s.mittens,sockOver:s.sockOver});
const toBear = (g,pose,wear,up=0) => stand(g,X,FLOOR,SIZE,pose,wear,up);
// To samo, ale w środku układu Misia: ubranie wędruje razem z nim.
const on = (g,pose,paint) => { g.save(); g.translate(X,FLOOR-SOLE*SIZE); g.scale(SIZE,SIZE); g.translate(0,pose.bob || 0); paint(g); g.restore(); };

const ACTS = {
  // Spodnie jadą od podłogi do pasa. Na butach się zatrzymują.
  trousers({g,s,t,ok,clock}) {
    const tug = ok ? 0 : t>.3 && t<.72 ? 5*Math.abs(Math.sin((t-.3)*26)) : 0, k = ok ? span(t,.14,.66) : span(t,.1,.3)*(1-span(t,.74,.94))*.22;
    const bottom = lerp(160,143,k), waist = Math.min(lerp(154,92,k)-tug,bottom-15), sy = (bottom-waist)/51, off = ok ? span(t,.74,.9) : span(t,.8,.96);
    const pose = {...idle(clock),bob:ok ? 9*bump(t,.02,.62)-4*bump(t,.6,.74) : 9*(1-off),nod:3*(1-k),look:[0,off>.5 ? 0 : 1],...mood(ok,ok ? t>.72 : t>.4)};
    pose.left = blend([-55,Math.min(116,waist+3)],REST.left,off);
    pose.right = blend([55,Math.min(116,waist+3)],REST.right,off);
    const wear = wearing(s);
    toBear(g,pose,wear);
    on(g,{bob:0},g => { put(g,garment("trousers"),0,bottom-143*sy,{sx:lerp(1.08,1,k),sy}); });
    // Pas spodni chowa się pod rąbkiem tego, co Miś ma na wierzchu.
    const top = s.jacket ? "jacket" : s.sweater && "sweater";
    if (top && ok) on(g,pose,g => { g.beginPath(); g.rect(-90,82,180,90); g.clip(); put(g,garment(top)); });
    pawsOn(g,X,FLOOR,SIZE,pose,wear);
  },
  socks({g,s,t,ok,clock}) { pull({g,s,t,ok,clock},"sock"); },
  boots({g,s,t,ok,clock}) { pull({g,s,t,ok,clock},"boot"); },
  // Sweter zjeżdża przez głowę. Na czapce albo na kurtce utyka.
  sweater({g,s,t,ok,clock}) {
    const wear = wearing(s), stuck = ok ? 0 : t>.36 && t<.76 ? 4*Math.sin(t*70) : 0;
    const k = ok ? span(t,.1,.34)*.45+span(t,.42,.7)*.55 : span(t,.1,.36)*.4, y = lerp(-172,0,k)+stuck, off = ok ? span(t,.74,.9) : span(t,.78,.92);
    const pose = {...idle(clock),...mood(ok,t>(ok ? .7 : .8)),look:[0,k<.3 ? -1 : 0],tilt:ok ? 0 : .12*Math.sin(t*26)*bump(t,.34,.8)};
    pose.left = blend(k<.62 ? [-54,lerp(-2,20,k)] : [-56,lerp(20,92,(k-.62)/.38)],REST.left,off);
    pose.right = blend(k<.62 ? [54,lerp(-2,20,k)] : [56,lerp(20,92,(k-.62)/.38)],REST.right,off);
    if (ok && k>.99) return toBear(g,pose,{...wear,sweater:1});
    toBear(g,pose,wear);
    const drop = ok ? 0 : span(t,.76,.96);
    on(g,pose,g => {
      g.translate(drop*96,y+drop*drop*170);
      g.rotate(drop*1.1);
      // Rękawy zwisają po bokach
      for (const q of [-1,1]) limb(g,q*48,56,q*lerp(74,62,k),lerp(96,84,k),14.5,["knit","#3f8f6b"],27);
      put(g,garment("sweater"));
      knit(g,oval(0,34,24,8),"#2f7355",{lift:0});
    });
    pawsOn(g,X,FLOOR,SIZE,pose,wear);
  },
  // Kurtka: dwie poły i guziki. W rękawiczkach guziki się wymykają.
  jacket({g,s,t,ok,clock}) {
    const wear = wearing(s), k = span(t,.1,.4), fumble = !ok && t>.42 && t<.74, open = ok ? 0 : span(t,.74,.9), off = ok ? span(t,.8,.94) : span(t,.76,.92);
    const pose = {...idle(clock),nod:2,look:[0,off>.5 ? 0 : 1],...mood(ok,t>(ok ? .8 : .72)),brow:fumble ? -.4 : 0};
    const shut = ok ? clamp((t-.44)/.32)*3 : 0, y = [54,77,100][clamp(Math.floor(shut),0,2)], jig = 3*Math.sin(t*60);
    pose.left = blend(k<1 ? [lerp(-62,-22,k),lerp(80,86,k)] : [-11+(fumble ? jig : 0),y+4],REST.left,off);
    pose.right = blend(k<1 ? [lerp(62,22,k),lerp(80,86,k)] : [12-(fumble ? jig : jig*.4),y+6],REST.right,off);
    if (ok && k===1) {
      toBear(g,pose,{...wear,jacket:1});
      on(g,pose,g => { for (const [i,v] of [[0,54],[1,77],[2,100]]) if (shut<i+.8) felt(g,oval(0,v,6.4,6.4),"#d9942a",{lift:0,fuzz:0,edge:0}); });
    } else {
      toBear(g,pose,wear);
      const gap = lerp(66,0,k)+(fumble ? 5*Math.abs(Math.sin(t*30)) : 0)+open*30, fall = open*open*90;
      on(g,pose,g => { for (const q of [-1,1]) {
        g.save();
        g.translate(q*gap,fall);
        g.beginPath();
        g.rect(q<0 ? -90 : 0,0,90,170);
        g.clip();
        g.globalAlpha *= clamp(k*4)*(1-span(t,.86,.98)*(ok ? 0 : 1));
        put(g,garment("jacket"));
        g.restore();
      } });
    }
    pawsOn(g,X,FLOOR,SIZE,pose,wear);
  },
  hat({g,s,t,clock}) {
    const wear = wearing(s), k = span(t,.12,.46), off = span(t,.72,.88), y = lerp(-70,0,k)+3*bump(t,.44,.56);
    const pose = {...idle(clock),look:[0,k<1 ? -1 : 0],nod:4*bump(t,.44,.58),...mood(true,t>.62),left:blend([-50,lerp(-2,4,k)],REST.left,off),right:blend([50,lerp(-2,4,k)],REST.right,off)};
    toBear(g,pose,{...wear,scarf:t>.6,hat:0});
    on(g,pose,g => { g.translate(0,(pose.nod || 0)*4); hat(g,0,y); });
    pawsOn(g,X,FLOOR,SIZE,pose,wear);
  },
  // Najpierw jedna łapa, potem druga.
  mittens({g,s,t,clock}) {
    const wear = wearing(s), one = span(t,.08,.34), two = span(t,.44,.7), wave = t>.76, turn = t>.42;
    const pose = {...idle(clock),look:turn ? [.6,.9] : [-.6,.9],...mood(true,t>.72)};
    pose.left = wave ? [-64,18+7*Math.sin(t*46),-.2] : turn ? blend([-20,84],[10,94],two) : [-26,96];
    pose.right = wave ? [64,18-7*Math.sin(t*46),.2] : turn ? [28,98] : blend([20,84],[-10,94],one);
    toBear(g,pose,wear);
    on(g,pose,g => {
      const put1 = (p,k,flip) => { g.save(); g.translate(p[0]+flip*lerp(-30,0,k),p[1]+lerp(6,0,k)); g.scale(flip,1); paw(g,0,0,{glove:"#d8493a"}); g.restore(); };
      const l = arm(-1,pose.left), r = arm(1,pose.right);
      if (one>.02) put1(l,one,-1);
      if (two>.02) put1(r,two,1);
    });
  },
  // Dwór. Komu czegoś brakuje, temu zimno: przytupuje i wraca do domu.
  out({g,s,t,ok,clock}) {
    const wear = wearing(s), floor = 256;
    if (ok) {
      const up = 34*Math.abs(Math.sin(t*Math.PI*3))*(1-span(t,.86,1)), air = up>4;
      const pose = {...idle(clock),mouth:"open",eyes:"happy",left:[-66,14+4*Math.sin(t*30),-.3],right:[66,14-4*Math.sin(t*30),.3],feet:air ? [[-34,SOLE-6],[34,SOLE-6]] : undefined,tilt:.07*Math.sin(t*9)};
      return stand(g,206,floor,.72,pose,wear,up);
    }
    const cold = 1.6*Math.sin(t*150), step = Math.floor(t*12)%2;
    const pose = {...idle(clock),mouth:"wave",eyes:t<.3 ? "open" : "wide",brow:.5,left:[-14+cold,82],right:[14+cold,88],feet:[[-26,SOLE-(step ? 8 : 0)],[26,SOLE-(step ? 0 : 8)]]};
    const x = lerp(214,58,span(t,.66,1));
    stand(g,x+cold*.6,floor,.72,pose,wear);
    // Para z pyszczka
    for (let i=0;i<3;i++) { const u = (t*3+i/3)%1; put(g,stamp("breath",[-12,-12,12,12],g => glow(g,0,0,11,"#ffffff",.9)),x+12+u*26,176-u*16,{sx:.5+u,alpha:.8*(1-u)}); }
  }
};
// Skarpetka albo but na siedząco: jedna stopa, potem druga.
function pull({g,s,t,ok,clock},what) {
  const wear = wearing(s), one = span(t,.12,.36), two = span(t,.46,.7), late = t>(ok ? .76 : .4), now = t<.44 ? -1 : 1, k = now<0 ? one : two, busy = t<.76;
  const tug = !ok && k>.4 && k<1 ? 3*Math.sin(t*80) : 0, hop = 6*bump(t,.78,.96);
  const pose = {...idle(clock),sit:true,bob:24-hop*(ok ? 1 : 0),nod:busy ? 4 : 0,tilt:busy ? now*.1 : 0,look:busy ? [now*.6,1] : [0,0],...mood(ok,late)};
  if (!ok && !busy) Object.assign(pose,{tilt:.12,look:[0,1]});
  // Obie łapy trzymają ściągacz po bokach stopy.
  const y = lerp(96,114,k);
  pose.left = busy ? [now*38-23+tug,y] : REST.left;
  pose.right = busy ? [now*38+23+tug,y] : REST.right;
  stand(g,X,FLOOR,SIZE,pose,wear);
  on(g,pose,g => {
    const slip = (q,k) => {
      if (k<=.02) return;
      g.save();
      g.translate(q*38,126);
      g.rotate(q*.16);
      if (what==="sock" && !ok) put(g,soleOver(),0,lerp(-24,0,k)+tug*.4);
      else {
        // Nowa rzecz nasuwa się na stopę od palców w dół.
        g.beginPath();
        g.rect(-40,-60,80,lerp(26,94,k));
        g.clip();
        sole(g,0,lerp(-10,0,k),what);
      }
      g.restore();
    };
    slip(-1,one);
    slip(1,two);
  });
  if (busy) pawsOn(g,X,FLOOR,SIZE,pose,wear);
}

STORIES.snow = {
  cam:[200,150,1],
  start:{},
  acts:{
    trousers:{ms:2100,cam:[200,196,1.6],key:.42,needs:{boots:0},does:{trousers:1},sound:[[.14,"rustle",900]]},
    socks:{ms:2400,cam:[200,196,1.6],key:.62,needs:{boots:0},does:{socks:1},slip:{sockOver:1},sound:[[.12,"rustle",450],[.46,"rustle",450]]},
    sweater:{ms:2300,cam:[200,160,1.35],key:.4,needs:{jacket:0,hat:0},does:{sweater:1},sound:[[.1,"rustle",450],[.42,"rustle",550]]},
    boots:{ms:2400,cam:[200,196,1.6],key:.62,does:{boots:1},sound:[[.32,"thump"],[.66,"thump"]]},
    jacket:{ms:2400,cam:[200,178,1.5],key:.26,needs:{mittens:0},does:{jacket:1},sound:[[.1,"rustle",600],[.46,"tick"],[.56,"tick"],[.66,"tick"]]},
    hat:{ms:2000,cam:[200,140,1.5],key:.3,does:{hat:1},sound:[[.14,"rustle",500],[.46,"pop"]]},
    mittens:{ms:2300,cam:[200,172,1.55],key:.86,does:{mittens:1},sound:[[.08,"rustle",450],[.44,"rustle",450]]},
    out:{ms:2600,cam:[200,156,1.1],key:.5,needs:{trousers:1,socks:1,sweater:1,boots:1,jacket:1,hat:1,mittens:1},does:{out:1},sound:[[.02,"crunch",2200],[.5,"chime"]]}
  },
  things:{
    trousers:g => { g.scale(.66,.66); put(g,garment("trousers"),0,-117); },
    socks:g => foot(g,-8,6,1,{socks:1},0,1.5),
    sweater:g => { g.scale(.52,.52); put(g,garment("sweater"),0,-78); },
    boots:g => foot(g,-8,6,1,{boots:1},0,1.4),
    jacket:g => { g.scale(.52,.52); put(g,garment("jacket"),0,-80); },
    hat:g => { g.scale(.62,.62); hat(g,0,54); },
    mittens:g => { for (const s of [-1,1]) { g.save(); g.translate(s*20,0); g.scale(s*1.25,1.25); paw(g,0,0,{glove:"#d8493a"}); g.restore(); } }
  },
  scene(f) {
    const {g,layer,s,act,clock} = f;
    if (act==="out" || !act && s.out) {
      layer(0,() => { put(g,yardFar(0)); cloud(g,80+8*Math.sin(clock*.12),52,.8); cloud(g,310+9*Math.sin(clock*.1),40,.95); });
      layer(.7,() => put(g,yardLand(0)));
      layer(1,() => { if (act) ACTS.out(f); else stand(g,206,256,.72,{...idle(clock),...mood(true,true)},wearing(s)); });
      layer(.6,() => flakes(g,clock,40,.8,16));
      layer(1.25,() => put(g,yardNear()));
      layer(1.2,() => flakes(g,clock+9,9,1.3,26));
      return ["#ffd98a",.5];
    }
    layer(.8,() => { put(g,inside()); hall(g,act ? {...s,...STORIES.snow.acts[act].does} : s); });
    layer(1,() => { if (act) ACTS[act](f); else toBear(g,{...idle(clock),look:[.6,-.3],turn:.2},wearing(s)); });
    return ["#ffd08a",.6];
  }
};
}
