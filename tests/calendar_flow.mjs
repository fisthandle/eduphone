// „Kalendarz” w grze „Zegar i plan dnia”: koło dnia, tygodnia i roku prawdziwym dotykiem.
// Test słyszy karty od lektora, okno, zdjęcia i tarcze czyta z pikseli, a plansze rozwiązuje własnym programem.
// O dobrą odpowiedź nigdy nie pyta gry.
import fs from "node:fs";
import vm from "node:vm";
import {levelList} from "./clock_flow.mjs";
import {gentleCurve} from "./curve.mjs";

const read = (file,what) => vm.runInNewContext(fs.readFileSync(new URL("../kids-library/games/zegar-i-dzien/"+file,import.meta.url),"utf8")+";"+what);
const FIRST = 30;
const WEEK = ["poniedziałek","wtorek","środa","czwartek","piątek","sobota","niedziela"];
const YEAR = ["styczeń","luty","marzec","kwiecień","maj","czerwiec","lipiec","sierpień","wrzesień","październik","listopad","grudzień"];
// Kiedy co się dzieje: godziny od–do, także przez północ, i miesiące od 1. To wiedza testu, a nie kopia z gry.
const HOURS = {rooster:[4,7],wake:[5,9],toast:[6,10],school:[7,13],soup:[12,16],swings:[8,18],kite:[8,18],bath:[18,22],sleep:[20,6],owl:[19,5]};
const MONTHS = {snowman:[12,1,2],stork:[3,4,5,6,7,8],egg:[3,4],tulip:[4,5],strawberry:[5,6,7],balloons:[6],sailboat:[5,6,7,8,9],mushroom:[6,7,8,9,10,11],
  apple:[8,9,10],firstday:[9],leaf:[9,10,11],xmas:[12],treeWinter:[12,1,2],treeSpring:[3,4,5],treeSummer:[6,7,8],treeAutumn:[9,10,11]};
// Zapis z gry sprzed kalendarza: pięć zaliczonych zegarów i podpowiedzi zużyte także na planszy bez wygranej.
const OLD = {lang:"pl",level:21,done:[1,2,18,19,20],courseSig:"28:14c2mxu",hints:{2:1,19:2,21:1},hintsAtWin:{2:1,19:2}};

const range = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
const mod = (x,n) => ((x%n)+n)%n;
const short = degrees => mod(degrees+180,360)-180;
const spots = board => board.at || range(0,board.wheel==="week" ? 6 : 11);
const angle = (board,i) => spots(board)[i]*360/{day:24,week:7,year:12}[board.wheel];
const nearest = (board,degrees) => spots(board).map((_,i) => i).reduce((a,b) =>
  Math.abs(short(angle(board,b)-degrees))<Math.abs(short(angle(board,a)-degrees)) ? b : a);

// Miejsca, w których obrazek może stać ze względu na samą porę dnia albo roku.
function natural(board,card) {
  const [name,exact] = card.split("@");
  const fits = t => {
    if (exact!==undefined) return t===+exact;
    if (board.wheel==="year") return !(name in MONTHS) || MONTHS[name].includes(t+1);
    const [from,to] = board.wheel==="day" ? HOURS[name] : [0,6];
    return from<to ? t>=from && t<=to : t>=from || t<=to;
  };
  return spots(board).flatMap((t,i) => fits(t) ? [i] : []);
}
// Czy karta zgadza się z ułożeniem. Po niedzieli jest poniedziałek, a po grudniu styczeń.
function agrees([kind,a,b,k],where,n) {
  const later = steps => (where[a]+steps)%n===where[b];
  if (kind==="step") return later(k);
  if (kind==="near") return later(1) || later(n-1);
  return kind==="on" ? where[a]===b : b.includes(where[a])===(kind==="in");
}
// Wszystkie dobre ułożenia. O dzisiejszy dzień chodzi tylko wtedy, gdy mówi o nim któraś karta.
const aboutToday = ({clues = []}) => clues.flat().includes("now");
function solutions(board,anyDay = aboutToday(board)) {
  const {cards,pin = {},clues = []} = board, n = spots(board).length, found = [];
  const today = anyDay ? range(0,n-1) : [board.now];
  (function put(where,[card,...rest]) {
    if (!card) return found.push(...today.map(now => ({...where,now})).filter(all => clues.every(clue => agrees(clue,all,n))));
    for (const i of natural(board,card)) if (!Object.values(where).includes(i)) put({...where,[card]:i},rest);
  })(pin,cards);
  return found;
}

// Co trzeba umieć na planszy. Karta liczy się tylko wtedy, gdy bez niej dobrych ułożeń robi się więcej. Koła tygodnia nie ma
// na liście, bo jest nim pierwsza karta o „dziś”, a przypięty obrazek i obrót koła to jedno: bez przypiętego nie ma po co obracać.
const LOOKS = {plain:"pora tylko z okna",shade:"sam cień",months:"nazwy miesięcy",clock:"zegar na kole"};
const rules = ([kind,a,b,k]) => kind!=="step" ? [{near:"dzień obok dnia",on:"kolor dnia",in:"weekend",off:"nie w weekend"}[kind]] :
  [a==="now" || b==="now" ? "dziś" : "obrazek po obrazku", k && `skok o ${k}`].filter(Boolean);
const turned = board => aboutToday(board) && !solutions(board).some(all => all.now===board.now);
function things(board) {
  const {wheel,look,at = [],cards,clues = []} = board, today = aboutToday(board), all = solutions(board).length;
  const needed = rule => solutions({...board,clues:clues.filter(clue => !rules(clue).includes(rule))},today).length>all;
  return [wheel==="day" && "koło dnia", wheel==="year" && "koło roku", LOOKS[look], cards[0].startsWith("photo") && "zdjęcia",
    at.some(t => t%1) && "połówki", turned(board) && "obrót koła", ...new Set(clues.flatMap(rules).filter(needed))].filter(Boolean);
}

// Plansze i niebo bez przeglądarki: rozwiązania, granie na oślep, długość dnia i strona cienia.
function boardsAreSound(boards,assert) {
  assert(boards.length===132 && new Set(boards.map(b => JSON.stringify(b))).size===132,"Trasa kalendarza powinna mieć 132 różne plansze");
  let seed = 7;
  const random = n => {
    seed = seed+0x6d2b79f5|0;
    let t = Math.imul(seed^seed>>>15,seed|1);
    t ^= t+Math.imul(t^t>>>7,t|61);
    return ((t^t>>>14)>>>0)%n;
  };
  boards.forEach((board,i) => {
    const {cards,pin = {},clues = [],show = clues.map((_,k) => k)} = board, id = FIRST+i, good = solutions(board), n = spots(board).length;
    const plan = id>=64 && id<=95 || id>=116 && id<=147 || id===161, usesNow = aboutToday(board);
    assert(plan ? good.length===1 : good.length,`Plansza ${id} ma ${good.length} rozwiązań`);
    if (i<4 || board.practice) return;
    const wins = (order,start,way,now) => {
      const free = range(0,n-1).map(k => mod(start+way*k,n)).filter(k => !Object.values(pin).includes(k));
      return good.some(all => order.every((card,k) => all[card]===free[k]) && all.now===now);
    };
    // Po kolei: od początku koła, od wskaźnika i wstecz, w kolejności z półki i z tablicy.
    const seen = [...new Set(show.flatMap(k => clues[k].slice(1,3)))].filter(x => cards.includes(x));
    for (const order of [cards,seen]) if (order.length===cards.length) for (const [start,way] of [[0,1],[board.now,1],[board.now,-1]])
      assert(!wins(order,start,way,board.now),`Plansza ${id} ulega układaniu po kolei`);
    let lucky = 0;
    for (let game=0;game<400;game++) {
      const free = range(0,n-1).filter(k => !Object.values(pin).includes(k)), at = cards.map(() => free.splice(random(free.length),1)[0]);
      const now = usesNow ? random(n) : board.now;
      if (good.some(all => cards.every((card,k) => all[card]===at[k]) && all.now===now)) lucky++;
    }
    assert(lucky<=28,`Losowe układanie wygrywa planszę ${id} ${lucky} razy na 400`);
  });

  // Długość dnia 21. dnia każdego miesiąca w Warszawie, w minutach, z tablic US Naval Observatory. Gra liczy dla 52° N.
  const sky = read("calendar-window.js","CalendarWindow"), dates = [21,52,80,111,141,172,202,233,264,294,325,355];
  [511,620,734,858,960,1007,962,859,737,618,509,462].forEach((minutes,m) => {
    const ours = sky.dayLength(dates[m])*60;
    assert(Math.abs(ours-minutes)<=5,`Dzień ${YEAR[m]} trwa w grze ${Math.round(ours)} minut zamiast ${minutes}`);
    for (const hour of [9,11,13,15]) {
      const sun = sky.sun(dates[m],hour);
      assert(sky.shadow(sun).right*sun.side<0,`Cień pada w stronę Słońca: ${YEAR[m]}, ${hour}:00`);
    }
  });
}

// Każda wypowiedź jako lista słów, w jednej kolejce, oraz licznik dźwięków i kliknięć.
function spy() {
  window.said = [];
  window.sounds = window.clicks = 0;
  addEventListener("click",() => { window.clicks++; },true);
  for (const name of ["speak","speakCheer","speakLang","speakLangCheer","speakAdd"]) {
    const old = KidsBridge[name];
    KidsBridge[name] = (...args) => { said.push([args[0]]); old(...args); };
  }
  const seq = KidsBridge.speakSeq;
  KidsBridge.speakSeq = json => { said.push(JSON.parse(json).map(item => item.text)); seq(json); };
  const tone = AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator = function() { window.sounds++; return tone.call(this); };
}
// To, co widać: koło, obrazki i karty. Przejścia CSS idą prawdziwym czasem, więc najpierw się kończą.
function view() {
  for (const animation of document.getAnimations()) try { animation.finish(); } catch { /* pulsowanie bez końca */ }
  const box = el => { const r = el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}; };
  const mark = el => ({...box(el),good:el.matches(".met"),bad:el.matches(".unmet"),look:getComputedStyle(el).opacity+getComputedStyle(el).filter});
  const disc = document.querySelector("#turntable"), {a,b} = new DOMMatrix(getComputedStyle(disc).transform);
  return {wheel:{...box(document.querySelector("#wheel")),size:disc.offsetWidth,spin:Math.atan2(b,a)*180/Math.PI},
    cards:[...document.querySelectorAll("#tokens .token")].map(el => ({...mark(el),id:el.dataset.card,name:el.getAttribute("aria-label"),placed:el.matches(".placed"),pinned:el.matches(".pinned")})),
    clues:[...document.querySelectorAll("#clues .clue")].map(mark),
    bulb:document.querySelector("#hintBtn").textContent};
}
// Średnia jasność czterech części okna: niebo po lewej i po prawej, trawa na lewo od karmnika i na prawo od drzewa.
function brightness(canvas) {
  const k = canvas.height/200, w = canvas.width/k, c = canvas.getContext("2d");
  const mean = (x,y,wide,high) => {
    const {data} = c.getImageData(x*k,y*k,wide*k,high*k);
    let sum = 0;
    for (let i=0;i<data.length;i+=4) sum += data[i]+data[i+1]+data[i+2];
    return sum/data.length/3*4;
  };
  return {sky:[mean(0,4,w/2,100),mean(w/2,4,w/2,100)],grass:[mean(w/2-100,146,90,40),mean(w*.8,146,w*.19,40)]};
}
// Jak bardzo każde zdjęcie różni się od karmnika i cienia, które widać teraz w oknie.
function likeness(photos) {
  const glass = document.querySelector("#window canvas"), k = glass.height/200, w = glass.width/k, now = document.createElement("canvas");
  now.width = now.height = 60;
  const c = now.getContext("2d",{willReadFrequently:true}), pixels = (source,...crop) => { c.drawImage(source,...crop,0,0,60,60); return c.getImageData(0,0,60,60).data; };
  const seen = pixels(glass,(w/2-70)*k,60*k,140*k,140*k);
  return photos.map(photo => pixels(photo.firstElementChild,0,0,150,150).reduce((sum,v,i) => sum+Math.abs(v-seen[i]),0));
}
// Czas z tarczy: czerwoną wskazówkę widać bliżej środka, niebieską przy cyfrach.
function readDial(canvas) {
  const w = canvas.width, {data} = canvas.getContext("2d").getImageData(0,0,w,w);
  const find = (from,to,match) => {
    let x = 0, y = 0;
    for (let d=0;d<360;d++) for (let r=from;r<to;r+=4) {
      const a = d*Math.PI/180, i = 4*(Math.round(w/2-r*w/600*Math.cos(a))*w+Math.round(w/2+r*w/600*Math.sin(a)));
      if (match(data[i],data[i+1],data[i+2])) { x += Math.sin(a); y += Math.cos(a); }
    }
    return (Math.atan2(x,y)*180/Math.PI+360)%360;
  };
  const hour = find(70,110,(r,g,b) => r>150 && r-g>80 && r-b>70), minutes = Math.round(find(165,215,(r,g,b) => b>120 && b-r>70)/30)%12*5;
  return (Math.round((hour-minutes/2)/30)+12)%12+minutes/60;
}

// Słowa z karty jako relacja: co, ile kroków później, co.
function understand(words,cards) {
  const STEPS = [["a następnego dnia","a miesiąc później"],["a dwa dni później","a dwa miesiące później"],["a trzy dni później","a trzy miesiące później"]];
  const NOW = {Dziś:0,Jutro:1,Pojutrze:2,Wczoraj:-1,Przedwczoraj:-2};
  const id = name => cards.find(card => card.name===name)?.id, [a,b,c] = words, k = STEPS.findIndex(names => names.includes(b))+1;
  if (k) return ["step",id(a),id(c),k];
  if (c==="dzień obok dnia") return ["near",id(a),id(b)];
  if (a==="W weekend" || a==="Nie w weekend") return [a==="W weekend" ? "in" : "off",id(b),[5,6]];
  if (WEEK.includes(a)) return ["on",id(b),WEEK.indexOf(a)];
  if (!(a in NOW)) throw Error("Karta mówi coś niezrozumiałego: "+words);
  if (WEEK.includes(b)) return ["on","now",WEEK.indexOf(b)];
  return NOW[a]<0 ? ["step",id(b),"now",-NOW[a]] : ["step","now",id(b),NOW[a]];
}

export async function calendarFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const contexts = [];
  // Zakładki listy plansz, a z nich obie trasy: koło i zegar (17 to swobodna zabawa).
  let boards, tabs, WHEEL, CLOCKS;
  const boardOf = id => boards[id-FIRST], upTo = id => WHEEL.slice(0,WHEEL.indexOf(id));

  async function game({width = 411,height = 840,state,stateBox = {raw:state ? JSON.stringify(state) : ""}} = {}) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
    contexts.push(ctx);
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(spy);
    // Czas gry stoi i rusza tylko tam, gdzie test go popchnie, więc zajęty komputer niczego nie spóźni.
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    await page.goto("https://kids.local/zegar-i-dzien/index.html",{waitUntil:"load"});
    const card = await page.textContent("#kidsStartGoal");
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const send = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const g = {page,events,stateBox,card,send,
      wait:ms => page.clock.runFor(ms),
      look:() => page.evaluate(view),
      said:() => page.evaluate(() => said),
      last:async () => (await g.said()).at(-1) || [],
      sounds:() => page.evaluate(() => sounds),
      starts:() => events.actions.filter(a => a.action==="level_start").map(a => JSON.parse(a.detail).level),
      at:() => g.starts().at(-1),
      opened:() => JSON.parse(events.actions.findLast(a => a.action==="level_start").detail),
      // Stuknięcie, w trakcie którego gra rysuje dalej, albo palec idący przez kolejne punkty.
      finger:(first,...path) => Promise.all(path.length ? [send("touchStart",first),...path.map(point => send("touchMove",point)),send("touchEnd")] :
        [page.touchscreen.tap(...first),g.wait(60)]),
      // Przycisk klika się chwilę po puszczeniu palca, więc test na to czeka.
      async press(point,times = 1) {
        const before = await page.evaluate(() => clicks);
        for (let i=0;i<times;i++) await g.finger(point);
        await page.waitForFunction(count => clicks>=count,before+times);
      },
      async tap(selector,times) {
        const {x,y,width,height} = await page.locator(selector).boundingBox();
        await g.press([x+width/2,y+height/2],times);
      },
      // Punkt na kole, w ułamku jego promienia i pod kątem liczonym od góry ekranu.
      rim({wheel:{x,y,size}},degrees,radius) {
        const a = degrees*Math.PI/180, r = radius*size/2;
        return [x+r*Math.sin(a),y-r*Math.cos(a)];
      },
      slot(seen,i,board = boardOf(g.at())) {
        return g.rim(seen,angle(board,i)+seen.wheel.spin,{day:197,week:158,year:178}[board.wheel]/300);
      },
      now:seen => nearest(boardOf(g.at()),-seen.wheel.spin),
      async tapSlot(i) {
        await g.finger(g.slot(await g.look(),i));
        await g.wait(700);
      },
      // Obrót palcem za obręcz, krótszą drogą.
      async turnTo(i) {
        const seen = await g.look(), way = short(-angle(boardOf(g.at()),i)-seen.wheel.spin);
        await g.finger(...[0,.25,.5,.75,1].map(k => g.rim(seen,90+way*k,.93)));
        await g.wait(700);
        assert(g.now(await g.look())===i,`Plansza ${g.at()}: koło nie zatrzymało się na miejscu ${i}`);
      },
      async put(card,i) {
        const seen = await g.look(), {x,y} = seen.cards.find(c => c.id===card), [x2,y2] = g.slot(seen,i);
        await g.finger([x,y],[(x+x2)/2,(y+y2)/2],[x2,y2]);
        await g.wait(40);
      },
      // Ocena tej próby. Gdy coś leży jeszcze na półce, gra nie ocenia i wynikiem jest nic.
      async check() {
        const before = events.levels.length;
        await g.tap("#action");
        await g.wait(40);
        return events.levels[before];
      },
      async pick(id) {
        await g.tap("#lvlLabel");
        const tab = await page.evaluate(() => document.querySelector("#chapters [aria-pressed=true]").dataset.tab), at = tabs.findIndex(tab => tab.flat().some(b => b.id===id));
        if (+tab!==at) await page.tap(`#chapters [data-tab="${at}"]`);
        await page.tap(`#choices [data-level="${id}"]`);
        assert(g.at()===id,"Lista nie otwiera planszy "+id);
      },
      // Zwykła wygrana: obrazki na swoje miejsca według programu testu, a na zegarze od razu dobra godzina.
      async win() {
        const id = g.at();
        if (id<FIRST) await page.evaluate(() => {
          const right = offset;
          offset = () => 0;
          for (let n=0;n<6 && !won;n++) check();
          offset = right;
        });
        else {
          const {now,...where} = solutions(boardOf(id))[0], {pin = {},clues = []} = boardOf(id);
          if (clues.flat().includes("now")) await g.turnTo(now);
          for (const [card,i] of Object.entries(where)) if (!(card in pin)) await g.put(card,i);
          await g.check();
        }
        const result = events.levels.at(-1);
        assert(result?.level===id && result.success,`Plansza ${id} nie przyjęła dobrego ułożenia: ${JSON.stringify(result)}`);
        return result;
      },
      async next(id,why) {
        await g.wait(800); // tyle koło broni nagrody przed drugim dotknięciem
        await goNext(page,"#action");
        assert(g.at()===id,`${why}: powinna być plansza ${id}, jest ${g.at()}`);
        const {step} = g.opened(), route = id<FIRST ? CLOCKS : WHEEL;
        assert(step===route.indexOf(id)+1,`Plansza ${id} ma w raporcie numer ${step}, a na liście ${route.indexOf(id)+1}`);
      },
      done() {
        // Karta dźwiękowa zajętego komputera gubi czasem strumień. To nie jest błąd gry.
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets].filter(text => !text.includes("error from the audio device"));
        assert(!errors.length,errors.join(" "));
      }};
    return g;
  }

  // Trasa z listy plansz i krzywa: jedna nowa rzecz naraz. Ruchy to obrazki do położenia i obrót koła.
  async function curve() {
    const g = await game();
    tabs = await levelList(g.page);
    WHEEL = tabs.slice(0,-1).flat(2).map(b => b.id);
    CLOCKS = tabs.at(-1).flat().map(b => b.id).filter(id => id!==17);
    boards = read("calendar-levels.js","CALENDAR_LEVELS");
    gentleCurve(assert,"Koło",tabs.slice(0,-1).flat().map(part => part.map(b => boardOf(b.id))),
      {uses:things,effort:board => board.practice ? undefined : board.cards.length+turned(board),fewer:{"dziś":1,"kolor dnia":2}});
    boardsAreSound(boards,assert);
    g.done();
  }

  // Tydzień zaczyna się od jednego obrazka, a obracanie koła od jednego przypiętego.
  async function firstWeek() {
    const g = await game({state:{done:[...CLOCKS,...upTo(160)]}}), {practice,scored} = g.opened(), today = g.now(await g.look());
    assert(g.at()===160 && practice && !scored,"Pierwsza karta tygodnia: "+JSON.stringify(g.opened()));
    await g.put("scooter",(today+1)%7);
    assert(!(await g.check()).success,"Jutro przeszło jako dziś");
    await g.put("scooter",today);
    assert((await g.check()).success,"Dzisiejszy obrazek pod wskaźnikiem nie przechodzi");
    for (const id of [46,47,48,161]) {
      await g.next(id,"Po pierwszej karcie tygodnia");
      if (id!==161) await g.win();
    }
    const spins = [], [{now,bike}] = solutions(boardOf(161));
    for (const ms of [0,3200,1500]) {
      await g.wait(ms);
      spins.push((await g.look()).wheel.spin);
    }
    assert(Math.abs(spins[1]-spins[0])>3 && Math.abs(spins[2]-spins[0])<.1,"Nic nie zaprasza do obrócenia tygodnia: "+spins);
    // „Jutro” policzone od miejsca, w którym koło stoi na początku.
    await g.put("bike",(g.now(await g.look())+1)%7);
    assert(!(await g.check()).success,"Plansza 161 przechodzi bez obracania koła");
    await g.turnTo(now);
    await g.put("bike",bike);
    assert((await g.check()).success,"Obrócone koło z dobrym jutrem nie przechodzi");
    await g.next(49,"Po pierwszym obrocie tygodnia");
    g.done();
  }

  // Pierwsza plansza: koło obraca niebo i cień, a pomyłka zaznacza tylko zły obrazek.
  async function firstDay() {
    const g = await game(), {page,events} = g, GOAL = "Ułóż cały dzień na kole.";
    assert(g.card===GOAL,"Nowa gra powinna zacząć się od koła dnia, a zaczyna się od: "+g.card);
    assert((await g.said()).flat().join()===GOAL,"Na starcie słychać co innego niż na karcie: "+await g.said());

    // Zaproszenie: póki nikt niczego nie ruszy, koło samo się kołysze i wraca na miejsce.
    const spins = [];
    for (const ms of [0,3200,1500]) {
      await g.wait(ms);
      spins.push((await g.look()).wheel.spin);
    }
    assert(Math.abs(spins[1]-spins[0])>3 && Math.abs(spins[2]-spins[0])<.1,"Na pierwszej planszy nic nie zaprasza do kręcenia: "+spins);

    const {at} = boardOf(30), scenes = {}, names = [];
    for (let i=0;i<at.length;i++) {
      await g.tapSlot(i);
      assert(g.now(await g.look())===i,"Dotknięte miejsce nie staje pod wskaźnikiem");
      names.push(...await g.last());
      scenes[at[i]] = await page.locator("#window canvas").evaluate(brightness);
    }
    assert(names.join()==="Noc,Noc,Rano,Rano,Południe,Po południu,Wieczór,Wieczór","Pory dnia na kole: "+names);
    const [{sky:dark},{sky:am,grass:west},{sky:light},{sky:pm,grass:east}] = [0,9,12,15].map(h => scenes[h]);
    assert(dark[0]+dark[1]<.4*(light[0]+light[1]),"O północy za oknem jest jasno: "+JSON.stringify([dark,light]));
    assert(am[0]>pm[0] && am[1]<pm[1],"Rano Słońce nie stoi po lewej, a po południu po prawej: "+JSON.stringify([am,pm]));
    assert(west[1]<east[1] && west[0]>east[0],"Cień nie pada w stronę przeciwną do Słońca: "+JSON.stringify([west,east]));

    // „Sprawdź” przy obrazkach na półce to jeszcze nie próba.
    const sounds = await g.sounds();
    await g.check();
    assert(!events.levels.length && await g.sounds()>sounds,"„Sprawdź” z obrazkami na półce milczy albo ocenia");
    await g.put("soup",at.indexOf(3));
    // Obrazek można też stuknąć, a potem stuknąć jego miejsce.
    const {x,y} = (await g.look()).cards.find(c => c.id==="wake");
    await g.finger([x,y]);
    assert((await g.last()).join()==="Pobudka","Stuknięty obrazek mówi: "+await g.last());
    await g.tapSlot(at.indexOf(6));
    await g.put("sleep",at.indexOf(0));
    assert((await g.look()).cards.every(c => c.placed && !c.good && !c.bad),"Gra ocenia obrazki przed próbą");
    const miss = await g.check(), marks = (await g.look()).cards;
    assert(miss?.level===30 && !miss.success && miss.mistakes===1,"Obiad o trzeciej w nocy przeszedł: "+JSON.stringify(miss));
    assert(marks.every(c => c.id==="soup" ? c.bad && !c.good : c.good && !c.bad),"Po próbie źle zaznaczone obrazki: "+JSON.stringify(marks));
    await g.put("soup",at.indexOf(12));
    assert((await g.look()).cards.every(c => c.id==="soup" ? !c.bad && !c.good : c.good),"Przestawienie obrazka powinno zdjąć tylko jego oznaczenie");
    // Dwa szybkie dotknięcia zielonego przycisku nie mogą przeskoczyć nagrody.
    await g.tap("#action",2);
    await g.wait(40);
    const won = events.levels.at(-1);
    assert(won.success && won.mistakes===1 && !won.hints && events.levels.length===2 && g.at()===30,"Wygrana po poprawce: "+JSON.stringify(events.levels));
    assert((await g.last())[0]==="Brawo! Poziom zaliczony!","Pierwsza wygrana bez pochwały");

    // Stały cel pada sam na dwóch planszach, a reset go nie powtarza.
    await g.next(31,"Po pierwszej planszy");
    await g.win();
    await g.next(32,"Po drugiej planszy");
    await g.tap("#resetBtn");
    assert(g.starts().join()==="30,31,32,32","Złe starty plansz: "+g.starts());
    assert((await g.said()).flat().filter(text => text===GOAL).length===2,"Lektor powtarza stały cel: "+JSON.stringify(await g.said()));
    g.done();
  }

  // Zdjęcia, plany i zegary bez podglądania danych: z okna, ze słuchu i z tarczy.
  async function byEyeAndEar() {
    const g = await game({state:{done:WHEEL}}), {page,events} = g;

    // Zdjęcie: kręcę kołem, aż za oknem jest to samo.
    await g.pick(40);
    const photos = page.locator("#tokens .token"), differences = [];
    for (let i=0;i<boardOf(40).at.length;i++) {
      await g.tapSlot(i);
      differences.push(await photos.evaluateAll(likeness));
    }
    const {cards} = await g.look();
    for (const [k,{id}] of cards.entries()) await g.put(id,differences.map(row => row[k]).reduce((best,v,i,all) => v<all[best] ? i : best,0));
    assert((await g.check()).success,"Zdjęcia dopasowane do okna nie przechodzą");

    // Plan: test zna tylko to, co mówią karty. Próbuje raz źle, a potem dobrze.
    async function plan(id,slip) {
      await g.pick(id);
      const seen = await g.look(), board = boardOf(id), n = spots(board).length, heard = [];
      for (const {x,y} of seen.clues) {
        await g.press([x,y]);
        heard.push(understand(await g.last(),seen.cards));
      }
      const pin = Object.fromEntries(seen.cards.filter(c => c.pinned).map(c =>
        [c.id,nearest(board,Math.atan2(c.x-seen.wheel.x,seen.wheel.y-c.y)*180/Math.PI-seen.wheel.spin)]));
      const loose = seen.cards.filter(c => !c.pinned).map(c => c.id);
      const found = solutions({wheel:board.wheel,cards:loose,pin,clues:heard,now:g.now(seen)});
      assert(found.length===1,`Plansza ${id}: z usłyszanych kart wychodzi ${found.length} planów: ${JSON.stringify(heard)}`);
      const [{now,...where}] = found;
      if (heard.flat().includes("now")) await g.turnTo(now);
      for (const card of loose) await g.put(card,where[card]);
      if (slip) {
        // Jeden obrazek na wolne miejsce, przy którym część kart się zgadza, a część nie. Karty mają zgasnąć dopiero po próbie.
        const judge = (card,i) => heard.map(clue => agrees(clue,{...where,now,[card]:i},n));
        const [card,wrong] = loose.flatMap(card => range(0,n-1).filter(i => !Object.values(where).includes(i)).map(i => [card,i])).find(slip => new Set(judge(...slip)).size===2);
        await g.put(card,wrong);
        assert((await g.look()).clues.every(clue => clue.look===seen.clues[0].look),`Plansza ${id}: karty zdradzają wynik przed próbą`);
        assert(!(await g.check()).success,`Plansza ${id} przyjęła zły plan`);
        const after = (await g.look()).clues, truth = judge(card,wrong);
        assert(after.every((clue,k) => clue.good===truth[k] && clue.bad===!truth[k]) && new Set(after.map(c => c.good+c.look)).size===2,
          `Plansza ${id}: po próbie karty nie pokazują, co się zgadza: ${JSON.stringify([truth,after])}`);
        await g.put(card,where[card]);
        assert((await g.look()).clues.every((clue,k) => heard[k].includes(card) ? !clue.good && !clue.bad : clue.good===truth[k]),
          `Plansza ${id}: przestawienie powinno zdjąć tylko oceny kart z tym obrazkiem`);
      }
      const result = await g.check();
      assert(result.level===id && result.success && result.mistakes===+!!slip,`Plansza ${id} nie przyjęła planu z kart: ${JSON.stringify([heard,where,result])}`);
      return heard;
    }
    const heard = [];
    for (const id of [62,71,79,87,95,123,147]) heard.push(...await plan(id,[71,87,123].includes(id)));
    heard.push(...await plan(115));
    for (const kind of ["step","near","on","in","off"]) assert(heard.some(clue => clue[0]===kind),"W sprawdzonych planszach brakuje kart: "+kind);

    // Miesiące: koło podpisuje i nazywa tylko te, których nie trzeba położyć. Zimą trawa jest biała.
    await g.pick(107);
    const missing = (await g.look()).cards.map(c => YEAR.indexOf(c.name)), grass = [];
    for (let i=0;i<12;i++) {
      const [count,sounds] = [(await g.said()).length,await g.sounds()];
      await g.tapSlot(i);
      const words = (await g.said()).slice(count).flat();
      assert(words.join()===(missing.includes(i) ? "" : YEAR[i]) && await g.sounds()>sounds,`Miejsce ${YEAR[i]} mówi: „${words}”`);
      grass.push((await page.locator("#window canvas").evaluate(brightness)).grass[0]);
    }
    assert(Math.min(grass[0],grass[1],grass[11])>1.2*Math.max(...grass.slice(3,9)),"Zimą nie widać śniegu: "+grass);
    for (const {id,name} of (await g.look()).cards) {
      await g.put(id,YEAR.indexOf(name));
      assert((await g.last()).join()===name,"Położony miesiąc mówi: "+await g.last());
    }
    assert((await g.check()).success,"Miesiące w dobrej kolejności nie przechodzą");

    // Zegar na środku koła idzie razem z nim. Ta sama tarcza w nocy to nie pora obiadu.
    await g.pick(151);
    const times = [], dials = [];
    for (const dial of await page.locator("#tokens .token > canvas").all()) dials.push(await dial.evaluate(readDial));
    for (let i=0;i<boardOf(151).at.length;i++) {
      await g.tapSlot(i);
      times.push(await page.locator("#hub canvas").evaluate(readDial));
    }
    assert(times.join()===boardOf(151).at.map(t => t%12).join(),"Zegar na środku koła pokazuje złe godziny: "+times);
    const places = (await g.look()).cards.map(({id},k) => {
      const same = range(0,times.length-1).filter(i => times[i]===dials[k]);
      const right = same.filter(i => natural({wheel:"day",at:boardOf(151).at},id.split("@")[0]).includes(i));
      assert(right.length===1,`Obrazek ${id} pasuje do ${right.length} miejsc`);
      return {id,right:right[0],other:same.find(i => i!==right[0])};
    });
    const night = places.find(p => p.other!==undefined && !places.some(q => q.right===p.other));
    for (const {id,right,other} of places) await g.put(id,id===night.id ? other : right);
    assert(!(await g.check()).success,"Pora o dwanaście godzin za wczesna przeszła");
    await g.put(night.id,night.right);
    assert((await g.check()).success,"Obrazki ułożone według tarczy nie przechodzą");
    assert(events.progress.at(-1).done===false,"Gra jest skończona, choć zegary czekają");
    g.done();
  }

  // Zaliczony zegar włącza obie trasy na zmianę od razu, a stary zapis niczego nie traci.
  async function oldSave() {
    const g = await game({state:OLD}), {page} = g, clocks = CLOCKS.filter(id => !OLD.done.includes(id));
    assert(g.at()===30,"Stary zapis otwiera "+g.at()+" zamiast pierwszej planszy koła");
    for (const id of [clocks[0],31,clocks[1],32,clocks[2],33]) {
      await g.win();
      await g.next(id,"Trasy na zmianę");
    }
    assert((await g.said()).flat().filter(text => text==="Ułóż cały dzień na kole.").length===2,"Przeplatanie tras powtarza cel: "+JSON.stringify(await g.said()));
    const now = JSON.parse(g.stateBox.raw);
    assert(OLD.done.every(id => now.done.includes(id)) && [2,19,21].every(id => now.hints[id]===OLD.hints[id]) && Object.keys(now).sort().join()===Object.keys(OLD).sort().join(),
      "Stary zapis zmienił kształt albo coś zgubił: "+g.stateBox.raw);
    // Lista: sześć zakładek koła i zegar, każda trasa z własnymi numerami. Tu są wszystkie plansze, także te dopisane później.
    const list = await levelList(page), numbered = rows => rows.every(({id,text},i) => text===i+1+(now.done.includes(id) ? " ✓" : ""));
    assert(list.length===7 && numbered(list.slice(0,6).flat(2)) && [...WHEEL].sort((a,b) => a-b).join()===range(FIRST,FIRST+boards.length-1).join(),"Lista koła: "+JSON.stringify(list.slice(0,6)));
    assert(numbered(list[6].flat().filter(b => b.id!==17)),"Lista zegara zgubiła numery albo zaliczenia: "+JSON.stringify(list[6]));
    await g.pick(21);
    assert(await page.textContent("#hintBtn")==="💡1","Plansza 21 odzyskała zużytą podpowiedź");
    g.done();
  }

  // Bez zaliczonego zegara druga trasa dochodzi po dwunastu planszach koła. Obrazek przełącza trasy od razu.
  async function twoRoutes() {
    const g = await game({state:{done:upTo(40)}}), {page} = g;
    await g.win();
    await g.next(41,"Po jedenastu planszach koła");
    await g.win();
    await g.next(1,"Po dwunastu planszach koła");
    const icon = () => page.getAttribute("#track use","href"), before = await icon();
    await g.tap("#track");
    assert(g.at()===42 && await icon()!==before,"Obrazek trasy prowadzi na "+g.at());
    await g.tap("#track");
    assert(g.at()===1 && await icon()===before,"Obrazek trasy nie wraca do zegara: "+g.at());
    g.done();
    // Ostatni brak kończy całą grę.
    const last = await game({state:{done:[...CLOCKS,...WHEEL.slice(0,-1)]}});
    await last.win();
    assert(last.events.progress.at(-1).done===true,"Po ostatniej planszy gra nie jest skończona");
    last.done();
  }

  // Dwie podpowiedzi na planszę: od czego zacząć i co stoi źle. Reset i wyjście z gry ich nie oddają.
  async function bulb() {
    const g = await game({state:{done:upTo(72)}}), {page,events} = g, id = g.at(), [{now,...where}] = solutions(boardOf(id));
    // Terminy powtórek (reviews) dopisuje wspólna trasa, nie kalendarz.
    const fields = () => Object.keys(JSON.parse(g.stateBox.raw)).filter(k => k!=="reviews").sort().join();
    const bare = fields(), seen = await g.look(), sentences = [];
    for (const {x,y} of seen.clues) {
      await g.press([x,y]);
      sentences.push((await g.last()).join());
    }
    await g.tap("#hintBtn");
    const [start,...clue] = await g.last();
    assert(start==="Zacznij od tej karty." && sentences.includes(clue.join()),"Pierwsza podpowiedź mówi: "+await g.last());
    const cards = boardOf(id).cards, wrong = range(0,6).find(i => !Object.values(where).includes(i));
    for (const card of cards) await g.put(card,card===cards[0] ? wrong : where[card]);
    const before = await g.look();
    await g.tap("#hintBtn");
    const after = await g.look();
    assert((await g.last()).join()==="Ten obrazek stoi w złym miejscu.","Druga podpowiedź mówi: "+await g.last());
    assert(after.bulb==="💡0" && after.cards.every((c,i) => Math.hypot(c.x-before.cards[i].x,c.y-before.cards[i].y)<1),"Podpowiedź sama przestawia obrazki");
    await g.tap("#hintBtn");
    assert((await g.last()).join().includes("skończyły") && events.actions.at(-1).action==="hint_blocked","Trzecia podpowiedź: "+await g.last());
    const {wheel} = await g.look();
    await g.finger([wheel.x,wheel.y]);
    await g.wait(1000);
    assert((await g.last()).join()==="Ułóż plan całego tygodnia." && Math.abs((await g.look()).wheel.spin-wheel.spin)<.1,"Miś na środku koła mówi: "+await g.last());
    await g.tap("#resetBtn");
    assert(g.starts().at(-1)===id && (await g.look()).bulb==="💡0" && !(await g.look()).cards.some(c => c.placed && !c.pinned),"Reset oddał podpowiedzi albo zostawił obrazki");
    const again = await game({stateBox:g.stateBox});
    assert(again.at()===id && (await again.look()).bulb==="💡0","Powrót do gry oddał podpowiedzi");
    const result = await again.win();
    assert(result.hints===2,"Wygrana nie pamięta dwóch podpowiedzi: "+JSON.stringify(result));
    assert(fields()===bare.replace("hints,","hints,hintsAtWin,"),"Kalendarz dopisał coś do zapisu: "+g.stateBox.raw);
    for (const one of [g,again]) one.done();
  }

  // Trzy ekrany: wszystko widać, każdy przycisk ma 44 px i nic na siebie nie nachodzi.
  async function screens() {
    for (const [width,height] of [[411,840],[360,740],[840,385]]) {
      const g = await game({width,height,state:{lang:"en",done:WHEEL}}), {page} = g;
      let card, target;
      for (const id of [30,42,160,161,107,123,138,159]) {
        await g.pick(id);
        card = boardOf(id).cards[0];
        target = solutions(boardOf(id))[0][card];
        if (id===123) {
          for (const {x,y} of (await g.look()).clues) await g.press([x,y]);
          assert(!/[ąćęłńóśźż]|dzień/i.test((await g.said()).flat().join()),"Po angielsku słychać polskie słowa: "+JSON.stringify(await g.said()));
        }
        // Zerwany dotyk odkłada obrazek tam, skąd został wzięty.
        const start = await g.look(), from = start.cards.find(c => c.id===card), [x,y] = g.slot(start,target);
        await g.send("touchStart",[from.x,from.y]);
        await g.send("touchMove",[x,y]);
        await g.send("touchCancel");
        await g.wait(40);
        const back = (await g.look()).cards.find(c => c.id===card);
        assert(!back.placed && Math.hypot(back.x-from.x,back.y-from.y)<1,`Plansza ${id}: zerwany dotyk przeniósł obrazek`);
        await g.put(card,target);
        // Ćwierć pola koła dalej, żeby jego kwadratowe płótno stało rogiem do góry.
        const spun = await g.look();
        await g.finger(...[0,.5,1].map(k => g.rim(spun,90+(short(-45-spun.wheel.spin)*k),.93)));
        await g.wait(700);
        // Przycisk reaguje w polu 44×44 px wokół swojego środka i nic go nie zasłania.
        const boxes = await page.evaluate(() => [...document.querySelectorAll("main button:not(.pinned)")].filter(b => b.getClientRects().length).map(b => {
          const r = b.getBoundingClientRect(), x = r.x+r.width/2, y = r.y+r.height/2;
          const reach = [[0,0],[-21,0],[21,0],[0,-21],[0,21]].every(([dx,dy]) => b.contains(document.elementFromPoint(x+dx,y+dy)));
          return {name:b.id || b.dataset.card || b.className+b.dataset.clue,left:r.left,top:r.top,right:r.right,bottom:r.bottom,reach};
        }));
        const where = `${width}×${height}, plansza ${id}: `;
        for (const [k,b] of boxes.entries()) {
          assert(b.reach,where+b.name+" jest za mały albo zasłonięty: "+JSON.stringify(b));
          assert(b.left>=0 && b.top>=0 && b.right<=width && b.bottom<=height,where+b.name+" wystaje poza ekran "+JSON.stringify(b));
          assert(b.left>=68 || b.top>=56,where+b.name+" wchodzi pod Wstecz");
          for (const c of boxes.slice(k+1))
            assert(Math.min(b.right,c.right)-Math.max(b.left,c.left)<1 || Math.min(b.bottom,c.bottom)-Math.max(b.top,c.top)<1,where+b.name+" nachodzi na "+c.name);
        }
        const {wheel} = await g.look();
        assert(wheel.size>=.72*Math.min(width,height) && wheel.x-wheel.size/2>=0 && wheel.x+wheel.size/2<=width,where+"koło ma "+wheel.size+" px");
      }
      // Obrót telefonu zostawia położony obrazek na jego miejscu koła.
      const {wheel} = await g.look();
      await page.setViewportSize({width:height,height:width});
      await page.waitForFunction(old => {
        const r = document.querySelector("#wheel").getBoundingClientRect();
        return Math.hypot(r.x+r.width/2-old.x,r.y+r.height/2-old.y)>20;
      },wheel);
      // Nowy rozmiar dochodzi do gry dopiero z następną klatką przeglądarki, a ta na zajętym komputerze się spóźnia.
      let off = Infinity;
      for (const until = Date.now()+8000; off>=3 && Date.now()<until;) {
        await g.wait(20);
        const turned = await g.look(), [x,y] = g.slot(turned,target), kept = turned.cards.find(c => c.id===card);
        off = kept.placed ? Math.hypot(kept.x-x,kept.y-y) : Infinity;
      }
      assert(off<3,`${width}×${height}: po obrocie telefonu obrazek stoi ${off} px od swojego miejsca`);
      g.done();
    }
  }

  try {
    await curve();
    const parts = await Promise.allSettled([firstDay().then(firstWeek),byEyeAndEar(),oldSave().then(twoRoutes),bulb().then(screens)]);
    assert(parts.every(part => !part.reason),parts.map(part => part.reason?.message).filter(Boolean).join("; "));
  } finally {
    await Promise.all(contexts.map(ctx => ctx.close()));
  }
  return "132 plansze policzone, karty i zdjęcia rozwiązane ze słuchu i z okna, stary zapis, trzy ekrany";
}
