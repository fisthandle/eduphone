// „Kolorowa mapa” w „Podróżach po Świecie”: prawdziwe granice, jedna zasada, uczciwe podpowiedzi i stary zapis.
// Sąsiedztwa, rozwiązania i cele dotyku test liczy sam z danych, z których rysuje gra.
import fs from "node:fs";
import vm from "node:vm";

const FILE = new URL("../kids-library/games/geografia-mario/mapa-dane.js", import.meta.url);
const SIZES = {pion:[411,840], waski:[360,740], poziom:[840,385]};
const SPONGE = -1, WAKE = 20_000;
const SHAKE = +process.env.PALEC_RUCH || 0; // o tyle przesuwa się w trakcie stuknięcia drżący palec małego dziecka
const PLACES = ["PL","PL","PL","PL","PL","PL","PL","SA","EU","AF"];
// Średni kolor farby razem z wzorkiem: tyle widzi dziecko.
const LOOKS = [[230,115,90],[246,205,88],[88,170,120],[140,117,196]], PAPER = [255,253,243];
// Granice województw ze spisu, nie z rysunku.
const VOIVODESHIPS = {DS:"LB WP OP", KP:"PM WN MZ LD WP", LU:"PD MZ SK PK", LB:"ZP WP DS", LD:"KP MZ SK SL OP WP", MA:"SL SK PK",
  MZ:"WN PD LU SK LD KP", OP:"DS WP LD SL", PK:"LU SK MA", PD:"WN MZ LU", PM:"ZP WP KP WN", SL:"OP LD SK MA", SK:"MZ LU PK MA SL LD",
  WN:"PM KP MZ PD", WP:"ZP PM KP LD OP DS LB", ZP:"PM WP LB"};

const near = (a,b,limit) => a.every((v,i) => Math.abs(v-b[i]) <= limit);
const wait = ms => new Promise(done => setTimeout(done,ms));
const points = ([x,y,...steps]) => {
  const line = [[x,y]];
  for (let i=0;i<steps.length;i+=2) line.push([x+=steps[i],y+=steps[i+1]]);
  return line;
};

function readBoards() {
  const window = {};
  vm.runInNewContext(fs.readFileSync(FILE,"utf8"),{window});
  const {boards,...sheets} = window.MAPA;
  for (const sheet of Object.values(sheets)) {
    sheet.lines = sheet.arcs.map(points);
    const users = sheet.arcs.map(() => []);
    for (const [id,parts] of Object.entries(sheet.r)) for (const n of parts.flat(2)) users[n<0 ? ~n : n].push(id);
    sheet.shared = {};
    users.forEach((pair,n) => { if (pair.length===2) (sheet.shared[[...pair].sort()] ??= []).push(n); });
  }
  const list = boards.map(([paints,ids,given,caps,more={}],i) => {
    const lesson = Math.floor(i/12)+1, place = PLACES[lesson-1], sheet = sheets[place];
    const pre = Object.fromEntries(given.split(" ").filter(Boolean).map(t => [t.slice(0,-1),+t.at(-1)]));
    const regions = ids.split(" "), pairs = Object.keys(sheet.shared).map(k => k.split(",")).filter(p => p.every(id => regions.includes(id)));
    return {id:101+i, lesson, place, sheet, paints, regions, pre, caps, pairs, practice:!!more.easy, lid:!!more.lid, centers:{...sheet.c,...more.c}};
  });
  return {sheets,list};
}

// Wszystkie dokończenia mapy, kraina po krainie, razem z limitem porcji w słoikach. Inna droga niż w grze.
function completions(board,fill={},paints=board.paints) {
  const {regions,pairs,caps} = board, fixed = {...board.pre,...fill};
  let states = [[]];
  regions.forEach((id,i) => {
    const before = regions.slice(0,i).map((other,j) => pairs.some(p => p.includes(id) && p.includes(other)) ? j : -1).filter(j => j>=0);
    const options = id in fixed ? [fixed[id]] : [...Array(paints).keys()];
    states = states.flatMap(state => options.filter(paint => before.every(j => state[j]!==paint)
      && (!caps || state.filter(p => p===paint).length<caps[paint])).map(paint => [...state,paint]));
  });
  return states;
}
const answer = (board,fill) => {
  const [found] = completions(board,fill);
  return found && Object.fromEntries(board.regions.map((id,i) => [id,found[i]]));
};
const clashes = ({pairs},fill) => pairs.filter(([a,b]) => fill[a]!==undefined && fill[a]===fill[b]);

/* ---------- dane: granice, liczba rozwiązań, ślepe strategie ---------- */
function mapIsTrue({sheets,list},assert) {
  const borders = Object.entries(VOIVODESHIPS).flatMap(([a,all]) => all.split(" ").map(b => [a,b].sort().join()));
  assert([...new Set(borders)].sort().join(" ")===Object.keys(sheets.PL.shared).sort().join(" "),"Granice województw na mapie nie zgadzają się ze spisem");
  const poland = {regions:Object.keys(VOIVODESHIPS),pairs:Object.keys(sheets.PL.shared).map(k => k.split(",")),pre:{}};
  assert(completions({...poland,paints:3}).length===0,"Polskę da się pomalować trzema farbami");
  assert(completions({...poland,paints:4}).length===25776,"Liczba kolorowań Polski czterema farbami się zmieniła");
  // Polskie stanowisko: Krym należy do Ukrainy, Somaliland do Somalii.
  const spot = ([l0,p0],unit,lon,lat) => {
    const [l,p,p1] = [lon-l0,lat,p0].map(v => v*Math.PI/180), k = 6371.007/unit*Math.sqrt(2/(1+Math.sin(p1)*Math.sin(p)+Math.cos(p1)*Math.cos(p)*Math.cos(l)));
    return [k*Math.cos(p)*Math.sin(l),-k*(Math.cos(p1)*Math.sin(p)-Math.sin(p1)*Math.cos(p)*Math.cos(l))];
  };
  const inside = (sheet,id,[x,y]) => sheet.r[id].flat().reduce((odd,ring) => {
    const line = ring.flatMap(n => (n<0 ? sheet.lines[~n].slice().reverse() : sheet.lines[n]).slice(1));
    return line.reduce((flip,[x1,y1],i) => {
      const [x0,y0] = line.at(i-1);
      return (y0>y)!==(y1>y) && x<x0+(x1-x0)*(y-y0)/(y1-y0) ? !flip : flip;
    },odd);
  },false);
  const crimea = spot([19,54],.25,34.2,45.2), hargeisa = spot([18,4],1,44.06,9.56);
  assert(inside(sheets.EU,"ua",crimea) && !inside(sheets.EU,"ru",crimea),"Krym nie należy na mapie do Ukrainy");
  assert(inside(sheets.AF,"so",hargeisa),"Somaliland nie należy na mapie do Somalii");

  assert(list.length===120,"Trasa powinna mieć 120 map");
  let seed = 5;
  const random = n => {
    seed = seed+0x6d2b79f5|0;
    let t = Math.imul(seed^seed>>>15,seed|1);
    t ^= t+Math.imul(t^t>>>7,t|61);
    return ((t^t>>>14)>>>0)%n;
  };
  for (const board of list) {
    const {id,lesson,regions,pre,paints,caps,centers} = board, count = completions(board).length;
    assert([3,4,8,9,10].includes(lesson) || (lesson===7 && !board.lid) ? count===1 : count>0,`Mapa ${id} ma ${count} rozwiązań`);
    // Bez patrzenia na granice: stałe cykle farb w czterech porządkach, jedna farba i losowe malowanie.
    const blind = pick => {
      const fill = {...pre};
      const left = p => !caps || Object.values(fill).filter(v => v===p).length<caps[p];
      return {fill,left,done:() => !clashes(board,fill).length,paint(region) {
        let p = pick(region);
        while (!left(p)) p = (p+1)%paints;
        fill[region] = p;
      }};
    };
    const free = regions.filter(r => !(r in pre)), orders = [0,1].flatMap(axis => [1,-1].map(way => free.toSorted((a,b) => way*(centers[a][axis]-centers[b][axis]))));
    const lucky = [];
    for (const order of orders) for (let first=0;first<paints;first++) for (const step of [0,1,paints-1]) {
      let n = first;
      const game = blind(() => { const p = n%paints; n += step; return p; });
      order.forEach(game.paint);
      lucky.push(game.done());
    }
    let hits = 0;
    for (let i=0;i<300;i++) {
      const game = blind(() => random(paints));
      free.forEach(game.paint);
      hits += game.done();
    }
    if (!board.practice) assert(!lucky.includes(true) && hits<=24,`Mapa ${id} jest oceniana, a przechodzi ją malowanie bez patrzenia (losowo ${hits}/300)`);
  }
  const scored = list.filter(b => !b.practice);
  assert(scored.length>=80 && scored[0].id<=116,"Za mało ocenianych map");
}

/* ---------- to, co widzi i czego dotyka dziecko ---------- */
export async function colormapFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  async function open(size="pion",stateBox={raw:""}) {
    const [width,height] = SIZES[size];
    const ctx = await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
    const page = await ctx.newPage();
    page.setDefaultTimeout(30_000); // z zapasem na zajęty komputer
    // Wszystko, co mówi lektor, na jednej liście w kolejności mówienia.
    const said = [], hear = list => ({push:line => said.push(...list(line).map(s => s.text))});
    const {events} = await attachKidsEnv(page,{stateBox,events:{speaks:hear(line => [line]), speakSeqs:hear(lines => lines),
      actions:[], levels:[], saves:[], progress:[], pageErrors:[], consoleErrors:[], missingAssets:[]}});
    // Czas gry stoi, więc drżenie, lanie farby i liczenie sekund nie zależą od obciążenia komputera.
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/geografia-mario/index.html",{waitUntil:"load"});
    await startGame(page);
    await page.clock.runFor(100); // pierwsza klatka mapy
    const touch = await ctx.newCDPSession(page);
    const send = (type,...at) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:at.map(([x,y]) => ({x,y}))});
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const box = selector => page.evaluate(sel => {
      const el = document.querySelector(sel), r = el?.getBoundingClientRect();
      // Rozmiar z układu strony: wciśnięty przycisk jest przez chwilę odrobinę mniejszy.
      return r && r.width && !el.disabled ? {x:r.x,y:r.y,w:r.width,h:r.height,size:Math.min(el.offsetWidth,el.offsetHeight)} : null;
    },selector);
    async function finger(...path) {
      const [[x,y]] = path;
      if (SHAKE && path.length===1) path.push([x+(x>200 ? -SHAKE : SHAKE),y+(y>300 ? -SHAKE : SHAKE)]);
      await send("touchStart",path[0]);
      await wait(80);
      for (const at of path.slice(1)) await send("touchMove",at);
      await send("touchEnd");
      await page.clock.runFor(60);
    }
    async function tap(selector) {
      const b = await box(selector);
      assert(b,"Nie widać "+selector);
      assert(b.size>=44,`${selector} ma tylko ${b.size} px`);
      await finger([b.x+b.w/2,b.y+b.h/2]);
    }
    const saved = () => JSON.parse(stateBox.raw || "{}");
    // Ten sam kadr co w grze, policzony z danych: prostokąt krain z marginesem 9 px na środku sceny.
    async function view(board) {
      const stage = await box("#mapCanvas"), boxes = board.regions.map(id => board.sheet.b[id]).filter(Boolean);
      const [x0,y0,x1,y1] = [0,1,2,3].map(i => Math[i<2 ? "min" : "max"](...boxes.map(b => b[i])));
      const k = Math.min((stage.w-18)/(x1-x0),(stage.h-18)/(y1-y0));
      const flags = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("#flags [data-region]")].map(el => {
        const r = el.getBoundingClientRect();
        return [el.dataset.region,{x:r.x,y:r.y,w:r.width,h:r.height}];
      })));
      const at = ([x,y]) => [stage.x+stage.w/2+k*(x-(x0+x1)/2),stage.y+stage.h/2+k*(y-(y0+y1)/2)];
      const target = id => flags[id] ? [flags[id].x+flags[id].w/2,flags[id].y+flags[id].h/2] : at(board.centers[id]);
      return {k,stage,flags,at,target};
    }
    // Średni kolor kółka na płótnie i surowe piksele kwadratu.
    const pixels = (stage,[x,y],r) => page.evaluate(([x,y,r]) => {
      const c = document.querySelector("#mapCanvas"), s = c.width/c.clientWidth;
      return [...c.getContext("2d").getImageData(Math.round((x-r)*s),Math.round((y-r)*s),Math.round(2*r*s),Math.round(2*r*s)).data];
    },[x-stage.x,y-stage.y,r]);
    async function color(stage,at,r=9) {
      const data = await pixels(stage,at,r);
      return [0,1,2].map(i => data.filter((_,n) => n%4===i).reduce((a,b) => a+b,0)/(data.length/4));
    }
    // Farba rozlewa się 0,4 s. Wystarczą trzy klatki zamiast wszystkich.
    async function dry() {
      await page.clock.runFor(20);
      await page.clock.fastForward(400);
      await page.clock.runFor(20);
    }
    async function paint(board,id,p,where) {
      if (!(await page.evaluate(p => document.querySelector(`#shelf [data-paint="${p}"]`)?.classList.contains("chosen"),p))) await tap(`#shelf [data-paint="${p}"]`);
      await finger((where || await view(board)).target(id));
      await dry();
    }
    async function solve(board) {
      const mine = saved().round?.fill || {}, goal = answer(board,mine), where = await view(board);
      assert(goal,`Mapy ${board.id} nie da się dokończyć od tego miejsca`);
      for (const id of board.regions) if (!(id in board.pre) && !(id in mine)) await paint(board,id,goal[id],where);
      assert(await box("#goBtn"),`Mapa ${board.id}: poprawne kolory nie kończą planszy`);
      return goal;
    }
    return {ctx,page,events,actions,box,finger,dry,tap,send,saved,view,pixels,color,paint,solve,said};
  }

  // Najpierw to, co widać: słoiki, mapa i pierwsze pociągnięcie farbą.
  const childBox = {raw:""}, child = await open("pion",childBox);
  const {page,events,actions,box,tap,saved} = child;
  assert(await box("#mapCanvas") && await box("#shelf [data-paint]"),"Gra nie otwiera mapy do malowania ze słoikami farb");
  const world = readBoards(), {list} = world, on = id => list[id-101];
  mapIsTrue(world,assert);
  const start = saved(), first = on(101), where = await child.view(first), {stage} = where;
  assert(actions("level_start").at(-1).level===101 && start.curLevel===101,"Nowe dziecko nie zaczyna od pierwszej mapy");
  assert(child.said.filter(t => t.startsWith("Pomaluj mapę")).length===1,"Cel powinien paść raz: "+child.said);

  // Dwie sąsiadki tą samą farbą: wspólna granica drży, inne stoją, nikt nie karci.
  const [[a,b]] = first.pairs, quiet = first.regions.filter(id => id!==a && id!==b);
  const border = ([a,b],board=first,view=where) => {
    const line = board.sheet.shared[[a,b].sort()].flatMap(n => board.sheet.lines[n]).map(view.at);
    return line[line.length>>1];
  };
  const moves = async pair => {
    const shots = [];
    for (let i=0;i<3;i++) { shots.push((await child.pixels(stage,border(pair),12)).join()); await page.clock.runFor(110); }
    return new Set(shots).size>1;
  };
  const blank = await child.color(stage,where.target(a));
  assert(near(blank,PAPER,16),"Niepomalowana kraina nie jest czystą kartką: "+blank);
  await child.finger(where.target(a));
  await child.dry();
  assert(near(await child.color(stage,where.target(a)),LOOKS[0],34),"Dotknięcie krainy nie pomalowało jej wybraną farbą: "+await child.color(stage,where.target(a)));
  assert(!await moves([a,b]),"Granica drży, choć sąsiadka jest jeszcze czysta");
  const words = child.said.length;
  await child.finger(where.target(b));
  await child.dry();
  assert(await moves([a,b]),"Wspólna granica dwóch krain w tym samym kolorze nie drży");
  assert(child.said.length===words+1 && !await box("#goBtn"),"Po zlaniu słychać coś więcej niż nazwę krainy: "+child.said.slice(words));
  await child.paint(first,b,1,where);
  assert(!await moves([a,b]) && near(await child.color(stage,where.target(b)),LOOKS[1],34),"Po zmianie koloru granica nadal drży");
  assert(child.said.length===words+1,"Nazwa krainy powtarza się przy drugim dotknięciu");

  // Pełne, ale zlane malowanie jest nieudaną próbą i zostawia ślad. Poprawić można bez limitu.
  const goal = answer(first,{[a]:0,[b]:1});
  await child.paint(first,b,0,where);
  for (const id of quiet) await child.paint(first,id,goal[id],where);
  assert(events.levels.length===1 && !events.levels[0].success && events.levels[0].level===101,"Zlana mapa powinna zapisać jedną nieudaną próbę");
  assert(await moves([a,b]) && !await box("#goBtn"),"Po nieudanej próbie nie widać, gdzie mapa się zlewa");
  await child.paint(first,b,goal[b],where);
  const won = events.levels.at(-1);
  assert(await box("#goBtn") && won.success && won.level===101 && won.mistakes===2,"Poprawienie zlanej granicy nie kończy mapy: "+JSON.stringify(won));
  assert(first.practice && actions("level_start")[0].practice===true && saved().solved.includes(101),"Pierwsza mapa powinna być zaliczoną rozgrzewką");
  await tap("#goBtn");
  assert(actions("level_start").at(-1).level===102 && await box("#shelf [data-paint]"),"Strzałka nie prowadzi do następnej mapy");

  // Kropla przeciągnięta ze słoika. Upuszczona na morzu niczego nie maluje, przerwana wraca.
  const second = on(102), there = await child.view(second), [c,d] = second.regions, jar = await box('#shelf [data-paint="2"]');
  const grip = [jar.x+jar.w/2,jar.y+jar.h/2], half = at => [(grip[0]+at[0])/2,(grip[1]+at[1])/2];
  await child.finger(grip,half(there.target(c)),there.target(c));
  await child.dry();
  assert(saved().round.fill[c]===2,"Kropla upuszczona na krainie jej nie pomalowała");
  const sea = [there.stage.x+8,there.stage.y+8];
  await child.finger(grip,half(sea),sea);
  await child.send("touchStart",grip);
  await child.send("touchMove",half(there.target(d)));
  await child.send("touchMove",there.target(d));
  assert(await box("#drop"),"Kropli farby nie widać pod palcem");
  await child.send("touchCancel");
  await child.dry();
  assert(Object.keys(saved().round.fill).join()===c && !await box("#drop"),"Farba upuszczona na morzu albo przerwany gest coś pomalowały");
  // Wyjście i powrót w połowie mapy oraz obrót telefonu niczego nie gubią.
  await page.setViewportSize({width:840,height:385});
  // Nowy rozmiar mapy przeglądarka zgłasza sama, poza zatrzymanym zegarem gry.
  await page.waitForFunction(() => {
    const c = document.querySelector("#mapCanvas");
    return c.clientWidth>600 && Math.abs(c.width/c.clientWidth-c.height/c.clientHeight)<.02;
  });
  await page.clock.runFor(50);
  const turned = await child.view(second);
  assert(near(await child.color(turned.stage,turned.target(c)),LOOKS[2],34),"Po obrocie telefonu kraina straciła kolor");
  assert(child.said.filter(t => t.startsWith("Pomaluj mapę")).length===2,"Cel powinien paść na dwóch pierwszych mapach: "+child.said);
  assert(!events.pageErrors.length,events.pageErrors.join(" "));
  await child.ctx.close();
  const back = await open("pion",childBox);
  assert(back.actions("level_start").at(-1).level===102 && back.saved().round.fill[c]===2,"Powrót do gry zgubił rozpoczętą mapę");
  await back.solve(second);
  assert(back.saved().solved.join()==="101,102","Druga mapa nie jest zaliczona: "+back.saved().solved);
  await back.ctx.close();

  // Podpowiedź liczy się z bieżącego stanu, niczego nie maluje i kończy się po dwóch, także po resecie i powrocie.
  async function hints() {
    const board = on(137), stateBox = {raw:JSON.stringify({solved:[],skipped:[],courseSig:start.courseSig,curLevel:137})};
    const game = await open("pion",stateBox), goal = answer(board), free = board.regions.filter(id => !(id in board.pre));
    await game.tap("#hintBtn");
    assert(!game.actions("hint").length && game.actions("hint_early").length===1,"Podpowiedź działa przed własną próbą");
    const fill = {};
    // Dwie dobrze pomalowane krainy: podpowiedź wskazuje taką, do której pasuje już tylko jedna farba.
    for (const id of free.slice(0,2)) await game.paint(board,id,fill[id] = goal[id]);
    const before = JSON.stringify(game.saved().round);
    await game.tap("#hintBtn");
    const one = game.actions("hint").at(-1);
    assert(one.kind==="tipOne" && one.regions.length===1,"Zła podpowiedź do dobrej mapy: "+JSON.stringify(one));
    const [shown] = one.regions, open3 = [0,1,2].filter(p => !clashes(board,{...board.pre,...fill,[shown]:p}).length);
    assert(!(shown in fill) && !(shown in board.pre) && open3.length===1,`Do krainy ${shown} pasuje więcej farb: ${open3}`);
    assert(JSON.stringify(game.saved().round)===before,"Podpowiedź pomalowała krainę za dziecko");
    // Zła farba, której jeszcze nic nie zdradza: podpowiedź wskazuje krainy, przez które nie da się dokończyć.
    let wrong;
    for (const id of free.slice(2)) for (const p of [0,1,2]) if (p!==goal[id] && !clashes(board,{...board.pre,...fill,[id]:p}).length) wrong ??= [id,p];
    assert(wrong,"Test potrzebuje mapy z ukrytą pomyłką");
    await game.paint(board,wrong[0],fill[wrong[0]] = wrong[1]);
    await game.tap("#hintBtn");
    const two = game.actions("hint").at(-1), blame = Object.fromEntries(two.regions.map(id => [id,{...board.pre,...fill}[id]]));
    assert(two.kind==="tipWrong" && two.regions.length>1 && two.regions.some(id => id in fill),"Podpowiedź nie pokazała sprzeczności: "+JSON.stringify(two));
    assert(!completions({...board,pre:{}},blame).length,"Wskazane krainy wcale nie przeszkadzają: "+two.regions);
    await game.tap("#resetBtn");
    assert(!game.events.levels.length,"Reset w połowie mapy zapisał nieudaną próbę");
    await game.ctx.close();
    const again = await open("pion",stateBox);
    await again.page.clock.runFor(WAKE);
    await again.tap("#hintBtn");
    assert(!again.actions("hint").length && again.actions("hint_blocked").length===1 && again.saved().hintsByLevel[137]===2,"Reset albo powrót oddał podpowiedzi");
    await again.solve(board);
    assert(again.events.levels.at(-1).hints===2,"Wygrana nie pamięta podpowiedzi");
    await again.ctx.close();
  }

  // Mało farby: pusty słoik nie maluje, gąbka oddaje porcję, a nadpisanie zwraca starą farbę.
  async function portions() {
    const board = list.slice(48,60).find(b => !b.practice), stateBox = {raw:JSON.stringify({solved:[],skipped:[],courseSig:start.courseSig,curLevel:board.id})};
    const game = await open("pion",stateBox), scarce = board.caps.indexOf(Math.min(...board.caps)), last = board.regions.at(-1);
    const gone = () => game.page.evaluate(p => document.querySelector(`#shelf [data-paint="${p}"]`).style.getPropertyValue("--level")==="0",scarce);
    const left = board.regions.filter(id => id!==last).slice(0,board.caps[scarce]);
    for (const id of left) await game.paint(board,id,scarce);
    assert(await gone(),"Słoik po ostatniej porcji nie jest pusty");
    await game.paint(board,last,scarce);
    assert(!(last in game.saved().round.fill) && game.actions("empty_jar").length===1,"Pusty słoik nadal maluje");
    await game.paint(board,left[0],SPONGE);
    assert(!(left[0] in game.saved().round.fill) && !await gone(),"Gąbka nie oddała porcji farby");
    // Reset czyści mapę, ale nie pomyłkę: dwie sąsiadki w tym samym kolorze.
    const plenty = board.caps.indexOf(Math.max(...board.caps));
    for (const id of board.pairs[0]) await game.paint(board,id,plenty);
    await game.tap("#resetBtn");
    assert(!Object.keys(game.saved().round.fill).length,"Reset nie wyczyścił mapy");
    await game.solve(board);
    assert(game.events.levels.at(-1).mistakes>0,"Reset zatarł wcześniejsze pomyłki");
    await game.tap("#goBtn");
    assert(game.said.at(-1)==="W słoikach jest mało farby.","Nowej zasady nie słychać: "+game.said.slice(-2));
    await game.ctx.close();
  }

  // Cała Polska: czwarty słoik otwiera się dopiero wtedy, gdy trzy farby naprawdę nie wystarczą.
  async function wholePoland() {
    const board = on(173), stateBox = {raw:JSON.stringify({solved:[],skipped:[],courseSig:start.courseSig,curLevel:173})};
    const game = await open("waski",stateBox), shut = () => game.page.evaluate(() => document.querySelector('#shelf [data-paint="3"]').classList.contains("shut"));
    assert(board.lid && board.regions.length===16 && await shut(),"Pierwsza mapa całej Polski nie zaczyna się od trzech farb");
    await game.tap('#shelf [data-paint="3"]');
    const fill = {...board.pre}, fits = id => [0,1,2].filter(p => !clashes(board,{...fill,[id]:p}).length), where = await game.view(board);
    for (;;) {
      const empty = board.regions.filter(id => !(id in fill)).sort((a,b) => fits(a).length-fits(b).length);
      if (!fits(empty[0]).length) break;
      assert(await shut(),"Czwarta farba otworzyła się, choć trzy jeszcze pasują");
      await game.paint(board,empty[0],fill[empty[0]] = fits(empty[0])[0],where);
      if (Object.keys(fill).length!==4) continue;
      // Zamknięty słoik to nie pomyłka: podpowiedź wskazuje krainę do pomalowania.
      await game.tap("#hintBtn");
      const tip = game.actions("hint").at(-1);
      assert(tip.kind!=="tipWrong" && tip.regions.length===1 && !(tip.regions[0] in fill),"Podpowiedź bierze zamkniętą farbę za pomyłkę: "+JSON.stringify(tip));
    }
    await game.page.clock.runFor(1000);
    assert(!await shut() && game.said.includes("Trzy farby nie wystarczą. Masz czwartą!"),"Czwarty słoik się nie otworzył");
    if (!completions(board,Object.fromEntries(Object.entries(fill).filter(([id]) => !(id in board.pre)))).length) await game.tap("#resetBtn");
    await game.solve(board);
    await game.ctx.close();
  }

  // Każda kraina, którą trzeba pomalować, ma cel 44 px: sama jest dość duża albo ma chorągiewkę, która niczego nie zasłania.
  async function targets(size) {
    const boards = [140,173,187,205,208,220].map(on), stateBox = {raw:JSON.stringify({solved:[],skipped:[],courseSig:start.courseSig,curLevel:140})};
    const game = await open(size,stateBox);
    for (const board of boards) {
      await game.page.evaluate(id => { state.curLevel = id; delete state.round; Painting.enter(); },board.id);
      const {k,stage,flags,at} = await game.view(board), free = board.regions.filter(id => !(id in board.pre)), tag = `${size}, mapa ${board.id}, `;
      const apart = (f,[x,y]) => Math.hypot(Math.max(f.x-x,0,x-f.x-f.w),Math.max(f.y-y,0,y-f.y-f.h));
      for (const id of free) {
        const f = flags[id], r = board.centers[id][2]*k;
        assert(f ? f.w>=44 && f.h>=44 : r>=18,tag+`${id} ma cel tylko ${Math.round(2*r)} px i brak chorągiewki`);
        if (f) assert(f.x>=stage.x && f.y>=stage.y && f.x+f.w<=stage.x+stage.w && f.y+f.h<=stage.y+stage.h,tag+"chorągiewka wystaje poza mapę: "+id);
        for (const [other,g] of Object.entries(flags)) if (f && other!==id) assert(f.x>=g.x+g.w || g.x>=f.x+f.w || f.y>=g.y+g.h || g.y>=f.y+f.h,tag+`chorągiewki ${id} i ${other} nachodzą na siebie`);
        if (!f) for (const g of Object.values(flags)) assert(apart(g,at(board.centers[id]))>=20,tag+"chorągiewka zasłania krainę "+id);
        // Palec zsuwa się ze środka celu do jego brzegu, w każdym rozmiarze w inną stronę, i maluje właśnie tę krainę.
        const [x,y] = f ? [f.x+f.w/2,f.y+f.h/2] : at(board.centers[id]), [sx,sy] = {pion:[-1,-1],waski:[1,1],poziom:[1,-1]}[size], edge = f ? 21 : 15;
        await game.finger([x,y],[x+sx*edge,y+sy*edge]);
        const hit = game.actions("paint").at(-1);
        assert(hit?.level===board.id && hit.region===id,tag+`dotknięcie celu ${id} trafiło w ${hit?.region}`);
        // Podpis z nazwą mieści się na mapie, także przy samym jej brzegu.
        const name = await game.box("#name");
        assert(name.x>=stage.x && name.x+name.w<=stage.x+stage.w && name.y>=stage.y,tag+"nazwa wychodzi za mapę: "+id);
      }
      // Wszystko jedną farbą: gra widzi dokładnie te zlane granice, które są na mapie.
      const same = clashes(board,{...board.pre,...Object.fromEntries(free.map(id => [id,0]))}), seen = game.actions("paint").at(-1).clashes;
      assert(seen===same.length,tag+`gra widzi ${seen} zlanych granic zamiast ${same.length}`);
      // Drży wiele granic naraz: podpowiedź wskazuje jedną drżącą krainę, którą dziecko może zmienić.
      await game.tap("#hintBtn");
      const {kind,regions} = game.actions("hint").at(-1);
      assert(kind==="tipWrong" && regions.length===1 && free.includes(regions[0]) && same.flat().includes(regions[0]),tag+"przy wielu zlanych granicach podpowiedź wskazuje: "+regions);
    }
    assert(!game.events.pageErrors.length,game.events.pageErrors.join(" "));
    await game.ctx.close();
  }

  // Zapis sprzed malowania: dawne quizy i wyprawy. Nic nie ginie, a zużyte podpowiedzi zostają zużyte.
  async function oldSave() {
    const old = {hintsByLevel:{1:2,3:1,7:2},hintsAtWin:{7:1},mode:"quiz",scope:"europe",route:3}, stateBox = {raw:JSON.stringify(old)};
    const game = await open("pion",stateBox);
    assert(game.actions("level_start").at(-1).level===101,"Stary zapis nie otwiera pierwszej mapy");
    await game.solve(on(101));
    const now = game.saved();
    for (const key of Object.keys(old)) assert(JSON.stringify(now[key])===JSON.stringify(old[key]),`Stary zapis stracił ${key}: ${JSON.stringify(now[key])}`);
    await game.tap('[data-mode="trip"]');
    const trip = game.actions("level_start").at(-1);
    assert(trip.level===7 && trip.mode==="trip" && await game.page.locator("#hintBtn").textContent()==="💡0","Wyprawa ze starego zapisu nie pamięta podpowiedzi: "+JSON.stringify(trip));
    await game.tap('[data-mode="explore"]');
    assert(game.actions("level_start").at(-1).scope==="europe" && await game.box("#worldSvg") && !await game.box("#mapCanvas"),"Atlas nie otwiera ostatnio oglądanej mapy");
    assert(!await game.box('[data-mode="quiz"]'),"Dawny quiz nadal jest w grze");

    // Powrót do malowania i album plansz: obrazek zamiast napisu, dwanaście map na stronie.
    await game.tap('[data-mode="paint"]');
    assert(await game.box("#mapCanvas") && game.actions("level_start").at(-1).level===102,"Z atlasu nie da się wrócić do malowania");
    await game.tap('[data-mode="paint"]');
    const page9 = async () => { for (let i=0;i<8;i++) await game.tap("#nextPage"); };
    assert(await game.page.locator("#levels button canvas").count()===12 && await game.page.locator("#levels .won").count()===1,"Album nie pokazuje dwunastu map i jednej pomalowanej");
    await page9();
    await game.tap("#levels button:nth-child(1)");
    assert(game.actions("level_start").at(-1).level===197,"Album nie otwiera wybranej mapy");
    const board = on(197), first = board.regions.find(id => !(id in board.pre)), heard = game.said.length;
    await game.paint(board,first,answer(board)[first]);
    assert(game.said.length-heard===2,"Nazwa państwa nie pada po polsku i angielsku: "+game.said.slice(heard));
    // Kraina pomalowana z góry zostaje, a dotknięcie i tak ma odpowiedź.
    const dry = Object.keys(board.pre).find(id => board.centers[id][2]*0.2>=1), at = (await game.view(board)).at(board.centers[dry]);
    await game.finger(at);
    assert(game.actions("dry").at(-1)?.region===dry && !(dry in game.saved().round.fill),"Wyschnięta farba dała się zmienić albo milczy");
    assert(!game.events.pageErrors.length,game.events.pageErrors.join(" "));
    await game.ctx.close();
  }

  // Trasa: braki od najniższego, przeskok po dwóch szybkich wygranych i po jednej mapie z każdej lekcji.
  async function route(ids) {
    for (const id of ids) {
      const stateBox = {raw:JSON.stringify({solved:[],skipped:[],courseSig:start.courseSig,curLevel:id})}, game = await open("pion",stateBox), board = on(id);
      const begin = game.actions("level_start").at(-1);
      assert(begin.level===id && begin.scored===!board.practice && begin.practice===board.practice,"Zły start mapy: "+JSON.stringify(begin));
      await game.solve(board);
      const {level,success,mistakes,hints} = game.events.levels.at(-1);
      assert(level===id && success && !mistakes && !hints,"Czysta wygrana zapisana źle: "+JSON.stringify(game.events.levels.at(-1)));
      await game.ctx.close();
    }
  }
  async function gaps() {
    const solved = list.map(b => b.id).filter(id => id!==103 && id!==107), stateBox = {raw:JSON.stringify({solved,curLevel:220})};
    const game = await open("pion",stateBox);
    assert(game.actions("level_start").at(-1).level===103,"Po dołożeniu map gra nie zaczyna od najniższego braku");
    await game.solve(on(103));
    await goNext(game.page,"#goBtn");
    assert(game.actions("level_start").at(-1).level===107,"„Dalej” nie omija zaliczonych map");
    await game.ctx.close();
    const quick = await open("pion",{raw:JSON.stringify({solved:[],skipped:[],courseSig:start.courseSig,curLevel:104})});
    for (const id of [104,105]) { await quick.solve(on(id)); if (id===104) await quick.tap("#goBtn"); }
    assert(quick.saved().skipped.join()==="106" && quick.saved().curLevel===107,"Dwie szybkie wygrane nie przeskakują jednej mapy: "+quick.saved().skipped);
    await quick.ctx.close();
  }
  // Cztery strony naraz: więcej dusi przeglądarkę na zajętym komputerze.
  const lanes = [[hints,portions,() => targets("pion")],[wholePoland,gaps,() => targets("waski")],
    [oldSave,() => route([113,125,144,157]),() => targets("poziom")],[() => route([171,184,185,197,219])]];
  await Promise.all(lanes.map(async parts => { for (const part of parts) await part(); }));
  return "120 map z prawdziwymi granicami, drżenie, kropla, podpowiedzi, porcje, czwarta farba, chorągiewki w trzech rozmiarach i stary zapis";
}
