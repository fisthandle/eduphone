"use strict";
// Wnętrza za drzwiami. Mebel to [szerokość, rysunek] w pokoju wysokim na 100; podłoga ma y = 98.
const ROOMS = (() => {
  const {INK,O,R,many} = ART;
  const WOOD="#b9793f", DARK="#8a5230", PALE="#e2b47c", GOLD="#f4bd3a", STEEL="#a9b7c6", WHITE="#fbf7ef", GLASS="#bfe6f5";
  const FUN=["#e2574c","#f3a33c","#f6d24a","#63b35a","#4a90d6","#9a68c9","#ef86a6"];
  const pick = i => FUN[(i*3+1)%FUN.length];
  const steam = (p,x,y) => p.line(`M${x} ${y}q-4 -4 0 -8t0 -8M${x+7} ${y-1}q-4 -4 0 -8t0 -7`,"#ffffffb8",2.200);
  const legs = (p,xs,y,c=DARK) => p(xs.map(x=>R(x,y,4,98-y,1)).join(""),c,{depth:.5});
  const rope = (p,x,y) => p.line(`M${x} 0V${y}`,"#6b5148",1.500);
  const leaf = (x,y,a,l,w) => { const dx=Math.cos(a)*l, dy=Math.sin(a)*l, nx=-Math.sin(a)*w, ny=Math.cos(a)*w, f=n=>+n.toFixed(1);
    return `M${x} ${y}Q${f(x+dx*.45+nx)} ${f(y+dy*.45+ny)} ${f(x+dx)} ${f(y+dy)}Q${f(x+dx*.45-nx)} ${f(y+dy*.45-ny)} ${x} ${y}z`; };
  const fan = (x,y,n,from,to,l,w) => many(n,i=>leaf(x,y,(from+(to-from)*i/(n-1))*Math.PI/180,l*(i%2 ? .82 : 1),w));
  const pot = (p,x,w,y,c) => { p(`M${x} ${y}h${w}l${-w*.14} ${98-y}h${-w*.72}z`,c); p(R(x-2,y-3,w+4,7,2),c); };
  const ball = (p,x,r,c,d) => { p(O(x,98-r,r),c); p.flat(`M${x-r} ${98-r}q${r} ${-r*.8} ${2*r} 0q${-r} ${r*.8} ${-2*r} 0z`,d); p.line(O(x,98-r,r)); };
  const gear = (x,y,r,n) => { let d=""; for (let i=0;i<n*4;i++) { const a=(i+.5)*Math.PI*2/(n*4), q=i%4<2 ? r : r*.78; d+=(i ? "L" : "M")+(x+q*Math.cos(a)).toFixed(1)+" "+(y+q*Math.sin(a)).toFixed(1); } return d+"z"; };
  const cog = (p,x,y,r,n,c) => { p(gear(x,y,r,n),c); p(O(x,y,r*.32),"#fff4d6",{depth:.4}); };
  const flask = (p,x,y,c,round) => {
    p(round ? `M${x-3} ${y-24}h6v9a10 10 0 1 1 -6 0z` : `M${x-3} ${y-24}h6v9l8 15h-22z`,"#e9f7fb",{depth:.6});
    p.flat(round ? `M${x-9} ${y-8}h18a9.500 9.500 0 0 1 -18 0z` : `M${x-7.500} ${y-7}h15l4 7h-23z`,c); p.line(`M${x-4} ${y-24}h8`,INK,2.400);
  };
  const fish = (p,x,y,s,c) => { p(`M${x-9*s} ${y}l${-7*s} ${-5*s}q${3*s} ${5*s} 0 ${10*s}z`,c,{depth:.4}); p(O(x,y,10*s,6.500*s),c,{depth:.7}); p.flat(O(x+5*s,y-1.500*s,1.500*s),INK); };
  const frame = (p,x,y,w,h,art) => { p(R(x,y,w,h,1.500),"#d99a3a"); p.g.save(); p.g.beginPath(); p.g.rect(x+3,y+3,w-6,h-6); p.g.clip(); art(x+3,y+3,w-6,h-6); p.g.restore(); p.line(R(x+3,y+3,w-6,h-6,.5),INK,1.200); };
  const hills = p => (x,y,w,h) => { p.flat(R(x,y,w,h,0),"#a9dcf2"); p.flat(O(x+w*.75,y+h*.3,h*.15),"#ffe07a"); p.flat(`M${x} ${y+h}V${y+h*.7}L${x+w*.35} ${y+h*.25}L${x+w*.7} ${y+h*.8}V${y+h}z`,"#8a9ccf"); p.flat(O(x+w*.75,y+h*1.300,w*.55,h*.6),"#6fbf5c"); };
  const books = (p,x,y,w,h,seed) => { for (let i=0,at=x;at<x+w-3;i++) { const q=(i*5+seed*3)%4, t=3.600+q*.7, tall=h*(.68+((i*3+seed)%4)*.09); if ((i+seed)%9===7) { at+=6; continue; } p(R(at,y-tall,Math.min(t,x+w-at),tall,.6),pick(i+seed),{w:1.100,depth:.35}); at+=t; } };
  const wheel = (p,x,r) => { p(O(x,98-r,r),"#42394c"); p(O(x,98-r,r*.52),"#dfe5ea",{depth:.5}); p.flat(O(x,98-r,r*.16),INK); };

  const PROPS = {
    bed:[112,p=>{ p(R(3,48,9,50,4),WOOD); p(R(9,74,94,15,4),WHITE); p(O(25,70,13,8),"#fff"); p("M38 71Q70 64 104 71L106 90H38z","#6c9fe0"); p.flat(many(4,i=>R(44+i*15,72+(i%2)*8,9,7,1)),"#ffd76a"); p(R(100,62,9,36,4),WOOD); legs(p,[12,92],88); }],
    lamp:[34,p=>{ p(R(4,74,26,24,2),PALE); p.line("M4 86h26"); p.flat(O(17,80,1.600)+O(17,92,1.600),INK); p.line("M17 73V60",INK,2.600); p("M8 62L12.500 45h9L26 62z","#ffdf70"); }],
    window:[46,p=>{ p(R(4,18,38,44,3),WHITE); p.flat(R(8,22,14,17,1)+R(24,22,14,17,1)+R(8,41,14,17,1)+R(24,41,14,17,1),"#9fd4f0"); p.flat(O(31,30,5),"#fff6c9"); p("M1 14H18Q17 44 3 64z","#e8747c"); p("M45 14H28Q29 44 43 64z","#e8747c"); p(R(0,11,46,5,2.500),WOOD); }],
    wardrobe:[52,p=>{ p(R(9,14,34,11,2),"#5fae9c"); p(R(4,25,44,70,3),WOOD); p.line("M26 28V92"); p(R(8,30,15,58,2)+R(29,30,15,58,2),"#cd8d50",{depth:.6}); p.flat(O(21,60,1.700)+O(31,60,1.700),INK); legs(p,[7,41],94); }],
    stove:[50,p=>{ p("M11 0H39V10L46 25H4L11 10z",STEEL); p(R(4,58,42,40,3),WHITE); p(R(9,71,32,20,3),"#4b3a45"); p.flat(R(12,74,26,14,2),"#ff9a3c"); p.flat(O(11,65,2)+O(18,65,2)+O(32,65,2)+O(39,65,2),INK); p(R(13,43,24,14,3),"#dd4f45"); p(R(11,40,28,5,2),"#dd4f45"); p.line("M9 49h4M37 49h4",INK,2.600); steam(p,21,37); }],
    sink:[78,p=>{ p(R(5,30,68,4,1),PALE); for (let i=0;i<4;i++) p(O(14+i*13,23,6.500),["#fff","#8ec7ee","#ffd36a","#fff"][i],{depth:.5}); p(R(60,18,9,12,2),"#e2574c"); p(R(4,64,70,34,2),"#4fa79b"); p(R(2,58,74,7,2),"#f3ead9"); p.line("M39 67V96"); p.line("M33 76v8M45 76v8",INK,2.400); p.line("M58 58V46q0 -5 -6 -5t-6 5",INK,3.400); }],
    fridge:[40,p=>{ p(R(3,20,34,78,5),"#a7dccb"); p.line("M3 46h34"); p.line("M9 30v10M9 53v14",INK,2.800); p(R(17,26,13,12,1),"#fff",{depth:.3}); p.flat(O(23.500,32,3.500),"#f3a33c"); p.flat(O(28,58,2.500),"#e2574c"); p.flat(O(22,66,2.500),"#4a90d6"); }],
    tub:[106,p=>{ p.line("M11 60V22q0 -9 9 -9t9 8",INK,3.400); p("M22 21h14l3 6h-20z",STEEL); p.flat(many(4,i=>R(23+i*4,30+(i%2)*4,1.500,8,.7)),"#7cc4ea"); p("M6 62H100Q100 90 82 92H24Q6 90 6 62z",WHITE); p(O(24,96,5,4)+O(82,96,5,4),GOLD); p(O(38,56,9)+O(51,52,11)+O(66,55,9)+O(77,57,7),"#fff",{ink:"#8ab6c9"}); p(R(2,58,102,7,3.500),WHITE); p(O(90,52,7,5.500),"#ffd23f"); p(O(94,45,5),"#ffd23f"); p.flat("M98 45l6 1.500l-6 2z","#ee7a2a"); p.flat(O(95,44,1),INK); }],
    basin:[46,p=>{ p(O(23,33,15,19),GOLD); p.flat(O(23,33,11.500,15.500),"#cfeefa"); p.flat("M14 36L24 20L28 20L15 41z","#fff9"); p("M19 74h8l3 24h-14z",WHITE); p("M5 62H41Q40 77 23 78T5 62z",WHITE); p.line("M23 61v-5q0 -3 5 -3",INK,3); p(R(33,53,6,9,1),"#ef86a6",{depth:.4}); p.line("M35 53l-2 -7M37 53l2 -6","#4a90d6",2); }],
    towels:[38,p=>{ p.line("M2 34H36",INK,3); p(R(5,34,12,34,1.500),"#ef86a6"); p(R(20,34,12,26,1.500),"#5bb7a6"); p.flat("M5 58h12v4H5zM20 51h12v3.500H20z","#fff"); }],
    shelf:[86,p=>{ p(R(3,10,80,88,3),DARK); p.flat(R(8,15,70,79,1),"#5a3524"); for (let i=0;i<4;i++) { books(p,10,33+i*20,66,17,i*4+1); p(R(7,33+i*20,72,3.400,.6),WOOD,{w:1.200,depth:.3}); } }],
    armchair:[58,p=>{ p(R(9,46,40,44,13),"#d9574f"); p(R(12,70,34,16,5),"#ef7a6c"); p(R(3,62,12,30,6)+R(43,62,12,30,6),"#d9574f"); legs(p,[9,45],92); }],
    standing:[28,p=>{ p(O(14,96,9,3),DARK); p.line("M14 95V34",INK,3); p("M3 38L9 16h10L25 38z","#ffd86b"); p.line("M21 38v8",INK,1.400); }],
    globe:[34,p=>{ p("M9 98h16l-3 -8h-10z",WOOD); p.line("M17 90V84M4 58A15 15 0 0 0 28 78",INK,2.800); p(O(17,67,13),"#58aee2"); p.flat("M8 62q6 -8 11 -5q3 6 -4 8q-1 7 -5 5zM21 66q6 -2 7 3q-2 7 -6 6q-3 -4 -1 -9z","#7fc45e"); }],
    piano:[94,p=>{ p(R(6,36,74,60,3),"#7b3f33"); p(R(2,34,82,6,2),"#94503f"); p(R(30,20,26,14,1),"#fff",{depth:.3}); p.line("M34 25h18M34 29h18",INK,1); p.flat(O(39,29,1.500)+O(47,25,1.500),INK); p(R(0,62,86,9,1.500),"#94503f"); p(R(4,62,78,6,.6),"#fff",{depth:.3}); p.flat(many(13,i=>i%7===2||i%7===6 ? "" : R(8+i*5.600,62,3,3.700,.3)),INK); p(R(8,76,70,16,1),"#8b4a3b",{depth:.6}); }],
    drums:[78,p=>{ p.line("M12 98L16 34M66 98L62 30",INK,2.400); p(O(16,33,13,3),GOLD); p(O(62,29,14,3),GOLD); p("M24 48h14v14h-14zM42 48h14v14h-14z","#4a90d6"); p(O(31,48,7,2.600)+O(49,48,7,2.600),WHITE,{depth:.4}); p(O(39,78,20),"#e2574c"); p(O(39,78,15),WHITE); p.flat("M39 66l3.500 7.500l8 1l-6 5.500l1.500 8l-7 -4l-7 4l1.500 -8l-6 -5.500l8 -1z",GOLD); }],
    cello:[34,p=>{ p(R(14.500,8,5,44,1.500),"#5a3524"); p("M17 44Q29 44 27 56Q23 62 28 68Q34 88 17 92Q0 88 6 68Q11 62 7 56Q5 44 17 44z","#c9772f"); p.line("M12 62q-3 5 0 10M22 62q3 5 0 10",INK,1.800); p.line("M16 14V84M18.200 14V84","#fff4d6",.9); p.line("M17 92v6",INK,2); }],
    monstera:[52,p=>{ p.line("M26 74Q24 50 14 34M26 74Q28 46 38 26M26 74Q26 56 26 40","#3d8a45",3); p(fan(26,62,7,195,345,42,11),"#4fae55"); p(fan(26,60,4,220,320,24,8),"#7ccb63"); pot(p,13,26,76,"#e07a4b"); }],
    tomatoes:[80,p=>{ p(R(3,66,74,6,1.500),PALE); legs(p,[7,69],72); for (let i=0;i<4;i++) { const x=13+i*18; p.line(`M${x} 58V26`,"#8a6b3a",1.800); p(fan(x,52,5,200,340,20,6)+fan(x,40,5,200,340,16,5),"#58ad4e",{w:1.300,depth:.5}); p.flat(O(x-6,42,3.600)+O(x+6,48,3.600)+O(x+3,33,3.200),"#e5432f"); p(`M${x-7} 57h14l-2 9h-10z`,"#c96b3c",{depth:.5}); } }],
    basket:[44,p=>{ rope(p,22,20); p.line("M22 20L8 38M22 20L36 38","#6b5148",1.600); p(fan(22,40,9,10,170,30,6),"#6abf59",{w:1.300,depth:.6}); p("M6 36H38Q36 52 22 53T6 36z",PALE); p(fan(22,37,6,200,340,16,5),"#4fae55",{w:1.300,depth:.5}); p.flat(O(12,30,3)+O(24,25,3)+O(33,31,3),"#f58aa8"); }],
    can:[36,p=>{ p.line("M25 76Q34 74 32 90",INK,3.200); p("M9 76L1 62l4 -2l9 12z","#58b0cf"); p(R(9,72,18,26,3),"#58b0cf"); p.line("M11 72q7 -12 14 0",INK,2.800); }],
    easel:[58,p=>{ p.line("M29 10V88M24 18L8 98M34 18L50 98",DARK,4); frame(p,8,24,42,40,hills(p)); p(R(6,64,46,5,1),WOOD); }],
    paints:[58,p=>{ for (let r=0;r<2;r++) { p(R(3,46+r*26,52,4,1),WOOD); for (let i=0;i<5;i++) { p(R(5+i*10,34+r*26,8,12,1.500),"#eef8fb",{w:1.300,depth:.3}); p.flat(R(6+i*10,38+r*26,6,7,1),FUN[(i+r*3)%7]); } } p.line("M8 33V24M18 33l3 -10M28 33l-2 -9",DARK,1.800); p(R(2,74,3.500,24,1)+R(52,74,3.500,24,1),DARK); }],
    pictures:[56,p=>{ frame(p,3,18,28,24,hills(p)); frame(p,34,24,19,24,(x,y,w,h)=>{ p.flat(R(x,y,w,h,0),"#ffe9b5"); p.flat(O(x+w/2,y+h/2,5),"#e2574c"); }); frame(p,10,46,21,18,(x,y,w,h)=>{ p.flat(R(x,y,w,h,0),"#cfe8d2"); p.flat(`M${x+2} ${y+h}l6 -9l6 9z`,"#4a90d6"); }); }],
    aquarium:[126,p=>{ p(R(8,88,110,10,2),DARK); p(R(4,30,118,59,4),"#6fcbe8"); p.flat(R(7,33,112,14,3),"#a4e2f2"); p.flat("M7 86V80Q30 74 60 80T119 78V86z","#f3d79a"); p(fan(24,82,5,240,300,36,4)+fan(98,82,5,240,300,42,4),"#48a860",{w:1.200,depth:.5}); p("M58 82q4 -14 14 -14t14 14z","#b38a7a"); fish(p,44,50,1,"#ff9234"); fish(p,82,60,.8,"#f45e79"); fish(p,72,44,.62,"#ffd84a"); fish(p,40,70,.7,"#7a63c9"); p.line(O(58,42,2)+O(61,35,1.500)+O(96,44,2.200),"#fff",1.200); p.line("M12 40V74","#ffffffa0",4); p(R(2,26,122,7,2),"#4d5a78"); }],
    telescope:[82,p=>{ p.line("M42 58L22 98M42 58L62 98M42 58V96",DARK,4); p("M8 74L62 24L72 35L18 84z","#d9584f"); p("M58 20L64 14L82 34L76 40z","#e9b23a"); p(R(6,70,14,12,3),"#4b5670"); p(O(42,58,5),GOLD); }],
    starmap:[64,p=>{ p(R(3,16,58,46,2),"#2c3f7d"); p.line("M12 50L22 34L34 40L42 26L54 30","#9fc3ff",1.200); p.flat(O(12,50,2)+O(22,34,2.600)+O(34,40,2)+O(42,26,2.800)+O(54,30,2)+O(48,52,1.500)+O(18,22,1.500)+O(30,54,1.500),"#fff3b0"); }],
    planets:[60,p=>{ for (const [x,y,r,c] of [[12,34,7,"#ef7d52"],[31,48,10,"#f2c14e"],[49,30,6,"#62b0e6"]]) { rope(p,x,y-r); p(O(x,y,r),c); } p.line("M17 51Q31 58 45 45",INK,2.400); p.line("M17 51Q31 58 45 45","#e79a5a",1.200); }],
    bench:[90,p=>{ p(R(3,58,84,8,2),PALE); legs(p,[8,78],66); p(R(12,80,66,4,1),WOOD); p(R(18,86,20,12,1)+R(46,84,24,14,1),"#d9574f"); p(R(8,46,16,12,2),STEEL); p.line("M3 52h9",INK,2.600); p("M40 58q2 -9 12 -9h12v9z",WOOD); p.flat(O(74,55,3)+O(80,56,2.500),"#f6dba6"); }],
    tools:[62,p=>{ p(R(3,14,56,44,2),"#f1d6a2"); p(R(9,20,14,7,1.500),STEEL,{depth:.4}); p(R(14.500,27,3.500,22,1),DARK,{depth:.3}); p("M30 20h16l7 6h-23z",STEEL,{depth:.4}); p(R(45,24,9,9,2.500),"#e2574c",{depth:.4}); p("M34 38a5 5 0 1 1 7 6l7 9l-4 3l-7 -9a5 5 0 0 1 -6 -4l5 0z",STEEL,{depth:.4}); }],
    gears:[52,p=>{ cog(p,20,34,16,9,"#e0a33a"); cog(p,40,56,11,7,"#b9793f"); cog(p,17,64,9,6,STEEL); }],
    rings:[46,p=>{ rope(p,12,44); rope(p,34,44); for (const x of [12,34]) { p.line(O(x,52,7.500),INK,5); p.line(O(x,52,7.500),GOLD,2.600); } }],
    trampoline:[78,p=>{ p.line("M12 82L8 98M66 82L70 98M30 85V98M48 85V98",INK,3); p(O(39,81,36,6),"#4a90d6"); p(O(39,79.500,27,3.600),"#38425f",{depth:.3}); }],
    bars:[42,p=>{ p(many(9,i=>R(5,14+i*9,32,3.600,1.500)),PALE,{depth:.3}); p(R(3,8,5,90,1.500)+R(34,8,5,90,1.500),WOOD); }],
    balls:[46,p=>{ ball(p,14,11,"#4a90d6","#fff"); ball(p,34,9,"#f3a33c","#e2574c"); p(O(24,74,7),"#7bc65f"); }],
    oven:[70,p=>{ p("M6 98V58Q6 26 35 26T64 58V98z","#c96f55"); p.line("M8 48h12M50 48h12M7 62h9M54 62h9M6 76h9M55 76h9M24 32v7M46 32v7","#8d4636",1.600); p(R(28,2,14,26,1),"#c96f55"); p("M19 86V66Q19 50 35 50T51 66V86z","#3d2730"); p.flat("M23 86q-1 -14 6 -20q1 7 5 9q0 -10 5 -14q3 9 6 12q4 5 2 13z","#ff9a2e"); p.flat("M29 86q0 -8 5 -11q2 4 5 5q2 3 1 6z","#ffe06a"); p(R(12,86,46,5,1.500),PALE); }],
    cake:[48,p=>{ p.line("M24 98V84",INK,5); p(O(24,97,12,3),STEEL); p(O(24,83,22,4),"#eef2f5"); p(R(7,64,34,18,3),"#f7a8bd"); p(R(12,48,24,16,3),"#fff2dc"); p(R(17,35,14,13,3),"#8ed0e8"); p.flat(many(5,i=>O(11+i*6.600,65,3.400)),"#fff"); p.flat(many(4,i=>O(15+i*6,49,2.600)),"#ef6f8e"); p(O(24,31,4),"#e2374c"); }],
    pastry:[82,p=>{ p(R(3,64,76,6,2),"#fff"); p("M5 70h72v14q-9 7 -18 0q-9 7 -18 0q-9 7 -18 0q-9 7 -18 0z","#ef86a6"); legs(p,[8,70],84); for (let i=0;i<3;i++) { const x=14+i*15; p(`M${x-6} 54h12l-2 10h-8z`,"#d98f4a",{depth:.5}); p(O(x,51,7,5.500),["#fff","#f7a8bd","#9fdcc7"][i],{depth:.5}); p.flat(O(x,45,2),"#e2374c"); } p(O(66,57,11,7),"#d28a3e"); p.line("M59 54l5 4M65 51l5 4","#fff0cc",1.600); }],
    tipi:[76,p=>{ p.line("M34 12L46 34M44 12L30 34",DARK,3); p("M38 22L72 98H4z","#fff0cf"); p("M38 22L49 47H27z","#5bb7a6"); p("M38 44L52 98H24z","#7b4a6a"); p.flat("M12 84l3 -6l3 6zM60 84l3 -6l3 6zM55 72l3 -6l3 6zM17 72l3 -6l3 6z","#e2574c"); }],
    blocks:[42,p=>{ p(R(3,80,17,18,2),"#4a90d6"); p(R(21,80,17,18,2),"#f6d24a"); p(R(11,62,18,18,2),"#e2574c"); p(R(13,46,14,16,2),"#63b35a"); p("M11 46L20 32L29 46z","#9a68c9"); }],
    train:[88,p=>{ p.line("M0 97H88","#8a5230",2.600); p(R(4,72,24,18,2),"#4a90d6"); p(R(6,64,8,8,1)+R(16,66,8,6,1),"#f6d24a",{depth:.4}); p(R(34,72,20,18,2),"#63b35a"); p(R(60,74,24,16,4),"#e2574c"); p(R(58,58,13,30,2),"#e2574c"); p.flat(R(61,62,7,8,1),GLASS); p(R(76,64,5,10,1),INK); p.line("M28 84h6M54 84h6",INK,2.400); for (const x of [10,22,39,49,64,78]) p(O(x,92,4.500),"#ffd76a",{depth:.4}); p.flat(O(80,54,5)+O(86,47,3.500),"#ffffffcc"); }],
    washers:[84,p=>{ for (const x of [3,43]) { p(R(x,50,38,48,4),WHITE); p.flat(O(x+8,57,2)+O(x+14,57,2),INK); p(R(x+20,54,13,6,1),"#8fd3c4",{depth:.3}); p(O(x+19,78,13),STEEL); p.flat(O(x+19,78,9.500),"#7cc4ea"); p.flat(O(x+15,80,4)+O(x+22,81,4),x>10 ? "#ef86a6" : "#fff"); } p(R(10,36,14,14,2),"#f3a33c"); }],
    line:[98,p=>{ p.line("M0 16Q49 30 98 16",INK,1.800); const sock=(x,y,c)=>{ p(`M${x} ${y}h8v14l7 5q1 5 -4 5l-11 -5z`,c); p.flat(R(x+1,y+3,6,3,.5),"#fff"); }; sock(8,19,"#e2574c"); sock(26,22,"#4a90d6"); p("M46 24l6 -1h10l6 1l8 8l-6 6l-3 -2v18H49V36l-3 2l-6 -6z","#f6d24a"); sock(82,20,"#63b35a"); }],
    laundry:[42,p=>{ p(O(13,72,9)+O(27,70,10),"#8ec7ee"); p(O(20,68,8),"#f7a8bd"); p("M3 72H39L35 98H7z",PALE); p.line("M5 80H37M6 88H36",WOOD,1.800); }],
    dino:[138,p=>{ p(R(4,92,130,6,2),"#8d7a86"); const bone="#fff4dc", b=d=>{ p.line(d,INK,7.500); p.line(d,bone,4.200); };
      b("M6 40Q24 64 48 56Q74 40 94 48Q108 52 110 30"); for (let i=0;i<5;i++) b(`M${56+i*8} ${52-i%2}q-3 12 3 ${17-Math.abs(i-2)*2}`); b("M50 58L46 76L52 90M96 50L98 74L92 90"); b("M56 58L62 78L58 90M88 50L84 74L88 90"); p("M104 28Q104 16 116 16H128Q136 18 134 27L118 34Q106 36 104 28z",bone); p(O(116,23,3.200),INK,{depth:0}); p.line("M120 31l2 -3l2 2.500l2 -3l2 2l2 -2.600",INK,1.400); }],
    egg:[40,p=>{ p("M8 98V74h24v24z","#c9b7d6"); p(R(4,70,32,6,1.500),"#e5d8ee"); p("M20 38Q33 46 32 58T20 70T8 58T20 38z","#a5dcb4"); p.flat(O(15,54,2.600)+O(25,50,2.200)+O(22,62,2.800),"#5aa874"); }],
    screen:[104,p=>{ p(R(3,16,98,56,3),"#3a2f4a"); p.flat(R(8,21,88,46,1),"#9fdcf6"); p.flat("M8 52Q30 46 52 52T96 50V67H8z","#3f8fd0"); p.flat(O(82,31,6),"#ffe27a"); p("M34 54H66L60 62H40z","#b5523c",{depth:.4}); p("M49 50V26L64 50zM46 50V32L36 50z","#fff",{depth:.4}); }],
    seats:[84,p=>{ for (let i=0;i<3;i++) { const x=3+i*27; p(R(x+2,58,20,26,7),"#c93c4d"); p(R(x,78,24,11,4),"#e2574c"); p(R(x+8,88,8,10,1),INK,{depth:0}); } }],
    lab:[98,p=>{ p(R(3,66,92,6,1.500),"#dfe8ee"); legs(p,[8,86],72,STEEL); flask(p,18,66,"#6fcf6a"); flask(p,42,65,"#ff8fb0",true); flask(p,66,66,"#ffcf3f"); p.line("M46 41q8 -16 20 1",INK,1.800); p(R(80,46,8,20,3),"#e9f7fb",{depth:.4}); p.flat(R(81.500,54,5,11,2),"#7a8cf0"); p.flat(O(20,36,2.500)+O(15,30,1.800)+O(42,34,2.200),"#ffffffc0"); }],
    jars:[52,p=>{ for (let r=0;r<3;r++) { p(R(2,38+r*22,48,4,1),WOOD); for (let i=0;i<3;i++) { p(R(5+i*15,22+r*22,12,16,3),"#eef8fb",{depth:.4}); p.flat(R(6.500+i*15,28+r*22,9,9,2),FUN[(i*2+r*3)%7]); p(R(5+i*15,20+r*22,12,4,1),"#8d7a86",{depth:.3}); } } }],
    parlor:[98,p=>{ p(R(4,62,90,36,3),"#fff2dc"); p.flat(many(6,i=>R(6+i*15,65,7,31,1)),"#f7a8bd"); p(R(1,56,96,8,2),"#8ed0e8"); for (let i=0;i<4;i++) { const x=16+i*21; p(`M${x-7} 46h14l-7 14z`,"#e0a455",{depth:.4}); p(O(x,42,8,7.500),["#fff3c4","#f58aa8","#9b6a4d","#a9e0b8"][i]); } p("M2 8H96V20q-6 7 -12 0q-6 7 -12 0q-6 7 -12 0q-6 7 -11 0q-6 7 -12 0q-6 7 -12 0q-6 7 -12 0q-6 7 -11 0z","#ef6f8e"); }],
    cone:[38,p=>{ p("M8 54H30L19 98z","#e0a455"); p.line("M12 62l14 14M26 62l-14 14M10 56l6 6M28 56l-6 6","#a86a2c",1.400); p(O(12,48,9),"#f58aa8"); p(O(26,48,9),"#fff3c4"); p(O(19,36,10),"#9b6a4d"); p(O(19,24,3.600),"#e2374c"); }],
    sofa:[104,p=>{ p(R(9,50,86,36,11),"#4e9f94"); p(R(14,68,38,18,6)+R(52,68,38,18,6),"#69bdb0"); p(R(2,62,15,32,7)+R(87,62,15,32,7),"#4e9f94"); p("M24 54l14 4l-4 14l-14 -4z","#f6d24a"); p("M80 54l-14 4l4 14l14 -4z","#ef7d52"); legs(p,[10,90],93); }],
    painting:[56,p=>frame(p,3,16,50,34,hills(p))],
    dining:[116,p=>{ p("M6 98V44h5v26h16v28h-4V75H11v23zM110 98V44h-5v26H89v28h4V75h12v23z",WOOD); p(R(26,58,64,6,2),PALE); p("M28 63h60v10q-8 6 -15 0q-8 6 -15 0q-8 6 -15 0q-8 6 -15 0z","#fff"); legs(p,[34,78],74); p("M48 48h20q-1 10 -10 10T48 48z","#4a90d6"); steam(p,55,45); p(R(34,48,4,10,1)+R(78,48,4,10,1),"#fff",{depth:.3}); p.flat("M36 40q4 4 0 7q-4 -3 0 -7zM80 40q4 4 0 7q-4 -3 0 -7z","#ff9a2e"); }],
    dresser:[60,p=>{ p(R(4,20,52,40,2),PALE); p.line("M4 40h52"); for (let i=0;i<3;i++) { p(O(14+i*16,32,6.500),["#fff","#ffd76a","#8ec7ee"][i],{depth:.4}); p(R(9+i*16,48,9,10,3),["#e2574c","#63b35a","#9a68c9"][i],{depth:.4}); } p(R(2,60,56,38,2),WOOD); p.line("M30 62V96M2 76h56"); p.flat(O(24,69,1.600)+O(36,69,1.600)+O(24,84,1.600)+O(36,84,1.600),INK); }],
    rack:[80,p=>{ p.line("M8 98V24H72V98M2 98H14M66 98H78",INK,3.200); const dress=(x,c,long)=>{ p.line(`M${x} 24v6`,INK,1.800); p(`M${x-7} 32q7 -5 14 0l2 12l4 ${long}h-26l4 ${-long}z`,c); }; dress(20,"#ef6f8e",34); dress(39,"#5bb7a6",26); dress(58,"#f3a33c",36); }],
    mirror:[38,p=>{ p.line("M9 98L14 80M29 98L24 80",DARK,3.600); p(O(19,54,15,32),GOLD); p.flat(O(19,54,11,28),"#cfeefa"); p.flat("M11 58L22 34L27 36L13 68z","#fff9"); }],
    boxes:[48,p=>{ p(R(5,76,38,22,2),"#9a68c9"); p(R(3,72,42,7,2),"#b48ae0"); p(R(10,56,28,16,2),"#f6d24a"); p(R(8,52,32,6,2),"#ffe27a"); p.flat(R(21.500,79,5,19,0)+R(21.500,58,5,14,0),"#fff"); p("M14 52Q14 36 24 36T34 52z","#e2574c"); p(O(24,52,16,3.500),"#e2574c"); }],
    parcels:[88,p=>{ p(R(3,14,82,84,2),WOOD); p.flat(R(7,18,74,76,1),"#6f4228"); for (let r=0;r<3;r++) for (let i=0;i<3;i++) { const w=16+((i+r)%3)*3,h=13+((i*2+r)%3)*3,x=9+i*25,y=43+r*25; p(R(x,y-h,w,h,1),["#e2b47c","#f0cf9c","#c9945a"][(i+r)%3],{depth:.5}); p.flat(R(x+w/2-1.500,y-h,3,h,0),pick(i+r*2)); } p(R(6,43,76,3,.5)+R(6,68,76,3,.5),WOOD,{depth:.3}); }],
    mailbox:[36,p=>{ p(R(15,74,6,24,1),DARK); p("M4 76V52Q4 40 18 40T32 52V76z","#e2453c"); p(R(9,54,18,4,1.500),INK,{depth:0}); p(R(12,48,13,9,1),"#fff",{depth:.3}); p.line("M12 48l6.500 5l6.500 -5",INK,1.300); }],
    scale:[68,p=>{ p(R(3,68,62,6,1.500),PALE); legs(p,[8,56],74); p("M16 68q0 -14 14 -14t14 14z","#5d86c9"); p(O(30,62,5),"#fff",{depth:.3}); p.line("M30 62l2 -3",INK,1.500); p.line("M30 54v-6",INK,3); p(O(30,47,17,3),STEEL); p(R(20,30,20,15,1),"#e2b47c"); p.flat(R(28.500,30,3,15,0),"#e2574c"); p(R(48,60,15,8,1),"#fff",{depth:.3}); }],
    sewing:[72,p=>{ p(R(3,66,66,6,1.500),PALE); p.line("M10 72L20 98M62 72L52 98M14 86H58",INK,3); p("M16 66V58H50V40H24V34Q24 30 30 30H56Q60 30 60 36V66z","#3d4a72"); p(O(58,46,5.500),GOLD,{depth:.5}); p.line("M27 40V58",INK,2.400); p("M4 66q8 -10 22 -7v7z","#ef86a6"); }],
    yarn:[44,p=>{ p(O(13,68,9.500),"#e2574c"); p(O(29,66,10.500),"#4a90d6"); p.line("M6 65q8 -5 14 2M7 71q7 -4 13 0M21 62q9 -5 16 3M20 69q9 -4 17 1","#ffffff90",1.500); p.line("M34 60L42 42M22 58L16 40",DARK,2.200); p("M4 72H40L36 98H8z",PALE); p.line("M5 80H39M6 89H38",WOOD,1.800); }],
    mannequin:[36,p=>{ p.line("M18 72V96M8 98L18 88L28 98",DARK,3.400); p("M10 34Q18 28 26 34Q32 44 27 54L31 74H5L9 54Q4 44 10 34z","#58b0cf"); p.line("M18 33V72","#fff",1.500); p(R(14,24,8,8,3),PALE); }],
    palm:[52,p=>{ p.line("M26 78Q22 54 27 32",DARK,6); p.line("M26 78Q22 54 27 32",WOOD,3.400); p(fan(27,32,7,165,375,28,6),"#4fae55"); pot(p,14,24,78,"#4a90d6"); }],
    hammock:[112,p=>{ p.line("M8 98L16 34M104 98L96 34",DARK,4.600); p.line("M16 40L30 58M96 40L82 58",INK,1.800); p("M28 56Q56 98 84 56Q74 72 56 72T28 56z","#f3a33c"); p.flat("M38 66q4 7 9 10l2 -4q-5 -2 -8 -6zM74 66q-4 7 -9 10l-2 -4q5 -2 8 -6z","#fff"); }],
    beach:[34,p=>ball(p,17,14,"#e2574c","#fff")],
    car:[132,p=>{ p("M8 88Q4 88 4 78Q6 66 26 64Q38 44 54 44H84Q98 46 106 64Q126 66 128 78Q128 88 122 88z","#e2453c"); p("M36 64Q44 50 56 50H64V64zM69 50H82Q92 52 97 64H69z",GLASS); p.line("M66 66V86M72 71h7",INK,1.800); p(O(121,74,4.500),"#ffe27a",{depth:.4}); wheel(p,32,12); wheel(p,102,12); }],
    tires:[44,p=>{ for (let i=0;i<3;i++) { p(R(5,78-i*20,34,20,8),"#42394c"); p.line(`M12 ${88-i*20}h20`,"#7d7288",2.200); } }],
    bike:[100,p=>{ for (const x of [22,78]) { p.line(O(x,78,18.500),INK,5); p.line(O(x,78,18.500),"#d7dde4",1.400); p.line(`M${x-17} 78H${x+17}M${x} 61V95M${x-12} 66L${x+12} 90M${x+12} 66L${x-12} 90`,"#9aa6b3",1); } const f="M22 78L38 50H68L48 78zM38 50L48 78M78 78L66 40"; p.line(f,INK,6); p.line(f,"#38a08c",3.200); p(R(28,42,18,6,3),DARK); p.line("M66 40h10",INK,3.600); p(O(48,78,5),GOLD); }],
    pump:[26,p=>{ p.line("M13 42V66M5 42H21",INK,3.600); p(R(8,62,10,32,2),"#f3a33c"); p(R(3,93,20,5,2),INK,{depth:0}); }],
    scooter:[70,p=>{ p.line("M16 90H50L60 36M50 36H68",INK,6); p.line("M16 90H50L60 36","#ef6f8e",3); p(R(14,84,36,5,2),"#4a90d6"); wheel(p,14,8); wheel(p,56,8); }],
    tractor:[110,p=>{ p(R(30,34,34,34,4),"#3f9e63"); p(R(35,39,24,18,2),GLASS); p(R(56,56,44,26,5),"#53b877"); p(R(84,36,5,20,1),INK,{depth:0}); p(R(94,62,6,10,1),"#ffe27a",{depth:.3}); p("M12 66h40v18H12z","#3f9e63"); wheel(p,30,22); wheel(p,88,13); }],
    boat:[126,p=>{ p.line("M62 60V10",DARK,3.600); p("M65 14L98 56H65z","#fff"); p("M59 22L36 56H59z","#ef7d52"); p("M10 60H116Q108 84 90 84H34Q14 82 10 60z","#4a90d6"); p.flat("M12 66H114L112 71H14z","#fff"); p.line("M8 90H118",INK,3.200); wheel(p,44,9); wheel(p,72,9); }],
    barrels:[60,p=>{ const b=(x,y)=>{ p(`M${x} ${y}h22q4 14 0 28h-22q-4 -14 0 -28z`,WOOD); p.line(`M${x-1.500} ${y+7}h25M${x-1.500} ${y+21}h25`,"#6d7a88",2.600); }; b(5,70); b(33,70); b(19,42); }],
    crates:[62,p=>{ const c=(x,y,s,k)=>{ p(R(x,y,s,s,1.500),k); p.line(`M${x+3} ${y+3}L${x+s-3} ${y+s-3}M${x+s-3} ${y+3}L${x+3} ${y+s-3}`,DARK,2.200); }; c(3,70,28,PALE); c(32,72,26,"#d9a05c"); c(15,44,26,"#e8bd84"); }],
    boiler:[76,p=>{ p.line("M22 0V30M58 44H76M34 30V14H64V0",INK,8); p.line("M22 0V30M58 44H76M34 30V14H64V0","#d98a4a",4.600); p(R(6,28,54,66,12),"#d9574f"); p(O(24,48,9),"#fff",{depth:.4}); p.line("M24 48l5 -4",INK,2); p(R(18,66,30,18,3),"#3d2730"); p.flat("M23 84q0 -10 6 -14q2 6 5 6q2 -5 5 -7q5 8 4 15z","#ff9a2e"); legs(p,[12,48],93); }]
  };

  // Tapeta: rodzaj, dwa kolory. Podłoga: kolor.
  const PAPER = {
    plain:()=>{},
    stripes:(p,w,c)=>p.flat(many(Math.ceil(w/18),i=>R(i*18,0,9,96,0)),c),
    dots:(p,w,c)=>p.flat(many(Math.ceil(w/13)*7,i=>O((i%Math.ceil(w/13))*13+(Math.floor(i/Math.ceil(w/13))%2)*6.500+3,7+Math.floor(i/Math.ceil(w/13))*13,1.900)),c),
    tiles:(p,w,c)=>p.line(many(Math.ceil(w/14),i=>`M${i*14} 0V96`)+many(7,i=>`M0 ${i*14+6}H${w}`),c,1.200),
    planks:(p,w,c)=>p.line(many(8,i=>`M0 ${i*12+8}H${w}`)+many(Math.ceil(w/23),i=>`M${i*23+(i%3)*7} ${(i%8)*12+8}v12`),c,1.300),
    bricks:(p,w,c)=>p.line(many(11,i=>`M0 ${i*9+3}H${w}`)+many(Math.ceil(w/18)*10,i=>{ const n=Math.ceil(w/18), r=Math.floor(i/n); return `M${(i%n)*18+(r%2)*9} ${r*9+3}v9`; }),c,1.200),
    stars:(p,w,c)=>p.flat(many(Math.ceil(w/9),i=>O((i*37+11)%w,(i*23+9)%88,1+(i%3)*.6)),c),
    waves:(p,w,c)=>p.line(many(6,r=>`M-8 ${r*16+8}`+many(Math.ceil(w/12)+1,()=>"q3 -5 6 0t6 0")),c,1.700)
  };
  const LIST = [
    ["plain","#f6c9a0","#f6c9a0","#b77b45",["window","bed","lamp","wardrobe"]],
    ["tiles","#d9f0dc","#a9d6b2","#cfa36c",["stove","sink","fridge"]],
    ["tiles","#cbe9f6","#93c9e2","#e8eef2",["basin","tub","towels"]],
    ["stripes","#d8b48a","#cda476","#80492c",["shelf","globe","armchair","standing"]],
    ["dots","#f9dfe8","#efb3c8","#a86a3e",["piano","cello","drums"]],
    ["planks","#dff0c0","#b9d592","#a3785a",["monstera","tomatoes","basket","can"]],
    ["plain","#e9e2f6","#e9e2f6","#c58f56",["pictures","easel","paints"]],
    ["waves","#bfe3f2","#94cde6","#3f6f98",["aquarium","beach","palm"]],
    ["stars","#3b4c8c","#ffe9a0","#5b4a7a",["starmap","telescope","planets"]],
    ["bricks","#e8c4a2","#cf9d74","#8d6a4c",["tools","bench","gears"]],
    ["plain","#ffd99c","#ffd99c","#5fa7c9",["bars","rings","trampoline","balls"]],
    ["tiles","#fff0d4","#eccf9d","#b56a4a",["oven","pastry","cake"]],
    ["dots","#c9ebdc","#8fcdb4","#d99b55",["tipi","train","blocks"]],
    ["stripes","#e4ecf7","#cbd9ee","#9fb3c6",["washers","line","laundry"]],
    ["plain","#cdbfe4","#cdbfe4","#7d6d92",["dino","egg"]],
    ["stripes","#8b3550","#7a2c45","#4b2536",["screen","seats","standing"]],
    ["tiles","#d4f1ea","#a3d8cb","#7f98a8",["lab","jars","planets"]],
    ["stripes","#fff6e4","#ffd3de","#f0a7b8",["parlor","cone","beach"]],
    ["stripes","#f7d774","#f0c955","#a9683c",["painting","sofa","standing","monstera"]],
    ["dots","#f3ddc4","#dfb98f","#94552f",["dresser","dining","window"]],
    ["waves","#f4cfe6","#e5a9cd","#b07a52",["rack","mirror","boxes"]],
    ["plain","#cfe0c8","#cfe0c8","#a57748",["parcels","scale","mailbox"]],
    ["dots","#fde9bd","#f2c877","#8f5d44",["sewing","mannequin","yarn","window"]],
    ["planks","#a9e0e6","#7cc6d1","#ecca8c",["palm","hammock","beach"]]
  ];
  const CELLARS = [
    ["bricks","#c9ccd6","#a8adbd","#7f8696",["car","tires"]],
    ["plain","#b9d3c4","#b9d3c4","#7b8a84",["bike","pump","crates"]],
    ["bricks","#d9b9a4","#bd9379","#8b7468",["tractor","barrels"]],
    ["plain","#c3cbe6","#c3cbe6","#7c83a0",["boat","tires"]],
    ["bricks","#dccfae","#bfae86","#8f8468",["scooter","tools","bench"]],
    ["plain","#cdbdb5","#cdbdb5","#7d6f69",["boiler","barrels","crates"]]
  ];

  // Maluje pokój o szerokości w (przy wysokości 100): tyle mebli z listy, ile się mieści, z równymi odstępami.
  function paint(p,w,[paper,wall,ink,floor,props],lit="#ffe9b0") {
    p.flat(R(0,0,w,100,0),wall);
    PAPER[paper](p,w,ink);
    const g=p.g, shade=g.createLinearGradient(0,0,0,100);
    shade.addColorStop(0,"#2b0f3a4a"); shade.addColorStop(.16,"#2b0f3a14"); shade.addColorStop(.75,"#2b0f3a00"); shade.addColorStop(1,"#2b0f3a24");
    g.fillStyle=shade; g.fillRect(0,0,w,100);
    p.flat(R(0,93,w,7,0),floor); p.flat(R(0,91,w,3,0),"#fff8ec"); p.line(`M0 91H${w}M0 94H${w}`,INK,1);
    {
      const x=w*.55, glow=g.createRadialGradient(x,14,3,x,14,95);
      glow.addColorStop(0,lit+"c8"); glow.addColorStop(.35,lit+"4a"); glow.addColorStop(1,lit+"00");
      g.fillStyle=glow; g.fillRect(0,0,w,100);
      p.line(`M${x} 0V7`,INK,1.600); p(`M${x-8} 13q0 -7 8 -7t8 7z`,"#e2574c",{depth:.5}); p.flat(O(x,13.500,4,2.600),"#fff7cf");
    }
    const row=[];
    let used=0;
    for (const name of props) if (used+PROPS[name][0]<=w-6) { row.push(PROPS[name]); used+=PROPS[name][0]; }
    const gap=(w-used)/(row.length+1);
    let x=gap;
    for (const [wide,draw] of row) { p.flat(O(x+wide/2,97.500,wide*.44,2.200),"#2b0f3a38"); p.at(x,0,1,draw); x+=wide+gap; }
  }
  return {LIST,CELLARS,paint};
})();
