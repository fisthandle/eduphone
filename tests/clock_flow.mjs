// „Zegar i plan dnia”: trasa zegara od pierwszej pełnej godziny do planu z ubraniem, prawdziwym dotykiem.
// Test słucha lektora, czyta wskazówki z pikseli, a zadania z karty. O dobrą odpowiedź nigdy nie pyta gry.
import {gentleCurve} from "./curve.mjs";
const WORDS = {
  pl:{hour:"Godzina ", show:"Pokaż ją na zegarze.", which:"Który zegar ją pokazuje?", now:"Popatrz na zegar. Co teraz robimy?",
    names:["dwunasta","pierwsza","druga","trzecia","czwarta","piąta","szósta","siódma","ósma","dziewiąta","dziesiąta","jedenasta"],
    minutes:["zero pięć","dziesięć","piętnaście","dwadzieścia","dwadzieścia pięć","trzydzieści","trzydzieści pięć","czterdzieści","czterdzieści pięć","pięćdziesiąt","pięćdziesiąt pięć"]},
  en:{hour:"It’s ", show:"Set the clock.", which:"Which clock shows that?", now:"Look at the clock. What’s happening now?",
    names:["twelve","one","two","three","four","five","six","seven","eight","nine","ten","eleven"],
    minutes:["oh five","ten","fifteen","twenty","twenty five","thirty","thirty five","forty","forty five","fifty","fifty five"]},
};
const PERIODS = {Rano:0, Południe:720, "Po południu":720, Wieczór:720};
// Najdrobniejsza część godziny, o którą pyta plansza z odczytem.
const PART = {26:60, 27:60, 28:30, 29:30, 202:15, 205:5};
// Zapis sprzed rozbudowy: szesnaście plansz w trasie, zużyte podpowiedzi także na planszy bez wygranej.
const OLD = {lang:"pl",level:9,done:[1,2,3,4,5,6,7,8],courseSig:"16:lq4y9c",hints:{5:2,7:1,9:2},hintsAtWin:{5:2}};

// Godziny od pierwszej po południu, którymi mówią zadania z całym dniem.
const LATER = ["trzynasta","czternasta","piętnasta","szesnasta","siedemnasta","osiemnasta","dziewiętnasta","dwudziesta"];

const mod = (x,n) => ((x%n)+n)%n;
const angle = (a,b) => Math.abs(mod(a-b+180,360)-180);
const hands = t => ({hour:mod(t,720)/2, minute:mod(t,60)*6});
const digits = text => { const [,h,m] = text.match(/(\d+):(\d\d)/) || []; return h===undefined ? null : h%12*60 + +m; };
// „Kwadrans po czwartej” i „za dwadzieścia pięć druga”. Najdłuższe słowa pierwsze, bo dwadzieścia pięć kończy się na pięć.
const late = name => name.replace(/ga$/,"giej").replace(/a$/,"ej");
function story(text) {
  const {names,minutes} = WORDS.pl;
  for (const [m,word] of [[25,minutes[4]],[20,minutes[3]],[15,"kwadrans"],[10,minutes[1]],[5,"pięć"]]) for (const [h,name] of names.entries()) {
    if (new RegExp(`${word}( minut)? po ${late(name)}\\b`).test(text)) return h*60+m;
    if (text.includes(`za ${word} ${name}`)) return mod(h*60-m,720);
  }
  return null;
}
// „Godzina ósma” + „trzydzieści” + „Wieczór” → minuty na tarczy i na dobie.
function heard(words = [],lang = "pl") {
  const {hour,names,minutes} = WORDS[lang];
  const at = names.findIndex(name => words.includes(hour+name));
  if (at<0) return story(words.join(" "))===null ? null : {time:story(words.join(" ")), day:null, words};
  const time = at*60+5*(1+minutes.findIndex(name => words.includes(name))), part = words.find(word => word in PERIODS);
  return {time, day:part===undefined ? null : time+PERIODS[part], words};
}
// Zła odpowiedź ma być typową pomyłką: sąsiednia godzina, a na tarczach i przy minutach zamienione wskazówki.
// Na obrazkach z pełną godziną długa wskazówka jest wzięta za godzinę (dwunasta), a z połówką pominięta.
function typical(id,byEar,target,time) {
  if ([60,660].includes(mod(time-target,720))) return true;
  if (byEar || PART[id]===5) return angle(hands(time).hour,hands(target).minute)<=20 && angle(hands(time).minute,hands(target).hour)<=20;
  return PART[id]===60 ? time===0 : mod(time-target,60)===30 && Math.floor(time/60)===Math.floor(target/60);
}
// Zadanie o czasie z karty: „9:40 · pieczenie 35 min”, „Mecz 11:00 · dojazd 25 min · …” albo „8:30 − 25 min”.
// Od znanej pory liczy się do przodu, a przed umówioną (na początku stoi słowo) wstecz.
function errand(text) {
  const [,h,m] = text.match(/(\d+):(\d\d)/), hours = text.match(/(\d+) godzin/), back = /^\p{L}/u.test(text) || text.includes("−");
  const amounts = hours ? [hours[1]*60] : [...text.replace(/\d+:\d\d/,"").matchAll(/\d+/g)].map(Number);
  return {start:h*60 + +m, amounts, way:(back ? -1 : 1)*amounts.reduce((a,b) => a+b)};
}

// Lektor mówi to samo, co stoi na karcie: porę, a po niej kolejne czasy. Dwadzieścia to nie dwadzieścia pięć.
function sameErrand({start,amounts},spoken) {
  const {names,minutes} = WORDS.pl, name = [...names,"dwunasta",...LATER][start/60|0];
  const words = amounts.map(n => ({5:"pięć",80:"osiemdziesiąt",95:"dziewięćdziesiąt pięć",120:"dwie godziny"})[n] || minutes[n/5-1]);
  return new RegExp([`(${name}|${late(name)})`,...(start%60 ? [minutes[start%60/5-1]] : []),...words,""].join("(?! pięć(?!dz)).*"),"i").test(spoken);
}
const clockWords = t => [WORDS.pl.hour+WORDS.pl.names[Math.floor(mod(t,720)/60)], ...(t%60 ? [WORDS.pl.minutes[mod(t,60)/5-1]] : [])];

// Czego trzeba w zadaniu, i odpowiedź kogoś, kto tej jednej rzeczy jeszcze nie zna.
const whole = t => Math.floor(t/60)*60;
const next = ({start,way}) => way>0 ? whole(start)+60 : whole(start-1); // najbliższa pełna godzina na drodze
const part = (...minutes) => ({hours,way,from,target}) => !way && from===undefined && (hours || [target]).some(t => minutes.includes(t%60));
const THINGS = {
  "długa wskazówka":[t => !t.hours && !t.way && t.from===undefined && (t.stiff || (t.target-t.start)%60), t => t.start],
  "połówka":[part(30), t => whole(t.target)],
  "kwadrans po":[part(15), t => whole(t.target)],
  "kwadrans przed":[part(45), t => t.target+60],
  "minuty po":[part(5,10,20,25), t => whole(t.target)],
  "minuty przed":[part(35,40,50,55), t => t.target+60],
  "pora dnia":[t => t.day, t => t.target+720],
  "który zegar":[t => t.ask==="which"],
  "co teraz":[t => t.ask==="now"],
  "ile minut":[t => t.from!==undefined, () => 0],
  "do przodu":[t => t.way>0, t => t.start-t.way],
  "wstecz":[t => t.way<0, t => t.start-t.way],
  "przez pełną godzinę":[t => t.from!==undefined ? t.to>whole(t.from)+60 : (next(t)-t.start-t.way)*t.way<0, t => t.from!==undefined ? 60-t.from%60 : next(t)],
  "ponad godzinę":[t => Math.abs(t.way)>60, t => t.start+t.way%60],
  "kilka czynności":[t => t.amounts.length>1, t => t.start+Math.sign(t.way)*t.amounts[0]],
  "ubranie":[t => t.weather]
};
const needs = task => Object.keys(THINGS).filter(thing => THINGS[thing][0](task));
// Rzeczy z planszami po jednym zadaniu mają na początek dwa. Potem wracają w każdym następnym rozdziale, a ubranie zamyka trasę.
const FEWER = {"ile minut":2, "do przodu":2, wstecz:2, "kilka czynności":2, ubranie:2};
// Rzeczy, które da się zobaczyć na wskazówkach: pierwsze zadanie z nimi ma smugę i głos.
const SEEN = Object.keys(THINGS).filter(thing => !["pora dnia","który zegar","co teraz","ubranie"].includes(thing));
// Ruchy wskazówek przy ustawianiu, a w zadaniach o czasie minuty do odliczenia. Odczyt, także z dwóch zegarów, i plansza bez oceny nie są miarą.
function effort({practice,hours,start,target,stiff,way,from}) {
  if (hours || practice || from!==undefined) return undefined;
  if (way) return Math.abs(way);
  return stiff ? 1 : +!!((target-start)%60)+ +!!(whole(target-start+30)%720);
}
// Plansza to jedno zadanie albo trzy: kolejne godziny na jednym zegarze lub trzy pytania. Ile minut i w którą stronę liczyć, mówi karta.
function tasks(board) {
  const {targets,hours,prompt} = board, one = {...board,amounts:[],way:0,.../\d (min|godz)/.test(prompt) && errand(prompt)};
  return targets ? targets.map((target,k) => ({...one,target,start:k ? targets[k-1] : board.start})) : hours ? [one,one,one] : [one];
}

// Powtarzalne losowanie, jedna kolejka wypowiedzi i licznik dźwięków.
function spy(seed) {
  let s = seed;
  Math.random = () => { s = s+0x6D2B79F5|0; let t = Math.imul(s^s>>>15,1|s); t = t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  window.said = [];
  window.sounds = 0;
  for (const name of ["speak","speakCheer","speakLang","speakLangCheer","speakAdd"]) {
    const old = KidsBridge[name];
    KidsBridge[name] = (...args) => { said.push([args[0]]); old(...args); };
  }
  const seq = KidsBridge.speakSeq;
  KidsBridge.speakSeq = json => { said.push(JSON.parse(json).map(item => item.text)); seq(json); };
  const tone = AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator = function() { window.sounds++; return tone.call(this); };
}
// Czerwona wskazówka widoczna jest bliżej środka, niebieska przy cyfrach.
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
  const hour = find(70,110,(r,g,b) => r>150 && r-g>80 && r-b>70), minute = find(165,215,(r,g,b) => b>120 && b-r>70);
  const m = Math.round(minute/30)%12*5, h = (Math.round((hour-m/2)/30)+12)%12;
  return {hour,minute,time:h*60+m};
}

// Smuga za długą wskazówką: ile stopni tarczy jest zielonych, a ile pomarańczowych.
function readTrail(canvas) {
  const w = canvas.width, {data} = canvas.getContext("2d").getImageData(0,0,w,w), sum = {green:0,orange:0};
  for (let d=0;d<360;d++) {
    const a = d*Math.PI/180, i = 4*(Math.round(w/2-132*w/600*Math.cos(a))*w+Math.round(w/2+132*w/600*Math.sin(a))), [r,g,b] = data.slice(i,i+3);
    if (g-r>20 && g-b>15) sum.green++;
    else if (r-b>80 && r-g<75) sum.orange++; // ślad poprzedniej próby i pierścień są bledsze
  }
  // Krawędź wskazówki ma czasem podobny kolor, ale na jednym, dwóch stopniach.
  for (const color in sum) if (sum[color]<4) sum[color] = 0;
  return sum;
}
// Lista plansz taka, jaką widzi dziecko: zakładki, a w nich rozdziały. Plansza bez rozdziału jest sama.
export async function levelList(page) {
  await page.tap("#lvlLabel");
  const tabs = [];
  for (const tab of await page.locator("#chapters button").all()) {
    await tab.tap();
    tabs.push(await page.locator("#choices").evaluate(box => [...box.children].map(part =>
      (part.matches("button") ? [part] : [...part.children]).map(b => ({id:+b.dataset.level,text:b.textContent})))));
  }
  await page.tap("#close");
  return tabs;
}

export async function clockFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const open = [];
  // Trasę podaje sama gra. Zaczyna się ona od koła kalendarza (calendar_flow.mjs), a tu jest już całe zaliczone.
  let WHEEL = [], CHAPTERS, ROUTE;
  const before = id => ROUTE.slice(0,ROUTE.indexOf(id)), after = id => ROUTE[ROUTE.indexOf(id)+1];
  async function game({width=411,height=840,seed=1,state} = {}) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
    open.push(ctx);
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const stateBox = {raw:JSON.stringify({...state,done:[...WHEEL,...(state?.done || [])]})};
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(spy,seed);
    await page.clock.install();
    await page.goto("https://kids.local/zegar-i-dzien/index.html",{waitUntil:"load"});
    const card = await page.textContent("#kidsStartGoal");
    await startGame(page);
    const touch = await ctx.newCDPSession(page);
    const finger = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const frame = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const dial = async (canvas = page.locator("#clock")) => { await frame(); return canvas.evaluate(readDial); };
    const trail = async (canvas = page.locator("#clock")) => { await frame(); return canvas.evaluate(readTrail); };
    const spot = async (degrees,radius) => {
      const box = await page.locator("#clock").boundingBox(), a = degrees*Math.PI/180, r = radius*box.width/600;
      return [box.x+box.width/2+r*Math.sin(a),box.y+box.height/2-r*Math.cos(a)];
    };
    // Palec idzie po łuku od czubka wskazówki. Dodatni kąt to ruch zgodny z zegarem.
    async function turn(hand,degrees) {
      const from = (await dial())[hand], radius = hand==="hour" ? 100 : 200, steps = Math.ceil(Math.abs(degrees)/20)+1;
      await finger("touchStart",await spot(from,radius));
      for (let k=1;k<=steps;k++) await finger("touchMove",await spot(from+degrees*k/steps,radius));
      await finger("touchEnd");
    }
    const g = {page,events,stateBox,card,frame,dial,trail,spot,turn,
      said:() => page.evaluate(() => said),
      last:async () => (await g.said()).at(-1),
      sounds:() => page.evaluate(() => sounds),
      stars:() => page.locator("#stars .on").count(),
      picture:async () => { await frame(); return page.evaluate(() => document.querySelector("#clock").toDataURL()); },
      opened:() => events.actions.filter(a => a.action==="level_start").map(a => JSON.parse(a.detail)),
      starts:() => g.opened().map(detail => detail.level),
      check:() => page.tap("#action"),
      // Zatrzymany czas gry: zajęty komputer nie spóźni się na coś, co na ekranie trwa chwilę.
      freeze:async () => page.clock.pauseAt(await page.evaluate(() => Date.now())+5000),
      async at(id,why) { await frame(); assert(g.starts().at(-1)===id,why+": powinna być plansza "+id+", jest "+g.starts().at(-1)); },
      // Dotknięcie, które niczego nie rusza, ma być widać i słychać.
      async answers(act,why) {
        const [picture,sounds,{time}] = [await g.picture(),await g.sounds(),await dial()];
        await act();
        assert(await g.picture()!==picture && await g.sounds()>sounds && (await dial()).time===time,why);
      },
      done() {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        assert(!errors.length,errors.join(" "));
      }};
    return g;
  }

  // Świeży zapis i lista plansz: stąd test wie, co po czym idzie. Koniec listy to swobodna zabawa (17).
  async function route() {
    const g = await game(), tabs = await levelList(g.page), ids = part => part.map(b => b.id).filter(id => id!==17);
    CHAPTERS = tabs.at(-1).map(ids).filter(part => part.length);
    ROUTE = CHAPTERS.flat();
    WHEEL = tabs.slice(0,-1).flat(2).map(b => b.id);
    g.done();
  }

  // Najpierw długa wskazówka na minuty, potem krótka na godziny, zawsze krótszą drogą.
  async function setClock(g,time,stiff) {
    let now = (await g.dial()).time;
    if (stiff) await g.turn("minute",(mod(time-now+360,720)-360)*6);
    else {
      const minutes = mod(time-now+30,60)-30;
      if (minutes) await g.turn("minute",minutes*6);
      now = (await g.dial()).time;
      if (now!==time) await g.turn("hour",(mod(time-now+360,720)-360)/2);
    }
    assert((await g.dial()).time===time,"Zegar nie stoi na usłyszanej godzinie: "+JSON.stringify([time,await g.dial()]));
  }
  // Na planszy, która uczy długiej wskazówki, widać smugę odmierzonych minut, a zegar mówi, co pokazuje. Na następnych już nie.
  async function guided(g,id,minutes,words) {
    const {green,orange} = await g.trail(), size = Math.min(60,Math.abs(minutes))*6, [seen,other] = minutes>0 ? [green,orange] : [orange,green];
    // Wskazówki i białe kreski co pięć minut zasłaniają kawałek smugi.
    assert(size ? seen>Math.max(size-45,size/2) && seen<=size+4 && !other : !seen && !other,`Plansza ${id}: przy ${minutes} minutach smuga ma ${JSON.stringify({green,orange})}`);
    assert((await g.last()).join()===words.join(),`Plansza ${id}: puszczony zegar mówi „${await g.last()}” zamiast „${words}”`);
  }
  // Jedna plansza z trzema godzinami. `slip` psuje drugą z nich, żeby sprawdzić pomyłkę.
  async function series(g,id,{shown = true,step = 60,stiff,back,slip,first,turnDay} = {}) {
    const {page,events} = g, times = [], cues = [];
    await g.at(id,"Trasa zegara");
    // O dwunastej wskazówki się zakrywają i sztywnej krótkiej nie dałoby się dotknąć osobno.
    while (stiff && !(await g.dial()).time) await page.tap("#resetBtn");
    for (let k=0;k<3;k++) {
      const goal = heard(await g.last());
      assert(goal,`Plansza ${id}: lektor nie podał godziny, tylko ${JSON.stringify(await g.last())}`);
      assert(goal.time%step===0,`Plansza ${id}: zła godzina ${goal.words}`);
      // Siódma rano i siódma wieczorem to różne pory, choć tarcza jest ta sama.
      assert(!times.includes(goal.day ?? goal.time),`Plansza ${id} powtarza godzinę`);
      times.push(goal.day ?? goal.time);
      cues.push(goal.words.includes(WORDS.pl.show));
      const prompt = await page.textContent("#prompt");
      assert(shown ? digits(prompt)===goal.time : !/\d/.test(prompt),`Plansza ${id}: na karcie stoi „${prompt}”, a lektor mówi ${goal.words}`);
      assert(!await page.textContent("#time"),`Plansza ${id} pokazuje cyfrowy czas przed próbą`);
      assert(await g.stars()===k,`Plansza ${id}: po ${k} godzinach świeci ${await g.stars()} gwiazdek`);
      if (!k) await first?.(goal);
      if (turnDay) await turnDay(goal,k);
      else {
        if (slip && k===1) {
          await setClock(g,mod(goal.time+60,720),stiff);
          await g.check();
          assert(await g.stars()===k && !events.levels.some(l => l.level===id),`Plansza ${id} przyjęła sąsiednią godzinę`);
          assert(shown || heard(await g.last())?.time===goal.time,"Po pomyłce nie słychać godziny, której nie ma na ekranie: "+await g.last());
        }
        const spoken = (await g.said()).length;
        await setClock(g,goal.time,stiff);
        if (stiff) await guided(g,id,back && goal.time%60 ? goal.time%60-60 : goal.time%60,goal.words.filter(word => word!==WORDS.pl.show));
        else {
          const {green,orange} = await g.trail();
          assert(!green && !orange && (await g.said()).length===spoken,`Plansza ${id} podpowiada, choć dziecko ma już zrobić to samo`);
        }
      }
      await g.check();
    }
    const result = events.levels.filter(l => l.level===id);
    assert(result.length===1 && result[0].success && result[0].mistakes===(slip || turnDay ? 1 : 0) && !result[0].hints && await g.stars()===3,
      `Plansza ${id}: zły wynik ${JSON.stringify(result)}`);
    await goNext(page,"#action");
    return {times,cues};
  }

  // Po dwóch pierwszych planszach mają przyjść następne pełne godziny, a nie od razu połówka.
  async function thirdBoard() {
    const g = await game({state:{lang:"pl",level:2,done:[1,2]}}), goal = heard(await g.last());
    assert(goal && goal.time%60===0,"Po 2. planszy powinna przyjść następna pełna godzina, a lektor mówi: "+(await g.last()).join(" "));
    assert(g.card===goal.words[0]+". "+WORDS.pl.show,"Na karcie startowej stoi co innego, niż mówi lektor: "+g.card);
    assert(g.card.split(" ").length<=7,"Cel jest za długi: "+g.card);
  }

  // Godzina już dobra, tylko minuty nie: po próbie widać, którą wskazówkę poprawić.
  async function nearMiss() {
    const g = await game({state:{lang:"pl",done:before(3)}}), ring = () => g.page.evaluate(() => ringed().join());
    await g.at(3,"Pierwsza połówka");
    for (const [time,hand] of [[180,""],[120,"minute"]]) {
      await setClock(g,time);
      assert(!await ring(),"Pierścień zdradza błąd przed próbą");
      await g.check();
      assert(await ring()===hand,`Po próbie z ${time/60}:00 zamiast 2:30 pierścień jest na „${await ring()}”`);
    }
    await setClock(g,150);
    await g.check();
    assert(g.events.levels.at(-1)?.success,"Po poprawce minut zegar nie przyjął 2:30");
    g.done();
  }

  async function wholeHours() {
    const g = await game({seed:3}), {page} = g;
    for (const [id,time] of [[1,180],[2,420]]) {
      await g.at(id,"Początek gry");
      await setClock(g,time);
      await g.check();
      await goNext(page,"#action");
    }
    const listened = await series(g,18,{first:goal =>
      // Pierwszy odruch to dotknąć cyfry albo samej wskazówki.
      g.answers(async () => page.touchscreen.tap(...await g.spot(goal.time/2,181)),"Dotknięcie cyfry zostaje bez odpowiedzi")});
    const memory = await series(g,19,{shown:false, slip:true, first:async () => {
      const {hour} = await g.dial();
      await g.answers(async () => page.touchscreen.tap(...await g.spot(hour,100)),"Dotknięcie wskazówki bez kręcenia zostaje bez odpowiedzi");
    }});
    assert(memory.times.includes(0),"Wśród godzin ze słuchu brakuje dwunastej, przy której wskazówki się zakrywają");
    assert([...listened.cues,...memory.cues].join()==="true,false,false,true,false,false","Stałe zdanie pada za często: "+[listened.cues,memory.cues]);
    const laps = await series(g,20,{stiff:true, first:() =>
      g.answers(() => g.turn("hour",60),"Sztywna krótka wskazówka milczy albo się kręci")});
    assert(laps.times.map((t,k) => k ? mod(t-laps.times[k-1],720) : 0).slice(1).join()==="120,660","Długa wskazówka nie robi kilku okrążeń: "+laps.times);
    await g.at(24,"Po pełnych godzinach");
    g.done();
  }

  async function halfHours() {
    const g = await game({width:360,height:740,seed:5,state:{lang:"pl",done:before(24)}}), {page} = g;
    const laps = await series(g,24,{step:30,stiff:true});
    assert(laps.times.map(t => t%60).join()==="30,30,0","Połówki długą wskazówką: "+laps.times);
    for (const [id,time] of [[3,150],[4,570]]) {
      await g.at(id,"Pierwsze połówki");
      await setClock(g,time);
      await g.check();
      await goNext(page,"#action");
    }
    const mixed = await series(g,22,{step:30});
    assert(mixed.times.map(t => t%60).join()==="30,0,30","Połówki powinny przeplatać się z pełną godziną: "+mixed.times);
    const memory = await series(g,23,{shown:false,step:30,slip:true});
    assert(memory.times.every(t => t%60===30) && memory.times.includes(30),"Brakuje dwunastej trzydzieści: "+memory.times);

    // Cały dzień: krótsza droga do wieczornej godziny kończy się rano. Widać to na niebie.
    const sky = () => page.evaluate(() => document.querySelector("#sky").getContext("2d").getImageData(4,4,1,1).data.slice(0,3).reduce((a,b) => a+b));
    const light = [];
    let clock;
    const go = async to => {
      for (; to-clock>300; clock += 300) await g.turn("hour",150);
      if (to>clock) await g.turn("hour",(to-clock)/2);
      clock = to;
    };
    await series(g,21,{turnDay:async (goal,k) => {
      clock ??= (await g.dial()).time;
      if (k===2) {
        await g.turn("hour",(goal.day-720-clock)/2);
        await g.check();
        assert(await g.stars()===2 && (await g.last())[0]==="Sprawdź porę dnia","Zegar przyjął ranek zamiast wieczora");
        clock = goal.day-720;
      }
      await go(goal.day);
      await g.frame();
      light.push(await sky());
    }});
    assert(light[2]<light[0]*.75,"Wieczorem niebo jest tak jasne jak rano: "+light);
    await series(g,25,{step:30,turnDay:async (goal,k) => {
      if (!k) {
        clock = (await g.dial()).time+30;
        await g.turn("minute",180);
        // Pół godziny za wcześnie to jeszcze nie ta pora.
        await g.check();
        assert(!await g.stars(),"Zegar przyjął złą połówkę");
      }
      await go(goal.day);
    }});
    await g.at(26,"Po połówkach");
    g.done();
  }

  // Kwadranse i minuty. Najpierw długa wskazówka pokazuje, ile to jest, a potem dziecko robi to samo bez podpowiedzi.
  async function minutes() {
    const g = await game({seed:15,state:{lang:"pl",done:[...before(200),202]}}), past = {};
    for (const [id,how] of Object.entries({200:{step:15,stiff:true}, 5:{step:15}, 201:{step:15,stiff:true,back:true}, 6:{step:15,slip:true},
      203:{step:5,stiff:true}, 7:{step:5,slip:true}, 204:{step:5,stiff:true,back:true}, 8:{step:5}}).sort(([a],[b]) => ROUTE.indexOf(+a)-ROUTE.indexOf(+b)))
      past[id] = (await series(g,+id,how)).times.map(t => t%60);
    assert(past[200].join()==="15,15,0" && past[201].join()==="45,45,0" && past[203].join()==="5,20,10" && past[204].join()==="55,40,50","Złe kwadranse albo minuty: "+JSON.stringify(past));
    assert(past[7].every(m => m && m<30) && past[8].every(m => m>30),"Minuty po pełnej godzinie i przed nią się mieszają: "+JSON.stringify(past));
    await g.at(205,"Po minutach");
    g.done();
  }

  // Zadania o czasie: skąd i ile minut widać na karcie albo na dwóch małych zegarach. Tam, gdzie nie ma już smugi,
  // najpierw odpowiada ktoś, kto liczy w złą stronę.
  async function errands(ids,screen) {
    const g = await game({...screen,state:{lang:"pl",done:before(ids[0])}}), {page,events} = g;
    for (const id of ids) {
      await g.at(id,"Zadania o czasie");
      const {stiff,practice} = await page.evaluate(() => mission), small = page.locator("#to"), opened = g.opened().at(-1);
      assert(opened.step===ROUTE.indexOf(id)+1 && opened.practice===!!practice && opened.scored===!practice,`Plansza ${id}: zły początek ${JSON.stringify(opened)}`);
      let start = 0, way;
      if (await page.isVisible("#pair")) {
        way = mod((await g.dial(small)).time-(await g.dial(page.locator("#from"))).time,720);
        const {green} = await g.trail(small);
        assert(stiff ? green>way*6-45 && green<=way*6+4 : !green,`Plansza ${id}: na małym zegarze smuga ma ${green}, a mija ${way} minut`);
        assert(/^Ile minut/.test((await g.last())[0]),`Plansza ${id}: brak pytania o minuty, jest ${await g.last()}`);
      } else {
        const text = await page.textContent("#prompt"), card = errand(text), spoken = (await g.last()).join(" ");
        assert(sameErrand(card,spoken),`Plansza ${id}: na karcie stoi „${text}”, a lektor mówi „${spoken}”`);
        ({start,way} = card);
      }
      const {time} = await g.dial(), target = mod(start+way,720);
      assert(time===mod(start,720),`Plansza ${id} zaczyna od ${time}, a na karcie stoi ${start}`);
      if (!stiff) {
        await setClock(g,mod(start-way,720));
        await g.check();
        assert(!await page.isVisible("#clothes") && !events.levels.some(l => l.level===id),`Plansza ${id} przyjęła czas policzony w złą stronę`);
      }
      const spoken = (await g.said()).length;
      await setClock(g,target,stiff);
      if (stiff) await guided(g,id,way,Math.abs(way)<60 ? [WORDS.pl.minutes[Math.abs(way)/5-1]] : clockWords(target));
      else {
        const {green,orange} = await g.trail();
        assert(!green && !orange && (await g.said()).length===spoken,`Plansza ${id} podpowiada, choć dziecko ma już zrobić to samo`);
      }
      await g.check();
      if (await page.isVisible("#clothes")) {
        const [weather] = await g.last(), wear = /Pada/.test(weather) ? "coat" : /słońcu/.test(weather) ? "hat" : /noc/.test(weather) ? "pj" : null;
        for (const item of ["pj","hat","coat"].filter(item => item!==wear).slice(0,1).concat(wear)) {
          assert(!events.levels.some(l => l.level===id),`Plansza ${id} przyjęła złe ubranie na: ${weather}`);
          await page.tap(`#clothes [data-wear="${item}"]`);
          await g.check();
        }
      }
      const result = events.levels.filter(l => l.level===id);
      assert(result.length===1 && result[0].success && !result[0].hints && result[0].mistakes===(stiff ? 0 : /^(15|16)$/.test(id) ? 2 : 1),
        `Plansza ${id}: zły wynik ${JSON.stringify(result)}`);
      await goNext(page,"#action");
    }
    await g.at(after(ids.at(-1)) ?? 17,"Po zadaniach o czasie");
    g.done();
  }

  // Każde dziecko dostaje trochę inne godziny, więc krzywą liczą zadania czterdzieściorga dzieci.
  async function curve() {
    const g = await game({seed:21}), children = await g.page.evaluate(ids => Array.from({length:40},() => ids.map(id => {
      start(id);
      return {...mission,id,day:fullDay(),prompt:document.querySelector("#prompt").textContent};
    })),ROUTE);
    for (const boards of children) {
      const chapters = CHAPTERS.map(ids => boards.filter(b => ids.includes(b.id)).sort((a,b) => ids.indexOf(a.id)-ids.indexOf(b.id)).flatMap(tasks)), seen = new Set();
      gentleCurve(assert,"Zegar (kolejne zadania)",chapters,{uses:needs,effort,fewer:FEWER});
      for (const task of chapters.flat()) for (const thing of needs(task)) {
        // Rzecz jest potrzebna: bez niej wychodzi zły czas. Pierwszy raz widać ją na wskazówkach.
        const naive = !task.hours && THINGS[thing][1]?.(task);
        assert(!Number.isFinite(naive) || mod(naive-task.target,task.day ? 1440 : 720),`Plansza ${task.id} przechodzi, choć ktoś nie zna rzeczy „${thing}”`);
        assert(seen.has(thing) || !SEEN.includes(thing) || task.stiff,`Plansza ${task.id}: „${thing}” dochodzi bez smugi, która pokazuje, jak to działa`);
        seen.add(thing);
      }
      // Kto tylko przepisuje minuty z prawego zegara, ma dobrze na pierwszej planszy, a na następnych już nie.
      for (const {id,from,to,target,stiff} of boards) if (from!==undefined) assert(stiff || mod(to,60)!==target,`Plansza ${id}: wystarczy przepisać prawy zegar`);
    }
  }

  // Odczyt: słyszana godzina i trzy tarcze albo zegar i trzy obrazki.
  async function reading(ids,{lang,...screen}) {
    const g = await game({...screen,state:{lang,done:before(ids[0])}}), {page,events} = g, words = WORDS[lang];
    // Godzina podana tylko głosem nie może zginąć razem z kartą startową.
    if (await page.isVisible("#faces")) assert((await g.said()).length===2 && heard(await g.last(),lang),"Po „Graj” nie słychać godziny: "+JSON.stringify(await g.said()));
    let from = 0;
    for (const id of ids) {
      await g.at(id,"Odczyt");
      const byEar = await page.isVisible("#faces"), boxes = page.locator(byEar ? "#faces button" : "#plan button"), asked = [];
      const look = async () => {
        const options = [];
        for (const box of await boxes.all()) options.push(byEar ? (await g.dial(box.locator("canvas"))).time : digits(await box.textContent()));
        const target = byEar ? heard(await g.last(),lang).time : (await g.dial()).time;
        const right = options.indexOf(target);
        assert(options.length===3 && right>=0 && options.every(t => t===target || typical(id,byEar,target,t)),
          `Plansza ${id}: przy ${target} na ekranie stoją odpowiedzi ${options}`);
        return {options,target,right};
      };
      const cue = (await g.said()).slice(from).flat();
      assert(cue.includes(byEar ? words.which : words.now),`Plansza ${id}: brak pytania, jest ${cue}`);
      assert(await page.isHidden("#display") && (!byEar || !/\d/.test(await page.textContent("#task"))),`Plansza ${id} zdradza godzinę cyframi`);
      // „Sprawdź” bez wyboru i dotknięcie zegara, którego się nie kręci, to nie są błędy ani cisza.
      const sounds = await g.sounds(), checks = () => events.actions.filter(a => a.action==="check").length, checked = checks();
      if (byEar) {
        await g.check();
        assert(await g.sounds()>sounds && checks()===checked,"„Sprawdź” bez wyboru milczy albo ocenia");
      } else {
        const {time} = await g.dial();
        await g.turn("hour",90);
        assert(await g.sounds()>sounds && (await g.dial()).time===time,"Zegar do odczytu milczy albo daje się przestawić");
      }
      let missed = false;
      for (let lit=0; lit<3;) {
        const {options,target,right} = await look(), wrong = lit===1 && !missed, i = wrong ? (right+1)%3 : right;
        assert(!asked.slice(missed && !lit ? asked.length : -2).includes(target),`Plansza ${id} pyta drugi raz o to samo`);
        asked.push(target);
        const spoken = (await g.said()).length, sounds = await g.sounds();
        await boxes.nth(i).tap();
        const voice = (await g.said()).slice(spoken);
        assert(await boxes.nth(i).getAttribute("aria-pressed")==="true" && await g.sounds()>sounds,"Wybór nie ma obrazu albo dźwięku");
        assert(byEar ? !voice.length : voice.length===1 && heard(voice[0],lang).time===options[i],
          byEar ? "Dotknięta tarcza zdradza swoją godzinę" : "Obrazek nie mówi swojej godziny: "+voice);
        if (wrong) await g.freeze();
        await g.check();
        if (wrong) {
          missed = true;
          lit = 0;
          assert(!await g.stars(),`Plansza ${id}: po pomyłce gwiazdki nie zgasły`);
          assert(heard(await g.last(),lang)?.time===options[i],"Po pomyłce lektor nie mówi, którą godzinę wskazano: "+await g.last());
          await boxes.nth(right).tap({force:true});
          assert(await boxes.nth(i).getAttribute("aria-pressed")==="true","Dotknięcie w czasie wyjaśnienia zmieniło odpowiedź");
          await page.clock.resume();
          await page.waitForSelector("#action:not(.kids-auto-btn)");
          const again = await look();
          assert(again.target===target && !await boxes.nth(i).evaluate(el => el.matches("[aria-pressed=true]")),"Po pomyłce powinna wrócić ta sama godzina");
        } else {
          assert(await g.stars()===++lit,`Plansza ${id}: trafienie nie zapaliło gwiazdki`);
          if (lit<3) await page.waitForSelector("#action:not(.kids-auto-btn)");
        }
      }
      const result = events.levels.filter(l => l.level===id);
      assert(result.length===1 && result[0].success && result[0].mistakes===1 && g.starts().filter(n => n===id).length===1,
        `Plansza ${id}: zły wynik ${JSON.stringify(result)}`);
      from = (await g.said()).length;
      await goNext(page,"#action");
    }
    await g.at(after(ids.at(-1)),"Po odczycie");
    g.done();
  }

  // Wszystko, co gra odkłada na później, dzieje się od razu: setki rund bez czekania.
  const quick = g => g.page.evaluate(() => {
    window.later = [];
    window.setTimeout = run => later.push(run);
    window.settle = () => later.splice(0).forEach(run => run());
    window.solve = () => {
      const right = offset;
      offset = () => 0;
      for (let n=0;n<20 && !won;n++) {
        if (mission.options) choose(mission.options.indexOf(mission.target));
        else if (dressing) wear = {rainy:"coat",sunny:"hat",sleep:"pj"}[mission.weather];
        check();
        settle();
      }
      offset = right;
      return won;
    };
  });

  async function oldSave() {
    const g = await game({state:OLD}), {page} = g, gaps = done => ROUTE.filter(id => !done.includes(id));
    const list = async () => { await page.tap("#lvlLabel"); return page.locator("#choices button"); };
    const rows = await (await list()).evaluateAll(all => all.map(b => [Number(b.dataset.level),b.textContent]));
    assert(rows.map(r => r[0]).join()===[...ROUTE,17].join(),"Lista plansz nie idzie po trasie: "+rows.map(r => r[0]));
    assert(rows.slice(0,-1).every(([id,text],i) => text===i+1+(OLD.done.includes(id) ? " ✓" : "")),"Lista zgubiła zaliczenia albo numery: "+rows);
    // Plansza z wygraną, z jedną zużytą i bez wygranej: żadna podpowiedź nie wraca.
    for (const [id,left] of [[5,0],[7,1],[9,0]]) {
      if (id!==5) await list();
      await page.tap(`#choices [data-level="${id}"]`);
      assert(await page.textContent("#hintBtn")==="💡"+left,`Stary zapis: plansza ${id} ma ${await page.textContent("#hintBtn")} zamiast 💡${left}`);
    }
    await list();
    await page.tap(`#choices [data-level="${gaps(OLD.done)[0]}"]`);
    await quick(g);
    for (const next of gaps(OLD.done).slice(1,6)) {
      assert(await page.evaluate(() => solve()),"Plansza przed "+next+" nie daje się skończyć");
      await page.tap("#action");
      await g.at(next,"Nowe plansze ze starego zapisu");
    }
    const now = JSON.parse(g.stateBox.raw);
    assert(OLD.done.every(id => now.done.includes(id)) && JSON.stringify(now.hints)===JSON.stringify(OLD.hints) &&
      JSON.stringify(now.hintsAtWin)===JSON.stringify(OLD.hintsAtWin) && Object.keys(now).sort().join()===Object.keys(OLD).sort().join(),
      "Stary zapis zmienił kształt albo coś zgubił: "+g.stateBox.raw);
    g.done();

    // Zapis z trasy bez kwadransów długą wskazówką: gra otwiera pierwszy brak, a następnego dnia powtórka
    // przychodzi na tę samą planszę co dawniej i zostaje policzona.
    const today = Math.floor(Date.now()/86400000), known = before(200);
    const recent = await game({state:{lang:"pl",level:7,courseSig:"158:dawna",done:[...known,5,6],hints:{5:1,21:2},hintsAtWin:{21:2},
      reviews:Object.fromEntries([...known,5,6].map(id => [id,id===5 ? [today-9,1] : [today,2]]))}});
    await recent.at(gaps([...known,5,6])[0],"Niedawny zapis");
    await quick(recent);
    assert(await recent.page.evaluate(() => solve()),"Pierwszy brak nie daje się skończyć");
    recent.done();
    const morrow = await game({state:JSON.parse(recent.stateBox.raw)});
    await morrow.at(5,"Powtórka po dniach");
    assert(await morrow.page.textContent("#hintBtn")==="💡1","Powtórka oddała zużytą podpowiedź");
    await quick(morrow);
    assert(await morrow.page.evaluate(() => solve()),"Powtórka nie daje się skończyć");
    await morrow.page.tap("#action");
    await morrow.at(gaps([...known,5,6,200])[0],"Po powtórce");
    assert(JSON.parse(morrow.stateBox.raw).reviews[5].join()===[today,2].join(),"Powtórka nie została policzona: "+JSON.parse(morrow.stateBox.raw).reviews[5]);
    morrow.done();

    // Ktoś przeszedł już wszystko: dostaje nowe plansze, a koniec trasy nadal otwiera swobodną zabawę.
    const all = Array.from({length:16},(_,i) => i+1), full = await game({state:{...OLD,level:17,done:all}});
    await quick(full);
    for (const id of gaps(all)) {
      await full.at(id,"Brakujące plansze po kolei");
      assert(await full.page.evaluate(() => solve()),"Plansza "+id+" nie daje się skończyć");
      assert(full.events.progress.at(-1).done===(id===gaps(all).at(-1)),"Zły koniec trasy po planszy "+id);
      await full.page.tap("#action");
    }
    await full.at(after(gaps(all).at(-1)),"Po ostatniej nowej planszy gra powtarza następną z trasy");
    await full.page.tap("#lvlLabel");
    await full.page.tap('#choices [data-level="16"]');
    assert(await full.page.evaluate(() => solve()),"Plansza 16 nie daje się skończyć");
    await full.page.tap("#action");
    await full.at(17,"Koniec trasy");
    full.done();
  }

  // Wszystkie pytania naraz, a potem zgadywanie: losowo, zawsze to samo miejsce, po kolei,
  // na obrazkach sama liczba, na zegarze równe kroki i ustawianie na ślepo.
  async function guessing() {
    const g = await game({seed:11,state:{done:ROUTE}}), {page} = g;
    await quick(g);
    const drawn = await page.evaluate(ids => ids.flatMap(id => {
      start(id);
      return !mission.hours ? [] : Array.from({length:mission.hours.length*14},() => {
        start(id);
        const pictures = mission.ask==="now" && new Set([...document.querySelectorAll("#plan use")].map(use => use.getAttribute("href"))).size;
        return {id,byEar:mission.ask==="which",target:mission.target,options:mission.options,pictures};
      });
    }),ROUTE);
    for (const {id,byEar,target,options,pictures} of drawn)
      assert(options.includes(target) && new Set(options).size===3 && (byEar || pictures===3) && options.every(t => t===target || typical(id,byEar,target,t)),
        `Plansza ${id}: przy ${target} nietypowe odpowiedzi ${options}, różnych obrazków: ${pictures}`);
    assert(new Set(drawn.map(({id,target}) => id+":"+target)).size===60+24+96,"Odczyt nie obejmuje wszystkich godzin, kwadransów i minut");
    const rates = await page.evaluate(ids => {
      const results = [];
      for (const name of ["logAction","saveState","reportProgress","speak","speakCheer","speakSeq","stopSpeak"]) KidsBridge[name] = () => {};
      KidsBridge.logLevel = (level,success,mistakes) => results.push(mistakes);
      const size = t => t%720 || 720, by = place => () => [0,1,2].sort((a,b) => size(mission.options[a])-size(mission.options[b]))[place], any = n => Math.floor(Math.random()*n);
      const pictures = {losowo:() => any(3), pierwsza:() => 0, druga:() => 1, trzecia:() => 2, "po kolei":n => n%3}, numbers = {najmniejsza:by(0),środkowa:by(1),największa:by(2)};
      const dial = {"na ślepo":() => any(144)*5};
      for (const step of [5,10,15,30,60]) for (const way of [1,-1]) dial[`co ${way*step} minut`] = () => minutes+way*step;
      const out = [];
      ids.forEach((id,at) => {
        start(id);
        // Plansza bez oceny liczy się do trasy, ale nic nie mówi o dziecku.
        const {options,ask,practice} = mission, ways = options ? {...pictures,...ask==="now" && numbers} : dial, rounds = options ? 240 : 40;
        for (const [name,way] of Object.entries(ways)) {
          let passed = 0, thrown = 0;
          for (let round=0;round<rounds;round++) {
            results.length = 0;
            start(id);
            for (let n=0;n<60 && state.level===id && !won;n++) {
              if (mission.options) choose(way(n));
              else if (dressing) wear = ["coat","hat","pj"][any(3)];
              else setTime(way(n));
              check();
              settle();
            }
            if (!won) thrown++;
            else if (results[0]<=1) passed++;
          }
          out.push({id,name,step:at+1,practice:!!practice,passed:passed/rounds,thrown:thrown/rounds});
        }
      });
      return out;
    },ROUTE);
    // Od piątej ocenianej planszy żaden pomysł na wszystko nie działa: na wskazówkach kończy najwyżej co dwudziestą planszę,
    // a na trzech obrazkach ma trzy dobre z rzędu rzadko i zwykle dopiero po pomyłkach.
    const late = Map.groupBy(rates.filter(r => r.step>=5 && !r.practice),r => r.name);
    for (const [name,all] of late) {
      const won = all.reduce((sum,r) => sum+1-r.thrown,0)/all.length;
      assert(won<=(/^co -?\d|ślepo/.test(name) ? .05 : .3),`Zgadywanie „${name}” kończy za dużo plansz: ${won}`);
    }
    for (const {id,name,passed,thrown} of rates.filter(r => r.id in PART))
      assert(passed<=(/najmniejsza|środkowa|największa/.test(name) ? .3 : .15) && thrown>=.3,`Zgadywanie przechodzi za często: ${id} ${name}: ${passed}, odesłane ${thrown}`);
  }

  async function bulb() {
    let g = await game({state:{lang:"pl",level:26,done:before(26)}});
    const tips = [];
    for (let i=0;i<3;i++) {
      const before = await g.page.locator("#faces canvas").evaluateAll(all => all.map(c => c.toDataURL()));
      await g.freeze();
      await g.page.tap("#hintBtn",{force:true}); // trzecie dotknięcie trafia w wyczerpaną żarówkę
      await g.page.clock.runFor(40);
      if (!i) assert((await g.page.locator("#faces canvas").evaluateAll(all => all.map(c => c.toDataURL()))).every((image,k) => image!==before[k]),
        "Podpowiedź mówi o czerwonej wskazówce, ale jej nie pokazuje");
      await g.page.clock.resume();
      tips.push((await g.last())[0]);
    }
    assert(tips[0].startsWith("Czerwona wskazówka") && tips[1]!==tips[0] && tips[2].includes("skończyły"),"Złe podpowiedzi: "+tips);
    assert(!await g.stars() && !await g.page.locator("#faces [aria-pressed=true]").count(),"Podpowiedź sama wybrała tarczę");
    // Reset podaje nową godzinę bez stałego pytania. Powtórka na żądanie i zmiana języka mówią całość.
    await g.page.tap("#resetBtn");
    assert(heard(await g.last()) && !(await g.last()).includes(WORDS.pl.which),"Po resecie: "+await g.last());
    await g.page.tap("#task");
    assert(heard(await g.last()) && (await g.last()).includes(WORDS.pl.which),"Powtórka na żądanie: "+await g.last());
    await g.page.tap("#langBtn");
    assert(heard(await g.last(),"en") && (await g.last()).includes(WORDS.en.which),"Po zmianie języka: "+await g.last());
    await g.page.tap("#langBtn");
    g.done();
    g = await game({state:JSON.parse(g.stateBox.raw)});
    assert(await g.page.textContent("#hintBtn")==="💡0","Podpowiedzi wróciły po ponownym otwarciu");
    await quick(g);
    // Pytanie po pomyłce nie pada zza otwartej pomocy, tylko po jej zamknięciu.
    await g.page.evaluate(() => { choose((mission.options.indexOf(mission.target)+1)%3); check(); });
    await g.page.tap("#helpBtn");
    const spoken = (await g.said()).length;
    await g.page.evaluate(() => settle());
    assert((await g.said()).length===spoken,"Gra pyta dalej zza otwartej pomocy");
    await g.page.tap("#play");
    await g.page.waitForSelector("#action:not(.kids-auto-btn)");
    assert(heard(await g.last()),"Po zamknięciu pomocy nie pada pytanie");
    assert(await g.page.evaluate(() => solve()) && g.events.levels.at(-1).hints===2,"Wygrana zgubiła podpowiedzi");
    // Każda plansza ma dwie różne, niepuste podpowiedzi. O drodze do pełnej godziny mówią tylko tam, gdzie wskazówka ją mija.
    for (const [id,lines,sameHour] of await g.page.evaluate(ids => ids.map(id => {
      start(id);
      const from = said.length;
      for (let i=0;i<2;i++) document.querySelector("#hintBtn").click();
      return [id,said.slice(from).flat(),Math.floor(mission.start/60)===Math.floor(mission.target/60)];
    }),ROUTE.filter(id => id!==26))) {
      assert(lines.length===2 && lines[0]!==lines[1] && lines.every(line => line.length>20),`Plansza ${id}: podpowiedzi ${JSON.stringify(lines)}`);
      assert(!sameHour || !lines.join().includes("do pełnej godziny"),`Plansza ${id} nie mija pełnej godziny, a podpowiedzi to ${JSON.stringify(lines)}`);
    }
    g.done();
  }

  // Wszystkie plansze, wygrana, ubranie, pomoc i lista na trzech ekranach.
  async function layout(width,height) {
    const g = await game({width,height,state:{lang:"pl",done:before(18)}}), {page} = g;
    await quick(g);
    const measure = where => page.evaluate(() => {
      const wrong = [], top = document.querySelector("dialog[open]") || document.querySelector("main");
      const buttons = [...top.querySelectorAll("button")].filter(b => b.offsetParent).map(b => [b.id || b.parentElement.id,b.getBoundingClientRect(),b]);
      const meet = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
      buttons.forEach(([name,r,b],i) => {
        if (r.width<44 || r.height<44) wrong.push(name+" ma "+r.width+"×"+r.height);
        if (r.left<0 || r.top<0 || r.right>innerWidth || r.bottom>innerHeight) wrong.push(name+" wychodzi poza ekran");
        if (r.left<68 && r.top<56) wrong.push(name+" wchodzi pod Wstecz");
        if (b.scrollWidth>b.clientWidth+1 || b.scrollHeight>b.clientHeight+1) wrong.push(name+" ucina treść");
        for (const [other,q] of buttons.slice(i+1)) if (meet(r,q)) wrong.push(name+" zachodzi na "+other);
      });
      const clock = document.querySelector("#clock").getBoundingClientRect(), faces = [...document.querySelectorAll("#faces canvas")].map(c => c.getBoundingClientRect());
      if (top.tagName==="MAIN") {
        for (const [name,r] of buttons) if (meet(r,clock)) wrong.push(name+" zasłania zegar");
        if (clock.width ? clock.width<Math.min(innerWidth,innerHeight)*.75 : faces.some(r => r.width<150)) wrong.push("tarcza jest za mała: "+(clock.width || faces[0].width));
      }
      return wrong;
    }).then(wrong => assert(!wrong.length,`${width}×${height}, ${where}: ${wrong.join(", ")}`));
    for (const id of ROUTE) {
      await page.evaluate(id => start(id),id);
      await g.frame();
      await measure("plansza "+id);
      if (id===26) {
        const times = async () => { const all = []; for (const face of await page.locator("#faces canvas").all()) all.push((await g.dial(face)).time); return all.join(); };
        const before = await times();
        await page.setViewportSize({width:height,height:width});
        await measure("obrót na planszy 26");
        // Tarcze rysują się na nowo z następną klatką, a ta na zajętym komputerze się spóźnia.
        let turned;
        for (const until = Date.now()+4000; (turned = await times())!==before && Date.now()<until;);
        assert(turned===before,"Obrót ekranu zmienił tarcze: "+[before,turned]);
        await page.setViewportSize({width,height});
        await g.frame();
      }
      if (await page.evaluate(() => { if (mission.weather) { setTime(mission.target); check(); } return dressing; })) {
        await g.frame();
        await measure("ubranie na "+id);
      }
      assert(await page.evaluate(() => solve()),"Plansza "+id+" nie daje się skończyć");
      await g.frame();
      await measure("wygrana na "+id);
    }
    await page.tap("#lvlLabel");
    await measure("lista plansz");
    await page.tap("#close");
    await page.tap("#helpBtn");
    await measure("pomoc");
    g.done();
  }

  try {
    await route();
    await thirdBoard();
    // Części nie zależą od siebie, więc idą czterema kolejkami: kilkanaście kart naraz dławi zajęty komputer. Błąd jednej nie zasłania pozostałych.
    const errors = [], parts = [() => layout(411,840), () => layout(360,740), () => layout(840,385), halfHours, wholeHours, minutes,
      () => errands([206,9,207,208,209,210,211,11,13,10],{seed:13}), () => errands([12,212,14,213,214,15,16],{seed:14,width:840,height:385}), oldSave, guessing, bulb,
      () => reading([26,28],{lang:"pl",seed:7}), () => reading([27,29],{lang:"en",width:840,height:385,seed:9}), () => reading([202],{lang:"pl",seed:8}),
      () => reading([205],{lang:"pl",width:360,height:740,seed:12}), curve, nearMiss];
    await Promise.all(Array.from({length:4},async () => {
      while (parts.length) await parts.shift()().catch(error => errors.push(error.message.split("\n")[0]));
    }));
    assert(!errors.length,errors.join("\n  "));
    return "plansze zegara: "+ROUTE.length+", stary zapis, zgadywanie";
  } finally {
    await Promise.all(open.map(ctx => ctx.close()));
  }
}
