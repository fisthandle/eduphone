// Dziecko, które utknęło, ma widzieć wyjście: po trzecim podejściu bez wygranej albo po wyczerpaniu
// podpowiedzi pulsuje 🐢 lub lista plansz, a po piątym podejściu lektor mówi, że plansza może poczekać.
// Z listy da się pójść dalej, także w grach z kłódkami.
const NO_LIST = ["policz-zwierzatka", "wzory-i-rytmy", "znajdz-pary"];
const WAIT = "Ta plansza może poczekać. Możesz wybrać inną.";
const WAITING = 10_000; // z zapasem na zajęty komputer

export async function exitFlow(browser, {games, attachKidsEnv, startGame, assert}) {
  async function open(id,raw = "") {
    const ctx = await browser.newContext({viewport:{width:411,height:840},hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), {events} = await attachKidsEnv(page,{stateBox:{raw}});
    await page.addInitScript(() => {
      window.said = [];
      for (const name of ["speak","speakCheer","speakAdd","speakLang","speakLangCheer"]) {
        const old = window.KidsBridge?.[name];
        if (window.KidsBridge) window.KidsBridge[name] = function(text) { window.said.push(String(text)); return old?.apply(this,arguments); };
      }
    });
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    await startGame(page);
    return {ctx, page, events};
  }
  const pulsing = page => page.evaluate(() => [...document.querySelectorAll("[data-kids-exit]")].map(b => b.id));
  const choices = page => page.evaluate(() => [...document.querySelectorAll("button")]
    .filter(b => b.offsetParent && !b.disabled && !b.classList.contains("locked") && /^\D{0,3}\d{1,3}/.test(b.textContent.trim())).length);

  const wrong = [], tested = games.filter(id => !NO_LIST.includes(id)), queue = [...tested];
  await Promise.all(Array.from({length:6}, async () => {
    for (let id; (id = queue.shift());) {
      const {ctx, page} = await open(id);
      try {
        const reset = page.locator("button:is(#resetBtn, #btnReset, #reset, #clearBtn)").first();
        for (let i=0; i<5; i++) {
          if ((await pulsing(page)).length!==(i<3 ? 0 : 1)) throw new Error((i<3 ? "pulsuje już" : "nic nie pulsuje")+" po "+i+" podejściach");
          if (await page.evaluate(text => window.said.includes(text),WAIT)) throw new Error("lektor odsyła do innej planszy już po "+i+" podejściach");
          // W Sudoku dziecko zaczyna od zwierzaka z tacki, a nie od planszy.
          if (id==="sudoku-mario") await page.locator(".tray .pick").first().tap({timeout:WAITING});
          else await page.touchscreen.tap(205,470);
          await page.waitForTimeout(60);
          await reset.tap({timeout:WAITING});
          await page.waitForTimeout(60);
        }
        const [btn] = await pulsing(page);
        await page.waitForFunction(text => window.said.includes(text),WAIT,{timeout:WAITING});
        await page.locator("#"+btn).tap({timeout:WAITING,force:true}); // pulsuje, więc nigdy nie stoi
        await page.waitForTimeout(150);
        if ((await pulsing(page)).length) throw new Error("pulsuje dalej po dotknięciu");
        if (!/^eas/.test(btn) && await choices(page) < 3) throw new Error("z listy nie da się wybrać innej planszy");
      } catch (error) { wrong.push(id+": "+String(error.message).split("\n")[0]); }
      await ctx.close();
    }
  }));
  assert(!wrong.length,"Brak wyjścia z planszy:\n  "+wrong.sort().join("\n  "));

  // Kto próbuje dalej bez ↺, też dostaje wyjście: zły ruch, chybiony strzał i zły program to całe podejścia.
  const middle = selector => page => page.evaluate(sel => {
    const r = document.querySelector(sel).getBoundingClientRect();
    return [r.x+r.width/2,r.y+r.height/2];
  },selector);
  // Zapis gry, gdzie dotknąć i ile dotknięć to jedno nieudane podejście.
  const attempts = {
    "cztery-w-rzedzie":["",page => page.evaluate(() => {
      const i = b.findIndex((piece,k) => !piece && !solves(b,k,goal())), r = canvas.getBoundingClientRect();
      return [r.x+ox+(i%3+.5)*unit,r.y+oy+(Math.floor(i/3)+.5)*unit];
    })],
    // Z jedną baterią magnes jest za słaby na garnek: ładunek tylko podskakuje.
    "elektromagnes-zlomowisko":['{"level":20,"done":[1,2,18,3,4,19,5,6]}',async page => {
      await page.waitForFunction(() => !s.fall);
      return page.evaluate(() => { const r = canvas.getBoundingClientRect(); return [r.x+s.mx*W,r.y+magnetY()]; });
    }],
    "lustra-i-peryskop":['{"level":63,"done":[1,62]}',page => page.evaluate(() => {
      const r = canvas.getBoundingClientRect(), p = powerButton();
      return [r.x+(p.x-viewX)*scale,r.y+(p.y-viewY)*scale];
    })],
    "pomoz-robotowi":["",middle("#goBtn")],
    // Brama pod naporem wody: najpierw trzeba wyrównać poziomy. Na pierwszej planszy jedyna brama puszcza od razu.
    "rzeka-i-sluza":['{"level":2,"done":[1]}',page => page.evaluate(() => {
      const r = canvas.getBoundingClientRect(), i = lock.walls.findIndex((wall,k) => !wall.open && !matched(k));
      return [r.x+wallX(i),r.y+handleY(lock.walls[i])];
    })],
    "teatr-cieni":["",page => page.evaluate(() => {
      const r = canvas.getBoundingClientRect(), [puppet] = sim.puppets;
      return [r.x+offX+puppet.x*scale,r.y+offY+puppet.y*scale];
    }),8],
    // Obracanie kabla w jednym z dwóch wolnych gniazd. Pierwsza plansza ma jedno i kabel od razu pasuje.
    "warsztat-elektryka":['{"levelIdx":0,"done":[48,18,49,21,20]}',page => page.evaluate(() => {
      const r = canvas.getBoundingClientRect(), i = board.findIndex((p,k) => socket(k) && !p?.fixed);
      return [r.x+offX+(i%level.cols+.5)*scale,r.y+offY+(Math.floor(i/level.cols)+.5)*scale];
    }),8]
  };
  const stubborn = Object.keys(attempts).filter(id => games.includes(id));
  await Promise.all(stubborn.map(async id => {
    const [raw,spot,taps = 1] = attempts[id], {ctx, page, events} = await open(id,raw);
    const failed = () => events.actions.filter(a => a.detail && JSON.parse(a.detail).failed).length;
    for (let i=0; i<3; i++) {
      assert(!(await pulsing(page)).length,id+": pulsuje już po "+i+" nieudanych próbach");
      // Robot wraca na start, a dziecko dokłada strzałkę: samo ▶ jeszcze raz to nie jest nowa próba.
      if (id==="pomoz-robotowi") await page.locator('[data-d="L"]').tap({timeout:WAITING});
      for (let k=0; k<taps; k++) await page.touchscreen.tap(...await spot(page));
      for (const end = Date.now()+WAITING; failed()<=i && Date.now()<end;) await page.waitForTimeout(50);
      assert(failed()===i+1,id+": próba "+(i+1)+" nie została zgłoszona jako nieudana");
    }
    const shown = await page.waitForSelector("[data-kids-exit]:enabled",{timeout:WAITING}).catch(() => null);
    assert(shown,id+": trzy nieudane próby bez ↺ nie pokazują wyjścia");
    await ctx.close();
  }));

  // Po wyczerpaniu podpowiedzi przycisk najpierw tylko pulsuje, a lektor odzywa się, gdy dziecko prosi znowu.
  const {ctx, page} = await open("koparka-hydrauliczna");
  const hint = page.locator("#btnHint"), waits = () => page.evaluate(text => window.said.filter(t => t===text).length,WAIT);
  for (let i=0; i<2; i++) await hint.tap();
  assert(!(await pulsing(page)).length,"Wyjście pulsuje, zanim skończyły się podpowiedzi");
  await hint.tap();
  await page.waitForTimeout(800);
  assert((await pulsing(page)).length===1 && await waits()===0,"Pierwsza prośba ponad limit ma tylko pokazać wyjście");
  await hint.tap();
  await page.waitForTimeout(800);
  assert(await waits()===1,"Przy kolejnej prośbie lektor nie mówi, że plansza może poczekać");
  await page.locator("#btnLevels").tap({force:true});
  await page.locator("dialog[open] button, .picker.show button, #picker button").filter({hasText:/^2/}).first().tap();
  await page.waitForTimeout(200);
  assert(!(await pulsing(page)).length,"Na nowej planszy wyjście nadal pulsuje");
  await ctx.close();
  return `${tested.length} gier, ${stubborn.length} z próbami bez ↺`;
}
