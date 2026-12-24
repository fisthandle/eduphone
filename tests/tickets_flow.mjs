// „Odczep zbędny wagon” i „Nieme bilety” w Pociągu: wagony i bilety milczą aż do odjazdu, więc trzeba je przeczytać.
// Program gra jak dziecko: widzi litery i obrazki z jednej narysowanej klatki, słucha i rusza palcem.
import {createHash} from "node:crypto";
const phones = {pion:[411,840], waski:[360,740], poziom:[840,385]};
const range = (first,count) => Array.from({length:count},(_,i) => first+i);
// Dawne stacje sylab i numery w zapisie. Rodziny sylab i nowe stacje (213–288, sprawdza je families_flow.mjs) stoją za ostatnim biletem.
const stations = [0,1,2,17,18,19,20,21,35,22,36,23,37,10,38,24,39,8,40,9,41,25,42,26,43,27,44,28,45,29,46,30,47,31,48,32,33,34];
const detach = range(49,24), tickets = range(73,140), families = range(213,76), all = range(0,289).filter(i => i!==16);
const chapters = [12,18,20,20,15,10,25,20];
const except = list => all.filter(i => !list.includes(i));

export async function ticketsFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  async function open(state,phone = "pion",expected = state.level) {
    const [width,height] = phones[phone];
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    page.setDefaultTimeout(15000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      // Wszystko, co słychać, po kolei: lektor i sylaby rozpoznane po miejscu na taśmie. Osobno liczą się zwykłe dźwięki.
      window.voices = [];
      window.sounds = 0;
      const tone = OscillatorNode.prototype.start, sample = AudioBufferSourceNode.prototype.start;
      OscillatorNode.prototype.start = function(...at) { sounds++; return tone.apply(this,at); };
      AudioBufferSourceNode.prototype.start = function(...at) {
        if (at.length===3) voices.push(Object.keys(SOUNDS).find(k => SOUNDS[k][0]===at[1] && samples[SOUNDS[k][2] || 0]===this.buffer).slice(2));
        else sounds++;
        return sample.apply(this,at);
      };
      for (const name of ["speak","speakCheer","speakLang","speakLangCheer","speakAdd"]) {
        const speak = KidsBridge[name];
        KidsBridge[name] = (text,...rest) => { voices.push(text); speak(text,...rest); };
      }
      let seed = 7;
      Math.random = () => (seed = seed*16807%2147483647)/2147483647;
      // Mija chwila zegara rozgrywki i rysuje się jedna klatka.
      window.frame = ms => {
        const next = window.requestAnimationFrame;
        advance(ms);
        window.requestAnimationFrame = () => 0;
        draw(previous);
        window.requestAnimationFrame = next;
      };
      // Klatka tak, jak ją widać, gdy wszystko dojedzie na miejsce: litery i obrazki z położeniem na ekranie. Blady obrazek to ślad poprzedniej próby.
      window.look = () => {
        advance(700);
        const box = canvas.getBoundingClientRect(), k = canvas.width/W, letters = [], pictures = [], art = {...ART};
        const spot = (x,y) => { const m = c.getTransform(); return {x:box.x+(m.a*x+m.e)/k,y:box.y+(m.d*y+m.f)/k,scale:m.a/k}; };
        c.fillText = (text,x,y,...rest) => {
          const p = spot(x,y);
          letters.push({text,...p,size:p.scale*parseFloat(c.font.split(" ")[1])});
          CanvasRenderingContext2D.prototype.fillText.call(c,text,x,y,...rest);
        };
        for (const key in ART) ART[key] = () => { pictures.push({word:(LINES.pl["w_"+key] || key).toUpperCase(),...spot(50,50),pale:c.globalAlpha<1}); art[key](); };
        frame(0);
        delete c.fillText;
        Object.assign(ART,art);
        const at = b => b && {x:box.x+b.x+b.w/2,y:box.y+b.y+b.h/2,w:b.w,h:b.h};
        const inside = (b,p) => Math.abs(p.x-b.x)<=b.w/2 && Math.abs(p.y-b.y)<=b.h/2;
        const read = b => { const mine = letters.filter(p => inside(b,p)).sort((p,q) => p.x-q.x);return {...b,text:mine.map(p => p.text).join(""),size:mine[0]?.size}; };
        const who = b => { const mine = pictures.filter(p => inside(b,p));return {...b,who:mine.find(p => !p.pale)?.word,ghost:mine.find(p => p.pale)?.word}; };
        const view = {level,step,phase,mistakes:stats.mistakes,moves:stats.moves,screen:{x:box.x+W/2,y:box.y+H/2,w:W,h:H},
          turn:turnout() ? at(layout.turn) : null,lever:at(layout.lever),big:letters.filter(p => p.size>60).sort((p,q) => p.x-q.x)};
        if (task.mode==="detach") return {...view,cars:layout.cars.map(b => read(at(b))),side:layout.side.map(b => read(at(b))),sign:who(at(layout.sign))};
        if (task.mode==="tickets") return {...view,tickets:layout.cars.map(b => read(at(b.ticket))),seats:layout.cars.map(b => b.seats.map(s => who(at(s)))),
          bench:layout.bench.map(b => who(at(b)))};
        if (task.mode==="family") return view;
        return {...view,tray:layout.tray.map(b => read(at(b)))};
      };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/pociag-glosek/index.html",{timeout:30000});
    const card = (await page.locator("#kidsStartPictures, #kidsStartGoal").allTextContents()).join(" ");
    await startGame(page);
    for (let i=0;i<1000 && !await page.evaluate(() => !!(samples[0] && samples[1]));i++) await page.waitForTimeout(20);
    const opened = await page.evaluate(() => level);
    assert(opened===expected,"Zamiast planszy "+expected+" gra otworzyła "+opened);
    const cdp = await ctx.newCDPSession(page);
    const send = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(p => ({x:p.x,y:p.y}))});
    // Palec leży na ekranie 0,1 s, a gra w tym czasie rysuje.
    async function finger(from,to) {
      await send("touchStart",from);
      if (to) await send("touchMove",to);
      await page.evaluate(() => frame(100));
      await send("touchEnd");
    }
    const heard = () => page.evaluate(() => voices.splice(0));
    return {
      page, events, finger, heard, card,
      look: () => page.evaluate(() => look()),
      // Przejazd przyspiesza zegar rozgrywki. Drugi krok jest dla tego, co zaczyna się dopiero po czytaniu.
      pass: (...steps) => page.evaluate(steps => steps.forEach(ms => advance(ms)),steps),
      sounds: () => page.evaluate(() => sounds),
      saved: () => JSON.parse(stateBox.raw),
      actions: name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail)),
      async hears(expected,when) {
        const now = (await heard()).join("|");
        assert(now===expected,when+": słychać „"+now+"” zamiast „"+expected+"”");
      },
      async close() {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        assert(!errors.length,"Pociąg: "+errors.join(", "));
        await ctx.close();
      }
    };
  }
  const lines = (g,lang = "pl") => g.page.evaluate(lang => LINES[lang],lang);
  // Rzeczy, których dziecko dotyka, mieszczą się na planszy, nie nachodzą na siebie i są dość duże na palec.
  function fits(boxes,screen,where) {
    const bad = boxes.filter((b,i) => b.w<44 || b.h<44 || b.x-b.w/2<-1 || b.x+b.w/2>screen.w+1 || b.y-b.h/2<screen.y-screen.h/2-1 || b.y+b.h/2>screen.y+screen.h/2+1
      || boxes.some((o,j) => j>i && Math.abs(b.x-o.x)<(b.w+o.w)/2-1 && Math.abs(b.y-o.y)<(b.h+o.h)/2-1));
    assert(!bad.length,where+": za małe, nachodzą albo wystają "+JSON.stringify(bad));
  }

  // ---------- Odczep zbędny wagon ----------
  // Wszystkie sposoby odczepienia, po których zostaje to słowo.
  const ways = (cars,word) => range(0,2**cars.length).map(mask => cars.map((_,i) => i).filter(i => mask>>i & 1))
    .filter(out => cars.filter((_,i) => !out.includes(i)).join("")===word);
  // Wagony, obrazki i dźwignia nie zmieniają miejsca, więc na całą planszę wystarcza jedno spojrzenie `now`.
  const uncouple = async (g,now,extra) => { for (const i of extra) await g.finger(now.cars[i]); };
  const depart = async (g,now) => { await g.finger(now.lever);await g.pass(9000,9000); };

  // Pierwsza plansza: wagon odjeżdża na bocznicę i wraca, a pociąg czyta to, co naprawdę zostało.
  async function firstTrain() {
    const g = await open({level:49,completed:stations.slice(0,7)}), {page} = g, rule = await lines(g);
    assert(g.card==="🚂 🚃 "+rule.detach,"Karta celu: "+g.card);
    await g.hears(rule.detach+"|ryba","Wejście");
    let now = await g.look();
    const read = list => list.map(b => b.text).join("-");
    assert(read(now.cars)==="RY-KO-BA" && now.sign.who==="RYBA" && await page.textContent("#btnLevels")==="1/24","Pierwsza plansza: "+read(now.cars)+" "+now.sign.who);
    // Dach i spód wagonu nad literami i pod nimi są wszędzie takie same co do piksela (cieniowanie przeglądarki waha się o 1).
    const odd = await page.evaluate(() => {
      const strips = b => [[1,5],[b.h*.7,b.h*.1]].flatMap(([dy,high]) => [...c.getImageData(b.x+12,b.y+dy,b.w-36,high).data]);
      const [first,...rest] = layout.cars.map(strips);
      return rest.flatMap(car => car.filter((v,i) => Math.abs(v-first[i])>8)).length;
    });
    assert(!odd,"Zbędny wagon zdradza wygląd: "+odd+" innych punktów");

    // Dotknięcie i pociągnięcie w dół odczepia, dotknięcie i pociągnięcie w górę przyczepia. Wagon stuka, ale milczy.
    const noise = await g.sounds(), down = b => ({x:b.x,y:b.y+90});
    await g.finger(now.cars[1]);
    now = await g.look();
    assert(read(now.cars)==="RY--BA" && now.side[1].text==="KO" && await g.sounds()>noise,"Dotknięty wagon nie zjechał na bocznicę: "+read(now.cars)+" / "+read(now.side));
    await g.finger(now.side[1]);
    await g.finger((await g.look()).cars[0],down(now.cars[0]));
    now = await g.look();
    assert(read(now.cars)==="-KO-BA" && now.side[0].text==="RY","Wagon nie wrócił albo nie dał się odciągnąć: "+read(now.cars));
    await g.finger(now.side[0],now.cars[0]);
    assert(read((await g.look()).cars)==="RY-KO-BA","Wagon nie dał się przyczepić z powrotem");
    await g.hears("","Odczepiane wagony");

    // Bez odczepiania i po złym odczepieniu słychać dokładnie to, co jedzie. Układ zostaje do poprawki.
    await depart(g,now);
    await g.hears("RY|KO|BA|ryba","Odjazd ze zbędnym wagonem");
    await uncouple(g,now,[2]);
    await depart(g,now);
    await g.hears("RY|KO|ryba","Odjazd bez BA");
    now = await g.look();
    assert(now.phase==="build" && now.mistakes===2 && read(now.cars)==="RY-KO-" && now.side[2].text==="BA","Po pomyłce: "+JSON.stringify([now.phase,now.mistakes,read(now.cars)]));

    // Żarówka czyta wszystkie wagony po kolei i nic nie odczepia. Dwie na planszę, także po zaczęciu od nowa.
    for (const left of [1,0]) {
      await page.tap("#btnHint");
      await g.pass(4000);
      await g.hears("RY|KO|BA","Żarówka");
      now = await g.look();
      assert(await page.textContent("#btnHint")==="💡"+left && read(now.cars)==="RY-KO-" && now.phase==="build","Żarówka ruszyła pociąg: "+read(now.cars));
    }
    // Dwa złe odjazdy i trzecia próba porzucona przez „od nowa”: zaczyna pulsować wyjście, czyli lista plansz.
    await uncouple(g,now,[0]);
    assert(await page.getAttribute("#btnLevels","data-kids-exit")===null,"Wyjście pulsuje za wcześnie");
    await page.tap("#btnReset");
    await g.hears("ryba","Od nowa");
    assert(read((await g.look()).cars)==="RY-KO-BA" && await page.getAttribute("#btnLevels","data-kids-exit")==="","Od nowa nie zebrało wagonów albo nie ma wyjścia");
    await page.clock.runFor(700);
    await g.hears("","Wyjście po trzecim podejściu");
    await page.tap("#btnHint");
    await g.pass(4000);
    assert(g.actions("hint_blocked").length===1 && g.saved().hints[49]===2,"Od nowa oddaje żarówki");
    await g.heard();

    await uncouple(g,now,[1]);
    await depart(g,now);
    await g.hears("RY|BA|ryba","Dobry pociąg");
    await goNext(page,"#action");
    await g.hears("lama","Następne słowo");
    // Po angielsku zmienia się tylko instrukcja. Dotknięty obrazek mówi słowo jeszcze raz.
    await page.tap("#btnLang");
    await g.hears((await lines(g,"en")).detach+"|lama","Instrukcja w drugim języku");
    await g.finger((await g.look()).sign);
    await g.hears("lama","Dotknięty obrazek");
    await g.close();
  }

  // Wszystkie 96 pociągów rozwiązuje program, który wie tyle co dziecko: słowo z głośnika i narysowane litery.
  async function trains(phone,mine) {
    const g = await open({level:mine[0],completed:except(mine)},phone), rule = await lines(g);
    for (const level of mine) for (let nr=1;nr<=4;nr++) {
      const said = (await g.heard()).filter(v => v!==rule.detach && v!==rule.detach2), now = await g.look(), cars = now.cars.map(b => b.text);
      const where = phone+" "+(level-48)+"."+nr+" "+cars.join("-");
      assert(now.level===level && now.step===nr-1 && now.phase==="build",where+": stoi plansza "+now.level+"."+now.step);
      assert(said.length===1 && said[0].toUpperCase()===now.sign.who,where+": słychać "+said+", a na obrazku jest "+now.sign.who);
      const found = ways(cars,now.sign.who);
      assert(found.length===1 && found[0].length===(level<57 ? 1 : 2),where+": "+found.length+" odpowiedzi "+JSON.stringify(found));
      fits([...now.cars,now.lever,...(now.turn ? [now.turn] : [])],now.screen,where);
      assert(new Set(now.cars.map(b => Math.round(b.w)+"×"+Math.round(b.h))).size===1,where+": wagony różnej wielkości");
      await uncouple(g,now,found[0]);
      const after = await g.look();
      fits(after.side.filter(b => b.text),now.screen,where+" bocznica");
      await g.hears("",where+" przed odjazdem");
      await depart(g,now);
      await g.hears([...cars.filter((_,i) => !found[0].includes(i)),said[0]].join("|"),where+" po odjeździe");
      await goNext(g.page,"#action");
    }
    assert(g.events.levels.map(l => l.level-1).join()===mine.join() && g.events.levels.every(l => l.success && !l.mistakes && !l.hints),"Wyniki: "+JSON.stringify(g.events.levels));
    await g.close();
  }

  // ---------- Nieme bilety ----------
  const words = text => text.replaceAll("·","").toUpperCase().split(" I ");
  const names = list => list.map(w => w.toLowerCase()).join("|");
  const bench = (now,word) => [...now.bench,...now.seats.flat()].find(b => b.who===word);
  const seat = (g,now,word,i,j = 0) => g.finger(bench(now,word),now.seats[i][j]);

  // Pierwsze bilety: gest, pusty wagon, pomyłka ze śladem, poprawka. Bilet milczy, dopóki pociąg nie ruszy.
  async function firstTicket() {
    const g = await open({level:73,completed:stations.slice(0,7)}), {page} = g, rule = await lines(g);
    assert(g.card==="🚂 🎫 "+rule.tickets,"Karta celu: "+g.card);
    await g.hears(rule.tickets,"Wejście");
    let now = await g.look();
    assert(now.tickets.map(t => t.text).join()==="MA·MA,RY·BA" && now.bench.map(b => b.who).sort().join()==="MAMA,RYBA,SOWA","Pierwszy bilet: "+JSON.stringify([now.tickets,now.bench]));
    await g.finger(bench(now,"SOWA"));
    await g.hears("sowa","Dotknięty obrazek");
    assert((await g.look()).moves===0,"Dotknięcie obrazka liczy się jak ruch");
    let noise = await g.sounds();
    await g.finger(now.tickets[0]);
    assert((await g.look()).big.map(p => p.text).join("")==="MA·MA" && await g.sounds()>noise,"Dotknięty bilet się nie powiększył albo jest niemy dla ucha");
    await g.finger(now.tickets[0]);
    assert(!(await g.look()).big.length,"Powiększony bilet nie dał się odłożyć");
    await g.hears("","Dotknięte bilety");

    // Zamiana miejsc, powrót na peron i dźwignia przy pustym wagonie.
    await seat(g,now,"RYBA",0);
    await seat(g,now,"SOWA",0);
    now = await g.look();
    assert(now.seats[0][0].who==="SOWA" && now.bench.some(b => b.who==="RYBA"),"Nowy obrazek nie zastąpił poprzedniego: "+JSON.stringify(now.seats));
    await g.heard();
    noise = await g.sounds();
    await g.finger(now.lever);
    await g.pass(9000,9000);
    now = await g.look();
    assert(now.phase==="build" && !now.mistakes && await g.sounds()>noise,"Pociąg z pustym wagonem ruszył albo dźwignia milczy");
    await g.hears("","Dźwignia przy pustym wagonie");
    await seat(g,now,"RYBA",1);
    await g.hears("ryba","Obrazek w drodze do wagonu");
    // Po pierwszej złej próbie nikt niczego nie czyta, a zeskakują wszystkie obrazki, więc nie widać, który był dobry.
    await depart(g,now);
    await g.hears("","Pierwszy odjazd z sową zamiast mamy");
    now = await g.look();
    assert(now.phase==="build" && now.mistakes===2 && now.seats[0][0].ghost==="SOWA" && now.seats[1][0].ghost==="RYBA" && now.bench.filter(b => b.who).length===3,
      "Po pierwszej pomyłce: "+JSON.stringify([now.mistakes,now.seats,now.bench]));
    assert(g.events.levels.length===1 && !g.events.levels[0].success && g.events.levels[0].mistakes===2,"Zły odjazd nie jest nieudaną próbą: "+JSON.stringify(g.events.levels));
    // Po drugiej pociąg czyta bilety, a zeskakuje tylko to, co siedzi źle.
    await seat(g,now,"SOWA",0);
    await seat(g,now,"RYBA",1);
    await g.heard();
    await depart(g,now);
    await g.hears("mama|ryba","Drugi odjazd z sową zamiast mamy");
    now = await g.look();
    assert(now.phase==="build" && now.mistakes===4 && now.seats[0][0].ghost==="SOWA" && !now.seats[0][0].who && now.bench.some(b => b.who==="SOWA") && now.seats[1][0].who==="RYBA",
      "Po drugiej pomyłce: "+JSON.stringify([now.mistakes,now.seats,now.bench]));
    // Przeczytany wagon jest zamknięty, a pociąg czyta już tylko poprawiony bilet.
    await g.finger(now.seats[1][0],now.seats[0][0]);
    assert((await g.look()).seats[1][0].who==="RYBA","Dobrze posadzona rzecz dała się wyrzucić");
    await seat(g,now,"MAMA",0);
    await g.hears("ryba|mama","Poprawka");
    await depart(g,now);
    await g.hears("mama","Trzeci odjazd");
    // Po przyjeździe bilet można odsłuchać.
    await g.finger(now.tickets[0]);
    await g.hears("mama","Bilet po przyjeździe");
    // Pociąg przeczytał te bilety na głos, więc wracają w innej kolejności i z większą liczbą obrazków. Dopiero teraz plansza jest zaliczona.
    assert((await g.look()).phase==="done" && !g.events.levels.some(l => l.success),"Bilety przeczytane przez pociąg zaliczyły planszę");
    await goNext(page,"#action");
    now = await g.look();
    assert(now.level===73 && now.bench.filter(b => b.who).length===5,"Bilety nie wróciły: "+JSON.stringify([now.level,now.bench]));
    for (const [i,t] of now.tickets.entries()) await seat(g,now,words(t.text)[0],i);
    await depart(g,now);
    const win = g.events.levels.at(-1);
    assert((await g.look()).phase==="done" && win.success && win.level===74 && win.mistakes===4 && win.hints===1 && !g.saved().clean,"Poprawiony pociąg nie dojechał: "+JSON.stringify(win));
    // Ta sama pierwsza litera i ta sama długość nie wystarczą.
    await page.tap("#btnLevels");
    await page.tap('[data-station="74"]');
    now = await g.look();
    assert(now.tickets.map(t => t.text).join()==="KU·RA,LO·DY","Drugi bilet: "+now.tickets.map(t => t.text));
    await seat(g,now,"KURA",0);
    await seat(g,now,"LAMA",1);
    await depart(g,now);
    now = await g.look();
    assert(now.phase==="build" && now.seats[0][0].ghost==="KURA" && now.seats[1][0].ghost==="LAMA","Lama przejechała na bilecie lodów: "+JSON.stringify([now.phase,now.seats]));
    await g.close();
  }

  // Mały bilet odwraca się na wielkie litery bez żarówki. Pierwsza żarówka stawia kropki, druga zabiera zbędny obrazek, obie zostają po powrocie.
  async function bulbs() {
    const g = await open({level:103,completed:except([103,104])}), {page} = g;
    await g.heard();
    let now = await g.look();
    const [plain] = now.tickets, spare = now.bench.map(b => b.who).find(w => !now.tickets.some(t => t.text.toUpperCase()===w));
    assert(now.tickets.every(t => t.text===t.text.toLowerCase()),"Bilety nie są małymi literami: "+now.tickets.map(t => t.text));
    await g.finger(plain);
    now = await g.look();
    await g.finger(now.screen);
    await g.page.clock.runFor(400);
    now = await g.look();
    assert(now.big.map(p => p.text).join("").startsWith(plain.text.toUpperCase()),"Bilet nie odwrócił się na wielkie litery: "+now.big.map(p => p.text));
    await g.finger(now.lever);
    now = await g.look();
    const [flipped] = now.tickets;
    assert(flipped.text===plain.text.toUpperCase() && flipped.size===plain.size && flipped.w===plain.w && now.phase==="build","Odwrócony bilet: "+JSON.stringify([plain,flipped]));
    assert(await page.textContent("#btnHint")==="💡2","Odwrócenie biletu zużyło żarówkę");

    await page.tap("#btnHint");
    now = await g.look();
    const cut = now.tickets.filter(t => t.text.includes("·"));
    assert(cut.length===1 && words(cut[0].text)[0].length===cut[0].text.length-1 && now.bench.filter(b => b.who).length===4,"Pierwsza żarówka: "+now.tickets.map(t => t.text));
    await page.tap("#btnHint");
    await g.pass(1000);
    now = await g.look();
    assert(!bench(now,spare) && now.bench.filter(b => b.who).length===3,"Druga żarówka nie zabrała "+spare+": "+now.bench.map(b => b.who));
    await g.hears("","Żarówki przy biletach");
    await page.tap("#btnHint");
    assert(g.actions("hint_blocked").length===1 && g.saved().hints[103]===2,"Trzecia żarówka");
    // Od nowa i wyjście na inną planszę nie oddają żarówek ani tego, co pokazały. Lista plansz już pulsuje, więc nigdy nie stoi.
    await page.tap("#btnReset");
    for (const level of [104,103]) {
      await page.tap("#btnLevels",{force:true});
      await page.tap(`[data-station="${level}"]`);
    }
    now = await g.look();
    assert(now.level===103 && now.tickets.filter(t => t.text.includes("·")).length===1 && !bench(now,spare) && await page.textContent("#btnHint")==="💡0","Pomoc zniknęła po powrocie: "+now.tickets.map(t => t.text));
    for (const [i,t] of now.tickets.entries()) await seat(g,now,words(t.text)[0],i);
    await depart(g,now);
    const win = g.events.levels.at(-1);
    assert(win.success && win.level===104 && win.hints===2,"Wynik z żarówkami: "+JSON.stringify(win));
    await g.close();
  }

  const touchable = now => [...now.tickets,...now.seats.flat(),...now.bench,now.lever,now.turn];
  // Wszystkie bilety: program czyta narysowany napis i szuka obrazka. Do odjazdu słychać tylko nazwy dotkniętych obrazków.
  async function rides(phone,mine) {
    const g = await open({level:mine[0],completed:except(mine)},phone), {page} = g, rule = await lines(g);
    for (const level of mine) {
      const now = await g.look(), texts = now.tickets.map(t => t.text), where = phone+" bilet "+(level-72)+" "+texts;
      assert(now.level===level && now.phase==="build",where+": stoi plansza "+now.level);
      const said = await g.heard(), wanted = texts.map(words), taken = [];
      assert(said.every(v => v===rule.tickets),where+" na wejściu: słychać "+said);
      const people = now.bench.map(b => b.who);
      assert(people.length===wanted.flat().length+1 && wanted.flat().every(w => people.filter(p => p===w).length===1),where+": obrazki "+people);
      fits(touchable(now),now.screen,where);
      // Poza stałym tytułem gry, w którym jest „Pociąg”.
      const written = await page.evaluate(() => document.body.innerText.replace($("name").innerText,"")+[...document.querySelectorAll("*")].map(e => [e.ariaLabel,e.title].join(" ")).join(" "));
      for (const w of wanted.flat()) assert(!new RegExp("(?<!\\p{L})"+w+"(?!\\p{L})","iu").test(written),where+": strona podaje napis "+w);
      for (const [i,list] of wanted.entries()) for (const [j,w] of list.entries()) { await seat(g,now,w,i,j);taken.push(w); }
      await g.hears(names(taken),where+" przed odjazdem");
      await depart(g,now);
      await g.hears(names(wanted.flat()),where+" po odjeździe");
      assert(await page.evaluate(() => phase)==="done",where+": przeczytane bilety nie przeszły");
      await goNext(page,"#action");
    }
    assert(g.events.levels.map(l => l.level-1).join()===mine.join() && g.events.levels.every(l => l.success && !l.mistakes && !l.hints),"Wyniki: "+JSON.stringify(g.events.levels));
    await g.close();
  }

  // Tablice: dawne stacje bez zmian, rozdziały po kolei, jedno rozwiązanie i zgadywanie, które się nie opłaca.
  async function table() {
    const g = await open({level:49,completed:except([49])}), {page} = g;
    const {old,routed,boards,trains,drawn} = await page.evaluate(() => ({old:JSON.stringify(LEVELS.slice(0,49)),routed:routes,
      boards:routes.tickets.map(i => LEVELS[i][0]),trains:routes.detach.map(i => LEVELS[i]),drawn:[...pictures.pl.keys()].filter(w => ART[wordKey(w)])}));
    assert(createHash("sha1").update(old).digest("hex").startsWith("f83704a7a8d9"),"Dawna stacja zmieniła znaczenie, a jej numer jest w zapisach");
    assert(routed.syllables.filter(i => i<49).sort((a,b) => a-b).join()===[...stations].sort((a,b) => a-b).join() && routed.detach.join()===detach.join() && routed.tickets.join()===tickets.join(),"Numery tras: "+JSON.stringify(routed));
    assert(chapters.every((n,k) => boards.filter(b => b.chapter===k).length===n) && boards.every((b,i) => !i || b.chapter>=boards[i-1].chapter),"Rozdziały biletów");
    // Stacja przechodzi czysto z najwyżej jedną pomyłką na cztery słowa: ani stałe miejsce, ani los nie wystarczą.
    for (const [s,station] of trains.entries()) for (const [bot,pick] of [["pierwszy",(n,k) => range(0,k)],["ostatni",(n,k) => range(n-k,k)]]) {
      const hits = station.filter(t => ways(t.cars,t.word).some(out => out.join()===pick(t.cars.length,t.cars.length-t.parts.length).join())).length;
      assert(hits<=2,"Odczepianie wagonu, który stoi "+bot+", przechodzi stację "+(s+1));
    }
    // Bot sadza losowo obrazki, które zgadzają się z biletem tylko w jednej rzeczy. Dwie plansze z rzędu udają mu się najwyżej raz na 12 prób.
    const orders = (list,n) => n ? list.flatMap((w,i) => orders(list.filter((_,j) => j!==i),n-1).map(rest => [w,...rest])) : [[]];
    const traits = {los:() => 0,"pierwsza litera":w => w[0],"długość":w => w.length,"litera i długość":w => w[0]+w.length,"ostatnia litera":w => w.at(-1)};
    const luck = boards.map(({tickets,cards}) => Object.values(traits).map(trait => {
      const want = tickets.flat(), fits = orders(cards,want.length).filter(o => o.every((w,i) => trait(w)===trait(want[i])));
      let at = 0;
      const right = tickets.map(t => t.map(() => at++));
      return fits.filter(o => right.every((seats,i) => seats.every(k => tickets[i].includes(o[k])))).length/fits.length;
    }));
    for (const [i,b] of boards.entries()) {
      const list = b.tickets.flat(), name = "Bilet "+(i+1)+" "+list+" / "+b.spare;
      assert(b.cards.length===list.length+1 && new Set(b.cards).size===b.cards.length && b.cards.every(w => drawn.includes(w)),name+": obrazki "+b.cards);
      if (i>=12) assert(list.some(w => b.cards.some(o => o!==w && o[0]===w[0] && Math.abs(o.length-w.length)<=1)),name+": sama pierwsza litera wystarcza");
      if (i>=5) assert(luck[i].every((p,k) => p*luck[i-1][k]<=1/12+1e-9),name+": zgadywanie dwóch plansz z rzędu "+luck[i]+" / "+luck[i-1]);
    }
    // Na telefonie litery każdego biletu mają 5 mm, a obrazki, siedzenia i dźwignia mieszczą się obok siebie.
    const views = await page.evaluate(list => list.map(i => { begin(i);return look(); }),tickets);
    for (const now of views) {
      const where = "Bilet "+(now.level-72)+" "+now.tickets.map(t => t.text);
      fits(touchable(now),now.screen,where);
      assert(now.tickets.every(t => t.size>=44.9),where+": litery niższe niż 5 mm, "+now.tickets.map(t => t.size));
    }
    // Lista ma nową trasę z nagłówkami i mieści się w oknie na szerokość.
    await page.tap("#btnLevels");
    await page.tap('[data-track="tickets"]');
    const tiles = await page.locator("#pickerGrid button").evaluateAll(list => list.map(b => { const box = b.getBoundingClientRect();return box.width>=44 && box.height>=44 && box.left>=0 && box.right<=innerWidth; }));
    assert(tiles.length===140 && tiles.every(Boolean) && await page.locator("#pickerGrid span").count()===8,"Lista biletów: "+tiles.length);
    await g.close();
  }

  // Jeden krok na dowolnej planszy, czytany z ekranu. Mówiące i ciche stacje układa się z podanych sylab.
  async function solve(g) {
    const now = await g.look();
    if (now.tickets) for (const [i,t] of now.tickets.entries()) for (const [j,w] of words(t.text).entries()) await seat(g,now,w,i,j);
    if (now.cars) await uncouple(g,now,ways(now.cars.map(b => b.text),now.sign.who)[0]);
    if (now.tray) for (const text of await g.page.evaluate(() => task.cards ? [task.word] : task.parts.filter((p,i) => slots[i]!==p)))
      await g.finger((await g.look()).tray[await g.page.evaluate(text => layout.tray.findIndex(b => b.text===text),text)]);
    if (now.tray) await g.pass(9000);
    else await depart(g,now);
    assert((await g.look()).phase==="done","Plansza "+now.level+"."+now.step+" nie przeszła");
    await goNext(g.page,"#action");
    return (await g.look()).level;
  }
  // Droga do czytania: gdy sylaby są już ćwiczone, zbędny wagon jest na przemian ze stacjami, a po pierwszej cichej (288) także z biletami.
  // Trzy czyste bilety przenoszą na trzynasty.
  async function journey() {
    const start = {level:20,completed:[0,17,18,19,21,22],progress:{20:{step:3,stats:{moves:0,hints:0,mistakes:0,seconds:1}}}};
    const early = await open(start);
    assert(!(await early.look()).turn,"Znak biletów stoi, zanim dziecko poćwiczyło ich sylaby");
    await early.close();
    const g = await open({...start,completed:[...start.completed,2,24,28,30,...families.filter(i => i!==288)]}), path = [];
    assert((await g.look()).turn,"Po rodzinach sylab nie ma znaku biletów");
    while (path.length<11) {
      const before = (await g.look()).level, after = await solve(g);
      if (after!==before) path.push(after);
    }
    assert(path.join()===[49,288,50,73,1,74,51,75,35,85,52].join(),"Kolejność plansz: "+path);
    assert(g.saved().clean.join()==="73,74,75","Czyste bilety: "+g.saved().clean);
    // Znak na planszy przełącza trasy w obie strony.
    await g.finger((await g.look()).turn);
    assert(tickets.includes((await g.look()).level),"Znak nie prowadzi do biletu: "+(await g.look()).level);
    await g.finger((await g.look()).turn);
    assert(!tickets.includes((await g.look()).level),"Z biletu znak nie prowadzi z powrotem: "+(await g.look()).level);
    await g.close();
    // Z jedną pomyłką w pierwszych trzech biletach łatwe plansze zostają.
    const slow = await open({level:75,completed:[...stations.slice(0,9),...families,49,50,51,73,74],clean:[73]});
    await solve(slow);
    await solve(slow);
    for (let i=0;i<3;i++) await solve(slow);
    assert((await slow.look()).level===76,"Po pomyłce gra przeskoczyła łatwe bilety: "+(await slow.look()).level);
    await slow.close();
  }

  // Zapis sprzed zmiany: osiem stacji w dowolnej kolejności, przerwana dziewiąta i zużyte żarówki.
  async function oldSave() {
    const old = {completed:[17,0,2,1,20,18,21,35,3],level:22,courseSig:"38:1y5ckxf",hints:{0:0,1:2,17:1,22:1},lang:"pl",
      progress:{22:{step:2,stats:{moves:6,hints:1,mistakes:1,seconds:17.47}}},hintsAtWin:{1:2,17:1}};
    const g = await open(old,"pion",213), {page} = g, now = g.saved();
    assert(Object.keys(now).sort().join()===Object.keys(old).sort().join() && now.completed.join()===old.completed.join() && JSON.stringify(now.hintsAtWin)===JSON.stringify(old.hintsAtWin)
      && JSON.stringify(now.progress[22])===JSON.stringify(old.progress[22]),"Stary zapis stracił postęp: "+JSON.stringify(now));
    await page.tap("#btnLevels");
    const done = await page.locator("#pickerGrid .done").evaluateAll(list => list.map(b => +b.dataset.station));
    assert(done.sort((a,b) => a-b).join()==="0,1,2,17,18,20,21,35","Zaliczone stacje na liście: "+done);
    await page.tap('[data-station="22"]');
    assert(await page.evaluate(() => step===2 && stats.mistakes===1) && await page.textContent("#btnHint")==="💡1","Przerwana stacja zaczyna się od nowa");
    // Osiem stacji to za mało ćwiczeń na bilety, ale kto już jakiś zaliczył, ma znak od razu.
    assert(!(await g.look()).turn,"Znak biletów stoi, zanim dziecko poćwiczyło ich sylaby");
    await g.close();
    const rider = await open({...old,completed:[...old.completed,73]},"pion",213);
    assert((await rider.look()).turn,"Z zaliczonym biletem znak zniknął");
    await rider.close();
  }

  // Po kilka stron naraz, żeby laptop nadążał z wczytywaniem.
  await firstTrain();
  await Promise.all([firstTicket(),bulbs(),table(),oldSave()]);
  await Promise.all([journey(),trains("pion",detach.filter(i => i%3===0)),trains("waski",detach.filter(i => i%3===1)),trains("poziom",detach.filter(i => i%3===2))]);
  await Promise.all([rides("pion",tickets.filter(i => i%3===0)),rides("waski",tickets.filter(i => i%3===1)),rides("poziom",tickets.filter(i => i%3===2))]);
  return "24 stacje ze zbędnym wagonem i 140 biletów przeczytanych z ekranu, przeplatanie tras, stary zapis";
}
