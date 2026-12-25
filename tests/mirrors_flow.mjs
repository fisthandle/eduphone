// „Lustra i peryskop”: łagodna krzywa, niezależny model odbić, gra na ślepo, cała trasa prawdziwym dotykiem,
// zapis sprzed nowej trasy, zaproszenia do ruchu, żarówka, lista i umiar lektora.
import {gentleCurve} from "./curve.mjs";

const LAB = 16, DEG = Math.PI/180;
const ANGLES = Array.from({length:24},(_,i) => 15*i), STRAIGHT = () => [45,135];
// Dwie plansze ze szkłem mają za dużo ustawień, żeby sprawdzać wszystkie.
const KNOWN = {
  9:[[220,320,135],[220,200,90]],
  15:[[100,200,135],[280,80,345],[100,80,135],[220,200,45],[220,320,135]]
};

// Własne odbicia: kąt po odbiciu to dwa kąty lustra minus kąt światła. Załamanie w szkle liczy tylko gra.
function shine({source,walls,goals,filters,fixed},tools) {
  const bars = [...fixed,...tools].map(o => [o,25]).concat(filters.map(f => [{...f,a:90},26]));
  const lit = new Set(), corners = [], routes = [], beams = [{...source, d:0, band:-1, power:1, route:[0]}];
  let dark = false;
  for (let beam; beam=beams.pop();) for (let n=0; n<48 && beam.power>.025; n++) {
    const {x,y,d} = beam, X = Math.cos(d*DEG), Y = Math.sin(d*DEG);
    let near = Math.min(X>1e-9 ? (400-x)/X : X<-1e-9 ? -x/X : 1/0, Y>1e-9 ? (370-y)/Y : Y<-1e-9 ? -y/Y : 1/0), what;
    for (const wall of walls) {
      const span = (from,size,at,step) => Math.abs(step)<1e-9 ? at>from && at<from+size ? [-1/0,1/0] : [1/0,1/0] : [(from-at)/step,(from+size-at)/step].sort((p,q) => p-q);
      const [a,b] = span(wall.x,wall.w,x,X), [p,q] = span(wall.y,wall.h,y,Y), enter = Math.max(a,p);
      if (enter<Math.min(b,q) && enter>1e-6 && enter<near) near = enter, what = wall;
    }
    for (const goal of goals) {
      const along = (goal.x-x)*X+(goal.y-y)*Y, side = (goal.x-x)*Y-(goal.y-y)*X, reach = along-Math.sqrt(goal.r**2-side**2);
      if (along>0 && reach<near) near = reach, what = goal;
    }
    for (const [bar,half] of bars) {
      const A = Math.cos(bar.a*DEG), B = Math.sin(bar.a*DEG), cross = X*B-Y*A;
      if (Math.abs(cross)<1e-9) continue;
      const t = ((bar.x-x)*B-(bar.y-y)*A)/cross, s = ((bar.x-x)*Y-(bar.y-y)*X)/cross;
      if (t>1e-6 && t<near && Math.abs(s)<=half) near = t, what = bar;
    }
    beam.x += near*X;
    beam.y += near*Y;
    if (goals.includes(what) && (what.color<0 || what.color===beam.band)) lit.add(what), routes.push(beam.route.join(">"));
    dark ||= what?.type==="dark";
    const glass = what?.type==="filter";
    if (glass ? beam.band>=0 && beam.band!==what.band : !["mirror","split"].includes(what?.type)) break;
    corners.push([beam.x,beam.y]);
    if (glass) {
      beam.band = what.band;
      continue;
    }
    if (what.type==="split") {
      beam.power /= 2;
      beams.push({...beam, route:[...beam.route]});
    }
    beam.d = ((2*what.a-d)%360+360)%360;
    beam.route.push(beam.d);
  }
  return {won:lit.size===goals.length && !dark, lit:lit.size, corners, routes};
}
const wins = (board,tools) => shine(board,tools).won;

// Każde ustawienie przyrządów: pola × kąty. Lustro na osi stoi w miejscu, a jednakowych nie zamieniamy miejscami, chyba że `each`.
const half = type => type==="prism" ? 360 : 180; // tylko pryzmat po obrocie o pół koła działa inaczej
function* settings(board,tools,{spots,angles=() => ANGLES,each} = {},placed=[]) {
  const i = placed.length, tool = tools[i];
  if (!tool) return yield placed;
  const own = board.free ? spots?.[i] : tool, twin = !own && !each && placed.findLast(p => p.type===tool.type);
  for (const {x,y} of own ? [own] : board.fields) {
    if (placed.some(p => p.x===x && p.y===y) || twin && (y-twin.y || x-twin.x)<0) continue;
    for (const a of angles(i)) if (a<half(tool.type)) yield* settings(board,tools,{spots,angles,each},[...placed,{type:tool.type,x,y,a}]);
  }
}
const some = (board,tools,limits) => { for (const list of settings(board,tools,limits)) if (wins(board,list)) return list; };
// Najmniej gestów: przesunięcie i obrót liczą się osobno.
const turned = ({type,a},{a:angle}) => (angle-a)%half(type)!==0, moved = (tool,{x,y}) => tool.x!==x || tool.y!==y;
const work = (board,list) => list.reduce((n,at,i) => n+moved(board.tools[i],at)+turned(board.tools[i],at),0);
const lightest = (board,lists) => lists.sort((a,b) => work(board,a)-work(board,b))[0];

function solved(board) {
  const {tools,tips,free} = board, queue = [...tips];
  // Dawne plansze nie mają pól z żarówki, ale każdą da się przejść z lustrami na skos.
  if (free && !tips.length) return tools.map((_,i) => some(board,tools.slice(0,i+1),{angles:STRAIGHT})).find(Boolean);
  // Pole z żarówki mają przyrządy ze skrzynki, a gdy jest pusta, pierwsze z brzegu. Pozostałe stoją już na swoich miejscach.
  const trayed = tools.some(tool => tool.tray), movers = tools.filter((tool,i) => tips.length===tools.length || (trayed ? tool.tray : i<tips.length));
  const spots = tools.map(tool => movers.includes(tool) ? queue.shift() : tool);
  return lightest(board,[...settings(board,tools,{spots})].filter(list => wins(board,list)));
}

function dice(seed) {
  return n => {
    seed = seed+0x6d2b79f5|0;
    let t = Math.imul(seed^seed>>>15,seed|1);
    t ^= t+Math.imul(t^t>>>7,t|61);
    return ((t^t>>>14)>>>0)%n;
  };
}
function scattered(board,random) {
  const left = [...board.fields];
  return board.tools.map(tool => ({type:tool.type, ...board.free ? left.splice(random(left.length),1)[0] : {x:tool.x,y:tool.y}, a:15*random(half(tool.type)/15)}));
}

// Na planszę dochodzi najwyżej jedna rzecz, a co rozdział uczy, tego naprawdę trzeba użyć.
function curve(assert,boards) {
  const last = boards.at(-1).chapter, chapters = [...Map.groupBy(boards,b => b.chapter).values()];
  gentleCurve(assert,"lustra",chapters,{
    uses:b => {
      const has = type => b.tools.some(tool => tool.type===type);
      return [b.mirrors>0 && "lustro", !b.live && "włącznik", b.mirrors>1 && "drugie lustro", b.free && "przesuwanie", b.free && b.mirrors>1 && "dwa lustra do postawienia", b.fixed.length>0 && "lustro na stałe",
        has("lens") && "lupa", has("split") && "rozdzielacz", b.mirrors>2 && "trzecie lustro", b.filters.length>0 && "kolorowe szkło",
        has("prism") && "pryzmat", b.tube && "światłowód", b.beacon && "latarnia morska"];
    },
    // Lustrem kręci się na każdej następnej planszy, a włącznik to jedno dotknięcie.
    fewer:{"lustro":2,"włącznik":2},
    // Finał zbiera najtrudniejsze plansze ze znanych już rzeczy.
    effort:b => b.chapter===last ? 0 : b.work
  });
  // „Dwa lustra” są kilkadziesiąt razy trudniejsze niż „Lustro na stałe”, więc luster do postawienia przybywa z rozdziału na rozdział.
  const plain = chapters.slice(0,-1).filter(list => list.every(b => !b.optic && !b.filters.length && b.tools.every(t => t.type==="mirror")));
  const own = plain.map(list => Math.max(...list.map(b => b.free ? b.mirrors : 0)));
  assert(own.every((n,i) => !i || n>=own[i-1]),"Rozdział z większą liczbą luster do postawienia stoi przed łatwiejszym: "+own);
  assert(chapters.slice(2,-1).every(([first]) => first.live),"Rozdział nie zaczyna się planszą, na której światło świeci cały czas");
  for (const list of chapters) {
    // Piątka pyta o dwie drogi naraz, więc zamyka rozdział.
    const skew = list.filter(b => !b.optic && b.id!==5).map(b => !some(b,b.tools,{angles:STRAIGHT}));
    assert(!skew.some((now,i) => !now && skew[i-1]),"Skośny promień przed kątem prostym w rozdziale "+list.map(b => b.id));
  }
  for (const b of boards) {
    assert(b.optic || b.mirrors===b.tools.filter(t => t.type==="mirror").length || [5,11].includes(b.id),"Plansza "+b.id+": da się przejść bez jednego przyrządu");
    if (b.optic) continue;
    assert(!b.free || !some({...b,free:false},b.tools),"Plansza "+b.id+": wystarczy kręcić, nic nie przesuwając");
    const walls = [...b.walls,...b.fixed.map(({x,y}) => ({x:x-20,y:y-20,w:40,h:40}))];
    assert(!b.fixed.length || !some({...b,walls,fixed:[]},b.tools),"Plansza "+b.id+": lustro na stałe jest niepotrzebne");
  }
}

function boardsAreSound(assert,boards) {
  // Obrazek odbity w poziomej osi to dla dziecka ta sama plansza.
  const scene = (b,flip) => JSON.stringify([b.source,...b.walls,...b.goals,...b.filters,...b.fixed].map(({type,x,y,w=0,h=0,color,band,a=0}) =>
    [type,x,flip ? 400-y-h : y,w,h,color ?? band,(flip ? 180-a : a)%180].join()).sort());
  assert(new Set(boards.map(b => [scene(b),scene(b,true)].sort()[0])).size===boards.length,"Dwie plansze są takie same albo swoim odbiciem");
  const random = dice(7), upside = route => route.replace(/\d+/g,d => (360-d)%360);
  let before;
  for (const board of boards.filter(b => !b.optic)) {
    const {id,tools,fields,source,free} = board, one = tools.length===1, name = "Plansza "+id;
    const light = shine(board,board.best).routes, routes = [light,light.map(upside)].map(list => list.sort().join(" i ")).sort()[0];
    // Plansze 1–15 mają własne sceny, a jedno lustro zawsze daje jeden zakręt.
    assert(before?.chapter!==board.chapter || before.routes!==routes || id<LAB || !/>.*>/.test(routes),name+": ta sama droga światła co na poprzedniej");
    before = {chapter:board.chapter,routes};
    // Kto gra na ślepo, przegrywa na każdej ocenianej planszy od piątego kroku.
    if (board.live || board.step<5) continue;
    let lucky = 0;
    for (let n=0; n<1000; n++) lucky += wins(board,scattered(board,random));
    assert(lucky<=(one ? 25 : free ? 2 : 15),name+": los wygrywa "+lucky+" razy na 1000");
    if (id<LAB) continue;
    assert(!some(board,tools,{angles:i => [(tools[i].a+180)%180],each:true}),name+": wygrywa bez obracania");
    const lane = [...new Set([...fields.filter(p => p.y===source.y),...fields])];
    for (let t=0; t<60; t++) assert(!wins(board,tools.map(({type},i) => ({type,x:lane[i].x,y:lane[i].y,a:ANGLES[Math.floor(t/12**i)%12]}))),name+": ulega kręceniu po kolei");
    // Jedyne lustro musi stać na promieniu latarki, więc na takiej planszy to nie przepis, tylko cała lekcja.
    for (const a of one && !board.fixed.length ? [] : STRAIGHT()) for (let k=0; k<5; k++) {
      const row = tools.map(({type},i) => ({type,x:100+60*(k+i),y:source.y,a}));
      assert(!(row.every(({x,y}) => fields.some(p => p.x===x && p.y===y)) && wins(board,row)),name+": wystarczy ustawić wszystko na skos");
    }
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
    const look = async () => {
      const now = await page.evaluate(() => {
        const r = canvas.getBoundingClientRect();
        return {id:m.id, won, torch:powerButton(), ring:ringRadius()*scale, hints:$("btnHint").textContent,
          parts:m.parts.map(({type,x,y,a}) => ({type,x,y,a})), view:[r.left-viewX*scale,r.top-viewY*scale,scale]};
      });
      return {...now, on:({x,y}) => [now.view[0]+x*now.view[2],now.view[1]+y*now.view[2]]};
    };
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
    // Za gałkę, krótszą stroną i coraz dalej od środka: sam krok o 15° jest krótszy niż drżenie palca.
    async function turn(i,angle) {
      const {parts,ring,on} = await look(), {type,x,y,a} = parts[i], full = half(type), by = ((angle-a+full/2)%full+full)%full-full/2, [cx,cy] = on({x,y});
      if (by) await drag(...[0,.25,.5,.75,1].map(k => [ring*(1+k/2),(a+by*k)*DEG]).map(([r,t]) => [cx+r*Math.cos(t),cy+r*Math.sin(t)]));
    }
    async function put(i,spot) {
      const {parts,on} = await look(), from = on(parts[i]), to = on(spot);
      if (moved(parts[i],spot)) await drag(from,to.map((v,k) => (v+from[k])/2),to);
    }
    // Drżący palec zjeżdża z latarki o 18 px, a to dalej stuknięcie.
    async function shoot(shaky) {
      const {on,torch} = await look(), [x,y] = on(torch);
      await (shaky ? drag([x,y],[x+14,y+11]) : page.touchscreen.tap(x,y));
      await page.clock.fastForward(1400);
      return (await look()).won;
    }
    async function solve(board,list=board.best) {
      for (const [i,at] of list.entries()) {
        await turn(i,at.a);
        await put(i,at);
      }
      return board.live ? (await look()).won : shoot();
    }
    // Czy w pobliżu punktu sceny jest piksel żółtej ramki, strzałki albo pierścienia, a przy `light` jakiegokolwiek światła.
    const yellow = (x,y,r,light) => page.evaluate(([x,y,r,light]) => {
      const k = canvas.width/canvas.clientWidth*scale, {data} = ctx.getImageData(Math.round((x-r-viewX)*k),Math.round((y-r-viewY)*k),Math.ceil(2*r*k),Math.ceil(2*r*k));
      for (let i=0; i<data.length; i+=4) if (light ? Math.max(data[i],data[i+1],data[i+2])>190 : data[i]>190 && data[i+1]>160 && data[i+2]<150) return true;
      return false;
    },[x,y,r,light]);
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

  // Trasa i geometria prosto z gry: to, co widzi dziecko.
  const read = page => page.evaluate(() => {
    const now = m, list = ORDER.map((id,i) => {
      const {live,free,beacon,source,walls,goals,filters,fixed,tips,parts} = m = mission(id);
      return {id, step:i+1, chapter:CHAPTERS.findIndex(c => c.boards.includes(id)), live, free, beacon, source, walls, goals, filters, fixed, tips,
        tools:parts.map(({type,x,y,a}) => ({type,x,y,a,tray:y===TRAY})), fields:gridY.flatMap(y => gridX.map(x => ({x,y}))).filter(p => canPlace(p))};
    });
    m = now;
    return list;
  });
  // Prawdziwe światło z gry dla podanych ustawień.
  const real = (page,trials) => page.evaluate(list => list.map(([id,tools]) => {
    const board = mission(id);
    tools.forEach(({x,y,a},i) => Object.assign(board.parts[i],{x,y,a}));
    const {won,lit,strokes} = solve(board);
    return {won, lit:lit.filter(Boolean).length, corners:strokes.slice(1).map(s => [s.p.x,s.p.y])};
  }),trials);

  async function learn(page) {
    const boards = await read(page), random = dice(5);
    assert(new Set(boards.map(b => b.id)).size===boards.length,"Dwie plansze na trasie mają ten sam numer: "+boards.map(b => b.id));
    for (const b of boards) {
      b.tube = b.walls.some(w => w.type==="fiber");
      b.optic = b.tube || b.tools.some(t => ["lens","prism"].includes(t.type));
      if (!b.optic) b.best = solved(b);
      else if (KNOWN[b.id]) b.best = KNOWN[b.id].map(([x,y,a]) => ({x,y,a}));
      else {
        const all = [...settings(b,b.tools)], good = (await real(page,all.map(list => [b.id,list]))).flatMap(({won},i) => won ? [all[i]] : []);
        assert(b.live || good.length/all.length<=.025,"Plansza "+b.id+": wygrywa "+good.length+" z "+all.length+" ustawień");
        b.best = lightest(b,good);
      }
      assert(b.best,"Plansza "+b.id+" nie ma rozwiązania");
      if (KNOWN[b.id]) {
        const luck = await real(page,Array.from({length:1000},() => [b.id,scattered(b,random)]));
        assert((await real(page,[[b.id,b.best]]))[0].won && luck.filter(r => r.won).length<=2,"Plansza "+b.id+": znane rozwiązanie nie działa albo wygrywa los");
      }
      b.work = work(b,b.best);
      // Ilu własnych luster naprawdę trzeba.
      b.mirrors = b.tools.filter(t => t.type==="mirror").length;
      if (!b.optic && b.tools.some((_,i) => some(b,b.tools.toSpliced(i,1)))) b.mirrors--;
    }
    return boards;
  }

  // Światło w grze i w modelu trafia w przyrządy w tych samych punktach i zapala te same cele, także w przypadkowych ustawieniach.
  async function sameLight(page) {
    const random = dice(3), trials = boards.filter(b => !b.optic).flatMap(board => Array.from({length:120},(_,n) => {
      const tools = n ? scattered(board,random) : board.best;
      // Połowa prób stoi na polach rozwiązania, bo tam światło odbija się najwięcej razy.
      return {board, tools:n%2 ? board.best.map((at,i) => ({...at,a:tools[i].a})) : tools};
    }));
    const game = await real(page,trials.map(({board,tools}) => [board.id,tools]));
    const within = (some,all) => some.every(([x,y]) => all.some(p => Math.hypot(p[0]-x,p[1]-y)<.01));
    let bends = 0;
    for (const [i,{board,tools}] of trials.entries()) {
      const {won,lit,corners} = shine(board,tools), now = game[i];
      assert(now.won===won && now.lit===lit && within(corners,now.corners) && within(now.corners,corners),
        "Plansza "+board.id+", "+JSON.stringify(tools)+": gra "+JSON.stringify(now)+", model "+JSON.stringify({won,lit,corners}));
      bends = Math.max(bends,corners.length);
    }
    assert(bends>=5,"Próby porównawcze prawie się nie odbijają: "+bends);
  }

  // Zapisy sprzed nowej trasy: komplet dawnych plansz i zapis z brakiem, z podpowiedziami w obu dawnych postaciach.
  async function oldSaves() {
    const upTo = n => Array.from({length:n},(_,i) => i+1), old = {lang:"pl", route:0, courseSig:"60:1abcde", hintsAtWin:{}}, all = upTo(61).filter(id => id!==LAB);
    const g = await open(411,840,{...old, level:55, done:all, hints:[0,0,2,0,1,0,0,0,0,0,0,0,0,0,0]});
    try {
      const at = async (id,why) => assert((await g.look()).id===id && await g.page.textContent("#btnLevels")===boards.find(b => b.id===id).step+"/"+boards.length,
        why+": otwarta plansza "+(await g.look()).id+" z numerem "+await g.page.textContent("#btnLevels")+" zamiast "+id);
      await at(62,"Zapis z kompletem dawnych plansz");
      assert(await g.page.evaluate(() => store.done.length)===60,"Dawne zaliczenia zginęły");
      for (const [id,left] of [[3,"💡0"],[5,"💡1"],[4,"💡2"],[62,"💡2"]]) {
        await g.go(id);
        assert((await g.look()).hints===left,"Plansza "+id+" po przestawieniu ma podpowiedzi "+(await g.look()).hints+" zamiast "+left);
      }
      // „Dalej” idzie tylko przez nowe plansze.
      for (const board of boards.filter(b => b.id>61).slice(0,4)) {
        await at(board.id,"„Dalej” na dawnym zapisie");
        assert(await g.solve(board),"Plansza "+board.id+" nie wygrywa");
        await g.next();
      }
      g.stateBox.raw = JSON.stringify({...old, level:30, done:[1,2,5,30], hints:{3:2,30:1}});
      await g.enter();
      await at(62,"Zapis z brakiem");
      await g.go(3);
      const {done,hints} = JSON.parse(g.stateBox.raw);
      assert((await g.look()).hints==="💡0" && hints[30]===1 && done.toSorted((a,b) => a-b).join()==="1,2,5,30","Zapis zgubił zaliczenia albo oddał podpowiedzi: "+g.stateBox.raw);
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Rozdziały jeden po drugim, tak jak prowadzi „Dalej”. Reszta trasy jest już zaliczona.
  async function route(chapters,width,height,lang="pl") {
    const stage = boards.filter(b => chapters.includes(b.chapter));
    const g = await open(width,height,{lang, done:boards.filter(b => !stage.includes(b)).map(b => b.id)}), {page,events} = g;
    try {
      const lines = await page.evaluate(() => LINES[store.lang]), known = Object.values(lines), heard = {}, warned = [];
      let last, cheers = 0, talk = 0;
      const said = () => { const list = events.speaks.slice(talk).map(s => s.text); talk = events.speaks.length; return list.join(" | "); };
      const fresh = text => (heard[text] = (heard[text] || 0)+1)<=2; // to samo zdanie najwyżej na dwóch planszach
      for (const [n,board] of stage.entries()) {
        const {id,best,live,tools,goals,step} = board, name = "Plansza "+id;
        const {id:now} = await g.look(), number = await page.textContent("#btnLevels");
        assert(now===id && number===step+"/"+boards.length,"Po planszy "+stage[n-1]?.id+" jest "+now+" z numerem "+number+" zamiast "+id);
        const entry = g.actions("level_start").at(-1);
        assert(entry.level===id && entry.step===step && entry.practice===live && entry.scored!==live,name+": zły wpis o wejściu "+JSON.stringify(entry));
        // Cel pada, gdy się zmienia, i zgadza się z tym, co widać.
        const goal = await page.textContent("#say"), cue = goal!==last && fresh(goal) ? goal : "", first = said();
        const topic = [5,6,15].includes(id) ? /drogi|labirynt|klejnoty/ : board.beacon ? /równoległe/ : board.tube ? /rurkę/ : goals.length>1 ? goals[0].color<0 ? /oba kryształy/i : /kolory/
          : {gem:/kryształ|czerwony klejnot/, sensor:/czujnik/, chest:/skarb/, ship:/statku/}[goals[0].type];
        assert(known.includes(goal) && (lang!=="pl" || topic.test(goal)) && /trzema|three/.test(goal)<=(tools.length===3),name+" ma nie swój cel: "+goal);
        assert(first===cue,name+": na wejściu lektor mówi „"+first+"” zamiast „"+cue+"”");
        last = goal;
        // Na co drugiej planszy najpierw strzał bez obracania: pudło, ślad, dźwięk, a potem poprawka na miejscu.
        const late = n%2===1 && !live && id!==5 && best.some((at,i) => turned(tools[i],at));
        if (late) {
          for (const [i,at] of best.entries()) await g.put(i,at);
          assert(!await g.shoot(true) && !events.levels[n],name+": wygrywa bez obracania");
          const trail = await page.evaluate(() => { const s = result?.strokes.at(-1); return s && [(s.p.x+s.q.x)/2,(s.p.y+s.q.y)/2,s.len>90]; });
          assert(trail,name+": latarka nie świeci po stuknięciu drżącym palcem");
          const [x,y,long] = trail;
          assert(!long || await g.yellow(x,y,8,true),name+": po pudle nie widać śladu światła");
          assert(await page.evaluate(() => sounds.splice(0).includes("bump")),name+": pudło bez dźwięku");
          const again = said();
          if (again===lines.again) warned.push(id);
          assert(!again || again===lines.again || again===lines.dark,name+": po pudle lektor mówi „"+again+"”");
        }
        if (id===5) { // druga droga to ta sama po drugiej stronie wyspy
          assert(!await g.solve(board) && [lines.above,lines.below].includes(said()),"Plansza 5 nie prosi o drugą drogę");
          assert(await g.solve(board,best.map(({x,y,a}) => ({x,y:400-y,a:180-a}))),"Plansza 5 nie uznaje drugiej drogi");
        } else assert(await g.solve(board),name+" nie wygrywa rozwiązaniem "+JSON.stringify(best)+", stoi "+JSON.stringify((await g.look()).parts));
        const score = events.levels[n];
        assert(score?.success && score.level===id && score.mistakes===+late && !score.hints,name+": zły wynik "+JSON.stringify(score));
        // Zdanie o zjawisku pada na dwóch planszach, a zwykła pochwała na co trzeciej.
        const praise = await page.textContent("#say"), aloud = praise!==lines.win_mirror && fresh(praise) || cheers++%3===0, cheer = said();
        assert(known.includes(praise) && cheer===(aloud ? praise : ""),name+": po wygranej lektor mówi „"+cheer+"” zamiast „"+(aloud ? praise : "")+"”");
        if (n<stage.length-1) await g.next();
      }
      assert(warned.length===2,"Uwaga o śladzie padła na planszach "+warned+", a miała na dwóch pierwszych");
      const {score,done} = events.progress.at(-1);
      assert(score===boards.length && done && await page.evaluate(() => new Set(store.done).size)===boards.length,"Komplet plansz nie kończy trasy: "+JSON.stringify({score,done}));
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Pierwszy ruch podpowiada obraz: strzałka przy przyrządzie, dopóki dziecko go nie przesunie, i pierścień wokół włącznika do pierwszego błysku.
  async function invites() {
    const g = await open(360,740,{}), byId = id => boards.find(b => b.id===id);
    try {
      const [slide,tray] = boards.filter(b => b.live && b.free), [first,second] = boards.filter(b => !b.live);
      const {x,y} = slide.tools[0], arrow = (at,dx,dy) => g.yellow(at.x+50*dx,at.y+50*dy,7);
      await g.go(slide.id);
      assert(await arrow({x,y},1,0),"Na planszy "+slide.id+" nic nie zaprasza do przesunięcia lustra");
      await g.page.touchscreen.tap(...(await g.look()).on({x,y}));
      assert((await g.look()).parts[0].a===slide.tools[0].a+15 && await arrow({x,y},1,0),"Zaproszenie znika po samym obrocie");
      await g.put(0,{x:160,y:200});
      assert(!await arrow({x:160,y:200},1,0),"Zaproszenie zostaje po przesunięciu");
      await g.go(tray.id);
      assert(await arrow(tray.tools[0],0,-1),"Na planszy "+tray.id+" nic nie zaprasza do wyjęcia lustra ze skrzynki");
      // Obrót jednego lustra nie przenosi na nie zaproszenia: przesunąć trzeba to drugie.
      const pair = boards.find(b => b.live && b.free && b.tools.length>1 && !b.tools.some(t => t.tray));
      await g.go(pair.id);
      await g.page.touchscreen.tap(...(await g.look()).on(pair.tools[1]));
      assert(await arrow(pair.tools[0],-1,0) && !await arrow(pair.tools[1],1,0),"Na planszy "+pair.id+" zaproszenie przeskakuje na dotknięte lustro");
      await g.go(first.id);
      const {torch} = await g.look(), ring = () => g.yellow(torch.x,torch.y-33,5);
      await g.turn(0,0);
      assert(await ring(),"Na planszy "+first.id+" nic nie zaprasza do włącznika");
      assert(!await g.shoot() && !await ring(),"Włącznik zaprasza jeszcze po pierwszym błysku");
      await g.go(second.id);
      assert(!await g.yellow(33,byId(second.id).source.y-33,5),"Włącznik zaprasza też na planszy "+second.id);
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Żarówka: pokazuje pola, nie rusza przyrządów, a limit przeżywa reset i ponowne wejście. Stałe lustro nie daje się ruszyć.
  async function bulb() {
    const g = await open(360,740,{level:17, done:boards.filter(b => b.id!==17).map(b => b.id)}), byId = id => boards.find(b => b.id===id);
    const name = list => list.map(({x,y}) => x+","+y).sort().join(" ");
    try {
      const glowing = async board => {
        const list = [];
        for (const at of board.fields) if (await g.yellow(at.x-28,at.y+12,3)) list.push(at);
        return name(list);
      };
      for (const id of [17,30,40,47,72]) {
        const board = byId(id), {tips} = board, what = "Podpowiedź na planszy "+id;
        await g.go(id);
        const before = JSON.stringify((await g.look()).parts);
        assert(await glowing(board)==="",what+": pole świeci bez żarówki");
        await g.tap("#btnHint");
        assert(await glowing(board)===name(tips.length>1 ? [tips[0]] : []),what+" 1 pokazuje "+await glowing(board));
        await g.tap("#btnHint");
        assert(await glowing(board)===name([...new Set([tips[0],tips.at(-1)])]),what+" 2 pokazuje "+await glowing(board));
        assert(JSON.stringify((await g.look()).parts)===before && !(await g.look()).won,what+" sama ruszyła przyrząd");
      }
      const board = byId(17), talk = g.events.speaks.length;
      await g.go(17);
      for (let i=0; i<3; i++) await g.tap("#btnHint");
      assert(g.actions("hint_blocked").length===3 && g.events.speaks.slice(talk).filter(s => /obie podpowiedzi/.test(s.text)).length===1,"Koniec podpowiedzi powinien paść raz");
      await g.tap("#btnReset");
      assert((await g.look()).hints==="💡0" && await glowing(board)!=="","Reset oddał podpowiedzi albo zgasił pola");
      await g.enter();
      assert((await g.look()).id===17 && (await g.look()).hints==="💡0","Ponowne wejście oddało podpowiedzi");
      assert(await g.solve(board) && g.events.levels.at(-1).hints===2,"Wygrana zgubiła podpowiedzi");
      await g.tap("#btnReset");
      assert(await glowing(board)==="","Po wygranej pola nadal świecą");
      assert(await g.solve(board) && g.events.levels.at(-1).hints===0,"Samodzielna powtórka dziedziczy podpowiedzi");

      // Stałe lustro i latarka nie dają się przestawić, ale na pociągnięcie odpowiadają drgnięciem i dźwiękiem.
      await g.go(30);
      const [plate] = byId(30).fixed, {on,torch} = await g.look();
      const scene = () => g.page.evaluate(() => JSON.stringify([m.source,m.fixed,m.parts,misses])), before = await scene();
      for (const [what,from] of [["Stałe lustro",plate],["Latarka",torch]]) {
        await g.drag(on(from),on({x:plate.x,y:plate.y-60}),on({x:220,y:80}));
        await g.page.clock.runFor(60);
        const moving = await g.page.evaluate(() => [canvas.toDataURL(),sounds.splice(0).at(-1)]);
        await g.page.clock.runFor(2000);
        assert(moving[0]!==await g.page.evaluate(() => canvas.toDataURL()) && moving[1]==="tap",what+" nie odpowiada na pociągnięcie");
        assert(await scene()===before,what+": pociągnięcie coś przestawiło");
      }
      // Na stałym lustrze nie da się też postawić swojego: wraca do skrzynki.
      await g.put(0,plate);
      assert(await scene()===before,"Lustro stanęło na stałym lustrze");
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Lista rozdziałami, z obrazkiem każdego, na leżącym telefonie. Laboratorium wraca na planszę.
  async function picker() {
    const g = await open(840,385,{level:50, done:boards.filter(b => b.id!==50).map(b => b.id)}), {page} = g;
    try {
      await g.tap("#btnLevels");
      const list = await page.evaluate(() => {
        const grid = $("pickerGrid"), tiles = [...grid.querySelectorAll(".p-btn")], rows = [...grid.querySelectorAll(".chapter")];
        const box = grid.getBoundingClientRect(), now = grid.querySelector(".cur").getBoundingClientRect();
        return {rows:rows.map(row => [...row.querySelectorAll(".p-btn")].map(b => Number(b.dataset.level))), icons:new Set(rows.map(row => row.querySelector("canvas").toDataURL())).size,
          numbers:tiles.map(b => parseInt(b.textContent)), small:tiles.filter(b => b.offsetWidth<44 || b.offsetHeight<44).length,
          visible:now.top>=box.top && now.bottom<=box.bottom, spill:tiles.filter(b => b.scrollWidth>b.clientWidth).length};
      });
      const chapters = [...Map.groupBy(boards,b => b.chapter).values()].map(list => list.map(b => b.id));
      assert(JSON.stringify(list.rows)===JSON.stringify(chapters) && list.icons===chapters.length,"Lista nie idzie rozdziałami albo dwa mają ten sam obrazek: "+JSON.stringify(list.rows)+", obrazków "+list.icons);
      assert(list.numbers.length===boards.length+1 && list.numbers.slice(0,-1).every((n,i) => n===i+1),"Numery na liście: "+list.numbers);
      assert(!list.small && !list.spill && list.visible,"Lista: za małe kafle, wystający napis albo niewidoczna bieżąca plansza "+JSON.stringify({...list,numbers:0,rows:0}));
      // Przewinięcie palcem nie wybiera planszy.
      const box = await page.locator("#pickerGrid").boundingBox(), x = box.x+box.width/2;
      await g.drag([x,box.y+20],[x,box.y+60],[x,box.y+box.height-10]);
      assert(await page.isVisible("#pickerGrid") && (await g.look()).id===50,"Przewijanie listy wybrało planszę");
      await page.locator('[data-level="62"]').scrollIntoViewIfNeeded();
      await g.tap('[data-level="62"]');
      assert((await g.look()).id===62 && await page.isHidden("#pickerGrid"),"Drugi kafel otworzył planszę "+(await g.look()).id);
      await g.tap("#btnSandbox");
      assert((await g.look()).id===LAB && g.actions("level_start").at(-1).practice===false,"Klucz nie otworzył laboratorium albo udaje ono ćwiczenie");
      await g.tap("#btnNext");
      assert((await g.look()).id===62,"Laboratorium nie wróciło na planszę 62");
      g.clean();
    } finally {
      await g.close();
    }
  }

  const start = await open(411,840,{});
  let boards;
  try {
    boards = await learn(start.page);
    curve(assert,boards);
    boardsAreSound(assert,boards);
    await sameLight(start.page);
  } finally {
    await start.close();
  }
  await oldSaves();
  await Promise.all([route([0,1,2,3,4],411,840),route([5,6],360,740,"en"),route([7,8],840,385),route([9,10,11,12,13],411,840),invites().then(bulb),picker()]);
  return boards.length+" plansz zagranych dotykiem, po jednej nowej rzeczy naraz, los i stałe przepisy przegrywają, dawny zapis bez strat";
}
