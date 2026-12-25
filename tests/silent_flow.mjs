// Czytanie po cichu. „Czytam”: zwój pokazuje sylaby, a po trafieniu czyta się na głos.
// „Pociąg”: ciche wagony wyglądają tak samo i milczą, więc trzeba je przeczytać.
const phones = {pion:[411,840], waski:[360,740], poziom:[840,385]};
// Mówiące stacje w kolejności z trasy, razem z tymi, które doszły z rodzinami sylab. Ciche stacje mają numery 35–48.
const plain = [281,282,0,283,19,1,18,2,17,27,28,29,20,284,8,21,22,9,285,10,24,25,26,286,23,287,30,31,32,33,34];
const silent = Array.from({length:14},(_,i) => 35+i);
// Zwoje i trzy pierwsze książki, czyli cała droga do ostatniego dawnego zwoju. Krótkie zwoje (17–60 i 101–115) sprawdza scrollsFlow.
const scrollIds = [...Array.from({length:75},(_,i) => i+1),...Array.from({length:15},(_,i) => i+101)];
// Wszystkie stacje, także głoski i angielskie. Numer 16 to wolna zabawa.
const all = Array.from({length:289},(_,i) => i).filter(i => i!==16);

export async function silentFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Czas gry prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(id,state,phone = "pion") {
    const [width,height] = phones[phone];
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true});
    const page = await ctx.newPage(), stateBox = {raw:state ? JSON.stringify(state) : ""};
    page.setDefaultTimeout(15000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      // Wszystko, co słychać, po kolei: lektor i sylaby Pociągu, rozpoznane po miejscu na taśmie. Osobno dźwięki gry.
      window.voices = [];
      window.tones = 0;
      const tone = OscillatorNode.prototype.start, sample = AudioBufferSourceNode.prototype.start;
      OscillatorNode.prototype.start = function(...at) { tones++; return tone.apply(this,at); };
      AudioBufferSourceNode.prototype.start = function(...at) {
        if (at.length===3) voices.push(Object.keys(SOUNDS).find(k => SOUNDS[k][0]===at[1] && samples[SOUNDS[k][2] || 0]===this.buffer).slice(2));
        return sample.apply(this,at);
      };
      for (const name of ["speak","speakCheer","speakLang","speakLangCheer","speakAdd"]) {
        const speak = KidsBridge[name];
        KidsBridge[name] = (text,...rest) => { voices.push(text); speak(text,...rest); };
      }
      // Losowanie zawsze to samo, więc bot na ślepo nie wygra raz na jakiś czas.
      let seed = 7;
      Math.random = () => (seed = seed*16807%2147483647)/2147483647;
      // Litery narysowane na planszy.
      window.drawn = [];
      const fill = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function(text,x,y,...rest) {
        drawn.push({text,x,y,size:parseFloat(this.font.split(" ")[1])});
        return fill.call(this,text,x,y,...rest);
      };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/"+id+"/index.html",{timeout:30000});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const send = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    async function finger(from,to) {
      await send("touchStart",from);
      if (to) for (const k of [.3,.7,1]) await send("touchMove",[from[0]+(to[0]-from[0])*k,from[1]+(to[1]-from[1])*k]);
      await send("touchEnd");
    }
    const heard = () => page.evaluate(() => voices.splice(0).join("|"));
    return {
      page, events, finger, heard,
      wait: ms => page.clock.runFor(ms),
      saved: () => JSON.parse(stateBox.raw),
      actions: name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail)),
      // Dokładnie to i nic więcej zabrzmiało od poprzedniego sprawdzenia.
      async hears(expected,when) {
        const now = await heard();
        assert(now===expected,when+": słychać „"+now+"” zamiast „"+expected+"”");
      },
      async close() {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        assert(!errors.length,id+": "+errors.join(", "));
        await ctx.close();
      }
    };
  }

  async function openScroll(state,phone) {
    const g = await open("czytanie-przygoda",state,phone), {page} = g;
    await g.heard();
    const spot = id => page.evaluate(id => {
      const p = props.find(q => q.id===id && !q.delivered), box = canvas.getBoundingClientRect();
      return [box.x+p.x,box.y+p.y];
    },id);
    // Światło przesuwa test, nie zegar laptopa.
    await page.addStyleTag({content:"#words i { animation-play-state:paused !important }"});
    // Zwój tak, jak go widać: sylaby, ich dwa kolory i ta, na którą w danej chwili pada światło.
    const look = (at = 0) => page.evaluate(at => {
      const words = document.querySelector("#words"), parts = [...words.querySelectorAll("i")], color = i => getComputedStyle(i).color;
      for (const a of words.getAnimations({subtree:true})) a.currentTime = at;
      const glow = parts.map(i => +(getComputedStyle(i).backgroundColor.match(/[\d.]+/g)[3] ?? 1));
      return {text:words.textContent, parts:parts.map(i => i.textContent), lit:Math.max(0,...glow)>.5 ? glow.indexOf(Math.max(...glow)) : -1,
        striped:parts.every(i => !i.previousElementSibling || color(i)!==color(i.previousElementSibling))};
    },at);
    return {...g, look,
      tap: async id => g.finger(await spot(id)),
      drag: async (from,to) => g.finger(await spot(from),await spot(to)),
      async scroll() {
        const box = await page.locator("#words").boundingBox();
        await page.evaluate(() => { window.tapped = new Promise(done => addEventListener("click",done,{once:true,capture:true})); });
        await g.finger([box.x+box.width/2,box.y+box.height/2]);
        await page.evaluate(() => window.tapped.then(() => true));
      },
      // Światło przechodzi po wszystkich sylabach, po kolei i w tempie lektora.
      async lit(parts) {
        const seen = [];
        for (let i=0;i<parts.length;i++) seen.push((await look(250*i+200)).lit);
        assert(seen.every((lit,i) => lit===i),"Sylaby "+parts.join("-")+" zapalają się w kolejności "+seen);
      }
    };
  }

  // Dotknięcie zwoju: dwa kolory, bez głosu i bez żarówki. Trafienie: zwój czyta się raz.
  async function scrolls() {
    const g = await openScroll({level:2,done:scrollIds.filter(id => id!==2)}), {page} = g;
    let now = await g.look();
    assert(now.text==="RYBA" && !now.parts.length,"Zwój od razu pokazuje sylaby: "+now.parts);
    await g.scroll();
    now = await g.look();
    assert(now.text==="RYBA" && now.parts.join("-")==="RY-BA" && now.striped,"Dotknięcie zwoju nie pokazało sylab w dwóch kolorach: "+now.parts);
    await g.lit(now.parts);
    await g.hears("","Dotknięty zwój");
    assert(await page.evaluate(() => tones)===1,"Dotknięty zwój nie wydał żadnego dźwięku");
    assert(await page.textContent("#btnHint")==="💡2" && !Object.keys(g.saved().hints).length,"Dotknięcie zwoju zużyło żarówkę");

    // Słowo zostaje na zwoju, dopóki brzmi. Podwójne stuknięcie to nadal jedna próba.
    await g.tap("fish");
    await g.tap("fish");
    assert((await g.look()).text==="RYBA","Trafione słowo zniknęło, zanim wybrzmiało");
    await g.hears("ryba","Trafione słowo");
    await g.lit(["RY","BA"]);
    await g.wait(1200);
    now = await g.look();
    assert(now.text==="ZIELONY KUBEK" && !now.parts.length,"Po słowie powinno przyjść polecenie bez pomocy: "+now.text+" "+now.parts);
    assert(g.actions("choose").length===1 && await page.evaluate(() => mistakes)===0,"Drugie stuknięcie policzyło się jak próba");
    await g.scroll();
    now = await g.look();
    assert(now.parts.join("-")==="ZIE-LO-NY-KU-BEK" && now.striped,"Zły podział polecenia: "+now.parts);
    await g.tap("mug-green");
    await g.lit(now.parts);
    await g.hears("Zielony kubek","Odczytany zwój");
    assert(g.events.levels.length===1 && g.events.levels[0].hints===0 && g.events.levels[0].mistakes===0,
      "Sylaby liczą się jak podpowiedź albo pomyłka: "+JSON.stringify(g.events.levels));

    // Powtórka zaczyna bez sylab. Inny obrazek dotknięty w trakcie słowa od razu odsłania polecenie, ale nie jest oceniany.
    await page.tap("#btnReset");
    const word = await g.look(), picture = {KOT:"cat",SOWA:"owl"}[word.text];
    assert(picture && !word.parts.length,"Powtórka zaczyna z sylabami: "+word.text+" "+word.parts);
    await g.tap(picture);
    await g.tap("key-green");
    await g.wait(50);
    assert((await g.look()).text==="ZIELONY KUBEK" && await page.evaluate(() => mistakes)===0,"Dotknięcie w trakcie słowa przepadło albo zostało ocenione");
    await g.close();
  }

  // Dawne zwoje w obu językach: każdy tekst pada raz, zawsze po trafieniu, a światło ma podzielone wszystkie sylaby.
  async function scrollRoute(lang) {
    const g = await openScroll({done:scrollIds.slice(16)}), {page} = g;
    if (lang==="en") await page.tap("#btnLang"); // gra zawsze otwiera się po polsku
    const lines = await page.evaluate(lang => LINES[lang],lang), words = [lines.cat,lines.fish,lines.owl];
    let reminders = 0;
    for (let nr=1;nr<=16;nr++) {
      assert(await page.evaluate(() => level)===nr,"Trasa ominęła zwój "+nr);
      await g.heard();
      for (let won=false;!won;) {
        const spots = await page.evaluate(() => {
          const box = canvas.getBoundingClientRect();
          return mission().steps[step].map(rule => props.find(p => !p.delivered && matches(p,rule))).map(p => [box.x+p.x,box.y+p.y]);
        });
        await g.hears("","Zwój "+nr+" przed trafieniem");
        await g.finger(...spots);
        await g.wait(1200);
        won = await page.evaluate(() => won);
        await g.hears(won ? lines["q"+nr] : nr<=3 ? words[nr-1] : reminders++<2 ? lines.second : "","Zwój "+nr+" po trafieniu");
      }
      const {text,parts,striped} = await g.look();
      assert(parts.join("")===text.replace(/[ .,]/g,"") && striped,"Zwój "+nr+" zgubił sylaby: "+parts);
      // Każda sylaba ma jedną samogłoskę. „I” przed inną samogłoską tylko zmiękcza.
      if (lang==="pl") for (const part of parts) {
        assert(part.replace(/I(?=[AĄEĘOÓUY])/g,"").match(/[AĄEĘIOÓUY]/g)?.length===1,"Zły podział na zwoju "+nr+": "+part);
      }
      await goNext(page,"#next");
    }
    // Za ostatnim zwojem zaczyna się czwarta książka. Koniec całej drogi sprawdza booksFlow.
    assert(await page.evaluate(() => level)===76 && g.events.levels.length===16,"Po ostatnim zwoju nie ma książki");
    await g.close();
  }

  // Zapis sprzed krótkich zwojów: otwiera pierwszy z nich, a zaliczenia, próby i zużyte żarówki zostają.
  async function oldScroll() {
    const old = {lang:"pl",hints:{1:2,3:1,4:1},attempts:{4:{mistakes:1,moves:1,elapsed:350}},reviewWords:{1:"owl",2:"cat",3:"fish"},
      done:7,courseSig:"16:lq4y9c",level:4,hintsAtWin:{1:2,3:1},
      flow:{level:4,cleanStreak:0,missStreak:0,lastReview:false,history:[{level:1,ok:true,clean:false,t:0},{level:2,ok:true,clean:true,t:0},{level:3,ok:true,clean:false,t:0}]}};
    const g = await openScroll(old), {page} = g;
    await g.scroll();
    assert(await page.textContent("#btnLevels")==="1/115" && await page.textContent("#btnHint")==="💡2","Stary zapis nie otwiera pierwszego krótkiego zwoju");
    const {reviews,reviewDay,...saved} = g.saved(); // terminy powtórek dopisuje wspólna trasa
    const moved = {...old,done:[1,2,3],level:17,courseSig:saved.courseSig};
    assert(JSON.stringify(Object.entries(saved).sort())===JSON.stringify(Object.entries(moved).sort()),"Zmienił się kształt zapisu: "+JSON.stringify(saved));
    await page.tap("#btnLevels");
    await page.locator("#places button").nth(4).tap();
    await page.locator("#pickerGrid button").last().tap();
    await g.heard();
    await g.scroll();
    assert(await page.textContent("#btnLevels")==="48/115" && await page.textContent("#btnHint")==="💡1","Stary zapis zgubił żarówkę odłożonego zwoju");
    await g.drag("apple","basket-blue");
    const won = g.events.levels.at(-1);
    assert(won?.level===4 && won.success && won.hints===1 && won.mistakes===1 && g.saved().done.join()==="1,2,3,4" && g.saved().hints[1]===2,
      "Stary zapis zgubił zużytą pomoc: "+JSON.stringify(won));
    await g.close();
  }

  // Zwój jest wygodnym celem i nie wchodzi pod przycisk Wstecz.
  async function scrollShapes(phone) {
    for (const level of [1,15]) {
      const g = await openScroll({level,done:scrollIds.filter(id => id!==level)},phone);
      await g.scroll();
      const box = await g.page.locator("#scroll").boundingBox(), {parts} = await g.look(), [width,height] = phones[phone];
      assert(parts.length===(level===1 ? 1 : 27) && box.height>=44 && box.x>=0 && box.x+box.width<=width && box.y+box.height<=height && (box.x>=68 || box.y>=56),
        phone+": zwój "+level+" "+parts.length+" sylab "+JSON.stringify(box));
      await g.close();
    }
  }

  async function openTrain(state,phone) {
    const g = await open("pociag-glosek",state,phone), {page} = g;
    for (let i=0;i<1000 && !await page.evaluate(() => !!(samples[0] && samples[1]));i++) await page.waitForTimeout(20);
    const spot = (place,i = 0) => page.evaluate(([place,i]) => {
      const b = [layout[place]].flat()[i], box = canvas.getBoundingClientRect();
      return [box.x+b.x+b.w/2,box.y+b.y+b.h/2];
    },[place,i]);
    // To, co widać: litery z jednej narysowanej klatki, nie z tabeli stacji. Obrazków nie da się odczytać, więc mają nazwy.
    const board = () => page.evaluate(() => {
      const next = requestAnimationFrame, read = b => drawn.filter(p => hit(b,p)).map(p => p.text).join("");
      drawn = [];
      window.requestAnimationFrame = () => 0;
      draw(previous);
      window.requestAnimationFrame = next;
      return {station:level, phase, mistakes:stats.mistakes, gaps:slots.map((s,i) => s ? -1 : i).filter(i => i>=0),
        track:layout.track.map(read), tray:layout.tray.map(b => read(b) || b.text), sign:read(layout.sign),
        sizes:layout.tray.map(b => drawn.find(p => hit(b,p))?.size)};
    });
    const start = await board();
    assert(start.station===state.level,"Nie ma stacji "+state.level+" z cichymi wagonami, gra otworzyła "+start.station);
    return {...g, spot, board, start,
      // Przejazd i czytanie toru przyspiesza zegar rozgrywki.
      pass: ms => page.evaluate(ms => advance(ms),ms),
      touch: async (place,i) => g.finger(await spot(place,i)),
      take: async text => g.finger(await spot("tray",await page.evaluate(text => layout.tray.findIndex(b => b.text===text),text)))
    };
  }
  const clacks = g => g.page.evaluate(() => tones);

  // Pierwsza cicha stacja: SO stoi i mówi, trzy wagony milczą, a tor czyta to, co naprawdę złożono.
  async function silentCars() {
    const g = await openTrain({level:35,completed:plain.slice(0,8)}), {page} = g, {tray} = g.start;
    const rule = await page.evaluate(() => LINES.pl.silent);
    await g.hears(rule+"|sowa","Wejście na cichą stację");
    assert(await page.textContent("#btnLevels")==="40/114" && g.start.track[0]==="SO" && g.start.gaps.join()==="1" && [...tray].sort().join()==="KA,TA,WA" && !g.start.sign,
      "Pierwsza cicha stacja: "+JSON.stringify(g.start));
    assert(g.events.course.join()==="8,278,0","Stacje zaliczone ze słuchu rodzic widzi jako przeczytane: "+g.events.course);
    // Nad literami i pod nimi trzy wagony są takie same co do piksela (cieniowanie przeglądarki waha się o 1). Wagon, który mówi, ma inną barwę.
    const [odd,blue] = await page.evaluate(() => {
      const strips = b => [[-5,25],[b.h*.72,b.h*.28+3]].flatMap(([dy,high]) => [...c.getImageData(b.x,b.y+dy,b.w,high).data]);
      const [first,...rest] = layout.tray.map(strips), frame = b => c.getImageData(b.x+3,b.y+b.h*.4,1,1).data[2];
      return [rest.flatMap(car => car.filter((v,i) => Math.abs(v-first[i])>8)).length,frame(layout.tray[0])-frame(layout.track[0])];
    });
    assert(!odd && blue>50,"Wagony zdradza wygląd: "+odd+" innych punktów, barwa "+blue);

    await g.touch("track",0);
    await g.hears("SO","Podstawiony wagon");
    await g.finger(await g.spot("tray"),await g.spot("track"));
    await g.hears("","Przeciągnięty cichy wagon");
    assert((await g.board()).track[0]==="SO","Podstawiony wagon dał się zastąpić");

    // Zły wagon jedzie na tor bez głosu. Słychać go dopiero w całym pociągu i nic nie mówi, że był zły.
    const wrong = tray.find(car => car!=="WA"), before = await clacks(g);
    await g.take(wrong);
    await g.hears("","Cichy wagon w drodze na tor");
    assert(await clacks(g)>before,"Dotknięty cichy wagon nie wydał żadnego dźwięku");
    await g.pass(3500);
    await g.hears("SO|"+wrong+"|sowa","Pociąg z pomyłką");
    let now = await g.board();
    assert(now.phase==="build" && now.mistakes===1 && now.gaps.join()==="1" && now.tray.join()===tray.join(),"Pomyłka zabrała wagon albo próbę: "+JSON.stringify(now));
    assert(now.track.join()==="SO,"+wrong,"Po pomyłce nie ma śladu próby: "+now.track);

    // Żarówka czyta wszystkie wagony po kolei, nie pokazuje właściwego i kończy się po dwóch razach.
    for (const left of [1,0]) {
      await page.tap("#btnHint");
      await g.pass(4000);
      await g.hears(tray.join("|"),"Żarówka");
      now = await g.board();
      assert(await page.textContent("#btnHint")==="💡"+left && now.gaps.join()==="1" && now.phase==="build","Żarówka ruszyła pociąg: "+JSON.stringify(now));
    }
    await page.tap("#btnReset");
    await g.hears("sowa","Od nowa bez instrukcji");
    await page.tap("#btnHint");
    await g.pass(4000);
    assert(g.actions("hint_blocked").length===1 && g.saved().hints[35]===2,"Od nowa oddaje żarówki");
    await g.heard();

    await g.take("WA");
    await g.pass(9000);
    await g.hears("SO|WA|sowa","Dobry pociąg");
    assert((await g.board()).phase==="done","Dobry pociąg nie odjechał");
    await goNext(page,"#action");
    await g.hears("koza","Następne słowo");
    // Po angielsku zmienia się tylko instrukcja.
    await page.tap("#btnLang");
    await g.hears(await page.evaluate(() => LINES.en.silent)+"|koza","Instrukcja w drugim języku");
    await g.close();
  }

  // Odwrotnie: pociąg wiezie napis, a słowo pada dopiero po wskazaniu obrazka.
  async function pictureCards() {
    const g = await openTrain({level:43,completed:plain}), {page} = g, {tray} = g.start;
    const rule = await page.evaluate(() => LINES.pl.pick);
    await g.hears(rule,"Wejście na stację z obrazkami");
    assert(g.start.track.join("")==="RYBA" && g.start.sign==="?" && [...tray].sort().join()==="RURA,RYBA,ŻABA","Stacja z obrazkami: "+JSON.stringify(g.start));
    await g.touch("sign");
    await g.hears(rule,"Dotknięta tablica");
    const before = await clacks(g);
    await g.touch("track",1);
    await g.finger(await g.spot("track"),await g.spot("tray"));
    await g.hears("","Wagony z napisem");
    assert(await clacks(g)>before && (await g.board()).track.join("")==="RYBA","Napis zniknął albo dotknięcie było nieme");
    await page.tap("#btnHint");
    await g.pass(3000);
    await g.hears("RY|BA","Żarówka przy napisie");

    await g.take("ŻABA");
    await g.hears("żaba","Wskazany obrazek");
    await g.pass(5000);
    await g.hears("RY|BA|ryba","Pociąg po wskazaniu");
    const now = await g.board();
    assert(now.phase==="build" && now.mistakes===1 && now.tray.join()===tray.join() && now.sign==="?","Po pomyłce: "+JSON.stringify(now));
    // Obrazek można też przeciągnąć na pociąg.
    await g.finger(await g.spot("tray",tray.indexOf("RYBA")),await g.spot("track"));
    await g.pass(9000);
    await g.hears("ryba|RY|BA|ryba","Dobry obrazek");
    const done = await g.board();
    assert(done.phase==="done" && done.sign==="RYBA","Dobry obrazek nie ruszył pociągu: "+JSON.stringify(done));
    await g.close();
  }

  // Każdą stację rozwiązuje program, który wie tyle co dziecko: słowo z głośnika i narysowane litery.
  async function rides(phone,mine) {
    const g = await openTrain({level:mine[0],completed:all.filter(i => !mine.includes(i))},phone), {page} = g;
    for (const station of mine) for (let nr=1;nr<=4;nr++) {
      const word = (await g.heard()).split("|").at(-1).toUpperCase(), {track,tray,gaps,sizes,...now} = await g.board(), where = phone+" "+station+"."+nr+" "+track.join("-");
      assert(now.station===station && now.phase==="build",where+": pociąg stoi na stacji "+now.station);
      let moves = tray.filter(card => card===track.join(""));
      if (gaps.length) {
        const trains = tray.flatMap(a => gaps.length===1 ? [[a]] : tray.map(b => [a,b]));
        const fits = trains.filter(cars => track.map((text,i) => cars[gaps.indexOf(i)] ?? text).join("")===word);
        assert(tray.length===gaps.length+2 && fits.length===1,where+": "+word+" da się złożyć na "+fits.length+" sposobów z "+tray);
        assert(tray.every((a,i) => tray.every((b,j) => a.length!==b.length || sizes[i]===sizes[j])),where+": różne pismo "+tray+" "+sizes);
        [moves] = fits;
      }
      const bad = await page.evaluate(() => {
        const boxes = [...layout.tray,...layout.track], [first] = layout.tray;
        return boxes.filter((b,i) => b.w<44 || b.h<44 || b.x<0 || b.y<0 || b.x+b.w>W || b.y+b.h>H
          || boxes.some((o,j) => j>i && b.x<o.x+o.w && o.x<b.x+b.w && b.y<o.y+o.h && o.y<b.y+b.h)).length || layout.tray.some(b => b.w!==first.w || b.h!==first.h);
      });
      assert(!bad,where+": wagony nachodzą na siebie, wystają albo są za małe");
      for (const text of moves) await g.take(text);
      await g.pass(9000);
      assert((await g.board()).phase==="done",where+": dobre rozwiązanie "+moves+" nie przeszło");
      await goNext(page,"#action");
    }
    assert(g.events.levels.map(l => l.level-1).join()===mine.join() && g.events.levels.every(l => l.success && !l.mistakes && !l.hints),"Wyniki: "+JSON.stringify(g.events.levels));
    const last = g.events.progress.at(-1);
    assert(last.done && last.score===all.length,"Komplet stacji: "+JSON.stringify(last));
    // 14 cichych stacji i jedna przy rodzinach, 24 ze zbędnym wagonem i 140 biletów.
    assert(g.events.course.join()==="278,278,179","Rodzic widzi przeczytane plansze: "+g.events.course);

    // Kafelki mieszczą się na szerokość listy, a ciche stacje mają znak.
    await page.tap("#btnLevels");
    const tiles = await page.locator("#pickerGrid button").evaluateAll(list => list.map(b => {
      const box = b.getBoundingClientRect(), frame = b.closest("dialog").getBoundingClientRect();
      return {id:+b.dataset.station, silent:b.classList.contains("silent"),
        fits:box.left>=frame.left && box.right<=frame.right && box.width>=44 && box.height>=44};
    }));
    assert(tiles.length===114 && tiles.every(t => t.fits && t.silent===(silent.includes(t.id) || t.id===288)),phone+": lista stacji "+JSON.stringify(tiles.filter(t => !t.fits)));
    await g.close();
  }

  // Tabela 56 zadań: nauka bez powtórek, uczciwe wagony i zgadywanie, które się nie opłaca.
  async function table() {
    const g = await openTrain({level:35,completed:all}), {page} = g;
    const {route,tasks,known} = await page.evaluate(silent => ({
      route:routes.syllables, known:[...pictures.pl.keys()],
      tasks:silent.flatMap(station => LEVELS[station].map(t => ({...t,station,sounds:[...t.parts,...(t.foils || [])].every(p => SOUNDS["pl"+p])})))
    }),silent);
    assert(route.filter(i => plain.includes(i)).join()===plain.join() && silent.every(i => route.includes(i)),"Zmieniła się kolejność mówiących stacji: "+route);
    const met = i => new Set(route.slice(0,route.indexOf(i)).filter(j => plain.includes(j))), words = await page.evaluate(() => LEVELS.map(l => l?.map(t => t.word)));
    const seen = new Set(), clean = {};
    for (const {station,word,parts,given,foils,cards,sounds} of tasks) {
      const name = station+" "+word, key = word+given+!cards, earlier = [...met(station)].flatMap(i => words[i]);
      assert(tasks.filter(t => t.station===station).length===4 && !seen.has(key) && sounds,name+": powtórka albo sylaba bez nagrania");
      seen.add(key);
      for (const w of [word,...(cards || [])]) assert(earlier.includes(w),name+": "+w+" nie było jeszcze na trasie");
      let chance = 1/3;
      if (cards) assert(new Set(cards).size===3 && cards.includes(word) && !given.some(Boolean),name+": obrazki "+cards);
      else {
        const targets = parts.filter((p,i) => !given[i]), tray = [...targets,...foils], sizes = list => list.map(s => s.length).sort().join();
        assert(new Set(tray).size===tray.length && !given.some(p => tray.includes(p)) && sizes(targets.length===1 ? [...targets,...targets] : targets)===sizes(foils),
          name+": wagon zdradza długość albo powtórka: "+tray);
        const trains = targets.length===1 ? tray.map(a => [a]) : tray.flatMap(a => tray.map(b => [a,b]));
        const names = trains.map(cars => { const next = [...cars]; return given.map(p => p || next.shift()).join(""); });
        assert(names.filter(n => known.includes(n)).join()===word,name+": z tych wagonów są też "+names.filter(n => known.includes(n)));
        chance = 1/trains.length;
      }
      (clean[station] ||= []).push(chance);
    }
    for (const station of silent) {
      const syllables = new Set(tasks.filter(t => t.station===station).flatMap(t => t.parts.filter((p,i) => !t.given[i])));
      assert(syllables.size>=3,station+": tylko sylaby "+[...syllables]);
      // Szansa, że na ślepo złożysz źle najwyżej jedno słowo z czterech.
      const p = clean[station], all = p.reduce((a,b) => a*b), pass = all+p.reduce((sum,q) => sum+all/q*(1-q),0);
      assert(pass<.12,station+": zgadywanie przechodzi w "+pass);
    }
    // Powtórka zwykłej stacji bierze słowo z poprzedniej zwykłej. Cicha ma stały zestaw.
    for (const [station,from] of [[22,21],[36,undefined]]) {
      await page.tap("#btnLevels");
      await page.tap(`[data-station="${station}"]`);
      assert(await page.evaluate(() => stats.reviewLevel)===from,"Powtórka stacji "+station+" z niewłaściwego miejsca");
    }
    await g.close();
  }

  // Bot klika wagony od lewej, bez czytania. Każdą stację w końcu przejedzie, ale słowa przeczytane przez pociąg wracają, więc żadnej nie zalicza.
  async function blind() {
    const mine = [35,40,44], g = await openTrain({level:35,completed:all.filter(i => !mine.includes(i))}), {page} = g;
    for (const station of mine) {
      await page.tap("#btnLevels",{force:true});       // po kilku pomyłkach lista pulsuje, więc nigdy nie stoi
      await page.tap(`[data-station="${station}"]`);
      for (let words=0;;words++) {
        const {gaps,tray} = await g.board(), size = tray.length;
        for (let i=0;;i++) {
          for (const at of gaps.length===2 ? [Math.floor(i/size),i%size] : [i]) await g.touch("tray",at);
          await g.pass(9000);
          if ((await g.board()).phase==="done") break;
          assert(i<size**2,"Bot utknął na "+tray);
        }
        // Koniec podaje gra: po nieudanej stacji zapis wskazuje ją jeszcze raz, w krótkiej wersji.
        if (await page.evaluate(() => ended)) break;
        assert(words<12,"Bot nie kończy stacji "+station);
        await goNext(page,"#action");
      }
    }
    assert(!g.events.levels.some(l => l.success),"Klikanie po kolei zalicza stację: "+JSON.stringify(g.events.levels));
    await g.close();
  }

  // Zapis sprzed zmiany trafia na pierwszą rodzinę sylab. Zaliczenia, przerwana stacja i zużyte żarówki zostają.
  async function oldTrain() {
    const old = {completed:[0,1,2,17,18,19,20,21],level:22,courseSig:"24:a2r0tf",hints:{0:0,1:2,2:0,17:0,18:0,19:0,20:0,21:0,22:1},lang:"pl",
      progress:{22:{step:2,stats:{moves:6,hints:1,mistakes:1,seconds:17.47}}},hintsAtWin:{1:2}};
    const g = await open("pociag-glosek",old), {page} = g;
    assert(await page.evaluate(() => level)===213,"Stary zapis nie trafia na pierwszą rodzinę sylab, tylko na "+await page.evaluate(() => level));
    const now = g.saved();
    assert(Object.keys(now).sort().join()===Object.keys(old).sort().join() && now.completed.join()===old.completed.join() && now.hintsAtWin[1]===2
      && JSON.stringify(now.progress[22])===JSON.stringify(old.progress[22]),"Stary zapis stracił postęp: "+JSON.stringify(now));
    for (const [station,bulbs] of [[22,1],[1,0]]) {
      await page.tap("#btnLevels");
      await page.tap(`[data-station="${station}"]`);
      assert(await page.textContent("#btnHint")==="💡"+bulbs,"Stacja "+station+" odzyskała żarówki");
      if (station===22) assert(await page.evaluate(() => step===2 && stats.mistakes===1),"Przerwana stacja zaczyna się od nowa");
    }
    await g.close();
  }

  // Po kilka stron naraz, żeby laptop nadążał z wczytywaniem.
  await Promise.all([scrolls(),scrollRoute("pl"),scrollRoute("en"),oldScroll()]);
  await Promise.all([...Object.keys(phones).map(scrollShapes),oldTrain(),table()]);
  await Promise.all([silentCars(),pictureCards(),blind()]);
  await Promise.all([rides("pion",[35,44,38,41,47]),rides("waski",[36,39,42,45,48]),rides("poziom",[40,43,37,46])]);
  return "16 zwojów PL/EN czyta się raz po trafieniu, 14 cichych stacji, 56 słów przeczytanych z liter";
}
