// Dziecko wybiera obrazek po przeczytaniu słowa, a potem łączy cechę z nazwą.
export async function readingFlow(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const ctx=await browser.newContext({viewport:{width:360,height:740},hasTouch:true});
  try {
    const page=await ctx.newPage();
    // Dawne plansze 1–3 (słowo, potem polecenie) czekają, aż dziecko przejdzie zwoje z jednym słowem.
    const oneWord=Array.from({length:12},(_,i) => i+17);
    const {events}=await attachKidsEnv(page,{stateBox:{raw:JSON.stringify({done:oneWord})}});
    await page.goto("https://kids.local/czytanie-przygoda/index.html");
    await startGame(page);
    const words=()=>page.locator("#words").textContent();
    const tap=async id=>{
      const [x,y]=await page.evaluate(id=>{
        const p=props.find(item=>item.id===id);
        const box=canvas.getBoundingClientRect();
        return [box.x+p.x,box.y+p.y];
      },id);
      await page.touchscreen.tap(x,y);
    };
    assert(await words()==="KOT","Zwój z poleceniem powinien zaczynać od słowa z Pociągu");
    await page.click("#btnHint");
    await page.click("#btnHint");
    await tap("fish");
    await tap("owl");
    await page.click("#btnReset");
    await tap("cat");
    // Odczytane słowo zostaje na zwoju, dopóki brzmi. Potem przychodzi polecenie.
    const phrase=()=>page.waitForFunction(()=>step===1);
    await phrase();
    assert(await words()==="CZERWONY KLUCZ" && !events.levels.length,"Sam kot nie kończy misji");
    await page.click("#btnLang");
    assert(await words()==="RED KEY","Zmiana języka zachowuje krok");
    await tap("mug-red");
    await tap("key-red");
    await page.waitForFunction(()=>won);
    await page.click("#btnReset");
    const repeat=await words();
    assert(["FISH","OWL"].includes(repeat),"Powtórka nie może zawsze zaczynać się od kota");
    assert(await page.locator("#words i").count()===0,"Powtórka bez podpowiedzi nadal podświetla sylaby");
    await tap("cat");
    assert(await words()===repeat,"Stara odpowiedź przeszła przy innym poleceniu");
    assert(events.levels.length===1 && events.levels[0].mistakes===3,"Reset ukrył pomyłki lub wystarczyła zgodność koloru");
    await page.click("#btnHint",{force:true});
    await tap(repeat==="FISH"?"fish":"owl");
    await phrase();
    await tap("key-red");
    await page.waitForFunction(()=>won);
    assert(events.levels.map(l=>l.hints).join(",")==="2,0","Pomoc z pierwszego podejścia obciążyła powtórkę");
    assert(events.actions.some(a=>a.action==="hint_blocked"),"Wygrana odnowiła limit podpowiedzi");
    assert(!events.pageErrors.length,events.pageErrors.join(" "));

    await page.close();

    // Zgadywanie to przeciąganie rzeczy co 1–3 s, aż coś zaskoczy, bez czytania polecenia.
    // Zgadywanie prowadzi do krótszego zwoju, a po jego odczytaniu z powrotem do tej samej zagadki.
    const guessBox={raw:JSON.stringify({level:12,done:Array.from({length:115},(_,i) => i+1).filter(id => id<12 || id>16)})};
    let guess, tries;
    const openGuess=async ()=>{
      guess=await ctx.newPage();
      ({events:tries}=await attachKidsEnv(guess,{stateBox:guessBox}));
      await guess.goto("https://kids.local/czytanie-przygoda/index.html");
      await startGame(guess);
    };
    await openGuess();
    const dragProp=async (from,to)=>{
      const [x,y,X,Y]=await guess.evaluate(([from,to])=>{
        const box=canvas.getBoundingClientRect(), p=props[from], q=props[to];
        return [box.x+p.x,box.y+p.y,box.x+q.x,box.y+q.y];
      },[from,to]);
      await guess.mouse.move(x,y);
      await guess.mouse.down();
      await guess.mouse.move(X,Y,{steps:4});
      await guess.mouse.up();
    };
    const wrong=async ()=>dragProp(...await guess.evaluate(()=>["owl","mug"].map(id=>props.findIndex(p=>p.id===id))));
    for(let i=0;i<5;i++) {
      await guess.evaluate(()=>{ triedAt=elapsed-6000; });
      await wrong();
    }
    assert(await guess.evaluate(()=>level===12 && mistakes===5 && !leaveAt),"Powolne pomyłki nie są zgadywaniem");
    for(let i=0;i<4;i++) await wrong();
    await wrong(); // w trakcie przejścia plansza już nie przyjmuje ruchów
    const saved=JSON.parse(guessBox.raw);
    assert(saved.detour.back===12 && saved.level===saved.detour.at,"Wyjście w trakcie przejścia zgubiłoby krótszy zwój");
    await guess.waitForFunction(()=>level>=113 && level<=115,null,{timeout:5000});
    assert(tries.levels.length===1 && tries.levels[0].level===12 && !tries.levels[0].success && tries.levels[0].mistakes===9
      && tries.actions.some(a=>a.action==="adapt" && a.detail.includes("guessing")),
      "Zgadywanie nie zeszło do krótszego zwoju: "+JSON.stringify(tries.levels));
    assert(tries.speaks.filter(s=>s.text==="Czytaj powoli, po kawałku.").length<=2,"Lektor powtarza tę samą radę przy każdym pudle");
    // Odłożona zagadka przetrwa także wyjście z gry.
    await guess.close();
    await openGuess();
    for(const part of [0,1]) {
      await guess.waitForFunction(part=>step===part,part);
      await dragProp(...await guess.evaluate(()=>mission().steps[step].map(rule=>props.findIndex(p=>matches(p,rule)))));
    }
    await guess.waitForFunction(()=>won && !document.getElementById("next").hidden,null,{timeout:5000});
    assert(JSON.parse(guessBox.raw).level===12,"Wyjście przed przejściem każe powtarzać krótszy zwój");
    await goNext(guess,"#next");
    assert(await guess.evaluate(()=>level===12 && !state.detour && !won && mistakes===0),"Po krótszym zwoju brak powrotu do odłożonej zagadki");
    assert(!tries.pageErrors.length,tries.pageErrors.join(" "));
    await guess.close();

    const train=await ctx.newPage();
    const {events:logs}=await attachKidsEnv(train);
    await train.goto("https://kids.local/pociag-glosek/index.html");
    await startGame(train);
    await train.click("#btnLevels");
    await train.click('#tracks [data-track="sounds"]');
    await train.click('#pickerGrid [data-station="3"]');
    const cars=await train.evaluate(()=>layout.tray.map(car=>car.text));
    assert(!cars.includes("D"),"KOT i KOD brzmią tak samo w izolacji");
    for(const letter of "KOT") {
      const [x,y]=await train.evaluate(letter=>{
        const car=layout.tray.find(car=>car.text===letter);
        const box=canvas.getBoundingClientRect();
        return [box.x+car.x+car.w/2,box.y+car.y+car.h/2];
      },letter);
      await train.touchscreen.tap(x,y);
    }
    await train.locator("#action").waitFor({state:"visible",timeout:15000});
    assert(await train.evaluate(()=>showWord==="KOT") && !logs.levels.length,"KOT to pierwsze z czterech słów");
    assert(!logs.pageErrors.length,logs.pageErrors.join(" "));
    await train.close();

    // Wznowienie dwóch pytań z podobnymi obrazkami oraz sceny z zabawkami.
    for(const [mission,task,other,count] of [[2,"planet","Earth",6],[3,"car","police_car",8],[7,"m7a"]]) {
      const quiz=await ctx.newPage();
      const run={task,due:{},recent:[],streak:0,mistakes:0,hints:0,attempts:0};
      const stateBox={raw:JSON.stringify({mode:"quiz",mission,completed:Array.from({length:43},(_,i)=>i+1).filter(id=>id!==mission),missions:{[mission]:run},seenVoiceIntro:true})};
      const {events:answers}=await attachKidsEnv(quiz,{stateBox});
      await quiz.addInitScript(()=>{ Math.random=()=>.58; });
      await quiz.goto("https://kids.local/slowka-mario/index.html");
      assert(answers.speaks.length===1 && answers.speaks[0].lang==="pl-PL" && !answers.speakSeqs.length
        && await quiz.textContent("#kidsStartGoal")===answers.speaks[0].text, "Za wcześnie słychać pytanie "+task);
      if (mission===3) {
        await quiz.click("#kidsStartHelp");
        await quiz.click("#vPlayBtn");
      } else await startGame(quiz);
      assert(answers.speaks.at(-1)?.text===await quiz.textContent("#promptTxt")
        && answers.speaks.at(-1)?.lang==="en-US", "Po Graj brak pytania "+task);
      if (mission===7) {
        assert(await quiz.isVisible("#scene") && !answers.pageErrors.length, "Brak sceny z zabawkami");
        await quiz.close();
        continue;
      }
      const cards=await quiz.locator("#cards .card").evaluateAll(nodes=>nodes.map(b=>b.dataset.word));
      assert(cards.length===count && new Set(cards).size===count && cards.includes(task) && !cards.includes(other),
        `Niejednoznaczne odpowiedzi dla ${task}: ${cards}`);
      await quiz.locator(`[data-word="${task}"]`).click();
      await quiz.click("#checkBtn");
      await quiz.waitForFunction(()=>run.streak===1);
      assert(answers.actions.some(a=>a.action==="answer" && JSON.parse(a.detail).picked===task),`Brak zaliczenia ${task}`);
      assert(!answers.pageErrors.length,answers.pageErrors.join(" "));
      await quiz.close();
    }
    return "K-O-T, KOT → CZERWONY KLUCZ / RED KEY, pomyłki po resecie, jednoznaczne planet i car";
  } finally { await ctx.close(); }
}
