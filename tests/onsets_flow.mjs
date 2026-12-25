// Początki i końce słów w „Znajdź pary”: ta sama scena co w rymach, ale zdjęcia łączy pierwsza albo ostatnia głoska.
// Zegar gry stoi, palec, rysowanie i dźwięk są prawdziwe. Głoski liczymy tu osobno z pisowni, a nie z plików gry.
import fs from "node:fs";
import {gentleCurve} from "./curve.mjs";

const file = name => new URL("../kids-library/games/znajdz-pary/"+name,import.meta.url), read = name => fs.readFileSync(file(name),"utf8");
const FIRST = 101, SOUNDS = 131, SIZES = [[411,840],[360,740],[840,385]];
const words = text => text ? text.split(" ") : [];
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
const count = list => list.reduce((all,x) => all.set(x,(all.get(x) || 0)+1),new Map());

/* ---------- wymowa z samej pisowni ---------- */
const VOWELS = "aeiouy", LONG = "m n l r s z f w sz ż".split(" "), SHORT = "k p t b d g".split(" ");
const SPELLED = [["drz","dż"],["dzi","dź"],["dż","dż"],["dź","dź"],["dz","dz"],["rz","ż"],["sz","sz"],["cz","cz"],["ch","h"],["ci","ć"],["si","ś"],["zi","ź"],["ni","ń"],["ó","u"]];
const DULL = {b:"p",d:"t",g:"k",w:"f",z:"s",ź:"ś",ż:"sz",dz:"c",dź:"ć",dż:"cz"};
// Słowo jako lista głosek: „i” po ś, ź, ć i ń znika przed samogłoską, a dźwięczna głuchnie przed bezdźwięczną i na końcu.
function phonemes(word) {
  const out = [];
  for (let rest = word.replace(/ą(?=[bp])/g,"om");rest;) {
    const [letters,sound] = SPELLED.find(([l]) => rest.startsWith(l)) || [rest[0],rest[0]];
    const own = letters.length>1 && letters.endsWith("i") && !VOWELS.includes(rest[letters.length]);
    out.push(sound);
    rest = rest.slice(letters.length-own);
  }
  return out.map((s,i) => DULL[s] && (i===out.length-1 || "ptkcsfhść".includes(out[i+1][0])) ? DULL[s] : s);
}
// „pies” zaczyna się miękko, więc to inna głoska niż w słowie „papuga”.
function starts(word) {
  const [first,second] = phonemes(word);
  return "pbmwfkgh".includes(first) && second==="i" ? first+"i" : first;
}
const ends = word => phonemes(word).at(-1);
const SOUND = {start:starts,end:ends};
// Rym: ten sam koniec od ostatniej akcentowanej samogłoski.
function tail(word) {
  const s = phonemes(word), vowel = i => VOWELS.includes(s[i]);
  const beats = s.map((_,i) => i).filter(i => vowel(i) && !(s[i]==="i" && vowel(i+1)));
  return s.slice(beats.at(-2) ?? beats[0]).join("");
}
const rhyme = (a,b) => a!==b && tail(a)===tail(b);
// Znaczenia do sprytu na ślepo „łącz to, co z jednej kategorii”.
const KINDS = [
  "motyl sowa lama lis ryba zebra lew foka wrona żyrafa pszczoła rak żółw kura mysz kanarek krowa kot pies ptak papuga koń słoń pająk smok krokodyl ośmiornica indyk żaba",
  "sok lody marchewka malina ser pomidor gruszka truskawka sałata banany galaretka arbuz ananas","auto autobus rower wagon rakieta samolot karetka żaglówka",
  "okulary skarpetka szal kapelusz korona but zegarek","nos głowa dłoń broda oko ucho usta","lampa zlew koc wanna fotel szafa zegar kubek płot rura schody buda okno ul igloo",
  "noc rzeka woda dym las deszcz góra tulipan planeta mak ogień fontanna","dom szkoła zamek namiot","balon bombka kula robot pudełko","nuta flet trąbka","mama tata wróżka","mapa globus ołówek","lina konewka młot igła"
].map(words);
const kind = (a,b) => KINDS.some(list => list.includes(a) && list.includes(b));

// Jak bardzo różnią się całe słowa: jaką ich część trzeba zmienić, żeby z jednego zrobić drugie.
function unlike(...pair) {
  const [a,b] = pair.map(phonemes);
  let row = [...b,0].map((_,i) => i);
  a.forEach((x,i) => { row = row.reduce((next,up,j) => [...next,j ? Math.min(up+1,next[j-1]+1,row[j-1]+(x!==b[j-1])) : i+1],[]); });
  return row.at(-1)/Math.max(a.length,b.length);
}

// Wieszanie bez słuchania głoski: najpierw to, co najbardziej podobne według `like`, remisy losem.
function blind(groups,table,like,random) {
  const left = [...table], done = [], any = list => list[Math.floor(random()*list.length)];
  const best = moves => { const top = Math.max(...moves.map(m => m[1])); return any(moves.filter(m => +m[1]===top))[0]; };
  const strings = [...groups].sort((a,b) => b.length-a.length).map(given => {
    if (given.length<3) return given;
    const odd = best(given.map(w => [w,-Math.max(...given.filter(v => v!==w).map(v => like(v,w)))])); // na pełnym sznurku ktoś jest obcy
    left.push(odd);
    return given.filter(w => w!==odd);
  });
  for (const given of strings) {
    const moves = given.length ? left.map(w => [[w],Math.max(...given.map(g => like(g,w)))])
      : left.flatMap((a,i) => left.slice(i+1).map(b => [[a,b],like(a,b)]));
    const add = best(moves);
    add.forEach(w => left.splice(left.indexOf(w),1));
    done.push([...given,...add]);
  }
  return done;
}

export async function onsetsFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const LISTS = new Function(read("boards.js")+";return {BOARDS,STARTS:typeof STARTS==='object' && STARTS,ENDS:typeof ENDS==='object' && ENDS}")();
  const lines = new Function(read("index.html").match(/const LINES = \{[\s\S]*?\n\} \};/)[0]+"return LINES.pl")();
  const boards = LISTS.BOARDS.slice(SOUNDS-FIRST);

  /* ---------- plansze na papierze ---------- */
  assert(boards.length===36 && boards.every(b => SOUND[b.by]),"Po rymach nie ma plansz z pierwszą i ostatnią głoską słowa: jest ich "+boards.length+" zamiast 36");
  assert(LISTS.BOARDS.slice(0,SOUNDS-FIRST).every(b => !b.by),"Numery rymów 101–130 się przesunęły");
  const cuts = {start:LISTS.STARTS,end:LISTS.ENDS}, family = {start:{},end:{}};
  for (const [by,rows] of Object.entries(cuts)) for (const [key,row] of Object.entries(rows)) for (const cut of words(row)) {
    const word = cut.replace("|",""), [head,foot] = cut.split("|"), red = by==="start" ? head : foot;
    family[by][word] = key;
    assert(SOUND[by](word)===key,word+": gra słyszy „"+key+"”, a wymowa mówi „"+SOUND[by](word)+"”");
    assert(by==="start" ? starts(red+"o")===key || starts(red+"i")===key || red+"i"===key : ends(red)===key && red===key,word+": na czerwono jest „"+red+"”, a głoska to „"+key+"”");
  }
  const strings = b => [...(b.hung || []).map(words),...Array(b.pairs).fill([])], all = b => [...(b.hung || []).flatMap(words),...words(b.photos)];
  let seed = 11;
  const random = () => (seed = seed*48271%2147483647)/2147483647, targets = [];
  boards.forEach((b,i) => {
    const level = SOUNDS+i, sound = SOUND[b.by], list = all(b), groups = strings(b);
    for (const w of list) assert(family[b.by][w] && lines[w]===w,level+": słowo „"+w+"” nie ma głoski albo kwestii lektora");
    assert(new Set(list).size===list.length,level+": to samo zdjęcie dwa razy");
    // Każda głoska, która ma trafić na sznurek, jest dokładnie tyle razy, ile klipsów. Inna para nie może zacząć się tak samo przypadkiem.
    const times = count(list.map(sound)), sets = [...times].filter(([,n]) => n>1).map(([key]) => list.filter(w => sound(w)===key));
    const sizes = groups.map(g => g.length ? 3 : 2).sort();
    assert(same(sets.map(s => s.length).sort(),sizes),level+": te same głoski ma "+JSON.stringify(sets));
    for (const g of groups.filter(g => g.length)) {
      const own = sets.find(s => g.filter(w => s.includes(w)).length===2);
      assert(own?.length===3 && g.length===(b.loose ? 3 : 2),level+": na sznurku „"+g+"” nie wiadomo, kto jest obcy albo kogo brakuje");
    }
    assert(!list.some(w => starts(w).length===2 && starts(w)[1]==="i" && list.some(v => starts(v)===starts(w)[0])),level+": miękka i twarda głoska leżą razem");
    if (b.by==="end") for (const set of sets) {
      const last = w => [...tail(w)].filter(c => VOWELS.includes(c)).at(-1);
      assert(!rhyme(...set) && last(set[0])!==last(set[1]),level+": „"+set+"” się rymują, a mają tylko kończyć się tą samą głoską");
    }
    targets.push(sets.map(s => sound(s[0])));
    if (level<135 || b.pairs===1 && !b.hung) return;
    const tricks = {"los":() => 0,"znaczenie":kind,"rym":rhyme,"rym i znaczenie":(a,c) => 2*rhyme(a,c)+kind(a,c),"podobne słowa":(a,c) => -unlike(a,c),"równie długie":(a,c) => -Math.abs(a.length-c.length),
      "poprzednia zasada":(a,c) => b.by==="end" ? starts(a)===starts(c) : ends(a)===ends(c)};
    for (const [name,trick] of Object.entries(tricks)) {
      const known = {}, like = (a,c) => known[a+" "+c] ??= trick(a,c);
      let won = 0;
      for (let n=0;n<200;n++) won += blind(groups,list.filter(w => !groups.flat().includes(w)),like,random).every(g => g.every(w => sound(w)===sound(g[0])));
      assert(won<=24,level+": bez słuchania („"+name+"”) wygrywa "+won/2+"% prób");
      if (level>=137 && level<155 && /rym|znaczenie/.test(name)) assert(!won,level+": wygrywa ten, kto łączy „"+name+"”");
    }
  });
  const chapter = (from,to) => [...new Set(targets.slice(from-SOUNDS,to-SOUNDS+1).flat())].sort();
  assert(chapter(131,136).every(s => VOWELS.includes(s)) && same(chapter(137,146),[...LONG].sort()) && same(chapter(147,154),[...SHORT].sort()),"Rozdziały ćwiczą inne głoski, niż powinny");
  assert(boards.slice(24,30).every(b => b.hung) && boards.slice(30).every(b => b.by==="end") && boards.slice(0,30).every(b => b.by==="start"),"Rozdziały są w innej kolejności");
  assert([0,1,6,7,16,17,24,27,30,31].every(i => boards[i].aloud) && boards.filter(b => b.aloud).length<=12,"Sama głoska ma padać na początku każdego rozdziału, a potem już tylko słowo");
  assert(fs.statSync(file("sounds.js")).size<=80_000,"Plik głosek jest za duży");

  /* ---------- prawdziwa gra ---------- */
  async function open(save,[width,height] = SIZES[0],reducedMotion = "reduce") {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion});
    const page = await ctx.newPage(), stateBox = {raw:save ? JSON.stringify(save) : ""}, heard = [];
    page.setDefaultTimeout(8000);
    const {events} = await attachKidsEnv(page,{stateBox});
    // Jedna lista tego, co słychać: kwestia lektora to lista tekstów, a sama głoska to napis „♪m”.
    events.speaks.push = line => (heard.push([line.text]),Array.prototype.push.call(events.speaks,line));
    events.speakSeqs.push = list => (heard.push(list.map(item => item.text)),Array.prototype.push.call(events.speakSeqs,list));
    await page.exposeFunction("__sound",key => { heard.push("♪"+key); });
    await page.addInitScript(() => {
      // Trasę zna tylko gra: podaje ją wspólnej KidsCourse, gdy otwiera rymy.
      let course;
      Object.defineProperty(window,"KidsCourse",{get:() => course,set(value) {
        const {track} = course = value;
        course.track = (state,ids,...rest) => track(state,window.__route = ids,...rest);
      }});
      const {start} = AudioBufferSourceNode.prototype, {decodeAudioData} = BaseAudioContext.prototype;
      AudioBufferSourceNode.prototype.start = function (when,offset,length) {
        if (length) window.__sound(Object.keys(SOUND_AT).find(key => SOUND_AT[key][0]===offset));
        return start.call(this,when,offset,length);
      };
      BaseAudioContext.prototype.decodeAudioData = function (...args) {
        return decodeAudioData.apply(this,args).then(buffer => (window.__clips = buffer));
      };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/znajdz-pary/index.html",{waitUntil:"load"});
    const cdp = await ctx.newCDPSession(page), finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const run = ms => page.clock.runFor(ms);
    // Zdjęcia lecą w prawdziwym czasie, więc palec czeka, aż dolecą. Dźwięk też rozkodowuje się naprawdę.
    const settled = () => page.evaluate(() => Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished.catch(() => {}))));
    const loaded = async () => { for (let i=0;i<200 && !await page.evaluate(() => !!window.__clips);i++) await page.waitForTimeout(25); };
    const photo = word => `.photo[data-word="${word}"]:not(.gone)`;
    async function point(selector) {
      await settled();
      const at = await page.evaluate(sel => {
        const el = document.querySelector(sel), r = el?.getBoundingClientRect(), p = r && [r.x+r.width/2,r.y+r.height/2];
        return p && el.contains(document.elementFromPoint(...p)) ? p : null;
      },selector);
      assert(at,"Nie da się dotknąć "+selector);
      return at;
    }
    async function press(target) {
      await page.touchscreen.tap(...(Array.isArray(target) ? target : await point(target)));
      await run(60);
    }
    async function tap(...list) { for (const w of list) await press(photo(w)); }
    async function drag(from,to) {
      const a = await point(from), b = Array.isArray(to) ? to : await point(to);
      await finger("touchStart",a);
      for (let i=1;i<=6;i++) await finger("touchMove",[a[0]+(b[0]-a[0])*i/6,a[1]+(b[1]-a[1])*i/6]);
      await finger("touchEnd");
      await run(60);
    }
    const look = () => settled().then(() => page.evaluate(() => [...document.querySelectorAll(".photo:not(.gone)")].map(p => {
      const r = p.getBoundingClientRect(), name = p.querySelector("b");
      return {word:p.dataset.word,hung:p.classList.contains("hung"),told:getComputedStyle(name).opacity==="1",held:p.classList.contains("held"),
        trace:!!p.querySelector(".trace"),red:name.querySelector("i").textContent,name:name.textContent,box:[r.x,r.y,r.width,r.height].map(Math.round)};
    })));
    // Goły kawałek stołu, jak najdalej od zdjęć.
    const bare = () => settled().then(() => page.evaluate(() => {
      const desk = document.querySelector("#desk"), r = desk.getBoundingClientRect(), mid = [...document.querySelectorAll(".photo,#fan")].map(p => { const b = p.getBoundingClientRect(); return [b.x+b.width/2,b.y+b.height/2]; });
      const free = Array.from({length:400},(_,i) => [r.x+r.width*(i%20+.5)/20,r.y+r.height*((i/20|0)+.5)/20]).filter(p => document.elementFromPoint(...p)===desk);
      const far = p => Math.min(...mid.map(m => Math.hypot(m[0]-p[0],m[1]-p[1])));
      return free.sort((a,b) => far(b)-far(a))[0];
    }));
    const hung = async () => (await look()).filter(p => p.hung).map(p => p.word).sort();
    const has = selector => page.locator(selector).count().then(n => n>0);
    const shown = selector => page.locator(selector).isVisible();
    const saved = () => JSON.parse(stateBox.raw || "{}");
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const level = () => actions("level_start").at(-1).level;
    // Dziecko, które słyszy: zdejmuje obcych, a wolne zdjęcia łączy z tym, co brzmi tak samo.
    async function solve() {
      const b = LISTS.BOARDS[level()-FIRST], sound = SOUND[b.by] || tail;
      const list = b.by ? all(b) : (await look()).map(p => p.word), given = (b.hung || []).map(words);
      if (b.loose) {
        const place = Object.fromEntries(given.flatMap((g,i) => g.map(w => [w,i])));
        for (const [i,g] of given.entries()) {
          const main = [...count(g.map(sound))].find(([,n]) => n===2)[0];
          const odd = list.find(w => place[w]===i && sound(w)!==main), right = list.find(w => place[w]!==i && sound(w)===main);
          if (!odd) continue;
          await tap(odd,right);
          [place[odd],place[right]] = [place[right],i];
        }
        return;
      }
      for (const w of words(b.photos)) {
        const mate = list.find(v => v!==w && sound(v)===sound(w)), now = await look(), hangs = v => now.find(p => p.word===v).hung;
        if (mate && !hangs(w)) await tap(w,mate);
      }
    }
    async function win() {
      await solve();
      await press("#fan");
      await run(45_000);
    }
    const errors = () => [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
    const start = async () => { await loaded(); await startGame(page); await run(60); };
    return {page,ctx,events,heard,stateBox,run,point,press,tap,drag,bare,look,hung,has,shown,solve,win,saved,actions,level,errors,start,photo};
  }
  const range = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
  // Wszystko przed wskazaną planszą jest zaliczone, więc gra otwiera się właśnie na niej.
  const at = curLevel => ({rhymes:{curLevel,solved:range(FIRST,curLevel-1),hints:{}}});
  const gap = 900; // tyle najwyżej czeka sama głoska po szacowanym końcu słowa

  const parts = {
    // Pierwsza plansza tłumaczy się sama: słowo, zaraz po nim głoska, a po sprawdzeniu czerwona pierwsza litera.
    "samogłoska":async open => {
      const g = await open(at(131));
      await g.start();
      assert(same(g.heard[0],[lines.start]),"Na wejściu ma paść cel, a pada "+JSON.stringify(g.heard));
      const first = g.actions("level_start").at(-1);
      assert(first.level===131 && first.step===1 && first.track==="Głoski" && first.practice===true && first.scored===false,"Zły początek rozgrzewki: "+JSON.stringify(first));
      await g.run(12_000);
      assert(same(g.heard.slice(1),words(boards[0].photos).flatMap(w => [[w],"♪"+starts(w)])),"Zdjęcia mają się przedstawić słowem i głoską, a słychać "+JSON.stringify(g.heard));
      assert(await g.has('body[data-by="start"]') && (await g.look()).every(p => !p.told),"Nic nie pokazuje, że chodzi o początek słowa, albo napisy widać przed sprawdzeniem");
      const from = g.heard.length;
      await g.tap("arbuz");
      await g.run(820+75*5-100);
      assert(same(g.heard.slice(from),[["arbuz"]]),"Głoska weszła w słowo: "+JSON.stringify(g.heard.slice(from)));
      await g.run(gap);
      assert(same(g.heard.slice(from),[["arbuz"],"♪a"]),"Po słowie nie pada sama głoska: "+JSON.stringify(g.heard.slice(from)));
      await g.tap("auto");
      assert(same(await g.hung(),["arbuz","auto"]) && !g.events.levels.length,"Dwa dotknięte zdjęcia nie stały się parą albo gra ocenia przed sprawdzeniem");
      await g.press("#fan");
      const stops = g.events.stopSpeaks, check = g.heard.length;
      await g.run(9000);
      const won = g.events.levels.at(-1), told = (await g.look()).filter(p => p.told);
      assert(won?.level===131 && won.success && !won.mistakes && g.events.stopSpeaks===stops,"Rozgrzewka zapisała "+JSON.stringify(won)+" albo coś ucięło czytanie");
      assert(told.length===2 && told.every(p => p.red==="a" && p.name===p.word),"Po sprawdzeniu brakuje napisu z czerwoną pierwszą literą: "+JSON.stringify(told));
      assert(same(g.heard.slice(check),[["arbuz","auto"],"♪a",[lines.starts]]),"Wiatrak ma przeczytać parę, potem ma paść jej głoska i to, co łączy słowa: "+JSON.stringify(g.heard.slice(check)));
    },

    // Pamięciówka → rymy → od dziesiątego rymu bloki głosek i rymów na zmianę. W bloku zostaje jedna zabawa.
    "droga":async open => {
      let g = await open(at(110));
      await g.start();
      assert(same(g.heard.at(-1),[lines.goal]),"Rymy mówią na wejściu co innego: "+g.heard.at(-1));
      await g.win();
      assert(g.level()===131 && same(g.heard.find((_,i) => i>1 && same(g.heard[i],[lines.start])),[lines.start]),"Po dziesiątym rymie nie przyszły początki słów, tylko "+g.level());
      await g.run(8000);
      await g.win();
      assert(g.level()===132,"Po jednej planszy z początkami gra skacze gdzie indziej: "+g.level());
      const route = await g.page.evaluate(() => window.__route), board = n => LISTS.BOARDS[n-FIRST], blocks = [];
      for (const n of route) {
        const about = b => [b.by,!!b.gust,!!b.hung,!!b.loose].join();
        if (blocks.length && about(board(blocks.at(-1)[0]))===about(board(n))) blocks.at(-1).push(n);
        else blocks.push([n]);
      }
      assert(same([...route].sort(),range(FIRST,FIRST+LISTS.BOARDS.length-1)) && blocks.every(b => b.length>2),"Trasa gubi planszę albo zmienia zabawę częściej niż co trzy: "+JSON.stringify(blocks));
      gentleCurve(assert,"rymy i głoski",blocks.map(b => b.map(board)),{uses:b => [b.by ? (b.by==="start" ? "pierwsza głoska" : "ostatnia głoska") : "rym",
        b.gust && "podmuch",b.hung && (b.loose ? "obcy na sznurku" : "trzecie do pary")]});
      g = await open({rhymes:{curLevel:136,solved:[...range(101,110),...range(131,135)],hints:{}}});
      await g.start();
      await g.win();
      assert(g.level()===111 && same(g.heard.at(-1),[lines.goal]) && same(g.saved().rhymes.solved,[...range(101,110),...range(131,136)]),"Po bloku początków nie wróciły rymy z własnym celem: "+g.level()+" "+g.heard.at(-1));
      // Kto ma mniej niż dziesięć rymów i sam wybrał początki, zostaje przy nich.
      g = await open(at(104));
      await g.start();
      for (const button of ["#lvlLabel",'#tabs [data-list="sound"]','[data-level="131"]']) await g.press(button);
      await g.run(12_000);
      await g.win();
      assert(g.level()===132,"Wybrane z paska początki same uciekły na planszę "+g.level());
    },

    // Zapis sprzed głosek: zaliczenia i zużyte podpowiedzi zostają, drabinka kart też.
    "stary zapis":async open => {
      const cards = {skill:4,curLevel:4,maxUnlocked:3,seenIntro:true}, old = {curLevel:112,solved:[...range(101,107),109],hints:{103:2,108:1},hintsAtWin:{103:2},courseSig:"30:dawna"};
      let g = await open({...cards,rhymes:old});
      await g.start();
      const now = g.saved(), {skill,curLevel,maxUnlocked,seenIntro} = now;
      assert(g.level()===108 && same({skill,curLevel,maxUnlocked,seenIntro},cards) && same(now.rhymes.solved,old.solved) && same(now.rhymes.hints,old.hints) && same(now.rhymes.hintsAtWin,old.hintsAtWin),
        "Zapis sprzed zmiany otworzył się na "+g.level()+" i zapamiętał "+JSON.stringify(now));
      g = await open({...cards,rhymes:{...old,solved:range(101,130),curLevel:130}});
      await g.start();
      assert(g.level()===131,"Komplet rymów nie prowadzi do początków, tylko na "+g.level());
      await g.press("#memoryBtn");
      assert(!await g.shown("#rhymes") && [6,8].includes(await g.page.locator(".card").count()),"Karty nie wróciły na swój stopień");
    },

    // Rym i wspólne znaczenie kuszą, ale spadają. Dalej w rozdziale głoska pada dopiero po dobrym sprawdzeniu.
    "zmyłki":async open => {
      const n = boards.findIndex((b,i) => i>17 && !b.aloud && b.pairs===2 && words(b.photos).some(v => words(b.photos).some(w => rhyme(v,w))));
      const list = words(boards[n].photos), trap = list.flatMap((v,i) => list.slice(i+1).filter(w => rhyme(v,w)).map(w => [v,w]))[0], rest = list.filter(w => !trap.includes(w)).slice(0,2);
      const g = await open(at(SOUNDS+n));
      await g.start();
      await g.tap(trap[0]);
      await g.run(4000);
      assert(same(g.heard.at(-1),[trap[0]]),"Na dalszej planszy głoska zdradza się sama: "+JSON.stringify(g.heard));
      await g.tap(trap[1],...rest);
      await g.press("#fan");
      await g.run(14_000);
      const now = await g.look(), lost = g.events.levels.at(-1), wrong = starts(rest[0])===starts(rest[1]) ? trap : [...trap,...rest];
      assert(lost?.success===false && lost.mistakes===wrong.length && same(now.filter(p => p.trace).map(p => p.word).sort(),[...wrong].sort()),"Rymująca się para nie spadła ze śladem próby: "+JSON.stringify(lost));
      assert(now.every(p => !wrong.includes(p.word) || !p.told),"Napis zdradza głoskę zdjęcia, które spadło");
      const from = g.heard.length;
      await g.win();
      const done = g.events.levels.at(-1), sounds = g.heard.slice(from).filter(x => typeof x==="string");
      assert(done.success && done.mistakes===wrong.length && sounds.length===2-(wrong.length===2) && new Set(sounds).size===sounds.length,"Po dobrym sprawdzeniu każda para ma powiedzieć swoją głoskę raz: "+sounds);
    },

    // „Dołóż trzecie”: podana para ma już napisy i nie daje się ruszyć.
    "trzecie do pary":async open => {
      const n = boards.findIndex(b => b.hung && !b.loose), given = words(boards[n].hung[0]), g = await open(at(SOUNDS+n));
      await g.start();
      assert(same(g.heard,[[lines.start]]) && same((await g.look()).filter(p => p.told).map(p => p.word).sort(),[...given].sort()),"Podana para nie wisi z napisami");
      const loose = (await g.look()).find(p => !p.hung).word;
      await g.drag(g.photo(given[0]),g.photo(loose));
      assert(same(await g.hung(),[...given].sort()),"Podane zdjęcie dało się ruszyć");
      await g.win();
      assert(g.events.levels.at(-1).success && !g.events.levels.at(-1).mistakes,"Trzecie zdjęcie nie zostało przyjęte");
    },

    // Obcy na sznurku: nic go nie zdradza, da się go zdjąć albo zamienić, a sam wiatrak niczego nie załatwia.
    "obcy na sznurku":async open => {
      const n = boards.findIndex(b => b.loose), b = boards[n], groups = b.hung.map(words), main = g => [...count(g.map(starts))].find(([,k]) => k===2)[0];
      const [odd,odd2] = groups.map(g => g.find(w => starts(w)!==main(g))), [mate,mate2] = groups.map(g => words(b.photos).find(w => starts(w)===main(g)));
      const extra = words(b.photos).find(w => w!==mate && w!==mate2), friend = groups[0].find(w => w!==odd);
      const g = await open(at(SOUNDS+n),SIZES[0],"no-preference"), all = groups.flat().sort();
      await g.start();
      assert(same(g.heard,[[lines.odd]]) && same(await g.hung(),all) && (await g.look()).every(p => !p.told) && !await g.has("#fan.ready"),"Obcy zdradza się przed próbą albo wiatrak zaprasza, choć nic się nie zmieniło");
      await g.press("#fan");
      await g.run(9000);
      assert(!g.events.levels.length && same(await g.hung(),all),"Sam wiatrak, bez żadnej zmiany, ocenia planszę");
      // Zdjęcie schodzi na stół przeciągnięte albo dotknięte razem ze stołem i wraca na wolny klips.
      await g.drag(g.photo(odd),await g.bare());
      assert(!(await g.hung()).includes(odd) && await g.page.locator(".clip.empty").count()===1,"Obcego nie da się zdjąć na stół");
      await g.tap(mate,friend);
      assert((await g.hung()).includes(mate),"Zdjęcie dotknięte razem z wiszącym nie zajęło wolnego klipsa");
      await g.tap(odd2);
      await g.press(await g.bare());
      assert(!(await g.hung()).includes(odd2),"Dotknięcie zdjęcia i stołu nie zdejmuje go ze sznurka");
      await g.drag(g.photo(extra),".clip.empty");
      await g.press("#fan");
      await g.run(16_000);
      const lost = g.events.levels.at(-1), now = await g.look();
      assert(lost?.success===false && lost.mistakes===1 && now.filter(p => p.told).length===3 && now.find(p => p.word===extra).hung,"Zły sznurek ma zostać, a dobry się zapalić: "+JSON.stringify(lost));
      await g.press("#fan");
      await g.run(3000);
      assert(g.events.levels.length===1,"Drugie sprawdzenie bez zmiany liczy się jako nowa pomyłka");
      await g.tap(extra,mate2);
      assert((await g.hung()).includes(mate2) && !(await g.hung()).includes(extra),"Dwa dotknięte zdjęcia nie zamieniły się miejscami");
      await g.press("#fan");
      await g.run(16_000);
      assert(g.events.levels.at(-1).success && g.events.levels.at(-1).mistakes===1,"Dobra zamiana nie została przyjęta");
      // Wszystkie zdjęcia naraz nie zmieszczą się na stole: żadne nie może zniknąć ani wejść na drugie.
      const h = await open(at(SOUNDS+n));
      await h.start();
      for (const w of groups.flat()) await h.drag(h.photo(w),await h.bare());
      const boxes = (await h.look()).map(p => p.box), apart = ([x,y,w,k],[X,Y,W,K]) => x+w<=X+1 || X+W<=x+1 || y+k<=Y+1 || Y+K<=y+1;
      assert(boxes.length===all.length+words(b.photos).length && boxes.every((p,i) => boxes.slice(i+1).every(q => apart(p,q))),"Zdjęcia zdjęte ze sznurka zachodzą na siebie");
      await h.press("#resetBtn");
      assert(same(await h.hung(),all),"Od nowa nie odwiesza zdjęć");
    },

    // Osobny rozdział na końcu: teraz liczy się ostatnia głoska.
    "ostatnia głoska":async open => {
      const g = await open(at(161));
      await g.start();
      assert(same(g.heard[0],[lines.end]) && await g.has('body[data-by="end"]'),"Nie widać i nie słychać, że teraz chodzi o koniec słowa: "+JSON.stringify(g.heard));
      await g.run(12_000);
      assert(same(g.heard.slice(1),words(boards[30].photos).flatMap(w => [[w],"♪"+ends(w)])),"Po słowie ma padać ostatnia głoska: "+JSON.stringify(g.heard));
      await g.solve();
      await g.press("#fan");
      await g.run(4600); // krótko po sprawdzeniu, zanim przyjdzie następna plansza
      const told = (await g.look()).filter(p => p.told);
      assert(told.length===2 && told.every(p => p.red===ends(p.word) && p.name===p.word && p.name.endsWith(p.red)),"Na końcu słowa brakuje czerwonej litery: "+JSON.stringify(told));
    },

    // Podpowiedź mówi cztery słowa i ich głoski, niczego nie wiesza, a limit przeżywa reset i ponowne wejście.
    "podpowiedź":async open => {
      const n = boards.findIndex((b,i) => i>6 && !b.aloud && b.pairs===2), list = words(boards[n].photos), id = SOUNDS+n;
      const odd = list.filter(w => list.filter(v => starts(v)===starts(w)).length===1).slice(0,2);
      let g = await open(at(id));
      await g.start();
      await g.press("#hintBtn");
      assert(g.actions("hint_early").length===1 && !g.saved().rhymes.hints[id],"Podpowiedź nie czeka na własną próbę");
      await g.tap(...odd);
      for (let k=1;k<=2;k++) {
        const wall = await g.hung(), from = g.heard.length;
        await g.press("#hintBtn");
        await g.run(14_000);
        const said = g.heard.slice(from), names = said.filter(Array.isArray).flat(), notes = said.filter(x => typeof x==="string");
        assert(names.length===4 && same(notes,names.map(w => "♪"+starts(w))) && names.slice(1).filter(w => starts(w)===starts(names[0])).length===1,"Podpowiedź ma porównać jedno słowo z trzema, z głoską po każdym: "+JSON.stringify(said));
        assert(same(await g.hung(),wall) && g.saved().rhymes.hints[id]===k,"Podpowiedź ruszyła zdjęcia albo nie została policzona");
        if (k===1) await g.press("#resetBtn");
      }
      g = await open(g.saved());
      await g.start();
      await g.tap(...odd);
      await g.press("#hintBtn");
      assert(g.actions("hint_blocked").length===1 && g.saved().rhymes.hints[id]===2,"Limit podpowiedzi odnowił się po ponownym wejściu");
      await g.press("#resetBtn");
      await g.win();
      assert(g.events.levels.at(-1).success && g.events.levels.at(-1).hints===2,"Wygrana nie pamięta podpowiedzi: "+JSON.stringify(g.events.levels.at(-1)));
      // Na sznurku z obcym żarówka czyta cały sznurek.
      const m = boards.findIndex(b => b.loose), h = await open(at(SOUNDS+m)), string = words(boards[m].hung[0]);
      await h.start();
      await h.tap(string[0],string[1]);
      await h.run(20_000);
      const from = h.heard.length;
      await h.press("#hintBtn");
      await h.run(14_000);
      assert(same(h.heard.slice(from).filter(Array.isArray).flat().sort(),[...string].sort()),"Przy obcym podpowiedź nie czyta jego sznurka: "+JSON.stringify(h.heard.slice(from)));
    },

    // Jeden przycisk z uchem prowadzi do dwóch list, a pomoc objaśnia każdy przycisk.
    "lista i pomoc":async open => {
      const known = new Set(Object.values(lines)), strange = [];
      for (const [level,title] of [[133,"start"],[162,"end"]]) {
        const g = await open(at(level));
        await g.start();
        await g.press("#lvlLabel");
        assert(await g.page.locator("#levels .numbers button").count()===36 && await g.page.locator("#levels .solved").count()===level-SOUNDS,"Lista głosek nie ma wszystkich plansz albo zaliczeń");
        await g.press('#tabs [data-list="rhyme"]');
        assert(await g.page.locator("#levels .numbers button").count()===30 && await g.shown("#picker") && g.level()===level,"Zakładka nie pokazuje rymów albo od razu zmienia planszę");
        await g.press('[data-level="105"]');
        assert(g.level()===105 && !await g.shown("#picker") && same(g.heard.at(-1),[lines.goal]) && await g.has('body[data-by="rhyme"]'),"Z listy głosek nie da się przejść do rymów");
        await g.press("#lvlLabel");
        await g.press('#tabs [data-list="sound"]');
        await g.press(`[data-level="${level}"]`);
        assert(g.level()===level && same(g.heard.at(-1),[lines[title]]),"Po powrocie z rymów lektor nie przypomina, o co teraz chodzi");
        await g.press("#helpBtn");
        assert(!/rym/i.test(await g.page.locator(".v-title").textContent()) && !/rym/i.test(g.heard.at(-1).join(" ")),"Pomoc przy głoskach mówi o rymach: "+g.heard.at(-1));
        const tiles = await g.page.locator(".v-item").count(), help = new Set();
        for (let k=1;k<=tiles;k++) { await g.press(`.v-item:nth-child(${k})`); help.add(g.heard.at(-1)[0]); }
        assert(help.size===tiles && tiles===9 && ![...help].some(text => /rym/i.test(text)),"Pomoc ma "+tiles+" obrazków i "+help.size+" różnych objaśnień: "+[...help].join(" | "));
        await g.press("#vPlayBtn");
        const shared = await g.page.evaluate(() => [KidsStart.pl.help,KidsStart.pl.repeat,...Object.values(KidsStudioPools).flat()]);
        strange.push(...g.heard.filter(Array.isArray).flat().filter(text => !known.has(text) && !shared.includes(text)));
      }
      assert(!strange.length,"Lektor mówi coś spoza listy nagrań: "+strange);
      // Pomoc otwarta w trakcie czytania ma głos dla siebie: nie wchodzi jej w słowo ani kolejne zdjęcie, ani głoska.
      const h = await open(at(131));
      await h.start();
      for (const [when,begin] of [["w trakcie przedstawiania",() => h.run(1500)],["po dotknięciu zdjęcia",() => h.tap("kot")],["w trakcie sprawdzania",async () => { await h.tap("arbuz","auto"); await h.press("#fan"); await h.run(1500); }]]) {
        await begin();
        await h.press("#helpBtn");
        const from = h.heard.length;
        await h.run(12_000);
        assert(h.heard.length===from && same(h.heard.at(-1),[lines.starts]),"Pomoc otwartą "+when+" przerywa "+JSON.stringify(h.heard.slice(from)));
        await h.press("#vPlayBtn");
      }
    },

    // Głoski trwałe da się usłyszeć: mają długość, głośność i łagodny koniec.
    "nagrania głosek":async open => {
      const g = await open(at(131));
      await g.start();
      const clips = await g.page.evaluate(() => {
        const rate = __clips.sampleRate, data = __clips.getChannelData(0), power = part => Math.sqrt(part.reduce((s,x) => s+x*x,0)/part.length);
        return Object.entries(SOUND_AT).map(([key,[from,length]]) => {
          const part = data.slice(from*rate,(from+length)*rate), edge = rate*.008|0;
          return [key,length,power(part),power(part.slice(0,edge)),power(part.slice(-edge)),part.length/rate];
        });
      });
      const needed = new Set(boards.flatMap(b => all(b).map(SOUND[b.by]))), have = new Set(clips.map(c => c[0]));
      assert([...needed].every(key => have.has(key)),"Brakuje nagrania głoski: "+[...needed].filter(key => !have.has(key)));
      for (const [key,length,loud,head,foot,real] of clips) {
        assert(Math.abs(real-length)<.01 && loud>.05,"Głoska „"+key+"” jest ucięta albo cicha: "+[length,real,loud]);
        assert(length>=(LONG.includes(key) || VOWELS.includes(key) ? .35 : .08),"Głoska „"+key+"” trwa tylko "+length+" s");
        assert(foot<loud*.2 && (SHORT.includes(key) || head<loud*.8),"Głoska „"+key+"” zaczyna się albo kończy trzaskiem: "+[loud,head,foot]);
      }
    },

    // Trzy ekrany: nic nie wychodzi poza planszę, nie nakłada się i nie wchodzi pod natywne ⬅. Lista mieści się bez małych przycisków.
    ...Object.fromEntries(SIZES.map((size,n) => ["ekran "+size.join("×"),async open => {
      for (const level of [136,154,157,160,166]) {
        const g = await open(at(level),size);
        await g.start();
        const room = await g.page.locator("#rhymes").boundingBox(), fan = await g.page.locator("#fan").boundingBox();
        const boxes = [...(await g.look()).map(p => p.box),[fan.x,fan.y,fan.width,fan.height]];
        for (const [i,[x,y,w,h]] of boxes.entries()) {
          assert(w>=44 && x>=room.x-1 && y>=room.y-1 && x+w<=room.x+room.width+1 && y+h<=room.y+room.height+1,size+" plansza "+level+": zdjęcie wychodzi za planszę "+[x,y,w,h]);
          for (const [X,Y,W,H] of boxes.slice(i+1)) assert(x+w<=X+1 || X+W<=x+1 || y+h<=Y+1 || Y+H<=y+1,size+" plansza "+level+": zdjęcia zachodzą na siebie");
        }
        const buttons = selector => g.page.evaluate(sel => [...document.querySelectorAll(sel)].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return [b.id || b.textContent,r.x,r.y,r.width,r.height]; }),selector);
        const fits = list => list.every(([,x,y,w,h]) => w>=44 && h>=44 && (x>=68 || y>=56) && x>=0 && x+w<=size[0] && y+h<=size[1]);
        const bar = await buttons(".rail button");
        assert(bar.length===5 && fits(bar) && (n===2 || new Set(bar.map(b => Math.round(b[2]))).size===1),size+": pasek się zawinął, jest za mały albo pod strzałką: "+JSON.stringify(bar));
        if (level!==136) continue;
        await g.press("#lvlLabel");
        const list = await buttons("#picker button");
        assert(list.length===36+3 && fits(list),size+": lista głosek nie mieści się na ekranie: "+JSON.stringify(list.filter(b => !fits([b]))));
        for (const [i,[a,x,y,w,h]] of list.entries()) for (const [b,X,Y,W,H] of list.slice(i+1)) assert(x+w<=X+1 || X+W<=x+1 || y+h<=Y+1 || Y+H<=y+1,size+": na liście zachodzą na siebie „"+a+"” i „"+b+"”");
      }
    }]))
  };
  // Cztery strony naraz, żeby nie zagłuszyć scenariuszy z innych procesów.
  const queue = Object.entries(parts), wrong = [];
  await Promise.all(Array.from({length:4},async () => {
    for (let next; (next = queue.shift());) {
      const [name,play] = next, games = [];
      await play(async (...args) => (games.push(await open(...args)),games.at(-1))).catch(error => wrong.push(name+": "+String(error.message).split("\n")[0]));
      for (const {ctx,errors} of games) {
        if (errors().length) wrong.push(name+": błąd strony "+errors().join("; "));
        await ctx.close();
      }
    }
  }));
  assert(!wrong.length,wrong.join("\n    "));
  return boards.length+" plansz na papierze, "+Object.keys(parts).length+" scen palcem";
}
