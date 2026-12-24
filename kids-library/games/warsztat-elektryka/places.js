// Naprawy: świat nad obwodem. Tło i rzecz są w naturalnych kolorach, a noc to mnożenie przez mapę światła,
// dlatego zapalona lampa odsłania kolory ulicy, zamiast tylko rozjaśnić obrazek. Dzień nie ma `night`.
// Współrzędne liczymy od miejsca, w którym rzecz stoi na ziemi, w górę ujemne. `wire` to lewa żyła kabla, prawa jest jej odbiciem.
const droop = points => points.flatMap(([x,y],i) => i===points.length-1 ? [[x,y]] :
  [0,.25,.5,.75].map(u => [x+(points[i+1][0]-x)*u, y+(points[i+1][1]-y)*u+30*u*(1-u)]));
const BULBS = [[-74,-54],[-24,-88],[-62,-116],[-16,-150],[-48,-178],[-11,-210],[-31,-238]];
const PLACES = {
  lantern:{
    scene:"street", sprites:["sad","happy"], night:"#46548f", light:"255,222,160", lamp:[0,-257], reach:470,
    glows:[[800,90,40,"255,245,215"],[103,275],[70,203],[197,249],[271,331],[779,289],[1007,245],[1093,281],[1163,355]],
    wire:[[-15,-205],[-7,-226]], bear:[92,-36],
  },
  tree:{
    scene:"parlor", sprites:["sad","happy"], night:"#7672a6", light:"255,210,150", lamp:[0,-296], reach:400,
    glows:[[436,130,90,"150,170,235"],[841,350,120,"255,150,70"]],
    wire:[[-15,-30],...droop([...BULBS,[0,-286]])], bear:[146,0],
  },
  fridge:{
    scene:"kitchen", sprites:["sad","happy","door","shelves"], night:"#4c5c98", light:"255,250,232", lamp:[0,-262], reach:330,
    glows:[[432,130,95,"165,185,245"]],
    wire:[[-15,-12],[-52,-12],[-52,-262],[-12,-262]], bear:[136,0],
  },
  bell:{ scene:"porch", sprites:["wave","entry","gong","button","pressed"], lamp:[0,-250], wire:[[-15,-225]] },
  deskfan:{ scene:"playroom", sprites:["sad","happy","blades","cage"], lamp:[0,-235], wire:[[-15,-160]], bear:[142,0] },
};
// Ruchome części: plik, wycinek i miejsce lewego górnego rogu.
const SPRITES = {
  sad:["bear",0,0,100,150,-50,-150], happy:["bear",100,0,100,150,-50,-150], wave:["bear",200,0,100,150,-50,-150],
  door:["fridge",400,0,200,300,-30,-300], shelves:["fridge",600,0,200,300,-170,-300],
  entry:["bell",148,0,110,240,-108,-225], gong:["bell",400,30,60,60,-30,-30],
  button:["bell",280,146,60,74,-30,-37], pressed:["bell",380,146,60,74,-30,-37],
  blades:["fan",220,15,160,160,-80,-80], cage:["fan",376,11,168,168,-84,-84],
};
const pictures = {};
let ground, zoom, stage, wind = 0;

function picture(name) {
  if (!pictures[name]) {
    pictures[name]=new Image();
    pictures[name].onload=()=>{ buildStage(); drawScene(performance.now()); };
    pictures[name].src=name+".svg";
  }
  return pictures[name];
}
function pool(g,x,y,r,color,power=1) {
  const light=g.createRadialGradient(x,y,0,x,y,r);
  for (let k=0;k<=8;k++) light.addColorStop(k/8,"rgba("+color+","+power*(1-k/8)**1.6+")");
  g.fillStyle=light;
  g.fillRect(x-r,y-r,2*r,2*r);
}
const isThing = p => p && p.fixed && ["bulb","fan","buzzer"].includes(p.type);
const cellX = i => offX+(i%level.cols+.5)*scale;
const byColumn = (a,b) => a%level.cols-b%level.cols;
const things = () => board.flatMap((p,i)=>isThing(p) ? [i] : []);
// Drzwi lodówki i guzik dzwonka to przykręcony klucz. Przy dwóch rzeczach każda ma swój, w swojej połowie planszy.
function leverOf(thing) {
  const levers=board.flatMap((p,i)=>p?.fixed && isLever(p) ? [i] : []).sort(byColumn);
  return levers[Math.min(levers.length-1,things().indexOf(thing))] ?? -1;
}
// Odbicie: rzecz stojąca po prawej ma drzwi i misia po lewej, żeby nic nie wyszło poza ekran.
const sideOf = (k,spots) => (spots.length>1 ? k : spots[k]>cw/2+1) ? -1 : 1;

// Ciemny świat i wkład każdej lampy osobno: w każdej klatce wystarczy dodać do siebie dwa albo trzy obrazki.
function buildStage() {
  const place=PLACES[level?.place];
  stage=null;
  if (!place || !cw) return;
  for (const i of things()) board[i].open ??= Number(!!board[leverOf(i)]?.on);
  const files=[place.scene,...new Set(place.sprites.map(k=>SPRITES[k][0])),...(level.place==="deskfan" ? [] : [level.place])].map(picture);
  if (files.some(f=>!f.naturalWidth)) return;
  const dpr=canvas.width/cw, spots=things().map(cellX), middle=spots.reduce((a,b)=>a+b)/spots.length;
  const paper=(w,h,paint)=>{
    const c=document.createElement("canvas"), g=c.getContext("2d");
    c.width=Math.ceil(w*dpr);
    c.height=Math.ceil(h*dpr);
    g.scale(dpr,dpr);
    paint(g);
    return c;
  };
  const layer=paint=>paper(cw,ground+20*zoom,paint);
  const at=(g,x,side,paint)=>{
    g.save();
    g.translate(x,ground);
    g.scale(zoom*side,zoom);
    paint();
    g.restore();
  };
  // Tło powtarza się po bokach w lustrze, bo w poziomie ekran jest szerszy niż rysunek.
  const tiles=[[0,1],[1200,-1],[-1200,-1]].map(([x,flip])=>[x,flip*(spots.length>1 ? 1 : sideOf(0,spots))]);
  const plain=layer(g=>{
    for (const [x,side] of tiles) at(g,middle+x*zoom,side,()=>g.drawImage(files[0],-600.500,-400,1201,420));
    spots.forEach((x,k)=>at(g,x,sideOf(k,spots),()=>{
      const cut=(name,...box)=>g.drawImage(picture(name),...box);
      if (level.place==="fridge") cut("fridge",200*k,0,200,300,-100,-298,200,300);
      else if (level.place==="deskfan") cut("fan",0,0,200,330,-100,-328,200,330);
      else if (level.place==="bell") {
        cut("bell",0,0,140,240,48,-238,140,240);
        cut("bell",284,22,92,74,-46,-287,92,74);
      } else cut(level.place,0,0,200,330,-100,-328,200,330);
    }));
  });
  const lit=(base,lights)=>layer(g=>{
    g.fillStyle=base;
    g.fillRect(0,0,cw,ch);
    g.globalCompositeOperation="lighter";
    lights(g);
    g.globalCompositeOperation="multiply";
    g.drawImage(plain,0,0,plain.width/dpr,plain.height/dpr);
  });
  const tint=([file,x,y,w,h],color)=>paper(w*zoom,h*zoom,g=>{
    const cut=()=>g.drawImage(picture(file),x,y,w,h,0,0,w*zoom,h*zoom);
    cut();
    g.globalCompositeOperation="multiply";
    g.fillStyle=color;
    g.fillRect(0,0,w*zoom,h*zoom);
    g.globalCompositeOperation="destination-in";
    cut();
  });
  stage={
    middle, spots,
    dark:!place.night ? plain : lit(place.night,g=>{
      for (const [tile,side] of tiles) for (const [x,y,r=34,color="255,200,110"] of place.glows) {
        pool(g,middle+(tile+side*(x-600))*zoom,ground+(y-400)*zoom,r*zoom,color);
      }
    }),
    lamps:!place.night ? [] : spots.map(x=>lit("#000",g=>{
      const [dx,dy]=place.lamp;
      const strong=spots.length>1 ? .7 : 1;
      pool(g,x+dx*zoom,ground+dy*zoom,place.reach*zoom,place.light,strong);
      pool(g,x+dx*zoom,ground+(level.place==="lantern" ? 0 : -110)*zoom,230*zoom,place.light,.6*strong);
    })),
    sprites:Object.fromEntries(place.sprites.map(k=>[k,{dark:tint(SPRITES[k],place.night || "#fff"),lit:place.night && tint(SPRITES[k],"rgb("+place.light+")")}])),
  };
}
function stamp(key,light=0) {
  const [,,,w,h,x,y]=SPRITES[key], {dark,lit}=stage.sprites[key];
  ctx.drawImage(dark,x,y,w,h);
  if (!lit || light<.01) return;
  ctx.save();
  ctx.globalCompositeOperation="lighter";
  ctx.globalAlpha=Math.min(1,light);
  ctx.drawImage(lit,x,y,w,h);
  ctx.restore();
}
function at(x,y,side,paint) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(zoom*side,zoom);
  paint();
  ctx.restore();
}

// Rusza rzeczami razem z prądem: światło gaśnie i zapala się miękko, drzwi się wychylają, wstążki unosi wiatr.
function movePlace(dt) {
  const near=(now,goal,speed)=>now+(goal-now)*Math.min(1,dt*speed);
  for (const i of things()) {
    const p=board[i], lever=board[leverOf(i)];
    if (p.type==="bulb") p.glow=near(p.glow,power(sim,p)/COMP_SPECS.bulb.pFull,9);
    p.open=near(p.open,Number(level.place==="fridge" ? !!lever?.on : valid || missionDone),7);
    if (p.kind==="fan") wind=near(wind,Math.min(1,Math.abs(amps(sim,p))/.36),3);
  }
}
function drawPlace() {
  const soil=ctx.createLinearGradient(0,ground,0,ch);
  soil.addColorStop(0,"#6d5138");
  soil.addColorStop(1,"#4b3726");
  ctx.fillStyle=soil;
  ctx.fillRect(0,ground,cw,ch-ground);
  if (!stage) return;
  const show=picture=>ctx.drawImage(picture,0,0,cw,picture.height*cw/picture.width);
  const cells=things();
  show(stage.dark);
  ctx.save();
  ctx.globalCompositeOperation="lighter";
  stage.lamps.forEach((lamp,k)=>{
    ctx.globalAlpha=Math.min(1,board[cells[k]].glow);
    if (board[cells[k]].glow>.01) show(lamp);
  });
  ctx.restore();
}
// Nad planszą: kable, ruchome części i miś, który cieszy się razem z działającą rzeczą.
function drawThings(t) {
  if (!stage) return;
  const cells=things(), {bear}=PLACES[level.place];
  cells.forEach((i,k)=>drawCable(board[i],i,sideOf(k,stage.spots),t));
  if (!bear) return;
  const alone=cells.length===1, side=alone ? sideOf(0,stage.spots) : 1, light=Math.max(...cells.map(i=>board[i].glow));
  const [x,y]=alone ? bear : [0,6], hop=valid ? 9*Math.abs(Math.sin(t*7)) : 0;
  at(stage.middle+side*x*zoom,ground+(y-hop)*zoom,side,()=>stamp(valid ? "happy" : "sad",light*.9));
}

// Kabel idzie z planszy do rzeczy jedną żyłą, a wraca drugą, więc widać, że prąd musi mieć drogę powrotną.
function drawCable(p,i,side,t) {
  const place=PLACES[level.place], current=amps(sim,p), hot=overheatActive && Math.abs(current)>1;
  const y=(offY+(Math.floor(i/level.cols)+.5)*scale-ground)/zoom, half=scale/zoom/2, thick=Math.max(13,6.5/zoom);
  const up=[[-half,y],[-15,y],...place.wire], path=[...up,...up.map(([x,y])=>[-x,y]).reverse()];
  const shake=i===bumped && bumpUntil-t*1000>1300 ? 4*Math.sin(t*83) : 0;
  at(cellX(i)+shake,ground,1,()=>{
    ctx.beginPath();
    path.forEach(([x,y],k)=>k===up.length ? ctx.moveTo(x,y) : ctx.lineTo(x,y));
    ctx.lineJoin=ctx.lineCap="round";
    for (const [width,color] of hot ? [[1,"#9c2413"],[.7,"#ff4a26"]] : [[1,"#1a4178"],[.7,"#3383da"],[.2,"#ffffff54"]]) {
      ctx.lineWidth=width*thick;
      ctx.strokeStyle=color;
      ctx.stroke();
    }
    drawPathBeads(path,up.length,current,thick,hot);
    ctx.scale(side,1);
    drawThing[level.place](p,i,t);
    if (p.burnt) {
      ctx.translate(...place.lamp);
      drawSoot(p);
      invite(0,0,t);
    }
  });
}
// Koraliki prądu wzdłuż całej łamanej; `gap` to początek drugiej żyły, między żyłami jest sama rzecz.
function drawPathBeads(path,gap,current,thick,hot) {
  if (Math.abs(current)<.02) return;
  const step=1.9*thick, shift=flowPhase*current*95*scale/100/zoom;
  let left=((shift%step)+step)%step;
  for (let k=1;k<path.length;k++) {
    const [x,y]=path[k-1], [X,Y]=path[k], len=Math.hypot(X-x,Y-y);
    if (k!==gap) for (let s=left;s<len;s+=step) {
      for (const [r,color] of hot ? [[.62,"#ff5f0073"],[.42,"#ffea70"]] : [[.55,"#ffdc2873"],[.37,"#fff380"]]) {
        ctx.beginPath();
        ctx.arc(x+(X-x)*s/len,y+(Y-y)*s/len,r*thick,0,2*Math.PI);
        ctx.fillStyle=color;
        ctx.fill();
      }
    }
    left=((left-len)%step+step)%step;
  }
}

// Pulsująca obręcz mówi „dotknij mnie”: klamka zamkniętej lodówki, niewciśnięty guzik i spalona lampa.
function invite(x,y,t) {
  const u=missionDone ? 1 : t%1.4/1.4;
  ctx.beginPath();
  ctx.arc(x,y,18+20*u,0,2*Math.PI);
  ctx.lineWidth=5;
  ctx.strokeStyle="rgba(255,214,64,"+(1-u)+")";
  ctx.stroke();
}

const drawThing = {
  lantern(p,i,t) {
    ctx.save();
    ctx.translate(...PLACES.lantern.lamp);
    ctx.scale(.78,.78);
    drawBulb(p,t);
    ctx.restore();
  },
  tree(p) {
    const lit=Math.min(1,p.glow);
    [...BULBS,...BULBS.map(([x,y])=>[-x,y])].forEach(([x,y],k)=>{
      const color=["#ff5a4d","#ffd23a","#59d36c","#5ab4ff","#ff8fd0"][k%5];
      if (lit>.03) for (const [r,a] of [[22,.22],[14,.4]]) {
        ctx.globalAlpha=a*lit;
        ctx.fillStyle=color;
        ctx.beginPath();
        ctx.arc(x,y+7,r,0,2*Math.PI);
        ctx.fill();
      }
      ctx.globalAlpha=1;
      ctx.fillStyle="#24523a";
      ctx.fillRect(x-4,y-4,8,7);
      ctx.beginPath();
      ctx.ellipse(x,y+9,6,8,0,0,2*Math.PI);
      ctx.fillStyle=p.burnt ? "#4a4642" : color;
      ctx.fill();
      ctx.fillStyle="rgba(16,20,44,"+.55*(1-lit)+")";
      ctx.fill();
      ctx.lineWidth=1.6;
      ctx.strokeStyle="#1d2b2a";
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x-1.5,y+7,2.2,3.6,0,0,2*Math.PI);
      ctx.fillStyle="rgba(255,255,255,"+(.35+.6*lit)+")";
      ctx.fill();
    });
    ctx.save();
    ctx.translate(...PLACES.tree.lamp);
    if (lit>.03) pool(ctx,0,0,64,"255,226,120",.9*lit);
    ctx.beginPath();
    for (let k=0;k<10;k++) {
      const r=k%2 ? 10 : 23, a=k*Math.PI/5-Math.PI/2;
      ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
    }
    ctx.closePath();
    ctx.lineJoin="round";
    ctx.fillStyle=p.burnt ? "#5b5140" : lit>.5 ? "#fff3a6" : lit>.05 ? "#ffc94a" : "#a98a4c";
    ctx.fill();
    ctx.lineWidth=3;
    ctx.strokeStyle="#5f3d08";
    ctx.stroke();
    ctx.restore();
  },
  fridge(p,i,t) {
    ctx.save();
    ctx.translate(...PLACES.fridge.lamp);
    ctx.scale(.55,.55);
    drawBulb(p,t);
    ctx.restore();
    // Drzwi na zawiasie po lewej: najpierw zwęża się przód, a za kątem prostym widać półki od środka.
    const angle=p.open*2, face=Math.cos(angle);
    ctx.save();
    ctx.translate(-70,2);
    ctx.transform(Math.max(.02,Math.abs(face)),-Math.sign(face)*.1*Math.sin(angle),0,1,0,0);
    stamp(face>0 ? "door" : "shelves",face>0 ? 0 : p.glow*.75);
    if (!board[leverOf(i)].on) invite(122,-151,t);
    ctx.restore();
  },
  bell(p,i,t) {
    const loud=Math.abs(amps(sim,p))>COMP_SPECS.buzzer.iThresh, pressed=board[leverOf(i)].on;
    ctx.save();
    ctx.translate(0,-120);
    stamp(pressed ? "pressed" : "button");
    if (!pressed) invite(0,-3,t);
    ctx.restore();
    ctx.save();
    ctx.translate(118,-4);
    if (p.open>.05) stamp("wave");
    ctx.restore();
    ctx.save();
    ctx.translate(172,0);
    ctx.transform(1-.82*p.open,.06*p.open,0,1,0,0);
    stamp("entry");
    ctx.restore();
    ctx.translate(...PLACES.bell.lamp);
    for (const x of [-24,24]) {
      ctx.save();
      ctx.translate(x,0);
      if (loud) ctx.rotate(.09*Math.sin(t*95+x));
      stamp("gong");
      ctx.restore();
    }
    // Młoteczek bije na zmianę w obie czasze.
    ctx.lineCap="round";
    for (const [width,color] of [[8,"#40250f"],[4.5,"#d5dde2"]]) {
      ctx.beginPath();
      ctx.moveTo(0,30);
      ctx.lineTo(loud ? 7*Math.sin(t*70) : 0,2);
      ctx.lineWidth=width;
      ctx.strokeStyle=color;
      ctx.stroke();
    }
    if (loud) for (const side of [-1,1]) for (let k=0;k<3;k++) {
      const u=(t*1.6+k/3)%1;
      ctx.beginPath();
      ctx.arc(side*30,0,34+u*46,side<0 ? Math.PI-.6 : -.6,side<0 ? Math.PI+.6 : .6);
      ctx.lineWidth=5;
      ctx.strokeStyle="rgba(224,120,20,"+(1-u)*.8+")";
      ctx.stroke();
    }
  },
  deskfan(p,i,t) {
    ctx.save();
    ctx.translate(...PLACES.deskfan.lamp);
    // Wstążki przywiązane do kraty: wiszą, a wiatr je unosi.
    [["#e8463a",-24],["#ffc62f",4],["#5aa9e6",32]].forEach(([color,y],k)=>{
      const x=Math.sqrt(78*78-y*y), a=Math.PI/2*(1-.9*wind);
      ctx.beginPath();
      for (let s=0;s<=78;s+=6) {
        const wave=wind*(s/78)*9*Math.sin(s*.11-t*15-k*1.7);
        ctx.lineTo(x+s*Math.cos(a)-wave*Math.sin(a),y+s*Math.sin(a)+wave*Math.cos(a));
      }
      ctx.lineJoin=ctx.lineCap="round";
      ctx.lineWidth=11;
      ctx.strokeStyle="#33424b";
      ctx.stroke();
      ctx.lineWidth=7;
      ctx.strokeStyle=color;
      ctx.stroke();
    });
    ctx.save();
    ctx.rotate(fanAngles[p.index] || 0);
    ctx.globalAlpha=1-.45*wind;
    stamp("blades");
    ctx.restore();
    if (wind>.05) {
      ctx.beginPath();
      ctx.arc(0,0,68,0,2*Math.PI);
      ctx.fillStyle="rgba(74,168,232,"+.4*wind+")";
      ctx.fill();
    }
    stamp("cage");
    ctx.restore();
  },
};
