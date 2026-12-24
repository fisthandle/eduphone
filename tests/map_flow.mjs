// „Podróże po Świecie”: mapa wypełnia ramkę, a przy każdym pytaniu widać cel i ostatnie miejsce.
// Dwanaście wypraw prawdziwym dotykiem w trzech układach, strzałki, małe kraje, trasa i stary zapis.
import fs from "node:fs";
import vm from "node:vm";

// Geometria wprost z danych mapy, bez udziału gry: etykieta i ląd, na którym ona leży (bez dalekich wysp).
// Kontynent jest w danych zlepkiem krajów, więc liczy się cały.
const {window:{KIDS_GEO_MAPS:{world,europe}}} = vm.runInNewContext(
  fs.readFileSync(new URL("../kids-library/games/geografia-mario/maps.js",import.meta.url),"utf8")+";({window})",{window:{}});
const SIZE = {world:[1000,520], countries:[1000,520], europe:[900,560]};
const label = (scope,id) => scope==="europe" ? europe.euPts[id] : europe.worldPts[id==="oc_pac" ? "oc_pac_e" : id];
const holds = (ring,[x,y]) => ring.reduce((odd,[ax,ay],i) => {
  const [bx,by] = ring.at(i-1);
  return (ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax ? !odd : odd;
},false);
function mainland(scope,id) {
  const rings = {europe:europe.countries,countries:world.countries,world:world.continents}[scope][id]?.split("M").slice(1)
    .map(ring => ring.match(/-?[\d.]+,-?[\d.]+/g).map(p => p.split(",").map(Number)));
  return scope==="world" ? rings?.flat() : rings?.find(ring => holds(ring,label(scope,id)));
}
// Odległość punktu od granicy, na ekranie.
const gap = (ring,[x,y]) => Math.min(...ring.map(([ax,ay],i) => {
  const [bx,by] = ring.at(i-1), dx = bx-ax, dy = by-ay;
  const t = Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy || 1)));
  return Math.hypot(ax+t*dx-x,ay+t*dy-y);
}));

const TALL = {width:411,height:840}, NARROW = {width:360,height:740}, WIDE = {width:840,height:385};
const SMALL = ["sk","cz","lt","an"]; // tylko te cele wypraw są na telefonie w pionie niższe niż 44 px

export async function mapFlow(browser,{attachKidsEnv,startGame,assert}) {
  async function open(size,state = {}) {
    const ctx = await browser.newContext({viewport:size,hasTouch:true,isMobile:true});
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    const stateBox = {raw:JSON.stringify(state)};
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:0});
    await page.clock.pauseAt(60000); // z zapasem, bo na zajętym laptopie sama ta linijka czeka ponad sekundę
    await page.goto("https://kids.local/geografia-mario/index.html",{waitUntil:"load"});
    await startGame(page);
    await page.tap(`[data-mode="${state.mode || "explore"}"]`); // gra otwiera kolorową mapę
    await page.clock.runFor(700);
    const cdp = await ctx.newCDPSession(page);
    const send = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const g = {
      page, events, stateBox, heights:{},
      trips: await page.evaluate(() => TRIPS),
      // Skala i położenie mapy na ekranie.
      look: () => page.evaluate(() => {
        const svg = document.getElementById("worldSvg"), {a,e,f} = svg.getScreenCTM();
        const {left,top,right,bottom,width,height} = svg.getBoundingClientRect();
        return {a,e,f,left,top,right,bottom,width,height,scope,mode,asked:level ? target : undefined,won:!!document.querySelector("#win.show")};
      }),
      wait: ms => page.clock.runFor(ms),
      under: ([x,y]) => page.evaluate(([x,y]) => { const {id,bg} = document.elementFromPoint(x,y)?.dataset || {}; return id || bg; },[x,y]),
      tap: ([x,y]) => page.touchscreen.tap(x,y),
      async press(selector,ms = 700) {
        const at = await page.evaluate(sel => {
          const el = document.querySelector(sel), r = el?.getBoundingClientRect();
          if (!r || (el.offsetWidth ?? r.width)<44 || (el.offsetHeight ?? r.height)<44) return null; // wciśnięty przycisk jest przez chwilę mniejszy
          const x = r.x+r.width/2, y = r.y+r.height/2;
          return document.elementFromPoint(x,y)?.closest(sel) ? [x,y] : null;
        },selector);
        assert(at,"Nie da się dotknąć "+selector);
        await page.touchscreen.tap(...at);
        await page.clock.runFor(ms);
      },
      async drag([x,y],[dx,dy]) {
        await send("touchStart",[x,y]);
        for (let i=1;i<=6;i++) await send("touchMove",[x+dx*i/6,y+dy*i/6]);
        await send("touchEnd");
      },
      actions: name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}")),
      said: () => [...events.speaks,...events.speakSeqs.flat()].map(s => s.text),
      async close() {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        assert(!errors.length,errors.join(", "));
        await ctx.close();
      }
    };
    return g;
  }
  const at = (v,[x,y]) => [v.e+x*v.a,v.f+y*v.a];
  const inFrame = (v,[x,y],edge = 1) => x>=v.left-edge && x<=v.right+edge && y>=v.top-edge && y<=v.bottom+edge;
  const whole = v => Math.min(v.width/SIZE[v.scope][0],v.height/SIZE[v.scope][1]);
  const start = v => v.scope==="world" ? whole(v) : Math.max(v.width/SIZE[v.scope][0],v.height/SIZE[v.scope][1]);
  // Prostokąt na ekranie. Północ Norwegii i Finlandii wystaje poza samą mapę.
  function area(v,points) {
    const [W,H] = SIZE[v.scope], on = points.map(([x,y]) => at(v,[Math.max(0,Math.min(W,x)),Math.max(0,Math.min(H,y))]));
    const xs = on.map(p => p[0]), ys = on.map(p => p[1]);
    return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  }
  const name = (v,id) => `${v.width>v.height ? "poziom" : v.width<380 ? "wąski" : "pion"}, ${v.scope}, ${id}`;

  // Co musi być prawdą w chwili, gdy dziecko słyszy nazwę miejsca.
  async function question(g,last) {
    const v = await g.look(), id = v.asked, who = name(v,id), here = label(v.scope,id), land = mainland(v.scope,id);
    assert(v.height===(g.heights[v.width] ??= v.height),`${who}: podpis zmienił wysokość mapy z ${g.heights[v.width]} na ${v.height}`);
    assert(v.a>=start(v)*.99,`${who}: mapa wróciła do ${(v.a/whole(v)).toFixed(2)}×, a startuje z ${(start(v)/whole(v)).toFixed(2)}×`);
    // Kraj ma być widoczny cały, a woda i kontynent z otoczeniem etykiety.
    const [x0,y0,x1,y1] = area(v,v.scope!=="world" && land || [-20,20].map(d => here.map(c => c+d/v.a)));
    assert(inFrame(v,[x0,y0]) && inFrame(v,[x1,y1]),who+": szukane miejsce wystaje poza kadr");
    // Gdy widać całą mapę, położenie wynika z geografii. Przy większej nie może go zdradzać środek ekranu.
    const off = [Math.abs((x0+x1)/2-(v.left+v.right)/2)/v.width,Math.abs((y0+y1)/2-(v.top+v.bottom)/2)/v.height];
    assert(v.a<whole(v)*1.01 || Math.max(...off)>.16,who+": szukane miejsce stoi na środku kadru");
    if (last) assert(inFrame(v,at(v,last)),who+": nie widać ostatniego miejsca");
    if (v.width===TALL.width-20 && v.mode==="trip" && land && !SMALL.includes(id)) {
      const [left,top,right,bottom] = area(v,land);
      assert(right-left>=44 && bottom-top>=44,`${who}: cel ma tylko ${Math.round(right-left)}×${Math.round(bottom-top)} px`);
    }
    const spot = at(v,here);
    assert(await g.under(spot)===id,who+": coś zasłania szukane miejsce: "+await g.under(spot));
    assert(g.said().at(-1)===await g.page.textContent("#bannerTxt"),who+": lektor nie podał nazwy szukanego miejsca");
    return {v,spot,here};
  }

  // Wyprawy po kolei, przystanek po przystanku, zakończone przyciskiem „Następna wyprawa”.
  async function journeys(size,from,to) {
    const g = await open(size,{mode:"trip",route:from});
    for (let route=from;route<to;route++) {
      const [scope,path] = g.trips[route], slips = size===NARROW ? 1 : 0;
      let last;
      for (const [i,id] of path.entries()) {
        const {v,spot,here} = await question(g,last), heard = g.said().length;
        assert(v.scope===scope && v.asked===id,`Wyprawa ${route+1}: pytanie o ${v.asked} zamiast ${id}`);
        if (slips && i===1) {
          await g.tap(at(v,last)); // pomyłka: jeszcze raz poprzedni przystanek
          await g.wait(600);
          const after = await g.look();
          assert(g.actions("mistake").length===route-from+1 && after.asked===id,name(v,id)+": zły przystanek nie jest pomyłką");
          assert(Math.hypot(after.e-v.e,after.f-v.f)<1 && Math.abs(after.a/v.a-1)<.002,name(v,id)+": po pomyłce mapa skoczyła");
          assert(g.said().length===heard+4,name(v,id)+": po pomyłce lektor mówi za dużo: "+g.said().slice(heard));
        }
        const said = g.said().length;
        await g.tap(spot);
        last = here;
        if (i<path.length-1) {
          await g.wait(1100);
          assert(g.said().length===said+1,name(v,id)+": między przystankami pada tylko nazwa następnego: "+g.said().slice(said));
        }
      }
      // Najpierw przez 2 s cała mapa z trasą, dopiero potem okno.
      let shown = 0, v = await g.look();
      for (let t=0;t<5000 && !v.won;t+=100) {
        if (Math.abs(v.a/whole(v)-1)<.01 && g.events.levels.length>route-from) shown += 100;
        await g.wait(100);
        v = await g.look();
      }
      assert(v.won && shown>=1900 && shown<=2600,`Wyprawa ${route+1}: całą trasę widać przez ${shown/1000} s przed oknem`);
      const line = await g.page.evaluate(() => document.getElementById("trail").getAttribute("points").trim().split(/\s+/).map(p => p.split(",").map(Number)));
      assert(line.length===path.length && line.every(p => inFrame(v,at(v,p))),`Wyprawa ${route+1}: trasa ma ${line.length} z ${path.length} przystanków`);
      const result = g.events.levels.at(-1);
      assert(g.events.levels.length===route-from+1 && result.level===4+route && result.success===!slips && result.mistakes===slips && !result.hints,
        `Wyprawa ${route+1}: zły wynik `+JSON.stringify(result));
      if (route<to-1) await g.press("#againBtn");
    }
    await g.close();
  }

  // Początek atlasu: mapa po brzegi ramki, a strzałki prowadzą tam, gdzie jest jej dalszy ciąg.
  async function edges(size,scope,forth,opposite) {
    const g = await open(size,{scope}), arrow = way => `.pan[data-way="${way}"]`, works = way => g.page.isEnabled(arrow(way));
    const v = await g.look(), [W,H] = SIZE[scope], [left,top] = at(v,[0,0]), [right,bottom] = at(v,[W,H]);
    assert(left<v.left+1 && right>v.right-1 && top<v.top+1 && bottom>v.bottom-1,
      `${name(v,"start")}: mapa zajmuje ${Math.round(right-left)}×${Math.round(bottom-top)} px z ramki ${v.width}×${v.height}`);
    const [x,y] = [(v.left+v.right)/2,(v.top+v.bottom)/2];
    await g.drag([x,y],size===WIDE ? [0,-60] : [-60,0]);
    const moved = await g.look();
    assert(Math.abs(moved.e-v.e+moved.f-v.f+60)<2,name(v,"start")+": mapa nie idzie za palcem");
    for (const way of [forth,opposite]) {
      for (let n=0;n<6 && await works(way);n++) await g.press(arrow(way));
      const now = await g.look(), [x0,y0] = at(now,[0,0]), [x1,y1] = at(now,[W,H]);
      const end = {E:x1-now.right,W:now.left-x0,S:y1-now.bottom,N:now.top-y0}[way];
      assert(Math.abs(end)<2 && !await works(way),name(v,way)+": strzałka nie doprowadziła do końca mapy");
      assert(await works(way===forth ? opposite : forth),name(v,way)+": na końcu mapy brak strzałki powrotnej");
      // Kolejne szybkie stuknięcie w to samo miejsce nie może trafić w mapę pod strzałką.
      const heard = g.said().length;
      await g.press(arrow(way));
      assert(g.said().length===heard,name(v,way)+": stuknięcie w strzałkę wybrało miejsce na mapie: "+g.said().at(-1));
    }
    // Minus jednym dotknięciem pokazuje całą mapę. Wtedy nie ma dokąd jej przesuwać.
    await g.press("#minusBtn");
    const all = await g.look();
    assert(Math.abs(all.a/whole(all)-1)<.01 && !await g.page.locator(".pan:visible").count(),name(v,"−")+": minus nie pokazał całej mapy");
    await g.close();
  }

  // Kontynenty widać od razu wszystkie. Gdy dziecko samo przybliży mapę, następne pytanie jej nie pomniejsza.
  async function closer() {
    const g = await open(TALL,{mode:"trip",route:1});
    const first = await g.look();
    assert(Math.abs(first.a/whole(first)-1)<.01,"Kontynenty powinny być widoczne w całości");
    await g.press("#plusBtn");
    for (const id of ["eu","oc_atl"]) {
      const v = await g.look();
      assert(v.a>whole(v)*1.9,id+": mapa kontynentów wróciła do 1×");
      await g.tap(at(v,label("world",id)));
      await g.wait(1100);
    }
    const {v} = await question(g,label("world","oc_atl"));
    assert(v.asked==="na" && v.a>whole(v)*1.9,"Pytanie pomniejszyło mapę przybliżoną przez dziecko");
    await g.close();
  }

  // Żarówka i obrót ekranu pokazują cel, który dziecko przesunęło poza kadr.
  async function lost() {
    const g = await open(TALL,{mode:"trip",route:6,scope:"europe"}); // najpierw Hiszpania, po lewej stronie mapy
    const push = async () => {
      for (let i=0;i<3;i++) await g.drag([330,470],[-270,0]);
      const v = await g.look();
      assert(at(v,label("europe","es"))[0]<v.left,"Hiszpanii nie da się wypchnąć z kadru");
    };
    await push();
    await g.press("#hintBtn");
    await question(g);
    assert(await g.page.evaluate(() => getComputedStyle(document.querySelector('[data-id="es"]')).fill)==="rgb(255, 230, 107)","Podpowiedź nie podświetla Hiszpanii");
    assert(!g.actions("answer").length && JSON.parse(g.stateBox.raw).hintsByLevel[10]===1,"Podpowiedź wykonała ruch albo się nie zapisała");
    for (const size of [WIDE,TALL]) {
      if (size===WIDE) await push(); // z powrotem nie ma czego wypychać: w poziomie widać całą szerokość mapy
      await g.page.setViewportSize(size);
      // Obserwator rozmiaru działa poza zatrzymanym zegarem, więc czekamy, aż kadr przyjmie proporcje nowej ramki.
      await g.page.waitForFunction(w => {
        const svg = document.getElementById("worldSvg"), {width,height} = svg.viewBox.baseVal;
        return innerWidth===w && Math.abs(width/height-svg.clientWidth/svg.clientHeight)<.01;
      },size.width);
      await g.wait(700);
      await question(g);
    }
    await g.close();
  }

  // Szybkie palce: strzałka tuż przed pytaniem i dotknięcia, gdy mapa jeszcze jedzie.
  async function hurry() {
    const g = await open(TALL,{mode:"trip",route:5}); // Irlandia, Wielka Brytania, Morze Północne…
    const count = name => g.actions(name).length;
    const tap = async (id,ms) => { await g.tap(at(await g.look(),label("europe",id))); await g.wait(ms); };
    await tap("ie",400);
    await g.press('.pan[data-way="E"]',1100);
    await question(g,label("europe","ie"));
    await g.press("#resetBtn");
    await tap("ie",1100);
    await tap("gb",650);
    const v = await g.look();
    await g.wait(20);
    assert(v.asked==="sea_north" && Math.abs((await g.look()).e-v.e)>1,"Mapa powinna jeszcze jechać do Morza Północnego");
    await tap("gb",20);
    assert(!count("mistake"),"Kraj, który wjechał pod palec, liczy się jako pomyłka");
    await tap("sea_north",20);
    assert(count("answer")===4,"Trafienie w jadącej mapie przepadło");
    await g.wait(1100);
    await question(g,label("europe","sea_north"));
    await g.close();
  }

  // Mały kraj łapie też dotknięcie do 8 px obok, ale tylko wtedy, gdy o niego chodzi.
  async function nearby() {
    const g = await open(TALL,{mode:"trip",route:6});
    // Punkt w kraju `inside`, oddalony od granicy kraju `id` o `far` pikseli.
    async function beside(id,far,inside) {
      const v = await g.look(), ring = mainland("europe",id).map(p => at(v,p));
      for (const [i,[ax,ay]] of ring.entries()) {
        const [bx,by] = ring.at(i-1), long = Math.hypot(bx-ax,by-ay);
        for (const side of [far,-far]) {
          const p = [(ax+bx)/2+(by-ay)/long*side,(ay+by)/2-(bx-ax)/long*side];
          if (!holds(ring,p) && Math.abs(gap(ring,p)-far)<.3 && await g.under(p)===inside) return p;
        }
      }
      throw new Error(`Nie ma miejsca ${far} px od ${id} w ${inside}`);
    }
    const answers = () => g.actions("answer").map(a => a.target).join(), mistakes = () => g.actions("mistake").map(a => a.picked).join();
    const reach = async (point,ms = 1100) => { await g.tap(point); await g.wait(ms); };
    for (const id of ["es","fr"]) await reach(at(await g.look(),label("europe",id)));
    await reach(await beside("de",6,"pl"));
    assert(answers()==="es,fr" && mistakes()==="pl","Duże Niemcy nie potrzebują zapasu: "+mistakes());
    await reach(at(await g.look(),label("europe","de")));
    await reach(await beside("sk",5,"cz"));
    assert(answers()==="es,fr,de,cz","Dotknięcie Czech tuż przy Słowacji ma zostać Czechami: "+answers());
    await reach(await beside("sk",12,"other"));
    await reach(await beside("sk",12,"pl"));
    assert(answers()==="es,fr,de,cz" && mistakes()==="pl,other,pl","12 px od Słowacji to już inny kraj: "+mistakes());
    await reach(await beside("sk",6,"pl"));
    assert(answers()==="es,fr,de,cz,sk","Dotknięcie 6 px od Słowacji nie liczy się jako Słowacja: "+mistakes());
    await g.close();
  }

  // Atlas: szary kraj też odpowiada, a po trzech różnych miejscach samolot zaprasza na wyprawę.
  async function atlas() {
    const g = await open(TALL,{scope:"europe"}), plane = '[data-mode="trip"]';
    const visit = async id => { await g.tap(at(await g.look(),label("europe",id))); await g.wait(200); };
    const calling = () => g.page.evaluate(sel => getComputedStyle(document.querySelector(sel)).animationName!=="none",plane);
    for (const id of ["pl","pl","de"]) await visit(id);
    assert(g.actions("explore_place").length===3 && !await calling(),"Samolot pulsuje przed trzecim miejscem");
    const heard = g.said().length;
    await g.tap(at(await g.look(),europe.euPts.ro)); // Rumunia nie ma nazwy na tej mapie
    await g.wait(200);
    assert(g.said().slice(heard).join()==="Inny kraj,Another country" && await g.page.textContent("#bannerTxt")==="Inny kraj",
      "Dotknięcie szarego kraju kończy się ciszą: "+g.said().slice(heard));
    assert(g.actions("explore_place").length===3 && !await calling(),"Szary kraj liczy się jako obejrzane miejsce");
    await visit("fr");
    assert(await calling(),"Po trzech miejscach samolot nie zaprasza na wyprawę");
    await g.press(plane);
    assert(!await calling() && (await g.look()).asked==="pl","Samolot pulsuje dalej na wyprawie");
    await g.close();
  }

  // Zapis sprzed zmiany: ta sama wyprawa, wykorzystane podpowiedzi i pola.
  async function oldSave() {
    const old = {hintsByLevel:{1:1,3:2,10:2},hintsAtWin:{3:2,10:1},mode:"trip",scope:"countries",route:6};
    const g = await open(TALL,old), kept = (...keys) => keys.every(key => JSON.stringify(JSON.parse(g.stateBox.raw)[key])===JSON.stringify(old[key]));
    assert(await g.page.textContent("#routeNumber")==="Wyprawa 7/12" && await g.page.textContent("#hintBtn")==="💡0","Stary zapis otwiera inną wyprawę albo oddaje podpowiedzi");
    await g.press("#hintBtn");
    assert(!g.actions("hint").length && g.actions("hint_blocked").length===1,"Wykorzystana podpowiedź działa znowu");
    assert(kept(...Object.keys(old)),"Otwarcie zmieniło stary zapis: "+g.stateBox.raw);
    // „Od nowa” w trakcie oglądania trasy: okno już nie wyskoczy, a podpowiedzi nie wrócą.
    for (const id of g.trips[6][1]) { await g.tap(at(await g.look(),label("europe",id))); await g.wait(1100); }
    assert(g.events.levels.length===1 && !(await g.look()).won,"Trasa ostatniej wyprawy nie jest pokazana");
    await g.press("#resetBtn");
    await g.wait(4000);
    assert(!(await g.look()).won && (await g.look()).asked==="es" && await g.page.textContent("#hintBtn")==="💡0","Okno wygranej wyskoczyło po „Od nowa”");
    assert(kept("hintsByLevel","mode","scope","route"),"Wyprawa zmieniła dawne pola zapisu: "+g.stateBox.raw);
    await g.close();
  }

  const parts = {
    "wyprawy w pionie 1–6":() => journeys(TALL,0,6), "wyprawy w pionie 7–12":() => journeys(TALL,6,12),
    "wyprawy wąskie 1–6":() => journeys(NARROW,0,6), "wyprawy wąskie 7–12":() => journeys(NARROW,6,12),
    "wyprawy w poziomie 1–6":() => journeys(WIDE,0,6), "wyprawy w poziomie 7–12":() => journeys(WIDE,6,12),
    "brzegi Europy":() => edges(TALL,"europe","E","W"), "brzegi krajów":() => edges(NARROW,"countries","W","E"), "brzegi w poziomie":() => edges(WIDE,"europe","S","N"),
    "przybliżenie":closer, "podpowiedź i obrót":lost, "szybkie palce":hurry, "małe kraje":nearby, "atlas":atlas, "stary zapis":oldSave
  };
  const wrong = [], queue = Object.entries(parts);
  await Promise.all(Array.from({length:6},async () => {
    for (let part;(part = queue.shift());) await part[1]().catch(e => wrong.push(part[0]+" → "+String(e.message).split("\n")[0]));
  }));
  assert(!wrong.length,wrong.length+" z "+Object.keys(parts).length+":\n  "+wrong.join("\n  "));
  return "12 wypraw × 3 układy, strzałki, małe kraje i stary zapis";
}
