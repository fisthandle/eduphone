// Dziecko wybiera obrazek po przeczytaniu słowa, a potem łączy cechę z nazwą.
export async function readingFlow(browser, {attachKidsEnv, startGame, assert}) {
  const ctx=await browser.newContext({viewport:{width:360,height:740},hasTouch:true});
  try {
    const page=await ctx.newPage();
    const {events}=await attachKidsEnv(page);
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
    assert(await words()==="KOT","Pierwszy zwój powinien zaczynać od słowa z Pociągu");
    await page.click("#btnHint");
    await page.click("#btnHint");
    await tap("fish");
    await tap("owl");
    await page.click("#btnReset");
    await tap("cat");
    assert(await words()==="CZERWONY KLUCZ" && !events.levels.length,"Sam kot nie kończy misji");
    await page.click("#btnLang");
    assert(await words()==="RED KEY","Zmiana języka zachowuje krok");
    await tap("mug-red");
    await tap("key-red");
    await page.waitForFunction(()=>won);
    await page.click("#btnReset");
    const repeat=await words();
    assert(["FISH","OWL"].includes(repeat),"Powtórka nie może zawsze zaczynać się od kota");
    await tap("cat");
    assert(await words()===repeat,"Stara odpowiedź przeszła przy innym poleceniu");
    assert(events.levels.length===1 && events.levels[0].mistakes===3,"Reset ukrył pomyłki lub wystarczyła zgodność koloru");
    await page.click("#btnHint",{force:true});
    await tap(repeat==="FISH"?"fish":"owl");
    await tap("key-red");
    await page.waitForFunction(()=>won);
    assert(events.levels.map(l=>l.hints).join(",")==="2,0","Pomoc z pierwszego podejścia obciążyła powtórkę");
    assert(events.actions.some(a=>a.action==="hint_blocked"),"Wygrana odnowiła limit podpowiedzi");
    assert(await page.locator("#words i").count()===0,"Powtórka bez podpowiedzi nadal podświetla sylaby");
    assert(!events.pageErrors.length,events.pageErrors.join(" "));

    await page.close();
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
      const stateBox={raw:JSON.stringify({mode:"quiz",mission,missions:{[mission]:run},seenVoiceIntro:true})};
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
