// Pianino: każda rzecz najpierw sama, a melodie i strojenie mają osobne krzywe.
// Test gra ze słuchu: mierzy dźwięki, które idą do głośnika, i po nich szuka struny, klawisza albo naciągu.
import {createHash} from "node:crypto";
import {gentleCurve} from "./curve.mjs";

const PHONE = [411,840], NARROW = [360,740], WIDE = [840,385], FREE = 17;
const OLD = {boards:"2b3085e2ca", ids:Array.from({length:16},(_,i) => i+1)}; // skrót treści szesnastu dawnych plansz
const cents = (a,b) => 1200*Math.log2(a/b);
// Fizyka policzona od nowa: struna i piszczałka zamknięta z jednej strony.
const hzOf = ({pipe,L,T,mu}) => pipe ? 343/(4*L) : Math.sqrt(T/mu)/(2*L);
const FRET = {short:.16,long:.52}, PEG = {loose:68,tight:126};

// Okres dźwięku: przesunięcie, przy którym próbki powtarzają się najwierniej, zmierzone na ośmiu drganiach naraz.
function ear() {
  Object.assign(window,{tones:[],sources:[]});
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function(...args) {
    const all = this.buffer.getChannelData(0), rate = this.buffer.sampleRate, from = Math.round(rate*.06), size = 2000;
    const alike = lag => {
      let ab = 0, aa = 0, bb = 0;
      for (let i=from; i<from+size; i++) { ab += all[i]*all[i+lag]; aa += all[i]**2; bb += all[i+lag]**2; }
      return ab/Math.sqrt(aa*bb);
    };
    const lags = Array.from({length:Math.round(rate/140)},(_,lag) => lag<rate/1700 ? 0 : alike(lag)), best = Math.max(...lags);
    const once = lags.findIndex((v,i) => v>.93*best && v>=lags[i-1] && v>=lags[i+1]);
    let long = 8*once;
    for (let lag=8*once-8; lag<=8*once+8; lag++) if (alike(lag)>alike(long)) long = lag;
    const [a,b,c] = [-1,0,1].map(k => alike(long+k));
    tones.push(rate*8/(long+(a-c)/(2*(a-2*b+c))));
    sources.push(this);
    return start.apply(this,args);
  };
}

// Co na planszy trzeba umieć, z jej danych.
const uses = b => ["szarpnięcie", (b.ask==="same" || b.tune) && "wzór", b.tune && "melodia", b.aim && "próg", b.steps && "dwa wzory po kolei",
  (b.pull && b.mode==="peg" || b.then==="peg" || b.lengths || b.ratio) && "kołek", b.metals && "grubość", b.lengths && "która struna", b.ratio && "dwie struny naraz"];
// Ile razy większy od dobrego kawałka jest cały zasięg progu albo kołka.
const slide = (L,c) => (FRET.long-FRET.short)/(L*(2**(c/1200)-2**(-c/1200)));
const turn = (T,c) => (PEG.tight-PEG.loose)/(T*(2**(c/600)-2**(-c/600)));
// Tyle równych możliwości ma gracz, który nic nie słyszy, ale wie, że sąsiednie nuty są różne.
function odds(b) {
  const n = (b.frets || b.notes || b.metals || []).length;
  if (b.ask) return n;
  if (b.tune) return n*(n-1)**(b.tune-1);
  if (b.aim) return Math.max(...b.aim.map(([,high]) => slide(FRET.long*2**(-high/12),b.cents)));
  if (b.mode==="swap") return n;
  if (b.pull) return turn((b.pull[0]+b.pull[1])/2,b.cents)*(b.metals ? 2 : 1);
  return turn(95,b.cents)*(b.lengths?.length ?? 1);
}
const bits = b => Math.round(100*Math.log2(b.tune ? b.notes.length**b.tune : odds(b)))/100;
const content = b => JSON.stringify(["mode","frets","notes","metals","lengths","ask","tune","aim","steps","then","from","pull","ratio","second","cents"].map(k => b[k] ?? 0));

// Sto rozdań każdej planszy: da się ją wygrać uchwytami, które na niej są, nie jest wygrana na starcie, a nowa rzecz jest potrzebna.
function fair(id,b,deals,assert) {
  for (const {rows,goals} of deals) {
    const at = "Plansza "+id+": ", tones = rows.map(hzOf), reach = (row,mu) => [PEG.loose,PEG.tight].map(T => hzOf({...row,T,mu}));
    const pegged = (row,goal,mu = row.mu) => { const [low,high] = reach(row,mu); return cents(goal,low)>-b.cents && cents(goal,high)<b.cents; };
    if (b.ask) {
      const right = b.ask==="low" ? Math.min(...tones) : b.ask==="high" ? Math.max(...tones) : goals[0];
      assert(tones.filter(hz => Math.abs(cents(hz,right))<1).length===1 && Math.abs(cents(goals[0],right))<1,at+"dobra struna nie jest jedna");
      if (b.metals) assert(rows[0].L===rows[1].L && rows[0].T===rows[1].T,at+"struny różnią się nie tylko grubością");
    } else if (b.tune) {
      const keys = goals.map(goal => tones.findIndex(hz => Math.abs(cents(hz,goal))<1));
      assert(goals.length===b.tune && !keys.includes(-1) && keys.every((k,i) => !i || k!==keys[i-1]),at+"melodia "+keys);
      assert(b.tune<3 || (keys[1]-keys[0])*(keys[2]-keys[1])<0,at+"melodia bez zakrętu: "+keys);
    } else if (b.aim) {
      for (const goal of goals) {
        assert(Math.abs(cents(tones[0],goal))>b.cents+25,at+"gra dobrze już na starcie");
        assert(goal>=hzOf({...rows[0],L:FRET.long})-.01 && goal<=hzOf({...rows[0],L:FRET.short}),at+"próg nie sięga do wzoru");
      }
      if (b.then) assert(pegged({...rows[0],L:b.from},goals[0]) && Math.abs(cents(hzOf({...rows[0],L:b.from}),goals[0]))>b.cents+25,at+"kołek nie sięga do wzoru albo nic nie zmienia");
    } else if (b.pull) {
      assert(Math.abs(cents(tones[0],goals[0]))>b.cents+25,at+"gra dobrze już na starcie");
      if (!b.metals) assert(pegged(rows[0],goals[0]),at+"kołek nie sięga do wzoru");
      else {
        const other = [.001,.00225].find(mu => mu!==rows[0].mu);
        assert(!pegged(rows[0],goals[0]) && pegged(rows[0],goals[0],other),at+"da się bez zmiany grubości albo nie da się wcale");
        if (b.mode==="swap") assert(Math.abs(cents(hzOf({...rows[0],mu:other}),goals[0]))<1,at+"sama zmiana grubości nie wystarcza");
      }
    } else {
      const wrong = rows.filter((row,i) => Math.abs(cents(tones[i],goals[i]))>b.cents+25);
      assert(rows.every((row,i) => pegged(row,goals[i])) && wrong.length===(b.ratio ? 1 : rows.length-1),at+"rozstrojonych strun: "+wrong.length);
    }
  }
}

export async function pianoFlow(browser, {attachKidsEnv, startGame, goNext, assert}) {
  async function open([width,height],save) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), stateBox = {raw:save ? JSON.stringify(save) : ""};
    page.setDefaultTimeout(8000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(ear);
    await page.goto("https://kids.local/wnetrze-pianina/index.html");
    await startGame(page);
    // Miejsce na ekranie: struna do szarpnięcia, piszczałka, klawisz albo uchwyt, który dziecko przeciąga.
    const spot = (part,i,L) => page.evaluate(([part,i,L]) => {
      const g = layout(), box = canvas.getBoundingClientRect(), s = rows[i], x = markerX(L ? {L} : s,g);
      const [X,Y] = mode==="piano" ? [13+(i+.5)*g.dx,g.top+g.h*.9] : mode==="pipe" ? [13+(i+.5)*g.dx,g.top+34] :
        [{string:(x+g.x1)/2,fret:x,peg:pegX()}[part],g.top+g.dy*(i+.5)];
      return [box.x+X,box.y+Y];
    },[part,i,L]);
    const heard = () => page.evaluate(() => [...tones]);
    async function hear(act) {
      const before = (await heard()).length;
      await act();
      await page.waitForFunction(n => tones.length>n,before);
      return (await heard()).slice(before);
    }
    async function play(i) {
      const row = await page.evaluate(i => rows[i],i), hz = (await hear(async () => page.touchscreen.tap(...await spot("string",i)))).at(-1);
      assert(Math.abs(cents(hz,hzOf(row)))<4,"Struna "+(i+1)+" brzmi "+hz.toFixed(1)+" Hz, a z długości, naciągu i masy wychodzi "+hzOf(row).toFixed(1));
      return hz;
    }
    const listen = () => hear(async () => {
      await page.tap("#reference");
      await page.waitForSelector("#reference:not(.listening)");
    });
    const drag = async ([x,y],[X,Y]) => {
      const touch = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
      await touch("touchStart",[x,y]);
      for (let i=1; i<=8; i++) await touch("touchMove",[x+(X-x)*i/8,y+(Y-y)*i/8]);
      await touch("touchEnd");
    };
    // Struna gra `now`, a ma grać `goal`. Krótsza o połowę gra oktawę wyżej, a napięcie działa z kwadratem.
    async function slideTo(i,now,goal) {
      const {L} = await page.evaluate(i => rows[i],i);
      await drag(await spot("fret",i),await spot("fret",i,L*now/goal));
    }
    async function turnTo(i,now,goal) {
      const row = await page.evaluate(i => rows[i],i), T = row.T*(goal/now)**2;
      if (T<PEG.loose-2 || T>PEG.tight+2) {
        await page.tap('[data-tool="thickness"]:not(.v-item)');
        return turnTo(i,hzOf(await page.evaluate(i => rows[i],i)),goal);
      }
      const [x,y] = await spot("peg",i);
      await drag([x,y],[x,y-(T-row.T)/.31]);
    }
    const won = () => page.isVisible("#btnNext");
    const last = action => { const found = events.actions.filter(a => a.action===action).at(-1); return found && JSON.parse(found.detail); };
    return {ctx,page,events,stateBox,spot,heard,play,listen,drag,slideTo,turnTo,won,last};
  }
  async function using(size,save,play) {
    const g = await open(size,save);
    try {
      const result = await play(g);
      assert(!g.events.pageErrors.length,g.events.pageErrors.join(" "));
      return result;
    } finally { await g.ctx.close(); }
  }

  const facts = await using(PHONE,null,({page}) => page.evaluate(() => {
    const deals = {}, words = {}, narrow = [];
    for (const id of PATH) {
      state.level = id;
      deals[id] = Array.from({length:100},() => { setup(); return {rows:rows.map(({L,T,mu,pipe}) => ({L,T,mu,pipe})),goals:[...goals]}; });
      words[id] = [task.goal || mission(),mission()].map(key => [LINES.pl[key],LINES.en[key]]);
      const g = layout();
      if (Math.min(melody() || mode==="pipe" ? g.dx : g.dy,44)<44) narrow.push(id);
    }
    return {boards,chapters:CHAPTERS,deals,words,narrow};
  }));
  const {boards,chapters} = facts, path = chapters.flat(), course = chapters.map(ids => ids.map(id => boards[id]));
  assert(path.length===new Set(path).size && Object.keys(boards).length===path.length+1 && OLD.ids.every(id => path.includes(id)) && !path.includes(FREE),"Trasa zgubiła planszę: "+path);
  const old = createHash("sha1").update(OLD.ids.map(id => content(boards[id])).join()).digest("hex").slice(0,10);
  assert(old===OLD.boards,"Dawna plansza zmieniła treść, więc stare zaliczenie trafi na inną ("+old+")");
  assert(!facts.narrow.length,"Za wąskie struny albo klawisze: "+facts.narrow);
  for (const id of path) assert(boards[id].name?.length===2 && facts.words[id].flat().every(Boolean),"Plansza "+id+" bez nazwy albo bez polecenia");
  gentleCurve(assert,"Pianino",course,{uses,fewer:{"dwa wzory po kolei":2}});
  // Zapamiętana melodia i dokładny ruch to różne trudności, więc każda rośnie po swojemu.
  const melodic = ids => ids.every(b => (b.ask || b.tune) && !b.metals);
  for (const [name,pick] of [["Pianino, słuch",melodic],["Pianino, strojenie",ids => !melodic(ids)]])
    gentleCurve(assert,name,course.filter(pick),{uses:() => [],effort:bits});
  for (const id of path) {
    fair(id,boards[id],facts.deals[id],assert);
    assert(!!boards[id].practice===(odds(boards[id])<3.3),"Plansza "+id+": na ślepo wygrywa jeden na "+odds(boards[id]).toFixed(1)+", ocena się nie zgadza");
  }
  const lucky = path.reduce((sum,id) => sum+1/odds(boards[id]),0);
  assert(lucky<path.length/2,"Gracz na ślepo przechodzi "+lucky.toFixed(1)+" z "+path.length+" plansz");

  // Cała trasa palcem i ze słuchu, na trzech ekranach.
  async function solve(g,id) {
    const {page,play,listen,won} = g, b = boards[id], all = b.frets || b.notes || b.metals || b.lengths || [0];
    const calm = async what => assert(!await won() && !g.events.levels.some(l => l.level===id) && !await page.evaluate(() => mistakes),"Plansza "+id+": "+what);
    const nearest = (notes,hz) => notes.reduce((best,n,i) => Math.abs(cents(n,hz))<Math.abs(cents(notes[best],hz)) ? i : best,0);
    if (b.ask || b.tune) {
      const notes = [];
      for (const i of all.keys()) notes.push(await play(i));
      if (b.ask!=="low" && b.ask!=="high") {
        for (const i of all.keys()) await play(i);
        await calm("liczy się, choć nikt nie słuchał wzoru");
        // Bez wzoru nie ma z czym porównać, więc lektor znowu prosi o dotknięcie nutki.
        const said = g.events.speaks.at(-1)?.text;
        if (b.ask) assert(said===facts.words[id][1][0],"Plansza "+id+": przed wzorem lektor mówi „"+said+"”");
        const tune = await listen();
        assert(tune.length===(b.tune || 1),"Plansza "+id+": wzór ma "+tune.length+" dźwięków");
        for (const hz of tune) { await calm("wygrana przed końcem melodii"); await play(nearest(notes,hz)); }
      } else {
        await calm("wygrana przed pytaniem");
        await play(nearest(notes,b.ask==="low" ? Math.min(...notes) : Math.max(...notes)));
      }
    } else for (let k=0; k<(b.steps || 1); k++) {
      const goals = await listen();
      for (const [i,goal] of goals.entries()) {
        if (b.ratio && !i) continue; // górna struna jest nastrojona
        const fretted = await page.evaluate(() => hasFret());
        if (b.live) {
          const [x,y] = await g.spot(fretted ? "fret" : "peg",i), quiet = (await g.heard()).length;
          await g.drag([x,y],fretted ? [x+24,y] : [x,y-24]);
          assert((await g.heard()).length>quiet,"Plansza "+id+": struna milczy, kiedy dziecko ją zmienia");
        }
        const now = await play(i);
        if (Math.abs(cents(now,goal))<=b.cents) continue;
        assert(!await won(),"Plansza "+id+" wygrywa złym dźwiękiem");
        await (fretted ? g.slideTo : g.turnTo)(i,now,goal);
        if (!b.metals) {
          await page.waitForTimeout(80);
          const [sounds,shown] = await page.evaluate(i => [tones.at(-1)*sources.at(-1).playbackRate.value,pitch(rows[i])],i);
          assert(Math.abs(cents(sounds,shown))<6,"Plansza "+id+": brzmiąca struna nie zmienia wysokości razem z uchwytem, gra "+sounds.toFixed(1)+" zamiast "+shown.toFixed(1)+" Hz");
        }
        const after = await play(i);
        assert(Math.abs(cents(after,goal))<=b.cents,"Plansza "+id+": po poprawce "+after.toFixed(1)+" zamiast "+goal.toFixed(1)+" Hz");
      }
    }
    await page.waitForSelector("#btnNext");
  }
  async function walk(size,from,to) {
    const before = path.slice(0,from);
    await using(size,before.length ? {level:before.at(-1),last:before.at(-1),done:before} : null,async g => {
      for (const id of path.slice(from,to)) {
        const now = g.last("level_start"), practice = !!boards[id].practice;
        assert(now.level===id && now.step===path.indexOf(id)+1 && now.practice===practice && now.scored===!practice,"Zamiast planszy "+id+" jest "+JSON.stringify(now));
        assert(await g.page.textContent("#btnLevels")===path.indexOf(id)+1+"/"+path.length,"Plansza "+id+" ma zły numer na ekranie");
        await solve(g,id);
        const result = g.events.levels.at(-1);
        assert(result.level===id && result.success,"Plansza "+id+": "+JSON.stringify(result));
        await goNext(g.page,"#btnNext");
      }
      if (to===path.length) assert(g.last("level_start").level===FREE && g.last("level_start").scored===false,"Po ostatniej planszy nie otwiera się warsztat");
    });
  }

  // Właściwe nuty przed odsłuchem i w jego trakcie nie wystarczą. Zużyta wskazówka zostaje, a samodzielna powtórka liczy się bez niej.
  async function echo() {
    let saved;
    const round = async (g,hints) => {
      const keys = await g.page.evaluate(() => goals.map(hz => rows.findIndex(s => Math.abs(cents(pitch(s),hz))<1)));
      const echo = async () => { for (const i of keys) await g.play(i); };
      await echo();
      assert(!await g.won(),"Melodia zaliczona bez odsłuchu");
      await g.page.tap("#reference");
      await g.page.waitForSelector("#reference.listening");
      await echo();
      assert(!await g.won() && !await g.page.isVisible("#reference.listening"),"Gra nie przerywa odsłuchu");
      await g.listen();
      await echo();
      const win = g.events.levels.at(-1);
      assert(win?.success && win.level===10 && win.hints===hints && win.moves===3 && !win.mistakes,"Ocena echa "+JSON.stringify(win));
    };
    await using(PHONE,{level:10,done:path.filter(id => id!==10)},async g => {
      for (let i=0; i<2; i++) await g.page.tap("#btnHint");
      await round(g,2);
      saved = JSON.parse(g.stateBox.raw);
    });
    await using(PHONE,saved,async g => {
      await g.page.tap("#btnLevels");
      await g.page.locator("#pickerGrid button").nth(path.indexOf(10)).tap();
      assert(await g.page.getAttribute("#btnHint","aria-disabled")==="true","Powrót na planszę odnowił wskazówki");
      await round(g,0);
    });
  }

  // Zapis sprzed zmiany: szesnaście plansz, wskazówki jako lista.
  const before = () => using(NARROW,{level:9,last:9,done:[1,2,3,4,5,6,7,8],hints:[0,2,0,0,0,1]},async g => {
    const level = () => g.last("level_start").level;
    for (const id of [18,19,20]) {
      assert(await level()===id,"Dawny zapis prowadzi na "+await level()+" zamiast "+id);
      await solve(g,id);
      await goNext(g.page,"#btnNext");
    }
    const {done,hints} = JSON.parse(g.stateBox.raw);
    assert(done.length===11 && hints[2]===2 && hints[6]===1 && await level()===21,"Dawny zapis po trzech nowych: "+g.stateBox.raw);
  });

  // Lista plansz na trzech ekranach.
  const layout = size => using(size,{level:7,last:7,done:path.filter(id => id!==7)},async ({page}) => {
    const misfits = () => page.evaluate(() => [...document.querySelectorAll($("pickerOverlay").classList.contains("show") ? "#pickerOverlay button" : ".app button")].flatMap(el => {
      if (!el.checkVisibility()) return [];
      el.scrollIntoView({block:"nearest"});
      const r = el.getBoundingClientRect();
      return r.width<43.9 || r.height<43.9 || r.left<0 || r.top<0 || r.right>innerWidth || r.bottom>innerHeight || r.left<68 && r.top<56 ? [(el.id || el.textContent)+" "+[r.x,r.y,r.width,r.height].map(Math.round)] : [];
    }).join("; "));
    assert(!await misfits(),"Na "+size+": "+await misfits());
    await page.tap("#btnLevels");
    const list = await page.evaluate(() => [...document.querySelectorAll("#pickerGrid button")].map(b => b.textContent.replace(/\D/g,"")+(b.matches(".done") ? "✓" : "")));
    assert(list.join()===[...path.map((id,i) => i+1+(id===7 ? "" : "✓")),""].join(),"Lista plansz: "+list);
    assert(!await misfits(),"Lista na "+size+": "+await misfits());
  });

  await Promise.all([walk(PHONE,0,11),walk(NARROW,11,21),walk(WIDE,21,path.length),echo(),before(),...[PHONE,NARROW,WIDE].map(layout)]);
  return path.length+" plansz ze słuchu, "+path.filter(id => boards[id].practice).length+" bez oceny, na ślepo średnio "+lucky.toFixed(1);
}
