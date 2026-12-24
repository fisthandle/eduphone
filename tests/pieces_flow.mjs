// „Ułóż z klocków”, Tangram i Drewniane Klocki samymi dotknięciami: klocek, miejsce, a drugie dotknięcie klocka go obraca.
// Palec ani razu się nie przesuwa i nie dotyka ↻. Osobno te same plansze przechodzi przeciąganie z przyciskiem.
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
    return {chosen:pieces.indexOf(selected), felt:[r.x+view.board.x,r.y+view.board.y],
      goals:targets.map(t => ({id:t.id, r:t.r, at:seen(t)})),
      pieces:pieces.map((p,i) => {
        const c = view.cells[i];
        return {id:p.id, r:p.r, at:p.placed ? seen(p) : null, slot:[r.x+c.x+c.w/2,r.y+c.y+c.h/2]};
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

export async function piecesFlow(browser,{attachKidsEnv,startGame,assert}) {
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
    g.watch = async point => {
      await film(200);
      const {tones} = await probe();
      await page.evaluate(() => { probe.up = Infinity; });
      const motion = film(1500);
      await g.tap(point);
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
    // Raz na planszy, na której obrót jest nowy, wybrany klocek sam się zakołysze.
    g.sway = async (i,wanted) => {
      const {motion} = await g.watch((await g.look()).pieces[i].slot), now = await g.look();
      assert(now.chosen===i,"dotknięcie nie wybiera klocka");
      expect(motion>700===wanted,"wybrany klocek "+(wanted ? "się nie zakołysał" : "kołysze się bez potrzeby")+" (ruch "+motion+" ms)");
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
      return {i:p.i, goal:goal.at, turns:(goal.r-p.r+8)%(p.id==="SQ" ? 2 : 8)};
    });
    return steps.sort((a,b) => a.turns-b.turns);
  }
  const target = (g,now,goal) => g.id===TANGRAM ? center(goal) : pixel(now,aim(goal,tidy(goal).at(-1).map((v,k) => v+corner(goal)[k])));

  // Cała plansza samymi dotknięciami. Ostatni klocek najpierw próbuje wejść nieobrócony, chyba że obok wzoru ma wolne pola.
  async function byTaps(g,steps) {
    for (const [n,{i,goal,turns}] of steps.entries()) {
      const point = target(g,await g.look(),goal);
      if ((await g.look()).chosen!==i) await g.choose(i);
      if (turns && n===steps.length-1 && g.id!==PICTURE) await g.refuse(i,point);
      await g.turn(i,turns);
      await g.put(i,point,goal);
    }
    if (g.id===PICTURE) await g.page.tap("#checkBtn");
    const {slides,turns} = await g.probe();
    assert(!slides && !turns,"test pomógł sobie przeciąganiem albo ↻");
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
    ["Ułóż 5",PICTURE,{save:OLD[PICTURE],size:NARROW},async g => {
      await g.kept(5,[0,1,2,3]);
      const steps = await plan(g), now = await g.look();
      const bar = now.pieces.findIndex(p => p.cells.length===2), big = now.pieces.findIndex(p => p.cells.length===5), square = now.pieces.findIndex(p => p.cells.length===4);
      await g.sway(square,false);
      await g.sway(bar,true);
      await g.sway(big,false);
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
    ["Tangram 1",TANGRAM,{size:WIDE},async g => {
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
    ["Tangram 3",TANGRAM,{save:OLD[TANGRAM]},async g => {
      await g.kept(3,[1,2]);
      const steps = await plan(g), {chosen,pieces} = await g.look();
      // Podświetlony od początku klocek też najpierw tylko się odzywa. Osiem kroków to pełny obrót.
      await g.sway(chosen,true);
      assert((await g.look()).pieces[chosen].r===pieces[chosen].r,"pierwsze dotknięcie obróciło klocek");
      await g.turn(chosen,8);
      await byTaps(g,steps);
      await g.won(3,2);
    }],
    // Luki są tu węższe niż palec, więc prawie każde dotknięcie trafia tuż obok leżącego klocka.
    ["Tangram 12",TANGRAM,{save:'{"level":12,"courseSig":"19:sylfhk"}',size:WIDE},async g => {
      await byTaps(g,await plan(g));
      await g.won(12,0,{mistakes:1});
    }],
    ["Tangram 20",TANGRAM,{save:'{"level":20,"courseSig":"19:sylfhk"}'},async g => {
      assert(await g.page.textContent("#btnLevels")==="20/20","zapis nie otwiera wolnej planszy");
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
    ...[0,1,2,3].map(start => ["Klocki 4, start "+(start+1),BLOCKS,{save:OLD[BLOCKS],random:start/4+.1,size:[PHONE,NARROW,WIDE,PHONE][start]},async g => {
      await g.kept(4,[0,1,2]);
      const steps = await plan(g), now = await g.look(), square = now.pieces.findIndex(p => p.pose===p.turned), [a,b] = steps.filter(s => s.i!==square);
      await g.sway(square,false);
      await g.sway(a.i,true);
      await g.sway(b.i,false);
      await g.turn(b.i,4);
      await byTaps(g,steps);
      await g.won(4,2);
    }]),
    ["Ułóż 5 przeciąganiem",PICTURE,{save:'{"curLevel":4,"maxUnlocked":4}'},byDrags],
    ["Klocki 4 przeciąganiem",BLOCKS,{save:'{"curLevel":3,"maxUnlocked":3,"courseSig":"36:1m8ek9f"}'},byDrags],
    ["Tangram 3 przeciąganiem",TANGRAM,{save:'{"level":3,"courseSig":"19:sylfhk"}'},byDrags],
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
