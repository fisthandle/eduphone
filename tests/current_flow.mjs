// „Elektromagnes i Złomowisko” oraz „Od Wiatraka do Gniazdka”: każda część maszyny najpierw osobno, a dopiero potem razem.
// Które ustawienia wygrywają i ile zostaje zapasu, liczy tu fizyka samych gier, ustawienie po ustawieniu.
// Obie trasy przechodzi prawdziwy palec, a zegar stoi i rusza tylko na polecenie testu.
import {gentleCurve} from "./curve.mjs";
import {NARROW,PHONE,SCREENS,playground} from "./finger.mjs";

// Działa w stronie „Elektromagnesu”. Dla każdego ładunku próbuje wszystkiego, na co pozwala pulpit planszy.
function scrapyard() {
  window.paintBackdrop = () => {};
  const STEP = 1/60, four = [1,2,3,4];
  function place(n,i,[turns,cells]) {
    start(n);
    s.index = i;
    spawn();
    Object.assign(s,{turns,cells:four.map(k => k<=cells)});
    if (belt()) s.x = s.mx; else s.mx = s.tx = s.x;
  }
  // Kręci zegarem gry, dopóki coś trwa, ale nie bez końca.
  function spin(busy,longest) {
    let time = 0;
    for (;busy() && time<longest;time+=STEP) step(STEP);
    return time;
  }
  // Podnosi, wiezie najkrótszą drogą i czeka nad skrzynią, żeby zmierzyć, ile zostało do bezpiecznika (najwyżej 5 s).
  function haul(n,i,set) {
    place(n,i,set);
    power();
    if (!s.held) return {end:s.fall?.reason || s.message};
    s.tx = goal();
    s.th = wall() ? 1 : 0;
    const far = () => Math.abs(s.mx-goal())>.01;
    spin(() => s.held && far(),20);
    return s.held && !far() ? {end:"win",left:spin(() => s.held,5)} : {end:s.fall?.reason || s.message};
  }
  // O ile magnes może stać obok ładunku, żeby jeszcze go podniósł (część szerokości placu).
  function reach(n,i,set) {
    let far = 0;
    for (let dx=0;dx<.11;dx+=.005) { place(n,i,set); s.mx += dx; power(); if (!s.held) break; far = dx; }
    return far;
  }
  const without = (n,change,set) => {
    const kept = {...missions[n]};
    Object.assign(missions[n],change);
    const {end} = haul(n,0,set);
    Object.assign(missions[n],Object.fromEntries(Object.keys(change).map(k => [k,undefined])),kept);
    return end;
  };
  function tracks(n) {
    const first = [...s.track], all = first.reduce(list => list.flatMap(t => [[...t,false],[...t,true]]),[[]]);
    const good = all.filter(track => {
      start(n);
      Object.assign(s,{track:[...track],running:true,speed:0});
      spin(() => s.running,20);
      return s.won;
    });
    return {size:first.length,good,flips:Math.min(...good.map(t => t.filter((v,i) => v!==first[i]).length)),share:good.length/all.length};
  }
  return Object.fromEntries(PATH.map(n => {
    start(n);
    if (sort()) return [n,{kind:"sort",items:s.queue.length,share:.5**s.queue.length,gestures:2}];
    if (poles()) { const t = tracks(n); return [n,{kind:"track",...t,taps:t.flips,gestures:t.flips+1}]; }
    if (bell()) return [n,{kind:"bell",share:1/6,gestures:4}];
    const tools = panel() || [], first = [s.turns,s.cells.filter(Boolean).length], gap = belt() ? 0 : Math.abs(s.mx-s.x);
    const sets = (tools.includes("coil") ? four : [first[0]]).flatMap(t => (tools.includes("cells") ? four : [first[1]]).map(c => [t,c]));
    const last = sets.at(-1), slide = belt() && {speed:belt().speed,way:beltEnd()+.18};
    const flags = {tools,first,belt:!!belt(),wall:!!wall(),bolts:!!board().bolts,deep:!!board().deep,heats:!!heats(),split:!!split()};
    let now = first;
    const loads = [...s.queue].map((item,i) => {
      const all = sets.map(set => ({set,...haul(n,i,set)})), good = all.filter(a => a.end==="win");
      const taps = ([t,c]) => Math.abs(t-now[0])+Math.abs(c-now[1]);
      const best = good.sort((a,b) => taps(a.set)-taps(b.set) || b.left-a.left)[0];
      if (!best) return {item,share:0};
      const cost = taps(best.set), far = reach(n,i,best.set);
      now = best.set;
      return {item,box:goal(),share:good.length/all.length,good:good.map(g => g.set.join()),set:best.set,taps:cost,left:best.left,reach:far,
        ends:Object.fromEntries(all.map(a => [a.set.join(),a.end])),window:slide && 2*far/slide.speed,pass:slide && Math.min(1,2*far/slide.way)};
    });
    // Czy magnes trzeba najpierw przesunąć nad ładunek. Bez pulpitu na ślepo zostaje samo jeżdżenie: trafić nad ładunek i puścić go nad skrzynią.
    const away = gap>loads[0].reach, luck = slide ? loads.reduce((p,l) => p*l.pass,1) : tools.length ? 1 : (away ? .26 : 1)*.23;
    return [n,{kind:"crane",...flags,loads,taps:Math.max(...loads.map(l => l.taps)),gestures:Math.max(...loads.map(l => l.taps))+3+away,
      share:luck*Math.min(...loads.map(l => l.share)),most:tools.length>0 && loads.every(l => l.ends[last.join()]==="win"),
      cool:tools.length>0 && without(n,{cool:true},last),noBolts:without(n,{bolts:false},first),bare:without(n,{deep:false},[1,2]),covered:haul(n,0,[1,2]).end}];
  }));
}

// Działa w stronie „Wiatraka”. Próbuje każdego planu, jaki da się ułożyć z budowli planszy.
function powerhouse() {
  function day(n,plan,change) {
    const state = Object.assign(setup(n),plan);
    state.m = {...state.m,...change};
    if (state.m.limit && cost(state)>state.m.limit) return "budget";
    for (let i=0;i<duration(state)*steps;i++) {
      state.time = Math.floor(i/steps);
      const p = simulate(state);
      state.lake = Math.max(0,state.lake-p.litres*3.6*hours);
      state.energy = clamp(state.energy+p.flow*hours,0,capacity(state));
      const why = failure(state,p);
      if (why) return why+" "+state.time;
    }
    return "";
  }
  return Object.fromEntries(PATH.map(n => {
    const first = setup(n), {m} = first;
    if (manual(first)) return [n,{kind:"crank",tools:m.tools}];
    const lists = m.tools.map(k => options(first,k)), plans = lists.reduce((all,list,i) => all.flatMap(p => list.map(v => ({...p,[m.tools[i]]:v}))),[{}]);
    const wins = change => plans.filter(plan => !day(n,plan,change));
    const taps = plan => m.tools.reduce((sum,k,i) => sum+(lists[i].indexOf(plan[k])-lists[i].indexOf(first[k])+lists[i].length)%lists[i].length,0);
    const heavier = (plan,k) => day(n,plan,{load:Array.isArray(m.load) ? m.load.map(x => x*k) : m.load*k});
    const good = wins().map(plan => {
      let spare = 0;
      while (spare<1 && !heavier(plan,1.01+spare)) spare += .01;
      return {plan,taps:taps(plan),spare};
    }).sort((a,b) => a.taps-b.taps);
    // „Wszystko na maksa”: najdłuższe łopaty, szybka woda, największy akumulator i najwyższe napięcie.
    const most = Object.fromEntries(m.tools.map((k,i) => [k,{wind:2,gate:1,down:1}[k] ?? Math.max(...lists[i])]));
    const has = Object.fromEntries(["wind","solar","gate","battery"].map(k => [k,m.tools.includes(k) || !!first[k]]));
    return [n,{kind:"valley",tools:m.tools,has,limit:m.limit,night:duration(first)>1,varied:Array.isArray(m.load),line:wired(first),plans:plans.length,good,
      taps:good[0]?.taps,share:good.length/plans.length,start:day(n,{}),most:!day(n,most),anywhere:wins({limit:undefined}).length,
      steady:Array.isArray(m.load) ? wins({load:Math.min(...m.load)}).length : 0}];
  }));
}

// Co trzeba umieć na planszy, policzone z jej danych i z solvera.
const craneThings = b => {
  const change = b.loads?.length>1 && !b.loads[0].good.some(set => b.loads.every(l => l.good.includes(set)));
  return [b.kind==="sort" && "zgadywanie",b.kind==="track" && "bieguny",b.kind==="crane" && "dźwig",b.wall && "mur",b.tools?.includes("cells") && "baterie",b.heats && "ciepło",
    b.tools?.includes("coil") && "zwoje",b.bolts && "śruby",b.deep && "aluminium",b.belt && "taśma",change && "zmiana siły",b.split && "dwie skrzynie",b.kind==="bell" && "dzwonek"].filter(Boolean);
};
const townThings = b => [b.kind==="crank" && "korba",b.tools.includes("coil") && "cewka",b.has?.wind && "wiatrak",b.has?.solar && "panele",b.limit && "mało miejsc",b.night && "noc",b.has?.gate && "tama",
  b.has?.battery && "akumulator",b.varied && "zmienna potrzeba",b.good?.every(g => g.plan.battery===2) && "duży akumulator",b.line && "długa linia"].filter(Boolean);

export async function currentFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const {using,misfits} = playground(browser,{attachKidsEnv,startGame,assert});
  const percent = x => Math.round(100*x)+"%";
  const OLD = Array.from({length:16},(_,i) => i+1);
  // Wspólne dla obu gier: nic nie zginęło z dawnej trasy, to, co dziecko pierwszy raz ustawia, jest na planszy jedyną taką rzeczą,
  // a plansze bez oceny to te, na których prawie nie da się pomylić.
  function honest(name,path,boards,practice,size) {
    assert(path.length===size && new Set(path).size===size && !path.includes(17) && OLD.every(id => path.includes(id)),name+": trasa zgubiła dawną planszę: "+path);
    const known = new Set();
    let lucky = 0;
    path.forEach((id,i) => {
      const b = boards[id], at = `${name}, krok ${i+1} (plansza ${id}): `, share = b.share ?? 1;
      const tools = (b.tools||[]).map(tool => tool==="roof" ? "solar" : tool), fresh = tools.find(tool => !known.has(tool));
      assert(!fresh || tools.length===1,at+"pierwszy raz jest „"+fresh+"”, a do ustawiania jest wszystko naraz: "+tools);
      tools.forEach(tool => known.add(tool));
      assert(share>0,at+"nie da się jej wygrać");
      assert(practice(id) ? share>.3 || !(b.taps>1) : i<4 || share<=.3 && !b.most,at+(practice(id) ? "jest bez oceny, choć łatwo ją przegrać" : "gracz na ślepo wygrywa, "+percent(share)));
      lucky += share;
    });
    const most = path.filter(id => boards[id].most).length;
    assert(lucky<size/2 && most<size/2,`${name}: na ślepo wygrywa się średnio ${lucky.toFixed(1)}, a wszystko na maksa ${most} plansz z ${size}`);
  }

  // ————— Elektromagnes —————
  const YARD = "elektromagnes-zlomowisko";
  const yard = await using(YARD,null,PHONE,({page}) => page.evaluate(`({boards:(${scrapyard})(),path:PATH,chapters:CHAPTERS.map(([,ids]) => ids),missions})`));
  const {boards,path} = yard, stepOf = id => path.indexOf(id)+1, practice = id => !!yard.missions[id].practice;

  function cranes() {
    honest("Elektromagnes",path,boards,practice,28);
    gentleCurve(assert,"Elektromagnes",yard.chapters.map(ids => ids.map(id => boards[id])),{
      // Dzwonek to nagroda na koniec: ten sam elektromagnes w innej rzeczy.
      fewer:{zgadywanie:2,"dźwig":2,mur:1,baterie:2,"ciepło":2,"śruby":2,aluminium:2,"zmiana siły":2,"dwie skrzynie":2,dzwonek:1},
      uses:craneThings,
      effort:b => b.gestures
    });
    // Nowa rzecz jest potrzebna: bez niej plansza nie daje się wygrać albo wygrywa coś, co tutaj ma przegrać.
    const needs = (what,ids,test) => ids.forEach(id => assert(test(boards[id]),`Elektromagnes, krok ${stepOf(id)}: ${what} nic tu nie ${what==="zwoje" || what==="baterie" ? "zmieniają" : "zmienia"}`));
    const start = b => b.loads[0].ends[b.first.join()], all = (b,test) => b.loads.some(l => l.good.every(set => test(set.split(",").map(Number))));
    needs("baterie",[20,21,23,26],b => start(b)!=="win" && all(b,([,cells]) => cells!==b.first[1]));
    needs("ciepło",[22,23,25,8],b => !b.most && b.cool==="win");
    needs("zwoje",[24,25,8,10],b => all(b,([turns]) => turns!==b.first[0]));
    needs("śruba",[26,9],b => start(b)==="extra" && b.noBolts==="win");
    needs("aluminium",[27,10],b => b.bare==="win" && b.covered==="weak");
    needs("skrzynia",[15,16],b => new Set(b.loads.map(l => l.box)).size===2);
    for (const id of path) for (const l of boards[id].loads||[]) {
      const at = `Elektromagnes, krok ${stepOf(id)} (plansza ${id}), ${l.item}: `;
      assert(l.left>1.5,at+"bezpiecznik zostawia tylko "+l.left.toFixed(1)+" s zapasu");
      assert(l.reach>=.04,at+"magnes musi stać co do "+(l.reach*395).toFixed(0)+" px nad ładunkiem");
      assert(!l.window || l.window>.9,at+"na taśmie jest tylko "+l.window+" s na złapanie");
    }
  }

  const spot = (page,find,arg) => page.evaluate(`(arg => { const box = canvas.getBoundingClientRect(), [x,y] = (${find})(arg); return [box.x+x,box.y+y]; })(${JSON.stringify(arg) ?? ""})`);
  const magnet = page => spot(page,() => [s.mx*W,magnetY()]);
  async function until(g,test,seconds = 20) {
    for (let i=0;i<seconds*10 && !await g.page.evaluate(test);i++) await g.wait(100);
    assert(await g.page.evaluate(test),"nie doczekał się: "+test+" "+await g.page.evaluate(() => JSON.stringify({fall:s.fall,message:s.message,held:s.held,mx:s.mx,x:s.x,heat:s.heat})));
  }
  // Pulpit: tyle dotknięć minusa, plusa i miejsc na baterie, ile trzeba do ustawienia.
  async function tune(g,[turns,cells]) {
    const {page,touch} = g;
    for (let i=0;i<8;i++) {
      const now = await page.evaluate(() => [s.turns,s.cells.filter(Boolean).length]);
      if (now[0]===turns && now[1]===cells) return;
      const slot = now[0]<turns ? 1 : now[0]>turns ? 0 : 2+await page.evaluate(more => more ? s.cells.indexOf(false) : s.cells.lastIndexOf(true),now[1]<cells);
      await touch(await spot(page,i => [panelX(i),H-33],slot));
      await g.wait(120);
    }
    throw Error("pulpit nie daje się ustawić na "+[turns,cells]);
  }
  async function carry(g) {
    const {page,touch,drag,wait} = g;
    // Magnes i ładunek jadą prosto do skrzyni, a nad murem najpierw w górę.
    const from = await magnet(page), to = await spot(page,() => [goal()*W,wall() ? highY() : magnetY()]);
    await drag(from,[(from[0]+to[0])/2,to[1]],to);
    await until(g,() => !s.held || Math.abs(s.mx-goal())<.03);
    await touch(await magnet(page));
    await wait(100);
  }
  async function lift(g,load) {
    const {page,touch,drag} = g;
    await tune(g,load.set);
    // Magnes staje nad ładunkiem, a przy taśmie nad drogą, którą ładunek dopiero przyjedzie.
    const over = await page.evaluate(() => belt() ? Math.min(s.mx,beltEnd()-.1) : s.x);
    if (await page.evaluate(x => Math.abs(s.mx-x)>.01,over)) {
      const from = await magnet(page), to = await spot(page,x => [x*W,lowY()],over);
      await drag(from,[(from[0]+to[0])/2,(from[1]+to[1])/2],to);
      await until(g,() => s.mx===s.tx && !s.height);
    }
    if (await page.evaluate(() => !!belt())) await until(g,() => Math.abs(s.x-s.mx)<.02,40);
    await touch(await magnet(page));
    assert(await page.evaluate(() => s.held),"magnes nie podniósł: "+await page.evaluate(() => s.message));
    await carry(g);
  }
  async function solve(g,id) {
    const {page,touch,drag,wait} = g, b = boards[id];
    if (b.kind==="sort") for (let i=0;i<b.items;i++) {
      await touch(await spot(page,() => [W*(Number.isFinite(loads[s.item][2]) ? .25 : .75),H-44]));
      await touch(await spot(page,() => [W/2,testY()]));
      await wait(1100);
    } else if (b.kind==="track") {
      for (const [i,turned] of b.good[0].entries()) if (await page.evaluate(i => s.track[i],i)!==turned) await touch(await spot(page,i => [stationX(i),stationY(i)],i));
      await touch(await spot(page,() => [trackX(s.cart),trackY()]));
    } else if (b.kind==="bell") {
      for (const i of [0,1,2]) {
        const [from,to] = [await spot(page,i => tray(i),i),await spot(page,i => socket(i),i)];
        await drag(from,[(from[0]+to[0])/2,(from[1]+to[1])/2],to);
      }
      await touch(await spot(page,() => switchPoint()));
    } else for (const [i,load] of b.loads.entries()) {
      if (i) await until(g,i => !s.fall && s.index>0);
      await lift(g,load);
    }
    await until(g,() => s.won);
  }

  // ————— Wiatrak —————
  const MILL = "wiatrak-i-pradnica";
  const mill = await using(MILL,null,PHONE,({page}) => page.evaluate(`({boards:(${powerhouse})(),path:PATH,chapters:CHAPTERS.map(([,ids]) => ids),practice:PATH.filter(n => missions[n].practice)})`));
  const {boards:plans,path:way} = mill, millStep = id => way.indexOf(id)+1;

  function towns() {
    honest("Wiatrak",way,plans,id => mill.practice.includes(id),29);
    gentleCurve(assert,"Wiatrak",mill.chapters.map(ids => ids.map(id => plans[id])),{
      // Korba i cewka to dwie krótkie zabawy na start, a panele, tabliczka z miejscami i noc są potem na prawie każdej planszy.
      fewer:{korba:1,cewka:1,wiatrak:2,panele:1,"mało miejsc":1,noc:2,"zmienna potrzeba":2,"duży akumulator":2},
      uses:townThings,
      effort:b => b.taps
    });
    const needs = (what,ids,test) => ids.forEach(id => assert(test(plans[id]),`Wiatrak, krok ${millStep(id)}: ${what} nic tu nie zmienia`)), always = test => b => b.good.every(g => test(g.plan));
    needs("panel",[18,5],always(p => p.solar));
    needs("liczba miejsc",[5,20],b => b.anywhere>b.good.length);
    needs("noc",[19,21,23],b => b.start==="short 2");
    needs("wiatrak",[19,20,24],always(p => p.wind));
    needs("tama",[21,7,22,25,26],always(p => p.gate));
    needs("woda na wieczór",[22,25],always(p => p.gate>2));
    needs("akumulator",[23,6,24],always(p => p.battery));
    needs("fabryka",[26,13],b => b.steady>b.good.length);
    needs("duży akumulator",[27,15],always(p => p.battery===2));
    needs("lewy słup",[8,9,30,14,16],always(p => p.up===4));
    needs("prawy słup",[29,8,9,30,14,16],always(p => p.down===.25));
    for (const id of way) assert(plans[id].kind==="crank" || plans[id].start,`Wiatrak, krok ${millStep(id)}: prądu wystarcza, zanim dziecko czegokolwiek dotknie`);
    assert(plans[28].start==="heat 0" && plans[29].start==="fuse 0","Pierwsze plansze z linią mają zacząć od gorącego drutu i za wysokiego napięcia: "+[plans[28].start,plans[29].start]);
  }

  const zone = (page,key) => page.evaluate(key => {
    const box = scene.getBoundingClientRect(), z = zones.find(z => z.key===key);
    return z && [box.x+z.x,box.y+z.y];
  },key);
  async function crankUp(g,steps) {
    const {x,y,r,a} = await g.page.evaluate(() => { const box = scene.getBoundingClientRect(); return {x:box.x+crank.x,y:box.y+crank.y,r:.78*crank.r,a:s.rotor+Math.PI/2}; });
    await g.finger("touchStart",[x+r*Math.cos(a),y+r*Math.sin(a)]);
    for (let i=1;i<=steps && !await g.page.evaluate(() => s.won);i++) {
      await g.wait(20);
      await g.finger("touchMove",[x+r*Math.cos(a+.12*i),y+r*Math.sin(a+.12*i)]);
    }
    await g.finger("touchEnd");
  }
  async function build(g,plan) {
    for (const [key,value] of Object.entries(plan)) for (let i=0;await g.page.evaluate(key => s[key],key)!==value;i++) {
      assert(i<6,"budowla "+key+" nie daje się ustawić na "+value);
      await g.touch(await zone(g.page,key));
      await g.wait(60);
    }
  }
  async function attempt(g) {
    await g.tap("#run");
    for (let i=0;i<60 && await g.page.evaluate(() => s.running);i++) await g.wait(200);
  }
  async function supply(g,id) {
    if (plans[id].kind==="crank") {
      if (id===2) {
        await crankUp(g,20);
        await g.touch(await zone(g.page,"coil"));
      }
      await crankUp(g,260);
    } else {
      await build(g,plans[id].good[0].plan);
      await attempt(g);
    }
  }

  // ————— Trasy, zapisy i listy —————
  async function route(game,ids,size,all,isPractice,play) {
    const at = id => all.indexOf(id)+1, before = all.slice(0,at(ids[0])-1);
    await using(game,before.length ? {level:before.at(-1),lang:"pl",done:before,hints:{}} : null,size,async g => {
      for (const id of ids) {
        const now = g.actions("level_start").at(-1);
        assert(now.level===id && now.step===at(id) && now.practice===isPractice(id) && now.scored===!isPractice(id),"zamiast planszy "+id+" jest "+JSON.stringify(now));
        assert(await g.page.textContent("#levels")===at(id)+"/"+all.length,"licznik: "+await g.page.textContent("#levels"));
        await play(g,id);
        const result = g.events.levels.at(-1);
        assert(await g.page.evaluate(() => s.won) && result?.level===id && result.success && !result.mistakes,"po dobrym rozwiązaniu: "+JSON.stringify(result)+" "+await g.page.textContent("#say"));
        if (id!==ids.at(-1)) await goNext(g.page,"#next");
      }
      if (ids.at(-1)===all.at(-1)) {
        await goNext(g.page,"#next");
        assert(await g.page.textContent("#levels")==="🛠️","po całej trasie nie otwiera się wolna zabawa: "+await g.page.textContent("#levels"));
      }
      assert(JSON.parse(g.stateBox.raw).done.join()===[...before,...ids].join(),"zapis po trasie: "+g.stateBox.raw);
    });
  }

  // Za słaby magnes podrywa ładunek, ale go nie unosi, a cztery baterie przepalają bezpiecznik w połowie drogi.
  const trials = () => using(YARD,{level:20,lang:"pl",done:path.filter(id => ![20,23].includes(id)),hints:{23:1}},PHONE,async g => {
    const {page,touch,wait} = g;
    await touch(await magnet(page));
    const pull = await page.evaluate(() => s.fall?.pull);
    assert(pull>.4 && pull<1 && await page.evaluate(() => s.message)==="weak","Jedna bateria: "+pull);
    await wait(900);
    await solve(g,20);
    assert(g.events.levels.at(-1).mistakes===1,"Jedna nieudana próba: "+JSON.stringify(g.events.levels.at(-1)));
    await goNext(page,"#next");
    assert(await page.evaluate(() => level)===23 && await page.textContent("#hint")==="💡1","Zużyta podpowiedź wróciła");
    await touch(await magnet(page));
    await carry(g);
    assert(await page.evaluate(() => s.message)==="hot","Cztery baterie nie przepaliły bezpiecznika");
    await until(g,() => !s.fall && !s.smoke && s.heat<.5);
    const back = await magnet(page), load = await spot(page,() => [s.x*W,lowY()]);
    await g.drag(back,[(back[0]+load[0])/2,back[1]],[load[0],back[1]],load);
    await until(g,() => Math.abs(s.mx-s.x)<.01 && !s.height);
    await solve(g,23);
    assert(JSON.parse(g.stateBox.raw).hints[23]===1,"Podpowiedzi: "+g.stateBox.raw);
  });
  // Na planszy „zobacz” okna jaśnieją zaraz po dotknięciu wiatraka, a na ocenianej dopiero próba pokazuje, czy prądu wystarcza.
  const glimpse = () => using(MILL,{level:3,lang:"pl",done:way.filter(id => id!==3 && id!==20),hints:{}},PHONE,async g => {
    const used = () => g.page.evaluate(() => $("meters").children[1].lastElementChild.textContent);
    const before = await used();
    await build(g,plans[3].good[0].plan);
    assert(before==="⚡ 0" && await used()==="⚡ 1","Dłuższe łopaty nie rozjaśniły okien od razu: "+before+" i "+await used());
    await attempt(g);
    await goNext(g.page,"#next");
    await build(g,plans[20].good[0].plan);
    assert(await used()==="⚡ 0","Oceniana plansza pokazuje wynik przed próbą: "+await used());
    await attempt(g);
    assert(g.events.levels.map(l => l.level).join()==="3,20","Wygrane: "+JSON.stringify(g.events.levels));
  });
  // Za wysokie napięcie: ochrona domków odcina prąd, a po obniżeniu na prawym słupie światło wraca.
  const surge = () => using(MILL,{level:29,lang:"pl",done:way.filter(id => id!==29),hints:{}},PHONE,async g => {
    await attempt(g);
    assert(await g.page.evaluate(() => s.fault)==="fuse" && g.actions("shortfall").at(-1).failed,"Za wysokie napięcie przeszło");
    await supply(g,29);
    assert(g.events.levels.at(-1).success && g.events.levels.at(-1).mistakes===1,"Po obniżeniu napięcia: "+JSON.stringify(g.events.levels.at(-1)));
  });

  // Druga podpowiedź mówi co innego niż pierwsza, a wolny strumień chwali tylko tam, gdzie z nim da się wygrać.
  const clues = () => Promise.all([[YARD,path.filter(id => yard.missions[id].clue),"start","s.message"],[MILL,way,"load","message"]].map(([game,ids,open,line]) =>
    using(game,null,PHONE,async g => {
      for (const id of ids) {
        const said = [];
        await g.page.evaluate(`${open}(${id})`);
        for (let i=0;i<2;i++) { await g.tap("#hint"); said.push(await g.page.evaluate(line)); }
        assert(said[0]!==said[1] && await g.page.evaluate(keys => keys.every(key => LINES.pl[key] && LINES.en[key]),said),"podpowiedzi: "+said);
        if (said.includes("h7")) assert(plans[id].good.some(({plan}) => [2,3].includes(plan.gate)),"żarówka chwali wolny strumień, a wygrywa tylko szybki");
      }
    })));
  // Dawny zapis z 16 planszami: nic nie ginie, zużyte podpowiedzi zostają, a gra po kolei pokazuje to, co nowe.
  const oldSave = (game,all,play,first,used) => using(game,{courseSig:"16:lq4y9c",level:16,lang:"pl",done:OLD,hints:{[used]:2},hintsAtWin:{}},NARROW,async g => {
    assert(g.events.course.join()==="16,"+all.length,"rodzic widzi "+g.events.course);
    for (const id of first) {
      assert(g.actions("level_start").at(-1).level===id,"dawny zapis prowadzi na "+g.actions("level_start").at(-1).level+" zamiast "+id);
      await play(g,id);
      await goNext(g.page,"#next");
    }
    const {done,hints} = JSON.parse(g.stateBox.raw);
    assert(done.length===16+first.length && hints[used]===2,"dawny zapis po nowych planszach: "+g.stateBox.raw);
    await g.tap("#levels");
    await g.tap(`#grid button[aria-label^="${all.indexOf(used)+1} "]`);
    assert(g.actions("level_start").at(-1).level===used && await g.page.textContent("#hint")==="💡0","plansza "+used+" odnowiła podpowiedzi");
    await g.tap("#levels");
    await g.tap("#grid .chapter:last-child button");
    const lab = g.actions("level_start").at(-1);
    assert(lab.level===17 && lab.scored===false && !("step" in lab),"wolna zabawa: "+JSON.stringify(lab));
  });
  const list = (game,all,size,canvas) => using(game,{level:7,lang:"pl",done:all.filter(id => id!==21),hints:{}},size,async g => {
    assert(!await misfits(g.page,"header button, main button"),"przyciski na "+size+": "+await misfits(g.page,"header button, main button"));
    if (canvas) {
      const lost = [];
      for (const id of all) {
        await g.page.evaluate(id => load(id),id);
        await g.wait(40);
        const off = await g.page.evaluate(() => zones.filter(z => z.x-z.w/2<-9 || z.x+z.w/2>W+9 || z.y-z.h/2<0 || z.y+z.h/2>H+20 || zones.find(o => Math.abs(z.x-o.x)<=o.w/2 && Math.abs(z.y-o.y)<=o.h/2)!==z).map(z => z.key+" "+[z.x,z.y,z.w,z.h].map(Math.round)));
        if (off.length && id>2) lost.push(id+" ("+off+")");
      }
      assert(!lost.length,"budowle poza kadrem albo jedna pod drugą na "+size+": "+lost.join(", "));
    }
    await g.tap("#levels");
    const labels = await g.page.evaluate(() => [...document.querySelectorAll("#grid button")].map(b => b.textContent));
    assert(labels.slice(0,-1).join()===all.map((id,i) => i+1+(id===21 ? "" : " ✓")).join(),"lista: "+labels);
    assert(!await misfits(g.page,"dialog button"),"lista na "+size+": "+await misfits(g.page,"dialog button"));
  });

  cranes();
  towns();
  const split = ids => SCREENS.map((size,i) => [size,ids.slice(Math.ceil(i*ids.length/3),Math.ceil((i+1)*ids.length/3))]);
  await Promise.all(split(path).map(([size,ids]) => route(YARD,ids,size,path,practice,solve)));
  await Promise.all(split(way).map(([size,ids]) => route(MILL,ids,size,way,id => mill.practice.includes(id),supply)));
  await Promise.all([trials(),glimpse(),surge(),clues(),oldSave(YARD,path,solve,[18,19,20,21],8),oldSave(MILL,way,supply,[18,19,20],14)]);
  await Promise.all(SCREENS.flatMap(size => [list(YARD,path,size),list(MILL,way,size,true)]));
  const tight = Math.min(...path.flatMap(id => (boards[id].loads||[]).map(l => l.left)));
  return path.length+" zadań dźwigu i "+way.length+" elektrowni palcem; do bezpiecznika zostaje co najmniej "+tight.toFixed(1)+" s, najtrudniejszy plan to 1 z "+Math.max(...way.map(id => Math.round(1/(plans[id].share||1))));
}
