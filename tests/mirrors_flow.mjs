// „Lustra i peryskop”, plansze od 17: niezależny model odbić, gra na ślepo, cała trasa prawdziwym dotykiem,
// zapis sprzed rozbudowy, żarówka, lista i umiar lektora.
import fs from "node:fs";
import vm from "node:vm";

const GAME = new URL("../kids-library/games/lustra-i-peryskop/", import.meta.url);
const LAB = 16;
const START = {x:0, 1:15, 2:165, 3:15};
const ANGLES = Array.from({length:12},(_,i) => 15*i);

// Własny odczyt mapek i własne odbicia: kąt po odbiciu to dwa kąty lustra minus kąt światła.
const CHAPTERS = vm.runInNewContext(fs.readFileSync(new URL("boards.js",GAME),"utf8")+";CHAPTERS");
const BOARDS = CHAPTERS.flatMap(({from,after,boards},chapter) => boards.map((map,k) => {
  const rows = map.split(" "), cells = rows.map(row => row.replace(">","")).join("");
  const find = signs => [...signs].flatMap(sign => [...cells].flatMap((s,c) => s===sign ? [c] : []));
  const board = {id:from+k, chapter, after, map, cells, lamp:rows.findIndex(row => row[0]===">"), goals:find("KSLRN"), tips:find("x123")};
  board.kinds = board.tips.map(c => cells[c]);
  board.free = [...cells].flatMap((s,c) => ".x123".includes(s) ? [c] : []);
  board.walls = find("#").flatMap(c => {
    const [x,y] = at(c), box = [x-24,y-24,x+24,y+24];
    // Sąsiednie mury stykają się, więc światło nie przejdzie między nimi.
    return [box, ...c%5<4 && cells[c+1]==="#" ? [[x,y-24,x+60,y+24]] : [], ...cells[c+5]==="#" ? [[x-24,y,x+24,y+60]] : []];
  });
  board.fixed = [...cells].flatMap((s,c) => /[a-l]/.test(s) ? [["f",c,15*"abcdefghijkl".indexOf(s)]] : []);
  return board;
}));
function at(c) { return [100+60*(c%5), 80+60*Math.floor(c/5)]; }

function shine(board,tools) {
  const bars = [...board.fixed,...tools].map(([kind,c,a]) => [kind,...at(c),a,25])
    .concat([..."rn"].flatMap(band => [...board.cells].flatMap((s,c) => s===band ? [[band,...at(c),90,26]] : [])));
  const lit = new Set(), corners = [], routes = [];
  const beams = [{x:64, y:80+60*board.lamp, d:0, color:"", power:1, route:[0]}];
  for (let beam; beam=beams.pop();) for (let n=0; n<48 && beam.power>.025; n++) {
    const {x,y,d} = beam, X = Math.cos(d*Math.PI/180), Y = Math.sin(d*Math.PI/180);
    let near = Math.min(X>1e-9 ? (400-x)/X : X<-1e-9 ? -x/X : 1/0, Y>1e-9 ? (370-y)/Y : Y<-1e-9 ? -y/Y : 1/0), what;
    for (const [left,top,right,bottom] of board.walls) {
      const [a,b] = Math.abs(X)<1e-9 ? x>left && x<right ? [-1/0,1/0] : [1/0,1/0] : [(left-x)/X,(right-x)/X].sort((p,q) => p-q);
      const [p,q] = Math.abs(Y)<1e-9 ? y>top && y<bottom ? [-1/0,1/0] : [1/0,1/0] : [(top-y)/Y,(bottom-y)/Y].sort((p,q) => p-q);
      const enter = Math.max(a,p);
      if (enter<Math.min(b,q) && enter>1e-6 && enter<near) near = enter, what = null;
    }
    for (const c of board.goals) {
      const [gx,gy] = at(c), along = (gx-x)*X+(gy-y)*Y, side = (gx-x)*Y-(gy-y)*X;
      if (along>0 && Math.abs(side)<23 && along-Math.sqrt(23*23-side*side)<near) near = along-Math.sqrt(23*23-side*side), what = c;
    }
    for (const bar of bars) {
      const [,bx,by,a,half] = bar, A = Math.cos(a*Math.PI/180), B = Math.sin(a*Math.PI/180), cross = X*B-Y*A;
      if (Math.abs(cross)<1e-9) continue;
      const t = ((bx-x)*B-(by-y)*A)/cross, s = ((bx-x)*Y-(by-y)*X)/cross;
      if (t>1e-6 && t<near && Math.abs(s)<=half) near = t, what = bar;
    }
    beam.x += near*X;
    beam.y += near*Y;
    if (typeof what==="number") {
      if (["","r","n"]["KSLRN".indexOf(board.cells[what])-2]===beam.color || "KSL".includes(board.cells[what])) lit.add(what), routes.push(beam.route.join(">"));
      break;
    }
    if (!what) break;
    const glass = "rn".includes(what[0]);
    if (glass && beam.color && beam.color!==what[0]) break;
    corners.push([beam.x,beam.y]);
    if (glass) {
      beam.color = what[0];
      continue;
    }
    if (what[0]==="x") {
      beam.power /= 2;
      beams.push({...beam, route:[...beam.route]});
    }
    beam.d = ((2*what[3]-d)%360+360)%360;
    beam.route.push(beam.d);
  }
  return {won:lit.size===board.goals.length, lit, corners, routes};
}
const wins = (board,tools) => shine(board,tools).won;

// Każde ustawienie przyrządów: wolne pola × kąty. Jednakowych luster nie zamieniamy miejscami.
function* settings(board,kinds,{fields=() => board.free, angles=() => ANGLES} = {},placed=[]) {
  const i = placed.length, kind = kinds[i], same = placed.findLast(([k]) => (k==="x")===(kind==="x"));
  if (i===kinds.length) return yield placed;
  for (const c of fields(i)) {
    if (placed.some(p => p[1]===c) || same && fields(i)===board.free && c<same[1]) continue;
    for (const a of angles(i)) yield* settings(board,kinds,{fields,angles},[...placed,[kind,c,a]]);
  }
}
const some = (list,test) => { for (const item of list) if (test(item)) return item; };
const solved = board => some(settings(board,board.kinds,{fields:i => [board.tips[i]]}),tools => wins(board,tools));

function dice(seed) {
  return n => {
    seed = seed+0x6d2b79f5|0;
    let t = Math.imul(seed^seed>>>15,seed|1);
    t ^= t+Math.imul(t^t>>>7,t|61);
    return ((t^t>>>14)>>>0)%n;
  };
}
function scattered(board,random) {
  const left = [...board.free];
  return board.kinds.map(kind => [kind,left.splice(random(left.length),1)[0],ANGLES[random(12)]]);
}

function boardsAreSound(assert) {
  assert(BOARDS.length===45 && BOARDS.every((b,i) => b.id===17+i),"Powinno być 45 plansz o numerach 17–61");
  // Obrazek odbity w poziomej osi to dla dziecka ta sama plansza.
  const flip = map => map.split(" ").reverse().join(" ").replace(/[a-l]/g,s => "abcdefghijkl"["alkjihgfedcb".indexOf(s)]);
  const seen = BOARDS.map(b => b.map.replace(/[x123]/g,".")).map(map => [map,flip(map)].sort()[0]);
  assert(new Set(seen).size===45,"Dwie plansze są takie same albo swoim odbiciem");
  const random = dice(7), turned = route => [route,route.replace(/\d+/g,d => (360-d)%360)].sort()[0];
  let before;
  for (const board of BOARDS) {
    const {id,kinds,free,lamp} = board, one = kinds.length===1, name = "Plansza "+id;
    board.best = solved(board);
    assert(board.best,name+": pola z żarówki nie dają rozwiązania");
    // Mniej przyrządów nigdy nie wystarcza: wystarczy sprawdzić zestawy bez jednego.
    for (const less of new Set(kinds.map((_,i) => kinds.toSpliced(i,1).join("").replace(/\d/g,"1"))))
      assert(!some(settings(board,[...less]),tools => wins(board,tools)),name+": da się przejść z "+(less || "niczym"));
    assert(!some(settings(board,kinds,{angles:i => [START[kinds[i]]]}),tools => wins(board,tools)),name+": wygrywa bez obracania");
    const lane = [...free.filter(c => Math.floor(c/5)===lamp),...free];
    for (let t=0; t<60; t++) assert(!wins(board,kinds.map((k,i) => [k,[...new Set(lane)][i],ANGLES[Math.floor(t/12**i)%12]])),name+": ulega kręceniu po kolei");
    for (const a of [45,135]) for (let k=0; k<5; k++) {
      const row = kinds.map((kind,i) => [kind,5*lamp+k+i,a]);
      assert(!(row.every(([,c]) => free.includes(c)) && wins(board,row)),name+": wystarczy ustawić wszystko na skos");
    }
    let lucky = 0;
    for (let n=0; n<1000; n++) lucky += wins(board,scattered(board,random));
    assert(lucky<=(one ? 25 : 2),name+": los wygrywa "+lucky+" razy na 1000");
    const route = turned(shine(board,board.best).routes.sort().join(" i "));
    assert(before?.chapter!==board.chapter || before.route!==route,name+": ta sama droga światła co na poprzedniej");
    before = {chapter:board.chapter,route};
  }
}

export async function mirrorsFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Czas gry i lotu światła prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(width,height,state) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true}), stateBox = {raw:JSON.stringify(state)};
    let page, events, touch;
    async function enter() {
      await page?.close();
      page = await ctx.newPage();
      page.setDefaultTimeout(20000); // z zapasem na zajęty komputer
      ({events} = await attachKidsEnv(page,{stateBox}));
      await page.clock.install({time:0});
      await page.clock.pauseAt(1000);
      await page.goto("https://kids.local/lustra-i-peryskop/index.html",{waitUntil:"load"});
      await page.evaluate(() => { window.sounds=[]; KidsLab.sfx=kind => sounds.push(kind); });
      await startGame(page);
      touch = await ctx.newCDPSession(page);
      return g;
    }
    const send = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const look = () => page.evaluate(() => {
      const r = canvas.getBoundingClientRect(), on = p => [r.left+(p.x-viewX)*scale,r.top+(p.y-viewY)*scale];
      return {id:m.id, won, torch:on(powerButton()), ring:ringRadius()*scale, hints:$("btnHint").textContent,
        parts:m.parts.map(o => ({a:o.a, spot:[o.x,o.y], on:on(o)})), fields:gridY.flatMap(y => gridX.map(x => on({x,y})))};
    });
    async function drag(...path) {
      await send("touchStart",path[0]);
      for (const p of path.slice(1)) await send("touchMove",p);
      await send("touchEnd");
    }
    async function tap(selector) {
      const at = await page.evaluate(sel => {
        const el = document.querySelector(sel), r = el.getBoundingClientRect(), x = r.x+r.width/2, y = r.y+r.height/2;
        window.tapped = new Promise(done => addEventListener("click",() => done(true),{once:true,capture:true}));
        return el.offsetWidth>=44 && el.offsetHeight>=44 && el.contains(document.elementFromPoint(x,y)) ? [x,y] : null; // wciśnięty przycisk jest przez chwilę mniejszy
      },selector);
      assert(at,"Za mały albo zasłonięty przycisk "+selector);
      await page.touchscreen.tap(...at);
      assert(await Promise.race([page.evaluate(() => window.tapped),new Promise(done => setTimeout(done,10000))]),"Połknięte dotknięcie "+selector);
    }
    // Za gałkę, krótszą stroną. Lustro obrócone o pół koła odbija tak samo.
    async function turn(i,angle) {
      const {parts,ring} = await look(), {a,on} = parts[i], by = ((angle-a+90)%180+180)%180-90;
      if (by) await drag(...[0,.25,.5,.75,1].map(k => (a+by*k)*Math.PI/180).map(t => [on[0]+ring*Math.cos(t),on[1]+ring*Math.sin(t)]));
    }
    async function put(i,c) {
      const {parts,fields} = await look();
      await drag(parts[i].on,fields[c].map((v,k) => (v+parts[i].on[k])/2),fields[c]);
    }
    // Drżący palec zjeżdża z latarki o 18 px, a to dalej stuknięcie.
    async function shoot(shaky) {
      const [x,y] = (await look()).torch;
      await (shaky ? drag([x,y],[x+14,y+11]) : page.touchscreen.tap(x,y));
      await page.clock.fastForward(1400);
      return (await look()).won;
    }
    async function solve(board) {
      for (const [i,[,c,a]] of board.best.entries()) {
        await turn(i,a);
        await put(i,c);
      }
      assert(await shoot(),"Plansza "+board.id+" nie wygrywa rozwiązaniem "+JSON.stringify(board.best)+", stoi "+JSON.stringify((await look()).parts));
    }
    // Czy w pobliżu punktu sceny jest żółty piksel: ślad światła albo ramka pola z żarówki.
    const yellow = (x,y,r) => page.evaluate(([x,y,r]) => {
      const k = canvas.width/canvas.clientWidth*scale, {data} = ctx.getImageData(Math.round((x-r-viewX)*k),Math.round((y-r-viewY)*k),Math.ceil(2*r*k),Math.ceil(2*r*k));
      for (let i=0; i<data.length; i+=4) if (data[i]>190 && data[i+1]>160 && data[i+2]<150) return true;
      return false;
    },[x,y,r]);
    const g = {enter,look,drag,tap,turn,put,shoot,solve,yellow,stateBox,close:() => ctx.close(),
      get page() { return page; }, get events() { return events; },
      actions:name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}")),
      go:id => page.evaluate(id => loadMission(id),id),
      next:() => goNext(page,"#btnNext"),
      clean() {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        assert(!errors.length,errors.join(", "));
      }};
    return enter();
  }
  const upTo = n => Array.from({length:n},(_,i) => i+1);

  // Telefon z zaliczonymi dawnymi piętnastoma planszami i zużytymi podpowiedziami, w obu dawnych postaciach zapisu.
  async function oldSaves() {
    const old = {lang:"pl", route:0, courseSig:"15:b3p4g0", hintsAtWin:{}};
    const g = await open(411,840,{...old, level:15, done:upTo(15), hints:[0,0,2,0,1,0,0,0,0,0,0,0,0,0,0]});
    try {
      assert((await g.look()).id===17,"Zapis z kompletem 15 plansz otwiera planszę "+(await g.look()).id+" zamiast pierwszej nowej, 17");
      assert(await g.page.textContent("#btnLevels")==="7/60" && await g.page.evaluate(() => store.done.length)===15,"Dawne zaliczenia albo miejsce na trasie zginęły");
      for (const [id,left] of [[3,"💡0"],[5,"💡1"],[4,"💡2"],[17,"💡2"]]) {
        await g.go(id);
        assert((await g.look()).hints===left,"Plansza "+id+" po rozbudowie ma podpowiedzi "+(await g.look()).hints+" zamiast "+left);
      }
      g.stateBox.raw = JSON.stringify({...old, level:3, done:[1,2,5], hints:{3:2}});
      await g.enter();
      assert((await g.look()).id===3 && (await g.look()).hints==="💡0","Zapis z brakiem nie otworzył planszy 3 albo oddał podpowiedzi");
      assert(JSON.parse(g.stateBox.raw).done.join()==="1,2,5","Zapis zgubił zaliczone plansze: "+g.stateBox.raw);
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Światło w grze i w modelu trafia w przyrządy w tych samych punktach i zapala te same cele, także w przypadkowych ustawieniach.
  async function sameLight() {
    const g = await open(411,840,{level:17, done:upTo(6)}), random = dice(3);
    try {
      const trials = BOARDS.flatMap(board => Array.from({length:120},(_,n) => {
        const tools = n ? scattered(board,random) : board.best;
        // Połowa prób stoi na polach rozwiązania, bo tam światło odbija się najwięcej razy.
        return {board, tools:n%2 ? tools.map(([kind,,a],i) => [kind,board.tips[i],a]) : tools};
      }));
      const game = await g.page.evaluate(list => list.map(({id,tools}) => {
        const m = mission(id);
        for (const [i,[x,y,a]] of tools.entries()) Object.assign(m.parts[i],{x,y,a});
        const {won,lit,strokes} = solve(m);
        return {won, lit:lit.filter(Boolean).length, corners:strokes.slice(1).map(s => [s.p.x,s.p.y])};
      }),trials.map(({board,tools}) => ({id:board.id, tools:tools.map(([,c,a]) => [...at(c),a])})));
      const within = (some,all) => some.every(([x,y]) => all.some(p => Math.hypot(p[0]-x,p[1]-y)<.01));
      let bends = 0;
      for (const [i,{board,tools}] of trials.entries()) {
        const {won,lit,corners} = shine(board,tools), real = game[i];
        const same = real.won===won && real.lit===lit.size && within(corners,real.corners) && within(real.corners,corners);
        assert(same,"Plansza "+board.id+", "+JSON.stringify(tools)+": gra "+JSON.stringify(real)+", model "+JSON.stringify({won,lit:[...lit],corners}));
        bends = Math.max(bends,corners.length);
      }
      assert(bends>=5,"Próby porównawcze prawie się nie odbijają: "+bends);
    } finally {
      await g.close();
    }
  }

  // Rozdziały jeden po drugim, tak jak prowadzi „Dalej”. Dawne plansze są już zaliczone.
  async function route(chapters,width,height,lang="pl") {
    const stage = BOARDS.filter(b => chapters.includes(b.chapter)), rest = BOARDS.filter(b => !stage.includes(b));
    const g = await open(width,height,{lang, level:stage[0].id, done:[...upTo(15),...rest.map(b => b.id)]}), {page,events} = g;
    try {
      const known = await page.evaluate(() => Object.values(LINES[store.lang])), heard = {}, warned = [];
      let last, talk = 0;
      const said = () => { const list = events.speaks.slice(talk).map(s => s.text); talk = events.speaks.length; return list.join(" | "); };
      for (const [n,board] of stage.entries()) {
        const {id,best,kinds} = board, name = "Plansza "+id, late = n%2===1;
        assert((await g.look()).id===id,"Po planszy "+stage[n-1]?.id+" jest "+(await g.look()).id+" zamiast "+id);
        assert(await page.textContent("#btnLevels")===board.step+"/60",name+": zły numer na trasie "+await page.textContent("#btnLevels"));
        // Cel pada, gdy się zmienia, i w jednej wizycie najwyżej na dwóch planszach. Zgadza się z tym, co widać.
        const goal = await page.textContent("#say"), cue = goal!==last && (heard[goal] = (heard[goal] || 0)+1)<=2 ? goal : "";
        const topic = lang==="pl" && {K:/kryształ/, S:/skarb/, L:/statku/, KK:/oba kryształy/i, R:/kryształ|czerwony klejnot/, NR:/kolory/}[board.goals.map(c => board.cells[c]).sort().join("")];
        assert(known.includes(goal) && (!topic || topic.test(goal)) && /trzema|three/.test(goal)<=(kinds.length===3),name+" ma nie swój cel: "+goal);
        const first = said();
        assert(first===cue,name+": na wejściu lektor mówi „"+first+"” zamiast „"+cue+"”");
        last = goal;
        // Na co drugiej planszy najpierw strzał bez obracania: pudło, ślad, dźwięk, a potem poprawka na miejscu.
        if (late) {
          for (const [i,[,c]] of best.entries()) await g.put(i,c);
          assert(!await g.shoot(true) && !events.levels[n],name+": wygrywa bez obracania luster");
          const trail = await page.evaluate(() => { const s = result?.strokes.at(-1); return s && [(s.p.x+s.q.x)/2,(s.p.y+s.q.y)/2,s.len>90]; });
          assert(trail,name+": latarka nie świeci po stuknięciu drżącym palcem");
          const [x,y,long] = trail;
          assert(!long || await g.yellow(x,y,8),name+": po pudle nie widać śladu światła");
          assert(await page.evaluate(() => sounds.splice(0).includes("bump")),name+": pudło bez dźwięku");
          const again = said();
          if (again) warned.push(id);
          assert(!again || again===await page.evaluate(() => LINES[store.lang].again),name+": po pudle lektor mówi „"+again+"”");
          for (const [i,[,,a]] of best.entries()) await g.turn(i,a);
          assert(await g.shoot(),name+" nie wygrywa po poprawieniu kątów: "+JSON.stringify((await g.look()).parts));
        } else await g.solve(board);
        const result = events.levels[n];
        assert(result?.success && result.level===id && result.mistakes===+late && !result.hints,name+": zły wynik "+JSON.stringify(result));
        const praise = said();
        assert(praise ? n%3===0 && known.includes(praise) : n%3>0,name+": po wygranej lektor mówi „"+praise+"”");
        if (n<stage.length-1) await g.next();
      }
      assert(warned.length===2,"Uwaga o śladzie padła na planszach "+warned+", a miała na dwóch pierwszych");
      const {score,done} = events.progress.at(-1);
      assert(score===60 && done && await page.evaluate(() => new Set(store.done).size)===60,"Komplet plansz nie kończy trasy: "+JSON.stringify({score,done}));
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Żarówka: pokazuje pola, nie rusza przyrządów, a limit przeżywa reset i ponowne wejście. Stałe lustro nie daje się ruszyć.
  async function bulb() {
    const g = await open(360,740,{level:17, done:upTo(6)});
    try {
      const glowing = async board => {
        const list = [];
        for (const c of board.free) if (await g.yellow(at(c)[0]-28,at(c)[1]+12,3)) list.push(c);
        return list.join();
      };
      for (const id of [17,30,40,47]) {
        const board = BOARDS[id-17], {tips} = board, name = "Podpowiedź na planszy "+id;
        await g.go(id);
        const before = JSON.stringify((await g.look()).parts);
        assert(await glowing(board)==="",name+": pole świeci bez żarówki");
        await g.tap("#btnHint");
        assert(await glowing(board)===(tips.length>1 ? ""+tips[0] : ""),name+" 1 pokazuje "+await glowing(board));
        await g.tap("#btnHint");
        const both = [...new Set([tips[0],tips.at(-1)])].sort((a,b) => a-b).join();
        assert(await glowing(board)===both,name+" 2 pokazuje "+await glowing(board)+" zamiast "+both);
        assert(JSON.stringify((await g.look()).parts)===before && !(await g.look()).won,name+" sama ruszyła przyrząd");
      }
      const board = BOARDS[0], talk = g.events.speaks.length;
      await g.go(17);
      for (let i=0; i<3; i++) await g.tap("#btnHint");
      assert(g.actions("hint_blocked").length===3 && g.events.speaks.slice(talk).filter(s => /obie podpowiedzi/.test(s.text)).length===1,"Koniec podpowiedzi powinien paść raz");
      await g.tap("#btnReset");
      assert((await g.look()).hints==="💡0" && await glowing(board)!=="","Reset oddał podpowiedzi albo zgasił pola");
      await g.enter();
      assert((await g.look()).id===17 && (await g.look()).hints==="💡0","Ponowne wejście oddało podpowiedzi");
      await g.solve(board);
      assert(g.events.levels.at(-1).hints===2,"Wygrana zgubiła podpowiedzi");
      await g.tap("#btnReset");
      assert(await glowing(board)==="","Po wygranej pola nadal świecą");
      await g.solve(board);
      assert(g.events.levels.at(-1).hints===0,"Samodzielna powtórka dziedziczy podpowiedzi");

      // Stałe lustro i latarka nie dają się przestawić, ale na pociągnięcie odpowiadają drgnięciem i dźwiękiem.
      await g.go(30);
      const [,c] = BOARDS[13].fixed[0], {fields,torch} = await g.look();
      const scene = () => g.page.evaluate(() => JSON.stringify([m.source,m.fixed,m.parts,misses])), before = await scene();
      for (const [name,from] of [["Stałe lustro",fields[c]],["Latarka",torch]]) {
        await g.drag(from,fields[c-5],fields[2]);
        await g.page.clock.runFor(60);
        const moving = await g.page.evaluate(() => [canvas.toDataURL(),sounds.splice(0).at(-1)]);
        await g.page.clock.runFor(2000);
        assert(moving[0]!==await g.page.evaluate(() => canvas.toDataURL()) && moving[1]==="tap",name+" nie odpowiada na pociągnięcie");
        assert(await scene()===before,name+": pociągnięcie coś przestawiło");
      }
      // Na stałym lustrze nie da się też postawić swojego: wraca do skrzynki.
      await g.put(0,c);
      assert(await scene()===before,"Lustro stanęło na stałym lustrze");
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Lista na leżącym telefonie i laboratorium.
  async function picker() {
    const g = await open(840,385,{level:50, done:[...upTo(15),...BOARDS.filter(b => b.id<50).map(b => b.id)]}), {page} = g;
    try {
      await g.go(50);
      await g.tap("#btnLevels");
      const tiles = await page.evaluate(() => {
        const list = [...document.querySelectorAll("#pickerGrid .p-btn")], box = $("pickerGrid").getBoundingClientRect(), now = document.querySelector(".p-btn.cur").getBoundingClientRect();
        return {small:list.filter(b => b.offsetWidth<44 || b.offsetHeight<44).length, numbers:list.map(b => parseInt(b.textContent)),
          visible:now.top>=box.top && now.bottom<=box.bottom, spill:list.filter(b => b.scrollWidth>b.clientWidth).length};
      });
      assert(tiles.numbers.length===61 && tiles.numbers.slice(0,60).every((n,i) => n===i+1),"Numery na liście: "+tiles.numbers);
      assert(!tiles.small && !tiles.spill && tiles.visible,"Lista: za małe kafle, wystający napis albo niewidoczna bieżąca plansza "+JSON.stringify({...tiles,numbers:0}));
      // Przewinięcie palcem nie wybiera planszy, a siódmy kafel to pierwsza nowa plansza.
      const box = await page.locator("#pickerGrid").boundingBox(), x = box.x+box.width/2;
      await g.drag([x,box.y+20],[x,box.y+60],[x,box.y+box.height-10]);
      assert(await page.isVisible("#pickerGrid") && (await g.look()).id===50,"Przewijanie listy wybrało planszę");
      await g.tap(".p-btn:nth-child(7)");
      assert((await g.look()).id===17 && await page.isHidden("#pickerGrid"),"Siódmy kafel otworzył planszę "+(await g.look()).id);
      await g.tap("#btnSandbox");
      assert((await g.look()).id===LAB,"Klucz nie otworzył laboratorium");
      await g.tap("#btnNext");
      assert((await g.look()).id===17,"Laboratorium nie wróciło na planszę 17");
      g.clean();
    } finally {
      await g.close();
    }
  }

  await oldSaves();
  boardsAreSound(assert);
  const order = upTo(15).flatMap(id => [id,...BOARDS.filter(b => b.after===id).map(b => b.id)]);
  for (const board of BOARDS) board.step = order.indexOf(board.id)+1;
  await Promise.all([sameLight(),route([0,1],411,840),route([2],360,740,"en"),route([3,4],840,385),bulb(),picker()]);
  return "45 plansz zagranych dotykiem, los i stałe przepisy przegrywają, dawny zapis bez strat";
}
