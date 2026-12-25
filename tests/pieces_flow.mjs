// „Ułóż z klocków”, Tangram i Drewniane Klocki samymi dotknięciami: klocek, miejsce, a drugie dotknięcie klocka go obraca.
// Palec ani razu się nie przesuwa i nie dotyka ↻. Osobno te same plansze przechodzi przeciąganie z przyciskiem.
// Każda z tych gier ma też łagodną trasę: to, czego trzeba na planszy, wynika z samej planszy, a nie ze spisu w grze.
import fs from "node:fs";
import {gentleCurve} from "./curve.mjs";
import {layouts, lucky, PERIOD} from "./tangram.mjs";
const PHONE = {width:411,height:840}, NARROW = {width:360,height:740}, WIDE = {width:840,height:385};
const PICTURE = "uloz-obrazek", BLOCKS = "klocki-mario", TANGRAM = "tangram-ksztalty";
const TURN = {[PICTURE]:"#rotateBtn", [BLOCKS]:"#rotBtn", [TANGRAM]:"#btnTurn"};

// Zapisy z wersji bez tych gestów: początek trasy zaliczony, a na otwartej planszy zużyte obie podpowiedzi.
const OLD = {
  [PICTURE]: `{"solved":[0,1,2,3],"hintsUsedByLevel":{"4":2},"solvedKeys":[".A./BBB/CCC:ryb","AAAA/B..C/B..C:ybb",
    "..A../.BBB./CCDDD/..E..:ygggn",".AA../.BBC./DDDEE/.F.G.:rttrrkk"],"courseSig":"32:lp0psa","curLevel":4,"maxUnlocked":4}`,
  [BLOCKS]: `{"solved":[0,1,2],"hintsUsedByLevel":{"3":2},"maxUnlocked":3,"courseSig":"36:1m8ek9f","curLevel":3}`,
  [TANGRAM]: `{"lang":"pl","hintsAtWin":{},"courseSig":"19:sylfhk","hints":{"3":2},"done":[1,2],"level":3}`
};

const BOARDS = 46, NEW = [36,37,38,39,40,41,42,43,44,45]; // nowe plansze Klocków; 0–35 zachowały numery sprzed rozdziałów
const allBut = id => JSON.stringify({solved:[...Array(BOARDS).keys()].filter(i => i!==id)});
const inGame = (id,pattern) => Function("return "+fs.readFileSync(new URL("../kids-library/games/"+id+"/index.html",import.meta.url),"utf8").match(pattern)[1])();
const SHAPES = inGame(TANGRAM,/const CHAPTERS=(\[\[.*?\]\]);/), SHAPES_PATH = SHAPES.flat();
const shapesBut = (...ids) => JSON.stringify({done:SHAPES_PATH.filter(id => !ids.includes(id))});
// „Ułóż z klocków” pamięta zaliczenia po treści obrazka, więc zapis bez jednego składamy z obrazków gry.
const PICTURES = inGame(PICTURE,/const LEVELS = (\[[\s\S]*?\n\]);/);
const picturesBut = id => JSON.stringify({solvedKeys:PICTURES.filter((_,i) => i!==id).map(([,rows,colors]) => rows.join("/")+":"+colors)});

// Kształty na siatce liczymy tu od nowa, bez funkcji z gier. Pole to [kolumna, wiersz].
const corner = cells => [0,1].map(k => Math.min(...cells.map(c => c[k])));
const shift = (cells,[x,y]) => cells.map(([a,b]) => [a+x,b+y]);
function tidy(cells) {
  const [x,y] = corner(cells);
  return shift(cells,[-x,-y]).sort((p,q) => p[1]-q[1] || p[0]-q[0]);
}
const quarter = cells => tidy(cells.map(([x,y]) => [-y,x]));
function quarters(cells,goal) {
  for (let n=0, now=tidy(cells); n<4; n++, now=quarter(now)) if (String(now)===String(tidy(goal))) return n;
}
const middle = cells => [0,1].map(k => (Math.min(...cells.map(c => c[k]))+Math.max(...cells.map(c => c[k]))+1)/2);
const far = ([x,y],[a,b]) => Math.hypot(x-a,y-b);
// Palec celuje w środek miejsca, ale staje na wskazanym polu klocka.
const aim = (cells,cell) => middle(cells).map((m,k) => Math.min(cell[k]+.9,Math.max(cell[k]+.1,m)));

// Które ułożenia zakrywają dotknięte pole i się mieszczą, od tego ze środkiem najbliżej palca.
function spots(cells,finger,{cols,rows},taken = []) {
  const [x,y] = finger.map(Math.floor), busy = new Set(taken.map(String));
  return cells.map(([a,b]) => shift(cells,[x-a,y-b]))
    .filter(put => put.every(([a,b]) => a>=0 && b>=0 && a<cols && b<rows && !busy.has(a+","+b)))
    .sort((p,q) => far(middle(p),finger)-far(middle(q),finger));
}
// Klocki w dowolnym obrocie wypełniają całą planszę. Zwraca pola każdego klocka.
function fill({cols,rows,pieces}) {
  const at = pieces.map(() => null);
  function next() {
    const busy = new Set(at.flatMap(cells => cells || []).map(String));
    const hole = Array.from({length:cols*rows},(_,i) => [i%cols,Math.floor(i/cols)]).find(c => !busy.has(String(c)));
    if (!hole) return true;
    for (const [i,{cells}] of pieces.entries()) {
      if (at[i]) continue;
      for (let n=0, now=tidy(cells); n<4; n++, now=quarter(now)) {
        at[i] = shift(now,[hole[0]-now[0][0],hole[1]-now[0][1]]);
        if (at[i].every(([x,y]) => x>=0 && x<cols && y<rows && !busy.has(x+","+y)) && next()) return true;
        at[i] = null;
      }
    }
  }
  return next() && at;
}
// Wszystkie ułożenia planszy; jednakowych klocków nie odróżnia. `effort` to rząd wielkości: ile sposobów położenia klocków,
// każdy z osobna, przypada na jedno ułożenie. `lucky` mówi, ile z 300 prób wygrywa ktoś, kto kładzie klocki gdzie popadnie.
function puzzle({rows,cols,pieces},turning = true) {
  const kinds = new Map(), full = (1n<<BigInt(rows*cols))-1n, memo = new Map();
  for (const cells of pieces) {
    const poses = [tidy(cells.map(([y,x]) => [x,y]))];
    while (turning && poses.length<4) poses.push(quarter(poses.at(-1)));
    const name = poses.map(String).sort()[0];
    if (!kinds.has(name)) {
      const masks = new Set();
      for (const pose of poses) for (let x=0; x<cols; x++) for (let y=0; y<rows; y++) {
        const put = shift(pose,[x,y]);
        if (put.every(([a,b]) => a<cols && b<rows)) masks.add(put.reduce((sum,[a,b]) => sum | 1n<<BigInt(b*cols+a),0n));
      }
      kinds.set(name,{left:0,masks:[...masks]});
    }
    kinds.get(name).left++;
  }
  const bag = [...kinds.values()], tries = bag.reduce((all,{left,masks}) => { for (let n=1; n<=left; n++) all *= masks.length/n; return all; },1);
  const count = taken => {
    if (taken===full) return 1;
    const key = taken+"|"+bag.map(kind => kind.left), hole = ~taken & -~taken; // najniższe wolne pole
    if (!memo.has(key)) memo.set(key,bag.reduce((sum,kind) => {
      if (kind.left--) for (const mask of kind.masks) if (mask & hole && !(mask & taken)) sum += count(taken|mask);
      kind.left++;
      return sum;
    },0));
    return memo.get(key);
  };
  const ways = count(0n);
  let seed = 7, lucky = 0;
  const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
  for (let game=0; game<300; game++) {
    const left = bag.flatMap(kind => Array(kind.left).fill(kind));
    let taken = 0n;
    while (left.length) {
      const moves = left.flatMap((kind,i) => kind.masks.filter(mask => !(mask & taken)).map(mask => [i,mask]));
      if (!moves.length) break;
      const [i,mask] = moves[random(moves.length)];
      left.splice(i,1);
      taken |= mask;
    }
    if (!left.length) lucky++;
  }
  return {ways, effort:Math.log10(tries/ways), lucky};
}
// Najmniej stuknięć ↻ dla każdego klocka tangramu, żeby wyszło to ułożenie. Jednakowe klocki mogą zamienić się miejscami.
const total = list => list.reduce((sum,n) => sum+n,0);
function fewestTurns([first,...rest],way) {
  if (!first) return [];
  return way.flatMap((spot,i) => spot.type===first.type ? [[(spot.r-first.r+8)%PERIOD[first.type],...fewestTurns(rest,way.filter((_,k) => k!==i))]] : [])
    .sort((a,b) => total(a)-total(b))[0];
}
function covers(poly,[x,y]) {
  const side = poly.map(([a,b],i) => {
    const [c,d] = poly[(i+1)%poly.length];
    return (c-a)*(y-b)-(d-b)*(x-a);
  });
  return side.every(s => s>=-1) || side.every(s => s<=1);
}
const center = poly => [0,1].map(k => poly.reduce((sum,p) => sum+p[k]/poly.length,0));

// Tylko odczyt: gdzie leżą klocki, w pikselach ekranu, i co pokazuje wzór.
const LOOK = {
  [PICTURE]: () => {
    const r = board.getBoundingClientRect();
    return {x:r.x, y:r.y, step:r.width/cols, cols, rows, chosen:pieces.indexOf(selected),
      goals:model.map(p => ({color:p.color, cells:p.cells.map(([x,y]) => [x+p.x,y+p.y])})),
      pieces:pieces.map((p,i) => {
        const s = tray.children[i].getBoundingClientRect();
        return {color:p.color, cells:p.cells, at:p.x==null ? null : p.cells.map(([x,y]) => [x+p.x,y+p.y]), slot:[s.x+s.width/2,s.y+s.height/2]};
      })};
  },
  [BLOCKS]: () => {
    const [a,b] = [0,cur.cols+1].map(i => gridEl.children[i].getBoundingClientRect()), step = b.x-a.x, gap = step-a.width;
    return {x:a.x-gap/2, y:a.y-gap/2, step, cols:cur.cols, rows:cur.rows, chosen:selectedPiece,
      pieces:pieces.map((p,i) => {
        const s = document.querySelectorAll("#tray .piece-btn")[i].getBoundingClientRect();
        const at = grid.flatMap((row,y) => row.flatMap((id,x) => id===i ? [[x,y]] : []));
        return {cells:p.cells.map(([y,x]) => [x,y]), at:p.placed ? at : null, slot:[s.x+s.width/2,s.y+s.height/2]};
      })};
  },
  [TANGRAM]: () => {
    const r = scene.getBoundingClientRect(), seen = p => vertices(p).map(screen).map(([x,y]) => [x+r.x,y+r.y]);
    // Pierwszy klocek jest podświetlony od początku, ale dopiero dotknięcie go wybiera.
    return {chosen:pieces.indexOf(selected), untouched:!picked, felt:[r.x+view.board.x,r.y+view.board.y],
      goals:targets.map(t => ({id:t.id, r:t.r, flip:t.flip, at:seen(t)})),
      pieces:pieces.map((p,i) => {
        const c = view.cells[i];
        return {id:p.id, r:p.r, flip:p.flip, at:p.placed ? seen(p) : null, slot:[r.x+c.x+c.w/2,r.y+c.y+c.h/2]};
      })};
  }
};
// Wygląd wszystkich klocków w jednej klatce. Zmiana między klatkami to ruch, który widać.
const SIGHT = {
  [PICTURE]: () => [...document.querySelectorAll(".brick")].map(el => Object.values(el.getBoundingClientRect().toJSON()).map(Math.round)).join(),
  [BLOCKS]: () => [...document.querySelectorAll("#tray .mini-grid, #grid .cell")].map(el => Object.values(el.getBoundingClientRect().toJSON()).map(Math.round)).join(),
  [TANGRAM]: () => {
    const {data} = scene.getContext("2d").getImageData(0,0,scene.width,scene.height);
    let sum = 0;
    for (let i=0; i<data.length; i+=52) sum = sum*31+data[i] | 0;
    return sum;
  }
};

export async function piecesFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const problems = [];

  async function open(name,id,{save = "", size = PHONE, random = .3} = {}) {
    const ctx = await browser.newContext({viewport:size,hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), stateBox = {raw:save};
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(({random,turn}) => {
      Math.random = () => random;
      window.probe = {tones:0, slides:0, turns:0, up:0};
      const tone = BaseAudioContext.prototype.createOscillator;
      BaseAudioContext.prototype.createOscillator = function() { probe.tones++; return tone.call(this); };
      addEventListener("touchmove",() => { probe.slides++; },true);
      addEventListener("pointerup",() => { probe.up = performance.now(); },true);
      addEventListener("click",e => { if (e.target.closest(turn)) probe.turns++; },true);
    },{random,turn:TURN[id]});
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const settle = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const probe = () => page.evaluate(() => ({...window.probe}));
    const expect = (ok,message) => { if (!ok) problems.push(name+": "+message); };

    const g = {id, page, events, probe, expect, finger, settle};
    g.look = async () => {
      const now = await page.evaluate(LOOK[id]);
      for (const p of now.pieces) {
        p.pose = id===TANGRAM ? p.r : String(tidy(p.cells));
        p.turned = id===TANGRAM ? (p.r+1)%8 : String(quarter(p.cells));
      }
      return now;
    };
    g.tap = async point => {
      await finger("touchStart",point);
      await page.waitForTimeout(30);
      await finger("touchEnd");
      await settle();
    };
    // Ogląda klocki klatka po klatce, aż przestaną się ruszać. Zwraca, ile ms po puszczeniu palca trwał ruch.
    // Bez sztywnego okna czasu, żeby zajęty komputer nie uciął nagrania w połowie. Animacja potrafi tam też późno ruszyć,
    // więc na pierwszy ruch czekamy `patience` ms.
    const film = patience => page.evaluate(([sight,patience]) => new Promise(done => {
      const look = eval(sight);
      let last, since, same, up, seen;
      (function frame(now) {
        const picture = look();
        // Czas liczymy od pierwszej klatki po dotknięciu: samo uruchomienie dźwięku bywa dłuższe niż 0,2 s.
        if (probe.up!==up) { up = probe.up; seen = now; same = 0; }
        if (picture!==last) { last = picture; since = now; same = 0; } else same++;
        if (up===Infinity || same<3 || now-Math.max(since,seen)<(since>seen ? 200 : patience)) requestAnimationFrame(frame); else done(Math.max(0,Math.round(since-seen)));
      })(performance.now());
    }),[`(${SIGHT[id]})`,patience]);
    // Dotknięcie razem z tym, co po nim widać i słychać. Poprzedni ruch ma najpierw ustać.
    g.watch = async (point,act = () => g.tap(point)) => {
      await film(200);
      const {tones} = await probe();
      await page.evaluate(() => { probe.up = Infinity; });
      const motion = film(1500);
      await act();
      return {motion:await motion, tones:(await probe()).tones-tones};
    };
    g.swipe = async ([x,y],[a,b]) => {
      await finger("touchStart",[x,y]);
      for (let i=1; i<=8; i++) await finger("touchMove",[x+(a-x)*i/8,y+(b-y)*i/8]);
      await finger("touchEnd");
      await settle();
    };

    // Pierwsze dotknięcie tylko wybiera, każde następne obraca o krok.
    g.choose = async i => {
      const before = await g.look();
      await g.tap(before.pieces[i].slot);
      const now = await g.look();
      assert(now.chosen===i && now.pieces[i].pose===before.pieces[i].pose,"pierwsze dotknięcie klocka powinno go tylko wybrać");
    };
    g.turn = async (i,times = 1) => {
      for (let n=0; n<times; n++) {
        const {turned, slot} = (await g.look()).pieces[i];
        await g.tap(slot);
        const now = await g.look();
        assert(now.pieces[i].pose===turned && now.chosen===i,"drugie dotknięcie wybranego klocka go nie obraca");
      }
    };
    g.put = async (i,point,goal) => {
      const before = await g.look();
      assert(before.chosen===i,"klocek przestał być wybrany");
      await g.tap(point);
      const now = await g.look(), {at} = now.pieces[i];
      assert(at,"dotknięcie planszy nie kładzie wybranego klocka");
      const there = id===TANGRAM ? far(center(at),center(goal))<2 : String(tidy(at))===String(tidy(goal)) && String(corner(at))===String(corner(goal));
      assert(there,"klocek leży na "+JSON.stringify(at)+" zamiast na "+JSON.stringify(goal));
      assert(now.pieces.every((p,j) => j===i || String(p.at)===String(before.pieces[j].at)),"dotknięcie planszy ruszyło inny klocek");
    };
    // Nie ma jak: klocek się trzęsie, coś słychać, a wybór i miejsce zostają bez zmian.
    g.refuse = async (i,point) => {
      const before = await g.look(), {motion,tones} = await g.watch(point), now = await g.look();
      assert(now.chosen===i && String(now.pieces.map(p => p.at))===String(before.pieces.map(p => p.at)),"za ciasne miejsce zmieniło wybór albo ułożenie");
      expect(motion>300 && tones>0,"gdy klocek się nie mieści, powinien się zatrząść i stuknąć (ruch "+motion+" ms, dźwięków "+tones+")");
    };
    // Na planszy, na której ruch jest nowy, wybrany klocek sam go pokazuje.
    g.sway = async (i,wanted) => {
      const {motion} = await g.watch((await g.look()).pieces[i].slot), now = await g.look();
      assert(now.chosen===i,"dotknięcie nie wybiera klocka");
      expect(motion>500===wanted,"wybrany klocek "+(wanted ? "nie pokazał ruchu" : "rusza się bez potrzeby")+" (ruch "+motion+" ms)");
    };
    g.kept = async (level,done) => {
      const now = await page.evaluate(() => [document.querySelector("#lvlLabel, #btnLevels").textContent,document.querySelector("#hintBtn, #btnHint").textContent]);
      assert(parseInt(now[0],10)===level && now[1].endsWith("0"),"stary zapis otwiera "+now);
      const {solved = [], done:list = solved} = JSON.parse(stateBox.raw);
      assert(String(list)===String(done),"stary zapis zgubił zaliczenia: "+stateBox.raw);
    };
    g.won = async (level,hints,extra = {}) => {
      const result = events.levels.at(-1);
      assert(result?.success && result.level===level && result.hints===hints,"zły wynik planszy: "+JSON.stringify(result));
      for (const [key,value] of Object.entries(extra)) assert(result[key]===value,key+" to "+result[key]+" zamiast "+value);
      const {solved = [], done = solved, hintsUsedByLevel, hints:used = hintsUsedByLevel} = JSON.parse(stateBox.raw), base = id===TANGRAM ? 0 : 1;
      assert(done.includes(level-base) && (used[level-base] || 0)===hints,"wygrana nie zapisała się razem z podpowiedziami: "+stateBox.raw);
    };
    g.close = async () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      expect(!errors.length,errors.join(", "));
      await ctx.close();
    };
    return g;
  }
  const pixel = (now,[x,y]) => [now.x+x*now.step,now.y+y*now.step];

  // Kolejność układania: na końcu klocek, który trzeba obrócić, więc w ostatnią lukę wejdzie dopiero po obrocie.
  async function plan(g) {
    const now = await g.look(), left = now.pieces.map((p,i) => ({...p,i}));
    let steps;
    if (g.id===BLOCKS) steps = fill(now).map((cells,i) => ({i,goal:cells,turns:quarters(now.pieces[i].cells,cells)}));
    else steps = now.goals.map(goal => {
      const at = left.findIndex(p => g.id===TANGRAM ? p.id===goal.id : p.color===goal.color && quarters(p.cells,goal.cells)!==undefined);
      const [p] = left.splice(at,1);
      if (g.id===PICTURE) return {i:p.i, goal:goal.cells, turns:quarters(p.cells,goal.cells)};
      return {i:p.i, goal:goal.at, flip:p.flip!==goal.flip, turns:(goal.r-p.r+8)%(PERIOD[p.id] || 8)};
    });
    return steps.sort((a,b) => a.turns-b.turns);
  }
  // Palec staje na najdalszym polu klocka, z którego klocek nie wpadnie obok.
  const target = (g,now,goal) => {
    if (g.id===TANGRAM) return center(goal);
    const cells = shift(tidy(goal),corner(goal)).reverse(), taken = now.pieces.flatMap(p => p.at || []);
    return pixel(now,aim(goal,cells.find(cell => String(spots(goal,aim(goal,cell),now,taken)[0])===String(goal))));
  };

  // Cała plansza samymi dotknięciami. Ostatni klocek najpierw próbuje wejść nieobrócony, chyba że obok wzoru ma wolne pola.
  async function byTaps(g,steps,careless = g.id!==PICTURE) {
    const before = await g.probe();
    for (const [n,{i,goal,turns,flip}] of steps.entries()) {
      const now = await g.look(), point = target(g,now,goal);
      if (now.chosen!==i || now.untouched) await g.choose(i);
      if (turns && n===steps.length-1 && careless) await g.refuse(i,point);
      if (flip) await g.page.tap("#btnFlip");
      await g.turn(i,turns);
      await g.put(i,point,goal);
    }
    if (g.id===PICTURE) await g.page.tap("#checkBtn");
    const {slides,turns} = await g.probe();
    assert(slides===before.slides && turns===before.turns,"test pomógł sobie przeciąganiem albo ↻");
  }
  // Ta sama plansza przeciąganiem i przyciskiem ↻.
  async function byDrags(g) {
    const steps = await plan(g);
    assert(steps.at(-1).turns,"plansza nie wymaga obrotu");
    let taken;
    for (const {i,goal,turns} of steps) {
      const now = await g.look(), {slot} = now.pieces[i];
      // Lekki poślizg palca to nadal dotknięcie.
      await g.finger("touchStart",slot);
      await g.finger("touchMove",[slot[0]+7,slot[1]+6]);
      await g.finger("touchEnd");
      await g.settle();
      g.expect((await g.look()).chosen===i,"dotknięcie z lekkim poślizgiem nie wybiera klocka");
      if ((await g.look()).chosen!==i) await g.tap(slot);
      for (let n=0; n<turns; n++) await g.page.tap(TURN[g.id]);
      if (g.id===BLOCKS && taken) {
        const {tones} = await g.probe();
        await g.swipe(slot,taken);
        g.expect((await g.probe()).tones>tones && !(await g.look()).pieces[i].at,"upuszczenie na zajętym polu przechodzi bez echa");
      }
      const [xs,ys] = [0,1].map(k => goal.map(p => p[k])), mid = v => (Math.min(...v)+Math.max(...v))/2;
      if (g.id===TANGRAM) taken = [mid(xs),mid(ys)+21]; // klocek płynie 21 px nad palcem
      else taken = pixel(now,g.id===PICTURE ? middle(goal) : aim(goal,tidy(goal)[0].map((v,k) => v+corner(goal)[k])));
      await g.swipe(slot,taken);
      const {at} = (await g.look()).pieces[i];
      assert(at && (g.id===TANGRAM ? far(center(at),center(goal))<2 : String(corner(at))===String(corner(goal))),"przeciągnięcie nie kładzie klocka na miejscu: "+JSON.stringify(at));
    }
    if (g.id===PICTURE) await g.page.tap("#checkBtn");
    const used = await g.probe();
    assert(used.slides && used.turns,"test nie widzi własnych przeciągnięć i ↻, więc nie wykryłby ich też w planszach bez nich");
    await g.won(g.id===PICTURE ? 5 : g.id===BLOCKS ? 4 : 3,0);
  }

  const scenarios = [
    ["Ułóż 1",PICTURE,{},async g => {
      const now = await g.look(), [red,yellow,blue] = [1,3,3].map((n,k) => now.pieces.findIndex(p => p.color===now.goals[k].color && p.cells.length===n));
      const row = y => [[0,y],[1,y],[2,y]], at = (x,y) => pixel(now,[x+.5,y+.5]);
      const {motion,tones} = await g.watch(at(1,1));
      g.expect(motion>300 && tones>0,"dotknięcie planszy przed wyborem klocka jest nieme (ruch "+motion+" ms, dźwięków "+tones+")");
      await g.sway(blue,false);
      await g.tap(now.pieces[blue].slot);
      assert((await g.look()).pieces[blue].pose===String(row(0)),"na pierwszych planszach drugie dotknięcie nie powinno obracać");
      // Niebieski ląduje pod palcem, choć we wzorze jest tam żółty. Następne dotknięcie go przenosi.
      await g.put(blue,at(1,1),row(1));
      await g.put(blue,at(0,2),row(2));
      await g.choose(red);
      await g.put(red,at(1,0),[[1,0]]);
      await g.choose(yellow);
      await g.refuse(yellow,at(0,0));
      await byTaps(g,[{i:yellow,goal:row(1),turns:0}]);
      await g.won(1,0,{mistakes:0,moves:4});
    }],
    ["Ułóż, stary zapis",PICTURE,{save:OLD[PICTURE],size:NARROW},async g => {
      // Zaliczenia, otwarte obrazki i zużyte podpowiedzi zostają, a gra zaczyna od dołożonego pierwszego obracania.
      const {page} = g, path = await page.evaluate(() => PATH), place = id => page.locator("#levels button").nth(path.indexOf(id));
      assert(await page.textContent("#lvlLabel")==="5 / "+PICTURES.length,"stary zapis nie zaczyna od pierwszego braku: "+await page.textContent("#lvlLabel"));
      await page.tap("#lvlLabel");
      for (const id of [0,1,2,3,4,5,6]) assert(await place(id).isEnabled(),"otwarty wcześniej obrazek "+(id+1)+" jest teraz zamknięty");
      assert(await place(path.at(-1)).isDisabled(),"stary zapis otwiera całą trasę");
      await place(4).tap();
      await g.kept(path.indexOf(4)+1,[0,1,2,3]);
      const steps = await plan(g), now = await g.look();
      const bar = now.pieces.findIndex(p => p.cells.length===2), big = now.pieces.findIndex(p => p.cells.length===5), square = now.pieces.findIndex(p => p.cells.length===4);
      for (const i of [square,bar,big]) await g.sway(i,false); // obrót pokazuje wcześniejszy obrazek
      // Miejsce wybiera sam palec: z pasujących ułożeń to najbliższe, a kolejne dotknięcia tego samego pola pokazują pozostałe.
      // W dwóch pierwszych punktach obok jest ułożenie zgodne ze wzorem, tylko trochę dalej. Gra nie może do niego ciągnąć.
      for (const i of [bar,big]) {
        if ((await g.look()).chosen!==i) await g.choose(i);
        await g.turn(i,steps.find(step => step.i===i).turns);
        for (const finger of [[2.5,1.1],[1.5,1.9],[2.8,2.4],[2.2,2.4],[1.3,3.1],[3.9,1.2]]) {
          const {cells,at} = (await g.look()).pieces[i], fits = spots(cells,finger,now,[]).filter(put => String(put)!==String(at));
          await g.put(i,pixel(now,finger),fits[0]);
        }
        const finger = [2.4,2.6], wanted = spots((await g.look()).pieces[i].cells,finger,now).length, found = new Set();
        for (let n=0; n<wanted; n++) {
          await g.tap(pixel(now,finger));
          found.add(String(corner((await g.look()).pieces[i].at)));
        }
        assert(found.size===wanted,"kolejne dotknięcia tego samego pola pokazały "+found.size+" z "+wanted+" miejsc");
        await g.page.tap("#resetBtn");
      }
      await byTaps(g,steps);
      await g.won(5,2);
    }],
    ["Ułóż, pierwszy obrót",PICTURE,{save:picturesBut(32)},async g => {
      const now = await g.look(), stick = now.pieces.findIndex(p => p.cells.length===2), called = () => g.page.locator("#rotateBtn.call").count();
      assert(await g.page.textContent("#lvlLabel")==="5 / "+PICTURES.length,"brakujący obrazek otwiera się jako "+await g.page.textContent("#lvlLabel"));
      // Obrotu potrzebuje tylko rączka parasola. Ona się kołysze i woła ↻, dopóki leży krzywo.
      await g.sway(1-stick,false);
      assert(!await called(),"↻ woła przy klocku, który już leży dobrze");
      await g.sway(stick,true);
      assert(await called(),"↻ nie woła przy klocku, który leży krzywo");
      await g.turn(stick);
      assert(!await called(),"↻ woła dalej po dobrym obrocie");
      await byTaps(g,await plan(g));
      await g.won(33,0,{mistakes:0});
    }],
    ...[33,34,35].map((id,n) => ["Ułóż, nowy obrazek "+(id+1),PICTURE,{save:picturesBut(id),size:[NARROW,WIDE,PHONE][n]},async g => {
      await byTaps(g,await plan(g));
      await g.won(id+1,0,{mistakes:0});
    }]),
    ["Ułóż, łagodna trasa",PICTURE,{},async g => {
      const chapters = await g.page.evaluate(() => CHAPTERS.map(list => list.map(id => {
        loadLevel(id);
        return {id, squares:board.querySelectorAll("rect").length, model:model.map(({color,cells}) => ({color,cells})), box:pieces.map(({color,cells}) => ({color,cells}))};
      }))), path = chapters.flat();
      assert(path.length===PICTURES.length && new Set(path.map(b => b.id)).size===path.length,"trasa zgubiła albo powtarza obrazek: "+path.map(b => b.id));
      const same = (p,m) => p.color===m.color && String(tidy(p.cells))===String(tidy(m.cells));
      gentleCurve(assert,"obrazki",chapters,{effort:b => b.box.length, uses:({squares,model,box}) =>
        [box.some(p => model.some(m => m.color===p.color) && !model.some(m => same(p,m))) && "obracanie", !squares && "sam cień bez kratek", box.length>model.length && "klocek, który zostaje"]});
      path.slice(1).forEach((b,k) => assert(b.box.length-path[k].box.length<5,"obrazki, krok "+(k+2)+": klocków jest nagle "+b.box.length+" zamiast "+path[k].box.length));
    }],
    ["Tangram 1",TANGRAM,{save:shapesBut(1),size:WIDE},async g => {
      const now = await g.look(), goal = id => now.goals.find(t => t.id===id).at, nr = id => now.pieces.findIndex(p => p.id===id);
      await g.sway(nr("L1"),false);
      assert(g.events.speaks.at(-1).text==="Duży trójkąt","lektor nie nazwał klocka");
      await g.tap(now.pieces[nr("L1")].slot);
      assert((await g.look()).pieces[nr("L1")].r===now.pieces[nr("L1")].r,"na pierwszych planszach drugie dotknięcie nie powinno obracać");
      // Dach nie zmieści się na dole domku, a mały trójkąt pasuje i do dachu, i na dół.
      await g.refuse(nr("L1"),center(goal("S2")));
      await g.refuse(nr("L1"),now.felt);
      await g.choose(nr("S2"));
      const roof = center(goal("L1"));
      await g.tap(roof);
      const {at} = (await g.look()).pieces[nr("S2")];
      assert(at && covers(at,roof),"dotknięcie cienia nie kładzie klocka pod palcem: "+at);
      await byTaps(g,await plan(g).then(steps => steps.sort((a,b) => (b.i===nr("S2"))-(a.i===nr("S2")))));
      // Za błąd liczy się tylko luka, do której klocek nie pasował. Dotknięcie obok cienia nie.
      await g.won(1,0,{mistakes:1});
    }],
    ["Tangram, stary zapis",TANGRAM,{save:OLD[TANGRAM]},async g => {
      // Obrazek ze starego zapisu ma na trasie inne miejsce, ale ten sam numer, zaliczenia i zużyte podpowiedzi.
      const {page} = g, place = id => page.locator("#pickerGrid button").nth(SHAPES_PATH.indexOf(id));
      assert(await page.textContent("#btnLevels")==="1/"+SHAPES_PATH.length,"stary zapis nie zaczyna od pierwszego braku: "+await page.textContent("#btnLevels"));
      await page.tap("#btnLevels");
      for (const id of SHAPES_PATH) assert((await place(id).textContent()).endsWith("✓")===[1,2].includes(id),"lista źle pokazuje zaliczenie obrazka "+id);
      await place(3).tap();
      await g.kept(SHAPES_PATH.indexOf(3)+1,[1,2]);
      const steps = await plan(g), {chosen,pieces} = await g.look();
      // Podświetlony od początku klocek też najpierw tylko się odzywa. Osiem kroków to pełny obrót.
      await g.sway(chosen,false); // obrót pokazuje wcześniejszy obrazek
      assert((await g.look()).pieces[chosen].r===pieces[chosen].r,"pierwsze dotknięcie obróciło klocek");
      await g.turn(chosen,8);
      await byTaps(g,steps);
      await g.won(3,2);
    }],
    // Pierwszy obrót i pierwsze odbicie: ruchu potrzebuje jeden klocek. Od początku jest wybrany i sam ten ruch pokazuje,
    // a jego przycisk woła, dopóki klocek leży krzywo.
    ...[[4,"L2","#btnTurn","Spójrz na rogi"],[SHAPES[6][0],"P","#btnFlip","Wybierz równoległobok"]].map(([id,name,button,words]) =>
      ["Tangram, pierwszy raz "+button,TANGRAM,{save:shapesBut(id),size:NARROW},async g => {
        const {pieces,goals,chosen} = await g.look(), i = pieces.findIndex(p => p.id===name), called = () => g.page.locator(button+".call").count();
        const {step,practice,scored} = JSON.parse(g.events.actions.filter(a => a.action==="level_start").at(-1).detail);
        assert(step===SHAPES_PATH.indexOf(id)+1 && practice && !scored,"pierwsza taka plansza to nie rozgrzewka: "+JSON.stringify({step,practice,scored}));
        assert(g.events.speaks.at(-1).text.startsWith(words),"lektor nie zapowiada nowego ruchu, tylko mówi: "+g.events.speaks.at(-1).text);
        assert(chosen===i && await called(),"klocek do ruszenia nie jest wybrany albo "+button+" go nie woła");
        // Przeciągnięty krzywo zostaje na cieniu i pokazuje ruch, a przycisk wsuwa go na miejsce.
        const home = goals.find(t => t.id===name).at, [x,y] = center(home), shown = await g.watch(null,() => g.swipe(pieces[i].slot,[x,y+21]));
        g.expect(shown.motion>500 && (await g.look()).pieces[i].at,"krzywo upuszczony klocek nie pokazuje ruchu (ruch "+shown.motion+" ms)");
        await g.page.tap(button);
        const {at} = (await g.look()).pieces[i];
        g.expect(at && far(center(at),[x,y])<2,"po "+button+" klocek nie wskakuje na miejsce: "+JSON.stringify(at));
        await g.page.tap("#btnReset");
        await g.sway(pieces.findIndex(p => p.id==="L1"),false);
        assert(!await called(),button+" woła przy klocku, który już leży dobrze");
        await g.sway(i,true);
        // Po każdej nieudanej próbie pokazuje to znowu.
        const {motion} = await g.watch([x,y]);
        g.expect(motion>500 && !(await g.look()).pieces[i].at,"po nieudanej próbie klocek nie pokazuje ruchu (ruch "+motion+" ms)");
        await g.page.tap(button);
        assert(!await called(),button+" woła dalej, choć klocek leży już dobrze");
        const [last] = (await plan(g)).filter(s => s.i===i);
        assert(!last.turns && !last.flip,"jedno dotknięcie "+button+" nie wystarcza");
        await byTaps(g,await plan(g),false);
        await g.won(id,0,{mistakes:1});
      }]),
    // Cała trasa przez „Dalej”, po jednej trzeciej na każdym ekranie. Przycisk pojawia się w rozdziale, który uczy jego ruchu.
    ...[PHONE,NARROW,WIDE].map((size,n) => {
      const third = Math.ceil(SHAPES_PATH.length/3), part = SHAPES_PATH.slice(n*third,(n+1)*third);
      return ["Tangram, trasa "+(n+1),TANGRAM,{size,save:shapesBut(...part)},async g => {
        const label = () => g.page.textContent("#btnLevels"), seen = button => g.page.locator(button).isVisible();
        for (const id of part) {
          const step = SHAPES_PATH.indexOf(id)+1, stage = SHAPES.findIndex(list => list.includes(id)), {pieces} = await g.look();
          assert(await label()===step+"/"+SHAPES_PATH.length,"zamiast kroku "+step+" otwiera się "+await label());
          assert(await seen("#btnTurn")===stage>0 && await seen("#btnFlip")===(stage>5 && pieces.some(p => p.id==="P")),"krok "+step+": złe przyciski pod planszą");
          await byTaps(g,await plan(g),false);
          await g.won(id,0,{mistakes:0});
          await goNext(g.page,"#btnNext");
        }
        if (n===2) assert(await label()==="🛠️","po ostatnim obrazku nie ma wolnej planszy: "+await label());
      }];
    }),
    ["Tangram, łagodna trasa",TANGRAM,{},async g => {
      const chapters = await g.page.evaluate(() => CHAPTERS.map(list => list.map(id => {
        loadLevel(id,false);
        return {id, lines:SEAMS.includes(id), dots:DOTS.includes(id), practice:PRACTICE.includes(id), shadow:outlines, box:pieces.map(({type,r}) => ({type,r}))};
      }))), path = chapters.flat();
      assert(new Set(path.map(b => b.id)).size===path.length && path.length===31,"trasa zgubiła albo powtarza obrazek: "+path.map(b => b.id));
      for (const [k,b] of path.entries()) {
        const types = b.box.map(p => p.type), plain = layouts(b.shadow,types,false), at = "tangram, krok "+(k+1)+": ";
        b.flip = !plain.length;
        [b.turns] = (b.flip ? layouts(b.shadow,types) : plain).map(way => fewestTurns(b.box,way)).sort((x,y) => total(x)-total(y));
        assert(b.turns,at+"obrazka nie da się ułożyć");
        const before = (path[k-1] || b).box.length;
        assert(types.length-before<3,at+"klocków jest nagle "+types.length+" zamiast "+before);
        // Przy sześciu i siedmiu klockach układanie na oślep nie wychodzi nigdy.
        const wins = types.length<6 ? lucky(b.shadow,types,b.flip) : 0;
        assert(b.practice===wins>=25,at+(b.practice ? "bez oceny, choć" : "z oceną, a")+" kładzenie klocków gdzie popadnie wygrywa "+wins+" razy na 100");
      }
      gentleCurve(assert,"tangram",chapters,{effort:b => b.box.length+total(b.turns)+b.flip, uses:({turns,lines,dots,box,flip}) => {
        const askew = turns.filter(Boolean).length;
        return [askew && "obracanie", askew>1 && "kilka klocków do obrócenia", !lines && "cień bez kresek", box.length>5 && "dużo klocków", !lines && !dots && "cień bez kropek", flip && "odbicie"];
      }});
    }],
    // Luki są tu węższe niż palec, więc prawie każde dotknięcie trafia tuż obok leżącego klocka.
    ["Tangram 12",TANGRAM,{save:shapesBut(12),size:WIDE},async g => {
      await byTaps(g,await plan(g));
      await g.won(12,0,{mistakes:1});
    }],
    ["Tangram, wolna plansza",TANGRAM,{save:JSON.stringify({...JSON.parse(shapesBut()),level:20})},async g => {
      assert(await g.page.textContent("#btnLevels")==="🛠️","zapis nie otwiera wolnej planszy");
      const {felt} = await g.look(), places = [[90,120],[260,140],[120,300]].map(([x,y]) => [felt[0]+x,felt[1]+y]);
      for (const [n,i] of [[0,0],[1,0],[2,2]]) {
        if ((await g.look()).chosen!==i) await g.choose(i);
        await g.tap(places[n]);
        const {at} = (await g.look()).pieces[i];
        assert(at && covers(at,places[n]),"na wolnej planszy klocek nie ląduje pod palcem");
      }
    }],
    ["Klocki 1",BLOCKS,{},async g => {
      const now = await g.look(), column = x => [[x,0],[x,1],[x,2]], at = (x,y) => pixel(now,[x+.5,y+.5]);
      const {motion,tones} = await g.watch(at(1,1));
      g.expect(motion>300 && tones>0,"dotknięcie planszy przed wyborem klocka jest nieme (ruch "+motion+" ms, dźwięków "+tones+")");
      await g.sway(0,false);
      await g.turn(0);
      // Pionowe klocki też wypełniają planszę. Dotknięcie leżącego go zdejmuje, a pustego pola przenosi.
      await g.put(0,at(2,1),column(2));
      await g.put(0,at(1,0),column(1));
      await g.tap(at(1,2));
      const {chosen,pieces} = await g.look();
      assert(chosen===0 && !pieces[0].at,"dotknięcie leżącego klocka już go nie zdejmuje");
      await byTaps(g,[0,1,2].map(i => ({i,goal:column(i),turns:i ? 1 : 0})));
      // Zdejmowanie i przenoszenie to nie błędy. Liczy się tylko ostatni klocek, który nie wszedł w lukę.
      await g.won(1,0,{mistakes:1});
    }],
    // Plansza ze starego zapisu ma na trasie inne miejsce, ale ten sam numer, zaliczenia i zużyte podpowiedzi.
    ...[0,1,2,3].map(start => ["Klocki 4, start "+(start+1),BLOCKS,{save:OLD[BLOCKS],random:start/4+.1,size:[PHONE,NARROW,WIDE,PHONE][start]},async g => {
      const {page} = g, path = await page.evaluate(() => PATH), place = id => page.locator("#lvlPickerGrid button").nth(path.indexOf(id));
      assert(await page.textContent("#lvlLabel")==="2/"+BOARDS,"stary zapis nie zaczyna od pierwszego braku: "+await page.textContent("#lvlLabel"));
      await page.tap("#lvlLabel");
      for (const id of [0,1,2,3,4,5]) assert(!await place(id).evaluate(b => b.classList.contains("locked")),"otwarta wcześniej plansza "+(id+1)+" jest teraz zamknięta");
      assert(await place(path.at(-1)).evaluate(b => b.classList.contains("locked")),"stary zapis otwiera całą trasę");
      await place(3).tap();
      await g.kept(path.indexOf(3)+1,[0,1,2]);
      const steps = await plan(g), now = await g.look(), square = now.pieces.findIndex(p => p.pose===p.turned), [a,b] = steps.filter(s => s.i!==square);
      for (const i of [square,a.i,b.i]) await g.sway(i,false); // obrót pokazuje wcześniejsza plansza
      await g.turn(b.i,4);
      await byTaps(g,steps);
      await g.won(4,2);
    }]),
    ["Klocki, pierwszy obrót",BLOCKS,{save:allBut(37),size:NARROW},async g => {
      const now = await g.look(), bar = now.pieces.findIndex(p => p.pose!==p.turned), at = (x,y) => pixel(now,[x+.5,y+.5]);
      const {step,practice,scored} = JSON.parse(g.events.actions.filter(a => a.action==="level_start").at(-1).detail);
      assert(step===4 && practice && !scored,"pierwsza plansza z obracaniem to nie rozgrzewka: "+JSON.stringify({step,practice,scored}));
      await g.sway((bar+1)%3,false);
      await g.sway(bar,true);
      // Belka jest dłuższa niż deska w poprzek. Po każdej nieudanej próbie znów pokazuje, że się kręci.
      for (const point of [at(1,1),at(0,3)]) {
        const {motion} = await g.watch(point);
        g.expect(motion>1000 && !(await g.look()).pieces[bar].at,"po nieudanej próbie klocek nie pokazuje obrotu (ruch "+motion+" ms)");
      }
      await g.turn(bar);
      await byTaps(g,await plan(g));
      await g.won(38,0,{mistakes:2});
    }],
    ...NEW.filter(id => id!==37).map((id,n) => ["Klocki, nowa plansza "+(id+1),BLOCKS,{save:allBut(id),random:n%4/4+.1,size:[PHONE,NARROW,WIDE][n%3]},async g => {
      await byTaps(g,await plan(g));
      await g.won(id+1,0);
    }]),
    ["Klocki, łagodna trasa",BLOCKS,{random:.3},async g => {
      const {chapters,levels,starts} = await g.page.evaluate(() => ({chapters:CHAPTERS, levels:LEVELS, starts:LEVELS.map((_,i) => {
        loadLevel(i);
        return pieces.some((p,k) => String(p.cells)!==String(normalize(LEVELS[i].pieces[k])));
      })}));
      const path = chapters.flat(), about = levels.map(board => puzzle(board));
      assert(path.length===BOARDS && new Set(path).size===BOARDS && about.every(({ways}) => ways),"na trasie brakuje plansz albo któraś nie ma rozwiązania: "+path);
      // Od 20 pól deska mieści tyle klocków, że mała liczba ułożeń naprawdę każe pomyśleć.
      gentleCurve(assert,"klocki",chapters,{effort:id => Math.round(about[id].effort), uses:id => {
        const size = levels[id].rows*levels[id].cols, {ways} = about[id];
        return [!puzzle(levels[id],false).ways && "obrót", starts[id] && "obrócone od początku", ...[16,20,25,30,36].map(n => size>=n && "deska "+n+" pól"),
          size>=20 && ways<=24 && "mało ułożeń", size>=20 && ways<=6 && "prawie jedno ułożenie"];
      }});
      path.forEach((id,k) => {
        const grows = about[id].effort-(about[path[k-1]]?.effort ?? 1);
        assert(grows<1.9,"klocki, krok "+(k+1)+": naraz "+Math.round(10**grows)+" razy trudniej");
        assert(k<6 || about[id].lucky<75,"klocki, krok "+(k+1)+": wygrywa układanie gdzie popadnie ("+about[id].lucky+" z 300)");
      });
    }],
    ["Ułóż 5 przeciąganiem",PICTURE,{save:picturesBut(4)},byDrags],
    ["Klocki 4 przeciąganiem",BLOCKS,{save:allBut(3)},byDrags],
    ["Tangram 3 przeciąganiem",TANGRAM,{save:shapesBut(3)},byDrags],
  ];
  const queue = [...scenarios];
  await Promise.all(Array.from({length:4},async () => {
    for (let next; (next = queue.shift());) {
      const [name,id,options,play] = next, g = await open(name,id,options);
      await play(g).catch(error => problems.push(name+": "+String(error.message).split("\n")[0]));
      await g.close();
    }
  }));
  assert(!problems.length,"\n    "+problems.sort().join("\n    "));
  return scenarios.length+" plansz";
}
