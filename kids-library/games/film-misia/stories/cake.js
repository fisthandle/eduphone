"use strict";
// Ciasto z owocami.
{
const X = 246, TABLE = 214, BASE = 234, SIZE = .8, HOME = 132, FLOOR = 246, WEAR = {apron:1};
const DOUGH = "#f8d878", CRUST = "#d99a4c";

const kitchen = () => backdrop("kitchen",g => {
  room(g,"#8fc3bb","#a7d2c9",undefined,236);
  // Kafelki nad stołem, co któryś z kwiatkiem
  for (let row=0;row<3;row++) for (let i=0;i<21;i++) {
    const x = -62+i*26, y = 138+row*26, flower = (i*3+row*5)%7===0;
    glaze(g,box(x+.7,y+.7,24.6,24.6,2.5),mix("#fdf4e0","#f0dfc0",(i*7+row*3)%5/6),{lift:.4,edge:.5});
    if (flower) for (let k=0;k<5;k++) { const a = TAU*k/5; g.fillStyle = "#e0765c"; g.fill(oval(x+13+4.6*Math.cos(a),y+13+4.6*Math.sin(a),2.7).path); }
    if (flower) { g.fillStyle = "#ffc845"; g.fill(oval(x+13,y+13,2.6).path); }
  }
  // Półka ze słojami
  wood(g,box(8,92,214,8,3),"#a66f42",{lift:2.6});
  for (const x of [34,196]) wood(g,outline([[x-4,99],[x+4,99],[x+1,114],[x-1,114]]),"#8c5a34",{lift:1});
  for (const [x,h,c,lid] of [[34,34,"#c9443c","#f6e2b8"],[66,28,"#e8a93a","#d8583f"],[186,36,"#7fae5c","#f6e2b8"]]) {
    glaze(g,box(x-12,92-h,24,h,6),c,{lift:1.8,edge:1.2});
    g.fillStyle = "rgba(255,255,255,.4)";
    g.fill(box(x-8.5,92-h+6,3.4,h-13,1.6).path);
    felt(g,box(x-13,89-h,26,7,3),lid,{lift:1.2});
    felt(g,box(x-7,92-h*.62,14,11,2),"#fdf3dc",{lift:.4,fuzz:0});
  }
  // Rondelek i chochla na drążku
  wood(g,box(236,42,62,5,2.5),"#a66f42",{lift:2});
  yarn(g,[[252,45],[252,56]],"#7a4a2c",2);
  yarn(g,[[282,45],[282,54]],"#7a4a2c",2);
  wood(g,box(249,55,6,26,3),"#7a4a2c",{lift:1.2});
  glaze(g,oval(252,95,17),sphere(252,95,18,"#ffcf9a","#d57f45","#8a4322")(g),{lift:2.2});
  wood(g,box(280,53,4,36,2),"#b5bcc4",{lift:1});
  glaze(g,oval(282,93,8.6,7.6),sphere(282,93,9,"#ffffff","#c3ccd4","#7d8894")(g),{lift:1.6});
  // Piec: komin, płyta, gałki
  glaze(g,box(384,-60,34,166,4),"#e2d3b2",{lift:2});
  glaze(g,box(308,104,112,160,9),"#f6ead0",{lift:3,edge:1.6});
  glaze(g,box(302,98,124,11,4),"#5a4a4a",{lift:2});
  for (const x of [330,352,374,396]) { glaze(g,oval(x,120,5.4),"#d8583f",{lift:1.2}); g.fillStyle = "#fff3d8"; g.fill(box(x-1,115.6,2,5,1).path); }
});
const table = () => stamp("cakeTable",[-60,200,460,345],g => tabletop(g,TABLE,"#c98d58"));

// Piec: wnętrze, żar, forma i drzwiczki, które otwierają się w dół.
function oven(g,open=0,hot=0,inside) {
  put(g,stamp("cavity",[316,126,414,222],g => {
    glaze(g,box(322,132,86,84,5),"#54302a",{lift:0});
    g.strokeStyle = "rgba(255,220,180,.35)";
    g.lineWidth = 1.6;
    for (const y of [150,206]) { g.beginPath(); g.moveTo(324,y); g.lineTo(406,y); g.stroke(); }
  }));
  if (hot) glow(g,365,196,66,"#ffa23f",.85*hot);
  inside?.(g);
  g.save();
  g.translate(0,216);
  g.scale(1,lerp(1,-.36,open));
  put(g,stamp("door",[314,-92,416,6],g => {
    glaze(g,box(319,-87,92,88,8),"#fbf0d8",{lift:2,edge:1.6});
    wood(g,box(336,-81,58,7,3.5),"#d8583f",{lift:1.4});
    glaze(g,box(330,-68,70,58,7),"#cdb78e",{lift:0});
    g.clearRect(334,-64,62,50);
    g.fillStyle = "rgba(255,255,255,.13)";
    g.fillRect(334,-64,62,50);
    g.fill(outline([[340,-64],[354,-64],[340,-20],[334,-26],[334,-46]]).path);
  }));
  g.restore();
}

/* ---------- naczynia i to, co w nich ---------- */
// Łuk przedniej krawędzi: od lewej do prawej, wybrzuszony ku nam.
const lip = (rx,ry,y) => Array.from({length:19},(_,i) => [-rx*Math.cos(Math.PI*i/18),y+ry*Math.sin(Math.PI*i/18)]);
const yolk = (g,x,y,size=1,sy=1) => put(g,stamp("yolk",[-16,-12,16,12],g => {
  g.fillStyle = "rgba(255,255,255,.75)";
  g.fill(blob([[-14,0],[-7,-7],[4,-8],[14,-2],[11,7],[-2,9],[-11,7]]).path);
  glaze(g,oval(0,-1,7.4,6.4),sphere(0,-1,7.6,"#fff0a0","#ffb629","#e07d12")(g),{lift:.6,edge:.4});
}),x,y,{sx:size,sy:size*sy});
function bowl(g,s,{x=X,y=BASE,turn=0,stir=0,mixed=s.mixed ? 1 : 0,flour=s.flour ? 1 : 0,eggs=s.eggs ? 1 : 0,left=1,also}={}) {
  g.save();
  g.translate(x,y);
  g.rotate(turn);
  put(g,stamp("bowlBack",[-54,-64,54,6],g => glaze(g,oval(0,-46,48,13),"#17616b",{lift:0})));
  if (eggs>0 && !flour && mixed<1) { put(g,stamp("white",[-40,-12,40,12],g => { g.fillStyle = "rgba(255,248,225,.85)"; g.fill(oval(0,0,33,8).path); }),0,-37); yolk(g,-7+3*Math.cos(stir),-39+2*Math.sin(stir),1.3); }
  if (mixed>0) put(g,stamp("dough",[-46,-14,46,16],g => {
    glaze(g,oval(0,0,42.5,10.6),DOUGH,{lift:0,edge:.6});
    g.lineWidth = 2;
    for (const [k,a] of [[.76,.2],[.48,1.6],[.2,3]]) { g.strokeStyle = "rgba(190,120,30,.4)"; g.beginPath(); g.ellipse(0,0,42*k,10*k,0,a,a+4.2); g.stroke(); g.strokeStyle = "rgba(255,255,240,.7)"; g.beginPath(); g.ellipse(0,1.4,42*k,10*k,0,a+.4,a+3.4); g.stroke(); }
  }),0,-39+5*(1-left),{sx:lerp(.7,1,mixed)*lerp(.5,1,left),alpha:clamp(mixed*5)*clamp(left*3),turn:.03*Math.sin(stir)});
  if (flour>0 && mixed<1) put(g,stamp("flourHeap",[-46,-32,46,14],g => cotton(g,blob([[-40,2],[-26,-10],[-8,-20],[8,-19],[26,-10],[40,2],[20,9],[-20,9]]),{light:"#ffffff",color:"#fbf4e6",dark:"#dccbb0",lift:1,hair:1.6})),0,-40,{sx:(.5+.5*flour)*(1-.75*mixed),sy:flour*(1-.9*mixed),alpha:clamp(3-3*mixed)});
  if (eggs>0 && flour && mixed<1) yolk(g,-4+16*mixed*Math.cos(stir),-55*eggs+13*mixed,1.35*(1-mixed*.7));
  also?.(g);
  put(g,stamp("bowlFront",[-56,-54,56,10],g => {
    const shape = outline([...lip(48,13,-46),[45,-30],[37,-11],[25,0],[-25,0],[-37,-11],[-45,-30]]);
    glaze(g,shape,sphere(-4,-26,58,"#8fe0d6","#2f9fa3","#12555f")(g),{lift:2.4});
    g.save();
    g.clip(shape.path);
    for (const [u,v] of [[-34,-27],[-17,-21],[2,-19],[21,-22],[36,-29],[-26,-9],[-8,-5],[11,-5],[28,-11]]) felt(g,oval(u,v,4.2,3.8),"#fdf3dc",{lift:.4,fuzz:0,edge:.4});
    g.restore();
    g.lineWidth = 3;
    g.strokeStyle = "#c4f0e8";
    g.stroke(outline(lip(48,13,-46.6),false).path);
  }));
  g.restore();
}
// Forma: blacha z ciastem w środku. `rise` to wyrośnięte, rumiane ciasto.
function tin(g,x,y,{dough=0,rise=0,also}={}) {
  g.save();
  g.translate(x,y);
  put(g,stamp("tinBack",[-46,-42,46,4],g => glaze(g,oval(0,-26,42,10.5),"#6c7680",{lift:0})));
  if (dough) put(g,stamp("tinDough",[-42,-14,42,14],g => { glaze(g,oval(0,0,38.5,9),DOUGH,{lift:0}); g.fillStyle = "rgba(255,255,240,.6)"; g.fill(oval(-12,-2.4,13,1.8,-.06).path); }),0,lerp(-17,-23,dough),{sx:.6+.4*dough,alpha:1-rise});
  if (rise) put(g,stamp("dome",[-46,-34,46,14],g => {
    felt(g,blob([[-39,2],[-34,-12],[-18,-22],[0,-25],[18,-22],[34,-12],[39,2],[20,9],[-20,9]]),sphere(-4,-14,48,"#ffe0a0","#e2a24e","#a55f28")(g),{lift:0,fuzz:0});
    for (const [u,v] of [[-16,-9],[6,-15],[21,-6],[-3,-4]]) { g.fillStyle = "rgba(130,66,22,.28)"; g.fill(oval(u,v,3.4,1.8).path); }
  }),0,-25,{sy:rise,alpha:clamp(rise*3)});
  also?.(g);
  put(g,stamp("tinFront",[-48,-32,48,8],g => {
    const shape = outline([...lip(42,10.5,-26),[39,-6],[33,0],[-33,0],[-39,-6]]), shine = g.createLinearGradient(-42,0,42,0);
    [["#8c98a3",0],["#eef3f7",.24],["#aeb9c3",.5],["#d5dde4",.72],["#76828d",1]].forEach(([c,at]) => shine.addColorStop(at,c));
    glaze(g,shape,shine,{lift:2});
    g.lineWidth = 2.6;
    g.strokeStyle = "#f4f8fb";
    g.stroke(outline(lip(42,10.5,-26.4),false).path);
  }));
  g.restore();
}
const strawberry = (g,x,y,turn=0,size=1) => put(g,stamp("strawberry",[-13,-16,13,15],g => {
  felt(g,blob([[0,12],[-7,4],[-9,-4],[-4,-8],[0,-7],[4,-8],[9,-4],[7,4]]),"#e03f3d",{lift:1.2,fuzz:0});
  g.fillStyle = "#ffdf8a";
  for (const [u,v] of [[-4,-3],[1,-2],[5,-3],[-3,2],[2,3],[0,7]]) g.fill(oval(u,v,.8,1.2).path);
  felt(g,blob([[0,-13],[2,-9],[8,-9],[4,-6],[0,-4],[-4,-6],[-8,-9],[-2,-9]]),"#5fa552",{lift:.6,fuzz:0});
}),x,y,{turn,sx:size});
const plate = (g,x,y,size=1) => put(g,stamp("plate",[-62,-14,62,14],g => { glaze(g,oval(0,0,56,10.5),"#fdf6e6",{lift:2}); glaze(g,oval(0,-1,41,7),"#e9dcc2",{lift:0,edge:.5}); g.lineWidth = 1.4; g.strokeStyle = "#e0765c"; g.stroke(oval(0,0,51,9).path); }),x,y,{sx:size});
const SPOTS = [[-25,-46],[25,-46],[-13,-40],[13,-40],[0,-50],[0,-36]];
// Ciasto na talerzu; `cream` to część posmarowana od lewej, `berries` liczba truskawek.
function cake(g,x,y,cream=0,berries=0) {
  plate(g,x,y);
  put(g,stamp("cakeBody",[-46,-48,46,8],g => {
    felt(g,outline([...lip(40,10,-4),[40,-32],[-40,-32]]),CRUST,{lift:2});
    for (let i=0;i<22;i++) { const u = -37+((i*29)%75), v = -27+((i*17)%27); g.fillStyle = i%2 ? "rgba(255,226,160,.5)" : "rgba(120,60,20,.28)"; g.fill(oval(u,v,1.8,1.1).path); }
    felt(g,oval(0,-32,40,10),"#efbd6c",{lift:0});
  }),x,y);
  if (cream>0) {
    g.save();
    g.beginPath();
    g.rect(x-48,y-70,96*cream,80);
    g.clip();
    put(g,stamp("icing",[-48,-52,48,2],g => cotton(g,blob([[-41,-33],[-24,-42],[0,-44],[24,-42],[41,-33],[40,-22],[34,-17],[27,-22],[18,-12],[9,-19],[-1,-10],[-11,-18],[-20,-12],[-28,-21],[-35,-15],[-41,-22]]),{light:"#ffffff",color:"#fff6ec",dark:"#e6cfc0",lift:1.4,hair:.7})),x,y);
    g.restore();
  }
  SPOTS.slice(0,berries).forEach(([u,v],i) => strawberry(g,x+u,y+v,(i%3-1)*.2,.82));
}
const slice = (g,x,y,cream,size=1) => put(g,stamp("slice"+cream,[-26,-34,26,8],g => {
  felt(g,blob([[-20,0],[-20,-20],[18,-20],[20,0]]),"#f3c877",{lift:1.6});
  felt(g,box(-21,-10,42,4,1),"#d8583f",{lift:0,fuzz:0});
  if (!cream) return felt(g,box(-21,-23,42,6,2.5),CRUST,{lift:.6});
  cotton(g,blob([[-22,-18],[-18,-26],[0,-28],[18,-26],[22,-18],[13,-14],[6,-18],[-2,-13],[-10,-18],[-17,-14]]),{light:"#ffffff",color:"#fff6ec",dark:"#e6cfc0",lift:.8,hair:.6});
  strawberry(g,0,-27,.1,.62);
}),x,y,{sx:size});
const egg = (g,x,y,turn=0) => put(g,stamp("egg",[-14,-17,14,17],g => glaze(g,blob([[0,-14],[7,-7],[9.5,3],[6,11],[0,13],[-6,11],[-9.5,3],[-7,-7]]),sphere(0,0,14,"#fffaf0","#f7dcc0","#c99a78")(g),{lift:1.6,edge:.5})),x,y,{turn,sx:1.55});
const half = (g,x,y,turn,side) => put(g,stamp("half"+side,[-14,-17,14,17],g => {
  g.beginPath();
  g.rect(-20,side<0 ? -20 : 0,40,20);
  g.clip();
  const jag = [-12,-7,-2,3,8,13].map((u,i) => [u,i%2 ? 3 : -3]);
  glaze(g,side<0 ? outline([[-9.5,-1],[-7,-7],[0,-14],[7,-7],[9.5,-1],...jag.slice(1,5).reverse()]) : outline([[9.5,1],[6,11],[0,13],[-6,11],[-9.5,1],...jag.slice(1,5)]),"#f9e2c8",{lift:1.2});
}),x,y,{turn,sx:1.55});
const bag = (g,x,y,turn) => put(g,stamp("flourBag",[-26,-36,26,32],g => {
  felt(g,blob([[-18,-24],[0,-26],[18,-24],[21,0],[19,24],[0,27],[-19,24],[-21,0]]),"#ead2a4",{lift:2,fuzz:0,edge:1.2});
  felt(g,box(-18,-31,36,10,2),"#d8b97f",{lift:.8,fuzz:0});
  cotton(g,oval(0,-29,14,4),{lift:0,hair:1,color:"#fffaf0",dark:"#e2d2b6"});
  yarn(g,[[0,18],[0,-8]],"#c9862c",2,{lift:.4});
  for (const [v,s] of [[-10,0],[-4,-1],[-4,1],[3,-1],[3,1],[10,-1],[10,1]]) felt(g,oval(s*4.6,v,2.6,4.8,s*.55),"#e0a13a",{lift:.5,fuzz:0,edge:.4});
}),x,y,{turn});
function spoon(g,x1,y1,x2,y2) {
  put(g,stamp("spoon",[-4,-10,74,10],g => { wood(g,pill(0,0,56,0,3,2.6),"#b57a48",{lift:1.4}); wood(g,oval(62,0,10,7),"#b57a48",{lift:1.4}); }),x1,y1,{turn:Math.atan2(y2-y1,x2-x1),sx:Math.hypot(x2-x1,y2-y1)/66,sy:1});
}
const dust = () => stamp("dust",[-40,-26,40,26],g => { for (const [u,v,r] of [[-16,2,18],[10,-4,22],[24,6,14]]) glow(g,u,v,r,"#ffffff",.75); });
// Mąka sypie się miękkim słupem, ciasto leje się grubą wstęgą.
function stream(g,x0,y0,x1,y1,w,color,clock) {
  g.save();
  g.lineCap = "round";
  g.strokeStyle = color;
  for (const [k,a] of [[1,1],[.45,.55]]) {
    g.globalAlpha = a;
    g.lineWidth = w*k;
    if (k<1) g.strokeStyle = "#ffffff";
    g.beginPath();
    g.moveTo(x0,y0);
    g.quadraticCurveTo(x1+1.4*Math.sin(clock*24),lerp(y0,y1,.25),x1,y1);
    g.stroke();
  }
  g.restore();
}

const toBear = (g,pose,x) => stand(g,x,FLOOR,SIZE,{...pose,noLegs:true},WEAR);
const over = (g,pose,x) => pawsOn(g,x,FLOOR,SIZE,pose,WEAR);
const hands = (pose,x) => grip(x,FLOOR,SIZE,pose);
// To, co stoi na stole między czynnościami.
function spread(g,s) {
  if (s.eaten) plate(g,X,BASE);
  else if (s.baked) cake(g,X,BASE,s.cream ? 1 : 0,s.cream ? 6 : 0);
  else if (s.tin) tin(g,X,BASE,{dough:1});
  else bowl(g,s);
}

// Każda czynność oddaje pozę Misia, miejsce, rzeczy na stole i to, co Miś trzyma.
const ACTS = {
  flour({s,t,clock}) {
    const k = span(t,.06,.3), tip = span(t,.26,.4)*(1-span(t,.76,.86)), run = clamp((t-.38)/.36), off = span(t,.82,.94), bx = 132, x = lerp(150,X-31,k), y = lerp(190,130,k);
    const pose = {...idle(clock),turn:.45,look:[.9,.5],lean:.08*k*(1-off),...mood(true,t>.8)}, at = hands(pose,bx);
    pose.right = blend(at(x-15,y+6),REST.right,off);
    return {pose,x:bx,things(g) {
      bowl(g,s,{flour:.2+.8*run});
      if (tip>.7) { stream(g,x+24,y+10,X-2,BASE-48,9,"#fffaf0",clock); put(g,dust(),X,BASE-62,{sx:.8+.2*Math.sin(clock*9)}); }
    },held(g) { if (off<.8) bag(g,lerp(x,136,off),lerp(y,206,off),tip*1.95); }};
  },
  // Puk o brzeg miski, skorupka pęka i żółtko wpada do środka.
  eggs({s,t,clock}) {
    const k = span(t,.04,.22), knock = t>.24 && t<.42 ? Math.abs(Math.sin((t-.24)/.09*Math.PI)) : 0, open = span(t,.42,.54), fall = clamp((t-.5)/.14), off = span(t,.72,.88), bx = 152;
    const x = lerp(170,X-14,k)-6*open, y = lerp(196,BASE-66,k)-28*open-9*knock, pose = {...idle(clock),turn:.45,look:[.9,.6],lean:.1*k*(1-off),...mood(true,t>.68)}, at = hands(pose,bx);
    pose.right = blend(at(x-13,y),REST.right,off);
    return {pose,x:bx,things(g) {
      bowl(g,s,{eggs:fall>=1 ? 1 : 0});
      if (open>.3 && fall<1) yolk(g,X-2,lerp(BASE-82,s.flour ? BASE-55 : BASE-39,fall*fall),1.35,1+.5*fall*(1-fall));
    },held:true,after(g) {
      if (off>.7) return;
      if (open<.05) return egg(g,x+4,y,.5);
      half(g,x,y-3*open,-.6*open,-1);
      half(g,x+10+20*open,y+1-4*open,.7*open,1);
    }};
  },
  // Mąka bez jajek kurzy się na nos. Samo żółtko skacze na głowę.
  mix({s,t,ok,clock}) {
    const spin = clamp((t-.12)/(ok ? .7 : .42)), a = spin*TAU*(ok ? 5 : 3), late = t>(ok ? .84 : .54), bx = 158, still = span(t,.84,.94);
    const cx = X-6+15*Math.cos(a), cy = BASE-43+4*Math.sin(a), px = X-34+8*Math.cos(a), py = BASE-92+3*Math.sin(a);
    const pose = {...idle(clock),turn:.45,look:[.9,late && !ok ? 0 : .7],lean:.08+.02*Math.cos(a),...mood(ok,late)}, at = hands(pose,bx);
    pose.right = at(px,py);
    const puff = !ok && s.flour, jump = !ok && s.eggs, up = clamp((t-.5)/.26);
    return {pose,x:bx,things(g) {
      bowl(g,jump && up>0 ? {...s,eggs:0} : s,{stir:a,mixed:ok ? span(t,.12,.72) : 0,also:g => spoon(g,px-X,py-BASE,cx-X,cy-BASE)});
      if (puff && t>.3) for (let i=0;i<5;i++) { const u = clamp((t-.3-i*.05)/.5); if (u) put(g,dust(),X-60*u*(i%2 ? .5 : 1),BASE-58-52*u-i*4,{sx:.6+u,alpha:1.4*(1-u)}); }
    },held:true,after(g) {
      if (puff) floury(g,pose,bx,span(t,.46,.62));
      if (jump && up>0) yolk(g,lerp(X-6,bx+4,up),up<1 ? lerp(BASE-46,FLOOR-SOLE*SIZE-44,up)-70*Math.sin(Math.PI*up)*(1-up*.4) : FLOOR-SOLE*SIZE-44+1.4*Math.sin(clock*9),1.7,.9);
    }};
  },
  // Z miski do formy. Czego nie zamieszano, to się nie leje.
  tin({s,t,ok,clock}) {
    const k = span(t,.04,.28), tip = span(t,.28,.44)*(1-span(t,.76,.88)), run = clamp((t-.42)/.34), off = span(t,.86,.97), bx = 128, T = X+34, pat = !ok && t>.56 && t<.76 ? 3*Math.abs(Math.sin(t*60)) : 0;
    const x = lerp(X-10,X-52,k), y = lerp(BASE,BASE-52,k)-pat, pose = {...idle(clock),turn:.4,look:[.9,.5],...mood(ok,t>(ok ? .8 : .58))}, at = hands(pose,bx), c = Math.cos(tip), n = Math.sin(tip);
    const spot = (u,v) => at(x+u*c-v*n,y+u*n+v*c);
    pose.right = blend(REST.right,spot(-6,-8),k*(1-off));
    const from = [x+48*c+46*n,y+48*n-46*c];
    return {pose,x:bx,things(g) {
      const loose = !ok && tip>.8;
      tin(g,T,BASE,{dough:ok ? run : 0,also:!ok && s.eggs && !s.flour && t>.5 ? g => yolk(g,4,-22,1.2) : undefined});
      if (ok && tip>.75) stream(g,from[0]-4,from[1]+2,T-2,BASE-20,11,DOUGH,clock);
      if (loose && s.flour) for (let i=0;i<4;i++) { const u = (clock*1.4+i/4)%1; put(g,stamp("dust1",[-14,-14,14,14],g => glow(g,0,0,13,"#ffffff",.9)),from[0]+6*Math.sin(i*3)+4,lerp(from[1],BASE-26,u),{sx:.5+.6*u,alpha:1-u*.6}); }
    },held(g) { if (off<.7) bowl(g,!ok && s.eggs && !s.flour && t>.5 ? {} : s,{x:lerp(x,60,off),y:lerp(y,BASE+20,off),turn:tip,left:ok ? 1-run : 1}); }};
  },
  // W piecu ciasto rośnie i rumieni się. Pusta forma zostaje pusta.
  bake({t,ok,clock}) {
    const go = span(t,0,.16), into = span(t,.14,.26), open = span(t,.06,.14)*(1-span(t,.28,.36))+span(t,.78,.86), hot = span(t,.34,.42)*(1-.4*span(t,.8,.9)), rise = ok ? span(t,.42,.74) : 0, out = span(t,.86,1);
    const bx = lerp(168,282,go), pose = {...idle(clock),turn:.5,look:[.9,t>.36 ? .5 : .3],lean:.1*into*(1-span(t,.3,.4))+.12*span(t,.4,.5)*(1-span(t,.74,.8)),...mood(ok,t>.84)}, at = hands(pose,bx);
    const x = lerp(lerp(bx+58,365,into),bx+74,out), y = lerp(lerp(214,205,into),200,out), hold = 1-span(t,.27,.34)+span(t,.84,.88);
    pose.right = blend(REST.right,at(x-30,y-14),hold);
    pose.left = blend(REST.left,at(x-46,y-6),hold*.7);
    const it = g => tin(g,x,y,{dough:ok ? 1 : 0,rise});
    return {pose,x:bx,wall(g) { oven(g,open,hot,into>.6 && out<.2 ? it : undefined); },things(g) { if (!(into>.6 && out<.2)) it(g); if (out>.2) steam(g,x,y-34,clock,3,1); },held:t<.3 || out>.2};
  },
  // Na upieczonym truskawki leżą, w surowym toną, a bez ciasta toczą się po stole.
  cream({s,t,ok,clock}) {
    const smear = ok ? span(t,.1,.38) : 1, from = ok ? .42 : .14, gap = ok ? .075 : .13, n = ok ? 6 : 4, i = clamp(Math.floor((t-from)/gap),0,n-1), u = clamp((t-from-i*gap)/gap), off = span(t,ok ? .88 : .7,.98), bx = 158;
    const spots = ok ? SPOTS : [[-14,-30],[12,-34],[-2,-28],[20,-30]], wet = s.tin || s.mixed || s.flour || s.eggs;
    const pose = {...idle(clock),turn:.5,look:[.9,.4],lean:.12*(1-off),...mood(ok,t>(ok ? .88 : .6))}, at = hands(pose,bx), spot = spots[i];
    const hx = ok && t<from ? lerp(X-40,X+20,smear) : X+spot[0]-10, hy = ok && t<from ? BASE-52 : BASE+spot[1]-16-20*Math.abs(Math.cos(u*Math.PI/2));
    pose.right = blend(at(hx-6,hy),REST.right,off);
    const placed = t<from ? 0 : i+(u>=1 ? 1 : 0);
    const sunk = g => { for (let k=0;k<=i;k++) { const d = clamp((t-from-k*gap)/.3); if (t>from+k*gap && d<1) strawberry(g,spots[k][0],lerp(-62,-36,Math.min(1,d*3))+(d>.33 ? (d-.33)*44 : 0),d*2,.9); } };
    return {pose,x:bx,things(g) {
      if (ok) { cake(g,X,BASE,smear,Math.min(6,placed)); if (t<from) spoon(g,hx-10,hy-14,hx+16,BASE-38); }
      else if (s.tin && !s.baked) tin(g,X,BASE,{dough:1,also:sunk});
      else if (!s.baked && wet) bowl(g,s,{also:sunk});
      else {
        if (s.eaten) plate(g,X,BASE); else bowl(g,s,{x:X-94});
        for (let k=0;k<=i;k++) { const d = clamp((t-from-k*gap)/.42); if (t>from+k*gap) strawberry(g,X+spots[k][0]+d*(k%2 ? 52 : 34+k*14),d<.3 ? lerp(BASE-62,BASE-2,(d/.3)**2) : BASE-2-12*Math.abs(Math.sin((d-.3)*9))*(1-d),d*7*(k%2 ? 1 : -1),.9); }
      }
      if (ok && t>=from && off<.5 && u<1) strawberry(g,X+spot[0],BASE+spot[1]-14*(1-u),0,.82);
      berries(g,X+84);
    },held:off<.5};
  },
  share({s,t,ok,clock}) {
    const come = span(t,.02,.2), cut = span(t,.22,.36), eat = clamp((t-.42)/.5), bx = 150, chew = ok && eat>0 && eat<1 ? 2*Math.abs(Math.sin(t*48)) : 0;
    const pose = {...idle(clock),turn:.35,look:[.9,ok ? .2 : .7],nod:chew*.4,...mood(ok,ok ? eat>.3 : t>.4)}, at = hands(pose,bx), size = 1-.8*eat;
    const mine = [lerp(X-8,bx+34,cut),lerp(BASE-6,186,cut)-chew], hers = [lerp(X+8,326,cut),lerp(BASE-6,206,cut)-chew];
    pose.right = ok ? blend(REST.right,at(mine[0]+6,mine[1]+2),cut*(1-span(t,.92,1))) : at(X-66,BASE-22-9*Math.abs(Math.sin(t*22))*(t>.36 && t<.8 ? 1 : 0));
    return {pose,x:bx,behind(g) { g.save(); g.translate(344,lerp(330,236,come)); g.scale(1.5,1.5); hare(g,0,0,{ears:ok ? .06*Math.sin(clock*6) : .5*span(t,.4,.5),munch:chew}); g.restore(); },things(g) {
      if (!ok) { spread(g,s); for (const x of [X-72,X+82]) plate(g,x,BASE+4,.52); return; }
      if (cut<1) cake(g,X,BASE,s.cream ? 1 : 0,s.cream ? 6 : 0);
      else { plate(g,X,BASE); for (let i=0;i<4;i++) if (eat<.3+i*.18) slice(g,X-24+i*16,BASE-2+(i%2)*3,s.cream || 0,.8); for (const [u,v] of [[-20,1],[-4,-2],[14,2],[26,-1]]) { g.fillStyle = CRUST; g.fill(oval(X+u,BASE+v,1.8,1.2).path); } }
      if (cut>.05 && eat<1) for (const [x,y] of [mine,hers]) slice(g,x,y,s.cream || 0,size);
    },held:ok};
  }
};
// Mąka na nosie, policzkach i uszach.
function floury(g,pose,x,k) {
  put(g,stamp("flourFace",[-70,-66,70,56],g => {
    for (const [u,v,rx,ry] of [[8,12,17,9],[-24,28,12,7],[34,30,11,7],[-46,-36,11,9],[4,-47,17,8],[52,-38,9,7]]) {
      glow(g,u,v,rx*1.5,"#ffffff",.7);
      felt(g,oval(u,v,rx,ry),"#fffaf0",{lift:0,edge:0,fuzz:2.4});
    }
  }),x+pose.turn*12,FLOOR-SOLE*SIZE,{sx:SIZE,alpha:k});
}
const berries = (g,x) => put(g,stamp("berryBowl",[-30,-34,30,8],g => {
  for (const [u,v,a] of [[-10,-16,.3],[9,-17,-.4],[0,-22,0],[-1,-13,.9]]) strawberry(g,u,v,a,.8);
  glaze(g,outline([...lip(22,5,-12),[15,3],[-15,3]]),"#f6d36b",{lift:1.8});
}),x,BASE);

STORIES.cake = {
  cam:[200,150,1],
  start:{},
  acts:{
    flour:{ms:2300,cam:[208,168,1.5],key:.56,does:{flour:1},sound:[[.38,"rustle",850]]},
    eggs:{ms:2200,cam:[214,172,1.6],key:.57,does:{eggs:1},sound:[[.28,"tick"],[.37,"tick"],[.43,"crack"],[.62,"plop"]]},
    mix:{ms:2500,cam:[206,166,1.5],wide:[206,150,1.3],key:.5,needs:{flour:1,eggs:1},does:{mixed:1},sound:[[.12,"stir",1700]],oops:[[.12,"stir",900],[.46,"poof"],[.7,"boing"]]},
    tin:{ms:2400,cam:[222,172,1.5],key:.6,needs:{mixed:1},does:{tin:1},sound:[[.42,"pour",850]],oops:[[.56,"tick"],[.62,"tick"],[.7,"boing"]]},
    bake:{ms:3000,cam:[324,164,1.5],key:.66,needs:{tin:1},does:{baked:1},sound:[[.06,"creak"],[.34,"clock",1300],[.76,"chime"]],oops:[[.06,"creak"],[.34,"clock",1300],[.86,"boing"]]},
    cream:{ms:2900,cam:[224,170,1.55],key:.74,needs:{baked:1,eaten:0},does:{cream:1},sound:[[.42,"plop"],[.57,"plop"],[.72,"plop"],[.8,"plop"]],oops:[[.18,"plop"],[.31,"plop"],[.44,"plop"],[.66,"boing"]]},
    share:{ms:2900,cam:[240,160,1.25],key:.56,needs:{baked:1},does:{eaten:1},sound:[[.44,"munch",1300]],oops:[[.38,"tick"],[.5,"tick"],[.62,"boing"]]}
  },
  things:{
    flour:g => bag(g,0,2,0),
    eggs:g => egg(g,0,0,.2),
    mixed:g => { g.scale(.72,.72); bowl(g,{mixed:1},{x:0,y:26}); },
    tin:g => { g.scale(.8,.8); tin(g,0,14,{dough:1}); },
    baked:g => { g.scale(.66,.66); cake(g,0,20); },
    eaten:g => { g.scale(.66,.66); plate(g,0,8); }
  },
  scene(f) {
    const {g,layer,s,act,clock} = f, tale = act && ACTS[act](f);
    layer(.8,() => { put(g,kitchen()); if (tale?.wall) tale.wall(g); else oven(g); });
    layer(1,() => {
      const {pose,x=HOME,behind,things,held,after} = tale || {pose:{...idle(clock),look:[.7,.4],turn:.3},things:g => spread(g,s)};
      pose.left ??= REST.left;
      pose.right ??= REST.right;
      behind?.(g);
      toBear(g,pose,x);
      put(g,table());
      things(g);
      if (typeof held==="function") held(g);
      if (held) over(g,pose,x);
      after?.(g);
    });
    return ["#ffd98a",.6];
  }
};
}
