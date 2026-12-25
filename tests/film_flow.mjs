// „Film Misia”: plansze sprawdzone osobnym opisem świata, cała trasa dotykiem, pomyłki, gesty, żarówka i lektor.
import fs from "node:fs";
import vm from "node:vm";
import {gentleCurve} from "./curve.mjs";

const GAME = new URL("../kids-library/games/film-misia/", import.meta.url);
const read = file => fs.readFileSync(new URL(file,GAME),"utf8");
const WAKE = 30_000, FILM = 90_000;
// Na zajętym komputerze strona wczytuje się kilkanaście sekund, a dotknięcie czeka kilka.
const PATIENCE = 30_000, soon = promise => Promise.race([promise,new Promise(done => setTimeout(done,PATIENCE).unref())]);
const SHAKE = +process.env.PALEC_RUCH || 0; // palec małego dziecka drży: o tyle przesuwa się w trakcie stuknięcia

// Co musiało się już udać / czego nie mogło jeszcze być. Spisane z opowieści, nie z warunków w plikach historii.
const WORLD = {
  snowman:{roll:"/sun", mid:"roll/head sun", head:"roll/sun", face:"head/sun", hat:"head/sun", sun:"/", hare:"face sun/hare"},
  snow:{trousers:"/boots", socks:"/boots", sweater:"/jacket hat", boots:"/", jacket:"/mittens", hat:"/", mittens:"/",
    out:"trousers socks sweater boots jacket hat mittens/"},
  seed:{pot:"/", soil:"pot/", seed:"soil/", water:"soil/", sprout:"seed water/", bloom:"sprout/", bee:"bloom/", harvest:"bee/"},
  cake:{flour:"/", eggs:"/", mix:"flour eggs/", tin:"mix/", bake:"tin/", cream:"bake/share", share:"bake/"},
  night:{paste:"/bed lamp", brush:"paste/brush bed lamp", rinse:"brush/rinse bed lamp", pyjamas:"/lamp", bed:"pyjamas/foam lamp", book:"bed/lamp", lamp:"/"},
  butterfly:{egg:"/", hatch:"egg/hatch", eat:"hatch/eat", pupa:"eat/pupa", emerge:"pupa/emerge", dry:"emerge/", fly:"dry/"},
  band:{donkey:"/", dog:"donkey/", cat:"dog/", rooster:"cat/", sing:"rooster/", run:"sing/", feast:"run/"},
  kite:{sticks:"/", paper:"sticks/", tail:"paper/", string:"sticks/", fly:"paper tail string/", tree:"fly/tree", rescue:"tree/rescue"}
};
const words = text => text ? text.split(" ") : [];
const BOARDS = read("boards.js").split("],[").flatMap((part,chapter) => [...part.matchAll(/"(\d+\|[^"]+)"/g)].map(([,row]) => {
  const [id,stories,before,frames,extra,shelf] = row.split("|");
  const films = stories.split(";").map((story,i) => ({story, before:words(before.split(";")[i]),
    frames:words(frames.split(";")[i]).map(name => ({story,id:name.replace(".",""),fixed:name[0]==="."}))}));
  const loose = [...films.flatMap(film => film.frames.filter(f => !f.fixed)),...words(extra).map(name => ({story:name.split(":")[0],id:name.split(":")[1]}))];
  return {id:+id, chapter, films, shelf, cards:words(shelf).map(i => loose[i]), slots:loose.length-words(extra).length};
}));
const tapes = (list,n) => n ? list.flatMap(x => tapes(list.filter(y => y!==x),n-1).map(rest => [x,...rest])) : [[]];
const strips = (board,tape) => {
  let k = 0;
  return board.films.map(film => film.frames.map(frame => frame.fixed ? frame : board.cards[tape[k++]]));
};
// Czy każdy kadr taśmy się uda: same jedynki to dobry film.
function judge(board,tape) {
  return strips(board,tape).map((strip,n) => {
    const {story,before} = board.films[n], past = [...before];
    return strip.map(frame => {
      const [needs,bars] = WORLD[story][frame.id]?.split("/") || [];
      const foam = past.includes("brush") && !past.includes("rinse");
      const ok = frame.story===story && words(needs).every(x => past.includes(x)) && !words(bars).some(x => x==="foam" ? foam : past.includes(x));
      if (ok) past.push(frame.id);
      return +ok;
    }).join("");
  }).join("");
}
const byId = id => BOARDS.find(b => b.id===id);
for (const board of BOARDS) {
  board.all = tapes(board.cards.map((_,i) => i),board.slots);
  board.good = board.all.filter(tape => !judge(board,tape).includes("0"));
  board.lucky = board.good.length/board.all.length;
}

function boardsAreSound(assert) {
  assert(BOARDS.map(b => b.id).sort((a,b) => a-b).every((id,i) => id===i+1) && BOARDS.length===79,"Trasa powinna mieć 79 plansz, każdy numer raz");
  assert(new Set(BOARDS.map(b => JSON.stringify(b.films)+b.cards.map(c => c.story+c.id).sort())).size===BOARDS.length,"Dwie plansze są takie same");
  // Najpierw sam obcy kadr przy trzech klatkach, dopiero potem czwarta klatka: traf nie robi się nagle dużo rzadszy.
  BOARDS.forEach((b,i) => assert(!i || b.lucky*6>BOARDS[i-1].lucky,"Plansza "+b.id+" jest nagle dużo trudniejsza niż "+BOARDS[i-1]?.id));
  const cast = b => [b.films.length>1 && "dwa filmy",b.cards.length>b.slots && "obcy kadr",b.films.some(f => f.frames.some(x => x.fixed)) && "kadr przyklejony"];
  gentleCurve(assert,"film",[0,1,2,3,4].map(chapter => BOARDS.filter(b => b.chapter===chapter)),{uses:cast});
  for (const {id,all,good,lucky,cards,slots,films} of BOARDS) {
    assert(good.length && lucky<=.2,"Plansza "+id+": dobrych ułożeń "+good.length+" z "+all.length);
    const row = cards.map((_,i) => i), blind = [row.slice(0,slots),row.slice(0,slots).reverse(),row.toReversed().slice(0,slots)];
    assert(!blind.some(tape => good.some(way => way.join()===tape.join())),"Plansza "+id+" ulega układaniu po kolei albo odwrotnie");
    for (const {story,before} of films) before.forEach((act,i) => assert(judge({films:[{story,before:before.slice(0,i),frames:[{story,id:act,fixed:true}]}]},[])==="1",
      "Plansza "+id+" zaczyna się od niemożliwego: "+act));
  }
  // Jedno ustawienie miejsc na półce nie może wygrywać w kółko.
  for (let chapter=0;chapter<5;chapter++) {
    const list = BOARDS.filter(b => b.chapter===chapter), wins = {};
    for (const b of list) for (const way of b.good) { const key = b.cards.length+":"+way; wins[key] = (wins[key] || 0)+1; }
    assert(Math.max(...Object.values(wins))<=Math.max(2,list.length/3),"Stały wzór wygrywa rozdział "+(chapter+1)+": "+JSON.stringify(wins));
  }
  // Wszystkie historie dzielą pamięć namalowanych części: powtórzony klucz podmienia rysunek w innym filmie.
  const files = ["paint.js","props.js","bear.js",...Object.keys(WORLD).map(name => "stories/"+name+".js")], owner = {};
  for (const file of files) for (const [,key] of read(file).matchAll(/(?:stamp|backdrop)\(("[^"]*"[^,[]*),/g)) {
    assert(!owner[key],"Klucz "+key+" ma dwa rysunki: "+owner[key]+" i "+file);
    owner[key] = file;
  }
  return Object.keys(owner).length;
}

export async function filmFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  boardsAreSound(assert);
  const java = fs.readFileSync(new URL("../kids/src/pl/devices/kids/GameActivity.java",import.meta.url),"utf8");
  const [,counter] = java.match(/TELEMETRY_JS =([^]*?"\}\)\(\);")/) || [];
  assert(counter,"Nie ma już TELEMETRY_JS w GameActivity.java");

  // Film biegnie według zatrzymanego zegara; palec, trafianie i rysowanie są prawdziwe.
  async function open(ctx,stateBox = {raw:""}) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(PATIENCE);
    const {events} = await attachKidsEnv(page,{stateBox});
    // Dźwięk liczy się naprawdę, ale bez urządzenia: na zajętym komputerze przeglądarka gubi strumienie.
    await page.addInitScript(() => { window.AudioContext = class extends AudioContext { constructor() { super({sinkId:{type:"none"}}); } }; });
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    await page.goto("https://kids.local/film-misia/index.html",{waitUntil:"load"});
    await startGame(page);
    await page.evaluate("window.touches=[]; KidsBridge.logTouch=kind=>touches.push(kind); "+vm.runInNewContext(counter));
    const touch = await ctx.newCDPSession(page);
    const send = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    // Taśma i półka odczytane z ekranu.
    const look = () => page.evaluate(() => {
      const mid = el => { const r = el.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]; };
      const cells = [...document.querySelectorAll("#tape .slot:not(.lead)")], free = cells.filter(cell => !cell.querySelector(".fixed"));
      const frames = [...document.querySelectorAll(".frame:not(.fixed)")].sort((a,b) => a.dataset.i-b.dataset.i);
      return {
        slots:free.map(mid), frames:frames.map(mid), homes:[...document.querySelectorAll("#shelf .home")].map(mid),
        tape:free.map(cell => cell.firstChild ? +cell.firstChild.dataset.i : null),
        fell:cells.map(cell => cell.querySelector(".off") ? "0" : "1").join(""), plays:cells.findIndex(cell => cell.matches(".on")),
        tip:frames.findIndex(el => el.matches(".tip")), won:!document.querySelector("#win").hidden,
        ready:!document.querySelector("#playBtn").hidden, cloud:!document.querySelector("#bubble").hidden
      };
    });
    async function drag(from,to) {
      await send("touchStart",from);
      for (const k of [.3,.8,1]) await send("touchMove",[from[0]+(to[0]-from[0])*k,from[1]+(to[1]-from[1])*k]);
      await send("touchEnd");
    }
    const place = async (card,slot) => { const {frames,slots} = await look(); await drag(frames[card],slots[slot]); };
    async function tap(target) {
      const at = Array.isArray(target) ? target : await page.evaluate(sel => {
        const el = document.querySelector(sel), r = el?.getBoundingClientRect();
        if (!r || el.disabled || (el.offsetWidth ?? r.width)<44 || (el.offsetHeight ?? r.height)<44) return null; // wciśnięty przycisk jest przez chwilę mniejszy
        const x = r.x+r.width/2, y = r.y+r.height/2;
        window.tapped = new Promise(done => addEventListener("click",done,{once:true,capture:true}));
        return el.contains(document.elementFromPoint(x,y)) ? [x,y] : null;
      },target);
      assert(at,"Nie da się dotknąć "+target);
      // Palec naciska i dopiero potem się podnosi: to, co w tej chwili pod nim wyskoczy, dostałoby kliknięcie.
      await send("touchStart",at);
      if (SHAKE) await send("touchMove",[at[0]+(at[0]>200 ? -SHAKE : SHAKE),at[1]]);
      await send("touchEnd");
      if (Array.isArray(target)) return;
      const clicked = page.evaluate(() => window.tapped.then(() => true)).catch(() => false);
      assert(await soon(clicked),"Połknięte dotknięcie "+target);
    }
    const said = from => events.speaks.slice(from).map(s => s.text);
    const level = () => page.evaluate(() => state.level);
    const go = id => page.evaluate(n => start(n),id);
    const lay = async tape => {
      for (const [slot,card] of tape.entries()) await place(card,slot);
      assert((await look()).tape.join()===tape.join(),"Obrazki nie leżą tam, gdzie puścił je palec: "+(await look()).tape+" zamiast "+tape);
    };
    // Cały film (i opowieść) mija w jednym skoku zegara.
    const play = async () => { await tap("#playBtn"); await page.clock.fastForward(FILM); };
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    const lines = await page.evaluate(() => LINES);
    return {page,events,actions,look,drag,send,place,tap,said,level,go,lay,play,clean,lines,stateBox,close:() => page.close()};
  }
  const phone = (width,height) => browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:"reduce"});

  // Kawałek trasy: każda plansza ułożona palcem, za każdym razem inną z dobrych kolejności. Reszta jest już zaliczona.
  async function route(from,to) {
    const stage = BOARDS.slice(from,to), slow = to===BOARDS.length;
    const done = BOARDS.filter(b => !stage.includes(b)).map(b => b.id);
    const ctx = await (slow ? phone(740,360) : phone(411,840));
    try {
      const g = await open(ctx,{raw:JSON.stringify({done,lang:slow ? "en" : "pl"})}), {page,events} = g, text = g.lines[slow ? "en" : "pl"];
      const order = [], cues = {};
      let heard = 0;
      while (order.length<stage.length) {
        const info = g.actions("level_start").at(-1), board = byId(info.level), {id,chapter,good,films} = board;
        assert(!order.includes(id),"Plansza "+id+" wróciła mimo zaliczenia");
        assert(info.step===BOARDS.indexOf(board)+1 && info.chapter===chapter+1 && info.scored===(id===1 || board.lucky<=.1) && info.practice===!info.scored,"Zły opis planszy "+id+": "+JSON.stringify(info));
        // Zasadę rozdziału słychać najwyżej na dwóch planszach.
        const cue = text[["goal","alien","goal","two","gap"][chapter]], intro = g.said(heard);
        cues[cue] = (cues[cue] || 0)+1;
        assert(intro.join()===(cues[cue]<=2 ? cue : ""),"Zapowiedź planszy "+id+": "+intro);
        if (slow) await page.clock.fastForward(WAKE+1000);
        const tape = good[id%good.length];
        await g.lay(tape);
        heard = events.speaks.length;
        await g.play();
        const result = events.levels.at(-1), story = strips(board,tape).flat().map(f => text[f.story+"_"+f.id]);
        assert(events.levels.length===order.length+1 && result.success && result.level===id && result.moves===1 && !result.mistakes && !result.hints,
          "Zły wynik planszy "+id+": "+JSON.stringify(result));
        assert(g.said(heard).join()===story.join(),"Opowieść po planszy "+id+": "+g.said(heard)+" zamiast "+story);
        const now = await g.look();
        assert(now.won && !now.fell.includes("0"),"Dobry film "+id+" zostawił podniesiony kadr albo nie ma dymka");
        heard = events.speaks.length;
        order.push(id);
        if (order.length<stage.length) await goNext(page,"#nextBtn");
      }
      // Szybkie wygrane omijają pojedyncze plansze, które wracają na końcu. Powolne niczego nie omijają.
      const steps = order.map(id => BOARDS.indexOf(byId(id))), turn = steps.indexOf(Math.max(...steps)), passed = steps.slice(turn+1);
      const rising = list => list.every((at,i) => !i || at>list[i-1]);
      assert(rising(steps.slice(0,turn+1)) && rising(passed) && (slow ? !passed.length : passed.length>=2),"Zła kolejność plansz: "+order);
      assert(passed.every(at => !at || BOARDS[at-1].chapter===BOARDS[at].chapter),"Przeskok ominął pierwszą planszę rozdziału: "+order.slice(turn+1));
      const {score,done:over} = events.progress.at(-1);
      assert(score===BOARDS.length && over,"Koniec trasy nie jest końcem");
      const drags = await page.evaluate(() => touches.filter(kind => kind==="drag").length), placed = g.actions("place").length;
      assert(drags===placed,"Aplikacja policzyła "+drags+" przeciągnięć z "+placed);
      assert(await page.textContent("#nextBtn")==="↺","Po ostatniej planszy, "+order.at(-1)+", brak powrotu na początek");
      await goNext(page,"#nextBtn");
      assert(await g.level()===1,"Trasa nie zaczyna się od nowa");
      g.clean();
      return passed.length;
    } finally {
      await ctx.close();
    }
  }

  // Zły film gra do końca, podnosi to, co się nie udało, i liczy się raz.
  async function blunders() {
    const ctx = await phone(411,840);
    try {
      const g = await open(ctx), {page,events} = g, board = BOARDS[0], quiet = events.speaks.length;
      const wrong = board.all.find(tape => judge(board,tape)==="001");
      await g.place(wrong[0],0);
      await g.tap("#playBtn");
      await g.tap("#cinema");
      assert(g.actions("empty").length===2 && !g.actions("play").length && !events.levels.length,"Niepełna taśma puściła film albo ekran nie odpowiada na dotyk");
      await g.lay(wrong);
      await g.tap("#playBtn");
      const seen = [];
      for (let n=0;n<40 && !(await g.look()).ready;n++) {
        const {plays,fell} = await g.look();
        if (seen.at(-1)?.[0]!==plays) seen.push([plays,fell]);
        await page.clock.runFor(250);
      }
      assert(seen.map(([n]) => n).join()==="0,1,2" && seen[1][1]==="011","Film po nieudanym kadrze nie grał dalej: "+JSON.stringify(seen));
      let now = await g.look(), [mistake] = g.actions("mistake");
      assert(now.fell==="001" && !now.won && now.tape.join()===wrong.join(),"Na taśmie nie został ślad złego filmu: "+JSON.stringify(now));
      assert(mistake.act==="snowman:"+board.cards[wrong[0]].id && mistake.lack==="base" && events.levels.length===1
        && !events.levels[0].success && events.levels[0].mistakes===1,"Zły zapis pomyłki: "+JSON.stringify([mistake,events.levels]));
      await g.play();
      assert(events.levels.length===1 && g.actions("play").length===2,"Ten sam film policzył drugi błąd");
      assert(events.speaks.length===quiet,"Lektor komentuje pomyłkę: "+g.said(quiet));
      // Przestawione obrazki kładą się z powrotem, a jedna pomyłka nie odbiera samodzielności.
      await g.lay(board.good[0]);
      await g.play();
      assert(events.levels.length===2 && events.levels[1].success && events.levels[1].mistakes===1 && (await g.look()).fell==="111","Poprawka po błędzie: "+JSON.stringify(events.levels));

      // Kadr z innego filmu przeskakuje na obcą scenę i nie przeszkadza następnym.
      const odd = byId(13), stranger = odd.cards.findIndex(c => c.story!==odd.films[0].story);
      await g.go(odd.id);
      const mixed = [stranger,...odd.good[0].slice(0,3)];
      await g.lay(mixed);
      await g.play();
      now = await g.look();
      assert(now.fell==="0111" && g.actions("mistake").at(-1).lack==="film","Obcy kadr: "+now.fell+" "+JSON.stringify(g.actions("mistake").at(-1)));
      const heard = events.speaks.length;
      await g.tap("#hintBtn");
      await page.clock.fastForward(FILM);
      assert(g.said(heard).join()===g.lines.pl.stranger && !(await g.look()).cloud,"Podpowiedź do obcego kadru: "+g.said(heard));

      // Palec, który kończy opowieść na obrazku z półki, nie naciska dymka, który pod nim wyskoczył.
      await g.lay(odd.good[0]);
      await g.play();
      const spot = await page.evaluate(() => { const r = document.querySelector("#replayBtn").getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]; });
      await g.tap("#replayBtn");
      assert(await page.evaluate(([x,y]) => !!document.elementFromPoint(x,y).closest("#shelf .frame"),spot),"Pod dymkiem nie leży już obrazek z półki");
      const lifted = page.evaluate(() => new Promise(done => addEventListener("click",() => done(true),{once:true,capture:true})));
      await g.send("touchStart",spot);
      await g.send("touchEnd");
      await soon(lifted);
      assert((await g.look()).won && g.actions("again").length===1 && g.actions("level_start").at(-1).level===odd.id,"Palec, który skończył opowieść, nacisnął dymek pod spodem");

      // Dziura w środku: źle wybrana przyczyna wychodzi na jaw przy przyklejonym kadrze.
      const hole = BOARDS.find(b => b.chapter===4 && b.all.some(tape => judge(b,tape).startsWith("11") && judge(b,tape).endsWith("0")));
      const almost = hole.all.find(tape => judge(hole,tape).startsWith("11") && judge(hole,tape).endsWith("0"));
      await g.go(hole.id);
      await g.lay(almost);
      await g.play();
      now = await g.look();
      assert(now.fell===judge(hole,almost) && await page.locator(".fixed.off").count(),"Przyklejony kadr nie pokazał skutku: "+now.fell+" zamiast "+judge(hole,almost));
      assert(await page.locator(".fixed.off").first().evaluate(el => getComputedStyle(el).rotate==="none"),"Przyklejony kadr przekrzywił się, jakby dało się go podnieść");

      // Werdykt gry i lista dobrych taśm zgadzają się z osobnym opisem świata dla każdego ułożenia każdej planszy.
      const verdicts = await page.evaluate(() => {
        const all = (list,n) => n ? list.flatMap(x => all(list.filter(y => y!==x),n-1).map(rest => [x,...rest])) : [[]];
        return BOARDS.map(b => {
          board = b;
          return [b.good.map(String).sort().join(" "),all(b.cards.map((_,i) => i),b.slots).map(tape => tape+":"+develop(tape).map(shot => +shot.ok).join(""))];
        });
      });
      const strange = BOARDS.flatMap((b,i) => {
        const mine = b.all.map(tape => tape+":"+judge(b,tape)), [good,theirs] = verdicts[i];
        const bad = mine.find((line,k) => line!==theirs[k]);
        return bad || good!==b.good.map(String).sort().join(" ") ? [b.id+": "+bad] : [];
      });
      assert(!strange.length,"Gra ocenia inaczej niż świat historii: "+strange.slice(0,5));
      g.clean();
      return verdicts.reduce((sum,[,list]) => sum+list.length,0);
    } finally {
      await ctx.close();
    }
  }

  // Dotknięcia, zamiany, przerwany gest, wznowienie i obrót.
  async function fingers() {
    const ctx = await phone(360,740);
    try {
      let g = await open(ctx,{raw:JSON.stringify({level:13,done:BOARDS.slice(0,15).map(b => b.id)})});
      const {page} = g, quiet = g.events.speaks.length;
      const picture = i => g.page.evaluate(n => document.querySelector('.frame[data-i="'+n+'"] canvas').toDataURL(),i);
      await page.clock.runFor(500);
      // Puste okienko woła obrazki z półki.
      const [first] = (await g.look()).slots;
      await g.tap(first);
      assert(await page.locator("#tape .slot.blink").count()===1 && await page.locator("#shelf.call").count()===1,"Dotknięte puste okienko milczy");
      // Dotknięty obrazek rusza się w miejscu, w ciszy, i wraca do swojej chwili.
      const still = await picture(1);
      let now = await g.look();
      await g.tap(now.frames[1]);
      await page.clock.runFor(700);
      const moving = await picture(1);
      await page.clock.runFor(4000);
      assert(moving!==still && await picture(1)===still,"Dotknięty obrazek nie pokazał ruchu albo nie wrócił");
      assert(g.actions("peek").length===1 && g.events.speaks.length===quiet && (await g.look()).tape.every(i => i===null),"Dotknięcie obrazka coś przestawiło albo wywołało lektora");
      // Drugi sposób: dotknij obrazka, potem okienka. Na taśmie dwa dotknięcia zamieniają obrazki.
      await g.tap(now.slots[2]);
      await g.place(3,0);
      now = await g.look();
      assert(now.tape.join()===[3,null,1,null].join(),"Dotknięcie okienka nie położyło obrazka: "+now.tape);
      await g.tap(now.frames[3]);
      await g.tap(now.frames[1]);
      assert((await g.look()).tape.join()===[1,null,3,null].join(),"Dwa dotknięcia nie zamieniły obrazków: "+(await g.look()).tape);
      // Zajęte okienko: obrazek z półki wypycha poprzedni, z taśmy zamienia się z nim miejscami.
      await g.place(0,0);
      await g.place(3,0);
      assert((await g.look()).tape.join()===[3,null,0,null].join(),"Zamiana na taśmie: "+(await g.look()).tape);
      now = await g.look();
      await g.drag(now.frames[0],[180,730]);
      assert((await g.look()).tape.join()===[3,null,null,null].join(),"Obrazek nie zszedł z taśmy");
      // Chybiony obrazek wraca na półkę i słychać, że się położył.
      await page.evaluate(() => { const real = play; window.heard = []; play = (...sound) => { heard.push(sound[0]); real(...sound); }; });
      now = await g.look();
      await g.drag(now.frames[2],now.frames[2].map(at => at+20));
      assert((await page.evaluate(() => heard)).join()==="rustle" && (await g.look()).frames.join()===now.frames.join(),"Chybiony obrazek wraca w ciszy albo nie na miejsce");
      // Utrata okna w trakcie ciągnięcia odkłada obrazek na miejsce.
      now = await g.look();
      await g.send("touchStart",now.frames[2]);
      await g.send("touchMove",now.slots[1]);
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await g.send("touchEnd");
      const after = await g.look();
      assert(after.tape.join()===now.tape.join() && Math.hypot(after.frames[2][0]-now.frames[2][0],after.frames[2][1]-now.frames[2][1])<1,"Przerwany gest zostawił obrazek na taśmie albo w powietrzu");
      await g.place(4,3);

      // Powrót do gry i obrót telefonu nie gubią taśmy ani liczby prób.
      await page.evaluate(() => { round.tries = 1; KB.save(state); });
      g.clean();
      await g.close();
      g = await open(ctx,g.stateBox);
      assert(await g.level()===13 && (await g.look()).tape.join()===[3,null,null,4].join(),"Wznowienie zgubiło taśmę: "+(await g.look()).tape);
      await g.page.setViewportSize({width:740,height:360});
      await g.page.waitForFunction(() => document.querySelector("#tape").getBoundingClientRect().left>300);
      now = await g.look();
      assert(now.tape.join()===[3,null,null,4].join(),"Obrót ekranu przestawił taśmę");
      await g.place(1,1);
      await g.page.setViewportSize({width:360,height:740});
      const spoken = g.events.speaks.length;
      await g.tap("#resetBtn");
      assert((await g.look()).tape.every(i => i===null) && await g.page.evaluate(() => round.tries)===1 && g.events.speaks.length===spoken && !g.events.levels.length,
        "Reset powinien zdjąć obrazki, zostawić próby i milczeć");

      // Na stronie WWW to samo robi mysz.
      now = await g.look();
      await g.page.mouse.move(...now.frames[2]);
      await g.page.mouse.down();
      await g.page.mouse.move(...now.slots[1],{steps:4});
      await g.page.mouse.up();
      assert((await g.look()).tape.join()===[null,2,null,null].join(),"Mysz nie położyła obrazka");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Pierwsza plansza bez słów: obrazki podskakują ku taśmie, okienka świecą, a pod palcem rozjaśnia się to właściwe.
  async function welcome() {
    const ctx = await browser.newContext({viewport:{width:411,height:840},hasTouch:true});
    try {
      const g = await open(ctx), style = (sel,key) => g.page.evaluate(([s,k]) => getComputedStyle(document.querySelector(s))[k],[sel,key]);
      assert((await style(".frame","animationName")).includes("hop") && await style(".slot","animationName")==="call","Pierwsza plansza nie zaprasza do przeciągania");
      const {frames,slots} = await g.look();
      await g.send("touchStart",frames[0]);
      await g.send("touchMove",slots[1]);
      assert((await style(".slot.aim","boxShadow")).startsWith("rgb(255, 255, 255)") && await style(".held","animationName")==="deal","Zaproszenie zagłusza okienko pod palcem");
      await g.send("touchEnd");
      assert((await g.look()).tape.join()===",0," && !await g.page.locator(".call").count(),"Zaproszenie nie kończy się po pierwszym ruchu");
      // Dotknięty obrazek przywołuje okienka na każdej planszy.
      await g.go(20);
      assert(!await g.page.locator(".call").count(),"Zaproszenie wraca na dalszych planszach");
      await g.tap((await g.look()).frames[0]);
      assert(await style(".slot","animationName")==="call","Okienka nie wołają o dotknięty obrazek");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Żarówka: śpi, powtarza nieudaną czynność, potem wskazuje obrazek. Nie układa sama i nie odnawia się.
  async function bulb() {
    const ctx = await phone(411,840);
    try {
      let g = await open(ctx);
      const board = BOARDS[0], wrong = board.all.find(tape => judge(board,tape)==="001");
      await g.tap("#hintBtn");
      assert(g.actions("hint_early").length===1 && await g.page.textContent("#hintBtn")==="💡2","Żarówka działa przed własną próbą");
      await g.lay(wrong);
      await g.tap("#cinema");
      await g.tap("#hintBtn");
      assert(await g.page.evaluate(() => film.speed)===3 && await g.page.textContent("#hintBtn")==="💡2","Ekran nie puszcza filmu albo żarówka w trakcie filmu go nie przyspiesza");
      await g.page.clock.fastForward(FILM);
      const heard = g.events.speaks.length;
      await g.tap("#hintBtn");
      await g.page.clock.fastForward(FILM);
      let now = await g.look();
      assert(now.cloud && g.said(heard).join()===g.lines.pl.lack && now.tape.join()===wrong.join() && now.fell==="001","Pierwsza podpowiedź: "+JSON.stringify(now)+g.said(heard));
      const drawn = () => g.page.evaluate(() => { const c = document.querySelector("#bubble canvas"); return c.getContext("2d").getImageData(0,0,c.width,c.height).data.some((v,i) => i%4===3 && v); });
      assert(await drawn(),"Chmurka jest pusta");
      await g.tap("#hintBtn");
      now = await g.look();
      assert(now.tip===board.good[0][0] && now.tape.join()===wrong.join() && !g.events.levels.at(-1).success,"Druga podpowiedź wskazuje "+now.tip+" zamiast "+board.good[0][0]);
      assert(JSON.parse(g.stateBox.raw).hintsUsedByLevel[1]===2,"Zużyte podpowiedzi nie są od razu zapisane");
      for (let i=0;i<3;i++) await g.tap("#hintBtn");
      assert(g.actions("hint_blocked").length===3 && g.said(heard).length===3,"Koniec podpowiedzi powinien paść raz: "+g.said(heard));
      await g.close();
      g = await open(ctx,g.stateBox);
      assert(await g.page.textContent("#hintBtn")==="💡0","Podpowiedzi odnowiły się po uruchomieniu gry");
      await g.tap("#resetBtn");
      await g.lay(board.good[0]);
      await g.play();
      assert(g.events.levels.at(-1).success && g.events.levels.at(-1).hints===2,"Wygrana zgubiła podpowiedzi");
      await g.go(2);
      await g.page.clock.runFor(WAKE-1000);
      assert(await g.page.locator("#hintBtn.asleep").count()===1,"Żarówka budzi się za wcześnie");
      await g.page.clock.runFor(1500);
      await g.tap("#hintBtn");
      assert((await g.look()).tip===BOARDS[1].good[0][0],"Bez próby podpowiedź powinna wskazać pierwszy obrazek");

      // Na każdej planszy samo słuchanie drugiej podpowiedzi prowadzi do dobrego filmu.
      const lost = await g.page.evaluate(() => BOARDS.filter(b => {
        start(b.id);
        for (let n=0;n<=b.slots;n++) {
          if (develop(round.tape.map((i,k) => i ?? b.cards.findIndex((_,c) => !round.tape.includes(c) && c>=0))).every(shot => shot.ok) && !round.tape.includes(null)) return false;
          state.hintsUsedByLevel[b.id] = 1;
          awake = true;
          $("hintBtn").onclick();
          const card = frames.findIndex(el => el.classList.contains("tip"));
          move(card,b.good.map(way => way.indexOf(card)).find((slot,w) => slot>=0 && b.good[w].slice(0,slot).join()===round.tape.slice(0,slot).join()));
        }
        return true;
      }).map(b => b.id));
      assert(!lost.length,"Podpowiedź nie doprowadza do dobrego filmu na planszach "+lost);
      // Każdy brak, jaki może się zdarzyć, ma swój obrazek w chmurce.
      const blank = await g.page.evaluate(() => Object.entries(STORIES).flatMap(([story,{acts,things}]) =>
        [...new Set(Object.values(acts).flatMap(act => Object.keys(act.needs || {})))].filter(key => !things?.[key]).map(key => story+":"+key)));
      assert(!blank.length,"Chmurka nie umie pokazać: "+blank);
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Wybór planszy, język, pomoc, powtórka filmu, stary zapis i wszystkie rozmiary ekranu.
  async function detours() {
    const ctx = await phone(840,385);
    try {
      const old = {level:20,done:[1,2,3,4,5,6,7,8,9,10,11,12,14,15],hintsUsedByLevel:{13:1,20:2},round:{id:99,tape:[7],tries:"x"}};
      let g = await open(ctx,{raw:JSON.stringify(old)});
      const {page,events} = g;
      assert(await g.level()===77 && await page.textContent("#hintBtn")==="💡2" && await page.evaluate(() => state.done.length)===14,"Dawny zapis zgubił zaliczenia albo omija dołożone plansze");
      await g.tap("#lvlLabel");
      assert(await page.locator("#levels .won").count()===2,"Wybór nie pokazuje zaliczonych plansz");
      const starts = g.actions("level_start").length;
      await g.tap("#levels .here");
      assert(await page.isHidden("#picker") && g.actions("level_start").length===starts,"Wybór bieżącej planszy zaczyna ją od nowa");
      await g.tap("#lvlLabel");
      await g.tap("#levels button:nth-child(4)");
      assert(await g.level()===13 && await page.textContent("#hintBtn")==="💡1","Plansza 13 zapomniała zużytą podpowiedź");
      await g.tap("#lvlLabel");
      for (let n=0;n<2;n++) await g.tap("#more");
      const heard = events.speaks.length;
      await g.tap("#levels button:last-child");
      const two = byId(await g.level());
      assert(two.chapter===3 && g.said(heard).join()===g.lines.pl.two,"Wybór otworzył "+two.id+" i powiedział "+g.said(heard));
      await g.tap("#btnLang");
      assert(events.speaks.at(-1).lang==="en-US" && events.speaks.at(-1).text===g.lines.en.two,"Zmiana języka nie objęła celu");
      await g.tap("#helpBtn");
      const helped = events.speaks.length, keys = await page.locator("#legend button").count();
      for (let n=1;n<=keys;n++) await g.tap("#legend button:nth-child("+n+")");
      assert(keys===10 && new Set(g.said(helped)).size===keys && events.speaks.slice(helped).every(s => s.lang==="en-US"),"Legenda nie objaśnia każdego przycisku: "+g.said(helped));
      await g.tap("#vPlayBtn");

      // Dotknięcie kończy opowieść, klaps puszcza ją od nowa, a wynik zostaje jeden.
      await g.lay(two.good[0]);
      await g.tap("#playBtn");
      const before = events.speaks.length;
      while (events.speaks.length===before) await page.clock.fastForward(900);
      assert(events.levels.length===1 && await page.isHidden("#win"),"Wygrana nie zapisała się przed opowieścią");
      await g.tap("#cinema");
      assert((await g.look()).won && events.stopSpeaks,"Dotknięcie ekranu nie kończy opowieści");
      await g.tap("#replayBtn");
      const again = events.speaks.length;
      // Telefon zasnął na minutę w połowie opowieści: po powrocie film idzie dalej z tego samego miejsca.
      await page.evaluate(() => { last -= 60_000; document.dispatchEvent(new Event("visibilitychange")); });
      await page.clock.runFor(100);
      assert((await g.look()).plays===0 && events.speaks.length===again,"Po uśpieniu telefonu film przeskoczył na koniec");
      await page.clock.fastForward(FILM);
      assert(events.speaks.length===again+5 && events.levels.length===1 && (await g.look()).won,"Powtórka filmu: "+g.said(again)+JSON.stringify(events.levels));
      // Automat czeka na decyzję, a potem prowadzi dalej, nie do powtórki.
      await page.clock.runFor(4500);
      assert(await page.evaluate(() => KidsAutoAdvance.isActive()),"Po czterech sekundach gra nie prowadzi dalej");
      await page.clock.fastForward(FILM);
      assert(await g.level()===two.id+1 && g.actions("again").length===1,"Samo przejście trafiło na "+await g.level()+" po powtórkach: "+g.actions("again").length);

      const known = new Set([...Object.values(g.lines.pl),...Object.values(g.lines.en),...await page.evaluate(() => Object.values(KidsStudioPools).flat())]);
      const strange = [...events.speaks,...events.speakSeqs.flat()].filter(s => !known.has(s.text));
      assert(!strange.length,"Lektor nie ma nagrań: "+JSON.stringify(strange));

      // Każda plansza mieści się na każdym ekranie, a obrazki są dość duże dla palca i oka.
      for (const [width,height] of [[411,840],[360,740],[840,385],[740,360],[1280,800]]) {
        await page.setViewportSize({width,height});
        await page.waitForFunction(([w,h]) => innerWidth===w && innerHeight===h,[width,height]);
        const crowded = await page.evaluate(() => BOARDS.flatMap(b => {
          start(b.id);
          const box = el => el.getBoundingClientRect(), bad = [];
          const parts = [...document.querySelectorAll(".hud button,#cinema,.strip,.home")].map(box);
          const inside = r => r.left>=0 && r.top>=0 && r.right<=innerWidth+.5 && r.bottom<=innerHeight+.5;
          const apart = (p,q) => p.right<=q.left+.5 || q.right<=p.left+.5 || p.bottom<=q.top+.5 || q.bottom<=p.top+.5;
          if (!parts.every(inside)) bad.push("poza ekranem");
          if (parts.some((p,i) => parts.slice(i+1).some(q => !apart(p,q)))) bad.push("nakładka");
          const small = Math.min(...[...document.querySelectorAll(".home,.slot:not(.lead)")].map(el => box(el).width));
          if (small<72) bad.push("obrazek "+Math.round(small));
          if (document.documentElement.scrollHeight>innerHeight) bad.push("przewijanie");
          return bad.length ? [b.id+": "+bad] : [];
        }));
        assert(!crowded.length,width+"×"+height+": "+crowded.slice(0,6));
      }
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  const routes = [[0,12],[12,25],[25,37],[37,46],[46,55],[55,67],[67,79]].map(part => route(...part));
  const parts = await Promise.allSettled([fingers(),bulb(),detours(),blunders(),welcome(),...routes]);
  const broken = parts.filter(part => part.status==="rejected").map(part => part.reason.message);
  assert(!broken.length,broken.join(" | "));
  const [,,,checked,,...skipped] = parts.map(part => part.value);
  return BOARDS.length+" plansz dotykiem, "+checked+" ułożeń zgodnych ze światem, "+skipped.reduce((a,b) => a+b,0)+" pominiętych wróciło";
}
