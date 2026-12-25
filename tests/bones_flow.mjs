// „Szkielet pod Ziemią”: plansze i ślepe strategie na niezależnym modelu, kopanie prawdziwym palcem, folia, dołki, żarówka, muzeum i lektor.
// Zwykły przebieg gra pierwszą, środkową i ostatnią planszę każdego rozdziału.
// BONES_ALL=1 gra wszystkie, BONES_PART=bulb,museum uruchamia tylko wybrane części, BONES_TABLE=1 dopisuje tabelę ślepych strategii.
import fs from "node:fs";
import vm from "node:vm";

const GAME = new URL("../kids-library/games/szkielet-pod-ziemia/", import.meta.url);
const WAKE = 20_000, N = 6;

// Karty spisane tu osobno: szerokość, wysokość, rząd i kolumna czaszki.
const CARDS = {
  tri:[4,2,0,0], bronto:[5,2,0,0], stego:[5,3,2,0], cerato:[4,3,0,0], scelido:[5,2,0,0], compso:[4,3,0,0],
  claos:[4,3,0,0], iguan:[4,3,0,0], kon:[4,3,0,0], ptak:[3,3,0,2], ryba:[4,3,1,3], zaba:[3,3,0,1]
};
const NAMES = {
  tri:"Triceratops!", bronto:"Brontozaur!", stego:"Stegozaur!", cerato:"Ceratozaur!", scelido:"Scelidozaur!", compso:"Kompsognat!",
  claos:"Edmontozaur!", iguan:"Iguanodon!", kon:"Koń!", ptak:"Ptak!", ryba:"Ryba!", zaba:"Żaba!"
};
// Pierwsza plansza rozdziału zapowiada nową zasadę.
const TOLD = {
  1:"Znajdź czaszkę pod piaskiem.", 12:"Folię można odwrócić na drugą stronę.", 25:"Folię można też obrócić.", 39:"Ta karta zostaje na sznurku.",
  55:"Czyja to kość? Znajdź czaszkę.", 71:"Szkielet może leżeć na boku.", 85:"Znajdź dwie czaszki."
};

/* ---------- niezależny model ---------- */
// Pole karty na polu piasku. Liczy się środek pola względem środka karty:
// odwrócenie folii zmienia znak x, a ćwierć obrotu w prawo zamienia (x, y) na (-y, x).
function lay({kind,flip,turn,row,col},[r,c]) {
  const [w,h] = CARDS[kind], [across,down] = turn%2 ? [h,w] : [w,h];
  let x = c+.5-w/2, y = r+.5-h/2;
  if (flip) x = -x;
  for (let i=0;i<turn;i++) [x,y] = [-y,x];
  return (row+down/2+y-.5)*N+col+across/2+x-.5;
}
const {CHAPTERS,PATH} = JSON.parse(JSON.stringify(vm.runInNewContext(fs.existsSync(GAME) ? fs.readFileSync(new URL("boards.js",GAME),"utf8")+";({CHAPTERS,PATH})" : "({CHAPTERS:[],PATH:[]})")));
const BOARDS = CHAPTERS.flatMap((rows,i) => rows.map(text => ({text,chapter:i+1}))).map(({text,chapter},i) => {
  const [head,bones,cards] = text.split(" ");
  const sites = bones.split("+").map(bone => {
    const [where,seen] = bone.split(":"), kind = where.slice(0,-4), [flip,turn,row,col] = [...where.slice(-4)].map(Number);
    const site = {kind,flip,turn,row,col,seen:[...seen].map(Number)};
    return {...site, start:lay(site,site.seen), skull:lay(site,CARDS[kind].slice(2))};
  });
  return {id:i+1, text, chapter, shovels:+head[0], hang:head[1]==="w", cards:cards ? cards.split(",") : [sites[0].kind], sites};
});
// Ustawienia, które dziecko bierze pod uwagę w rozdziale: samo przesuwanie, odwracanie albo także obroty.
const STILL = [[0,0]], FLIPS = [[0,0],[1,0]], ALL = [0,1].flatMap(flip => [0,1,2,3].map(turn => [flip,turn]));
const WAYS = [,STILL,FLIPS,ALL,FLIPS,FLIPS,ALL,FLIPS,ALL];
const FIELDS = Array.from({length:N*N},(_,i) => i), rowOf = f => Math.floor(f/N), colOf = f => f%N;
const near = (a,b) => Math.max(Math.abs(rowOf(a)-rowOf(b)),Math.abs(colOf(a)-colOf(b)))===1;
const inMiddle = f => Math.abs(rowOf(f)-2.5)+Math.abs(colOf(f)-2.5);

// Fragment ryciny 20 × 20 punktów na tle dołka, odwrócony i obrócony tak jak folia.
const SIDE = 20;
function turned(view,flip,turn) {
  let out = view;
  if (flip) out = out.map((_,i) => view[i-i%SIDE+SIDE-1-i%SIDE]);
  for (let k=0;k<turn;k++) { const from = out; out = from.map((_,i) => from[(SIDE-1-i%SIDE)*SIDE+(i/SIDE|0)]); }
  return out;
}
// Podobieństwo dwóch fragmentów: najlepsza korelacja przy przesunięciu o najwyżej jeden punkt.
function alike(a,b) {
  let best = -1;
  for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++) {
    let n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
    for (let y=1;y<SIDE-1;y++) for (let x=1;x<SIDE-1;x++) {
      const p = a[y*SIDE+x], q = b[(y+dy)*SIDE+x+dx];
      n++; sa += p; sb += q; aa += p*p; bb += q*q; ab += p*q;
    }
    best = Math.max(best,(ab-sa*sb/n)/Math.sqrt(Math.max(1e-9,(aa-sa*sa/n)*(bb-sb*sb/n))));
  }
  return best;
}

/* ---------- granie bez patrzenia na kość ---------- */
// Każda strategia wybiera następne pole. board.bones: pola, w których coś leży.
function strategies(pick) {
  const walk = (from,free,next) => { for (let f=next(from);f!==undefined;f=next(f)) if (free.includes(f)) return f; };
  const left = f => colOf(f) ? f-1 : undefined;
  const inward = f => FIELDS.filter(g => near(f,g) && inMiddle(g)<inMiddle(f)).sort((a,b) => inMiddle(a)-inMiddle(b))[0];
  const starts = (b,dug) => dug.length%2 ? b.sites.map(s => s.start).reverse() : b.sites.map(s => s.start);
  return {
    "losowo":(b,free) => pick(free),
    "po kolei":(b,free) => free[0],
    "obok kości":(b,free) => pick(free.filter(f => b.sites.some(s => near(s.start,f)))),
    "w stronę środka":(b,free,dug) => starts(b,dug).map(s => walk(s,free,inward)).find(f => f!==undefined),
    "zawsze w lewo":(b,free,dug) => starts(b,dug).map(s => walk(s,free,left)).find(f => f!==undefined),
    // Poznaje kość i liczy pola, ale nie zauważa, że szkielet jest odwrócony albo obrócony.
    "bez odwracania i obrotu":(b,free) => b.sites.map(({kind,seen,start}) => start+(CARDS[kind][2]-seen[0])*N+CARDS[kind][3]-seen[1]).find(f => free.includes(f)),
    "śladem kości":(b,free,dug) => {
      const last = dug.findLast(f => b.bones.has(f));
      return pick(free.filter(f => last===undefined ? b.sites.some(s => near(s.start,f)) : near(last,f)));
    },
    // Czaszka bywa z brzegu szkieletu, więc zawsze najdalszy koniec stanowiska w tym samym rzędzie albo kolumnie.
    "jak najdalej w rzędzie":(b,free,dug) => {
      const s = starts(b,dug)[0], line = free.filter(f => rowOf(f)===rowOf(s) || colOf(f)===colOf(s));
      return line.sort((p,q) => Math.abs(q-s)%5-Math.abs(p-s)%5)[0];
    }
  };
}

function boardsAreSound(casts,assert) {
  // Droga zawiera każdą planszę raz i idzie rozdziałami, a rozdział o odwracaniu i o obracaniu zaczyna się od tego ruchu.
  assert([...PATH].sort((a,b) => a-b).join()===BOARDS.map(b => b.id).join() && PATH.every((id,i) => BOARDS[id-1].chapter===BOARDS[i].chapter),"Droga gubi planszę albo miesza rozdziały");
  assert(BOARDS[PATH[10]-1].sites[0].flip===1 && BOARDS[PATH[24]-1].sites[0].turn>0,"Rozdział nie zaczyna się od ruchu, którego uczy");
  assert(CHAPTERS.map(rows => rows.length).join()==="10,14,14,16,16,14,14,12","Trasa zgubiła planszę: "+CHAPTERS.map(rows => rows.length));
  assert(new Set(BOARDS.map(b => b.text)).size===BOARDS.length,"Dwie plansze są takie same");
  const views = new Map();
  const view = (kind,cell,flip,turn) => {
    const key = [kind,cell,flip,turn].join();
    if (!views.has(key)) views.set(key,turned(casts[kind].find(c => c.cell.join()===cell.join()).view,flip,turn));
    return views.get(key);
  };
  let closest = -1;
  for (const board of BOARDS) {
    const {id,chapter,sites,shovels,hang,cards,text} = board, name = "Plansza "+id+" ("+text+"): ";
    board.bones = new Set();
    for (const site of sites) {
      const {kind,flip,turn,row,col,seen,start,skull} = site, [w,h] = CARDS[kind], [across,down] = turn%2 ? [h,w] : [w,h];
      assert(row>=0 && col>=0 && row+down<=N && col+across<=N,name+"szkielet wystaje poza sznurki");
      assert(cards.includes(kind) && WAYS[chapter].some(way => way.join()===[flip,turn].join()),name+"takiego ułożenia nie ma w tym rozdziale");
      const mine = casts[kind].filter(c => c.ink>.004).map(c => lay(site,c.cell));
      assert(mine.every(f => !board.bones.has(f)),name+"dwa szkielety na jednym polu");
      mine.forEach(f => board.bones.add(f));
      assert(start!==skull && casts[kind].find(c => c.cell.join()===seen.join()).ink>.05,name+"na start widać czaszkę albo okruch");
      // Jednoznaczność: żadna inna kość z kart nie wygląda tak samo, a prowadzi do innego pola czaszki.
      const real = view(kind,seen,flip,turn);
      for (const other of cards) for (const [f,t] of WAYS[chapter]) for (const {cell,ink} of casts[other]) {
        if (ink<.03 || cell.join()===CARDS[other].slice(2).join()) continue;
        const guess = {kind:other,flip:f,turn:t,row:0,col:0}, at = lay(guess,cell);
        Object.assign(guess,{row:rowOf(start)-rowOf(at), col:colOf(start)-colOf(at)});
        const [ow,oh] = CARDS[other], [oa,od] = t%2 ? [oh,ow] : [ow,oh];
        if (guess.row<0 || guess.col<0 || guess.row+od>N || guess.col+oa>N || lay(guess,CARDS[other].slice(2))===skull) continue;
        const twin = alike(real,view(other,cell,f,t));
        closest = Math.max(closest,twin);
        assert(twin<.86,name+"kość "+kind+seen.join("")+" wygląda jak "+other+cell.join("")+" (odwrócona "+f+", obrót "+t+"): "+twin.toFixed(2));
      }
    }
    assert(shovels===(sites.length>1 || chapter===1 && id<6 ? 3 : 2) && hang===([4,6].includes(chapter) || chapter===7 && id>91 || chapter===8 && id>102),name+"zła liczba łopat albo rodzaj karty");
    assert(cards.length===[,1,1,1,1,3,1,2,4][chapter] && new Set(cards).size===cards.length,name+"złe karty");
  }
  // Ślepe strategie: liczy się komplet łopat, bez dokładania. Od 2. rozdziału każda przegrywa na większości plansz, od 5. prawie zawsze.
  let seed = 7;
  const pick = list => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return list[((seed^seed>>>14)>>>0)%list.length]; };
  const table = {};
  for (const [who,next] of Object.entries(strategies(pick))) {
    const wins = BOARDS.map(board => {
      let won = 0;
      for (let game=0;game<200;game++) {
        const dug = [], shut = new Set(board.sites.map(s => s.start));
        while (dug.length<board.shovels) {
          const free = FIELDS.filter(f => !shut.has(f)), wish = next(board,free,dug), field = free.includes(wish) ? wish : pick(free);
          dug.push(field);
          shut.add(field);
        }
        won += board.sites.every(s => dug.includes(s.skull));
      }
      return won/200;
    });
    table[who] = CHAPTERS.map((_,i) => {
      const mine = wins.filter((_,k) => BOARDS[k].chapter===i+1), mean = mine.reduce((a,b) => a+b,0)/mine.length, often = mine.filter(w => w>.5).length;
      if (i) assert(mean<(i<4 ? .5 : .13) && often<=(i<4 ? mine.length*.4 : 1),"Rozdział "+(i+1)+": granie „"+who+"” wygrywa "+Math.round(mean*100)+"% prób, zwykle na "+often+" planszach");
      return Math.round(mean*100);
    });
  }
  return {closest,table};
}

/* ---------- gra ---------- */
export async function bonesFlow(browser,{games,attachKidsEnv,startGame,goNext,assert}) {
  assert(games.includes("szkielet-pod-ziemia") && fs.existsSync(new URL("index.html",GAME)),"W bibliotece nie ma gry „Szkielet pod Ziemią”");
  const phone = (width,height) => browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:"reduce"});

  // Czas gry prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  // late: znak, na który czekają ryciny zwierząt spoza kart pierwszej planszy, jak na wolnym łączu.
  async function open(ctx,{state = {},box = {raw:JSON.stringify(state)},late} = {}) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const {events} = await attachKidsEnv(page,{stateBox:box});
    if (late) await page.route(/\/(bronto|stego|scelido|compso|claos|iguan|kon|ptak|ryba|zaba)\.webp$/,async route => { await late; await route.fallback(); });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/szkielet-pod-ziemia/index.html",{waitUntil:late ? "domcontentloaded" : "load"});
    await startGame(page);
    // Ryciny wczytują się same z siebie, bez zegara gry.
    const drawn = () => page.waitForFunction(() => ready,null,{polling:60});
    if (!late) await drawn();
    const touch = await ctx.newCDPSession(page);
    const send = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const wait = ms => page.clock.runFor(ms);
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const said = from => events.speaks.slice(from).map(s => s.text);
    // Folia i uchwyty dojechały na miejsce: płynny ruch idzie prawdziwym czasem, nie zegarem gry.
    const still = () => page.waitForFunction(() => ![...document.querySelectorAll(".sheet,.grip")].some(el => el.getAnimations().some(a => a instanceof CSSTransition)),null,{polling:40});
    // To, co widać: dołki odczytane z obrazu, folie, łopaty, zapalone pole i plandeka.
    const look = async () => (await still(), page.evaluate(n => {
      const box = el => { const r = el.getBoundingClientRect(); return {x:r.x+r.width/2, y:r.y+r.height/2, left:r.left, top:r.top, right:r.right, bottom:r.bottom, w:r.width, h:r.height}; };
      const shut = el => el.hidden || !el.getClientRects().length;
      const ground = document.querySelector("#ground"), size = ground.width/ground.getBoundingClientRect().width, px = ground.getContext("2d");
      const pits = [], bones = [];
      for (let f=0;f<n*n;f++) {
        const u = unit*size, {data} = px.getImageData((7+(f%n+.16)*unit)*size,(7+(Math.floor(f/n)+.16)*unit)*size,u*.68,u*.68);
        let dark = 0, light = 0;
        for (let i=0;i<data.length;i+=4) { const v = data[i]*.3+data[i+1]*.59+data[i+2]*.11; dark += v<84; light += v>120; }
        const all = data.length/4;
        if (dark>all*.1) { pits.push(f); if (light>all*.01) bones.push(f); }
      }
      return {
        unit, grid:{x:geo.x,y:geo.y}, dock:box(document.querySelector("#dock")), pits, bones,
        foils:[...document.querySelectorAll(".sheet")].map((el,i) => ({...box(el),kind:board.cards[i],near:el.matches(".near")})),
        shovels:document.querySelectorAll(".spade:not(.used)").length, spades:[...document.querySelectorAll(".spade")].map(box), niches:[...document.querySelectorAll(".niche")].map(el => el.matches(".found")),
        lit:[...document.querySelectorAll(".sheet .lit")].map(box), glow:[...document.querySelectorAll("#stage > .lit")].map(box), tarp:[...document.querySelectorAll("#tarp i")].map(box),
        flip:shut(flipGrip) ? null : box(flipGrip), turn:shut(turnGrip) ? null : box(turnGrip), won:!shut(document.querySelector("#win"))
      };
    },N));
    // Gest i jego skutki, także głos lektora, dotarły do testu, zanim cokolwiek sprawdzimy.
    const settled = () => page.evaluate(() => 0);
    const middle = (view,field) => ({x:view.grid.x+(colOf(field)+.5)*view.unit, y:view.grid.y+(rowOf(field)+.5)*view.unit});
    async function drag(from,to,{drop = true, steps = 4} = {}) {
      await send("touchStart",[from.x,from.y]);
      for (let k=1;k<=steps;k++) await send("touchMove",[from.x+(to.x-from.x)*k/steps,from.y+(to.y-from.y)*k/steps]);
      if (drop) await send("touchEnd");
      await settled();
    }
    async function tap(target) {
      const button = typeof target==="string";
      const at = await page.evaluate(([sel,point]) => {
        // Piasek i folia reagują na podniesienie palca, a przycisk dopiero na kliknięcie.
        window.tapped = new Promise(done => addEventListener(sel ? "click" : "pointerup",done,{once:true,capture:true}));
        if (!sel) return point;
        const el = document.querySelector(sel), r = el?.getBoundingClientRect();
        if (!r || (el.offsetWidth ?? r.width)<44 || (el.offsetHeight ?? r.height)<44) return null; // wciśnięty przycisk jest przez chwilę mniejszy
        const x = r.x+r.width/2, y = r.y+r.height/2;
        return el.contains(document.elementFromPoint(x,y)) ? {x,y} : null;
      },button ? [target] : [null,{x:target.x,y:target.y}]);
      assert(at,"Nie da się dotknąć "+target);
      await page.touchscreen.tap(at.x,at.y);
      const heard = page.evaluate(() => window.tapped.then(() => true)).catch(() => false);
      assert(await Promise.race([heard,new Promise(done => setTimeout(done,4000))]),"Połknięte dotknięcie "+(button ? target : at.x+","+at.y));
      await settled();
    }
    // Jedno pole: dotknięcie, łopata, pędzel. Zwraca to, co zapisała gra.
    async function dig(field) {
      await tap(middle(await look(),field));
      await wait(1050);
      return actions("dig").at(-1);
    }
    // Folia na szkielet: przeciągnięcie na piasek, uchwyty na rogach i dosunięcie. Palec nie musi trafić co do punktu.
    async function cover(board,site,{swing = false} = {}) {
      const i = board.cards.indexOf(site.kind), [w,h] = CARDS[site.kind], [across,down] = site.turn%2 ? [h,w] : [w,h];
      let view = await look();
      await drag(view.foils[i],{x:view.grid.x+3*view.unit,y:view.grid.y+3*view.unit});
      if (site.flip) await tap((await look()).flip);
      if (site.turn && swing) {
        // Obrót palcem dookoła folii zamiast dotknięć.
        view = await look();
        const foil = view.foils[i], a = Math.atan2(view.turn.y-foil.y,view.turn.x-foil.x), far = Math.hypot(view.turn.y-foil.y,view.turn.x-foil.x), by = (site.turn===3 ? -1 : site.turn)*Math.PI/2;
        await send("touchStart",[view.turn.x,view.turn.y]);
        for (let k=1;k<=8;k++) await send("touchMove",[foil.x+far*Math.cos(a+by*k/8),foil.y+far*Math.sin(a+by*k/8)]);
        await send("touchEnd");
      } else for (let k=0;k<site.turn;k++) await tap((await look()).turn);
      view = await look();
      await drag(view.foils[i],{x:view.grid.x+(site.col+across/2+.25)*view.unit,y:view.grid.y+(site.row+down/2-.25)*view.unit});
      view = await look();
      const foil = view.foils[i], x = view.grid.x+(site.col+across/2)*view.unit, y = view.grid.y+(site.row+down/2)*view.unit;
      assert(Math.hypot(foil.x-x,foil.y-y)<2 && Math.abs(foil.w-(across+.32)*view.unit)<3 && Math.abs(foil.h-(down+.32)*view.unit)<3,"Plansza "+board.id+": folia nie leży na szkielecie");
      return view;
    }
    // Telefon położony na bok; gra układa się od nowa dopiero przy następnej klatce.
    async function turnPhone() {
      await page.setViewportSize({width:740,height:360});
      return page.waitForFunction(() => geo.wide,null,{polling:40,timeout:3000}).then(() => true,() => false);
    }
    const level = () => page.evaluate(() => board.id);
    const go = id => page.evaluate(n => start(n),id);
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,actions,said,wait,look,middle,drag,tap,dig,cover,level,go,send,turnPhone,drawn,clean,box,close:() => page.close()};
  }

  // Ryciny z gry, pokrojone na pola: jedyna rzecz, którą model bierze z niej samej.
  const measure = page => page.evaluate(async ([cards,side]) => {
    const all = {}, el = document.createElement("canvas"), c = el.getContext("2d",{willReadFrequently:true});
    el.width = el.height = side;
    c.imageSmoothingQuality = "high";
    for (const [kind,[w,h]] of Object.entries(cards)) {
      const image = new Image();
      image.src = kind+".webp";
      await image.decode();
      if (image.width*h!==image.height*w) throw new Error("Rycina "+kind+" ma inny kształt niż karta");
      const size = image.width/w;
      all[kind] = Array.from({length:w*h},(_,i) => {
        const cell = [Math.floor(i/w),i%w], view = [];
        c.clearRect(0,0,side,side);
        c.drawImage(image,cell[1]*size,cell[0]*size,size,size,0,0,side,side);
        const px = c.getImageData(0,0,side,side).data;
        let ink = 0;
        for (let k=0;k<px.length;k+=4) { const a = px[k+3]/255; ink += a*4/px.length; view.push(a*(px[k]*.3+px[k+1]*.59+px[k+2]*.11)/255+(1-a)*.17); }
        return {cell,ink,view};
      });
    }
    return all;
  },[CARDS,SIDE]);

  let casts, report = "";
  // Model kontra gra: każda plansza, każde ustawienie folii, obraz w dołku i podpowiedzi. Potem układ na czterech ekranach.
  async function model() {
    const ctx = await phone(411,840);
    try {
      const g = await open(ctx), {page} = g;
      casts = await measure(page);
      const {closest,table} = boardsAreSound(casts,assert);
      report = "\nNajbardziej podobna inna kość: "+closest.toFixed(2)+"\n"+Object.entries(table).map(([who,row]) => row.map(x => String(x).padStart(3)).join(" ")+" %  "+who).join("\n");
      const wrong = await page.evaluate(([boards,n]) => boards.flatMap(({id,cards,sites,hang}) => {
        const bad = [], center = el => { const r = el.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]; };
        state.run = undefined;
        state.hintsUsedByLevel[id] = 0;
        start(id);
        if (board.sites.map(s => s.start+">"+s.skull).join()!==sites.map(s => s.start+">"+s.skull).join()) bad.push("kość albo czaszka na innym polu");
        // Pierwsza podpowiedź zapala na karcie pole odsłoniętej kości. Na dobrze położonej folii leży ono dokładnie nad dołkiem.
        state.hintsUsedByLevel[id] = 2;
        document.querySelectorAll(".sheet").forEach(el => { el.style.transition = "none"; });
        const site = sites[0], card = window.eval("cards")[cards.indexOf(site.kind)];
        if (!hang) {
          const [w,h] = DIG.size(site.kind,site.turn);
          Object.assign(card,{flip:site.flip,turn:site.turn,spin:site.flip*180,angle:site.turn*90,mid:[site.col+w/2,site.row+h/2]});
        }
        card.el.style.transition = "none";
        settle();
        const lit = card.el.querySelectorAll(".lit"), [x,y] = lit.length ? center(lit[0]) : [0,0];
        if (lit.length!==1 || document.querySelectorAll(".sheet .lit").length!==1) bad.push("podpowiedź nie zapala jednego pola na właściwej karcie");
        else if (!hang) { const [sx,sy] = middle(site.start); if (Math.hypot(x-sx,y-sy)>2) bad.push("zapalone pole nie leży nad kością"); }
        else {
          const r = card.el.getBoundingClientRect(), rim = r.width/(ANIMALS[site.kind].w+.32), at = [(y-r.y)/rim-.16,(x-r.x)/rim-.16].map(Math.floor);
          if (at.join()!==site.seen.join()) bad.push("na karcie świeci "+at+" zamiast "+site.seen);
        }
        // Przy dwóch szkieletach świeci też dołek, o którym mowa.
        const glow = [...document.querySelectorAll("#stage > .lit")].map(center), pit = middle(site.start);
        if (glow.length!==sites.length-1 || glow.some(p => Math.hypot(p[0]-pit[0],p[1]-pit[1])>2)) bad.push("nie świeci właściwy dołek");
        // Druga podpowiedź przykrywa dokładnie pół stanowiska i nigdy żadnej czaszki.
        const pieces = [...document.querySelectorAll("#tarp i")].map(el => el.getBoundingClientRect());
        const under = Array.from({length:n*n},(_,f) => f).filter(f => { const [fx,fy] = middle(f); return pieces.some(t => fx>t.left && fx<t.right && fy>t.top && fy<t.bottom); });
        const lost = sites.filter(s => under.includes(s.skull)).length;
        if (under.length!==n*n/2 || lost) bad.push("plandeka przykrywa "+under.length+" pól, w tym czaszki: "+lost);
        state.hintsUsedByLevel[id] = 0;
        return bad.map(text => id+": "+text);
      }),[BOARDS,N]);
      assert(!wrong.length,"Gra i model się różnią: "+wrong.slice(0,4).join(" | "));

      // W dołku na start widać właściwy kawałek kości, odwrócony i obrócony tak jak szkielet.
      const drawn = await page.evaluate(([boards,side]) => boards.map(({id,sites}) => {
        state.run = undefined;
        start(id);
        const ground = $("ground"), size = ground.width/ground.getBoundingClientRect().width, el = document.createElement("canvas"), c = el.getContext("2d",{willReadFrequently:true});
        el.width = el.height = side;
        c.imageSmoothingQuality = "high";
        return sites.map(({start:f}) => {
          c.drawImage(ground,(7+f%6*unit)*size,(7+Math.floor(f/6)*unit)*size,unit*size,unit*size,0,0,side,side);
          const px = c.getImageData(0,0,side,side).data;
          return Array.from({length:side*side},(_,i) => (px[i*4]*.3+px[i*4+1]*.59+px[i*4+2]*.11)/255);
        });
      }),[BOARDS,SIDE]);
      const odd = BOARDS.flatMap(({id,sites},i) => sites.flatMap(({kind,seen,flip,turn},k) => {
        const {view} = casts[kind].find(c => c.cell.join()===seen.join()), inner = v => v.map((x,j) => Math.min(j%SIDE,SIDE-1-j%SIDE,j/SIDE|0,SIDE-1-(j/SIDE|0))<2 ? .17 : x);
        const score = ALL.map(way => [alike(inner(drawn[i][k]),inner(turned(view,...way))),way.join()]).sort((a,b) => b[0]-a[0]);
        const real = score.find(s => s[1]===[flip,turn].join())[0];
        return real<.6 || score[0][0]-real>.04 ? [id+": "+kind+" "+real.toFixed(2)+", lepiej pasuje "+score[0]] : [];
      }));
      assert(!odd.length,"W dołku leży inna kość: "+odd.slice(0,5).join(" | "));

      for (const [width,height] of [[411,840],[360,740],[840,385],[1280,800]]) {
        await page.setViewportSize({width,height});
        const bad = await page.evaluate(boards => boards.flatMap(({id,cards,sites,hang,shovels}) => {
          state.run = undefined;
          start(id);
          const found = [], box = el => el.getBoundingClientRect(), hit = (a,b,by = 1) => Math.min(a.right,b.right)-Math.max(a.left,b.left)>by && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>by;
          const inside = (r,by = 0) => r.left>=-by && r.top>=-by && r.right<=innerWidth+by && r.bottom<=innerHeight+by;
          const grid = {left:geo.x,top:geo.y,right:geo.x+geo.side,bottom:geo.y+geo.side}, hud = [...document.querySelectorAll(".hud button")].map(box), back = {left:0,top:0,right:64,bottom:52};
          if (unit<48 || !inside(grid)) found.push("pole ma "+unit+" px");
          if (hud.some(r => r.width<44 || r.height<44 || hit(r,grid,3) || hit(r,back)) || hit(grid,back)) found.push("pasek nachodzi na stanowisko albo na strzałkę telefonu");
          const niches = [...document.querySelectorAll(".niche")].map(box), spades = [...document.querySelectorAll(".spade")].map(box);
          if (spades.length!==shovels || niches.length!==sites.length || ![...niches,...spades].every(r => inside(r)) || niches.some(r => hit(r,grid)) || spades.some(s => niches.some(r => hit(s,r,8)))) found.push("łopaty i miejsca na czaszki się nie mieszczą");
          document.querySelectorAll(".sheet,.grip").forEach(el => { el.style.transition = "none"; });
          const all = window.eval("cards");
          // Karty leżą obok stanowiska i na siebie nie nachodzą.
          const sheets = all.map(card => box(card.el));
          sheets.forEach((r,i) => {
            if (!inside(r) || hit(r,grid) || sheets.some((q,k) => k>i && hit(r,q,3))) found.push("karta "+cards[i]);
          });
          // Dłoń z zaproszeniem stoi na folii także wtedy, gdy telefon ma wyłączone animacje.
          if ($("hand").hidden===id<3 || id<3 && !hit(box($("hand")),sheets[0],20)) found.push("dłoń z zaproszeniem poza folią");
          if (hang) return found.length ? [id+": "+found] : [];
          // Uchwyty na każdej folii, w każdym położeniu: całe na ekranie i nigdy na czaszce.
          for (const card of all) for (const flip of mayFlip() ? [0,1] : [0]) for (const turn of mayTurn() ? [0,1,2,3] : [0]) {
            const [w,h] = DIG.size(card.kind,turn);
            for (const mid of [null,[w/2,h/2],[6-w/2,h/2],[w/2,6-h/2],[6-w/2,6-h/2]]) {
              for (const other of all) other.mid = null;
              Object.assign(card,{flip,turn,spin:flip*180,angle:turn*90,mid});
              run.active = card.i;
              settle();
              const {w:cw,h:ch,skull} = ANIMALS[card.kind], k = unit*card.size, a = turn*Math.PI/2;
              const sx = (skull[1]+.5-cw/2)*k*(flip ? -1 : 1), sy = (skull[0]+.5-ch/2)*k, x = card.x+sx*Math.cos(a)-sy*Math.sin(a), y = card.y+sx*Math.sin(a)+sy*Math.cos(a);
              for (const id of ["flipGrip","turnGrip"]) {
                const el = $(id), r = box(el);
                // Przy kilku foliach uchwyty ma tylko ta na piasku.
                const wanted = (id==="flipGrip" ? mayFlip() : mayTurn()) && (all.length<2 || !!mid);
                if (el.hidden===wanted) found.push(id+(wanted ? " zniknął" : " na stole przy kilku foliach"));
                if (el.hidden) continue;
                if (r.width<44 || r.height<44 || !inside(r) || hit(r,back)) found.push("uchwyt "+id+" "+card.kind+flip+turn);
                if (Math.hypot((r.left+r.right)/2-x,(r.top+r.bottom)/2-y)<24+k*.2) found.push("uchwyt na czaszce "+card.kind+flip+turn+" "+mid);
              }
              if (!$("flipGrip").hidden && !$("turnGrip").hidden && hit(box($("flipGrip")),box($("turnGrip")),4)) found.push("uchwyty na sobie "+card.kind+flip+turn+" "+mid);
            }
          }
          return found.length ? [id+": "+[...new Set(found)].slice(0,3).join(", ")] : [];
        }),BOARDS);
        assert(!bad.length,width+"×"+height+" nie mieści się: "+bad.slice(0,4).join(" | "));
      }
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Plansze po kolei: folia na piasek, dotknięcie pola czaszki, wygrana, nowa część w muzeum i „Dalej”.
  async function route(ids,[width,height],lang = "pl") {
    const ctx = await phone(width,height);
    try {
      const done = BOARDS.map(b => b.id).filter(id => !ids.includes(id));
      const g = await open(ctx,{state:{done,lang}}), {page,events} = g;
      const lines = await page.evaluate(() => LINES);
      let heard = 0;
      for (const [k,id] of ids.entries()) {
        const board = BOARDS[id-1], info = g.actions("level_start").at(-1), practice = id>1 && id<6;
        assert(info.level===id && info.step===PATH.indexOf(id)+1 && info.scored===!practice && info.practice===practice && info.chapter===board.chapter,"Zły opis planszy "+id+": "+JSON.stringify(info));
        const start = g.said(heard);
        assert(start.length<=1 && start.every(text => Object.values(lines[lang]).includes(text)) && (k || start.length),"Zapowiedź planszy "+id+": "+start);
        if (TOLD[id] && lang==="pl") assert(start[0]===TOLD[id],"Plansza "+id+" zapowiada: "+start);
        heard = events.speaks.length;
        let view = await g.look();
        assert(view.shovels===board.shovels && view.pits.join()===board.sites.map(s => s.start).sort((a,b) => a-b).join() && view.bones.length===view.pits.length,"Plansza "+id+" na start: dołki "+view.pits+", kości w "+view.bones);
        // Dwa szkielety wolno odkopać w dowolnej kolejności. Każdy przedstawia się po swojej czaszce.
        const found = [];
        for (const site of k%2 ? board.sites.toReversed() : board.sites) {
          if (!board.hang) await g.cover(board,site,{swing:k%2===1});
          const result = await g.dig(site.skull);
          assert(result?.found==="skull" && result.field===site.skull,"Plansza "+id+": pod folią wykopano "+JSON.stringify(result));
          found.push(lines[lang][site.kind]);
        }
        const result = events.levels.at(-1);
        assert(result.level===id && result.success && !result.mistakes && !result.hints && result.moves===board.sites.length,"Plansza "+id+": "+JSON.stringify(result));
        await g.wait(2800);
        view = await g.look();
        assert(view.won && view.niches.every(Boolean) && await page.locator("#prize .stand").count()===board.sites.length,"Plansza "+id+": brak nagrody");
        assert(g.said(heard).join()===found.join() && !events.speakSeqs.length,"Lektor po planszy "+id+": "+g.said(heard)+" "+JSON.stringify(events.speakSeqs));
        heard = events.speaks.length;
        if (k===ids.length-1) break;
        await goNext(page,"#nextBtn");
        // Przebieg wszystkich plansz obejmuje też te, które gra omija po serii szybkich wygranych.
        if (await g.level()!==ids[k+1]) {
          assert(g.actions("skip").at(-1)?.skipped===ids[k+1],"Po planszy "+id+" gra otwiera "+await g.level());
          heard = events.speaks.length;
          await g.go(ids[k+1]);
        }
      }
      assert(events.progress.at(-1).score===BOARDS.length && events.progress.at(-1).done && await page.textContent("#nextBtn")==="↺","Koniec trasy nie jest końcem");
      await goNext(page,"#nextBtn");
      assert(await g.level()===1,"Trasa nie zaczyna się od nowa");
      if (lang==="pl") assert(ids.every(id => BOARDS[id-1].sites.every(s => lines.pl[s.kind]===NAMES[s.kind])),"Zła nazwa zwierzęcia");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Puste dołki, nowy komplet łopat, przerwane gesty, obrót ekranu, wyjście w połowie i zasypanie piaskiem.
  async function pits() {
    const ctx = await phone(360,740);
    try {
      let g = await open(ctx,{state:{done:BOARDS.map(b => b.id).filter(id => id!==12 && id!==46),level:12}});
      const cells = casts ?? await measure(g.page), id = 12, board = BOARDS[id-1], [site] = board.sites;
      const mine = cells[site.kind].filter(c => c.ink>.004).map(c => lay(site,c.cell)), bony = cells[site.kind].filter(c => c.ink>.08).map(c => lay(site,c.cell));
      const bone = bony.find(f => f!==site.start && f!==site.skull), soil = FIELDS.find(f => !mine.includes(f));
      assert(await g.level()===id && await g.page.textContent("#lvlLabel")===String(PATH.indexOf(id)+1),"Zapis z brakami nie otwiera planszy "+id+" albo na ekranie jest jej numer zamiast kroku");

      // Folia: poza stołem leży tam, gdzie ją położono, a przerwany gest niczego nie zmienia.
      let view = await g.look();
      await g.drag(view.foils[0],{x:view.grid.x+2.2*view.unit,y:view.grid.y+4*view.unit});
      await g.drag((await g.look()).foils[0],{x:view.dock.x,y:view.dock.y},{drop:false});
      await g.page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await g.send("touchEnd");
      const spot = async () => g.page.evaluate(() => JSON.stringify(run.cards[0].mid));
      const lies = await spot();
      assert(lies==="[2.5,3.5]","Folia nie leży tam, gdzie ją położono: "+lies);
      await g.tap((await g.look()).flip);
      assert(g.actions("flip").at(-1).flip===1 && !g.actions("dig").length,"Uchwyt nie odwrócił folii albo coś wykopał");

      // Łopatę można wziąć w palce. Upuszczona poza piaskiem wraca, a dotknięta tylko mówi, do czego służy.
      await g.tap((await g.look()).spades[0]);
      assert(g.said(0).at(-1)==="Dotknij pola, a łopata je odkopie. Łopat jest mało.","Dotknięta łopata mówi: "+g.said(0).at(-1));
      await g.drag((await g.look()).spades[1],{x:view.dock.x,y:view.dock.y});
      await g.tap({x:view.dock.left+14,y:view.dock.bottom-14});
      assert(!g.actions("dig").length && (await g.look()).shovels===board.shovels,"Łopata odłożona na stół coś wykopała");

      // Odsłonięta kość i drugie dotknięcie tego samego pola nie zużywają łopaty.
      view = await g.look();
      await g.tap(g.middle(view,site.start));
      assert(g.actions("knock").length===1 && (await g.look()).shovels===board.shovels,"Dotknięcie odsłoniętej kości zużyło łopatę");
      let heard = g.events.speaks.length;
      await g.tap(g.middle(view,soil));
      await g.tap(g.middle(view,soil));
      await g.wait(1100);
      view = await g.look();
      assert(g.actions("dig").length===1 && g.actions("dig")[0].found==="soil" && view.shovels===board.shovels-1 && !g.events.levels.length,"Dwa szybkie dotknięcia pola: "+JSON.stringify(g.actions("dig")));
      assert(view.pits.includes(soil) && !view.bones.includes(soil),"W pustym dołku coś leży: "+view.bones);
      const dug = await g.dig(bone);
      view = await g.look();
      const lost = g.events.levels.at(-1), all = [site.start,soil,bone].sort((a,b) => a-b);
      assert(dug?.found==="bone" && view.bones.includes(bone),"Dołek z kością nie pokazuje kości");
      assert(g.events.levels.length===1 && !lost.success && lost.mistakes===board.shovels && lost.level===id,"Zużyte łopaty to jedna nieudana próba: "+JSON.stringify(g.events.levels));
      assert(view.shovels===board.shovels && view.pits.join()===all.join() && !view.won,"Po próbie zostają dołki i nowy komplet łopat: "+view.shovels+", dołki "+view.pits);
      assert(g.said(heard).join()==="Masz nowe łopaty.","Po nieudanej próbie: "+g.said(heard));

      // Obrót ekranu w trakcie ruchu i wyjście w połowie niczego nie gubią.
      const kept = async why => {
        const now = await g.look();
        assert(now.pits.join()===all.join() && now.bones.join()===view.bones.join() && now.shovels===board.shovels && await spot()===lies && await g.page.evaluate(() => run.cards[0].flip)===1,why+" zgubiło dołki, łopaty albo folię: "+now.pits+" "+await spot());
      };
      await g.drag(view.foils[0],{x:view.dock.x,y:view.dock.y},{drop:false});
      assert(await g.turnPhone(),"Po obrocie w trakcie ruchu zostało stare stanowisko");
      await kept("Obrócenie ekranu");
      await g.send("touchEnd");
      await g.close();
      g = await open(ctx,{box:g.box});
      await kept("Wyjście z gry");
      assert(await g.page.textContent("#hintBtn")==="💡 2" && await g.page.locator("#hintBtn.asleep").count()===0,"Po nieudanej próbie żarówka śpi");

      // Zamknięcie gry zaraz po trafieniu nie zabiera wygranej, a pomyłki zostają w wyniku.
      await g.tap(g.middle(await g.look(),site.skull));
      await g.wait(300);
      assert(!g.events.levels.length,"Wynik przed odsłonięciem pola");
      await g.close();
      g = await open(ctx,{box:g.box});
      let result = g.events.levels.at(-1);
      assert(result?.success && result.level===id && result.mistakes===board.shovels && result.moves===3,"Wygrana po powrocie: "+JSON.stringify(result));
      await g.wait(2800);
      await goNext(g.page,"#nextBtn");
      assert(await g.level()===46,"„Dalej” nie prowadzi do następnego braku: "+await g.level());

      // Zasypanie piaskiem oddaje łopaty, ale zużyte zostają w wyniku. Dołka nie da się już skasować po cichu.
      const next = BOARDS[45], [other] = next.sites, away = FIELDS.find(f => f!==other.start && f!==other.skull && !cells[other.kind].some(c => c.ink>.004 && lay(other,c.cell)===f));
      heard = g.events.speaks.length;
      await g.dig(away);
      await g.tap("#resetBtn");
      view = await g.look();
      assert(view.pits.join()===String(other.start) && view.shovels===next.shovels && g.said(heard).length===0,"Reset: dołki "+view.pits+", łopaty "+view.shovels+", lektor "+g.said(heard));
      assert(g.events.levels.at(-1).success===false && g.events.levels.at(-1).mistakes===1,"Reset po kopaniu nie jest nieudaną próbą");
      // Tym razem łopata zaniesiona palcem prosto na pole czaszki.
      view = await g.look();
      await g.drag(view.spades[0],g.middle(view,other.skull),{steps:7});
      await g.wait(1050);
      result = g.events.levels.at(-1);
      assert(g.actions("dig").at(-1).field===other.skull && result.success && result.mistakes===1,"Łopata z palca kopie gdzie indziej albo reset skasował pomyłkę: "+JSON.stringify(result));
      // Dotknięcie w czasie wstawania szkieletu przyspiesza nagrodę.
      await g.wait(200);
      await g.tap(g.middle(await g.look(),FIELDS.at(-1)));
      assert((await g.look()).won,"Dotknięcie nie przyspieszyło nagrody");
      // Po obrocie na ekranie wygranej szkielet leży znowu w swoich dołkach.
      await g.turnPhone();
      view = await g.look();
      assert(view.won && !await g.page.locator(".beast").count() && view.bones.length>3 && cells[other.kind].filter(c => c.ink>.02).every(c => view.pits.includes(lay(other,c.cell))),"Po obrocie na wygranej szkielet zniknął: dołki "+view.pits+", kości "+view.bones);

      // Kopanie na ślepo, a folia leży nieruszona: po drugim straconym komplecie dłoń pokazuje sposób, zanim zapulsuje wyjście z planszy.
      const blind = BOARDS[5], [frog] = blind.sites, sand = FIELDS.filter(f => !cells[frog.kind].some(c => c.ink>.004 && lay(frog,c.cell)===f)), signs = [];
      const sign = () => g.page.evaluate(() => (hand.hidden ? "" : "dłoń")+(document.querySelector("[data-kids-exit]") ? "wyjście" : ""));
      await g.go(blind.id);
      for (const field of sand.slice(0,2*blind.shovels)) { await g.dig(field); signs.push(await sign()); }
      assert(signs.join()===",,,dłoń","Po kolejnych łopatach na ślepo widać: "+signs);
      await g.cover(blind,frog);
      assert(await sign()==="","Dłoń zaprasza, choć folia leży na piasku");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Śpiąca żarówka, zapalone pole na karcie, plandeka na połowie bez czaszki i trwały limit.
  async function bulb() {
    const ctx = await phone(411,840);
    try {
      const id = 34, board = BOARDS[id-1], [site] = board.sites;
      let g = await open(ctx,{state:{done:BOARDS.map(b => b.id).filter(n => n!==id),level:id}});
      assert(site.flip && site.turn,"Plansza "+id+" powinna być odwrócona i obrócona");
      await g.tap("#hintBtn");
      assert(g.actions("hint_early").length===1 && await g.page.textContent("#hintBtn")==="💡 2" && !(await g.look()).lit.length,"Żarówka działa przed własną próbą");
      await g.wait(WAKE+100);
      const before = await g.look();
      await g.tap("#hintBtn");
      let view = await g.look();
      assert(view.lit.length===1 && !view.glow.length && !view.tarp.length && view.pits.join()===before.pits.join() && view.shovels===before.shovels,"Pierwsza podpowiedź zrobiła coś poza zapaleniem pola");
      assert(g.said(0).at(-1)==="Na karcie ta kość jest tutaj.","Pierwsza podpowiedź mówi: "+g.said(0).at(-1));
      // Folia prawdziwym palcem na szkielecie: zapalone pole trafia w odsłoniętą kość.
      view = await g.cover(board,site);
      const bone = g.middle(view,site.start);
      assert(Math.hypot(view.lit[0].x-bone.x,view.lit[0].y-bone.y)<3,"Zapalone pole nie leży na kości");
      await g.tap("#hintBtn");
      view = await g.look();
      const covered = view => FIELDS.filter(f => { const p = g.middle(view,f); return view.tarp.some(t => p.x>t.left && p.x<t.right && p.y>t.top && p.y<t.bottom); }), under = covered(view);
      assert(under.length===18 && !under.includes(site.skull) && g.said(0).at(-1)==="Tutaj nie ma czaszki.","Plandeka przykrywa "+under+", czaszka jest w "+site.skull);
      for (let i=0;i<2;i++) await g.tap("#hintBtn");
      assert(g.actions("hint").length===2 && g.actions("hint_blocked").length===2,"Trzecia podpowiedź nie jest zablokowana");
      await g.tap("#resetBtn");
      view = await g.look();
      assert(await g.page.textContent("#hintBtn")==="💡 0" && covered(view).join()===under.join() && view.lit.length===1,"Reset odnowił podpowiedzi albo je schował");
      await g.close();
      g = await open(ctx,{box:g.box});
      assert(await g.page.textContent("#hintBtn")==="💡 0" && covered(await g.look()).join()===under.join(),"Ponowne wejście odnowiło podpowiedzi");
      // Pod plandeką też wolno kopać: to rada, a nie blokada.
      await g.dig(under.find(f => f!==site.start));
      await g.dig(site.skull);
      const result = g.events.levels.at(-1);
      assert(result.success && result.hints===2,"Wygrana zgubiła podpowiedzi: "+JSON.stringify(result));

      // Przy kilku kartach podpowiedź pokazuje, czyja to kość. Na sznurku powiększa tę kartę.
      const row = BOARDS.find(b => b.chapter===8 && b.hang), k = row.cards.indexOf(row.sites[0].kind);
      await g.go(row.id);
      await g.wait(WAKE+100);
      const small = (await g.look()).foils[k];
      await g.tap("#hintBtn");
      view = await g.look();
      assert(view.foils[k].near && view.foils[k].w>small.w*1.2 && view.lit.length===1 && Math.abs(view.lit[0].x-view.foils[k].x)<view.foils[k].w/2,"Podpowiedź nie powiększa właściwej karty");
      const shines = site => { const p = g.middle(view,site.start); return view.glow.length===1 && Math.hypot(view.glow[0].x-p.x,view.glow[0].y-p.y)<2; };
      assert(shines(row.sites[0]),"Przy dwóch szkieletach nie widać, o której kości mowa");
      // Druga czaszka dostaje podpowiedź dopiero po pierwszej.
      await g.dig(row.sites[0].skull);
      view = await g.look();
      const second = view.foils[row.cards.indexOf(row.sites[1].kind)];
      assert(view.niches.filter(Boolean).length===1 && view.lit.length===1 && Math.abs(view.lit[0].x-second.x)<=second.w/2+1 && Math.abs(view.lit[0].y-second.y)<=second.h/2+1,"Po pierwszej czaszce podpowiedź nie przechodzi na drugi szkielet");
      assert(shines(row.sites[1]),"Po pierwszej czaszce świeci stary dołek");
      // Plandeka omija obie czaszki, także tę już znalezioną.
      await g.tap("#hintBtn");
      const free = covered(await g.look());
      assert(free.length===18 && !row.sites.some(s => free.includes(s.skull)) && g.said(0).at(-1)==="Tutaj nie ma czaszki.","Plandeka przy dwóch szkieletach przykrywa "+free+", czaszki leżą w "+row.sites.map(s => s.skull));
      await g.dig(row.sites[1].skull);
      view = await g.look();
      assert(!view.tarp.length && !view.glow.length,"Po wygranej zostały ślady podpowiedzi");

      // Dwie czaszki dotknięte jedna zaraz po drugiej: oba zwierzęta i tak słychać.
      const pair = BOARDS.find(b => b.chapter===7 && b.hang), names = pair.sites.map(s => NAMES[s.kind]).join();
      await g.go(pair.id);
      let heard = g.events.speaks.length;
      view = await g.look();
      for (const {skull} of pair.sites) await g.tap(g.middle(view,skull));
      await g.wait(2100);
      assert(g.said(heard).join()===names,"Po dwóch szybkich czaszkach słychać: "+g.said(heard));
      // Ostatnia łopata trafia w pierwszą czaszkę: zapowiedź nowych łopat nie urywa imienia zwierzęcia.
      await g.go(pair.id);
      heard = g.events.speaks.length;
      for (const field of [...FIELDS.filter(f => !pair.sites.some(s => f===s.start || f===s.skull)).slice(0,2),...pair.sites.map(s => s.skull)]) await g.dig(field);
      await g.wait(1000);
      assert(g.said(heard).join()===names && g.events.levels.slice(-2).map(l => l.success).join()==="false,true","Po czaszce z ostatniej łopaty słychać: "+g.said(heard));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Muzeum: okaz rośnie po każdej planszy, dotknięta kość mówi swoją nazwę, a o ogonach i o cieniu na ścianie słychać raz.
  const TAILS = "Na starych rysunkach ogon leży na ziemi. Dziś wiemy, że dinozaury trzymały go w powietrzu.";
  // Długość w metrach od nosa do końca ogona, wzdłuż kręgosłupa (Natural History Museum, Dino Directory).
  const METRES = {tri:9,bronto:21,stego:9,cerato:7,scelido:4,compso:.7,claos:13,iguan:10};
  async function museum() {
    const ctx = await phone(840,385);
    try {
      // Dwie plansze z triceratopsem: w muzeum jest czaszka i kręgosłup, reszta tylko prześwituje.
      let g = await open(ctx,{state:{done:[1,4],level:2}});
      await g.tap("#museumBtn");
      const names = () => g.page.evaluate(() => KINDS), kinds = await names();
      assert(kinds.join()===Object.keys(CARDS).join() && await g.page.locator("#shelves .stand").count()===kinds.length,"W muzeum brakuje gatunku");
      const shelf = kind => `#shelves button:nth-child(${kinds.indexOf(kind)+1})`;
      // Punkt na osi części, przeliczony na ekran.
      const at = (kind,part) => g.page.evaluate(([kind,part]) => {
        const [line] = ANIMALS[kind].parts[part].split(";"), points = line.trim().split(" ").slice(1).map(p => p.split(",").map(Number)), i = Math.floor(points.length/2);
        const [a,b] = [points[Math.max(0,i-1)],points[i]], p = [(a[0]+b[0])/2,(a[1]+b[1])/2], frame = ART.frame(kind), r = $("show").getBoundingClientRect(), size = r.width/frame.w;
        return {x:r.x+(p[0]-frame.x)*size,y:r.y+(p[1]-frame.y)*size};
      },[kind,part]);
      const touch = async (kind,part) => {
        const heard = g.events.speaks.length;
        await g.tap(await at(kind,part));
        return g.said(heard).join();
      };
      await g.tap(shelf("tri"));
      const told = () => g.events.speakSeqs.map(seq => seq.map(s => s.text).join("|"));
      assert(told().join()===NAMES.tri+"|A tu stoisz ty.","Okaz bez ogona mówi: "+told());
      assert(await touch("tri","skull")==="czaszka" && await touch("tri","spine")==="kręgosłup","Dotknięte kości triceratopsa mają złe nazwy");
      assert(await touch("tri","shin")==="" && g.actions("part").at(-1).missing,"Brakująca kość już się przedstawia");
      await g.tap("#showClose");
      await g.tap("#museumClose");
      await g.close();

      // Komplet: każda część każdego gatunku stoi na miejscu i ma nazwę.
      g = await open(ctx,{state:{done:BOARDS.map(b => b.id),level:1}});
      const grown = await g.page.evaluate(() => KINDS.map(kind => [kind,owned(kind).length,Object.keys(ANIMALS[kind].parts).length]));
      for (const [kind,have,all] of grown) {
        const finds = BOARDS.filter(b => b.sites.some(s => s.kind===kind)).length;
        assert(finds>=all && have===all,"Okaz "+kind+" nie da się złożyć: "+finds+" plansz, "+have+" z "+all+" części");
      }
      await g.tap("#museumBtn");
      await g.tap(shelf("stego"));
      assert(told().join()===NAMES.stego+"|"+TAILS,"O ogonach mówi: "+told());
      const stego = {skull:"czaszka",spine:"kręgosłup",tail:"ogon",neck:"szyja",plates:"płyty",ribs:"żebra",hip:"miednica",thigh:"udo",shin:"goleń",blade:"łopatka",arm:"przednia łapa",spikes:"kolce"};
      for (const [part,name] of Object.entries(stego)) {
        const heard = await touch("stego",part);
        assert(heard===name,"Stegozaur, "+part+": „"+heard+"” zamiast „"+name+"”");
      }
      await g.tap("#showNext");
      await g.tap("#showPrev");
      assert(told().slice(1).join()===NAMES.cerato+"|A tu stoisz ty." && g.said(0).at(-1)===NAMES.stego,"Zdanie o ogonach albo o cieniu powtarza się: "+told());
      await g.tap("#showClose");
      await g.tap(shelf("ptak"));
      assert(told().slice(2).join()===NAMES.ptak+"|A to twoja dłoń.","Przy małym zwierzęciu: "+told());
      assert(await touch("ptak","wing")==="skrzydło" && await touch("ptak","breast")==="mostek","Ptak ma złe nazwy kości");
      await g.tap("#showClose");
      await g.tap("#museumClose");
      await g.tap("#btnLang");
      await g.tap("#museumBtn");
      await g.tap(shelf("kon"));
      assert(await touch("kon","ribs")==="ribs" && g.events.speaks.at(-1).lang==="en-US" && g.events.speaks.at(-2).text==="Horse!","Muzeum nie zmieniło języka");
      // Okazy mieszczą się na półkach i na cokole we wszystkich układach.
      const shelved = async why => {
        const bad = await g.page.evaluate(() => [...document.querySelectorAll("#shelves button")].flatMap((el,i) => {
          const r = el.getBoundingClientRect(), c = el.querySelector("canvas").getBoundingClientRect();
          return c.top<r.top-1 || c.left<r.left-1 || c.right>r.right+1 || r.bottom>innerHeight || r.width<44 || r.height<44 ? [KINDS[i]] : [];
        }));
        assert(!bad.length,why+": na półce nie mieści się "+bad);
      };
      for (const [width,height] of [[840,385],[411,840],[360,740]]) {
        await g.page.setViewportSize({width,height});
        await g.tap("#showClose");
        await shelved(width+"×"+height);
        for (const kind of kinds) {
          await g.page.evaluate(n => document.querySelector(n).click(),shelf(kind));
          const fits = await g.page.evaluate(() => { const r = $("show").getBoundingClientRect(), b = $("base").getBoundingClientRect(); return r.left>=0 && r.right<=innerWidth && r.top>=52 && b.bottom<=innerHeight && Math.abs(b.top-r.bottom)<6; });
          assert(fits,width+"×"+height+": okaz "+kind+" nie stoi na cokole");
          // Cień dziecka (115 cm) albo dłoni (13 cm) stoi na tym samym cokole i pokazuje prawdziwą wielkość zwierzęcia.
          const {child,shade,whole,long} = await g.page.evaluate(kind => {
            const r = $("you").getBoundingClientRect(), s = $("show").getBoundingClientRect(), field = s.width/ART.frame(kind).w, {parts} = ANIMALS[kind];
            const spine = ["skull","neck","spine","tail"].flatMap(part => parts[part] ? parts[part].split(";")[0].trim().split(" ").slice(1).map(p => p.split(",").map(Number)) : []);
            return {
              child:$("you").firstChild.getAttribute("href")==="#i-child", shade:r.height,
              whole:r.left>=0 && r.right<=innerWidth && r.top>=52 && Math.abs(r.bottom-s.bottom)<2,
              long:field*spine.slice(1).reduce((sum,[x,y],i) => sum+Math.hypot(x-spine[i][0],y-spine[i][1]),0)
            };
          },kind);
          const metres = long/shade*(child ? 1.15 : .13);
          assert(whole && (METRES[kind] ? Math.abs(metres/METRES[kind]-1)<.06 && child===(kind!=="compso" || height>width) : child===(kind==="kon")),width+"×"+height+": cień przy "+kind+" mówi o "+metres.toFixed(2)+" m");
        }
      }
      // Dotknięty cień mówi, czyj jest, a kość przed nim nadal ma pierwszeństwo.
      await g.page.evaluate(n => document.querySelector(n).click(),shelf("scelido"));
      const shadow = await g.page.evaluate(() => { const r = $("you").getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height*.2}; });
      await g.tap(shadow);
      assert(g.said(0).at(-1)==="And this is you.","Dotknięty cień mówi: "+g.said(0).at(-1));
      await g.tap("#showClose");
      await g.turnPhone();
      await shelved("Po obrocie przy otwartej szafie");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Po serii szybkich, samodzielnych wygranych gra omija jedną planszę, ale nie nową zasadę. Podpowiedź przerywa serię, a ominięta plansza wraca na końcu.
  async function tempo() {
    const ctx = await phone(411,840), missing = [54,55,56,57,58,59,60,61,62];
    try {
      const g = await open(ctx,{state:{done:BOARDS.map(b => b.id).filter(id => !missing.includes(id))}}), way = [];
      for (const _ of missing) {
        const id = await g.level();
        way.push(id);
        if (id===57) {
          await g.wait(20_100);
          await g.tap("#hintBtn");
        }
        await g.dig(BOARDS[id-1].sites[0].skull);
        await g.wait(2800);
        await goNext(g.page,"#nextBtn");
      }
      assert(way.join()==="54,55,56,57,58,59,61,62,60" && await g.level()===1 && g.actions("skip").map(a => a.skipped).join()==="60","Kolejność po szybkich wygranych: "+way+", ominięte "+JSON.stringify(g.actions("skip")));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Lista plansz, pomoc, języki i mysz na stronie WWW.
  async function menus() {
    const ctx = await phone(360,740);
    try {
      const g = await open(ctx,{state:{done:[1,2,3,11],level:4}}), {page,events} = g, lines = await page.evaluate(() => LINES);
      await g.tap("#lvlLabel");
      const seen = [];
      for (let i=0;i<CHAPTERS.length;i++) {
        const buttons = await page.evaluate(() => [...document.querySelectorAll("#levels button")].map(el => {
          const {left,right,top,bottom,width,height} = el.getBoundingClientRect();
          return {id:+el.textContent, won:el.matches(".won"), fits:left>=0 && right<=innerWidth && width>=44 && height>=44 && top>=0 && bottom<=innerHeight};
        }));
        assert(buttons.length===CHAPTERS[i].length && buttons.every(b => b.fits) && await page.locator("#lesson canvas").count()===1,"Lista rozdziału "+(i+1)+": "+JSON.stringify(buttons.filter(b => !b.fits)));
        seen.push(...buttons);
        if (i<CHAPTERS.length-1) await g.tap("#more");
      }
      assert(seen.map(b => b.id).join()===BOARDS.map(b => b.id).join() && seen.filter(b => b.won).map(b => b.id).join()==="1,2,3,12" && await page.isDisabled("#more"),"Lista nie pokazuje wszystkich plansz");
      await g.tap("#levels button:nth-child(5)");
      assert(await g.level()===103 && await page.isHidden("#picker") && events.speaks.at(-1).text===TOLD[85],"Wybór planszy 103: "+await g.level());
      await g.tap("#btnLang");
      assert(events.speaks.at(-1).lang==="en-US" && events.speaks.at(-1).text===lines.en.two,"Zmiana języka nie objęła celu");
      await g.tap("#helpBtn");
      const tiles = await page.locator("#legend button").count(), before = events.actions.length;
      for (let i=1;i<=tiles;i++) await g.tap(`#legend button:nth-child(${i})`);
      const spoken = events.speaks.slice(-tiles).map(s => s.text);
      assert(tiles===12 && new Set(spoken).size===tiles && spoken.every(text => Object.values(lines.en).includes(text)) && events.actions.length===before,"Pomoc nie objaśnia każdego kafelka: "+spoken);
      await g.tap("#vPlayBtn");
      assert(events.stopSpeaks && await page.isHidden("#helpOverlay"),"Pomoc się nie zamyka");
      // Karta na sznurku jest tylko do oglądania: dotknięta powiększa się, a pociągnięta wraca.
      let view = await g.look();
      await g.tap(view.foils[0]);
      const big = await g.look();
      assert(big.foils[0].near && big.foils[0].w>view.foils[0].w*1.2 && !g.actions("dig").length,"Dotknięta karta nie powiększa się");
      await g.drag(big.foils[0],{x:view.grid.x+3*view.unit,y:view.grid.y+3*view.unit});
      assert(Math.abs((await g.look()).foils[0].y-big.foils[0].y)<2,"Karta ze sznurka dała się położyć");

      // Na stronie WWW to samo robi mysz.
      const board = BOARDS[3], [site] = board.sites, [w,h] = CARDS[site.kind];
      await g.go(board.id);
      view = await g.look();
      const [foil] = view.foils, to = {x:view.grid.x+(site.col+w/2)*view.unit,y:view.grid.y+(site.row+h/2)*view.unit}, skull = g.middle(view,site.skull);
      await page.mouse.move(foil.x,foil.y);
      await page.mouse.down();
      await page.mouse.move(to.x,to.y,{steps:4});
      await page.mouse.up();
      assert(await page.evaluate(() => JSON.stringify(run.cards[0].mid))===JSON.stringify([site.col+w/2,site.row+h/2]),"Mysz nie położyła folii");
      await page.mouse.click(skull.x,skull.y);
      await g.wait(1050);
      assert(events.levels.at(-1)?.success && events.levels.at(-1).level===board.id,"Mysz nie rozwiązała planszy: "+JSON.stringify(events.levels.at(-1)));
      const known = new Set(Object.values(lines).flatMap(set => Object.values(set))), strange = [...events.speaks,...events.speakSeqs.flat()].filter(s => !known.has(s.text));
      assert(!strange.length,"Lektor nie ma nagrań: "+JSON.stringify(strange));
      g.clean();
      await g.close();

      // Zanim doczytają się wszystkie ryciny, pomoc i lista już działają, a wybrana plansza potem się dorysowuje.
      let come;
      const slow = await open(ctx,{state:{done:[1,2,3],level:4},late:new Promise(done => { come = done; })});
      await slow.page.waitForFunction(() => ART.image("tri") && ART.image("cerato"),null,{polling:60});
      await slow.tap("#helpBtn");
      await slow.tap("#vPlayBtn");
      await slow.tap("#museumBtn");
      await slow.tap("#lvlLabel");
      await slow.tap("#levels button:nth-child(10)");
      assert(await slow.level()===10,"Przed doczytaniem rycin lista nie otwiera planszy: "+await slow.level());
      come();
      await slow.drawn();
      const late = await slow.look();
      assert(late.bones.join()===String(BOARDS[9].sites[0].start) && await slow.page.locator(".sheet canvas").count()===1,"Po doczytaniu rycin plansza została pusta: "+late.bones);
      slow.clean();
    } finally {
      await ctx.close();
    }
  }

  const all = process.env.BONES_ALL==="1", starts = PATH.flatMap((id,i) => i && BOARDS[id-1].chapter===BOARDS[PATH[i-1]-1].chapter ? [] : [i]);
  const chosen = all ? PATH : [...new Set([0,1,...CHAPTERS.flatMap((rows,i) => [0,rows.length>>1,rows.length-1].map(n => starts[i]+n))])].map(at => PATH[at]);
  const lanes = all ? 6 : 3, screens = [[411,840],[840,385],[360,740]];
  const parts = {model,pits,bulb,tempo,museum,menus};
  for (let i=0;i<lanes;i++) parts["route"+i] = () => route(chosen.filter((_,k) => all ? Math.floor(k*lanes/chosen.length)===i : k%lanes===i),screens[i%3],i%3===1 ? "en" : "pl");
  const only = process.env.BONES_PART, jobs = only ? only.split(",").map(name => parts[name]) : Object.values(parts);
  const results = await Promise.allSettled(jobs.map(job => job()));
  const failed = results.filter(r => r.status==="rejected").map(r => String(r.reason?.stack || r.reason).split("\n").slice(0,3).join(" "));
  assert(!failed.length,failed.join("\n"));
  return (only ? "tylko "+only : BOARDS.length+" plansz sprawdzonych modelem, "+chosen.length+" rozegranych dotykiem, ślepe strategie przegrywają")+(process.env.BONES_TABLE ? report : "");
}
