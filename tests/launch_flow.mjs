// „Kosmodrom”: palec gdziekolwiek na niebie przesuwa strzałkę w tę samą stronę, dwa razy wolniej, niż sam idzie.
// Cele są tak szerokie, jak je widać, a wszystkie misje przechodzą prawdziwym dotykiem.
// Trasa idzie rozdziałami: każda nowa rzecz ma najpierw swoją łatwą misję, a bez tej rzeczy nie da się jej wygrać.
import {gentleCurve} from "./curve.mjs";
const PORTRAIT = [411,840], NARROW = [360,740], LANDSCAPE = [840,385];
const FRAME = .075; // najdłuższa klatka, jaką gra liczy w całości
// Środki okien wygranej policzone poza ekranem: dokąd ma sięgać strzałka. Na 10 i 16 Księżyc stoi tam, gdzie na starcie.
// Misje dołożone do rozdziałów mają środek okna w swoich danych (ideal).
const AIMS = {1:[.416,0],2:[.777,0],3:[.828,0],4:[.681,0],5:[.998,.084],6:[-.762,-.034],7:[.216,-.814],8:[1.079,-.211],
  9:[1.132,-.402],10:[.04,-.68],11:[.977,0],12:[.772,-.05],13:[.794,-1.103],14:[.664,-.022],15:[1.058,-.068],16:[-1.04,.16]};
const added = id => id>17; // dołożone razem z rozdziałami, więc łatwiejsze; 17 to Wolny Kosmodrom
const others = list => Array.from({length:60},(_,i) => i+1).filter(n => !list.includes(n));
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
    const flown = () => page.evaluate(() => flights[0]?.steps*DT);
    // Start i cały lot. Silnik włącza osobne dotknięcie po podanym czasie lotu. Rakieta, która już krąży, startu nie potrzebuje.
    async function fly(burn) {
      const before = said("flight_end").length;
      if ((await look()).state==="ready") await page.tap("#start");
      if (burn!==undefined) {
        while (await flown()<burn) await run(FRAME);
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
    return {page,events,stateBox,finger,run,look,tap,move,drag,steer,said,flown,fly,pixels,clean,close:() => ctx.close()};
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
    E = new Function(source.split("// UI\n")[0]+"; return {mission,projectile,step,impulse,positionMoon,DT,CHAPTERS};")();
  })();
  const chapters = E.CHAPTERS.map(([,ids]) => ids), route = chapters.flat(), place = id => route.indexOf(id)+1;
  const target = id => AIMS[id] ?? E.mission(id).ideal ?? E.mission(id).initial;
  // Jeden lot do końca. change: ta sama misja z jedną zmienioną zasadą.
  function result(id,aim,{phase,burn,change} = {}) {
    const m = E.mission(id);
    change?.(m);
    if (phase!==undefined) { m.phase = phase; E.positionMoon(m); }
    const p = E.projectile(m,aim);
    for (let r;;) {
      if (p.steps*E.DT>=burn) E.impulse(p,m);
      if ((r = E.step(p,m))) return r;
    }
  }
  const lap = m => 2*Math.PI*Math.hypot(m.x,m.y)**1.5;
  // Ruchomy Księżyc: czy strzał w tej chwili i chwilę obok wygrywa.
  const timely = (id,aim,phase) => [-.05,0,.05].every(d => result(id,aim,{phase:phase+d})==="win");
  // Od wejścia na misję: pierwsza chwila, w której wygrywa znane rozwiązanie.
  function moment(id) {
    let {phase} = E.mission(id);
    while (!timely(id,target(id),phase)) phase += .05;
    return phase;
  }
  // Misje z silnikiem: najdłuższy nieprzerwany czas, w którym daje on wygraną. Rakieta, która już krąży, ma na to okrążenie.
  function burns(id,aim) {
    const m = E.mission(id), p = E.projectile(m,aim), every = 10;
    let best = {from:0,to:0}, now;
    for (let r=""; !r && p.steps*E.DT<(m.adrift ? lap(m) : Infinity); r=E.step(p,m)) {
      if (p.steps%every || m.goal==="circle" && Math.hypot(p.x-m.rings[0][0],p.y-m.rings[0][1])>1) continue;
      const q = {...p};
      let end = "";
      E.impulse(q,m);
      while (!end) end = E.step(q,m);
      if (end!=="win") { now = null; continue; }
      now ??= {from:p.steps*E.DT};
      now.to = p.steps*E.DT;
      if (now.to-now.from>best.to-best.from) best = now;
    }
    return {...best, middle:(best.from+best.to)/2, seconds:(best.to-best.from)/m.rate};
  }
  const engine = id => E.mission(id).engine;
  const wins = (id,aim,phase) => engine(id) ? burns(id,aim).seconds>=(added(id) ? .6 : .4) : result(id,aim,{phase})==="win";

  // O ile zmienia celowanie 1 px ruchu palca, na każdej planszy. Zostaje ekran, na którym palec ma najmniej miejsca.
  const perPixel = {};
  async function measure(g) {
    const s = await g.look();
    await g.drag(s.tip,[s.tip[0]-60,s.tip[1]+30]);
    const gain = (s.tip[0]-(await g.look()).tip[0])/60;
    const units = await g.page.evaluate(ids => ids.map(id => { m = mission(id); camera(); return unit; }),route);
    units.forEach((unit,i) => perPixel[route[i]] = Math.max(perPixel[route[i]] || 0,gain/unit));
  }
  // Na prowadnicy palec ma co najmniej 20 px, dalej koło o średnicy co najmniej 12 px, a na silnik 0,4 s.
  // Misje dołożone do rozdziałów mają co najmniej 24 px i 0,6 s. Przy ruchomym Księżycu liczy się najlepsza z chwil po pierwszej dobrej.
  function room() {
    const tight = route.filter(id => {
      const {guide,adrift,moving,max = 1.65} = E.mission(id), [x,y] = target(id);
      const r = adrift ? 0 : (added(id) ? 12 : guide ? 10 : 6)*perPixel[id];
      const spots = guide ? [-r,-r/2,0,r/2,r].map(d => guide==="x" ? [d,0] : [0,d]) : [[0,0],...around(engine(id) ? 8 : 24,r),...around(engine(id) ? 0 : 8,r/2)];
      const phases = moving ? Array.from({length:20},(_,i) => moment(id)+i*.05) : [undefined];
      return !phases.some(phase => spots.every(([dx,dy]) => {
        const over = Math.max(1,Math.hypot(x+dx,y+dy)/max); // za końcem zasięgu strzałka stoi
        return wins(id,[(x+dx)/over,(y+dy)/over],phase);
      }));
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
    for (const id of route.filter(id => E.mission(id).rings.length)) {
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
    // Lądowisko: skraj pasa na ziemi jest tam, dokąd liczy się lądowanie. W 12 liczy się też kąt podejścia.
    for (const id of route.filter(id => E.mission(id).base && !E.mission(id).corridor)) {
      const m = E.mission(id), b = m.bodies.at(-1), middle = Math.atan2(m.base[1]-b.y,m.base[0]-b.x);
      const at = d => [b.x+b.r*Math.cos(middle+d),b.y+b.r*Math.sin(middle+d)];
      const half = limit(d => probe(id,...at(d),{hits:m.rings.length})[1]==="win");
      await g.page.evaluate(id => choose(id),id);
      await g.run(.3);
      const seen = await g.page.evaluate(points => points.map(([x,y,dx,dy]) => {
        const p = ctx.getImageData(Math.round(X(x)+dx),Math.round(Y(y)+dy),1,1).data;
        return [[255,222,130],[96,185,88]].some(color => color.every((v,i) => Math.abs(p[i]-v)<45)); // piasek albo trawa
      }),[-1,1].flatMap(side => [-3,9].map(px => [...at(side*half),-side*px*Math.sin(middle+side*half),side*px*Math.cos(middle+side*half)])));
      if (seen.join()!=="true,false,true,false") wrong.push("lądowisko na "+id+" ma pół "+half.toFixed(2)+" rad, a widać co innego: "+seen);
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
      await g.steer(target(id),shift);
      const end = await g.fly(engine(id) ? burns(id,(await g.look()).aim).middle : undefined);
      assert(end==="win","Plansza "+id+": palec "+shift+" px od środka okna daje "+end);
      await g.page.tap("#reset");
    }
  });

  // Przerwany gest oddaje strzałkę sprzed dotknięcia. Obrót ekranu też.
  async function interrupted(g) {
    const s = await g.look();
    // Obrót dochodzi do gry dopiero z następną klatką, a na zajętym komputerze ta klatka się spóźnia.
    const rotate = async () => {
      await g.page.setViewportSize({width:840,height:385});
      await g.page.waitForFunction(() => innerWidth===840 && W===canvas.clientWidth);
    };
    for (const stop of [() => g.finger("touchCancel"),() => g.page.evaluate(() => window.dispatchEvent(new Event("blur"))),rotate]) {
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

  // Zapis sprzed rozdziałów: gra zaczyna od pierwszej nowej misji, a zaliczenia, gwiazdka i zużyte podpowiedzi zostają przy swoich.
  const old = {lang:"en",courseSig:"16:lq4y9c",done:[1,2,3,5,14],level:4,hints:[0,2,0,2,2,1,0,0,0,0,0,0,0,0,1,0,0,0],hintsAtWin:{1:2,3:2,5:1,14:1},star:true};
  async function oldSave(g) {
    const text = id => g.page.textContent(id), first = await g.look();
    assert(first.level===18 && await text("#level")==="1/"+route.length && await text("#count")==="2","Stary zapis otworzył misję "+first.level+": "+await text("#level"));
    async function pick(id) {
      await g.page.tap("#level");
      const tiles = await g.page.locator("#levels button").allTextContents();
      await g.page.locator("#levels button").nth(place(id)-1).tap();
      assert((await g.look()).level===id && await text("#level")===place(id)+"/"+route.length,"Kafelek "+place(id)+" otworzył misję "+(await g.look()).level);
      return tiles;
    }
    const tiles = await pick(4), marked = [...old.done].sort((a,b) => place(a)-place(b)).map(id => place(id)+(id===14 ? " ⭐" : " ✓"));
    assert(tiles.filter(t => /✓|⭐/.test(t)).join()===marked.join(),"Stary zapis pokazuje "+tiles.filter(t => /✓|⭐/.test(t))+" zamiast "+marked);
    assert(await text("#count")==="0","Misja 4 odzyskała podpowiedzi");
    await pick(5);
    assert(await text("#count")==="1","Misja 5 ma "+await text("#count")+" podpowiedzi zamiast jednej");
    await pick(16); // także najdalsza misja jest otwarta
    await pick(3);
    assert(await text("#count")==="0","Zużyte podpowiedzi wróciły");
    await g.steer(AIMS[3]);
    assert(await g.fly()==="win" && g.events.levels.at(-1).hints===0,"Powtórka misji 3 nie wygrała samodzielnie");
    const now = JSON.parse(g.stateBox.raw);
    assert(String(now.done)===String(old.done) && String(now.hints.slice(0,18))===String(old.hints) && !now.hints.slice(18).some(Boolean) && now.star===true &&
      JSON.stringify(now.hintsAtWin)===JSON.stringify(old.hintsAtWin),"Zapis się zmienił: "+g.stateBox.raw);
  }

  // Wszystkie misje prawdziwym dotykiem, w kolejności trasy, w trzech układach ekranu i dwóch językach.
  const trip = (size,lang,list) => check(size,list[0],async g => {
    for (const id of list) {
      const m = E.mission(id), now = await g.look(), begun = JSON.parse(g.said("level_start").at(-1).detail);
      assert(now.level===id && await g.page.textContent("#level")===place(id)+"/"+route.length,"Dalej prowadzi do "+now.level+" zamiast "+id);
      assert(begun.level===id && begun.step===place(id) && begun.practice===!!m.practice && begun.scored===!m.practice,"Misja "+id+" zgłasza "+JSON.stringify(begun));
      if (!m.adrift && String(target(id))!==String(m.initial)) await g.steer(target(id));
      const {aim} = await g.look();
      for (let t=0; m.moving && t<30 && !timely(id,aim,await g.page.evaluate(() => m.phase)); t+=.3) await g.run(.3);
      const end = await g.fly(engine(id) ? burns(id,aim).middle : undefined), level = g.events.levels.at(-1);
      assert(end==="win" && level.level===id && level.moves===1 && !level.mistakes,"Misja "+id+" nie wygrywa znanym rozwiązaniem: "+end);
      await goNext(g.page,"#start");
    }
    const heard = g.events.speaks.map(s => s.text), loud = heard.filter((t,i) => heard.indexOf(t)===i && heard.filter(u => u===t).length>2);
    assert(heard.length && !loud.length,"Na jednej wizycie więcej niż dwa razy słychać: "+loud);
    if (list.at(-1)!==route.at(-1)) return;
    // Wolny Kosmodrom: celować można także wtedy, gdy satelita już krąży.
    await g.page.tap("#start");
    await g.run(.6);
    const s = await g.look();
    await g.steer([s.aim[0]-.2,s.aim[1]-.1]);
    await g.page.tap("#start");
    const now = await g.look();
    assert(now.level===17 && now.moves===2 && Math.abs(now.aim[0]-s.aim[0]+.2)<.01,"W Wolnym Kosmodromie nie da się wycelować drugiego satelity");
  },{lang,done:others(list)});

  // Pierwsza misja z dopalaczem: rakieta już krąży, a jedyną rzeczą do zrobienia jest dotknięcie w dobrej chwili.
  async function adrift(g) {
    const button = () => g.page.locator("#start"), begun = await g.look(), {middle,to} = burns(begun.level,begun.aim), late = to+(lap(E.mission(begun.level))-to)/2;
    assert(begun.state==="flying" && await button().isEnabled() && /DOPALACZ/.test(await button().textContent()),"Rakieta nie krąży od razu albo nie ma czego dotknąć: "+await button().textContent());
    const from = await g.flown();
    await g.run(.6);
    assert(await g.flown()>from+.5,"Rakieta stoi w miejscu");
    await g.page.tap("#hint");
    assert(await g.page.textContent("#count")==="1","Podpowiedź nie działa, gdy rakieta krąży");
    assert(await g.fly(late)==="miss","Dopalacz włączony nie w porę wygrywa");
    const again = await g.look();
    assert(again.state==="flying" && again.mistakes===1 && await g.page.evaluate(() => !!ghost?.burn),"Po pudle nie krąży następna rakieta albo zniknął ślad: "+JSON.stringify([again.state,again.mistakes]));
    // Czekać można dowolnie długo: rakieta krąży dalej, a ślad nie rośnie bez końca.
    while (await g.flown()<2*lap(E.mission(begun.level))) await g.run(1.2);
    const [flying,trail] = await g.page.evaluate(() => [state,flights[0].path.length]);
    assert(flying==="flying" && trail<=1100,"Po dwóch okrążeniach: "+flying+", ślad "+trail);
    await g.page.tap("#reset");
    assert((await g.look()).state==="flying" && await g.page.textContent("#count")==="1","↺ zatrzymało rakietę albo oddało podpowiedź");
    assert(await g.fly(middle)==="win" && g.events.levels.at(-1).mistakes===1,"Dopalacz włączony w porę nie wygrywa");
  }

  // Lista misji: rozdziały w kolejności trasy, wszystkie kafelki pod palcem, ▶ widać zawsze.
  async function picker(g) {
    await g.page.tap("#level");
    const [rows,small,seen] = await g.page.evaluate(() => {
      const box = el => el.getBoundingClientRect(), inside = r => r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth;
      const list = document.querySelector("#levels"), all = [...list.querySelectorAll("button")], play = document.querySelector("#picker .play");
      const free = list.scrollWidth<=list.clientWidth && all.every(b => { b.scrollIntoView({block:"center"}); const r = box(b); return inside(r) && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) && !(r.left<68 && r.top<56); });
      return [[...document.querySelectorAll("#levels > div")].map(row => [...row.querySelectorAll("button")].map(b => parseInt(b.textContent))),
        all.filter(b => box(b).width<43.9 || box(b).height<43.9).map(b => b.textContent),[free,inside(box(play)),document.querySelectorAll("#levels .selected").length]];
    });
    assert(JSON.stringify(rows)===JSON.stringify(chapters.map(ids => ids.map(place))),"Lista misji: "+JSON.stringify(rows));
    assert(!small.length,"Za małe kafelki: "+small);
    assert(String(seen)==="true,true,1","Wszystkie kafelki widać bez przesuwania listy w bok, ▶ na ekranie, liczba wybranych: "+seen);
    await g.page.locator("#levels button").nth(route.length-1).tap();
    assert((await g.look()).level===route.at(-1),"Ostatni kafelek otwiera "+(await g.look()).level);
  }

  // Jaka część ustawień wygrywa: strzałki na prowadnicy albo w całym kole, chwile startu przy ruchomym Księżycu, chwile dotknięcia przy silniku.
  const shares = {};
  function share(id) {
    if (shares[id]!==undefined) return shares[id];
    const m = E.mission(id), {guide,engine,moving,adrift,max = 1.65} = m;
    const gap = guide ? .01 : engine || moving ? .15 : .035, n = Math.floor(max/gap+1e-9), line = Array.from({length:2*n+1},(_,i) => (i-n)*gap);
    const aims = adrift ? [m.initial] : guide==="x" ? line.map(v => [v,0]) : guide==="y" ? line.filter(v => v<=0).map(v => [0,v]) : line.flatMap(x => line.map(y => [x,y])).filter(a => Math.hypot(...a)<=max);
    const times = moving ? Array.from({length:16},(_,i) => ({phase:i*Math.PI/8})) : engine ? Array.from({length:adrift ? 48 : 16},(_,i) => ({burn:adrift ? lap(m)*i/48 : .3+.8*i})) : [{}];
    let won = 0;
    for (const aim of aims) for (const time of times) won += result(id,aim,time)==="win";
    return shares[id] = won/aims.length/times.length;
  }
  // Łagodna krzywa. Czego trzeba na misji, mówią jej dane. W skoku (18, 19) powrót robi sama grawitacja, więc nowa jest tylko obręcz.
  // Ósemka wokół Ziemi i Księżyca to finał, więc jest jedna.
  function curve() {
    gentleCurve(assert,"Kosmodrom",chapters,{effort:id => 1/share(id), fewer:{"obręcz":2,"lądowanie":2,"powolna rakieta":2,"skały":2,"druga stacja":2,"dopalacz":2,"mały bak":2,"ósemka":1}, uses:id => {
      const m = E.mission(id);
      return [m.rings.length>0 && "obręcz", m.goal==="flag" && "lądowanie", (m.goal==="lap" || m.goal==="circle") && "pełne okrążenie", !m.guide && !m.adrift && "strzałka we wszystkie strony",
        m.bodies.length>1 && "drugi świat", m.gentle && "powolna rakieta", m.rocks.length>0 && "skały", m.rings.length>1 && "druga stacja", m.moving && "ruchomy Księżyc",
        m.engine==="boost" && "dopalacz", m.engine==="brake" && "hamulec", m.fuel && "mały bak", m.goal==="eight" && "ósemka"];
    }});
    // Z misji na misję nie robi się nagle dużo trudniej. Z silnikiem liczą się dwie rzeczy naraz, więc tam pilnuje tego room().
    const calm = route.filter(id => !engine(id));
    for (const [i,id] of calm.entries()) if (i) assert(share(id)*4>share(calm[i-1]),`Krok ${place(id)} ma nagle ${(share(id)*100).toFixed(1)}% wygranych strzałów zamiast ${(share(calm[i-1])*100).toFixed(1)}%`);
  }
  // Nowość jest potrzebna: bez niej misji rozdziału nie da się wygrać, a z nią widać, o co chodzi.
  function needed() {
    const disc = [...Array(23).keys()].flatMap(i => [...Array(23).keys()].map(j => [(i-11)*.15,(j-11)*.15])).filter(a => Math.hypot(...a)<=1.65);
    const count = (id,aims,change) => aims.filter(aim => result(id,aim,{change})==="win").length;
    const sideways = Array.from({length:331},(_,i) => [i*.01-1.65,0]), wrong = [];
    for (const id of [22,24,23]) if (count(id,sideways)) wrong.push(id+" wygrywa strzałką tylko w bok");
    for (const [id,name,change] of [[26,"przyciągania Księżyca",m => { m.bodies[1].mu = 0; }],[27,"zwalniania",m => { delete m.gentle; }],[28,"omijania skały",m => { m.rocks = []; }],
      [29,"omijania skał",m => { m.rocks = []; }],[38,"oszczędzania paliwa",m => { delete m.fuel; }]]) {
      const [now,without] = [count(id,disc),count(id,disc,change)];
      if (id===26 ? without*3>now : now*1.4>without) wrong.push(`${id} obywa się bez ${name}: ${now} i ${without} wygranych`);
    }
    for (const id of [28,29]) {
      const {x,y,rings:[[u,v]]} = E.mission(id), far = Math.hypot(u-x,v-y);
      if (![.6,.8,1].some(k => result(id,[(u-x)*k*1.65/far,(v-y)*k*1.65/far])==="rock")) wrong.push(id+": strzał prosto w stację mija skałę");
    }
    for (const id of route.filter(engine)) {
      const {adrift,initial,max = 1.65} = E.mission(id);
      if (adrift ? result(id,initial,{change:m => { m.limit = lap(m); }})==="win" : count(id,disc.map(a => a.map(v => v*max/1.65)))) wrong.push(id+" wygrywa bez silnika");
    }
    // Strzał prosto w Księżyc tam, gdzie teraz stoi, mija go niezależnie od siły.
    for (const id of [32,33]) {
      const {x,y,bodies:[,moon]} = E.mission(id), far = Math.hypot(moon.x-x,moon.y-y);
      if ([.4,.6,.8,1].some(k => result(id,[(moon.x-x)*k*1.65/far,(moon.y-y)*k*1.65/far])==="win")) wrong.push(id+": Księżyc mógłby stać w miejscu");
    }
    assert(!wrong.length,wrong.join("; "));
  }

  // Zgadywanie: bez celowania, z całej siły prosto w cel albo tam, gdzie pokazuje gotowa strzałka, i na chybił trafił. W 12 start jest dobry, ale bez hamulca nie ma lądowania.
  // Na dawnych misjach cała siła przegrywa w każdą stronę.
  let lucky = 0; // jaka część strzałów na ślepo wygrywa, w procentach
  function guessing() {
    const lazy = [];
    for (const id of route) {
      const m = E.mission(id), {adrift,practice,max = 1.65} = m, [x,y] = m.rings[0] || m.base || (m.bodies[1] ? [m.bodies[1].x,m.bodies[1].y] : [m.x+m.initial[0],m.y+m.initial[1]]);
      const idle = result(id,m.initial,adrift ? {burn:0} : {})==="win";
      const strong = !adrift && [[x-m.x,y-m.y],m.initial].some(([u,v]) => result(id,[u*max/Math.hypot(u,v),v*max/Math.hypot(u,v)],{burn:3})==="win");
      assert(!idle,"Misja "+id+" wygrywa bez celowania");
      if (strong) lazy.push(id);
      if (place(id)<5 || practice) continue;
      assert(!strong,"Misja "+id+" wygrywa samą całą siłą");
      if (!added(id)) for (const aim of around(32,1.65)) assert(result(id,aim,{burn:3})!=="win","Misja "+id+" ulega całej sile: "+aim);
      lucky = Math.max(lucky,share(id)*100);
    }
    assert(lazy.length*2<route.length,"Sama siła przechodzi "+lazy.length+" misji z "+route.length);
    assert(lucky<8,"Strzały na ślepo wygrywają za często: "+lucky.toFixed(1)+"%");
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
    ["rakieta już krąży",check(PORTRAIT,34,adrift)], ["lista misji",check(PORTRAIT,18,picker)], ["lista misji, wąsko",check(NARROW,18,picker)], ["lista misji, poziomo",check(LANDSCAPE,18,picker)],
    ...[[PORTRAIT,"pl",0,8],[LANDSCAPE,"pl",8,15],[NARROW,"pl",15,22],[PORTRAIT,"en",22,29],[LANDSCAPE,"en",29,34],[NARROW,"en",34,37]].map(([size,lang,a,b]) => ["kroki "+(a+1)+"–"+b,trip(size,lang,route.slice(a,b))]),
  ];
  // Same obliczenia na końcu: zajmują cały proces, więc przeglądarki nie doczekałyby się w tym czasie odpowiedzi.
  const sums = [["krzywa",async () => curve()], ["potrzebna nowość",async () => needed()], ["okna wygranej",async () => room()], ["zgadywanie",async () => guessing()]];
  const wrong = [], queue = [...parts];
  const attempt = ([name,part]) => part().catch(error => wrong.push(name+": "+String(error.message).split("\n")[0]));
  await Promise.all(Array.from({length:6}, async () => { while (queue.length) await attempt(queue.shift()); }));
  for (const sum of sums) await attempt(sum);
  assert(!wrong.length,"\n    "+wrong.join("\n    "));
  return parts.length+sums.length+" części: "+route.length+" misji dotykiem w "+chapters.length+" rozdziałach, na ślepo do "+lucky.toFixed(1)+"%";
}
