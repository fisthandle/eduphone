// Znaczek pomaga nie policzyć tej samej kaczki drugi raz. Wynik wpisuje dziecko.
export async function countingFlow(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const ctx=await browser.newContext({hasTouch:true,viewport:{width:360,height:740}});
  const page=await ctx.newPage();
  page.setDefaultTimeout(4500);
  const {events}=await attachKidsEnv(page);
  try {
    await page.clock.install();
    await page.goto("https://kids.local/policz-zwierzatka/index.html");
    await startGame(page);
    const ducks=page.locator("#board button.animal[aria-label=Kaczka]");
    const check=page.locator("#check");
    const equation=()=>page.textContent("#equation");
    async function markAll(n) {
      const before=await equation(), spoken=events.speaks.length+events.speakSeqs.length;
      assert(await ducks.count()===n,"Nie da się policzyć obu grup dotykiem");
      for (const duck of await ducks.all()) await duck.tap();
      const flags=await ducks.evaluateAll(nodes=>nodes.map(el=>({
        text:el.textContent+getComputedStyle(el,"::after").content,
        marked:el.getAttribute("aria-pressed")==="true"
      })));
      assert(flags.every(f=>f.marked && f.text.includes("✓") && !/\d/.test(f.text)),
        "Dotknięcie powinno dać znak bez numeru");
      assert(await equation()===before && await check.isDisabled() &&
        !/\d/.test(await page.innerText("#board")) && spoken===events.speaks.length+events.speakSeqs.length,
        "Zaznaczanie zmieniło odpowiedź, odczytało wynik lub pokazało liczbę");
      await ducks.first().tap();
      assert(await page.locator("#board button.animal[aria-pressed=true]").count()===n-1,
        "Nie da się odznaczyć pojedynczej kaczki");
    }
    const pick=n=>page.locator(".choice").getByText(String(n),{exact:true}).tap();
    for(let i=1;i<=16;i++) {
      // Nie korzystamy z klucza odpowiedzi gry. Działania liczymy z danych zadania.
      // Najwyżej jedna powtórka i dwa przykłady bieżącego zadania.
      for(let attempt=0;attempt<3;attempt++) {
        const [l,x,y,z,repeat,preview,first]=await page.evaluate(()=>[level,a,b,c,review,showing,run.first]);
        assert(repeat || l===i,"Nieoczekiwany etap "+l+" zamiast "+i);
        if (preview) await page.clock.fastForward(1700);
        if (l===4 && !repeat) {
          await page.setViewportSize({width:411,height:840});
          assert(await page.locator(".inside .animal").count()===x && await page.locator(".out .animal").count()===y,
            "Pierwsze dodawanie musi pokazywać osobno oba stada");
          assert(await equation()===x+" + "+y+" = ?","Widać sumę przed odpowiedzią");
        }
        if (l===5) {
          await page.setViewportSize({width:840,height:385});
          await page.locator(".house.closed").waitFor();
          await ducks.first().tap();
          assert(await ducks.count()===y && await equation()===x+" + "+y+" = ?" && await check.isDisabled(),
            "Doliczanie do liczby na drzwiach zdradza odpowiedź");
        }
        if ([1,2,4].includes(l)) await markAll(l===4?x+y:x);
        if (l===4 && !repeat && !first) {
          await page.locator("#hintBtn").tap();
          await page.locator("#resetBtn").tap();
          assert(await page.textContent("#hintBtn")==="💡1" && !await page.locator("#board [aria-pressed=true]").count()
            && await check.isDisabled(),"Reset zmienił liczbę podpowiedzi lub zostawił znaki");
        }
        if (l===3) await page.locator(".pen").nth(x>y?0:1).tap();
        if (l===9) for(const cell of await page.locator(".frame button").all()) await cell.tap();
        if (l===15) for(let j=0;j<x;j++) await page.locator(".rabbit").nth(j%y).tap();
        const answers=[null,[x],[x],[Math.abs(x-y)],[x+y],[x+y],[x-y],[x-y],[10-x],
          [10-x],[y-x],[y-x],[10-x,x+y],[x-10,x-y],[x*y],[x/y],[x+y,x+y-z]][l];
        for(const [index,n] of answers.entries()) {
          if (index) await page.locator(".slot").nth(index).tap();
          await pick(n);
        }
        await check.tap();
        assert((await page.textContent("#result")).includes("✓"),"Odrzucono poprawne działanie na etapie "+l);
        if (l===2) assert(await equation()==="5 + "+(x-5)+" = "+x,"Brak rozkładu po sprawdzeniu");
        await goNext(page,"#check");
        if (events.levels.some(e=>e.success && e.level===i)) break;
      }
    }
    assert(events.levels.length===16 && await page.isVisible("#win"),"Fałszywa próba lub brak finału");
    assert(!events.pageErrors.length,events.pageErrors.join(" "));
    return "16 zadań, obie grupy bez numeracji, poprawianie znaków i wynik po sprawdzeniu";
  } finally { await ctx.close(); }
}
