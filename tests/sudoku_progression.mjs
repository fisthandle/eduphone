import { gentleCurve } from "./curve.mjs";

// Najprostsze rozumowanie, które wystarcza od początku do końca planszy: 1, gdy w rzędzie, kolumnie lub bloku
// brakuje jednej postaci; 2, gdy pole trzeba sprawdzić w rzędzie i kolumnie naraz; 3, gdy postać ma w grupie
// tylko jedno możliwe miejsce. 4 oznacza, że trzeba by zgadywać.
function reasoning({n, br, bc, cols=n, vertical, puzzle}, blocks=true) {
  const symbols = Array.from({length:n}, (_,i)=>i+1), lines = [];
  if (vertical !== true) lines.push(i=>Math.floor(i/cols));
  if (vertical !== false) lines.push(i=>i%cols);
  if (br && blocks) lines.push(i=>Math.floor(i/(br*n))*(n/bc)+Math.floor(i%n/bc));
  const groups = lines.flatMap(line=>Object.values(Object.groupBy(puzzle.keys(),line)));
  for (const most of [1,2,3]) {
    const board = [...puzzle];
    const fits = i=>symbols.filter(v=>!groups.some(g=>g.includes(i) && g.some(j=>board[j]===v)));
    while (board.includes(0)) {
      const open = groups.map(g=>g.filter(i=>!board[i])).filter(g=>g.length);
      let cell = open.find(g=>g.length===1)?.[0];
      if (most>1) cell ??= open.flat().find(i=>fits(i).length===1);
      let value = fits(cell)[0];
      if (cell===undefined && most>2) for (const g of open) for (const v of symbols) {
        const places = g.filter(i=>fits(i).includes(v));
        if (places.length===1) [cell,value] = [places[0],v];
      }
      if (cell===undefined) break;
      board[cell] = value;
    }
    if (!board.includes(0)) return most;
  }
  return 4;
}

// Co trzeba umieć na planszy. Blok liczy się dopiero wtedy, gdy bez niego same rzędy i kolumny nie wystarczą.
function ideas(board) {
  const depth = reasoning(board);
  return [board.vertical !== true && "rząd", board.vertical !== false && "kolumna", board.n>2 && board.n+" postacie",
    depth>1 && "skrzyżowanie", board.br && reasoning(board,false)>depth && "blok", depth>2 && "jedno miejsce"];
}

// Jedynki jawne i ukryte. Każdy ruch jest wymuszony, a zatem pełna
// poprawna plansza dowodzi także jednoznaczności. Bez odczytu solution.
function playPath() {
  const starts = [];
  const distinct = new Set();
  const check = (ok, msg) => { if (!ok) throw Error("Sudoku " + (levelIdx+1) + " · " + msg); };
  let blanks = 1;
  for (const id of path) {
    check(id === levelIdx && !won, "zły następny krok");
    check(cur.blanks <= blanks+1 && board.filter(v=>!v).length === cur.blanks, "skok trudności");
    blanks = cur.blanks;
    const key = JSON.stringify([cur.vertical, board]);
    check(!distinct.has(key), "duplikat planszy");
    distinct.add(key);
    const {n, br, bc, vertical} = cur;
    const symbols = Array.from({length:n}, (_,i)=>i+1);
    const groups = [];
    // Odtwarzamy reguły niezależnie od funkcji gry.
    for (let k=0;k<n;k++) {
      if (vertical !== true && (vertical == null || k<2)) groups.push(board.flatMap((_,i)=>Math.floor(i/n)===k?[i]:[]));
      if (vertical !== false && (vertical == null || k<2)) groups.push(board.flatMap((_,i)=>i%(cur.cols||n)===k?[i]:[]));
      if (br) groups.push(board.flatMap((_,i)=>Math.floor(i/(br*n))*(n/bc)+Math.floor(i%n/bc)===k?[i]:[]));
    }
    const answers = [];
    for (let move=0;move<blanks;move++) {
      check(!won, "wygrana przed wypełnieniem");
      const opts = board.map((v,i)=>v?[]:symbols.filter(d=>groups.every(g=>!g.includes(i)||!g.some(j=>board[j]===d))));
      let cell = opts.findIndex(a=>a.length===1), value = opts[cell]?.[0];
      if (cell<0) {
        search: for (const g of groups) for (const d of symbols) {
          const places = g.filter(i=>opts[i].includes(d));
          if (places.length===1) { cell=places[0]; value=d; break search; }
        }
      }
      check(cell>=0, "musiałbym zgadywać");
      answers[cell] = value;
      document.querySelector('.cell[data-idx="'+cell+'"]').click();
      document.querySelector('.pick[data-value="'+value+'"]').click();
    }
    check(won && moves===blanks && mistakes===0, "brak wygranej");
    check(groups.every(g=>symbols.every(d=>g.some(i=>board[i]===d))), "błędne rozwiązanie");
    check(board.every((d,i)=>d===cur.solution[i]), "zła odpowiedź w podpowiedziach");
    const sequence = answers.filter(Boolean);
    starts.push({id:id+1, constant:new Set(sequence).size===1, cycle:sequence.every((d,i)=>d===i%n+1)});
    document.getElementById("nextBtn").click();
  }
  check(levelIdx===path[0] && distinct.size===LEVELS.length, "niepełna ścieżka");
  return starts;
}

export async function sudokuProgression(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const ctx=await browser.newContext({viewport:{width:360,height:740},hasTouch:true});
  const url="https://kids.local/sudoku-mario/index.html";
  try {
    const page=await ctx.newPage();
    const old = {curLevel:3,maxUnlocked:3,solved:[0,1,2],hintsUsedByLevel:{3:2}};
    const {events,persistedState}=await attachKidsEnv(page,{stateBox:{raw:JSON.stringify(old)}});
    const tap = selector=>page.locator(selector).tap({timeout:3000});
    await page.goto(url);
    await startGame(page);
    assert(await page.evaluate(()=>levelIdx===path[0] && cur.n===2 && cur.blanks===2),
      "Po dołożeniu plansz nie cofnięto na pierwszy niezaliczony krok 1");
    assert(!await page.isVisible("#resume"), "Nie powinno być automatycznego skrótu na dalszą planszę");
    // Po kroku tuż przed dawnymi 0 i 1 gra ma ominąć obie, bo są zaliczone.
    const before = await page.evaluate(()=>path.indexOf(0)-1);
    await tap("#lvlLabel");
    await page.locator(".p-btn").nth(before).tap();
    await page.evaluate(()=>{
      for (let i=0;i<board.length;i++) if (!board[i]) {
        document.querySelector('.cell[data-idx="'+i+'"]').click();
        document.querySelector('.pick[data-value="'+cur.solution[i]+'"]').click();
      }
      document.getElementById("nextBtn").click();
    });
    assert(await page.evaluate(()=>path.indexOf(levelIdx))===before+3,
      "Sudoku nie ominęło wcześniej zaliczonych plansz 0 i 1");
    // Otwórz dawną 4 (id 3) z listy i sprawdź trwałość 2💡, żółwia, podobną planszę i powrót.
    await tap("#lvlLabel");
    await page.locator('.p-btn[data-id="4"]').tap();
    assert(await page.evaluate(()=>levelIdx===3 && hintsUsed===2 && [0,1,2].every(i=>state.solved.includes(i))), "Utracony zapis");
    await tap('[data-idx="5"]');
    await tap('[data-value="4"]');
    await tap("#easier");
    assert(await page.evaluate(()=>cur.blanks<4 && !won), "Żółw nie ułatwił zadania");
    const easier=await page.evaluate(()=>levelIdx);
    await tap("#similar");
    assert(await page.evaluate(i=>levelIdx!==i && lessonFor(i)===lessonFor(levelIdx),easier),"Podobne nie zmienia planszy");
    const reopened=await ctx.newPage();
    await attachKidsEnv(reopened,{stateBox:{raw:persistedState.raw}});
    await reopened.goto(url);
    await startGame(reopened);
    await reopened.tap("#resume",{timeout:3000});
    assert(await reopened.evaluate(()=>levelIdx===3 && board[5]===4 && moves===1 && hintsUsed===2),"Utrata zadania po ponownym otwarciu");
    await reopened.close();
    await tap("#resume");
    assert(await page.evaluate(()=>levelIdx===3 && board[5]===4 && moves===1 && hintsUsed===2),"Powrót zgubił ruch lub limit");
    await tap("#lvlLabel");
    assert(await page.locator(".p-btn[data-legacy].done").count()===3,"Brak dawnych gwiazdek");
    await page.locator(".p-btn").first().tap();
    await tap(".cell.invite");
    await tap('[data-value="2"]');
    assert(await page.locator(".cell.duplicate").count()===2,"Powtórzenie nie wskazuje pary");
    await tap(".duplicate:not(.fixed)");
    await tap(".erase");
    await tap("#hintBtn");
    assert(await page.evaluate(()=>board.join()===cur.puzzle.join() && !won && document.querySelector(".hint-pop")), "Żarówka rozwiązuje zadanie lub nie wskazuje pola");
    for (const [width,height] of [[360,740],[411,840],[840,385]]) {
      await page.setViewportSize({width,height});
      await page.waitForFunction(()=>[...document.querySelectorAll(".hud button,.practice button:not([hidden]),.pick,.cell")].every(el=>{
        const r=el.getBoundingClientRect();
        return r.width>=44 && r.height>=44 && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
          (r.left>=68 || r.top>=56) && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),null,{timeout:3000});
      await tap("#resetBtn");
      await tap(".cell.invite");
      await tap('[data-value="1"]');
      await tap(".cell.invite");
      await tap('[data-value="1"]');
      assert(await page.evaluate(()=>!won && mistakes===1), "Wygrana jednym znaczkiem");
      await tap(".duplicate:not(.fixed)");
      await tap('[data-value="2"]');
      await goNext(page,"#nextBtn");
      await tap("#lvlLabel");
      await page.locator(".p-btn").first().tap();
    }
    assert(JSON.parse(persistedState.raw).hintsUsedByLevel[3]===2 && !events.pageErrors.length,"Błąd zapisu po ćwiczeniach");
    await page.close();

    const fresh=await ctx.newPage();
    const log=(await attachKidsEnv(fresh)).events;
    await fresh.goto(url);
    await startGame(fresh);
    const chapters=await fresh.evaluate(()=>lessons.map(l=>l.ids.map(id=>LEVELS[id])));
    assert(chapters.flat().every(b=>reasoning(b)<4),"Na jakiejś planszy trzeba zgadywać");
    gentleCurve(assert,"Sudoku",chapters,{uses:ideas,effort:b=>b.blanks});
    const results=await fresh.evaluate(playPath);
    const spoken=log.speaks.concat(log.speakSeqs.map(seq=>seq[0]));
    assert(spoken.filter(s=>s.text===log.speaks[0].text).length===2,"Sudoku powtarza to samo polecenie");
    assert(spoken.filter(s=>s.cheer).length===Math.ceil(results.length/3),"Pochwały powinny być okazjonalne");
    assert(spoken.filter(s=>/migając/.test(s.text)).length===3,"Trzy plansze z nową myślą mają podpowiadać głosem, każda raz");
    const starts=log.actions.filter(a=>a.action==="level_start").map(a=>JSON.parse(a.detail));
    assert(starts[0].scored && starts.length===results.length+1 && results.length===log.levels.length,"Zła liczba startów lub wyników");
    results.forEach(({id,constant,cycle},i)=>{
      const s=starts[i], win=log.levels[i];
      assert(s.level===id && s.step===i+1 && win.level===id && win.success,"Niezgodne ID przy kroku "+(i+1));
      assert(!s.scored || (!constant && (i<4 || !cycle)),"Zaliczenie stałym gestem lub cyklem "+id);
    });
    assert(log.progress.at(-1)?.done && !log.pageErrors.length && !log.missingAssets.length,"Błąd ukończenia całej ścieżki");

    // Zapowiedź pokazu pada raz, dopiero gdy zniknie karta startowa, także po drodze przez „?”.
    const solved=await fresh.evaluate(()=>path.slice(0,path.indexOf(102)));
    for (const help of [false,true]) {
      const child=await ctx.newPage(), heard=(await attachKidsEnv(child,{stateBox:{raw:JSON.stringify({solved})}})).events;
      await child.goto(url);
      if (help) {
        await child.tap("#kidsStart[open] #kidsStartHelp");
        await child.tap("#vPlayBtn");
      } else await startGame(child);
      const cues=heard.speaks.filter(s=>/Kto tu pasuje/.test(s.text)).length;
      assert(await child.evaluate(()=>levelIdx)===102 && cues===1,"Zapowiedź pokazu "+(help ? "po „?” z karty" : "po „Graj”")+" pada "+cues+" razy");
      await child.close();
    }

    // Pierwsza plansza z nową myślą sama pokazuje pole i to, na co patrzeć: rząd z kolumną, sam blok, grupę z jednym miejscem.
    // Kolejne dwie są już bez pomocy. Pokaz nie zużywa podpowiedzi i wraca po resecie, ale bez powtarzania na głos.
    for (const [size,view] of [["wąski",[360,740]],["poziomo",[840,385]]]) {
      const child=await ctx.newPage();
      await child.setViewportSize({width:view[0],height:view[1]});
      const heard=(await attachKidsEnv(child)).events;
      await child.goto(url);
      await startGame(child);
      for (const [title,lit,words] of [["skrzyżowania",5,/Kto tu pasuje/],["małe bloki",4,/Kto tu pasuje/],["jedno miejsce",6,/podświetloną grupę/]]) {
        const ids=await child.evaluate(title=>lessons.find(l=>l.title.endsWith(title)).ids.map(id=>id+1),title);
        const pick=async id=>{
          await child.locator("#lvlLabel").tap();
          await child.locator('.p-btn[data-id="'+id+'"]').tap();
        };
        const shown=()=>child.evaluate(()=>({
          blinks:[...document.querySelectorAll(".hint-pop")].map(cell=>+cell.dataset.idx),
          lit:[...document.querySelectorAll(".cell.guide")].map(cell=>+cell.dataset.idx),
          bulb:document.getElementById("hintBtn").textContent
        }));
        const said=heard.speaks.length;
        await pick(ids[0]);
        const first=await shown();
        assert(first.blinks.length===1 && first.lit.length===lit && first.lit.includes(first.blinks[0]) && first.bulb==="💡2",
          title+" ("+size+"): pierwsza plansza nic nie pokazuje albo zabiera podpowiedź "+JSON.stringify(first));
        assert(heard.speaks.length===said+1 && words.test(heard.speaks.at(-1).text),title+": zła zapowiedź "+JSON.stringify(heard.speaks.slice(said)));
        await child.locator("#resetBtn").tap();
        assert(JSON.stringify(await shown())===JSON.stringify(first) && heard.speaks.length===said+1,title+": po resecie pokaz znika albo mówi drugi raz");
        const start=heard.actions.filter(a=>a.action==="level_start").map(a=>JSON.parse(a.detail)).at(-1);
        assert(!start.scored && start.practice,title+": plansza z pokazem liczy się jak sprawdzian");
        const value=await child.evaluate(i=>cur.solution[i],first.blinks[0]);
        await child.locator(".hint-pop").tap();
        await child.locator('.pick[data-value="'+value+'"]').tap();
        const after=await child.evaluate(()=>({moves,mistakes,left:board.filter(v=>!v).length,blanks:cur.blanks,blinks:document.querySelectorAll(".hint-pop").length}));
        assert(after.moves===1 && !after.mistakes && after.left===after.blanks-1 && !after.blinks,title+": pokaz robi więcej niż pierwszy krok "+JSON.stringify(after));
        for (const id of ids.slice(1)) {
          await pick(id);
          assert(!(await shown()).blinks.length,title+": plansza "+id+" też podpowiada sama");
        }
      }
      assert(!heard.pageErrors.length,heard.pageErrors.join(" "));
      await child.close();
    }
    return results.length+" plansz bez zgadywania, powrót z ćwiczeń, stary zapis i dotyk w 3 rozmiarach";
  } finally {await ctx.close();}
}
