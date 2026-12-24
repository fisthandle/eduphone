// Okno: ten sam ogród przez cały dzień i cały rok. Patrzymy na południe, więc rano Słońce jest po lewej.
// Szerokość 52° N i czas słoneczny, jak w „Teatrze cieni”: o 12:00 Słońce stoi najwyżej.
const CalendarWindow = (() => {
  const RAD = Math.PI/180, LAT = 52*RAD;
  // Nachylenie Słońca w danym dniu roku (skrócone wzory z Astronomical Almanac).
  function declination(date) {
    const n = date-1, anomaly = (357.53+.9856*n)*RAD;
    const longitude = (280.46+.98565*n+1.915*Math.sin(anomaly)+.02*Math.sin(2*anomaly))*RAD;
    return Math.asin(Math.sin(23.44*RAD)*Math.sin(longitude));
  }
  // Wysokość nad horyzontem i kąt od południa: na wschód ujemny, na zachód dodatni.
  function sun(date,hour) {
    const d = declination(date), turn = (hour-12)*15*RAD;
    const height = Math.asin(Math.sin(LAT)*Math.sin(d)+Math.cos(LAT)*Math.cos(d)*Math.cos(turn));
    const side = Math.atan2(Math.cos(d)*Math.sin(turn),Math.sin(LAT)*Math.cos(d)*Math.cos(turn)-Math.cos(LAT)*Math.sin(d));
    return {height:height/RAD,side:side/RAD};
  }
  // Godziny od wschodu do zachodu górnego brzegu Słońca, z załamaniem światła przy horyzoncie.
  function dayLength(date) {
    const d = declination(date);
    return Math.acos((Math.sin(-.833*RAD)-Math.sin(LAT)*Math.sin(d))/(Math.cos(LAT)*Math.cos(d)))/RAD*2/15;
  }
  // Cień prostego słupka o wysokości 1: w prawo i w stronę patrzącego.
  function shadow(at) {
    const length = 1/Math.tan(Math.max(at.height,.5)*RAD);
    return {right:-Math.sin(at.side*RAD)*length,near:Math.cos(at.side*RAD)*length};
  }

  // Ogród w kolejnych miesiącach: trawa, pole na wzgórzu, daleki las, liście, kwiaty.
  const GARDEN = [null,
    {grass:["#f6fbff","#cfe2f1"],field:["#eaf3fb","#dbe9f5"],wood:"#8fa9bd",snow:1},
    {grass:["#eef5fa","#c6dcec"],field:["#e3eef7","#c9d7c9"],wood:"#8ba3b2",snow:.6},
    {grass:["#b4b56d","#7f8f49"],field:["#a98a5d","#98a35c"],wood:"#7d9080",bud:1,flowers:["#8d5fd0","#ffffff","#a77be0"]},
    {grass:["#aad562","#69ac3f"],field:["#8fc657","#a98a5d"],wood:"#6f9d72",leaves:["#cdea84","#a5d65d","#8cc84d","#79b843"],full:.55,flowers:["#ffd93b","#ff6b6b","#ffd93b"]},
    {grass:["#92d05a","#519f3b"],field:["#ffd83d","#f2c62c"],wood:"#5f9a66",leaves:["#ffffff","#ffeaf1","#fbd3df","#a9d767","#f3b9cb"],full:1,flowers:["#ffd93b","#ffe873","#ffffff"]},
    {grass:["#7ec551","#418f38"],field:["#a4cf5a","#86bd4d"],wood:"#4f8b5c",leaves:["#93d164","#6cb84b","#549f42","#3f873a"],full:1.1,flowers:["#ff4b3e","#ffffff","#ff4b3e"]},
    {grass:["#8dc04e","#558f38"],field:["#f0c95c","#e3b548"],wood:"#4c8557",leaves:["#7fc053","#5aa544","#47903d","#347a38"],full:1.1,flowers:["#ffffff","#ffb627","#6f8fe8"],fruit:["#a9cf4f"]},
    {grass:["#a9b84e","#6d8f39"],field:["#e9cf87","#d8b968"],wood:"#4e8055",leaves:["#8abf50","#64a344","#50903e","#3b7838"],full:1.05,flowers:["#ffb627","#c070d8","#ffb627"],fruit:["#e7b43c","#e0603c"],bales:1},
    {grass:["#a2b852","#63893a"],field:["#a77f4f","#bfa865"],wood:"#5b8450",leaves:["#c3cf55","#92b348","#d8c048","#5f8f3d"],full:1,flowers:["#a06ad6","#d58be0"],fruit:["#dd3a35","#e8503f"]},
    {grass:["#b0a54c","#75803a"],field:["#8f6b45","#a08048"],wood:"#a07a3e",leaves:["#ffd34e","#f6ab2c","#ee8226","#dc5a2a","#b8442b"],full:.95,fallen:70},
    {grass:["#a39a62","#6f6e42"],field:["#806548","#8c7650"],wood:"#7f7a66",leaves:["#c98a3c","#b5712e","#8f5527"],full:.09,fallen:95,grey:.55},
    {grass:["#f3f9fe","#c9ddee"],field:["#e6f0f9","#d5e5f2"],wood:"#859fb4",snow:.85,tree:1}
  ];
  // Kolory według wysokości Słońca: góra nieba, dół nieba i światło padające na ogród.
  const LIGHT = [
    [-90,[9,17,46],[33,52,98],[44,58,108]], [-18,[11,21,54],[39,62,112],[46,62,114]],
    [-9,[31,46,104],[104,108,168],[78,90,150]], [-3,[70,86,154],[238,146,122],[158,136,176]],
    [1,[112,146,206],[255,186,120],[238,184,150]], [7,[96,172,228],[255,226,168],[255,232,196]],
    [16,[62,158,226],[206,238,252],[255,253,246]], [90,[38,136,218],[170,222,250],[255,255,255]]
  ];
  const mix = (a,b,k) => a.map((v,i) => Math.round(v+(b[i]-v)*k));
  const css = (rgb,alpha = 1) => `rgba(${rgb.join(",")},${alpha})`;
  function light(height) {
    const i = Math.max(1,LIGHT.findIndex(row => row[0]>=height)), a = LIGHT[i-1], b = LIGHT[i];
    const k = Math.max(0,Math.min(1,(height-a[0])/(b[0]-a[0])));
    return [1,2,3].map(n => mix(a[n],b[n],k));
  }
  const clamp = (x,a = 0,b = 1) => Math.max(a,Math.min(b,x));
  // Stały ciąg liczb: ogród wygląda tak samo przy każdym otwarciu.
  function dice(seed) {
    return () => { seed = seed*16807%2147483647; return seed/2147483647; };
  }
  function fade(c,x0,y0,x1,y1,...colors) {
    const g = c.createLinearGradient(x0,y0,x1,y1);
    colors.forEach((v,i) => g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function disc(c,x,y,r,fill,ry = r) {
    c.beginPath(); c.ellipse(x,y,r,ry,0,0,7); c.fillStyle = fill; c.fill();
  }
  function sheet(w,h,scale,paint) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w*scale); canvas.height = Math.ceil(h*scale);
    const c = canvas.getContext("2d");
    c.scale(scale,scale);
    paint(c);
    return canvas;
  }
  const cache = new Map();
  function once(key,make) {
    if (!cache.has(key)) {
      if (cache.size>60) cache.clear();
      cache.set(key,make());
    }
    return cache.get(key);
  }
  // Czarna sylwetka obrazka: z niej powstaje cień.
  function silhouette(picture) {
    const shape = document.createElement("canvas");
    shape.width = picture.width; shape.height = picture.height;
    const c = shape.getContext("2d");
    c.drawImage(picture,0,0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = "#14304a";
    c.fillRect(0,0,shape.width,shape.height);
    return shape;
  }

  // Jabłoń: zawsze to samo drzewo, zmieniają się liście, kwiaty, owoce i śnieg. Pole 220 × 170, pień w (100,168).
  function paintTree(c,month) {
    const g = GARDEN[month], roll = dice(23), limbs = [], tips = [];
    function grow(x,y,angle,length,width,depth) {
      const x2 = x+Math.sin(angle)*length, y2 = y-Math.cos(angle)*length;
      limbs.push([x,y,(x+x2)/2+(roll()-.5)*length*.3,(y+y2)/2,x2,y2,width]);
      if (depth<4) tips.push([x2,y2]);
      if (!depth) return;
      const forks = depth===6 ? 3 : 2;
      for (let i=0;i<forks;i++) {
        const spread = (i-(forks-1)/2)*(depth===6 ? .72 : .78)+(roll()-.5)*.42;
        grow(x2,y2,angle*.86+spread,length*(.7+roll()*.16),width*.64,depth-1);
      }
    }
    grow(100,168,.03,38,10,6);
    c.lineCap = "round";
    for (const [color,wide,shift] of [["#56371f",1,0],["#8f6341",.42,-.24]])
      for (const [x,y,mx,my,x2,y2,width] of limbs) {
        c.strokeStyle = color; c.lineWidth = Math.max(.6,width*wide);
        c.beginPath(); c.moveTo(x+width*shift,y); c.quadraticCurveTo(mx+width*shift,my,x2,y2); c.stroke();
      }
    if (g.snow) for (const [x,y,mx,my,x2,y2,width] of limbs) if (Math.abs(x2-x)>Math.abs(y2-y)*.4) {
      c.strokeStyle = "#fff"; c.lineWidth = Math.max(.9,width*.6)*(.5+g.snow/2);
      c.beginPath(); c.moveTo(x,y-width*.36); c.quadraticCurveTo(mx,my-width*.5,x2,y2-width*.36); c.stroke();
    }
    if (g.bud) for (const [x,y] of tips) disc(c,x,y,1,"#b6bf62");
    if (g.leaves) {
      // Najpierw ciemna masa korony, potem liście, na końcu jasne plamy od góry.
      const twigs = tips.filter(() => roll()<g.full), tones = g.leaves, last = tones.length-1;
      const leaf = (x,y,size,tone) => { c.save(); c.translate(x,y); c.rotate(roll()*3.1); disc(c,0,0,size,tone,size*.62); c.restore(); };
      if (g.full>.8) for (const [x,y] of twigs) disc(c,x,y+1.5,6.5,tones[last]);
      for (const [x,y] of twigs) for (let i=0;i<4;i++)
        leaf(x+(roll()-.5)*15,y+(roll()-.5)*13,2.4+roll()*1.3,tones[1+Math.floor(roll()*last)]);
      for (const [x,y] of twigs) if (roll()<.62) for (let i=0;i<3;i++)
        leaf(x-2+(roll()-.5)*9,y-4+(roll()-.5)*6,2+roll()*1.2,tones[roll()<.7 ? 0 : 1]);
    }
    if (g.fruit) for (let i=0;i<17;i++) {
      const [x,y] = tips[Math.floor(roll()*tips.length)];
      disc(c,x,y+3,3.5,g.fruit[i%g.fruit.length]);
      disc(c,x-1.1,y+1.9,1.1,"#ffffffa8");
    }
  }
  // Karmnik na słupku stoi na środku ogrodu: jego cień wskazuje porę dnia. Pole 60 × 70, słupek w (30,68).
  function paintFeeder(c,month) {
    const g = GARDEN[month];
    c.lineJoin = "round";
    c.fillStyle = fade(c,26,0,34,0,"#b87a45","#7c4a24"); c.fillRect(27,34,6,34);
    c.fillStyle = "#7c4a24"; c.fillRect(17,18,3,16); c.fillRect(40,18,3,16);
    c.fillStyle = fade(c,0,32,0,38,"#d99a5c","#9a5f30"); c.fillRect(11,33,38,5);
    disc(c,30,33,9,"#e8c26a",2);
    c.beginPath(); c.moveTo(30,3); c.lineTo(54,20); c.lineTo(6,20); c.closePath();
    c.fillStyle = g.snow ? "#ffffff" : fade(c,0,3,0,20,"#e2574c","#a8322f"); c.fill();
    if (g.snow) { c.fillStyle = "#b63a35"; c.fillRect(6,18.5,48,2.5); }
    if (g.snow || month===11) {
      disc(c,24,28,4.4,"#d9503f",4); disc(c,21.5,25,2.8,"#28333f"); disc(c,27,28,3,"#7b8896",3);
    } else if (month>3 && month<10) {
      disc(c,36,28,4.2,"#f2c838",3.8); disc(c,38.5,25,2.8,"#25405f"); disc(c,33,28,3,"#5d88ad",3);
    }
  }
  function paintStork(c,x,y,s,flip = 1) {
    c.save(); c.translate(x,y); c.scale(s*flip,s);
    c.strokeStyle = "#e2492f"; c.lineWidth = 1; c.beginPath(); c.moveTo(-1,0); c.lineTo(-1,-6); c.moveTo(1,0); c.lineTo(1,-6); c.stroke();
    disc(c,0,-8,5,"#fff",3); disc(c,-3,-7.6,3.6,"#2b3440",1.9);
    c.strokeStyle = "#fff"; c.lineWidth = 1.9; c.beginPath(); c.moveTo(4,-9); c.quadraticCurveTo(6,-12,5,-15); c.stroke();
    disc(c,5.2,-15.6,1.7,"#fff");
    c.fillStyle = "#e2492f"; c.beginPath(); c.moveTo(6.5,-16.4); c.lineTo(13,-14.6); c.lineTo(6.5,-14.8); c.fill();
    c.restore();
  }
  function paintFlying(c,x,y,s) {
    c.save(); c.translate(x,y); c.scale(s,s);
    c.strokeStyle = "#2b3440"; c.lineWidth = 1.8; c.lineCap = "round";
    c.beginPath(); c.moveTo(-10,-4); c.quadraticCurveTo(-4,-5,0,0); c.quadraticCurveTo(4,-5,10,-4); c.stroke();
    c.strokeStyle = "#fff"; c.lineWidth = 1.7; c.beginPath(); c.moveTo(-4,0); c.lineTo(5,0); c.stroke();
    c.strokeStyle = "#e2492f"; c.lineWidth = 1; c.beginPath(); c.moveTo(5,0); c.lineTo(8,.4); c.moveTo(-4,0); c.lineTo(-8,1); c.stroke();
    c.restore();
  }
  const HORIZON = 118, TREE = .84;
  function hill(c,w,base,swing,phase,fill) {
    c.beginPath(); c.moveTo(0,200);
    for (let x=0;x<=w+4;x+=4) c.lineTo(x,base-swing*(Math.sin(x/w*5+phase)+.5*Math.sin(x/w*11+phase*2)));
    c.lineTo(w,200); c.closePath(); c.fillStyle = fill; c.fill();
  }
  // Ogród bez światła i cieni, w polu o wysokości 200. Zmienia się tylko z miesiącem.
  function paintLand(c,w,month) {
    const g = GARDEN[month], roll = dice(7), white = g.snow>.8;
    hill(c,w,HORIZON-4,5,1,white ? "#b9cfe0" : "#8fb2b4");
    for (let i=0;i<w/5;i++) {
      const x = i*5+roll()*4, y = HORIZON-1+3*Math.sin(x/w*5+2.5), s = 6+roll()*7;
      c.fillStyle = g.wood; c.globalAlpha = .82;
      c.beginPath(); c.moveTo(x-3.2,y+3); c.lineTo(x,y-s); c.lineTo(x+3.2,y+3); c.fill();
    }
    c.globalAlpha = 1;
    hill(c,w,HORIZON+4,3.5,3.6,fade(c,0,HORIZON,0,HORIZON+26,g.field[0],g.field[1]));
    // Bruzdy albo zagony na polu zbiegają się w oddali.
    c.save(); c.globalAlpha = .28; c.strokeStyle = white ? "#a9c3d8" : "#5f5227"; c.lineWidth = 1;
    for (let i=-9;i<20;i++) { c.beginPath(); c.moveTo(w*.42+i*5,HORIZON+3); c.lineTo(w*.42+i*22-40,HORIZON+30); c.stroke(); }
    c.restore();
    if (g.bales) for (const [x,y,s] of [[.44,126,4],[.52,129,5],[.6,125,3.6]]) {
      disc(c,w*x,y,s,"#d8ab48"); disc(c,w*x-s*.2,y,s*.6,"#f0cf7c"); disc(c,w*x-s*.2,y,s*.25,"#c7963a");
    }
    c.beginPath(); c.moveTo(0,200); c.lineTo(0,133);
    c.bezierCurveTo(w*.25,125,w*.5,141,w*.75,134); c.quadraticCurveTo(w*.9,130,w,134); c.lineTo(w,200); c.closePath();
    c.fillStyle = fade(c,0,128,0,200,g.grass[0],g.grass[1]); c.fill();
    // Domek z gniazdem: bociany są tu od marca do sierpnia.
    const hx = w*.27, hy = 141;
    if (g.tree) {
      c.fillStyle = "#2e7d4f";
      for (const [y,r] of [[hy+4,13],[hy-6,10.5],[hy-15,7.5]]) { c.beginPath(); c.moveTo(hx+43-r,y); c.lineTo(hx+43,y-17); c.lineTo(hx+43+r,y); c.fill(); }
      [[-6,1],[3,-2],[8,2],[-3,-9],[4,-12],[0,-20]].forEach(([dx,dy],i) => disc(c,hx+43+dx,hy+dy,1.7,["#ffd54f","#ff6f61","#6fc3ff"][i%3]));
      disc(c,hx+43,hy-33,2.6,"#ffe27a");
    }
    c.fillStyle = "#7c4a24"; c.fillRect(hx+11,hy-49,6,14);
    if (g.snow) { c.fillStyle = "#fff"; c.fillRect(hx+10,hy-51,8,3); }
    if (month>9 || month<4) [[15,-56,4],[19,-64,5.5],[26,-73,7]].forEach(([dx,dy,r]) => disc(c,hx+dx,hy+dy,r,"#ffffffa8"));
    c.fillStyle = fade(c,hx-24,0,hx+24,0,"#fff4da","#ecd3a2"); c.fillRect(hx-24,hy-25,48,26);
    c.beginPath(); c.moveTo(hx-30,hy-24); c.lineTo(hx-20,hy-44); c.lineTo(hx+20,hy-44); c.lineTo(hx+30,hy-24); c.closePath();
    c.fillStyle = white ? "#fdfeff" : fade(c,0,hy-44,0,hy-24,"#d9594b","#a93a33"); c.fill();
    if (g.snow && !white) { c.fillStyle = "#fff"; c.beginPath(); c.moveTo(hx-20,hy-44); c.lineTo(hx+20,hy-44); c.lineTo(hx+16,hy-34); c.lineTo(hx+4,hy-38); c.lineTo(hx-8,hy-33); c.lineTo(hx-19,hy-39); c.fill(); }
    c.fillStyle = "#a35c32"; c.fillRect(hx+8,hy-17,9,18);
    c.fillStyle = "#7fb2cc"; for (const dx of [-18,-5]) c.fillRect(hx+dx,hy-18,9,9);
    c.strokeStyle = "#8a4c22"; c.lineWidth = 1.3;
    for (const dx of [-18,-5]) { c.strokeRect(hx+dx,hy-18,9,9); c.beginPath(); c.moveTo(hx+dx+4.5,hy-18); c.lineTo(hx+dx+4.5,hy-9); c.stroke(); }
    disc(c,hx-13,hy-45,8,"#7a532f",2.8);
    c.strokeStyle = "#4f331b"; c.lineWidth = .8;
    for (let i=0;i<9;i++) { c.beginPath(); c.moveTo(hx-21+i*1.7,hy-43-roll()*3); c.lineTo(hx-19+i*1.7+roll()*4,hy-47+roll()*3); c.stroke(); }
    if (month>3 && month<8) { paintStork(c,hx-15,hy-46,.95,-1); paintStork(c,hx-9,hy-46,.8); }
    if (month===3) paintStork(c,hx-13,hy-46,1,-1);
    if (month===6 || month===7) for (const dx of [-3,1]) disc(c,hx-12+dx*2,hy-49,1.9,"#fff");
    if (month===3) paintFlying(c,w*.44,72,1.1);
    if (month===8) [[.4,60,1.2],[.46,50,1],[.53,63,.9],[.37,44,.8]].forEach(([x,y,s]) => paintFlying(c,w*x,y,s));
    if (month>7 && month<10 || month===7) for (const dx of [-36,-42,-31]) {
      const top = hy-19-(dx+36)*.7;
      c.strokeStyle = "#4f8a3a"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx+dx,hy+3); c.lineTo(hx+dx,top); c.stroke();
      if (month!==9) { disc(c,hx+dx,top,4.2,"#ffc42e"); disc(c,hx+dx,top,2,"#6b3d1a"); }
    }
    // Trawa, kwiaty i opadłe liście: im bliżej, tym większe.
    for (let i=0;i<150;i++) {
      const y = 139+roll()**.8*59, x = roll()*w, s = .5+(y-139)/50;
      if (g.snow) {
        c.globalAlpha = .55;
        if (g.snow<.7 && roll()<.3) disc(c,x,y,7*s,"#a3aa62",1.8*s);
        else disc(c,x,y,5*s,"#ffffff",1*s);
        c.globalAlpha = 1;
        continue;
      }
      c.strokeStyle = i%2 ? "#ffffff30" : "#2f5a1f45"; c.lineWidth = s*.8;
      c.beginPath(); c.moveTo(x,y); c.lineTo(x+(roll()-.5)*3*s,y-4.5*s); c.stroke();
      if (g.flowers && i%4===0 && y>146) {
        const color = g.flowers[i/4%g.flowers.length];
        c.strokeStyle = "#3f7d33"; c.lineWidth = s*.7; c.beginPath(); c.moveTo(x,y); c.lineTo(x,y-5*s); c.stroke();
        disc(c,x,y-6*s,1.9*s,color); disc(c,x,y-6*s,.7*s,color==="#ffffff" ? "#ffcf3d" : "#ffffff90");
      }
    }
    const colors = GARDEN[10].leaves;
    for (let i=0;i<(g.fallen || 0);i++) {
      const y = 143+roll()**.9*54, near = roll()<.7;
      const x = near ? w*.76+(roll()-.5)*110 : roll()*w, s = .6+(y-143)/60;
      c.save(); c.translate(x,y); c.rotate(roll()*3); disc(c,0,0,2.8*s,colors[i%colors.length],1.5*s); c.restore();
    }
  }

  // Rzut sylwetki na trawę: im wyższy punkt, tym dalej pada. Drzewo jest okrągłe, więc cień ma szerokość
  // w poprzek swojego kierunku, a nie zawsze w poprzek ekranu.
  function cast(c,shape,x,y,foot,wide,size,fall) {
    const length = Math.hypot(fall.right,fall.near), across = [fall.near/length,-fall.right/length*.5];
    c.save();
    c.translate(x,y);
    c.transform(across[0],across[1],-fall.right,-fall.near*.5,0,0);
    c.drawImage(shape,-foot[0]*size,-foot[1]*size,wide[0]*size,wide[1]*size);
    c.restore();
  }
  // Zazdrostka zasłania ogród: widać samo niebo, więc cień trzeba sobie wyobrazić.
  function paintCurtain(c,w) {
    c.fillStyle = "#fff8ec"; c.fillRect(0,HORIZON+4,w,82);
    for (let y=HORIZON+14;y<200;y+=18) { c.fillStyle = "#e2574c59"; c.fillRect(0,y,w,9); }
    for (let x=0;x<w;x+=18) { c.fillStyle = "#e2574c59"; c.fillRect(x+4,HORIZON+4,9,82); }
    for (let x=0;x<w;x+=18) { c.fillStyle = fade(c,x,0,x+18,0,"#7a3b2c00","#7a3b2c3d","#ffffff55","#7a3b2c00"); c.fillRect(x,HORIZON+4,18,82); }
    c.fillStyle = fade(c,0,HORIZON-1,0,HORIZON+6,"#c98246","#7c4420"); c.fillRect(0,HORIZON-1,w,6);
    for (let x=9;x<w;x+=18) { c.beginPath(); c.arc(x,HORIZON+4,4.5,0,7); c.strokeStyle = "#d9a441"; c.lineWidth = 2; c.stroke(); }
  }
  // Z zasłoną w oknie widać niebo ze Słońcem, bez ogrodu i bez cieni.
  function draw(canvas,{month = 9,date = 30.4*month-9.4,hour = 12,curtain = false}) {
    const c = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
    if (!W || !H) return;
    const k = H/200, w = W/k, at = sun(date,hour), g = GARDEN[month];
    let [top,bottom,glow] = light(at.height);
    if (g.grey) [top,bottom] = [mix(top,[128,140,152],g.grey*clamp(at.height/8)),mix(bottom,[206,210,212],g.grey*clamp(at.height/8))];
    c.setTransform(k,0,0,k,0,0);
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    c.fillStyle = fade(c,0,0,0,HORIZON+8,css(top),css(bottom)); c.fillRect(0,0,w,200);
    const dark = clamp((-at.height-4)/8), sx = w/2+at.side/112*w/2, sy = HORIZON-at.height*1.72;
    if (dark) {
      const roll = dice(97);
      for (let i=0;i<w/4;i++) {
        const x = roll()*w, y = roll()*106, r = .5+roll()**3*1.3;
        disc(c,x,y,r,css([255,247,214],dark*(.55+roll()*.45)));
      }
      // Pełnia wędruje naprzeciw Słońca.
      const moon = sun(date+182,hour+12), mx = w/2+moon.side/112*w/2, my = HORIZON-moon.height*1.35;
      if (moon.height>0) {
        const halo = c.createRadialGradient(mx,my,6,mx,my,40);
        halo.addColorStop(0,css([214,228,255],.45*dark)); halo.addColorStop(1,css([214,228,255],0));
        disc(c,mx,my,40,halo); disc(c,mx,my,10,css([255,248,214],dark));
        for (const [dx,dy,r] of [[-3,-2,2.2],[3,3,1.7],[2,-5,1.1]]) disc(c,mx+dx,my+dy,r,css([226,214,170],dark));
      }
    }
    if (at.height>-7) {
      const low = clamp(1-at.height/22), r = 60+80*low;
      const halo = c.createRadialGradient(sx,sy,2,sx,sy,r);
      halo.addColorStop(0,css([255,238,170],.95)); halo.addColorStop(.25,css([255,214,130],.5)); halo.addColorStop(1,css([255,190,110],0));
      c.globalAlpha = clamp((at.height+7)/8)*(1-(g.grey || 0)); disc(c,sx,sy,r,halo); c.globalAlpha = 1;
      disc(c,sx,sy,11,fade(c,0,sy-11,0,sy+11,at.height<8 ? "#ffe08a" : "#fffbe0",at.height<8 ? "#ff8b3d" : "#ffd23e"));
    }
    const cloud = mix(mix(bottom,[255,255,255],.75),[88,98,130],dark*.85);
    for (const [x,y,s] of g.grey ? [[.1,30,1.5],[.36,22,1.8],[.62,34,1.7],[.9,24,1.6]] : [[.2,40,1],[.88,54,.85],[.62,26,.7]])
      for (const [dx,dy,r] of [[-17,1,8],[-7,-4,11],[6,-6,13],[18,0,8.5]]) disc(c,w*x+dx*s,y+dy*s,r*s,css(cloud,.82-dark*.4),r*s*.72);
    if (curtain) paintCurtain(c,w);
    else {
      const land = once(`land ${month} ${W} ${H}`,() => sheet(w,200,k,ctx => paintLand(ctx,w,month)));
      const tree = once(`tree ${month} ${H}`,() => sheet(220,170,k,ctx => paintTree(ctx,month)));
      const feeder = once(`feeder ${month} ${H}`,() => sheet(60,70,k,ctx => paintFeeder(ctx,month)));
      const garden = once(`garden ${W} ${H}`,() => sheet(w,200,k,() => {})), p = garden.getContext("2d");
      p.setTransform(1,0,0,1,0,0);
      p.globalCompositeOperation = "source-over"; p.clearRect(0,0,W,H); p.drawImage(land,0,0);
      const tx = w*.76, fx = w*.5, long = shadow(at);
      const visible = clamp((at.height-.5)/5)*(1-(g.grey || 0));
      if (visible) {
        // Tuż po wschodzie cień jest dłuższy niż ogród: widać tyle, ile się mieści.
        const cut = Math.min(1,5.5/Math.hypot(long.right,long.near));
        const fall = {right:long.right*cut,near:long.near*cut};
        p.save(); p.setTransform(k,0,0,k,0,0); p.beginPath(); p.rect(0,137,w,63); p.clip();
        p.globalAlpha = .42*visible; p.globalCompositeOperation = "source-atop";
        cast(p,once(`tree shade ${month} ${H}`,() => silhouette(tree)),tx,152,[100,168],[220,170],TREE,fall);
        cast(p,once(`feeder shade ${month} ${H}`,() => silhouette(feeder)),fx,164,[30,68],[60,70],.95,fall);
        p.restore();
      }
      p.save(); p.setTransform(k,0,0,k,0,0);
      p.drawImage(tree,tx-100*TREE,152-168*TREE,220*TREE,170*TREE);
      p.drawImage(feeder,fx-30*.95,164-68*.95,60*.95,70*.95);
      p.restore();
      // Światło barwi tylko ogród, nie niebo.
      p.save(); p.globalCompositeOperation = "multiply"; p.fillStyle = css(glow); p.fillRect(0,0,W,H); p.restore();
      p.save(); p.globalCompositeOperation = "destination-in";
      p.drawImage(once(`mask ${month} ${W} ${H}`,() => sheet(w,200,k,ctx => {
        ctx.drawImage(land,0,0,w,200); ctx.drawImage(tree,tx-100*TREE,152-168*TREE,220*TREE,170*TREE); ctx.drawImage(feeder,fx-30*.95,164-68*.95,60*.95,70*.95);
      })),0,0);
      p.restore();
      if (at.height<2 && hour>5 && hour<22.5) {
        p.save(); p.setTransform(k,0,0,k,0,0); p.globalAlpha = clamp((2-at.height)/5);
        const hx = w*.27, hy = 141;
        for (const dx of [-18,-5]) {
          const lamp = p.createRadialGradient(hx+dx+4.5,hy-13,1,hx+dx+4.5,hy-13,17);
          lamp.addColorStop(0,"#ffd772c0"); lamp.addColorStop(1,"#ffd77200");
          disc(p,hx+dx+4.5,hy-13,17,lamp);
          p.fillStyle = "#ffe08a"; p.fillRect(hx+dx+.7,hy-17.3,7.6,7.6);
        }
        p.restore();
      }
      c.setTransform(1,0,0,1,0,0); c.drawImage(garden,0,0);
    }
    c.setTransform(1,0,0,1,0,0);
  }
  return {sun,shadow,dayLength,light,draw};
})();
