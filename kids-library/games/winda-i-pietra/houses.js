"use strict";
// Domy w przekroju: niebo, ziemia, ściany, szyb, dach z maszynownią i kabina.
// Wymiary w pikselach ekranu. HOUSE.plan liczy cały układ sceny w jednym miejscu.
const HOUSE = (() => {
  const {INK,O,R,many,painter,sheet} = ART;
  const clamp = (low,x,high) => Math.max(low,Math.min(high,x));

  /* ---------- układ ---------- */
  function plan(W,H,{lo,hi,power,pull}) {
    const floors=hi-lo+1, wide=W>H, bar=wide ? 64 : 5;
    const top=wide ? 5 : 62, bottom=H-(pull && !wide ? 124 : 0), side=pull && wide ? 168 : 0;
    const foot=pull && !wide ? 22 : wide ? 28 : 36;
    // Kabina jest wyższa od piętra, żeby pasażerowie i cyfry były duże także w wysokim domu.
    // Nad ostatnim piętrem zostaje na nią miejsce pod belką maszynowni.
    const size=fh=>Math.round(clamp(66,fh+12,92)), gear=fh=>fh<40 ? [12,4] : [16,8];
    const head=fh=>Math.max(58,size(fh)-Math.round(fh*.9)+12+gear(fh)[0]*2+gear(fh)[1]+2);
    let fh=Math.floor((bottom-top-foot-70)/floors);
    fh=Math.min(96,Math.floor((bottom-top-foot-head(fh))/floors));
    // Poniżej 30 px na piętro palec trafia za często obok, więc widok jedzie za kabiną.
    const follow=fh<30;
    if (follow) fh=58;
    const [wheel,ropeTop]=gear(fh), pulley=6, roof=head(fh);
    const slab=Math.round(clamp(3,fh*.1,8)), inner=fh-slab, tall=roof+floors*fh+foot;
    const cabH=size(fh), cabW=Math.round(clamp(118,wide ? 146 : W*.345,150));
    // Miniatura i bateria mają tę samą skalę co dom: ogniwo jest tak wysokie jak piętro.
    const mf=(bottom-top-14)/floors, unit=follow ? mf : fh;
    const cols=power && !pull ? Math.ceil(power/(floors-1)) : 0, cellW=wide ? 17 : 15;
    const mini=follow ? 46 : 0, bank=cols ? cols*(cellW+4)+5 : 0;
    const hx=bar+bank+mini+(bank || mini ? 0 : 5), hw=W-9-side-hx;
    const wall=wide ? 12 : 9, jamb=7, hall=44, weightW=13;
    const door=hw-wall-weightW-8-cabW-3-jamb, cx=door+jamb+3+cabW/2, lane=hw-wall-weightW/2-2;
    return {W,H,wide,lo,hi,floors,top,bottom,side,foot,roof,follow,fh,slab,inner,tall,cabW,cabH,mf,unit,cols,cellW,mini,bank,bar,
      hx,hw,wall,jamb,hall,door,cx,lane,weightW,wheel,pulley,ropeTop,beam:ropeTop+2*wheel+2,
      towerY:follow ? top : bottom-tall,
      // Podłoga piętra f liczona od góry wieży i odwrotnie.
      y:f=>roof+(hi-f+1)*fh-slab,at:y=>hi+1-(y+slab-roof)/fh};
  }

  /* ---------- wspólne kawałki ---------- */
  const cloud = (g,x,y,s,c="#ffffffd8") => { g.fillStyle=c; for (const [a,b,r] of [[-22,3,11],[-8,-5,15],[10,-2,13],[24,4,9]]) { g.beginPath(); g.ellipse(x+a*s,y+b*s,r*s*1.200,r*s*.86,0,0,7); g.fill(); } g.beginPath(); g.ellipse(x,y+7*s,34*s,8*s,0,0,7); g.fill(); };
  const railing = (p,x,y,w,h,c="#fff") => { p.line(many(Math.floor(w/7)+1,i=>`M${x+i*7} ${y}v${-h}`),INK,2.600); p.line(many(Math.floor(w/7)+1,i=>`M${x+i*7} ${y}v${-h}`),c,1.200); p.line(`M${x-2} ${y-h}h${w+4}`,INK,3.600); p.line(`M${x-2} ${y-h}h${w+4}`,c,1.600); };
  const PATTERN = {
    bricks:(p,x,y,w,h,c)=>p.line(many(Math.ceil(h/6),i=>`M${x} ${y+i*6}h${w}`)+many(Math.ceil(h/6)*Math.ceil(w/11),i=>{ const n=Math.ceil(w/11), r=Math.floor(i/n), a=(i%n)*11+(r%2)*5.500; return a<w ? `M${x+a} ${y+r*6}v6` : ""; }),c,1),
    blocks:(p,x,y,w,h,c)=>p.line(many(Math.ceil(h/14),i=>`M${x} ${y+i*14}h${w}`)+many(Math.ceil(h/14),r=>`M${x+(r%2 ? w*.35 : w*.7)} ${y+r*14}v14`),c,1.100),
    panes:(p,x,y,w,h,c)=>p.line(many(Math.ceil(h/20)+1,i=>`M${x} ${y+i*20}h${w}`)+many(Math.max(1,Math.round(w/26))-1,i=>`M${x+(i+1)*26} ${y}v${h}`),c,1.100),
    planks:(p,x,y,w,h,c)=>p.line(many(Math.ceil(h/9),i=>`M${x} ${y+i*9}h${w}`),c,1.100),
    rivets:(p,x,y,w,h,c)=>p.flat(many(Math.ceil(h/12)*Math.ceil(w/22),i=>{ const n=Math.ceil(w/22); return O(x+5+(i%n)*22,y+6+Math.floor(i/n)*12,1.100); }),c)
  };

  /* ---------- dachy: część na lewo od maszynowni, w pasie szerokim na w i wysokim na h ---------- */
  const ROOFS = {
    gable(p,w,h,s) {
      const m=w*.5;
      p(R(w*.17,h*.12,17,h*.6,1),s.wall); PATTERN.bricks(p,w*.17,h*.12,17,h*.5,s.joint); p(R(w*.17-3,h*.08,23,6,1),s.slab);
      p.flat(O(w*.17+10,h*.0,5)+O(w*.17+17,-h*.1,7),"#ffffffa8");
      p(`M-7 ${h}L${m} 5L${w+5} ${h}z`,s.roof);
      p(`M12 ${h}L${m} ${h*.28}L${w-12} ${h}z`,"#6d4436"); p.flat(`M22 ${h}L${m} ${h*.4}L${w-22} ${h}z`,"#8a5942");
      p.line(`M${m} ${h*.28}V${h}M${m*.6} ${h*.62}L${m} ${h*.95}L${m*1.400} ${h*.62}`,"#4c2d2a",3);
      p(R(m*.45,h-13,20,13,2),"#c9873f"); p.line(`M${m*.45} ${h-8}h20`); p(R(m*1.250,h-10,14,10,1),"#5bb7a6"); p(O(m*1.250+7,h-15,5.500),"#f6d24a",{depth:.5});
      p.line(many(7,i=>`M${-3+i*m/7} ${h-3-i*(h-8)/7}l5 4M${w+1-i*m/7} ${h-3-i*(h-8)/7}l-5 4`),"#5d2330",1.300);
    },
    mansard(p,w,h,s) {
      p(`M-5 ${h}L9 ${h*.34}H${w-6}L${w+4} ${h}z`,s.roof); p.line(many(3,r=>many(Math.floor((w-22)/12),i=>`M${10+i*12+(r%2)*6} ${h*.5+r*h*.16}q6 6 12 0`)),"#1d4b51",1.200);
      p(R(4,h*.27,w-6,6,2),s.slab);
      for (const x of [w*.2,w*.72]) { p(`M${x-13} ${h}V${h*.62}q13 -15 26 0V${h}z`,s.slab); p(`M${x-8} ${h-3}V${h*.68}q8 -9 16 0V${h-3}z`,"#ffe08a"); p.line(`M${x} ${h*.6}V${h-3}M${x-8} ${h*.8}h16`,INK,1.200); }
      p.line(`M${w*.36} ${h*.27}V${h*.06}M${w*.56} ${h*.27}V${h*.06}`,INK,3); p(R(w*.31,h*-.06,w*.3,h*.27,4),"#c93c4d");
      p(`M${w*.46+4} ${h*-.02}a7 7 0 1 0 5 11a6 6 0 0 1 -5 -11z`,"#ffe27a",{depth:.3,w:1.200}); p.flat(many(6,i=>O(w*.335+i*w*.05,h*-.01+(i%2)*h*.16,1.300)),"#ffe9a8");
    },
    terrace(p,w,h,s) {
      p(R(-5,h-7,w+9,8,2),s.slab);
      p.line(`M${w*.27} ${h-7}V${h*.2}`,INK,4); p.line(`M${w*.27} ${h-7}V${h*.2}`,"#fff",1.600);
      p(`M${w*.27-38} ${h*.42}Q${w*.27-26} ${h*.02} ${w*.27} ${h*.02}T${w*.27+38} ${h*.42}q-10 -6 -19 0q-9 -6 -19 0q-10 -6 -19 0q-9 -6 -19 0z`,"#e2574c"); p.flat(`M${w*.27-19} ${h*.4}Q${w*.27-14} ${h*.05} ${w*.27} ${h*.03}Q${w*.27+14} ${h*.05} ${w*.27+19} ${h*.4}q-10 -5 -19 1q-9 -6 -19 -1z`,"#fff3df");
      p.line(`M${w*.4} ${h-8}l12 -13M${w*.4+22} ${h-8}l-10 -11`,INK,3); p(`M${w*.4-4} ${h-12}l26 -6l12 -18l4 3l-13 21l-28 5z`,"#4a90d6");
      p(R(w*.8,h-20,15,13,2),"#e07a4b"); p(many(7,i=>{ const a=(200+i*23)*Math.PI/180; return `M${w*.8+7.500} ${h-19}q${Math.cos(a)*9} ${Math.sin(a)*22} ${Math.cos(a)*20} ${Math.sin(a)*19}q${-Math.cos(a)*8} ${-Math.sin(a)*8} ${-Math.cos(a)*20} ${-Math.sin(a)*19}z`; }),"#53ae58",{w:1.300,depth:.5});
      railing(p,2,h-7,w-8,11);
    },
    technic(p,w,h,s) {
      p(R(-4,h-9,w+7,10,2),s.slab);
      for (const x of [w*.1,w*.29]) { p.line(`M${x+4} ${h-9}l8 -14M${x+27} ${h-9}l-5 -9`,INK,2.600); p(`M${x} ${h-13}l9 -22h25l-9 22z`,"#3c62a8"); p.line(`M${x+4.500} ${h-24}h25M${x+8.300} ${h-13}l9 -22M${x+16.600} ${h-13}l9 -22`,"#a9c8f0",1); }
      p.line(`M${w*.6} ${h-9}V${h*.02}`,INK,3.600); p.line(`M${w*.6-10} ${h*.36}h20M${w*.6-7} ${h*.2}h14`,INK,2); p(O(w*.6,h*.02,4),"#ee4b45");
      p.line(`M${w*.76} ${h-9}v-9M${w*.92} ${h-9}v-9`,INK,3); p(R(w*.72,h*.24,w*.24,h*.46,5),"#e8eef4"); p.line(`M${w*.72} ${h*.4}h${w*.24}M${w*.72} ${h*.55}h${w*.24}`,"#8fa6bd",1.500);
    },
    lantern(p,w,h,s) {
      const m=w*.48, glow=p.g.createLinearGradient(m,0,m-130,0);
      glow.addColorStop(0,"#fff3a8c0"); glow.addColorStop(1,"#fff3a800"); p.g.fillStyle=glow; p.g.fill(new Path2D(`M${m-8} ${h*.42}L${m-140} ${h*-.02}V${h*.9}z`));
      p(R(-5,h-9,w+9,10,2),s.slab); railing(p,2,h-9,w-8,10);
      p(R(m-19,h*.24,38,h-9-h*.24,2),"#fff"); p(R(m-14,h*.3,28,h*.4,1),"#ffe98f"); p.line(`M${m-5} ${h*.3}v${h*.4}M${m+5} ${h*.3}v${h*.4}`,INK,1.500); p(O(m,h*.49,5.500),"#fff",{ink:"#e9a23a"});
      p(`M${m-24} ${h*.26}Q${m-18} ${h*-.1} ${m} ${h*-.1}T${m+24} ${h*.26}z`,"#d9473f"); p(O(m,h*-.12,4),"#f4bd3a");
      p(`M${w*.8} ${h-18}q-3 -8 5 -9q7 -1 9 5l9 5q-9 5 -17 3z`,"#fff",{depth:.5}); p.flat(`M${w*.8} ${h-23}l-6 2l6 1.500z`,"#f3a33c"); p.flat(O(w*.8+4,h-23,1.100),INK);
    },
    spire(p,w,h,s) {
      const m=w*.42;
      p(R(-5,h-9,w+9,10,2),s.slab); p(`M${m-62} ${h-9}V${h*.62}H${m-40}V${h*.42}H${m-20}V${h*.24}H${m-8}L${m} ${-h*.3}L${m+8} ${h*.24}H${m+20}V${h*.42}H${m+40}V${h*.62}H${m+62}V${h-9}z`,s.wall);
      p.line(many(9,i=>`M${m} ${h-10}L${m-48+i*12} ${h*(.62-.2*Math.sin((i+.5)*Math.PI/9))}`),"#a98d4e",1.300); p(`M${m-14} ${h-9}a14 14 0 0 1 28 0z`,"#ffd76a");
      p(R(w*.82,h-24,15,15,2),"#8f7f9c"); p.line(`M${w*.82+3} ${h-19}h9M${w*.82+3} ${h-14}h9`,INK,1.300);
    },
    garden(p,w,h,s) {
      const m=w*.52;
      p(`M-7 ${h}L${m} 6L${w+5} ${h}z`,s.roof); p(`M12 ${h}L${m} ${h*.3}L${w-12} ${h}z`,"#f6e3b8"); p(O(m,h*.72,8),"#9fd9f3"); p.line(`M${m-8} ${h*.72}h16M${m} ${h*.72-8}v16`,INK,1.300);
      for (let i=0;i<3;i++) { const t=.24+i*.22, x=-7+(m+7)*t, y=h-(h-6)*t; p(`M${x} ${y}l${(m+7)*.17} ${-(h-6)*.17}l-5 -6l${-(m+7)*.17} ${(h-6)*.17}z`,"#3c62a8",{depth:.5}); }
      p(R(w*.74,h*.1,15,h*.5,1),"#c9604b"); p(`M${w*.74-6} ${h*.1}q13 -7 27 0l-3 6h-21z`,"#b98d55"); p(`M${w*.74+4} ${h*.05}q-2 -10 6 -10q5 0 5 5l9 2l-9 2q-3 4 -9 2z`,"#fff",{depth:.4}); p.flat(`M${w*.74+15} ${h*-.06}l13 1.500l-13 1.500z`,"#e2574c");
    },
    dome(p,w,h,s) {
      const m=w*.36;
      p(R(-5,h-9,w+9,10,2),s.slab); p(`M${m-48} ${h-9}Q${m-46} ${h*.1} ${m} ${h*.08}T${m+48} ${h-9}z`,s.roof); p.line(`M${m-24} ${h-10}Q${m-22} ${h*.2} ${m} ${h*.1}Q${m+22} ${h*.2} ${m+24} ${h-10}M${m} ${h*.1}V${h-10}`,"#7d4526",1.400);
      p.line(`M${m} ${h*.08}V${h*-.22}M${m-15} ${h*-.14}h30`,INK,2.600); p(`M${m+13} ${h*-.14}l-6 -5v10z`,"#e2574c",{depth:.3,w:1.300}); p(O(m,h*-.24,3),"#f4bd3a",{depth:.3});
      const gear=(x,y,r,n,c)=>{ let d=""; for (let i=0;i<n*4;i++) { const a=(i+.5)*Math.PI/(n*2), q=i%4<2 ? r : r*.78; d+=(i ? "L" : "M")+(x+q*Math.cos(a)).toFixed(1)+" "+(y+q*Math.sin(a)).toFixed(1); } p(d+"z",c); p(O(x,y,r*.34),"#fff0c9",{depth:.3}); };
      gear(w*.73,h*.52,19,10,"#e0a33a"); gear(w*.91,h*.68,11,8,"#a9b7c6"); p.line(`M${w*.73} ${h*.52}V${h-9}`,INK,3);
    }
  };

  const STYLES = [
    {wall:"#cc644e",joint:"#f0b39c",art:"bricks",slab:"#f0d3a5",shaft:"#7a4a4e",web:"#93595a",hall:"#f7e2bf",cab:"#f3b43e",roof:"#a53e47",top:"gable",sky:["#86cdf2","#e6f6fb"],far:["#b6dfcf","#93cfa6"],ground:"#74b956",soil:"#a8714c"},
    {wall:"#3f9f98",joint:"#8fd2c9",art:"planks",slab:"#f6e4bb",shaft:"#2c6168",web:"#3f7b80",hall:"#fbeccb",cab:"#e2574c",roof:"#2f7077",top:"mansard",sky:["#f7a98a","#fde9c9"],far:["#eeb19a","#d98f8d"],ground:"#c8ad8d",soil:"#8f6a58"},
    {wall:"#eab765",joint:"#c48a3f",art:"blocks",slab:"#fff1d2",shaft:"#9a663e",web:"#b37c4e",hall:"#fdeed2",cab:"#3f9fc4",roof:"#e2574c",top:"terrace",sky:["#74c4ed","#dcf4fb"],far:["#8fd4e4","#5fb7cf"],ground:"#ecd391",soil:"#c99a5b"},
    {wall:"#e6eef5",joint:"#9db8d1",art:"panes",slab:"#8fb4d6",shaft:"#4d749b",web:"#6990b6",hall:"#eef5fb",cab:"#ff9a3c",roof:"#8fb4d6",top:"technic",sky:["#4f9fe0","#cbe8fb"],far:["#a5c9e6","#83afd3"],ground:"#93a0ad",soil:"#6f6a75"},
    {wall:"#fbf6ee",joint:"#d9473f",art:"planks",slab:"#e2574c",shaft:"#7c4351",web:"#945868",hall:"#fff5e4",cab:"#3f7fc4",roof:"#d9473f",top:"lantern",sky:["#5fb0d9","#e4f4f3"],far:["#7cc3dc","#4a9dc4"],ground:"#8d8791",soil:"#6b6577"},
    {wall:"#d3bd8c",joint:"#a48a52",art:"blocks",slab:"#f4e3b4",shaft:"#4f4a6b",web:"#676186",hall:"#fbf0d3",cab:"#d8a637",roof:"#c9ad74",top:"spire",sky:["#3f6fc0","#bfe0f5"],far:["#93a9cf","#7389b8"],ground:"#8b8f9c",soil:"#63606f"},
    {wall:"#79b36a",joint:"#4f8a4c",art:"planks",slab:"#f0dcae",shaft:"#5b5a63",web:"#74737d",hall:"#f8efd4",cab:"#ef6f4d",roof:"#c9604b",top:"garden",sky:["#93d5e6","#f4f8dd"],far:["#bfe0b0","#94cc8b"],ground:"#68b04c",soil:"#a06a45"},
    {wall:"#b9733f",joint:"#7d4526",art:"rivets",slab:"#e5b563",shaft:"#51324f",web:"#6c4767",hall:"#f8e3bb",cab:"#5fb3a3",roof:"#d08a4c",top:"dome",sky:["#6a5aa3","#f4b8a4"],far:["#a07bb0","#7c5d9b"],ground:"#7d6a86",soil:"#5a4762"}
  ];

  /* ---------- piętro: pokoje, korytarz z miejscem na numer, próg i szyb ---------- */
  const kept = new Map();
  function room(w,h,theme) {
    const key=[w,h,theme[0],theme[1],theme[4][0]].join();
    if (!kept.has(key)) kept.set(key,sheet(w,h,100,(p,units)=>ROOMS.paint(p,units,theme)));
    return kept.get(key);
  }
  function wallPiece(p,s,x,y,w,h) { p.flat(R(x,y,w,h,0),s.wall); PATTERN[s.art](p,x,y,w,h,s.joint); }
  function strip(s,q,themes,under=false) {
    const {hw,fh,inner,slab,wall,hall,door,jamb,cabW}=q, wide=door-hall-wall;
    return sheet(hw,fh,fh,p=>{
      const g=p.g, each=wide/themes.length;
      themes.forEach((theme,i)=>g.drawImage(room(Math.round(each),inner,theme),wall+i*each,0,each+.5,inner));
      for (let i=1;i<themes.length;i++) p(R(wall+i*each-2,-2,4,inner+2,0),s.slab,{w:1.300,depth:.5});
      // Korytarz: gładka ściana, na niej w jednej linii numery wszystkich pięter.
      const x=door-hall;
      p.flat(R(x,0,hall,inner,0),under ? "#dcd6cf" : s.hall); p.flat(R(x,inner-inner*.09,hall,inner*.09,0),"#a77a52"); p.line(`M${x} ${inner-inner*.09}h${hall}`,INK,1);
      p(R(x-2,-2,4,inner*.2,0),s.slab,{w:1.300,depth:.4});
      const shade=g.createLinearGradient(0,0,0,inner); shade.addColorStop(0,"#2b0f3a40"); shade.addColorStop(.25,"#2b0f3a0c"); shade.addColorStop(1,"#2b0f3a00"); g.fillStyle=shade; g.fillRect(x,0,hall,inner);
      // Szyb: ściana z tyłu, prowadnice kabiny i przeciwwagi.
      const from=door+jamb, to=hw-wall;
      p.flat(R(door,0,jamb,fh,0),"#c9a878"); p.flat(R(from,0,to-from,fh,0),s.shaft); PATTERN[s.art==="rivets" ? "blocks" : s.art](p,from,0,to-from,fh,s.web);
      const deep=g.createLinearGradient(from,0,to,0); deep.addColorStop(0,"#1b0c2a90"); deep.addColorStop(.16,"#1b0c2a10"); deep.addColorStop(.8,"#1b0c2a10"); deep.addColorStop(1,"#1b0c2a80"); g.fillStyle=deep; g.fillRect(from,0,to-from,fh);
      for (const r of [from+9,from+cabW-4,to-1.500]) { p.line(`M${r} 0V${fh}`,INK,3.600); p.line(`M${r} 0V${fh}`,"#b9c4d2",1.800); }
      p(R(from+cabW-7,fh*.45,24,3.500,1),"#8a94a6",{w:1.200,depth:.3});
      // Strop i próg. Szyb biegnie przez wszystkie piętra bez przerwy.
      p(R(wall-1,inner,from-wall+4,slab,0),s.slab,{w:1.300,depth:.6}); p(R(door,-2,jamb,inner*.12+2,0),s.slab,{w:1.300,depth:.4});
      wallPiece(p,s,0,0,wall,fh); wallPiece(p,s,to,0,wall,fh); p.line(`M.8 0V${fh}M${wall} 0V${fh}M${to} 0V${fh}M${hw-.8} 0V${fh}`,INK,1.700);
    });
  }

  /* ---------- dach i maszynownia ---------- */
  const AIR=34;
  function roof(s,q) {
    const {hw,roof:h,door,jamb,cx,lane,wheel,pulley,ropeTop,wall}=q, from=door+jamb-4;
    const cv=sheet(hw+24,h+AIR,h+AIR,p=>{
      p.g.translate(12,AIR);
      ROOFS[s.top](p,from-4,h,s);
      p(R(from,-1,hw-from+3,h+3,3),s.wall); PATTERN[s.art](p,from+2,1,hw-from-1,h,s.joint); p(R(from-5,-5,hw-from+13,8,2),s.roof);
      // Nad belką maszynownia, pod belką zapas szybu na wysoką kabinę.
      const g=p.g, y=q.beam, left=from+7, wide=hw-from-wall-4, glow=g.createLinearGradient(0,4,0,y); glow.addColorStop(0,"#fff8da"); glow.addColorStop(1,"#eec283");
      p.flat(R(left,4,wide,h-4,2),s.shaft); g.fillStyle=glow; g.fill(new Path2D(R(left,4,wide,y-2,2)));
      const deep=g.createLinearGradient(left,0,left+wide,0); deep.addColorStop(0,"#1b0c2a90"); deep.addColorStop(.16,"#1b0c2a10"); deep.addColorStop(.8,"#1b0c2a10"); deep.addColorStop(1,"#1b0c2a80"); g.fillStyle=deep; g.fillRect(left,y+3,wide,h-y);
      p.line(`M${left} 4V${h}M${left+wide} 4V${h}M${left} 4H${left+wide}`,INK,1.700);
      const mx=cx+wheel*2+4, mh=Math.min(17,y-ropeTop-7);
      p(R(mx,y-mh-3,25,mh,4),"#4f9e8f"); p.line(many(4,i=>`M${mx+6+i*4.500} ${y-mh}v${mh-6}`),"#2d6a60",1.500); p(R(mx-2,y-4,29,4,1),INK,{depth:0});
      p.line(`M${cx+wheel} ${ropeTop+wheel}V${y}M${lane-pulley} ${ropeTop+pulley}V${y}`,INK,4); p.line(`M${cx+wheel} ${ropeTop+wheel}V${y}M${lane-pulley} ${ropeTop+pulley}V${y}`,"#a9b7c6",2);
      p(R(left,y,wide,5,1),"#8a94a6",{w:1.300,depth:.4});
    });
    cv.style.left="-12px"; cv.style.top=-AIR+"px";
    return cv;
  }
  const wheelArt = r => sheet(2*r+2,2*r+2,2*r+2,p=>{ const c=r+1; p(O(c,c,r-.5),"#e0584a",{w:2.200}); p.flat(O(c,c,r-4),"#7b3440"); p.line(many(5,i=>{ const a=i*Math.PI*2/5; return `M${c} ${c}L${(c+(r-3)*Math.cos(a)).toFixed(1)} ${(c+(r-3)*Math.sin(a)).toFixed(1)}`; }),"#ffd58a",Math.max(2,r*.2)); p(O(c,c,Math.max(2,r*.25)),"#ffe9b0",{depth:.2,w:1.300}); });
  const weight = (w,h) => sheet(w,h,h,p=>{ p(R(1,1,w-2,h-2,2),"#6f7a90"); p.line(many(Math.floor((h-8)/8),i=>`M2 ${8+i*8}h${w-4}`),INK,1.200); p(R(w/2-2.500,0,5,5,1),"#f4bd3a",{w:1,depth:.2}); });

  /* ---------- kabina: tył, przód z ramą ---------- */
  function cab(s,w,h) {
    const back=sheet(w,h,h,p=>{
      p(R(1.500,1.500,w-3,h-3,8),"#fff3d6"); const g=p.g, glow=g.createRadialGradient(w/2,6,4,w/2,8,w*.7); glow.addColorStop(0,"#fffbe9"); glow.addColorStop(1,"#f0cf9a"); g.fillStyle=glow; g.fill(new Path2D(R(3,3,w-6,h-6,6)));
      p.line(`M${w*.34} 6V${h-8}M${w*.66} 6V${h-8}`,"#d9ae74",1.200); p.line(`M8 ${h*.62}H${w-8}`,"#b8843f",2.400); p.flat(R(w/2-13,4,26,3,1.500),"#fff");
    });
    const front=sheet(w,h+10,h+10,p=>{
      p.g.translate(0,10);
      p(`M${w/2-9} 0l4 -8h10l4 8z`,"#a9b7c6",{w:1.500}); p(O(w/2,-7,2.600),"#f4bd3a",{w:1.200,depth:.2});
      const frame=R(3.200,3.200,w-6.400,h-6.400,7);
      p.line(frame,INK,6.600); p.line(frame,s.cab,3.800); p(R(1,h-8,w-2,7,2.500),s.cab,{w:1.500,depth:.5});
    });
    return {back,front};
  }

  /* ---------- niebo i ziemia ---------- */
  function sky(s,W,H,night=false) {
    return sheet(W,H,H,p=>{
      const g=p.g, air=g.createLinearGradient(0,0,0,H); air.addColorStop(0,s.sky[0]); air.addColorStop(.85,s.sky[1]); g.fillStyle=air; g.fillRect(0,0,W,H);
      if (night) return p.flat(many(70,i=>O((i*97+13)%W,(i*53+7)%H,.7+(i%4)*.35)),"#fff6d0");
      const sun=g.createRadialGradient(W*.8,H*.05,4,W*.8,H*.05,W*.4); sun.addColorStop(0,"#fff6c8"); sun.addColorStop(.18,"#ffeaa0a0"); sun.addColorStop(1,"#ffeaa000"); g.fillStyle=sun; g.fillRect(0,0,W,H);
      cloud(g,W*.2,H*.12,1.100); cloud(g,W*.66,H*.085,.8,"#ffffffb0"); cloud(g,W*.04,H*.3,.9,"#ffffffc0"); cloud(g,W*.1,H*.55,.7,"#ffffff9c");
    });
  }
  const FAR=120;
  // Ziemia w szerokości ekranu: wzgórza w tyle, trawa albo woda i warstwy gruntu pod spodem.
  function land(s,W,deep) {
    return sheet(W,FAR+deep,FAR+deep,p=>{
      const g=p.g, y=FAR;
      p.flat(`M0 ${y+8}V${y-34}Q${W*.12} ${y-74} ${W*.27} ${y-38}T${W*.55} ${y-46}T${W*.83} ${y-60}T${W} ${y-36}V${y+8}z`,s.far[0]); p.flat(`M0 ${y+8}V${y-12}Q${W*.14} ${y-42} ${W*.34} ${y-16}T${W*.7} ${y-20}T${W} ${y-14}V${y+8}z`,s.far[1]);
      p.flat(R(0,y-1,W,deep+4,0),s.soil);
      for (let i=0;i*46<deep;i++) p.flat(`M0 ${y+22+i*46}Q${W*.25} ${y+12+i*46} ${W*.5} ${y+24+i*46}T${W} ${y+20+i*46}V${y+deep+4}H0z`,i%2 ? "#ffffff14" : "#2b0f3a1c");
      p.flat(many(Math.floor(deep/9)+6,i=>O((i*61+17)%W,y+16+(i*37)%Math.max(8,deep-14),2+(i%3)*1.300,1.600+(i%2))),"#ffffff38");
      p(R(-4,y-3,W+8,9,2),s.ground,{w:1.500});
      p.line(many(Math.ceil(W/13),i=>`M${i*13+4} ${y-3}l${i%2 ? 2 : -2} -5`),s.ground,2.200);
    });
  }
  return {STYLES,plan,strip,roof,wheelArt,weight,cab,sky,land,FAR,AIR,forget:()=>kept.clear(),PATTERN,ROOFS};
})();
