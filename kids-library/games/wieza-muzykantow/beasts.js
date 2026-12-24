"use strict";
// Muzykanci z baśni braci Grimm: te same filcowe zwierzęta co w „Filmie Misia”, a do nich gęś.
// Tu mają stać na sobie w każdej kolejności: grzbiety są płaskie i podobnie wysokie, a głowy wystają w prawo na wysokości własnego grzbietu.

const INK = "#3b2320";
// Oczy: otwarte, wesołe, zamknięte albo zdziwione. Źrenice mogą spojrzeć w górę albo w dół.
function eyes(g,spots,size,kind="open",look=0) {
  for (const [x,y] of spots) {
    if (kind==="happy" || kind==="shut") {
      g.lineCap = "round";
      g.lineWidth = size*.46;
      g.strokeStyle = INK;
      g.beginPath();
      g.moveTo(x-size*.82,y);
      g.quadraticCurveTo(x,y+(kind==="happy" ? -1.5 : 1.3)*size,x+size*.82,y);
      g.stroke();
      continue;
    }
    const k = size/6*(kind==="wide" ? 1.22 : 1);
    put(g,stamp("eyeWhite",[-9,-11,9,11],g => glaze(g,oval(0,0,6.6,7.8),"#fff8ea",{lift:.6,edge:0})),x,y,{sx:k});
    put(g,stamp("pupil",[-7,-8,7,8],g => { glaze(g,oval(0,0,4.6,5.6),"#2b1712",{lift:0,edge:0}); g.fillStyle = "#fff"; g.fill(oval(-1.6,-2.2,1.7,2).path); }),x+.6*k,y+(.6+2.1*look)*k,{sx:k*(kind==="wide" ? .82 : 1)});
  }
}
// Otwarty pyszczek śpiewającego zwierzęcia.
function gape(g,x,y,rx,ry) {
  g.fillStyle = "#4a1719";
  g.fill(oval(x,y,rx,ry).path);
  g.save();
  g.clip(oval(x,y,rx,ry).path);
  g.fillStyle = "#ee7f73";
  g.fill(oval(x,y+ry*.7,rx*.8,ry*.6).path);
  g.restore();
}
function smile(g,pts,width) {
  g.strokeStyle = INK;
  g.lineWidth = width;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(pts[0],pts[1]);
  for (let i=2;i<pts.length;i+=4) g.quadraticCurveTo(...pts.slice(i,i+4));
  g.stroke();
}
// Nogi przebierają parami, gdy zwierzę idzie albo wisi w powietrzu.
const legs = (g,name,spots,h,r,color,hoof,walk) => spots.forEach(([x,y],i) => put(g,stamp("leg"+name,[-r-5,-6,r+7,h+7],g => {
  plush(g,pill(0,0,0,h-r,r,r*.86),color,{lift:1,hair:1.8});
  felt(g,box(-r,h-r*1.1,r*2.2,r*1.1,r*.4),hoof,{lift:.6,fuzz:0});
}),x,y,{turn:walk ? .42*Math.sin(walk*TAU+(i%2 ? Math.PI : 0)+(i>1 ? 1.2 : 0)) : 0}));
// Głowa obraca się na szyi: do góry przy śpiewie, w dół albo w górę do sąsiada.
function around(g,x,y,turn,draw) {
  g.save();
  g.translate(x,y);
  g.rotate(turn);
  g.translate(-x,-y);
  draw();
  g.restore();
}

// s: skala rysunku, back: wysokość grzbietu, tall: cała wysokość, face: środek głowy, mouth: skąd lecą nuty, legs: długość nóg, heavy: waga.
const BEASTS = {
  d:{s:.74,back:57,tall:112,face:[52,72],mouth:[74,60],legs:28,heavy:5,fur:"#9d93a6",dark:"#4a4256",body(g,{walk=0,tail=0}) {
    const {fur,dark} = this;
    yarn(g,[[-46,-60],[-58,-48],[-60+tail*5,-32]],"#857a90",3.4);
    plush(g,oval(-60+tail*5,-29,4.6,7),dark,{hair:2,lift:.8});
    legs(g,"DonkeyFar",[[-24,-39],[34,-39]],39,7.5,"#857a90",dark,walk && walk+.5);
    put(g,stamp("donkeyBody",[-62,-118,96,0],g => {
      plush(g,blob([[-48,-58],[-34,-76],[-6,-78],[18,-79],[40,-92],[60,-104],[72,-88],[56,-56],[26,-33],[-20,-33],[-44,-40]]),fur,{hair:2.6});
      plush(g,oval(-4,-39,26,8),"#cfc6cf",{lift:0,hair:2,glow:.5});
      for (let i=0;i<7;i++) plush(g,oval(20+i*5,-83-i*3.8,6,7.4,-.7),dark,{lift:.7,hair:2.4});
    }));
    legs(g,"Donkey",[[-34,-39],[22,-39]],41,8,fur,dark,walk);
  },head(g,{sing=0,mood="open",look=0,nod=0,tail=0,load=0}) {
    const {fur,dark} = this;
    around(g,60,-92,nod-.22*sing,() => {
      // Pod ciężarem uszy rozkładają się na boki, więc widać je także wtedy, gdy ktoś stoi na grzbiecie.
      [[62,-112,-.34,-1.55],[78,-112,.2,1.05]].forEach(([x,y,up,flat],i) => put(g,stamp("donkeyEar"+i,[-14,-46,14,8],g => {
        plush(g,oval(0,-19,7,20),fur,{lift:1.4,hair:2});
        felt(g,oval(.6,-18,3.4,14),"#e8b9ae",{lift:0,edge:0});
      }),x,y,{turn:lerp(up,flat,load)+.05*tail}));
      put(g,stamp("donkeyHead",[40,-134,122,-66],g => {
        plush(g,oval(72,-98,20,18),fur,{lift:1.4,hair:2.4});
        plush(g,oval(63,-115,6,6),dark,{lift:.6,hair:3});
        plush(g,oval(92,-88,17,13.5,.15),"#e9dfd6",{lift:1.2,hair:1.8});
        for (const s of [-1,1]) felt(g,oval(94+s*5,-93,1.9,2.6,.2),"#8a6f74",{lift:0,edge:0,fuzz:0});
        felt(g,oval(67,-88,4.6,3),"#ee9a80",{lift:0,edge:0});
      }));
      eyes(g,[[69,-101],[83,-101]],6,mood,look);
      if (sing) gape(g,93,-81,6.5,3.4+4*sing); else smile(g,[85,-82,93,-76,101,-82],1.7);
    });
  }},
  h:{s:1.2,back:50,tall:76,face:[42,55],mouth:[52,43],legs:18,heavy:4,fur:"#d99a54",dark:"#8f5730",body(g,{walk=0,tail=0}) {
    const {fur,dark} = this;
    put(g,stamp("dogTail",[-26,-8,8,8],g => plush(g,pill(0,0,-17,0,4.6,3.6),fur,{lift:1,hair:2})),-26,-33,{turn:.75+.22*tail});
    legs(g,"DogFar",[[-15,-20],[20,-20]],21,5.4,"#bd8040","#f3e2c4",walk && walk+.5);
    put(g,stamp("dogBody",[-42,-50,40,2],g => {
      plush(g,blob([[-32,-28],[-24,-40],[0,-42],[20,-42],[30,-32],[25,-14],[0,-10],[-24,-12]]),fur,{hair:2.4});
      felt(g,oval(-12,-33,11,7,-.2),dark,{lift:0,fuzz:2.2,edge:0});
    }));
    legs(g,"Dog",[[-22,-20],[12,-20]],22,5.8,fur,"#f3e2c4",walk);
  },head(g,{sing=0,mood="open",look=0,nod=0}) {
    const {fur,dark} = this;
    around(g,28,-34,nod-.2*sing,() => {
      put(g,stamp("dogHead",[8,-74,66,-20],g => {
        plush(g,oval(35,-46,18,16.5),fur,{lift:1.4,hair:2.2});
        plush(g,oval(41,-39,12,9),"#f7ead2",{lift:.8,hair:1.6});
        felt(g,oval(27,-52,7,6.6),dark,{lift:0,fuzz:1.6,edge:0});
        for (const [x,a] of [[19,.3],[51,-.3]]) plush(g,oval(x,-44,6,13.5,a),dark,{lift:1.2,hair:2});
        glaze(g,oval(42,-43,4,3),"#2b1712",{lift:.4,edge:.3});
        felt(g,box(21,-32,24,5,2.5),"#4a93bd",{lift:1,fuzz:0});
        glaze(g,oval(35,-27,3.2),"#ffc145",{lift:.8});
      }));
      eyes(g,[[30,-50],[42,-51]],4.8,mood,look);
      if (sing) gape(g,42,-35,4.4,2.4+2.8*sing); else smile(g,[36,-37,42,-32,48,-37],1.4);
    });
  }},
  c:{s:1.5,back:48,tall:72,face:[39,51],mouth:[42,38],legs:16,heavy:2,fur:"#eae6ef",dark:"#8b86a2",body(g,{walk=0,tail=0}) {
    const {fur,dark} = this;
    yarn(g,[[-22,-22],[-32,-25],[-33+tail*2,-36],[-28+tail*4,-43]],fur,6.2,{lift:1});
    yarn(g,[[-33+tail*2,-37],[-28+tail*4,-43]],dark,6.2,{lift:0});
    legs(g,"CatFar",[[-12,-15],[14,-15]],16,4.2,"#cfc9da","#ffffff",walk && walk+.5);
    put(g,stamp("catBody",[-34,-40,34,2],g => {
      plush(g,blob([[-25,-20],[-19,-31],[0,-32],[14,-32],[23,-24],[18,-10],[0,-7],[-19,-9]]),fur,{hair:2});
      for (const x of [-15,-6,3]) felt(g,blob([[x-1.6,-31.4],[x+2.4,-31.6],[x+2.6,-22],[x,-18]]),dark,{lift:0,fuzz:1.2,edge:0});
    }));
    legs(g,"Cat",[[-17,-15],[9,-15]],16.5,4.5,fur,"#ffffff",walk);
  },head(g,{sing=0,mood="open",look=0,nod=0}) {
    const {fur,dark} = this;
    around(g,20,-27,nod-.2*sing,() => {
      put(g,stamp("catHead",[4,-54,50,-14],g => {
        for (const s of [-1,1]) { felt(g,outline([[26+s*4,-44],[26+s*15,-47],[26+s*12.4,-33]]),fur,{lift:1,fuzz:1.6}); felt(g,outline([[26+s*7,-43],[26+s*13,-44.6],[26+s*11.4,-37]]),"#e8a9a4",{lift:0,edge:0,fuzz:.6}); }
        plush(g,oval(26,-34,15.6,13.4),fur,{lift:1.2,hair:2});
        for (const s of [-1,0,1]) felt(g,box(26+s*4-1,-47,2.2,6.6,1),dark,{lift:0,edge:0,fuzz:.8});
        plush(g,oval(27,-28.6,8,5.4),"#ffffff",{lift:.4,hair:1.2});
        felt(g,blob([[24.6,-32.4],[29.6,-32.4],[27,-29.6]]),"#e07a78",{lift:.3,fuzz:0});
        g.strokeStyle = "rgba(90,80,110,.7)";
        g.lineWidth = .8;
        for (const s of [-1,1]) for (const d of [-1,1]) { g.beginPath(); g.moveTo(27+s*7,-29+d); g.lineTo(27+s*18,-30+d*3.4); g.stroke(); }
      }));
      eyes(g,[[20.6,-36],[32,-36]],4,mood,look);
      if (sing) gape(g,27,-25.6,3.4,1.8+2.6*sing); else smile(g,[23,-27.4,25,-24.6,27,-27.4,29,-24.6,31,-27.4],1.1);
    });
  }},
  r:{s:1.5,back:47,tall:84,face:[43,56],mouth:[62,58],legs:12,heavy:1,body(g,{walk=0,tail=0,flap=0}) {
    put(g,stamp("roosterTail",[-32,-34,10,10],g => {
      for (const [x,y,c] of [[-25,1,"#2f7f97"],[-28,-10,"#5fae52"],[-23,-20,"#ffc63f"],[-14,-27,"#d8493a"]]) felt(g,blob([[0,0],[x/2-5,y/2-5],[x,y],[x/2+4,y/2+5]]),c,{lift:1.2,fuzz:.8});
    }),-14,-22,{turn:.05*tail});
    for (const [i,s] of [[0,-1],[1,1]]) put(g,stamp("roosterLeg",[-5,-3,9,11],g => { yarn(g,[[0,-1],[0,8],[6,9]],"#ef9a2f",2,{lift:.4}); yarn(g,[[0,8],[-3,9]],"#ef9a2f",2,{lift:.3}); }),s*6-1,-9,{turn:walk ? .5*Math.sin(walk*TAU+i*Math.PI) : 0});
    put(g,stamp("roosterBody",[-26,-40,30,-2],g => plush(g,blob([[-20,-22],[-14,-30],[0,-31.5],[12,-32],[22,-34],[24,-22],[16,-11],[2,-6.5],[-12,-10]]),"#e8793c",{hair:2.2,lift:1.6})));
    put(g,stamp("roosterWing",[-24,-8,8,18],g => felt(g,blob([[4,-4],[6,6],[-6,14],[-19,11],[-14,1]]),"#b9482c",{lift:1.4,stitch:"#ffd98a",seam:2.4})),1,-24,{turn:flap,sy:flap ? 1.3 : 1,sx:flap ? 1.3 : 1});
  },head(g,{sing=0,mood="open",look=0,nod=0}) {
    around(g,17,-26,nod-.28*sing,() => {
      put(g,stamp("roosterHead",[6,-62,52,-12],g => {
        felt(g,blob([[20,-44],[20,-53],[25,-49],[29,-56],[33,-49],[38,-53],[37,-43]]),"#d8362c",{lift:1,fuzz:.8});
        plush(g,blob([[12,-26],[17,-36],[22,-44],[30,-47],[37,-42],[36,-33],[30,-22],[18,-18]]),"#f3c14b",{lift:1.2,hair:2.4});
        felt(g,outline([[36,-42],[47,-39],[36,-35.4]]),"#ffb52e",{lift:.8,fuzz:0});
        felt(g,oval(35.6,-31.6,2.8,4.6),"#d8362c",{lift:.6});
      }));
      eyes(g,[[31,-41]],3.8,mood,look);
      if (sing) gape(g,42,-37.4,3.2,1.2+2.2*sing);
    });
  }},
  g:{s:1.5,back:49,tall:82,face:[47,68],mouth:[62,62],legs:12,heavy:3,down:"#fbf7ef",body(g,{walk=0,tail=0,flap=0}) {
    const {down} = this;
    for (const [i,s] of [[0,-1],[1,1]]) put(g,stamp("gooseLeg",[-6,-3,10,11],g => { yarn(g,[[0,-1],[0,7]],"#f08d34",2.6,{lift:.4}); felt(g,outline([[-3,8.6],[0,5.6],[8,8.6]]),"#f59a3c",{lift:.4,fuzz:0,edge:.4}); }),s*6-1,-9,{turn:walk ? .45*Math.sin(walk*TAU+i*Math.PI) : 0});
    put(g,stamp("gooseBody",[-40,-44,30,0],g => {
      plush(g,blob([[-35,-37],[-24,-32.5],[-8,-33],[8,-33],[20,-31],[24,-22],[17,-11],[2,-6],[-14,-9],[-25,-21]]),down,{hair:2,lift:1.6,glow:.5});
    }),0,0,{turn:.02*tail});
    put(g,stamp("gooseWing",[-32,-10,14,16],g => {
      felt(g,blob([[10,-5],[11,5],[0,11],[-16,9],[-28,-2],[-12,-6]]),"#dfe4ee",{lift:1.2,fuzz:1.2});
      for (const [x,y] of [[-4,6],[-12,5],[-19,2]]) yarn(g,[[x+9,y-7],[x+3,y-1],[x-5,y+1]],"#b9c3d6",1.2,{lift:0});
    }),0,-22,{turn:flap*.8,sy:flap ? 1.25 : 1,sx:flap ? 1.2 : 1});
  },head(g,{sing=0,mood="open",look=0,nod=0}) {
    const {down} = this;
    around(g,16,-24,nod-.24*sing,() => {
      put(g,stamp("gooseHead",[4,-62,54,-10],g => {
        plush(g,blob([[10,-20],[14,-30],[22,-36],[24,-46],[30,-52],[37,-50],[39,-44],[33,-38],[32,-30],[26,-18],[16,-14]]),down,{lift:1.2,hair:1.8,glow:.5});
        felt(g,blob([[36,-49.6],[42,-47.6],[48,-44.4],[46,-42],[37,-41.4]]),"#f59a3c",{lift:.8,fuzz:0});
        felt(g,oval(29,-42.4,2.6,1.8),"#f2b3a0",{lift:0,edge:0});
        felt(g,box(12,-29.4,19,4.4,2),"#5fa052",{lift:1,fuzz:0});
      }));
      eyes(g,[[33,-46.6]],3.4,mood,look);
      if (sing) gape(g,42.6,-41.8,3.6,1+2.2*sing);
    });
  }}
};
// Zwierzę w swoich jednostkach, całe albo sama głowa czy tułów: w wieży głowy maluje się na końcu, żeby nie zasłoniły ich cudze nogi.
// RES rośnie razem ze skalą, żeby każde było tak samo ostre. squash ugina, tuck chowa nogi (śpioch leży na trawie).
function beast(g,who,x,y,size,{squash=0,turn=0,tuck=0,...pose}={},part) {
  const b = BEASTS[who], sharp = RES;
  RES = sharp*b.s;
  g.save();
  g.translate(x,y);
  g.scale(size*b.s*(1+squash*.5),size*b.s*(1-squash));
  if (turn) g.rotate(turn);
  if (tuck) { g.beginPath(); g.rect(-120,-220,280,220); g.clip(); g.translate(0,tuck*b.legs/b.s); }
  if (part!=="head") b.body(g,pose);
  if (part!=="body") b.head(g,pose);
  g.restore();
  RES = sharp;
}
