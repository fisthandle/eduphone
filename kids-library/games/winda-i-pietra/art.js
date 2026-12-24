"use strict";
// Rysunki „Windy”, wszystkie własne. Każdy kształt dostaje ten sam kontur, światło z lewej
// u góry i cień z prawej u dołu, więc zwierzęta, meble i maszyny są z jednego świata.
const ART = (() => {
  const INK = "#3a2a3d";
  /* ---------- kształty: krótkie zapisy ścieżek SVG ---------- */
  const O = (x,y,r,q=r) => `M${x-r} ${y}a${r} ${q} 0 1 0 ${2*r} 0a${r} ${q} 0 1 0 ${-2*r} 0z`;
  const R = (x,y,w,h,r=2) => `M${x+r} ${y}h${w-2*r}q${r} 0 ${r} ${r}v${h-2*r}q0 ${r} ${-r} ${r}h${2*r-w}q${-r} 0 ${-r} ${-r}v${2*r-h}q0 ${-r} ${r} ${-r}z`;
  const many = (n,f) => Array.from({length:n},(_,i)=>f(i)).join("");

  // p(kształt, kolor) maluje bryłę. p.line rysuje samą kreskę, p.flat plamę bez konturu.
  function painter(g,px=1) {
    const thin = Math.max(1.7,.85/px);
    const p = (d,fill,{w=thin,depth=1,ink=INK}={}) => {
      const path = new Path2D(d);
      g.fillStyle = fill;
      g.fill(path);
      if (depth) {
        g.save();
        g.clip(path);
        g.lineWidth = 5*depth;
        g.strokeStyle = "#2a083a30";
        g.translate(-2*depth,-2.4*depth);
        g.stroke(path);
        g.strokeStyle = "#ffffff5c";
        g.lineWidth = 3*depth;
        g.translate(3.4*depth,4*depth);
        g.stroke(path);
        g.restore();
      }
      if (w) {
        g.lineWidth = w;
        g.strokeStyle = ink;
        g.stroke(path);
      }
    };
    p.line = (d,color=INK,w=thin) => {
      g.lineWidth = w;
      g.strokeStyle = color;
      g.stroke(new Path2D(d));
    };
    p.flat = (d,fill) => {
      g.fillStyle = fill;
      g.fill(new Path2D(d));
    };
    p.at = (x,y,s,draw) => {
      g.save();
      g.translate(x,y);
      g.scale(s,Math.abs(s));
      draw(p);
      g.restore();
    };
    p.g = g;
    return p;
  }
  // Osobne płótno w pikselach ekranu; draw rysuje w swoich jednostkach (high to wysokość rysunku).
  function sheet(w,h,high,draw) {
    const cv = document.createElement("canvas"), dpr = Math.min(3,window.devicePixelRatio || 1), s = h/high;
    cv.width = Math.ceil(w*dpr);
    cv.height = Math.ceil(h*dpr);
    cv.style.width = w+"px";
    cv.style.height = h+"px";
    const g = cv.getContext("2d");
    g.lineJoin = g.lineCap = "round";
    g.scale(s*dpr,s*dpr);
    draw(painter(g,s),w/s);
    return cv;
  }

  /* ---------- zwierzęta: 70 × 100, głowa osobno, żeby mogła kręcić „nie” ---------- */
  const eye = (p,x,y,r,mood) => {
    if (mood==="glad" || mood==="blink") {
      return p.line(mood==="glad" ? `M${x-r-.6} ${y+1.4}q${r+.6} ${-r-2.6} ${2*r+1.2} 0` : `M${x-r} ${y}q${r} 2.4 ${2*r} 0`,INK,2.3);
    }
    const look = mood==="no" ? 1.1 : 0;
    p.flat(O(x+look,y,r,r*1.14),"#2b1c30");
    p.flat(O(x+look-r*.28,y-r*.42,r*.38),"#fff");
    p.flat(O(x+look+r*.34,y+r*.42,r*.18),"#ffffffb0");
  };
  const eyes = (p,mood,x=10,y=30,r=3.7) => { eye(p,35-x,y,r,mood); eye(p,35+x,y,r,mood); };
  const blush = (p,x=18,y=38,c="#f2715f55") => p.flat(O(35-x,y,4.4,3)+O(35+x,y,4.4,3),c);
  const mouth = (p,mood,y=43,w=4.6) => {
    if (mood==="glad") {
      p(`M${35-w} ${y-1}q${w} 1.600 ${2*w} 0q-.6 ${w*1.7} ${-w} ${w*1.7}t${-w} ${-w*1.7}z`,"#b63a4c",{depth:0,w:1.5});
      p.flat(O(35,y+w*1.05,w*.5,w*.34),"#ff9aa2");
    } else p.line(mood==="no" ? `M${35-w*.8} ${y+2.6}q${w*.8} -2.600 ${w*1.6} 0` : `M${35-w} ${y}q${w/2} 3 ${w} .2q${w/2} 2.800 ${w} -.2`,INK,1.9);
  };
  const nose = (p,y,c="#3a2430",w=4.4) => { p.flat(`M${35-w} ${y-2}q${w} -2.400 ${2*w} 0q-.4 4.400 ${-w} 5.400q${-w+.4} -1 ${-w} -5.400z`,c); p.flat(O(35-w*.35,y-1.300,1.200,.8),"#ffffff90"); };

  // Każde zwierzę: futro, sweter i głowa. Głowa mieści się w 70 × 58.
  const ANIMALS = {
    bear:{fur:"#b0703f",wool:"#e0483e",head(p,m) {
      p(O(13,13,9.500)+O(57,13,9.500),"#b0703f"); p.flat(O(13,14,5)+O(57,14,5),"#f0bd8c");
      p(O(35,32,28,24.500),"#b9763f"); p.flat(O(35,42,12.500,9.500),"#f6d8ac");
      eyes(p,m,12,30); blush(p,20,39); nose(p,37); mouth(p,m,43);
    }},
    fox:{fur:"#ef7d33",wool:"#3b78c2",head(p,m) {
      p("M9 24L8 1Q21 3 28 13zM61 24L62 1Q49 3 42 13z","#ef7d33"); p.flat("M12.500 17L12 6Q18 8 22.500 13zM57.500 17L58 6Q52 8 47.500 13z","#5b2c2c");
      p("M35 9Q60 9 63 28Q63 40 47 49Q40 56 35 56T23 49Q7 40 7 28Q10 9 35 9z","#f58a3a");
      p.flat("M8 33Q22 28 27 38Q31 44 35 44T43 38Q48 28 62 33Q60 42 47 49Q40 56 35 56T23 49Q10 42 8 33z","#fff6e8");
      eyes(p,m,12.500,30); nose(p,43,"#3a2430",4); mouth(p,m,48.500,3.600);
    }},
    rabbit:{fur:"#efe6ea",wool:"#8a5cc4",head(p,m) {
      p("M22 24Q8 8 13 0Q26 0 30 20zM48 24Q62 8 57 0Q44 0 40 20z","#f3ebee"); p.flat("M22 19Q14 8 16 4Q23 6 26.500 18zM48 19Q56 8 54 4Q47 6 43.500 18z","#f6a5b4");
      p(O(35,36,25.500,21.500),"#f8f2f4"); eyes(p,m,11,34); blush(p,17.500,42,"#f5788855"); nose(p,40.500,"#e8697f",3.200);
      p.flat(R(32,46,2.800,4.600,1)+R(35.200,46,2.800,4.600,1),"#fff"); mouth(p,m,45.500,4);
    }},
    cat:{fur:"#69708f",wool:"#f0a32f",head(p,m) {
      p("M11 26L10 3L30 13zM59 26L60 3L40 13z","#69708f"); p.flat("M14.500 18L14 9L23 13.500zM55.500 18L56 9L47 13.500z","#f3a9b4");
      p(O(35,33,27,23),"#757d9e"); p.flat("M27 10.500Q30 18 29.500 21M35 9.500V20M43 10.500Q40 18 40.500 21","#0000"); p.line("M28 12L29.500 19M35 10.500V18.500M42 12L40.500 19","#4d5372",3);
      if (m==="glad" || m==="blink") eyes(p,m,12,31);
      else for (const x of [23,47]) { p.flat(O(x,31,5.600,5.800),"#d9ef7a"); p.flat(O(x+(m==="no" ? 1.600 : 0),31,2.600,4.700),"#251a2c"); p.flat(O(x-1.200,28.800,1.300),"#fff"); }
      p.flat(O(35,42,8.500,6.200),"#eceef6"); nose(p,39.500,"#e8697f",3); mouth(p,m,43.500,4); p.line("M13 40L3 38M13 43.500L4 45M57 40L67 38M57 43.500L66 45",INK,1.200);
    }},
    frog:{fur:"#74b843",wool:"#f3d13b",head(p,m) {
      p(O(19,14,10.500)+O(51,14,10.500),"#7cc24a"); p(O(35,34,30,21.500),"#84ca50");
      if (m==="glad" || m==="blink") for (const x of [19,51]) eye(p,x,12.500,5,m);
      else for (const x of [19,51]) { p.flat(O(x,14,7,7.200),"#fff"); eye(p,x+(m==="no" ? .8 : 0),14.600,4.300,"calm"); }
      p.flat(O(35,44,18,8.500),"#c8ea94"); p.flat(O(31,33,1.100)+O(39,33,1.100),INK); blush(p,22,36,"#f2715f50");
      if (m==="glad") mouth(p,m,40,9); else p.line(m==="no" ? "M23 44Q35 37 47 44" : "M20 39Q35 50 50 39",INK,2.200);
    }},
    pig:{fur:"#f3a1b4",wool:"#38a08c",head(p,m) {
      p("M10 25Q4 5 13 5Q24 7 27 16zM60 25Q66 5 57 5Q46 7 43 16z","#ee8fa5"); p(O(35,33,27.500,23.500),"#f7b0c0");
      eyes(p,m,12.500,28.500); blush(p,20,38,"#e8506a50"); p(O(35,39,10,7),"#ee8ea4",{w:1.600}); p.flat(O(31.200,39,1.900,2.700)+O(38.800,39,1.900,2.700),"#a8455c"); mouth(p,m,49,4);
    }},
    penguin:{fur:"#38507e",wool:"#e8584c",head(p,m) {
      p(O(35,31,27,26),"#3f5a8c"); p.flat("M35 17Q42 9 51 14Q60 22 56 37Q50 55 35 55T14 37Q10 22 19 14Q28 9 35 17z","#fdfbf6");
      eyes(p,m,10.500,29,3.900); blush(p,17,38); p(m==="glad" ? "M27.500 35Q35 31 42.500 35Q41 46 35 47T27.500 35z" : "M27.500 36Q35 32 42.500 36Q38 42 35 42T27.500 36z","#f7a529",{w:1.600}); if (m==="glad") p.flat("M30.500 37.500Q35 36 39.500 37.500Q38 43 35 43.500T30.500 37.500z","#b63a4c");
      p.line("M31 6Q32 1 35.500 1M35 5.500Q37 1 41 2",INK,2);
    }},
    owl:{fur:"#a87546",wool:"#4c8fd0",head(p,m) {
      p("M10 22Q5 8 9 2Q19 6 27 12H43Q51 6 61 2Q65 8 60 22Q66 36 56 48Q46 56 35 56T14 48Q4 36 10 22z","#b27f4d");
      for (const x of [22,48]) { p(O(x,29,12.500),"#fff3da",{w:1.700}); if (m==="glad" || m==="blink") eye(p,x,29,5,m); else eye(p,x+(m==="no" ? 1.600 : 0),29,6.300,"calm"); }
      p("M30 35Q35 31 40 35Q38 44 35 45T30 35z","#f5a623",{w:1.600}); p.line("M23 50q3 3 6 0M32 51.500q3 3 6 0M41 50q3 3 6 0","#7f5430",1.700); p.line("M16 12Q26 15 32 21M54 12Q44 15 38 21","#7f5430",2.600);
    }},
    elephant:{fur:"#86a9c9",wool:"#ef8f36",head(p,m) {
      p("M18 16Q-3 6 1 30Q4 50 20 42zM52 16Q73 6 69 30Q66 50 50 42z","#7da1c3"); p.flat("M15 21Q3 15 5 30Q7 42 17 38zM55 21Q67 15 65 30Q63 42 53 38z","#f2b3bd");
      p("M35 7Q55 7 55 28Q55 46 44 47L43 56Q35 60 29 56Q28 53 31 52Q35 54 36 51L35 47Q15 47 15 28Q15 7 35 7z","#90b3d3");
      eyes(p,m,10.500,27,3.500); blush(p,14.500,35); p.line("M31 39q4 1.600 8 0M31.500 43q3.500 1.600 7.500 0","#6488ab",1.500); if (m==="glad") p.line("M24 42q3 4 7 3",INK,1.800); else p.line(m==="no" ? "M23 44q3 -2 6 0" : "M24 42q3 2.600 6 2",INK,1.700);
    }},
    lion:{fur:"#f0b23c",wool:"#3f9e63",head(p,m) {
      p(many(11,i=>{ const a=i*Math.PI/5.5; return O(+(35+22*Math.sin(a)).toFixed(1),+(32-19.5*Math.cos(a)).toFixed(1),9.500,9); }),"#c4662a"); p.flat(O(35,32,24,21),"#c4662a");
      p(O(17,14,6)+O(53,14,6),"#f0b23c"); p(O(35,34,20.500,18.500),"#f6be4b"); p.flat(O(35,43,9.500,6.800),"#fff0cc"); eyes(p,m,9,31,3.400); blush(p,14.500,38); nose(p,39,"#7a3b24",3.600); mouth(p,m,44,3.800);
    }},
    panda:{fur:"#35313f",wool:"#58b0cf",head(p,m) {
      p(O(13,12,9)+O(57,12,9),"#35313f"); p(O(35,32,27.500,24),"#fbf8f3"); p.flat("M30 27Q29 20 22 21T14 34Q17 40 23 37T30 27zM40 27Q41 20 48 21T56 34Q53 40 47 37T40 27z","#35313f");
      if (m==="glad" || m==="blink") { p.line(m==="glad" ? "M19 31q4 -5 8 0M43 31q4 -5 8 0" : "M19 30q4 2.500 8 0M43 30q4 2.500 8 0","#fff",2.300); }
      else for (const x of [23,47]) { p.flat(O(x,29.500,4.200),"#fff"); p.flat(O(x+(m==="no" ? 1.300 : .3),29.800,2.700),"#1c1420"); p.flat(O(x-1,28.300,1.100),"#fff"); }
      blush(p,20,41); nose(p,39.500,"#35313f",3.600); mouth(p,m,44,4);
    }},
    hedgehog:{fur:"#f1cda0",wool:"#d8568e",head(p,m) {
      p("M35 1L41 6L48 3L51 10L59 10L59 18L66 21L63 28L69 34L63 39L64 46L56 47L52 53H18L14 47L6 46L7 39L1 34L7 28L4 21L11 18L11 10L19 10L22 3L29 6z","#7d5a45"); p.line("M20 14l4 5M35 7v7M50 14l-4 5M10 27l6 2M60 27l-6 2","#5e4131",2);
      p("M35 15Q55 15 55 34Q55 54 35 54T15 34Q15 15 35 15z","#f6d9b2"); p.flat("M35 15Q55 15 55 34L46 24L40 30L35 22L30 30L24 24L15 34Q15 15 35 15z","#7d5a45");
      eyes(p,m,9.500,36,3.500); blush(p,14.500,43); nose(p,42,"#3a2430",4); mouth(p,m,47,3.800);
    }}
  };
  const feet = (p,a) => p(O(25,95.500,9,4.800)+O(45,95.500,9,4.800),a.fur);
  function body(p,kind,pose) {
    const a = ANIMALS[kind];
    feet(p,a);
    if (pose==="cheer") p("M17 66Q3 60 3 49Q4 43 10 45Q13 55 24 60zM53 66Q67 60 67 49Q66 43 60 45Q57 55 46 60z",a.fur);
    p("M35 50Q53 50 54 72Q55 93 35 93T16 72Q17 50 35 50z",a.wool);
    p.line("M20 88Q35 95 50 88","#ffffff66",2.600);
    if (pose!=="cheer") p("M18 60Q8 66 11 78Q15 82 19 78Q17 70 23 66zM52 60Q62 66 59 78Q55 82 51 78Q53 70 47 66z",a.fur);
    p(R(24,51,22,7,3.500),"#fff8ea",{depth:.5});
  }
  // Głowa jest odrobinę mniejsza od swojego pola, żeby uszy i wąsy nie dotykały brzegu płótna.
  function head(p,kind,mood) {
    p.g.save();
    p.g.translate(2.100,3);
    p.g.scale(.94,.94);
    ANIMALS[kind].head(p,mood);
    p.g.restore();
  }
  const paws = (p,kind) => p(O(8,64,5.500,5)+O(62,64,5.500,5),ANIMALS[kind].fur,{depth:.7});

  return {INK,O,R,many,painter,sheet,ANIMALS,body,head,paws};
})();
