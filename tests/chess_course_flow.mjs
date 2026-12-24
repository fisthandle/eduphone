// Kurs figur w szachach: 72 małe plansze między rozgrzewką a strażnikami. Reguły liczy osobny model,
// a trasę, kropki, skok po literze L, nieudaną próbę, wybór figury i stare zapisy sprawdza prawdziwy dotyk.
const OLD_SIG = "36:130chjm";
const STAGES = [["R",12,"rook"],["B",10,"bishop"],["Q",8,"queen"],["N",14,"knight"],["K",8,"king"],["P",8,"pawn"],["",12,"two"]];
const SIDE = 5;
const SHAKE = +process.env.PALEC_RUCH || 0; // palec małego dziecka drży: o tyle przesuwa się w trakcie stuknięcia

// Plansza to 25 znaków od a1, wielkie litery to jasne figury. Gwiazdki są osobno, jako posortowane numery pól.
const at = name => "abcde".indexOf(name[0])+SIDE*(name[1]-1);
const name = spot => "abcde"[spot%SIDE]+(1+Math.floor(spot/SIDE));
const put = (board,spot,sign) => board.slice(0,spot)+sign+board.slice(spot+1);
const isWhite = sign => sign>="A" && sign<="Z";
function read({pieces,stars}) {
  const board = pieces.split(" ").reduce((all,p) => put(all,at(p.slice(1)),p[0]),".".repeat(SIDE*SIDE));
  return {board, stars:stars.split(" ").map(at).sort((a,b) => a-b)};
}
function steps(board,spot) {
  const sign = board[spot], type = sign.toUpperCase(), x0 = spot%SIDE, y0 = Math.floor(spot/SIDE), out = [];
  const look = (x,y) => x<0 || y<0 || x>=SIDE || y>=SIDE ? null : board[y*SIDE+x];
  const foe = there => there && there!=="." && isWhite(there)!==isWhite(sign);
  if (type==="P") {
    for (const x of [x0-1,x0+1]) if (foe(look(x,y0+1))) out.push(spot+SIDE+x-x0);
    if (look(x0,y0+1)===".") {
      out.push(spot+SIDE);
      if (y0===1 && look(x0,3)===".") out.push(spot+2*SIDE);
    }
    return out;
  }
  for (let dx=-2; dx<=2; dx++) for (let dy=-2; dy<=2; dy++) {
    const bent = Math.abs(dx*dy)===2, plain = Math.max(Math.abs(dx),Math.abs(dy))===1;
    if (type==="N" ? !bent : !plain || type==="R" && dx*dy || type==="B" && !(dx*dy)) continue;
    for (let k=1; k===1 || type!=="N" && type!=="K"; k++) {
      const there = look(x0+k*dx,y0+k*dy);
      if (there!=="." && !foe(there)) break;
      out.push(spot+k*(dy*SIDE+dx));
      if (there!==".") break;
    }
  }
  return out;
}
const bitten = (board,spot) => [...board].some((sign,from) => sign>="a" && sign<="z" && steps(board,from).includes(spot));
const moves = board => [...board].flatMap((sign,from) => isWhite(sign) ? steps(board,from).map(to => [from,to]) : [])
  .filter(([from,to]) => { const after = push(board,from,to), king = after.indexOf("K"); return king<0 || !bitten(after,king); });
function push(board,from,to) {
  const sign = board[from]==="P" && to>=SIDE*(SIDE-1) ? "Q" : board[from];
  return put(put(board,from,"."),to,sign);
}
// Wszerz: najkrótsza droga, jedna trasa i wszystkie pierwsze ruchy najkrótszych dróg.
function solve(level) {
  const {board,stars} = read(level);
  let layer = [{board,stars,path:[],firsts:new Set()}];
  for (let min=1; min<8 && layer.length; min++) {
    const next = new Map(), firsts = new Set();
    let route;
    for (const state of layer) for (const [from,to] of moves(state.board)) {
      const after = push(state.board,from,to), left = state.stars.filter(s => s!==to), move = [name(from),name(to)];
      if (bitten(after,to)) continue;
      const begun = state.path.length ? state.firsts : [state.board[from]+(to-from)];
      if (!left.length) {
        route ??= [...state.path,move];
        begun.forEach(first => firsts.add(first));
        continue;
      }
      const key = after+left;
      if (!next.has(key)) next.set(key,{board:after,stars:left,path:[...state.path,move],firsts:new Set()});
      begun.forEach(first => next.get(key).firsts.add(first));
    }
    if (route) return {min,route,firsts};
    layer = [...next.values()];
  }
  return {min:99};
}
// Kierunek pierwszego ruchu: wieża o jedno i o trzy pola w prawo to ten sam pomysł.
function heading(first) {
  const by = +first.slice(1), dy = Math.round(by/SIDE), dx = by-dy*SIDE, far = Math.max(Math.abs(dx),Math.abs(dy));
  return first[0]+(Math.abs(dx*dy)===2 ? [dx,dy] : [dx/far,dy/far]);
}
// Najmniejszy z ośmiu obrazów planszy po obrotach i odbiciach.
function shape(level) {
  const {board,stars} = read(level), cells = [...board].map((sign,i) => sign+(stars.includes(i) ? "*" : " "));
  const turn = all => all.map((_,i) => all[(i%SIDE)*SIDE+SIDE-1-Math.floor(i/SIDE)]);
  const flip = all => all.map((_,i) => all[i-i%SIDE+SIDE-1-i%SIDE]);
  const views = [cells];
  for (let i=0; i<3; i++) views.push(turn(views[i]));
  return views.flatMap(view => [view,flip(view)]).map(view => view.join("")).sort()[0];
}

let seed = 7;
const random = n => {
  seed = seed+0x6d2b79f5|0;
  let t = Math.imul(seed^seed>>>15,seed|1);
  t ^= t+Math.imul(t^t>>>7,t|61);
  return ((t^t>>>14)>>>0)%n;
};
// Trzej gracze bez planu: byle gdzie, w dowolną osiągalną gwiazdkę i w najbliższą z nich.
const BOTS = {
  losowo:list => list,
  "dotykaj gwiazdek":(list,stars) => list.filter(([,to]) => stars.includes(to)),
  "najbliższa gwiazdka":(list,stars) => {
    const far = ([from,to]) => (from%SIDE-to%SIDE)**2+(Math.floor(from/SIDE)-Math.floor(to/SIDE))**2;
    const hits = list.filter(([,to]) => stars.includes(to)), near = Math.min(...hits.map(far));
    return hits.filter(move => far(move)===near);
  }
};
function luck(level,limit,bot,games = 400) {
  const begin = read(level), known = new Map();
  const options = (board,stars) => {
    const key = board+stars;
    if (!known.has(key)) {
      const all = moves(board), liked = bot(all,stars);
      known.set(key,(liked.length ? liked : all).map(([from,to]) => {
        const after = push(board,from,to), left = stars.filter(s => s!==to);
        return bitten(after,to) ? null : {board:after,stars:left};
      }));
    }
    return known.get(key);
  };
  let won = 0;
  for (let game=0; game<games; game++) {
    let now = begin;
    for (let k=0; k<limit && now; k++) {
      const list = options(now.board,now.stars);
      now = list.length ? list[random(list.length)] : null;
      if (now && !now.stars.length) { won++; break; }
    }
  }
  return won/games;
}

function courseIsSound({levels,path,limits},assert) {
  const course = levels.slice(36);
  assert(course.length===72 && path.join()===[0,1,2,3,...course.map((_,i) => 36+i),...Array.from({length:32},(_,i) => 4+i)].join(),
    "Trasa: po planszach 1–4 ma iść 72 plansz kursu, a potem dzisiejsze 5–36");
  const seen = new Map(levels.slice(0,36).filter(l => l.n===SIDE && l.stars).map(l => [shape(l),"dzisiejsza "+l.pieces]));
  let nr = 37, before;
  for (const [figure,count,goal] of STAGES) for (let k=0; k<count; k++,nr++) {
    const level = levels[nr-1], place = "Plansza "+nr+" ("+level.pieces+" | "+level.stars+"): ";
    const own = level.pieces.split(" ").filter(p => isWhite(p[0])), last = k>=count-2, answer = solve(level);
    assert(level.n===SIDE && level.goal===goal && (figure ? own[0][0]===figure && own.slice(1).every(p => p[0]==="P") : own.length===2),
      place+"nie pasuje do etapu "+goal);
    assert(answer.min===level.minMoves,place+"najkrótsza droga to "+answer.min+", a gra podaje "+level.minMoves);
    assert(limits[nr-1]===answer.min+!last,place+"limit "+limits[nr-1]+" przy najkrótszej drodze "+answer.min);
    const stars = level.stars.split(" ").length;
    assert(stars>1 && stars<=(last ? 4 : 3),place+"ma "+stars+" gwiazdek");
    assert(!seen.has(shape(level)),place+"to obrócona albo odbita plansza "+seen.get(shape(level)));
    seen.set(shape(level),nr);
    const ways = new Set([...answer.firsts].map(heading));
    assert(before?.min!==answer.min || ![...ways].some(way => before.ways.has(way)),place+"zaczyna się tak samo jak sąsiednia");
    before = {min:answer.min,ways};
    // Pierwsza plansza pionka tylko uczy ruchu, więc gra jej nie ocenia. Zapas nad 10% i 35% to rozrzut 400 prób.
    const learns = goal==="pawn" && !k;
    assert(!!level.practice===learns,place+(learns ? "sama się rozwiązuje, a jest oceniana" : "jest bez powodu rozgrzewką"));
    if (!learns) for (const [bot,choose] of Object.entries(BOTS)) {
      const won = luck(level,limits[nr-1],choose);
      assert(won<=(bot==="losowo" ? .13 : .41),place+"gracz „"+bot+"” wygrywa "+Math.round(100*won)+"%");
    }
    level.route = answer.route;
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
  const targets = (level,from) => steps(read(level).board,at(from)).map(name).sort().join(" ");
  const probe = await open(), {levels,path,limits,keys} = await probe.page.evaluate(() => ({levels:LEVELS, keys:LEVEL_KEYS,
    path:typeof PATH==="undefined" ? LEVELS.map((_,i) => i) : PATH, limits:LEVELS.map(level => start(level).left)}));
  const lines = await probe.page.evaluate(() => LINES.pl), board = nr => levels[nr-1], all = "/"+levels.length;
  await probe.close();
  courseIsSound({levels,path,limits},assert);

  // Kto zna już cztery pierwsze figury, zaczyna od kursu wieży. Wyniki, żarówki i odkryte plansze zostają.
  async function saves() {
    const old = {solved:[0,1,2,3], curLevel:4, maxUnlocked:4, best:{0:3,1:2}, hintsUsedByLevel:{1:2,4:1}, courseSig:OLD_SIG};
    await Promise.all([old,{...old,solvedKeys:keys.slice(0,4)}].map(async state => {
      const g = await open(state), now = async () => [await g.label(),await g.page.textContent("#hintBtn")].join(" ");
      await startGame(g.page);
      assert(await now()==="5"+all+" 💡2","Stary zapis ma zacząć od kursu wieży, jest "+await now());
      const {solved,best,hintsUsedByLevel} = g.saved(), start = g.actions("level_start").at(-1);
      assert(JSON.stringify([solved,best,hintsUsedByLevel])===JSON.stringify([old.solved,old.best,old.hintsUsedByLevel]),
        "Stary zapis zgubił postęp: "+JSON.stringify(g.saved()));
      assert(start.level===37 && start.step===5,"Dziennik: zły numer planszy "+JSON.stringify(start));
      assert(g.said(lines.rook)===1,"Zasada wieży ma paść raz, na początku kursu");
      await g.pick(5);
      assert(await now()==="77"+all+" 💡1","Dawna plansza 5 zgubiła numer albo żarówkę: "+await now());
      await g.pick(2);
      await g.page.tap("#hintBtn");
      assert(await now()==="2"+all+" 💡0" && g.actions("hint_blocked").length===1,"Zużyte żarówki planszy 2 wróciły: "+await now());
      await g.close();
    }));
  }

  // Na pierwszej planszy figury kropki leżą stale. Dalej pokazuje je dopiero palec na figurze, także w trakcie przeciągania.
  async function dots() {
    const g = await open({solved:[0,1,2], curLevel:3, maxUnlocked:3, solvedKeys:keys.slice(0,3), courseSig:OLD_SIG});
    await startGame(g.page);
    for (const move of [["a1","b3"],["b3","d4"],["d4","e2"]]) await g.move(...move);
    await goNext(g.page,"#nextBtn");
    assert(await g.label()==="5"+all && (await g.look()).dots===targets(board(37),"a1"),"Po planszy 4 ma być kurs wieży z kropkami na polach ruchu");
    for (const move of board(37).route) await g.move(...move);
    await goNext(g.page,"#nextBtn");
    assert(await g.label()==="6"+all && !(await g.look()).dots,"Na drugiej planszy wieży kropki leżą, zanim dziecko dotknie figury");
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
    assert(g.said(lines.rook)===1,"Zasada wieży powtarza się na drugiej planszy");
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
  // Zapis, w którym wszystko jest odkryte: po dzisiejszych 36 planszach też czeka kurs.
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
    const to = board(67).route[0][1];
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
    const leap = board(68).route[0];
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

  // Z każdego etapu pierwsza, środkowa i ostatnia plansza, najkrótszą drogą z modelu.
  async function tour(stages) {
    const g = await open(everything), {page} = g;
    let strode = false;
    await startGame(page);
    for (const [first,count,goal] of stages) for (const nr of [first,first+Math.floor(count/2),first+count-1]) {
      const {route,minMoves,title} = board(nr), place = "Plansza "+nr+": ";
      await g.pick(nr);
      const begin = await g.look();
      assert(await g.label()===nr-32+all && await page.textContent("#title")===title && begin.left===limits[nr-1],place+"zły numer albo licznik ruchów");
      for (const [from,to] of route) {
        strode ||= to[1]-from[1]===2 && await page.evaluate(sq => pos.board[sq]==="P",from);
        await g.move(from,to);
      }
      const won = g.events.levels.at(-1);
      assert(won?.success && won.level===nr && won.moves===minMoves && !won.mistakes && await page.textContent("#winIcon")==="⭐⭐⭐",
        place+"droga "+route.join(" ")+" nie kończy planszy: "+JSON.stringify(won));
      await goNext(page,"#nextBtn");
      assert(g.said(lines[goal])===1,place+"zasada etapu ma paść raz");
    }
    // Skok o dwa pola: kropki pokazują go od razu, a zdanie pada raz, po pierwszym takim ruchu.
    assert(g.said(lines.stride)===+strode,"Zdanie o skoku pionka: "+g.said(lines.stride)+" razy, a skok "+(strode ? "był" : "się nie zdarzył"));
    const starts = g.actions("level_start");
    assert(starts.every(a => (a.scored===false && a.practice===true)===(a.level===89)),"Bez oceny ma być tylko pierwsza plansza pionka");
    await g.close();
  }

  // Lista: rozdziały z figurami, bieżąca plansza na widoku, dalsze zamknięte. Długi numer mieści się na wąskim ekranie.
  async function list() {
    const fresh = await open(), g = await open(everything,{width:360,height:740});
    await startGame(fresh.page);
    await fresh.page.tap("#lvlLabel");
    const ready = await fresh.page.locator(".p-btn:enabled").evaluateAll(list => list.map(b => b.dataset.level).join());
    assert(ready==="1,2,3" && await fresh.page.locator(".p-btn").count()===levels.length,"Nowy zapis: otwarte plansze "+ready);
    await startGame(g.page);
    await g.pick(36);
    const hud = await g.page.evaluate(() => [...document.querySelectorAll(".hud button")].map(b => {
      const r = b.getBoundingClientRect();
      return {id:b.id, left:r.left, right:r.right, tight:b.scrollWidth>b.clientWidth};
    }));
    assert(await g.label()==="108"+all && hud.every((b,i) => !b.tight && b.right<=360 && b.left>=(hud[i-1]?.right ?? 64)),"Pasek na 360 px: "+JSON.stringify(hud));
    await g.page.tap("#lvlLabel");
    const seen = await g.page.evaluate(() => {
      const list = document.querySelector("#lvlPickerGrid").getBoundingClientRect(), cur = document.querySelector(".p-btn.cur").getBoundingClientRect();
      return {inside:cur.top>=list.top && cur.bottom<=list.bottom, chapters:document.querySelectorAll("#lvlPickerGrid h2 svg").length};
    });
    assert(seen.inside && seen.chapters>=STAGES.length,"Lista plansz: "+JSON.stringify(seen));
    await Promise.all([fresh.close(),g.close()]);
  }

  let nr = 37;
  const stages = STAGES.map(([,count,goal]) => [(nr+=count)-count,count,goal]);
  await Promise.all([saves(),dots(),knight()]);
  await Promise.all([failure(),pair(),list()]);
  await Promise.all([tour(stages.slice(0,3)),tour(stages.slice(3,5)),tour(stages.slice(5))]);
  return "72 plansze sprawdzone osobnym modelem, 21 przejść dotykiem, stare zapisy, kropki, litera L, ślad próby i wybór figury";
}
