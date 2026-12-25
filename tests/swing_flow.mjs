// „Wahadło i Przesyłka” oraz „Wynalazki Misia”: każda rzecz najpierw osobno, a dopiero potem razem.
// Okna na przecięcie liny i zapas przy ustawianiu części liczy tu fizyka samej gry, chwila po chwili i część po części.
// Obie trasy przechodzi prawdziwy palec, a zegar stoi i rusza tylko na polecenie testu.
import {gentleCurve} from "./curve.mjs";
import {NARROW,PHONE,SCREENS,playground} from "./finger.mjs";

// Działa w stronie „Wahadła”. Dla każdej planszy: którą linę ciąć, kiedy i jak długo trwa dobra chwila (w sekundach na ekranie).
function timetable() {
  const EVERY = 6, copy = s => ({...s,p:{...s.p},ropes:s.ropes.map(r => ({...r}))});
  const land = s => {
    const before = s.caught;
    while (s.phase==="moving" && !s.ropes.length) step(s);
    return s.phase==="moving" && s.caught>before ? "caught" : s.phase;
  };
  // Wszystkie chwile cięcia w pierwszych dwóch wychyleniach. Po złapaniu przez magnes to samo od nowa.
  function look(s,pace) {
    const period = 2.16*Math.PI*Math.sqrt(s.ropes[0].l/G), now = copy(s), all = [];
    for (let i=0;i*DT<2*period;i++) {
      if (i%EVERY===0) { const t = copy(now); cut(t,0); all.push({at:i*DT,x:now.p.x,end:land(t),after:t}); }
      step(now);
    }
    const spans = kind => {
      const found = [];
      all.forEach((e,i) => { if (e.end===kind) (all[i-1]?.end===kind ? found.at(-1) : found[found.push([])-1]).push(e); });
      return found.map(list => ({length:list.length*EVERY*DT/pace,start:list[0].at,middle:list[list.length>>1]})).sort((a,b) => b.length-a.length);
    };
    const share = kind => all.filter(e => e.end===kind).length/all.length, won = spans("win")[0];
    if (won) return {cuts:[{at:won.middle.at,x:won.middle.x}],window:won.length,blind:share("win")};
    const plan = {window:0,blind:0,cuts:[]};
    // Magnes łapie w kilku chwilach. Z każdej, która trwa dłużej niż mgnienie, musi być droga dalej.
    for (const c of spans("caught").filter(c => c.start<period && c.length>.2)) {
      const next = look(c.middle.after,pace), window = Math.min(c.length,next.window);
      plan.trap ||= next.trap || next.window<.4;
      if (window>plan.window) Object.assign(plan,{window,blind:share("caught")*next.blind,cuts:[{at:c.middle.at},...next.cuts]});
    }
    return plan;
  }
  const start = (n,second,change) => { const c = setup(n,second); change?.(c); return simulation(n,c); };
  function solve(n,second,change) {
    const s = start(n,second,change), pace = paceOf(n);
    if (s.ropes.length<2) return look(s,pace);
    const tries = [0,1].map(rope => { const t = copy(s); cut(t,rope); return {...look(t,pace),rope}; });
    const best = tries.reduce((a,b) => b.window>a.window ? b : a);
    return {...best,blind:best.blind/2,wrong:Math.min(...tries.map(t => t.window))};
  }
  // Bot o stałym rytmie: nie patrzy, tylko tnie zawsze po tylu samo sekundach, także po złapaniu przez magnes.
  function steady(n,seconds) {
    return (missions[n-1].second ? [false,true] : [false]).every(second => {
      const s = start(n,second);
      if (s.ropes.length>1) cut(s,0);
      do { for (let t=0;t<seconds*paceOf(n);t+=DT) step(s); cut(s,0); } while (land(s)==="caught");
      return s.phase==="win";
    });
  }
  const steadiest = Math.max(...Array.from({length:80},(_,i) => PATH.filter(n => steady(n,i/10)).length));
  const plans = Object.fromEntries(PATH.map(n => {
    const mission = missions[n-1], plan = solve(n);
    if (mission.other) {
      const far = solve(n,false,c => { c.x = mission.other; });
      return [n,{...far,hook:true,wrong:plan.window}];
    }
    // Bez nowej rzeczy plansza nie daje się wygrać: ani obok trampoliny, ani obok magnesu.
    const without = kind => solve(n,false,c => { if (kind==="magnets") c.magnets = []; else c.blocks = c.blocks.filter(b => b.kind!==kind); }).window;
    if (mission.magnets) plan.wrong = without("magnets");
    if (mission.blocks?.some(b => b.kind==="rubber")) plan.wrong = Math.max(plan.wrong||0,without("rubber"));
    if (mission.lid) plan.wrong = without("switch");
    if (mission.second) { plan.second = solve(n,true); plan.window = Math.min(plan.window,plan.second.window); plan.blind *= plan.second.blind; }
    return [n,plan];
  }));
  return {plans,steadiest};
}

// Działa w stronie „Wynalazków”. Ile ustawień wygrywa: dokładnych, na oko i zupełnie przypadkowych.
function workbench() {
  let seed = 11;
  const random = () => (seed = seed*48271%2147483647)/2147483647;
  const bell = spread => spread*Math.sqrt(-2*Math.log(1-random()))*Math.cos(2*Math.PI*random());
  function rings(design) {
    const m = createMachine(design);
    while (!m.won && m.ticks<1200 && !(m.balls.every(b => b.lost) && !m.tiles.some(p => p.omega) && !m.rails.some(p => p.kind==="lever" && Math.abs(p.omega)>.01))) step(m);
    return m.won;
  }
  const done = p => p.target ? {...p,...p.target} : p;
  const inside = (p,x,y) => { const q = {...p}; if (!p.pin) place(q,x,y); return q; };
  const about = (p,far,turn) => p.target ? inside({...p,x:p.target.x,y:p.target.y,a:p.target.a+(p.a===p.target.a ? 0 : bell(turn))},p.target.x+bell(far),p.target.y+bell(far)) : p;
  const anywhere = p => p.free ? inside({...p,a:turns(p) ? 360*random()-180 : p.a},W*random(),H*random()) : p;
  const rate = (n,make) => { let won = 0; for (let i=0;i<n;i++) won += rings(make()); return won/n; };
  return Object.fromEntries(PATH.map(n => {
    const board = layout(n);
    seed = 11;
    return [n,{start:rings(board),solved:rings(board.map(done)),needed:board.map((p,i) => p.target ? !rings(board.map((q,j) => i===j ? q : done(q))) : null),
      near:rate(60,() => board.map(p => about(p,20,8))),rough:rate(160,() => board.map(p => about(p,45,20))),blind:rate(60,() => board.map(anywhere)),
      kinds:board.map(p => p.kind),free:board.filter(p => p.free).map(p => ({kind:p.kind,still:!!p.still,pin:!!p.pin,turned:!!p.target && p.target.a!==p.a})),
      bells:board.filter(p => p.kind==="bell").length}];
  }));
}

export async function swingFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const {using,misfits} = playground(browser,{attachKidsEnv,startGame,assert});

  // ————— Wahadło —————
  const POST = "wahadlo-przesylka";
  const post = await using(POST,null,PHONE,({page}) => page.evaluate(`({...(${timetable})(),path:PATH,chapters:CHAPTERS,practice:PRACTICE,missions,lab:LAB})`));
  const {plans,path} = post, stepOf = id => path.indexOf(id)+1, mission = id => post.missions[id-1];
  assert(path.length===35 && new Set(path).size===35 && !path.includes(post.lab) && Array.from({length:16},(_,i) => i+1).every(id => path.includes(id)),"Trasa Wahadła zgubiła dawną planszę: "+path);

  function curve() {
    const rock = m => m.blocks?.some(b => b.kind==="rock"), kind = (m,...kinds) => m.blocks?.some(b => kinds.includes(b.kind));
    gentleCurve(assert,"Wahadło",post.chapters.map(ids => ids.map(id => ({id,...mission(id)}))),{
      // Druga paczka otwiera finał: leci tak samo jak pierwsza.
      fewer:{wagonik:2,szkło:2,belka:2,przycisk:2,"dwie paczki":1},
      uses:m => [m.tilt && "huśtawka",rock(m) && "skała",m.other && "drugi hak",m.left && "dwie liny",kind(m,"rubber") && "trampolina",m.travel && "wagonik",
        (m.glass || m.second?.glass) && "szkło",m.magnets && "magnes",m.wind && "wiatr",kind(m,"wood","wall") && "belka",m.lid && "przycisk",m.second && "dwie paczki"],
      effort:({id}) => +(1/Math.min(1,plans[id].window)).toFixed(1)   // cała sekunda i dłużej to tak samo łatwo
    });
    for (const id of path) {
      const {window,wrong,blind,trap} = plans[id], practice = post.practice.includes(id), at = "Wahadło, krok "+stepOf(id)+" (plansza "+id+"): ";
      assert(window>=.4,at+"dobra chwila na cięcie trwa "+window.toFixed(2)+" s");
      assert(!trap,at+"magnes łapie paczkę w chwili, z której nie da się już trafić");
      assert(!wrong,at+"da się wygrać bez nowej rzeczy albo drugą liną");
      assert(practice===blind>.3,at+"cięcie na ślepo wygrywa w "+Math.round(100*blind)+"% prób, a plansza "+(practice ? "nie jest" : "jest")+" oceniana");
    }
    assert(post.steadiest<path.length/2,"Cięcie zawsze po tym samym czasie wygrywa "+post.steadiest+" plansz z "+path.length);
    return Math.min(...path.map(id => plans[id].window));
  }

  // Środek liny albo miejsce świata gry na ekranie.
  const spot = (page,at) => page.evaluate(at => {
    const box = canvas.getBoundingClientRect(), [x,y] = typeof at==="number" ? [(sim.ropes[at].x+sim.p.x)/2,(sim.ropes[at].y+sim.p.y)/2] : at;
    return [box.x+ox+x*scale,box.y+oy+y*scale];
  },at);
  const phase = page => page.evaluate(() => sim.phase);
  async function fly({page,wait},caught = 0) {
    for (let i=0;i<40 && await page.evaluate(caught => sim.phase==="moving" && sim.caught===caught,caught);i++) await wait(200);
  }
  async function deliver(g,id) {
    const {page,wait,touch} = g, plan = plans[id], pace = await page.evaluate(id => paceOf(id),id);
    if (plan.hook) await touch(await spot(page,[mission(id).other,60]));
    for (const part of plan.second ? [plan,plan.second] : [plan]) {
      if (part.rope!==undefined) await touch(await spot(page,part.rope));
      for (const [i,{at}] of part.cuts.entries()) {
        await wait(1000*at/pace);
        const [x,y] = await spot(page,0);
        // Co druga plansza: machnięcie w poprzek liny zamiast stuknięcia.
        if (id%2) await touch([x,y]); else await g.drag([x-45,y],[x-20,y],[x,y],[x+45,y]);
        await fly(g,i);
      }
    }
  }
  async function route(size,ids) {
    const before = path.slice(0,stepOf(ids[0])-1);
    await using(POST,before.length ? {level:before.at(-1),lang:"pl",done:before,hints:{}} : null,size,async g => {
      for (const id of ids) {
        const now = g.actions("level_start").at(-1), practice = post.practice.includes(id);
        assert(now.level===id && now.step===stepOf(id) && now.practice===practice && now.scored===!practice,"Wahadło: zamiast planszy "+id+" jest "+JSON.stringify(now));
        assert(await g.page.textContent("#levels")===stepOf(id)+"/35","Licznik planszy "+id+": "+await g.page.textContent("#levels"));
        await deliver(g,id);
        const result = g.events.levels.at(-1);
        assert(await phase(g.page)==="win" && result?.level===id && result.success && !result.mistakes,"Plansza "+id+" po dobrym cięciu: "+await phase(g.page)+" "+JSON.stringify(result));
        if (id!==ids.at(-1)) await goNext(g.page,"#run");
      }
      assert(JSON.parse(g.stateBox.raw).done.join()===[...before,...ids].join(),"Zapis Wahadła po trasie: "+g.stateBox.raw);
    });
  }

  // Haki, części i cały kosz są w kadrze, a haki nie chowają się pod strzałką launchera.
  const hidden = page => page.evaluate(() => {
    const at = [], hooks = [], add = (x,half,y) => at.push([x-half,y],[x+half,y]);
    for (const part of [m,missions[n-1].second].filter(Boolean)) {
      for (const x of [part.x,part.left,part.other]) if (x) { add(x,20,60); if (part===m) hooks.push([x-20,60],[x+20,60]); }
      for (const b of part.blocks||[]) add(b.x,b.w/2,b.y);
      for (const a of part.magnets||[]) add(a.x+a.dx,a.r||38,a.y+a.dy);
      add(part.goal[0],rim(part)+Math.abs(part.travel||0),part.goal[1]+30);
    }
    const {left,top} = canvas.getBoundingClientRect(), seen = ([x,y]) => [ox+x*scale,oy+y*scale].map(Math.round);
    return [...at.map(seen).filter(([x,y]) => x<0 || x>w || y<0 || y>h),...hooks.map(seen).filter(([x,y]) => x+left<68 && y+top<56)].join(" ");
  });

  // Trzy pudła: gra zwalnia i daje nożyczki. Dotknięte miejsce na łuku działa tak samo, choć paczka mija je najpierw w złą stronę.
  const scissors = () => using(POST,{level:20,lang:"pl",done:path.filter(id => id!==20),hints:{20:1}},PHONE,async g => {
    const {page,wait,touch,tap} = g, {at,x} = plans[20].cuts[0];
    for (let i=0;i<3;i++) {
      const [a,b] = await spot(page,0);
      if (!i) {
        const quiet = await page.evaluate(() => noises);
        await touch([a+70,b]);
        assert((await page.evaluate(() => [sim.ropes.length,noises])).join()===[1,quiet+1].join(),"Dotknięcie z dala od liny powinno tylko świsnąć");
      }
      await touch([a+23,b]);
      assert(await page.evaluate(() => sim.ropes.length)===0,"Dotknięcie tuż obok liny nie przecina jej");
      await fly(g);
      assert(await phase(page)==="miss" && g.actions("mistake").at(-1).failed,"Cięcie na starcie miało nie trafić");
      await tap("#run");
    }
    assert(await page.isVisible("#auto"),"Po trzech pudłach nie ma nożyczek");
    await tap("#auto");
    const {hook,l} = await page.evaluate(() => ({hook:[c.x,c.y],l:c.l}));
    await touch(await spot(page,[x,hook[1]+Math.sqrt(l*l-(x-hook[0])**2)]));
    await wait(at*2000/.26);
    const state = await phase(page), done = g.actions("cut").at(-1);
    assert(g.actions("cut").length===4 && done.assisted && state==="win","Nożyczki ustawione na dobre miejsce: "+JSON.stringify(done)+" "+state);
    assert(JSON.parse(g.stateBox.raw).hints[20]===1,"Zużyta podpowiedź wróciła: "+g.stateBox.raw);
  });

  // Dawny zapis z 16 planszami: nic nie ginie, a gra po kolei pokazuje to, co nowe. Na końcu wolna pracownia.
  const oldPost = () => using(POST,{courseSig:"16:lq4y9c",level:16,lang:"pl",done:Array.from({length:16},(_,i) => i+1),hints:{3:2},hintsAtWin:{}},NARROW,async g => {
    assert(g.events.course.join()==="16,35","Rodzic widzi "+g.events.course);
    const spoken = g.events.speaks.length;
    for (const id of [18,19,20,21]) {
      assert(await g.page.evaluate(() => n)===id,"Dawny zapis prowadzi na "+await g.page.evaluate(() => n)+" zamiast "+id);
      await deliver(g,id);
      await goNext(g.page,"#run");
    }
    const goals = g.events.speaks.slice(spoken).map(s => s.text).filter(text => text==="Traf paczką do kosza." || text==="Kiedy paczka trafi do kosza?");
    assert(goals.join("|")==="Kiedy paczka trafi do kosza?","Lektor powtarza ten sam cel: "+goals);
    const {done,hints} = JSON.parse(g.stateBox.raw);
    assert(done.length===20 && hints[3]===2 && await g.page.evaluate(() => n)===22,"Dawny zapis po czterech nowych: "+g.stateBox.raw);
    // Palec minął linę: na chwilę widać na niej kółko, w które trzeba trafić.
    const ring = () => g.page.evaluate(() => {
      const {data} = ctx.getImageData(0,0,canvas.width,canvas.height);
      let dots = 0;
      for (let i=0;i<data.length;i+=4) dots += data[i]===253 && data[i+1]===172 && data[i+2]===10;
      return dots;
    });
    const seen = [await ring()], [a,b] = await spot(g.page,0);
    await g.touch([a+70,b]);
    for (const ms of [50,1000]) { await g.wait(ms); seen.push(await ring()); }
    assert(seen[1]>seen[0]+20 && seen[2]<seen[1]/2,"Kółko na linie po dotknięciu obok: "+seen);
    await g.tap("#levels");
    await g.tap("#picker button:last-child");
    const lab = g.actions("level_start").at(-1);
    assert(lab.level===17 && lab.mode==="sandbox" && lab.scored===false && !("step" in lab),"Wolna pracownia: "+JSON.stringify(lab));
  });
  const postList = size => using(POST,{level:7,lang:"pl",done:path.filter(id => id!==30),hints:{}},size,async g => {
    assert(!await misfits(g.page,"main button"),"Wahadło na "+size+": "+await misfits(g.page,"main button"));
    const cropped = [];
    for (const id of path) {
      await g.page.evaluate(id => loadLevel(id),id);
      const lost = await hidden(g.page);
      if (lost) cropped.push(id+" ("+lost+")");
    }
    assert(!cropped.length,"Wahadło na "+size+", poza kadrem albo pod strzałką: "+cropped.join(", "));
    await g.tap("#levels");
    const list = await g.page.evaluate(() => [...document.querySelectorAll("#picker button")].map(b => b.textContent));
    assert(list.slice(0,-1).join()===path.map((id,i) => i+1+(id===30 ? "" : " ✓")).join(),"Lista Wahadła: "+list);
    assert(!await misfits(g.page,"#pickerOverlay button"),"Lista Wahadła na "+size+": "+await misfits(g.page,"#pickerOverlay button"));
  });

  // ————— Wynalazki —————
  const BEAR = "wynalazki-misia";
  const shop = await using(BEAR,null,PHONE,({page}) => page.evaluate(`({boards:(${workbench})(),path:PATH,chapters:CHAPTERS,practice:PRACTICE})`));
  const {boards} = shop, way = shop.path, bearStep = id => way.indexOf(id)+1;
  assert(way.length===31 && new Set(way).size===31 && !way.includes(17) && Array.from({length:16},(_,i) => i+1).every(id => way.includes(id)),"Trasa Wynalazków zgubiła dawną planszę: "+way);

  function machines() {
    const has = (b,...kinds) => kinds.some(kind => b.kinds.includes(kind));
    gentleCurve(assert,"Wynalazki",shop.chapters.map(ids => ids.map(id => boards[id])),{
      fewer:{przesuwanie:1,domino:2,wiatrak:2,"dwa dzwonki":2,rura:2,zapadnia:2,"zbędna część":2},
      uses:b => {
        const needed = b.needed.filter(Boolean).length;
        return ["przesuwanie",b.free.some(p => p.turned) && "obracanie",has(b,"spring") && "trampolina",has(b,"domino") && "domino",has(b,"fan") && "wiatrak",
          b.bells>1 && "dwa dzwonki",has(b,"lever") && "dźwignia",has(b,"pipe") && "rura",has(b,"gate") && "zapadnia",(needed>1 || b.free.length>1 && !needed) && "dwie części",
          needed>0 && b.free.length>needed && "zbędna część",has(b,"pit") && "czarna dziura"];
      },
      effort:b => Math.round(10-10*b.rough)
    });
    for (const id of way) {
      const b = boards[id], at = "Wynalazki, krok "+bearStep(id)+" (plansza "+id+"): ", percent = x => Math.round(100*x)+"%";
      assert(!b.start && b.solved,at+(b.start ? "dzwoni sama" : "nie da się jej wygrać"));
      assert(id===10 || !b.needed.includes(false),at+"któraś część stoi tam na próżno");
      assert(b.near>=.2 && b.rough>=.06,at+"staranne ustawienie wygrywa w "+percent(b.near)+", a na oko w "+percent(b.rough)+" prób");
      assert(shop.practice.includes(id) || b.blind<.3,at+"przypadkowe ustawienie wygrywa w "+percent(b.blind)+" prób");
    }
    // Pierwsza plansza rozdziału z nową częścią udaje się zwykle za drugim razem, nawet na oko.
    for (const [id] of shop.chapters) assert(boards[id].rough>=.25,"Wynalazki: rozdział od planszy "+id+" zaczyna się za trudno, na oko "+boards[id].rough);
  }

  const onBoard = (page,at) => page.evaluate(([x,y]) => {
    const box = canvas.getBoundingClientRect();
    return [box.x+ox+x*scale,box.y+oy+y*scale];
  },at);
  // Ustawia część palcem: najpierw obrót strzałką (albo za koniec przypiętej deski), potem przesunięcie.
  async function fit(g,i) {
    const {page,touch,drag,tap} = g, part = () => page.evaluate(i => ({...design[i],at:center(design[i])}),i);
    let p = await part();
    if (!p.target) return;
    if (p.pin) {
      const end = async a => onBoard(page,[p.x+100*Math.cos(a*Math.PI/180),p.y+100*Math.sin(a*Math.PI/180)]);
      await drag(await end(0),await end(p.target.a/2),await end(p.target.a));
    } else {
      await touch(await onBoard(page,[p.at.x,p.at.y]));
      assert(await page.locator("#rotate").count()===+!(p.still || p.kind==="steel"),"Strzałka obrotu przy części "+p.kind+" na planszy "+await page.evaluate(() => level));
      for (let turns=0;p.a!==p.target.a && turns<72;turns++) { await tap("#rotate"); p = await part(); }
      const to = {...p,...p.target}, goal = await page.evaluate(p => center(p),to);
      await drag(await onBoard(page,[p.at.x,p.at.y]),await onBoard(page,[(p.at.x+goal.x)/2,(p.at.y+goal.y)/2]),await onBoard(page,[goal.x,goal.y]));
    }
    const now = await part();
    assert(Math.hypot(now.x-p.target.x,now.y-p.target.y)<3 && Math.abs(now.a-p.target.a)<3,"Część "+p.kind+" stoi w "+[now.x,now.y,now.a]+" zamiast "+Object.values(p.target));
  }
  async function build(g) {
    for (const i of await g.page.evaluate(() => design.flatMap((p,i) => p.free ? [i] : []))) await fit(g,i);
    await g.tap("#run");
    for (let i=0;i<60 && await g.page.evaluate(() => state)==="run";i++) await g.wait(200);
    return g.page.evaluate(() => state);
  }
  async function shift(size,ids) {
    const before = way.slice(0,bearStep(ids[0])-1);
    await using(BEAR,before.length ? {level:before.at(-1),lang:"pl",done:before,stars:[],used:{}} : null,size,async g => {
      for (const id of ids) {
        const now = g.actions("level_start").at(-1), practice = shop.practice.includes(id);
        assert(now.level===id && now.step===bearStep(id) && now.practice===practice && now.scored===!practice,"Wynalazki: zamiast planszy "+id+" jest "+JSON.stringify(now));
        assert(await g.page.textContent("#levels")===bearStep(id)+"/31","Licznik planszy "+id+": "+await g.page.textContent("#levels"));
        const end = await build(g), result = g.events.levels.at(-1);
        assert(end==="won" && result?.level===id && result.success,"Plansza "+id+" po dobrym ustawieniu: "+end+" "+JSON.stringify(result));
        const {stars} = JSON.parse(g.stateBox.raw);
        assert(stars.includes(id)===[10,11,31].includes(id) || id===10,"Gwiazdka za spryt na planszy "+id+": "+stars);
        if (id!==ids.at(-1)) await goNext(g.page,"#next");
      }
      assert(JSON.parse(g.stateBox.raw).done.join()===[...before,...ids].join(),"Zapis Wynalazków po trasie: "+g.stateBox.raw);
    });
  }
  const oldBear = () => using(BEAR,{courseSig:"16:lq4y9c",level:16,lang:"pl",done:Array.from({length:16},(_,i) => i+1),stars:[10],used:{7:2},hintsAtWin:{}},NARROW,async g => {
    assert(g.events.course.join()==="16,31","Rodzic widzi "+g.events.course);
    for (const id of [18,19,20]) {
      assert(await g.page.evaluate(() => level)===id,"Dawny zapis Wynalazków prowadzi na "+await g.page.evaluate(() => level)+" zamiast "+id);
      await build(g);
      await goNext(g.page,"#next");
    }
    const {done,stars,used} = JSON.parse(g.stateBox.raw);
    assert(done.length===19 && stars.join()==="10" && used[7]===2 && await g.page.evaluate(() => level)===21,"Dawny zapis Wynalazków po trzech nowych: "+g.stateBox.raw);
    await g.tap("#levels");
    await g.tap("#choices button:last-child");
    const lab = g.actions("level_start").at(-1);
    assert(lab.level===17 && lab.scored===false && !("step" in lab),"Warsztat: "+JSON.stringify(lab));
  });
  const bearList = size => using(BEAR,{level:7,lang:"pl",done:way.filter(id => id!==30),stars:[10],used:{}},size,async g => {
    assert(!await misfits(g.page,".app button"),"Wynalazki na "+size+": "+await misfits(g.page,".app button"));
    await g.tap("#levels");
    const list = await g.page.evaluate(() => [...document.querySelectorAll("#choices button")].map(b => b.textContent+(b.matches(".done") ? "✓" : "")));
    assert(list.slice(0,-1).join()===way.map((id,i) => i+1+(id===10 ? "★" : "")+(id===30 ? "" : "✓")).join(),"Lista Wynalazków: "+list);
    assert(!await misfits(g.page,"#picker button"),"Lista Wynalazków na "+size+": "+await misfits(g.page,"#picker button"));
  });

  const shortest = curve();
  machines();
  const split = ids => SCREENS.map((size,i) => [size,ids.slice(Math.ceil(i*ids.length/3),Math.ceil((i+1)*ids.length/3))]);
  await Promise.all(split(path).map(([size,ids]) => route(size,ids)));
  await Promise.all(split(way).map(([size,ids]) => shift(size,ids)));
  await Promise.all([scissors(),oldPost(),oldBear(),...SCREENS.flatMap(size => [postList(size),bearList(size)])]);
  return path.length+" przesyłek i "+way.length+" maszyn palcem, najkrótsza dobra chwila "+shortest.toFixed(2)+" s, na oko najtrudniej "+
    Math.round(100*Math.min(...way.map(id => boards[id].rough)))+"%";
}
