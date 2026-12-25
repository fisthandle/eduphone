// „Słówka”, misje 13–20: angielskie zdanie zamienia się w czyn misia.
// Test słucha lektora i sam rozumie zdanie. Nie zagląda do tabeli rozwiązań gry, więc wyłapie też polecenie,
// które mówi co innego, niż gra uznaje.
const MISSIONS = [13,14,15,16,17,18,19,20];
// Misje ze słowami i zabawkami, które na trasie stoją wcześniej (words_flow.mjs).
const EARLIER = Array.from({length:43},(_,i) => i+1).filter(id => !MISSIONS.includes(id));
const PLACES = {sleep:"bed", sit:"chair", climb:"tree", wash:"sink", read:"books", drink:"milk", eat:"apple"};
const RED = ["red ball","red car","red apple"], ALL = [...RED,"blue cup","yellow star"];
const thing = word => ALL.find(name => name.endsWith(" "+word));
const sameKind = (a,b) => a.split(" ").pop()===b.split(" ").pop();
const plain = text => text.toLowerCase().replace(/[!.,]/g,"");
const placeOf = words => PLACES[Object.keys(PLACES).find(verb => words.includes(verb))];

// Co każe zdanie: {miejsce:[rzeczy]}, w misji 16 lista miejsc po kolei, a w 18 uczucie.
function understand(mission,sentence) {
  const s = plain(sentence);
  if (mission===13) return {[placeOf(s)]:["bear"]};
  if (mission===14) return {bear:s.match(/apple|milk|ball|hat|box/)};
  if (mission===15) { const [,what,where] = s.match(/^put the (\w+) on his (\w+)$/); return {[where]:[what]}; }
  if (mission===16) {
    const [,first,then] = s.match(/^first (.+) then (.+)$/) || [];
    if (first) return [first,then].map(placeOf);
    const [,last,before] = s.match(/^(.+) but first (.+)$/);
    return [before,last].map(placeOf);
  }
  if (mission===17) return Object.fromEntries(s.split(" and ").map(part => {
    const [,who,does] = part.match(/^the (bear|cat) (\w+)$/);
    return [placeOf(does),[who]];
  }));
  if (mission===18) return s.match(/^he is (\w+)$/)[1];
  if (mission===19) {
    const except = thing(s.match(/not the (\w+)/)?.[1]);
    if (s.includes("no red things")) return {box:ALL.filter(name => !RED.includes(name))};
    if (s.includes("everything")) return {box:ALL.filter(name => name!==except)};
    if (s.includes("the red things")) return {box:RED.filter(name => name!==except)};
    return {box:[thing(s.match(/put the (\w+) in the box/)[1])]};
  }
  const [,who,what] = s.match(/^give the (small|big) bear (?:the )?(.+)$/);
  const all = what.match(/^everything (\w+)$/);
  return {[who+" bear"]:all ? [all[1]+" ball",all[1]+" hat"] : [what]};
}
const written = goal => typeof goal==="string" || Array.isArray(goal) ? String(goal)
  : Object.entries(goal).map(([place,names]) => place+": "+[...names].sort()).sort().join("; ");

// Granie bez zrozumienia całego zdania. `heard` to nazwy w kolejności usłyszenia.
const heard = (s,words) => [...s.matchAll(new RegExp(words.join("|"),"g"))].map(([word]) => word);
const verbs = s => heard(s,Object.keys(PLACES)).map(verb => PLACES[verb]);
const BLIND = {
  13:{"zawsze to samo":() => ({bed:["bear"]})},
  14:{"zawsze to samo":() => ({bear:["apple"]})},
  15:{"zawsze to samo":() => ({knee:["bandage"]})},
  16:{
    "tylko pierwsza usłyszana rzecz":s => verbs(s).slice(0,1),
    "po kolei, jak słychać":verbs,
    "od końca":s => verbs(s).reverse(),
    "zawsze to samo":() => ["milk","bed"]
  },
  17:{
    "tylko pierwsza usłyszana rzecz":s => ({[verbs(s)[0]]:heard(s,["bear","cat"]).slice(0,1)}),
    "zawsze miś pierwszy":s => ({[verbs(s)[0]]:["bear"],[verbs(s)[1]]:["cat"]}),
    "zawsze kot pierwszy":s => ({[verbs(s)[0]]:["cat"],[verbs(s)[1]]:["bear"]}),
    "zawsze to samo":() => ({bed:["bear"],apple:["cat"]})
  },
  18:Object.fromEntries(["happy","sad","angry","scared","tired","surprised"].map(mood => ["zawsze "+mood,() => mood])),
  19:{
    "tylko pierwsza usłyszana rzecz":s => ({box:s.startsWith("not the star") ? ["yellow star"] : s.includes("everything") ? ALL : RED}),
    "wszystko":() => ({box:ALL}),
    "tylko to, co nazwane":s => ({box:heard(s,["ball","car","star","cup"]).map(thing)}),
    "wszystko oprócz nazwanego":s => ({box:ALL.filter(name => !heard(s,["ball","car","star","cup"]).includes(name.split(" ")[1]))})
  },
  20:{
    "tylko pierwsza usłyszana rzecz":s => { const size = heard(s,["small","big"])[0]; return {[size+" bear"]:[size+" "+(heard(s,["ball","hat"])[0] || "ball")]}; },
    "zawsze na odwrót":s => { const size = heard(s,["small","big"])[0]; return {[size+" bear"]:[(size==="big" ? "small " : "big ")+(heard(s,["ball","hat"])[0] || "ball")]}; },
    "zawsze duża rzecz":s => ({[heard(s,["small","big"])[0]+" bear"]:["big "+(heard(s,["ball","hat"])[0] || "ball")]}),
    "wszystko, co się zmieści":s => ({[heard(s,["small","big"])[0]+" bear"]:["small ball","small hat"]})
  }
};
// Losowe ustawienie, jakie da się zrobić palcem. W 18 dobra karta zawsze jest wśród czterech.
function anything(mission,pick,goal) {
  const some = (names,places) => names.reduce((goal,name) => {
    const place = pick([...places,null]);
    if (place) goal[place] = [...(goal[place] || []).filter(other => mission!==20 || !sameKind(other,name)),name];
    return goal;
  },{});
  if (mission===13) return {[pick(["bed","chair","tree","sink","books"])]:["bear"]};
  if (mission===14) return {bear:[pick(["apple","milk","ball","hat","box"])]};
  if (mission===15) return {[pick(["knee","ear","nose","foot","hand"])]:[pick(["bandage","hat","shoe","glove"])]};
  if (mission===16) { const first = pick(["milk","apple","bed","sink","books"]); return [first,pick(["milk","apple","bed","sink","books"].filter(p => p!==first))]; }
  if (mission===17) { const goal = some(["bear"],["bed","apple","books","sink"]); return {...goal,...some(["cat"],["bed","apple","books","sink"].filter(p => !goal[p]))}; }
  if (mission===18) return pick([goal,"inna","inna","inna"]);
  if (mission===19) return some(ALL,["box"]);
  return some(["big ball","small ball","big hat","small hat"],["small bear","big bear"]);
}

// Puchar wymaga czterech różnych poleceń z rzędu, więc dwa niezaliczone z pięciu zamykają drogę na dobre.
function blindTable(lines) {
  let seed = 7;
  const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
  return Object.entries(BLIND).flatMap(([mission,ways]) => {
    const orders = Object.keys(lines).filter(key => new RegExp("^m"+mission+"[a-f]$").test(key)).map(key => plain(lines[key]));
    const right = orders.map(s => written(understand(+mission,s)));
    const rows = Object.entries(ways).map(([name,way]) => ({mission:+mission,name,passed:orders.filter((s,i) => written(way(s))===right[i]).length,of:orders.length}));
    const lucky = right.reduce((sum,goal) => sum+Array.from({length:1000},() => written(anything(+mission,list => list[random(list.length)],goal))).filter(made => made===goal).length,0);
    return [...rows,{mission:+mission,name:"losowo",share:lucky/right.length/1000}];
  });
}

// Zdarzenie na karcie poznajemy po rekwizycie, nie po nazwie z kodu.
const PROPS = {happy:":has(.flame)", sad:":has(.scoop)", angry:":has(.middle)", scared:":has(.bolt)", surprised:":has(.jack)", tired:":not(:has(.flame, .scoop, .middle, .bolt, .jack))"};
// Po czym poznać, że miś robi właśnie to: ślad, który w trakcie występu ma się pojawić, a przy innych czynach nie.
const DEEDS = {
  "Go to sleep!":"śpi", "Sit down!":"siada", "Climb up!":"wspina się", "Wash your face!":"myje się", "Read a story!":"czyta",
  "Eat the apple!":"je", "Drink the milk!":"pije", "Throw the ball!":"rzuca", "Put on the hat!":"ma czapkę", "Open the box!":"otwiera"
};

// Gra otwarta w przeglądarce, z palcem i z uchem przy lektorze. Tak samo grają misje ze słowami w words_flow.mjs.
export function player(browser,{attachKidsEnv,startGame,assert}) {
  async function open(size,save) {
    const ctx = await browser.newContext({viewport:{width:size[0],height:size[1]},hasTouch:true}), page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const stateBox = typeof save.raw==="string" ? save : {raw:JSON.stringify(save)}, {events} = await attachKidsEnv(page,{stateBox});
    // Jedna oś czasu dla zdań mówionych osobno i w sekwencji.
    const said = [];
    for (const key of ["speaks","speakSeqs"]) events[key].push = (...items) => { said.push(...items.flat()); return Array.prototype.push.apply(events[key],items); };
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    await page.goto("https://kids.local/slowka-mario/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const send = (type,at) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:at ? [{x:at[0],y:at[1]}] : []});
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    // Lot rzeczy na miejsce to tylko ozdoba, więc test go nie ogląda.
    const settle = () => page.evaluate(() => document.getAnimations().forEach(a => a.effect.getTiming().iterations===Infinity || a.finish()));
    async function middle(selector) {
      const at = await page.evaluate(sel => {
        const el = document.querySelector(sel), r = el?.getBoundingClientRect();
        if (!r || el.disabled) return null;
        const x = r.x+r.width/2, y = r.y+r.height/2, hit = document.elementFromPoint(x,y);
        // W pokoju stoi miś, a na misiu leżą rzeczy: palec i tak trafia w to miejsce.
        return el.contains(hit) || el.matches(".zone") && hit?.closest("#scene") ? [x,y] : null;
      },selector);
      assert(at,"Nie da się dotknąć "+selector);
      return at;
    }
    async function tap(selector) {
      await page.touchscreen.tap(...await middle(selector));
      await settle();
    }
    async function drag(from,to,end = "touchEnd") {
      const a = await middle(from), b = await middle(to);
      await send("touchStart",a);
      await send("touchMove",[(a[0]+b[0])/2,(a[1]+b[1])/2]);
      await send("touchMove",b);
      await send(end);
      await settle();
    }
    const toy = name => `.toy[data-name="${name}"]`;
    const zone = (place,side) => `.zone[data-zone="${place}"]${side===undefined ? "" : `[data-side="${side}"]`}`;
    let turn = 0;
    // Ustawia palcem to, co każe zdanie. Lewe i prawe kolano są równie dobre, więc chodzą na zmianę.
    async function arrange(goal) {
      if (typeof goal==="string") return tap("#cards .card"+PROPS[goal]);
      const steps = Array.isArray(goal) ? goal.map(place => [place,"bear"]) : Object.entries(goal).flatMap(([place,names]) => names.map(name => [place,name]));
      for (const [place,name] of steps) await drag(toy(name),zone(place,["knee","ear","hand","foot"].includes(place) ? turn++%2 : undefined));
    }
    const english = () => said.findLast(part => part.lang==="en-US" && !part.cheer).text;
    const mission = () => page.evaluate(() => level);
    // Konkretne polecenie konkretnej misji, bez czekania, aż je wylosuje.
    const ask = async id => {
      await page.evaluate(id => { level = +id.match(/\d+/); start(); run.task = id; display(); },id);
      await settle();
    };
    const layout = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".zone .toy")].map(toy => [toy.dataset.name,toy.closest(".zone").dataset.zone])));
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    // Za małe, wystające i wchodzące pod natywny powrót przyciski i miejsca na planszy albo na liście misji.
    const misfits = list => page.evaluate(list => {
      const found = [], shown = el => el.checkVisibility() && getComputedStyle(el).visibility!=="hidden";
      for (const el of document.querySelectorAll(list ? "#lvlPicker button" : ".app button, .zone[style]")) {
        const r = el.getBoundingClientRect(), name = el.id || el.dataset.name || el.dataset.zone || el.dataset.word || el.textContent;
        // Dłuższą listę misji przewija się palcem, więc liczy się tylko to, co z niej widać.
        const frame = el.closest(".picker-grid")?.getBoundingClientRect(), top = Math.max(r.top,frame?.top ?? r.top), bottom = Math.min(r.bottom,frame?.bottom ?? r.bottom);
        if (!shown(el) || bottom<=top) continue;
        if (r.width<43.9 || r.height<43.9) found.push(name+" ma "+Math.round(r.width)+"×"+Math.round(r.height));
        if (r.left<-1 || top<-1 || r.right>innerWidth+1 || bottom>innerHeight+1) found.push(name+" wystaje");
        if (r.left<68 && top<56) found.push(name+" wchodzi pod powrót");
      }
      return found.join(", ");
    },list);
    return {page,events,said,actions,send,tap,drag,toy,zone,middle,arrange,english,mission,ask,layout,settle,stateBox,misfits,clean,close:() => ctx.close()};
  }
  async function using(game,play) {
    const g = await game;
    try { const result = await play(g); g.clean(); return result; }
    finally { await g.close(); }
  }
  return {open,using};
}

export async function bearFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const {open,using} = player(browser,{attachKidsEnv,startGame,assert});
  const at = (mission,size = [411,840]) => open(size,{mode:"quiz",mission,completed:[...EARLIER,...MISSIONS.filter(id => id<mission)]});

  // Zapis z samymi misjami przed misiem: od trzynastej aż do pucharu dwudziestej, tylko ze słuchu i palcem.
  const past = [{level:11,ok:true,clean:true,t:1},{level:12,ok:true,clean:false,t:2}];
  const journey = () => using(open([411,840],{mode:"learn",deck:"food",mission:1,completed:EARLIER,hintsByLevel:{9:2},courseSig:"12:1sd5dt8",
    flow:{level:12,cleanStreak:0,missStreak:0,lastReview:false,history:past},
    missions:{9:{due:{},recent:["m9a"],streak:2,mistakes:1,hints:2,attempts:4,task:"m9b"}}}),async g => {
    const first = g.actions("level_start").at(-1);
    assert(first.level===13 && first.step===EARLIER.length+1,"Zapis bez misji z misiem powinien otworzyć trzynastą, otwiera "+JSON.stringify(first));
    // Zasadę po polsku słychać na dwóch pierwszych misjach wizyty i w osiemnastej, gdzie wybiera się obrazek. Samo polecenie słychać zawsze.
    const rules = await g.page.evaluate(() => ({13:LINES.pl.helpBear, 14:LINES.pl.helpBear, 18:LINES.pl.ready})), isRule = part => Object.values(rules).includes(part.text);
    assert(g.said.length===2 && g.said[1].lang==="en-US","Na wejściu słychać: "+JSON.stringify(g.said));
    const met = new Set();
    for (const mission of MISSIONS) {
      const started = g.said.length, heardHere = new Set();
      assert(g.said.slice(-2).filter(isRule).map(part => part.text).join()===(rules[mission] || ""),"Misja "+mission+" zaczyna się od: "+JSON.stringify(g.said.slice(-2)));
      for (let n=1;n<=4;n++) {
        const order = g.english();
        assert(!heardHere.has(order),"Misja "+mission+" dwa razy daje to samo zdanie: "+order);
        heardHere.add(order);
        assert(await g.page.isDisabled("#checkBtn"),"✓ świeci, zanim coś ustawiono");
        await g.arrange(understand(mission,order));
        const saved = g.events.levels.length;
        await g.tap("#checkBtn");
        assert(g.actions("answer").length===(mission-13)*4+n,"Misja "+mission+" nie uznaje: "+order);
        assert(g.english()===order,"Przy czynie misia nie słychać zdania: "+order);
        assert(await g.page.isHidden("#win"),"Puchar zasłania występ misia");
        // Ostatnia odpowiedź zapisuje się od razu, także gdy dziecko wyjdzie w połowie występu.
        assert(g.events.levels.length===saved+(n===4 ? 1 : 0) && JSON.parse(g.stateBox.raw).completed.includes(mission)===(n===4),"Zły moment zapisu misji "+mission);
        await g.page.clock.fastForward(9000);
        await g.settle();
      }
      heardHere.forEach(order => met.add(order));
      const result = g.events.levels.at(-1);
      assert(result.success && result.level===mission && !result.mistakes && result.moves===4 && await g.page.isVisible("#win"),"Zły wynik misji "+mission+": "+JSON.stringify(result));
      assert(!g.said.slice(started).some(isRule),"Misja "+mission+" powtarza zasadę w środku");
      if (mission<20) {
        await goNext(g.page,"#againBtn");
        await g.settle();
        assert(await g.mission()===mission+1,"Po misji "+mission+" jest "+await g.mission());
      }
    }
    const {score,done} = g.events.progress.at(-1), end = JSON.parse(g.stateBox.raw);
    const all = EARLIER.length+MISSIONS.length;
    assert(score===all && done && end.mission===21 && await g.page.textContent("#againBtn")==="↺ 1","Po ostatniej misji trasa się nie kończy: "+score+", dalej "+end.mission);
    assert(end.missions[9]?.task==="m9b" && end.missions[9].streak===2 && end.hintsByLevel[9]===2,"Stary zapis zgubił rozpoczętą misję albo zużyte podpowiedzi");
    assert(JSON.stringify(end.flow.history.slice(0,2))===JSON.stringify(past) && end.flow.history.length===10 && end.flow.level===all,"Historia płynnej trudności zgubiona: "+JSON.stringify(end.flow));
    return met.size;
  });

  // Zapis przerwany w połowie misji wraca dokładnie tam.
  const halfway = () => {
    const half = {due:{m9d:1}, recent:["m9a"], streak:0, mistakes:1, hints:1, attempts:4, task:"m9b"};
    return using(open([411,840],{mode:"quiz",mission:9,completed:EARLIER.filter(id => id!==9),hintsByLevel:{9:1},courseSig:"12:1sd5dt8",missions:{9:half}}),async g => {
      assert(await g.mission()===9 && g.english()===await g.page.evaluate(() => LINES.en.m9b) && await g.page.textContent("#hintBtn")==="💡1","Rozpoczęta dziewiąta misja nie wróciła");
      assert(JSON.stringify(JSON.parse(g.stateBox.raw).missions[9])===JSON.stringify(half),"Zapis dziewiątej misji się zmienił: "+g.stateBox.raw);
    });
  };

  // Wszystkie 41 zdań: gra uznaje dokładnie to, co każe zdanie, i żadnego innego ustawienia.
  const everyOrder = () => using(at(13),async g => {
    const lines = await g.page.evaluate(() => LINES.en);
    let count = 0, tried = 0;
    for (const id of Object.keys(lines).filter(key => /^m(1[3-9]|20)[a-f]$/.test(key))) {
      const mission = +id.match(/\d+/), goal = understand(mission,lines[id]);
      count++;
      await g.ask(id);
      assert(g.english()===lines[id],"Zamiast „"+lines[id]+"” słychać „"+g.english()+"”");
      if (mission!==18) {
        const accepted = await g.page.evaluate(mission => {
          const found = [], toys = [...document.querySelectorAll(".toy")], zones = [...document.querySelectorAll(".zone")], home = toys.map(toy => toy.parentElement);
          let tried = 0;
          // Tylko ustawienia, jakie da się zrobić palcem: pudło mieści wszystko, pokój jednego zwierzaka, miś jedną piłkę i jedną czapkę, a wcześniej jedną rzecz.
          const kind = toy => toy.dataset.name.split(" ")[1];
          const taken = (zone,toy) => mission===19 ? false : mission===20 ? [...zone.children].some(old => kind(old)===kind(toy))
            : mission===17 ? zone.children.length : zones.some(zone => zone.children.length);
          const note = () => { tried++; if (matchesOrder()) found.push(mission===16 ? [...Stage.route] : Object.fromEntries(zones.filter(z => z.querySelector(".toy")).map(z => [z.dataset.zone,[...z.querySelectorAll(".toy")].map(t => t.dataset.name)]))); };
          if (mission===16) {
            const real = Object.getOwnPropertyDescriptor(Stage,"route"), names = zones.map(z => z.dataset.zone);
            for (const route of [[],...names.map(a => [a]),...names.flatMap(a => names.filter(b => b!==a).map(b => [a,b]))]) {
              Object.defineProperty(Stage,"route",{configurable:true,get:() => route});
              note();
            }
            Object.defineProperty(Stage,"route",real);
          } else (function spread(i) {
            if (i===toys.length) return note();
            home[i].append(toys[i]);
            spread(i+1);
            for (const zone of zones) {
              if (taken(zone,toys[i])) continue;
              zone.append(toys[i]);
              spread(i+1);
              home[i].append(toys[i]);
            }
          })(0);
          return {found,tried};
        },mission);
        tried += accepted.tried;
        const wrong = accepted.found.filter(made => written(made)!==written(goal));
        assert(accepted.found.length && !wrong.length,"„"+lines[id]+"” uznaje też: "+wrong.map(written).join(" | "));
        // Lewa i prawa strona ciała to dwa równie dobre ustawienia.
        assert(accepted.found.length===(/his (knee|ear|foot|hand)/.test(lines[id]) ? 2 : 1),"„"+lines[id]+"” ma "+accepted.found.length+" rozwiązań");
      }
      await g.arrange(goal);
      await g.tap("#checkBtn");
      assert(g.actions("answer").length===count,"Palcem nie da się wykonać: "+lines[id]);
    }
    assert(count===41,"Zdań o misiu jest "+count);
    return {lines,tried};
  });

  // Angielskie zdanie zamienia się we właściwy czyn, a nie w jakikolwiek ruch.
  const deeds = () => using(at(13),async g => {
    for (const [i,[order,deed]] of Object.entries(DEEDS).entries()) {
      const mission = i<5 ? 13 : 14;
      await g.ask("m"+mission+"abcde"[i%5]);
      assert(g.english()===order,"Zła kolejność zdań: "+g.english());
      await g.page.clock.runFor(500); // miś kończy poprzedni gest
      await g.arrange(understand(mission,order));
      await g.tap("#checkBtn");
      const seen = new Set();
      for (;;) {
        await g.page.clock.runFor(100);
        const now = await g.page.evaluate(() => {
          if (!after) return null;
          const svg = document.querySelector("#scene .puppet"), cell = svg.closest(".prop"), get = sel => svg.querySelector(sel)?.getAttribute("transform") || "";
          const number = (sel,which) => +(get(sel).match(/-?[\d.]+(e-?\d+)?/g)?.[which] ?? 0);
          const phase = [...svg.querySelectorAll(".phase")].findIndex(el => el.style.display!=="none");
          const water = cell?.querySelector(".water");
          return Object.entries({
            "śpi":!!cell?.matches(".acting") && !!cell.querySelector(".quilt") && svg.querySelector(".lid").style.display!=="none" && !!svg.querySelector(".sparks path"),
            "siada":+svg.querySelector(".sole").style.opacity>.9 && !svg.querySelector(".hold").children.length,
            "wspina się":svg.matches(".back") && number(".all",1)<-30,
            "myje się":!!water && getComputedStyle(water).display!=="none" && !!svg.querySelector(".sparks circle"),
            "czyta":!!get(".page") && number(".page",0)<.5,
            "je":phase>=2, "pije":!!get(".level") && number(".level",3)<.3 && +svg.querySelector(".milk").getAttribute("opacity")>.5,
            "rzuca":number(".hold",0)<-40, "ma czapkę":number(".hold",1)<-40 && number(".hold",3)>.9, "otwiera":!!get(".butterfly") && number(".butterfly",1)<0
          }).filter(([,on]) => on).map(([name]) => name);
        });
        if (!now) break;
        now.forEach(name => seen.add(name));
      }
      assert(seen.size===1 && seen.has(deed),"„"+order+"” pokazuje: "+([...seen].join(", ") || "nic"));
    }
  });

  // Pudła, tłumaczenie po trzecim, przerwany występ i podpowiedzi.
  const mistakes = () => using(at(14),async g => {
    const {page,said} = g, [en,pl] = await page.evaluate(() => [LINES.en,LINES.pl]);
    const nameOf = order => understand(14,order).bear[0], orderFor = name => Object.values(en).find(text => /^(Eat|Drink|Throw|Put on|Open) the/.test(text) && nameOf(text)===name);
    const order = g.english(), others = ["apple","milk","ball","hat","box"].filter(name => name!==nameOf(order));
    // Miś robi to, co dostał, lektor nazywa tę czynność, a potem wraca polecenie.
    await g.drag(g.toy(others[0]),g.zone("bear"));
    let from = said.length;
    await g.tap("#checkBtn");
    assert(g.actions("mistake").length===1 && said.slice(from).map(p => p.text).join()===orderFor(others[0]),"Po pudle słychać: "+JSON.stringify(said.slice(from)));
    assert(await page.isDisabled("#checkBtn") && (await g.layout())[others[0]]==="bear","Po pudle znika ślad próby albo to samo można sprawdzić drugi raz");
    await page.clock.fastForward(6000);
    assert(said.length===from+2 && g.english()===order,"Po występie nie wraca polecenie: "+JSON.stringify(said.slice(from)));
    // Dotknięcie w trakcie występu nie czeka: polecenie wraca od razu i tylko raz.
    await g.tap(g.toy(others[1]));
    assert(written(await g.layout())===written({[others[1]]:"bear"}) || (await g.layout())[others[1]]==="bear" && !(await g.layout())[others[0]],"Druga rzecz nie zastąpiła pierwszej");
    from = said.length;
    await g.tap("#checkBtn");
    await page.clock.runFor(300);
    await g.tap(g.toy(others[2]));
    assert(said.slice(from).map(p => p.text).join("|")===[orderFor(others[1]),order].join("|"),"Przerwany występ: "+JSON.stringify(said.slice(from)));
    await page.clock.fastForward(6000);
    assert(said.length===from+2,"Przerwany występ odezwał się po czasie");
    // Trzecie pudło z rzędu dodaje polecenie po polsku.
    from = said.length;
    await g.tap("#checkBtn");
    await page.clock.fastForward(6000);
    const task = Object.keys(en).find(key => en[key]===order);
    assert(said.slice(from+1).map(p => p.text).join("|")===[pl[task],order].join("|"),"Trzecie pudło: "+JSON.stringify(said.slice(from)));
    await g.arrange(understand(14,order));
    await g.tap("#checkBtn");
    assert(g.actions("answer").length===1 && !g.events.levels.length,"Dobra odpowiedź po pudłach nie przeszła");
    await page.clock.fastForward(9000);

    // Dwa szybkie pudła: „Spróbuj jeszcze raz” słychać raz, a potem samo polecenie.
    await g.ask("m15a");
    for (const [name,heard] of [["shoe",[pl.again,en.m15a]],["glove",[en.m15a]]]) {
      await g.drag(g.toy(name),g.zone("nose"));
      from = said.length;
      await g.tap("#checkBtn");
      await g.tap(g.toy("hat"));
      assert(said.slice(from).map(p => p.text).join("|")===heard.join("|"),"Po szybkim pudle słychać: "+JSON.stringify(said.slice(from)));
    }
    await g.ask("m14b");

    // 💡 mówi polecenie po polsku, niczego nie rusza i kończy się po dwóch razach.
    const next = g.english(), key = Object.keys(en).find(id => en[id]===next);
    for (const left of [1,0]) {
      from = said.length;
      await g.tap("#hintBtn");
      assert(said.slice(from).map(p => p.text).join("|")===[pl[key],next].join("|") && await page.textContent("#hintBtn")==="💡"+left,"Podpowiedź: "+JSON.stringify(said.slice(from)));
      assert(!Object.keys(await g.layout()).length,"Podpowiedź wykonała ruch");
    }
    await g.tap("#resetBtn");
    await g.tap("#hintBtn");
    assert(g.actions("hint").length===2 && g.actions("hint_blocked").length===1,"Reset odnowił podpowiedzi");
    await using(open([411,840],g.stateBox),async again => {
      assert(await again.mission()===14 && await again.page.textContent("#hintBtn")==="💡0","Ponowne wejście odnowiło podpowiedzi");
    });
  });

  // Palec: stuknięcia zamiast przeciągania, przerwany gest, obrót ekranu, pomoc i wybór misji w trakcie występu.
  const fingers = () => using(at(13,[840,385]),async g => {
    const {page} = g, put = async (what,where) => assert((await g.layout())[what]===where,what+" jest w "+(await g.layout())[what]+", a nie w "+where);
    await g.ask("m13a");
    for (const place of ["chair","tree","sink","books","bed"]) { await g.tap(g.zone(place)); await put("bear",place); }
    await g.tap("#tray");
    await put("bear",undefined);
    await g.drag(g.toy("bear"),g.zone("tree"),"touchCancel");
    await put("bear",undefined);
    // Obrót w połowie gestu odkłada misia, a gotowe ustawienie zostaje.
    const [x,y] = await g.middle(g.toy("bear"));
    await g.send("touchStart",[x,y]);
    await g.send("touchMove",[x-90,y-60]);
    await page.setViewportSize({width:411,height:840});
    await page.waitForFunction(() => !Stage.dragging);
    await g.send("touchEnd");
    await g.settle();
    await put("bear",undefined);
    await g.tap(g.zone("bed"));
    await page.setViewportSize({width:840,height:385});
    await put("bear","bed");
    // Występ nie blokuje pomocy ani listy misji, a odpowiedź już się liczy.
    await g.tap("#checkBtn");
    await g.tap("#helpBtn");
    assert(await page.isVisible("#voiceIntro") && await page.evaluate(() => run.streak)===1,"Pomoc czeka na koniec występu");
    await g.tap("#vPlayBtn");
    await g.arrange(understand(13,g.english()));
    await g.tap("#checkBtn");
    await g.tap("#lvlLabel");
    assert(await page.isVisible("#lvlPicker") && await page.evaluate(() => run.streak)===2,"Lista misji czeka na koniec występu");
    await g.tap("#lvlPickerGrid .cur + button"); // zaraz po trzynastej stoi czternasta

    await g.tap(g.toy("milk")); await put("milk","bear");
    await g.tap(g.toy("hat")); await put("hat","bear"); await put("milk",undefined);
    await g.tap(g.toy("hat")); await put("hat",undefined);
    // Każda z dziewięciu części ciała jest dla palca osobna, także na leżącym telefonie.
    await g.ask("m15a");
    for (const [part,sides] of Object.entries({ear:[0,1],nose:[1],hand:[0,1],knee:[0,1],foot:[0,1]})) for (const side of sides) {
      for (const way of ["tap","drag"]) {
        if (way==="tap") { await g.tap(g.toy("shoe")); await g.tap(g.zone(part,side)); }
        else await g.drag(g.toy("shoe"),g.zone(part,side));
        const spot = await page.evaluate(() => { const z = document.querySelector('.toy[data-name="shoe"]').closest(".zone"); return z && [z.dataset.zone,+z.dataset.side].join(); });
        assert(spot===part+","+side,"But miał trafić na "+part+" "+side+", a jest: "+spot);
        await g.drag(g.toy("shoe"),"#tray");
      }
    }
    // Ślad złej próby ustępuje nowej rzeczy, więc dobra odpowiedź po pudle jest dobra.
    await g.ask("m15b");
    await g.drag(g.toy("hat"),g.zone("ear",1));
    await g.tap("#checkBtn");
    await g.drag(g.toy("bandage"),g.zone("ear",0)); await put("hat",undefined);
    let answers = g.actions("answer").length;
    await g.tap("#checkBtn");
    assert(g.actions("answer").length===answers+1,"Plaster na uchu nie zaliczony po złej czapce");
    await g.ask("m20a");
    await g.drag(g.toy("small ball"),g.zone("small bear")); await g.drag(g.toy("small hat"),g.zone("big bear"));
    await g.drag(g.toy("big ball"),g.zone("small bear")); await put("small ball",undefined); await put("small hat","big bear");
    await g.ask("m17b");
    await g.tap(g.toy("cat")); await g.tap(g.zone("bed")); await put("cat","bed");
    await g.tap(g.toy("bear")); await g.tap(g.zone("bed")); await put("bear","bed"); await put("cat",undefined);
    // Kto przerwał złą trasę w pierwszym miejscu, gra dalej stamtąd, gdzie widać misia.
    await g.ask("m16b");
    await g.tap(g.zone("bed")); await g.tap(g.zone("milk"));
    await g.tap("#checkBtn");
    await page.clock.runFor(700); await g.settle();
    await put("bear","bed");
    await g.tap(g.zone("apple"));
    answers = g.actions("answer").length;
    await g.tap("#checkBtn");
    assert(g.actions("answer").length===answers+1,"Po przerwanym występie trasa misia to "+await page.evaluate(() => Stage.route));
    await g.ask("m16a");
    for (const [place,route] of [["bed","bed"],["milk","bed,milk"],["bed","milk,bed"],["sink","bed,sink"]]) {
      await g.tap(g.zone(place));
      assert(String(await page.evaluate(() => Stage.route))===route,"Trasa misia: "+await page.evaluate(() => Stage.route));
    }
  });

  // Każde dotknięcie słychać, także w trakcie nagrody. Kto po misji 13 ciągnie misia do mleka, mebel do misia
  // albo kartę, też widzi odpowiedź, choć tak się tego nie robi.
  const touches = () => using(at(13),async g => {
    const {page} = g;
    await page.evaluate(() => {
      const {start} = AudioScheduledSourceNode.prototype;
      window.played = 0;
      AudioScheduledSourceNode.prototype.start = function(...when) { played++; return start.apply(this,when); };
    });
    const joints = () => page.evaluate(() => [...document.querySelectorAll("#scene :is(.all, .head, .paw, .foot)")].flatMap(el => el.getAttribute("transform").match(/-?[\d.]+/g).slice(0,3).map(Number))); // przesunięcie i obrót
    const dead = [];
    for (const mission of MISSIONS) {
      const own = mission===18 ? "#cards .card" : ".toy";
      const heard = async (what,touch) => {
        const before = await page.evaluate(() => played);
        await touch();
        if (await page.evaluate(() => played)===before) dead.push(mission+" "+what+" bez dźwięku");
      };
      await g.ask("m"+mission+"a");
      await page.clock.runFor(2500); // miś skończył nasłuchiwać
      const still = await joints(), [x,y] = await g.middle(mission===18 ? own : ".zone");
      await heard("ciągnięcie",async () => {
        await g.send("touchStart",[x,y]);
        await g.send("touchMove",[x+40,y+30]);
        await g.send("touchEnd");
      });
      await page.clock.runFor(250);
      if (!(mission===18 ? await page.isVisible(".card.selected") : (await joints()).some((at,i) => Math.abs(at-still[i])>6))) dead.push(mission+" ciągnięcie bez ruchu");
      await heard("stuknięcie",() => g.tap(own));
      await g.ask("m"+mission+"a");
      await g.arrange(understand(mission,g.english()));
      await g.tap("#checkBtn");
      await heard("stuknięcie w trakcie nagrody",() => g.tap(own));
    }
    assert(!dead.length,"Dotyk bez odpowiedzi, misja "+dead.join(", "));
  });

  // Trzy ekrany: nic nie wystaje, przyciski i rzeczy są dość duże, a róg natywnego powrotu jest wolny.
  const screens = () => using(at(13),async g => {
    for (const [width,height] of [[411,840],[360,740],[840,385]]) {
      await g.page.setViewportSize({width,height});
      for (const mission of [...MISSIONS,"lista"]) {
        if (mission==="lista") await g.tap("#lvlLabel");
        else await g.ask("m"+mission+"a");
        const bad = await g.misfits(mission==="lista");
        assert(!bad,"Misja "+mission+" na "+width+"×"+height+": "+bad);
      }
      await g.tap("#lvlPickerClose");
    }
  });

  // Bot robi tylko to, co da się zrobić z pierwszą usłyszaną rzeczą. W 18 nie słucha i wskazuje najweselszą kartę, jaką widzi.
  const bot = mission => using(at(mission),async g => {
    for (let n=0;n<12;n++) {
      if (mission===18) await g.arrange(await g.page.evaluate(props => Object.keys(props).find(mood => document.querySelector("#cards .card"+props[mood])),PROPS));
      else {
        const goal = BLIND[mission]["tylko pierwsza usłyszana rzecz"](plain(g.english()));
        if (Array.isArray(goal)) await g.tap(g.zone(goal[0]));
        else for (const [place,names] of Object.entries(goal)) for (const name of names) if ((await g.layout())[name]!==place) await g.drag(g.toy(name),g.zone(place));
      }
      if (await g.page.isEnabled("#checkBtn")) await g.tap("#checkBtn");
      await g.page.clock.fastForward(9000);
      await g.settle();
    }
    assert(!g.events.levels.length && !JSON.parse(g.stateBox.raw).completed.includes(mission),"Bot wygrał misję "+mission);
  });

  const parts = await Promise.allSettled([journey(),everyOrder(),halfway(),deeds(),mistakes(),fingers(),touches(),screens(),...[16,17,18,19,20].map(bot)]);
  const failed = parts.filter(part => part.reason).map(part => part.reason.message);
  assert(!failed.length,failed.join("; "));
  const [met,{lines,tried}] = parts.map(part => part.value);
  for (const {mission,name,passed,of,share} of blindTable(lines)) {
    assert(share===undefined ? passed<=of-2 : share<.3,"Misja "+mission+" przepuszcza granie bez rozumienia ("+name+"): "+(share ?? passed+" z "+of));
  }
  return `osiem misji ze słuchu (${met} zdań w trasie), 41 zdań wobec ${tried} ustawień, 10 czynów misia, pudła, podpowiedzi, dotyk, 3 ekrany, boty bez pucharu`;
}
