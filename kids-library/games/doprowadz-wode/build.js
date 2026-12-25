"use strict";
// „Zbuduj wodociąg”: dziecko samo układa rury z małej skrzynki, a wodę puszcza dopiero kranem.
// Korzysta z silnika wody i rysunków z index.html (bfs, casting, box, oval…).

// Adres to kolumna i rząd od 00, a po nim strony z wylotem: U góra, R prawo, D dół, L lewo.
// Kreska oddziela niebieską wodę od złotej. Stare rury są przykręcone do ziemi.
// Skrzynka: I prosta, L kolanko, T trójnik, X mostek.
const PIPELINES = [
  // tytuł, kolumny, rzędy, krany, kwiatki, skały, stare rury, skrzynka
  ["Pierwsze rury", 3,3, "01R", "21L", "", "", "I"],
  ["Pierwsze rury", 3,3, "01R", "12U", "", "", "L"],
  ["Pierwsze rury", 3,3, "00R", "21U", "", "", "IL"],
  ["Pierwsze rury", 4,4, "12R", "30L", "", "", "ILL"],
  ["Omiń skałę", 4,4, "32L", "03U", "12", "", "IILLL"],
  ["Pierwsze rury", 4,4, "23U", "02U", "", "", "IIILL"],

  ["Omiń skałę", 4,5, "03R", "24R", "23", "", "IIIILLLL"],
  ["Omiń skałę", 4,5, "10D", "04R", "21 13", "", "IIIILLL"],
  ["Omiń skałę", 4,5, "34L", "31L", "22 03", "", "IIIIIILL"],
  ["Omiń skałę", 4,5, "24U", "30D", "22 32", "", "IILLLLL"],
  ["Omiń skałę", 4,5, "22R", "00D", "30 21", "", "IIILLLLLL"],
  ["Omiń skałę", 4,5, "30D", "34L", "22 33", "", "IIIIILLL"],

  ["Dookoła", 5,5, "24U", "40L", "41", "", "LLLLLLL"],
  ["Policz kolanka", 4,5, "14U", "00R", "12", "", "IIIIILLL"],
  ["Dookoła", 4,4, "13R", "00R", "11", "", "ILLLLLL"],
  ["Policz kolanka", 5,5, "30D", "01D", "", "", "IIILL"],
  ["Dookoła", 5,5, "33L", "30L", "21 22", "", "IILLLLLL"],
  ["Policz kolanka", 5,5, "32U", "24L", "", "", "IIILLL"],

  ["Rozdziel wodę", 4,5, "00R", "23U 30L", "12", "", "IILLLT"],
  ["Rozdziel wodę", 5,5, "30D", "33U 12R", "21", "", "ILLLT"],
  ["Rozdziel wodę", 5,5, "42L", "20D 23U", "", "", "ILLT"],
  ["Rozdziel wodę", 5,5, "23U", "34L 42L", "", "", "IIILLLT"],
  ["Rozdziel wodę", 5,5, "13R", "10D 03U 20D", "", "", "LLLLTT"],
  ["Rozdziel wodę", 4,5, "11D", "32D 04U 01D", "", "", "IIILTT"],

  ["Stare rury", 5,5, "32L", "42D", "", "12RD 33RL", "IILL"],
  ["Stare rury", 4,5, "04U", "01R", "", "10RD 11UL 13UL 14RL", "IILLLL"],
  ["Stare rury", 5,5, "14L", "41U", "", "20RD 12UL 32RL", "IIILLLLL"],
  ["Stare rury", 5,5, "21D", "04R 03U", "32", "24RL 14RL 43DL", "IILLLLT"],
  ["Stare rury", 5,5, "31D", "03U 20D", "", "21UL 01RD 41UD", "IILLT"],
  ["Stare rury", 5,5, "00R", "43L 01D", "", "30DL 02UR 22RL", "IIIILT"],

  ["Dwa krany", 6,6, "25U|44U", "15U|50D", "42", "", "IIIILLLL"],
  ["Mostek", 6,6, "21R|42L", "50L|11U", "", "", "ILLLLLLX"],
  ["Mostek", 6,6, "31L|05U", "02U|10D", "", "", "IIIILLLX"],
  ["Mostek", 6,6, "15U|02R", "11D|40L", "", "", "IIIILLX"],
  ["Mostek", 5,6, "33L|02R", "11R 25U|40D", "", "", "IIIIILLTX"],
  ["Mostek", 5,6, "02R|04R", "42L 10D|31L", "", "", "IILLLLLTX"],

  // Dopisane później, od numeru 73. Zapis i podpowiedzi trzymają się numerów, więc nowe plansze dochodzą tylko tutaj.
  ["Omiń skałę", 4,3, "01R", "30L", "21", "", "LLI"],
  ["Omiń skałę", 4,5, "01R", "33D", "14", "", "IIILLL"],
  ["Dookoła", 4,4, "32L", "03U", "13", "", "LLLLL"],
  ["Rozdziel wodę", 3,3, "12U", "01R 21L", "", "", "T"],
  ["Stare rury", 3,3, "00R", "22U", "", "20DL 21UD", "I"],
  ["Dwa krany", 3,3, "00R|02R", "20L|22L", "", "", "II"],
  ["Dwa krany", 5,4, "10D|42L", "13U|40L", "", "", "IIILL"],
  ["Mostek", 3,3, "01R|10D", "21L|12U", "", "", "X"],
  ["Mostek", 4,5, "01R|24U", "30D|20D", "", "", "IIILX"]
];
// Trasa budowania: rozdział zaczyna się małą planszą z jedną nową rzeczą.
const CHAPTERS = [
  [37,38,39,40],            // przeciągnij, obróć, odkręć
  [73,41,74],               // skała
  [42,44,45,46,43,48,47],   // jakaś rura zostaje w skrzynce
  [52,54,50],               // tyle kolanek, ile trzeba
  [75,51,49,53],            // prosto się nie da
  [76,57,56,55,58,60,59],   // trójnik
  [77,61,62,63,65,66,64],   // stare rury
  [78,79,67],               // dwa krany
  [80,81,70,69,68,71,72]    // mostek
];
const PRACTICE = [37,38,39,73,76,77,78,80]; // widać tu samą nowość, więc nie liczą się do opanowania
const PARTS = {I:10, L:6, T:14, X:15}; // tak leżą w skrzynce

function makePipeline([title,w,h,taps,flowers,rocks,old,crate], index) {
  const cells = Array.from({length: w*h}, () => ({mask:0, turns:0}));
  function put(list, extra) {
    for (const [x,y,...sides] of list.match(/\S+/g) || []) {
      const mask = sides.reduce((sum,side) => sum | 1<<"URDL".indexOf(side),0);
      Object.assign(cells[y*w + +x],{mask},extra);
    }
  }
  taps.split("|").forEach((list,i) => put(list,{source:i+1}));
  flowers.split("|").forEach((list,i) => put(list,{goal:i+1}));
  put(rocks,{rock:true});
  put(old,{fixed:true});
  return {title,w,h,cells,goals:cells.filter(c => c.goal).length,crate:[...crate].map(kind => PARTS[kind]),practice:PRACTICE.includes(index+37)};
}

const beside = ({w,h},i,d) => {
  const x = i%w + DX[d], y = Math.floor(i/w) + DY[d];
  return x<0 || y<0 || x>=w || y>=h ? -1 : y*w+x;
};

// Wszystkie szczelne wodociągi z tej skrzynki. Idzie za wodą i do pierwszego wycieku przykłada każdą pasującą część.
function pipelines(level) {
  const cells = level.cells.map(c => ({...c})), spare = level.crate.slice(), found = [];
  (function search() {
    const {win,leaks,conflicts} = bfs({...level,cells});
    if (win) return found.push(cells.map(c => c.mask));
    if (conflicts.length || !leaks.length) return;
    // Dwa wycieki w jedno pole to miejsce na mostek, czyli na jedną część.
    const ends = leaks.map(({node,d}) => beside(level,node.i,d));
    if (new Set(ends).size>spare.length || ends.some(i => i<0 || cells[i].mask || cells[i].rock)) return;
    const cell = cells[ends[0]], entry = leaks[0].d^2;
    for (const part of new Set(spare)) {
      const k = spare.indexOf(part);
      spare.splice(k,1);
      for (const mask of new Set(DIRS.map(turns => rotate(part,turns)))) {
        if (!(mask & 1<<entry)) continue;
        cell.mask = mask;
        search();
      }
      cell.mask = 0;
      spare.splice(k,0,part);
    }
  })();
  return found;
}

/* ---------- budowa ---------- */
const DRY = {nodes:[],queue:[],leaks:[],conflicts:[],watered:0,win:false};
const LEAK_TIME = 1700;
let parts, crate, open, trial, shutAt, trace, untested, misses, picked, drag, dragged, touched, wheel, answers, hintPart, noise;

function setUp() {
  parts = board.crate.map(mask => ({mask,turns:0,cell:-1}));
  open = untested = false;
  trace = [];
  misses = wheel = 0;
  picked = -1;
  answers = undefined;
  touched = performance.now();
  // Przerwana budowa wraca po ponownym wejściu do gry.
  if (state.build) {
    const {at,moves,failed} = state.build;
    at.forEach(([i,turns],k) => { if (i>=0) lay(k,i,turns); });
    taps = moves;
    misses = failed;
    untested = at.some(([i]) => i>=0);
  }
  $("tiles").replaceChildren(...board.cells.map((_,i) => handle(() => board.cells[i].part ?? -1, () => tapCell(i))));
  $("crate").replaceChildren(...parts.map((_,k) => handle(() => parts[k].cell<0 ? k : -1, () => tapCrate(k))));
  describe();
}
// Przed inną planszą albo początkiem od nowa: próba z cieknącą wodą się liczy, a wygrana nie przepada.
function leave() {
  drag?.cancel();
  if (!flow.win) shut();
  else if (!won) win();
}
function keep() {
  state.build = {board:LEVEL_KEYS[lvl],at:parts.map(({cell,turns}) => [cell,turns&3]),moves:taps,failed:misses};
  KB.save(state);
  describe();
}
// Wszystko odpowiada od razu po dotknięciu, także gdy palec się ześlizgnie. Część czeka, czy palec ją pociągnie.
function handle(partHere, tap) {
  const button = document.createElement("button");
  button.onpointerdown = event => {
    if (drag || !event.isPrimary || event.button) return;
    const k = partHere();
    if (k<0) tap();
    else grab(event,k,tap);
  };
  button.onclick = event => { if (!event.detail) tap(); }; // klawiatura
  return button;
}
function describe() {
  const names = {10:"Prosta rura",6:"Kolanko",14:"Trójnik",15:"Mostek"};
  board.cells.forEach((c,i) => {
    const name = c.source ? "Kran, odkręć" : c.goal ? "Kwiatek" : c.rock ? "Skała" : c.fixed ? "Stara rura"
      : c.mask ? names[parts[c.part].mask]+(c.mask===15 ? "" : ", obróć") : "Trawa";
    $("tiles").children[i].ariaLabel = name+", rząd "+(Math.floor(i/board.w)+1)+", kolumna "+(i%board.w+1);
  });
  parts.forEach((part,k) => {
    $("crate").children[k].ariaLabel = part.cell<0 ? names[part.mask]+" w skrzynce" : "Puste miejsce w skrzynce";
  });
}

function lay(k,i,turns=parts[k].turns) {
  Object.assign(parts[k],{cell:i,turns});
  Object.assign(board.cells[i],{mask:parts[k].mask,turns,from:turns,since:0,part:k});
}
function lift(k) {
  const cell = board.cells[parts[k].cell];
  if (cell) {
    parts[k].turns = cell.turns&3;
    Object.assign(cell,{mask:0,turns:0,part:undefined});
  }
  parts[k].cell = -1;
}
// Część wraca do skrzynki tak ułożona, jak leżała tam na początku.
function stow(k) {
  lift(k);
  parts[k].turns = 0;
}
// Środek części na ekranie. Lot zaczyna się tam, skąd ją zabrano albo gdzie ją puszczono.
function spot(k) {
  const i = parts[k].cell;
  if (i>=0) return [left+size*(i%board.w+.5),topY+size*(Math.floor(i/board.w)+.5)];
  const {x,y,slot,cols} = crate;
  return [x+slot*(k%cols+.5),y+slot*(Math.floor(k/cols)+.5)];
}
function fly(k,[x,y]) {
  parts[k].fly = {x,y,since:performance.now()};
}
// Ile kołnierzy tej części trafia na kołnierz sąsiada. To widać też na planszy.
function joints(i) {
  const face = j => rotate(board.cells[j].mask,board.cells[j].turns);
  return ports(face(i)).filter(d => {
    const next = beside(board,i,d);
    return next>=0 && face(next) & 1<<(d^2);
  }).length;
}
function moved(i) {
  taps++;
  untested = parts.some(part => part.cell>=0);
  hint = picked = -1;
  KB.logAction("move",{level:lvl+1,cell:i,moves:taps});
  if (i<0) chime([[0,230,150,.07,.13],[.02,460,310,.045,.05]]);
  else {
    chime([[0,210,95,.08,.12]]);
    if (joints(i)) chime([[.05,1330,880,.067,.06],[.06,2320,2010,.047,.03]]);
  }
  keep();
  updateHint();
}

function tapCrate(k) {
  if (won || flow.win) return;
  shut();
  touched = performance.now();
  if (parts[k].cell>=0) {
    // Puste miejsce pokazuje, gdzie teraz leży jego rura.
    board.cells[parts[k].cell].shake = touched;
    return nope();
  }
  picked = picked===k ? -1 : k;
  chime([[0,820,1180,.06,.06]]);
}
function tapCell(i) {
  if (won || flow.win) return;
  const cell = board.cells[i];
  if (cell.source) return openTap();
  shut();
  touched = performance.now();
  if (cell.part!==undefined && cell.mask!==15) {
    turn(i);
    untested = true;
    parts[cell.part].turns = cell.turns&3;
    return keep();
  }
  if (cell.mask || cell.rock) {
    cell.shake = touched;
    return nope();
  }
  if (picked<0) {
    // Pusta trawa podpowiada, skąd wziąć rurę.
    parts.forEach(part => { part.hop = touched; });
    return rustle(.12,700,.12);
  }
  const from = spot(picked), k = picked;
  lay(k,i);
  fly(k,from);
  moved(i);
}
const nope = () => chime([[0,190,120,.1,.1]]);

function grab(event,k,tap) {
  if (won || flow.win) return;
  dragged = false;
  // Pod palcem nic nie widać, dlatego część unosi się nad nim.
  const rise = event.pointerType==="mouse" ? 0 : size*.35;
  const stage = $("stage").getBoundingClientRect(), origin = parts[k].cell;
  const place = e => [e.clientX-stage.left,e.clientY-stage.top-rise];
  drag = KidsSafeDrag.begin(event,{
    onMove(e,{moved:far}) {
      if (!far) return;
      if (!dragged) {
        dragged = true;
        shut();
        picked = -1;
        lift(k);
        parts[k].held = {scale:origin<0 ? crate.slot/size : 1};
        chime([[0,820,1180,.06,.06]]);
      }
      const held = parts[k].held;
      held.at = place(e);
      held.over = target(held.at);
      touched = performance.now();
    },
    onCancel() {
      drag = null;
      if (!dragged) return;
      settle(k,origin);
    },
    onEnd(e,{moved:far}) {
      drag = null;
      if (!far) return tap();
      const at = place(e), i = target(at);
      if (i<0 && onBoard(at)) {
        settle(k,origin);
        return nope();
      }
      if (i===origin) return settle(k,origin);
      parts[k].held = undefined;
      if (i<0) stow(k);
      else {
        // Na zajętym polu części zamieniają się miejscami, a wyparta przez nową wraca do skrzynki.
        const other = board.cells[i].part;
        if (other!==undefined) {
          const from = spot(other);
          if (origin<0) stow(other);
          else { lift(other); lay(other,origin); }
          fly(other,from);
        }
        lay(k,i);
      }
      fly(k,at);
      moved(i);
    }
  });
}
function settle(k,origin) {
  const from = parts[k].held.at;
  parts[k].held = undefined;
  if (origin<0) stow(k);
  else lay(k,origin);
  fly(k,from);
}
const onBoard = ([x,y]) => x>left && y>topY && x<left+size*board.w && y<topY+size*board.h;
// Najbliższe pole, na którym część może leżeć. Wolna trawa wygrywa z zajętą.
function target([x,y]) {
  let best = -1, least = .8;
  board.cells.forEach((c,i) => {
    if (c.rock || (c.mask && c.part===undefined)) return;
    const far = Math.hypot((x-left)/size-i%board.w-.5,(y-topY)/size-Math.floor(i/board.w)-.5)+(c.mask ? .2 : 0);
    if (far<least) { best = i; least = far; }
  });
  return best;
}

/* ---------- próba wody ---------- */
function openTap() {
  if (open) return shut();
  const now = performance.now();
  open = true;
  trial = untested; // drugie odkręcenie bez zmian w rurach to zabawa wodą, nie próba
  untested = false;
  touched = now;
  picked = -1;
  trace = [];
  hint = -1;
  updateFlow(now+280);
  const last = Math.max(...flow.queue.map(node => node.start))+STEP;
  shutAt = flow.win ? Infinity : last+LEAK_TIME;
  KB.logAction("water",{level:lvl+1,leaks:flow.leaks.length,watered:flow.watered,win:flow.win});
  chime([[0,520,760,.07,.035],[.09,540,790,.07,.035],[.18,560,830,.08,.035]]);
  rustle((last-now)/1000+(flow.win ? .6 : LEAK_TIME/1000),900,.05);
}
// Szum wody albo szelest trawy.
function rustle(seconds,pitch,volume) {
  chime([]);
  if (!audio) return;
  const t = audio.currentTime, wave = audio.createBuffer(1,Math.ceil(audio.sampleRate*seconds),audio.sampleRate);
  const samples = wave.getChannelData(0), tone = audio.createBiquadFilter(), gain = audio.createGain();
  for (let j=0;j<samples.length;j++) samples[j] = Math.random()*2-1;
  noise = audio.createBufferSource();
  noise.buffer = wave;
  tone.type = "bandpass"; tone.frequency.value = pitch; tone.Q.value = .6;
  gain.gain.setValueAtTime(.0001,t);
  gain.gain.linearRampToValueAtTime(volume,t+seconds*.2);
  gain.gain.linearRampToValueAtTime(.0001,t+seconds);
  noise.connect(tone); tone.connect(gain); gain.connect(audio.destination);
  noise.start();
}
// Zakręcony kran kończy nieudaną próbę. Kałuże zostają tam, gdzie woda zdążyła uciec.
function shut() {
  if (!open || flow.win) return;
  const now = performance.now(), reached = node => now>=node.start+STEP;
  open = false;
  trace = [
    ...flow.leaks.filter(({node}) => reached(node)).map(({node,d}) => ({i:node.i,d,color:node.color})),
    ...flow.conflicts.map(key => flow.nodes[key]).filter(reached).map(({i}) => ({i}))
  ];
  board.cells.forEach((c,i) => { if (c.goal && flow.nodes[i*2]?.color!==c.goal) c.shake = now; });
  updateFlow(now);
  noise?.stop();
  chime([[.05,430,330,.16,.06],[.22,340,240,.22,.06]]);
  if (!trial) return;
  misses++;
  KB.logAction("mistake",{level:lvl+1,mistakes:misses});
  KB.logLevel(lvl+1,false,misses,KidsHints.finish(state,lvl,hints,false),taps,(Date.now()-started)/1000);
  keep();
}

/* ---------- podpowiedź ---------- */
// Najpierw rura, która leży źle, potem najbliższe kranu puste miejsce razem z częścią, która tam pasuje.
function buildHint() {
  shut();
  touched = performance.now();
  answers ??= pipelines(BOARDS[lvl]);
  const now = board.cells.map(c => c.part===undefined ? 0 : rotate(c.mask,c.turns));
  const same = plan => plan.reduce((sum,mask,i) => sum+Number(now[i]!==0 && mask===now[i]),0);
  const plan = answers.reduce((best,next) => same(next)>same(best) ? next : best);
  const route = bfs({...board,cells:board.cells.map((c,i) => ({...c,mask:plan[i],turns:0}))}).queue.map(node => node.i);
  const wrong = route.find(i => now[i] && now[i]!==plan[i]);
  if (wrong!==undefined) return {cell:wrong};
  const cell = route.find(i => plan[i] && !now[i] && !board.cells[i].mask);
  if (cell===undefined) return {cell:route[0]}; // wszystko leży dobrze, zostało odkręcić kran
  const fits = part => DIRS.some(turns => rotate(part.mask,turns)===plan[cell]);
  const part = parts.findIndex(p => p.cell<0 && fits(p));
  // Gdy takiej części nie ma już w skrzynce, świeci ta, która leży na uboczu.
  return {cell,part:part>=0 ? part : parts.findIndex(p => fits(p) && plan[p.cell]!==now[p.cell])};
}

/* ---------- rozmieszczenie ---------- */
// Pionowo skrzynka leży pod planszą, poziomo obok niej. Tabliczka zostaje nad planszą albo z lewej.
function arrange(wide) {
  drag?.cancel();
  silhouettes.clear();
  const n = board.crate.length, sign = document.querySelector(".sign"), next = $("nextBtn");
  const rows = wide ? Math.ceil(n/(n>6 ? 4 : 3)) : n>5 ? 2 : 1, cols = Math.ceil(n/rows);
  const room = wide ? W*.36 : W-14;
  const slot = Math.min((room-28)/cols,wide ? (H-44)/rows : H*.12,wide ? 82 : 86);
  const w = slot*cols, h = slot*rows, pad = Math.max(0,(wide ? 110 : 170)-w)/2, whole = w+pad*2+28;
  if (wide) {
    size = Math.min((H-14)/board.h,W*.42/board.w,112);
    left = Math.max(165,(W-size*board.w-whole)*.42);
    topY = (H-size*board.h)/2;
    const right = left+size*board.w;
    crate = {x:right+(W-right-w)/2,y:(H-h)/2};
    Object.assign(sign.style,{left:left/2+"px",top:H*.4+"px"});
    Object.assign(next.style,{left:left/2+"px",top:H*.76+"px"});
  } else {
    size = Math.min((W-14)/board.w,(H-132-h)/board.h,124);
    const gap = (H-96-h-size*board.h)/3;
    left = (W-size*board.w)/2;
    topY = 56+gap;
    crate = {x:(W-w)/2,y:topY+size*board.h+gap+14};
    Object.assign(sign.style,{left:W/2+"px",top:topY/2+"px"});
    Object.assign(next.style,{left:W/2+"px",top:crate.y+h/2+"px"});
  }
  sign.hidden = false;
  Object.assign(crate,{w,h,cols,slot,pad});
  // Pola dotyku sięgają brzegu drewnianej ramy, bo palec rzadko trafia w sam środek rury.
  const lanes = (count,rim) => Array.from({length:count},(_,j) => slot+(j ? 0 : rim)+(j<count-1 ? 0 : rim)+"px").join(" ");
  Object.assign($("crate").style,{left:crate.x-pad-14+"px",top:crate.y-14+"px",gridTemplateColumns:lanes(cols,pad+14),gridTemplateRows:lanes(rows,14)});
}

/* ---------- rysunek ---------- */
const silhouettes = new Map();
function silhouette(mask) {
  if (!silhouettes.has(mask)) {
    const img = document.createElement("canvas"), pipe = casting(mask,false);
    img.width = img.height = pipe.width;
    const g = img.getContext("2d");
    g.drawImage(pipe,0,0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#2c1606";
    g.fillRect(0,0,img.width,img.height);
    silhouettes.set(mask,img);
  }
  return silhouettes.get(mask);
}
// Lot odłożonej części i drżenie dotkniętego pola przesuwają cały rysunek kafla.
function nudge(c,now) {
  if (c.part!==undefined) {
    const [x,y] = drift(c.part,now);
    ctx.translate(x*100/size,y*100/size);
  }
  ctx.translate(5*tremble(c,now),0);
}
// Nieruchoma skrzynka: rama z desek, okucia, trociny i ślady po wyjętych rurach.
function paintCrate(g,random) {
  const {slot,cols,y,h} = crate, x = crate.x-crate.pad, w = crate.w+crate.pad*2;
  const X = x-14, Y = y-14, w2 = w+28, h2 = h+28;
  box(g,X-3,Y+10,w2+6,h2+9,18,"#23503566");
  box(g,X,Y+6,w2,h2+7,13,gradient(g,0,Y+h2-4,0,Y+h2+13,"#a9682f","#66381a"));
  box(g,X,Y,w2,h2,13,gradient(g,0,Y,0,Y+h2,"#f3cb8f","#dca262","#c98a49"));
  box(g,X+5,Y+1.5,w2-10,2,1,"#fff6dcb0");
  for (let j=0;j<9;j++) box(g,X+12+random()*(w2-90),j%2 ? Y+4+random()*5 : Y+h2-11+random()*5,24+random()*50,1.2,1,"#a4662e70");
  box(g,x-5,y-5,w+10,h+10,9,"#53300f");
  box(g,x-3,y-2,w+6,h+6,8,gradient(g,0,y,0,y+h,"#6f431f","#93602f"));
  for (let j=1;j*24<h;j++) box(g,x-3,y+j*24,w+6,1.5,0,"#4a2a1070");
  for (let j=0;j<w*h/420;j++) {
    oval(g,x+4+random()*(w-8),y+4+random()*(h-8),3+random()*5,.9,["#e9c27a70","#c9974f80","#f7dfa560"][j%3],random()*TAU);
  }
  box(g,x-3,y-2,w+6,11,8,gradient(g,0,y-2,0,y+9,"#1f0e0299","#1f0e0200"));
  board.crate.forEach((mask,k) => {
    g.save();
    g.translate(crate.x+slot*(k%cols+.5),y+slot*(Math.floor(k/cols)+.5));
    g.scale(slot/108,slot/108);
    g.globalAlpha = .38;
    g.translate(...lean(mask));
    g.drawImage(silhouette(mask),-50,-50,100,100);
    g.restore();
  });
  for (const [u,v] of [[X+3,Y+3],[X+w2-21,Y+3],[X+3,Y+h2-21],[X+w2-21,Y+h2-21]]) {
    box(g,u,v+1.5,18,18,5,"#3a4a5080");
    box(g,u,v,18,18,5,gradient(g,u,v,u+18,v+18,"#eef4f4","#9fb0b5","#6d8086"));
    oval(g,u+9,v+9.5,3.6,3.6,"#4d5f66");
    oval(g,u+8.5,v+8.5,2.6,2.6,"#dfe9ea");
  }
}

// Skała i stara rura drgają w miejscu, spragniony kwiatek kręci głową.
function tremble(c,now) {
  const age = now-(c.shake ?? -1e4);
  return age<520 ? Math.sin(age*.045)*(1-age/520) : 0;
}
// Kałuża rośnie pod wyciekiem, a po zakręceniu kranu zostaje jako ślad ostatniej próby.
function puddle({i,d,color},grown,now) {
  if (grown<=0) return;
  atCell(i);
  ctx.translate(DX[d]*66,DY[d]*64+5);
  const t = 1-(1-grown)**2;
  ctx.scale(t,t);
  const blobs = [[0,0,27,17],[-19,7,14,9],[17,-7,15,9],[11,11,14,8]];
  for (const [x,y,rx,ry] of blobs) oval(ctx,x,y+2,rx+6,ry+5,"#3b6b4066");
  for (const [x,y,rx,ry] of blobs) oval(ctx,x,y,rx+2,ry+2,deep[color]);
  for (const [x,y,rx,ry] of blobs) oval(ctx,x,y-1,rx,ry,water[color]);
  oval(ctx,-6,-6,13,4,glint[color],-.15);
  oval(ctx,14,4,6,2,glint[color],-.15);
  if (!open) return;
  for (let j=0;j<2;j++) {
    const r = (now/900+j*.5)%1;
    ctx.beginPath(); ctx.ellipse(0,1,6+22*r,3+13*r,0,0,TAU);
    ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,"+.7*(1-r)+")"; ctx.stroke();
  }
}
// Pod rurami: skały, ślady wody i pola, na które można odłożyć część.
function paintGround(now) {
  wheel += ((open ? 1 : 0)-wheel)*.12;
  if (open) for (const leak of flow.leaks) puddle({i:leak.node.i,d:leak.d,color:leak.node.color},clamp((now-leak.node.start-STEP)/1100),now);
  else for (const mark of trace) if (mark.color) puddle(mark,1,now);
  const held = parts.find(part => part.held);
  board.cells.forEach((c,i) => {
    atCell(i);
    if (c.rock) {
      ctx.translate(5*tremble(c,now),0);
      return rock(ctx);
    }
    if (hint>=0 && (parts[hintPart]?.cell===i || i===hint && !c.mask)) glow(now);
    const aimed = held?.held.over===i;
    if (!aimed && (picked<0 || c.mask)) return;
    box(ctx,-46,-46,92,92,14,aimed ? "#ffffffa0" : "rgba(255,255,255,"+(.2+.13*Math.sin(now*.006))+")");
    ctx.setLineDash(aimed ? [] : [11,8]);
    ctx.lineWidth = aimed ? 5 : 3; ctx.strokeStyle = "#ffffffe0"; ctx.stroke();
    ctx.setLineDash([]);
  });
}
// Przesunięcie części w locie: od miejsca puszczenia do pola albo skrzynki.
function drift(k,now) {
  const {fly} = parts[k];
  if (!fly) return [0,0,0];
  const u = (1-clamp((now-fly.since)/170))**2, [x,y] = spot(k);
  if (!u) parts[k].fly = undefined;
  return [(fly.x-x)*u,(fly.y-y)*u,u];
}
function atPoint(x,y,scale) {
  const s = scale*size*ratio/100;
  ctx.setTransform(s,0,0,s,ratio*x,ratio*y);
}
// Kolanko i trójnik wystają tylko z części pola, więc w skrzynce trzeba je wyśrodkować.
const lean = mask => [mask===6 ? -14 : 0,mask===6 || mask===14 ? -14 : 0];
function paintPart({mask,turns}) {
  if (mask===15) { drawPipe(5); drawPipe(10,undefined,0,true); }
  else drawPipe(rotate(mask,turns));
}
function paintCrateParts(now) {
  if (open && now>=shutAt) shut();
  if (!open) for (const mark of trace) if (!mark.color) clash(mark.i);
  const inCrate = crate.slot/size*.92;
  parts.forEach((part,k) => {
    if (part.cell>=0 || part.held) return;
    const [x,y] = spot(k), [dx,dy,u] = drift(k,now), chosen = k===picked;
    const hop = clamp(1-(now-(part.hop ?? -1e4)-k*45)/300), up = hop<1 ? Math.sin(hop*Math.PI)*.14 : 0;
    atPoint(x+dx,y+dy-crate.slot*(up+(chosen ? .1 : 0)),(inCrate+(1-inCrate)*u)*(chosen ? 1.1 : 1));
    if (hint>=0 && k===hintPart) glow(now);
    else if (chosen) {
      box(ctx,-49,-49,98,98,18,"#ffffff70");
      ctx.lineWidth = 5; ctx.strokeStyle = "white"; ctx.stroke();
    }
    ctx.translate(...lean(part.mask));
    paintPart(part);
  });
  const part = parts.find(part => part.held?.at);
  if (!part) return coach(now);
  const {held} = part;
  held.scale += (1.12-held.scale)*.3;
  ctx.shadowColor = "#12322580"; ctx.shadowBlur = 9*ratio; ctx.shadowOffsetY = 11*ratio;
  atPoint(...held.at,held.scale);
  paintPart(part);
  ctx.shadowColor = "transparent";
}

// Na drugiej planszy kolanko leży krzywo. Wtedy zaprasza ono, a nie kran.
const askew = () => lvl===LEVELS.length+1 && parts[0].cell>=0 && !parts[0].turns;
// Kran z czerwonym kołem. Koło kręci się przy odkręcaniu, a po każdej zmianie w rurach kiwa się na zachętę.
function valve(color,now) {
  const calls = untested && !open && now-touched>900 && !askew();
  if (calls) {
    ctx.beginPath(); ctx.arc(0,0,41,0,TAU);
    ctx.lineWidth = 6; ctx.strokeStyle = "rgba(255,250,190,"+(.55+.4*Math.sin(now*.007))+")"; ctx.stroke();
  }
  const swing = calls ? Math.sin(now*.007)*.22 : 0;
  oval(ctx,0,6,35,33,"#3f35226b");
  oval(ctx,0,0,30,30,"#79391d");
  oval(ctx,0,0,27,27,gradient(ctx,-22,-18,22,16,"#7d3519","#ffc46e","#fff1b1","#ce7336","#764025"));
  ctx.save();
  ctx.rotate(wheel*TAU*.8+swing);
  for (let j=0;j<5;j++) {
    ctx.rotate(TAU/5);
    box(ctx,-4,-28,8,28,3,"#7d1c13");
    box(ctx,-2.6,-28,5.2,28,2,"#e4472f");
  }
  ctx.restore();
  for (const [r,width,paint] of [[29.5,11,"#74180f"],[29.5,8,"#d93a26"],[30,4.5,"#f7694c"]]) {
    ctx.beginPath(); ctx.arc(0,0,r,0,TAU); ctx.lineWidth = width; ctx.strokeStyle = paint; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0,0,30.5,3.5,5.1); ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.strokeStyle = "#ffd2bd"; ctx.stroke();
  ctx.lineCap = "butt";
  emblem(color,0,0,14);
}

// Ręka na trzech pierwszych planszach pokazuje sam gest: przeciągnij, stuknij, odkręć.
function paintHand(x,y,press) {
  atPoint(x,y,1);
  ctx.rotate(-.3);
  ctx.scale(1-.1*press,1-.1*press);
  const shape = new Path2D();
  shape.roundRect(-8,0,16,50,8);
  shape.roundRect(-9,34,42,38,14);
  shape.roundRect(7,27,14,26,7);
  shape.roundRect(20,31,13,24,6.5);
  shape.moveTo(-8,50); shape.quadraticCurveTo(-25,38,-23,30); shape.quadraticCurveTo(-18,24,-6,37); shape.closePath();
  ctx.lineJoin = "round";
  stroke(ctx,shape,8,"#5b3a25");
  ctx.fillStyle = "#ffdfba"; ctx.fill(shape);
  box(ctx,-4.5,3,9,11,4.5,"#fff3e4");
  ctx.lineWidth = 2; ctx.strokeStyle = "#c98f63";
  for (const px of [8,20.5]) { ctx.beginPath(); ctx.moveTo(px,38); ctx.lineTo(px,50); ctx.stroke(); }
}
function coach(now) {
  const lesson = lvl-LEVELS.length, idle = now-touched-(lesson ? 3500 : 1100);
  if (lesson>2 || won || open || drag || picked>=0 || idle<0) return;
  const source = board.cells.findIndex(c => c.source), first = parts[0];
  const middle = i => [left+size*(i%board.w+.5),topY+size*(Math.floor(i/board.w)+.5)];
  const t = idle%2600/2600, fade = clamp(t/.1)*clamp((1-t)/.18);
  if (first.cell<0) {
    // Rura sama płynie ze skrzynki do przerwy za kranem i znika. Na planszy nic się nie zmienia.
    const [x,y] = spot(0), [u,v] = middle(beside(board,source,ports(board.cells[source].mask)[0]));
    const go = clamp((t-.12)/.55), e = go*go*(3-2*go), px = x+(u-x)*e, py = y+(v-y)*e, small = crate.slot/size*.92;
    ctx.globalAlpha = .75*fade;
    atPoint(px,py,small+(1-small)*e);
    paintPart(first);
    ctx.globalAlpha = fade;
    paintHand(px+size*.12,py+size*.16,1);
  } else {
    if (!askew() && (!untested || parts.some(part => part.cell<0))) return; // do kranu zaprasza dopiero, gdy leżą wszystkie rury
    const [x,y] = askew() ? spot(0) : middle(source), press = t<.5 ? Math.sin(t*TAU) : 0;
    ctx.globalAlpha = fade;
    paintHand(x+size*.1,y+size*(.2-.06*press),press);
  }
  ctx.globalAlpha = 1;
}
