// „Zegar i plan dnia”: pełne godziny, połówki i odczyt, prawdziwym dotykiem.
// Test słucha lektora i czyta wskazówki z pikseli. O dobrą odpowiedź nigdy nie pyta gry.
const ROUTE = [1,2,18,19,20,21,3,4,22,23,24,25,26,27,28,29,5,6,7,8,9,10,11,12,13,14,15,16];
const WORDS = {
  pl:{hour:"Godzina ", show:"Pokaż ją na zegarze.", which:"Który zegar ją pokazuje?", now:"Popatrz na zegar. Co teraz robimy?",
    names:["dwunasta","pierwsza","druga","trzecia","czwarta","piąta","szósta","siódma","ósma","dziewiąta","dziesiąta","jedenasta"],
    minutes:["zero pięć","dziesięć","piętnaście","dwadzieścia","dwadzieścia pięć","trzydzieści","trzydzieści pięć","czterdzieści","czterdzieści pięć","pięćdziesiąt","pięćdziesiąt pięć"]},
  en:{hour:"It’s ", show:"Set the clock.", which:"Which clock shows that?", now:"Look at the clock. What’s happening now?",
    names:["twelve","one","two","three","four","five","six","seven","eight","nine","ten","eleven"],
    minutes:["oh five","ten","fifteen","twenty","twenty five","thirty","thirty five","forty","forty five","fifty","fifty five"]},
};
const PERIODS = {Rano:0, Południe:720, "Po południu":720, Wieczór:720};
// Gra zaczyna się od koła kalendarza (calendar_flow.mjs). Tu jest już całe zaliczone, więc zostaje sama trasa zegara.
const WHEEL = Array.from({length:130},(_,i) => 30+i);
// Zapis sprzed rozbudowy: szesnaście plansz w trasie, zużyte podpowiedzi także na planszy bez wygranej.
const OLD = {lang:"pl",level:9,done:[1,2,3,4,5,6,7,8],courseSig:"16:lq4y9c",hints:{5:2,7:1,9:2},hintsAtWin:{5:2}};

const mod = (x,n) => ((x%n)+n)%n;
const angle = (a,b) => Math.abs(mod(a-b+180,360)-180);
const hands = t => ({hour:mod(t,720)/2, minute:mod(t,60)*6});
const digits = text => { const [,h,m] = text.match(/(\d+):(\d\d)/) || []; return h===undefined ? null : h%12*60 + +m; };
// „Godzina ósma” + „trzydzieści” + „Wieczór” → minuty na tarczy i na dobie.
function heard(words = [],lang = "pl") {
  const {hour,names,minutes} = WORDS[lang];
  const at = names.findIndex(name => words.includes(hour+name));
  if (at<0) return null;
  const time = at*60+5*(1+minutes.findIndex(name => words.includes(name))), part = words.find(word => word in PERIODS);
  return {time, day:part===undefined ? null : time+PERIODS[part], words};
}
// Zła odpowiedź ma być typową pomyłką: sąsiednia godzina, a na tarczach zamienione wskazówki.
// Na obrazkach długa wskazówka jest wzięta za godzinę (dwunasta) albo pominięta (pełna zamiast połówki).
function typical(id,target,time) {
  if ([60,660].includes(mod(time-target,720))) return true;
  if (id%2===0) return angle(hands(time).hour,hands(target).minute)<=20 && angle(hands(time).minute,hands(target).hour)<=20;
  return id===27 ? time===0 : mod(time-target,60)===30 && Math.floor(time/60)===Math.floor(target/60);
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

export async function clockFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const open = [];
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
    const g = {page,events,stateBox,card,frame,dial,spot,turn,
      said:() => page.evaluate(() => said),
      last:async () => (await g.said()).at(-1),
      sounds:() => page.evaluate(() => sounds),
      stars:() => page.locator("#stars .on").count(),
      picture:async () => { await frame(); return page.evaluate(() => document.querySelector("#clock").toDataURL()); },
      starts:() => events.actions.filter(a => a.action==="level_start").map(a => JSON.parse(a.detail).level),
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
  // Jedna plansza z trzema godzinami. `slip` psuje drugą z nich, żeby sprawdzić pomyłkę.
  async function series(g,id,{shown,half,stiff,slip,first,turnDay}) {
    const {page,events} = g, times = [], cues = [];
    await g.at(id,"Trasa zegara");
    // O dwunastej wskazówki się zakrywają i sztywnej krótkiej nie dałoby się dotknąć osobno.
    while (stiff && !(await g.dial()).time) await page.tap("#resetBtn");
    for (let k=0;k<3;k++) {
      const goal = heard(await g.last());
      assert(goal,`Plansza ${id}: lektor nie podał godziny, tylko ${JSON.stringify(await g.last())}`);
      assert(goal.time%(half ? 30 : 60)===0,`Plansza ${id}: zła godzina ${goal.words}`);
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
        await setClock(g,goal.time,stiff);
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
    const g = await game({state:{lang:"pl",done:[1,2,18,19,20,21]}}), ring = () => g.page.evaluate(() => ringed().join());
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
    const listened = await series(g,18,{shown:true, first:goal =>
      // Pierwszy odruch to dotknąć cyfry albo samej wskazówki.
      g.answers(async () => page.touchscreen.tap(...await g.spot(goal.time/2,181)),"Dotknięcie cyfry zostaje bez odpowiedzi")});
    const memory = await series(g,19,{slip:true, first:async () => {
      const {hour} = await g.dial();
      await g.answers(async () => page.touchscreen.tap(...await g.spot(hour,100)),"Dotknięcie wskazówki bez kręcenia zostaje bez odpowiedzi");
    }});
    assert(memory.times.includes(0),"Wśród godzin ze słuchu brakuje dwunastej, przy której wskazówki się zakrywają");
    assert([...listened.cues,...memory.cues].join()==="true,false,false,true,false,false","Stałe zdanie pada za często: "+[listened.cues,memory.cues]);
    const laps = await series(g,20,{shown:true, stiff:true, first:() =>
      g.answers(() => g.turn("hour",60),"Sztywna krótka wskazówka milczy albo się kręci")});
    assert(laps.times.map((t,k) => k ? mod(t-laps.times[k-1],720) : 0).slice(1).join()==="120,660","Długa wskazówka nie robi kilku okrążeń: "+laps.times);

    // Cały dzień: krótsza droga do wieczornej godziny kończy się rano. Widać to na niebie.
    const sky = () => page.evaluate(() => document.querySelector("#sky").getContext("2d").getImageData(4,4,1,1).data.slice(0,3).reduce((a,b) => a+b));
    let clock;
    const light = [];
    await series(g,21,{shown:true, turnDay:async (goal,k) => {
      clock ??= (await g.dial()).time;
      if (k===2) {
        await g.turn("hour",(goal.day-720-clock)/2);
        await g.check();
        assert(await g.stars()===2 && (await g.last())[0]==="Sprawdź porę dnia","Zegar przyjął ranek zamiast wieczora");
        clock = goal.day-720;
      }
      for (; goal.day-clock>300; clock += 300) await g.turn("hour",150);
      await g.turn("hour",(goal.day-clock)/2);
      clock = goal.day;
      await g.frame();
      light.push(await sky());
    }});
    assert(light[2]<light[0]*.75,"Wieczorem niebo jest tak jasne jak rano: "+light);
    await g.at(3,"Po pełnych godzinach");
    g.done();
  }

  async function halfHours() {
    const g = await game({width:360,height:740,seed:5,state:{lang:"pl",done:ROUTE.slice(0,6)}}), {page} = g;
    for (const [id,time] of [[3,150],[4,570]]) {
      await g.at(id,"Pierwsze połówki");
      await setClock(g,time);
      await g.check();
      await goNext(page,"#action");
    }
    const mixed = await series(g,22,{shown:true,half:true});
    assert(mixed.times.map(t => t%60).join()==="30,0,30","Połówki powinny przeplatać się z pełną godziną: "+mixed.times);
    const memory = await series(g,23,{half:true,slip:true});
    assert(memory.times.every(t => t%60===30) && memory.times.includes(30),"Brakuje dwunastej trzydzieści: "+memory.times);
    await series(g,24,{shown:true,half:true,stiff:true});
    let clock;
    await series(g,25,{shown:true,half:true,turnDay:async (goal,k) => {
      if (!k) {
        clock = (await g.dial()).time;
        await g.turn("minute",180);
        clock += 30;
        // Pół godziny za wcześnie to jeszcze nie ta pora.
        await g.check();
        assert(!await g.stars(),"Zegar przyjął złą połówkę");
      }
      for (; goal.day-clock>300; clock += 300) await g.turn("hour",150);
      if (goal.day>clock) await g.turn("hour",(goal.day-clock)/2);
      clock = goal.day;
    }});
    await g.at(26,"Po połówkach");
    g.done();
  }

  // Odczyt: słyszana godzina i trzy tarcze albo zegar i trzy obrazki.
  async function reading(ids,{lang,...screen}) {
    const at = ROUTE.indexOf(ids[0]), g = await game({...screen,state:{lang,done:ROUTE.slice(0,at)}}), {page,events} = g, words = WORDS[lang];
    // Godzina podana tylko głosem nie może zginąć razem z kartą startową.
    assert((await g.said()).length===2 && heard(await g.last(),lang),"Po „Graj” nie słychać godziny: "+JSON.stringify(await g.said()));
    let from = 0;
    for (const id of ids) {
      await g.at(id,"Odczyt");
      const byEar = id%2===0, boxes = page.locator(byEar ? "#faces button" : "#plan button"), asked = [];
      const look = async () => {
        const options = [];
        for (const box of await boxes.all()) options.push(byEar ? (await g.dial(box.locator("canvas"))).time : digits(await box.textContent()));
        const target = byEar ? heard(await g.last(),lang).time : (await g.dial()).time;
        const right = options.indexOf(target);
        assert(options.length===3 && right>=0 && options.every(t => t===target || typical(id,target,t)),
          `Plansza ${id}: przy ${target} na ekranie stoją odpowiedzi ${options}`);
        return {options,target,right};
      };
      const cue = (await g.said()).slice(from).flat();
      assert(cue.includes(byEar ? words.which : words.now),`Plansza ${id}: brak pytania, jest ${cue}`);
      assert(await page.isHidden("#display") && (!byEar || !/\d/.test(await page.textContent("#task"))),`Plansza ${id} zdradza godzinę cyframi`);
      // „Sprawdź” bez wyboru i dotknięcie zegara, którego się nie kręci, to nie są błędy ani cisza.
      const sounds = await g.sounds();
      if (byEar) {
        await g.check();
        assert(await g.sounds()>sounds && !events.actions.some(a => a.action==="check"),"„Sprawdź” bez wyboru milczy albo ocenia");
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
    await g.at(ROUTE[at+ids.length],"Po odczycie");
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
    const g = await game({state:OLD}), {page,events} = g;
    await g.at(18,"Zapis sprzed rozbudowy");
    const list = async () => { await page.tap("#lvlLabel"); return page.locator("#choices button"); };
    const rows = await (await list()).evaluateAll(all => all.map(b => [Number(b.dataset.level),b.textContent]));
    assert(rows.map(r => r[0]).join()===[...ROUTE,17].join(),"Lista plansz nie idzie po trasie: "+rows.map(r => r[0]));
    assert(rows.slice(0,28).every(([id,text],i) => text===i+1+(OLD.done.includes(id) ? " ✓" : "")),"Lista zgubiła zaliczenia albo numery: "+rows);
    // Plansza z wygraną, z jedną zużytą i bez wygranej: żadna podpowiedź nie wraca.
    for (const [id,left] of [[5,0],[7,1],[9,0]]) {
      if (id!==5) await list();
      await page.tap(`#choices [data-level="${id}"]`);
      assert(await page.textContent("#hintBtn")==="💡"+left,`Stary zapis: plansza ${id} ma ${await page.textContent("#hintBtn")} zamiast 💡${left}`);
    }
    await list();
    await page.tap('#choices [data-level="18"]');
    await quick(g);
    for (const next of [19,20,21,22]) {
      assert(await page.evaluate(() => solve()),"Plansza przed "+next+" nie daje się skończyć");
      await page.tap("#action");
      await g.at(next,"Nowe plansze ze starego zapisu");
    }
    const now = JSON.parse(g.stateBox.raw);
    assert(OLD.done.every(id => now.done.includes(id)) && JSON.stringify(now.hints)===JSON.stringify(OLD.hints) &&
      JSON.stringify(now.hintsAtWin)===JSON.stringify(OLD.hintsAtWin) && Object.keys(now).sort().join()===Object.keys(OLD).sort().join(),
      "Stary zapis zmienił kształt albo coś zgubił: "+g.stateBox.raw);
    g.done();

    // Ktoś przeszedł już wszystko: dostaje nowe plansze, a koniec trasy nadal otwiera swobodną zabawę.
    const full = await game({state:{...OLD,level:17,done:Array.from({length:16},(_,i) => i+1)}});
    await full.at(18,"Skończona dawna trasa");
    await quick(full);
    for (const id of ROUTE.filter(n => n>17)) {
      await full.at(id,"Brakujące plansze po kolei");
      assert(await full.page.evaluate(() => solve()),"Plansza "+id+" nie daje się skończyć");
      assert(full.events.progress.at(-1).done===(id===29),"Zły koniec trasy po planszy "+id);
      await full.page.tap("#action");
    }
    await full.at(5,"Po ostatniej nowej planszy gra powtarza następną z trasy");
    await full.page.tap("#lvlLabel");
    await full.page.tap('#choices [data-level="16"]');
    assert(await full.page.evaluate(() => solve()),"Plansza 16 nie daje się skończyć");
    await full.page.tap("#action");
    await full.at(17,"Koniec trasy");
    full.done();
  }

  // Wszystkie pytania naraz, a potem zgadywanie: losowo, zawsze to samo miejsce, po kolei,
  // na obrazkach sama liczba, na zegarze równe kroki.
  async function guessing() {
    const g = await game({seed:11,state:{done:ROUTE}}), {page} = g;
    await quick(g);
    const drawn = await page.evaluate(() => [26,27,28,29].flatMap(id => Array.from({length:200},() => {
      start(id);
      return [id,mission.target,mission.options];
    })));
    for (const [id,target,options] of drawn)
      assert(options.includes(target) && new Set(options).size===3 && options.every(t => t===target || typical(id,target,t)),
        `Plansza ${id}: przy ${target} nietypowe odpowiedzi ${options}`);
    assert(new Set(drawn.map(([id,target]) => id+":"+target)).size===60,"Odczyt nie obejmuje wszystkich godzin i połówek");
    const rates = await page.evaluate(() => {
      const results = [];
      for (const name of ["logAction","saveState","reportProgress","speak","speakCheer","speakSeq","stopSpeak"]) KidsBridge[name] = () => {};
      KidsBridge.logLevel = (level,success,mistakes) => results.push(mistakes);
      const size = t => t%720 || 720, by = place => () => [0,1,2].sort((a,b) => size(mission.options[a])-size(mission.options[b]))[place];
      const ways = {losowo:() => Math.floor(Math.random()*3), pierwsza:() => 0, druga:() => 1, trzecia:() => 2, "po kolei":n => n%3};
      const out = {};
      for (const id of [26,27,28,29]) for (const [name,way] of Object.entries(id%2 ? {...ways,najmniejsza:by(0),środkowa:by(1),największa:by(2)} : ways)) {
        let passed = 0, thrown = 0;
        for (let round=0;round<240;round++) {
          results.length = 0;
          start(id);
          for (let n=0;state.level===id && !won;n++) { choose(way(n)); check(); settle(); }
          if (!won) thrown++;
          else if (results[0]<=1) passed++;
        }
        out[id+" "+name] = [passed/240,thrown/240];
      }
      // Na zegarze: krok, „Sprawdź”, krok, „Sprawdź”…
      for (const id of [20,21,22,23,24,25]) for (const step of [30,60]) {
        let passed = 0, thrown = 0;
        for (let round=0;round<40;round++) {
          results.length = 0;
          start(id);
          for (let n=0;n<60 && state.level===id && !won;n++) { setTime(minutes+step); check(); }
          if (!won) thrown++;
          else if (results[0]<=1) passed++;
        }
        out[id+" co "+step+" minut"] = [passed/40,thrown/40];
      }
      return out;
    });
    for (const [name,[passed,thrown]] of Object.entries(rates)) {
      const byNumber = /najmniejsza|środkowa|największa/.test(name);
      assert(passed<=(byNumber ? .3 : .15) && thrown>=.3,`Zgadywanie przechodzi za często: ${name}: ${passed}, odesłane ${thrown}`);
    }
    return Object.keys(rates).length;
  }

  async function bulb() {
    let g = await game({state:{lang:"pl",level:26,done:ROUTE.slice(0,12)}});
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
    // Każda nowa plansza ma dwie różne, niepuste podpowiedzi.
    for (const id of ROUTE.filter(n => n>17 && n!==26)) {
      await g.page.evaluate(id => start(id),id);
      const from = (await g.said()).length;
      for (let i=0;i<2;i++) await g.page.tap("#hintBtn");
      const lines = (await g.said()).slice(from).flat();
      assert(lines.length===2 && lines[0]!==lines[1] && lines.every(line => line.length>20),`Plansza ${id}: podpowiedzi ${JSON.stringify(lines)}`);
    }
    g.done();
  }

  // Wszystkie nowe plansze, wygrana, pomoc i lista na trzech ekranach.
  async function layout(width,height) {
    const g = await game({width,height,state:{lang:"pl",done:ROUTE.slice(0,2)}}), {page} = g;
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
    for (const id of ROUTE.filter(n => n>17)) {
      await page.evaluate(id => start(id),id);
      await g.frame();
      await measure("plansza "+id);
      if (id===26) {
        const times = async () => { const all = []; for (const face of await page.locator("#faces canvas").all()) all.push((await g.dial(face)).time); return all.join(); };
        const before = await times();
        await page.setViewportSize({width:height,height:width});
        await measure("obrót na planszy 26");
        assert(await times()===before,"Obrót ekranu zmienił tarcze: "+[before,await times()]);
        await page.setViewportSize({width,height});
        await g.frame();
      }
      if (id%4===3 || id===26) {
        assert(await page.evaluate(() => solve()),"Plansza "+id+" nie daje się skończyć");
        await g.frame();
        await measure("wygrana na "+id);
      }
    }
    await page.tap("#lvlLabel");
    await measure("lista plansz");
    await page.tap("#close");
    await page.tap("#helpBtn");
    await measure("pomoc");
    g.done();
  }

  try {
    await thirdBoard();
    // Części nie zależą od siebie, więc idą naraz. Błąd jednej nie zasłania pozostałych.
    const parts = await Promise.allSettled([wholeHours(),halfHours(),reading([26,27],{lang:"pl",seed:7}),reading([28,29],{lang:"en",width:840,height:385,seed:9}),oldSave(),
      guessing(),bulb(),layout(411,840),layout(360,740),layout(840,385),nearMiss()]);
    const errors = parts.filter(part => part.status==="rejected").map(part => part.reason.message.split("\n")[0]);
    assert(!errors.length,errors.join("\n  "));
    return "12 nowych plansz dotykiem, stary zapis, "+parts[5].value+" sposobów zgadywania";
  } finally {
    await Promise.all(open.map(ctx => ctx.close()));
  }
}
