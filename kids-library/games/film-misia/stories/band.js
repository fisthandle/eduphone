"use strict";
// Czterej muzykanci z baśni braci Grimm. Zbójcy to szopy: boją się hałasu, ale nikomu nic się nie dzieje.
{
const X = 190, LAND = 262;
// Wysokość grzbietu każdego zwierzęcia; kolejne stoi na poprzednim.
const SPOT = {donkey:[X,LAND],dog:[X-2,LAND-79],cat:[X+4,LAND-120],rooster:[X+16,LAND-152]};

const woods = () => backdrop("woods",g => {
  sky(g,["#2f4080","#6272b4","#c79bb0","#f3c49a"],205);
  glow(g,70,52,90,"#fff0c0",.5);
  felt(g,oval(70,52,24),"#ffedb4",{lift:0,fuzz:1.2});
  g.fillStyle = "rgba(212,170,96,.35)";
  for (const [u,v,r] of [[62,46,5],[78,58,3.6],[74,42,2.4],[64,62,2.6]]) g.fill(oval(u,v,r).path);
  for (const [u,v,r] of [[-20,30,3],[20,74,2.4],[128,26,3.2],[160,62,2.4],[212,22,2.8],[250,54,2.2],[118,84,2]]) star(g,u,v,r,"#fff3c4");
  felt(g,hills(190,178,188,180,190,184),"#5d7f8a",{lift:3,fuzz:1.6});
  for (const [x,y,z] of [[-30,204,.72],[14,206,.6],[52,202,.5],[96,206,.66],[140,203,.46],[236,204,.6]]) fir(g,x,y,z,false,"#3f6a78");
  felt(g,hills(216,208,214,206,210,208),"#58866a",{lift:3,fuzz:1.8});
});
const yard = () => backdrop("robbersYard",g => {
  fir(g,-26,236,1.15,false,"#2f6660");
  fir(g,34,232,.84,false,"#35706a");
  felt(g,blob([[-90,236],[0,230],[120,236],[230,230],[330,234],[490,230],[490,380],[-90,380]]),"#6fa05c",{lift:3,fuzz:2.4});
  const r = dice(9);
  for (let i=0;i<60;i++) {
    const x = -50+500*r(), y = 244+r()*90;
    g.strokeStyle = r()<.5 ? "#4f8048" : "#9cc472";
    g.lineWidth = 1.2;
    for (const d of [-1,0,1]) { g.beginPath(); g.moveTo(x+d*2,y); g.quadraticCurveTo(x+d*3,y-4,x+d*4.6,y-7-r()*4); g.stroke(); }
  }
  // Chata zbójców: bale, okiennice i drzwi
  wood(g,box(300,58,190,196,3),"#a8693f",{lift:3});
  g.strokeStyle = "rgba(66,28,12,.45)";
  g.lineWidth = 1.6;
  for (let y=74;y<252;y+=16) { g.beginPath(); g.moveTo(300,y); g.lineTo(480,y); g.stroke(); }
  felt(g,outline([[282,66],[340,-24],[490,-24],[490,66]]),"#a5443c",{lift:3.4,stitch:"#ffd9a8"});
  g.clearRect(322,92,58,62);
  for (const [x,s] of [[300,1],[382,-1]]) { wood(g,box(x,88,20,70,2),"#4f8f86",{lift:1.6}); felt(g,blob([[x+10,114],[x+15,119],[x+10,128],[x+5,119]]),"#ffd98a",{lift:.6,fuzz:0}); }
  const bar = (...at) => wood(g,box(...at,2),"#f0dcb4",{lift:1.6});
  bar(317,87,68,7); bar(317,90,6,66); bar(379,90,6,66); bar(348.5,92,4.6,62); bar(322,118,58,4);
  wood(g,box(312,153,78,8,3),"#e4c792",{lift:2.4});
  wood(g,box(404,142,60,112,4),"#7a4630",{lift:2});
});
const den = () => backdrop("den",g => {
  room(g,"#6f93a8","#7fa3b6",undefined,236);
  pane(g,258,50,80,72,g => { g.fillStyle = "#33427f"; g.fillRect(250,44,96,84); star(g,280,72,4,"#fff3c4"); star(g,312,64,3,"#fff3c4"); star(g,320,98,3.4,"#fff3c4"); felt(g,hills(116,112,118,110,114,116),"#4a6f78",{lift:0}); },"#4f8f86");
  wood(g,box(20,88,150,8,3),"#7d4f2e",{lift:2.4});
  for (const [x,c] of [[40,"#5fa9b8"],[74,"#f6d36b"],[108,"#d8583f"],[146,"#7fae5c"]]) { glaze(g,blob([[x-12,64],[x,60],[x+12,64],[x+10,86],[x-10,86]]),c,{lift:1.6}); }
  framed(g,368,60,52,40,g => { felt(g,oval(0,4,13,11),"#8d8a96",{lift:1}); for (const s of [-1,1]) felt(g,oval(s*5,2,4,3.4),"#3c3846",{lift:0,fuzz:0}); });
});

/* ---------- zwierzęta ---------- */
// Oczy w jednym stylu: otwarte, wesołe albo zdziwione.
function eyes(g,spots,size,kind="open") {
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
    const k = size/6*(kind==="wide" ? 1.25 : 1);
    put(g,stamp("beastEye",[-9,-11,9,11],g => {
      glaze(g,oval(0,0,6.6,7.8),"#fff8ea",{lift:.6,edge:0});
      glaze(g,oval(.6,.6,4.6,5.6),"#2b1712",{lift:0,edge:0});
      g.fillStyle = "#fff";
      g.fill(oval(-1.2,-1.8,1.7,2).path);
    }),x,y,{sx:k});
  }
}
// Otwarty pyszczek śpiewającego zwierzęcia.
function gape(g,x,y,rx,ry) {
  g.fillStyle = "#4a1719";
  g.fill(oval(x,y,rx,ry).path);
  g.save(); g.clip(oval(x,y,rx,ry).path); g.fillStyle = "#ee7f73"; g.fill(oval(x,y+ry*.7,rx*.8,ry*.6).path); g.restore();
}
const legs = (g,name,spots,h,r,color,hoof,walk) => spots.forEach(([x,y],i) => put(g,stamp("leg"+name,[-r-5,-6,r+7,h+7],g => {
  plush(g,pill(0,0,0,h-r,r,r*.86),color,{lift:1,hair:1.8});
  felt(g,box(-r,h-r*1.1,r*2.2,r*1.1,r*.4),hoof,{lift:.6,fuzz:0});
}),x,y,{turn:walk ? .42*Math.sin(walk*TAU+(i%2 ? Math.PI : 0)+(i>1 ? 1.2 : 0)) : 0}));

const ANIMALS = {
  donkey(g,{walk=0,sing=0,mood="open",tail=0}) {
    const fur = "#9d93a6";
    yarn(g,[[-46,-62],[-58,-50],[-60+tail*5,-34]],"#857a90",3.4);
    plush(g,oval(-60+tail*5,-31,4.6,7),"#4a4256",{hair:2,lift:.8});
    legs(g,"DonkeyFar",[[-24,-40],[36,-40]],40,7.5,"#857a90","#4a4256",walk && walk+.5);
    put(g,stamp("donkeyBody",[-62,-168,116,0],g => {
      for (const [x,a] of [[52,-.3],[68,.16]]) { plush(g,oval(x,-138,7,20,a),fur,{lift:1.4,hair:2}); felt(g,oval(x+.6,-137,3.4,14,a),"#e8b9ae",{lift:0,edge:0}); }
      plush(g,blob([[-48,-62],[-30,-82],[0,-84],[24,-86],[44,-112],[66,-108],[58,-72],[46,-44],[20,-34],[-20,-34],[-44,-42]]),fur,{hair:2.6});
      plush(g,oval(-4,-40,26,8),"#cfc6cf",{lift:0,hair:2,glow:.5});
      for (let i=0;i<7;i++) plush(g,oval(26+i*3.4,-88-i*6.4,6,7.4,-.5),"#4a4256",{lift:.7,hair:2.4});
      plush(g,oval(64,-114,20,18),fur,{lift:1.4,hair:2.4});
      plush(g,oval(56,-131,6,6),"#4a4256",{lift:.6,hair:3});
      plush(g,oval(82,-104,17,13.5,.15),"#e9dfd6",{lift:1.2,hair:1.8});
      for (const s of [-1,1]) felt(g,oval(84+s*5,-109,1.9,2.6,.2),"#8a6f74",{lift:0,edge:0,fuzz:0});
      felt(g,oval(58,-104,4.6,3),"#ee9a80",{lift:0,edge:0});
    }));
    legs(g,"Donkey",[[-34,-40],[24,-40]],42,8,fur,"#4a4256",walk);
    eyes(g,[[60,-117],[74,-117]],6,mood);
    if (sing) gape(g,83,-97,6.5,4+4*sing); else { g.strokeStyle = INK; g.lineWidth = 1.7; g.lineCap = "round"; g.beginPath(); g.moveTo(75,-98); g.quadraticCurveTo(83,-92,91,-98); g.stroke(); }
  },
  dog(g,{walk=0,sing=0,mood="open",tail=0}) {
    const fur = "#d99a54", dark = "#8f5730";
    limb(g,-28,-32,-41,-44+tail*3,4.4,["plush",fur],14);
    legs(g,"DogFar",[[-15,-20],[20,-20]],21,5.4,"#bd8040","#f3e2c4",walk && walk+.5);
    put(g,stamp("dogBody",[-42,-74,62,2],g => {
      plush(g,blob([[-32,-28],[-22,-41],[0,-42],[18,-42],[28,-30],[24,-14],[0,-10],[-24,-12]]),fur,{hair:2.4});
      felt(g,oval(-12,-33,11,7,-.2),dark,{lift:0,fuzz:2.2,edge:0});
      plush(g,oval(30,-46,18,16.5),fur,{lift:1.4,hair:2.2});
      plush(g,oval(36,-39,12,9),"#f7ead2",{lift:.8,hair:1.6});
      felt(g,oval(22,-52,7,6.6),dark,{lift:0,fuzz:1.6,edge:0});
      for (const [x,a] of [[14,.3],[46,-.3]]) plush(g,oval(x,-44,6,13.5,a),dark,{lift:1.2,hair:2});
      glaze(g,oval(37,-43,4,3),"#2b1712",{lift:.4,edge:.3});
      felt(g,box(16,-32,24,5,2.5),"#4a93bd",{lift:1,fuzz:0});
      button(g,30,-27,3,"#ffc145");
    }));
    legs(g,"Dog",[[-22,-20],[12,-20]],22,5.8,fur,"#f3e2c4",walk);
    eyes(g,[[25,-50],[37,-51]],4.8,mood);
    if (sing) gape(g,37,-35,4.4,2.6+2.6*sing); else { g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(31,-37); g.quadraticCurveTo(37,-32,43,-37); g.stroke(); }
  },
  cat(g,{walk=0,sing=0,mood="open",tail=0}) {
    const fur = "#eae6ef", dark = "#8b86a2";
    yarn(g,[[-22,-22],[-33,-28],[-32+tail*3,-42],[-26+tail*5,-50]],fur,6.4,{lift:1});
    yarn(g,[[-32+tail*3,-43],[-26+tail*5,-50]],dark,6.4,{lift:0});
    legs(g,"CatFar",[[-12,-15],[14,-15]],16,4.2,"#cfc9da","#ffffff",walk && walk+.5);
    put(g,stamp("catBody",[-34,-60,46,2],g => {
      plush(g,blob([[-25,-20],[-17,-31],[0,-32],[14,-32],[22,-22],[18,-10],[0,-7],[-19,-9]]),fur,{hair:2});
      for (const x of [-15,-6,3]) felt(g,blob([[x-1.6,-31.4],[x+2.4,-31.6],[x+2.6,-22],[x,-18]]),dark,{lift:0,fuzz:1.2,edge:0});
      for (const s of [-1,1]) { felt(g,outline([[22+s*4,-44],[22+s*15,-47],[22+s*12.4,-33]]),fur,{lift:1,fuzz:1.6}); felt(g,outline([[22+s*7,-43],[22+s*13,-44.6],[22+s*11.4,-37]]),"#e8a9a4",{lift:0,edge:0,fuzz:.6}); }
      plush(g,oval(22,-34,15.6,13.4),fur,{lift:1.2,hair:2});
      for (const s of [-1,0,1]) felt(g,box(22+s*4-1,-47,2.2,6.6,1),dark,{lift:0,edge:0,fuzz:.8});
      plush(g,oval(23,-28.6,8,5.4),"#ffffff",{lift:.4,hair:1.2});
      felt(g,blob([[20.6,-32.4],[25.6,-32.4],[23,-29.6]]),"#e07a78",{lift:.3,fuzz:0});
      g.strokeStyle = "rgba(90,80,110,.7)";
      g.lineWidth = .8;
      for (const s of [-1,1]) for (const d of [-1,1]) { g.beginPath(); g.moveTo(23+s*7,-29+d); g.lineTo(23+s*18,-30+d*3.4); g.stroke(); }
    }));
    legs(g,"Cat",[[-17,-15],[9,-15]],16.5,4.5,fur,"#ffffff",walk);
    eyes(g,[[16.6,-36],[28,-36]],4,mood);
    if (sing) gape(g,23,-25.6,3.4,1.8+2.4*sing); else { g.strokeStyle = INK; g.lineWidth = 1.1; g.beginPath(); g.moveTo(19,-27.4); g.quadraticCurveTo(21,-24.6,23,-27.4); g.quadraticCurveTo(25,-24.6,27,-27.4); g.stroke(); }
  },
  rooster(g,{sing=0,mood="open",flap=0,tail=0}) {
    put(g,stamp("roosterTail",[-42,-56,6,-4],g => { for (const [x,y,c] of [[-34,-24,"#2f7f97"],[-36,-34,"#5fae52"],[-31,-43,"#ffc63f"],[-23,-49,"#d8493a"]]) felt(g,blob([[-6,-16],[(x-6)/2-5,(y-16)/2-7],[x,y],[(x-6)/2+4,(y-16)/2+4]]),c,{lift:1.2,fuzz:.8}); }),0,0,{turn:.05*tail});
    for (const s of [-1,1]) yarn(g,[[s*4+1,-9],[s*4+1,-1],[s*4+6,0]],"#ef9a2f",2,{lift:.4});
    put(g,stamp("roosterBody",[-22,-60,34,-2],g => {
      felt(g,blob([[1,-46],[2,-55],[6,-50],[10,-57],[13,-50],[18,-54],[17,-45]]),"#d8362c",{lift:1,fuzz:.8});
      plush(g,blob([[-14,-20],[-6,-28],[2,-34],[3,-44],[10,-49],[18,-44],[18,-34],[16,-20],[8,-8],[-6,-9]]),"#e8793c",{hair:2.2,lift:1.6});
      plush(g,oval(9.6,-40,8.6,8.2),"#f3c14b",{lift:.6,hair:1.8});
      felt(g,outline([[17,-42],[28,-39],[17,-35.6]]),"#ffb52e",{lift:.8,fuzz:0});
      felt(g,oval(17,-32,2.8,4.4),"#d8362c",{lift:.6});
    }));
    put(g,stamp("roosterWing",[-20,-8,6,18],g => felt(g,blob([[2,-4],[4,6],[-6,14],[-16,12],[-12,2]]),"#b9482c",{lift:1.4,stitch:"#ffd98a",seam:2.4})),2,-22,{turn:flap,sy:flap ? 1.35 : 1,sx:flap ? 1.35 : 1});
    eyes(g,[[12,-42]],3.6,mood);
    if (sing) gape(g,23,-37,3,1.2+2*sing);
  }
};
const beast = (g,name,x,y,size,pose={}) => { g.save(); g.translate(x,y); g.scale(size,size); if (pose.turn) g.rotate(pose.turn); ANIMALS[name](g,pose); g.restore(); };
const ORDER = ["donkey","dog","cat","rooster"];
function tower(g,s,clock,pose={}) {
  if (s.donkey) ground(g,X+4,LAND,64,9,.34);
  ORDER.forEach((name,i) => { if (s[name]) beast(g,name,SPOT[name][0]+i*.7*Math.sin(clock*1.9),SPOT[name][1]+.6*Math.sin(clock*2.3+i),1,{tail:Math.sin(clock*3+i),...pose}); });
}

// Szop zbójca w pasiaku.
function raccoon(g,x,y,size,{walk=0,arms=0,mood="open",mouth=0,face=1}={}) {
  g.save();
  g.translate(x,y);
  g.scale(size*face,size);
  for (let i=0;i<4;i++) plush(g,oval(-15-i*4.4,-15-i*4,6.6-i*.7,5.4,.7),i%2 ? "#3c3846" : "#8d8a96",{lift:.8,hair:1.6});
  legs(g,"Coon",[[-6,-12],[6,-12]],13,4.6,"#6f6c79","#3c3846",walk);
  put(g,stamp("coonBody",[-24,-46,24,0],g => { const shape = blob([[-13,-38],[13,-38],[16,-20],[12,-7],[-12,-7],[-16,-20]]); knit(g,shape,"#f7efe0",{lift:1.6}); g.save(); g.clip(shape.path); for (const v of [-35,-26,-17]) knit(g,box(-20,v,40,4.6,1),"#4a5f9c",{lift:0,edge:0}); g.restore(); }));
  put(g,stamp("coonHead",[-28,-76,28,-28],g => {
    for (const s of [-1,1]) { plush(g,oval(s*15,-61,6.6,7),"#8d8a96",{lift:1,hair:1.6}); felt(g,oval(s*15,-60,3.4,3.8),"#3c3846",{lift:0,edge:0}); }
    plush(g,oval(0,-48,20,16.4),"#9a96a4",{hair:2.2,lift:1.6});
    for (const s of [-1,1]) felt(g,blob([[s*2,-50],[s*8,-56],[s*18,-49],[s*14,-42],[s*5,-44]]),"#34303f",{lift:0,edge:0,fuzz:1.4});
    plush(g,oval(0,-41,9,7),"#f3eee6",{lift:.6,hair:1.4});
    glaze(g,oval(0,-44,3.2,2.4),"#2b1712",{lift:.4,edge:.3});
    felt(g,blob([[-19,-56],[-14,-66],[0,-70],[14,-66],[19,-56],[0,-61]]),"#c9443c",{lift:1.2,fuzz:.6});
    for (const [u,v] of [[-10,-62],[0,-65.6],[10,-62]]) { g.fillStyle = "#fff3dc"; g.fill(oval(u,v,1.7).path); }
  }));
  for (const s of [-1,1]) { const u = s*22+s*4*Math.abs(arms), v = lerp(-22,-54+4*Math.sin(walk*TAU+s),Math.abs(arms)); limb(g,s*12,-32,u,v,4,["plush","#8d8a96"],14); plush(g,oval(u,v,4.6),"#3c3846",{lift:.8,hair:1.4}); }
  eyes(g,[[-8,-49],[8,-49]],4.4,mood);
  if (mouth) gape(g,0,-36.6,3.4,2+2*mouth);
  g.restore();
}
// Okno chaty: ciepłe światło i to, co zbójcy akurat robią.
function hut(g,mode,clock,t=0) {
  g.save();
  g.beginPath();
  g.rect(322,92,58,62);
  g.clip();
  g.fillStyle = "#ffd98a";
  g.fillRect(320,90,62,66);
  glow(g,351,120,44,"#fff6d0",.9);
  if (mode!=="empty") {
    const hop = mode==="fright" ? 4*Math.abs(Math.sin(t*44)) : 0, chew = mode==="eat" ? Math.abs(Math.sin(clock*7)) : 0;
    raccoon(g,335,182-hop,.98,{mood:mode==="fright" ? "wide" : "open",mouth:mode==="fright" ? 1 : chew*.6,arms:mode==="fright" ? 1 : mode==="wave" ? .5+.5*Math.sin(t*30) : 0});
    raccoon(g,369,186-hop*.7,.92,{mood:mode==="fright" ? "wide" : mode==="wave" ? "happy" : "open",mouth:mode==="fright" ? 1 : (1-chew)*.6,arms:mode==="fright" ? 1 : 0,face:-1});
  }
  g.restore();
}
const note = (g,x,y,c,turn,size=1) => put(g,stamp("note"+c,[-12,-26,16,10],g => { wood(g,box(4,-22,2.6,24,1),c,{lift:1}); felt(g,oval(0,2,6.4,4.8,-.3),c,{lift:1.4,fuzz:.6}); felt(g,blob([[5,-22],[14,-15],[13,-8],[9,-13],[5,-15]]),c,{lift:.8,fuzz:.5}); }),x,y,{turn,sx:size});

/* ---------- czynności ---------- */
// Rozbieg, przysiad i skok na grzbiet. Gdy grzbietu brakuje, zwierzę zawisa na chwilę i ląduje na łapach.
function climb({g,s,t,ok,clock},name) {
  const [sx,sy] = SPOT[name], from = [X-104,LAND], run = span(t,0,.3), dip = bump(t,.28,.4), up = clamp((t-.38)/.22), fly = name==="rooster";
  tower(g,s,clock,ok && t>.64 ? {mood:"happy"} : {});
  const pose = {walk:up<1 && !fly ? t*7 : 0,flap:fly && (up>0 || run<1) ? .5+.7*Math.sin(t*90) : 0,mood:"open",tail:Math.sin(clock*9)};
  let x = lerp(-60,from[0],run), y = from[1]-(fly ? 8*Math.abs(Math.sin(run*9)) : 3*Math.abs(Math.sin(run*14)));
  if (up>0) { x = lerp(from[0],sx,ease(up)); y = lerp(from[1],sy,ease(up))-26*Math.sin(Math.PI*up); }
  if (ok && up===1) { y += 5*bump(t,.6,.72); pose.mood = "happy"; pose.walk = 0; }
  if (!ok && up===1) {
    // Chwila w powietrzu, spojrzenie na nas i miękko na dół.
    const hang = t<.74, down = clamp((t-.74)/.16), land = fly ? span(t,.74,.98) : down*down;
    pose.mood = "wide";
    pose.walk = hang ? t*16 : 0;
    x = lerp(sx,X-86,ease(clamp((t-.7)/.2)));
    y = lerp(sy+1.5*Math.sin(t*70),LAND,land)-(down===1 ? 5*bump(t,.9,.98) : 0);
  }
  if (up<=0 || !ok && t>.86) ground(g,x,LAND,name==="dog" ? 34 : 24,6,.3);
  g.save();
  g.translate(0,3*dip);
  beast(g,name,x,y,1,pose);
  g.restore();
}
const ACTS = {
  donkey({g,s,t,clock}) {
    const k = span(t,0,.66), x = lerp(-70,X,k);
    ground(g,x+4,LAND,64,9,.34);
    beast(g,"donkey",x,LAND-(k<1 ? 2*Math.abs(Math.sin(k*22)) : 0),1,{walk:k<1 ? k*3.4 : 0,tail:Math.sin(clock*4),mood:t>.72 ? "happy" : "open"});
  },
  dog(f) { climb(f,"dog"); },
  cat(f) { climb(f,"cat"); },
  rooster(f) { climb(f,"rooster"); },
  // Wszyscy naraz: nuty lecą do okna.
  sing({g,s,t,ok,clock}) {
    const on = t>.12 && t<.84, open = on ? .4+.6*Math.abs(Math.sin(t*26)) : 0;
    tower(g,s,clock,{sing:open,mood:on ? "shut" : ok ? "happy" : "open"});
    const singers = ORDER.filter(name => s[name]), mouths = {donkey:[X+88,LAND-96],dog:[X+40,LAND-114],cat:[X+30,LAND-146],rooster:[X+44,LAND-190]};
    singers.forEach((name,i) => { for (let k=0;k<3;k++) { const u = clamp((t-.14-k*.17-i*.04)/.34); if (u>0 && u<1) note(g,lerp(mouths[name][0],352,u),lerp(mouths[name][1],ok ? 116 : 100,u)-26*Math.sin(Math.PI*u),["#e0574a","#4a93bd","#ffc145","#7fae5c"][(i+k)%4],.4*Math.sin(u*9),(ok ? .95 : .6)*Math.sin(Math.PI*(.12+.8*u))); } });
  },
  // Wystraszone szopy uciekają do lasu. Gdy nikt nie hałasował, jeden wyszedł tylko ziewnąć.
  run({g,s,t,ok,clock}) {
    if (!ok) {
      const k = span(t,.06,.3)*(1-span(t,.8,.98)), yawn = t>.36 && t<.72;
      ground(g,404-34*k,LAND+4,24,6,.3*k);
      if (k>.02) raccoon(g,lerp(436,372,k),LAND+4,1.35*(.8+.2*k),{walk:k>0 && k<1 ? t*8 : 0,arms:yawn ? 1 : 0,mood:yawn ? "shut" : "open",mouth:yawn ? 1 : 0});
    }
    tower(g,s,clock,ok && t>.2 ? {mood:"happy"} : {});
  }
};
// Szopy biegną daleko, między drzewami, więc w dalszej warstwie.
function escape(g,t) {
  for (let i=0;i<3;i++) {
    const k = clamp((t-.08-i*.09)/.72), x = lerp(330,-60,k), y = 236-9*Math.abs(Math.sin(k*30+i));
    if (k>0 && k<1) { ground(g,x,238,16,4,.3); raccoon(g,x,y,.86,{walk:t*9+i*.3,arms:1,mood:"wide",mouth:1,face:-1}); }
  }
}
function supper(g,left=1) {
  put(g,stamp("supper",[60,176,360,262],g => {
    // Chleb, ser i jabłka
    felt(g,blob([[92,238],[92,218],[110,208],[142,208],[158,220],[156,238]]),sphere(116,216,44,"#ffd9a0","#cf8a44","#8f5526")(g),{lift:2.4,fuzz:0});
    for (const x of [108,124,140]) yarn(g,[[x-5,211],[x+3,221]],"#fbe3b8",2.6,{lift:0});
    felt(g,outline([[186,240],[186,214],[238,222],[238,240]]),"#ffd050",{lift:2.4,fuzz:0});
    for (const [u,v,r] of [[198,228,4.4],[214,233,3.4],[224,228,2.8]]) felt(g,oval(u,v,r),"#e0a52c",{lift:0,fuzz:0,edge:.4});
    for (const [u,v,c] of [[272,234,"#d8443a"],[292,236,"#8fbf4a"],[282,222,"#d8443a"]]) { glaze(g,oval(u,v,10.4,9.6),sphere(u,v,11,"#ffd0b0",c,dim(c,.4))(g),{lift:1.6}); yarn(g,[[u,v-9],[u+2,v-14]],"#6b4030",1.6,{lift:.3}); }
  }),0,0,{alpha:left});
  // Świeca
  glow(g,336,196,58,"#ffd98a",.6);
  put(g,stamp("candle",[322,176,350,244],g => { glaze(g,box(330,204,12,34,3),"#fdf3dc",{lift:1.6}); glaze(g,oval(336,238,13,4),"#c9943c",{lift:1.4}); }));
  put(g,stamp("flame",[-8,-18,8,4],g => { felt(g,blob([[0,-15],[5,-5],[0,2],[-5,-5]]),"#ffb52e",{lift:0,fuzz:0}); felt(g,blob([[0,-9],[2.6,-3],[0,1],[-2.6,-3]]),"#fff3b0",{lift:0,fuzz:0,edge:0}); }),336,202,{sx:1+.06*Math.sin(left*20)});
}
function feast({g,s,t=0,ok,clock}) {
  const chew = Math.abs(Math.sin(clock*8)), glad = t>.3 ? "happy" : "open";
  if (ok) {
    const come = span(t,0,.24), y = 60*(1-come);
    beast(g,"rooster",312,230+y,1.45,{sing:.4*(1-chew),mood:glad});
    beast(g,"cat",222,230+y,1.6,{sing:.5*chew,mood:glad});
    beast(g,"dog",132,232+y,1.5,{sing:.5*(1-chew),mood:glad,tail:Math.sin(clock*9)});
    beast(g,"donkey",20,252+y,1.05,{sing:.5*chew,mood:glad});
  } else for (const [x,i] of [[96,0],[196,1],[296,2]]) raccoon(g,x,254,1.8,{mouth:i%2 ? chew : 1-chew,arms:i===1 && t>.4 && t<.85 ? .55+.4*Math.sin(t*40) : 0,mood:i===1 && t>.4 ? "happy" : "open"});
  put(g,stamp("denTable",[-60,200,460,345],g => tabletop(g,218,"#b57a48")));
  supper(g);
}

STORIES.band = {
  cam:[200,150,1],
  start:{},
  acts:{
    donkey:{ms:2200,cam:[190,176,1.15],key:.8,does:{donkey:1},sound:[[.04,"hooves",1300],[.72,"heehaw"]]},
    dog:{ms:2300,cam:[196,160,1.15],key:.55,needs:{donkey:1},does:{dog:1},sound:[[.38,"whoosh"],[.62,"woof"]],oops:[[.38,"whoosh"],[.9,"thump"],[.93,"woof"]]},
    cat:{ms:2300,cam:[200,150,1.12],key:.55,needs:{dog:1},does:{cat:1},sound:[[.38,"whoosh"],[.64,"meow"]],oops:[[.38,"whoosh"],[.62,"meow"],[.9,"plop"]]},
    rooster:{ms:2300,cam:[204,140,1.1],key:.55,needs:{cat:1},does:{rooster:1},sound:[[.04,"flutter",1300],[.68,"crow"]],oops:[[.04,"flutter",2100]]},
    sing:{ms:2900,cam:[222,142,1.08],key:.5,needs:{rooster:1},does:{sung:1},sound:[[.12,"heehaw"],[.26,"woof"],[.36,"meow"],[.46,"crow"],[.62,"heehaw"],[.66,"woof"],[.7,"crow"]],oops:[[.26,"cricket",700],[.6,"cricket",700]]},
    run:{ms:2700,cam:[178,166,1.15],wide:[272,170,1.2],key:.6,needs:{sung:1},does:{gone:1},sound:[[.06,"creak"],[.12,"patter",1700]],oops:[[.06,"creak"],[.42,"yawn"],[.8,"boing"]]},
    feast:{ms:2800,cam:[196,166,1.15],key:.6,needs:{gone:1},does:{fed:1},sound:[[.24,"munch",1900]],oops:[[.1,"munch",1300],[.62,"boing"]]}
  },
  things:{
    donkey:g => beast(g,"donkey",-14,42,.62),
    dog:g => beast(g,"dog",-6,28,1),
    cat:g => beast(g,"cat",-6,24,1.2),
    rooster:g => beast(g,"rooster",0,28,1.2),
    sung:g => { note(g,-16,10,"#e0574a",-.2,1.5); note(g,16,2,"#4a93bd",.2,1.5); },
    gone:g => raccoon(g,0,36,1)
  },
  scene(f) {
    const {g,layer,s,act,t,ok,clock} = f;
    if (act==="feast" || !act && s.fed) {
      layer(.8,() => put(g,den()));
      layer(1,() => feast(act ? f : {...f,ok:true,t:1}));
      return ["#ffcf80",.7];
    }
    layer(0,() => { put(g,woods()); cloud(g,170+9*Math.sin(clock*.1),44,.6,.5); });
    if (act==="run" && ok) layer(.7,() => escape(g,t));
    layer(1,() => {
      const mode = s.gone || act==="run" && ok ? "empty" : act==="sing" ? ok && t>.42 ? "fright" : !ok && t>.5 ? "wave" : "eat" : s.sung ? "fright" : "eat";
      hut(g,mode,clock,t);
      put(g,yard());
      glow(g,351,150,70,"#ffd070",.34);
      if (act) ACTS[act](f); else tower(g,s,clock);
    });
    return ["#ffd9a0",.55];
  }
};
}
