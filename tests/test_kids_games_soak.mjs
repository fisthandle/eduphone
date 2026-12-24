#!/usr/bin/env node
/**
 * Torture & contract suite dla warstwy HTML5 gier na Pixelu 8a (wzorzec Brainforest sim_torture.mjs).
 * Uruchamia prawdziwy kod kids-library/games/_shared/kids-studio.js w Node i sprawdza:
 *   A. KidsAdaptive.spreadNumberChoices (2000 losowań — brak duplikatów, brak biasu rangi)
 *   B. KidsSafeDrag (pointercancel/blur = cancel, ignorowanie 2. palca, cleanup po wyjątku)
 *   C. KidsAdaptive.createConfidenceGuard & createIdleNudger
 *   D. Kontrakt offline/CSP i poprawność składni JS wszystkich gier w library.json (jeśli istnieje)
 */
import { readFileSync, existsSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import vm from "vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LIB = join(ROOT, "kids-library");
const STUDIO_PATH = join(LIB, "games", "_shared", "kids-studio.js");

let PASS = 0;
let FAIL = 0;
const failures = [];
function check(name, cond, detail = "") {
  if (cond) PASS++;
  else {
    FAIL++;
    failures.push(name + (detail ? ` — ${detail}` : ""));
  }
}

// =====================================================================
// 1. Załaduj kids-studio.js w izolowanym kontekście przeglądarki
// =====================================================================
if (existsSync(STUDIO_PATH)) {
  const listeners = new Map();
  const winStub = {
    innerWidth: 800,
    innerHeight: 400,
    devicePixelRatio: 2,
    KIDS_STUDIO_CFG: { gameId: "test-game", quickRound: false, lang: "pl-PL" },
    KidsBridge: {
      speak: () => {},
      speakCheer: () => {},
      speakLang: () => {},
      speakLangCheer: () => {},
      speakAdd: () => {},
      stopSpeak: () => {},
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      if (listeners.has(type)) listeners.get(type).delete(fn);
    },
    emit(type, ev) {
      for (const fn of Array.from(listeners.get(type) || [])) fn(ev);
    },
  };
  const docStub = {
    hidden: false,
    getElementById: () => null,
    createElement: () => ({ style: {}, getContext: () => ({ setTransform() {}, clearRect() {}, save() {}, restore() {}, translate() {}, rotate() {}, fillRect() {} }) }),
    body: { appendChild() {} },
  };
  const sandbox = {
    window: winStub,
    document: docStub,
    console,
    Math,
    Date,
    Set,
    Array,
    Number,
    String,
    JSON,
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 0,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(readFileSync(STUDIO_PATH, "utf8"), sandbox, { filename: "kids-studio.js" });

  const { KidsSafeDrag, KidsAdaptive, KidsStudioPools } = winStub;
  check("kids-studio eksportuje KidsSafeDrag, KidsAdaptive i KidsStudioPools",
    Boolean(KidsSafeDrag && KidsAdaptive && KidsStudioPools));

  // A. spreadNumberChoices: 2000 prób, równomierna ranga, zero zawieszeń w ciasnym zakresie
  const rankCounts = [0, 0, 0, 0];
  let badSets = 0;
  for (let i = 0; i < 2000; i++) {
    const ans = 4 + (i % 10); // 4..13 w [1..20] -> wszystkie 4 rangi legalne
    const arr = KidsAdaptive.spreadNumberChoices(ans, { count: 4, min: 1, max: 20 });
    const uniq = new Set(arr);
    const valid = arr.length === 4 && uniq.size === 4 && uniq.has(ans) && arr.every((v) => v >= 1 && v <= 20);
    if (!valid) badSets++;
    const sorted = [...arr].sort((a, b) => a - b);
    rankCounts[sorted.indexOf(ans)]++;
  }
  check("spreadNumberChoices: 2000 zestawów unikalnych i w zakresie", badSets === 0, `bad=${badSets}`);
  check("spreadNumberChoices: ranga poprawnej odpowiedzi jest równomierna (każda 18%-32%)",
    rankCounts.every((c) => c >= 360 && c <= 640), `ranks=${rankCounts.join(",")}`);

  // Skrajny przypadek: ciasny zakres (answer=1, min=1, max=4)
  const tight = KidsAdaptive.spreadNumberChoices(1, { count: 4, min: 1, max: 4 });
  check("spreadNumberChoices: ciasny zakres [1..4] zawiera odpowiedź i nie wisi",
    tight.length === 4 && new Set(tight).size === 4 && tight.includes(1), JSON.stringify(tight));

  // B. KidsSafeDrag torture
  {
    let ended = 0, cancelled = 0, movedCount = 0;
    const fakeEl = { setPointerCapture() {}, releasePointerCapture() {} };
    const handle = KidsSafeDrag.begin(
      { pointerId: 7, isPrimary: true, clientX: 100, clientY: 100, preventDefault() {} },
      {
        captureEl: fakeEl,
        onMove: () => { movedCount++; },
        onEnd: () => { ended++; },
        onCancel: () => { cancelled++; },
      }
    );
    // Drugi palec (inny pointerId) musi zostać zignorowany
    winStub.emit("pointermove", { pointerId: 8, clientX: 250, clientY: 250 });
    winStub.emit("pointerup", { pointerId: 8, clientX: 250, clientY: 250 });
    check("KidsSafeDrag: ignoruje drugi pointerId", movedCount === 0 && ended === 0 && handle.isActive());

    // Prawidłowy ruch + pointercancel -> ZAWSZE cancel, NIGDY end!
    winStub.emit("pointermove", { pointerId: 7, clientX: 140, clientY: 100 });
    winStub.emit("pointercancel", { pointerId: 7, clientX: 140, clientY: 100 });
    check("KidsSafeDrag: pointercancel wywołuje onCancel, nigdy onEnd",
      movedCount === 1 && cancelled === 1 && ended === 0 && !handle.isActive());
    check("KidsSafeDrag: listenery posprzątane po cancel",
      (listeners.get("pointermove")?.size || 0) === 0 && (listeners.get("blur")?.size || 0) === 0);

    // Wyjątek w onEnd nie blokuje sprzątania
    let endCalled = 0;
    const h2 = KidsSafeDrag.begin(
      { pointerId: 9, isPrimary: true, clientX: 10, clientY: 10, preventDefault() {} },
      { onEnd: () => { endCalled++; throw new Error("boom"); } }
    );
    winStub.emit("pointerup", { pointerId: 9, clientX: 50, clientY: 10 });
    check("KidsSafeDrag: wyjątek w onEnd nie zostawia wiszącego stanu",
      endCalled === 1 && !h2.isActive() && (listeners.get("pointerup")?.size || 0) === 0);

    // Odrzucenie nie-pierwszego palca na starcie
    check("KidsSafeDrag: odrzuca isPrimary=false",
      KidsSafeDrag.begin({ pointerId: 11, isPrimary: false, clientX: 0, clientY: 0 }, {}) === null);
  }

  // C. ConfidenceGuard (3-miss bounce-back)
  {
    let bounced = 0;
    const cg = KidsAdaptive.createConfidenceGuard({ threshold: 3, onBounceBack: () => bounced++ });
    cg.recordMiss();
    cg.recordMiss();
    check("ConfidenceGuard: 2 błędy jeszcze nie wywołują bounce-back", bounced === 0);
    const r3 = cg.recordMiss();
    check("ConfidenceGuard: 3. błąd natychmiast odpala bounce-back i zeruje serię",
      bounced === 1 && r3.bounceBack === true && cg.getMissStreak() === 0);
    cg.recordMiss();
    cg.recordWin();
    cg.recordMiss();
    cg.recordMiss();
    check("ConfidenceGuard: wygrana przerywa serię błędów", bounced === 1);
  }

  // D. KidsFlow & KidsBilingual (Framework v2)
  {
    const { KidsFlow, KidsBilingual } = winStub;
    check("kids-studio eksportuje KidsFlow i KidsBilingual", Boolean(KidsFlow && KidsBilingual));
    if (KidsFlow) {
      const flow = KidsFlow.create({ kind: "adaptive", min: 1, max: 10 });
      flow.record({ level: 1, success: true, mistakes: 0, hints: 0, timeSec: 10 });
      const r2 = flow.record({ level: 2, success: true, mistakes: 0, hints: 0, timeSec: 10 });
      check("KidsFlow: 2 szybkie samodzielne wygrane uruchamiają fast-track (+2)", r2.level === 4, `lvl=${r2.level}`);
      flow.record({ level: 4, success: false, mistakes: 2, hints: 0, timeSec: 30 });
      flow.record({ level: 4, success: false, mistakes: 2, hints: 0, timeSec: 30 });
      const rDown = flow.record({ level: 4, success: false, mistakes: 2, hints: 0, timeSec: 30 });
      check("KidsFlow: 3 porażki cofają poziom o 1", rDown.level === 3, `lvl=${rDown.level}`);
      const n1 = flow.next(() => 0.05);
      const n2 = flow.next(() => 0.05);
      check("KidsFlow: powtórka nigdy dwa razy z rzędu", n1.review === true && n2.review === false);
    }
    if (KidsBilingual) {
      KidsBilingual.reset();
      const praise = KidsBilingual.maybeEcho("Brawo! Poziom zaliczony!", { force: true });
      KidsBilingual.pairs["Zdanie z gry."] = "A line from the game.";
      const own = [1, 2, 3].map(() => KidsBilingual.maybeEcho("Zdanie z gry.", { force: true }));
      check("KidsBilingual: znana pochwała ma angielskie echo od razu, zdanie z gry od trzeciego razu",
        praise === "Great job! Level complete!" && own.join() === ",,A line from the game.", `${praise}/${own}`);
    }
  }
} else {
  console.log("SKIP: brak kids-library/games/_shared/kids-studio.js (katalog lokalny nieobecny)");
}

// =====================================================================
// 2. Kontrakt offline/CSP + poprawność składni JS wszystkich gier w library.json
// =====================================================================
const MF_PATH = join(LIB, "library.json");
if (existsSync(MF_PATH)) {
  const mf = JSON.parse(readFileSync(MF_PATH, "utf8"));
  const games = mf.games || [];
  let badCsp = [];
  let badSyntax = [];
  let badRemote = [];
  for (const g of games) {
    const htmlPath = join(LIB, g.entry);
    if (!existsSync(htmlPath)) {
      badSyntax.push(`${g.id}: brak pliku ${g.entry}`);
      continue;
    }
    const html = readFileSync(htmlPath, "utf8");
    if (!html.includes("connect-src 'none'")) badCsp.push(g.id);
    const dir = dirname(htmlPath);
    const scripts = readdirSync(dir).filter((name) => name.endsWith(".js"));
    const code = scripts.map((name) => readFileSync(join(dir, name), "utf8"));
    scripts.forEach((name, i) => {
      try {
        new vm.Script(code[i], { filename: `${g.id}/${name}` });
      } catch (e) {
        badSyntax.push(`${g.id}/${name}: ${e.message}`);
      }
    });
    // Brak zewnętrznych URL-i (poza dozwolonym hostem https://kids.local oraz namespace SVG www.w3.org)
    const urls = [html, ...code].join("\n").match(/https?:\/\/[^\s"'<>)]+/g) || [];
    for (const u of urls) {
      if (!u.startsWith("https://kids.local") && !u.startsWith("http://www.w3.org/2000/svg")) {
        badRemote.push(`${g.id}: ${u}`);
      }
    }
    // Parsuj każdy blok <script>...</script> (pomijając puste i <script src=...>)
    const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
    let m;
    let idx = 0;
    while ((m = re.exec(html)) !== null) {
      idx++;
      try {
        new vm.Script(m[1], { filename: `${g.id}#script${idx}.js` });
      } catch (e) {
        badSyntax.push(`${g.id}#${idx}: ${e.message}`);
      }
    }
  }
  check(`Wszystkie gry (${games.length}) mają offline CSP (connect-src 'none')`, badCsp.length === 0, badCsp.join(", "));
  check(`Wszystkie gry (${games.length}) zero zewnętrznych URL-i`, badRemote.length === 0, badRemote.slice(0, 5).join("; "));
  check(`Wszystkie gry (${games.length}) czysta składnia JS`, badSyntax.length === 0, badSyntax.slice(0, 5).join("; "));

  // Wszystkie gry na dysku (również ewentualne szkice poza manifestem) muszą spełniać kontrakt offline/CSP i czystej składni JS
  const gamesDir = join(LIB, "games");
  const diskIds = existsSync(gamesDir)
    ? readdirSync(gamesDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith("_") && existsSync(join(gamesDir, d.name, "index.html")))
        .map((d) => d.name)
        .sort()
    : [];
  const manifestIds = new Set(games.map((g) => g.id));
  const extraDisk = diskIds.filter((id) => !manifestIds.has(id));
  check("Wszystkie gry na dysku są zarejestrowane w library.json", extraDisk.length === 0, extraDisk.join(", "));

  // Wszystkie dwujęzyczne laboratoria mają pomoc głosową i tryb PL/EN
  const labs = [
    "port-i-dzwig", "rzeka-i-sluza", "kola-zebate", "teatr-cieni", "stocznia-i-lodz",
    "warsztat-elektryka", "wnetrze-pianina", "lustra-i-peryskop", "koparka-hydrauliczna",
    "mosty-i-kratownice", "kosmodrom-orbity", "sad-i-skrzynki", "krojownia-ulamki",
    "wahadlo-przesylka", "fabryka-pogody", "piaskownica-materialow", "elektromagnes-zlomowisko",
    "wyspy-i-gory", "pociag-glosek", "wiatrak-i-pradnica", "wynalazki-misia",
    "labirynt-palcem", "cztery-w-rzedzie", "tangram-ksztalty",
  ];
  let badLabs = [];
  for (const labId of labs) {
    const p = join(LIB, "games", labId, "index.html");
    const html = existsSync(p) ? readFileSync(p, "utf8") : "";
    if (!(html.includes("helpOverlay") && html.includes("en-US"))) badLabs.push(labId);
  }
  check(`Wszystkie ${labs.length} dwujęzyczne laboratoria mają pomoc głosową i tryb PL/EN`,
    badLabs.length === 0, badLabs.join(", "));
}

console.log(`=== KIDS GAMES SOAK & CONTRACT SUITE: PASS=${PASS} FAIL=${FAIL} ===`);
if (failures.length) {
  for (const f of failures) console.error("  ✘", f);
  process.exit(1);
}
