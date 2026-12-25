// Rodziny sylab i „zaliczone znaczy przeczytane” w Pociągu.
// Program gra jak dziecko: widzi litery z narysowanej klatki, słyszy sylaby i słowa, rusza palcem.
import {createHash} from "node:crypto";
const phones = {pion:[411,840], waski:[360,740], poziom:[840,385]};
const range = (first,count) => Array.from({length:count},(_,i) => first+i);
const tremble = Number(process.env.PALEC_RUCH) || 0;
// Numery w zapisie: 68 plansz rodzin i 8 nowych stacji stoi za ostatnim biletem.
const FIRST = 213, families = range(FIRST,68), stations = range(FIRST+68,8);
const WORDS = range(FIRST+68,7), DAY = 864e5;
// Stara trasa sylab: stacje w kolejności sprzed rodzin.
const oldRoute = [0,1,2,17,18,19,20,21,35,22,36,23,37,10,38,24,39,8,40,9,41,25,42,26,43,27,44,28,45,29,46,30,47,31,48,32,33,34];

export async function familiesFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // `day` to numer dnia: następnego ranka ten sam zapis otwiera się z zegarem o dobę dalej.
  async function open(state,phone = "pion",day = 0) {
    const [width,height] = phones[phone];
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true});
    const page = await ctx.newPage(), stateBox = {raw:state ? JSON.stringify(state) : ""};
    page.setDefaultTimeout(15000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      // Wszystko, co słychać, po kolei. Sylabę rozpoznaje miejsce na taśmie.
      window.voices = [];
      const sample = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function(...at) {
        if (at.length===3) voices.push(Object.keys(SOUNDS).find(k => SOUNDS[k][0]===at[1] && samples[SOUNDS[k][2] || 0]===this.buffer).slice(2));
        return sample.apply(this,at);
      };
      for (const name of ["speak","speakCheer","speakLang","speakLangCheer","speakAdd"]) {
        const speak = KidsBridge[name];
        KidsBridge[name] = (text,...rest) => { voices.push(text); speak(text,...rest); };
      }
      let seed = 7;
      Math.random = () => (seed = seed*16807%2147483647)/2147483647;
      window.frame = ms => {
        const next = window.requestAnimationFrame;
        advance(ms);
        window.requestAnimationFrame = () => 0;
        draw(previous);
        window.requestAnimationFrame = next;
      };
      // Zegar gry idzie, aż dziecko znów może coś zrobić.
      window.settle = () => {
        for (let i=0;i<900 && phase!=="build" && phase!=="done";i++) advance(50);
        frame(600);
      };
      // Klatka tak, jak ją widać: wagony i tablice z napisami i miejscem na ekranie.
      window.look = () => {
        const box = canvas.getBoundingClientRect(), wagons = [], texts = [], birds = [], drawn = {wagon,letters,path};
        const place = (x,y) => { const m = c.getTransform(), k = canvas.width/W; return {x:box.x+(m.a*x+m.c*y+m.e)/k,y:box.y+(m.b*x+m.d*y+m.f)/k}; };
        window.wagon = (b,text,...rest) => { wagons.push({...place(b.x+b.w/2,b.y+b.h/2),w:b.w,h:b.h,text,steel:!!rest[2]});drawn.wagon(b,text,...rest); };
        // Ptaka rozpoznaje jego ogon: gdzie stoi, jaki jest duży i jakie ma pióra.
        window.path = (shape,fill,...rest) => { if (shape==="M-26-44L-60-40L-52-51L-62-59L-28-62Z") birds.push({...place(0,0),coat:fill,size:Math.hypot(c.getTransform().a,c.getTransform().b)});drawn.path(shape,fill,...rest); };
        window.letters = (text,x,y,size,limit) => { texts.push({text,...place(x,y),size});drawn.letters(text,x,y,size,limit); };
        frame(0);
        Object.assign(window,drawn);
        const at = b => b && {x:box.x+b.x+b.w/2,y:box.y+b.y+b.h/2,w:b.w,h:b.h};
        const inside = (b,p) => Math.abs(p.x-b.x)<=b.w/2 && Math.abs(p.y-b.y)<=b.h/2;
        const read = b => ({...b,text:texts.find(p => inside(b,p))?.text || ""});
        const view = {level,step,phase,mistakes:stats.mistakes,turn:turnout() ? at(layout.turn) : null,screen:{x:box.x+W/2,y:box.y+H/2,w:W,h:H},wagons,birds};
        if (task.asks) {
          const {car,gate,train} = layout, big = wagons.find(b => Math.abs(b.w-car.w)<.1);
          return {...view,car:big,gate:box.x+gate,reads:task.asks[stats.queue[stats.at]]?.read,
            places:layout.faces.filter(b => b.text).map(b => read(at(b))),train:wagons.filter(b => Math.abs(b.w-train.u+4)<.1)};
        }
        // Po złej próbie wagony stoją tak, jak je dziecko zostawiło: część na torze, a część na bocznicy.
        if (task.mode==="detach") return {...view,lever:at(layout.lever),cars:layout.cars.map((b,i) => {
          const on = read(at(b)), off = read(at(layout.side[i]));
          return on.text ? on : {...off,off:true};
        })};
        if (task.mode==="tickets") return {...view,lever:at(layout.lever),seats:layout.cars.flatMap(b => b.seats.map(at)),bench:layout.bench.map(at)};
        return {...view,track:layout.track.map(b => read(at(b))),tray:layout.tray.map(b => read(at(b)))};
      };
    });
    await page.clock.install({time:day*DAY});
    await page.clock.pauseAt(day*DAY+600_000);
    await page.goto("https://kids.local/pociag-glosek/index.html",{timeout:30000});
    const card = (await page.locator("#kidsStartPictures, #kidsStartGoal").allTextContents()).join(" ");
    await startGame(page);
    for (let i=0;i<1000 && !await page.evaluate(() => !!(samples[0] && samples[1] && samples[2]));i++) await page.waitForTimeout(20);
    // Wspólne przeciąganie połyka wyjątki, a test ma je zobaczyć.
    await page.evaluate(() => {
      const {begin:start} = KidsSafeDrag;
      KidsSafeDrag.begin = (e,on) => start(e,Object.fromEntries(Object.entries(on).map(([name,fn]) => [name,(...a) => {
        try { return fn(...a); } catch (error) { console.error(error.stack);throw error; }
      }])));
    });
    const cdp = await ctx.newCDPSession(page);
    const send = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(p => ({x:p.x,y:p.y}))});
    // Palec leży na ekranie 0,1 s i może drżeć, a gra w tym czasie rysuje.
    async function finger(...way) {
      await send("touchStart",way[0]);
      if (tremble) await send("touchMove",{x:way[0].x+tremble,y:way[0].y});
      for (const p of way.slice(1)) { await send("touchMove",p);await page.evaluate(() => frame(60)); }
      await page.evaluate(() => frame(100));
      await send("touchEnd");
    }
    const g = {
      page, events, finger, card,
      heard: () => page.evaluate(() => voices.splice(0)),
      look: () => page.evaluate(() => look()),
      settle: () => page.evaluate(() => { settle();return look(); }),
      saved: () => JSON.parse(stateBox.raw),
      wins: () => events.levels.map(l => ({...l})),
      actions: name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail)),
      async close() {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        assert(!errors.length,"Pociąg: "+errors.join(", "));
        await ctx.close();
      }
    };
    const now = await g.settle();
    // Zapis sprzed zmiany ma podpis dawnej trasy i sam sprawdza, co się otworzyło.
    assert(state?.level==null || state.courseSig || now.level===state.level,"Zamiast planszy "+state?.level+" gra otworzyła "+now.level);
    return g;
  }

  // Wagon jedzie na tę stację: najpierw windą, potem w bok pod szlaban.
  const drive = (g,now,b) => g.finger(now.car,{x:now.car.x,y:b.y},{x:now.car.x+(b.x>now.car.x ? 1 : -1)*now.car.w*.8,y:b.y+4});
  const seat = (g,now,b) => g.finger(b,{x:(b.x+now.car.x)/2,y:now.car.y-20},now.car);
  // Odpowiedź na jedno pytanie. `choose` dostaje to, co widać i słychać, i wybiera miejsce.
  async function answer(g,choose) {
    let now = await g.settle();
    const heard = (await g.heard()).map(v => v.toUpperCase());
    if (now.phase==="done") return null;
    const same = (a,b) => a.toUpperCase()===b.toUpperCase();
    // Kto nie dosłyszał, dotyka wagonu i pyta jeszcze raz.
    if (!now.reads && !heard.length) { await g.finger(now.car);heard.push(...await g.heard()); }
    let target = heard.at(-1), good;
    if (now.reads) {
      // Napis milczy, więc trzeba dotknąć ptaków po kolei i posłuchać.
      target = now.car.text;
      const songs = [];
      for (const b of now.places) { await g.finger(b);songs.push((await g.heard()).at(-1)); }
      assert(songs.every(Boolean),"Plansza "+now.level+": dotknięty ptak milczy, słychać "+songs);
      now = await g.look();
      good = songs.findIndex(s => same(s,target));
      now.songs = songs;
    } else good = now.places.findIndex(b => same(b.text,target));
    assert(good>=0,"Plansza "+now.level+": nie ma odpowiedzi na „"+target+"” wśród "+(now.songs || now.places.map(b => b.text)));
    const pick = choose({now,target,good,count:now.places.length});
    await (now.reads ? seat : drive)(g,now,now.places[pick]);
    return {target,good,pick,reads:now.reads,now};
  }
  const right = o => o.good, wrong = o => (o.good+1)%o.count;
  // Zgaduje każdy napis, a potem powtarza to, co przeczytał pociąg.
  const echo = () => { let guess = false;return o => o.now.reads && (guess = !guess) ? wrong(o) : right(o); };
  // Zgaduje tylko napis, którego jeszcze nie słyszał. Gdy ten sam wraca, już go pamięta.
  const memory = () => { const heard = new Set();return o => !o.now.reads || heard.has(o.target) ? right(o) : (heard.add(o.target),wrong(o)); };
  async function board(g,choose = right,limit = 24) {
    const asked = [];
    for (let i=0;i<limit;i++) {
      const done = await answer(g,choose);
      if (!done) return asked;
      asked.push(done);
    }
    throw Error("Plansza "+(await g.look()).level+" nie kończy się po "+limit+" pytaniach");
  }

  // Jedna próba na stacji, w „Odczep” albo z biletami. Dziecko widzi litery, a słowo zna z głosu lub obrazka.
  // `good` mówi, czy ma być dobra, a `sad`, który bilet ma być zły (bez niego złe są wszystkie). Zwraca, co było do wyboru.
  async function attempt(g,good,sad) {
    const now = await g.settle(), {word,cards,tickets} = await g.page.evaluate(() => ({word:task.word,cards:task.cards,tickets:task.tickets}));
    if (tickets) {
      const places = tickets.flatMap(words => words), bench = now.bench.map((b,i) => ({...b,i})), order = await g.page.evaluate(() => layout.bench.map((_,k) => {
        const drawn = [], paint = card;
        window.card = (b,text) => drawn.push({text,x:b.x});
        frame(0);
        window.card = paint;
        return drawn.find(d => Math.abs(d.x-layout.bench[k].x)<2)?.text;
      }));
      const spare = order.find(w => w && !places.includes(w)), set = good ? places : sad ? places.map(w => w===sad ? spare : w) : [...places.slice(1),spare];
      for (const [k,who] of set.entries()) if (order.includes(who)) await g.finger(bench[order.indexOf(who)],now.seats[k]);
      await g.heard();       // dotknięty obrazek mówi, co przedstawia, a dalej liczy się tylko odjazd
      await g.finger(now.lever);
      return {order,places};
    }
    if (now.cars) {
      const cars = now.cars.map(b => b.text), ways = range(0,2**cars.length).map(mask => range(0,cars.length).filter(i => mask>>i & 1))
        .filter(out => cars.filter((_,i) => !out.includes(i)).join("")===word);
      const out = good ? ways[0] : range(0,cars.length).filter(i => !ways[0].includes(i)).slice(0,1);
      for (const i of range(0,cars.length)) if (!!now.cars[i].off!==out.includes(i)) {
        const {cars:moved} = await g.look();
        await g.finger(moved[i]);
      }
      await g.heard();
      await g.finger((await g.look()).lever);
      return {cars,ways:ways.length,word};
    }
    const cars = now.tray.map(b => b.text), empty = now.track.filter(b => !b.text).length;
    if (cards) {
      const pictures = await g.page.evaluate(() => layout.tray.map(b => b.text)), i = pictures.indexOf(now.track.map(b => b.text).join(""));
      await g.finger(now.tray[good ? i : (i+1)%pictures.length]);
      return {cars:pictures,word:pictures[i],cards};
    }
    // Wszystkie sposoby ułożenia: na każde puste miejsce dowolny wagon z tacy.
    const all = range(0,cars.length**empty).map(n => range(0,empty).map(k => Math.floor(n/cars.length**k)%cars.length));
    const made = pick => { let k = 0;return now.track.map(b => b.text || cars[pick[k++]]).join(""); };
    const ways = all.filter(pick => made(pick)===word);
    for (const i of good ? ways[0] : all.find(pick => made(pick)!==word)) await g.finger(now.tray[i]);
    return {cars,ways:ways.length,word,empty,track:now.track.map(b => b.text)};
  }
  const next = async g => { await goNext(g.page,"#action");return g.settle(); };
  const over = g => g.page.evaluate(() => ended);
  // Cała plansza do końca. `good` mówi, które próby mają być dobre: numer próby od zera.
  async function play(g,good = () => true) {
    for (let n=0;n<60;n++) {
      let now = await g.settle();
      if (now.phase==="done") {
        if (await over(g)) return n;
        now = await next(g);
      }
      if (now.places) await answer(g,good(n) ? right : wrong);
      else await attempt(g,good(n));
    }
    throw Error("Plansza "+(await g.look()).level+" się nie kończy");
  }
  // „Na ślepo, a potem powtarza to, co usłyszał”: przy każdym pytaniu najpierw źle, potem dobrze.
  const parrot = n => n%2===1;
  // Pytania, które padły: kto się pomylił, odpowiada na to samo drugi raz.
  const asks = list => list.filter((a,i) => a.target!==list[i-1]?.target || a.reads!==list[i-1].reads);
  // Krótka wersja planszy: najwyżej trzy sylaby po trzy możliwości, najpierw każdą słychać, a dopiero po wszystkich trzeba je przeczytać.
  function brief(asked,where) {
    const list = asks(asked), half = list.length/2, names = part => part.map(a => a.target.toUpperCase()).sort().join();
    assert(half>=1 && half<=3 && list.every((a,i) => !!a.reads===i>=half && a.now.places.length===3) && names(list.slice(0,half))===names(list.slice(half)),
      where+": krótka wersja pyta "+list.map(a => a.target+(a.reads ? "?" : "/")+a.now.places.length).join(" "));
    return names(list.slice(half));
  }
  // Rozgrzewka kończy się bez przycisku: pociąg odjeżdża i od razu stoi plansza.
  async function warmup(g,choose = right) {
    const asked = [];
    for (let i=0;i<9;i++) {
      await g.settle();
      if (g.actions("warmup").length) return asks(asked);
      asked.push(await answer(g,choose));
    }
    throw Error("Nie ma rozgrzewki, a plansza "+(await g.look()).level+" pyta: "+asked.map(a => a?.target).join(" "));
  }
  // Kolejne plansze zaliczone bez grania. `plan` podaje, ile było na nich pomyłek i czego się nie udało przeczytać.
  const travel = (g,count,plan = {}) => g.page.evaluate(({count,plan}) => Array.from({length:count},() => {
    const nr = level, [mistakes = 0,missing] = plan[nr] || [];
    delete plan[nr];
    step = trips().length-1;
    stats.mistakes = mistakes;
    arrive(missing);
    begin(nextIndex(level));
    return nr;
  }),{count,plan});
  const turnPhone = async (g,[width,height]) => {
    await g.page.setViewportSize({width,height});
    for (let i=0;i<200 && !await g.page.evaluate(() => W===innerWidth);i++) await g.page.waitForTimeout(20);
  };
  const last = g => g.wins().at(-1), won = g => g.wins().some(w => w.success);
  const boardOf = (g,nr) => g.page.evaluate(nr => LEVELS[nr],nr);
  const learned = [...families,...stations];

  // Dziecko grane w samej stronie: decyduje jak żywe, a każdy ruch idzie przez obsługę dotyku i zegar gry, więc 60 plansz trwa parę sekund.
  // `errors`: ile pierwszych prób przeczytania każdej sylaby się nie udaje, `ears`: tak samo ze słuchem, `blind`: zgaduje wszystko, co milczy.
  const child = (page,plan) => page.evaluate(({count,errors = 0,ears = 0,blind = false,night = 0}) => {
    const reading = new Map(), listening = new Map(), path = [], box = canvas.getBoundingClientRect();
    const mid = b => ({x:b.x+b.w/2,y:b.y+b.h/2}), any = n => Math.floor(Math.random()*n);
    let won, warm, off = [];
    for (const name of Object.keys(KidsBridge)) if (name!=="loadState") KidsBridge[name] = () => {};
    KidsBridge.logLevel = (nr,success) => { won = success; };
    KidsBridge.logAction = name => { warm ||= name==="warmup"; };
    for (const name of ["tone","noise","soundPart"]) window[name] = () => {};
    // Palec: pierwszy punkt to dotknięcie, następne to droga.
    const hand = (...way) => {
      const begin = KidsSafeDrag.begin, event = p => ({clientX:box.x+p.x,clientY:box.y+p.y}), moved = way.length>1;
      let on = {};
      KidsSafeDrag.begin = (e,handlers) => { on = handlers;return {isActive:() => false,cancel() {}}; };
      MODES[task.mode].down(event(way[0]),way[0]);
      KidsSafeDrag.begin = begin;
      for (const p of way.slice(1)) on.onMove?.(event(p),{moved});
      on.onEnd?.(event(way.at(-1)),{moved});
    };
    const miss = (book,parts,n) => new Set([...new Set(parts)].filter(p => (book.get(p) ?? n)>0 && book.set(p,(book.get(p) ?? n)-1)));
    const misread = parts => miss(reading,parts,errors);
    const hands = {
      family() {
        const a = task.asks[stats.queue[stats.at]], {car,rails,faces} = layout, n = faces.filter(f => f.text).length;
        const good = faces.findIndex(f => f.text===a.goal), part = [a.goal.toUpperCase()];
        const bad = n>1 && !stats.voiced && (a.read ? misread(part) : miss(listening,part,ears)).size;
        const at = {x:car.x+car.w/2,y:rails[faces.length>>1]-car.h/2}, to = mid(faces[n<2 ? good : blind ? any(n) : bad ? (good+1)%n : good]);
        if (a.read) hand(to,at);else hand(at,{x:at.x,y:to.y},{x:at.x+car.w*.8,y:to.y});
      },
      station() {
        const hidden = task.given && !stats.voiced ? task.parts.filter((_,k) => !task.given[k]) : [], bad = misread(hidden);
        if (task.cards) return pick(blind ? choices[any(choices.length)] : bad.size ? choices.find(w => w!==task.word) : task.word);
        const foil = choices.find(t => !task.parts.includes(t));
        task.parts.forEach((part,k) => { if (!slots[k]) edit(-1,k,task.given && blind ? choices[any(choices.length)] : bad.has(part) ? foil : part); });
      },
      detach() {
        const all = task.cars.map((_,i) => i), extra = all.length-task.parts.length;
        let k = 0, out = all.filter(i => task.cars[i]!==task.parts[k] || !++k);
        if (blind) out = shuffle(all).slice(0,extra);
        else if (!stats.voiced && misread(task.parts).size) out = [];
        for (const i of task.cars.keys()) if (out.includes(i)!==off.includes(i)) hand(mid((off.includes(i) ? layout.side : layout.cars)[i]));
        off = out;
        hand(mid(layout.lever));
      },
      tickets() {
        // Ptaki i wagony mają napisy, a obrazek z peronu poznaje się po tym, co narysowała klatka.
        const see = () => { const out = [], paint = card;advance(700);window.card = (b,text) => out.push({text,...mid(b)});frame(0);window.card = paint;return out; };
        const want = task.tickets.flat(), seats = layout.cars.flatMap(b => b.seats).map(mid), bad = misread(want.flatMap(split)), lost = want.filter(w => split(w).some(p => bad.has(p)));
        const first = see(), free = seats.map((_,k) => k).filter(k => !first.some(c => c.text===want[k] && Math.hypot(c.x-seats[k].x,c.y-seats[k].y)<9));
        const wrongs = [...lost,first.map(c => c.text).find(w => !want.includes(w))];
        const bench = shuffle(first.map(c => c.text).filter(w => !want.includes(w) || free.includes(want.indexOf(w))));
        free.forEach((k,n) => {
          const who = blind ? bench[n] : lost.includes(want[k]) ? wrongs[(wrongs.indexOf(want[k])+1)%wrongs.length] : want[k], from = see().find(c => c.text===who);
          if (from) hand(from,seats[k]);
        });
        hand(mid(layout.lever));
      }
    };
    for (let n=0;n<count;n++) {
      if (night && n && n%night===0) { const now = Date.now()+864e5;Date.now = () => now;begin(saved.level); }       // rano gra otwiera się od nowa
      const start = {nr:level,corner:$("btnLevels").textContent,at:gameTime,tries:0};
      won = warm = undefined;
      for (;start.tries<500;start.tries++) {
        off = [];
        for (let k=0;k<3000 && phase!=="build" && phase!=="done";k++) advance(50);
        if (phase==="done") { if (ended) break;next();continue; }
        frame(600);
        (hands[task.mode] ?? hands.station)();
      }
      path.push({...start,won,warm,ms:gameTime-start.at,weak:[...(saved.weak || [])],done:saved.completed.length});
      next();
    }
    return path;
  },plan);

  const helpers = {open,answer,board,attempt,play,parrot,echo,memory,child,next,drive,seat,right,wrong,goNext,assert,phones};
  // Własne pomiary wykonawcy grają tymi samymi rękami.
  if (process.env.FAMILIES_TOOL) return (await import(process.env.FAMILIES_TOOL)).default(helpers);

  const checks = {
    // Tablice: stare numery bez zmian, najwyżej trzy nowe sylaby na planszę, cztery ćwiczenia przed cichym czytaniem.
    async tables() {
      const g = await open(null), {page} = g;
      const {levels,route} = await page.evaluate(() => ({levels:LEVELS,route:routes.syllables}));
      assert(levels.length===289,"W grze są "+levels.length+" plansze zamiast 289");
      assert(createHash("sha1").update(JSON.stringify(levels.slice(0,FIRST))).digest("hex").startsWith("1bc43a0f0672"),"Stare plansze się zmieniły");
      assert([...route].sort((a,b) => a-b).join()===[...oldRoute,...families,...stations].sort((a,b) => a-b).join(),"Trasa sylab gubi albo powtarza planszę");
      // Pierwsze słowo jest szóste, a dalej najwyżej pięć plansz rodzin stoi z rzędu.
      assert(route.slice(0,6).join()==="213,214,215,216,220,281","Trasa zaczyna się od "+route.slice(0,6));
      const rows = route.map(nr => families.includes(nr) ? "r" : " ").join("").split(" ").map(row => row.length);
      assert(Math.max(...rows)<=5,"Plansz rodzin z rzędu, bez stacji ze słowem: "+Math.max(...rows));
      const silent = [...new Set(families.map(nr => levels[nr][0].family))].filter(f => !families.some(nr => levels[nr][0].family===f && levels[nr][0].asks.some(a => a.read)));
      assert(!silent.length,"Rodziny bez ani jednego napisu do przeczytania: "+silent);
      const count = new Map(), add = part => count.set(part,(count.get(part) || 0)+1), errors = [];
      const mixed = route.indexOf(222);
      route.forEach((nr,n) => {
        if (WORDS.includes(nr)) for (const part of levels[nr].flatMap(t => t.parts)) if (!count.has(part)) errors.push(nr+": nieznana sylaba słowa "+part);
        const fresh = new Set(), meet = part => { if (!count.has(part)) fresh.add(part);add(part); };
        const quiet = part => { if (!(count.get(part)>=4)) errors.push(nr+": "+part+" czytane po "+(count.get(part) || 0)+" ćwiczeniach"); };
        // Po jednej literze: ile odpowiedzi do niej pasuje, tyle razy mniejsza szansa na czyste przejście planszy.
        const guess = [1,1];
        for (const task of levels[nr]) {
          for (const {goal,others,read} of task.asks || []) {
            const now = goal.toUpperCase(), foils = others.map(t => t.toUpperCase());
            if (read) quiet(now);
            if (new Set([now,...foils]).size!==1+foils.length) errors.push(nr+": "+goal+" ma dwie dobre odpowiedzi");
            if (foils.length) [0,-1].forEach((end,k) => guess[k] /= 1+foils.filter(t => t.at(end)===now.at(end)).length);
            meet(now);
          }
          task.parts?.forEach((part,k) => { if (!task.given) meet(part);else if (!task.given[k]) { quiet(part);add(part); } });
        }
        if (fresh.size>3) errors.push(nr+": nowe "+[...fresh].join(" "));
        const {asks} = levels[nr][0], questions = asks?.filter(a => a.others.length).length;
        if (asks && (questions<4 || questions>7)) errors.push(nr+": "+questions+" pytań");
        if (asks && n>=mixed && Math.max(...guess)>.126) errors.push(nr+": wystarczy pierwsza albo ostatnia litera ("+guess.map(p => p.toFixed(2)).join(", ")+")");
      });
      assert(!errors.length,errors.length+" błędów w planszach: "+errors.slice(0,6).join("; "));
      await g.close();
    },

    // Nagrania: każda sylaba z plansz, głoski trwałe co najmniej 0,35 s, równe tempo i głośność, nic nie jest urwane.
    async recordings() {
      const g = await open(null), {page} = g;
      const report = await page.evaluate(() => {
        const loud = list => Math.sqrt(list.reduce((sum,v) => sum+v*v,0)/list.length);
        const missing = new Set(), cut = [];
        for (const task of LEVELS.flat().filter(t => t && t.lang!=="en" && !t.tickets))
          for (const part of task.asks ? task.asks.flatMap(a => [a.goal,...a.others]) : [...task.parts,...(task.foils || []),...(task.cars || [])])
            if (!SOUNDS["pl"+part.toUpperCase()]) missing.add(part);
        for (const [key,[start,length,bank = 0]] of Object.entries(SOUNDS)) if (key.startsWith("pl")) {
          const {sampleRate:rate} = samples[bank], all = samples[bank].getChannelData(0), clip = all.slice(start*rate,(start+length)*rate);
          if (clip.length<length*rate-2 || !(loud(clip)>.02) || loud(clip.slice(-rate*.02))>.28*loud(clip)) cut.push(key.slice(2));
        }
        const time = part => SOUNDS["pl"+part][1];
        // Głośność tego, co leci z głośnika: wycinek razy wzmocnienie, które ustawiła gra.
        const ramp = AudioParam.prototype.linearRampToValueAtTime, loudness = {}, clipped = [], vowels = {};
        let gain;
        AudioParam.prototype.linearRampToValueAtTime = function(value,at) { gain = Math.max(gain,value);return ramp.call(this,value,at); };
        for (const [key,[start,length,bank = 0]] of Object.entries(SOUNDS)) if (key.startsWith("pl")) {
          const {sampleRate:rate} = samples[bank], clip = samples[bank].getChannelData(0).slice(start*rate,(start+length)*rate), peak = clip.reduce((m,v) => Math.max(m,Math.abs(v)),0);
          gain = 0;soundPart(key.slice(2));
          loudness[key.slice(2)] = 20*Math.log10(gain*loud(clip));
          if (gain*peak>1) clipped.push(key.slice(2));
          const audible = v => Math.abs(v)>=peak*.05, first = clip.findIndex(audible), last = clip.findLastIndex(audible);
          if (/^pl[AEIOUYÓ]$/.test(key)) vowels[key.slice(2)] = [(last-first)/rate,(clip.length-last)/rate];
        }
        AudioParam.prototype.linearRampToValueAtTime = ramp;
        const open = Object.keys(SOUNDS).filter(k => /^pl[^AEIOUYĄĘÓ][AEIOUYĄĘÓ]$/.test(k)).map(k => time(k.slice(2)));
        return {loudness,clipped,vowels,missing:[...missing],cut,ratio:Math.max(...open)/Math.min(...open),short:["M","N","L","R","W","S","SZ","Z","RZ","F"].filter(s => time(s)<.35)};
      });
      assert(!report.missing.length,"Bez nagrania: "+report.missing.join(" "));
      assert(!report.short.length,"Za krótkie głoski: "+report.short.join(" "));
      const sorted = Object.entries(report.loudness).sort((a,b) => a[1]-b[1]), [quietest,loudest] = [sorted[0],sorted.at(-1)];
      assert(loudest[1]-quietest[1]<=6 && !report.clipped.length,`Głośność: ${quietest[0]} ${quietest[1].toFixed(1)} dB, ${loudest[0]} ${loudest[1].toFixed(1)} dB, przesterowane: ${report.clipped}`);
      const faint = Object.entries(report.vowels).filter(([,[heard,silence]]) => heard<.35 || silence>.08);
      assert(!faint.length,"Samogłoski (ile słychać, ile ciszy na końcu): "+faint.map(([v,t]) => v+" "+t.map(n => n.toFixed(2)).join("/")).join(", "));
      assert(!report.cut.length && report.ratio<=1.5,"Urwane: "+report.cut.join(" ")+", tempo sylab różni się "+report.ratio.toFixed(2)+" raza");
      await g.close();
    },

    // Pierwsza plansza: karta, trzy samogłoski do poznania, tablice milczą do odpowiedzi, błąd wraca po dwóch innych.
    async listening() {
      const g = await open(null), {page} = g, start = await g.look();
      assert(start.level===FIRST,"Pusty zapis otwiera planszę "+start.level+" zamiast "+FIRST);
      assert(g.card==="🐦 🚃 Zawieź ptaszka do jego napisu.","Karta celu: "+g.card);
      const opening = await g.heard();
      assert(opening.length===2 && opening[1]==="A","Na wejściu słychać: "+opening.join("|"));
      assert(start.places.map(b => b.text).join()==="A","Pierwsza sylaba ma jedną tablicę: "+start.places.map(b => b.text));
      await g.finger(start.car);
      assert((await g.heard()).join()==="A","Dotknięty wagon nie powtarza sylaby");
      for (const [part,following] of ["AO","OU","UO"]) {
        const now = await g.look();
        await drive(g,now,now.places[0]);
        await g.settle();
        const said = (await g.heard()).join("");
        assert(said===part+part+following,"Po wagonie „"+part+"” słychać „"+said+"” zamiast „"+part+part+following+"”");
      }
      // Pytania: tablice milczą po dotknięciu, wagon można pytać do woli, zła tablica mówi swoją sylabę.
      const order = [];
      let now = await g.look(), goal = await page.evaluate(() => task.asks[stats.queue[stats.at]].goal);
      assert(now.places.length===3,"Pierwsze pytanie ma "+now.places.length+" tablice");
      await g.finger(now.car);
      assert((await g.heard()).join()===goal,"Wagon nie powtarza pytania");
      for (const b of now.places) await g.finger(b);
      assert(!(await g.heard()).length,"Tablica zdradza głos przed odpowiedzią");
      const bad = now.places.find(b => b.text!==goal);
      await drive(g,now,bad);
      now = await g.settle();
      const said = (await g.heard()).join("|");
      assert(said===[goal,bad.text,goal].join("|"),"Po złej odpowiedzi słychać „"+said+"” zamiast „"+[goal,bad.text,goal].join("|")+"”");
      assert(now.mistakes===1 && Math.abs(now.car.x-start.car.x)<2 && now.places.length===3,"Po pomyłce wagon nie wrócił do windy");
      await drive(g,now,now.places.find(b => b.text===goal));
      for (;;) { order.push(goal);const done = await answer(g,right);if (!done) break;goal = done.target; }
      assert(order.slice(0,4).join()==="O,A,U,O" && order.length===7,"Sylaba z błędem nie wróciła po dwóch innych: "+order.join());
      const win = last(g);
      assert(win.level===FIRST+1 && win.success && win.mistakes===1 && win.hints===0 && g.saved().completed.join()===String(FIRST),"Pierwsza plansza: "+JSON.stringify(win));
      now = await next(g);
      assert(now.level===FIRST+1,"Po pierwszej planszy jedzie "+now.level);
      await g.close();
    },

    // Napis → głos: wagon milczy, ptaki śpiewają. Napis przeczytany przez pociąg wraca, a powtarzanie po pociągu nie zalicza planszy.
    async reading() {
      const g = await open({level:215,completed:[213,214]}), {page} = g;
      for (let i=0;i<3;i++) await answer(g,right);
      let now = await g.settle();
      const told = await g.heard(), sign = now.car.text;
      assert(now.reads && now.places.length===4,"Czwarte pytanie nie jest napisem do przeczytania");
      assert(told.includes("Który ptak śpiewa ten napis?") && now.places.length===told.slice(told.indexOf("Który ptak śpiewa ten napis?")+1).length,"Zapowiedź czytania: "+told.join("|"));
      await g.finger(now.car);
      assert(!(await g.heard()).length,"Napis zdradza się po dotknięciu");
      const asked = [];
      // Zły ptak śpiewa swoje, a potem pociąg czyta napis: to pomoc, więc napis wraca w innym ustawieniu.
      asked.push(await answer(g,wrong));
      await g.settle();
      const reply = await g.heard();
      assert(reply.length===3 && reply[0]===reply[1] && reply[1]!==sign && reply[2]===sign,"Po złym ptaku słychać "+reply.join("|"));
      assert(await answer(g,right),"Po podpowiedzi nie da się poprawić");
      for (;;) { const done = await answer(g,right);if (!done) break;asked.push(done); }
      assert(asked.map(a => a.target).join()===["E","U","Y","E"].join(),"Napis z podpowiedzią nie wrócił po dwóch innych: "+asked.map(a => a.target));
      assert(last(g).success && last(g).hints===1 && last(g).mistakes===1,"Przeczytane za drugim razem: "+JSON.stringify(last(g)));
      assert(g.saved().completed.includes(215),"Plansza przeczytana za drugim razem nie jest zaliczona");
      await g.close();
      // Kto słyszy bezbłędnie, ale napisy zgaduje, a potem powtarza to, co przeczytał pociąg, nie zalicza żadnej planszy z napisami.
      await Promise.all([215,219,239,252,270].map(async (nr,k) => {
        const g = await open({level:nr,completed:learned.filter(i => i!==nr)},["pion","poziom","waski"][k%3]);
        await board(g,echo());
        const {success,hints} = last(g), saved = g.saved();
        assert(!success && !saved.completed.includes(nr),"Powtarzanie po pociągu zalicza planszę "+nr);
        const now = await next(g);
        assert(now.level===nr,"Po planszy "+nr+" bez zaliczenia jedzie "+now.level);
        assert(hints>=1,"Napis przeczytany przez pociąg udaje samodzielny: "+JSON.stringify(last(g)));
        await g.close();
      }));
    },

    // Cicha stacja, „Odczep” i bilety: słowo przeczytane przez pociąg wraca w innym ustawieniu i dopiero wtedy zalicza planszę.
    async words() {
      await Promise.all([[35,4],[43,4],[49,4],[76,2]].map(async ([nr,tries],k) => {
        const g = await open({level:nr,completed:learned},["pion","poziom","waski","pion"][k]), {page} = g, where = "Plansza "+nr+": ";
        await g.settle();await g.heard();
        const first = await attempt(g,false);
        await g.settle();
        let said = await g.heard();
        if (nr===76) {
          // Po pierwszej złej próbie obrazki tylko zeskakują, a dopiero po drugiej pociąg czyta bilety.
          assert(!said.length,where+"pierwsza zła próba czyta bilety: "+said.join("|"));
          assert((await page.evaluate(() => layout.bench.length))===4 && !(await page.evaluate(() => stats.voiced)),where+"obrazki nie zeskoczyły");
          await attempt(g,false);await g.settle();
          said = await g.heard();
        }
        assert(said.length,where+"pociąg nie czyta tego, co dziecko ułożyło");
        await attempt(g,true);
        for (let i=1;i<(await boardOf(g,nr)).length;i++) { await g.settle();await next(g);await attempt(g,true); }
        await g.settle();
        assert(!won(g) && !g.saved().completed.includes(nr),where+"słowo przeczytane przez pociąg od razu zalicza planszę");
        let now = await next(g);
        assert(now.level===nr && now.phase==="build","Zamiast powtórki jedzie "+now.level);
        const again = await attempt(g,true), what = a => (a.order || a.cars).slice().sort().join();
        assert(what(again)!==what(first) && (again.order || again.cars).length>(first.order || first.cars).length,where+"słowo wróciło z tymi samymi wagonami: "+what(again));
        now = await g.settle();
        assert(last(g)?.success && last(g).hints>=1 && g.saved().completed.includes(nr),where+"po cichej powtórce: "+JSON.stringify(last(g)));
        await g.close();
      }));
    },
    // Nieudana plansza: zaraz potem ta sama w krótkiej wersji, z tym samym numerem. Gdy i ona się nie uda, wraca po trzech innych, też krótka.
    async repair() {
      const g = await open({level:215,completed:[213,214]}), corner = () => g.page.textContent("#btnLevels"), number = await corner();
      await board(g,echo());
      assert(!last(g).success && !g.saved().completed.includes(215),"Zgadywanie zalicza planszę 215");
      let now = await next(g);
      assert(now.level===215 && await corner()===number,"Po nieudanej planszy 215 ("+number+") jedzie "+now.level+" ("+await corner()+")");
      assert(brief(await board(g,echo()),"215")==="E,U,Y","Krótka wersja 215 pyta o inne sylaby");
      assert(!last(g).success,"Zgadywanie zalicza krótką wersję planszy 215");
      await next(g);
      const path = await travel(g,3);
      now = await g.settle();
      assert(!path.includes(215) && new Set(path).size===3 && now.level===215,"Po nieudanej krótkiej wersji jadą "+path+","+now.level);
      await g.heard();
      brief(await board(g),"215 po trzech innych");
      const saved = g.saved();
      assert(last(g).success && saved.completed.includes(215) && !saved.back.length,"Udana krótka wersja nie zalicza planszy: "+JSON.stringify(last(g)));
      assert(!saved.clean?.includes(215),"Krótka wersja udaje planszę bez pomyłki");
      now = await next(g);
      assert(!path.includes(now.level) && now.level!==215,"Po zaliczeniu 215 jedzie "+now.level);
      await g.close();
    },
    // Tak samo ciche stacje, „Odczep” i bilety: najpierw pytania o nieprzeczytane sylaby, a potem tylko nieprzeczytane słowo.
    async repairWords() {
      await Promise.all([[288,"LAMA","LA,MA"],[43,"SOWY","SO,WY"],[50,"KOZA","KO,ZA"],[76,"KULA","KU,LA"]].map(async ([nr,sad,parts],k) => {
        const g = await open({level:nr,completed:learned.filter(i => i!==nr)},["pion","poziom","waski","pion"][k]), {page} = g, where = "Plansza "+nr;
        const corner = await page.textContent("#btnLevels"), order = [], words = () => page.evaluate(() => task.word || task.tickets.join());
        for (let now;!await over(g);) {
          now = await g.settle();
          if (now.phase==="done") { await next(g);continue; }
          const {word,voiced} = await page.evaluate(() => ({word:task.word,voiced:stats.voiced}));
          if (!voiced) order.push(word);
          await attempt(g,voiced || !!word && word!==sad,sad);
          await g.settle();
        }
        assert(!last(g).success && !g.saved().completed.includes(nr),where+": powtarzanie po pociągu ją zalicza");
        // Słowo zapamiętane sprzed chwili to nie przeczytane, więc przed nim jedzie jeszcze raz inne.
        assert(nr===76 || !order.some((word,i) => word===order[i-1]),where+": słowo wraca zaraz po sobie: "+order);
        let now = await next(g);
        assert(now.level===nr && await page.textContent("#btnLevels")===corner,where+": po nieudanej jedzie "+now.level);
        const pairs = brief(await board(g),where).split(",");
        assert(pairs.every(part => parts.split(",").includes(part)),where+": krótka wersja słowa "+sad+" pyta o "+pairs);
        const left = [];
        while (!await over(g)) { await next(g);left.push(await words());await attempt(g,true);await g.settle(); }
        assert(left.join()===sad,where+": w krótkiej wersji jadą słowa "+left);
        assert(last(g).success && g.saved().completed.includes(nr),where+": udana krótka wersja: "+JSON.stringify(last(g)));
        await g.close();
      }));
    },
    // Kto zgaduje napis raz, a potem pamięta głos, zalicza planszę, ale sylaby zostają w długu i rano przychodzą w rozgrzewce.
    async owing() {
      await Promise.all([[219,"pion"],[249,"waski"]].map(async ([nr,phone]) => {
        const g = await open({level:nr,completed:learned.filter(i => i!==nr)},phone), asked = await board(g,memory());
        const owed = [...new Set(asked.map(a => a.target.toUpperCase()))], saved = g.saved();
        assert(last(g).success && saved.completed.includes(nr),"Kto dobrze powtarza po pociągu, oblewa planszę "+nr+": "+JSON.stringify(last(g)));
        assert(owed.length===6 && owed.every(part => saved.weak?.includes(part)),"Dług po planszy "+nr+": "+saved.weak+" zamiast "+owed);
        await g.close();
        const later = await open(saved,phone,1), warm = await warmup(later);
        assert(warm.length===4 && warm.every(a => a.reads && owed.includes(a.target)),"Rano pyta o "+warm.map(a => a.target)+" zamiast "+owed);
        const left = later.saved().weak;
        assert(left.length===2 && !warm.some(a => left.includes(a.target)),"Napis przeczytany rano zostaje w długu: "+left);
        await later.close();
      }));
    },
    // Rozgrzewka po nocy: cztery napisy, najpierw z długu. Nie da się jej oblać i nic nie zmienia na planszy, która czeka.
    async morning() {
      const stats = {moves:4,hints:1,mistakes:1,seconds:30,queue:[0,1,2,3,4,5,6,7,8],at:4,proven:[0,1,2],returns:0};
      const old = {level:217,completed:[213,214,216,215,220,281],weak:["U","ME"],day:0,hints:{217:1},progress:{217:{step:0,stats}}};
      await Promise.all([async () => {
        const g = await open(old,"pion",1), {page} = g, corner = await page.textContent("#btnLevels");
        assert(await page.isHidden("#btnHint"),"Rozgrzewka oddaje żarówki planszy");
        assert(g.card==="🐦 🚃 Który ptak śpiewa ten napis?","Karta celu rano: "+g.card);
        const asked = [await answer(g,wrong),await answer(g,right)];
        await turnPhone(g,phones.poziom);
        const now = await g.settle(), boxes = [now.car,...now.places], half = g.saved();
        assert(half.day===0 && half.hints[217]===1 && JSON.stringify(half.progress[217])===JSON.stringify(old.progress[217]),"Wyjście w połowie rozgrzewki zmienia planszę: "+JSON.stringify(half));
        assert(now.places.length===3 && boxes.every(b => b.x-b.w/2>=0 && b.x+b.w/2<=now.screen.w && b.y+b.h/2<=now.screen.y+now.screen.h/2),"Rozgrzewka po obrocie: "+JSON.stringify(boxes));
        asked.push(...await warmup(g));
        const names = asks(asked).map(a => a.target);
        assert(names.length===4 && names.includes("U") && names.includes("ME") && names.filter(p => ["LA","LO","LU"].includes(p)).length===2,"Rozgrzewka pyta o "+names);
        const {places,level,phase} = await g.settle(), saved = g.saved(), missed = asked[0].target;
        assert(level===217 && phase==="build" && await page.textContent("#btnLevels")===corner,"Po rozgrzewce stoi plansza "+level);
        assert(saved.day===1 && saved.weak.join()===missed,"Dług po rozgrzewce: "+saved.weak+", a pomylona była "+missed);
        assert(JSON.stringify({...saved.progress[217].stats,heard:0})===JSON.stringify({...stats,heard:0}) && saved.hints[217]===1 && !(await page.isHidden("#btnHint")) && places.length,"Rozgrzewka ruszyła planszę: "+JSON.stringify(saved.progress[217]));
        assert(g.actions("level_start").length===1 && !g.actions("mistake").length && !g.wins().length && g.actions("warmup")[0].practice===true,"Dziennik rozgrzewki: "+g.events.actions.map(a => a.action));
        await board(g);
        assert(last(g).success && last(g).mistakes===1 && last(g).hints===1,"Plansza po rozgrzewce: "+JSON.stringify(last(g)));
        await g.close();
        const again = await open(g.saved(),"pion",1);
        assert(!(await again.look()).reads,"Druga rozgrzewka tego samego dnia");
        await again.close();
      },async () => {
        // Bez długu pyta o ostatnio poznane.
        const g = await open({level:217,completed:[213,214,216],day:3},"waski",4), warm = await warmup(g);
        assert(warm.map(a => a.target).filter(p => /^M/.test(p)).sort().join()==="MA,MO,MU" && warm.length===4,"Rozgrzewka bez długu: "+warm.map(a => a.target));
        assert(!g.saved().weak?.length,"Dobrze przeczytane sylaby są w długu: "+g.saved().weak);
        await g.close();
      },async () => {
        // Małe litery dziecko dopiero poznaje na planszach, więc także przed taką planszą rozgrzewka pokazuje wielkie.
        const g = await open({level:247,completed:range(FIRST,34),day:0},"pion",1), warm = await warmup(g);
        assert(warm.every(a => a.target===a.target.toUpperCase()),"Rozgrzewka przed planszą z małymi literami: "+warm.map(a => a.target));
        const {level,places} = await g.settle();
        assert(level===247 && places.some(b => b.text && b.text===b.text.toLowerCase()),"Po rozgrzewce stoi "+level+": "+places.map(b => b.text));
        await g.close();
      },...[{day:1},{completed:[213]},{day:undefined}].map(change => async () => {
        const g = await open({...old,...change},"poziom",1), now = await g.look();
        assert(now.level===217 && !now.reads,"Rozgrzewka mimo "+JSON.stringify(change));
        await g.close();
      })].map(run => run()));
    },
    // Rodziny 13, 17 i 20–24 kończą się napisem do przeczytania. Dochodzi on też na koniec planszy, którą dziecko zaczęło, zanim go dopisano.
    async endings() {
      const begun = {moves:7,hints:0,mistakes:0,seconds:60,queue:range(0,9),at:7,proven:range(0,7),returns:0};
      await Promise.all([254,264,272,274,276,278,280].map(async (nr,k) => {
        const g = await open({level:nr,completed:learned.filter(i => i!==nr),progress:k ? {} : {254:{step:0,stats:begun}}},Object.keys(phones)[k%3]), asked = await board(g);
        assert(asked.findIndex(a => a.reads)===asked.length-1 && (k || asked.length===3),"Plansza "+nr+" pyta: "+asked.map(a => a.target+(a.reads ? "?" : "")));
        assert(last(g).success && last(g).level===nr+1 && !g.saved().weak.length,"Plansza "+nr+" bez pomyłki: "+JSON.stringify(last(g)));
        await g.close();
      }));
    },
    // Pierwsze napisy do przeczytania: najwyżej stojący ptak leci do luki nad napisem. Dopóki żaden ptak nie był dotknięty,
    // dawny gest (wózek do stacji) niczego nie ocenia. Ptaki do wyboru różnią się tylko głosem.
    async gesture() {
      const g = await open({level:215,completed:[213,214]}), {page} = g;
      const flight = () => page.evaluate(() => Array.from({length:14},() => { frame(200);return look(); }).map(({birds,places}) => {
        const large = birds.filter(b => b.size>Math.max(...birds.map(o => o.size))*.6);
        return large.filter(b => !places.some(p => Math.abs(p.x-b.x)<2 && Math.abs(b.y-p.y-p.h/2)<p.h/2)).map(({x,y}) => ({x,y}));
      }));
      const shown = async ({places:[top,below],car}) => {
        const extra = (await flight()).flat();
        assert(extra.length>6 && extra.every(b => b.y<below.y+below.h/2+car.h*2 && b.x<=top.x+2) && Math.min(...extra.map(b => Math.hypot(b.x-top.x,b.y-top.y-top.h/2)))<top.w*.6
          && Math.min(...extra.map(b => Math.abs(b.x-car.x)))<car.w*.4,"Pokaz gestu: "+JSON.stringify({top,car,extra}));
      };
      for (let i=0;i<3;i++) await answer(g,right);
      let now = await g.settle();
      const sign = now.car.text;
      await shown(now);
      await g.heard();
      const ride = async k => { now = await g.look();await drive(g,now,now.places[k]);const after = await g.settle();return {after,said:await g.heard()}; };
      const {mistakes} = now, first = await ride(0);
      assert(first.said.length===1 && first.after.mistakes===mistakes && first.after.car.text===sign && Math.abs(first.after.car.x-now.car.x)<2,"Pierwszy przejazd wózka coś ocenia: "+first.said+", pomyłki "+first.after.mistakes);
      assert(!(await flight()).flat().length,"Pokaz gestu nie znika po dotknięciu");
      const songs = [];
      for (const b of now.places) { await g.finger(b);songs.push((await g.heard()).at(-1)); }
      const second = await ride(songs.findIndex(song => song!==sign));
      assert(second.after.mistakes===mistakes+1 && second.said.at(-1)===sign,"Drugi przejazd się nie liczy: "+second.said);
      assert(new Set((await g.look()).birds.sort((a,b) => b.size-a.size).slice(0,4).map(b => String(b.coat))).size===1,"Ptaki do wyboru różnią się piórami");
      // W następnych pytaniach lot też zaczyna najwyższy ptak, choć napis śpiewa inny.
      const singers = [];
      await answer(g,right);
      for (let i=0;i<3;i++) { await shown(await g.settle());singers.push((await answer(g,right)).good); }
      assert(singers.some(Boolean),"Zawsze śpiewał najwyższy ptak, więc nie wiadomo, skąd leci pokaz");
      await g.close();
      // Kto przeczytał już dwie plansze, gestu nie ogląda.
      const later = await open({level:225,completed:range(213,12)});
      while (!(await later.settle()).reads) await answer(later,right);
      now = await later.look();
      assert(now.birds.filter(b => b.size>Math.max(...now.birds.map(o => o.size))*.6).length===now.places.length,"Pokaz gestu wraca na trzeciej planszy z czytaniem");
      await later.close();
    },
    // Czworo dzieci gra silnikiem gry: bez pętli, zawsze coś nowego, a numer w rogu nie spada przez porażkę.
    async children() {
      const kinds = {"bezbłędne":[{},6],"myli raz":[{errors:1,ears:1},9],"myli dwa razy":[{errors:2,ears:2}],"myli zawsze":[{errors:1e9,ears:1e9}]};
      await Promise.all(Object.entries(kinds).map(async ([who,[plan,word]]) => {
        const g = await open(null), route = await g.page.evaluate(() => routes.syllables), path = await child(g.page,{count:60,...plan}), errors = [];
        const seen = new Set(), fresh = path.map(b => !seen.has(b.nr) && !!seen.add(b.nr));
        path.forEach((b,i) => {
          if (path.slice(i,i+12).filter(o => o.nr===b.nr).length>3) errors.push(b.nr+" jedzie więcej niż trzy razy w dwunastu planszach");
          if (i>1 && !fresh.slice(i-2,i+1).some(Boolean)) errors.push("trzy plansze bez niczego nowego: "+path.slice(i-2,i+1).map(o => o.nr));
          const was = path[i-1], at = route.indexOf(b.nr);
          if (was && !was.won && at>=0 && at<route.indexOf(was.nr)) errors.push("po nieudanej "+was.nr+" numer spada do "+b.nr);
        });
        const first = path.findIndex(b => !families.includes(b.nr))+1;
        if (word && !(first && first<=word)) errors.push("pierwsze słowo jest "+first+". planszą");
        assert(!errors.length,who+": "+[...new Set(errors)].slice(0,4).join("; ")+" | "+path.map(b => b.nr+(b.won ? "" : "✗")).join(" "));
        await g.close();
      }));
    },
    // Kolejność: kto czyta, ma bilet najwyżej jako trzydziesty, a kto się myli, jedzie dalej po kolei.
    async route() {
      // Rozdział biletów wnosi jedną nowość: czeka na trzy plansze poprzedniego, a małe litery najpierw jadą w rodzinach sylab.
      const gentle = (levels,path) => path.forEach((nr,i) => {
        const {chapter} = levels[nr][0], before = path.slice(0,i).map(b => levels[b][0]);
        if (chapter) assert(before.filter(t => t.chapter===chapter-1).length>2,"Bilet "+nr+" z rozdziału "+(chapter+1)+" jedzie "+(i+1)+"., przed trzema planszami poprzedniego rozdziału");
        if (chapter>1) assert(before.filter(t => t.asks?.every(a => a.goal===a.goal.toLowerCase())).length>1,"Bilet "+nr+" ma małe litery, zanim pokazały je rodziny sylab");
      });
      await Promise.all([async () => {
        const g = await open(null), levels = await g.page.evaluate(() => LEVELS);
        gentle(levels,await travel(g,120,Object.fromEntries(levels.map((_,nr) => [nr,[1]]))));
        await g.close();
      },async () => {
        const g = await open(null), levels = await g.page.evaluate(() => LEVELS), cut = new Map(await g.page.evaluate(() => [...cuts]));
        const path = await travel(g,278), ticket = path.findIndex(nr => levels[nr][0].tickets)+1;
        assert(ticket && ticket<=30,"Kto czyta bez błędu, ma pierwszy bilet jako "+ticket+". planszę");
        assert(new Set(path).size===278,"Droga bez błędów powtarza plansze: "+(278-new Set(path).size));
        const signs = path.slice(0,ticket).flatMap(nr => levels[nr][0].asks || []).filter(a => a.read).length;
        assert(signs>=4,"Kto się nie myli, przed pierwszym biletem czyta w rodzinach tylko "+signs+" napisy");
        gentle(levels,path);
        const count = new Map();
        for (const nr of path) for (const t of levels[nr]) {
          // Po kolei [sylaba, czy trzeba ją przeczytać po cichu].
          const parts = t.asks ? t.asks.map(a => [a.goal.toUpperCase(),a.read])
            : t.tickets ? t.tickets.flat().flatMap(w => cut.get(w) || [w]).map(part => [part,true])
            : t.parts.filter((_,k) => !t.given?.[k]).map(part => [part,!!(t.given || t.cars)]);
          const early = parts.filter(([part,silent],k) => silent && !((count.get(part) || 0)+parts.slice(0,k).filter(p => p[0]===part).length>=4));
          assert(!early.length,"Plansza "+nr+" każe czytać "+early.map(p => p[0])+" przed czterema ćwiczeniami");
          for (const [part] of parts) count.set(part,(count.get(part) || 0)+1);
        }
        await g.close();
      },async () => {
        // 216 i 217 czysto: reszta rodziny M czeka na koniec. Kto się myli, spotka ją w kolejności trasy.
        const g = await open({level:216,completed:range(213,3)}), path = await travel(g,8);
        assert(path.join()==="216,220,281,217,221,223,226,282","Dwie czyste plansze rodziny nie odkładają reszty: "+path);
        await g.close();
        const slow = await open({level:216,completed:range(213,3)}), way = await travel(slow,8,{216:[1],220:[2]});
        assert(way.join()==="216,220,281,217,221,218,223,226","Kto się myli, nie jedzie po kolei: "+way);
        await slow.close();
      },async () => {
        // Cicha stacja czeka, dopóki sylaba jej słowa jest w długu.
        const ways = await Promise.all([[],["LA"]].map(async weak => {
          const g = await open({level:225,completed:range(213,12).concat(226,227,281,282),weak}), path = await travel(g,2);
          await g.close();
          return path.join();
        }));
        assert(ways.join(" i ")==="225,288 i 225,228","Cicha stacja bez długu i z długiem: "+ways.join(" i "));
      },async () => {
        // Bez zaliczenia: od razu krótka wersja, a po nieudanej krótkiej wraca po 3, po 6 i co 10 innych planszach.
        const g = await open({level:288,completed:range(213,10).concat(281,282)}), lost = [4,["LAMA"]], path = [];
        for (let i=0;i<5;i++) { path.push(...await travel(g,1,{288:lost}));while (await g.page.evaluate(() => level)!==288) path.push(...await travel(g,1)); }
        const at = path.flatMap((nr,i) => nr===288 ? [i] : []);
        assert(at.map((n,i) => n-(at[i-1] ?? 0)-1).slice(1).join()==="0,3,6,10","Nieudana plansza wraca po "+at+": "+path);
        await g.close();
      }].map(run => run()));
    },

    // Zapisy sprzed rodzin: nic nie znika, a gra otwiera najniższą niezaliczoną planszę.
    async saves() {
      const midway = {level:35,courseSig:"stary",hints:{0:2,17:1,35:1},hintsAtWin:{0:2},lang:"pl",
        progress:{35:{step:1,stats:{moves:3,hints:1,mistakes:2,seconds:40}}}};
      const olds = [
        [{...midway,completed:[0,1,2,17,18,19,20,21]},FIRST],
        [{...midway,completed:oldRoute,level:3},FIRST],
        [{...midway,completed:[...oldRoute,3,4,12,...range(49,10),...range(73,12)],clean:[73,74,75],level:85},FIRST]
      ];
      await Promise.all(olds.map(async ([old,expected],k) => {
        const g = await open(old,["pion","poziom","waski"][k]), now = await g.look(), saved = g.saved();
        assert(now.level===expected,"Stary zapis nr "+(k+1)+" otwiera planszę "+now.level+" zamiast "+expected);
        assert(saved.completed.join()===old.completed.join() && saved.hints[0]===2 && saved.hints[17]===1 && saved.hintsAtWin[0]===2
          && JSON.stringify(saved.progress[35])===JSON.stringify(old.progress[35]) && (saved.clean || []).join()===(old.clean || []).join(),"Stary zapis nr "+(k+1)+" coś stracił: "+JSON.stringify(saved));
        assert(Object.keys(saved).every(key => key in old),"Zapis dostał nowe pola: "+Object.keys(saved).filter(key => !(key in old)));
        await g.page.tap("#btnLevels");
        const {tiles,done} = await g.page.evaluate(() => ({tiles:document.querySelectorAll("#pickerGrid button").length,done:document.querySelectorAll("#pickerGrid .done").length}));
        assert(tiles===114 && done===old.completed.filter(i => oldRoute.includes(i)).length,"Lista stacji: "+done+" zaliczonych z "+tiles);
        // Zaczęta cicha stacja jedzie dalej od drugiego słowa, z tą samą zużytą żarówką.
        await g.page.tap('#pickerGrid [data-station="35"]');
        const back = await g.settle();
        assert(back.level===35 && back.step===1 && await g.page.evaluate(() => stats.hints)===1,"Zaczęta stacja: "+back.step);
        if (!k) { await play(g);assert(last(g).success && last(g).hints===1,"Dokończona stara stacja: "+JSON.stringify(last(g))); }
        await g.close();
      }));
    },

    // Zapis z poprzedniej wersji: zaczęta plansza jedzie dalej od tego samego pytania, a nieudana (z sylabami, nie słowami) wraca krótka.
    async lastVersion() {
      const stats = {moves:5,hints:1,mistakes:1,seconds:40,queue:[0,1,2,3,4,5,6,7,8],at:6,proven:[0,1,2,3,4,5],returns:0};
      const old = {level:217,completed:[...range(213,4),...range(220,5),226,281,282],clean:[213,214],back:[[288,1,["LA","MA"]]],courseSig:"stary",
        hints:{217:1,288:1},hintsAtWin:{213:0},progress:{217:{step:0,stats}},lang:"pl"};
      const g = await open(old), {page} = g, saved = g.saved();
      assert((await g.look()).level===217 && saved.completed.join()===old.completed.join() && saved.clean.join()==="213,214" && saved.back.length===1 && saved.hints[288]===1,"Zapis z poprzedniej wersji: "+JSON.stringify(saved));
      assert(Object.keys(saved).every(key => key in old),"Zapis dostał nowe pola: "+Object.keys(saved).filter(key => !(key in old)));
      assert((await board(g)).length===3 && last(g).success && last(g).hints===1,"Zaczęta plansza nie jedzie dalej: "+JSON.stringify(last(g)));
      const now = await next(g);
      assert(now.level===288 && now.places && await page.evaluate(() => stats.hints)===1,"Zamiast krótkiej 288 jedzie "+now.level);
      brief(await board(g),"288 z dawnego zapisu");
      const left = [];
      while (!await over(g)) { await next(g);left.push(await page.evaluate(() => task.word));await attempt(g,true);await g.settle(); }
      assert(left.includes("LAMA") && left.length<4 && last(g).success,"Krótka wersja z dawnego zapisu: "+left);
      await g.close();
      // Plansza zaczęta dalej niż pierwsza luka nowej trasy czeka ze swoim postępem, aż droga do niej dojdzie.
      const far = await open({level:219,completed:range(213,6),courseSig:"stary",progress:{219:{step:0,stats:{...stats,queue:range(0,6),at:4,proven:range(0,4)}}}},"waski"), way = await travel(far,6);
      assert(way.join()==="220,281,221,223,226,282" && (await board(far)).length===2 && last(far).level===220 && last(far).success,"Plansza 219 zaczęta przed zmianą trasy: "+way+", "+JSON.stringify(last(far)));
      await far.close();
    },

    // Żarówka: dwa razy na planszę, także po „od nowa” i po ponownym otwarciu. Nie wykonuje ruchu, a pytanie z nią wraca.
    async bulb() {
      const g = await open({level:218,completed:range(213,5)}), {page} = g;
      await g.heard();
      for (const used of [1,2]) {
        await page.tap("#btnHint");
        const now = await g.settle(), said = await g.heard();
        assert(said.slice().sort().join()===now.places.map(b => b.text).sort().join(),"Żarówka mówi "+said+" zamiast wszystkich tablic");
        assert(now.car.x<now.places[0].x-now.car.w && await page.evaluate(() => stats.hints)===used,"Żarówka ruszyła wagon albo się nie liczy");
      }
      const spent = async g => {
        await g.heard();
        await g.page.tap("#btnHint");await g.settle();
        return !(await g.heard()).some(text => text.length<4) && (await g.page.textContent("#btnHint")).includes("0");
      };
      await page.tap("#btnReset");await g.settle();
      assert(await spent(g),"„Od nowa” odnawia żarówkę");
      const saved = g.saved();
      await g.close();
      const later = await open(saved);
      assert(await spent(later),"Ponowne otwarcie odnawia żarówkę");
      const asked = await board(later);
      assert(asked.map(a => a.target).filter(t => t===asked[0].target).length===2,"Pytanie z żarówką nie wróciło");
      assert(last(later).success && last(later).hints===2,"Żarówka w dzienniku: "+JSON.stringify(last(later)));
      await later.close();
    },

    // Trzy ekrany i obrót w trakcie: cele są duże, nie nachodzą na siebie i mieszczą się na planszy.
    async screens() {
      const fits = (now,where) => {
        const boxes = [...now.places,now.car,...(now.turn ? [now.turn] : [])], {screen} = now;
        const bad = boxes.filter((b,i) => b.w<44 || b.h<44 || b.x-b.w/2<-1 || b.x+b.w/2>screen.w+1 || b.y-b.h/2<screen.y-screen.h/2-1 || b.y+b.h/2>screen.y+screen.h/2+1
          || boxes.some((o,j) => j>i && Math.abs(b.x-o.x)<(b.w+o.w)/2-1 && Math.abs(b.y-o.y)<(b.h+o.h)/2-1));
        assert(!bad.length,where+": za małe, nachodzą albo wystają "+JSON.stringify(bad));
        assert(now.places.every(b => b.text || now.reads),where+": pusta tablica");
      };
      await Promise.all(Object.entries(phones).flatMap(([phone,[width,height]]) => [218,219,277].map(async nr => {
        const g = await open({level:nr,completed:learned.filter(i => i!==nr)},phone);
        while (!(await g.settle()).places[1]) await answer(g,right);
        fits(await g.look(),nr+" "+phone);
        // Klatka narysowana w połowie obrotu: ekran jest już szeroki, a tory jeszcze stare. Błąd w niej zatrzymałby grę.
        await g.page.evaluate(() => addEventListener("resize",() => frame(0),{once:true}));
        await turnPhone(g,[height,width]);
        fits(await g.settle(),nr+" "+phone+" po obrocie");
        await board(g);
        assert(last(g).success && last(g).mistakes===0,"Po obrocie: "+JSON.stringify(last(g)));
        await g.close();
      })));
    }
  };
  // Po kilka stron naraz: przy trzydziestu przeglądarka gubi dźwięk.
  const groups = [["tables","recordings","listening","bulb","saves"],["reading","words"],["repair","repairWords","owing"],["morning","gesture","lastVersion","route"],["children"],["screens","endings"]];
  const only = process.env.FAMILIES_PART?.split(",") ?? groups.flat(), failed = [];
  assert(only.every(name => checks[name]),"Nie ma takiej części testu: "+only);
  for (const group of groups) await Promise.all(group.filter(name => only.includes(name)).map(async name => {
    try { await checks[name](); } catch (e) { failed.push("• "+name+": "+e.message.split("\n")[0]); }
  }));
  assert(!failed.length,"\n"+failed.join("\n"));
  return "68 plansz rodzin, 8 nowych stacji, słowa przeczytane przez pociąg wracają";
}
