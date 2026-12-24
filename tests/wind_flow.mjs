// „Fabryka pogody”: palec prowadzi chmurę, po puszczeniu wiatr cichnie, a plansze 3–15 przechodzą prawdziwym dotykiem.
import fs from "node:fs";

const GAME = new URL("../kids-library/games/fabryka-pogody/index.html",import.meta.url);
const GUST = .55;
const RING = [255,245,168];
// Rozwiązania policzone poza ekranem: [co, gdzie albo ile, ile sekund potem]. Chmurę i strzałkę palec przez ten czas trzyma.
const PLANS = {
  3:[["cloud",.565,4]],
  4:[["cloud",.28,5]],
  5:[["cloud",.565,2.5],["temp",19,8]],
  6:[["temp",-3,6]],
  7:[["peak",1.8,.5],["temp",7,8]],
  8:[["peak",.1,.5],["cloud",.87,4.5],["temp",8,6]],
  9:[["peak",2.2,.5],["cloud",.92,7]],
  10:[["cloud",.645,3],["temp",2,3],["temp",26,12]],
  11:[["sun",.15,3.5],["cloud",.565,3.1],["temp",15,1.6],["temp",30,9]],
  12:[["temp",16,.5],["sun",.15,4],["cloud",.565,3],["temp",20,8]],
  13:[["sun",.5,3.5],["cloud",.92,3.6],["temp",14,1.1],["temp",22,.6],["cloud",.18,5.4],["temp",3,6]],
  14:[["sun",.15,3.5],["cloud",.645,3],["temp",4,3],["temp",28,12]],
  15:[["peak",2.2,.5],["sun",.13,3.5],["sun",.36,.3],["cloud",.55,2.5],["temp",10,2.6],["cloud",.89,7]],
};

// Sam model pogody z gry, bez ekranu. Wygrana przychodzi także wtedy, gdy palec jeszcze trzyma chmurę.
const source = fs.readFileSync(GAME,"utf8"), from = source.indexOf("const DT=1/60");
const {atmosphere,advance,toward} = new Function(source.slice(from,source.indexOf("</script>",from))
  +";return {atmosphere,advance,toward:typeof toward==='function' ? toward : null}")();
function wins(level,plan,rest = 15) {
  const s = atmosphere(level);
  const run = (sec,wind) => {
    for (let i=0;i<sec*60;i++) {
      s.wind = wind ? wind() : 0;
      advance(s);
      if (s.settled>.4) return true;
    }
    s.wind = 0;
  };
  for (const [what,value,sec] of plan) {
    if (what==="temp") s.temp = value;
    if (what==="sun") s.sun = value;
    if (what==="peak" && s.height) s.height = value;
    if (run(sec,what==="cloud" ? () => toward(s,value) : what==="arrow" ? () => value*GUST : null)) return true;
  }
  return !!run(rest);
}

export async function windFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Czas gry prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(size,state) {
    const ctx = await browser.newContext({viewport:{width:size[0],height:size[1]},hasTouch:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      window.sounds = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) { window.sounds++; return start.apply(this,args); };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/fabryka-pogody/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const run = async sec => { for (let i=0;i<Math.round(sec*10);i++) await page.clock.fastForward(100); };
    const look = () => page.evaluate(() => {
      const r = canvas.getBoundingClientRect(), base = windY+Math.max(51,H*.205);
      const high = base-Math.max(0,base-windY-44)*relief(world,world.x)/2.4;
      return {left:r.left, top:r.top, W, H, sunY, windY, level:world.level, x:world.x, wind:world.wind, height:world.height, soil:world.soil,
        moves, mistakes, sounds, cloud:[r.left+world.x*W,r.top+high], peak:[r.left+PEAK*W,r.top+peakY(world.height)]};
    });
    async function tap(point) {
      await finger("touchStart",point);
      await finger("touchEnd");
    }
    async function move(from,to) {
      await finger("touchStart",from);
      for (let i=1;i<=6;i++) await finger("touchMove",[from[0]+(to[0]-from[0])*i/6,from[1]+(to[1]-from[1])*i/6]);
    }
    const done = () => events.levels.filter(l => l.success).length;
    // Jedna czynność dziecka. Chmurę i strzałkę trzyma przez podany czas albo do wygranej.
    async function act([what,value,sec]) {
      const s = await look(), before = done();
      if (what==="temp") await tap([s.left+s.W+28,s.top+await page.evaluate(t => tempY(t),value)]);
      if (what==="sun") await tap([s.left+value*s.W,s.top+s.sunY]);
      if (what==="peak") {
        await move(s.peak,[s.peak[0],s.top+await page.evaluate(h => peakY(h),value)]);
        await finger("touchEnd");
      }
      if (what==="cloud") await move(s.cloud,[s.left+value*s.W,s.cloud[1]]);
      if (what==="arrow") await move([s.left+s.W/2,s.top+s.windY],[s.left+s.W/2+value*(s.W/2-30),s.top+s.windY]);
      for (let t=0; t<sec && done()===before; t+=.1) await run(.1);
      if (what==="cloud" || what==="arrow") await finger("touchEnd");
    }
    const pixels = (x,y,w,h) => page.evaluate(([x,y,w,h]) => {
      const r = canvas.getBoundingClientRect();
      return Array.from(ctx.getImageData(x-r.left,y-r.top,w,h).data);
    },[x,y,w,h].map(Math.round));
    // Ile punktów ma barwę obręczy, w kwadracie wokół podanego miejsca.
    async function ring([x,y],reach) {
      const data = await pixels(x-reach,y-reach,2*reach,2*reach);
      let n = 0;
      for (let i=0;i<data.length;i+=4) n += RING.every((v,k) => Math.abs(data[i+k]-v)<=2);
      return n;
    }
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,stateBox,finger,run,look,tap,move,act,pixels,ring,clean,close:() => ctx.close()};
  }
  const upTo = n => Array.from({length:n},(_,i) => i+1);
  const others = list => upTo(15).filter(n => !list.includes(n));

  // Pierwszy odruch na planszy 3: chwycić chmurę i pociągnąć ją nad kwiaty.
  async function firstGrab() {
    const g = await open([411,840],{level:3,done:[1,2]});
    try {
      await g.run(.3);
      const s = await g.look(), heard = g.events.speaks.length;
      assert(await g.ring(s.cloud,90)>100,"Wokół chmury, której dziecko jeszcze nie złapało, nie ma obręczy");
      await g.move(s.cloud,[s.left+.565*s.W,s.cloud[1]]);
      await g.run(.5);
      const led = await g.look();
      assert(led.x>s.x+.05,"Chmura nie idzie za palcem");
      assert(led.wind>0 && led.wind<=GUST,"Wiatr spod palca ma siłę "+led.wind);
      assert(await g.ring(led.cloud,90)<10,"Złapana chmura nadal ma obręcz");
      for (let t=0; t<8 && !g.events.levels.length; t+=.1) await g.run(.1);
      const result = g.events.levels[0];
      assert(result?.success,"Kwiaty są podlane, a wygranej nie ma, dopóki palec trzyma chmurę");
      assert(result.moves===1 && !result.mistakes && g.events.speaks.length===heard+1,"Jedno pociągnięcie to jeden ruch i jedno zdanie: "+JSON.stringify(result));
      await g.finger("touchEnd");
      const after = await g.look();
      assert(after.wind===0 && after.moves===1,"Po puszczeniu chmury wiatr wieje dalej albo ruch liczy się dwa razy");
      await goNext(g.page,"#btnNext");
      await g.run(.3);
      const next = await g.look();
      assert(next.level===4 && await g.ring(next.cloud,90)<10,"Obręcz wróciła, choć dziecko umie już złapać chmurę");
      g.clean();
    } finally { await g.close(); }
  }

  // Wieje, dopóki palec trzyma strzałkę albo chmurę. Smugi suną po niebie, a po puszczeniu chmura stoi.
  async function letGo() {
    const g = await open([411,840],{level:4,done:[1,2,3]});
    try {
      await g.run(.3);
      const s = await g.look(), sky = [s.left+20,s.cloud[1]-40,90,80];
      const calm = await g.pixels(...sky);
      await g.move([s.left+s.W/2,s.top+s.windY],[s.left+30,s.top+s.windY]);
      await g.run(1);
      const blown = await g.look();
      assert(Math.abs(blown.wind+GUST)<.02 && blown.x<s.x-.15,"Strzałka na końcu toru ma dawać wiatr "+GUST+", jest "+blown.wind);
      const windy = await g.pixels(...sky);
      assert(windy.filter((v,i) => Math.abs(v-calm[i])>24).length>60,"Wiatr nie zostawia na niebie smug");
      await g.finger("touchEnd");
      const left = await g.look();
      assert(left.wind===0,"Po puszczeniu strzałki wiatr wieje dalej: "+left.wind);
      await g.run(1);
      const rest = await g.look();
      assert(rest.x===left.x && !rest.mistakes && rest.moves===1,"Chmura po puszczeniu strzałki nie stoi");
      await g.move(rest.cloud,[s.left+.28*s.W,rest.cloud[1]]);
      await g.run(.4);
      await g.finger("touchEnd");
      const halfway = await g.look();
      assert(halfway.x<rest.x-.05 && halfway.x>.4 && halfway.wind===0,"Chmura puszczona w pół drogi nadal ma wiatr "+halfway.wind);
      await g.run(1);
      assert((await g.look()).x===halfway.x,"Chmura puszczona w pół drogi płynie dalej");
      g.clean();
    } finally { await g.close(); }
  }

  // Zapas na puszczenie palca: ta sama plansza wygrywa po krótkim trzymaniu i po co najmniej 2 s dłuższym.
  async function margin(level,short) {
    const g = await open([360,740],{level,done:others([level])});
    try {
      const flowers = level===3 ? .565 : .28, side = Math.sign(flowers-(level===3 ? .15 : .85));
      for (const plan of [["cloud",flowers],["arrow",side]]) for (const sec of [short,short+2.2]) {
        const before = g.events.levels.filter(l => l.success).length;
        await g.act([...plan,sec]);
        for (let t=0; t<6 && g.events.levels.filter(l => l.success).length===before; t+=.5) await g.run(.5);
        assert(g.events.levels.filter(l => l.success).length>before,"Plansza "+level+", "+plan[0]+" trzymana "+sec+" s nie wygrywa");
        await g.page.tap("#btnReset");
      }
      assert(!g.events.levels.some(l => l.mistakes),"Zbyt długie trzymanie to na planszy "+level+" błąd");
      g.clean();
    } finally { await g.close(); }
  }

  // Na 6 i 7 chmura stoi już, gdzie trzeba, więc obręcz do niej nie zaprasza. Ciepłą widać blado, ale widać.
  // Sam chłód z planszy 2 to za mało na śnieg. Dopiero wyższy szczyt daje mróz na górze.
  async function snow(level) {
    const g = await open([411,840],{level,done:others([level])});
    try {
      await g.run(.3);
      const s = await g.look(), [x,y] = s.cloud;
      const [cloud,sky] = [await g.pixels(x,y-22,1,24),await g.pixels(x+(level===6 ? 90 : -90),y-22,1,24)];
      assert(cloud.every((v,i) => i%4 || Math.abs(v-sky[i])>8),"Plansza "+level+": na starcie nie widać chmury");
      assert(await g.ring(s.cloud,90)<10,"Plansza "+level+": obręcz zaprasza do ruszenia chmury, która stoi dobrze");
      if (level===7) {
        assert(await g.ring(s.peak,32)>40,"Na 7 góra rusza się pierwszy raz, a nic do niej nie zaprasza");
        await g.page.tap("#btnHint");
        await g.run(.2);
        assert(await g.ring(s.peak,32)>40 && await g.ring(s.cloud,90)<10,"Pierwsza podpowiedź na 7 nie wskazuje samego szczytu");
      }
      await g.act(["temp",7,12]);
      assert(!g.events.levels.length,"Plansza "+level+": sam chłód 7 °C wygrywa bez ruszania szczytu");
      if (level===7) {
        // Chmura zdążyła się wypadać. Wyższy szczyt już nie pomoże, więc żarówka odsyła do nowej.
        await g.page.tap("#btnHint");
        assert(g.events.speaks.at(-1).text===await g.page.evaluate(() => LINES.pl.reset),"Podpowiedź na 7 nie widzi, że chmura jest już za mała");
        await g.page.tap("#btnReset");
      }
      await g.act(["peak",2,.5]);
      if (level===7) assert(await g.ring((await g.look()).peak,32)<10,"Obręcz nadal zaprasza do wysokiego szczytu");
      await g.act(["temp",7,10]);
      assert(g.events.levels.at(-1)?.success,"Plansza "+level+": wyższy szczyt nie daje śniegu");
      g.clean();
    } finally { await g.close(); }
  }

  // Dotknięcie czegoś, czego nie da się chwycić: obraz inny niż w bliźniaczej, nietkniętej grze, dźwięk i żadnego błędu.
  async function answers(level,places) {
    const state = {level,done:others([level])}, [g,twin] = await Promise.all([open([411,840],state),open([411,840],state)]);
    try {
      const both = step => Promise.all([step(g),step(twin)]);
      await both(x => x.run(2.5));
      for (const [name,place] of places) {
        const s = await g.look(), at = place(s), area = [at[0]-30,at[1]-30,60,60];
        const [a,b] = await both(x => x.pixels(...area));
        assert(a.every((v,i) => v===b[i]),"Bliźniacze gry pokazują co innego jeszcze przed dotknięciem");
        await g.tap(at);
        await both(x => x.run(.2));
        const [touched,quiet] = await both(x => x.pixels(...area));
        const changed = touched.filter((v,i) => Math.abs(v-quiet[i])>16).length;
        assert(changed>80,"Plansza "+level+", "+name+": dotknięcie niczego nie zmienia ("+changed+")");
        const now = await g.look();
        assert(now.sounds>s.sounds,"Plansza "+level+", "+name+": dotknięcie milczy");
        assert(!now.moves && !now.mistakes && !g.events.levels.length,"Plansza "+level+", "+name+": samo dotknięcie liczy się jako ruch albo błąd");
        await both(x => x.run(1));
      }
      g.clean();
    } finally { await Promise.all([g.close(),twin.close()]); }
  }
  const lake = s => [s.left+s.W*.17,s.top+s.H*.88], meadow = s => [s.left+s.W*.8,s.top+s.H*.9];

  // Przerwany gest cofa chmurę i ucisza wiatr. Obrót ekranu też.
  async function interrupted() {
    const g = await open([411,840],{level:3,done:[1,2]});
    try {
      const s = await g.look();
      for (const stop of [() => g.finger("touchCancel"),() => g.page.evaluate(() => window.dispatchEvent(new Event("blur"))),
        () => g.page.setViewportSize({width:840,height:385})]) {
        const {cloud,left,W} = await g.look();
        await g.move(cloud,[left+.8*W,cloud[1]]);
        await g.run(.8);
        assert((await g.look()).x>s.x+.1,"Chmura nie ruszyła przed przerwaniem gestu");
        await stop();
        await g.run(.3);
        const now = await g.look();
        assert(now.x===s.x && now.wind===0 && !now.moves,"Przerwany gest zostawił chmurę albo wiatr: "+JSON.stringify([now.x,now.wind,now.moves]));
        await g.finger("touchEnd").catch(() => {});
      }
      g.clean();
    } finally { await g.close(); }
  }

  // Chmura nad najwyższym szczytem: w pionie jej czubek wchodzi na tor strzałki, w poziomie prawie zasłania uchwyt szczytu.
  async function crowded() {
    for (const [size,dx,dy] of [[[411,840],60,-30],[[840,385],0,-14]]) {
      const g = await open(size,{level:8,done:others([8])});
      try {
        await g.act(["temp",30,0]);
        await g.act(["cloud",.645,5]);
        let s = await g.look();
        assert(Math.abs(s.x-.645)<.02 && s.height===2.4,"Chmura nie stanęła nad szczytem");
        const y = s.cloud[1]+dy;
        await g.move([s.cloud[0]+dx,y],[s.left+.8*s.W,y]);
        await g.run(1);
        await g.finger("touchEnd");
        const led = await g.look();
        assert(led.x>.75 && led.x<.82 && led.height===2.4,size.join("×")+": dotknięcie brzegu chmury nad szczytem nie złapało chmury");
        await g.act(["cloud",.645,2]);
        s = await g.look();
        await g.act(["peak",1,.3]);
        const low = await g.look();
        assert(low.height===1 && Math.abs(low.x-s.x)<.01,size.join("×")+": uchwyt szczytu pod chmurą nie działa");
        g.clean();
      } finally { await g.close(); }
    }
  }

  // Zapis sprzed zmiany: zaliczenia i zużyte podpowiedzi zostają, a obręcz czeka na planszy, od której dziecko wraca.
  async function oldSave() {
    const old = {courseSig:"15:b3p4g0",hints:{3:2,4:2},hintsAtWin:{3:2,4:2},level:5,lang:"pl",done:[1,2,3,4]};
    const g = await open([411,840],old);
    try {
      await g.run(.3);
      const s = await g.look();
      assert(s.level===5 && await g.page.textContent("#btnHint")==="💡2","Stary zapis otworzył planszę "+s.level);
      assert(await g.ring(s.cloud,90)>100,"Po powrocie na planszę 5 nie ma obręczy wokół chmury");
      await g.page.tap("#btnLevels");
      assert(await g.page.locator("#pickerGrid .done").count()===4,"Stary zapis zgubił zaliczone plansze");
      await g.page.locator("#pickerGrid button").nth(2).tap();
      assert(await g.page.textContent("#btnHint")==="💡0","Zużyte podpowiedzi wróciły");
      await g.act(PLANS[3][0]);
      assert(g.events.levels.at(-1)?.success && !g.events.levels.at(-1).hints,"Powtórka planszy 3 nie wygrała samodzielnie");
      const now = JSON.parse(g.stateBox.raw);
      assert(JSON.stringify({...now,level:5})===JSON.stringify(old),"Zapis zmienił kształt: "+g.stateBox.raw);
      g.clean();
    } finally { await g.close(); }
  }

  // Żarówka na planszy 3 pokazuje chmurę temu, kto już umie ją złapać, ale jej nie rusza.
  async function bulb() {
    const g = await open([411,840],{level:3,done:[1,2]});
    try {
      await g.act(["cloud",.25,1]);
      const s = await g.look();
      assert(await g.ring(s.cloud,90)<10,"Obręcz została po złapaniu chmury");
      await g.page.tap("#btnHint");
      await g.run(.2);
      assert(await g.ring(s.cloud,90)>100 && g.events.speaks.at(-1).text===await g.page.evaluate(() => LINES.pl.hWind),"Podpowiedź na planszy 3 nie wskazuje chmury");
      assert((await g.look()).x===s.x,"Podpowiedź sama ruszyła chmurę");
      g.clean();
    } finally { await g.close(); }
  }

  // Plansze 3–15 prawdziwym dotykiem, w trzech układach ekranu i dwóch językach.
  async function route(size,lang,boards) {
    const g = await open(size,{level:boards[0],lang,done:others(boards)});
    try {
      for (const nr of boards) {
        assert((await g.look()).level===nr,"Dalej prowadzi do "+(await g.look()).level+" zamiast "+nr);
        const before = g.events.levels.length;
        for (const step of PLANS[nr]) if (g.events.levels.length===before) await g.act(step);
        const result = g.events.levels.at(-1);
        assert(g.events.levels.length===before+1 && result.success && result.level===nr && !result.mistakes,
          "Plansza "+nr+" nie wygrywa znanym rozwiązaniem: "+JSON.stringify([result,await g.look()]));
        if (nr!==boards.at(-1)) await goNext(g.page,"#btnNext");
      }
      g.clean();
    } finally { await g.close(); }
  }

  // Zgadywanie: jeden gest, wszystko na maksa i losowe trójki gestów. Na 6 sam mróz jest poprawną odpowiedzią.
  async function guessing() {
    assert(toward,"Model gry nie zna wiatru, który wieje do palca");
    let seed = 7;
    const random = () => (seed = seed*48271%2147483647)/2147483647;
    const grid = (n,lo,hi) => Array.from({length:n},(_,i) => lo+(hi-lo)*i/(n-1));
    const single = [...grid(20,.03,.97).map(x => ["cloud",x,9]),...grid(43,-10,32).map(t => ["temp",t,9]),
      ...grid(12,.09,.91).map(x => ["sun",x,9]),...grid(7,.1,2.4).map(h => ["peak",h,9]),["arrow",1,6],["arrow",-1,6]];
    const gesture = () => {
      const kind = random(), sec = .5+3*random();
      return kind<.4 ? ["cloud",random(),sec+.5] : kind<.7 ? ["temp",Math.round(42*random()-10),sec] :
        kind<.85 ? ["sun",.09+.82*random(),sec] : ["peak",.1+2.3*random(),sec];
    };
    for (let level=5;level<=15;level++) {
      const frost = level===6 ? ([what,value]) => what!=="temp" || value>1 : () => true;
      const lazy = single.filter(frost).filter(step => wins(level,[step]));
      assert(!lazy.length,"Plansza "+level+" ulega jednemu gestowi: "+JSON.stringify(lazy));
      for (const temp of level===6 ? [32] : [32,-10]) for (const sun of [.09,.91]) for (const way of [["cloud",.98,6],["cloud",.02,6],["arrow",1,6]]) for (const peak of [.1,2.4]) {
        const all = [["sun",sun,1],["peak",peak,.5],["temp",temp,2],way];
        for (const plan of [all,all.toReversed()]) assert(!wins(level,plan),"Plansza "+level+" ulega skrajnym ustawieniom: "+JSON.stringify(plan));
      }
      let lucky = 0;
      for (let i=0;i<200;i++) lucky += wins(level,[gesture(),gesture(),gesture()]);
      assert(level===6 || lucky<=14,"Losowe gesty wygrywają planszę "+level+" "+lucky+" razy na 200");
    }
    for (const level of [6,7]) for (const sun of [atmosphere(level).sun,.15]) for (let temp=4;temp<=10;temp++) {
      assert(!wins(level,[["sun",sun,0],["temp",temp,30]]),"Plansza "+level+": sam chłód "+temp+" °C wygrywa");
    }
  }

  const parts = [
    ["zgadywanie",guessing], ["pierwsze złapanie",firstGrab], ["puszczenie",letGo], ["zapas na 3",() => margin(3,1.8)], ["zapas na 4",() => margin(4,2.4)],
    ["śnieg na 6",() => snow(6)], ["śnieg na 7",() => snow(7)],
    ["dotknięcia na 1",() => answers(1,[["jezioro",lake],["łąka",meadow]])],
    ["dotknięcia na 2",() => answers(2,[["chmura",s => s.cloud],["jezioro",lake],["wzgórze",s => [s.left+s.W*.4,s.top+s.H*.68]]])],
    ["dotknięcia na 8",() => answers(8,[["góra",s => [s.left+s.W*.65,s.top+s.H*.68]],["jezioro",lake]])],
    ["przerwany gest",interrupted], ["chmura nad szczytem",crowded], ["stary zapis",oldSave], ["żarówka",bulb],
    ["plansze 3–7",() => route([411,840],"pl",[3,4,5,6,7])], ["plansze 8–10 i 15",() => route([840,385],"en",[8,9,10,15])],
    ["plansze 11–14",() => route([360,740],"pl",[11,12,13,14])],
  ];
  const wrong = [], queue = [...parts];
  await Promise.all(Array.from({length:6}, async () => {
    for (let part; (part = queue.shift());) {
      await part[1]().catch(error => wrong.push(part[0]+": "+String(error.message).split("\n")[0]));
    }
  }));
  assert(!wrong.length,"\n    "+wrong.join("\n    "));
  return parts.length+" części: plansze 3–15 dotykiem, wiatr tylko spod palca";
}
