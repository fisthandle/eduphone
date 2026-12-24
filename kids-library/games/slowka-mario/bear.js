// Miś z „Popraw Misia!” jako kukiełka: te same proporcje i kolory, ale głowa, łapy, nogi i miny ruszają się osobno.
// Czynność to funkcja czasu, która mówi, gdzie mają być stawy. Kukiełka dojeżdża do nich płynnie.
// Jednostki jak w pierwowzorze: środek głowy to 0,0, podłoga jest na 178.
const Bear = (() => {
  const INK = "#43251f";
  const SKINS = {
    bear:{fur:["#f2b467","#9d4c28"], edge:"#72351f", arm:["#be7037","#814225"], leg:["#2f7d98","#244765"], cloth:["#55a9bb","#185372"], patch:"#7cc4d4", scarf:["#ed5742","#a02b26"], sole:"#e8a767", palm:"#944c32"},
    cat:{fur:["#ffc07a","#dd7427"], edge:"#8a431c", arm:["#ee9647","#a9561f"], leg:["#8d6bbd","#4b3279"], cloth:["#b497dd","#6a489c"], patch:"#cdb7ec", scarf:["#2fb874","#0c7345"], sole:"#ffd9ab", palm:"#b4603a"}
  };
  const oval = (x,y,rx,ry,look) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${look}/>`;
  const line = (d,color,width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const both = part => part(-1)+part(1);
  const OUTLINE = {stroke:"#574339","stroke-width":3,"stroke-linejoin":"round","stroke-linecap":"round"};

  // Odcienie wspólne dla wszystkich kukiełek na stronie.
  document.body.insertAdjacentHTML("afterbegin",`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    ${Object.entries(SKINS).map(([kind,{fur,cloth}]) => `
      <radialGradient id="${kind}Fur" cx=".5" cy=".5" r=".56" fx=".38" fy=".28"><stop stop-color="${fur[0]}"/><stop offset="1" stop-color="${fur[1]}"/></radialGradient>
      <linearGradient id="${kind}Cloth" x2="0" y2="1"><stop stop-color="${cloth[0]}"/><stop offset="1" stop-color="${cloth[1]}"/></linearGradient>`).join("")}
    <radialGradient id="muzzle" cy=".35"><stop stop-color="#fff5d3"/><stop offset="1" stop-color="#f3c78f"/></radialGradient>
    <linearGradient id="noseTip" x2="0" y2="1"><stop stop-color="#6b3e30"/><stop offset="1" stop-color="#281712"/></linearGradient>
  </defs></svg>`);

  function drawing(kind) {
    const s = SKINS[kind], cat = kind==="cat", fur = `fill="url(#${kind}Fur)" stroke="${s.edge}" stroke-width="2"`;
    const ear = cat
      ? d => `<path d="M${d*18} -48Q${d*42} -92 ${d*60} -84Q${d*72} -50 ${d*62} -18Z" ${fur} stroke-linejoin="round"/><path class="front" d="M${d*36} -52Q${d*50} -74 ${d*57} -70Q${d*62} -48 ${d*56} -32Z" fill="#ef9a83"/>`
      : d => oval(d*52,-37,24,25,fur)+`<g class="front">${oval(d*52,-36,14,15,'fill="#743723"')}${oval(d*52,-32,12,10,'fill="#dc8763"')}</g>`;
    const paw = d => `<g class="paw">${oval(0,0,17,18,fur)}<g class="front">${[-1,0,1].map(i => oval(i*6,-6,2.4,3,`fill="${s.palm}"`)).join("")}${oval(0,4,7,6,`fill="${s.palm}"`)}</g></g>`;
    return `${oval(0,176,64,9,'fill="#4a2c18" opacity=".22"')}<g class="all">
      ${cat ? line("M40 118Q92 122 84 74Q80 52 96 46",s.arm[1],19)+line("M40 118Q92 122 84 74Q80 52 96 46",s.arm[0],14) : ""}
      <g class="arms">${both(() => `<path class="arm" fill="none" stroke="${s.arm[1]}" stroke-width="30" stroke-linecap="round"/><path class="arm" fill="none" stroke="${s.arm[0]}" stroke-width="25" stroke-linecap="round"/>`)}</g>
      ${oval(0,76,58,56,fur)}
      ${both(() => `<path class="leg" fill="none" stroke="${s.leg[1]}" stroke-width="42" stroke-linejoin="round"/><path class="leg" fill="none" stroke="${s.leg[0]}" stroke-width="37" stroke-linejoin="round"/>`)}
      <rect x="-45" y="64" width="90" height="60" rx="23" fill="url(#${kind}Cloth)" stroke="${s.leg[1]}" stroke-width="2"/>
      <g class="front">${both(d => line(`M${d*33} 46L${d*26} 80`,s.leg[0],15)+oval(d*26,77,5,5,'fill="#ffbf52" stroke="#905329"'))}
        <path d="M-15 92H15V101Q15 113 0 113Q-15 113 -15 101Z" fill="${s.patch}" opacity=".55" stroke="${s.leg[1]}" stroke-width="1.5"/></g>
      <g class="rear">${both(d => line(`M${d*33} 44L${d*-22} 86`,s.leg[0],15))}${cat ? "" : oval(0,116,13,12,fur)}</g>
      ${both(() => `<g class="knee"><rect x="-11" y="-11" width="22" height="22" rx="6" fill="${s.patch}" stroke="${s.leg[1]}" stroke-width="1.5"/><rect x="-7.5" y="-7.5" width="15" height="15" rx="4" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="3 3" opacity=".8"/></g>
        <g class="foot"><ellipse rx="26" ${fur}/><ellipse class="sole" rx="15" ry="12" cy="2" fill="${s.sole}"/></g>`)}
      <g class="head">
        ${both(ear)}${oval(0,0,68,58,fur)}
        ${cat ? `<path d="M-19 -55L-13 -34L-7 -57L0 -31L7 -57L13 -34L19 -55" fill="${s.edge}" opacity=".45"/>` : [-1,0,1].map(i => line(`M${i*6-4} -55Q${i*6-2} -63 ${i*6+5} -62`,"#a75931",3)).join("")}
        ${oval(0,4,62,50,'class="rage" fill="#e5372a" opacity="0"')}
        <g class="front"><g class="face">
          ${both(d => oval(d*42,17,11,6,'class="cheek" fill="#ec8966"'))}
          ${both(() => `<g class="brow">${line("M-9 2Q0 -4 9 2",INK,3.4)}</g>`)}
          ${both(() => `<g class="eye">${oval(0,0,10.5,12.5,'fill="#ffefd4"')}<g class="iris">${oval(0,0,8.4,10.4,`fill="${INK}"`)}${oval(2.6,-4,3,3.2,'fill="#fff"')}</g></g><path class="lid" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`)}
          ${cat ? both(d => line(`M${d*28} 20L${d*66} 14M${d*28} 27L${d*64} 32`,s.edge,2)) : ""}
          ${oval(0,23,33,23,'fill="url(#muzzle)"')}
          <path class="milk" d="M-23 24Q-12 13 0 19Q12 13 23 24Q18 34 9 31Q0 28 -9 31Q-18 34 -23 24Z" fill="#fffefa" stroke="#d8cdb6" stroke-width="1.4" opacity="0"/>
          <g class="mouth">${line("M0 19V25",INK,2.2)}<path class="smile" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path class="gape" fill="#6d2420" stroke="${INK}" stroke-width="2"/><ellipse class="tongue" rx="7" ry="4" fill="#f48878"/></g>
          ${oval(0,12,12,8,'fill="url(#noseTip)"')}${oval(-4,9,3.2,1.7,'fill="#fbdfbf"')}
        </g></g>
      </g>
      <g class="scarf">${line("M-39 45Q0 72 39 45",s.scarf[1],15)}${line("M-39 43Q0 68 39 43",s.scarf[0],11)}<g class="front">${line("M20 55L33 68L36 84",s.scarf[1],14)}${line("M20 54L33 67L36 82",s.scarf[0],10.5)}</g></g>
      <g class="hold"></g><g class="paws">${both(paw)}</g>
    </g><g class="sparks"></g>`;
  }

  // Pozy wyjściowe. Lewa i prawa tak, jak widzi je dziecko.
  const STAND = {
    x:0, y:0, rot:0, sx:1, sy:1, head:0, headY:0, tilt:0, turn:0, nod:0, rage:0,
    lx:-60, ly:92, rx:60, ry:92, flx:-29, fly:162, frx:29, fry:162, sole:0, knee:3, kneeUp:0,
    eye:1, wide:1, lookX:0, lookY:0, lid:-1, brow:0, frown:0, smile:1, open:0, blush:1, milk:0,
    tx:0, ty:92, turnThing:0, big:.62
  };
  const STANCES = {
    stand:STAND,
    sit:{...STAND,flx:-45,fly:114,frx:45,fry:114,sole:1},
    stool:{...STAND,flx:-41,fly:168,frx:41,fry:168,knee:15,kneeUp:20,lx:-82,ly:68,rx:82,ry:68},
    hold:{...STAND,lx:-33,ly:94,rx:33,ry:94},
    read:{...STAND,lx:-45,ly:80,rx:45,ry:80,ty:74,big:1.05,lookY:3},
    hang:{...STAND,lx:-80,ly:34,rx:80,ry:34,flx:-22,frx:22,fly:158,fry:158,knee:6,wide:1.12,open:.3,brow:3}
  };

  const HAPPY = {eye:0, lid:1, open:.6, smile:1};
  const wave = (t,speed,size=1) => Math.sin(t*speed)*size;
  const ramp = (t,from,to) => { const x = Math.max(0,Math.min(1,(t-from)/(to-from))); return x*x*(3-2*x); };

  /* Czynności. `t` to sekundy od początku, `p` to poza do ustawienia, `b` to kukiełka. */
  const ACTS = {
    // Łapa przy uchu: miś też słucha polecenia.
    listen:{s:1.7, run(t,p) {
      const up = ramp(t,.1,.35)*(1-ramp(t,1.4,1.7));
      p.rx += (70-p.rx)*up; p.ry += (-22-p.ry)*up; p.tilt += 9*up; p.brow = 3*up; p.lookX = 2.6*up;
    }},
    hop:{s:.6, run(t,p) {
      const up = Math.sin(Math.PI*Math.min(1,t/.42));
      p.y = -22*up; p.lx -= 14*up; p.rx += 14*up; p.ly -= 34*up; p.ry -= 34*up; p.open = .4; p.sy = t>.42 ? .94 : 1;
    }},
    sleep:{s:2.6, run(t,p,b) {
      p.eye = 0; p.tilt = 9; p.smile = .5; p.headY = wave(t,2.6,2.5); p.open = Math.max(0,wave(t,2.6,.22));
      if (b.every(.75,t)) b.spark("z",{x:44,y:-44,dx:26,dy:-52,s:1.5});
      if (b.every(1.3,t)) sound("snore");
    }},
    sit:{s:2.3, run(t,p,b) {
      const drop = 1-ramp(t,0,.35);
      p.y = -34*drop; p.sy = 1-.1*Math.sin(Math.PI*ramp(t,.25,.65));
      p.fly += wave(t,7,8); p.fry -= wave(t,7,8);
      p.eye = t>.6 && t<1.9 ? 0 : 1; p.lid = 1; p.open = t>.5 ? .35 : 0; p.tilt = wave(t,3.5,5);
      if (b.once("puff",t>.3)) sound("puff");
    }},
    climb:{s:2.9, run(t,p,b) {
      const up = ramp(t,.15,1.9), step = t*9, top = t>1.95;
      p.y = -64*up;
      b.turnBack(t>.12 && !top);
      if (top) Object.assign(p,{ry:-8+wave(t,14,9), rx:74, lx:-52, ly:36, open:.7, eye:0, lid:1});
      else Object.assign(p,{lx:-46, rx:46, ly:-12+wave(step,1,20), ry:-12-wave(step,1,20), fly:150-wave(step,1,14), fry:150+wave(step,1,14), rot:wave(step,1,2.5)});
      if (!top && b.every(.35,t)) sound("knock");
    }},
    wash:{s:2.7, run(t,p,b) {
      if (t<1.9) {
        Object.assign(p,{lx:-30+wave(t,13,9), ly:14+wave(t+.12,13,11), rx:30+wave(t,13,9), ry:14-wave(t+.12,13,11), eye:0, tilt:wave(t,6,4), smile:.4});
        if (b.every(.16,t)) b.spark("bubble",{x:-46+Math.random()*92,y:20-Math.random()*60,dx:Math.random()*30-15,dy:-46,s:.9});
        if (b.every(.42,t)) sound("water");
      } else {
        Object.assign(p,{eye:0, lid:1, open:.6, ly:80, ry:80});
        if (b.once("shine",true)) { for (const x of [-52,56,8]) b.spark("shine",{x,y:x===8 ? -56 : -14,s:.7}); sound("ting"); }
      }
    }},
    read:{s:2.8, run(t,p,b) {
      const page = t%1.1;
      Object.assign(p,{lookX:-3.4+6.8*(page/1.1), lookY:3.4, tilt:wave(t,1.8,4), nod:3, open:.14+.14*wave(t,11), smile:1, brow:t>1.1 && t<2.2 ? 5 : 1});
      b.part(".page",`scale(${Math.cos(Math.PI*ramp(page,.78,1.1)).toFixed(3)} 1)`);
      if (b.every(1.1,t)) sound("page");
    }},
    eat:{s:3, run(t,p,b) {
      const up = ramp(t,0,.3)*(1-ramp(t,2.1,2.4)), bites = [.4,1,1.6].filter(at => t>at).length;
      Object.assign(p,{ly:94-50*up, ry:94-50*up, ty:92-50*up, nod:2*up});
      b.phase(bites);
      if (b.once("bite"+bites,bites)) {
        sound("crunch");
        for (const dx of [-26,-8,12,28]) b.spark("crumb",{x:dx/2,y:38,dx,dy:46,s:.6});
      }
      if (t<2.1) p.open = bites ? .25+.25*wave(t,17) : up; else Object.assign(p,HAPPY);
    }},
    drink:{s:2.9, run(t,p,b) {
      const up = ramp(t,0,.35)*(1-ramp(t,1.9,2.2)), left = 1-.94*ramp(t,.45,1.8);
      Object.assign(p,{ly:94-44*up, ry:94-44*up, ty:92-48*up, turnThing:-16*up, headY:-3*up, tilt:-5*up, milk:ramp(t,1.85,2)});
      b.part(".level",`translate(0 90) scale(1 ${left.toFixed(3)}) translate(0 -90)`);
      if (t<1.9) { p.eye = t>.4 ? 0 : 1; if (t>.45 && b.every(.42,t)) sound("gulp"); }
      else Object.assign(p,HAPPY,{open:t>2.3 ? .5 : 0});
    }},
    throw:{s:2.8, run(t,p,b) {
      const wind = ramp(t,0,.45), go = t-.6;
      if (go<0) return Object.assign(p,{rx:33+53*wind, ry:94-106*wind, lx:-33-33*wind, ly:94-52*wind, tx:4+84*wind, ty:92-128*wind, rot:7*wind, brow:-1, frown:-4});
      // Wysoki łuk nad głową, potem coraz niższe odbicia od podłogi.
      const hops = [[1.05,215],[.52,70],[.38,34],[.3,12]];
      let k = go, n = 0;
      while (n<3 && k>hops[n][0]) k -= hops[n++][0];
      const [time,height] = hops[n], u = Math.min(1,k/time), base = n ? 146 : -36+182*u;
      Object.assign(p,{tx:n ? -127-133*(go-1.05) : 88-205*go, ty:base-4*height*u*(1-u), turnThing:-400*go, rx:go<.3 ? -20 : 72, ry:go<.3 ? 30 : 34, lx:-72, ly:34, rot:go<.35 ? -8 : 0, lookX:-3.4, lookY:go<.6 ? -4 : 3, turn:-5, open:.6});
      if (b.once("throw",true)) sound("puff");
      if (n && b.once("bounce"+n,true)) sound("knock");
    }},
    hat:{s:2.7, run(t,p,b) {
      const up = ramp(t,0,.7), on = t>.95;
      Object.assign(p,{ty:92-151*up-14*Math.sin(Math.PI*up), big:.62+.42*up});
      if (!on) Object.assign(p,{lx:-33-19*up, ly:94-142*up, rx:33+19*up, ry:94-142*up, lookY:-4*up});
      else Object.assign(p,HAPPY,{lx:-74, ly:46, rx:74, ry:46, rot:wave(t,9,3.5), tilt:0});
      if (b.once("on",on)) { sound("ting"); for (const x of [-58,58]) b.spark("shine",{x,y:-70,s:.7}); }
    }},
    open:{s:3.2, run(t,p,b) {
      const wide = ramp(t,.35,.75), out = ramp(t,.6,2.6);
      Object.assign(p,{ty:104, big:.94, lx:-46-16*wide, ly:84-20*wide, rx:46+16*wide, ry:84-20*wide});
      b.part(".left",`rotate(${-140*wide} 12 34)`);
      b.part(".right",`rotate(${140*wide} 88 34)`);
      b.part(".butterfly",`translate(${50+wave(t,4,26)*out} ${46-150*out}) scale(${(.2+.9*Math.min(1,out*3)).toFixed(3)})`);
      b.part(".wings",`scale(${(.35+.65*Math.abs(wave(t,13))).toFixed(3)} 1)`);
      if (wide>.3) Object.assign(p,{open:.7, wide:1.18, brow:7, lookX:wave(t,4,3), lookY:3-8*out, headY:-3*out, milk:0});
      if (b.once("open",t>.35)) sound("page");
      if (b.once("fly",t>.75)) sound("ting");
    }},
    // Miś odpowiada tą częścią ciała, której dotyczy polecenie. `side` to lewa (0) albo prawa (1) strona.
    knee:{s:2, run:(t,p,b) => limb(p,b.side,"f",wave(t,7)*18*fade(t,2)+14*fade(t,2),-40*Math.abs(wave(t,3.5))*fade(t,2))},
    foot:{s:2, run(t,p,b) {
      const up = Math.max(0,wave(t,11));
      limb(p,b.side,"f",0,-26*up*fade(t,2));
      if (t<1.7 && b.every(.571,t)) sound("knock");
    }},
    hand:{s:2, run:(t,p,b) => limb(p,b.side,"",(12+wave(t,12)*14)*fade(t,2),-86*fade(t,2))},
    ear:{s:2, run(t,p) { p.tilt = wave(t,7,13)*fade(t,2); Object.assign(p,HAPPY,{open:.3}); }},
    nose:{s:2.8, run(t,p,b) {
      const tickle = ramp(t,.1,1)*(1-ramp(t,1.05,1.12)), away = ramp(t,1.12,1.75);
      Object.assign(p,{headY:-9*tickle+9*Math.exp(-((t-1.16)**2)*90), sy:1+.03*tickle, open:t<1.12 ? .8*tickle : .3, eye:t>.5 && t<1.5 ? 0 : 1, brow:7*tickle, nod:-5*tickle+7*Math.exp(-((t-1.16)**2)*90), lx:-52-26*tickle, rx:52+26*tickle, ly:84-30*tickle, ry:84-30*tickle});
      // Kichnięcie wyrzuca rzecz z nosa w górę i ląduje ona na głowie.
      b.part(".worn",`translate(0 ${-118*away-120*Math.sin(Math.PI*away)}) rotate(${360*away} 50 50)`);
      if (b.once("achoo",t>1.1)) { sound("sneeze"); for (const dx of [-60,-24,24,60]) b.spark("puff",{x:dx/5,y:26,dx,dy:16,s:.6}); }
      if (t>1.8) Object.assign(p,HAPPY);
    }},
    cheer:{s:2.2, run(t,p,b) {
      const up = Math.abs(wave(t,6.2));
      Object.assign(p,HAPPY,{y:-20*up, sy:1-.05*(1-up), fly:162-6*up, fry:162-6*up});
      if (b.stance!=="hold") Object.assign(p,{lx:-72, rx:72, ly:18-26*up, ry:18-26*up});
      if (b.every(.507,t)) sound("hop");
    }},
    // Miś podnosi nad głowę to, co chciał dostać.
    prize:{s:2.2, run(t,p,b) {
      ACTS.cheer.run(t,p,b);
      Object.assign(p,{lx:-34, rx:34, ly:-66, ry:-66, ty:-88});
    }},
    peek:{s:1.4, run(t,p) { Object.assign(p,{lookY:4.5, nod:9, headY:9*ramp(t,0,.3), tilt:wave(t,4,6), brow:5, smile:.1}); }},
    shake:{s:1.1, run(t,p) {
      Object.assign(p,{turn:wave(t,13,9), tilt:wave(t,13,2.5), brow:-1, frown:-9, smile:-.35});
    }},
    /* Uczucia: krótkie zdarzenie w pętli i mina, która po nim zostaje. */
    happy:{s:3.2, run(t,p,b) {
      const up = Math.abs(wave(t,6.2));
      Object.assign(p,HAPPY,{y:-20*up, lx:-72, rx:72, ly:18-26*up, ry:18-26*up});
      if (b.every(.55,t)) b.spark("heart",{x:Math.random()*150-75,y:-30,dy:-46,s:1.3});
      b.part(".flame",`translate(0 104) scale(${1+wave(t,19,.12)} ${1+wave(t,13,.2)}) translate(0 -104)`);
    }},
    sad:{s:5, run(t,p,b) {
      const drop = Math.max(0,t-.9), y = Math.min(118,240*drop*drop), down = ramp(t,1.2,1.7);
      Object.assign(p,{rx:44, ry:66, tx:58, ty:34, big:.86, lookX:3, lookY:-1+5*down});
      b.part(".scoop",`translate(0 ${y}) translate(50 60) scale(${1+.5*ramp(y,100,118)} ${1-.62*ramp(y,100,118)}) translate(-50 -60)`);
      if (t<.9) return Object.assign(p,{open:.4});
      Object.assign(p,{smile:1-2.3*down, frown:16*down, brow:3*down, headY:8*down, tilt:-5*down, nod:4*down, blush:.4, ly:100, sy:1-.03*down, eye:1-.2*down});
      if (t>1.8 && b.every(.5,t)) for (const x of [-30,30]) b.spark("tear",{x,y:12,dx:x/5,dy:74,s:.9});
    }},
    angry:{s:4.4, run(t,p,b) {
      const fall = ramp(t,.7,1.15), cross = ramp(t,1.1,1.4), stomp = Math.max(0,wave(t,13))*cross;
      b.part(".top",`translate(${44*fall} ${62*fall*fall}) rotate(${100*fall} 50 20)`);
      b.part(".middle",`translate(${-34*fall} ${30*fall*fall}) rotate(${-60*fall} 50 50)`);
      if (!cross) return;
      Object.assign(p,{rage:.42*cross, frown:-20*cross, brow:-6*cross, smile:1-2.1*cross, eye:1-.2*cross, blush:0, fly:162-22*stomp, y:-3*stomp, turn:wave(t,26,1.6)*cross, lx:-60-6*cross, rx:60+6*cross, ly:92-10*stomp, ry:92-10*stomp});
      if (b.every(.42,t)) for (const x of [-62,62]) b.spark("steam",{x,y:-44,dx:x/2,dy:-40,s:.8});
    }},
    scared:{s:4, run(t,p,b) {
      const flash = Math.max(0,1-Math.abs(t-.35)*5,1-Math.abs(t-.75)*6);
      b.part(".bolt",`translate(0 ${flash>.1 ? 0 : -900})`);
      Object.assign(p,{x:wave(t,46,1.8), lx:-22, ly:40, rx:22, ry:40, wide:1.22, frown:17, brow:7, open:.42, smile:-1, blush:0, headY:7, sy:.96, lookY:-2, lookX:-3, flx:-19, frx:19, knee:-3});
    }},
    tired:{s:4.6, run(t,p,b) {
      const yawn = ramp(t,.3,.9)*(1-ramp(t,1.9,2.4)), nod = ramp(t,2.7,3.8)*(1-ramp(t,4,4.15));
      Object.assign(p,{open:1.25*yawn, eye:yawn>.3 || nod>.55 ? 0 : .42, brow:5*yawn-1, frown:7, headY:-6*yawn+15*nod, tilt:-4+13*nod, smile:-.2, rx:60-38*yawn, ry:92-58*yawn, lx:-46, ly:82, sy:1+.02*yawn, blush:.5, rot:2*wave(t,1.4)});
      if (nod>.5 && b.every(.6,t)) b.spark("z",{x:44,y:-40,dx:24,dy:-44,s:1.3});
    }},
    surprised:{s:3.6, run(t,p,b) {
      const out = ramp(t,.5,.68), spring = out*(1+.16*Math.exp(-3*(t-.6))*wave(t-.6,17));
      b.part(".jack",`translate(50 62) scale(1 ${Math.max(.02,spring).toFixed(3)}) translate(-50 -62)`);
      b.part(".lid",`rotate(${-112*out} 14 62)`);
      if (!out) return Object.assign(p,{lookX:3, lookY:3, brow:2});
      const jolt = Math.exp(-3*Math.max(0,t-.6));
      Object.assign(p,{open:.95, smile:-.6, wide:1.3, brow:12, lx:-84, ly:26, rx:80, ry:22, y:-26*jolt*out, rot:-4, headY:-4, lookX:3, blush:.6});
      if (b.once("gasp",true)) for (const [x,y] of [[-80,-60],[-58,-86],[70,-84]]) b.spark("shine",{x,y,s:.9});
    }}
  };
  // Ruch jednej łapy (`""`) albo nogi (`"f"`) po wskazanej stronie, z radosną miną.
  function limb(p,side,kind,out,up) {
    const x = kind+(side ? "rx" : "lx"), y = kind+(side ? "ry" : "ly");
    p[x] += side ? out : -out;
    p[y] += up;
    Object.assign(p,{lookX:side ? 3 : -3, lookY:kind ? 4 : 0, open:.5});
  }
  function fade(t,end) { return ramp(t,0,.25)*(1-ramp(t,end-.35,end)); }

  /* Drobne rzeczy, które ulatują: bąbelki, litery Z, błyski, okruszki. */
  const SPARKS = {
    z:'<path d="M-6 -7H6L-6 7H6" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M-6 -7H6L-6 7H6" fill="none" stroke="#3b6fb5" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>',
    bubble:'<circle r="8" fill="#dff6ff" fill-opacity=".75" stroke="#7fc3e2" stroke-width="1.6"/><circle cx="-2.6" cy="-2.8" r="2.2" fill="#fff"/>',
    crumb:'<circle r="3.2" fill="#fff3cf" stroke="#d9a95c" stroke-width="1"/>',
    puff:'<circle r="9" fill="#fff" fill-opacity=".85" stroke="#b9cde0" stroke-width="1.4"/>',
    heart:'<path d="M0 9C-16 -2 -9 -13 0 -5C9 -13 16 -2 0 9Z" fill="#f0567d" stroke="#a82c50" stroke-width="1.5"/>',
    tear:'<path d="M0 -9C3 -3 6 -1 6 3A6 6 0 0 1 -6 3C-6 -1 -3 -3 0 -9Z" fill="#7fd0f5" stroke="#3389bd" stroke-width="1.4"/>',
    steam:'<path d="M-9 4A7 7 0 0 1 -5 -7A8 8 0 0 1 9 -4A6 6 0 0 1 7 7H-5Q-9 7 -9 4Z" fill="#fff" stroke="#9aa9b5" stroke-width="1.6"/>',
    shine:'<path d="M0 -13Q1.6 -1.6 13 0Q1.6 1.6 0 13Q-1.6 1.6 -13 0Q-1.6 -1.6 0 -13Z" fill="#fff6b8" stroke="#eab23c" stroke-width="1.4"/>'
  };

  /* ---------- wspólny zegar ---------- */
  const cast = new Set();
  let last;
  function frame(now) {
    const dt = Math.min(.05,(now-(last ?? now))/1000);
    last = now;
    for (const bear of cast) bear.svg.isConnected ? bear.step(now/1000,dt) : cast.delete(bear);
    if (cast.size) requestAnimationFrame(frame);
    else last = undefined;
  }

  function create(kind = "bear") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","-100 -96 200 280");
    svg.setAttribute("class","puppet "+kind);
    svg.innerHTML = drawing(kind);
    const $1 = name => svg.querySelector("."+name), $$ = name => [...svg.querySelectorAll("."+name)];
    const all = $1("all"), head = $1("head"), face = $1("face"), arms = $$("arm"), legs = $$("leg"), knees = $$("knee"), feet = $$("foot"), soles = $$("sole"), paws = $$("paw");
    const eyes = $$("eye"), irises = $$("iris"), lids = $$("lid"), brows = $$("brow"), cheeks = $$("cheek"), rage = $1("rage"), smile = $1("smile"), gape = $1("gape"), tongue = $1("tongue"), hold = $1("hold");
    const phase = Math.random()*9, move = (el,...t) => el.setAttribute("transform",t.join(" "));
    let stance = "stand", pose = {...STAND}, act = null, loop = false, pace = 1, since = 0, clock = performance.now()/1000, marks = {}, sparks = [], back = false;

    // Spokojny miś oddycha, mruga i rozgląda się.
    function idle(p) {
      const t = clock+phase;
      p.headY += wave(t,2.2,1.3);
      p.ly += wave(t,2.2,1.2);
      p.ry += wave(t,2.2,1.2);
      p.tilt += wave(t,.9,2.2);
      if (t%4.1<.13) p.eye = 0;
      const look = Math.floor(t/2.3)%4;
      p.lookX += [0,2.6,0,-2.6][look];
    }
    function draw() {
      const p = pose;
      move(all,`translate(${p.x} ${p.y}) rotate(${p.rot} 0 100) translate(0 176) scale(${p.sx} ${p.sy}) translate(0 -176)`);
      move(head,`translate(${p.head} ${p.headY}) rotate(${p.tilt} 0 44)`);
      move(face,`translate(${p.turn} ${p.nod})`);
      rage.setAttribute("opacity",p.rage);
      for (const [i,d] of [-1,1].entries()) {
        const x = i ? p.rx : p.lx, y = i ? p.ry : p.ly, sx = d*43, far = Math.hypot(x-sx,y-60);
        // Łokieć ucieka na zewnątrz, tym mocniej, im dalej sięga łapa i im bliżej środka jest.
        const elbow = `${(sx+x)/2+d*(6+.36*far)} ${(60+y)/2+4+14*Math.max(0,1-d*x/43)}`;
        for (const k of [0,1]) arms[i*2+k].setAttribute("d",`M${sx} 60Q${elbow} ${x} ${y}`);
        move(paws[i],`translate(${x} ${y})`);
        const fx = i ? p.frx : p.flx, fy = i ? p.fry : p.fly, ankle = fy-13+13*p.sole;
        const kx = (d*23+fx)/2+d*p.knee, ky = (112+ankle)/2-p.kneeUp;
        for (const k of [0,1]) legs[i*2+k].setAttribute("d",`M${d*23} 110L${kx} ${ky}L${fx} ${ankle}`);
        move(knees[i],`translate(${kx} ${ky})`);
        knees[i].style.opacity = 1-p.sole;
        move(feet[i],`translate(${fx} ${fy})`);
        feet[i].firstChild.setAttribute("ry",15+7*p.sole);
        soles[i].style.opacity = p.sole;
        const shut = p.eye<.25;
        eyes[i].style.display = shut ? "none" : "";
        lids[i].style.display = shut ? "" : "none";
        move(eyes[i],`translate(${d*27} -4) scale(${p.wide} ${p.wide*p.eye})`);
        move(irises[i],`translate(${1.6+p.lookX} ${p.lookY})`);
        lids[i].setAttribute("d",`M${d*27-9} -1Q${d*27} ${p.lid>0 ? -14 : 9} ${d*27+9} -1`);
        move(brows[i],`translate(${d*27} ${-23-p.brow}) rotate(${d*p.frown})`);
        cheeks[i].style.opacity = p.blush;
      }
      const wide = p.open>.12, w = 5+8*p.open, low = 27+16*p.open;
      smile.style.display = wide ? "none" : "";
      gape.style.display = wide ? "" : "none";
      tongue.style.display = p.open>.45 && p.smile>0 ? "" : "none";
      const [s0,s1,s2] = [25-2*p.smile,26.5+4.8*p.smile,27.5-3.5*p.smile];
      smile.setAttribute("d",`M-13 ${s2}Q-6 ${s1} 0 ${s0}Q6 ${s1} 13 ${s2}`);
      gape.setAttribute("d",`M${-w} 25Q0 ${19+4*p.smile} ${w} 25Q${w*.95} ${low} 0 ${low}Q${-w*.95} ${low} ${-w} 25Z`);
      move(tongue,`translate(0 ${low-5})`);
      $1("milk").setAttribute("opacity",p.milk);
      move(hold,`translate(${p.tx} ${p.ty}) rotate(${p.turnThing}) scale(${p.big}) translate(-50 -50)`);
    }
    // Rzeczy mają ten sam kontur co meble.
    const outline = el => { for (const name in OUTLINE) el.setAttribute(name,OUTLINE[name]); };
    outline(hold);
    // Rekwizyty zdarzenia, np. tort albo wieża, stoją na karcie obok kukiełki.
    const scope = () => svg.closest(".card") || svg;
    const JOINTS = {ear:head, nose:face, hat:head, hand:paws, knee:knees, foot:feet};
    const bear = {
      svg, side:0,
      get stance() { return stance; },
      // Poza spoczynkowa zależy od miejsca, w którym miś siedzi albo stoi.
      rest(name) {
        stance = name;
        bear.stop();
        sparks.forEach(({el}) => el.remove());
        sparks = [];
      },
      // Zwraca czas występu w milisekundach. W pętli miś powtarza zdarzenie do skutku.
      play(name,{side = 0,looped = false,rate = 1} = {}) {
        bear.stop();
        [act,loop,pace,since,bear.side] = [ACTS[name],looped,rate,clock,side];
        return act.s*1000/rate;
      },
      stop() {
        act = null;
        marks = {};
        bear.turnBack(false);
        bear.phase(0);
        scope().querySelectorAll("[data-moved]").forEach(el => el.removeAttribute("transform"));
      },
      hold(markup = "") { hold.innerHTML = markup; bear.phase(0); },
      // Rzecz na głowie, nosie, uchu, łapie, kolanie albo stopie rusza się razem z tą częścią ciała.
      wear(markup,{part,side = 0,x = 0,y = 0,size,flip = false}) {
        const joint = JOINTS[part], el = document.createElementNS(svg.namespaceURI,"g");
        el.setAttribute("class","wear");
        outline(el);
        move(el,`translate(${x} ${y}) scale(${(flip ? -1 : 1)*size/100} ${size/100}) translate(-50 -50)`);
        el.innerHTML = `<g class="worn">${markup}</g>`;
        (Array.isArray(joint) ? joint[side] : joint).append(el);
      },
      undress() { $$("wear").forEach(el => el.remove()); },
      // Kolejne wyglądy trzymanej rzeczy, np. całe jabłko, nadgryzione i ogryzek.
      phase(n) { hold.querySelectorAll(".phase").forEach((el,i) => { el.style.display = i===n ? "" : "none"; }); },
      // Wdrapując się, miś stoi tyłem: łapy sięgają przed niego, więc są za głową.
      turnBack(on) {
        if (back===on) return;
        back = on;
        svg.classList.toggle("back",on);
        all.insertBefore($1("paws"),on ? all.firstChild : null);
      },
      part(sel,transform) { for (const el of scope().querySelectorAll(sel)) { el.dataset.moved = ""; el.setAttribute("transform",transform); } },
      once(key,ready) { return ready && !marks[key] && (marks[key] = true); },
      every(gap,t) { const n = Math.floor(t/gap); if (marks[gap]===n) return false; marks[gap] = n; return true; },
      spark(kindOf,{x,y,dx = 0,dy = 0,s = 1}) {
        const el = document.createElementNS(svg.namespaceURI,"g");
        el.innerHTML = SPARKS[kindOf];
        $1("sparks").append(el);
        sparks.push({el,x,y,dx,dy,s,born:clock});
      },
      step(now,dt) {
        clock = now;
        const goal = {...STANCES[stance]};
        idle(goal);
        if (act && (clock-since)*pace>=act.s) {
          if (loop) [since,marks] = [clock,{}];
          else bear.stop();
        }
        act?.run((clock-since)*pace,goal,bear);
        const pull = 1-Math.exp(-dt*20);
        for (const key in goal) pose[key] += (goal[key]-pose[key])*pull;
        draw();
        sparks = sparks.filter(({el,x,y,dx,dy,s,born}) => {
          const k = (clock-born)/s;
          if (k>=1) return el.remove();
          move(el,`translate(${x+dx*k} ${y+pose.y+dy*k}) scale(${.5+.7*Math.min(1,k*3)})`);
          el.style.opacity = k<.7 ? 1 : (1-k)/.3;
          return true;
        });
      }
    };
    draw();
    cast.add(bear);
    if (cast.size===1) requestAnimationFrame(frame);
    return bear;
  }

  /* ---------- dźwięki czynności ---------- */
  let audio, hiss;
  const SOUNDS = { // [od Hz, do Hz, sekundy, głośność, czy szum]
    snore:[170,90,.75,.10,true], puff:[420,160,.22,.16,true], knock:[190,120,.07,.22,false], water:[2400,1300,.36,.10,true],
    crunch:[2600,700,.13,.2,true], gulp:[260,140,.14,.13,false], sneeze:[900,3200,.3,.24,true], hop:[300,520,.12,.05,false],
    ting:[1320,1760,.4,.05,false], page:[3200,1500,.2,.09,true], pop:[420,620,.07,.08,false], no:[210,165,.2,.09,false]
  };
  function sound(name) {
    try {
      audio ??= new AudioContext();
      audio.resume();
      const [from,to,time,volume,noisy] = SOUNDS[name], t = audio.currentTime, gain = audio.createGain();
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.exponentialRampToValueAtTime(volume,t+time*.2);
      gain.gain.exponentialRampToValueAtTime(.0001,t+time);
      gain.connect(audio.destination);
      let source, pitch;
      if (noisy) {
        if (!hiss) {
          hiss = audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
          const wave = hiss.getChannelData(0);
          for (let i=0;i<wave.length;i++) wave[i] = Math.random()*2-1;
        }
        source = audio.createBufferSource();
        source.buffer = hiss;
        const band = audio.createBiquadFilter();
        band.type = "bandpass";
        source.connect(band).connect(gain);
        pitch = band.frequency;
      } else {
        source = audio.createOscillator();
        source.type = "triangle";
        source.connect(gain);
        pitch = source.frequency;
      }
      pitch.setValueAtTime(from,t);
      pitch.exponentialRampToValueAtTime(to,t+time);
      source.start(t);
      source.stop(t+time);
    } catch (_) {}
  }

  return {create, sound, ACTS};
})();
