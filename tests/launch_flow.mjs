// „Kosmodrom”: palec gdziekolwiek na niebie przesuwa strzałkę w tę samą stronę, dwa razy wolniej, niż sam idzie.
// Cele są tak szerokie, jak je widać, a wszystkie misje przechodzą prawdziwym dotykiem.
const PORTRAIT = [411,840], NARROW = [360,740], LANDSCAPE = [840,385];
const FRAME = .075; // najdłuższa klatka, jaką gra liczy w całości
// Środki okien wygranej policzone poza ekranem: dokąd ma sięgać strzałka. Na 10 i 16 Księżyc stoi tam, gdzie na starcie.
const AIMS = {1:[.416,0],2:[.777,0],3:[.828,0],4:[.681,0],5:[.998,.084],6:[-.762,-.034],7:[.216,-.814],8:[1.079,-.211],
  9:[1.132,-.402],10:[.04,-.68],11:[.977,0],12:[.772,-.05],13:[.794,-1.103],14:[.664,-.022],15:[1.058,-.068],16:[-1.04,.16]};
const boards = Array.from({length:16},(_,i) => i+1);
const others = list => boards.filter(n => !list.includes(n));
const around = (n,r) => Array.from({length:n},(_,i) => [r*Math.cos(2*Math.PI*i/n),r*Math.sin(2*Math.PI*i/n)]);

export async function launchFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Czas gry prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(size,level,state = {}) {
    const ctx = await browser.newContext({viewport:{width:size[0],height:size[1]},hasTouch:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify({level,done:others([level]),...state})};
    page.setDefaultTimeout(15000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      window.sounds = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) { window.sounds++; return start.apply(this,args); };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/kosmodrom-orbity/index.html",{waitUntil:"load"});
    // Zegar strony zdążył już ruszyć, na zajętym komputerze dalej. Od tej chwili każda gra ma tę samą godzinę.
    await page.clock.fastForward(300_000-await page.evaluate(() => performance.now()));
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const run = async sec => { for (let i=0;i<Math.round(sec/FRAME);i++) await page.clock.fastForward(FRAME*1000); };
    const look = () => page.evaluate(() => {
      const r = canvas.getBoundingClientRect(), at = ([x,y]) => [r.left+X(x),r.top+Y(y)], ship = at([m.x,m.y]);
      return {level:m.id, state, aim:[...aim], unit, moves, mistakes, sounds, box:[r.left,r.top,r.width,r.height], ship,
        tip:[ship[0]+aim[0]*unit,ship[1]+aim[1]*unit], earth:at([m.bodies[0].x,m.bodies[0].y]), flag:m.base && at(m.base)};
    });
    async function tap(point) {
      await finger("touchStart",point);
      await finger("touchEnd");
    }
    async function move(from,to) {
      for (let i=1;i<=8;i++) await finger("touchMove",[from[0]+(to[0]-from[0])*i/8,from[1]+(to[1]-from[1])*i/8]);
    }
    async function drag(from,to) {
      await finger("touchStart",from);
      await move(from,to);
      await finger("touchEnd");
    }
    // Ustawia strzałkę jednym ruchem przez środek nieba. Palec idzie dwa razy dalej niż jej czubek.
    async function steer(aim,[px,py] = [0,0]) {
      const s = await look(), [l,t,w,h] = s.box;
      const dx = 2*s.unit*(aim[0]-s.aim[0])+px, dy = 2*s.unit*(aim[1]-s.aim[1])+py;
      await drag([l+(w-dx)/2,t+(h-dy)/2],[l+(w+dx)/2,t+(h+dy)/2]);
    }
    const said = name => events.actions.filter(a => a.action===name);
    // Start i cały lot. W misjach 11 i 12 drugie dotknięcie włącza silnik po podanym czasie lotu.
    async function fly(burn) {
      const before = said("flight_end").length;
      await page.tap("#start");
      if (burn!==undefined) {
        while (await page.evaluate(b => flights[0]?.steps*DT<b,burn)) await run(FRAME);
        await page.tap("#start");
      }
      for (let t=0; t<30 && said("flight_end").length===before; t+=.6) await run(.6);
      return JSON.parse(said("flight_end")[before]?.detail || "{}").result;
    }
    const pixels = (x,y,w,h) => page.evaluate(([x,y,w,h]) => {
      const r = canvas.getBoundingClientRect();
      return Array.from(ctx.getImageData(x-r.left,y-r.top,w,h).data);
    },[x,y,w,h].map(Math.round));
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,stateBox,finger,run,look,tap,move,drag,steer,said,fly,pixels,clean,close:() => ctx.close()};
  }
  const check = (size,level,test,state) => async () => {
    const g = await open(size,level,state);
    try { await test(g); g.clean(); } finally { await g.close(); }
  };
  const differ = (a,b) => a.filter((v,i) => Math.abs(v-b[i])>16).length;

  // Fizyka prosto ze strony, w którą gra dziecko.
  let E;
  await check(PORTRAIT,5,async g => {
    const source = await g.page.evaluate(() => [...document.scripts].map(s => s.textContent).find(t => t.includes("function mission(")));
    E = new Function(source.split("// UI\n")[0]+"; return {mission,projectile,step,impulse,positionMoon,DT};")();
  })();
  function result(id,aim,{phase,burn} = {}) {
    const m = E.mission(id);
    if (phase!==undefined) { m.phase = phase; E.positionMoon(m); }
    const p = E.projectile(m,aim);
    for (let r;;) {
      if (p.steps*E.DT>=burn) E.impulse(p,id);
      if ((r = E.step(p,m))) return r;
    }
  }
  // Misje 11 i 12: najdłuższy nieprzerwany czas, w którym silnik daje wygraną.
  function burns(id,aim) {
    const m = E.mission(id), p = E.projectile(m,aim), every = 10;
    let best = {from:0,to:0}, now;
    for (let r=""; !r; r=E.step(p,m)) {
      if (p.steps%every || id===11 && Math.hypot(p.x-m.rings[0][0],p.y-m.rings[0][1])>1) continue;
      const q = {...p};
      let end = "";
      E.impulse(q,id);
      while (!end) end = E.step(q,m);
      if (end!=="win") { now = null; continue; }
      now ??= {from:p.steps*E.DT};
      now.to = p.steps*E.DT;
      if (now.to-now.from>best.to-best.from) best = now;
    }
    return {...best, middle:(best.from+best.to)/2, seconds:(best.to-best.from)/m.rate};
  }
  const engine = id => id===11 || id===12;
  const wins = (id,aim) => engine(id) ? burns(id,aim).seconds>=.4 : result(id,aim)==="win";

  // O ile zmienia celowanie 1 px ruchu palca, na każdej planszy. Zostaje ekran, na którym palec ma najmniej miejsca.
  const perPixel = Array(16).fill(0);
  async function measure(g) {
    const s = await g.look();
    await g.drag(s.tip,[s.tip[0]-60,s.tip[1]+30]);
    const gain = (s.tip[0]-(await g.look()).tip[0])/60;
    const units = await g.page.evaluate(() => Array.from({length:16},(_,i) => { m = mission(i+1); camera(); return unit; }));
    units.forEach((unit,i) => perPixel[i] = Math.max(perPixel[i],gain/unit));
  }
  // Na 1–4 palec ma co najmniej 20 px w poziomie, dalej koło o średnicy co najmniej 12 px. Na 11 i 12 z 0,4 s na silnik.
  function room() {
    const tight = boards.filter(id => {
      const r = (id<=4 ? 10 : 6)*perPixel[id-1];
      const spots = id<=4 ? [-r,-r/2,0,r/2,r].map(x => [x,0]) : [[0,0],...around(engine(id) ? 8 : 24,r),...around(engine(id) ? 0 : 8,r/2)];
      return !spots.every(([x,y]) => wins(id,[AIMS[id][0]+x,AIMS[id][1]+y]));
    });
    assert(!tight.length,"Za mało miejsca na palec mają plansze "+tight);
  }

  // Jeden gest: skądkolwiek ruszy palec, czubek idzie w tę samą stronę o połowę tej drogi.
  async function oneGesture(g) {
    const [dx,dy] = [48,-36];
    for (const from of ["ship","tip","sky","earth","sky"]) {
      const s = await g.look(), at = s[from] || [s.box[0]+60,s.box[1]+s.box[3]*.72];
      await g.drag(at,[at[0]+dx,at[1]+dy]);
      const now = await g.look(), [u,v] = [now.tip[0]-s.tip[0],now.tip[1]-s.tip[1]];
      assert(Math.abs(u-dx/2)<1 && Math.abs(v-dy/2)<1,"Palec od „"+from+"” o "+[dx,dy]+" px przesunął czubek o "+[u,v].map(Math.round)+" px");
      await g.page.tap("#reset");
    }
    // Za końcem zasięgu strzałka stoi, ale zawraca razem z palcem, bez martwej drogi.
    const {box:[l,t,w,h]} = await g.look(), far = [l+w-20,t+h*.7], edge = [l+20,t+h*.7];
    for (let i=0;i<2;i++) await g.drag(far,edge);
    await g.finger("touchStart",far);
    await g.move(far,edge);
    const end = await g.look();
    assert(Math.abs(Math.hypot(...end.aim)-1.65)<.01,"Najdłuższa strzałka ma siłę "+Math.hypot(...end.aim));
    await g.move(edge,[edge[0]+40,edge[1]]);
    const back = await g.look();
    await g.finger("touchEnd");
    assert(back.tip[0]-end.tip[0]>18,"Palec zawrócił o 40 px, a strzałka o "+(back.tip[0]-end.tip[0]).toFixed(1));
    assert(!back.moves && !back.mistakes,"Samo celowanie liczy się jako ruch albo błąd");
  }

  // Pierwszy odruch na planszy 1: pociągnąć rakietę na flagę. Prowadnica jest pozioma, więc ruch w dół nic nie psuje.
  async function toFlag(g) {
    const s = await g.look();
    await g.drag(s.ship,s.flag);
    const now = await g.look();
    assert(now.tip[0]>s.tip[0]+20 && now.aim[1]===0,"Rakieta pociągnięta na flagę ma strzałkę "+now.aim);
    assert(await g.fly()==="win","Rakieta pociągnięta na flagę nie ląduje na wyspie");
    const level = g.events.levels[0];
    assert(level?.success && level.moves===1 && !level.mistakes,"Jeden lot to jeden ruch: "+JSON.stringify(level));
  }

  // Dotknięcie bez przesuwania: obraz inny niż w bliźniaczej, nietkniętej grze, dźwięk, a strzałka i licznik zostają.
  async function answers() {
    const [g,twin] = await Promise.all([open(PORTRAIT,3),open(PORTRAIT,3)]);
    const both = step => Promise.all([step(g),step(twin)]);
    async function touch(name,at) {
      const s = await g.look(), area = [at[0]-30,at[1]-30,60,60];
      const before = await both(x => x.pixels(...area));
      assert(!differ(...before),"Bliźniacze gry pokazują co innego jeszcze przed dotknięciem");
      await g.tap(at);
      await both(x => x.run(.15));
      const now = await g.look(), changed = differ(...await both(x => x.pixels(...area)));
      assert(changed>80,"Dotknięcie, "+name+": nic się nie zmienia ("+changed+")");
      assert(now.sounds>s.sounds,"Dotknięcie, "+name+": cisza");
      assert(String(now.aim)===String(s.aim),"Dotknięcie, "+name+": strzałka zmieniła się z "+s.aim+" na "+now.aim);
      assert(!now.mistakes && now.moves===s.moves && !g.said("aim").length,"Dotknięcie, "+name+": liczy się jako ruch albo błąd");
      await both(x => x.run(1.8));
    }
    try {
      // Po pierwszym ruchu strzałki znika zaproszenie, więc widać samą odpowiedź na dotknięcie.
      await both(x => x.steer([.5,0]));
      await both(x => x.run(.3));
      g.events.actions.length = 0;
      const s = await g.look();
      await touch("rakieta",s.ship);
      await touch("Ziemia",s.earth);
      await touch("puste niebo",[s.box[0]+50,s.box[1]+90]);
      await both(x => x.page.tap("#start"));
      await both(x => x.run(.3));
      await touch("niebo podczas lotu",[s.box[0]+50,s.box[1]+90]);
      g.clean();
    } finally { await Promise.all([g.close(),twin.close()]); }
  }

  // Zanim dziecko pierwszy raz ruszy strzałkę, coś przy jej czubku się kołysze. Potem wraca tylko na chwilę po dotknięciu.
  async function invitation(g) {
    async function sways() {
      await g.run(FRAME);
      const {tip} = await g.look(), area = [tip[0]-45,tip[1]-45,90,90], before = await g.pixels(...area);
      await g.run(.3);
      return differ(await g.pixels(...area),before)>80;
    }
    assert(await sways(),"Na pierwszej planszy nic nie zaprasza do ruszenia strzałki");
    const s = await g.look();
    await g.drag(s.ship,[s.ship[0],s.ship[1]+80]);
    assert(await sways(),"Ruch w dół nie ruszył strzałki, a zaproszenie znikło");
    await g.steer([.6,0]);
    assert(!await sways(),"Dziecko umie już ruszyć strzałkę, a zaproszenie zostało");
    await g.tap([s.box[0]+50,s.box[1]+90]);
    assert(await sways(),"Po dotknięciu pustego nieba nie widać, co można przesunąć");
    await g.run(1.8);
    assert(!await sways(),"Zaproszenie po dotknięciu nie znika");
    await g.page.tap("#reset");
    assert(!await sways(),"Zaproszenie wróciło po „Od nowa”");
  }

  // Pas orbity i obręcze: na ekranie dokładnie takie, jak liczy je fizyka.
  async function drawn(g) {
    const wrong = [];
    // Największa odległość, przy której test jeszcze przechodzi, z dokładnością do 0,001.
    const limit = ok => { let d = 0; while (d<1.5 && ok(d)) d += .001; return d; };
    const probe = (id,x,y,extra) => {
      const m = E.mission(id), p = Object.assign(E.projectile({...m,x,y},[0,0]),extra);
      return [p,E.step(p,m)];
    };
    const bands = {
      3:d => !probe(3,-1.43-d,0)[0].offCircle,
      4:d => !probe(4,-2.12-d,0)[0].offCircle,
      11:d => probe(11,-2.28-d,0,{burn:{x:0,y:2.28,turn:0}})[1]!=="miss",
    };
    for (const [id,ok] of Object.entries(bands)) {
      const radius = {3:1.43,4:2.12,11:2.28}[id], half = limit(ok);
      await g.page.evaluate(id => choose(id),+id);
      await g.run(.3);
      // Od środka Ziemi w lewo, w trzech kierunkach: gdzie obraz różni się od samego nieba.
      const [scale,rays] = await g.page.evaluate(() => {
        const ray = a => Array.from({length:Math.floor(W/2)-1},(_,k) => {
          const at = [Math.round(cx-k*Math.cos(a)),Math.round(cy+k*Math.sin(a)),1,1];
          const [p,q] = [ctx,sky.getContext("2d")].map(c => c.getImageData(...at).data);
          return Math.max(...[0,1,2].map(i => Math.abs(p[i]-q[i])))>8;
        });
        return [scale,[-.35,0,.35].map(ray)];
      });
      for (const ray of rays) {
        const outer = ray.lastIndexOf(true), inner = ray.indexOf(true,Math.ceil(1.36*scale));
        if (Math.abs(outer-(radius+half)*scale)>2.5) wrong.push("pas na "+id+" kończy się "+outer+" px od Ziemi, a liczy się do "+((radius+half)*scale).toFixed(0));
        // Na 3 pas zaczyna się w poświacie Ziemi, więc jego dolnego brzegu nie da się tak zmierzyć.
        if (id!=="3" && Math.abs(inner-(radius-half)*scale)>2.5) wrong.push("pas na "+id+" zaczyna się "+inner+" px od Ziemi, a liczy się od "+((radius-half)*scale).toFixed(0));
      }
    }
    for (const id of [2,5,6,7,9,11,14,15,16]) {
      const [x,y] = E.mission(id).rings[0];
      const sizes = [limit(d => probe(id,x+d,y)[0].hits===1)];
      if (id===11) sizes.push(limit(d => probe(11,-2.28,0,{burn:{x:x+d,y,turn:0}})[1]!=="miss"));
      await g.page.evaluate(id => choose(id),id);
      await g.run(.3);
      for (const size of sizes) {
        const seen = await g.page.evaluate(([x,y,size]) => Array.from({length:36},(_,i) => {
          const a = i*Math.PI/18;
          return [-3,-2,-1,0,1,2,3].some(k => {
            const r = size*scale+k, p = ctx.getImageData(Math.round(X(x)+r*Math.cos(a)),Math.round(Y(y)+r*Math.sin(a)),1,1).data;
            return [255,224,118].every((v,j) => Math.abs(p[j]-v)<45);
          });
        }).filter(Boolean).length,[x,y,size]);
        if (seen<28) wrong.push("obręcz na "+id+" liczy się "+size.toFixed(2)+" od środka, a tam jej nie widać");
      }
    }
    assert(!wrong.length,[...new Set(wrong)].join("; "));
  }

  // Rakieta, która wypadnie z pasa, od razu zmienia jego barwę. Dopóki w nim leci, pas jest blady.
  async function leaves(g) {
    await g.steer([.95,0]);
    await g.run(.3);
    const {ship,earth} = await g.look(), spot = [earth[0]-(earth[1]-ship[1])-3,earth[1]-3,6,6], pale = await g.pixels(...spot);
    await g.page.tap("#start");
    await g.run(.6);
    assert(!differ(await g.pixels(...spot),pale),"Pas zmienił barwę, choć rakieta w nim leci");
    await g.run(1.8);
    assert(differ(await g.pixels(...spot),pale)>30,"Rakieta wypadła z pasa, a na ekranie nic tego nie pokazuje");
  }

  // Skraj okna prawdziwym dotykiem: o 1 px bliżej środka niż próg i nadal wygrana.
  const edges = (id,shifts) => check(PORTRAIT,id,async g => {
    for (const shift of shifts) {
      await g.steer(AIMS[id],shift);
      const end = await g.fly(engine(id) ? burns(id,(await g.look()).aim).middle : undefined);
      assert(end==="win","Plansza "+id+": palec "+shift+" px od środka okna daje "+end);
      await g.page.tap("#reset");
    }
  });

  // Przerwany gest oddaje strzałkę sprzed dotknięcia. Obrót ekranu też.
  async function interrupted(g) {
    const s = await g.look();
    for (const stop of [() => g.finger("touchCancel"),() => g.page.evaluate(() => window.dispatchEvent(new Event("blur"))),
      () => g.page.setViewportSize({width:840,height:385})]) {
      const {box:[l,t,w,h]} = await g.look(), from = [l+w*.3,t+h*.5];
      await g.finger("touchStart",from);
      await g.move(from,[from[0]+90,from[1]+40]);
      assert(String((await g.look()).aim)!==String(s.aim),"Strzałka nie ruszyła przed przerwaniem gestu");
      await stop();
      await g.run(.3);
      const now = await g.look();
      assert(String(now.aim)===String(s.aim) && !now.moves,"Przerwany gest zostawił strzałkę "+now.aim+" zamiast "+s.aim);
      await g.finger("touchEnd").catch(() => {});
    }
  }

  // Po trzech porażkach strzałka blisko rozwiązania sama do niego doskakuje, ale dalszy ruch palca ją uwalnia.
  async function threeMisses(g) {
    for (let i=1;i<=3;i++) {
      const heard = g.events.speaks.length, end = await g.fly();
      assert(end!=="win" && (await g.look()).mistakes===i,"Lot bez celowania ma przegrać: "+end);
      assert(g.events.speaks.length===heard+1 && await g.page.evaluate(() => !!ghost),"Po porażce brakuje jednego zdania o przyczynie albo śladu lotu");
    }
    const ideal = await g.page.evaluate(() => m.ideal), s = await g.look();
    const from = [s.box[0]+150,s.box[1]+500], to = [0,1].map(i => from[i]+2*s.unit*(ideal[i]-s.aim[i])+(i ? 0 : 5));
    await g.finger("touchStart",from);
    await g.move(from,to);
    assert(String((await g.look()).aim)===String(ideal),"Strzałka 2,5 px od rozwiązania do niego nie doskoczyła");
    await g.move(to,[to[0]+24,to[1]]);
    const now = await g.look();
    await g.finger("touchEnd");
    assert(Math.abs((now.aim[0]-ideal[0])*now.unit-14.5)<1,"Strzałka przykleiła się do rozwiązania albo zgubiła palec");
  }

  // Zapis sprzed zmiany: zaliczenia, gwiazdka i zużyte podpowiedzi zostają, a powtórka misji niczego nie dopisuje.
  const old = {lang:"en",courseSig:"16:lq4y9c",done:[1,2,3,5,14],level:4,hints:[0,2,0,2,2,1,0,0,0,0,0,0,0,0,1,0,0,0],hintsAtWin:{1:2,3:2,5:1,14:1},star:true};
  async function oldSave(g) {
    assert((await g.look()).level===4 && await g.page.textContent("#count")==="0","Stary zapis otworzył inną misję albo oddał podpowiedzi");
    await g.page.tap("#level");
    const tiles = await g.page.locator("#levels button").allTextContents();
    assert(tiles.filter(t => /✓|⭐/.test(t)).join()==="1 ✓,2 ✓,3 ✓,5 ✓,14 ⭐","Stary zapis pokazuje "+tiles);
    await g.page.locator("#levels button").nth(2).tap();
    assert(await g.page.textContent("#count")==="0","Zużyte podpowiedzi wróciły");
    await g.steer(AIMS[3]);
    assert(await g.fly()==="win" && g.events.levels.at(-1).hints===0,"Powtórka misji 3 nie wygrała samodzielnie");
    const now = JSON.parse(g.stateBox.raw);
    assert(JSON.stringify({...now,level:4})===JSON.stringify(old),"Zapis zmienił kształt: "+g.stateBox.raw);
  }

  // Wszystkie misje prawdziwym dotykiem, po kolei, w trzech układach ekranu i dwóch językach.
  const route = (size,lang,list) => check(size,list[0],async g => {
    for (const id of list) {
      assert((await g.look()).level===id,"Dalej prowadzi do "+(await g.look()).level+" zamiast "+id);
      await g.steer(AIMS[id]);
      const end = await g.fly(engine(id) ? burns(id,(await g.look()).aim).middle : undefined), level = g.events.levels.at(-1);
      assert(end==="win" && level.level===id && level.moves===1 && !level.mistakes,"Misja "+id+" nie wygrywa znanym rozwiązaniem: "+end);
      await goNext(g.page,"#start");
    }
    if (list.at(-1)!==16) return;
    // Wolny Kosmodrom: celować można także wtedy, gdy satelita już krąży.
    await g.page.tap("#start");
    await g.run(.6);
    const s = await g.look();
    await g.steer([s.aim[0]-.2,s.aim[1]-.1]);
    await g.page.tap("#start");
    const now = await g.look();
    assert(now.level===17 && now.moves===2 && Math.abs(now.aim[0]-s.aim[0]+.2)<.01,"W Wolnym Kosmodromie nie da się wycelować drugiego satelity");
  },{lang,done:others(list)});

  // Zgadywanie: bez celowania, z całej siły w każdą stronę i na chybił trafił. W 12 start jest dobry, ale bez hamulca nie ma lądowania.
  const lucky = {}; // ile takich strzałów wygrywa, w procentach
  function guessing() {
    let seed = 7;
    const random = () => (seed = seed*48271%2147483647)/2147483647;
    for (const id of boards) {
      const m = E.mission(id);
      assert(result(id,m.initial)!=="win","Misja "+id+" wygrywa bez celowania");
      if (id<5) continue;
      for (const aim of around(32,1.65)) assert(result(id,aim,{burn:3})!=="win","Misja "+id+" ulega całej sile: "+aim);
      let won = 0;
      for (let i=0;i<500;i++) {
        const [aim] = around(1,1.65*random()), turn = 2*Math.PI*random();
        won += result(id,[aim[0]*Math.cos(turn),aim[0]*Math.sin(turn)],
          {phase:m.moving ? 2*Math.PI*random() : undefined, burn:engine(id) ? 14*random() : undefined})==="win";
      }
      lucky[id] = won/5;
    }
    assert(Math.max(...Object.values(lucky))<8,"Strzały na ślepo wygrywają za często, w procentach: "+JSON.stringify(lucky));
  }

  const parts = [
    ["prędkość strzałki",check(PORTRAIT,5,measure)], ["prędkość strzałki, wąsko",check(NARROW,5,measure)], ["prędkość strzałki, poziomo",check(LANDSCAPE,5,measure)],
    ["jeden gest",check(PORTRAIT,5,oneGesture)], ["rakieta na flagę",check(PORTRAIT,1,toFlag)],
    ["rakieta na flagę, wąsko",check(NARROW,1,toFlag)], ["rakieta na flagę, poziomo",check(LANDSCAPE,1,toFlag)],
    ["dotknięcia",answers], ["zaproszenie",check(PORTRAIT,1,invitation)], ["cele jak na ekranie",check(PORTRAIT,3,drawn)],
    ["wypadnięcie z pasa",check(PORTRAIT,3,leaves)],
    ["skraj okna na 3",edges(3,[[-9,0],[9,0]])], ["skraj okna na 4",edges(4,[[-9,0],[9,0]])],
    ["skraj okna na 9",edges(9,[[-5,0],[5,0],[0,5]])], ["skraj okna na 11",edges(11,[[0,-5],[0,5]])], ["skraj okna na 15",edges(15,[[-5,0],[5,0],[0,-5]])],
    ["przerwany gest",check(PORTRAIT,6,interrupted)], ["trzy porażki",check(PORTRAIT,5,threeMisses)], ["stary zapis",check(PORTRAIT,4,oldSave,old)],
    ["misje 1–6",route(PORTRAIT,"pl",[1,2,3,4,5,6])], ["misje 7–11",route(LANDSCAPE,"en",[7,8,9,10,11])], ["misje 12–17",route(NARROW,"pl",[12,13,14,15,16])],
  ];
  // Same obliczenia na końcu: zajmują cały proces, więc przeglądarki nie doczekałyby się w tym czasie odpowiedzi.
  const sums = [["okna wygranej",async () => room()], ["zgadywanie",async () => guessing()]];
  const wrong = [], queue = [...parts];
  const attempt = ([name,part]) => part().catch(error => wrong.push(name+": "+String(error.message).split("\n")[0]));
  await Promise.all(Array.from({length:6}, async () => { while (queue.length) await attempt(queue.shift()); }));
  for (const sum of sums) await attempt(sum);
  assert(!wrong.length,"\n    "+wrong.join("\n    "));
  return parts.length+sums.length+" części: 16 misji dotykiem, okna co najmniej 20 i 12 px ruchu palca, na ślepo do "+Math.max(...Object.values(lucky))+"%";
}
