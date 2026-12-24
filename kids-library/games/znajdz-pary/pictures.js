// Obrazki na zdjęciach: kwadrat 100 × 100, nazwa rysunku to słowo, które mówi lektor.
// Własne rysunki projektu. Część jest przeniesiona z „Pociągu sylab i głosek”, żeby to samo słowo wyglądało tak samo.
const PICTURES = (() => {
  let c;
  const ink="#243846", gold="#ffbc35", red="#eb4e32", cream="#fff9df", teal="#188978", sky="#80dcf5";
  function paint(fill,stroke,width=2) {
    if (fill) { c.fillStyle=fill; c.fill(); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
  }

  function rect(x,y,w,h,r,fill,stroke,width) {
    c.beginPath(); c.roundRect(x,y,w,h,r); paint(fill,stroke,width);
  }

  function oval(x,y,rx,ry,fill,stroke,width) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); paint(fill,stroke,width);
  }

  function dot(x,y,r,fill,stroke,width) { oval(x,y,r,r,fill,stroke,width); }

  function path(d,fill,stroke,width=2) {
    const shape = new Path2D(d);
    if (fill) { c.fillStyle=fill; c.fill(shape); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(shape); }
  }

  function line(x,y,x2,y2,color,width=2) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(x2,y2); paint(null,color,width);
  }

  function label(text,x,y,size,color,maxWidth=999) {
    c.fillStyle=color;
    c.font="900 "+size+"px system-ui, sans-serif";
    c.textBaseline="middle"; c.textAlign="center";
    c.fillText(text,x,y,maxWidth);
  }

  function at(x,y,s,fn,angle=0) {
    c.save(); c.translate(x,y); c.scale(s,s); c.rotate(angle); fn(); c.restore();
  }

  function gradient(y,h,...colors) {
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }

  function eyes(x,y,space=14) {
    for (const d of [-space,space]) {
      oval(x+d,y,3.8,5,ink); dot(x+d+1,y-2,1.35,"white");
    }
  }

  function smile(x,y) {
    c.beginPath(); c.moveTo(x-7,y); c.quadraticCurveTo(x,y+9,x+7,y); paint(null,ink,2.4);
  }

  function star(x,y,r,color) {
    c.beginPath();
    for(let i=0;i<10;i++) {
      const a=i*Math.PI/5, d=i%2?r*.52:r;
      c.lineTo(x+d*Math.sin(a),y-d*Math.cos(a));
    }
    c.closePath(); paint(color,"#e99728",1.3);
  }

  function cloud(x,y,s,color) {
    at(x,y,s,()=>path("M-28 12C-47 12-45-11-29-10C-26-31 6-34 12-14C26-21 34-10 33-5C46-4 45 12 30 12Z",color));
  }

  function tree(x,y,s) {
    rect(x-3*s,y-30*s,6*s,30*s,2,"#975b3e");
    for(let i=0;i<3;i++) at(x,y-(15+i*13)*s,s*(1-i*.14),()=>path("M-23 0Q-10-12 0-35Q10-12 23 0Q0 6-23 0",["#167065","#218d68","#54b858"][i]));
  }

  function drawParent(mom) {
    const hair=mom?"#783f32":"#523630", skin="#ffcc94";
    if(mom) oval(50,50,37,43,hair);
    path("M16 93Q17 66 50 66Q83 66 84 93Z",mom?"#e9506c":"#318fc6");
    dot(50,69,9,skin);
    for(const x of [22,78]) dot(x,46,6,skin);
    oval(50,43,28,30,skin);
    path("M20 42Q12 7 47 7Q86 3 80 43Q63 37 56 24Q47 38 20 42",hair);
    if(mom) { dot(24,18,8,"#ff7189"); dot(35,14,7,"#ff7189"); dot(30,18,4,gold); }
    else path("M29 56Q50 73 71 56Q70 76 50 76Q30 76 29 56",hair);
    eyes(50,46,12); smile(50,56);
    for(const x of [30,70]) oval(x,54,5,3,"#f99e7f");
  }

  function pet(kind) {
    const fur={cat:"#ffad42",fox:"#ec6428",dog:"#d99149",pig:"#ff96ad",mouse:"#9aaebf",goat:"#f4ddaf",llama:"#f7ce98"}[kind];
    for(const side of [-1,1]) at(50,0,1,()=>{
      c.scale(side,1);
      if(kind==="mouse") { dot(27,30,20,fur,ink); dot(27,30,13,"#ffadba"); }
      else if(kind==="dog") at(30,38,1,()=>oval(0,0,13,28,"#83462f",ink),-.36);
      else if(kind==="goat") {
        path("M9 33Q8 9 23 5L19 34M21 39Q53 19 43 41Q38 52 21 47",fur,ink);
      } else {
        path(kind==="llama"?"M9 35Q8 4 21 4Q31 5 25 41Z":"M6 32Q24 10 37 10L32 52Z",fur,ink);
        path(kind==="llama"?"M14 30Q17 3 21 17L21 30Z":"M14 31L31 18L28 36Z","#ff9f91");
      }
    });
    if(kind==="goat") path("M40 77L50 99L60 77",cream,ink);
    if(kind==="fox") {
      path("M5 56Q50-15 95 56L50 92Z",fur,ink);
      path("M5 56Q37 44 50 76Q63 44 95 56L50 92Z",cream,ink);
    } else oval(50,56,kind==="llama"?28:36,33,fur,ink);
    if(kind==="cat") {
      for(let i=-1;i<=1;i++) line(50+i*10,27+Math.abs(i)*2,50+i*7,37,"#c16728",4);
      for(const s of [-1,1]) for(const k of [-1,1]) line(50+s*21,66+k*3,50+s*45,66+k*7,ink);
    }
    if(kind==="dog") oval(34,48,13,17,"#9f522e");
    if(kind==="llama") for(let i=0;i<4;i++) dot(32+12*i,30,10,cream);
    eyes(50,52,15);
    if(kind==="pig") {
      oval(50,68,17,11,"#ef698e",ink);
      for(const x of [44,56]) oval(x,68,2.8,4,"#9e3355");
    } else {
      oval(50,71,16,12,cream);
      path("M43 64Q50 61 57 64Q56 70 50 71Q44 70 43 64",kind==="mouse"?"#f47e87":ink);
      smile(50,73);
    }
  }
  function girl(dancing,dress="#f56391",hair="#94452c") {
    const skin="#ffc58f",pink="#f56391";
    path(dancing?"M45 66L44 93M54 66L83 80":"M39 67L36 91M61 67L64 91",null,skin,9);
    path(dancing?"M38 43Q14 44 14 19M62 43Q86 44 86 19":"M37 48L15 63M63 48L85 63",null,skin,8);
    path(dancing?"M38 39H62L58 53L86 67Q50 77 14 67L42 53Z":"M38 39H62L76 78H24Z",dress,ink);
    star(50,57,9,cream);
    if(dancing) dot(50,11,10,hair,ink);
    else for(const x of [28,72]) {dot(x,31,12,hair,ink);dot(x,22,6,pink);}
    dot(50,27,19,skin,ink);
    path("M30 27C29 0 71 0 70 27Q56 24 48 15Q42 24 30 27",hair,ink);
    eyes(50,29,8);smile(50,36);
    for(const [x,y] of dancing?[[43,94],[85,81]]:[[34,92],[66,92]]) oval(x,y,7,4,pink,ink);
  }
  function bird(plumage,wing,tail,beak,parrot) {
    path("M42 54L5 82L42 75Z",tail,ink);
    for(const x of [49,62]) path("M"+x+" 70v14h9",null,ink,3);
    oval(50,53,28,25,plumage,ink);
    dot(65,32,20,plumage,ink);
    dot(70,28,8,cream);dot(72,28,4,ink);dot(73,26,1,"white");
    path(parrot?"M80 29Q99 29 90 49L79 41Z":"M84 31L98 37L83 40Z",beak,ink);
    path("M54 45Q39 39 15 62Q52 74 54 45Z",wing,ink);
  }
  function wheel(x,y,r,angle) {
    dot(x,y,r,ink);dot(x,y,r*.79,"#ee6049");dot(x,y,r*.61,"#8c3530");
    for(let i=0;i<4;i++) at(x,y,r,()=>line(-.65,0,.65,0,"#ffab60",.12),angle+i*Math.PI/4);
    dot(x,y,r*.25,cream);
  }
  function shoe(t) {
    path("M10 28H36Q43 48 76 51Q89 52 89 71H8Z",t,ink);rect(6,64,85,11,5,cream,ink);
    for(let i=0;i<3;i++) line(44+i*8,39+i*5,36+i*8,48+i*5,cream,4);
    dot(22,46,8,cream);
  }
  // Rurka z obrysem; „butt” zostawia końce otwarte tam, gdzie łączą się z resztą rysunku.
  function tube(d,color,width,cap="round") { c.lineCap=cap; path(d,null,ink,width+4); path(d,null,color,width); c.lineCap="round"; }
  // Rysunek przycięty do elipsy albo dowolnego kształtu.
  function clipped(shape,fill,fn) {
    c.save(); c.clip(shape); c.fillStyle=fill; c.fill(shape); fn(); c.restore();
    c.strokeStyle=ink; c.lineWidth=2; c.stroke(shape);
  }
  function inside(x,y,rx,ry,fill,fn) { const e=new Path2D(); e.ellipse(x,y,rx,ry,0,0,Math.PI*2); clipped(e,fill,fn); }
  function within(d,fill,fn) { clipped(new Path2D(d),fill,fn); }

  const ART = {
    // Zwierzęta
    koń() {
      path("M20 96C16 64 24 38 46 24L48 7L60 19C74 26 85 44 93 60C97 70 89 80 79 76C70 72 63 68 57 66C58 78 66 86 70 96Z","#c17a45",ink);
      path("M46 24L48 7L60 19Q58 34 50 40C36 50 32 70 34 96H12C8 62 22 34 46 24Z","#5f3726",ink);
      oval(84,66,9,8,"#e9bd93"); oval(87,64,1.8,2.6,ink); path("M78 74Q84 70 90 72",null,ink);
      oval(65,40,3.8,5,ink); dot(66,38,1.35,"white");
      path("M60 58Q70 50 72 34M74 70Q82 58 78 46",null,red,3);
    },
    słoń() {
      for(const side of [-1,1]) at(50,0,1,()=>{
        c.scale(side,1); path("M20 20Q48 6 46 40Q44 72 20 64Z","#a4b7c9",ink); path("M24 28Q40 20 39 42Q37 58 24 56Z","#f3b6bd");
      });
      oval(50,40,28,29,"#b4c5d4",ink);
      path("M40 50Q38 78 46 88Q56 99 70 90Q74 84 68 80Q60 86 59 74L60 50Z","#b4c5d4",ink);
      path("M41 51Q50 46 59 51L58 60H41Z","#b4c5d4");
      for(const y of [62,69,76]) line(44,y,56,y-1,"#8a9fb3",2);
      for(const side of [-1,1]) at(50,0,1,()=>{ c.scale(side,1); path("M13 60Q20 74 12 80Q8 72 11 61Z",cream,ink); });
      eyes(50,38,13);
    },
    pszczoła() {
      for(const [x,a] of [[50,-.35],[66,.3]]) at(x,30,1,()=>oval(0,0,12,23,"#d3f3ff",ink),a);
      path("M80 56L97 62L80 68Z",ink); inside(54,60,32,23,"#ffcf35",()=>{ for(const x of [50,67,83]) line(x,34,x,86,ink,8); });
      path("M20 40Q16 24 8 24M30 38Q30 22 24 18",null,ink,3); dot(8,24,3,ink); dot(24,18,3,ink);
      dot(27,57,18,"#ffdc5e",ink); eyes(25,54,7); smile(25,63);
    },
    kaczuszka() {
      path("M2 88Q14 78 26 88T50 88T74 88T98 88",null,"#4fb8ea",6);
      path("M14 60L4 42Q22 42 30 54Z","#ffcb2e",ink); oval(46,66,36,21,"#ffd94a",ink);
      dot(64,36,21,"#ffd94a",ink); path("M50 48Q62 56 76 50L74 62L46 60Z","#ffd94a");
      path("M81 33Q98 32 96 40Q90 48 80 44Z","#f58a2c",ink); line(82,39,94,39,ink);
      oval(68,31,3.8,5,ink); dot(69,29,1.35,"white"); oval(60,42,5,3,"#ffb26b");
      path("M24 62Q46 50 52 64Q46 82 28 74Z","#f9b928",ink);
    },
    lew() {
      for(let i=0;i<14;i++) at(50,51,1,()=>oval(0,-33,10,14,i%2?"#c4622a":"#d97a35",ink),i*Math.PI/7);
      for(const x of [25,75]) { dot(x,28,9,"#ffbe4a",ink); dot(x,29,4,"#e58b4a"); }
      oval(50,52,31,29,"#ffbe4a",ink); eyes(50,47,13);
      oval(50,66,16,11,cream); path("M42 58Q50 55 58 58Q56 65 50 66Q44 65 42 58","#8f4327"); smile(50,68);
    },
    krowa() {
      for(const side of [-1,1]) at(50,0,1,()=>{
        c.scale(side,1); path("M16 24Q30 20 28 4Q42 22 24 32Z",cream,ink); path("M24 34Q46 24 48 36Q42 50 26 46Z","white",ink); path("M30 37Q40 31 43 37Q38 43 30 42Z","#ffb3bf");
      });
      inside(50,50,29,35,"white",()=>oval(28,40,20,24,"#3b4754"));
      eyes(50,45,13); dot(37,45,6,"white"); oval(37,45,3.8,5,ink); dot(38,43,1.35,"white");
      oval(50,74,25,17,"#ffb3bf",ink); for(const x of [41,59]) oval(x,71,3,4,"#a94a62"); path("M42 81Q50 87 58 81",null,ink,2.4);
    },
    smok() {
      path("M88 38Q99 40 96 50Q99 58 89 62Q91 54 84 52Q78 48 88 38Z","#ffad21",red);
      path("M30 62L3 34Q0 62 14 82Q22 84 30 78Z","#8fd36b",ink);
      for(const [x,y,a] of [[36,20,-.5],[27,33,-1],[23,48,-1.3]]) at(x,y,1,()=>path("M-8 4L0-12L8 4Z",gold,ink),a);
      path("M14 96C6 72 24 60 28 44C30 22 48 12 62 17L82 26Q92 32 86 42Q80 49 62 48C58 60 72 74 70 96Z","#58b85c",ink);
      path("M42 96C34 78 44 66 52 54Q60 74 58 96Z","#d9ee9a"); for(const y of [70,80,90]) line(43,y,57,y,"#a9cf6d");
      path("M50 16L44 2L59 13Z",cream,ink); path("M62 17L62 3L72 19Z",cream,ink);
      dot(62,28,7,"white",ink); dot(64,28,3.4,ink); dot(82,32,1.8,ink); path("M62 42Q74 44 84 40",null,ink);
    },
    wrona() { bird("#4a5563","#2c3644","#232c38","#7d8894"); line(4,86,96,86,"#a5683c",5); },
    ptak() { bird("#58aee6","#2f7fc0","#2b6ea8","#f39a2e"); path("M46 74Q56 82 68 70Q76 60 74 50Q60 60 46 74Z","#ffe3b8"); },
    mrówka() {
      for(const [x,d] of [[40,-14],[50,0],[60,14]]) path("M"+x+" 58L"+(x+d-3)+" 74L"+(x+d-7)+" 90",null,ink,4);
      path("M18 38Q12 22 4 22M28 36Q30 20 22 14",null,ink,3); dot(4,22,3,ink); dot(22,14,3,ink);
      const g="#a8492f"; oval(76,50,21,17,g,ink); oval(50,56,12,10,g,ink); dot(25,50,17,g,ink);
      oval(82,43,7,4,"#d77c5c"); eyes(23,47,7); path("M17 56Q23 62 29 56",null,cream,2.4);
    },
    ośmiornica() {
      const g="#b46bd0";
      for(const side of [-1,1]) at(50,0,1,()=>{ c.scale(side,1);
        for(const d of ["M22 54Q40 56 40 72Q40 82 32 78","M18 60Q32 68 31 84Q30 94 22 90","M12 62Q21 78 18 92","M5 62Q8 80 5 94"]) tube(d,g,8);
      });
      path("M22 46C18 4 82 4 78 46Q80 66 66 67H34Q20 66 22 46Z",g,ink); oval(34,24,7,5,"#d9a5ea");
      eyes(50,42,12); smile(50,52); for(const x of [29,71]) oval(x,52,5,3,"#f19ac4");
    },
    biedronka() {
      for(const side of [-1,1]) at(50,0,1,()=>{ c.scale(side,1); path("M28 40L44 32M34 58H49M28 76L43 86",null,ink,4); path("M8 14Q10 4 20 3",null,ink,3); dot(20,4,3,ink); });
      dot(50,29,19,ink); for(const x of [41,59]) { dot(x,20,5,"white"); dot(x,19,2.4,ink); }
      dot(50,60,35,gradient(25,70,"#ff6d50","#d92f2b"),ink); line(50,28,50,95,ink,3);
      for(const [x,y,r] of [[34,46,7],[66,46,7],[28,66,6],[72,66,6],[40,79,6],[60,79,6]]) dot(x,y,r,ink);
    },
    łapa() {
      const g="#b9773f"; rect(28,56,44,42,8,g,ink); for(const x of [36,50,64]) path("M"+x+" 96V88",null,"#8d5427",3);
      for(const [x,y] of [[21,33],[39,19],[61,19],[79,33]]) { path("M"+(x-4)+" "+(y-9)+"L"+x+" "+(y-18)+"L"+(x+4)+" "+(y-9)+"Z",cream,ink); dot(x,y,13,g,ink); }
      oval(50,50,34,28,g,ink); oval(50,42,28,20,g);
      for(const [x,y] of [[23,33],[40,21],[60,21],[77,33]]) oval(x,y,6,7,"#f6b3a6");
      path("M50 40Q64 42 66 56Q64 66 50 62Q36 66 34 56Q36 42 50 40Z","#f6b3a6","#b5695d");
    },
    // Ludzie i ubrania
    wróżka() {
      for(const side of [-1,1]) at(50,46,1,()=>{ c.scale(side,1); path("M4 4C20-34 52-34 44-6Q38 8 6 10Z","#d7f2ff","#5fa9d6"); path("M6 10Q36 12 34 28Q26 42 4 18Z","#efe0ff","#a98ad0"); });
      girl(false,"#a57be0","#f2b23f"); path("M36 12L40 2L46 9L50 0L54 9L60 2L64 12Z",gold,ink);
      line(85,63,91,30,"#a4643a",4); star(91,24,11,"#ffe14d");
    },
    broda() {
      const hair="#b2562d", skin="#ffcc94"; for(const x of [21,79]) dot(x,34,7,skin,ink);
      oval(50,34,29,30,skin,ink); path("M22 28Q24 2 50 3Q76 2 78 28Q64 14 50 16Q36 14 22 28Z",hair,ink);
      path("M20 34Q22 52 34 50Q50 40 66 50Q78 52 80 34C90 62 82 76 72 82Q66 97 50 98Q34 97 28 82C18 76 10 62 20 34Z",hair,ink);
      path("M50 47Q40 38 30 49Q40 58 50 52Q60 58 70 49Q60 38 50 47Z","#8f4021",ink); oval(50,59,8,4,"#e0596a",ink);
      path("M34 66Q36 80 44 88M66 66Q64 80 56 88M50 68V92",null,"#8f4021",3); eyes(50,30,11); oval(50,39,5,4,"#f7ab78");
    },
    głowa() {
      const hair="#7a4326", skin="#ffcc94"; path("M38 80V97H62V80Z","#f2b478",ink); for(const x of [15,85]) { dot(x,54,9,skin,ink); dot(x,54,4,"#f2a877"); }
      oval(50,51,35,39,skin,ink); path("M14 46C10 6 36 4 50 5C72 3 90 14 86 46Q78 36 74 26Q62 32 48 22Q30 30 24 28Q22 40 14 46Z",hair,ink);
      eyes(50,52,15); smile(50,70); oval(50,61,4,3,"#f2a877"); for(const x of [26,74]) oval(x,65,6,4,"#ff9f8e");
    },
    piżama() {
      const g="#8ec5f4"; path("M36 6H64L93 20L85 38L73 32V56H27V32L15 38L7 20Z",g,ink);
      path("M28 60H72L77 96H56L50 74L44 96H23Z",g,ink); path("M36 6L50 20L64 6",cream,ink); line(28,62,72,62,cream,4); line(50,20,50,56,ink);
      for(const y of [28,39,50]) dot(50,y,2.4,gold,ink,1); for(const [x,y] of [[36,30],[64,44],[37,48],[34,78],[66,82],[80,25],[20,25]]) star(x,y,5,"#ffe36b");
    },
    but() { at(1,-3,1.08,()=>shoe(red)); },
    skarpetka() {
      const d="M32 6H66V48Q66 55 74 60L86 68Q98 78 89 90Q80 98 68 92L38 76Q28 70 30 56Z";
      within(d,"#ff7f9d",()=>{ for(let y=20;y<60;y+=14) line(20,y,80,y,cream,6); dot(34,70,15,teal); path("M74 58Q66 74 72 98H100V58Z",teal); }); rect(28,4,42,11,4,cream,ink);
    },
    okulary() {
      path("M12 46L6 26L22 22M88 46L94 26L78 22",null,ink,4); for(const x of [27,73]) { dot(x,56,20,"#d6f3ff",ink,9); dot(x,56,20,null,red,5); path("M"+(x-10)+" 58Q"+(x-9)+" 47 "+x+" 45",null,"white",4); }
      tube("M46 52Q50 45 54 52",red,4,"butt");
    },
    // Jedzenie
    chleb() {
      path("M5 62C3 34 26 20 50 20C78 20 97 36 95 60C94 76 84 80 72 80H28C14 80 6 76 5 62Z",gradient(20,60,"#eeae62","#b56a2d"),ink);
      for(const x of [22,40,58]) path("M"+x+" 32Q"+(x+12)+" 40 "+(x+8)+" 54","#ffe3ad",null); for(const x of [22,40,58]) path("M"+x+" 32Q"+(x+12)+" 40 "+(x+8)+" 54",null,"#ffe3ad",5);
      path("M56 95V72Q47 70 47 60Q47 48 60 49Q71 43 82 49Q95 48 95 60Q95 70 86 72V95Z","#ffecc4","#a65c28",4);
      for(const [x,y] of [[62,62],[74,58],[80,68],[68,76],[77,84]]) dot(x,y,1.8,"#e3bb80");
    },
    miód() {
      rect(18,30,64,64,14,gradient(30,64,"#ffc53a","#e88e14"),ink); path("M20 40V34Q20 30 26 30H74Q80 30 80 34V44Q76 54 72 44Q68 36 62 48Q58 62 53 48Q48 38 42 46Q36 56 31 46Q26 38 20 40Z","#ffdf7a");
      rect(22,14,56,17,5,red,ink); line(28,20,72,20,"#ff9c84",3); rect(28,58,44,27,5,cream,ink); at(33,55,.34,ART.pszczoła); path("M26 44V54",null,"#fff2c0",4);
    },
    gruszka() {
      path("M50 18C64 18 62 36 67 46C73 56 86 62 84 77C82 93 65 96 50 95C35 96 18 93 16 77C14 62 27 56 33 46C38 36 36 18 50 18Z",gradient(18,78,"#f1e65a","#a7c63b"),ink);
      path("M50 19Q49 10 56 4",null,"#80502c",5); path("M54 14Q66 0 82 10Q70 24 54 14Z","#58ad4a",ink); oval(31,66,5,10,"#fbfabf"); eyes(52,64,11); smile(52,73);
    },
    winogrona() {
      [4,5,4,3,2,1].forEach((n,row)=>{ for(let j=0;j<n;j++) { const x=50+(j-(n-1)/2)*17, y=31+row*12; dot(x,y,10,row%2?"#8751c4":"#7443b0","#472577"); dot(x-3,y-3,2.8,"#cbaaf0"); } });
      path("M50 24Q50 12 58 5",null,"#80502c",5); path("M50 22Q30 28 20 20Q26 16 22 8Q32 10 38 4Q46 10 50 22Z","#5fb24b",ink); path("M50 22Q38 14 28 14",null,"#3b7f35");
    },
    truskawka() {
      path("M50 96C24 84 6 58 12 38C18 22 40 22 50 30C60 22 82 22 88 38C94 58 76 84 50 96Z",gradient(24,72,"#ff6157","#d41f35"),ink);
      for(const [x,y] of [[28,46],[50,46],[72,46],[36,60],[64,60],[50,72],[38,75],[63,75],[50,86],[22,56],[79,56]]) oval(x,y,2,3.2,"#ffe08a");
      path("M50 30Q36 44 24 36Q30 30 18 24Q34 16 44 22L42 8Q52 10 54 22Q68 14 82 24Q70 30 76 36Q64 44 50 30Z","#4fae47",ink);
    },
    marchewka() {
      at(46,56,1.05,()=>{ for(const a of [-.55,0,.5]) at(0,-26,1,()=>path("M-5 2Q-12-14 0-30Q12-14 5 2Z","#58b24b","#2c7a3c"),a);
        path("M-19-22Q0-34 19-22Q17 18 0 46Q-17 18-19-22Z",gradient(-30,70,"#ff9b3c","#ef6b1c"),ink); path("M-17-8H-6M4-2H15M-12 12H-3M2 22H8",null,"#c9510f",3); },.62);
    },
    ryż() {
      path("M12 52Q14 18 50 16Q86 18 88 52Z","#fffef8",ink); for(let i=0;i<34;i++) { const x=18+(i*37)%66, y=48-((i*53)%26)*Math.sin((x-10)/80*Math.PI); at(x,y,1,()=>oval(0,0,4,1.9,"white","#c9c2ad",1),i*1.3); }
      path("M5 50H95Q92 84 68 92H32Q8 84 5 50Z","#3f8fd2",ink); path("M9 62Q20 54 31 62T53 62T75 62T92 62",null,cream,4); line(36,92,64,92,ink,4);
    },
    kanapka() {
      path("M5 48L45 13Q50 9 55 13L95 48Z","#b9702f",ink); path("M17 46L47 19.5Q50 17 53 19.5L83 46Z","#ffe3ad"); for(const [x,y] of [[50,27],[41,37],[59,35],[50,41],[32,42],[68,42]]) oval(x,y,2.2,1.2,"#e9bd7c");
      rect(5,78,90,13,5,"#f3c581",ink); path("M4 70Q14 86 24 76T44 76T64 76T82 76L96 70Z","#ff9fb0","#b4485c"); path("M6 66H94V73H82L73 84L64 73H42L33 83L24 73H6Z","#ffd044","#b9811d");
      for(const x of [9,37,65]) rect(x,60,26,8,4,"#ef4b3a","#a72c26"); path("M3 56Q8 69 18 62T34 62T50 62T66 62T82 62Q93 68 97 56Z","#6cc04c","#35803a"); rect(4,46,92,13,5,"#f3c581",ink);
    },
    // Pojazdy i maszyny
    ciężarówka() {
      rect(3,18,62,50,4,"#35a594",ink); for(const x of [16,29,42,55]) line(x,22,x,64,"#237f72",3); line(5,24,63,24,"#7fd8c6",3);
      path("M67 32H81Q87 32 89 38L97 54V70H67Z",red,ink); path("M72 38H81L88 53H72Z",sky,ink); rect(2,67,95,8,3,ink); dot(93,62,3,gold); for(const x of [18,40,82]) { dot(x,77,12,ink); dot(x,77,5.5,cream); }
    },
    żaglówka() {
      line(46,3,46,72,"#80502c",4); path("M42 8Q12 34 9 64H42Z","white",ink); path("M42 34H23Q17 44 14 52H42Z",red); path("M51 12Q84 34 90 64H51Z",gold,ink); path("M46 3L64 7L46 12Z",teal,ink,1.5);
      path("M8 70H92Q88 88 72 88H28Q12 88 8 70Z","#a4643a",ink); line(14,76,86,76,"#e0a566",4); path("M1 92Q13 82 25 92T50 92T75 92T99 92",null,"#2f9bdb",7);
    },
    skuter() {
      path("M66 22L76 66",null,ink,8); path("M66 22L76 66",null,"#cfd9df",4); path("M54 22H72L76 14",null,ink,5);
      path("M7 66Q8 44 30 44H48Q56 46 58 62H70L64 34Q76 28 80 40L85 58Q94 62 95 72Q84 62 72 72H38Q36 58 23 58Q12 58 7 66Z","#29a08d",ink); rect(16,36,36,10,5,ink);
      dot(75,34,5,gold,ink); dot(9,56,3,red); for(const x of [23,80]) { dot(x,78,14,ink); dot(x,78,6,cream); }
    },
    karetka() {
      path("M4 28Q4 22 10 22H62Q70 22 76 32L84 46L94 50Q97 52 97 58V74H4Z","white",ink); rect(4,58,93,8,0,red); path("M62 29Q68 30 72 38L76 46H56V29Z",sky,ink); rect(36,12,18,10,4,"#3a8fe0",ink); path("M28 14L22 8M62 14L68 8M45 7V2",null,"#3a8fe0",3);
      path("M24 30H32V38H40V46H32V54H24V46H16V38H24Z",red); line(4,75,97,75,ink,4); for(const x of [24,76]) { dot(x,77,12,ink); dot(x,77,5.5,"#ccd6dc"); } dot(94,56,2.5,gold);
    },
    komputer() {
      rect(8,8,84,58,7,ink); rect(14,14,72,46,3,gradient(14,46,"#bdeeff","#5cc3ee")); path("M14 60V50Q32 38 50 48T86 44V60Z","#74bf48"); dot(70,26,6,gold); path("M28 22V41L33 36.5L36.5 44L40.5 42L37 35L43.5 34.5Z","white",ink,1.8);
      path("M42 66H58L62 78H38Z","#aebcc6",ink); rect(6,80,70,14,4,"#dde5ea",ink); for(const y of [84.5,89.5]) for(let x=12;x<72;x+=7) line(x,y,x+3,y,"#7e909c",3); oval(88,87,7,8,"#dde5ea",ink); line(88,80,88,86,ink);
    },
    // Dom i podwórko
    płot() {
      path("M2 92Q50 84 98 92V97H2Z","#7cc653"); for(const y of [44,70]) rect(2,y,96,9,2,"#c98a4d",ink);
      for(let i=0;i<5;i++) { const x=4+i*19.5; path("M"+x+" 92V26L"+(x+7)+" 12L"+(x+14)+" 26V92Z","#e8b272",ink); dot(x+7,48,1.8,"#80502c"); dot(x+7,74,1.8,"#80502c"); line(x+4,34,x+4,42,"#fbdcae"); }
    },
    sklep() {
      rect(10,34,80,58,3,"#ffe3a8",ink); rect(17,54,40,26,2,sky,ink); for(const [x,t] of [[25,red],[34,"#7cc653"],[43,gold],[51,red]]) dot(x,75,5,t,ink,1.2); line(20,59,30,59,"white",3); rect(64,54,19,38,2,teal,ink); dot(68,74,2,gold);
      for(let i=0;i<6;i++) { const x=5+i*15; path("M"+(x+2)+" 26H"+(x+14)+"L"+(x+15)+" 42A7.5 7.5 0 0 1 "+x+" 42Z",i%2?cream:red,ink); } rect(20,6,60,20,4,"#3a7fc0",ink); label("SKLEP",50,16.5,14,"white",54);
    },
    schody() {
      path("M4 94V78H22V62H40V46H58V30H76V14H96V94Z","#d6955a",ink); for(const [x,y] of [[4,78],[22,62],[40,46],[58,30],[76,14]]) { rect(x-2,y-3,22,7,2,"#f3c287",ink); if(x>4) line(x+3,y+20,x+14,y+20,"#b87640"); }
      path("M12 75V50M48 43V18M84 11V4M8 54L88 2",null,ink,4);
    },
    zlew() {
      oval(34,42,17,17,"white",ink); oval(34,42,10,10,null,"#8fd0ee",2.5); rect(56,30,19,20,4,gold,ink); for(const [x,y,r] of [[48,43,7],[78,44,6],[17,45,6],[60,48,6]]) dot(x,y,r,"#f3fbff","#9fd3ea",1.5);
      line(64,24,64,40,"#4fb8ea",4); tube("M88 48V24Q88 11 76 11Q64 11 64 19","#b9c8d1",6); rect(58.5,19,11,6,2,"#dfe7ec",ink);
      path("M10 54H90L85 82Q84 90 76 90H24Q16 90 15 82Z","#c3d1d9",ink); rect(3,47,94,9,4,"#edf3f6",ink); line(23,64,26,80,"white",4); dot(50,74,4,"#8fa3af",ink);
    },
    wanna() {
      for(const [x,y,r] of [[18,40,9],[31,33,12],[47,37,11],[60,40,8]]) dot(x,y,r,"#f3fbff","#9fd3ea"); dot(38,12,5,null,"#7cc7ec"); dot(52,20,3.5,null,"#7cc7ec"); line(70,24,70,42,"#4fb8ea",4); tube("M88 46V24Q88 11 79 11Q70 11 70 19","#b9c8d1",5); rect(65,19,10,6,2,"#dfe7ec",ink);
      for(const x of [24,76]) path("M"+(x-6)+" 80L"+(x-3)+" 94H"+(x+5)+"L"+(x+7)+" 80Z",gold,ink); path("M7 50H93Q92 86 70 86H30Q8 86 7 50Z","#fdfefe",ink); path("M16 58Q18 74 30 78",null,"#cfe3ec",5); rect(3,43,94,10,5,"#e6f1f6",ink);
    },
    gąbka() {
      for(const [x,y,r] of [[22,30,9],[36,22,12],[53,27,9],[80,31,6]]) dot(x,y,r,"#f3fbff","#9fd3ea"); rect(6,66,88,18,8,"#4fae5a",ink); rect(6,34,88,40,10,"#ffd64f",ink);
      for(const [x,y,r] of [[20,48,5],[36,60,6],[50,45,4],[64,58,6],[80,48,5],[22,64,3],[51,66,3],[82,64,3.5],[34,44,2.5],[68,43,2.5]]) oval(x,y,r,r*.8,"#dfa325");
    },
    huśtawka() {
      path("M2 92Q50 84 98 92V97H2Z","#7cc653"); path("M6 92L20 12L34 92M66 92L80 12L94 92",null,ink,8); path("M6 92L20 12L34 92M66 92L80 12L94 92",null,"#3f8fd2",4.5); line(12,12,88,12,ink,10); line(13,12,87,12,red,6);
      path("M40 15L30 66M66 15L56 66",null,"#80502c",3.5); at(43,68,1,()=>rect(-20,-5,40,10,4,gold,ink),-.08); path("M74 50Q72 66 62 74M12 70Q14 60 20 54",null,"#a9bcc8",3);
    },
    fontanna() {
      path("M50 34V12M50 14Q34 2 28 42M50 14Q66 2 72 42M34 58Q18 54 16 74M66 58Q82 54 84 74",null,"#4fb8ea",5); for(const [x,y] of [[20,30],[80,30],[8,58],[92,58],[50,4]]) oval(x,y,2.5,4,"#4fb8ea");
      rect(44,56,12,24,2,"#a9bac5",ink); path("M24 42H76Q72 58 58 58H42Q28 58 24 42Z","#c6d3da",ink); oval(50,42,26,5,sky,ink); rect(45,30,10,12,3,"#a9bac5",ink); path("M5 76H95L88 95H12Z","#c6d3da",ink); oval(50,76,45,7,sky,ink); for(const x of [28,50,72]) line(x,86,x,92,"#8fa3af",3);
    },
    // Rzeczy
    młot() {
      at(47,54,.92,()=>{ rect(-6,-26,12,72,5,"#c98645",ink); line(-2,-4,-2,38,"#e9b67c",3); rect(-32,-46,64,27,6,"#8ea3b3",ink); rect(-32,-46,12,27,4,"#6d8394",ink); rect(20,-46,12,27,4,"#6d8394",ink); line(-15,-40,15,-40,"#d5e0e7",4); },.6);
    },
    lina() {
      const w="#e0ad66"; tube("M78 66Q96 72 91 86Q84 95 72 90",w,8); for(let i=0;i<4;i++) { const y=72-i*13; oval(48,y,36,15,null,ink,13); oval(48,y,36,15,null,w,9); for(let a=0;a<14;a++) { const t=a*Math.PI/7; at(48+36*Math.cos(t),y+15*Math.sin(t),1,()=>line(-2.5,-3.5,2.5,3.5,"#a8733a",2)); } }
    },
    trąbka() {
      tube("M10 44H62",gold,7); tube("M24 44Q14 68 34 68H58Q74 68 66 46",gold,7,"butt"); path("M60 40Q80 38 94 16V74Q80 50 60 49Z","#ffd95a",ink); oval(94,45,4,29,"#e2941f",ink); rect(4,38,8,12,2,"#dfe7ec",ink);
      for(const x of [32,43,54]) { rect(x-4,32,8,44,3,"#ffe07a",ink); line(x,32,x,24,ink,3); rect(x-5,19,10,6,2,"#dfe7ec",ink); }
    },
    konewka() {
      tube("M28 46Q2 44 10 66Q16 80 28 74","#1f8f80",6); tube("M34 34Q52 8 68 34","#1f8f80",6); path("M66 74L86 40L92 44L74 88Z","#35b09d",ink); at(89,37,1,()=>rect(-11,-5,22,10,4,gold,ink),.55); path("M26 36H72L76 92H22Z","#35b09d",ink); oval(49,36,23,6,"#1f6f65",ink); line(32,48,30,80,"#8fe0d2",5);
      star(52,66,11,"#ffe14d"); for(const [x,y] of [[96,54],[90,60],[97,66]]) oval(x,y,2,3.6,"#4fb8ea");
    },
    skarbonka() {
      const g="#ff9db4"; path("M88 54Q99 50 94 42Q88 40 90 48",null,ink,3); for(const x of [30,66]) rect(x,74,13,19,4,"#f27f9c",ink); oval(52,58,39,28,g,ink); path("M22 40L20 22L38 32Z","#f27f9c",ink); rect(6,50,18,20,8,"#f27f9c",ink); for(const x of [12,18]) oval(x,60,1.7,3,"#9e3355"); eyes(34,50,0); path("M22 72Q28 78 36 74",null,ink,2.4);
      dot(58,19,14,gold,"#a86a17",3); label("1",58,20,17,"#a86a17"); rect(42,28,32,7,3,ink); path("M41 36H75V42H41Z",g); oval(70,48,10,5,"#ffc6d3");
    },
    globus() {
      tube("M26 10A41 41 0 0 0 78 80","#c07a3c",5); inside(54,43,33,33,"#46b5ea",()=>{ path("M30 14Q50 8 52 22Q46 30 38 34Q42 46 34 48Q22 42 20 28Z","#74bf48"); path("M44 50Q58 46 58 58Q54 70 48 76Q42 64 44 50Z","#74bf48"); path("M64 18Q86 16 90 34Q86 48 78 44Q72 36 66 38Q60 28 64 18Z","#74bf48"); path("M72 56Q82 52 84 60Q78 68 70 64Z","#74bf48"); oval(40,20,9,5,"#a7e3fb99"); });
      line(54,78,54,90,ink,8); line(54,78,54,90,"#c07a3c",4); path("M32 96Q34 87 54 87Q74 87 76 96Z","#c07a3c",ink); dot(27,10,3,gold,ink); dot(79,80,3,gold,ink);
    },
    zegarek() {
      path("M34 26L38 2H62L66 26ZM34 74L38 98H62L66 74Z","#3f8fd2",ink); for(const y of [8,15,85,92]) dot(50,y,1.8,ink); rect(79,44,8,12,2,gold,ink); dot(50,50,32,gold,ink); dot(50,50,25,"#fffdf1",ink);
      for(let i=0;i<12;i++) at(50,50,1,()=>line(0,i%3?20:17,0,22,ink,i%3?2:3),i*Math.PI/6); path("M50 34V50L60 56",null,ink,4); dot(50,50,3.5,red);
    },
    bombka() {
      path("M4 14Q50 0 96 16",null,"#80502c",4); for(let i=0;i<13;i++) for(const s of [-1,1]) { const x=8+i*7, y=12-Math.sin(i/12*Math.PI)*6; line(x,y,x-5,y+s*9+3,i%2?"#2f8f4f":"#49ad55",3); }
      path("M50 24Q42 12 50 10Q58 12 50 24",null,ink,2.5); const g=c.createRadialGradient(36,46,2,50,60,36); g.addColorStop(0,"#ff9d92"); g.addColorStop(.5,"#e8303c"); g.addColorStop(1,"#9d1430");
      inside(50,61,35,35,g,()=>{ path("M10 62L20 54L30 62L40 54L50 62L60 54L70 62L80 54L90 62",null,gold,5); for(const x of [26,42,58,74]) dot(x,72,3,cream); }); rect(41,21,18,9,2,gold,ink); oval(35,45,5,8,"#ffe5df");
    },
    // Niebo i przyroda
    planeta() {
      star(12,18,7,gold); star(88,82,6,gold); dot(86,14,2.5,gold); dot(14,84,2.5,gold);
      at(50,50,1,()=>{ tube("M-45 0A45 14 0 0 1 45 0","#f3c14c",6,"butt"); inside(0,0,29,29,gradient(-29,58,"#ffb27a","#e0633f"),()=>{ line(-30,-13,30,-13,"#ffd2a0",6); line(-30,10,30,10,"#b9452f",5); oval(10,-2,6,4,"#c9573a"); }); tube("M-45 0A45 14 0 0 0 45 0","#f3c14c",6,"butt"); },-.32);
    },
    noc() {
      within("M5 14Q5 6 13 6H87Q95 6 95 14V86Q95 94 87 94H13Q5 94 5 86Z",gradient(6,88,"#141d55","#4357a8"),()=>{
        path("M72 14A17 17 0 1 0 88 36Q70 40 72 14Z","#ffe27a"); for(const [x,y,r] of [[18,20,5],[36,30,4],[20,44,3.5],[48,16,3.5],[52,44,4],[84,54,3.5]]) star(x,y,r,"#fff1a8");
        path("M0 80Q30 64 56 76T100 72V100H0Z","#1c2f4f"); path("M22 80V62L36 50L50 62V80Z","#2b2447"); rect(31,64,10,10,1,"#ffd34d"); path("M60 82V68L70 59L80 68V82Z","#352a55"); rect(66,70,8,8,1,"#ffd34d");
      });
    },
    błyskawica() {
      path("M56 34L26 66H45L34 97L74 55H54L68 34Z","#ffd62e",ink,3); cloud(50,34,1.16,"#4c5d72"); cloud(50,29,1.1,"#7e91a6"); path("M28 26Q32 14 46 16",null,"#b9c7d4",4);
    },
    choinka() {
      rect(20,82,17,14,2,"#3f8fd2",ink); line(28,82,28,96,gold,3); rect(64,80,20,16,2,red,ink); line(74,80,74,96,cream,3); tree(50,92,1.26); star(50,12,11,"#ffe14d");
      for(const [x,y,t] of [[42,36,red],[58,42,gold],[36,56,"#58aee6"],[52,60,red],[66,62,gold],[30,75,gold],[46,78,"#58aee6"],[63,79,red]]) dot(x,y,4.2,t,ink,1.3);
    },
    lód() {
      oval(50,89,42,8,"#a9e4fa"); path("M50 8L90 27L50 46L10 27Z","#e9fbff",ink); path("M10 27L50 46V92L10 71Z","#a6e0f7",ink); path("M90 27L50 46V92L90 71Z","#74c8ee",ink); path("M20 40V62M27 44V56",null,"white",5); path("M60 72L72 60L70 50L80 42",null,"#d6f4ff",3); path("M36 24L50 17L58 21",null,"white",4);
    },
    // Do głosek
    ananas() {
      for(const [a,h] of [[-1.05,20],[1.05,20],[-.6,28],[.6,28],[-.22,33],[.22,33]]) at(50,37,1,()=>path("M-6 2Q-10 "+-h*.55+" 0 "+-h+"Q10 "+-h*.55+" 6 2Z","#55b04a",ink),a);
      inside(50,65,25,32,gradient(33,64,"#ffd650","#ea9421"),()=>{ for(let x=-46;x<90;x+=13) { line(x,30,x+72,102,"#b8691c"); line(x+72,30,x,102,"#b8691c"); } });
    },
    arbuz() {
      inside(41,42,37,35,"#69b84f",()=>{ for(const [x,d] of [[12,-14],[27,-6],[43,2],[59,10],[73,16]]) path("M"+(41+(x-41)*.3)+" 6Q"+(x+d)+" 42 "+(41+(x-41)*.3)+" 80",null,"#2f7f3a",7); });
      path("M12 55H97Q95 97 55 97Q14 97 12 55Z","#3f9447",ink); path("M18 55H91Q88 90 55 90Q21 90 18 55Z","#eef6c9"); path("M22 55H87Q84 85 55 85Q25 85 22 55Z",gradient(55,30,"#ff6a5c","#e42f3e"));
      for(const [x,y,a] of [[35,63,.3],[47,69,.1],[62,69,-.1],[74,63,-.3],[43,78,.2],[55,79,0],[67,77,-.2]]) at(x,y,1,()=>oval(0,0,1.9,3.2,ink),a); line(12,55,97,55,ink);
    },
    deszcz() {
      for(const [x,y] of [[20,66],[36,62],[52,66],[68,62],[82,68],[28,80],[44,78],[60,82],[75,80],[36,93],[53,95],[68,94]]) path("M"+(x+3)+" "+(y-9)+"Q"+(x-6)+" "+(y+1)+" "+(x-1)+" "+(y+3)+"Q"+(x+5)+" "+(y+3)+" "+(x+3)+" "+(y-9)+"Z","#38a5ea","#1f74b5",1.4);
      cloud(50,40,1.14,"#55687c"); cloud(50,35,1.1,"#94a9bb"); path("M27 31Q31 18 46 20",null,"#c6d4de",4);
    },
    flet() {
      at(44,55,1,()=>{ path("M-4-48Q0-51 4-48L7-33H-7Z","#8a4f2b",ink); rect(-7,-33,14,62,3,"#ecc583",ink); line(-3.5,-20,-3.5,18,"#fdeac6",2.5); rect(-3,-27,6,5,1,ink);
        for(let i=0;i<6;i++) dot(1,-13+i*6.4,2.2,ink); rect(-9,23,18,7,2,"#8a4f2b",ink); path("M-7 30H7L11 46H-11Z","#8a4f2b",ink); },.72);
      for(const [x,y,s] of [[22,26,1],[80,74,.85]]) at(x,y,s,()=>{ path("M4 4V-15L15-11V-5L4-9",ink); line(4,4,4,-15,ink,2.5); oval(0,5,5.4,4,ink); });
    },
    foka() {
      path("M3 88Q8 79 30 80H72Q94 79 98 88Q92 98 50 98T3 88Z","#e6f8ff","#74bfe4"); path("M22 82C8 82 1 72 3 63Q14 64 22 71Q32 60 47 58C45 34 48 11 67 11C87 11 91 32 86 46C83 60 86 74 76 84Q62 91 42 87Z","#90a8bc",ink);
      path("M59 55C55 68 57 80 64 86Q76 83 80 68L82 52Q70 60 59 55Z","#dbe6ed"); path("M53 68Q36 72 30 90Q48 95 60 80Z","#768fa5",ink);
      eyes(68,30,9); oval(69,43,13,9,"#dbe6ed"); oval(69,38,5,3.4,ink); smile(69,43); for(const s of [-1,1]) for(const k of [0,4]) line(69+s*9,43+k,69+s*21,41+k*2,ink,1.4);
    },
    fotel() {
      for(const x of [17,74]) rect(x,84,9,12,2,"#80502c",ink); path("M20 62V28Q20 7 50 7T80 28V62Z","#a274d6",ink); for(const [x,y] of [[37,27],[63,27],[50,40]]) { dot(x,y,2.4,"#6b41a0"); path("M"+(x-7)+" "+(y-5)+"L"+x+" "+y+"L"+(x+7)+" "+(y-5),null,"#8455be"); }
      rect(18,70,64,17,4,"#8455be",ink); rect(21,55,58,19,7,"#c19aec",ink); for(const x of [5,75]) { rect(x,43,20,45,9,"#9564cc",ink); path("M"+(x+5)+" 54Q"+(x+5)+" 48 "+(x+11)+" 48",null,"#d3b6f2",3); }
    },
    igloo() {
      path("M0 86Q24 78 50 82T100 86V96Q50 100 0 96Z","#dff4fd","#9fd3ea"); within("M6 86C6 38 24 14 50 14S94 38 94 86Z",gradient(14,72,"#ffffff","#b4def2"),()=>{
        for(const [y,d] of [[34,7],[52,9],[70,8]]) path("M0 "+(y+d)+"Q50 "+(y-d)+" 100 "+(y+d),null,"#6fb3d3",2.4);
        for(const [x,y,h] of [[42,14,16],[60,14,17],[26,34,17],[50,30,17],[73,34,18],[17,56,17],[36,48,16],[64,48,16],[84,56,16],[24,72,16],[78,72,16]]) line(x,y,x+(x-50)*.08,y+h,"#6fb3d3",2.4); });
      path("M29 92V72A21 22 0 0 1 71 72V92Z","#cdebf8",ink); path("M38 92V74A12 13 0 0 1 62 74V92Z","#27435e",ink); path("M31 80H38M31 68L39 71M43 52L46 61M57 52L54 61M69 68L61 71M69 80H62",null,"#6fb3d3",2);
    },
    igła() {
      path("M70 19C46 2 20 12 22 32S58 44 54 62S20 66 14 82S26 98 38 92",null,"#8f1d13",6.5); path("M70 19C46 2 20 12 22 32S58 44 54 62S20 66 14 82S26 98 38 92",null,red,3.8);
      at(57,53,1,()=>{ path("M-5-40Q-5-49 0-49T5-40L3.4 26L0 48L-3.4 26Z","#d5e0e7",ink); oval(0,-37,1.7,6.5,"#fffef8",ink,1.8); line(-1.4,-24,-1,22,"white",1.6); },.42); path("M70 19Q76 22 79 28",null,red,3.8);
    },
    indyk() {
      for(let i=0;i<9;i++) at(50,62,1,()=>{ oval(0,-32,9.4,16,["#a4532a","#e6a03a","#c96f2e"][i%3],ink); oval(0,-42,4.2,3.8,"#fff0c9"); },(i-4)*.38);
      path("M40 82V96M33 96H45M60 82V96M55 96H67",null,"#e7932c",4); oval(50,67,25,23,"#8a4a2a",ink); for(const s of [-1,1]) at(50,68,1,()=>{ c.scale(s,1); path("M14-12Q32-4 24 16Q12 12 14-12Z","#6b3519",ink); });
      path("M42 50Q42 34 50 34T58 50L60 62H40Z","#c98d6b",ink); dot(50,33,13,"#dca17d",ink); eyes(50,30,6); path("M45 36H55L50 44Z",gold,ink); path("M55 38Q62 42 58 52Q52 50 55 38Z",red,ink,1.6);
    },
    ogień() {
      path("M52 3C54 20 78 30 80 56C81 76 68 88 50 88S19 76 20 56C21 44 30 40 28 24Q38 27 40 36Q50 24 52 3Z",gradient(5,82,"#ff5a36","#ff9a2e"),ink); path("M53 34C56 47 68 52 67 67Q65 84 50 84T33 67C33 57 41 53 40 43Q46 46 47 51Q52 44 53 34Z","#ffc93c"); path("M50 58Q59 67 57 76Q54 83 49 83T42 75Q42 66 50 58Z","#fff5c4");
      for(const a of [.2,-.2]) at(50,89,1,()=>{ rect(-38,-5,76,11,5,"#9a5b33",ink); line(-28,-1,20,-1,"#c98645"); dot(34,.5,4,"#e9b67c",ink); },a);
    },
    okno() {
      rect(12,6,76,80,3,"#c07a42",ink); within("M20 14H80V78H20Z",gradient(14,64,"#8fdcf7","#dff6ff"),()=>{ dot(68,27,8,gold); path("M10 78Q28 52 50 66T92 60V84H10Z","#74bf48"); cloud(38,34,.34,"white"); });
      rect(47,14,6,64,0,"#dc9a5c",ink); rect(20,45,60,6,0,"#dc9a5c",ink); dot(57,56,2.4,gold,ink,1.4); for(const s of [-1,1]) at(50,14,1,()=>{ c.scale(s,1); path("M31 0H12Q14 26 31 40Z","#ff9db0",ink); path("M25 2Q26 18 31 28M19 2Q21 16 28 28",null,"#e0607c",1.8); });
      rect(15,8,70,6,3,"#80502c",ink); rect(5,84,90,9,3,"#dc9a5c",ink);
    },
    oko() {
      path("M12 26Q48-4 90 22Q50 10 12 26Z","#7a4326",ink); for(const [x,y,X,Y] of [[14,44,7,36],[27,34,21,25],[42,29,39,19],[58,29,61,19],[73,34,79,25],[86,44,93,36]]) line(x,y,X,Y,ink,3.4);
      within("M4 56Q50 4 96 56Q50 100 4 56Z","white",()=>{ dot(50,54,22,"#2f8fd0",ink); for(let i=0;i<16;i++) at(50,54,1,()=>line(0,12,0,19,"#7cc7f2",2),i*Math.PI/8); dot(50,54,11,ink); dot(57,46,5.5,"white"); dot(44,62,2.4,"white"); }); path("M4 56Q50 4 96 56",null,ink,5); path("M4 56Q-1 60 4 64Q10 62 10 59Z","#ffb3a6",ink,1.6);
    },
    ołówek() {
      path("M18 87Q32 99 46 90T72 92T94 88",null,"#7d8894",3.4); at(54,46,1,()=>{ rect(-10,-47,20,14,5,"#ff8fa3",ink); rect(-10,-35,20,9,1,"#c3d1d9",ink); line(-9,-30.5,9,-30.5,"#8fa3af"); rect(-10,-26,20,48,0,"#ffc933",ink); rect(-3.5,-25,7,46,0,"#ffe07a"); line(-3.5,-26,-3.5,22,"#d9961c"); line(3.5,-26,3.5,22,"#d9961c");
        path("M-10 22L-6.5 26L-3.5 22L0 26L3.5 22L6.5 26L10 22L0 51Z","#f7dcb0",ink); path("M-4 39.5H4L0 51Z",ink); },.72);
    },
    robot() {
      line(50,16,50,7,ink,4); dot(50,7,4.6,red,ink); for(const x of [21,73]) rect(x,24,6,13,2,gold,ink); rect(26,15,48,32,8,"#b4c7d3",ink); rect(32,21,36,13,6,"#243846"); for(const x of [41,59]) dot(x,27.5,4.4,"#8dff7a"); rect(39,38,22,5,2.5,cream,ink,1.6); for(const x of [44,50,56]) line(x,38,x,43,ink,1.4);
      tube("M24 57Q8 58 10 72","#8fa8b8",7); tube("M76 57Q92 58 90 72","#8fa8b8",7); for(const x of [10,90]) path("M"+(x-7)+" 84Q"+(x-9)+" 72 "+x+" 72T"+(x+7)+" 84L"+(x+3)+" 80H"+(x-3)+"Z","#eb4e32",ink); for(const x of [31,56]) { rect(x,80,13,13,2,"#8fa8b8",ink); rect(x-3,90,19,7,3,ink); }
      rect(24,49,52,34,7,"#53a9d8",ink); rect(31,56,20,13,2,cream,ink); path("M33 65L38 60L42 65L48 58",null,red,2.4); for(const [x,t] of [[59,red],[69,gold]]) dot(x,60,3.8,t,ink,1.6); for(const x of [34,42,50,58,66]) line(x,75,x+4,75,"#1f6f9c",3);
    },
    ucho() {
      path("M28 62C10 40 20 5 55 5C90 6 92 44 74 60C64 69 68 80 58 91C48 100 32 96 31 82C31 74 33 69 28 62Z","#ffc793",ink,3); path("M33 40C34 16 72 12 76 36C78 50 64 52 61 63",null,"#cf7f4f",5); path("M43 46C46 32 62 30 62 41C62 51 48 52 46 62C45 70 53 72 50 80",null,"#cf7f4f",5); path("M47 57Q55 52 56 61Q54 69 48 66Z","#a8573a"); path("M27 30Q32 16 44 12",null,"#ffe3c6",4);
    },
    ul() {
      rect(8,86,84,7,2,"#b9733e",ink); for(const x of [16,76]) rect(x,92,8,7,1,"#80502c",ink); [[10,30],[24,50],[39,65],[54,74],[70,78]].forEach(([y,w],i)=>{ rect(50-w/2,y,w,17,8,i%2?"#f2b63c":"#ffd062",ink); line(50-w/2+10,y+6,50+w/2-16,y+6,i%2?"#ffd98a":"#ffe9b0",3); });
      path("M41 87V77A9 9 0 0 1 59 77V87Z",ink); for(const [x,y,s,k] of [[76,8,.24,1],[24,36,.2,-1],[66,60,.17,1]]) at(x,y,s,()=>{ c.scale(k,1); ART.pszczoła(); });
    },
    usta() {
      path("M3 46Q24 18 40 24Q50 28 50 28Q50 28 60 24Q76 18 97 46Q80 88 50 88T3 46Z",gradient(22,66,"#f5475a","#c81f3f"),ink); within("M15 47Q34 40 50 43Q66 40 85 47Q74 69 50 69T15 47Z","#6d1527",()=>{ rect(15,38,70,17,0,"white"); for(let x=22;x<84;x+=9.4) line(x,38,x,55,"#c5d0d6",1.6); oval(50,71,18,10,"#ff8d9c"); });
      path("M15 47Q34 40 50 43Q66 40 85 47",null,ink); path("M32 78Q50 84 66 78",null,"#ff9aa6",4); path("M24 37Q32 30 40 32",null,"#ff9aa6",3);
    },
    zamek() {
      const w="#cdd3da"; for(const [x,f] of [[19,"#3f8fd2"],[81,"#3f8fd2"],[50,gold]]) { const y=x===50?4:14; line(x,y,x,y+12,ink,2.4); path("M"+x+" "+y+"L"+(x+11)+" "+(y+3.5)+"L"+x+" "+(y+7)+"Z",f,ink,1.5); }
      rect(38,30,24,30,0,"#e2e6eb",ink); path("M35 31L50 14L65 31Z",red,ink); rect(26,54,48,38,0,w,ink); for(const x of [28,40,52,64]) rect(x-2,48,8,8,0,w,ink); rect(27,55,46,5,0,w); for(const x of [6,68]) { rect(x,42,26,50,0,"#e2e6eb",ink); path("M"+(x-3)+" 43L"+(x+13)+" 23L"+(x+29)+" 43Z",red,ink); path("M"+(x+9)+" 61V54A4 4 0 0 1 "+(x+17)+" 54V61Z",ink); path("M"+(x+4)+" 72H"+(x+11)+"M"+(x+14)+" 80H"+(x+21)+"M"+(x+4)+" 87H"+(x+10),null,"#a7b0ba",2.4); }
      path("M46 46V41A4 4 0 0 1 54 41V46Z",ink); path("M39 92V76A11 11 0 0 1 61 76V92Z","#80502c",ink); for(const x of [45,50,55]) line(x,68,x,92,ink,1.6); rect(2,91,96,5,2,"#74bf48",ink);
    },
    zebra() {
      within("M18 97C14 64 24 38 45 25L46 7L59 19C74 26 86 45 93 61C97 71 89 81 79 77C70 73 63 69 57 67C57 79 65 87 69 97Z","#fdfefe",()=>{ for(const d of ["M10 90Q36 80 62 92L58 84Q36 72 12 80Z","M16 70Q38 64 58 76L56 68Q40 54 18 60Z","M22 50Q42 48 54 62L58 56Q46 38 28 40Z","M40 28Q52 34 54 50L60 50Q62 34 50 24Z","M56 18Q66 30 64 46L69 44Q72 32 62 18Z","M72 30Q78 40 73 54L78 53Q84 44 78 34Z"]) path(d,ink); oval(87,71,13,11,"#56636f"); });
      path("M45 25L46 7L59 19Q56 26 52 30Q30 46 28 97H10C8 62 22 36 45 25Z","#3b4754",ink); for(const [x,y,X,Y] of [[12,84,28,84],[14,66,30,68],[20,50,35,54],[31,36,43,43]]) line(x,y,X,Y,"white",4); path("M49 21L49 12L56 19Z","#ffb3a6"); oval(66,42,6.4,6.6,"white"); oval(67,42,3.8,5,ink); dot(68,40,1.35,"white"); oval(88,66,1.9,2.7,ink); path("M80 76Q86 73 91 75",null,ink);
    },
    żółw() {
      path("M8 72L-1 80L13 78Z","#a3d160",ink); for(const x of [20,58]) path("M"+x+" 68H"+(x+17)+"L"+(x+19)+" 86Q"+(x+10)+" 92 "+(x+1)+" 87Z","#a3d160",ink); path("M72 74Q74 40 86 38Q99 38 98 52Q97 62 88 65Q86 74 80 77Z","#a3d160",ink); eyes(88,48,0); path("M87 57Q92 59 96 55",null,ink);
      within("M6 70C8 34 26 20 46 20S82 34 84 70Z",gradient(20,50,"#6cb04a","#3f7f38"),()=>{ path("M46 28L61 38V54L46 64L31 54V38Z","#9ccc5a",ink); path("M46 28V16M61 38L76 28M61 54L78 64M46 64V74M31 54L14 64M31 38L18 28",null,ink); }); rect(3,66,84,9,4,"#d9b152",ink);
    },
    // Z Pociągu
    auto() {
      path("M7 67V46L22 42L34 21H66L80 42L94 46V67Z",red,ink); path("M30 42L38 26H62L73 42Z",sky,ink); line(50,26,50,42,ink);
      for(const x of [24,76]) { dot(x,69,12,ink); dot(x,69,6,cream); }
    },
    balon() {
      path("M50 66Q29 81 53 83Q70 86 52 96",null,ink); path("M50 62L44 73H56Z",red,ink);
      oval(50,36,29,32,gradient(5,63,"#ff9669","#e12950"),ink); oval(37,21,6,9,cream); eyes(51,39); smile(51,46);
    },
    buda() {
      path("M13 44L50 12L87 44V89H13Z","#d68741",ink); for(const y of [51,63,75]) line(14,y,86,y,"#a55325");
      path("M30 89V62A20 20 0 0 1 70 62V89Z",ink); at(25,41,.5,()=>pet("dog")); path("M4 45L50 7L96 45L90 53L50 20L10 53Z",red,ink);
    },
    dym() {
      rect(27,62,32,33,2,"#bb5a37",ink); rect(22,56,42,11,2,red,ink);
      for(const [x,y,r] of [[42,49,6],[49,39,9],[41,27,13],[60,20,16],[78,15,11]]) dot(x,y,r,"#778999");
    },
    las() { oval(50,84,48,9,"#a7d764"); tree(23,87,.9); tree(76,87,.95); tree(49,92,1.26); },
    namiot() {
      path("M3 80L34 16L74 22L98 85L63 90Z","#ffa93c",ink); path("M3 80L34 16L63 90Z","#ffda6d",ink); path("M19 82L34 41L48 86Z",ink);
      line(34,16,34,5,ink,3); path("M34 5L53 11L34 17Z",red,ink);
    },
    nos() {
      path("M36 13Q39 47 21 57C0 76 29 88 40 82Q50 92 60 82C71 88 100 76 79 57Q61 47 64 13","#ffbd8b","#ac593b",3);
      oval(33,76,8,4,"#9c4939"); oval(67,76,8,4,"#9c4939"); oval(50,64,17,12,"#ff9576"); oval(45,59,7,3,"#ffe7c6");
    },
    nuta() {
      for(let i=0;i<5;i++) line(4,28+i*11,96,28+i*11,"#bcc9c3");
      path("M35 73V26L77 13V61",null,ink,7); path("M35 24L77 12V28L35 40Z",ink); oval(24,75,15,11,red,ink); oval(66,63,15,11,teal,ink);
    },
    pająk() {
      line(50,0,50,43,ink); for(const side of [-1,1]) at(50,53,1,()=>{ c.scale(side,1); path("M14-7L28-26L44-17M17 0L34-9L46 3M17 6L34 11L43 25M12 12L23 24L21 37",null,ink,5); });
      dot(50,54,23,"#64528c",ink); for(const x of [41,59]) { dot(x,50,8,"white"); dot(x,51,4,ink); } path("M43 63Q50 70 57 63",null,cream,3);
    },
    pudełko() {
      path("M12 31L50 12L88 31V73L50 92L12 73Z","#df944d",ink); path("M12 31L50 49L88 31L50 12Z","#ffcd89",ink); path("M50 49V92L88 73V31Z","#b8703d",ink);
      path("M28 22L66 41V59L77 54V36L39 17","#ffe3ac"); line(21,65,41,74,ink,3);
    },
    rzeka() {
      path("M3 52L24 15L46 39L65 8L96 51Z","#6399ac"); path("M51 25L65 8L82 31L66 24L61 29Z",cream); rect(3,46,94,44,5,"#84c851");
      path("M49 44C-11 54 93 58 7 90H78C109 57 16 59 57 44Z","#279eda"); path("M49 51Q91 62 47 78",null,"#a3ebff",3); tree(83,61,.49); tree(16,68,.4);
    },
    szal() {
      path("M22 30L15 85L37 89L49 38M52 34L64 81L85 75L76 30","#f55845",ink); for(let i=0;i<4;i++) { line(17+i*6,86+i,15+i*6,94+i,red,3); line(64+i*6,81-i*2,66+i*6,89-i*2,red,3); }
      path("M20 59L41 63M60 60L80 55",null,gold,9); rect(11,14,78,32,14,red,ink); for(let x=23;x<85;x+=16) line(x,18,x-5,41,gold,5);
    },
    mama:()=>drawParent(true),
    tata:()=>drawParent(false),
    kot:()=>pet("cat"),
    pies:()=>pet("dog"),
    lis:()=>pet("fox"),
    świnka:()=>pet("pig"),
    mysz:()=>pet("mouse"),
    koza:()=>pet("goat"),
    lama:()=>pet("llama"),
    papuga:()=>bird(red,sky,teal,gold,true),
    kanarek:()=>bird("#ffdb44",gold,gold,"#ef862c"),
    balerina:()=>girl(true),
    kura() {
      path("M36 72L31 91H20M56 72L58 91H48",null,"#e7932c",4);
      path("M25 46Q6 21 5 41Q3 64 26 66","#388077",ink);
      for(let i=0;i<3;i++) dot(53+i*10,17,8,red);
      path("M14 51Q36 53 44 30Q56 8 75 23Q87 32 80 54Q76 86 40 80Q20 77 14 51",cream,ink);
      path("M80 34L95 41L80 47Z",gold,ink); dot(68,34,4,ink); oval(76,52,5,8,red);
      path("M24 54Q63 38 57 58Q48 78 24 54","#ffbf52",ink);
    },
    dom() {
      rect(63,15,12,32,1,"#b35b42",ink); rect(14,39,72,52,3,"#ffda88",ink);
      path("M4 42L50 5L96 42L89 50L50 21L11 50Z",red,ink);
      rect(25,57,20,34,3,"#995038",ink);dot(40,74,2,gold);
      rect(55,56,21,21,2,sky,ink);line(65,57,65,76,cream);line(56,66,75,66,cream);
    },
    chmura() { cloud(50,56,1.15,"#75c3e3");cloud(50,51,1.12,"#c6ecff");eyes(50,48);smile(50,55); },
    rower() {
      for(const x of [23,77]) {dot(x,64,19,null,ink,5);dot(x,64,4,teal);}
      path("M23 64L38 36H66L47 64H23M47 64L34 25M77 64L62 20",null,red,5);
      path("M25 25H41M56 19H72M47 64L53 72H60",null,ink,5);
      dot(47,64,6,gold,ink);
    },
    łopata() {
      path("M42 61L72 31",null,"#a66334",9);
      path("M69 34Q53 19 70 6L94 30Q83 48 69 34Z",null,red,7);
      path("M29 43L58 72Q39 96 10 92Q7 60 29 43Z","#8fc0cf",ink);line(42,59,24,77,ink,3);
    },
    woda() {
      path("M50 5C42 23 15 48 18 65C22 104 78 104 82 65C85 48 58 23 50 5Z","#38bff0","#147bb3",3);
      path("M29 60Q29 49 40 38",null,"white",6); eyes(52,62); smile(52,73);
    },
    zegar() {
      dot(50,50,44,red,ink);dot(50,50,37,"#fffdf1",ink);
      for(let i=0;i<12;i++) at(50,50,1,()=>line(0,29,0,33,ink,3),i*Math.PI/6);
      path("M50 25V50L69 60",null,ink,5);dot(50,50,5,red);
    },
    jagoda() {
      path("M48 34Q45 7 15 8Q18 32 48 34Q67 5 85 12Q82 33 48 34","#74bf48",teal);
      dot(50,58,34,gradient(20,73,"#8897ea","#383483"),ink);
      star(50,39,12,"#302768");oval(31,53,5,8,"#d9deff");
    },
    malina() {
      for(let i=0;i<5;i++) for(let j=0;j<5-i;j++) {
        const x=50+(j-(4-i)/2)*15, y=33+i*13;
        dot(x,y,11,"#de2758","#9f2347");dot(x-3,y-3,3,"#ff859a");
      }
      path("M50 24Q22 0 15 26Q33 20 47 30L36 42L54 33Q66 19 84 23Q75 5 54 18L60 5","#459548","#27734c",3);
    },
    kubek() {
      oval(75,49,19,18,cream,ink,5);oval(75,49,15,13,null,"#399dd2",6);
      path("M9 29H75Q78 83 48 84H37Q8 80 9 29Z","#4ab4e9",ink);
      oval(42,29,33,8,cream,ink);oval(42,31,26,5,"#944c35");star(43,58,14,"#ffdf55");
    },
    szkoła() {
      rect(9,43,82,46,3,"#ffd77c",ink);
      for(const x of [16,71]) for(const y of [51,69]) rect(x,y,13,12,2,sky,ink);
      rect(33,28,34,61,2,"#fff1c8",ink);
      path("M24 33L50 10L76 33Z",red,ink);
      dot(50,46,9,"white",ink);path("M50 40V46L55 48",null,ink);
      rect(40,62,20,27,3,teal,ink);line(50,62,50,89,ink,2);
    },
    buty() { for(const [x,y,t] of [[1,-13,"#379dd2"],[15,19,red]]) at(x,y,.88,()=>shoe(t)); },
    dłoń() {
      path("M31 92V79Q16 65 8 47Q7 34 19 41L28 50V21Q30 9 40 19V11Q47 1 54 11V17Q62 5 68 18V29Q80 18 82 32V59Q82 72 71 80V92Z","#ffc18a",ink,3);
      for(const [x,y] of [[40,18],[54,16],[68,27]]) line(x,y,x,42,ink,2);
      path("M28 50Q50 52 50 71",null,"#bd693a",3);
    },
    sowa() {
      path("M15 14L32 24Q50 18 68 24L85 14Q80 33 86 54Q89 92 50 92Q11 92 14 54Q20 33 15 14","#a95937",ink);
      oval(50,68,23,22,"#ffdca4");
      for(const x of [33,67]) { dot(x,43,18,cream); dot(x,43,11,ink); dot(x+3,39,4,"white"); line(x-4,90,x+4,90,gold,6); }
      path("M41 54H59L50 66Z",gold,ink);
      for(const x of [39,51,63]) at(x,71,.55,()=>smile(0,0));
    },
    sok() {
      path("M48 54L62 11H85",null,"#18a597",6);
      path("M19 30H78L70 91H27Z","#e4fbff",ink);
      path("M24 44Q36 39 52 44T74 44L67 87H30Z","#ffaa18");
      dot(74,38,17,"#ff9815",ink);dot(74,38,14,"#ffba21",cream,2);
      for(let i=0;i<4;i++) at(74,38,1,()=>line(-13,0,13,0,cream),i*Math.PI/4);
      line(32,50,35,74,"#fff8cd",4);
    },
    ser() {
      path("M7 47L64 14Q90 20 94 45L61 68Z","#ffdb53","#b76b1e",3);
      path("M7 47L94 45V82L7 85Z","#ffb729","#b76b1e",3);
      for(const [x,y,r] of [[20,62,7],[43,74,6],[59,56,5],[81,68,9],[60,31,8]]) oval(x,y,r,y<45?4:r,"#de7f13");
    },
    cebula() {
      path("M46 23L34 5L49 12L61 5L55 24",teal);
      path("M50 13C44 37 12 33 14 63C16 105 85 103 86 62C88 36 58 36 50 13Z","#ffbb5a",ink);
      path("M50 20C21 52 26 79 46 91M54 25Q83 70 55 91",null,"#ac5b29",3);
      path("M50 90L43 96M50 90L55 96",null,ink,3);
    },
    piłka() {
      dot(50,50,41,"white",ink,3);
      for(let i=0;i<5;i++) at(50,50,1,()=>{
        line(0,-12,0,-34,ink,2);path("M-12-39L-10-33L0-28L10-33L12-39Q0-43-12-39",ink);
      },i*2*Math.PI/5);
      path("M50 34L66 46L60 63H40L34 46Z",ink);
    },
    kula() {
      const g=c.createRadialGradient(35,28,1,50,50,42);
      g.addColorStop(0,"#d4fbff");g.addColorStop(.45,"#32b0ec");g.addColorStop(1,"#164388");
      dot(50,50,42,g,ink);oval(32,27,8,5,"white");
    },
    kanapa() {
      for(const x of [15,76]) rect(x,69,9,16,3,ink);
      rect(12,21,76,51,13,teal,ink);line(50,22,50,49,ink);
      rect(9,49,82,29,8,"#3cc1a4",ink);
      for(const x of [4,78]) rect(x,42,18,35,7,"#42d3b6",ink);
      line(23,61,77,61,ink);for(const x of [31,69]) dot(x,35,3,"#146758");
    },
    motyl() {
      for(const side of [-1,1]) at(50,50,1,()=>{
        c.scale(side,1);
        path("M0 5C14-32 48-57 45-19Q43 1 27 5C60 32 14 59 0 9Z","#ee765b",ink,3);
        oval(26,-11,11,14,gold);dot(21,19,10,"#86dddc",ink);dot(34,-23,5,cream);
        path("M0-12Q0-32 13-36",null,ink,3);dot(13,-36,3,ink);
      });
      oval(50,56,6,26,ink);dot(50,34,9,ink);
    },
    mapa() {
      path("M6 22L35 11L66 23L94 12V77L66 88L35 76L6 87Z","#ffe39a",ink);
      path("M35 12V75M66 23V87",null,"#d1a359");
      path("M10 33Q27 23 41 35T90 36",null,"#70c8d6",9);
      c.setLineDash([3,5]);path("M17 69C17 24 53 89 73 51",null,ink,3);c.setLineDash([]);
      path("M67 40L82 55M67 55L82 40",null,red,5);dot(17,69,5,teal);
    },
    autobus() {
      rect(4,21,92,55,10,"#ffbf2e",ink);
      for(let i=0;i<4;i++) rect(10+21*i,28,16,21,3,"#b3edff",ink);
      rect(72,28,17,46,2,sky,ink);line(5,58,70,58,ink,4);
      for(const x of [22,62]) {dot(x,75,11,ink);dot(x,75,5,"#ccc");}
      dot(92,62,3,cream);
    },
    banany() { at(11.5,5,0.88,()=>{
      for(let i=0;i<3;i++) at(65,13,1,()=>{
        path("M0 0Q15 53-56 58Q-60 61-52 67Q-5 91 17 42Q22 26 7 0Z",["#f2ad22","#ffca27","#ffdf52"][i],"#a16425",2);
        path("M10 19Q13 57-34 65",null,"#fff8a4",4);
        line(-56,60,-53,65,"#60382c",4);
      },.36-i*.36);
      rect(62,5,12,16,3,"#809533",ink);
    }); },
    lampa() {
      line(50,40,50,86,teal,8);oval(50,86,26,6,teal,ink);
      dot(50,52,13,gold,ink);
      path("M30 12H70L88 55H12Z",red,ink);
      path("M41 13H59L65 54H35Z","#ff9c42");star(50,36,11,cream);
      line(75,55,75,69,ink);dot(75,71,4,gold,ink);
    },
    szafa() {
      rect(14,9,72,81,4,"#be733e",ink);
      for(const x of [19,52]) {
        rect(x,14,29,69,2,"#f7b762","#955229");dot(x===19?41:59,50,3,ink);
        rect(x,89,13,6,1,ink);
      }
      rect(10,4,80,9,3,"#af5d32",ink);
    },
    żyrafa() {
      path("M33 90L38 35H62L68 90",gold,ink);
      for(const y of [55,70,83]) dot(y===70?56:44,y,6,"#a9562c");
      for(const x of [36,64]) {line(x,26,x,10,ink,5);dot(x,9,6,"#995033");oval(x<50?21:79,27,12,8,gold,ink);}
      oval(50,38,24,22,gold,ink);eyes(50,34,11);oval(50,51,24,12,"#ffdb93",ink);smile(50,53);
    },
    koc() {
      at(50,50,1,()=>{
        rect(-38,-31,76,62,5,"#e86a5a",ink);
        for(let i=-30;i<38;i+=19) line(i,-30,i,30,"#fff2cd",7);
        for(let i=-20;i<31;i+=18) line(-37,i,37,i,"#216790bb",8);
        for(let i=-34;i<38;i+=8) line(i,32,i,40,"#ab4932",4);
      },-.25);
    },
    mak() {
      path("M47 41Q56 68 44 96M48 85Q50 62 81 60Q73 83 48 85","#5fad49","#36844a",4);
      for(let i=0;i<5;i++) at(48,39,1,()=>oval(0,-16,20,19,i%2?red:"#ea3341","#ba2c38"),i*1.257);
      dot(48,39,12,ink);dot(48,39,5,"#799e39");
    },
    ryba() {
      path("M35 50Q17 28 5 25Q11 50 5 75Q18 74 35 50M38 31Q56 6 71 28L60 41M38 65Q52 94 67 72Z","#ff9c21",ink);
      oval(58,50,36,26,"#ff7030",ink);
      path("M40 28Q24 50 40 72L50 75Q34 50 50 25M61 24Q48 50 61 76L69 74Q57 50 69 26",cream);
      dot(78,44,7,ink); dot(80,42,2.5,"white"); smile(83,55);
      dot(90,22,6,sky); dot(79,10,3,sky);
    },
    lody() {
      path("M25 42H75L50 97Z","#e8a348","#99522d");
      path("M34 59L56 81M64 59L44 79",null,"#bd712d",3);
      for(const [x,y,t] of [[35,39,"#ff85aa"],[65,39,"#7bdcc4"],[50,24,"#ffdc7e"]]) dot(x,y,19,t,ink);
      dot(50,7,6,red); eyes(50,22,8); smile(50,29);
    },
    rak() {
      for(const side of [-1,1]) at(50,0,1,()=>{
        c.scale(side,1);
        path("M6 32Q8 7 28 7M14 51L34 38M8 60L32 56M7 69L27 74",null,ink,3);
        path("M29 48Q8 30 24 10L30 26L44 15Q52 42 29 48",red,ink);
        path("M0 72Q34 93 0 94",red,ink);
      });
      oval(50,55,17,29,"#ff7041",ink);eyes(50,40,9);
      for(const y of [56,65,74]) line(40,y,60,y,"#bc3725",3);
    },
    żaba() {
      oval(50,59,43,29,"#77c847",ink);
      for(const x of [28,72]) { dot(x,34,18,"#77c847",ink); dot(x,34,13,"white"); dot(x,34,8,ink); dot(x+2,31,3,"white"); oval(x-2,63,7,4,"#f7a58f"); }
      path("M28 66Q50 88 72 66",null,ink,3); dot(46,54,2,ink); dot(54,54,2,ink);
    },
    parasol() {
      path("M50 9V80C50 98 72 97 72 81",null,ink,5);
      path("M5 54C8 0 92 0 95 54Q84 43 73 54Q50 42 27 54Q16 43 5 54",red,ink);
      path("M27 54Q29 23 50 14Q71 23 73 54Q50 42 27 54","#ffcd38",ink);
    },
    rakieta() {
      at(50,50,1,()=>{
        path("M-12 25Q-12 38 0 50Q12 38 12 25","#ffad21",red,3);
        path("M-15-1Q-32 10-28 33L-10 23H10L28 33Q32 10 15-1Z",red,ink);
        path("M-14 25Q-28-20 0-51Q28-20 14 25Z","#e4faff",ink);
        path("M-14-26Q-11-40 0-51Q11-40 14-26Z",red,ink);
        dot(0,-6,11,"#328bc7",ink);dot(-3,-10,3,"white");rect(-15,17,30,9,2,teal,ink);
      },.64);
    },
    korona() {
      path("M8 26L30 48L50 12L70 48L92 26L81 84H19Z","#ffcb2e","#b16b1e",3);
      for(const [x,y] of [[8,26],[50,12],[92,26]]) dot(x,y,6,gold,"#b16b1e");
      rect(16,71,68,15,4,gold,"#b16b1e");path("M50 40L60 53L50 66L40 53Z","#e44249",ink);
      for(const x of [30,70]) dot(x,59,5,teal);
    },
    kapelusz() {
      oval(50,70,47,14,"#574275",ink);
      path("M23 70L19 19Q50 11 81 19L77 70Q50 81 23 70","#51426c",ink);
      path("M22 51Q50 60 78 51L77 68Q50 77 23 68",red,ink);rect(53,56,15,13,2,gold,ink);
    },
    telefon() {
      rect(22,5,56,90,10,ink);
      rect(26,14,48,68,4,sky);line(44,10,56,10,"#ccddef",2);dot(50,88,4,cream);
      dot(50,48,19,teal);
      path("M38 41L44 36L49 43L46 47Q47 51 52 53L56 50L63 55L58 61Q41 58 38 41",cream);
    },
    kareta() {
      oval(50,46,38,33,"#ffab3c",ink);rect(35,20,30,53,7,red,ink);
      rect(39,24,22,27,4,sky,ink);dot(58,57,3,cream);
      for(const x of [23,77]) wheel(x,77,17,.4);
      star(50,13,11,gold);
    },
    wagon() {
      for(const x of [24,76]) wheel(x,76,12,0);
      rect(5,25,90,44,5,teal,ink);
      rect(3,18,94,10,5,red,ink);rect(4,65,92,7,2,ink);
      for(const x of [12,39,66]) rect(x,33,21,21,4,sky,ink);
      line(7,60,93,60,gold,4);
    },
    czapka() {
      path("M14 59Q16 9 50 9Q84 9 86 59Z",red,ink);dot(50,9,6,gold,ink);
      path("M50 10Q32 20 35 56M50 10Q68 20 65 56",null,"#af342b",2);
      path("M13 57Q45 45 85 57Q69 61 49 78Q11 97 4 77Z","#278fbd",ink);
      star(50,36,12,gold);
    },
    sałata() {
      for(let i=0;i<8;i++) at(50,52,1,()=>oval(0,-20,20,23,i%2?"#7ec63d":"#a8e458",teal),i*Math.PI/4);
      dot(50,53,26,"#bdea69",teal);path("M28 34Q31 70 69 70M48 62Q70 59 71 36",null,teal,3);
    },
    rura() {
      path("M14 89V45Q14 15 44 15H89V42H50Q41 42 41 51V89Z","#69b3c2",ink,3);
      path("M24 80V46Q24 25 46 25H79",null,"#cbf3f5",6);
      rect(9,78,37,13,3,"#4092a7",ink);rect(77,10,13,37,3,"#4092a7",ink);
    },
    krokodyl() {
      path("M9 29Q30 19 39 36H91Q102 51 90 71H36Q5 71 9 29Z","#69be53",ink);
      for(const x of [19,38]) {dot(x,29,11,"#79cf5d",ink);dot(x,28,5,ink);}
      path("M30 49Q32 61 47 60H94",null,ink,3);dot(83,45,3,ink);
      for(const x of [46,63,80]) path("M"+x+" 60l5 8l5-8Z",cream,ink,1);
    },
    galaretka() {
      oval(50,79,46,11,sky,ink);
      path("M13 70L25 29Q50 15 75 29L87 70Q83 85 69 78Q50 91 31 78Q12 85 13 70",gradient(24,61,"#ff8197","#d61b43"),ink);
      oval(50,30,25,8,"#ffadbf",ink);line(34,42,28,69,"#ffd9ca",5);
      dot(50,22,9,red,ink);path("M50 17Q51 6 62 4",null,teal,3);
    },
    pomidor() {
      oval(50,56,42,35,gradient(22,65,"#ff8156","#d31729"),ink);
      path("M51 25L54 9M24 20L43 22L37 12L52 22L72 15L64 25L79 32L56 30L47 42L42 30L24 35L34 26Z","#48b047","#21643c",3);
      oval(25,41,7,5,cream);eyes(50,56);smile(50,64);
    },
    góra() {
      dot(76,25,14,gold);
      path("M3 86L50 9L97 86Z","#6184ae",ink);
      path("M24 52L50 9L76 52L58 44L48 55L40 41Z","white",ink);
      tree(18,90,.5);tree(87,92,.42);
    },
    samolot() { at(4,0,0.96,()=>{
      at(50,50,1,()=>{
        path("M-13 0L-25-37H-11L21 0L-11 37H-25Z","#72c9e8",ink);
        path("M-43 4L-48-21H-38L-28-8H29Q47-7 49 3Q44 13-27 10Z","#fefdfa",ink);
        path("M-41 0H44M-44-17L-40-7",null,red,5);
        for(let x=-20;x<=30;x+=10) dot(x,-4,2.4,ink);
        path("M-6 4L-26 37H-10L22 4","#62b6e0",ink);
      },-.48);
    }); },
    tulipan() {
      line(50,45,50,92,teal,6);
      path("M50 91Q15 83 11 50Q39 56 50 91Q55 58 89 53Q79 86 50 91","#64bf46",teal);
      path("M21 13L38 25L50 6L62 25L79 13Q85 56 50 56Q15 56 21 13Z","#fa4060",ink);
      path("M22 15Q52 27 52 55",null,"#af293c",3);
    }
  };
  // Liczba mnoga to zawsze dwie rzeczy.
  for (const [many,one] of [["korony", "korona"], ["telefony", "telefon"], ["koty", "kot"], ["samoloty", "samolot"], ["tulipany", "tulipan"], ["zegary", "zegar"]]) {
    ART[many]=()=>{ at(0,15,.51,ART[one]); at(49,31,.51,ART[one]); };
  }

  return {
    words:ART,
    draw(word,size) {
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=size;
      c=canvas.getContext("2d");
      c.scale(size/100,size/100);
      c.translate(2.5,2.5); // margines, żeby obrys nie dotykał brzegu zdjęcia
      c.scale(.95,.95);
      c.lineJoin=c.lineCap="round";
      ART[word]();
      return canvas;
    }
  };
})();
