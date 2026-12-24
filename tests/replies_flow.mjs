// Dotknięcie rzeczy, której nie da się ruszyć, też ma odpowiedź: rzecz drga, słychać stuknięcie, a uchwyty pulsują.
// Gra nie mówi wtedy ani słowa i nie liczy ruchu, błędu ani podpowiedzi. Do tego duży wzór koloru w warsztacie.
const PHONE = {width:411,height:840}, NARROW = {width:360,height:740}, WIDE = {width:840,height:385};

// Zapisy gier sprzed tej zmiany: zaliczone plansze i obie podpowiedzi zużyte na otwartej.
const SAVES = {
  "warsztat-tworczy": ["#hintBtn","#resetBtn",'{"level":2,"lang":"pl","done":[1,7],"hints":{"2":2},"gallery":[],"studio":"pixels","courseSig":"16:lq4y9c"}'],
  "misje-poza-ekranem": ["#hintBtn","#resetBtn",'{"lang":"pl","missionId":2,"courseSig":"24:qlv01f","done":{"1":{"selfEval":"easy"},"9":{"selfEval":"together"}},"hints":{"2":2},"started":1798051634269,"timerStart":0,"elapsed":0}'],
  "lustra-i-peryskop": ["#btnHint","#btnReset",'{"lang":"pl","route":0,"courseSig":"15:b3p4g0","level":3,"done":[1,2,5],"hintsAtWin":{},"hints":{"1":0,"2":0,"3":2,"4":0,"5":0,"6":0,"7":0,"8":0,"9":0,"10":0,"11":0,"12":0,"13":0,"14":0,"15":0}}'],
  "piaskownica-materialow": ["#hint","#reset",'{"lang":"pl","level":2,"courseSig":"14:j76ftt","done":[1,4],"hints":[0,1,2,0,0,0,0,0,0,0,0,0,0,0,0,0]}'],
};

// Działa w stronie. Film to kolejne klatki: czas i wygląd każdego śledzonego miejsca (na płótnie także jego piksele).
function camera() {
  window.sounds = [];
  for (const {prototype} of [AudioScheduledSourceNode,AudioBufferSourceNode]) {
    const start = prototype.start;
    prototype.start = function(...args) { window.sounds.push(performance.now()); return start.apply(this,args); };
  }
  function look([selector,x,y,r]) {
    const el = document.querySelector(selector), box = el.getBoundingClientRect(), style = getComputedStyle(el);
    const shape = [box.x,box.y,box.width,box.height].map(v => v.toFixed(1)).join()+style.boxShadow+style.outline+style.filter+style.opacity;
    if (!r) return shape;
    const kx = el.width/box.width, ky = el.height/box.height; // płótno piaskownicy jest rozciągnięte
    const {data} = el.getContext("2d").getImageData((x-box.x-r)*kx,(y-box.y-r)*ky,2*r*kx,2*r*ky);
    return shape+data.reduce((hash,v) => (hash*31+v)|0,0);
  }
  // Zanim odda głos, czeka na osiem jednakowych klatek z rzędu: ucichła poprzednia odpowiedź, a komputer nadąża z rysowaniem.
  // `start` to pierwsza klatka, na której zmieniło się pierwsze miejsce, czyli dotknięta rzecz.
  window.film = (spots,ms,touch) => new Promise(ready => {
    const frames = [], events = [], since = performance.now();
    let from = touch ? Infinity : since, start = touch ? 0 : since;
    if (touch) for (const type of ["pointerdown","pointerup","click"]) addEventListener(type,() => {
      events.push(performance.now());
      if (type==="pointerdown") from = events.at(-1);
    },{capture:true,once:true});
    window.tape = new Promise(done => requestAnimationFrame(function next() {
      const now = performance.now();
      frames.push([now,...spots.map(look)]);
      const calm = frames.slice(-8), last = events.at(-1) ?? since+8000;
      if (!touch || calm.length===8 && now-calm[0][0]<400 && new Set(calm.map(f => f.slice(1).join())).size===1 || now>since+5000) ready();
      if (!start && now>=from && frames.at(-1)[1]!==frames.findLast(([t]) => t<from)?.[1]) start = now;
      // `click` bywa spóźniony, więc bez odpowiedzi film czeka na niego dłużej.
      if (start ? now<start+ms : now<last+(events.length===3 ? 450 : 2000) || frames.filter(([t]) => t>=last).length<9) requestAnimationFrame(next);
      else done({from,start,events,frames,sounds:window.sounds.filter(t => t>=from)});
    }));
  });
}
// Odpowiedź ma przyjść w 0,3 s od zdarzenia, które ją wywołało. Na bardzo zajętym komputerze: w ośmiu klatkach.
function prompt({events,frames},time) {
  const since = Math.max(...events.filter(t => t<=time));
  return time<=since+300 || frames.filter(([t]) => t>since && t<time).length<8;
}
const moving = ({start,frames},spot,since,till) =>
  new Set(frames.filter(([t]) => t>=start+since && t<start+till).map(f => f[spot+1])).size>1;
// Między klatkami odległymi o ponad 0,1 s drganie mogło zniknąć z filmu.
const sparse = ({from,frames}) => frames.some(([t],i) => t>from && t-frames[i-1][0]>100);

export async function repliesFlow(browser,{attachKidsEnv,startGame,assert}) {
  const bad = new Map();
  async function open(id,{size=PHONE,save="",counters="0"} = {}) {
    const ctx = await browser.newContext({viewport:size,hasTouch:true,isMobile:true,deviceScaleFactor:2});
    const page = await ctx.newPage(), stateBox = {raw:save};
    page.setDefaultTimeout(8000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(camera);
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const tap = ([x,y]) => page.touchscreen.tap(x,y);
    async function drag(...way) {
      await finger("touchStart",way[0]);
      for (let k=1; k<way.length; k++) for (let i=1; i<=8; i++)
        await finger("touchMove",way[k-1].map((v,axis) => v+(way[k][axis]-v)*i/8));
      await finger("touchEnd");
    }
    const middle = selector => page.evaluate(sel => {
      const r = document.querySelector(sel).getBoundingClientRect();
      return [r.x+r.width/2,r.y+r.height/2];
    },selector);
    const wrong = text => bad.set(id,(bad.get(id) ?? new Set()).add(text));
    const count = async () => JSON.stringify([await page.evaluate(counters),events.levels.length,stateBox.raw]);
    const voice = () => events.speaks.length+events.speakSeqs.length;
    const dead = () => events.actions.filter(a => a.action==="dead_tap").length;
    // Jedno dotknięcie z kamerą. `spots` to miejsca do obejrzenia, pierwsze należy do dotkniętej rzeczy.
    async function touch(name,at,spots,{ms=450,counts=false,talks=false} = {}) {
      let tape, before, said, old, tries = 0;
      do {
        await page.evaluate(([spots,ms]) => window.film(spots,ms,true),[spots,ms]);
        before = await count(); said = voice(); old = dead();
        await tap(at);
        tape = await page.evaluate(() => window.tape);
      } while (!tape.start && sparse(tape) && ++tries<4);
      if (new Set(tape.frames.filter(([t]) => t<tape.from).slice(-8).map(f => f[1])).size>1) wrong(name+": rusza się już przed dotknięciem");
      if (!tape.start || !prompt(tape,tape.start)) wrong(name+": nic nie drgnęło");
      if (!talks && !tape.sounds.some(t => prompt(tape,t))) wrong(name+": nie słychać stuknięcia");
      if (!talks && voice()!==said) wrong(name+": odzywa się lektor");
      if ((await count()!==before)!==counts) wrong(name+(counts ? ": to nie jest ruch" : ": zmienia się wynik, zapis albo licznik ruchów"));
      // Obrazek misji działa, więc nie jest dotknięciem na próżno.
      if (dead()-old!==+(!counts && id!=="misje-poza-ekranem")) wrong(name+": zły zapis dead_tap w dzienniku gry");
      return tape;
    }
    // Drganie jest krótkie, a uchwyt pulsuje ok. 1,5 s i przestaje.
    async function pulse(name,at,spots,options) {
      const tape = await touch(name,at,spots,{ms:2700,...options});
      if (moving(tape,0,700,2700)) wrong(name+": drga za długo");
      for (let k=1; k<spots.length; k++) {
        if (!moving(tape,k,600,1300)) wrong(name+": uchwyt "+k+" nie pulsuje");
        if (moving(tape,k,2200,2700)) wrong(name+": uchwyt "+k+" pulsuje bez końca");
      }
    }
    return {ctx, page, events, stateBox, tap, drag, middle, touch, pulse, wrong, voice};
  }

  async function workshop() {
    const {ctx, page, events, tap, drag, middle, touch, pulse, wrong, voice} = await open("warsztat-tworczy",{counters:"[moves,mistakes,used()]"});
    for (const level of [1,2,3]) {
      await page.evaluate(n => start(n),level);
      const say = {talks:true}; // obrazek i pusta miska mówiły już wcześniej, czego brakuje
      await touch("obrazek na planszy "+level,await middle("#picture"),[["#picture"]],say);
      await touch("miska na planszy "+level,await middle("#mixer"),[["#mixer"]],say);
      if (level<3) await touch("wzór koloru na planszy "+level,await middle("#target"),[["#target"]]);
    }
    await pulse("wzór koloru",await middle("#target"),[["#target"],["#tube0"],["#tube4"]]);
    const said = voice();
    for (let i=0; i<3; i++) await tap(await middle("#picture"));
    await page.waitForTimeout(150);
    if (voice()>said+1) wrong("szybkie stukanie w obrazek zaczyna to samo zdanie od nowa");
    await page.evaluate(() => start(1));
    for (const tube of ["#tube1","#tube2"]) await tap(await middle(tube));
    await touch("tubka przy pełnej misce",await middle("#tube0"),[["#tube0"]],{talks:true});
    await touch("ta sama tubka drugi raz",await middle("#tube0"),[["#tube0"]]);
    // Pędzel w misce zaprasza do mieszania: kółko palcem działa jak stuknięcie, a lektor prosi o nie raz na planszę.
    const [x,y] = await middle("#mixer"), stir = () => drag([x+60,y],[x,y+25],[x-60,y],[x,y-25],[x+60,y]);
    for (const time of ["pierwsze","drugie"]) {
      await stir();
      await page.waitForFunction(() => mixed,null,{timeout:4000}).catch(() => wrong(time+" kółko palcem w misce nie miesza farb"));
      if (events.speakSeqs.flat().filter(s => s.text==="Teraz zamieszaj w misce.").length!==1) wrong(time+" mieszanie: lektor nie prosi o nie dokładnie raz");
      await tap(await middle("#washBtn"));
      for (const tube of ["#tube1","#tube2"]) await tap(await middle(tube));
    }
    const cell = (col,row) => page.evaluate(([col,row]) => {
      const r = document.querySelector("#board").getBoundingClientRect();
      return [r.x+(col+.5)*r.width/6,r.y+(row+.5)*r.height/6];
    },[col,row]);
    await page.evaluate(() => start(7));
    await pulse("stała kratka",await cell(1,1),[["#board"],["#palette .swatch"]]);
    await touch("wolna kratka",await cell(4,1),[["#board",...await cell(4,1),20]],{counts:true,talks:true});
    await page.evaluate(() => start(14));
    await pulse("miś",await middle("#band"),[["#band"],["#modelBtn"]]);
    await touch("nuta z kłódką",await page.evaluate(() => {
      const r = document.querySelector("#beats").getBoundingClientRect(), g = gridGeometry();
      return [r.x+75*r.width/g.width,r.y+49*r.height/g.height];
    }),[["#beats"]]);
    await ctx.close();
  }

  // Wzór koloru: kiedyś 17–23 px. Obrazek do malowania nie może przez niego zmaleć.
  async function sample([size,least,picture]) {
    const {ctx, page, wrong} = await open("warsztat-tworczy",{size});
    for (const lang of ["pl","en"]) for (let level=1; level<=6; level++) {
      const problems = await page.evaluate(([lang,level,least,picture]) => {
        state.lang = lang;
        start(level);
        const target = document.getElementById("target"), out = [], xs = [], ys = [];
        const box = id => document.getElementById(id).getBoundingClientRect(), {x,y,width,height} = box("target");
        for (let i=0; i<=width; i++) for (let j=0; j<=height; j++) if (document.elementFromPoint(x+i,y+j)===target) { xs.push(x+i); ys.push(y+j); }
        const drop = {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
        const text = id => { const range = document.createRange(); range.selectNodeContents(document.getElementById(id)); return range.getBoundingClientRect(); };
        const over = (a,b) => a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom;
        const side = Math.min(drop.right-drop.left,drop.bottom-drop.top);
        if (!(side>=least)) out.push("wzór ma tylko "+Math.round(side)+" px");
        if (over(drop,{left:0,top:0,right:68,bottom:56})) out.push("wzór wchodzi pod ⬅");
        for (const id of ["title","message"]) {
          if (over(drop,text(id))) out.push("wzór zasłania "+id);
          if (text(id).right>innerWidth || text(id).left<0) out.push(id+" wychodzi poza ekran");
        }
        for (const id of ["picture","lvlLabel"]) if (over(drop,box(id)) || over(text("message"),box(id))) out.push(id+" nachodzi na nagłówek");
        if (box("picture").height<picture) out.push("obrazek zmalał do "+Math.round(box("picture").height)+" px");
        return out;
      },[lang,level,least,picture]);
      for (const text of problems) wrong(size.width+"×"+size.height+": "+text);
    }
    await ctx.close();
  }

  async function missions() {
    const {ctx, page, events, tap, middle, touch, wrong, voice} = await open("misje-poza-ekranem",{counters:"[score(),used()]"});
    for (const id of [1,2,3]) {
      await page.evaluate(id => select(id),id);
      const said = voice(), task = await page.textContent("#task"), at = await middle("#art");
      await touch("obrazek misji "+id,at,[["#art"]],{talks:true});
      const told = voice();
      if (told===said || events.speaks.at(-1).text!==task) wrong("obrazek misji "+id+" nie powtarza polecenia");
      await tap(at);
      await page.waitForTimeout(150);
      if (voice()>told) wrong("drugie szybkie dotknięcie zaczyna polecenie "+id+" od nowa");
    }
    // Dymek z podpowiedzią leży na obrazku, ale nim nie jest.
    await page.tap("#hintBtn");
    const said = voice();
    await tap(await middle("#hintText"));
    await page.waitForTimeout(150);
    if (voice()!==said || !await page.isVisible("#idea")) wrong("dotknięcie dymka zamyka podpowiedź");
    await page.waitForTimeout(4600);
    await tap(await page.evaluate(() => { const r = document.querySelector("#art").getBoundingClientRect(); return [r.x+r.width/2,r.y+60]; }));
    await page.waitForTimeout(150);
    if (voice()!==said+1) wrong("po chwili obrazek już nie powtarza polecenia");
    if (events.levels.length || events.actions.some(a => a.action==="offline_mission_done")) wrong("dotykanie obrazka zalicza misję");
    await ctx.close();
  }

  async function mirrors() {
    const {ctx, page, events, tap, drag, touch, pulse, wrong, voice} = await open("lustra-i-peryskop",{counters:"[moves,misses]"});
    const at = (x,y) => page.evaluate(([x,y]) => {
      const r = canvas.getBoundingClientRect();
      return [r.left+(x-viewX)*scale,r.top+(y-viewY)*scale];
    },[x,y]);
    const part = i => page.evaluate(i => { const o = m.parts[i], k = add(o,dir(o.a),ringRadius()); return {...o,knob:[k.x,k.y]}; },i);
    const spot = async (x,y,r=30) => ["#scene",...await at(x,y),r];
    const load = level => page.evaluate(level => loadMission(level),level);
    // Dotknięcie przyrządu to jeden krok w prawo, także na samym kółku.
    async function step(name,i,knob=false) {
      const old = await part(i), [x,y] = knob ? old.knob : [old.x,old.y];
      await touch(name,await at(x,y),[await spot(old.x,old.y,14)],{counts:true});
      const now = await part(i);
      if (now.a!==(old.a+375)%360 || now.x!==old.x || now.y!==old.y) wrong(name+": to nie jest jeden krok obrotu");
    }
    for (const level of [1,2,3]) {
      await load(level);
      const things = await page.evaluate(() => [
        ...m.goals.map(g => ["cel",g.x,g.y,0,30]), ...m.walls.map(w => ["mur",w.x+w.w/2,w.y+w.h/2,w.h/2-16,12]),
        ...m.live ? [["latarka",m.source.x-34,m.source.y,0,30]] : []]);
      for (const [name,x,y,lower,r] of things) await touch(name+" na planszy "+level,await at(x,y),[await spot(x,y+lower,r)]);
      await step("lustro na planszy "+level,0);
    }
    // Stukanie w lustro, aż kryształ zaświeci: światło idzie za lustrem, więc kolejne kroki to nie błędy ani powód do mówienia.
    await load(1);
    await page.waitForTimeout(150);
    const said = voice(), mirror = await at(270,300);
    for (let i=0; i<9; i++) await tap(mirror);
    await page.waitForTimeout(150);
    if (voice()!==said) wrong("stukanie w lustro na planszy 1 powtarza polecenie");
    await tap(mirror);
    await page.waitForTimeout(150);
    const last = events.levels.at(-1);
    if (last?.level!==1 || !last.success || last.mistakes || last.moves!==10) wrong("dziesięć stuknięć w lustro na planszy 1 zapisuje się jako "+JSON.stringify(last));
    await load(2);
    const {x,y} = await page.evaluate(() => m.goals[0]), {knob} = await part(1);
    await pulse("skarb",await at(x,y),[await spot(x,y),await spot(...knob,28)]);
    await step("kółko lustra",1,true);

    // Przeciąganie zostaje bez zmian: kółko staje pod palcem, bez dodatkowego kroku, i plansza 3 świeci.
    await load(3);
    const around = a => at(160+46*Math.cos(a*Math.PI/180),80+46*Math.sin(a*Math.PI/180));
    await drag(...await Promise.all([75,60,45,30].map(around)));
    if (await page.evaluate(() => m.parts[0].a!==30 || moves!==1)) wrong("obrót kółkiem na planszy 3 daje inny kąt niż dotąd");
    const flash = async () => {
      await tap(await at(...await page.evaluate(() => { const p = powerButton(); return [p.x,p.y]; })));
      await page.waitForFunction(() => !flight && result);
      return page.evaluate(() => won);
    };
    if (!await flash()) wrong("plansza 3 nie świeci po obrocie kółkiem");

    // Plansza 6: mur nie zasłania miejsca w tacce, a trasę da się ułożyć palcem.
    await load(6);
    const slots = await page.evaluate(([a,b]) => {
      const r = canvas.getBoundingClientRect(), k = canvas.width/r.width, c = canvas.getContext("2d");
      const [p,q] = [a,b].map(([x,y]) => c.getImageData(Math.round((x-r.left-30)*k),Math.round((y-r.top-30)*k),Math.round(60*k),Math.round(60*k)).data);
      return p.reduce((n,v,i) => n+(Math.abs(v-q[i])>40),0)/p.length;
    },[await at(120,405),await at(200,405)]);
    if (slots>.02) wrong("mur na planszy 6 zasłania "+Math.round(slots*100)+"% środkowego miejsca w tacce");
    await drag(await at(100,140),await at(160,80));
    if (await page.evaluate(() => m.parts[1].x!==160 || m.parts[1].y!==80 || m.parts[1].a!==60 || moves!==1)) wrong("przesunięcie lustra zmienia też jego kąt");
    await drag(await at(280,320),await at(160,320));
    for (let i=0; i<5; i++) await tap(await at(160,80));
    await page.tap("#scene",{position:await page.evaluate(() => ({x:(160-viewX)*scale,y:(320-viewY)*scale}))});
    for (let i=0; i<5; i++) await page.tap("#minus");
    if (!await flash()) wrong("plansza 6 nie świeci przy lustrach "+JSON.stringify(await page.evaluate(() => m.parts.map(o => [o.x,o.y,o.a]))));
    await ctx.close();
  }

  async function sandbox() {
    const {ctx, page, events, tap, drag, middle, touch, pulse, wrong, voice} = await open("piaskownica-materialow",{counters:"[moves,mistakes,hints]"});
    const at = (x,y) => page.evaluate(([x,y]) => { const r = scene.getBoundingClientRect(); return [r.x+(x+.5)*sx,r.y+(y+.5)*sy]; },[x,y]);
    const glass = [["#scene"]];
    await touch("lewa miska",await at(40,100),glass);
    await touch("ścianka na środku",await at(80,60),glass);
    await touch("lejek",await at(15,45),glass);
    await pulse("prawa miska",await at(120,100),[["#scene"],["#palette .tool"],["#overlay",...await at(120,17),24]]);
    await touch("miejsce do sypania",await at(120,17),[["#scene",...await at(120,17),30]],{counts:true});
    await page.evaluate(() => start(2));
    await touch("skała nad doniczką",await at(130,27),glass);
    await page.evaluate(() => start(3));
    await pulse("naczynie przed wyborem obrazka",await at(80,54),[["#scene"],["#palette .tool"]]);
    await page.tap("#palette .tool");
    await touch("wsypywanie do naczynia",await at(80,60),[["#scene",...await at(80,60),30]],{counts:true});
    await page.tap("#palette .tool:last-child");
    await touch("gumka w pustym miejscu",await at(80,30),glass);

    // Olej ucieka na planszy 8: najpierw widać, co się stało, a potem cała plansza działa jak ↺.
    await page.evaluate(() => start(8));
    await drag(await at(80,53),await at(80,60),await at(80,53));
    const early = await page.evaluate(() => new Promise(done => (function wait() {
      if (!failure) return requestAnimationFrame(wait);
      scene.dispatchEvent(new PointerEvent("pointerdown",{isPrimary:true,button:0,clientX:200,clientY:400,bubbles:true}));
      done(!failure);
    })()));
    if (early) wrong("szybkie rysowanie zabiera widok porażki");
    await page.evaluate(() => window.film([["#reset"]],2600,false));
    const tape = await page.evaluate(() => window.tape);
    if (!moving(tape,0,0,1200) || !moving(tape,0,1400,2600)) wrong("po porażce ↺ nie pulsuje");
    const said = voice(), resets = events.actions.filter(a => a.action==="reset").length, levels = events.levels.length;
    await tap(await at(80,60));
    await page.waitForTimeout(200);
    if (await page.evaluate(() => !!failure || moves>0)) wrong("dotknięcie planszy po porażce nie zaczyna od nowa");
    else {
      const [last] = events.levels.slice(levels);
      if (events.actions.filter(a => a.action==="reset").length!==resets+1 || last?.level!==8 || last.success) wrong("dotknięcie planszy po porażce zapisuje się inaczej niż ↺");
      if (voice()!==said) wrong("nowe podejście powtarza polecenie");
      await page.evaluate(() => window.film([["#reset"]],600,false));
      if (moving(await page.evaluate(() => window.tape),0,0,600)) wrong("↺ pulsuje też po nowym początku");
      await tap(await at(80,56));
      await page.waitForTimeout(150);
      if (await page.evaluate(() => moves)!==1) wrong("po nowym początku nie da się rysować");
    }
    await ctx.close();
  }

  // Dawny zapis otwiera tę samą planszę, z zaliczeniami i bez nowych podpowiedzi.
  async function oldSave([id,[hint,reset,raw]]) {
    const {ctx, page, stateBox, tap, middle, wrong} = await open(id,{save:raw});
    const old = JSON.parse(raw);
    await tap(await middle(hint));
    await tap(await middle(reset));
    await page.waitForTimeout(150);
    const now = JSON.parse(stateBox.raw);
    for (const key of ["level","missionId","done","hints","hintsAtWin","gallery"])
      if (JSON.stringify(now[key])!==JSON.stringify(old[key])) wrong("dawny zapis zmienia "+key+" na "+JSON.stringify(now[key]));
    if (!(await page.textContent(hint)).includes("0")) wrong("dawny zapis oddaje zużyte podpowiedzi");
    await ctx.close();
  }

  // Najpierw strony z kamerą, żeby reszta nie zabierała im klatek.
  for (const runs of [
    [[workshop],[missions],[mirrors],[sandbox]],
    [[sample,[PHONE,56,302]],[sample,[NARROW,56,252]],[sample,[WIDE,40,264]],...Object.entries(SAVES).map(save => [oldSave,save])],
  ]) await Promise.all(runs.map(([run,option]) => run(option).catch(error => bad.set(run.name+" "+option,[String(error.message).split("\n")[0]]))));
  assert(!bad.size,[...bad].map(([id,texts]) => id+": "+[...texts].join("; ")).join("\n  "));
  return "cztery gry odpowiadają na każde dotknięcie, duży wzór koloru, dawne zapisy";
}
