// Gramy nawet właściwe nuty przed i w trakcie odsłuchu. Liczy się dopiero echo całego wzoru.
export async function pianoFlow(browser, {attachKidsEnv, startGame, assert}) {
  const ctx = await browser.newContext({viewport:{width:411,height:840}});
  try {
    const page = await ctx.newPage();
    const stateBox = {raw:JSON.stringify({level:10,done:[1,2,3,4,5,6,7,8,9]})};
    const {events} = await attachKidsEnv(page, {stateBox});
    await page.goto("https://kids.local/wnetrze-pianina/index.html");
    await startGame(page);
    const round = async (page, events, n, hints) => {
      // Wzór jest losowy. Odczytujemy go z planszy, a odpowiedź gramy na instrumencie.
      const notes = await page.evaluate(() => {
        const g = layout(), rect = document.getElementById("scene").getBoundingClientRect();
        return goals.map(hz => {
          const i = rows.findIndex(s => Math.abs(cents(pitch(s),hz)) < 1);
          return [rect.left+13+(i+.5)*g.dx, rect.top+g.top+(mode==="piano" ? g.h*.9 : 34)];
        });
      });
      const play = async () => {
        for (const [x,y] of notes) await page.mouse.click(x,y);
      };
      await play();
      assert(!await page.isVisible("#btnNext"), "L"+n+" zalicza bez odsłuchu");
      await page.click("#reference");
      await page.waitForSelector("#reference.listening");
      await play();
      assert(!await page.isVisible("#btnNext") && !await page.isVisible("#reference.listening"), "L"+n+" nie przerwał odsłuchu");
      await page.click("#reference");
      await page.waitForSelector("#reference.listening");
      await page.waitForSelector("#reference:not(.listening)", {timeout:6000});
      await play();
      await page.waitForSelector("#btnNext", {timeout:2000});
      const win = events.levels.at(-1);
      assert(win?.success && win.level === n && win.hints === hints && win.moves === notes.length && win.mistakes === 0, "Ocena echa L"+n+" "+JSON.stringify(win));
    };
    await page.click("#btnHint");
    await page.click("#btnHint");
    for (const n of [10,11,12]) {
      await round(page,events,n,n===10 ? 2 : 0);
      await page.click("#btnNext");
    }
    assert(events.levels.length === 3 && !events.pageErrors.length, events.pageErrors.join(" "));
    await page.close();
    const replay = await ctx.newPage();
    const session = await attachKidsEnv(replay, {stateBox});
    await replay.goto("https://kids.local/wnetrze-pianina/index.html");
    await startGame(replay);
    await replay.click("#btnLevels");
    await replay.locator("#pickerGrid button").nth(9).click();
    assert(await replay.isDisabled("#btnHint"), "L10 odnowił limit");
    await round(replay,session.events,10,0);
    assert(!session.events.pageErrors.length, session.events.pageErrors.join(" "));
    return "L10–12 swobodna gra, przerwany odsłuch, prawidłowe echo i samodzielny powrót";
  } finally {
    await ctx.close();
  }
}
