// Szachy od pierwszego ruchu wieżą do mata w dwóch: 121 plansz w 18 rozdziałach. Reguły, najkrótsze drogi i szanse
// graczy na ślepo liczy osobny model. Trasę, kropki, skok po literze L, czarne figury, nieudaną próbę, wybór figury
// i stare zapisy sprawdza prawdziwy dotyk.
import {gentleCurve} from "./curve.mjs";

const OLD_SIG = "36:130chjm", COURSE_SIG = "108:7dgqw5"; // zapisy sprzed kursu figur i sprzed rozdziałów
const SHAKE = +process.env.PALEC_RUCH || 0; // palec małego dziecka drży: o tyle przesuwa się w trakcie stuknięcia

// Plansza to n×n znaków od a1, wielkie litery to jasne figury. Gwiazdki są osobno, jako posortowane numery pól.
// Bez czarnego króla czarne stoją i biją tylko tego, kto stanie w ich zasięgu. Z królem odpowiadają na każdy ruch.
const isWhite = sign => sign>="A" && sign<="Z", isBlack = sign => sign>="a" && sign<="z";
const put = (board,spot,sign) => board.slice(0,spot)+sign+board.slice(spot+1);
const live = level => level.pieces.includes(" k");
const models = {}, rules = level => models[level.n || 8] ??= model(level.n || 8);
function model(n) {
  const at = name => "abcdefgh".indexOf(name[0])+n*(name[1]-1);
  const name = spot => "abcdefgh"[spot%n]+(1+Math.floor(spot/n));
  const read = ({pieces,stars}) => ({
    board:pieces.split(" ").reduce((all,p) => put(all,at(p.slice(1)),p[0]),".".repeat(n*n)),
    stars:stars ? stars.split(" ").map(at).sort((a,b) => a-b) : []
  });
  function steps(board,spot) {
    const sign = board[spot], type = sign.toUpperCase(), x0 = spot%n, y0 = Math.floor(spot/n), out = [];
    const look = (x,y) => x<0 || y<0 || x>=n || y>=n ? null : board[y*n+x];
    const foe = there => there && there!=="." && isWhite(there)!==isWhite(sign);
    if (type==="P") {
      const up = isWhite(sign) ? 1 : -1;
      for (const x of [x0-1,x0+1]) if (foe(look(x,y0+up))) out.push((y0+up)*n+x);
      if (look(x0,y0+up)===".") {
        out.push(spot+up*n);
        if (y0===(up>0 ? 1 : n-2) && look(x0,y0+2*up)===".") out.push(spot+2*up*n);
      }
      return out;
    }
    for (let dx=-2; dx<=2; dx++) for (let dy=-2; dy<=2; dy++) {
      const bent = Math.abs(dx*dy)===2, plain = Math.max(Math.abs(dx),Math.abs(dy))===1;
      if (type==="N" ? !bent : !plain || type==="R" && dx*dy || type==="B" && !(dx*dy)) continue;
      for (let k=1; k===1 || type!=="N" && type!=="K"; k++) {
        const there = look(x0+k*dx,y0+k*dy);
        if (there!=="." && !foe(there)) break;
        out.push(spot+k*(dy*n+dx));
        if (there!==".") break;
      }
    }
    return out;
  }
  const bitten = (board,spot,by = isBlack) => [...board].some((sign,from) => by(sign) && steps(board,from).includes(spot));
  const check = (board,king) => board.includes(king) && bitten(board,board.indexOf(king),king==="K" ? isBlack : isWhite);
  // Ruchy jednej strony razem z planszą po ruchu. Nikt nie zostawia własnego króla pod biciem.
  const known = new Map();
  function moves(board,side = isWhite) {
    const key = board+(side===isWhite);
    if (!known.has(key)) known.set(key,[...board].flatMap((sign,from) => side(sign) ? steps(board,from).map(to => [from,to]) : [])
      .filter(([,to]) => !/k/i.test(board[to]))
      .map(([from,to]) => [from,to,put(put(board,from,"."),to,board[from]==="P" && to>=n*(n-1) ? "Q" : board[from])])
      .filter(([,,after]) => !check(after,side===isWhite ? "K" : "k")));
    return known.get(key);
  }
  return {n, at, name, read, steps, bitten, check, moves};
}
// Bez czarnego króla: szukanie wszerz. Najkrótsza droga, jedna trasa i wszystkie pierwsze ruchy najkrótszych dróg.
// Umiejętność odbiera forbid(ruch,plansza), blind wyłącza strażników, a plain zostawia pionka pionkiem do końca.
function solve(level,{limit = 8,forbid,blind,plain} = {}) {
  const {read,moves,bitten,name} = rules(level), {board,stars} = read(level), seen = new Set();
  let layer = [{board,stars,path:[],firsts:[]}];
  for (let min=1; min<=limit && layer.length; min++) {
    const next = new Map(), firsts = new Map();
    let route;
    for (const state of layer) for (let [from,to,after] of moves(state.board)) {
      if (forbid?.([from,to],state.board) || !blind && bitten(after,to)) continue;
      if (plain && state.board[from]==="P") after = put(after,to,"P");
      const left = state.stars.filter(s => s!==to), begun = state.path.length ? state.firsts : [[from,to]], key = after+left;
      if (level.target ? !after.includes(level.target) : !left.length) {
        route ??= [...state.path,[name(from),name(to)]];
        begun.forEach(first => firsts.set(String(first),first));
        continue;
      }
      if (seen.has(key)) continue;
      if (!next.has(key)) next.set(key,{board:after,stars:left,path:[...state.path,[name(from),name(to)]],firsts:[]});
      next.get(key).firsts.push(...begun);
    }
    if (route) return {min,route,firsts:[...firsts.values()]};
    layer = [...next.values()];
    for (const [key,state] of next) {
      seen.add(key);
      state.firsts = [...new Map(state.firsts.map(first => [String(first),first])).values()];
    }
  }
  return {min:99,firsts:[]};
}
// Z czarnym królem: ruch jest dobry, gdy wygrywa po każdej odpowiedzi czarnych. Strata jasnej figury przegrywa.
const duels = new Map(), army = board => [...board].filter(isWhite).length;
function beats(level,after,left) {
  const {moves,check} = rules(level), replies = moves(after,isBlack);
  if (level.mate) {
    if (!replies.length) return check(after,"k");
  } else {
    if (replies.some(([,,board]) => army(board)<army(after))) return false;
    if (!after.includes(level.target)) return true;
    if (!replies.length) return false;
  }
  return left>1 && replies.every(([,,board]) => winning(level,board,left-1).length);
}
function winning(level,board,left) {
  const key = [level.target,level.mate,left,board].join();
  if (!duels.has(key)) duels.set(key,rules(level).moves(board).filter(([,,after]) => beats(level,after,left)));
  return duels.get(key);
}
function answer(level,limit) {
  if (!live(level)) return solve(level,{limit});
  const {board} = rules(level).read(level);
  for (let min=1; min<=limit; min++) {
    const firsts = winning(level,board,min);
    if (firsts.length) return {min,firsts};
  }
  return {min:99,firsts:[]};
}
// Co trzeba umieć, żeby wygrać w limicie. Figury i króla widać na planszy, a resztę sprawdza model: bez tej rzeczy wygrać się nie da.
const FIGURES = {R:"wieża", B:"goniec", Q:"hetman", N:"skoczek", K:"król", P:"własny pionek"};
const LEAP = level => ([from,to],board) => board[from]==="P" && to-from===2*rules(level).n;
function uses(level,limit) {
  const {n,read,check} = rules(level), {board} = read(level);
  const seen = [...Object.entries(FIGURES).map(([sign,thing]) => board.includes(sign) && thing), level.target && "cel"];
  if (live(level)) return [...seen, limit>1 && "czarne się ruszają", n===8 && "duża plansza", check(board,"K") && "szach", level.mate && "mat"];
  const lost = skill => solve(level,{limit,...skill}).min===99, own = [...board].flatMap((sign,spot) => isWhite(sign) ? spot : []);
  const sharp = solve(level,{limit}), blind = solve(level,{limit,blind:true});
  return [...seen, (blind.min<sharp.min || blind.firsts.length>sharp.firsts.length) && "strażnik",
    lost({forbid:([from,to],now) => now[from]!=="P" && now[to]!=="."}) && "bicie",
    lost({forbid:([from],now) => now[from]==="P"}) && "ruch pionka", lost({plain:true}) && "przemiana",
    lost({forbid:([from,to],now) => now[from]==="P" && now[to]!=="."}) && "bicie pionkiem",
    own.length>1 && own.every(one => lost({forbid:([from]) => from!==one && own.includes(from)})) && "dwie figury"];
}
// Kierunek ruchu: wieża o jedno i o trzy pola w prawo to ten sam pomysł.
function heading(level,[from,to]) {
  const {n,read} = rules(level), dx = to%n-from%n, dy = Math.floor(to/n)-Math.floor(from/n), far = Math.max(Math.abs(dx),Math.abs(dy));
  return read(level).board[from]+(Math.abs(dx*dy)===2 ? [dx,dy] : [dx/far,dy/far]);
}
// Najmniejszy z ośmiu obrazów planszy po obrotach i odbiciach.
function shape(level) {
  const {n,read} = rules(level), {board,stars} = read(level), cells = [...board].map((sign,i) => sign+(stars.includes(i) ? "*" : " "));
  const turn = all => all.map((_,i) => all[(i%n)*n+n-1-Math.floor(i/n)]);
  const flip = all => all.map((_,i) => all[i-i%n+n-1-i%n]);
  const views = [cells];
  for (let i=0; i<3; i++) views.push(turn(views[i]));
  return views.flatMap(view => [view,flip(view)]).map(view => view.join("")).sort()[0]+(level.target || "");
}
// Trzej gracze bez planu: byle gdzie, w dowolną osiągalną gwiazdkę albo cel i w najbliższą z nich. Szansę liczymy dokładnie.
const BOTS = {
  losowo:list => list,
  "dotykaj celu":(list,goal) => list.filter(goal),
  "najbliższa gwiazdka":(list,goal,n) => {
    const far = ([from,to]) => (from%n-to%n)**2+(Math.floor(from/n)-Math.floor(to/n))**2;
    const hits = list.filter(goal), near = Math.min(...hits.map(far));
    return hits.filter(move => far(move)===near);
  }
};
function luck(level,limit,bot) {
  const {n,read,moves,bitten} = rules(level), known = new Map(), begin = read(level);
  // Co zostaje po ruchu: wygrana, przegrana albo plansza z odpowiedzią czarnych, które bronią się najlepiej, jak umieją.
  function after([,to,board],stars,left) {
    if (live(level)) {
      if (beats(level,board,1)) return 1;
      const replies = moves(board,isBlack);
      if (left===1 || !replies.length || !level.mate && (!board.includes(level.target) || replies.some(([,,b]) => army(b)<army(board)))) return 0;
      return chance((replies.find(([,,b]) => !winning(level,b,left-1).length) || replies[0])[2],stars,left-1);
    }
    if (bitten(board,to)) return 0;
    const rest = stars.filter(s => s!==to);
    if (level.target ? !board.includes(level.target) : !rest.length) return 1;
    return left>1 ? chance(board,rest,left-1) : 0;
  }
  function chance(board,stars,left) {
    const key = board+stars+"/"+left;
    if (known.has(key)) return known.get(key);
    const all = moves(board), liked = bot(all,([,to]) => stars.includes(to) || board[to]===level.target,n), list = liked.length ? liked : all;
    const won = list.reduce((sum,move) => sum+after(move,stars,left),0)/(list.length || 1);
    known.set(key,won);
    return won;
  }
  return chance(begin.board,begin.stars,limit);
}

const SPEAKS = {rook:"R", bishop:"B", queen:"Q", knight:"N", king:"K", pawn:"P"};
function courseIsSound({levels,chapters,limits},assert) {
  const path = chapters.flat(), answers = levels.map((level,id) => answer(level,limits[id]));
  assert(path.length===levels.length && new Set(path).size===levels.length,"Szachy: na trasie są "+new Set(path).size+" z "+levels.length+" plansz");
  // Dwóm oczywistym rzeczom wystarczą dwie własne plansze: kolejne rozdziały ćwiczą je dalej.
  gentleCurve(assert,"Szachy",chapters,{uses:id => uses(levels[id],limits[id]), effort:id => answers[id].min, fewer:{strażnik:2,"ruch pionka":2}});
  // Skok o dwa pola widać od pierwszej planszy pionka, a pierwszy raz jest konieczny tam, gdzie nic innego nie przeszkadza.
  const leap = path.find(id => !live(levels[id]) && solve(levels[id],{limit:limits[id],forbid:LEAP(levels[id])}).min===99);
  assert(chapters.some(ids => ids.indexOf(leap)===1 && uses(levels[ids[0]],limits[ids[0]]).includes("ruch pionka")) && answers[leap].min===2,
    "Szachy: skok pionka o dwa pola jest konieczny już na planszy "+levels[leap].pieces);
  const seen = new Map(), chances = Object.fromEntries(Object.keys(BOTS).map(bot => [bot,[]])), known = new Set();
  let before, teaches;
  for (const ids of chapters) for (const [k,id] of ids.entries()) {
    const level = levels[id], {n,read,check} = rules(level), {board} = read(level), {min,firsts} = answers[id], limit = limits[id];
    const place = "Krok "+(path.indexOf(id)+1)+" ("+level.pieces+" | "+(level.stars || level.target || "mat")+"): ";
    assert(min===level.minMoves,place+"najkrótsza droga to "+min+", a gra podaje "+level.minMoves);
    // Mała plansza ma ruch zapasu, a przy nowej rzeczy znika on najwcześniej na trzeciej. Na dużej i przy macie liczy się dokładny plan.
    if (!k) teaches = uses(level,limit).some(thing => thing && !known.has(thing));
    uses(level,limit).forEach(thing => known.add(thing));
    assert(limit===min+(n<8 && !level.mate && !(level.tight && (k>1 || !teaches))),place+"limit "+limit+" przy najkrótszej drodze "+min);
    assert(!SPEAKS[level.goal] || board.includes(SPEAKS[level.goal]),place+"lektor mówi o figurze, której tu nie ma");
    const [king,rival] = ["K","k"].map(sign => board.indexOf(sign));
    assert(!check(board,"k") && check(board,"K")===!!level.save && (king<0 || rival<0 || Math.max(Math.abs(king%n-rival%n),Math.abs((king/n|0)-(rival/n|0)))>1),
      place+"takie ustawienie nie może się zdarzyć w szachach");
    assert(!seen.has(shape(level)),place+"to obrócona albo odbita plansza "+seen.get(shape(level)));
    seen.set(shape(level),level.pieces);
    const ways = new Set(firsts.map(first => heading(level,first)));
    assert(level.practice || before?.min!==min || ![...ways].some(way => before.ways.has(way)),place+"zaczyna się tak samo jak sąsiednia");
    // Kto wygrywa na ślepo, ten jest na planszy, która uczy, więc gra jej nie ocenia.
    const blind = Object.entries(BOTS).map(([bot,choose]) => {
      const won = luck(level,limit,choose);
      chances[bot].push(won);
      return [bot,won,won>(bot==="losowo" ? .13 : .41)];
    });
    assert(blind.some(([,,easy]) => easy)===!!level.practice,place+(level.practice ? "jest bez powodu rozgrzewką" : "sama się rozwiązuje, a jest oceniana")+
      ": "+blind.map(([bot,won]) => bot+" "+Math.round(100*won)+"%").join(", "));
    const chance = blind[0][1];
    assert(!before || before.chance<15*chance,place+"jest "+Math.round(before?.chance/chance)+" razy trudniejsza od poprzedniej");
    before = {min,ways,chance};
  }
  // Nawet z trzema próbami na planszę gracz bez planu nie przejdzie połowy trasy.
  for (const [bot,list] of Object.entries(chances)) {
    const passed = list.reduce((sum,won) => sum+1-(1-won)**3,0);
    assert(passed<path.length/2,"Szachy: gracz „"+bot+"” przechodzi "+Math.round(passed)+" z "+path.length+" plansz");
  }
}

export async function chessCourseFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Zegar gry stoi i rusza tylko z testem, a palec, trafianie i rysowanie są prawdziwe.
  async function open(state,{width = 411,height = 840} = {}) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true}), page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const stateBox = {raw:state ? JSON.stringify(state) : ""}, {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      window.sounds = 0;
      const {start} = AudioScheduledSourceNode.prototype;
      AudioScheduledSourceNode.prototype.start = function(...when) { sounds++; return start.apply(this,when); };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/szachy-mario/index.html",{waitUntil:"load"});
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const centre = async where => {
      const box = await page.locator(/^[a-h]\d$/.test(where) ? '#grid [data-sq="'+where+'"]' : where).boundingBox();
      return [box.x+box.width/2,box.y+box.height/2];
    };
    const g = {page, events, finger, centre,
      wait:ms => page.clock.runFor(ms),
      saved:() => JSON.parse(stateBox.raw),
      actions:kind => events.actions.filter(a => a.action===kind).map(a => JSON.parse(a.detail || "{}")),
      said:text => events.speaks.filter(line => line.text===text).length,
      label:() => page.textContent("#lvlLabel"),
      // Palec leży na ekranie dziewięćdziesiąt milisekund, jak u człowieka.
      async tap(where) {
        const [x,y] = await centre(where);
        await finger("touchStart",[x,y]);
        await page.clock.runFor(45);
        if (SHAKE) await finger("touchMove",[x-SHAKE*.8,y+SHAKE*.6]);
        await page.clock.runFor(45);
        await finger("touchEnd");
      },
      // Ruch razem z jego animacją.
      async move(from,to) {
        await g.tap(from);
        await g.tap(to);
        await g.wait(1100);
      },
      // Przycisk poziomów czasem pulsuje, więc dotyka go palec, a nie Playwright, który czeka na bezruch.
      async pick(nr) {
        await g.tap("#lvlLabel");
        await page.tap('.p-btn[data-level="'+nr+'"]');
      },
      look:() => page.evaluate(() => {
        const names = sel => [...document.querySelectorAll("#grid "+sel)].map(cell => cell.dataset.sq).sort().join(" ");
        return {dots:names(".legal"), selected:names(".selected"), white:names(".white"), stars:names(".has-star"),
          old:document.querySelectorAll("#tracks .old").length, status:document.querySelector("#status").textContent,
          left:+document.querySelector("#remaining").textContent.match(/\d+/)[0], sounds};
      }),
      async close() {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        await ctx.close();
        assert(!errors.length,"Szachy: "+errors.join(", "));
      }};
    return g;
  }
  function targets(level,from) {
    const {read,steps,at,name} = rules(level);
    return steps(read(level).board,at(from)).map(name).sort().join(" ");
  }
  // Rozdziały w takiej kolejności, w jakiej dziecko widzi je na liście.
  const probe = await open(), {levels,limits,keys,lines,chapters,packs} = await probe.page.evaluate(sizes => {
    const chapters = [];
    openLevelPicker();
    for (const el of document.querySelectorAll("#lvlPickerGrid > *")) el.matches("h2") ? chapters.push([]) : chapters.at(-1).push(el.dataset.level-1);
    return {chapters, levels:LEVELS, keys:LEVEL_KEYS, lines:LINES.pl, limits:LEVELS.map(level => start(level).left),
      packs:sizes.map(size => KidsCourse.signature(LEVEL_KEYS.slice(0,size)))};
  },[36,108]);
  await probe.close();
  courseIsSound({levels,chapters,limits},assert);
  assert(packs.join()===[OLD_SIG,COURSE_SIG].join(),"Szachy: dawna plansza zmieniła treść albo numer, więc stary zapis zgubi zaliczenia i żarówki: "+packs);
  const path = chapters.flat(), all = "/"+path.length, board = nr => levels[nr-1], step = nr => path.indexOf(nr-1)+1;
  const route = nr => solve(board(nr),{limit:limits[nr-1]}).route;
  // Kto grał na trasie sprzed rozdziałów: plansze 1–4, kurs figur, a po nim plansze 5–36.
  const former = levels.slice(0,108).map((_,id) => id);
  former.splice(4,0,...former.splice(36));

  // Zaliczenia, wyniki i zużyte żarówki zostają, a gra zaczyna od pierwszego braku na nowej trasie. Otwarte jest wszystko, co było otwarte.
  async function saves() {
    const early = {solved:[0,1,2,3], curLevel:4, maxUnlocked:4, best:{0:3,1:2}, hintsUsedByLevel:{1:2,4:1}, courseSig:OLD_SIG};
    const solved = former.slice(0,17).filter(id => id!==46 && id!==47);
    const middle = {solved, curLevel:49, maxUnlocked:49, best:{0:3,38:2}, hintsUsedByLevel:{47:1,48:2}, courseSig:COURSE_SIG};
    // Zaliczone wszystko aż do „Król pomaga”, poza trzema najtrudniejszymi planszami.
    const late = {solved:former.slice(0,91).filter(id => ![9,13,107].includes(id)), curLevel:19, maxUnlocked:19, best:{35:3}, hintsUsedByLevel:{19:2,88:1}, courseSig:COURSE_SIG};
    const keyed = old => ({...old,solvedKeys:old.solved.map(id => keys[id])});
    // Zapis, od której planszy zaczyna, która ma zużyte żarówki i która jeszcze jedną.
    await Promise.all([[early,37,2,5],[keyed(early),37,2,5],[keyed(middle),48,49,48],[keyed(late),109,20,89]].map(async ([state,first,spent,half]) => {
      const g = await open(state), now = async () => [await g.label(),await g.page.textContent("#hintBtn")].join(" ");
      await startGame(g.page);
      const {solved,best,hintsUsedByLevel} = g.saved(), start = g.actions("level_start").at(-1), left = 2-(state.hintsUsedByLevel[first-1] || 0);
      assert(await now()===step(first)+all+" 💡"+left && start.level===first && start.step===step(first),
        "Stary zapis ma zacząć od pierwszego braku, planszy "+first+", jest "+await now()+" "+JSON.stringify(start));
      const sorted = list => [...list].sort((a,b) => a-b);
      assert(JSON.stringify([sorted(solved),best,hintsUsedByLevel])===JSON.stringify([sorted(state.solved),state.best,state.hintsUsedByLevel]),
        "Stary zapis zgubił postęp: "+JSON.stringify(g.saved()));
      await g.tap("#lvlLabel");
      const ready = await g.page.locator(".p-btn:enabled").evaluateAll(list => list.map(b => b.dataset.level-1));
      const reached = state.courseSig===OLD_SIG ? [0,1,2,3,4,5,6] : former.slice(0,former.indexOf(state.maxUnlocked)+3);
      const shut = [...reached,...state.solved,first-1].filter(id => !ready.includes(id));
      assert(!shut.length,"Zamknięte plansze, które przed zmianą były otwarte: "+shut);
      await g.page.tap("#lvlPickerClose");
      await g.pick(half);
      assert(await now()===step(half)+all+" 💡1","Dawna plansza "+half+" zgubiła numer albo żarówkę: "+await now());
      await g.pick(spent);
      await g.page.tap("#hintBtn");
      assert(await now()===step(spent)+all+" 💡0" && g.actions("hint_blocked").length===1,"Zużyte żarówki planszy "+spent+" wróciły: "+await now());
      await g.close();
    }));
  }

  // Na pierwszej planszy figury kropki leżą stale. Dalej pokazuje je dopiero palec na figurze, także w trakcie przeciągania.
  async function dots() {
    const g = await open();
    await startGame(g.page);
    for (const nr of [1,37]) {
      assert(await g.label()===step(nr)+all && (await g.look()).dots===targets(board(nr),"a1"),"Na początku kursu wieży mają leżeć kropki na polach ruchu");
      for (const move of route(nr)) await g.move(...move);
      await goNext(g.page,"#nextBtn");
    }
    assert(await g.label()==="3"+all && !(await g.look()).dots,"Na trzeciej planszy wieży kropki leżą, zanim dziecko dotknie figury");
    const from = board(38).pieces.slice(1,3), quiet = await g.look();
    await g.finger("touchStart",await g.centre(from));
    await g.wait(2500);
    const held = await g.look();
    await g.finger("touchEnd");
    await g.wait(1900);
    const soon = await g.look();
    await g.wait(200);
    assert(held.dots===targets(board(38),from) && soon.dots===held.dots && !(await g.look()).dots && soon.sounds>quiet.sounds,
      "Dotknięta figura ma pokazać swoje pola na czas dotyku i 2 s po nim: "+JSON.stringify([held.dots,soon.dots]));
    assert(g.said(lines.rook)===1,"Zasada wieży powtarza się na trzeciej planszy");
    for (const star of ["d2","e4"]) {
      await g.tap(star);
      await g.wait(2500);
    }
    assert((await g.look()).dots===held.dots && g.said(lines.ways)===1 && !g.said(lines.support),
      "Po dwóch złych ruchach kropki mają zostać, a lektor nie straszy czarnymi, których tu nie ma");
    // Drżący palec staje na gwiazdce a3 przy krawędzi pola, a podnosi się już nad wieżą na b3.
    const [[left,y],[right]] = [await g.centre("a3"),await g.centre(from)], edge = (left+right)/2;
    await g.finger("touchStart",[edge-2,y]);
    await g.wait(50);
    await g.finger("touchMove",[edge+3,y]);
    await g.wait(50);
    await g.finger("touchEnd");
    await g.wait(1100);
    assert((await g.look()).white==="a3","Gwiazdka dotknięta drżącym palcem milczy");
    await g.close();
  }
  // Zapis, w którym wszystko jest odkryte.
  const everything = {solved:Array.from({length:36},(_,i) => i), curLevel:35, maxUnlocked:35, courseSig:OLD_SIG};

  // Skoczek: osiem liter L od figury do pól, lot przez zakręt i ślad, który zostaje.
  async function knight() {
    const g = await open(everything), {page} = g;
    await startGame(page);
    await g.pick(67);
    const from = "c3", want = targets(board(67),from).split(" ");
    // Punkty ścieżek i lotu w polach planszy, licząc od środka pola startu.
    const paths = (kind,from) => page.evaluate(([kind,from]) => [...document.querySelectorAll("#tracks "+kind)].map(path => {
      const [x,y] = ["abcde".indexOf(from[0])+.5,5.5-from[1]], long = path.getTotalLength();
      return [0,.25,.5,2/3,.85,1].map(k => path.getPointAtLength(long*k)).map(p => [p.x-x,y-p.y].map(v => Math.round(v*100)/100));
    }),[kind,from]);
    // Dwa pola prosto i jedno w bok: przy 2/3 długości jest róg, a na końcu pole celu.
    const bent = (points,from,to) => {
      const [dx,dy] = [to.charCodeAt(0)-from.charCodeAt(0),to[1]-from[1]], corner = Math.abs(dx)===2 ? [dx,0] : [0,dy];
      const near = (p,q) => Math.hypot(p[0]-q[0],p[1]-q[1])<.12;
      return near(points[0],[0,0]) && near(points[3],corner) && near(points[5],[dx,dy]);
    };
    const ways = await paths(".way",from);
    assert(ways.length===8 && want.every(to => ways.some(way => bent(way,from,to))),"Skoczek ma pokazać osiem dróg po literze L: "+JSON.stringify(ways));
    const to = route(67)[0][1];
    await g.tap(from);
    await g.tap(to);
    const flight = await page.evaluate(() => {
      const piece = document.querySelector("#grid .moving .piece-svg"), [move] = piece.getAnimations(), size = piece.closest(".cell").offsetWidth;
      const long = move.effect.getComputedTiming().duration;
      move.pause();
      return Array.from({length:41},(_,k) => {
        move.currentTime = long*k/40;
        const {e,f,a} = new DOMMatrix(getComputedStyle(piece).transform);
        return [e/size,-f/size,a];
      });
    });
    const [dx,dy] = [to.charCodeAt(0)-from.charCodeAt(0),to[1]-from[1]], away = ([x,y]) => Math.abs(dx)===2
      ? Math.min(Math.abs(y),Math.abs(x-dx)) : Math.min(Math.abs(x),Math.abs(y-dy));
    assert(flight.every(p => away(p)<.06) && Math.max(...flight.map(p => p[2]))>1.1,"Skoczek nie leci nad planszą po literze L: "+JSON.stringify(flight));
    // Na pierwszej planszy po skoku widać już następne drogi. Dalej zostaje ślad tego skoku.
    await g.wait(900);
    await g.pick(68);
    const leap = route(68)[0];
    await g.move(...leap);
    const [jump] = await paths(".jump",leap[0]);
    assert(!(await g.look()).dots && !(await paths(".way",leap[1])).length,"Na drugiej planszy skoczka drogi leżą, zanim dziecko go dotknie");
    assert(jump && bent(jump,...leap),"Po skoku nie został ślad litery L");
    await g.close();
  }

  // Nieudana próba zostawia ślad. Dotknięcie planszy ustawia ją od nowa i nie liczy się jako kolejna porażka.
  async function failure() {
    const g = await open(everything), {page} = g, exit = () => page.locator("[data-kids-exit]").count();
    await startGame(page);
    await g.pick(38);
    const begin = await g.look();
    for (let go=1; go<=3; go++) {
      for (let k=0; k<limits[37]; k++) await g.move(...(k%2 ? ["b4","b3"] : ["b3","b4"]));
      const lost = await g.look();
      assert(lost.status.includes("Koniec ruchów") && !lost.left && lost.old===limits[37] && g.events.levels.length===go && !g.events.levels.at(-1).success,
        "Plansza 38: po wyczerpaniu ruchów "+JSON.stringify(lost));
      assert(await exit()===+(go===3),"Wyjście z trudnej planszy ma czekać na trzecią porażkę, jest po "+go);
      await g.tap("d5");
      const back = await g.look();
      assert(back.white===begin.white && back.left===begin.left && back.stars===begin.stars && back.old===lost.old && back.sounds>lost.sounds,
        "Dotknięcie po nieudanej próbie ma ustawić planszę od nowa, ze śladem: "+JSON.stringify(back));
    }
    await g.pick(39);
    assert(!(await g.look()).old,"Ślad próby przeszedł na inną planszę");
    await g.move("d2","d4");
    assert((await g.look()).selected==="b3","Pionek ustąpił drogi, a wybrana nie jest znów wieża");
    await g.close();
  }

  // Dwie figury: gra nie podpowiada, kto zaczyna. Zablokowana figura kręci głową, a wybrana zostaje wybrana po ruchu.
  async function pair() {
    const g = await open(everything), {page} = g, level = board(97);
    const shakes = sq => page.evaluate(sq => document.querySelector('[data-sq="'+sq+'"] .piece-svg').getAnimations().some(a => !(a instanceof CSSAnimation)),sq);
    await startGame(page);
    await g.pick(97);
    const begin = await g.look();
    assert(!begin.selected && !begin.dots,"Dwie figury: plansza zdradza, kto zaczyna: "+begin.selected);
    await g.tap("b5");
    const asked = await g.look();
    assert(asked.white===begin.white && asked.sounds>begin.sounds && await shakes("c4") && await shakes("c3") && !g.actions("mistake").length,
      "Dwie figury: gwiazdka dotknięta przed wyborem figury milczy");
    await g.wait(900);
    await g.tap("c3");
    assert(!(await g.look()).selected && await shakes("c3"),"Dwie figury: zablokowany pionek ma tylko pokręcić głową");
    await g.wait(900);
    await g.tap("c4");
    await g.tap("c3");
    assert((await g.look()).selected==="c4","Dwie figury: zablokowany pionek przejął wybór");
    await g.wait(2500);
    assert((await g.look()).dots===targets(level,"c4"),"Dwie figury: na pierwszej planszy kropki wybranej figury mają zostać");
    await g.tap("b5");
    await g.wait(900);
    assert((await g.look()).selected==="b5","Dwie figury: po ruchu zaznaczenie przeskoczyło na inną figurę");
    await g.page.tap("#undoBtn");
    assert(!(await g.look()).selected,"Dwie figury: po cofnięciu do początku plansza zdradza, kto zaczyna");
    for (const move of [["c4","b5"],["c3","c4"],["c4","c5"]]) await g.move(...move);
    assert(await page.evaluate(() => pos.board.c5)==="Q","Pionek na końcu planszy nie zmienił się w hetmana");
    assert(g.said(await page.evaluate(() => LINES.pl.crown))===1,"Lektor nie mówi, skąd wziął się hetman");
    await g.move("c5","c1");
    assert(g.events.levels.at(-1)?.success,"Dwie figury: droga z modelu nie kończy planszy");
    await g.close();
  }

  // Najkrótsza droga z modelu, prawdziwym dotykiem. Czarne odpowiadają po swojemu, więc każdy ruch wybiera to, co naprawdę stoi na planszy.
  async function finish(g,nr) {
    const level = board(nr), {read,name} = rules(level);
    if (!live(level)) for (const move of route(nr)) await g.move(...move);
    else for (let left=limits[nr-1]; left>0 && !await g.page.evaluate(() => won); left--) {
      const pieces = await g.page.evaluate(() => Object.entries(pos.board).map(([sq,p]) => p+sq).join(" ")), now = read({pieces}).board;
      const good = [1,2,3].map(k => k<=left ? winning(level,now,k) : []).find(list => list.length);
      assert(good,"Plansza "+nr+": po odpowiedzi czarnych nie da się już wygrać: "+pieces);
      await g.move(...good[0].slice(0,2).map(name));
    }
  }
  // Pierwsza i ostatnia plansza rozdziału oraz wszystkie nowe, w kolejności trasy.
  async function tour(ids) {
    const g = await open(everything), {page} = g;
    let strode = false;
    await startGame(page);
    for (const nr of ids.map(id => id+1)) {
      const level = board(nr), place = "Plansza "+nr+": ";
      await g.pick(nr);
      const begin = await g.look(), start = g.actions("level_start").at(-1), moved = g.actions("move").length;
      assert(await g.label()===step(nr)+all && await page.textContent("#title")===level.title && begin.left===limits[nr-1],place+"zły numer albo licznik ruchów");
      assert(start.level===nr && start.step===step(nr) && (start.scored===false && start.practice===true)===!!level.practice,place+"zły dziennik "+JSON.stringify(start));
      assert(!!begin.selected===!level.who,place+(level.who ? "zdradza, kto ma ruszyć" : "żadna figura nie jest wybrana"));
      // Cel zna już z lektora, a w trakcie planszy nikt go nie powtarza.
      const goal = lines[start.goal], said = g.said(goal), results = g.events.levels.length;
      strode ||= !live(level) && route(nr).some(([from,to]) => to[1]-from[1]===2 && level.pieces.includes("P"+from));
      await finish(g,nr);
      const won = g.events.levels.at(-1), moves = g.actions("move").length-moved;
      assert(g.events.levels.length===results+1 && won.success && won.level===nr && won.moves===moves && moves<=limits[nr-1] && !won.mistakes,
        place+"droga z modelu nie kończy planszy: "+JSON.stringify(won));
      if (!live(level)) assert(await page.textContent("#winIcon")==="⭐⭐⭐",place+"za najkrótszą drogę nie ma trzech gwiazdek");
      assert(goal && said && g.said(goal)===said,place+"cel „"+start.goal+"” "+(said ? "powtarza się" : "nie padł"));
      await goNext(page,"#nextBtn");
    }
    // Skok o dwa pola: kropki pokazują go od razu, a zdanie pada raz, po pierwszym takim ruchu.
    assert(g.said(lines.stride)===+strode,"Zdanie o skoku pionka: "+g.said(lines.stride)+" razy, a skok "+(strode ? "był" : "się nie zdarzył"));
    await g.close();
  }

  // Zły krok pokazuje zasadę na planszy, a nie tylko w słowach. Dotknięcie ustawia planszę od nowa i dobra droga wygrywa.
  async function lessons() {
    const g = await open(everything), {page} = g, pieces = () => page.evaluate(() => Object.entries(pos.board).map(([sq,p]) => p+sq).sort().join(" "));
    await startGame(page);
    for (const [nr,move,status,after] of [
      [109,["a1","c1"],"Zbicie","bc1"], [112,["d2","d3"],"Zbicie","rd3"], // strażnik bije na polu, którego pilnuje
      [118,["d4","e4"],"Zbicie","Ke4 Nf6 kc8 re1"], // król bierze cel, ale zostawia wieżę bez opieki
      [120,["b1","a1"],"Koniec ruchów",/k[bc]\d/], [29,["a1","a6"],"Koniec ruchów",/k[gh][57]/] // to nie mat: król ucieka
    ]) {
      await g.pick(nr);
      const begin = await pieces(), place = "Plansza "+nr+": ";
      await g.move(...move);
      const now = await pieces(), {status:said} = await g.look();
      assert(said.includes(status) && (after.test ? after.test(now) : now===after),place+"po złym ruchu "+move.join("→")+" widać „"+said+"” i "+now);
      await g.wait(600);
      await g.tap(move[0]);
      assert(await pieces()===begin,place+"dotknięcie nie ustawiło planszy od nowa");
      await finish(g,nr);
      assert(g.events.levels.at(-1).success && g.events.levels.at(-1).level===nr,place+"dobra droga nie kończy planszy");
      await goNext(page,"#nextBtn");
    }
    // Czarne naprawdę ruszają się po dziecku: skoczek albo król stoi już gdzie indziej, a ślad pokazuje skąd.
    await g.pick(114);
    const dark = async () => (await pieces()).split(" ").filter(p => isBlack(p[0])).join(" "), before = await dark();
    await g.move("b2","b3");
    assert(await dark()!==before && await page.locator("#grid .trace").count()===2,"Gonitwa: po ruchu dziecka czarne stoją w miejscu: "+await dark());
    await g.close();
  }

  // Lista: rozdziały z figurami, bieżąca plansza na widoku, dalsze zamknięte. Długi numer mieści się na wąskim ekranie.
  async function list() {
    const fresh = await open(), g = await open(everything,{width:360,height:740});
    await startGame(fresh.page);
    await fresh.page.tap("#lvlLabel");
    const ready = await fresh.page.locator(".p-btn:enabled").evaluateAll(list => list.map(b => b.dataset.level).join());
    assert(ready===path.slice(0,3).map(id => id+1).join() && await fresh.page.locator(".p-btn").count()===levels.length,"Nowy zapis: otwarte plansze "+ready);
    await startGame(g.page);
    await g.pick(path.at(-1)+1);
    const hud = await g.page.evaluate(() => [...document.querySelectorAll(".hud button")].map(b => {
      const r = b.getBoundingClientRect();
      return {id:b.id, left:r.left, right:r.right, tight:b.scrollWidth>b.clientWidth};
    }));
    assert(await g.label()===levels.length+all && hud.every((b,i) => !b.tight && b.right<=360 && b.left>=(hud[i-1]?.right ?? 64)),"Pasek na 360 px: "+JSON.stringify(hud));
    await g.page.tap("#lvlLabel");
    const seen = await g.page.evaluate(() => {
      const list = document.querySelector("#lvlPickerGrid").getBoundingClientRect(), cur = document.querySelector(".p-btn.cur").getBoundingClientRect();
      const small = [...document.querySelectorAll(".p-btn")].filter(b => b.offsetWidth<44 || b.offsetHeight<44).length;
      return {small, inside:cur.top>=list.top && cur.bottom<=list.bottom, bare:[...document.querySelectorAll("#lvlPickerGrid h2")].filter(h => !h.querySelector("svg")).length};
    });
    assert(seen.inside && !seen.small && !seen.bare,"Lista plansz: "+JSON.stringify(seen));
    await Promise.all([fresh.close(),g.close()]);
  }

  const tours = chapters.flatMap(ids => ids.filter((id,k) => id>=108 || !k || k===ids.length-1)), third = Math.ceil(tours.length/3);
  await Promise.all([saves(),dots(),knight()]);
  await Promise.all([failure(),pair(),list(),lessons()]);
  await Promise.all([0,1,2].map(i => tour(tours.slice(i*third,(i+1)*third))));
  return path.length+" plansz w "+chapters.length+" rozdziałach sprawdzone osobnym modelem, "+tours.length+" przejść dotykiem, trzy stare zapisy, kropki, litera L, czarne figury i ślad próby";
}
