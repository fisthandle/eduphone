// Waga, serie z ramką dziesiątki: sześćdziesiąt zadań między poziomami 4 i 6.
// Sprawdza trasę, zapis, to, co widać na szalach, i to, że zgadywanie niczego nie zalicza.
const GAME = "waga-z-klockami";
const SIZES = [{width:411,height:840},{width:360,height:740},{width:840,height:385}];
const add = values => values.reduce((a,b) => a+b,0);

// Najmniejszy zestaw klocków z tacy, który waży tyle, ile brakuje.
function solve(tray, need) {
  const sets = Array.from({length:2**tray.length-1},(_,m) => tray.map((_,i) => i).filter(i => m+1>>i&1));
  return sets.filter(set => add(set.map(i => tray[i]))===need).sort((a,b) => a.length-b.length)[0];
}

// Zadanie tak, jak je widać: działanie nad wagą, klocki na tacy i numer na przycisku.
function read() {
  const text = document.getElementById("formula").textContent, [left,right] = text.split(/⚖|[=<>]/u);
  const numbers = s => (s?.match(/\d+/g) || []).map(Number);
  const tray = [...document.querySelectorAll("#tray canvas")].map(c => Number(c.dataset.value));
  const button = document.getElementById("levelBtn").textContent, base = numbers(right)[0] || 0;
  return {left:numbers(left), base, tray, need:numbers(left).reduce((a,b) => a+b,0)-base, cover:text.includes("?"),
    number:Number(button.match(/\d+/)), frame:!button.includes("/20")};
}

// Odczyt z obrazu, nie ze zmiennych gry: ile kostek i pustych kółek stoi na każdej szali, rzędami od góry.
function look() {
  const {width:w, height:h} = board, k = w/board.clientWidth, {data} = board.getContext("2d").getImageData(0,0,w,h);
  const cx = w/2, cy = pivotY*k, dial = Math.min(H*.2,W*.18)*k*1.12, kind = new Uint8Array(w*h), found = [], stack = [];
  // Złote, jasne i ciemne kostki, a na końcu biel pustego kółka.
  const paints = [[255,211,83],[255,220,152],[210,147,90],[255,246,216]], names = ["złote","kostki","kostki","kółka"];
  const far = (i,[r,g,b]) => Math.abs(data[i]-r)+Math.abs(data[i+1]-g)+Math.abs(data[i+2]-b);
  for (let y=1; y<h-1; y++) for (let x=1; x<w-1; x++) {
    if (data[4*(y*w+x)]>171 && Math.hypot(x-cx,y-cy)>dial) kind[y*w+x] = paints.findIndex((p,n) => far(4*(y*w+x),p)<(n<3 ? 38 : 25))+1;
  }
  for (let start=0; start<kind.length; start++) {
    const type = kind[start], paint = paints[type-1];
    if (!type) continue;
    let left = w, right = 0, top = h, bottom = 0;
    kind[start] = 0;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop(), x = p%w, y = (p-x)/w;
      left = Math.min(left,x); right = Math.max(right,x); top = Math.min(top,y); bottom = Math.max(bottom,y);
      for (const q of [p-w-1,p-w,p-w+1,p-1,p+1,p+w-1,p+w,p+w+1]) if (kind[q]===type) { kind[q] = 0; stack.push(q); }
    }
    const wide = (right-left+1)/k, high = (bottom-top+1)/k;
    if (wide<10 || wide>40 || Math.abs(wide-high)>3.5) continue; // mniejsze są nity
    // Kółko to domknięty pierścień. Kostka ma kropkę w środku i jednobarwne lico, a klocek z cyfrą ma w tym kolorze słoje.
    const at = (x,y) => 4*(Math.round(top+(bottom-top)*y)*w+Math.round(left+(right-left)*x)), corner = at(.2,.2), other = at(.8,.2);
    const edge = type===4 ? [at(.5,.04),at(.5,.96),at(.04,.5),at(.96,.5)] : [corner,other];
    if (far(at(.5,.5),paint)<60 || edge.some(i => far(i,paint)>38) || type<4 && far(corner,data.subarray(other,other+3))>3) continue;
    found.push({what:names[type-1],x:(left+right)/2/k,y:(top+bottom)/2/k,size:wide});
  }
  const pan = side => {
    const mine = found.filter(o => (o.x>W/2)===(side>0)), rows = [];
    for (const o of mine.sort((a,b) => a.y-b.y)) {
      if (rows.length && o.y-rows.at(-1)[0].y<6) rows.at(-1).push(o);
      else rows.push([o]);
    }
    const count = what => mine.filter(o => o.what===what).length;
    return {gold:count("złote"),cubes:count("kostki"),rings:count("kółka"),rows:rows.map(row => row.length)};
  };
  return {left:pan(-1),right:pan(1),smallest:Math.min(99,...found.map(o => o.size))};
}

// Zatrzymuje kołysanie i opadanie kostek, żeby obraz był gotowy od razu.
function still() {
  angle = visualGoal; velocity = 0;
  for (const p of swing) p.a = p.v = 0;
  shownAt = [-9999,-9999]; born.fill(-9999); veilAt = -9999;
  draw(performance.now());
}

export async function tenframeFlow(browser, {attachKidsEnv, startGame, assert}) {
  const problems = [], expect = (ok, text) => { if (!ok) problems.push(text); };

  // Czas gry stoi i rusza tylko na polecenie, więc zajęty komputer nie zmienia „szybko” w „wolno”.
  async function open(state, size = SIZES[0], scale = 1, luck = 7) {
    const ctx = await browser.newContext({viewport:size,deviceScaleFactor:scale,hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    page.setDefaultTimeout(60000);
    await page.addInitScript(seed => {
      Math.random = () => (seed = seed*48271%2147483647)/2147483647; // te same zadania przy każdym uruchomieniu
      const {getContext} = HTMLCanvasElement.prototype;
      HTMLCanvasElement.prototype.getContext = function(kind) { return getContext.call(this,kind,{willReadFrequently:true}); };
    },luck);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:0});
    await page.clock.pauseAt(3600000); // z zapasem, bo do tej chwili zegar jeszcze idzie
    await page.goto("https://kids.local/"+GAME+"/index.html",{waitUntil:"load"});
    await startGame(page);
    await page.clock.runFor(50); // pierwsza klatka: dopiero po niej gra wie, gdzie są szale
    const saved = () => JSON.parse(stateBox.raw), said = () => events.speaks.concat(events.speakSeqs.flat()).map(s => s.text);
    const close = async () => { expect(!events.pageErrors.length,"Błąd JS: "+events.pageErrors); await ctx.close(); };
    return {page, events, saved, said, close, read:() => page.evaluate(read)};
  }
  const tile = (page, i) => page.locator("#tray .tile").nth(i).tap();
  const clear = async page => { while (await page.isEnabled("#undoBtn")) await page.tap("#undoBtn"); };

  // Jedno zadanie palcem: wrong nietrafionych „Sprawdź!” co gap ms, potem dobra odpowiedź po ms od początku.
  async function play(g, {ms = 3000, wrong = 0, gap = 6000} = {}) {
    const {page} = g, task = await g.read(), misses = task.tray.map((_,i) => i).filter(i => task.tray[i]!==task.need);
    for (let n=0; n<wrong; n++) {
      await clear(page);
      await tile(page,misses[n%misses.length]);
      await page.clock.fastForward(gap);
      await page.tap("#weighBtn");
    }
    await clear(page);
    await page.clock.fastForward(ms);
    for (const i of solve(task.tray,task.need)) await tile(page,i);
    if (await page.isVisible("#weighBtn")) await page.tap("#weighBtn");
    await page.waitForSelector("#status.ok",{state:"attached"});
    await next(g);
    return task;
  }
  async function next({page}) {
    await page.clock.fastForward(2100);
    if (await page.isVisible("#againBtn")) await page.tap("#againBtn");
  }
  const place = t => t.frame ? "ramka "+t.number : "poziom "+t.number;

  // Cała trasa dziecka, które umie: rozgrzewka, dwie serie, poziom 5, trzecia seria i poziom 6.
  async function route() {
    const g = await open({skill:5,curLevel:5,maxUnlocked:4,manualLevel:0,practiceWins:{4:0},variants:{}}), seen = [];
    await play(g);
    const first = await g.read();
    expect(first.frame && first.number===1,"Po rozgrzewce przed poziomem 5 powinno przyjść pierwsze zadanie z ramką dziesiątki, a jest "+place(first));
    if (!first.frame) return g.close();
    while (seen.length<40 && seen.at(-1)!=="poziom 6") seen.push(place(await play(g)));
    const boards = [0,1,2,3,4,5,6].flatMap(b => ["ramka "+(b*5+1),"ramka "+(b*5+2)]);
    const last = [7,8,9,10,11].flatMap(b => ["ramka "+(b*5+1),"ramka "+(b*5+2)]);
    // Między poziomami Auto wtrąca czasem powtórkę niższego.
    expect(""+seen.filter(p => !/poziom [34]/.test(p))===""+[...boards,"poziom 5","poziom 5",...last,"poziom 6"],"Dwa szybkie, bezbłędne zadania mają przenosić na następną planszę, a dwie serie stoją przed poziomem 5 i jedna przed 6. Było: "+seen.join(", "));
    const starts = g.events.actions.filter(a => a.action==="level_start").map(a => JSON.parse(a.detail)).filter(d => d.track);
    expect(starts.length===24 && starts.every(d => d.track==="ramka" && d.level===20+Math.ceil(d.step/5) && d.scored),"Zapis dla rodzica powinien mieć trasę, numer zadania i planszę 21–32: "+JSON.stringify(starts[0]));
    const goals = ["Ile brakuje po prawej stronie?","Ile brakuje do dziesięciu?","Ile kostek jest pod chustką?"].map(text => g.said().filter(s => s===text).length);
    expect(""+goals==="1,1,1","Pytanie każdej serii pada raz, na jej początku, a padło: "+goals);
    expect(g.saved().maxUnlocked===5 && g.saved().skill===6,"Numery plansz z ramką nie mogą odblokować poziomów: "+g.saved().maxUnlocked);
    await g.close();
  }

  // Zapis sprzed tych serii. W Auto także dziecko z dalszego poziomu dostaje po rozgrzewce zaległe ramki, a jego poziom zostaje.
  // Z poziomu 5 wybranego ręcznie pierwsza ramka przychodzi po jednej wygranej, a z 8 nadal idzie się na 9.
  // Poziom z listy ponad własny (7 przy piątym) nie zostaje na następną wizytę, bo omija ramki.
  async function oldSave() {
    const saves = [[0,9,"poziom 8","ramka 1"],[5,6,"poziom 5","ramka 1"],[8,8,"poziom 8","poziom 9"],[7,5,"poziom 4","ramka 1"]];
    for (const [manualLevel,skill,...way] of saves) {
      const g = await open({manualLevel,skill,curLevel:skill,maxUnlocked:skill-1,practiceWins:{},variants:{}});
      const seen = [place(await play(g)),place(await g.read())];
      expect(""+seen===""+way && g.saved().skill===skill,"Stary zapis z poziomu "+(manualLevel || skill+" w Auto")+" powinien prowadzić "+way.join(" → ")+", a prowadzi "+seen.join(" → ")+", zapisany poziom "+g.saved().skill);
      await g.close();
    }
  }

  // Wolno i bez błędów: numer rośnie o jeden.
  async function calm() {
    const g = await open({manualLevel:23,skill:5,practiceWins:{},frame:{next:[10,15,35],at:10}}), seen = [];
    for (let i=0; i<5; i++) seen.push(place(await play(g,{ms:20000})));
    seen.push(place(await g.read()));
    expect(""+seen===""+[11,12,13,14,15,16].map(n => "ramka "+n),"Spokojne dziecko idzie po jednym zadaniu, było: "+seen.join(", "));
    await g.close();
  }

  // Przyspieszenie od poziomu 2: dwa szybkie zadania albo trzy spokojne.
  async function faster() {
    for (const [ms,wins] of [[3000,2],[20000,3]]) {
      const g = await open({manualLevel:2,skill:2,practiceWins:{},variants:{}});
      for (let i=0; i<wins; i++) expect(place(await play(g,{ms}))==="poziom 2","Poziom 2 skończył się za wcześnie, po "+i+" zadaniach co "+ms/1000+" s");
      const now = place(await g.read());
      expect(now==="poziom 3","Po "+wins+" zadaniach z poziomu 2 co "+ms/1000+" s ma być poziom 3, a jest "+now);
      await g.close();
    }
  }

  // Długa wizyta: dwie całe serie bez powtórzonego działania, a sąsiednie zadania różnią się brakującą częścią.
  async function visit() {
    const g = await open({manualLevel:21,skill:5,practiceWins:{},frame:{next:[0,15,35],at:0}}), seen = new Map();
    for (let number=1, before; number<=35; number++) {
      const now = await play(g,{ms:20000,wrong:number%4 ? 0 : 1}), name = [...now.left].sort().join(" + ")+" i "+now.base;
      expect(place(now)==="ramka "+number,"Po zadaniu "+(number-1)+" ma być "+number+", jest "+place(now));
      expect(now.need!==before?.need,"Dwa sąsiednie zadania mają tę samą brakującą część: "+JSON.stringify([before,now]));
      expect(!seen.has(name),"W jednej wizycie wróciło to samo działanie, "+name+": numery "+seen.get(name)+" i "+number);
      seen.set(name,number);
      before = now;
    }
    await g.close();
  }

  // Dwie pomyłki: następne zadanie ma mniejszą brakującą część i numer o jeden niższy. Jedna pomyłka niczego nie cofa.
  async function easier() {
    const g = await open({manualLevel:30,skill:6,practiceWins:{},frame:{next:[15,35,49],at:49}}), seen = new Set();
    for (let i=0, before; i<14; i++) {
      const wrong = [2,0,3,1,2][i%5], now = await play(g,{ms:20000,wrong}), name = [...now.left].sort()+" "+now.base;
      if (before) {
        const down = before.wrong>1;
        expect(now.number===before.number+(down ? -1 : 1),"Po "+before.wrong+" pomyłkach w zadaniu "+before.number+" jest "+now.number);
        expect(down ? now.need<before.need : now.need!==before.need,"Po "+before.wrong+" pomyłkach brakowało "+before.need+", a teraz brakuje "+now.need);
      }
      expect(!seen.has(name),"Po pomyłkach wróciło to samo działanie: "+name);
      seen.add(name);
      before = {...now,wrong};
    }
    await g.close();
  }

  // Przerwane zadanie wraca takie samo, razem z liczbą pomyłek. Rozwiązane nie wraca.
  async function comeBack() {
    let g = await open({manualLevel:0,skill:7,maxUnlocked:6,practiceWins:{},hintsByLevel:{4:2},frame:{next:[15,24,35],at:24}});
    const before = await g.read();
    await tile(g.page,before.tray.findIndex(v => v!==before.need));
    await g.page.tap("#weighBtn");
    const save = g.saved();
    await g.close();
    g = await open(save,SIZES[0],1,1234567); // inne losy: to samo zadanie może oddać tylko zapis
    const after = await g.read();
    expect(JSON.stringify(after)===JSON.stringify(before),"Przerwane zadanie wróciło inne: było "+JSON.stringify(before)+", jest "+JSON.stringify(after));
    await play(g,{ms:20000,wrong:1});
    const now = await g.read();
    expect(now.number<=before.number,"Pomyłka sprzed wyjścia i pomyłka po powrocie to razem dwie, więc numer nie rośnie: "+before.number+" i "+now.number);
    expect(g.saved().skill===7 && g.saved().maxUnlocked===6 && g.saved().hintsByLevel[4]===2,"Serie zmieniły stary zapis: "+JSON.stringify(g.saved()));
    // Wyjście w chwili wygranej: następnym razem jest już kolejny numer.
    await g.page.clock.fastForward(20000);
    for (const i of solve(now.tray,now.need)) await tile(g.page,i);
    await g.page.tap("#weighBtn");
    const won = g.saved();
    await g.close();
    g = await open(won);
    expect((await g.read()).number===now.number+1,"Rozwiązane zadanie wróciło po ponownym wejściu");
    await g.close();
  }

  // Trzy „Sprawdź!” w kilka sekund: zamiast czwartego łatwiejsze zadanie. Te same pomyłki bez pośpiechu niczego nie przerywają.
  async function guessing() {
    const cases = [
      ["ramka 13",{manualLevel:23,frame:{next:[12,15,35],at:12}},"ramka 10"],
      ["ramka 1",{manualLevel:21,frame:{next:[0,15,35],at:0}},"poziom 4"],
      ["ramka 36",{manualLevel:28,frame:{next:[15,35,35],at:35}},"ramka 31"],
      ["poziom 5",{manualLevel:5,frame:{next:[15,35,60]}},"ramka 31"],
      ["poziom 6",{manualLevel:0,skill:6,frame:{next:[15,35,60]}},"ramka 56"],
      ["poziom 8",{manualLevel:8,skill:8,frame:{next:[0,15,35]}},"poziom 7"]
    ];
    await Promise.all([0,1,2].map(async lane => {
      for (const [from,state,to] of cases.filter((_,i) => i%3===lane)) for (const quick of [true,false]) {
        const g = await open({skill:5,maxUnlocked:7,practiceWins:{},variants:{},...state}), {page} = g;
        if (from==="poziom 6") { await play(g); await page.evaluate(() => start(6)); }
        const task = await g.read();
        expect(place(task)===from,"Zły początek: "+place(task)+" zamiast "+from);
        for (let n=0; n<3; n++) {
          await clear(page);
          const wrong = task.tray.map((_,i) => i).filter(i => task.tray[i]!==task.need);
          await tile(page,wrong[n%wrong.length]);
          await page.clock.fastForward(quick ? 2500 : 7000);
          await page.tap("#weighBtn");
        }
        const ended = await page.isDisabled("#resetBtn");
        await page.clock.fastForward(1500);
        const now = await g.read();
        if (quick) {
          expect(ended && place(now)===to,from+": po trzech szybkich pomyłkach ma przyjść "+to+", a jest "+place(now));
          expect(!g.events.levels.at(-1).success && g.events.levels.at(-1).mistakes===3,from+": przerwane zadanie nie jest zapisane jako nieudane");
          expect(!await page.locator("[data-kids-exit]").count() && !g.said().includes("Ta plansza może poczekać. Możesz wybrać inną."),
            from+": gra sama dała łatwiejsze zadanie, a wyjście z planszy nadal pulsuje albo mówi");
          if (from!=="poziom 8" && now.frame) expect(now.need<task.need || task.need===1,from+": łatwiejsze zadanie ma mniejszą brakującą część, było "+task.need+", jest "+now.need);
        } else if (state.manualLevel) expect(!ended && place(now)===from,from+": trzy spokojne pomyłki przerwały zadanie");
        if (quick && from==="poziom 8") {
          await play(g);
          expect(place(await g.read())==="poziom 8","Po jednym łatwiejszym zadaniu dziecko ma wrócić na poziom 8");
        }
        await g.close();
      }
    }));
  }

  // Każdy z sześćdziesięciu numerów palcem, po dwadzieścia na układ ekranu: liczby z obrazu, nietrafiona próba, wygrana.
  async function everyNumber() {
    let shown = 0, smallest = 99;
    await Promise.all(SIZES.map(async (size,lane) => {
      const g = await open({manualLevel:0,skill:5,practiceWins:{},frame:{next:[0,15,35],at:lane}},size,2), {page} = g;
      for (let number=lane+1; number<=60; number+=3) {
        await page.evaluate(at => startFrame({at,nr:at,seed:at+1,task:build(at,at+1)}),number-1);
        const t = await g.read(), total = add(t.left), wrong = t.tray.filter(v => v!==t.need).sort((a,b) => Math.abs(a-t.need)-Math.abs(b-t.need))[0];
        const name = `ramka ${number} (${t.left.join(" + ")} i ${t.base}, na tacy ${t.tray})`, see = () => page.evaluate(`(${still})(), (${look})()`);
        expect(t.number===number,"Na przycisku ma być numer "+number+", jest "+t.number);

        // Przed próbą: tyle kostek, ile mówi działanie, a brakującej liczby nie ma nigdzie i nic jej nie mierzy.
        let now = await see();
        const parked = await page.evaluate(() => [angle,visualGoal]), text = await page.evaluate(() => formula.textContent.split(/⚖|=/u)[1]+status.textContent+chapter.textContent.replace(/\d\/6/,""));
        expect([0,total].includes(now.left.cubes) && [0,t.base].includes(now.right.gold),name+": na regalikach stoi "+now.left.cubes+" i "+now.right.gold+" kostek");
        expect(!now.left.rings && !now.right.rings && !now.right.cubes,name+": przed „Sprawdź!” widać, ile brakuje");
        for (const [side,n] of [["left",now.left.cubes],["right",now.right.gold]]) {
          if (n) expect(""+now[side].rows===""+(n>5 ? [5,n-5] : [n]),name+": kostki mają stać w rzędach po pięć, stoją "+now[side].rows);
        }
        expect(!(text.match(/\d+/g) || []).some(n => +n===t.need && t.need!==t.base),name+": brakująca liczba jest napisana: "+text);

        await tile(page,t.tray.indexOf(wrong));
        now = await see();
        expect(!now.left.rings && !now.right.rings && ""+await page.evaluate(() => [angle,visualGoal])===""+parked,name+": waga zdradza wynik przed „Sprawdź!”");
        await page.tap("#weighBtn");
        now = await see();
        const miss = wrong-t.need, light = miss<0 ? "right" : "left", heavy = miss<0 ? "left" : "right";
        expect(now[light].rings===Math.abs(miss) && !now[heavy].rings,name+": po klocku "+wrong+" brakuje "+Math.abs(miss)+", a kółek jest "+now.left.rings+" z lewej i "+now.right.rings+" z prawej");
        expect(now.left.cubes===total && now.right.gold===t.base && now.right.cubes===wrong,name+": po „Sprawdź!” na regalikach stoi "+JSON.stringify(now));
        expect(await page.evaluate(() => Math.sign(visualGoal))===Math.sign(miss),name+": szala przechyla się w złą stronę");
        smallest = Math.min(smallest,now.smallest);

        await clear(page);
        for (const i of solve(t.tray,t.need)) await tile(page,i);
        await page.tap("#weighBtn");
        now = await see();
        const win = g.events.levels.at(-1);
        expect(win?.success && win.level===20+Math.ceil(number/5) && win.mistakes===1,name+": nie zaliczono, "+JSON.stringify(win));
        expect(now.left.cubes===total && now.right.gold+now.right.cubes===total && !now.left.rings && !now.right.rings,name+": po wygranej strony nie są równe: "+JSON.stringify(now));
        shown++;
      }
      // W Auto przycisk poziomu ma najdłuższy napis. Każdy przycisk jest na ekranie, ma co najmniej 44 px i nie leży pod systemową strzałką.
      const wrong = await page.evaluate(() => [...document.querySelectorAll("main button")].filter(b => {
        const r = b.getBoundingClientRect();
        return r.left<0 || r.right>innerWidth || r.bottom>innerHeight || r.width<43.9 || r.height<43.9 || r.left<68 && r.top<56;
      }).map(b => b.id || b.className));
      expect((await page.textContent("#levelBtn")).includes("✦") && !wrong.length,size.width+"×"+size.height+": przyciski poza ekranem, za małe albo pod strzałką: "+wrong);
      await g.close();
    }));
    expect(shown===60,"Zagrano "+shown+" z 60 zadań");
    expect(smallest>=14,"Najmniejsza kostka albo kółko ma "+smallest+" px");
  }

  // Zgadywanie: dokładanie po jednym i sprawdzanie, po kolei, od najmniejszego i od największego. Po dwóch próbach zadanie nie może być zaliczone.
  async function blind() {
    const g = await open({manualLevel:21,skill:5,practiceWins:{},frame:{next:[0,15,35],at:0}});
    const lucky = await g.page.evaluate(() => {
      const lucky = [], order = [(a,b) => a[1]-b[1],(a,b) => a[0]-b[0],(a,b) => b[0]-a[0]];
      for (let number=1; number<=60; number++) for (let go=0; go<5; go++) for (const [k,sort] of order.entries()) {
        startFrame(fresh(number-1));
        const tiles = [...document.querySelectorAll("#tray .tile")], need = sum(task.left)-task.base;
        if (need===1) continue; // jeden to po prostu najmniejszy klocek
        const list = tiles.map((el,i) => [+el.firstChild.dataset.value,i]).sort(sort);
        for (const [,i] of list.slice(0,2)) { tiles[i].click(); $("weighBtn").click(); }
        if (solved) lucky.push("ramka "+number+", kolejność "+k+": "+task.left+" i "+task.base+", taca "+choices);
        seen.clear();
      }
      return lucky;
    });
    expect(!lucky.length,"Dokładanie po jednym trafia w dwóch próbach "+lucky.length+" razy, np. "+lucky[0]);
    await g.close();
  }

  // Chustka: szale stoją równo, a obraz nie zależy od tego, ile kostek jest pod spodem.
  async function covered() {
    const g = await open({manualLevel:28,skill:6,practiceWins:{},frame:{next:[15,35,35],at:35}},SIZES[0],2), {page} = g;
    const peek = await page.evaluate(`(() => {
      const still = ${still}, right = () => { const k = board.width/W; return board.getContext("2d").getImageData(Math.round(board.width*.52),Math.round(pivotY*k*1.35),Math.round(board.width*.47),Math.round(H*k*.5)).data; };
      const seenAt = new Map(), leaks = [];
      let pairs = 0;
      for (const number of [36,37,38,39,41,43,44,46,48,52,54,57,59]) for (let go=0; go<12; go++) {
        startFrame(fresh(number-1));
        still();
        const key = task.base+" "+task.racks[1], need = sum(task.left)-task.base, picture = right(), old = seenAt.get(key);
        if (!old) { seenAt.set(key,{need,picture}); continue; }
        if (old.need===need) continue;
        pairs++;
        let n = 0;
        for (let i=0; i<picture.length; i++) n += Math.abs(picture[i]-old.picture[i])>24;
        if (n) leaks.push(key+": przy "+old.need+" i "+need+" różni się "+n+" punktów");
      }
      seen.clear();
      return {pairs,leaks};
    })()`);
    expect(peek.pairs>=15 && !peek.leaks.length,"Chustka zdradza, ile jest pod spodem ("+peek.pairs+" porównań): "+peek.leaks[0]);
    await page.evaluate(() => startFrame(fresh(37)));
    const t = await g.read(), low = t.tray.findIndex(v => v<t.need);
    expect(t.cover && await page.evaluate(() => !angle && !visualGoal),"„Ile brakuje” zaczyna się od równowagi");
    await tile(page,low);
    expect((await g.read()).base===t.base && await page.textContent("#formula")===t.left.join(" + ")+" ⚖︎ "+t.base+" + "+t.tray[low],"Wybrana liczba powinna stanąć w działaniu: "+await page.textContent("#formula"));
    await page.tap("#weighBtn");
    await page.clock.fastForward(1000);
    expect(await page.evaluate(() => visualGoal<0),"Za mało kostek pod chustką: prawa szala ma pójść w górę");
    await clear(page);
    await page.clock.fastForward(1000);
    expect(await page.evaluate(() => !visualGoal) && (await g.read()).cover,"Po cofnięciu chustka ma wrócić, a szale stanąć równo");
    await g.close();
  }

  // Podpowiedzi: dwie na planszę, bez podania brakującej liczby, także po ponownym wejściu.
  async function hints() {
    let g = await open({manualLevel:22,skill:5,practiceWins:{},frame:{next:[8,15,35],at:8}},SIZES[0],2);
    const t = await g.read(), before = await g.page.evaluate(`(${still})(), (${look})()`);
    const heard = g.said().length;
    await g.page.tap("#hintBtn");
    const after = await g.page.evaluate(`(${still})(), (${look})()`), save = g.saved();
    for (let i=0; i<2; i++) await g.page.tap("#hintBtn",{force:true});
    const words = g.said().slice(heard).join(" ")+await g.page.textContent("#status");
    expect(!before.left.cubes && after.left.cubes===add(t.left),"Pierwsza podpowiedź powinna rozłożyć lewą liczbę na regaliku");
    expect(!/\d/.test(words) && !await g.page.evaluate(() => placed.length),"Podpowiedź podaje liczbę albo robi ruch: "+words);
    await g.page.tap("#resetBtn");
    await g.page.tap("#hintBtn",{force:true});
    expect(await g.page.textContent("#hints")==="0" && g.saved().hintsByLevel[22]===2,"Limit dwóch podpowiedzi na planszę, także po „od nowa”");
    await g.close();
    g = await open(save,SIZES[0],2);
    const back = await g.page.evaluate(`(${still})(), (${look})()`);
    expect(await g.page.textContent("#hints")==="1" && back.left.cubes===add(t.left),"Po powrocie podpowiedź jest zużyta, ale jej pomoc zostaje");
    await play(g);
    expect(g.events.levels.at(-1).hints===1 && (await g.read()).number===t.number+1,"Zadanie z podpowiedzią ma być zaliczone i zapisane z podpowiedzią");
    await g.close();
  }

  // Najwyżej trzy części naraz. Przerwana nie zasłania tego, co znalazły pozostałe.
  const inTurn = async (...parts) => { for (const part of parts) await part().catch(error => problems.push(part.name+": "+error.message.replace(/\s+/g," ").slice(0,500))); };
  await inTurn(route);
  assert(!problems.length,"\n    "+problems.join("\n    "));
  await Promise.all([inTurn(everyNumber,hints),inTurn(visit,comeBack,oldSave,calm),inTurn(guessing,easier,blind,covered,faster)]);
  assert(!problems.length,"\n    "+[...new Set(problems)].slice(0,12).join("\n    ")+(problems.length>12 ? "\n    …i "+(problems.length-12)+" innych" : ""));
  return "60 zadań z ramką palcem w trzech układach, trasa, zapis, zgadywanie i chustka";
}
