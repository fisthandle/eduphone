// Flow 28: Lustro kolorów (50 poz., ΔE>=40, szybkie przeciąganie, brak bieli, 3 osie symetrii, ciągłość postępu),
// migracja postępów Ułóż z klocków (16/16 -> 17/32), bramka antybanalna Klocków L21–36,
// Waga 0° + auto-kontynuacja po 6 rundach, toast/auto-przejście z ochroną lektora, finałów, nakładek i pozycji przycisków.
export async function mirrorAndPacksFlow(browser, { attachKidsEnv, startGame, assert }) {
  const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
  try {
    // 1. Lustro kolorów: ciągłość 20/20 -> 21/50, zachowanie świadomej powtórki L1, paleta ΔE>=40,
    //    szybkie przeciąganie (interpolacja), reduced-motion auto-advance, brak auto-restartu na L50 i układ 840x385.
    {
      // Świadoma powtórka L1 nie może przeskakiwać na L2. Stary zapis najpierw prowadzi do braku (L2),
      // a wybór L1 przetrwa ponowne uruchomienie.
      const replayBox = { raw: JSON.stringify({ solved: [0], curLevel: 0, maxUnlocked: 1 }) };
      const oldPage = await ctx.newPage();
      await attachKidsEnv(oldPage, { stateBox: replayBox });
      await oldPage.goto("https://kids.local/lustro-kolorow/index.html", { waitUntil: "load" });
      await startGame(oldPage);
      assert((await oldPage.textContent("#lvlLabel")).replace(/\s+/g, "") === "2/50",
        "Stary zapis z zaliczonym L1 powinien otworzyć 2/50");
      await oldPage.click("#lvlLabel");
      await oldPage.click("#lvlPicker .p-btn");
      await oldPage.waitForFunction(() => lvl === 0);
      await oldPage.close();
      const replayPage = await ctx.newPage();
      await attachKidsEnv(replayPage, { stateBox: replayBox });
      await replayPage.goto("https://kids.local/lustro-kolorow/index.html", { waitUntil: "load" });
      await startGame(replayPage);
      assert((await replayPage.textContent("#lvlLabel")).replace(/\s+/g, "") === "1/50",
        "Świadoma powtórka L1 w Lustrze powinna zostać na 1/50");
      await replayPage.close();

      // Finisz dawnego pakietu 20/20 -> otwiera 21/50 + test w prefers-reduced-motion
      const stateBox = {
        raw: JSON.stringify({
          solved: Array.from({ length: 20 }, (_, i) => i),
          curLevel: 19,
          maxUnlocked: 19
        })
      };
      const page = await ctx.newPage();
      await page.emulateMedia({ reducedMotion: "reduce" });
      const { events } = await attachKidsEnv(page, { stateBox });
      await page.goto("https://kids.local/lustro-kolorow/index.html", { waitUntil: "load" });
      await startGame(page);
      const badge = (await page.textContent("#lvlLabel")).replace(/\s+/g, "");
      assert(badge === "21/50", "Po ukończeniu starych 20 poziomów gra powinna otworzyć 21/50, jest: " + badge);

      // Sprawdź paletę (zero bieli, CIELAB ΔE76 >= 40 dla każdej pary kolorów, poprawne plansze 1..50, 3 osie)
      const audit = await page.evaluate(() => {
        function hexToLab(h) {
          h = h.replace("#", "");
          const [r, g, b] = [0, 2, 4].map((i) => {
            const v = parseInt(h.slice(i, i + 2), 16) / 255;
            return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          });
          let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
          let y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.00000;
          let z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
          const f = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
          return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z)), y];
        }
        const entries = Object.entries(C).map(([k, hex]) => [k, hexToLab(hex)]);
        const whites = entries.filter(([, lab]) => lab[3] > 0.85).map(([k]) => k);
        let minDeltaE = Infinity;
        for (let i = 0; i < entries.length; i++) {
          for (let j = i + 1; j < entries.length; j++) {
            const a = entries[i][1], b = entries[j][1];
            const de = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
            if (de < minDeltaE) minDeltaE = de;
          }
        }
        const badLevels = [];
        LEVELS.forEach((L, i) => {
          const w = L.rows[0].length;
          if (!L.rows.every((r) => r.length === w)) badLevels.push(i + 1);
          for (const ch of L.rows.join("")) if (ch !== "." && !C[ch]) badLevels.push(i + 1);
        });
        const axes = new Set(LEVELS.map((L) => L.axis));
        return { total: LEVELS.length, whites, minDeltaE, badLevels, axes: [...axes] };
      });
      assert(audit.total === 50, "Lustro kolorów powinno mieć 50 poziomów, ma: " + audit.total);
      assert(audit.whites.length === 0, "Lustro kolorów nie może mieć białego koloru: " + JSON.stringify(audit.whites));
      assert(audit.minDeltaE >= 40, "Paleta Lustra ma zbyt bliskie kolory, min ΔE=" + audit.minDeltaE.toFixed(1));
      assert(audit.badLevels.length === 0, "Nieprawidłowe plansze w Lustrze kolorów: " + JSON.stringify(audit.badLevels));
      assert(["v", "h", "q"].every((a) => audit.axes.includes(a)), "Brak osi symetrii v/h/q: " + JSON.stringify(audit.axes));

      // Niezależna konstrukcja rozwiązania z samego układu wzorca (bez odwołania do expectedCell)
      async function solveCurrentMirrorLevel(expectedLevel) {
        const beforeWins = events.levels.filter((e) => e.success).length;
        const plan = await page.evaluate(() => {
          const spec = LEVELS[lvl];
          const R = spec.rows.length, W = spec.rows[0].length;
          const steps = [];
          const zones = spec.axis === "h" ? ["b"] : spec.axis === "q" ? ["tr", "bl", "br"] : ["r"];
          for (const z of zones) {
            for (let r = 0; r < R; r++) {
              for (let c = 0; c < W; c++) {
                const sr = (z === "b" || z === "bl" || z === "br") ? R - 1 - r : r;
                const sc = (z === "r" || z === "tr" || z === "br") ? W - 1 - c : c;
                const col = spec.rows[sr][sc];
                if (col !== ".") steps.push({ col, z, r, c });
              }
            }
          }
          return steps;
        });
        let curCol = null;
        for (const s of plan) {
          if (s.col !== curCol) {
            await page.click(`.swatch[data-color="${s.col}"]`);
            curCol = s.col;
          }
          await page.click(`.tile.editable[data-z="${s.z}"][data-r="${s.r}"][data-c="${s.c}"]`);
        }
        await page.waitForSelector("#win.show", { timeout: 3000 });
        const wins = events.levels.filter((e) => e.success);
        assert(wins.length === beforeWins + 1 && wins.at(-1).level === expectedLevel,
          `Lustro kolorów L${expectedLevel} nie zaliczyło wygranej: ${JSON.stringify(wins.at(-1))}`);
      }

      // L1: test szybkiego przeciągnięcia jednym krokiem przez 4 kafelki (interpolacja odcinka) + reset
      await page.evaluate(() => loadLevel(0));
      const t0 = await page.locator('.tile.editable[data-z="r"][data-r="0"][data-c="0"]').boundingBox();
      const t3 = await page.locator('.tile.editable[data-z="r"][data-r="3"][data-c="0"]').boundingBox();
      await page.mouse.move(t0.x + t0.width / 2, t0.y + t0.height / 2);
      await page.mouse.down();
      await page.mouse.move(t3.x + t3.width / 2, t3.y + t3.height / 2, { steps: 1 });
      await page.mouse.up();
      const col0 = await page.evaluate(() => editGrids.r.map((row) => row[0]).join(""));
      assert(col0 === "RRRR", "Szybkie przeciągnięcie w Lustrze pominęło kratki: " + col0);

      await page.click("#resetBtn");
      const cleared = await page.evaluate(() => editGrids.r.every((row) => row.every((v) => v === ".")));
      assert(cleared, "Przycisk resetu w Lustrze kolorów nie wyczyścił planszy");

      // Rozwiąż L1 -> sprawdź toast + auto-przejście mimo reduced-motion (bez konfetti i bez kliknięcia ▶)
      await solveCurrentMirrorLevel(1);
      const toastLayout = await page.evaluate(() => {
        const w = document.getElementById("win");
        const b = document.getElementById("board");
        const wr = w.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        return {
          hasToast: w.classList.contains("kids-toast-win"),
          hasBar: !!w.querySelector(".kids-auto-bar"),
          boardVisibleAbove: wr.top >= br.bottom - 2,
          active: window.KidsAutoAdvance?.isActive?.() === true
        };
      });
      assert(toastLayout.hasToast && toastLayout.hasBar && toastLayout.boardVisibleAbove && toastLayout.active,
        "Toast sukcesu (reduced-motion) powinien odsłaniać całą planszę i uzbroić auto-przejście: " + JSON.stringify(toastLayout));
      // Chwila oddechu: strzałki nie widać, a stukanie w nią i w kartę nie skraca odliczania 1,8 s
      const rest = await page.evaluate(() => {
        const b = document.getElementById("nextBtn");
        const r = document.getElementById("win").getBoundingClientRect();
        return { ms: window.KidsAutoAdvance.delayMs, clip: getComputedStyle(b).clipPath, x: r.x + r.width / 2, y: r.y + r.height / 2 };
      });
      assert(rest.ms === 1800 && rest.clip.startsWith("inset(100%"), "W odliczaniu widać strzałkę lub zły czas: " + JSON.stringify(rest));
      for (let i = 0; i < 4; i++) await page.mouse.click(rest.x, rest.y);
      assert(await page.evaluate(() => {
        document.getElementById("nextBtn").click();
        return lvl === 0 && window.KidsAutoAdvance.isActive();
      }), "Stukanie w kartę wygranej przyspieszyło przejście");
      // L1–20 są zaliczone, więc po powtórce L1 gra omija je i otwiera 21.
      await page.waitForFunction(() => lvl === 20 && !document.getElementById("win").classList.contains("show"), null, { timeout: 6500 });

      // L31 (oś pozioma) — otwarcie wyboru poziomów anuluje auto-przejście
      await page.evaluate(() => loadLevel(30));
      await solveCurrentMirrorLevel(31);
      await page.click("#lvlLabel");
      await page.waitForSelector(".picker.show");
      assert(await page.evaluate(() => window.KidsAutoAdvance?.isActive?.() === false),
        "Otwarcie wyboru poziomów powinno anulować auto-przejście");
      await page.click("#lvlPickerClose");

      // L41 (kalejdoskop 4-stronny)
      await page.evaluate(() => loadLevel(40));
      await solveCurrentMirrorLevel(41);

      // L50: 3 rozdzielczości + po wygranej na 840x385 toast NIE zasłania planszy i NIE auto-restartuje finału (↺)
      // Finał kończy pakiet dopiero po uzupełnieniu wszystkich wcześniejszych plansz.
      await page.evaluate(() => { for (let i = 0; i < 49; i++) if (!state.solved.includes(i)) state.solved.push(i); loadLevel(49); });
      for (const vp of [{ width: 360, height: 740 }, { width: 411, height: 840 }, { width: 840, height: 385 }]) {
        await page.setViewportSize(vp);
        await page.waitForTimeout(100);
        const fit = await page.evaluate(() => {
          const b = document.getElementById("board").getBoundingClientRect();
          const tile = document.querySelector(".tile.editable").getBoundingClientRect();
          return {
            ok: b.right <= window.innerWidth + 1 && b.bottom <= window.innerHeight + 1 && tile.width >= 24,
            w: b.right, h: b.bottom, vw: window.innerWidth, vh: window.innerHeight, tw: tile.width
          };
        });
        assert(fit.ok, `Lustro kolorów L50 wychodzi poza ekran ${vp.width}x${vp.height}: ${JSON.stringify(fit)}`);
      }
      await solveCurrentMirrorLevel(50);
      const finalCheck = await page.evaluate(() => {
        const w = document.getElementById("win").getBoundingClientRect();
        const b = document.getElementById("board").getBoundingClientRect();
        return {
          txt: document.getElementById("nextBtn").textContent.trim(),
          active: window.KidsAutoAdvance?.isActive?.(),
          noOverlapLandscape: w.left >= b.right - 6 || w.top >= b.bottom - 2
        };
      });
      assert(finalCheck.txt === "↺" && !finalCheck.active && finalCheck.noOverlapLandscape,
        "Finał L50 w poziomie nie powinien zasłaniać planszy ani auto-restartować: " + JSON.stringify(finalCheck));
      assert(events.pageErrors.length === 0, "Błędy JS w Lustrze kolorów: " + events.pageErrors.join("; "));
      await page.close();
    }

    // 2. Ułóż z klocków: migracja starego zapisu 16/16 (w tym 5 przekolorowanych plansz) -> 16/32 i start na 17/32,
    //    zero białych klocków, blokada ↻ po wygranej, brak powrotu auto-przejścia pod #voiceIntro.
    {
      const legacy16Keys = [
        ".A./BBB/CCC:ryb",
        "AAAA/B..C/B..C:ybb",
        "..A../.BBB./CCDDD/..E..:ygggn",
        ".AA../.BBC./DDDEE/.F.G.:rttrrkk",
        "AAABB/AACBB/..C../..D../..D..:bkyy",
        ".A.B./.ACB./..D.E/FFDEE/..D..:rprggg",
        "...A.../.B.A.C./DBBECCF/..GEH../..GGH..:ybbrbrbr",
        "...AB../C..ADEF/CGGHHH./.I..J../.I..J..:nonkoktonn",
        "AA.B.CC/ADEBFGC/.DEHFG./.IIHJJ.:pkpyttybvv",
        "AAABBCC/D..E..F/D..E..F/G..H.II/..JHK../.LLLKK.:oyykykrybyby",
        "...A.../..BAC../..DEF../..DGF../.HIIIJ./.H.K.J./..LLL..:rrrwbwwrtroy",
        "AAA..B./CDF..E./CDFGGGH/IIJJJHH/KKKLLLM/.N.O.P.:rkbtbbooyybbbkkk",
        "...AA../..BC.../.DBCE../FDBCEG./...H.../IIIJJJJ/.KKLLL.:rybwyoybnnoo",
        "...A.../..BBB../..CDE../..FFF../GHHHIIJ/GKKKLLJ/..M.N..:ybkykowttwbbkk",
        "A.B.C.D/AEBFCGD/HHHIIII/J.KKK.L/JMM.NNL/JOO.PPL:rrrryyybbbwbyyvv",
        "A.....B/ACCDDDB/EEFGHII/JEKKKIL/JMMNNNL/.MMNNN./.OO.PP.:nnnnwkykwntnooyy"
      ];
      const page = await ctx.newPage();
      const { events } = await attachKidsEnv(page, {
        stateBox: {
          raw: JSON.stringify({
            courseSig: "legacy16",
            solved: Array.from({ length: 16 }, (_, i) => i),
            solvedKeys: legacy16Keys,
            curLevel: 15,
            maxUnlocked: 15
          })
        }
      });
      await page.goto("https://kids.local/uloz-obrazek/index.html", { waitUntil: "load" });
      await startGame(page);
      const mig = await page.evaluate(() => {
        function lumHex(h) {
          h = h.replace("#", "");
          const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
            .map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          return 0.2126 * r + 0.7152 * g + 0.7152 * 0 + 0.0722 * b;
        }
        const whites = Object.entries(PAINT).filter(([, hex]) => lumHex(hex) > 0.85);
        return {
          total: LEVELS.length,
          solvedLen: state.solved.length,
          curLevel: lvl,
          badge: document.getElementById("lvlLabel").textContent.replace(/\s+/g, ""),
          whites
        };
      });
      assert(mig.total === 36 && mig.solvedLen === 16 && mig.curLevel === 32 && mig.badge === "5/36",
        "Migracja 16/16 w Ułóż z klocków powinna zachować 16 zaliczeń i otworzyć pierwszy dołożony obrazek 5/36: " + JSON.stringify(mig));
      assert(mig.whites.length === 0, "Ułóż z klocków nie może mieć białego klocka: " + JSON.stringify(mig.whites));

      // Rozwiąż L5 (z obrotem), sprawdź że po wygranej ↻ jest zablokowany, a #voiceIntro nie wznawia auto-przejścia
      await page.evaluate(() => {
        loadLevel(4);
        pieces.forEach((p, idx) => { Object.assign(p, model[idx]); });
        selected = pieces[pieces.length - 1];
        render();
      });
      await page.click("#checkBtn");
      await page.waitForSelector("#win:not([hidden])");
      assert(await page.isDisabled("#rotateBtn"), "Po wygranej w Ułóż z klocków przycisk ↻ musi być wyłączony");
      await page.click("#helpBtn");
      await page.waitForSelector("#voiceIntro:not([hidden])");
      await page.waitForTimeout(550);
      await page.locator("#legend button").first().click();
      await page.waitForTimeout(100);
      assert(await page.evaluate(() => window.KidsAutoAdvance?.isActive?.() === false),
        "Dotknięcie legendy w #voiceIntro nie może wznawiać auto-przejścia pod pomocą");
      await page.click("#vPlayBtn");
      assert(events.pageErrors.length === 0, "Błędy JS w Ułóż z klocków: " + events.pageErrors.join("; "));
      await page.close();
    }

    // 3. Słówka EN + Wyjedź autkiem kontrast
    {
      const page = await ctx.newPage();
      const { events } = await attachKidsEnv(page);
      await page.goto("https://kids.local/slowka-mario/index.html", { waitUntil: "load" });
      await startGame(page);
      const html = await page.evaluate(() => picture("white"));
      assert(html.includes("<svg") && html.includes("#4B6984") && !html.includes("⚪"),
        "Karta 'white' w Słówkach EN powinna mieć kontrastowe SVG: " + html);
      assert(events.pageErrors.length === 0, "Błędy JS w Słówkach EN: " + events.pageErrors.join("; "));
      await page.close();

      const carPage = await ctx.newPage();
      const carEnv = await attachKidsEnv(carPage);
      await carPage.goto("https://kids.local/wyjedz-autkiem/index.html", { waitUntil: "load" });
      await startGame(carPage);
      const redObstacles = await carPage.evaluate(() =>
        VEH_THEMES.filter((t) => {
          const h = t.body.replace("#", "");
          const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
          return r > 150 && g < 90 && b < 90;
        })
      );
      assert(redObstacles.length === 0, "Wyjedź autkiem nie może mieć czerwonej przeszkody: " + JSON.stringify(redObstacles));
      assert(carEnv.events.pageErrors.length === 0, "Błędy JS w Wyjedź autkiem");
      await carPage.close();
    }

    // 4. Rozszerzone pakiety 36-poziomowe: Woda (6x6 >=52px), Szachy, Klocki (bramka antybanalna 0/16), Rury (limit 12000), Skarb (pan-y + solver)
    for (const check of [
      {
        id: "doprowadz-wode",
        verify: () => {
          if (LEVELS.length !== 36) return "len=" + LEVELS.length;
          for (let i = 0; i < LEVELS.length; i++) {
            if (LEVELS[i].w > 6) return "too_wide:" + (i + 1);
            if (bfs(LEVELS[i]).win) return "already_won:" + (i + 1);
            const copy = LEVELS[i].cells.map((c) => ({ ...c, turns: 0 }));
            if (!bfs({ ...LEVELS[i], cells: copy }).win) return "unsolvable:" + (i + 1);
          }
          loadLevel(35);
          return "ok";
        }
      },
      {
        id: "szachy-mario",
        verify: () => {
          if (LEVELS.length !== 121) return "len=" + LEVELS.length;
          for (let i = 24; i < LEVELS.length; i++) {
            const sol = solution(LEVELS[i], start(LEVELS[i]));
            if (!sol) return "unsolvable:" + (i + 1);
          }
          loadLevel(35);
          return "ok";
        }
      },
      {
        id: "klocki-mario",
        verify: () => {
          if (LEVELS.length !== 46) return "len=" + LEVELS.length;
          for (const i of CHAPTERS.slice(2).flat()) { // dwa pierwsze rozdziały to rozgrzewka bez oceny
            loadLevel(i);
            if (!solveRemaining()) return "unsolvable:" + (i + 1);
            // Bramka antybanalna: zachłanny bot (kolejne klocki w pierwsze wolne pole bez obrotu) musi przegrać dla każdego turns=0..3
            for (let turns = 0; turns < 4; turns++) {
              const g = Array.from({ length: cur.rows }, () => Array(cur.cols).fill(-1));
              const pcs = cur.pieces.map((cells) => {
                let c = normalize(cells);
                for (let t = 0; t < turns; t++) c = rotateCW(c);
                return c;
              });
              let ok = true;
              for (let p = 0; p < pcs.length; p++) {
                let placed = false;
                outer: for (let r = 0; r < cur.rows; r++) {
                  for (let c = 0; c < cur.cols; c++) {
                    if (g[r][c] !== -1) continue;
                    for (const [dr, dc] of pcs[p]) {
                      const r0 = r - dr, c0 = c - dc;
                      if (pcs[p].every(([ar, ac]) => r0 + ar >= 0 && r0 + ar < cur.rows && c0 + ac >= 0 && c0 + ac < cur.cols && g[r0 + ar][c0 + ac] === -1)) {
                        for (const [ar, ac] of pcs[p]) g[r0 + ar][c0 + ac] = p;
                        placed = true;
                        break outer;
                      }
                    }
                    break outer;
                  }
                }
                if (!placed) { ok = false; break; }
              }
              if (ok) return "bot_won_L" + (i + 1) + "_t" + turns;
            }
          }
          return "ok";
        }
      },
      {
        id: "wieza-rur",
        verify: () => {
          for (let i = 0; i < LEVELS.length; i++) {
            loadLevel(i);
            const sol = solveBFS(tubes, 12000);
            if (!sol || sol.capped || !sol.first) return "unsolvable_12k:" + (i + 1);
          }
          return "ok";
        }
      },
      {
        id: "skarb-mario",
        verify: () => {
          if (LEVELS.length !== 40) return "len=" + LEVELS.length;
          for (let i = 20; i < LEVELS.length; i++) {
            loadLevel(i);
            if (!isCurrentStateSolvable()) return "unsolvable:" + (i + 1);
          }
          document.getElementById("lvlLabel").click();
          const grid = document.querySelector(".picker-grid");
          const ta = grid ? getComputedStyle(grid).touchAction : "missing";
          const count = grid ? grid.querySelectorAll("button").length : 0;
          if (!ta.includes("pan-y") || count !== 40) return "picker_bad:" + ta + ":" + count;
          return "ok";
        }
      }
    ]) {
      const page = await ctx.newPage();
      const { events } = await attachKidsEnv(page);
      await page.goto(`https://kids.local/${check.id}/index.html`, { waitUntil: "load" });
      await startGame(page);
      const verdict = await page.evaluate(check.verify);
      assert(verdict === "ok", `${check.id} weryfikacja pakietu 36 poziomów nie powiodła się: ${verdict}`);
      assert(events.pageErrors.length === 0, `${check.id} błędy JS: ${events.pageErrors.join("; ")}`);
      await page.close();
    }

    // 5. Waga z klockami (L4): przed Sprawdź pochylona na zapadce, po poprawnym Sprawdź prostuje się dokładnie do 0°.
    {
      const page = await ctx.newPage();
      const { events } = await attachKidsEnv(page, { stateBox: { raw: JSON.stringify({ manualLevel: 4, variants: { 4: 0 } }) } });
      await page.goto("https://kids.local/waga-z-klockami/index.html", { waitUntil: "load" });
      await startGame(page);
      const before = await page.evaluate(() => ({ level, angle, targetAngle, visualGoal }));
      assert(before.level === 4 && before.targetAngle === 0 && before.angle < -0.5,
        "Waga L4 przed Sprawdź powinna spoczywać pochylona na zapadce: " + JSON.stringify(before));
      const pick = await page.evaluate(() => {
        const target = task.left.reduce((a, b) => a + b, 0) - task.base;
        for (let m = 1; m < (1 << choices.length); m++) {
          const idx = choices.map((_, i) => i).filter((i) => m & (1 << i));
          if (idx.reduce((s, i) => s + choices[i], 0) === target) return idx;
        }
      });
      for (const i of pick) await page.locator("#tray .tile").nth(i).click();
      const heldAfterPlace = await page.evaluate(() => ({ angle, targetAngle, solved }));
      assert(heldAfterPlace.targetAngle === 0 && !heldAfterPlace.solved && heldAfterPlace.angle < -0.5,
        "Dołożenie klocków przed Sprawdź nie może zdradzać ani prostować wagi: " + JSON.stringify(heldAfterPlace));
      await page.click("#weighBtn");
      await page.waitForSelector("#status.ok");
      await page.waitForFunction(() => angle === 0 && velocity === 0, null, { timeout: 1900 });
      const leveled = await page.evaluate(() => ({ angle, targetAngle, visualGoal, solved }));
      assert(leveled.solved && leveled.targetAngle === 0 && leveled.angle === 0,
        "Po poprawnym Sprawdź waga powinna zatrzymać się dokładnie na 0°: " + JSON.stringify(leveled));
      assert(events.pageErrors.length === 0, "Błędy JS w Wadze z klockami: " + events.pageErrors.join("; "));
      await page.close();
    }

    // 6. Auto-przejście inline (Woda do kwiatka L1) + geometria przycisków position:absolute w Czytaniu i Pociągu
    {
      const page = await ctx.newPage();
      const { events } = await attachKidsEnv(page);
      await page.goto("https://kids.local/doprowadz-wode/index.html", { waitUntil: "load" });
      await startGame(page);
      const taps = await page.evaluate(() => {
        const res = [];
        const btns = [...document.querySelectorAll("#tiles button")];
        board.cells.forEach((c, idx) => {
          const r = Math.floor(idx / board.w) + 1, col = (idx % board.w) + 1;
          const bIdx = btns.findIndex((b) => (b.ariaLabel || "").endsWith(`rząd ${r}, kolumna ${col}`));
          const need = (4 - (c.turns & 3)) % 4;
          if (bIdx >= 0 && need) res.push({ bIdx, need });
        });
        return res;
      });
      for (const t of taps) {
        for (let k = 0; k < t.need; k++) await page.locator("#tiles button").nth(t.bIdx).click();
      }
      await page.waitForSelector("#nextBtn:not([hidden])", { timeout: 3000 });
      assert(await page.evaluate(() => window.KidsAutoAdvance?.isActive?.() === true),
        "Woda do kwiatka powinna uruchomić płynne auto-przejście");
      const nextBox = await page.locator("#nextBtn").boundingBox();
      for (let i = 0; i < 4; i++) await page.mouse.click(nextBox.x + nextBox.width / 2, nextBox.y + nextBox.height / 2);
      assert(await page.evaluate(() => lvl === 0 && window.KidsAutoAdvance.isActive() &&
        getComputedStyle(document.getElementById("nextBtn")).color === "rgba(0, 0, 0, 0)"),
        "Stukanie w Dalej w Wodzie do kwiatka przyspieszyło przejście lub widać napis");
      await page.waitForFunction(() => lvl === 1, null, { timeout: 6500 });
      assert(events.pageErrors.length === 0, "Błędy JS w Wodzie do kwiatka: " + events.pageErrors.join("; "));
      await page.close();

      // Sprawdź że .kids-auto-btn nie zrywa position:absolute na przyciskach Dalej w Czytaniu i Pociągu
      for (const [id, sel] of [["czytanie-przygoda", "#next"], ["pociag-glosek", "#action"]]) {
        const p = await ctx.newPage();
        await attachKidsEnv(p);
        await p.goto(`https://kids.local/${id}/index.html`, { waitUntil: "load" });
        await startGame(p);
        const geom = await p.evaluate((s) => {
          const b = document.querySelector(s);
          b.hidden = false;
          b.textContent = "Dalej ▶";
          b.classList.add("kids-auto-btn");
          const cs = getComputedStyle(b);
          const r = b.getBoundingClientRect();
          const m = document.querySelector("main").getBoundingClientRect();
          return { pos: cs.position, h: r.height, top: r.top, bottom: r.bottom, mainBottom: m.bottom };
        }, sel);
        assert(geom.pos === "absolute" && geom.h >= 44 && geom.bottom <= geom.mainBottom + 2,
          `${id} przycisk ${sel} z .kids-auto-btn wypadł poza ekran: ${JSON.stringify(geom)}`);
        await p.close();
      }
    }

    return "Lustro 50 poz. (ΔE>=40, drag, toast+auto, reduced-motion), Ułóż migracja 16->17/32, Klocki bot 0/16, Waga 0°, inline & abs-btn OK";
  } finally {
    await ctx.close();
  }
}
