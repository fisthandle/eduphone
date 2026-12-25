// „Wieża Muzykantów”: test gra ze słuchu. Zdania bierze od lektora, sam je rozumie, sam liczy ustawienie i układa je prawdziwym dotykiem.
import fs from "node:fs";
import vm from "node:vm";

const GAME = new URL("../kids-library/games/wieza-muzykantow/", import.meta.url);
const read = name => fs.readFileSync(new URL(name,GAME),"utf8");

/* ---------- własne rozumienie zdań, bez zaglądania do reguł gry ---------- */
const FORMS = {
  d:/^(osioł|osłem|donkey)$/, h:/^(pies|psem|dog)$/, c:/^(kot|kotem|cat)$/,
  r:/^(kogut|kogutem|rooster)$/, g:/^(gęś|gęsią|goose)$/
};
const animal = word => Object.keys(FORMS).find(a => FORMS[a].test(word.toLowerCase()));
// Zdanie → warunek na ustawienie. Ustawienie to napis z liter: od dołu wieży albo od czoła orszaku.
function meaning(sentence) {
  const text = sentence.toLowerCase().replace(/[.,]/g,""), [a,b,c] = text.split(/\s+/).map(animal).filter(Boolean);
  const has = (...them) => line => them.every(x => line.includes(x)), where = (line,x) => line.indexOf(x);
  const say = (pattern,test,...who) => pattern.test(text) && (line => has(...who)(line) && test(line,where(line,a),where(line,b),where(line,c)));
  const found = [
    /śpi$|asleep/.test(text) && (line => !line.includes(a)),
    say(/nie stoi na samym dole|not at the bottom/,(l,i) => i!==0,a),
    say(/nie stoi na samej górze|not at the top/,(l,i) => i!==l.length-1,a),
    say(/się nie dotykają|are not touching/,(l,i,j) => i-j!==1 && j-i!==1,a,b),
    say(/stoi wyżej niż .* ale niżej niż|is above .* but below/,(l,i,j,k) => i>j && i<k,a,b,c),
    say(/gdzieś wyżej niż|somewhere above/,(l,i,j) => i>j,a,b),
    say(/gdzieś niżej niż|somewhere below/,(l,i,j) => i<j,a,b),
    say(/(?<!nie) stoi na samym dole|very bottom/,(l,i) => i===0,a),
    say(/(?<!nie) stoi na samej górze|very top/,(l,i) => i===l.length-1,a),
    say(/tuż nad|right above/,(l,i,j) => i-j===1,a,b),
    say(/tuż pod|right under/,(l,i,j) => j-i===1,a,b),
    say(/tuż przed|right in front of/,(l,i,j) => j-i===1,a,b),
    say(/tuż za|right behind/,(l,i,j) => i-j===1,a,b),
    say(/idzie pierwsz[ya]$|goes first/,(l,i) => i===0,a),
    say(/idzie ostatni[a]?$|goes last/,(l,i) => i===l.length-1,a),
    say(/ między .* a | between .* and/,(l,i,j,k) => i>Math.min(j,k) && i<Math.max(j,k),a,b,c)
  ].filter(Boolean);
  if (found.length!==1) throw new Error("Zdanie ma "+found.length+" znaczeń: "+sentence);
  return found[0];
}
// Cicha kartka: KOT NAD PSEM. „Nad” wolno rozumieć ciasno albo luźno, oba odczytania muszą prowadzić do tej samej wieży.
function cardMeaning(words,loose) {
  const [a,b] = words.split(" ").map(animal).filter(Boolean), at = (line,x) => line.indexOf(x);
  if (/ŚPI|SLEEPS/.test(words)) return line => !line.includes(a);
  if (/NA DOLE|AT THE BOTTOM/.test(words)) return line => at(line,a)===0;
  if (/NA GÓRZE|ON TOP/.test(words)) return line => line.includes(a) && at(line,a)===line.length-1;
  const up = line => at(line,a)-at(line,b);
  const near = / NAD | ON /.test(words) ? line => up(line)===1 || loose && up(line)>0 : / POD | UNDER /.test(words) ? line => up(line)===-1 || loose && up(line)<0 : null;
  if (!near || !b) throw new Error("Niezrozumiała kartka: "+words);
  return line => line.includes(a) && line.includes(b) && near(line);
}
function orders(who,size = who.length) {
  if (!size) return [""];
  return [...who].flatMap(a => orders(who.replace(a,""),size-1).map(rest => a+rest));
}
const fits = (who,tests,size = who.length) => orders(who,size).filter(line => tests.every(test => test(line)));

const BOARDS = vm.runInNewContext(read("boards.js")+";CHAPTERS").flatMap((rows,chapter) => rows.map(row => {
  const [id,who,...clues] = row.split(" ");
  return {id:+id, chapter:chapter+1, who, clues, size:who.length-clues.filter(key => key.endsWith("_sleeps")).length};
}));
const boardOf = id => BOARDS.find(b => b.id===id), place = id => BOARDS.indexOf(boardOf(id));
// Ocena wieży prosto z gry, do porównania z własnym rozumieniem zdań.
const holds = vm.runInNewContext(read("rules.js")+";holds");
const LINES = (() => {
  const [,table] = read("index.html").match(/const LINES = (\{[\s\S]*?\n\});/);
  return vm.runInNewContext("("+table+")",{KidsStart:{pl:{help:""},en:{help:""}}});
})();

// Granie bez słuchania. Każdy przepis zna tylko zwierzęta na trawie i kolejność, w jakiej padają imiona.
const HEAVY = "dhgcr";
const named = board => [...new Set(board.clues.map(key => key[0]))].join("");
const pile = (board,first) => [...new Set(first+board.who)].slice(0,board.size).join("");
const BLIND = {
  "ciężkie na dole":b => pile(b,[...HEAVY].filter(a => b.who.includes(a)).join("")),
  "lekkie na dole":b => pile(b,[...HEAVY].reverse().filter(a => b.who.includes(a)).join("")),
  "kolejność z trawy":b => pile(b,b.who),
  "trawa od końca":b => pile(b,[...b.who].reverse().join("")),
  "pierwszy nazwany na dole":b => pile(b,named(b)),
  "pierwszy nazwany na górze":b => [...pile(b,named(b))].reverse().join("")
};

function boardsAreSound(assert) {
  assert(BOARDS.length===114 && BOARDS.map(b => b.id).sort((a,b) => a-b).every((id,i) => id===i+1),"Trasa zgubiła planszę");
  assert(new Set(BOARDS.map(b => b.who+b.clues)).size===BOARDS.length,"Dwie plansze są takie same");
  const hits = {}, luck = {}, heard = new Set();
  for (const board of BOARDS) {
    const {id,who,clues,size,chapter} = board, name = "Plansza "+id+": ", all = orders(who,size).length;
    const [polish,english] = ["pl","en"].map(lang => clues.map(key => meaning(LINES[lang][key])));
    board.good = fits(who,polish,size);
    assert(board.good.length===1 || board.good.length===2 && chapter===1,name+"ma "+board.good.length+" rozwiązań");
    assert(board.good.join()===fits(who,english,size).join(),name+"po angielsku znaczy co innego");
    // Koncert ocenia każde zdanie tak, jak ono brzmi, także na złych wieżach.
    for (const line of orders(who,size)) clues.forEach((key,i) => assert(holds(key,line)===polish[i](line),name+"„"+LINES.pl[key]+"” na wieży „"+line+"” gra ocenia odwrotnie"));
    // Bez jednej wskazówki plansza się rozjeżdża. Najwyżej jedna może tylko utrwalać.
    const spare = clues.filter((_,i) => fits(who,polish.toSpliced(i,1),size).length===board.good.length).length;
    assert(clues.length===1 || spare<=1 || clues.length-spare>=1 && clues.length<=2,name+"ma "+spare+" zbędne wskazówki");
    board.scored = board.good.length/all<=.1;
    // Nowe słowo: zdanie bez imion jeszcze nie padło.
    const kinds = clues.map(key => LINES.pl[key].replace(/[,.]/g,"").split(" ").filter(word => !animal(word)).join(" ").replace(/pierwsz.|ostatni.?/,x => x.slice(0,6)));
    board.fresh = clues.find((_,i) => !heard.has(kinds[i]));
    assert(kinds.filter(kind => !heard.has(kind)).length<2,name+"dochodzą dwa nowe słowa naraz");
    kinds.forEach(kind => heard.add(kind));
    for (const [bot,play] of Object.entries(BLIND)) {
      const key = bot+", "+(size<4 && who.length<4 ? "trójki" : "większe");
      hits[key] = (hits[key] || 0)+(chapter>1 && board.good.includes(play(board)));
      luck[key] = (luck[key] || 0)+(chapter>1 ? board.good.length/all : 0);
    }
  }
  // Od drugiego rozdziału żaden przepis nie trafia za pierwszym razem częściej niż ślepy los.
  for (const key of Object.keys(hits)) assert(hits[key]<=luck[key],"Granie „"+key+"” trafia "+hits[key]+" razy, a los "+luck[key].toFixed(1));
}

export async function musiciansFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  boardsAreSound(assert);
  const phone = (width,height) => browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:"reduce"});

  // Czas koncertu prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(ctx,stateBox = {raw:""}) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    await page.goto("https://kids.local/wieza-muzykantow/index.html",{waitUntil:"load"});
    // Malowanie filcu trwa, więc karta z celem ma wejść przed nim, a nie po nim.
    assert(await page.evaluate(() => document.querySelector("#kidsStart")?.open && !ready),"Karta z celem czeka na malowanie sceny");
    const touch = await ctx.newCDPSession(page);
    const send = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const wait = ms => page.clock.runFor(ms);
    await startGame(page);
    await wait(200);
    assert(await page.evaluate(() => ready),"Scena nie namalowała się po karcie");
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const said = from => events.speaks.slice(from).map(s => s.text);
    // To, co widać i czego da się dotknąć: zwierzęta z ich polami, dymki z ocenami, okno i chata.
    const look = () => page.evaluate(() => {
      const box = el => { const r = el.getBoundingClientRect(); return {x:r.x+r.width/2, y:r.y+r.height/2, left:r.left, top:r.top, right:r.right, bottom:r.bottom, w:r.width, h:r.height}; };
      return {
        beasts:Object.fromEntries([...document.querySelectorAll(".beast")].map(el => [el.dataset.who,[...el.children].filter(i => i.offsetWidth).map(box)])),
        clues:[...document.querySelectorAll(".clue")].map(el => ({...box(el), text:[...el.querySelectorAll("span")].map(s => s.textContent).join(" "), mark:el.matches(".good") ? "good" : el.matches(".bad") ? "bad" : "", sways:el.matches(".say,.tip")})),
        window:{...box(document.querySelector("#window")), ready:document.querySelector("#window").matches(".ready")},
        won:!document.querySelector("#win").hidden, size:[innerWidth,innerHeight]
      };
    });
    const line = () => page.evaluate(() => round.line);
    async function drag(from,to,{drop = true} = {}) {
      await send("touchStart",[from.x,from.y]);
      for (const k of [.2,.5,.8,1]) await send("touchMove",[from.x+(to.x-from.x)*k,from.y+(to.y-from.y)*k]);
      if (drop) await send("touchEnd");
      await page.evaluate(() => 0);
      await wait(700);
    }
    async function tap(target) {
      const at = typeof target!=="string" ? target : await page.evaluate(sel => {
        const el = document.querySelector(sel), r = el?.getBoundingClientRect();
        if (!r || (el.offsetWidth ?? r.width)<44 || (el.offsetHeight ?? r.height)<44) return null; // wciśnięty przycisk jest przez chwilę mniejszy
        const x = r.x+r.width/2, y = r.y+r.height/2;
        return el.contains(document.elementFromPoint(x,y)) ? {x,y} : null;
      },target);
      assert(at,"Nie da się dotknąć "+target);
      await page.evaluate(() => { window.touched = new Promise(done => addEventListener("pointerup",() => setTimeout(done),{once:true,capture:true})); });
      await page.touchscreen.tap(at.x,at.y);
      await wait(60);
      await page.evaluate(() => 0);
    }
    // Zwierzę na wieżę: palec niesie je nad tego, na kim ma stanąć. W orszaku: na miejsce za poprzednim.
    async function put(who,line,i) {
      const {beasts,size:[w]} = await look(), from = beasts[who][0], march = await page.evaluate(() => board.march);
      const below = i ? beasts[line[i-1]][0] : null;
      const spot = await page.evaluate(() => ({x:L.base[0],y:L.base[1],step:L.step}));
      if (march) await drag(from,below ? {x:Math.max(12,below.x-spot.step),y:spot.y-20} : {x:Math.min(w-14,spot.x+20),y:spot.y-20});
      else await drag(from,below ? {x:below.x,y:below.y} : {x:spot.x,y:spot.y+16});
    }
    // Tułów niesionego zwierzęcia ląduje na styku dwojga, z pomyłką palca o kilka pikseli w górę albo w dół.
    async function squeeze(who,below,miss) {
      const {beasts} = await look(), from = beasts[who][0], under = beasts[below][0];
      const middle = await page.evaluate(w => cast[w].y-BEASTS[w].back*L.k/2-12,who);
      await drag(from,{x:under.x,y:under.top+miss+from.y-middle});
    }
    // Ustawienie po kolei, od dołu albo od czoła. Kto stoi dobrze, zostaje.
    async function arrange(want) {
      for (let i=0;i<want.length;i++) {
        const now = await line();
        if (now.startsWith(want.slice(0,i+1))) continue;
        await put(want[i],want,i);
        const next = await line();
        assert(next.startsWith(want.slice(0,i+1)),"Po przeciągnięciu „"+want[i]+"” na miejsce "+(i+1)+" stoi „"+next+"”, a miało „"+want.slice(0,i+1)+"”");
      }
      for (const extra of [...(await line())].slice(want.length)) await putAway(extra);
      assert(await line()===want,"Ustawiło się „"+await line()+"” zamiast „"+want+"”");
    }
    async function putAway(who) {
      const {beasts,size:[w,h]} = await look();
      await drag(beasts[who].at(-1),{x:w>h ? w-40 : w/2,y:h-12});
    }
    async function concert() {
      const before = events.levels.length;
      await tap("#window");
      for (let i=0;i<16 && events.levels.length===before;i++) await wait(400);
      assert(events.levels.length===before+1,"Koncert bez oceny, stoi „"+await line()+"”");
      await wait(500);
      return events.levels.at(-1);
    }
    const level = () => page.evaluate(() => board.id);
    const go = async id => { await page.evaluate(n => start(n),id); await wait(200); };
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,actions,said,wait,look,line,drag,tap,put,putAway,squeeze,arrange,concert,level,go,send,clean,stateBox,close:() => page.close()};
  }

  // Wybrane plansze każdego rozdziału, w kolejności, w jakiej podaje je gra. Wieżę wyznaczają zdania, które padły, albo napisy na cichych kartkach.
  async function route(ids,[width,height],lang = "pl") {
    const ctx = await phone(width,height);
    try {
      const g = await open(ctx,{raw:JSON.stringify({done:BOARDS.map(b => b.id).filter(id => !ids.includes(id)),lang})}), {page,events} = g;
      const words = LINES[lang], opening = key => key==="read" ? words.read : key==="march" ? words.march : words.goal;
      assert(g.said(0)[0]===opening(boardOf(ids[0]).chapter===7 ? "read" : boardOf(ids[0]).chapter===5 ? "march" : "goal"),"Zły cel na karcie: "+g.said(0)[0]);
      const order = [];
      let heard = 1;
      while (order.length<ids.length) {
        const info = g.actions("level_start").at(-1), id = info.level, board = boardOf(id);
        assert(ids.includes(id) && !order.includes(id),"Plansza "+id+" wróciła mimo zaliczenia");
        assert(info.step===place(id)+1 && info.scored===board.scored && info.practice===!board.scored && info.chapter===board.chapter,"Zły opis planszy "+id+": "+JSON.stringify(info));
        const told = () => g.said(heard).filter(text => ![words.goal,words.march,words.read].includes(text));
        for (let i=0;i<25 && told().length<board.clues.length && !(board.chapter===7 && i>6);i++) await g.wait(1000);
        await g.wait(1500);
        const spoken = told(), view = await g.look();
        assert(view.clues.length===board.clues.length && view.clues.every(c => c.w>=48 && c.h>=48),"Plansza "+id+": zły rząd dymków");
        let answers;
        if (board.chapter===7) {
          assert(!spoken.length,"Plansza "+id+": ciche kartki gadają: "+spoken);
          const [strict,loose] = [false,true].map(soft => fits(board.who,view.clues.map(c => cardMeaning(c.text,soft)),board.size));
          assert(strict.join()===loose.join(),"Plansza "+id+": kartki mają dwa odczytania");
          answers = strict;
        } else {
          assert(spoken.length===board.clues.length && view.clues.every(c => !c.text),"Plansza "+id+": lektor powiedział „"+spoken.join(" ")+"”, a dymki pokazują „"+view.clues.map(c => c.text)+"”");
          answers = fits(board.who,spoken.map(meaning),board.size);
        }
        assert(answers.length && answers.join()===board.good.join(),"Plansza "+id+": ze słuchu wychodzi "+answers);
        await g.arrange(answers[id%answers.length]);
        assert((await g.look()).window.ready,"Plansza "+id+": okno nie zaprasza na koncert");
        const concert = events.speaks.length, result = await g.concert();
        assert(result.success && result.level===id && !result.mistakes && !result.hints,"Plansza "+id+" z „"+answers[0]+"”: "+JSON.stringify(result));
        for (let i=0;i<12 && !(await g.look()).won;i++) await g.wait(300);
        const end = await g.look();
        assert(end.won && end.clues.every(c => c.mark==="good"),"Plansza "+id+": brak wygranej po dobrym koncercie");
        // Nowe słowo pada jeszcze raz przy dobrej wieży, zamiast ogólnej pochwały, i „Dalej” czeka, aż wybrzmi.
        if (board.fresh) {
          const text = words[board.fresh], left = await page.evaluate(() => parseFloat(document.querySelector(".kids-auto-bar")?.style.getPropertyValue("--kids-auto-ms")));
          assert(g.said(concert).join()===text,"Plansza "+id+": po wygranej lektor mówi „"+g.said(concert)+"” zamiast „"+text+"”");
          assert(order.length===ids.length-1 || left>text.length*80-1400,"Plansza "+id+": „Dalej” utnie zdanie po "+left+" ms");
        }
        heard = events.speaks.length;
        order.push(id);
        if (order.length<ids.length) { await goNext(page,"#nextBtn"); await g.wait(200); }
      }
      // Omijane po szybkich wygranych wracają na końcu. Plansza z nowym słowem nigdy nie jest omijana.
      const late = order.filter((id,i) => order.slice(0,i).some(n => place(n)>place(id)));
      assert(late.every(id => !boardOf(id).fresh) && [...late].sort((a,b) => place(a)-place(b)).join()===late.join(),"Zła kolejność plansz: "+order);
      assert(events.progress.at(-1).score===BOARDS.length && events.progress.at(-1).done && await page.textContent("#nextBtn")==="↺","Koniec trasy nie jest końcem");
      const known = new Set([...Object.values(words),...await page.evaluate(() => Object.values(KidsStudioPools).flat())]);
      const strange = [...events.speaks,...events.speakSeqs.flat()].filter(s => !known.has(s.text));
      assert(!strange.length,"Lektor nie ma nagrań: "+JSON.stringify(strange));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Przebudowa bez kary, fałszywy koncert i ślad po nim, obrót ekranu, wznowienie, stary zapis.
  async function rebuild() {
    const ctx = await phone(360,740);
    try {
      // Zapis bez znacznika trasy i bez pól, które doszły później, z ustawieniem, którego ta plansza nie zna.
      const old = {done:[1,2,3,5,500],level:30,hintsUsedByLevel:{5:1,30:2},round:{id:30,line:"xd",moves:3,fails:1}};
      let g = await open(ctx,{raw:JSON.stringify(old)});
      const kept = JSON.parse(g.stateBox.raw);
      assert([1,2,3,5].every(id => kept.done.includes(id)) && kept.hintsUsedByLevel[5]===1 && kept.hintsUsedByLevel[30]===2 && await g.level()===4,"Stary zapis zgubił plansze albo podpowiedzi: "+g.stateBox.raw);
      await g.go(30);
      assert(await g.page.textContent("#hintBtn")==="💡0" && await g.line()==="","Plansza ze starego zapisu nie pasuje do nowej: "+await g.line());

      const board = boardOf(41), [answer] = board.good, tests = board.clues.map(key => meaning(LINES.pl[key]));
      await g.go(41);
      const before = g.events.levels.length;
      // Okno bez kompletu muzykantów niczego nie ocenia.
      await g.arrange(answer.slice(0,2));
      let heard = g.events.speaks.length;
      await g.tap("#window");
      await g.wait(900);
      assert(g.events.levels.length===before && g.said(heard).includes(LINES.pl.few),"Niepełna wieża dostała ocenę albo okno milczy: "+g.said(heard));
      // Wciśnięcie między dwoje, wyjęcie ze środka i zamiana miejsc.
      const [a,b,c,d] = answer;
      for (const miss of [-14,14]) {
        await g.squeeze(c,a,miss);
        assert(await g.line()===a+c+b,"Zwierzę puszczone "+miss+" px od styku nie wcisnęło się między dwa inne: "+await g.line());
        await g.putAway(c);
        assert(await g.line()===a+b,"Po wyjęciu ze środka reszta nie usiadła niżej: "+await g.line());
      }
      await g.put(d,a+b+d,2);
      await g.put(c,a+b+d+c,3);
      const wrong = a+b+d+c;
      assert(await g.line()===wrong && !fits(board.who,tests).includes(wrong),"Zła wieża do próby: "+await g.line());
      // Przerwany gest zostawia wieżę w spokoju.
      const {beasts} = await g.look();
      await g.drag(beasts[b][0],{x:180,y:700},{drop:false});
      await g.page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await g.send("touchEnd");
      await g.wait(500);
      assert(await g.line()===wrong,"Przerwany gest zmienił wieżę: "+await g.line());

      heard = g.events.speaks.length;
      const result = await g.concert();
      await g.wait(2500);
      const marks = () => g.look().then(v => v.clues.map(c => c.mark).join()), expected = tests.map(test => test(wrong) ? "good" : "bad");
      assert(!result.success && result.mistakes===1 && await marks()===expected.join(),"Po fałszywym koncercie dymki mówią "+await marks()+" zamiast "+expected);
      assert(g.said(heard).join()===LINES.pl[board.clues[expected.indexOf("bad")]],"Po fałszu lektor powtarza: "+g.said(heard));
      // Ten sam koncert drugi raz to słuchanie, a nie nowy błąd.
      const tries = g.events.levels.length;
      await g.tap("#window");
      await g.wait(5000);
      assert(g.events.levels.length===tries,"Powtórzony koncert liczy się jako nowa pomyłka");

      await g.page.setViewportSize({width:840,height:385});
      await g.wait(400);
      assert(await g.line()===wrong && await marks()===expected.join(),"Obrót ekranu zgubił wieżę albo ślad próby");
      await g.close();
      g = await open(ctx,g.stateBox);
      await g.page.setViewportSize({width:360,height:740});
      await g.wait(400);
      assert(await g.level()===41 && await g.line()===wrong && await marks()===expected.join(),"Wznowienie zgubiło planszę, wieżę albo ślad próby: "+await g.line());
      // Kto próbuje dalej bez ↺, po trzech różnych fałszach widzi wyjście z planszy. Lektor mówi tylko, które zdanie pękło.
      const exit = () => g.page.evaluate(() => document.querySelector("[data-kids-exit]")?.id);
      for (const other of orders(board.who,board.size).filter(l => l!==wrong && !board.good.includes(l)).slice(0,3)) {
        assert(!await exit(),"Wyjście z planszy pulsuje za wcześnie");
        await g.arrange(other);
        heard = g.events.speaks.length;
        assert(!(await g.concert()).success,"Zła wieża „"+other+"” zagrała czysto");
        await g.wait(2500);
        const said = g.said(heard), broken = board.clues.map(key => LINES.pl[key]).find((_,i) => !tests[i](other));
        assert(said.join()===broken,"Po fałszu „"+other+"” lektor mówi: "+said);
      }
      assert(await exit()==="lvlLabel","Po trzech fałszywych koncertach nie widać wyjścia z planszy");
      await g.arrange(answer);
      const good = await g.concert();
      assert(good.success && good.mistakes===4,"Poprawiona wieża: "+JSON.stringify(good));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Dymki, reset, żarówka z limitem, śpioch i zmiana języka.
  async function ears() {
    const ctx = await phone(411,840);
    try {
      let g = await open(ctx,{raw:JSON.stringify({done:BOARDS.map(b => b.id).filter(id => id<51),level:51})});
      const board = boardOf(51), [answer] = board.good, lines = board.clues.map(key => LINES.pl[key]);
      assert(await g.level()===51 && g.said(1)[0]===lines[0],"Po karcie lektor nie zaczyna od pierwszej wskazówki: "+g.said(0));
      await g.wait(15_000);
      assert(g.said(1).join()===lines.join(),"Wskazówki nie padły po kolei: "+g.said(1));
      // Dymek powtarza swoje zdanie bez limitu, a mówiący się kołysze.
      for (const i of [2,0,0,1]) {
        const heard = g.events.speaks.length, view = await g.look();
        await g.tap(view.clues[i]);
        const now = await g.look();
        assert(g.said(heard).join()===lines[i] && now.clues.map(c => c.sways).join()===lines.map((_,k) => k===i).join(),"Dymek "+(i+1)+" powiedział: "+g.said(heard));
        await g.wait(5000);
      }
      // Dotknięte zwierzę odzywa się i zostaje na miejscu. Lektor nie zdradza przy tym niczego.
      let heard = g.events.speaks.length;
      await g.tap((await g.look()).beasts[board.who[0]][0]);
      assert(g.actions("beast").length===1 && await g.line()==="" && g.events.speaks.length===heard,"Dotknięcie zwierzęcia coś przestawiło albo podpowiedziało");
      // Stuknięcie w pusty kamień nie trafia w ciszę: podskakują ci, których można na niego przenieść.
      await g.wait(1500);
      await g.tap(await g.page.evaluate(() => ({x:L.base[0],y:L.base[1]+4})));
      assert(await g.page.evaluate(() => [...board.who].every(who => jump(who)>0)) && await g.line()==="","Kamień nie odpowiada na dotknięcie");
      await g.tap("#resetBtn");
      await g.wait(9000);
      assert(g.events.speaks.length===heard,"Reset powtarza wskazówki: "+g.said(heard));

      // Za wcześnie na podpowiedź. Po własnej próbie są dwie i żadna nie rusza zwierząt.
      await g.go(51);
      await g.tap("#hintBtn");
      assert(g.actions("hint_early").length===1 && await g.page.textContent("#hintBtn")==="💡2","Żarówka działa przed własną próbą");
      const wrong = orders(board.who,board.size).find(line => line.includes(board.clues.at(-1)[0]) && !fits(board.who,board.clues.map(k => meaning(LINES.pl[k])),board.size).includes(line));
      await g.arrange(wrong);
      assert(!(await g.concert()).success,"Wieża z tym, kto dziś śpi, zagrała czysto");
      await g.wait(6000);
      const unmet = lines.filter(text => !meaning(text)(wrong));
      heard = g.events.speaks.length;
      await g.tap("#hintBtn");
      await g.wait(9000);
      const first = [...new Set(g.said(heard))];
      assert(first.length===1 && unmet.includes(first[0]) && await g.line()===wrong,"Pierwsza podpowiedź mówi: "+first);
      await g.tap("#hintBtn");
      await g.wait(400);
      const sways = (await g.look()).clues.flatMap((c,i) => c.sways ? [lines[i]] : []);
      assert(sways.length===1 && unmet.includes(sways[0]) && await g.line()===wrong,"Druga podpowiedź kołysze: "+sways);
      for (let i=0;i<2;i++) await g.tap("#hintBtn");
      assert(g.actions("hint_blocked").length===2 && JSON.parse(g.stateBox.raw).hintsUsedByLevel[51]===2,"Limit podpowiedzi nie działa");
      await g.tap("#resetBtn");
      assert(await g.line()==="" && await g.page.textContent("#hintBtn")==="💡0","Reset odnowił podpowiedzi albo nie zdjął wieży");
      await g.close();
      g = await open(ctx,g.stateBox);
      assert(await g.level()===51 && await g.page.textContent("#hintBtn")==="💡0","Podpowiedzi wróciły po ponownym otwarciu");
      await g.arrange(answer);
      const result = await g.concert();
      assert(result.success && result.hints===2 && result.mistakes===1,"Wygrana zgubiła podpowiedzi albo pomyłki: "+JSON.stringify(result));

      // Ta sama plansza po angielsku.
      await g.go(51);
      heard = g.events.speaks.length;
      await g.tap("#btnLang");
      await g.wait(16_000);
      assert(g.said(heard).join()===board.clues.map(key => LINES.en[key]).join() && g.events.speaks.slice(heard).every(s => s.lang==="en-US"),"Po zmianie języka: "+g.said(heard));
      // Cicha kartka milczy po dotknięciu, a żarówka ją czyta.
      await g.go(106);
      await g.wait(3000);
      const quiet = boardOf(106);
      heard = g.events.speaks.length;
      await g.tap((await g.look()).clues[1]);
      await g.wait(500);
      assert(g.events.speaks.length===heard && g.actions("clue").at(-1).quiet,"Cicha kartka przeczytała się sama");
      await g.wait(20_500);
      await g.tap("#hintBtn");
      assert(quiet.clues.some(key => LINES.en[key]===g.said(heard)[0]),"Żarówka nie czyta kartki: "+g.said(heard));
      // Po nieudanym koncercie lektor czyta pierwszą złamaną kartkę, więc dziecko porównuje napis z tym, co słyszy.
      await g.go(99);
      const card = boardOf(99), off = orders(card.who,card.size).find(line => !card.good.includes(line));
      heard = g.events.speaks.length;
      await g.arrange(off);
      const {success} = await g.concert();
      await g.wait(9000);
      assert(!success && g.said(heard).join()===LINES.en[card.clues.find(key => !holds(key,off))],"Po nieudanym koncercie z kartkami lektor mówi: "+g.said(heard));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Pełna wieża i cały orszak mieszczą się w kadrze, a każde zwierzę ma pole na palec, którego nikt nie zasłania.
  async function frame() {
    const ctx = await phone(840,385);
    try {
      const g = await open(ctx,{raw:JSON.stringify({done:BOARDS.map(b => b.id),level:1})});
      for (const [width,height] of [[840,385],[360,740],[411,840],[915,412],[1280,800]]) {
        await g.page.setViewportSize({width,height});
        await g.wait(200);
        for (const id of [1,8,30,60,62,111,66,76,78,79,84,94,95,110]) {
          const {who,size,good:[answer]} = boardOf(id);
          for (const line of ["",answer,...orders(who,size).filter((_,i) => i%29===7)].slice(0,id===84 || id===76 ? 9 : 3)) {
            const bad = await g.page.evaluate(([n,line]) => {
              if (board.id!==n) start(n);
              round.line = line;
              settle(true);
              const found = [], rect = el => el.getBoundingClientRect(), hud = [...document.querySelectorAll(".hud button,#clues .clue")];
              for (const el of document.querySelectorAll(".beast")) for (const zone of [...el.children].filter(i => i.offsetWidth)) {
                const r = rect(zone);
                if (r.width<48 || r.height<48) found.push(el.dataset.who+" ma pole "+r.width.toFixed()+"×"+r.height.toFixed());
                if (r.left<-1 || r.top<0 || r.right>innerWidth+1 || r.bottom>innerHeight+1) found.push(el.dataset.who+" poza ekranem");
                if (r.left<64 && r.top<52) found.push(el.dataset.who+" pod strzałką wyjścia");
                const hit = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                if (!el.contains(hit)) found.push(el.dataset.who+" zasłania "+(hit?.closest("button")?.dataset.who || hit?.closest("button")?.id || hit?.tagName));
              }
              const w = rect(document.querySelector("#window"));
              if (w.width<60 || w.height<60 || w.right>innerWidth || !document.querySelector("#window").contains(document.elementFromPoint(w.x+w.width/2,w.y+w.height/2))) found.push("okno zasłonięte");
              for (const el of hud) { const r = rect(el); if (r.left<0 || r.right>innerWidth || r.bottom>innerHeight || r.width<44 || r.height<44) found.push("przycisk "+(el.id || "dymek")); }
              return [...new Set(found)];
            },[id,line]);
            assert(!bad.length,width+"×"+height+", plansza "+id+", „"+line+"”: "+bad.join("; "));
          }
        }
      }
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  const problems = [];
  await Promise.all(Object.entries({
    pion:() => route([1,3,5,8,14,27,111,113,84],[411,840]),
    poziom:() => route([51,60,112,114,76,82,104],[840,385]),
    angielski:() => route([4,37,56,113,70,89,99],[360,740],"en"),
    przebudowa:rebuild, słuch:ears, kadr:frame
  }).map(([name,part]) => part().catch(e => problems.push(name+" → "+String(e.message).split("\n")[0]))));
  assert(!problems.length,"\n    "+problems.join("\n    "));
  return BOARDS.length+" plansz ze słuchu, koncerty dotykiem, przebudowa, żarówka i pięć ekranów";
}
