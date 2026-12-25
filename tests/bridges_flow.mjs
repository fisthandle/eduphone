// „Mosty i Kratownice”: krzywa trasy, stare zapisy i lista. Wszystkie mosty stawia prawdziwy palec.
// Siły liczy osobny model kratownicy z danych planszy, a nie kod gry, i na koniec oba wyniki muszą się zgadzać.
import {createHash} from "node:crypto";
import {gentleCurve} from "./curve.mjs";
// Mosty 1–17 sprzed rozdziałów: punkty, przykład, start, pojazd i monety. Zaliczony most ma zostać taki sam.
const OLD = "a098e d4346 f93a6 86e27 1b730 b5584 ee446 07732 1a8fd c593c 7cff8 d5bee f6b8e 4f3b9 a28a5 f6b88 9081a".split(" ");
// Na większych mostach autor buduje więcej, niż trzeba. Tu są najkrótsze znane sposoby, każdy sprawdza model.
const SHORT = {
  8:"D0,0:1,-1 L1,0:1,-1 S2,0:1,-1 L3,0:1,-1", 9:"S1,0:0,2 S2,0:0,2 S3,0:0,2", 14:"L0,0:1,1 L0,0:2,1 D1,0:0,1 D2,0:1,1",
  12:"S0,0:2,-1 L1,0:2,-1 L2,0:2,-1 L3,0:2,-1 S4,0:2,-1", 11:"S0,0:2,-1 L1,0:2,-1 L2,0:2,-1 L3,0:2,-1 S4,0:2,-1",
  16:"L1,0:0,-2 L2,0:0,-2 L3,0:0,-2 L3,0:6,-2 L4,0:6,-2 L5,0:6,-2", 15:"S0,0:3,-2 L1,0:3,-2 L2,0:3,-2 L3,0:3,-2 L4,0:3,-2 L5,0:3,-2 S6,0:3,-2"
};

// Materiał: ciężar metra, sztywność na ściskanie i zginanie (kN), nośność przy ciągnięciu i ściskaniu, cena za pole kratki. Pole ma 3 m.
const g = .00981, STUFF = {
  road:{w:76*g,EA:728e3,EI:2100,pull:390,push:380,price:0}, wood:{w:5*g,EA:9e4,EI:68,pull:100,push:72,price:2},
  steel:{w:32*g,EA:8e5,EI:1800,pull:440,push:390,price:6}, cable:{w:2*g,EA:4e4,EI:0,pull:180,push:0,price:1}
};
// Ciężar i osie: auto, ciężarówka, pociąg, autobus, rower, wagon.
const WHEELS = [[15,-.3,.3],[98,-.43,-.2,.4],[120,-.45,-.15,.15,.45],[55,-.4,.4],[1,-.28,.28],[105,-.37,.37]];
const beam = (a,b,type) => ({a:Math.min(a,b),b:Math.max(a,b),type}), same = (e,f) => e.a===f.a && e.b===f.b, isRoad = e => e.type==="road";
const span = ({nodes},{a,b}) => Math.hypot(nodes[a].x-nodes[b].x,nodes[a].y-nodes[b].y);
const price = (board,beams) => beams.reduce((sum,e) => sum+Math.ceil(STUFF[e.type].price*span(board,e)),0);
// Eliminacja z wyborem największego elementu. Brak wyniku oznacza most, który się składa.
function gauss(rows) {
  const n = rows.length;
  for (let c=0;c<n;c++) {
    let top = c;
    for (let r=c+1;r<n;r++) if (Math.abs(rows[r][c])>Math.abs(rows[top][c])) top = r;
    if (Math.abs(rows[top][c])<1e-6) return null;
    [rows[c],rows[top]] = [rows[top],rows[c]];
    for (let r=c+1;r<n;r++) {
      const k = rows[r][c]/rows[c][c];
      if (k) for (let i=c;i<=n;i++) rows[r][i] -= k*rows[c][i];
    }
  }
  const x = Array(n);
  for (let r=n-1;r>=0;r--) x[r] = rows[r].reduce((sum,v,i) => i>r && i<n ? sum-v*x[i] : sum,rows[r][n])/rows[r][r];
  return x;
}
// Przejazd: won, albo dlaczego nie. peak to największe wytężenie belki, at miejsce pojazdu.
function drive(board,beams,vehicle = board.vehicle,step = .1) {
  const {n,nodes,plan,lower} = board;
  if (plan.some(p => isRoad(p) && !beams.some(e => same(e,p)))) return {key:"gap",peak:0};
  const cars = [[vehicle,0,0],...(vehicle===2 ? [[5,1.22,0],[5,2.44,0]] : []),...(lower ? [[4,0,lower]] : [])], end = n+.57+(vehicle===2 ? 2.44 : 0);
  const free = nodes.map((p,i) => i).filter(i => !nodes[i].pin && beams.some(e => e.a===i || e.b===i)), row = new Map(free.map((i,k) => [i,2*k]));
  const bars = beams.map(e => {
    const L = 3*span(board,e), {EA,EI,pull,push} = STUFF[e.type], [p,q] = [nodes[e.a],nodes[e.b]], cos = 3*(q.x-p.x)/L, sin = 3*(q.y-p.y)/L;
    return {...e,k:EA/L,pull,push:Math.min(push,Math.PI**2*EI/L**2),half:STUFF[e.type].w*L/2,
      ends:[[row.get(e.a),-cos,-sin],[row.get(e.b),cos,sin]].filter(([at]) => at!==undefined).flatMap(([at,x,y]) => [[at,x],[at+1,y]])};
  });
  let peak = 0;
  for (let x=-.57;;x+=step) {
    const at = Math.min(x,end), load = nodes.map((_,i) => bars.reduce((sum,b) => b.a===i || b.b===i ? sum+b.half : sum,0));
    for (const [kind,back,line] of cars) for (const wheel of WHEELS[kind].slice(1)) {
      const p = at-back+wheel, i = Math.min(n-1,Math.floor(p)), w = WHEELS[kind][0]/(WHEELS[kind].length-1);
      if (p>=0 && p<=n) { load[line+i] += w*(i+1-p); load[line+i+1] += w*(p-i); }
    }
    // Lina tylko ciągnie: ściskaną wyjmujemy, a gdy końce się rozsuną, wraca.
    const limp = new Set();
    let pulls;
    for (let turn=0;;turn++) {
      const rows = free.flatMap(i => [[...Array(2*free.length).fill(0),0],[...Array(2*free.length).fill(0),load[i]]]);
      for (const b of bars) if (!limp.has(b)) for (const [i,u] of b.ends) for (const [j,v] of b.ends) rows[i][j] += b.k*u*v;
      const move = gauss(rows);
      if (!move || turn>2*bars.length) return {key:limp.size ? "slack" : "loose",peak,at};
      pulls = bars.map(b => b.k*b.ends.reduce((sum,[i,u]) => sum+u*move[i],0));
      const wrong = bars.findLast((b,i) => b.type==="cable" && (limp.has(b) ? pulls[i]>1e-7 : pulls[i]<-1e-7));
      if (!wrong) break;
      if (!limp.delete(wrong)) limp.add(wrong);
    }
    if (board.hang && !bars.some((b,i) => b.type==="cable" && !limp.has(b) && pulls[i]>.1 && [b.a,b.b].some(j => nodes[j].pin && nodes[j].y<0))) return {key:"hang",peak,at};
    bars.forEach((b,i) => { if (!limp.has(b)) peak = Math.max(peak,Math.abs(pulls[i])/(pulls[i]<0 ? b.push : b.pull)); });
    if (peak>1) return {key:"broken",peak,at};
    if (at===end) return {key:"won",peak};
  }
}

const roads = board => board.plan.filter(isRoad), built = board => [...roads(board),...board.start.filter(e => !isRoad(e))];
const missing = board => board.plan.filter(p => !board.start.some(e => same(e,p) && e.type===p.type));
const onRoad = ({nodes,lower},{a,b}) => nodes[a].y===nodes[b].y && (nodes[a].y===0 || !!lower && nodes[a].y===1);
const pairs = board => board.nodes.flatMap((_,a) => board.nodes.slice(a+1).map((_,k) => beam(a,a+1+k)));
const fromText = (board,text) => text.split(" ").map(word => {
  const [a,b] = word.slice(1).split(":").map(spot => board.nodes.findIndex(p => p.x+","+p.y===spot));
  return beam(a,b,{D:"wood",S:"steel",L:"cable"}[word[0]]);
});
// Ile razy trzeba coś zrobić palcem: jezdnia kładzie się jednym pociągnięciem, belki po jednej, a zbędną trzeba zdjąć.
function gestures(id,board) {
  const beams = SHORT[id] ? fromText(board,SHORT[id]) : missing(board).filter(e => !isRoad(e)), rows = new Set(missing(board).filter(isRoad).map(e => board.nodes[e.a].y));
  return rows.size+beams.length+board.start.filter(e => !board.plan.some(p => same(e,p))).length;
}
// Co trzeba umieć na moście, z jego danych i przykładowej budowy.
function needs(board) {
  const {n,nodes,plan,open} = board, beams = plan.filter(e => !isRoad(e)), joints = [...new Set(beams.flatMap(e => [e.a,e.b]))].filter(i => !nodes[i].pin && !onRoad(board,{a:0,b:i}) && i>n+board.lower);
  return [missing(board).some(e => !isRoad(e)) && "belka", !nodes[0].pin && !nodes[n].pin && "przekątna", board.coins<Infinity && "monety", missing(board).some(isRoad) && "jezdnia",
    WHEELS[board.vehicle][0]>WHEELS[0][0] && "cięższy pojazd", beams.some(e => e.type==="steel") && "stal", joints.some(i => nodes[i].y<0) && "trójkąt nad drogą",
    beams.some(e => e.type==="cable") && "lina", open && joints.length>0 && "własny węzeł"];
}
// Czy da się zbudować most z samych wskazanych części? Próbuje wszystkich zestawów, na które starcza monet.
function possible(board,types,allowed = () => true,base = roads(board)) {
  const places = pairs(board).filter(p => !onRoad(board,p) && !(board.nodes[p.a].pin && board.nodes[p.b].pin) && allowed(p));
  const add = (k,beams) => price(board,beams)<=board.coins && (k===places.length ? drive(board,beams).key==="won" : [null,...types].some(type => add(k+1,type ? [...beams,{...places[k],type}] : beams)));
  return add(0,base);
}

// Gracze na ślepo. Po każdym ruchu próbują przejechać, więc dostają więcej szans niż dziecko.
let seed = 7;
const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
function wins(board,moves,beams) {
  for (const {a,b,type} of moves) {
    if (onRoad(board,{a,b})!==(type==="road")) continue;
    const parts = type==="road" ? Array.from({length:b-a},(_,i) => beam(a+i,a+i+1,type)) : [beam(a,b,type)];
    const next = [...beams.filter(e => !parts.some(p => same(e,p))),...parts];
    if (price(board,next)>board.coins) continue;
    beams = next;
    if (drive(board,beams).key==="won") return true;
  }
  return false;
}
function blind(board,effort) {
  const all = pairs(board), beams = board.tools.filter(t => STUFF[t]), best = beams.includes("steel") ? "steel" : "wood";
  const odds = Array.from({length:200}).filter(() => wins(board,Array.from({length:3*effort},() => ({...all[random(all.length)],type:beams[random(beams.length)]})),board.start)).length/200;
  return {odds,inOrder:wins(board,all.map(p => ({...p,type:"wood"})),built(board)),
    strongest:wins(board,all.toSorted((p,q) => span(board,p)-span(board,q)).map(p => ({...p,type:best})),built(board))};
}
const mark = ({id,n,vehicle,lower,nodes,plan,start,coins,hang}) => {
  const spot = i => nodes[i].x+","+nodes[i].y, list = beams => beams.map(e => e.type+[spot(e.a),spot(e.b)].sort().join(":"));
  return createHash("sha1").update(JSON.stringify([n,vehicle,lower,nodes.map((p,i) => spot(i)+p.pin).sort(),list(plan),list(start),String(coins),hang])).digest("hex").slice(0,5);
};

export async function bridgesFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  async function open(save,[width,height] = [411,840]) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true}), page = await ctx.newPage(), stateBox = {raw:save ? JSON.stringify(save) : ""};
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install();
    await page.goto("https://kids.local/mosty-i-kratownice/index.html",{waitUntil:"load"});
    await startGame(page);
    const touch = await ctx.newCDPSession(page);
    const finger = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const begun = () => JSON.parse(events.actions.filter(a => a.action==="level_start").at(-1).detail);
    const board = () => page.evaluate(() => ({id:mission.id,n:mission.n,vehicle,lower:mission.lower,open:mission.open,hang:!!mission.hang,coins:mission.budget,
      nodes:mission.nodes,plan:mission.plan,start:edges,tools:[...document.querySelectorAll("#tools button")].map(b => b.dataset.tool)}));
    const place = () => page.evaluate(() => { const r = canvas.getBoundingClientRect(); return positions.map(p => [r.x+p.x,r.y+p.y]); });
    const pickTool = async type => { if (!await page.evaluate(t => tool===t,type)) await page.tap(`#tools [data-tool="${type}"]`); };
    async function join({a,b,type}) {
      await pickTool(type);
      const at = await place(), between = t => [0,1].map(i => at[a][i]+(at[b][i]-at[a][i])*t);
      await finger("touchStart",at[a]);
      for (const t of [.3,.7,1]) await finger("touchMove",between(t));
      await finger("touchEnd");
    }
    // Zdejmuje belkę dotknięciem w środek. Palec przy tym drży.
    async function remove({a,b}) {
      await pickTool("remove");
      const at = await place(), [x,y] = [0,1].map(i => (at[a][i]+at[b][i])/2);
      await finger("touchStart",[x,y]);
      await finger("touchMove",[x+6,y+3]);
      await finger("touchEnd");
    }
    // Zbędne belki, jezdnia jednym pociągnięciem, potem reszta przykładu. Zwraca liczbę gestów.
    async function build() {
      const b = await board(), extra = b.start.filter(e => !b.plan.some(p => same(e,p))), parts = missing(b).filter(e => !isRoad(e)), lanes = {};
      for (const e of missing(b).filter(isRoad)) (lanes[b.nodes[e.a].y] ||= []).push(e);
      for (const e of extra) await remove(e);
      for (const lane of Object.values(lanes)) await join(beam(lane[0].a,lane.at(-1).b,"road"));
      for (const e of parts) await join(e);
      return extra.length+Object.keys(lanes).length+parts.length;
    }
    // Czas gry idzie po 40 ms, czyli najdłuższą klatką, jaką gra liczy.
    async function wait(ms) { for (let t=0;t<ms;t+=40) await page.clock.fastForward(40); }
    async function go() {
      await page.tap("#drive");
      for (let i=0;i<20 && await page.evaluate(() => phase==="drive");i++) await wait(400);
      return page.evaluate(() => ({phase,message,peak,progress}));
    }
    async function pick(step) {
      await page.tap("#btnLevels");
      await page.tap(`.chapter button >> nth=${step-1}`);
    }
    // Lista po rozdziałach: co widać na przyciskach i czy palec w nie trafi. Warsztat stoi osobno.
    async function list() {
      await page.tap("#btnLevels");
      const rows = page.locator(".chapter"), read = [];
      for (let r=0;r<await rows.count();r++) {
        await rows.nth(r).scrollIntoViewIfNeeded();
        read.push(await rows.nth(r).evaluate(row => [...row.querySelectorAll("button")].map(b => {
          const {x,y,width,height} = b.getBoundingClientRect();
          return {step:parseInt(b.textContent),done:b.classList.contains("done"),star:b.textContent.includes("⭐"),
            fits:width>=44 && height>=44 && b.contains(document.elementFromPoint(x+width/2,y+height/2)) && !(x<68 && y<56)};
        })));
      }
      await page.tap("#btnPickerClose");
      return read;
    }
    async function close() {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
      // Każde słowo lektora musi być zdaniem z tabeli, bo tylko takie da się nagrać.
      const known = new Set(await page.evaluate(() => [LINES.pl,LINES.en,KidsStart.pl,KidsStart.en,...Object.values(KidsStudioPools)].flatMap(texts => Object.values(texts))));
      const strange = events.speaks.map(s => s.text).filter(text => !known.has(text));
      assert(!strange.length,"zdanie spoza LINES: "+strange[0]);
      await ctx.close();
    }
    return {page,events,begun,board,join,remove,build,wait,go,pick,list,close,saved:() => JSON.parse(stateBox.raw)};
  }

  // Trasa taka, jaką pokazuje lista, a mosty takie, jakie gra daje po wejściu.
  const first = await open(), chapters = [], boards = {}, started = {};
  for (let k=0;;k++) {
    const chapter = await first.page.evaluate(k => {
      $("btnLevels").click();
      const button = document.querySelectorAll("#pickerGrid button")[k], row = button?.closest(".chapter");
      button?.click();
      return button && Math.max(0,[...document.querySelectorAll(".chapter")].indexOf(row));
    },k);
    if (chapter===undefined) break;
    const start = first.begun(), id = start.level;
    [boards[id],started[id]] = [await first.board(),start];
    if (start.mode==="puzzle") (chapters[chapter] ||= []).push(id);
  }
  await first.close();
  const trail = chapters.flat(), step = id => trail.indexOf(id)+1, effort = Object.fromEntries(trail.map(id => [id,gestures(id,boards[id])]));

  // Na moście dochodzi najwyżej jedna rzecz, a rozdział zaczyna się łatwiej, niż skończył się poprzedni.
  function curve() {
    // Belka, przekątna, jezdnia i stal to po jednym prostym pomyśle, więc wystarczą im dwa mosty.
    gentleCurve(assert,"mosty",chapters,{uses:id => needs(boards[id]),effort:id => effort[id],
      fewer:{belka:2,"przekątna":2,monety:2,jezdnia:2,"cięższy pojazd":2,stal:2}});
    assert(new Set(trail).size===trail.length && OLD.every((_,i) => i===16 || trail.includes(i+1)) && !trail.includes(17),"na trasie brakuje mostu albo jest dwa razy: "+trail);
    const changed = OLD.map((old,i) => mark(boards[i+1])===old ? 0 : i+1).filter(Boolean);
    assert(!changed.length,"dotychczasowe mosty wyglądają inaczej: "+changed);
    let had = [];
    for (const id of trail) {
      const at = "krok "+step(id)+", most "+id+": ", board = boards[id], {tools} = board;
      assert(started[id].step===step(id),at+"start podaje krok "+started[id].step);
      const ways = [board.plan,...(SHORT[id] ? [[...roads(board),...fromText(board,SHORT[id])]] : [])], prices = ways.map(beams => price(board,beams));
      assert(ways.every((beams,i) => drive(board,beams).key==="won" && prices[i]<=board.coins),at+"przykład nie działa albo jest za drogi: "+prices+" z "+board.coins);
      assert(Math.min(...prices)<=.8*board.coins,at+"na gwiazdkę nie starczy monet: "+prices+" z "+board.coins);
      assert(missing(board).every(e => tools.includes(e.type)),at+"brakuje narzędzia: "+tools);
      assert(had.every(tool => tools.includes(tool)) && tools.length<=had.length+1,at+"narzędzia zmieniły się z "+had+" na "+tools);
      had = tools;
    }
  }

  // Bez nowej rzeczy mostów z jej rozdziału nie da się przejść.
  function needed() {
    const free = (board,p) => [p.a,p.b].some(i => !board.nodes[i].pin && i>board.n+board.lower), beams = ["wood","steel","cable"];
    const tilted = ({nodes},{a,b}) => nodes[a].x!==nodes[b].x && nodes[a].y!==nodes[b].y;
    const without = {
      "przekątna":b => possible(b,["wood"],p => !tilted(b,p),b.start), stal:b => possible(b,["wood"]), lina:b => possible(b,["wood","steel"]),
      "trójkąt nad drogą":b => possible(b,["wood"],p => !free(b,p)), "własny węzeł":b => possible(b,beams,p => !free(b,p))
    };
    for (const [thing,ids] of [["przekątna",[1,23]],["stal",[3,26]],["trójkąt nad drogą",[27,28,4]],["lina",[29,5,30]],["własny węzeł",[31,6,7]]])
      for (const id of ids) assert(needs(boards[id]).includes(thing) && !without[thing](boards[id]),"most "+id+" da się przejść bez: "+thing);
    assert(!possible(boards[20],["wood"],() => true,boards[20].start) && possible(boards[20],["wood"]),"most 20 nie wymaga usunięcia belki");
    assert(blind({...boards[21],coins:Infinity},1).strongest,"na moście 21 monety niczego nie zmieniają");
    for (const id of [24,25]) assert(drive(boards[id],built(boards[id]),0).key==="won" && drive(boards[id],built(boards[id])).key==="broken","most "+id+" od razu utrzymuje autobus albo nie utrzymuje auta");
    for (const id of [2,22]) assert(drive(boards[id],boards[id].plan.filter(e => !isRoad(e))).key==="gap","na moście "+id+" jezdnia już leży");
  }

  // „Zobacz” przechodzi nawet ktoś, kto łączy kółka na ślepo, a oceniane mosty od piątego kroku już nie.
  function blindPlayers() {
    const passed = {odds:0,inOrder:0,strongest:0};
    for (const id of trail) {
      const {odds,inOrder,strongest} = blind(boards[id],effort[id]), {scored,practice} = started[id], easy = inOrder || strongest || odds>.25;
      assert(scored===!practice && (practice ? easy : step(id)<5 || !easy),
        `krok ${step(id)}, most ${id}: losowo ${Math.round(100*odds)}%, po kolei ${inOrder}, wszystko najmocniejsze ${strongest}, a ocena: ${scored}`);
      passed.odds += odds;
      passed.inOrder += inOrder;
      passed.strongest += strongest;
    }
    assert(Math.max(...Object.values(passed))<trail.length/2,"gracze na ślepo przechodzą "+JSON.stringify(passed)+" z "+trail.length);
  }

  // Pierwszy most rozdziału sam pokazuje, czego brakuje: pojazd wjeżdża i coś się poddaje.
  async function openings() {
    const seen = {18:"loose",1:"square",20:"buckle",22:"gap",24:"buckle",3:"buckle",27:"loose",29:"slack",31:"loose"};
    const g = await open(), {page,events} = g;
    for (const [id,key] of Object.entries(seen)) {
      await g.pick(step(+id));
      const {phase,message,progress} = await g.go();
      assert(message===key && (key==="gap" ? phase==="build" : phase==="fail" && progress>0),"most "+id+" bez budowania: "+message+", pojazd na "+progress);
      // Dotknięcie mostu, który się zawalił, wraca do budowania. Po pękniętej belce wracamy przyciskiem.
      if (["loose","slack","square"].includes(key)) {
        await g.wait(1200);
        const [side,down] = await page.evaluate(() => { const [x,y] = wreck.moves[mission.n>1 ? 1 : 0]; return [Math.abs(x*fall),y*fall]; });
        assert((key==="square" ? side : down)>.2,"most "+id+" nie ugina się pod pojazdem: "+[side,down]);
      }
      if (phase==="fail" && key==="buckle") await page.tap("#drive");
      const moves = await g.build(), after = await g.go(), result = events.levels.at(-1);
      assert(after.phase==="won" && result.level===+id && result.success && result.mistakes===(key==="gap" ? 0 : 1) && result.moves===moves,"most "+id+" po próbie: "+JSON.stringify({after,result}));
    }
    await g.close();
  }

  // Palec stawia wskazane mosty po kolei, a „Dalej” omija zaliczone. Wytężenie zgadza się z osobnym modelem.
  async function buildAll(ids) {
    const g = await open({done:trail.filter(id => !ids.includes(id))}), {page,events} = g;
    for (const [k,id] of ids.entries()) {
      assert(await page.textContent("#btnLevels")===step(id)+"/"+trail.length && g.begun().level===id,"zamiast mostu "+id+" otwiera się "+g.begun().level);
      const moves = await g.build(), {phase,peak} = await g.go(), result = events.levels.at(-1), model = drive(boards[id],boards[id].plan,undefined,.02).peak;
      assert(phase==="won" && events.levels.length===k+1 && result.level===id && result.success && !result.mistakes && !result.hints && result.moves===moves,"palec nie przeszedł mostu "+id+": "+JSON.stringify(result));
      assert(Math.abs(peak-model)<.02*model+.002,"most "+id+" jest wytężony na "+peak.toFixed(3)+", a osobny model daje "+model.toFixed(3));
      const bars = await page.evaluate(() => {
        const box = id => $(id).getBoundingClientRect(), traffic = convoy(mission,vehicle).reduce((sum,c) => sum+vehicles[c.kind].weight,0);
        return {ratio:box("bridgeLoad").width/box("trafficLoad").width*traffic,apart:box("load").right<=box("statusChip").left};
      });
      const weight = boards[id].plan.reduce((sum,e) => sum+STUFF[e.type].w*3*span(boards[id],e),0);
      assert(bars.apart && Math.abs(bars.ratio-weight)<.05*weight+.3,"most "+id+": paski ciężaru pokazują "+JSON.stringify(bars)+" zamiast "+weight);
      if (k<ids.length-1) await goNext(page,"#btnNext");
    }
    const {score,done} = events.progress.at(-1) || {};
    assert(done && score===trail.length && events.course.slice(0,2).join()===score+","+score,"po ostatnim moście trasa nie jest skończona: "+JSON.stringify(events.progress.at(-1)));
    await g.close();
  }

  // Brakuje monet na krótką belkę, dopóki stoi długa. Drugi przejazd po gotowym moście niczego nie dolicza.
  async function coins() {
    const g = await open({done:trail.filter(id => id!==20)}), {page,events} = g, board = boards[20], [short] = missing(board);
    const say = () => page.textContent("#say"), line = key => page.evaluate(key => LINES.pl[key],key), beams = () => page.evaluate(() => edges.length);
    await g.join(short);
    assert(await say()===await line("noCoins") && await beams()===board.start.length,"za droga belka: "+await say());
    await g.remove(roads(board)[0]);
    assert(await say()===await line("braceOnly") && await beams()===board.start.length,"bez jezdni w pasku można zdjąć drogę");
    await g.build();
    assert((await g.go()).phase==="won","most 20 nie działa po zdjęciu długiej belki");
    await page.tap("#drive");
    assert((await g.go()).phase==="won" && events.levels.length===1,"drugi przejazd po gotowym moście powiększył wynik");
    await g.pick(step(20));
    assert(await beams()===board.start.length && await page.evaluate(() => moves===0),"powtórka zostawiła gotowy most");
    await g.close();
  }

  // Stary zapis: zaliczenia, gwiazdki i zużyte podpowiedzi zostają przy swoich mostach, a żaden most się nie zamyka.
  async function oldSave() {
    const old = {lang:"pl",courseSig:"16:stary",story:6,done:[1,2,3,5,7],stars:[2],hints:{2:2,6:1},hintsAtWin:{2:2}}, bulb = () => g.page.textContent("#btnHint");
    let g = await open(old);
    assert(g.begun().level===18 && g.begun().step===1 && await bulb()==="💡2","stary zapis nie otworzył pierwszego nowego mostu: "+JSON.stringify(g.begun()));
    const rows = (await g.list()).flat();
    assert(rows.map(b => b.step).join()===trail.map(step).join() && rows.filter(b => b.done).map(b => trail[b.step-1]).sort((a,b) => a-b).join()===old.done.join()
      && rows.filter(b => b.star).map(b => trail[b.step-1]).join()==="2","na liście zaliczone są inne mosty: "+JSON.stringify(rows.filter(b => b.done || b.star)));
    await g.pick(step(6));
    assert(g.begun().level===6 && await bulb()==="💡1","most 6 ma "+await bulb());
    const later = g.saved();
    for (const [id,left] of [[2,0],[15,2],[18,2]]) {
      await g.pick(step(id));
      assert(g.begun().level===id && await bulb()==="💡"+left,"most "+id+" ma "+await bulb()+" zamiast "+left);
    }
    for (const key of ["done","stars","hints","hintsAtWin"]) assert(JSON.stringify(later[key])===JSON.stringify(old[key]),"zmieniło się pole "+key+": "+JSON.stringify(later[key]));
    await g.close();
    g = await open(later);
    assert(g.begun().level===6,"po powrocie zamiast wybranego mostu jest "+g.begun().level);
    await g.close();
    g = await open({done:trail.filter(id => id<17)});
    assert(g.events.course.slice(0,2).join()==="16,"+trail.length && 2*16>=trail.length,"kto przeszedł stare mosty, ma "+g.events.course);
    await g.close();
  }

  // Ten sam cel słychać najwyżej na dwóch mostach z rzędu, a reset go nie powtarza.
  async function voice() {
    const g = await open(), {page,events} = g, goals = async () => { const intros = new Set(await page.evaluate(() => Object.keys(LINES.pl).filter(k => k.endsWith("_intro")).map(k => LINES.pl[k]))); return events.speaks.map(s => s.text).filter(t => intros.has(t)); };
    for (const id of trail.slice(1)) await g.pick(step(id));
    const heard = await goals(), thrice = heard.findIndex((t,i) => i>1 && t===heard[i-1] && t===heard[i-2]);
    assert(thrice<0 && new Set(heard).size>=14,"trzeci raz z rzędu słychać: "+heard[thrice]+", a różnych celów jest "+new Set(heard).size);
    await page.tap("#btnReset");
    assert((await goals()).length===heard.length,"reset powtarza cel");
    await g.close();
  }

  // Trzy ekrany: lista w całości pod palcem, każdy rozdział ma swój obrazek, a po próbie i wygranej nic nie wychodzi poza ekran ani pod ⬅.
  async function screen(size) {
    const g = await open({done:trail.filter(id => id!==25)},size), {page} = g;
    const outside = () => page.evaluate(() => [...document.querySelectorAll(".app button, #scene, #say")].filter(b => {
      const r = b.getBoundingClientRect();
      return b.offsetParent && (r.x<68 && r.y<56 && b.id!=="scene" || r.x<0 || r.right>innerWidth || r.bottom>innerHeight || b.matches("button") && Math.min(r.width,r.height)<44);
    }).map(b => b.id || b.textContent));
    let wrong = await outside();
    await g.build();
    await g.go();
    wrong = [...wrong,...await outside()];
    assert(!wrong.length && await page.isVisible("#btnNext"),"za małe, poza ekranem albo pod ⬅: "+wrong);
    await page.tap("#btnLevels");
    const pictures = await page.locator(".chapter canvas").evaluateAll(all => new Set(all.map(c => c.toDataURL())).size);
    await page.tap("#btnPickerClose");
    const missed = (await g.list()).flat().filter(b => !b.fits).map(b => b.step);
    assert(pictures===chapters.length && !missed.length,"obrazków jest "+pictures+", a palec nie trafi na liście w "+missed);
    await g.close();
  }

  const problems = [], third = Math.ceil(trail.length/3), jobs = [
    ["Krzywa",curve], ["Nowość jest potrzebna",needed], ["Gracze na ślepo",blindPlayers], ["Pierwsze mosty rozdziałów",openings], ["Monety",coins], ["Stary zapis",oldSave], ["Lektor",voice],
    ...[0,1,2].map(k => trail.slice(k*third,(k+1)*third)).map(ids => ["Mosty "+step(ids[0])+"–"+step(ids.at(-1)),() => buildAll(ids)]),
    ...[[411,840],[360,740],[840,385]].map(size => ["Ekran "+size.join("×"),() => screen(size)])
  ];
  await Promise.all(Array.from({length:4},async () => {
    for (let job;(job = jobs.shift());) await Promise.resolve().then(job[1]).catch(error => problems.push(job[0]+": "+String(error.message).split("\n")[0]));
  }));
  assert(!problems.length,"\n    "+problems.sort().join("\n    "));
  return trail.length+" mostów w "+chapters.length+" rozdziałach postawionych palcem, siły zgodne z osobnym modelem, gracze na ślepo, stary zapis i lista na trzech ekranach";
}
