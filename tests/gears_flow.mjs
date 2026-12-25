// „Koła zębate”: trasa liczona bez silnika gry i układana prawdziwym dotykiem, łagodna krzywa,
// boty na ślepo, przenoszenie kół, usterki, pasek, lektor, lista rozdziałów i stary zapis.
import {gentleCurve} from "./curve.mjs";

const TEETH = {S:6, M:12, L:18}, SIZES = "SML";
// Numery 17–56 to układanki na trzy koła i więcej, a od 57 łatwe plansze na początek rozdziałów.
const NEW = id => id>16, OPENING = id => id>56;
const code = (gears,belt) => gears.map(size => size || "-").join("")+(belt>0 ? "@"+belt : "");

// ---------- Niezależna mechanika ----------
// Promień koła to cztery jednostki na ząb, więc styk widać po samej odległości osi.
const radius = size => 4*TEETH[size];
const apart = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
function speeds({pegs,belts=[]},gears,belt) {
  const links = pegs.map(() => []), join = (a,b,ratio) => { links[a].push([b,ratio]); links[b].push([a,1/ratio]); };
  for (let a=1;a<pegs.length;a++) for (let b=0;b<a;b++) {
    // Zazębienie odwraca obrót, a prędkości mają się do siebie odwrotnie niż liczby zębów.
    if (gears[a] && gears[b] && Math.abs(apart(pegs[a],pegs[b])-radius(gears[a])-radius(gears[b]))<.01) join(a,b,-TEETH[gears[a]]/TEETH[gears[b]]);
  }
  for (const [a,b] of belt>0 ? [[0,belt]] : belts) join(a,b,1);
  const speed = pegs.map((_,i) => i ? 0 : 1), driven = new Set([0]);
  for (const a of driven) for (const [b,ratio] of links[a]) {
    const wanted = speed[a]*ratio;
    if (driven.has(b) && Math.abs(speed[b]-wanted)>1e-6) return null; // dwie drogi kłócą się na jednej osi
    speed[b] = wanted;
    driven.add(b);
  }
  return speed;
}
function works(board,gears,belt) {
  const speed = speeds(board,gears,belt);
  return !!speed && board.pegs.every((p,i) => {
    if (p.role!=="target") return true;
    const fast = Math.abs(speed[i]), near = .001;
    return fast>0 && (!p.wantDir || speed[i]*p.wantDir>0) && (!p.exact || Math.abs(fast-p.exact)<near)
      && fast>=(p.minSpeed || 0)-near && 1/fast>=(p.minTorque || 0)-near
      // Lina ma 78 jednostek drogi, a bęben o promieniu 12,5 kręci się tyle razy na sekundę, ile wynosi prędkość.
      && (!board.deadline || 78<=board.deadline*fast*2*Math.PI*12.5);
  });
}
function fits({pegs,obstacle:rock},gears,i,size) {
  return (!rock || apart(pegs[i],rock)>=radius(size)+rock.r+4.6)
    && pegs.every((q,j) => j===i || !gears[j] || apart(pegs[i],q)>radius(size)+radius(gears[j])-.01);
}
function solve(board) {
  const {pegs,stock} = board, gears = pegs.map(p => p.fixed ? p.init : null), left = stock ? {...stock} : {S:9,M:9,L:9};
  const belts = board.looseBelt ? pegs.map((_,i) => i || -1) : [-1], legal = new Set(), wins = [];
  const weigh = tried => [...tried].filter((size,i) => TEETH[size] && !pegs[i]?.fixed).length;
  (function fill(i) {
    if (i===pegs.length) {
      legal.add(code(gears));
      for (const belt of belts) if (works(board,gears,belt)) wins.push(code(gears,belt));
      return;
    }
    fill(i+1);
    if (!pegs[i].fixed) for (const size of SIZES) if (left[size] && fits(board,gears,i,size)) {
      gears[i] = size; left[size]--;
      fill(i+1);
      gears[i] = null; left[size]++;
    }
  })(0);
  const need = Math.min(...wins.map(weigh));
  return {board,belts,legal,wins:new Set(wins),need,best:wins.filter(win => weigh(win)===need)};
}
// Ciąg kół od silnika do maszyn: to, co naprawdę się układa. Obrócona lub odbita kopia ma ten sam.
function chain(board,win) {
  const [gears,belt] = win.split("@"), from = new Map([[0,"-"===gears[0] ? "" : gears[0]]]);
  for (const [a,way] of from) board.pegs.forEach((p,b) => {
    if (from.has(b)) return;
    const belted = (belt ? [[0,+belt]] : board.belts || []).some(pair => pair.includes(a) && pair.includes(b));
    const meshed = TEETH[gears[a]] && TEETH[gears[b]] && Math.abs(apart(board.pegs[a],p)-radius(gears[a])-radius(gears[b]))<.01;
    if (belted || meshed) from.set(b,way+(belted ? "~" : "-")+gears[b]);
  });
  return board.pegs.map((p,i) => p.role==="target" ? from.get(i) : "").filter(Boolean).sort().join(" ");
}

// ---------- Granie na ślepo ----------
const freeAxles = board => board.pegs.map((_,i) => i).filter(i => !board.pegs[i].fixed);
// Losowe narzędzie na losową oś, 40 razy. Drugie takie samo koło zdejmuje pierwsze, jak w grze.
function luck({board,legal,wins},random,games) {
  const axles = freeAxles(board), tools = board.looseBelt ? "SMLB" : SIZES;
  let lucky = 0;
  for (let game=0;game<games;game++) {
    let gears = board.pegs.map(p => p.init || null), belt = -1;
    for (let move=0;move<40;move++) {
      const tool = tools[random(tools.length)], i = axles[random(axles.length)];
      if (tool==="B") belt = !i || belt===i ? -1 : i;
      else {
        const next = gears.with(i,gears[i]===tool ? null : tool);
        if (legal.has(code(next))) gears = next;
      }
      if (wins.has(code(gears,belt))) { lucky++; break; }
    }
  }
  return lucky/games;
}
// Oś po osi pierwsze ulubione koło, które się mieści: sześć kolejności (LMS to „wszystko na maksa”) i trzy na zmianę.
function inOrder({board,belts,legal,wins}) {
  const orders = ["SML","SLM","MSL","MLS","LSM","LMS"];
  for (const axles of [freeAxles(board),freeAxles(board).reverse()]) for (let way=0;way<9;way++) {
    let gears = board.pegs.map(p => p.fixed ? p.init : null);
    for (const [k,i] of axles.entries()) {
      const size = [...orders[way] || "SMLSM".slice((way+k)%3,(way+k)%3+3)].find(size => legal.has(code(gears.with(i,size))));
      if (size) gears = gears.with(i,size);
      if (belts.some(belt => wins.has(code(gears,belt)))) return true;
    }
  }
  return false;
}

// Czego trzeba na planszy, wyczytane z jej danych. Głaz i wolna oś tylko przeszkadzają, więc nie są nową zasadą.
function skills({pegs,belts,looseBelt,deadline}) {
  const machines = pegs.filter(p => p.role==="target"), some = key => machines.some(p => p[key]);
  return ["ząbki", !pegs[0].fixed && "koło silnika", some("wantDir") && "kierunek", some("minSpeed") && "szybkość", some("minTorque") && "siła",
    pegs.some(p => p.init && !p.fixed) && "usterka", machines.length>1 && "dwie maszyny", machines.some(p => p.wantDir && (p.minSpeed || p.minTorque)) && "dwa znaki",
    looseBelt && "pasek do założenia", belts && "dwa piętra", deadline && "odpływ", some("exact") && "równe tempo"];
}

function boardsAreSound(solved,chapters,assert) {
  const route = chapters.flat(), byId = id => solved.find(s => s.board.id===id);
  assert(solved.length===77 && new Set(route).size===77 && solved.every(s => s.wins.size),"Plansza bez rozwiązania: "+solved.filter(s => !s.wins.size).map(s => s.board.id));
  gentleCurve(assert,"Koła zębate",chapters,{uses:id => skills(byId(id).board),effort:id => byId(id).need});
  const fresh = solved.filter(s => NEW(s.board.id)), count = n => fresh.filter(s => !OPENING(s.board.id) && s.need===n).length;
  assert(count(3)===12 && count(4)===18 && count(5)===10,"Układanki na 3, 4 i 5 kół: "+[count(3),count(4),count(5)]);
  let seed = 5;
  const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
  const tasks = new Map();
  for (const s of fresh) {
    const {board,need,best,wins} = s, {id,pegs} = board, spare = freeAxles(board).length-need, puzzle = !OPENING(id);
    assert(spare<=2 && spare>=puzzle,"Plansza "+id+" ma zbędnych osi "+spare);
    assert(best.length<=3-puzzle,"Plansza "+id+" ma za dużo najkrótszych rozwiązań: "+best);
    assert(!wins.has(code(pegs.map(p => p.init))),"Plansza "+id+" zaczyna się ułożona");
    assert(!puzzle || !inOrder(s),"Plansza "+id+" ulega układaniu po kolei");
    // Podpis planszy: czego chcą maszyny, czy goni odpływ i jaki ciąg kół to daje.
    const task = (board.deadline ? "na czas " : "")+pegs.filter(p => p.role==="target").map(p => [p.widget,p.wantDir,p.minSpeed,p.minTorque,p.exact]).join(" ")+" "+best.map(win => chain(board,win)).sort();
    assert(!tasks.has(task),"Plansze "+tasks.get(task)+" i "+id+" to to samo zadanie: "+task);
    tasks.set(task,id);
  }
  // Ocenianą planszę bot na ślepo przegrywa, a tę, którą wygrywa, gra podaje bez oceny. Tych drugich jest mniej niż połowa trasy.
  for (const s of solved) {
    const {id,practice} = s.board, lucky = luck(s,random,800);
    assert(practice ? lucky>.25 : lucky<=(NEW(id) && !OPENING(id) ? .12 : .25),"Losowe układanie wygrywa planszę "+id+(practice ? " bez oceny" : "")+" w "+lucky*100+"%");
  }
  assert(solved.filter(s => s.board.practice).length*2<route.length,"Za dużo plansz bez oceny");
  // Sąsiednie plansze nie mogą mieć tego samego ciągu kół, bo wystarczyłoby powtórzyć poprzednią.
  const order = route.map(byId);
  order.slice(1).forEach((s,k) => assert(!NEW(s.board.id) || !s.best.some(win => order[k].best.some(old => chain(s.board,win)===chain(order[k].board,old))),
    "Plansza "+s.board.id+" powtarza ciąg kół poprzedniej"));
}

export async function gearsFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Maszyna rusza się w czasie zatrzymanego zegara, a palec, trafianie i rysowanie są prawdziwe.
  async function open(ctx,stateBox = {raw:""}) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    await page.goto("https://kids.local/kola-zebate/index.html",{waitUntil:"load"});
    await startGame(page);
    const touch = await ctx.newCDPSession(page);
    const send = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    // Odpowiedź strony przychodzi po wszystkim, co gra zdążyła powiedzieć i zapisać w czasie gestu.
    const lift = async () => { await send("touchEnd"); await page.evaluate(() => 0); };
    const tap = async at => { await send("touchStart",at); await lift(); };
    const drag = async (from,to) => {
      await send("touchStart",from);
      await send("touchMove",[(from[0]+to[0])/2,(from[1]+to[1])/2]);
      await send("touchMove",to);
      await lift();
    };
    const spot = selector => page.evaluate(sel => {
      const el = document.querySelector(sel), r = el.getBoundingClientRect(), at = [r.x+r.width/2,r.y+r.height/2];
      return el.contains(document.elementFromPoint(...at)) ? at : null;
    },selector);
    const press = async selector => {
      const at = await spot(selector);
      assert(at,"Nie da się dotknąć "+selector);
      await tap(at);
    };
    const axle = i => page.evaluate(i => {
      const r = canvas.getBoundingClientRect(), p = MISSIONS[missionIdx].pegs[i];
      return [r.x+offX+p.x*scale,r.y+offY+p.y*scale];
    },i);
    const look = () => page.evaluate(() => ({gears:pegGears.map(size => size || "-").join(""), belt:beltTarget, moves, mistakes, done:missionDone,
      id:MISSIONS[missionIdx].id, step:document.querySelector("#btnLevels").textContent, chip:document.querySelector("#statusChip").textContent}));
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,actions,tap,drag,spot,press,axle,look,send,clean,stateBox,go:id => page.evaluate(id => loadMission(idxOf(id)),id)};
  }
  const phone = (width,height) => browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:"reduce"});

  const first = await phone(411,840), g = await open(first);
  const counter = await g.page.textContent("#btnLevels");
  const {boards,chapters,lines} = await g.page.evaluate(() => ({boards:MISSIONS.filter(m => m.goal!=="sandbox"),chapters:STAGES.map(s => s.ids),lines:LINES}));
  const solved = boards.map(solve), byId = id => solved.find(s => s.board.id===id), route = chapters.flat(), of = "/"+route.length;
  boardsAreSound(solved,chapters,assert);
  assert(counter==="1"+of,"Na wejściu licznik pokazuje "+counter);

  // Gra uznaje dokładnie te układy, które działają według osobnej mechaniki: ani jednego mniej, ani więcej.
  async function sameRules() {
    const tests = solved.map(({board,belts,legal}) => ({id:board.id,codes:[...legal],belts}));
    const judged = await g.page.evaluate(tests => tests.map(({id,codes,belts}) => {
      missionIdx = idxOf(id);
      const wins = [];
      for (const gears of codes) for (const belt of belts) {
        pegGears = [...gears].map(size => size==="-" ? null : size);
        beltTarget = belt;
        solveKinematics();
        if (checkGoalState().ok) wins.push(gears+(belt>0 ? "@"+belt : ""));
      }
      return wins;
    }),tests);
    judged.forEach((wins,k) => {
      const mine = byId(tests[k].id).wins;
      assert(wins.length===mine.size && wins.every(win => mine.has(win)),"Gra i osobna mechanika różnią się na planszy "+tests[k].id);
    });
    await g.page.reload();
  }

  // Wszystkie nowe plansze po kolei ich rozdziałami, każda najkrótszym rozwiązaniem i prawdziwym palcem.
  async function play(width,height,ids) {
    const ctx = await phone(width,height);
    try {
      const others = boards.map(b => b.id).filter(id => !ids.includes(id));
      const p = await open(ctx,{raw:JSON.stringify({done:others,courseSig:"dawna"})}), {page,events} = p;
      let lastGoal = null, wins = 0;
      const praised = {};
      for (const [k,id] of ids.entries()) {
        const {board,best} = byId(id), start = await p.look();
        assert(start.id===id && start.step===route.indexOf(id)+1+of,"Zamiast planszy "+id+" jest "+start.id+", licznik "+start.step);
        // Nowy cel słychać zawsze, ten sam cel drugi raz z rzędu nie.
        const goal = lines.pl[board.say || "m"+id+"_intro"], heard = events.speaks.map(s => s.text).join("|");
        assert(goal && heard===(goal===lastGoal ? "" : goal),"Zapowiedź planszy "+id+": "+heard);
        lastGoal = goal;
        const {level,step,scored,practice} = p.actions("level_start").at(-1);
        assert(level===id && step===route.indexOf(id)+1 && practice===!!board.practice && scored===!practice,"Początek planszy "+id+" w telemetrii: "+JSON.stringify([level,step,scored,practice]));
        const roomy = await page.evaluate(() => {
          const {pegs} = MISSIONS[missionIdx], r = canvas.getBoundingClientRect();
          const at = pegs.map(p => [r.x+offX+p.x*scale,r.y+offY+p.y*scale]);
          const near = Math.min(...at.flatMap(([x,y],i) => at.slice(i+1).map(([u,v]) => Math.hypot(x-u,y-v))));
          return {near, inside:at.every(([x,y]) => x>=r.x+22 && x<=r.right-22 && y>=r.y+22 && y<=r.bottom-22)};
        });
        assert(roomy.near>=44 && roomy.inside,"Na planszy "+id+" osie są za blisko siebie albo krawędzi: "+JSON.stringify(roomy));
        const [gears,belt] = best[0].split("@"), empty = await p.spot("#say");
        // Złe zastane koła wracają do pudełka, dobre zostają.
        for (const [i,size] of [...start.gears].entries()) if (size!=="-" && size!==gears[i]) await p.drag(await p.axle(i),empty);
        if (belt) await p.drag(await p.spot("#toolB"),await p.axle(+belt));
        for (const [i,size] of [...gears].entries()) {
          if (size==="-" || size===(await p.look()).gears[i]) continue;
          assert(!events.levels.length,"Plansza "+id+" wygrana przed końcem");
          // Na zmianę: przeciągnięcie z pudełka albo dotknięcie koła i osi.
          if ((i+k)%2) await p.drag(await p.spot("#tool"+size),await p.axle(i));
          else { await p.press("#tool"+size); await p.tap(await p.axle(i)); }
        }
        const now = await p.look();
        assert(now.gears===gears && now.belt===+(belt || -1),"Plansza "+id+": leży "+now.gears+"@"+now.belt+" zamiast "+best[0]);
        assert(!now.done,"Plansza "+id+" zaliczona, zanim maszyna popracowała");
        const slow = Math.min(...speeds(board,[...gears].map(size => TEETH[size] ? size : null),+(belt || -1)).filter((v,i) => board.pegs[i].widget==="anchor").map(Math.abs));
        await page.clock.runFor(slow<Infinity ? 1000/slow+300 : 1000);
        const result = events.levels.at(-1);
        assert(events.levels.length===1 && result.success && result.level===id,"Rozwiązanie "+best[0]+" nie zalicza planszy "+id+": "+JSON.stringify([result,await p.look()]));
        // Pochwała: dwie pierwsze plansze z takim samym wynikiem, potem co trzecia.
        const key = {speed:"win_speed",torque:"win_torque",dirs:"win_dir",factory:"win_factory"}[board.goal] || "win_generic";
        const cheer = (praised[key] = (praised[key] || 0)+1)<=2 || wins++%3===0, said = events.speaks.filter(s => s.text===lines.pl[key]).length;
        assert(said===+cheer,"Pochwała po planszy "+id+" padła "+said+" razy zamiast "+ +cheer);
        events.levels.length = events.speaks.length = 0;
        if (k<ids.length-1) await goNext(page,"#btnNext");
      }
      assert(events.progress.at(-1).done,"Komplet plansz nie kończy gry");
      await p.press("#btnNext");
      const after = route[route.indexOf(ids.at(-1))+1] || 16;
      assert((await p.look()).id===after,"Po komplecie zamiast planszy "+after+" otwiera się "+(await p.look()).id);
      p.clean();
    } finally {
      await ctx.close();
    }
  }

  // Palec na planszy: koło da się przenieść, odłożyć i upuścić, a przerwany gest niczego nie zmienia.
  async function fingers() {
    const {page,events,look,axle,drag,tap,press,send} = g;
    const count = size => page.getAttribute("#tool"+size,"data-count");
    await g.go(22);
    const empty = await g.spot("#say"), [a,b] = freeAxles(byId(22).board);
    const has = async (i,size) => (await look()).gears[i]===size;
    const box = await count("M");
    await drag(await g.spot("#toolM"),await axle(a));
    assert(await has(a,"M") && await count("M")==="×"+(box.slice(1)-1),"Koło z pudełka nie trafiło na oś");
    await drag(await axle(a),await axle(b));
    assert(await has(b,"M") && await has(a,"-") && await count("M")==="×"+(box.slice(1)-1),"Koła nie da się przenieść z osi na oś");
    // Koło w palcu nie napędza maszyny. Utrata okna odkłada je na miejsce.
    const before = await look();
    await send("touchStart",await axle(b));
    await send("touchMove",empty);
    assert(await has(b,"-") && await page.isVisible("#ghost"),"Podniesione koło nadal stoi na osi");
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await send("touchEnd");
    assert(JSON.stringify(await look())===JSON.stringify(before) && await page.isHidden("#ghost"),"Przerwany gest zmienił planszę");
    // Zmiana planszy w trakcie gestu nie wnosi koła na nową planszę.
    await send("touchStart",await axle(b));
    await send("touchMove",empty);
    await g.go(19);
    await send("touchEnd");
    assert(!/[SML]/.test((await look()).gears.replace(/./g,(size,i) => byId(19).board.pegs[i].fixed ? "-" : size)),"Koło przeszło na następną planszę");
    await g.go(22);
    await drag(await g.spot("#toolM"),await axle(a));
    await drag(await axle(a),empty);
    assert(await has(a,"-") && await count("M")===box,"Koło zrzucone z planszy nie wróciło do pudełka");

    // Obok dużego koła drugie duże się nie mieści: wraca na oś, z której je zabrano, i słychać zderzenie.
    await g.go(18);
    for (const i of [0,2]) await drag(await g.spot("#toolL"),await axle(i));
    const spoken = events.speaks.length;
    await drag(await axle(2),await axle(4));
    const after = await look();
    assert(after.gears==="L-L--" && after.mistakes===1 && events.speaks.length>spoken,"Koło, które się nie zmieściło, nie wróciło na oś: "+JSON.stringify(after));

    // Pasek prowadzi się od silnika. Dotknięcie silnika paskiem tłumaczy, co z nim zrobić.
    await g.go(42);
    await press("#toolB");
    const quiet = events.speaks.length;
    await tap(await axle(0));
    assert(events.speaks.length===quiet+1 && events.speaks.at(-1).text===lines.pl.leg_belt,"Pasek na silniku nic nie mówi");
    await drag(await axle(0),await axle(2));
    assert((await look()).belt===2,"Pasek poprowadzony od silnika nie dojechał do osi");
    await tap(await axle(2));
    assert((await look()).belt===-1,"Drugie dotknięcie nie zdejmuje paska");

    // Czas stoi, więc przy powtórce lektor milczy. Każda odmowa musi mieć własny dźwięk.
    await page.evaluate(() => {
      window.sounds = 0;
      const make = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () { sounds++; return make.call(this); };
    });
    const heard = async (what,touched) => {
      const before = await page.evaluate(() => sounds);
      await touched();
      assert(await page.evaluate(() => sounds)>before,"Cisza po dotknięciu: "+what);
    };
    const twice = async (what,touched) => { await heard(what,touched); await heard(what+" drugi raz",touched); };
    await twice("silnik paskiem",async () => tap(await axle(0)));
    await g.go(17);
    await twice("zamocowane koło silnika",async () => tap(await axle(0)));
    await g.go(23);
    await twice("puste pudełko",() => press("#toolS"));
    await twice("wolna oś przy pustym pudełku",async () => tap(await axle(1)));
    await press("#toolX");
    await twice("ręka na wolnej osi",async () => tap(await axle(1)));
  }

  // Usterka: maszyna stoi od początku, a zastany błąd nie obciąża dziecka.
  async function faults() {
    const {page,events,look,axle,drag,press} = g, ids = route.filter(id => byId(id).board.pegs.some(p => p.init && !p.fixed));
    assert(ids.length===8,"Plansz z usterką jest "+ids.length);
    const seen = new Set();
    for (const id of ids) {
      const {board} = byId(id), start = board.pegs.map(p => p.init || null);
      assert(start.filter(Boolean).length>=3,"Na planszy "+id+" nie stoi żadna maszyna");
      await g.go(id);
      seen.add(await page.evaluate(() => checkGoalState().reason));
      // Pudełko bywa tu puste, więc na pierwszej zepsutej maszynie pulsuje ręka, dopóki dziecko czegoś nie zdejmie.
      const invited = () => page.locator("#toolX.pulse").count();
      assert(await invited()===+(id===ids[0]),"Zaproszenie do zdejmowania kół na planszy "+id);
      // Zdjęcie i ponowne założenie tego samego koła zostawia tę samą usterkę bez pomyłki.
      const i = freeAxles(board).find(i => start[i] && fits(board,start.with(i,null),i,start[i]));
      await drag(await axle(i),await g.spot("#say"));
      const off = (await look()).mistakes;
      assert(!await invited(),"Ręka pulsuje mimo ruchu dziecka");
      await drag(await g.spot("#tool"+start[i]),await axle(i));
      const back = await look();
      assert(back.gears===code(start) && back.mistakes===off,"Zastana usterka na planszy "+id+" liczy się jako pomyłka");
      await press("#btnReset");
      assert((await look()).gears===code(start) && (await look()).moves===0,"Reset nie przywraca zepsutej maszyny "+id);
    }
    assert(["jammed","wrong_dir","too_slow","too_weak","idle"].every(reason => seen.has(reason)),"Usterki się powtarzają: "+[...seen]);
    assert(!events.levels.length,"Usterka zaliczyła się sama");
  }

  // Lista rozdziałów w każdym rozmiarze: przewija się palcem, bieżąca plansza jest na widoku, przyciski są duże.
  async function picker(width,height) {
    const ctx = await phone(width,height);
    try {
      const p = await open(ctx,{raw:JSON.stringify({done:route.slice(0,49),courseSig:"dawna",lang:"en"})}), {page} = p;
      const at = await p.look();
      assert(at.step==="50"+of,"Po 49 zaliczonych otwiera się "+at.step);
      await p.press("#btnLevels");
      const list = await page.evaluate(() => {
        const box = document.querySelector("#pickerGrid"), view = box.getBoundingClientRect(), all = [...box.querySelectorAll(".p-btn")];
        const cur = box.querySelector(".cur").getBoundingClientRect(), close = document.querySelector("#btnPickerClose").getBoundingClientRect();
        return {chapters:box.querySelectorAll("h2").length, boards:all.length, stars:box.querySelectorAll(".done").length,
          small:all.filter(b => b.getBoundingClientRect().height<44 || b.getBoundingClientRect().width<44).length,
          seen:cur.top>=view.top && cur.bottom<=view.bottom, closes:close.bottom<=innerHeight && close.top>=0,
          free:view.left>=68 || view.top>=56};
      });
      assert(list.chapters===chapters.length && list.boards===route.length+1 && list.stars===49 && !list.small && list.seen && list.closes && list.free,
        "Lista plansz "+width+"×"+height+": "+JSON.stringify(list));
      const target = page.locator("#pickerGrid .p-btn").nth(17);
      await target.scrollIntoViewIfNeeded();
      const r = await target.boundingBox();
      await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
      assert((await p.look()).step==="18"+of && !await page.isVisible("#pickerOverlay"),"Wybór z listy otwiera "+(await p.look()).step);
      p.clean();
    } finally {
      await ctx.close();
    }
  }

  // Zapis sprzed rozbudowy: 15 plansz, otwarty warsztat, dziury na trasie i zużyte podpowiedzi.
  async function oldSave() {
    const old = {hints:{3:1,6:2,15:2},hintsAtWin:{3:1},lang:"pl",courseSig:"15:abc123",missionIdx:15,done:[1,2,3,4,5,8,9]};
    const ctx = await phone(360,740);
    try {
      const p = await open(ctx,{raw:JSON.stringify(old)}), {page,events} = p;
      const at = await p.look(), hole = route.find(id => !old.done.includes(id));
      assert(NEW(hole) && at.id===hole,"Stary zapis otwiera planszę "+at.id+" zamiast "+hole);
      await p.go(6);
      assert(await page.textContent("#btnHint")==="💡" && await page.getAttribute("#btnHint","aria-disabled")==="true","Zużyte podpowiedzi odnowiły się");
      await p.press("#btnHint");
      assert(p.actions("hint_blocked").length===1 && !p.actions("hint").length,"Trzecia podpowiedź na starej planszy");
      const {best} = byId(6);
      for (const [i,size] of [...best[0]].entries()) if (size!=="-") await p.drag(await p.spot("#tool"+size),await p.axle(i));
      await page.clock.runFor(1000);
      assert(events.levels.at(-1)?.level===6 && events.levels.at(-1).hints===2,"Podpowiedzi sprzed zmiany nie liczą się do wyniku: "+JSON.stringify(events.levels));
      const kept = JSON.parse(p.stateBox.raw);
      assert([...old.done,6].every(id => kept.done.includes(id)) && kept.done.length===8 && kept.hints[15]===2 && kept.hintsAtWin[3]===1,"Zapis zgubił postępy: "+p.stateBox.raw);
      p.clean();
      await page.close();
      // Bez nowych plansz powrót otwiera to, na czym skończyła się zabawa.
      const back = await open(ctx,p.stateBox);
      assert((await back.look()).id===6,"Ponowne wejście otwiera planszę "+(await back.look()).id);
    } finally {
      await ctx.close();
    }
  }

  // Podpowiedzi nowych plansz: dwie różne, bez ruchu za dziecko i bez odnawiania.
  async function hints() {
    const ctx = await phone(840,385);
    try {
      const p = await open(ctx), {page,events} = p;
      for (const id of [21,30,44,48,54,56]) {
        await p.go(id);
        // Na ostatniej maszyna jest zakleszczona: ona też dostaje dwie różne podpowiedzi.
        if (id===56) for (const [i,size] of [[0,"S"],[2,"M"],[3,"L"]]) await p.drag(await p.spot("#tool"+size),await p.axle(i));
        const before = await p.look(), from = events.speaks.length;
        assert((before.chip==="Zaklinowane! ⚠️")===(id===56),"Plansza "+id+" przed podpowiedzią: "+before.chip);
        await p.press("#btnHint");
        assert((await p.look()).gears===before.gears,"Podpowiedź ruszyła koła na planszy "+id);
        await p.press("#btnReset");
        await p.press("#btnHint");
        const said = events.speaks.slice(from).map(s => s.text), {hints} = byId(id).board;
        assert(said.length===2 && said.every((text,k) => text===lines.pl[hints[k]]),"Podpowiedzi planszy "+id+": "+said);
        assert(await page.textContent("#btnHint")==="💡","Podpowiedzi planszy "+id+" się odnowiły");
      }
      p.clean();
    } finally {
      await ctx.close();
    }
  }

  try {
    // Plansza 15 kończy trasę: po niej otwiera się warsztat.
    const played = [...route.filter(NEW),15], sizes = [[411,840],[360,740],[840,385]];
    // Części nie zależą od siebie, więc idą równolegle. Każda trzecia plansza przypada na inny telefon.
    // Błąd zgłaszamy, gdy wszystkie skończą: zamykana przeglądarka zasypałaby go własnymi.
    const parts = await Promise.allSettled([
      sameRules().then(async () => { await startGame(g.page); await fingers(); await faults(); g.clean(); }),
      ...sizes.map(([w,h],k) => play(w,h,played.filter((_,i) => i%3===k))),
      ...sizes.map(([w,h]) => picker(w,h)),
      oldSave(), hints(),
    ]);
    const failed = parts.find(part => part.status==="rejected");
    if (failed) throw failed.reason;
  } finally {
    await first.close();
  }
  return "63 plansze ułożone dotykiem, łagodna krzywa, silnik zgodny z osobną mechaniką, boty przegrywają";
}
