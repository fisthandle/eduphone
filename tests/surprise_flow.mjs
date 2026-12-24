// „Niespodzianka”: kto co wie, cała drabina, plansze prawdziwym dotykiem, dzwonek i cofanie czasu, podpowiedzi, lektor.
import fs from "node:fs";
import vm from "node:vm";

const GAME = new URL("../kids-library/games/niespodzianka/", import.meta.url);
const {HOUSES,CHAPTERS} = vm.runInNewContext(fs.readFileSync(new URL("boards.js",GAME),"utf8")+";({HOUSES,CHAPTERS})");
const WHO = ["ola","tomek","zuzia"];
const WAKE = 20_000;

/* Niezależny model. Gra poprawia pamięć dzieci po każdym ruchu. Tu powstaje tylko kronika zdarzeń z prezentem,
   a dziecko wie tyle, ile wynika z ostatniego zdarzenia, które mogło zobaczyć. */
function readHouse(text) {
  const house = {rooms:0,furniture:[],doors:new Set(),windows:new Set(),locks:new Set()};
  for (const part of text.split(" ")) {
    const [,a,kind,b] = part.match(/^(\d)([-~x])(\d)$/) || [];
    if (!kind) part.split(":")[1].split(",").forEach(() => house.furniture.push(house.rooms)), house.rooms++;
    else for (const pair of [a+b,b+a]) ({"-":house.doors,"~":house.windows,"x":house.locks})[kind].add(pair);
  }
  return house;
}
const BOARDS = CHAPTERS.flatMap((rows,chapter) => rows.map((row,nth) => {
  const [nr,plan,kids,open,before,goal,limit] = row.split(" ");
  const board = {nr:+nr,row,chapter,nth,plan,house:readHouse(HOUSES[plan]),kids:[...kids].map(k => WHO.findIndex(name => name[0]===k)),
    limit:parseInt(limit),letter:limit.endsWith("n"),goal:[...goal],deep:goal.length>kids.length+1};
  const first = {bear:+open[0],gift:undefined,at:[...open.slice(1)].map(Number),letter:undefined,story:[]};
  board.start = (before==="." ? [] : before.split(",")).reduce((s,move) => step(board,s,move),first);
  return board;
}));
const inView = (house,from,room) => from===room || house.windows.has(""+from+room);
function step({house,letter},s,move) {
  const kind = move[0], n = +move[1], to = +move[2];
  // Zdarzenie: co widać, w których pokojach, gdzie kto stał i (przy liściku) kto jeden go przeczytał.
  const note = (spot,rooms,at = s.at,reader) => [...s.story,{spot,rooms,at,reader}];
  if (kind==="b") return house.doors.has(""+s.bear+n) ? {...s,bear:n,story:s.gift===undefined ? note("?",[s.bear,n]) : s.story} : undefined;
  if (kind==="h") return s.gift===undefined && house.furniture[n]===s.bear ? {...s,gift:n,story:note(n,[s.bear])} : undefined;
  if (kind==="t") return house.furniture[s.gift]===s.bear ? {...s,gift:undefined,story:note("?",[s.bear])} : undefined;
  if (kind==="k") {
    if (!house.doors.has(""+s.at[n]+to)) return undefined;
    const at = s.at.with(n,to), next = {...s,at};
    if (s.letter?.room===to) next.story = note(s.letter.spot,[],at,n);
    if (s.gift===undefined && inView(house,to,s.bear)) next.story = note("?",[s.bear],at);
    return next;
  }
  const reach = n===s.bear || house.doors.has(""+s.bear+n) || house.locks.has(""+s.bear+n);
  if (!letter || s.letter || s.gift===undefined || !reach) return undefined;
  const readers = s.at.flatMap((room,k) => room===n ? [{spot:s.gift,rooms:[],at:s.at,reader:k}] : []);
  return {...s,letter:{room:n,spot:s.gift},story:[...s.story,...readers]};
}
const saw = ({house},{rooms,at,reader},k) => reader===undefined ? rooms.some(room => inView(house,at[k],room)) : reader===k;
const knows = (board,s,k) => s.story.findLast(event => saw(board,event,k))?.spot ?? "?";
// Co pierwsze dziecko myśli o drugim: ostatnie, co widziało razem z nim, mając je na oku.
const together = (board,event) => event.reader===undefined && saw(board,event,0) && saw(board,event,1) && inView(board.house,event.at[0],event.at[1]);
const guesses = (board,s) => s.story.findLast(event => together(board,event))?.spot ?? "?";
const picture = (board,s) => [s.gift,...s.at.map((_,k) => knows(board,s,k)),...(board.deep ? [guesses(board,s)] : [])];
const done = (board,s) => s.gift!==undefined && picture(board,s).every((is,i) => board.goal[i]==="-" || board.goal[i]===""+is);
function steps(board,s) {
  const {rooms,furniture} = board.house, each = [...Array(rooms).keys()];
  return [...each.map(r => "b"+r),...furniture.map((_,i) => "h"+i),"t",...s.at.flatMap((_,k) => each.map(r => "k"+k+r)),...each.map(r => "n"+r)]
    .flatMap(move => { const next = step(board,s,move); return next ? [[move,next]] : []; });
}
const same = (board,s) => [s.bear,s.at,s.letter?.room,s.letter?.spot,picture(board,s)].join("|");
// Z kroniki zostaje to, co ktoś ma jeszcze w głowie. Dzięki temu przeszukiwanie jest krótkie.
function trim(board,s) {
  const keep = new Set(s.at.map((_,k) => s.story.findLastIndex(event => saw(board,event,k))));
  if (board.deep) keep.add(s.story.findLastIndex(event => together(board,event)));
  return {...s,story:s.story.filter((_,i) => keep.has(i))};
}
// Najkrótsza droga do celu, policzona bez udziału gry.
function solve(board,from = board.start,left = board.limit,wanted = s => done(board,s)) {
  if (wanted(from)) return [];
  const known = new Set([same(board,from)]);
  let edge = [[trim(board,from),[]]];
  for (let n=0; n<left; n++) {
    const further = [];
    for (const [s,path] of edge) for (const [move,next] of steps(board,s)) {
      const key = same(board,next);
      if (known.has(key)) continue;
      known.add(key);
      if (wanted(next)) return [...path,move];
      further.push([trim(board,next),[...path,move]]);
    }
    edge = further;
  }
  return undefined;
}
const run = (board,path,from = board.start) => path.reduce((s,move) => s && step(board,s,move),from);
function dice(seed) {
  return n => {
    seed = seed+0x6d2b79f5|0;
    let t = Math.imul(seed^seed>>>15,seed|1);
    t ^= t+Math.imul(t^t>>>7,t|61);
    return ((t^t>>>14)>>>0)%n;
  };
}

/* Strategie bez patrzenia na kartę. Każda dostaje najlepszą wersję: wystarczy, że wygrywa jeden z równych wyborów. */
function walk({house},from,to) {
  const known = new Map([[from,[]]]);
  for (const room of known.keys()) for (let next=0; next<house.rooms; next++) {
    if (house.doors.has(""+room+next) && !known.has(next)) known.set(next,[...known.get(room),next]);
  }
  return known.get(to);
}
function blindWins(board) {
  const {house,start,limit} = board, wins = path => path.length<=limit && (s => s && done(board,s))(run(board,path));
  const fetch = start.gift===undefined ? [] : [...walk(board,start.bear,house.furniture[start.gift]).map(r => "b"+r),"t"];
  const bear = start.gift===undefined ? start.bear : house.furniture[start.gift];
  // Jak najdalej od wszystkich, na ile starczy ruchów.
  const far = house.furniture.flatMap((room,i) => {
    const way = walk(board,bear,room), path = way && [...fetch,...way.map(r => "b"+r),"h"+i];
    return path?.length<=limit ? [{path,away:Math.min(...start.at.map(at => walk(board,at,room)?.length ?? 9))}] : [];
  });
  const most = Math.max(...far.map(({away}) => away));
  // Wszyscy z pokoju Misia wychodzą, a prezent zostaje w tym pokoju.
  let leave = [[]];
  start.at.forEach((room,k) => {
    if (room!==start.bear) return;
    const ways = [...Array(house.rooms).keys()].filter(next => house.doors.has(""+room+next));
    leave = leave.flatMap(path => ways.map(next => [...path,"k"+k+next]));
  });
  const here = house.furniture.flatMap((room,i) => room===start.bear ? ["h"+i] : []);
  const hide = start.gift===undefined ? here.map(move => [move]) : [[],...(bear===start.bear ? here.map(move => ["t",move]) : [])];
  return [
    ["nic nie robi i dzwoni",wins([])],
    ["chowa jak najdalej",far.some(({path,away}) => away===most && wins(path))],
    ["wyprowadza wszystkich",leave.some(path => hide.some(end => wins([...path,...end])))]
  ].filter(([,won]) => won).map(([name]) => name);
}

function boardsAreSound(assert) {
  assert(CHAPTERS.map(rows => rows.length).join()==="10,20,25,20,25,20" && BOARDS.every(({nr},i) => nr===i+1),"Trasa powinna mieć 120 plansz po kolei");
  assert(new Set(BOARDS.map(({row}) => row.split(" ").slice(1).join(" "))).size===120,"Dwie plansze są takie same");
  const random = dice(5), best = [];
  for (const board of BOARDS) {
    const {nr,house,kids,chapter,goal,limit,letter} = board, path = solve(board);
    assert(path?.length>=2,"Plansza "+nr+(path ? " jest prawie gotowa na starcie" : " nie ma rozwiązania w "+limit+" ruchach"));
    best.push(path);
    assert(chapter===3 || (!letter && !house.windows.size && !house.locks.size),"Plansza "+nr+" ma okno, klucz albo liścik przed swoim rozdziałem");
    assert(kids.length===(chapter<2 ? 1 : chapter===4 ? 3 : chapter===3 ? kids.length : 2) && board.deep===(chapter===5),"Plansza "+nr+" ma złą obsadę");
    // Nagrania „ma szukać w złym miejscu” są tylko dla Oli i Tomka.
    assert(goal.slice(1,kids.length+1).every((mind,k) => kids[k]!==2 || "?-".includes(mind) || mind===goal[0]),"Plansza "+nr+" chce od Zuzi czegoś, czego lektor nie powie");
    if (nr<5) continue;
    const blind = blindWins(board);
    assert(!blind.length,"Planszę "+nr+" wygrywa ktoś, kto "+blind);
    let lucky = 0;
    for (let game=0; game<200; game++) {
      let s = board.start, won = false;
      for (let n=0; n<limit && !won; n++) {
        const list = steps(board,s);
        s = trim(board,list[random(list.length)][1]);
        won = done(board,s);
      }
      lucky += won;
    }
    assert(lucky<=18,"Losowe ruchy wygrywają planszę "+nr+" "+lucky+" razy na 200");
  }
  // Rozdział jest coraz trudniejszy, ale nie schodkami: po dłuższej planszy bywa krótsza.
  const mean = list => list.reduce((sum,path) => sum+path.length,0)/list.length;
  CHAPTERS.forEach((rows,chapter) => {
    const mine = best.filter((_,i) => BOARDS[i].chapter===chapter), half = mine.length>>1;
    assert(mean(mine.slice(half))>mean(mine.slice(0,half)),"Rozdział "+(chapter+1)+" nie robi się trudniejszy");
  });
  return best;
}

// Od drugiego rozdziału gra co trzecia plansza. Z every = 1 przechodzi wszystkie 120.
export async function surpriseFlow(browser,{attachKidsEnv,startGame,goNext,assert,every = 3}) {
  const best = boardsAreSound(assert);
  // Licznik dotknięć, który aplikacja wstrzykuje do gry. Bez dotknięć raport nie pokaże porzuconej planszy.
  const java = fs.readFileSync(new URL("../kids/src/pl/devices/kids/GameActivity.java",import.meta.url),"utf8");
  const [,counter] = java.match(/TELEMETRY_JS =([^]*?"\}\)\(\);")/) || [];
  assert(counter,"Nie ma już TELEMETRY_JS w GameActivity.java");

  // Czas gry prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(ctx,stateBox = {raw:""}) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(15_000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:0});
    await page.clock.pauseAt(60_000); // z zapasem: do tej chwili zegar biegnie prawdziwym czasem
    await page.goto("https://kids.local/niespodzianka/index.html",{waitUntil:"load"});
    const card = events.speaks.map(s => s.text);
    // Na zajętym komputerze pierwsza klatka trwa dłużej, niż czeka startGame.
    await page.locator("#kidsStartPlay").click({trial:true});
    await startGame(page);
    await page.evaluate("window.touches=[]; KidsBridge.logTouch=kind=>touches.push(kind); "+vm.runInNewContext(counter));
    const touch = await ctx.newCDPSession(page);
    const send = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const wait = ms => page.clock.runFor(ms);
    // Animacje biegną prawdziwym czasem, więc przed każdym spojrzeniem i dotknięciem trafiają od razu na koniec.
    await page.evaluate(() => { window.settle = () => document.getAnimations().forEach(run => { if (run.effect.getComputedTiming().endTime<1e6) run.finish(); }); });
    // Wszystko, co widać: kto w którym pokoju stoi, gdzie jest prezent, co jest w chmurkach i na karcie.
    const look = () => page.evaluate(who => {
      settle();
      const rect = el => el.getBoundingClientRect(), css = (el,name) => el.style.getPropertyValue(name);
      const rooms = [...document.querySelectorAll("[data-room]")].map(rect);
      const roomOf = el => {
        const {x,width,bottom} = rect(el), at = x+width/2;
        return rooms.findIndex(r => at>=r.left && at<=r.right && bottom-6>=r.top && bottom-6<=r.bottom);
      };
      const cloud = el => {
        const thing = el?.querySelector(".thing");
        return !el ? undefined : thing ? KINDS[css(thing,"--k")] : "?";
      };
      const kids = board.kids.map(k => document.querySelector(`[data-who=${who[k]}]`)), bear = document.querySelector("[data-who=mis]");
      const mark = el => { const m = el.querySelector(".verdict"); return m ? css(m,"--c")==="0" : undefined; };
      return {
        phase, at:kids.map(roomOf), bear:roomOf(bear), holds:css(bear,"--p")==="3",
        gift:[...document.querySelectorAll("[data-box] .thing")].findIndex(el => css(el,"--s")==="1"),
        clouds:kids.map(el => cloud(el.querySelector(":scope > .cloud"))), faces:kids.map(el => MOODS[css(el.querySelector(":scope > .head"),"--m") || 0]),
        marks:[...document.querySelectorAll("#goal button")].map(mark), lamps:[...document.querySelectorAll(".bulb")].filter(el => css(el,"--b")!=="4").length,
        note:document.querySelectorAll(".letter").length, won:!document.querySelector("#win").hidden,
        cut:[...document.querySelectorAll("#prize > *")].filter(el => {
          const face = rect(el), bubble = rect(document.querySelector("#win"));
          return face.left<bubble.left || face.right>bubble.right || face.top<bubble.top || face.bottom>bubble.bottom;
        }).length,
        hand:!!document.querySelector("#hand"), prints:document.querySelectorAll(".print").length, ghost:document.querySelectorAll(".ghost").length,
        pulse:[...document.querySelectorAll(".foot .pulse, .foot .spin")].map(el => el.id+(el.matches(".spin") ? " kręci się" : "")).join(),
        lit:[...document.querySelectorAll(".lit")].map(el => el.dataset.room ? "pokój "+el.dataset.room : "mebel "+el.dataset.box)
      };
    },WHO);
    // Punkty na osobie, meblu, liściku albo wolnej podłodze, w które da się trafić palcem.
    const aim = (...targets) => page.evaluate(([targets,who]) => {
      settle();
      return targets.map(([kind,n]) => {
        const el = document.querySelector(kind==="room" ? `[data-room="${n}"]` : kind==="box" ? `[data-box="${n ?? now.gift}"]`
          : kind==="note" ? "#letterBtn" : `[data-who=${n<0 ? "mis" : who[board.kids[n]]}]`), r = el.getBoundingClientRect();
        for (const fy of kind==="room" ? [.93,.8,.6,.3,.15] : [.4,.25,.6,.15,.75,.9]) for (const fx of [.5,.3,.7,.2,.8,.4,.6,.1,.9]) {
          const x = r.x+r.width*fx, y = r.y+r.height*fy, hit = document.elementFromPoint(x,y);
          if (hit===el || el.contains(hit)) return [x,y];
        }
        return null;
      });
    },[targets,WHO]);
    const spot = async (...target) => (await aim(target))[0];
    async function drag(from,to,name) {
      assert(from && to,"Nie da się dotknąć: "+name);
      // Palec zostaje na ekranie około 0,1 s. Gest bez trwania nie pokazałby, że zmiana układu go przerywa.
      const held = () => new Promise(end => setTimeout(end,45));
      await send("touchStart",from);
      await held();
      await Promise.all([send("touchMove",from.map((v,i) => v+(to[i]-v)*.4)),send("touchMove",to)]);
      await held();
      await send("touchEnd");
      await wait(900);
    }
    // Jeden ruch z zapisu, zrobiony palcem.
    async function move(m) {
      const n = +m[1], bear = ["kid",-1];
      const [from,to] = await aim(...{k:[["kid",n],["room",+m[2]]],b:[bear,["room",n]],h:[bear,["box",n]],t:[["box"],bear],n:[["note"],["room",n]]}[m[0]]);
      await drag(from,to,m);
    }
    // Obrót telefonu. Nowy obserwator odzywa się po tym z gry, więc układ jest już zmieniony.
    async function turn(width,height) {
      await page.setViewportSize({width,height});
      await page.evaluate(() => new Promise(done => new ResizeObserver((_,watch) => { watch.disconnect(); done(); }).observe(house)));
    }
    const touchAt = async (...what) => {
      await page.touchscreen.tap(...await spot(...what));
      await wait(900);
    };
    async function tap(selector) {
      const at = await page.evaluate(sel => {
        settle();
        const el = document.querySelector(sel), r = el?.getBoundingClientRect();
        if (!r || el.disabled || (el.offsetWidth ?? r.width)<44 || (el.offsetHeight ?? r.height)<44) return null; // wciśnięty przycisk jest przez chwilę mniejszy
        const x = r.x+r.width/2, y = r.y+r.height/2;
        window.tapped = new Promise(done => addEventListener("click",done,{once:true,capture:true}));
        return el.contains(document.elementFromPoint(x,y)) ? [x,y] : null;
      },selector);
      assert(at,"Nie da się dotknąć "+selector);
      await page.touchscreen.tap(...at);
      const clicked = page.evaluate(() => window.tapped.then(() => true)).catch(() => false);
      assert(await Promise.race([clicked,new Promise(end => setTimeout(end,10_000))]),"Połknięte dotknięcie "+selector);
    }
    // Dzwonek i całe przyjęcie.
    async function ring() {
      await tap("#bell");
      for (let n=0; n<12 && await page.evaluate(() => phase==="show"); n++) await wait(900);
      await wait(600);
    }
    const said = from => [...events.speaks.slice(from.speaks).map(s => s.text),...events.speakSeqs.slice(from.seqs).flat().map(s => s.text)];
    const mark = () => ({speaks:events.speaks.length,seqs:events.speakSeqs.length});
    const go = async nr => { await page.evaluate(id => start(id),nr); await wait(3500); };
    const level = () => page.evaluate(() => board.id);
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,actions,look,spot,drag,move,turn,touchAt,send,tap,ring,said,mark,go,level,wait,clean,card,stateBox,close:() => page.close()};
  }
  const phone = (width,height) => browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:"reduce"});
  const lines = JSON.parse(JSON.stringify(vm.runInNewContext(
    fs.readFileSync(new URL("index.html",GAME),"utf8").match(/const LINES = ({[^]*?\n});/)[1].replace(/KidsStart\.(..)\.help/g,'"help_$1"').replace(/^/,"(")+")")));

  // Co widać na planszy, musi zgadzać się z modelem.
  function compare(board,s,seen,when) {
    const {nr} = board, where = "Plansza "+nr+", "+when+": ";
    assert(seen.at.join()===s.at.join() && seen.bear===s.bear,where+"osoby stoją w "+seen.at+"/"+seen.bear+" zamiast "+s.at+"/"+s.bear);
    assert(seen.holds===(s.gift===undefined) && seen.gift===(s.gift ?? -1),where+"prezent jest w "+seen.gift+" zamiast "+s.gift);
    assert(seen.note===(s.letter ? 1 : 0),where+"liścik nie zgadza się z ruchami");
  }
  const kinds = board => HOUSES[board.plan].split(" ").flatMap(part => part.split(":")[1]?.split(",") || []);
  const inCloud = (board,s) => s.at.map((_,k) => { const spot = knows(board,s,k); return spot==="?" ? "?" : kinds(board)[spot]; });
  // Zdania o celu planszy w kolejności karty.
  const cues = board => [...board.kids.flatMap((who,k) => {
    const mind = board.goal[k+1];
    return mind==="-" ? [] : [WHO[who]+(mind==="?" ? "_no" : mind===board.goal[0] ? "_yes" : "_wrong")];
  }),...(board.deep ? ["idea"] : [])];
  const has = (board,key) => key==="window" ? board.house.windows.size>0 : board.letter;
  const firsts = Object.fromEntries(["window","letter"].map(key => [key,BOARDS.filter(b => has(b,key)).slice(0,2)]));
  // Po dzwonku każdy idzie tam, gdzie według siebie znajdzie prezent. Kto nie wie, zostaje.
  const homes = (board,s) => s.at.map((room,k) => { const spot = knows(board,s,k); return spot==="?" ? room : board.house.furniture[spot]; });

  // Co powinno być na karcie po dzwonku: prezent, dzieci w kolejności i na końcu myśl o drugim dziecku.
  const marks = (board,s) => picture(board,s).flatMap((is,i) => board.goal[i]==="-" || (!i && board.goal[0]==="?") ? [] : [s.gift!==undefined && board.goal[i]===""+is]);

  // Reguły gry i kronika muszą mówić to samo o każdym stanie, także takim, którego nie ma na dobrej drodze.
  async function rules() {
    const ctx = await phone(411,840);
    try {
      const g = await open(ctx);
      const runs = JSON.parse(await g.page.evaluate(() => JSON.stringify(BOARDS.flatMap(b => Array.from({length:20},(_,n) => {
        const path = [], seen = [];
        let s = b.start, seed = b.id*1000+n;
        for (let i=0; i<=b.limit+2; i++) {
          const list = moves(b,s);
          seen.push([s.bear,s.gift,s.at,s.mind,b.goal.idea===undefined ? null : s.idea,fits(b,s),list.map(([move]) => move).sort()]);
          seed = (seed*48271+11)%2147483647;
          const [move,next] = list[seed%list.length];
          path.push(move);
          s = next;
        }
        return {nr:b.id,path,seen};
      })))));
      const place = spot => spot===undefined || spot==="?" ? -1 : spot;
      for (const {nr,path,seen} of runs) {
        const board = BOARDS[nr-1];
        let s = board.start;
        await new Promise(setImmediate);
        seen.forEach((is,i) => {
          if (i) s = step(board,s,path[i-1]);
          const mine = [s.bear,place(s.gift),s.at,s.at.map((_,k) => place(knows(board,s,k))),board.deep ? place(guesses(board,s)) : null,done(board,s),steps(board,s).map(([move]) => move).sort()];
          assert(JSON.stringify(is)===JSON.stringify(mine),"Plansza "+nr+" po "+path.slice(0,i)+": gra ma "+JSON.stringify(is)+", a z kroniki wynika "+JSON.stringify(mine));
        });
      }
      const longer = await g.page.evaluate(best => BOARDS.filter((b,i) => solve(b,b.start,b.limit)?.length!==best[i]).map(b => b.id),best.map(path => path.length));
      assert(!longer.length,"Żarówka zna gorszą drogę niż najkrótsza na planszach "+longer);
      g.clean();
      return runs.length+" losowych przebiegów";
    } finally {
      await ctx.close();
    }
  }

  // Kolejne plansze najkrótszą drogą, od karty do „Dalej”.
  async function climb(chapter,size,{lang = "pl",quick = false} = {}) {
    const stage = BOARDS.filter(b => b.chapter===chapter && (!chapter || b.nth%every===0 || Object.values(firsts).flat().includes(b)));
    const solved = BOARDS.filter(b => !stage.includes(b)).map(b => b.nr), ctx = await phone(...size);
    try {
      const g = await open(ctx,{raw:JSON.stringify({solved,lang,curLevel:stage[0].nr})}), {page,events} = g, text = lines[lang];
      const order = [];
      let heard = {speaks:g.card.length,seqs:0}, before;
      assert(g.card.join()===text[cues(stage[0])[0]],"Karta wejścia mówi: "+g.card);
      while (order.length<stage.length) {
        const nr = await g.level(), board = BOARDS[nr-1], path = best[nr-1], info = g.actions("level_start").at(-1);
        assert(stage.includes(board) && !order.includes(nr),"Plansza "+nr+" wróciła mimo zaliczenia");
        assert(info.level===nr && info.lesson===chapter+1 && info.scored===(nr>4) && info.practice===(nr<5),"Zły opis planszy "+nr+": "+JSON.stringify(info));
        // Lektor mówi tylko o tym, co nowe, najwyżej dwa zdania. Cel pierwszej planszy powiedziała karta.
        const news = Object.keys(firsts).filter(key => firsts[key].includes(board));
        const fresh = before ? [...news,...cues(board).filter(key => !cues(before).includes(key))].slice(0,2) : news;
        assert(g.said(heard).join("|")===fresh.map(key => text[key]).join("|"),"Zapowiedź planszy "+nr+": "+g.said(heard)+" zamiast "+fresh);
        before = board;
        // Powolne przejście niczego nie omija.
        await g.wait(3500);
        if (!quick) await page.clock.fastForward(22_000);
        const live = chapter<2 && board.nth<5;
        let s = board.start;
        compare(board,s,await g.look(),"start");
        for (const [i,m] of path.entries()) {
          await g.move(m);
          s = step(board,s,m);
          const seen = await g.look();
          compare(board,s,seen,"ruch "+(i+1)+" ("+m+")");
          assert(seen.lamps===board.limit-i-1,"Plansza "+nr+": świeci "+seen.lamps+" lampek po "+(i+1)+" ruchach");
          assert(seen.clouds.join()===(live ? inCloud(board,s) : s.at.map(() => undefined)).join(),"Plansza "+nr+", ruch "+(i+1)+": w chmurkach jest "+seen.clouds+" zamiast "+(live ? inCloud(board,s) : "pustki"));
          assert(seen.hand===(nr===1 && s.gift===undefined),"Plansza "+nr+", ruch "+(i+1)+": dłoń z zaproszeniem"+(seen.hand ? " jest" : " znikła"));
          assert(!events.levels.length || events.levels.at(-1).level!==nr,"Plansza "+nr+" skończyła się przed dzwonkiem");
        }
        heard = g.mark();
        await g.ring();
        const seen = await g.look(), result = events.levels.at(-1);
        assert(seen.won && seen.marks.join()===marks(board,s).join() && seen.marks.every(ok => ok),"Plansza "+nr+": po dobrej drodze "+path+" karta pokazuje "+seen.marks);
        assert(!seen.cut,"Plansza "+nr+": w dymku wygranej nie mieszczą się buzie: "+seen.cut);
        assert(events.levels.length===order.length+1 && result.success && result.level===nr && result.moves===path.length && !result.mistakes && !result.hints,
          "Zły wynik planszy "+nr+": "+JSON.stringify(result));
        assert(seen.at.join()===homes(board,s).join(),"Plansza "+nr+": na przyjęciu dzieci są w "+seen.at+" zamiast "+homes(board,s));
        assert(g.said(heard).join()===(order.length%3 ? "" : text.surprise),"Lektor po planszy "+nr+": "+g.said(heard));
        heard = g.mark();
        order.push(nr);
        if (order.length<stage.length) await goNext(page,"#nextBtn");
      }
      // Szybkie wygrane omijają pojedyncze plansze. Wracają na końcu.
      const skipped = g.actions("skip").map(a => a.skipped), first = order.slice(0,order.length-skipped.length), later = order.slice(first.length);
      assert(first.every((nr,i) => !i || nr>first[i-1]) && later.toSorted((a,b) => a-b).join()===skipped.join() && !!skipped.length===quick,"Zła kolejność plansz: "+order+", ominięte "+skipped);
      const drags = await page.evaluate(() => touches.filter(kind => kind==="drag").length), moves = g.actions("move").length;
      assert(drags===moves,"Aplikacja policzyła "+drags+" przeciągnięć z "+moves);
      const {score,done:end} = events.progress.at(-1);
      assert(score===120 && end && await page.textContent("#nextBtn")==="↺","Koniec trasy nie jest końcem");
      await goNext(page,"#nextBtn");
      assert(await g.level()===1,"Po ostatniej planszy trasa nie zaczyna się od nowa");
      g.clean();
      return order.length;
    } finally {
      await ctx.close();
    }
  }

  // Dzwonek przed czasem: karta pokazuje, co się nie zgadza, a zegar cofa wszystko i zostawia ślady próby.
  async function failing() {
    const board = BOARDS[32], {nr} = board;
    // Prezent leży dobrze, ale jedno dziecko wie za dużo albo za mało.
    const path = solve(board,board.start,board.limit,s => s.gift===+board.goal[0] && marks(board,s).filter(ok => !ok).length===1), end = run(board,path);
    const other = steps(board,board.start).flatMap(([m,s]) => { const rest = m!==best[nr-1][0] && solve(board,s,board.limit-1); return rest ? [[m,...rest]] : []; })[0];
    assert(other,"Plansza "+nr+" ma tylko jedną kolejność");
    const ctx = await phone(411,840);
    try {
      let g = await open(ctx,{raw:JSON.stringify({curLevel:nr,solved:BOARDS.slice(0,nr-1).map(b => b.nr)})});
      await g.wait(3500);
      const quiet = g.mark();
      const lose = async (from = path) => {
        for (const m of from) await g.move(m);
        await g.ring();
        return g.look();
      };
      let seen = await lose();
      assert(seen.pulse==="againBtn","Po porażce powinien pulsować zegar, a jest: "+seen.pulse);
      assert(seen.phase==="lost" && !seen.won && seen.marks.join()===marks(board,end).join(),"Karta po porażce pokazuje "+seen.marks+" zamiast "+marks(board,end));
      assert(seen.at.join()===homes(board,end).join(),"Po porażce dzieci stoją w "+seen.at+" zamiast "+homes(board,end));
      const wrong = marks(board,end).slice(1).map(ok => !ok);
      assert(seen.faces.every((face,k) => (face==="sad")===wrong[k]),"Smuci się nie to dziecko: "+seen.faces);
      let result = g.events.levels.at(-1);
      assert(g.events.levels.length===1 && !result.success && result.level===nr && result.mistakes===1 && result.moves===path.length,"Zły zapis porażki: "+JSON.stringify(result));
      assert(await g.page.isHidden("#bell") && await g.page.isDisabled("#undoBtn") && await g.page.isDisabled("#hintBtn"),"Po porażce powinien zostać tylko zegar");
      // Obrót po porażce: nadal widać, kto gdzie szukał, a cały dom mieści się na ekranie.
      await g.turn(840,385);
      const turned = await g.look(), spare = await g.page.evaluate(() => {
        const [walls,area] = [".shell","#house"].map(sel => document.querySelector(sel).getBoundingClientRect());
        return Math.min(walls.left-area.left+3,area.right-walls.right+3,innerHeight-walls.bottom);
      });
      assert(turned.at.join()===seen.at.join() && spare>=0,"Po obrocie dzieci stoją w "+turned.at+", a dom wystaje o "+-spare);
      await g.turn(411,840);
      await g.tap("#againBtn");
      await g.wait(3000);
      seen = await g.look();
      compare(board,board.start,seen,"po cofnięciu czasu");
      const walked = path.filter(m => "kb".includes(m[0])).length;
      assert(seen.prints===2*walked && seen.ghost===1 && seen.lamps===board.limit,"Po cofnięciu brakuje śladów albo lampek: "+JSON.stringify(seen));
      assert(!g.said(quiet).length,"Lektor komentuje porażkę: "+g.said(quiet));

      // Wyjście z gry tuż po porażce: ta sama plansza od początku, ze śladami.
      await lose();
      g.clean();
      await g.close();
      g = await open(ctx,g.stateBox);
      await g.wait(3500);
      const back = await g.look();
      compare(board,board.start,back,"po powrocie do gry");
      assert(await g.level()===nr && back.prints===seen.prints && back.ghost===1,"Powrót do gry zgubił ślady próby");

      // Inna kolejność ruchów też jest dobra, a wynik pamięta obie porażki.
      seen = await lose(other);
      result = g.events.levels.at(-1);
      assert(seen.won && result.success && result.mistakes===2 && result.moves===other.length,"Inna dobra droga "+other+" daje "+JSON.stringify(result));
      // Powtórka od nowa niczego nie dziedziczy.
      await g.tap("#resetBtn");
      await g.wait(3500);
      assert(!(await g.look()).prints,"Po wygranej zostały ślady starej próby");
      seen = await lose(best[nr-1]);
      assert(seen.won && !g.events.levels.at(-1).mistakes,"Powtórka dziedziczy porażki: "+JSON.stringify(g.events.levels.at(-1)));

      // Prezent w łapach Misia widzą wszyscy, więc nikt nie ma racji. Po trzech porażkach pulsuje lista plansz.
      await g.go(34);
      for (let n=0; n<3; n++) {
        assert(!await g.page.locator("[data-kids-exit]").count(),"Wyjście z planszy pulsuje już po "+n+" próbach");
        seen = await lose(["t"]);
        assert(seen.phase==="lost" && seen.pulse==="againBtn" && seen.holds && seen.marks.every(ok => ok===false) && seen.faces.every(face => face==="sad"),"Dzwonek z prezentem w łapach: "+JSON.stringify(seen));
        await g.tap("#againBtn");
        await g.wait(3000);
      }
      assert(await g.page.locator("#lvlLabel[data-kids-exit]").count()===1,"Po trzech porażkach nie widać wyjścia z planszy");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Gesty na wąskim ekranie: co wolno, czego nie, cofanie bez końca i powrót w połowie planszy.
  async function fingers() {
    const ctx = await phone(360,740), board = BOARDS[66], {nr,limit,start} = board;
    try {
      let g = await open(ctx,{raw:JSON.stringify({curLevel:nr,solved:BOARDS.slice(0,nr-1).map(b => b.nr)})}), s = start;
      await g.wait(3500);
      const quiet = g.mark();
      const still = async when => {
        const seen = await g.look();
        compare(board,s,seen,when);
        assert(seen.lamps===limit-g.actions("move").length+g.actions("undo").length && !seen.lit.length,when+": świeci "+seen.lamps+" lampek i "+seen.lit);
        return seen;
      };
      const go = (...path) => { s = run(board,path,s); };
      // Ola w pokoju 3 ma jedne drzwi otwarte, do 1, i jedne na klucz, do 2.
      const ola = await g.spot("kid",0), next = await g.spot("room",1);
      await g.send("touchStart",ola);
      await g.send("touchMove",[ola[0],ola[1]-60]);
      assert((await g.look()).lit.join()==="pokój 1","Przeciągana osoba nie pokazuje, dokąd może iść: "+(await g.look()).lit);
      await g.page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await g.send("touchMove",next);
      await g.send("touchEnd");
      await g.wait(900);
      await still("przerwany gest");
      await g.drag(ola,await g.spot("room",2),"drzwi na klucz");
      await still("drzwi na klucz");
      await g.drag(ola,[ola[0],730],"poza dom");
      await still("puszczenie poza domem");
      await g.send("touchStart",ola);
      await g.send("touchMove",next);
      await g.turn(740,360);
      await g.send("touchEnd");
      await g.wait(900);
      await still("obrót w trakcie gestu");
      await g.turn(360,740);
      assert(g.actions("missed").length===2 && !g.actions("move").length,"Nieudane gesty zostawiły ruch");
      // Prezentu nie weźmie nikt z daleka. Miś jest w innym pokoju.
      await g.drag(await g.spot("box",0),next,"prezent z daleka");
      await still("prezent z daleka");

      // Zamiast ciągnąć, można dotknąć osoby, a potem miejsca.
      await g.touchAt("kid",0);
      assert((await g.look()).lit.join()==="pokój 1","Dotknięta osoba nie pokazuje, dokąd może iść");
      await g.touchAt("room",1);
      go("k01");
      await still("dotknięcie osoby i pokoju");
      await g.tap("#undoBtn");
      s = start;
      await still("cofnięcie");
      await g.touchAt("kid",-1);
      await g.touchAt("room",0);
      go("b0");
      // Jeden gest może być kilkoma ruchami: prezent prosto do mebla za drzwiami to wyjęcie, przejście i schowanie.
      await g.drag(await g.spot("box",0),await g.spot("box",1),"prezent do sąsiedniego pokoju");
      await g.wait(1000);
      go("t","b1","h1");
      await still("prezent przeniesiony jednym gestem");
      await g.move("n3");
      go("n3");
      assert(await g.page.isDisabled("#letterBtn"),"Miś ma drugi liścik");
      await still("liścik");
      assert(!g.said(quiet).length,"Lektor komentuje ruchy: "+g.said(quiet));
      g.clean();

      // Wyjście w połowie planszy i obrót niczego nie gubią.
      const {actions} = g.events;
      await g.close();
      g = await open(ctx,g.stateBox);
      assert(g.said({speaks:0,seqs:0}).join()===lines.pl[cues(board)[0]],"Po powrocie lektor mówi: "+g.said({speaks:0,seqs:0}));
      g.events.actions.push(...actions.filter(a => a.action==="move" || a.action==="undo"));
      await still("powrót do gry");
      await g.turn(740,360);
      await still("obrót telefonu");
      await g.move("k01");
      go("k01");
      assert((await still("ostatnia lampka")).lamps===0,"Po "+limit+" ruchach świeci jeszcze lampka");
      await g.turn(360,740);
      const zuzia = await g.spot("kid",1);
      await g.drag(zuzia,await g.spot("room",2),"ruch bez lampek");
      await g.touchAt("kid",1);
      await still("ruch bez lampek");
      for (let n=limit; n; n--) await g.tap("#undoBtn");
      s = start;
      assert(await g.page.isDisabled("#undoBtn"),"Cofanie nie kończy się na początku planszy");
      await still("cofnięcie wszystkiego");

      // Na stronie WWW to samo robi mysz. Reset zostawia ślady i nic nie mówi.
      const mouse = g.page.mouse, from = await g.spot("kid",0), to = await g.spot("room",1);
      await mouse.move(...from);
      await mouse.down();
      await mouse.move(...to,{steps:4});
      await mouse.up();
      await g.wait(900);
      go("k01");
      await still("mysz");
      const silent = g.mark();
      await g.tap("#resetBtn");
      await g.wait(3500);
      const seen = await g.look();
      compare(board,start,seen,"reset");
      assert(seen.lamps===limit && seen.prints===2 && !g.said(silent).length,"Reset: "+JSON.stringify(seen)+" "+g.said(silent));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Żarówka: śpi, pokazuje, kto widzi prezent, potem kogo ruszyć. Sama nic nie rusza i się nie odnawia.
  async function bulb() {
    const board = BOARDS[42], {nr,limit,start} = board, path = best[nr-1].slice(0,2), s = run(board,path), left = limit-2, far = solve(board,s,left).length;
    const good = new Set(steps(board,s).filter(([,next]) => solve(board,next,left-1)?.length===far-1).map(([m]) => m[0]==="k" ? WHO[board.kids[+m[1]]] : "mis"));
    // Droga, z której nie da się już dojść do celu w tylu ruchach, ile zostało.
    const other = BOARDS[34], lost = [];
    for (let at = other.start; solve(other,at,other.limit-lost.length);) {
      const [m,next] = steps(other,at).find(([,s]) => !solve(other,s,other.limit-lost.length-1)) || steps(other,at)[0];
      lost.push(m);
      at = next;
    }
    const ctx = await phone(411,840);
    try {
      let g = await open(ctx,{raw:JSON.stringify({curLevel:nr,solved:BOARDS.slice(0,nr-1).map(b => b.nr)})});
      await g.wait(3500);
      await g.tap("#hintBtn");
      assert(g.actions("hint_early").length===1 && await g.page.textContent("#hintBtn")==="💡2","Żarówka działa przed własną próbą");
      for (const m of path) await g.move(m);
      const room = s.gift===undefined ? s.bear : board.house.furniture[s.gift], quiet = g.mark();
      await g.tap("#hintBtn");
      const rays = await g.page.locator("#beams path").count(), watching = s.at.filter(at => inView(board.house,at,room)).length;
      assert(rays===watching && !await g.page.locator(".tip").count(),"Pierwsza podpowiedź pokazuje "+rays+" spojrzeń zamiast "+watching);
      await g.wait(3500);
      assert(!await g.page.locator("#beams").count(),"Snopy wzroku nie gasną");
      await g.tap("#hintBtn");
      const tips = await g.page.evaluate(() => [...document.querySelectorAll(".tip")].map(el => el.dataset.who));
      assert(tips.length===1 && good.has(tips[0]),"Druga podpowiedź wskazuje "+tips+", a dobrze ruszyć "+[...good]);
      const seen = await g.look();
      compare(board,s,seen,"po podpowiedziach");
      assert(seen.lamps===left && !seen.lit.length && !g.events.levels.length,"Podpowiedź ruszyła za dziecko");
      assert(!g.said(quiet).length,"Podpowiedź zdradza słowami: "+g.said(quiet));
      await g.tap("#hintBtn");
      assert(g.actions("hint_blocked").length===1 && JSON.parse(g.stateBox.raw).hintsUsedByLevel[nr]===2,"Trzecia podpowiedź albo niezapisany limit");
      await g.tap("#resetBtn");
      assert(await g.page.textContent("#hintBtn")==="💡0","Reset odnowił podpowiedzi");
      g.clean();
      await g.close();
      g = await open(ctx,g.stateBox);
      await g.wait(3500);
      assert(await g.page.textContent("#hintBtn")==="💡0","Ponowne uruchomienie odnowiło podpowiedzi");
      const win = async () => {
        for (const m of best[nr-1]) await g.move(m);
        await g.ring();
        const {success,hints} = g.events.levels.at(-1);
        return success && hints;
      };
      assert(await win()===2,"Wygrana zgubiła podpowiedzi");
      await g.tap("#resetBtn");
      await g.wait(3500);
      assert(await win()===0,"Samodzielna powtórka dziedziczy podpowiedzi");

      // Z błędnej drogi podpowiedź każe się cofnąć, a gdy wszystko gotowe, wskazuje dzwonek.
      const pulsing = async () => (await g.look()).pulse;
      await g.go(other.nr);
      for (const m of lost) await g.move(m);
      await g.page.evaluate(() => { awake=true; state.hintsUsedByLevel[board.id]=1; });
      await g.tap("#hintBtn");
      assert(await pulsing()==="undoBtn","Po ruchach "+lost+" podpowiedź wskazuje "+await pulsing()+" zamiast cofania");
      assert(await g.page.evaluate(() => state.hintsUsedByLevel[board.id])===1 && g.events.speaks.at(-1).text===await g.page.evaluate(() => LINES.pl.undo),
        "Rada, żeby cofnąć, zabrała żarówkę albo nic nie powiedziała");
      await g.go(other.nr+1);
      for (const m of best[other.nr]) await g.move(m);
      await g.page.evaluate(() => { state.hintsUsedByLevel[board.id]=1; });
      await g.tap("#hintBtn");
      assert(await pulsing()==="bell","Gdy wszystko gotowe, podpowiedź wskazuje "+await pulsing()+" zamiast dzwonka");
      // Bez żadnego ruchu żarówka budzi się po 20 sekundach.
      await g.page.evaluate(id => start(id),other.nr+2);
      await g.wait(WAKE-1000);
      assert(await g.page.locator("#hintBtn.asleep").count()===1,"Żarówka budzi się za wcześnie");
      await g.wait(1500);
      assert(!await g.page.locator("#hintBtn.asleep").count(),"Żarówka nie obudziła się po 20 sekundach");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Lista plansz, język i pomoc na leżącym telefonie. Wszystko mieści się na każdym ekranie.
  async function menus() {
    const ctx = await phone(840,385);
    try {
      const g = await open(ctx), {page,events} = g;
      // Bieżąca plansza z listy gra dalej, bez nowego startu.
      await g.move("b1");
      const starts = g.actions("level_start").length;
      await g.tap("#lvlLabel");
      await g.tap("#levels .here");
      assert(await page.isHidden("#picker") && g.actions("level_start").length===starts && (await g.look()).bear===1,"Wybór bieżącej planszy zaczyna ją od nowa");
      await g.tap("#btnLang");
      assert(events.speaks.at(-1).lang==="en-US" && events.speaks.at(-1).text===lines.en.ola_no && JSON.parse(g.stateBox.raw).lang==="en","Zmiana języka nie powtórzyła celu");
      // W pomocy każdy rysunek mówi, co znaczy.
      await g.tap("#helpBtn");
      const count = await page.locator("#legend button").count();
      for (let n=1; n<=count; n++) {
        const heard = g.mark(), sign = "#legend button:nth-child("+n+")";
        await g.tap(sign);
        assert(g.said(heard).join()===await page.getAttribute(sign,"aria-label"),"Rysunek "+n+" w pomocy mówi "+g.said(heard));
      }
      await g.tap("#vPlayBtn");
      assert(events.stopSpeaks && (await g.look()).bear===1,"Pomoc zmieniła planszę albo nie ucisza lektora");
      // Dzieci na karcie mówią swój cel, a ramka pokazuje swój mebel w domu.
      await g.tap("#lvlLabel");
      for (let n=0; n<5; n++) await g.tap("#more");
      assert(await page.isDisabled("#more") && await page.locator("#levels button").count()===20,"Lista plansz nie kończy się na rozdziale 6");
      const heard = g.mark();
      await g.tap("#levels button:nth-child(1)");
      const board = BOARDS[await g.level()-1], cards = await page.locator("#goal button").count();
      assert(board.nr===101 && g.said(heard).join()===lines.en.idea,"Lista otworzyła "+board.nr+", a lektor mówi "+g.said(heard));
      const spoken = g.mark();
      for (let n=1; n<=cards; n++) await g.tap("#goal button:nth-child("+n+")");
      assert(g.said(spoken).join()===cues(board).map(key => lines.en[key]).join() && await page.getAttribute(".box.hop","data-box")===board.goal[0],"Karta mówi "+g.said(spoken));
      const known = new Set([...Object.values(lines.pl),...Object.values(lines.en),...await page.evaluate(() => Object.values(KidsStart.en).concat(Object.values(KidsStart.pl)))]);
      const strange = [...events.speaks,...events.speakSeqs.flat()].filter(s => !known.has(s.text));
      assert(!strange.length,"Lektor nie ma nagrań: "+JSON.stringify(strange));

      // Karta, dom i osoby na każdej planszy. Nawet w największym tłoku widać, gdzie leży prezent, i każdego da się złapać.
      for (const [width,height] of [[840,385],[740,360],[411,840],[360,740],[1280,800]]) {
        await g.turn(width,height);
        const bad = await page.evaluate(() => {
          const wrong = [], seen = new Set(), rect = el => (typeof el==="string" ? document.querySelector(el) : el).getBoundingClientRect();
          const within = (a,b) => a.width>0 && a.left>=b.left-1 && a.top>=b.top-1 && a.right<=b.right+1 && a.bottom<=b.bottom+1;
          const free = (el,points) => points.some(([x,y]) => { const hit = document.elementFromPoint(x,y); return hit===el || el.contains(hit); });
          for (const {id} of BOARDS) {
            start(id);
            halt();
            const card = rect("#goal"), pictures = [...document.querySelectorAll("#goal button")];
            if (!pictures.every(el => within(rect(el),card)) || pictures.some((el,i) => i && rect(el).left<rect(pictures[i-1]).right-1 && rect(el).top<rect(pictures[i-1]).bottom-1)) wrong.push(id+": karta");
            if (document.documentElement.scrollHeight>innerHeight || !within(rect("main"),{left:0,top:0,right:innerWidth,bottom:innerHeight})) wrong.push(id+": ekran");
            const kind = board.row.split(" ")[1]+board.kids.length;
            if (seen.has(kind)) continue;
            seen.add(kind);
            board.furniture.forEach(({room},i) => {
              place({...board.start,bear:room,gift:i,at:board.kids.map(() => room),note:undefined});
              const home = rect("#house"), at = inside(i), where = kind+", tłok przy meblu "+i;
              if (!free(boxes[i],[[home.x+at.x,home.y+at.y]])) wrong.push(where+": nie widać prezentu");
              people.forEach((el,p) => {
                const r = rect(el), points = [.12,.25,.4,.6,.8].flatMap(y => [.3,.5,.7].map(x => [r.x+r.width*x,r.y+r.height*y]));
                if (r.left<0 || r.right>innerWidth || !free(el,points)) wrong.push(where+": nie da się złapać osoby "+p);
              });
            });
          }
          return wrong;
        });
        assert(!bad.length,width+"×"+height+": "+bad.join("; "));
      }
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Zapis sprzed zmiany plansz: zaliczenia i podpowiedzi zostają, a rozpoczęta runda ze starego ustawienia znika.
  async function saves() {
    const ctx = await phone(411,840);
    try {
      const old = {lang:"pl",solved:[1,2,3,777],curLevel:777,courseSig:"stary",hintsUsedByLevel:{4:2},round:{row:"4 a o 01 . 2? 9",moves:["b1","b0"],past:["b1"],fails:2,total:5}};
      let g = await open(ctx,{raw:JSON.stringify(old)});
      await g.wait(3500);
      const board = BOARDS[3], seen = await g.look();
      compare(board,board.start,seen,"stary zapis");
      assert(await g.level()===4 && seen.lamps===board.limit && !seen.prints && await g.page.textContent("#hintBtn")==="💡0","Stary zapis otworzył "+await g.level()+": "+JSON.stringify(seen));
      for (const m of best[3]) await g.move(m);
      await g.ring();
      const {success,mistakes,hints} = g.events.levels.at(-1), after = JSON.parse(g.stateBox.raw);
      assert(success && !mistakes && hints===2 && after.solved.join()==="1,2,3,777,4" && after.curLevel===5,"Stary zapis po wygranej: "+g.stateBox.raw);
      g.clean();
      await g.close();
      // Nieczytelny zapis otwiera grę od początku.
      g = await open(ctx,{raw:"{"});
      assert(await g.level()===1,"Zepsuty zapis otworzył planszę "+await g.level());
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Zadania są niezależne. Sześć naraz, od najdłuższych. Czekają w jednym wątku, więc żadne nie liczy długo bez przerwy:
  // drogi powstają przed otwarciem stron, a porównanie reguł oddaje wątek po każdym przebiegu.
  const sizes = [[411,840],[360,740],[740,360],[411,840],[840,385],[360,740]];
  const jobs = [fingers,failing,bulb,...sizes.map((size,chapter) => () => climb(chapter,size,{lang:chapter%2 ? "en" : "pl",quick:chapter===2})),menus,rules,saves];
  const results = [], problems = [];
  await Promise.all(Array.from({length:6},async () => {
    for (let job; (job = jobs.shift());) await job().then(result => results.push(result),error => problems.push((job.name || "trasa")+": "+error.message));
  }));
  assert(!problems.length,problems.join("\n"));
  return results.filter(Number).reduce((a,b) => a+b,0)+" plansz dotykiem, "+results.find(result => typeof result==="string");
}
