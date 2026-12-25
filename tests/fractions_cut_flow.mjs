// Krojownia: okrągłe przysmaki kroimy od środka, a nóż zatrzaskuje się według mianownika zadania.
// Dawniej na pizzy 2/3 cięcia wpadały w 45°, a z ósemek nie da się złożyć 2/3.
// Każdy zmieniony poziom rozwiązujemy realnymi gestami: cięcie, przełączenie łapki, przeniesienie.
import {gentleCurve} from "./curve.mjs";
export async function fractionsCutFlow(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const ctx = await browser.newContext({viewport: {width: 411, height: 840}});
  try {
    // Zapis sprzed zmiany: gra stoi na pizzy 2/3 (zadanie 10), a obie żarówki są na niej zużyte.
    // Przed 2/3 są teraz łagodniejsze formy: ćwiartka (21) i 3/4 (11), a potem sama jedna trzecia (22 i 23).
    const stateBox = {raw: JSON.stringify({hints: {10: 2}, done: [1, 2, 3, 4, 5, 6, 7, 8, 9], level: 10})};
    const page = await ctx.newPage();
    const {events} = await attachKidsEnv(page, {stateBox});
    await page.goto("https://kids.local/krojownia-ulamki/index.html");
    await startGame(page);
    const at = await page.evaluate(() => ({level, goal: mission.goal, kind, hints, label: $("btnLevels").textContent}));
    assert(at.level === 21 && at.goal === 1/4 && at.kind === "cake" && at.hints === 0 && at.label.includes("10/"),
      "Stary zapis nie wraca do formy 1/4 jako krok 10: " + JSON.stringify(at));

    // Krzywa: ile równych części trzeba ukroić i co jeszcze jest nowe, widać w danych zadania.
    const course = await page.evaluate(() => ({chapters: CHAPTERS, tasks: levels}));
    const parts = ({n, goal}) => n || [2, 3, 4].find(d => Math.abs(goal * d - Math.round(goal * d)) < 1e-6);
    // Porcji 2/3 i 3/5 nie da się porównać ani po liczbie kawałków, ani po ich wielkości. 3/4 i 1/2 da się: połowa to dwie ćwiartki.
    const unlike = ([[a, b], [c, d]]) => a !== c && b % d && d % b;
    gentleCurve(assert, "krojownia", course.chapters, {
      uses: id => {
        const task = course.tasks[id], form = !!task.goal, few = !task.compare && parts(task);
        return [few === 4 && "ćwiartki", few === 3 && "trzecie części", task.axis && "połowa innego kształtu", form && "forma",
          form && few === 3 && "trzecie części w formie", task.compare && "porównanie", task.compare && unlike(task.compare) && "różna liczba i wielkość kawałków",
          task.double && "dwa torty"];
      },
      // Tu dwie plansze wystarczają: dziecko dzieli wciąż tak samo, tylko na inną liczbę misiów albo inny kształt połówki.
      // Dwa torty to finał: każdy dzieli się tak jak jeden.
      fewer: {"ćwiartki": 2, "trzecie części": 2, "połowa innego kształtu": 2, "dwa torty": 1}
    });

    // Przyciski wyboru pokazują kroki, więc szukamy przycisku po numerze zadania.
    const pick = async id => {
      await page.click("#btnLevels");
      await page.locator("#levels button").nth(await page.evaluate(id => stepOf(id) - 1, id)).click();
      await page.waitForFunction(id => level === id && !drag, id);
    };
    const geo = (id, deg, from, to) => page.evaluate(([id, deg, from, to]) => {
      const r = canvas.getBoundingClientRect(), s = stations[id], t = deg * Math.PI / 180;
      const p = k => [r.left + s.x + Math.cos(t) * s.r * k, r.top + s.y + Math.sin(t) * s.r * k];
      return [p(from), p(to)];
    }, [id, deg, from, to]);
    const stroke = async ([[x0, y0], [x1, y1]]) => {
      await page.mouse.move(x0, y0);
      await page.mouse.down();
      await page.mouse.move(x1, y1, {steps: 14});
      await page.mouse.up();
    };
    // Od środka do brzegu (jedno cięcie) albo przez środek (dwa cięcia naraz).
    const ray = (deg, id = 0) => geo(id, deg, 0.05, 0.95).then(stroke);
    const across = (deg, id = 0) => geo(id, deg, -0.95, 0.95).then(stroke);
    const values = () => page.evaluate(() => pieces.filter(p => p.plate < 0).map(p => +p.value.toFixed(4)).sort());
    // Przenosi łapką pierwszy kawałek o danej wielkości na talerz lub do formy.
    const serve = async (value, plate = 0) => {
      const [from, to] = await page.evaluate(([value, plate]) => {
        const r = canvas.getBoundingClientRect();
        const p = pieces.find(q => q.plate < 0 && Math.abs(q.value - value) < 0.01);
        if (!p) return [null, null];
        const c = toScreen(add(p.center, p.offset), p.id);
        return [[r.left + c.x, r.top + c.y], [r.left + plates[plate].x, r.top + plates[plate].y]];
      }, [value, plate]);
      assert(from, `Brak kawałka ${value} do przeniesienia (${await values()})`);
      await stroke([from, to]);
    };
    const toMove = async () => {
      if (await page.evaluate(() => mode !== "move")) await page.click("#move");
    };
    const won = async n => {
      await page.waitForFunction(() => won, null, {timeout: 3000}).catch(() => {});
      const last = events.levels.at(-1);
      assert(await page.evaluate(() => won) && last?.level === n && last.success,
        `Poziom ${n} nie zaliczony (${await values()})`);
    };

    // Ćwiartka formy: z tortu wystarczy jeden kawałek, reszta zostaje na desce.
    await across(0); await across(90);
    await toMove();
    await serve(0.25);
    await won(21);
    await goNext(page, "#btnNext");
    assert(await page.evaluate(() => level === 11 && !won), "Po ćwiartce powinny być trzy czwarte");

    // L11 tort 3/4: odłożona połowa zostaje w formie, gdy kroimy dalej.
    await across(0);
    await toMove();
    await serve(0.5);
    await page.click("#cut");
    await ray(-90);
    assert((await values()).join() === "0.25,0.25", "Cięcie po odłożeniu porcji ruszyło kawałek w formie");
    await toMove();
    await serve(0.25);
    await won(11);
    // L15 dopełnij ćwiartkę do całości.
    await goNext(page, "#btnNext");
    assert(await page.evaluate(() => level === 15 && !won), "Po trzech czwartych powinno być dopełnianie do całości");
    await across(0); await across(90);
    await toMove();
    for (let i = 0; i < 3; i++) await serve(0.25);
    await won(15);
    // Trzecie części w formie: najpierw brakuje jednej, potem jest tylko jedna, a na końcu dwie (pizza 2/3, zadanie 10).
    for (const id of [22, 23]) {
      await goNext(page, "#btnNext");
      assert(await page.evaluate(id => level === id && !won, id), "Przed pizzą 2/3 brakuje zadania " + id);
      await ray(-90); await ray(30);
      await toMove();
      await serve(1/3);
      await won(id);
    }
    await goNext(page, "#btnNext");
    await page.waitForFunction(() => level === 10 && !won);
    assert(await page.evaluate(() => hints === 2), "Zużyte żarówki na 2/3 się odnowiły");

    // L10 pizza 2/3: dawna pułapka — drugie cięcie pod 45° wpada w 60°, nigdy w ósemki.
    await ray(-90);
    await ray(-45);
    const sixths = await values();
    assert(sixths.join() === "0.1667,0.8333",
      "Cięcie pod 45° nadal tworzy ósemki: " + sixths);
    await page.click("#btnReset");
    // Rozwiązanie przez trzecie części.
    await ray(-90); await ray(30); await ray(150);
    const thirds = await values();
    assert(thirds.length === 3 && thirds.every(v => Math.abs(v - 1/3) < 0.01), "Trzy cięcia od środka nie dały trzecich: " + thirds);
    await toMove();
    await serve(1/3); await serve(1/3);
    await won(10);
    // Najpierw łagodne porównania z częścią znaną z krojenia, dopiero po nich 2/3 i 3/5 (zadanie 12).
    // Przegrywa ten, kto wybiera po większej cyfrze w napisie albo po liczbie kawałków na torcie.
    for (const [id, small, big, slices] of [[18, 1/4, 1/2, 1], [19, 1/4, 1/3, 1], [20, 1/2, 1/4, 3]]) {
      await goNext(page, "#btnNext");
      const now = await page.evaluate(() => level);
      assert(now === id, `Po poprzednim zadaniu powinno być ${id}, jest ${now}`);
      await serve(small);
      await page.click("#check");
      assert(await page.evaluate(() => !won && mistakes === 1), `Zadanie ${id}: mniejsza porcja została uznana`);
      await page.click("#btnReset");
      for (let i = 0; i < slices; i++) await serve(big);
      await page.click("#check");
      await won(id);
    }
    await goNext(page, "#btnNext");
    assert(await page.evaluate(() => level === 12), "Po łatwych porównaniach powinno być 2/3 i 3/5");
    // Każde poprawne rozwiązanie się liczy: połowa i szóstka też dają 2/3.
    await pick(10);
    await across(-90); await ray(-30);
    await toMove();
    await serve(0.5); await serve(1/6);
    await won(10);

    // Podpowiedź po odłożeniu połowy wskazuje cięcie w kawałku na desce, które pozwala dopełnić formę.
    await pick(11);
    await across(0);
    await toMove();
    await serve(0.5);
    // Łapka nadal w ręce: podpowiedź z linią sama podaje nóż.
    await page.click("#btnHint");
    assert(await page.evaluate(() => mode === "cut"), "Podpowiedź z linią zostawiła łapkę");
    const guided = await page.evaluate(() => guide?.a && !!cutAt(pieces, raysOf(0), 0, angle(guide.b)) && Math.round(angle(guide.b) * 180 / Math.PI));
    assert(typeof guided === "number" && Math.abs(Math.abs(guided) - 90) < 1, "Podpowiedź nie wskazuje cięcia na desce: " + guided);
    await ray(guided);
    await toMove();
    await serve(0.25);
    await won(11);

    // L2 pizza na pół: jedno pociągnięcie przez środek.
    await pick(2);
    await across(-90);
    await serve(0.5, 0); await serve(0.5, 1);
    await won(2);
    // Ćwiartki też są dobre dla dwóch misiów (po dwie): podpowiedź wskazuje talerze, nie cofanie.
    await pick(2);
    await across(-90);
    await page.click("#cut");
    await across(0);
    await page.click("#btnHint");
    assert(await page.evaluate(() => guide?.plate && pieces.length === 4), "Podpowiedź każe cofnąć poprawne ćwiartki");
    // L5 deska na trzy: po cięciu na pół podpowiedź każe cofnąć, zamiast prowadzić do nierównych kawałków.
    await pick(5);
    await stroke(await geo(0, 90, -0.95, 0.95));
    await page.click("#btnHint");
    assert(await page.evaluate(() => guide?.undo), "Po połowie deski na trzech misiach podpowiedź nie każe cofnąć");
    // L4 tort na ćwiartki.
    await pick(4);
    await across(0); await across(90);
    for (let i = 0; i < 4; i++) await serve(0.25, i);
    await won(4);
    // L6 tort na trzy: ponowne cięcie w ten sam szew nie jest błędem, średnica każe cofnąć.
    await pick(6);
    await ray(-90);
    const spoken = events.speaks.length;
    await ray(-90);
    assert(await page.evaluate(() => mistakes === 0 && pieces.length === 1) && events.speaks.length === spoken,
      "Cięcie w istniejący szew liczy się jako błąd albo uruchamia lektora");
    await across(-90);
    await page.click("#btnHint");
    assert(await page.evaluate(() => guide?.undo), "Po średnicy na trzech misiach podpowiedź nie każe cofnąć");
    await page.click("#btnReset");
    await ray(-90); await ray(30); await ray(150);
    for (let i = 0; i < 3; i++) await serve(1/3, i);
    await won(6);
    // Cięcie, które nie zaczyna się w środku ani przez niego nie przechodzi, tylko przypomina zasadę.
    await pick(6);
    const before = events.actions.filter(a => a.action === "cut").length;
    await stroke(await geo(0, 0, 0.55, 0.95).then(([a]) => [a, [a[0], a[1] + 120]]));
    assert(events.actions.filter(a => a.action === "cut").length === before, "Cięcie z boku tortu zostało przyjęte");
    // L7 kwadrat: krzywe pociągnięcie pod 20° zatrzaskuje się na prostym cięciu.
    await pick(7);
    await stroke(await geo(0, 20, -0.95, 0.95));
    const flat = await page.evaluate(() => {
      const ps = pieces.flatMap(p => p.edges.map(e => e.a)), h = Math.max(...ps.map(q => Math.abs(q.y)));
      return pieces.length === 2 && ps.every(q => Math.abs(q.y) < 1e-6 || Math.abs(Math.abs(q.y) - h) < 1e-6)
        && ps.some(q => Math.abs(q.y) < 1e-6 && Math.abs(Math.abs(q.x) - h) < 1e-6);
    });
    assert(flat, "Cięcie pod 20° nie zatrzasnęło się na poziomie");
    // L9 połowa formy: pierwsza podpowiedź to średnica, więc jeden ruch po linii daje dwie połowy.
    await pick(9);
    await page.click("#btnHint");
    const line = await page.evaluate(() => {
      const r = canvas.getBoundingClientRect(), a = toScreen(guide.a, 0), b = toScreen(guide.b, 0);
      return [[r.left + a.x, r.top + a.y], [r.left + b.x, r.top + b.y]];
    });
    await stroke(line);
    assert((await values()).join() === "0.5,0.5", "Podpowiedź na L9 nie dała dwóch połówek");
    await page.click("#btnReset");
    await across(0);
    await toMove();
    await serve(0.5);
    await won(9);
    // L16 dwa torty, cztery misie: każdy tort ma własne cięcia.
    await pick(16);
    await across(-90, 0); await across(-90, 1);
    for (let i = 0; i < 4; i++) await serve(0.5, i);
    await won(16);

    assert(!events.pageErrors.length, events.pageErrors.join(" "));
    // Wolna Krojownia wybrana świadomie wraca po ponownym uruchomieniu.
    const free = await ctx.newPage();
    await attachKidsEnv(free, {stateBox: {raw: JSON.stringify({done: Array.from({length: 23}, (_, i) => i + 1), level: 17})}});
    await free.goto("https://kids.local/krojownia-ulamki/index.html");
    await startGame(free);
    assert(await free.evaluate(() => level === 17), "Wznowienie zgubiło Wolną Krojownię");
    return "stary zapis → 1/4, kolejność 21→11→15→22→23→10→18→19→20→12, pułapka 45°, 2/3 na dwa sposoby, podpowiedzi, zatrzaski, wznowienie L17, poziomy 2, 4, 6, 7, 9, 10, 11, 15, 16";
  } finally {
    await ctx.close();
  }
}
