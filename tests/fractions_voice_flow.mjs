// Krojownia: lektor nie komentuje każdego cięcia i stuknięcia, bo komunikaty przerywałyby się nawzajem.
// Zasadę „rozdaj kawałki” mówi na dwóch pierwszych planszach, potem tylko ją pokazuje.
export async function fractionsVoiceFlow(browser, {attachKidsEnv, startGame, assert}) {
  const ctx = await browser.newContext({viewport: {width: 411, height: 840}});
  try {
    const page = await ctx.newPage();
    const {events} = await attachKidsEnv(page);
    await page.goto("https://kids.local/krojownia-ulamki/index.html");
    await startGame(page);
    const share = await page.evaluate(() => LINES.pl.share);
    const spoken = () => events.speaks.map(s => s.text);
    const pick = async n => {
      await page.click("#btnLevels");
      await page.locator("#levels button").nth(n - 1).click();
      await page.waitForFunction(n => level === n && !drag, n);
    };
    // Pionowe cięcie przez środek bryły dzieli ją na dwie równe połowy.
    const halve = async () => {
      const [x, y0, y1] = await page.evaluate(() => {
        const r = canvas.getBoundingClientRect(), s = stations[0];
        return [r.left + s.x, r.top + s.y - s.r * 1.3, r.top + s.y + s.r * 1.3];
      });
      const before = events.actions.filter(a => a.action === "cut").length;
      await page.mouse.move(x, y0);
      await page.mouse.down();
      await page.mouse.move(x, y1, {steps: 12});
      await page.mouse.up();
      await page.waitForFunction(() => ready());
      assert(events.actions.filter(a => a.action === "cut").length === before + 1, "Cięcie nie zostało przyjęte");
    };
    const shares = () => spoken().filter(t => t === share).length;

    // Szybkie stuknięcia w pusty róg planszy powtarzają polecenie dokładnie raz na 4,5 s
    // (tryb cięcia: po rozdzieleniu stuknięcie w tło nie trafia w tę gałąź).
    const corner = await page.evaluate(() => {
      const r = canvas.getBoundingClientRect();
      return [r.left + 12, r.bottom - 12];
    });
    const before = events.speaks.length;
    for (let k = 0; k < 4; k++) {
      await page.mouse.click(...corner);
      await page.waitForTimeout(120);
    }
    assert(events.speaks.length - before === 1, "Lektor powtarza polecenie przy każdym stuknięciu: " + spoken().slice(before).join(" | "));

    for (const [board, expected] of [[1, 1], [2, 2], [7, 2]]) {
      if (board > 1) await pick(board);
      const kind = await page.evaluate(() => !mission.goal && !mission.compare && !mission.free && (mission.n || 2) === 2 && mission.axis !== "diagonal");
      assert(kind, "Plansza " + board + " nie jest zwykłym podziałem na pół");
      await halve();
      assert(shares() === expected,
        `Plansza ${board}: „rozdaj kawałki” powiedziane ${shares()}×, oczekiwano ${expected}× (${spoken().join(" | ")})`);
      assert(await page.textContent("#message") === share, "Zasada zniknęła z ekranu po wyciszeniu lektora: " + await page.textContent("#message"));
    }

    assert(!events.pageErrors.length, events.pageErrors.join(" "));
    return "„rozdaj” 2× na 3 planszach, stuknięcia w tło = 1 komunikat";
  } finally {
    await ctx.close();
  }
}
