#!/usr/bin/env node
/**
 * Pełne testy E2E flow dla Misiofon (prawdziwy Chromium + prawdziwy JVM + prawdziwe CLI kids_lib.py).
 * Weryfikuje realne ścieżki dziecka bez atrap katalogu:
 *   1. Wszystkie gry × 3 rozdzielczości (sesje Chromium z realnym CSP https://kids.local/).
 *   2. Prawdziwa rozgrywka (kliknięcia/gesty -> przejście poziomu -> telemetria logLevel -> zapis po reload).
 *   3. Trwały limit 2 podpowiedzi przetrwający reset i przeładowanie strony (0 samograjstwa).
 *   4. Pomoc głosowa (? -> lektor -> ▶ GRAJ! przerywa mowę) oraz obrót ekranu w trakcie gry.
 *   5. Mikro-immersja angielska (KidsBilingual) i bezpieczny dotyk (KidsSafeDrag).
 *   6. Pełny przepływ 5->8 lat na realnym library.json: Java MasteryRules/RotationRules/ProfileRules
 *      + Python kids_lib.py (anomalies + coach-brief.md z izolacją profilu Gość).
 *   7. Strona WWW 1:1 (subpath /misiofon/, myszka drag, lektor neuralny .m4a, Panel Rodzica).
 *   8. Fala gier ROI (Warsztat Twórczy, Akademia Detektywa bez wycieku stempla, Misje LEGO level=0).
 *   9. Bramka anty-banału (nie działają ślepe boty maksa, brak ukrytych ściąg, małe liczby w fizyce).
 */
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readingFlow } from "./reading_flow.mjs";
import { openingFlow } from "./opening_flow.mjs";
import { mathFlow } from "./math_flow.mjs";
import { mechanicsFlow } from "./mechanics_flow.mjs";
import { natureFlow } from "./nature_flow.mjs";
import { shadowsFlow } from "./shadows_flow.mjs";
import { robotFlow } from "./robot_flow.mjs";
import { pianoFlow } from "./piano_flow.mjs";
import { hintsFlow } from "./hints_flow.mjs";
import { bridgesFlow } from "./bridges_flow.mjs";
import { switchFlow } from "./switch_flow.mjs";
import { lockFlow } from "./lock_flow.mjs";
import { robotProgression } from "./robot_progression.mjs";
import { carsProgression } from "./cars_progression.mjs";
import { glassFlow } from "./glass_flow.mjs";
import { sudokuProgression } from "./sudoku_progression.mjs";
import { countingFlow } from "./counting_flow.mjs";
import { syllablesFlow } from "./syllables_flow.mjs";
import { balanceProgression } from "./balance_progression.mjs";
import { mirrorAndPacksFlow } from "./mirror_and_packs_flow.mjs";
import { fractionsVoiceFlow } from "./fractions_voice_flow.mjs";
import { gapsFlow } from "./gaps_flow.mjs";
import { fractionsCutFlow } from "./fractions_cut_flow.mjs";
import { atomsFlow } from "./atoms_flow.mjs";
import { touchFlow } from "./touch_flow.mjs";
import { exitFlow } from "./exit_flow.mjs";
import { wiringFlow } from "./wiring_flow.mjs";
import { windFlow } from "./wind_flow.mjs";
import { voicesFlow } from "./voices_flow.mjs";
import { gateFlow } from "./gate_flow.mjs";
import { turnsFlow } from "./turns_flow.mjs";
import { clockFlow } from "./clock_flow.mjs";
import { repliesFlow } from "./replies_flow.mjs";
import { crossingFlow } from "./crossing_flow.mjs";
import { scalesFlow } from "./scales_flow.mjs";
import { piecesFlow } from "./pieces_flow.mjs";
import { tensFlow } from "./tens_flow.mjs";
import { repairFlow } from "./repair_flow.mjs";
import { cluesFlow } from "./clues_flow.mjs";
import { mapFlow } from "./map_flow.mjs";
import { silentFlow } from "./silent_flow.mjs";
import { machinesFlow } from "./machines_flow.mjs";
import { liftFlow } from "./lift_flow.mjs";
import { pickupFlow } from "./pickup_flow.mjs";
import { crankFlow } from "./crank_flow.mjs";
import { foodFlow } from "./food_flow.mjs";
import { launchFlow } from "./launch_flow.mjs";
import { bodyFlow } from "./body_flow.mjs";
import { pipesFlow } from "./pipes_flow.mjs";
import { bridgeFlow } from "./bridge_flow.mjs";
import { tableFlow } from "./table_flow.mjs";
import { handsFlow } from "./hands_flow.mjs";
import { repairsFlow } from "./repairs_flow.mjs";
import { filmFlow } from "./film_flow.mjs";
import { witnessFlow } from "./witness_flow.mjs";
import { mirrorsFlow } from "./mirrors_flow.mjs";
import { gearsFlow } from "./gears_flow.mjs";
import { calendarFlow } from "./calendar_flow.mjs";
import { stageFlow } from "./stage_flow.mjs";
import { chessCourseFlow } from "./chess_course_flow.mjs";
import { islandsFlow } from "./islands_flow.mjs";
import { bearFlow } from "./bear_flow.mjs";
import { wordsFlow } from "./words_flow.mjs";
import { surpriseFlow } from "./surprise_flow.mjs";
import { queueFlow } from "./queue_flow.mjs";
import { tenframeFlow } from "./tenframe_flow.mjs";
import { scrollsFlow } from "./scrolls_flow.mjs";
import { ticketsFlow } from "./tickets_flow.mjs";
import { rhymesFlow } from "./rhymes_flow.mjs";
import { colormapFlow } from "./colormap_flow.mjs";
import { builderFlow } from "./builder_flow.mjs";
import { musiciansFlow } from "./musicians_flow.mjs";
import { bonesFlow } from "./bones_flow.mjs";
import { onsetsFlow } from "./onsets_flow.mjs";
import { familiesFlow } from "./families_flow.mjs";
import { bulbFlow } from "./bulb_flow.mjs";
import { harborFlow } from "./harbor_flow.mjs";
import { diggingFlow } from "./digging_flow.mjs";
import { sandboxFlow } from "./sandbox_flow.mjs";
import { booksFlow } from "./books_flow.mjs";
import { tradeFlow } from "./trade_flow.mjs";
import { tubesFlow } from "./tubes_flow.mjs";
import { mazeFlow } from "./maze_flow.mjs";
import { studioFlow } from "./studio_flow.mjs";
import { draughtsFlow } from "./draughts_flow.mjs";
import { swingFlow } from "./swing_flow.mjs";
import { patternsFlow } from "./patterns_flow.mjs";
import { shipyardFlow } from "./shipyard_flow.mjs";
import { currentFlow } from "./current_flow.mjs";
import { fillBooklets } from "./booklets.mjs";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const GAMES_DIR = path.join(ROOT, "kids-library", "games");
const LIB_PATH = path.join(ROOT, "kids-library", "library.json");
const VOICE_MANIFEST_PATH = path.join(GAMES_DIR, "_shared", "voice", "manifest.json");

function loadPlaywright() {
  const candidates = [];
  if (process.env.PLAYWRIGHT_PATH) candidates.push(process.env.PLAYWRIGHT_PATH);
  candidates.push("playwright");
  const miseRoot = path.join(os.homedir(), ".local", "share", "mise", "installs", "npm-playwright");
  if (fs.existsSync(miseRoot)) {
    for (const ver of fs.readdirSync(miseRoot).sort().reverse()) {
      const p1 = path.join(miseRoot, ver, "node_modules", ".mise", `playwright@${ver}`, "node_modules", "playwright");
      const p2 = path.join(miseRoot, ver, "node_modules", "playwright");
      if (fs.existsSync(p1)) candidates.push(p1);
      if (fs.existsSync(p2)) candidates.push(p2);
    }
  }
  for (const c of candidates) {
    try {
      return require(c);
    } catch {}
  }
  throw new Error("Nie znaleziono Playwright (zainstaluj playwright lub ustaw PLAYWRIGHT_PATH).");
}

function findChromiumExecutable() {
  const candidates = [
    process.env.CHROMIUM_PATH,
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".m4a": "audio/mp4",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

// Most w Chromium dostaje indeks wypowiedzi z tej samej paczki co Android.
// Manifest zawiera skróty. Sam tekst z kodem języka nigdy nie był jego kluczem.
const voiceLines = fs.existsSync(VOICE_MANIFEST_PATH) ? JSON.parse(execFileSync("python3", ["-B", "-c", `
import json
from kids import voice_pack as v
clips = json.loads((v.VOICE_DIR / "manifest.json").read_text())
print(json.dumps([lang + "|" + text.lower() for _, lang, text in v.enumerate_phrases()
                  if v.clip_key(lang, text) in clips], ensure_ascii=False))
`], { cwd: ROOT, encoding: "utf8", maxBuffer: 2_000_000 })) : [];

async function attachKidsEnv(page, opts = {}) {
  const persistedState = opts.stateBox || { raw: "" };
  const events = opts.events || {
    speaks: [],
    speakSeqs: [],
    stopSpeaks: 0,
    actions: [],
    levels: [],
    progress: [],
    saves: [],
    pageErrors: [],
    consoleErrors: [],
    missingAssets: [],
  };

  page.on("pageerror", (e) => events.pageErrors.push(String(e)));
  page.on("console", (m) => {
    // Testy grają bez karty dźwiękowej. Gdy strona otwiera się zaraz po zamknięciu poprzedniej, jej udawane wyjście bywa jeszcze zajęte.
    if (m.type() === "error" && !m.text().includes("error from the audio device")) events.consoleErrors.push(m.text());
  });

  await page.route("https://kids.local/**", async (route) => {
    const u = new URL(route.request().url());
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, "");
    const full = path.join(GAMES_DIR, rel);
    if (fs.existsSync(full) && fs.statSync(full).isFile()) {
      const ext = path.extname(full).toLowerCase();
      await route.fulfill({
        status: 200,
        contentType: MIME[ext] || "application/octet-stream",
        body: fs.readFileSync(full),
      });
    } else {
      events.missingAssets.push(u.pathname);
      await route.fulfill({ status: 404, body: "Not found" });
    }
  });

  await page.exposeFunction("__e2eBridge", (kind, payload) => {
    if (kind === "speak") events.speaks.push(payload);
    else if (kind === "speakSeq") events.speakSeqs.push(payload);
    else if (kind === "stopSpeak") events.stopSpeaks += 1;
    else if (kind === "logAction") events.actions.push(payload);
    else if (kind === "logLevel") events.levels.push(payload);
    else if (kind === "reportProgress") events.progress.push(payload);
    else if (kind === "reportCourse") events.course = payload;
    else if (kind === "saveState") {
      persistedState.raw = String(payload || "");
      events.saves.push(persistedState.raw);
    }
    return undefined;
  });

  // 100% zgodne sygnatury z GameActivity.java (@JavascriptInterface)
  await page.addInitScript(({ initialRaw, clipKeys, echo }) => {
    let memState = initialRaw || "";
    const clipSet = new Set(clipKeys);
    // Na telefonie WebView ma wyłączone DOM storage: gra pamięta tylko to, co zapisze przez most.
    Object.defineProperty(window, "localStorage", { value: null });
    // Angielskie echo pochwały jest losowe, a scenariusze liczą wypowiedzi. Sprawdza je Flow 5.
    let bilingual;
    if (!echo) Object.defineProperty(window, "KidsBilingual", {
      get: () => bilingual, set: v => { bilingual = Object.assign(v, { maybeEcho: () => null }); }
    });
    window.KidsBridge = {
      reportProgress(score, done) {
        window.__e2eBridge("reportProgress", { score: Number(score) || 0, done: !!done });
      },
      reportCourse(done, total, read) {
        window.__e2eBridge("reportCourse", read < 0 ? [done, total] : [done, total, read]);
      },
      loadState() {
        return memState;
      },
      saveState(json) {
        memState = String(json || "");
        window.__e2eBridge("saveState", memState);
      },
      logLevel(level, success, mistakes, hints, moves, timeSec) {
        window.__e2eBridge("logLevel", {
          level: Number(level) || 0,
          success: !!success,
          mistakes: Number(mistakes) || 0,
          hints: Number(hints) || 0,
          moves: Number(moves) || 0,
          timeSec: Number(timeSec) || 0,
        });
      },
      logAction(action, detailJson) {
        window.__e2eBridge("logAction", { action: String(action || ""), detail: String(detailJson || "") });
      },
      logTouch() {},
      speak(text) {
        window.__e2eBridge("speak", { text: String(text || ""), lang: "pl-PL", cheer: false });
      },
      speakCheer(text) {
        window.__e2eBridge("speak", { text: String(text || ""), lang: "pl-PL", cheer: true });
      },
      speakLang(text, langTag) {
        window.__e2eBridge("speak", { text: String(text || ""), lang: String(langTag || "pl-PL"), cheer: false });
      },
      speakLangCheer(text, langTag) {
        window.__e2eBridge("speak", { text: String(text || ""), lang: String(langTag || "pl-PL"), cheer: true });
      },
      speakAdd(text, langTag, cheerful) {
        window.__e2eBridge("speak", { text: String(text || ""), lang: String(langTag || "pl-PL"), cheer: !!cheerful });
      },
      speakSeq(jsonArray) {
        let items = jsonArray;
        try { if (typeof jsonArray === "string") items = JSON.parse(jsonArray); } catch {}
        window.__e2eBridge("speakSeq", items);
      },
      stopSpeak() {
        window.__e2eBridge("stopSpeak", {});
      },
      hasVoiceClip(text, langTag) {
        const lang = String(langTag || "pl").toLowerCase().startsWith("en") ? "en-US" : "pl-PL";
        const line = String(text || "").trim().replace(/\s+/g, " ").toLowerCase();
        return clipSet.has(lang + "|" + line);
      },
      finishGame() {},
    };
  }, { initialRaw: persistedState.raw, clipKeys: voiceLines, echo: opts.echo });

  return { events, persistedState };
}

async function startGame(page) {
  await page.locator("#kidsStart[open] #kidsStartPlay").click({ timeout: 5000 });
}

// Po wygranej gra odpoczywa: strzałka jest zablokowana do końca paska. Długie kursy nie czekają
// na zegar, tylko robią to co on po odliczeniu. Prawdziwe odliczanie sprawdza Flow 28.
async function goNext(page, selector) {
  await page.waitForSelector(selector, { timeout: 4000 });
  const resting = await page.evaluate((sel) => {
    if (!window.KidsAutoAdvance.isActive()) return false;
    window.KidsAutoAdvance.cancel();
    document.querySelector(sel).click();
    return true;
  }, selector);
  if (!resting) await page.tap(selector, { timeout: 4000 });
}

const helpButton = "button:is(#helpBtn, #btnHelp, #help)";
const guide = ":is(#helpOverlay, #voiceIntro, .v-intro, dialog[open], #veil, #overlay)";
const closeGuide = guide + " button:is(#vPlayBtn, #btnHelpPlay, #play, #playBtn, #btnPlay, #closeBtn, .play, .go):visible";
const replayGuide = guide + " button:is(#vSpeakBtn, #btnHelpListen, #listen, #repeatBtn, #btnListen, #kidsReplay, .listen):visible";
const guideTiles = guide + " :is(#legend, #helpLegend, .v-legend, #options, #panel.help, #grid, .grid) > button:visible";

let passed = 0;
let failed = 0;
const failures = [];

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function runCheck(name, fn) {
  if (process.env.E2E_FILTER && !new RegExp(process.env.E2E_FILTER, "i").test(name)) return;
  const t0 = Date.now();
  try {
    const note = await fn();
    passed++;
    console.log(`  PASS [${Date.now() - t0}ms] ${name}${note ? ` (${note})` : ""}`);
  } catch (err) {
    failed++;
    const msg = err && err.message ? err.message : String(err);
    failures.push(`${name}: ${msg}`);
    console.error(`  FAIL [${Date.now() - t0}ms] ${name}: ${msg}`);
  }
}

async function main() {
  const tAll = Date.now();
  const lib = JSON.parse(fs.readFileSync(LIB_PATH, "utf8"));
  const games = lib.games.map((g) => g.id);
  // Praca nad jedną grą: E2E_GAMES=id,id zawęża scenariusze, które przechodzą cały katalog.
  const only = process.env.E2E_GAMES?.split(",");
  const chosen = only ? games.filter((id) => only.includes(id)) : games;
  const { chromium } = loadPlaywright();
  const executablePath = findChromiumExecutable();
  // Dźwięk liczy się normalnie, ale nie idzie do karty dźwiękowej: przy kilku przeglądarkach naraz urządzenie gubiło strumienie i psuło wyniki.
  const browser = await chromium.launch({ headless: true, args: ["--disable-audio-output"], ...(executablePath ? { executablePath } : {}) });

  try {
    console.log(`=== Misiofon E2E Flow Suite (${games.length} gier, prawdziwy Chromium + JVM + Python) ===`);

    // -------------------------------------------------------------------------
    // FLOW 1: Cała biblioteka, pierwszy cel oraz układ planszy w trzech rozdzielczościach
    // -------------------------------------------------------------------------
    const switchedGames = new Set();
    await runCheck(`Flow 1: Wszystkie ${chosen.length} gier × 3 rozdzielczości (CSP, 0 overflow, 0 kolizji Wstecz, HUD ≥44px)`, async () => {
      const viewports = [
        { name: "portrait", width: 411, height: 840 },
        { name: "landscape", width: 840, height: 385 },
        { name: "narrow", width: 360, height: 740 },
      ];
      const jobs = [];
      for (const id of chosen) {
        for (const vp of viewports) jobs.push({ id, vp });
      }
      const errs = [];
      const WORKERS = 4;
      let cursor = 0;

      async function checkOpening(page, events, id, lang) {
        const spoken = events.speaks.concat(events.speakSeqs.flat());
        const words = spoken[0]?.text.trim().split(/\s+/).length || 0;
        if (spoken.length !== 1 || spoken[0].lang !== lang || words < 3 || words > 7) {
          errs.push(id + ": na start jeden krótki cel " + lang + ", otrzymano " + JSON.stringify(spoken));
        } else if (fs.existsSync(VOICE_MANIFEST_PATH) && !await page.evaluate(
          ({ text, lang }) => window.KidsBridge.hasVoiceClip(text, lang), spoken[0]
        )) {
          errs.push(id + ": brakuje nagrania pierwszego celu " + spoken[0].text);
        }
        // Rodzic widzi w telefonie „Waga: 0 z 80”. Długość trasy zna tylko gra.
        if (events.course?.[0] !== 0 || !(events.course[1] >= 10)) errs.push(id + ": nie podaje, ile ma plansz: " + events.course);
        if (await page.locator("#vPlayBtn:visible, #btnHelpPlay:visible, #helpOverlay:visible, dialog[open]:not(#kidsStart)").count()) {
          errs.push(id + ": automatyczna pomoc zasłania planszę");
        }
      }

      async function enter(page, events, id, lang, throughHelp) {
        const card = page.locator("#kidsStart[open]");
        const label = lang === "en-US" ? "PLAY" : "GRAJ";
        const voice = events.speaks[0] || events.speakSeqs[0]?.[0];
        const initial = await card.evaluate(el => ({
          goal: el.querySelector("#kidsStartGoal").textContent,
          main: el.querySelector("#kidsStartPlay").textContent,
          help: el.querySelector("#kidsStartHelp").textContent,
          buttons: el.querySelectorAll("button").length,
          reachable: [...el.querySelectorAll("button")].every(button => {
            const r = button.getBoundingClientRect();
            return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 &&
              r.right <= innerWidth && r.bottom <= innerHeight && (r.left >= 64 || r.top >= 52) &&
              button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          }),
          crowded: el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1,
          modal: el.matches(":modal"),
        }), null, {timeout: 10000});
        if (!initial.modal || !initial.reachable || initial.buttons !== 2 || initial.help !== "?" || !initial.main.includes(label)
          || initial.goal !== voice?.text || initial.crowded || await page.isVisible(helpButton)) {
          errs.push(id + ": na wejściu tylko przeczytany cel, Graj i ? " + JSON.stringify(initial));
        }

        const stops = events.stopSpeaks;
        if (throughHelp) {
          const speech = () => [...events.speaks, ...events.speakSeqs.flat()];
          const before = speech().length;
          await page.click("#kidsStartHelp");
          const replay = page.locator(replayGuide);
          await replay.waitFor({timeout: 10000});
          // Na zajętym komputerze głos rusza chwilę po obrazie.
          const spoken = async count => { for (let i=0; i<100 && speech().length<count; i++) await page.waitForTimeout(50); };
          await spoken(before + 1);
          const intro = speech().slice(before);
          const tiles = await page.locator(guideTiles).all();
          if (!intro.length || intro.some(line => line.lang !== lang) || tiles.length < 2) {
            errs.push(id + ": ? nie otworzył głosowej instrukcji i legendy w " + lang);
          }
          await replay.click({timeout: 10000});
          await spoken(before + 2 * intro.length);
          if (JSON.stringify(speech().slice(before + intro.length)) !== JSON.stringify(intro)) {
            errs.push(id + ": głośnik nie powtórzył instrukcji w " + lang);
          }
          const state = await page.evaluate(() => KidsBridge.loadState());
          for (const tile of tiles) {
            const from = speech().length;
            await tile.click({timeout: 10000});
            const words = speech().slice(from);
            if (!words.length || words.some(line => !line.text || line.lang !== lang)) {
              errs.push(id + ": brak objaśnienia w " + lang + " dla " + await tile.innerText());
            }
          }
          await page.locator(closeGuide).click({timeout: 10000});
          if (state !== await page.evaluate(() => KidsBridge.loadState())) {
            errs.push(id + ": sprawdzanie przycisków zmieniło stan gry");
          }
        } else {
          await startGame(page);
        }
        const hud = page.locator(helpButton);
        await hud.waitFor({timeout: 10000});
        if (await card.count() || (await hud.innerText()).trim() !== "?" || events.stopSpeaks <= stops || events.levels.length) {
          errs.push(id + ": Graj powinno zatrzymać lektora i pokazać planszę z ? bez oceniania");
        }
      }

      // Dziecko nie czyta: na pierwszej planszy żaden przycisk nie składa się z samego słowa, a wolty, waty i stopnie
      // czekają na planszę, na której są potrzebne. Znakiem jest rysunek (też z CSS) albo symbol; „+”, „×” i „°” nim nie są.
      const WORDS_OK = {
        "warsztat-elektryka": /^3V$/ // napis na baterii, jak na prawdziwej
      };
      async function checkPictures(page, id, vp) {
        const { words, readouts } = await page.evaluate(() => {
          const sign = text => /[\p{So}\p{Sm}\p{Extended_Pictographic}]/u.test(text.replace(/[°+−×=<>|~]/g, ""));
          const seen = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
          const painted = el => !el.matches("canvas") // puste płótno to jeszcze nie rysunek
            || new Uint32Array(el.getContext("2d").getImageData(0, 0, el.width, el.height).data.buffer).some(Boolean);
          const drawn = el => {
            const size = el.getBoundingClientRect();
            return el.matches("svg, canvas, img") && Math.min(size.width, size.height) >= 12 && painted(el)
              || ["", "::before", "::after"].some(part => {
                const css = getComputedStyle(el, part);
                return css.backgroundImage.includes("url(") || part && (css.content.startsWith("url(") || sign(css.content));
              });
          };
          const words = [...document.querySelectorAll("button, [role=button]")].filter(el => {
            const box = el.getBoundingClientRect(), text = el.innerText;
            return seen(el) && box.width && box.right > 0 && box.bottom > 0 && box.left < innerWidth && box.top < innerHeight
              && /\p{L}{3}/u.test(text) && !sign(text) && ![el, ...el.querySelectorAll("*")].filter(seen).some(drawn);
          }).map(el => `${el.id || el.className || el.tagName} „${el.innerText.trim().replace(/\s+/g, " ").slice(0, 40)}”`);
          const readouts = [document.body.innerText, ...window.__painted].flatMap(text =>
            text.match(/[\d.,]*\d ?(V|A|W|°|\/ ?min)(?!\p{L})/gu) || []);
          return { words, readouts };
        });
        for (const [what, found] of [["przycisk z samego słowa", words], ["odczyt z jednostką", readouts]]) {
          const wrong = found.filter(text => !WORDS_OK[id]?.test(text));
          if (wrong.length) errs.push(`${id}(${vp.name}): ${what}: ${wrong.slice(0, 5).join(", ")}`);
        }
      }

      async function worker() {
        while (cursor < jobs.length) {
          const { id, vp } = jobs[cursor++];
          const ctx = await browser.newContext({
            viewport: { width: vp.width, height: vp.height },
            deviceScaleFactor: 2,
          });
          const page = await ctx.newPage();
          const { events, persistedState } = await attachKidsEnv(page);
          await page.addInitScript(() => {
            const { fillText } = CanvasRenderingContext2D.prototype;
            window.__painted = new Set();
            CanvasRenderingContext2D.prototype.fillText = function (text, ...at) {
              window.__painted.add(String(text));
              return fillText.call(this, text, ...at);
            };
          });
          await page.goto(`https://kids.local/${id}/index.html`, { waitUntil: "load", timeout: 15000 });
          await page.waitForTimeout(vp.name === "portrait" ? 750 : 180);

          if (vp.name === "portrait") await checkOpening(page, events, id, "pl-PL");
          try {
            await enter(page, events, id, "pl-PL", vp.name === "narrow");
          } catch (e) {
            errs.push(id + " (" + vp.name + "): " + e.message.slice(0, 180) + " " + events.pageErrors);
            await ctx.close();
            continue;
          }

          const res = await page.evaluate(() => {
            const vw = window.innerWidth, vh = window.innerHeight;
            const ovX = document.documentElement.scrollWidth > vw + 2;
            const ovY = document.documentElement.scrollHeight > vh + 2;
            const backRect = { x1: 8, y1: 8, x2: 64, y2: 52 };
            const backOverlaps = [];
            const tinyBtns = [];
            for (const el of document.querySelectorAll('button, [role="button"]')) {
              const st = getComputedStyle(el);
              if (st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity) < 0.05) continue;
              const r = el.getBoundingClientRect();
              if (r.width < 1 || r.height < 1) continue;
              if (r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh) continue;
              if (el.closest("#tiles, .board, .grid, .cell, .board-grid, .piano-keys, .keys")) continue;
              const ix = Math.max(0, Math.min(r.right, backRect.x2) - Math.max(r.left, backRect.x1));
              const iy = Math.max(0, Math.min(r.bottom, backRect.y2) - Math.max(r.top, backRect.y1));
              if (ix * iy > 40) backOverlaps.push(`${el.id || el.className}@${Math.round(r.left)},${Math.round(r.top)}`);
              if (r.width < 44 || r.height < 44) tinyBtns.push(`${el.id || el.className}=${r.width}x${r.height}`);
            }
            const hasStage = Array.from(
              document.querySelectorAll("canvas, svg, .board, .grid, #scene, #stage, #board, #boardWrap, .playfield, .cards, .choices, .play, .main")
            ).some((el) => {
              const st = getComputedStyle(el);
              if (st.display === "none" || st.visibility === "hidden") return false;
              const sr = el.getBoundingClientRect();
              return sr.width > 120 && sr.height > 80;
            });
            return { ovX, ovY, backOverlaps, tinyBtns, hasStage };
          });

          if (events.pageErrors.length || events.consoleErrors.length || events.missingAssets.length) {
            errs.push(`${id}(${vp.name}): errs=${JSON.stringify(events.pageErrors.concat(events.consoleErrors))} missing=${JSON.stringify(events.missingAssets)}`);
          }
          if (id !== "misje-poza-ekranem") {
            const start = events.actions.find((a) => a.action === "level_start");
            const detail = start && JSON.parse(start.detail);
            // Pierwsza plansza bez oceny to rozgrzewka, a nie swobodna zabawa: musi to powiedzieć. Rozgrzewka z oceną też jest błędem.
            if (!detail || !(detail.level > 0) || (detail.scored === false) !== !!detail.practice) {
              errs.push(`${id}(${vp.name}): brak właściwego level_start dla Androida: ${start?.detail}`);
            }
          }
          if (res.ovX || res.ovY) errs.push(`${id}(${vp.name}): overflow X=${res.ovX} Y=${res.ovY}`);
          if (res.backOverlaps.length) errs.push(`${id}(${vp.name}): backOverlap=${res.backOverlaps.join(",")}`);
          if (res.tinyBtns.length) errs.push(`${id}(${vp.name}): tinyBtn=${res.tinyBtns.join(",")}`);
          if (!res.hasStage) errs.push(`${id}(${vp.name}): missing visible playfield/canvas`);
          await checkPictures(page, id, vp);
          if (vp.name === "portrait") {
            // Reset może zmienić zadanie (np. godzinę) albo odtworzyć słowo do ułożenia.
            // Nie powinien od nowa czytać identycznej instrukcji z karty startowej.
            const reset = page.locator("button:is(#resetBtn, #btnReset, #reset, #restart):visible:enabled");
            if (await reset.count()) {
              const goal = (events.speaks[0] || events.speakSeqs[0]?.[0]).text;
              const before = events.speaks.length, seqs = events.speakSeqs.length;
              await reset.click({timeout:10000});
              const spoken = events.speaks.slice(before).concat(events.speakSeqs.slice(seqs).flat());
              if (spoken.some(s => s.text === goal)) errs.push(id + ": reset powtórzył cel " + goal);
            }
            // W przelewaniu przełącznik znajduje się w legendzie, poza głównym paskiem.
            if (id === "przelewanie-butelek") await page.click("#helpBtn");
            const toggle = page.locator("#btnLang, #langBtn, #lang, #language");
            if (await toggle.isVisible()) {
              await toggle.click();
              await page.waitForTimeout(200);
              const next = await ctx.newPage();
              const saved = await attachKidsEnv(next, { stateBox: persistedState });
              await next.goto(page.url(), { waitUntil: "load" });
              await next.waitForTimeout(750);
              // Kto dopiero uczy się czytać, sam nie wyłączy angielskiego, więc nauka czytania otwiera się po polsku.
              const again = ["pociag-glosek", "czytanie-przygoda"].includes(id) ? "pl-PL" : "en-US";
              await checkOpening(next, saved.events, id, again);
              await enter(next, saved.events, id, again, true);
              errs.push(...saved.events.pageErrors.concat(saved.events.consoleErrors, saved.events.missingAssets)
                .map(e => id + " (ponownie): " + e));
              switchedGames.add(id);
            }
          }
          await ctx.close();
        }
      }

      await Promise.all(Array.from({ length: WORKERS }, () => worker()));
      assert(errs.length === 0, `${errs.length} błędów:\n  ${errs.slice(0, 12).join("\n  ")}`);
      return `${jobs.length}/${jobs.length} OK` + ", ponowne otwarcie po zmianie języka " + switchedGames.size;
    });

    // -------------------------------------------------------------------------
    // FLOW 2: Realne przejścia poziomów + logLevel + zapis stanu po page.reload()
    // -------------------------------------------------------------------------
    await runCheck("Flow 2a: port-i-dzwig — fizyka dźwigu, wygrana M1, przejście do M2 i trwałość po reload()", async () => {
      const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      const stateBox = { raw: "" };
      const { events } = await attachKidsEnv(page, { stateBox });
      await page.goto("https://kids.local/port-i-dzwig/index.html", { waitUntil: "load" });
      await startGame(page);

      // Misja 1: start stabilny przy wieży (x=1.5, phase=parked -> strzałki zablokowane przed podniesieniem!)
      assert(await page.locator("#btnRight").isDisabled(), "M1 powinna zaczynać stabilnie z zablokowanym przesuwem wózka");
      await page.click("#btnLift", { timeout: 4000 });
      await page.waitForFunction(() => {
        const b = document.getElementById("btnRight");
        return b && !b.disabled;
      }, { timeout: 4000 });
      // Przesuń skrzynię nad cel na barce (1.5 + 7*0.35 = 3.95) i opuść
      for (let i = 0; i < 7; i++) {
        await page.click("#btnRight", { timeout: 4000 });
        await page.waitForTimeout(45);
      }
      await page.click("#btnLift", { timeout: 4000 });
      await page.waitForFunction(() => {
        const b = document.getElementById("btnNext");
        return b && b.classList.contains("pulse");
      }, { timeout: 6000 });
      await page.waitForTimeout(100);

      assert(events.levels.some((l) => l.level === 1 && l.success === true), `brak logLevel(1, true): ${JSON.stringify(events.levels)}`);
      assert(stateBox.raw.length > 2, "stan gry nie został zapisany w saveState");

      // Przejście do misji 2 + nowy WebView z zapisanym stanem (przycisk pulsuje CSS -> force: true)
      await page.click("#btnNext", { timeout: 4000, force: true });
      await page.waitForTimeout(200);

      const page2 = await ctx.newPage();
      const { events: ev2 } = await attachKidsEnv(page2, { stateBox });
      await page2.goto("https://kids.local/port-i-dzwig/index.html", { waitUntil: "load" });
      await startGame(page2);
      const badge = (await page2.textContent("#btnLevels") || "").trim();
      assert(ev2.pageErrors.length === 0, `pageerror po reload: ${ev2.pageErrors}`);
      assert(badge.startsWith("2/"), `po reloadzie nie wczytano M2 (badge=${badge})`);
      await ctx.close();
      return `M1 zaliczona, po reloadzie ${badge}`;
    });

    await runCheck("Flow 2b: pomoz-robotowi — układanie kodu (R, R + START), animacja i zaliczenie L1", async () => {
      const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      const stateBox = { raw: "" };
      const { events } = await attachKidsEnv(page, { stateBox });
      await page.goto("https://kids.local/pomoz-robotowi/index.html", { waitUntil: "load" });
      await startGame(page);

      await page.click('button[data-d="R"]', { timeout: 4000 });
      await page.click('button[data-d="R"]', { timeout: 4000 });
      await page.click("#goBtn", { timeout: 4000 });

      const deadline = Date.now() + 6000;
      while (Date.now() < deadline && !events.levels.some((l) => l.success === true)) {
        await page.waitForTimeout(100);
      }
      assert(events.pageErrors.length === 0, `pageErrors: ${events.pageErrors}`);
      assert(events.levels.some((l) => l.level === 1 && l.success === true), `brak logLevel(1, true): ${JSON.stringify(events.levels)}`);
      assert(stateBox.raw.length > 2, "brak zapisanego postępu po L1");
      await ctx.close();
      return "L1 RR -> meta + gwiazdka";
    });

    await runCheck("Flow 2c: przelewanie-butelek — realne kliknięcia w butelki na Canvasie (5L -> przelej 2L -> 3L cel)", async () => {
      const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      // Zaliczone jest wszystko poza planszą z butelkami 5 i 2, więc gra otwiera właśnie ją.
      const { events } = await attachKidsEnv(page, { stateBox: { raw: JSON.stringify({ solved: [...Array(60).keys()].slice(1) }) } });
      await page.goto("https://kids.local/przelewanie-butelek/index.html", { waitUntil: "load" });
      await startGame(page);

      const box = await page.locator("#labCanvas").boundingBox();
      assert(box && box.width > 100 && box.height > 100, "brak canvasu przelewanie-butelek");
      // Pionowo, L1 (2 butelki: 5L lewa, 2L prawa): środki butelek (w tym niższej 2L) przy 27% i 73% W, 78% H
      const b0x = box.x + box.width * 0.27;
      const b1x = box.x + box.width * 0.73;
      const by = box.y + box.height * 0.78;

      // Klik 5L -> Nalej (#fillBtn, pulsuje przy pustych butelkach -> force: true) -> odczekaj animację napełniania
      await page.mouse.click(b0x, by);
      await page.waitForTimeout(180);
      await page.click("#fillBtn", { timeout: 4000, force: true });
      await page.waitForTimeout(1400);

      // Klik 5L -> Klik 2L (przelej 2L -> w 5L zostają dokładnie 3L = cel!)
      await page.mouse.click(b0x, by);
      await page.waitForTimeout(200);
      await page.mouse.click(b1x, by);

      const deadline = Date.now() + 5000;
      while (Date.now() < deadline && !events.levels.some((l) => l.success === true)) {
        await page.waitForTimeout(100);
      }
      assert(events.pageErrors.length === 0, `pageErrors: ${events.pageErrors}`);
      assert(events.levels.some((l) => l.level === 1 && l.success === true), `brak wygranej L1 przelewanie-butelek: ${JSON.stringify(events.levels)}`);
      await ctx.close();
      return "5L - 2L = 3L zaliczone";
    });

    await runCheck("Flow 2d: waga-z-klockami — sumowanie klocków z tacy bez kopiowania (L1)", async () => {
      const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      const { events } = await attachKidsEnv(page);
      await page.goto("https://kids.local/waga-z-klockami/index.html", { waitUntil: "load" });
      await startGame(page);

      // Odczytujemy wartości z <canvas data-value> w #tray button.tile i klikamy prawdziwym wskaźnikiem
      const tiles = await page.evaluate(() => {
        return Array.from(document.querySelectorAll("#tray button.tile")).map((b, idx) => ({
          idx,
          v: Number(b.querySelector("canvas")?.dataset?.value || 0),
        }));
      });
      const count2 = tiles.filter((x) => x.v === 2).length;
      const pair = count2 >= 2
        ? tiles.filter((x) => x.v === 2).slice(0, 2)
        : [tiles.find((x) => x.v === 1), tiles.find((x) => x.v === 2)].filter(Boolean);
      assert(pair.length === 2, `nie znaleziono poprawnej pary na tacy: ${JSON.stringify(tiles)}`);

      const locators = page.locator("#tray button.tile");
      for (const item of pair) {
        await locators.nth(item.idx).click({ timeout: 4000 });
        await page.waitForTimeout(180);
      }
      const weighVisible = await page.locator("#weighBtn").isVisible().catch(() => false);
      if (weighVisible) await page.click("#weighBtn", { timeout: 4000 });

      const deadline = Date.now() + 4500;
      while (Date.now() < deadline && !events.levels.some((l) => l.success === true) && !events.actions.some((a) => /correct|round|win|balance/i.test(a.action))) {
        await page.waitForTimeout(100);
      }
      assert(events.pageErrors.length === 0, `pageErrors: ${events.pageErrors}`);
      assert(
        events.levels.some((l) => l.success === true) || events.actions.some((a) => /correct|round|win|balance/i.test(a.action)),
        `brak zaliczenia rundy waga-z-klockami: levels=${JSON.stringify(events.levels)} actions=${JSON.stringify(events.actions)}`
      );
      await ctx.close();
      return `ułożono ${pair.map((p) => p.v).join("+")}`;
    });

    await runCheck("Flow 2e: cztery-w-rzedzie — podpowiedź NIE wykonuje ruchu + kliknięcie w (0,0) wygrywa zagadkę 1", async () => {
      const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      const { events } = await attachKidsEnv(page);
      await page.goto("https://kids.local/cztery-w-rzedzie/index.html", { waitUntil: "load" });
      await startGame(page);

      // Podpowiedź musi wskazać pole, ale NIE wykonać ruchu za dziecko
      await page.click("#hint", { timeout: 4000 });
      await page.waitForTimeout(250);
      assert(events.levels.length === 0, "podpowiedź w cztery-w-rzedzie sama zaliczyła zagadkę!");

      // Zagadka 1 (seed "1627", 3x3 SMALL): X stoi na polach 1 i 2 -> klik w pole 0 (row=0, col=0) wygrywa!
      const box = await page.locator("#board").boundingBox();
      assert(box && box.width > 100 && box.height > 100, "brak canvasu #board");
      const unit = Math.min(box.width / 3.85, box.height / 3.84);
      const ox = (box.width - 3 * unit) / 2;
      const oy = (box.height - 3.84 * unit) / 2 + 0.27 * unit;
      await page.mouse.click(box.x + ox + 0.5 * unit, box.y + oy + 0.5 * unit);

      const deadline = Date.now() + 4000;
      while (Date.now() < deadline && !events.levels.some((l) => l.success === true)) {
        await page.waitForTimeout(100);
      }
      assert(events.pageErrors.length === 0, `pageErrors: ${events.pageErrors}`);
      assert(events.levels.some((l) => l.level === 1 && l.success === true), `brak zaliczenia zagadki 1: ${JSON.stringify(events.levels)}`);
      await ctx.close();
      return "zagadka 1 zaliczona ręcznie";
    });

    // -------------------------------------------------------------------------
    // FLOW 3: Trwały limit 2 podpowiedzi (przetrwa Reset ↺ i reload strony!)
    // -------------------------------------------------------------------------
    await runCheck("Flow 3: Trwały limit 2 podpowiedzi przetrwa Reset ↺ i reload WebView", async () => {
      const targets = [
        { id: "tangram-ksztalty", hint: "#btnHint", reset: "#btnReset" },
        ...["port-i-dzwig", "kola-zebate", "rzeka-i-sluza", "warsztat-elektryka", "teatr-cieni",
          "lustra-i-peryskop", "krojownia-ulamki", "fabryka-pogody", "mosty-i-kratownice", "port-przedsiebiorcy",
          "cialo-i-roslina"].map(id => ({ id, hint: "#btnHint", reset: "#btnReset" })),
        ...["wahadlo-przesylka", "piaskownica-materialow", "elektromagnes-zlomowisko", "kosmodrom-orbity",
          "wynalazki-misia"].map(id => ({ id, hint: "#hint", reset: "#reset" })),
        ...["wyjedz-autkiem", "atomy-na-lodzie", "winda-i-pietra", "kto-kogo-karmi", "wieza-muzykantow", "szkielet-pod-ziemia", "niespodzianka", "budowle-i-cienie"].map(id => ({ id, hint: "#hintBtn", reset: "#resetBtn", wakeMs: 20_000 })),
        ...["klocki-mario", "sudoku-mario"].map(id => ({ id, hint: "#hintBtn", reset: "#resetBtn" })),
        { id: "doprowadz-wode", hint: "#hintBtn", reset: "#resetBtn", singleTileL1: true },
      ].filter(t => chosen.includes(t.id));
      for (const t of targets) {
        const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
        const stateBox = { raw: "" };
        const page = await ctx.newPage();
        const { events } = await attachKidsEnv(page, { stateBox });
        if (t.wakeMs) await page.clock.install();
        await page.goto(`https://kids.local/${t.id}/index.html`, { waitUntil: "load" });
        await startGame(page);
        if (t.wakeMs) await page.clock.fastForward(t.wakeMs); // Ta żarówka czeka na własną próbę.

        // Zużyj dostępne podpowiedzi (maks. 2; w L1 z jednym obróconym kafelkiem 1 podpowiedź blokuje powtórkę)
        await page.click(t.hint, { timeout: 4000 });
        await page.waitForTimeout(180);
        if (t.id === "tangram-ksztalty") {
          assert(await page.isDisabled(t.hint), "W Tangramie można nałożyć na siebie dwie wskazówki");
          await page.click(t.reset); // Zakończ podświetlenie przed następną wskazówką.
        }
        const disabledAfter1 = await page.locator(t.hint).isDisabled().catch(() => false);
        if (!disabledAfter1) {
          await page.click(t.hint, { timeout: 4000 });
          await page.waitForTimeout(180);
        } else {
          assert(t.singleTileL1, `${t.id}: przycisk podpowiedzi zablokowany już po 1 kliknięciu`);
        }

        // Reset poziomu (nie może odnowić limitu!)
        const speechBeforeReset = events.speaks.length;
        await page.click(t.reset, { timeout: 4000 });
        await page.waitForTimeout(180);
        assert(!events.speaks.slice(speechBeforeReset).some(s => s.cheer),
          t.id + ": lektor przerywa kolejną próbę ogólnym komentarzem do resetu");

        // Ponowne otwarcie WebView z tym samym zapisanym stanem
        const page2 = await ctx.newPage();
        const { events: ev2 } = await attachKidsEnv(page2, { stateBox });
        await page2.goto(`https://kids.local/${t.id}/index.html`, { waitUntil: "load" });
        await startGame(page2);

        const hintState = await page2.evaluate((sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          return {
            text: (el.innerText || "").replace(/\s+/g, ""),
            disabled: !!el.disabled,
            ariaDisabled: el.getAttribute("aria-disabled"),
            cls: el.className || "",
          };
        }, t.hint);
        assert(hintState, `${t.id}: brak przycisku podpowiedzi ${t.hint}`);

        if (disabledAfter1) {
          // Po 1 podpowiedzi w L1 z jednym kafelkiem stan 💡1 musi przetrwać reset + reload (nie wraca do 💡2!)
          assert(hintState.text.endsWith("1") && !hintState.text.endsWith("2"), `${t.id}: reset+reload odnowił zużytą podpowiedź! stan=${JSON.stringify(hintState)}`);
        } else {
          const blockedState = hintState.disabled
            || hintState.ariaDisabled === "true"
            || /exhausted|used|off|empty|disabled/i.test(hintState.cls)
            || hintState.text.endsWith("0");
          assert(blockedState, `${t.id}: limit podpowiedzi NIE przetrwał resetu+reloadu! stan=${JSON.stringify(hintState)} raw=${stateBox.raw}`);

          const actionsBefore = ev2.actions.length, spokenBefore = ev2.speaks.length;
          if (!hintState.disabled) {
            await page2.click(t.hint, { timeout: 4000, force: true });
            await page2.click(t.hint, { timeout: 4000, force: true });
            await page2.waitForTimeout(120);
          }
          const said = [...ev2.speaks, ...ev2.speakSeqs].map(e => JSON.stringify(e));
          assert(new Set(said).size === said.length, t.id + ": lektor dwa razy ogłasza koniec podpowiedzi: " + said);
          if (t.id === "tangram-ksztalty") assert(ev2.speaks.length > spokenBefore, "Brak odpowiedzi na dotknięcie 💡0 w Tangramie");
          const badHint = ev2.actions.slice(actionsBefore).some((a) => a.action === "hint" || a.action === "hint_used");
          assert(!badHint, `${t.id}: 3. kliknięcie wykonało legalną podpowiedź mimo wyczerpania limitu!`);
        }
        assert(events.pageErrors.length === 0 && ev2.pageErrors.length === 0, `${t.id}: błędy JS`);
        await ctx.close();
      }
      return `${targets.length}/${targets.length} silników OK`;
    });

    // -------------------------------------------------------------------------
    // FLOW 4: Pomoc głosowa ? + przerwanie mowy + obrót ekranu w locie
    // -------------------------------------------------------------------------
    await runCheck("Flow 4: Pomoc ? (lektor + ▶ GRAJ! przerywa mowę) i obrót ekranu w locie (P -> L -> P)", async () => {
      const checkGames = [
        { id: "port-i-dzwig", help: "#btnHelp" },
        { id: "wyjedz-autkiem", help: "#helpBtn" },
        { id: "doprowadz-wode", help: "#helpBtn" },
        { id: "labirynt-palcem", help: "#help" },
      ];
      for (const g of checkGames) {
        const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        const { events } = await attachKidsEnv(page);
        await page.goto(`https://kids.local/${g.id}/index.html`, { waitUntil: "load" });
        await startGame(page);

        const speaksBefore = events.speaks.length + events.speakSeqs.length;
        await page.click(g.help, { timeout: 4000 });
        await page.waitForTimeout(220);
        const speaksAfterHelp = events.speaks.length + events.speakSeqs.length;
        assert(speaksAfterHelp > speaksBefore, `${g.id}: kliknięcie ${g.help} nie wywołało lektora`);

        const stopsBefore = events.stopSpeaks;
        await page.locator(closeGuide).click({ timeout: 4000 });
        await page.waitForTimeout(100);
        assert(events.stopSpeaks > stopsBefore, `${g.id}: zamknięcie pomocy nie przerwało lektora (stopSpeak)`);

        for (const vp of [{ width: 840, height: 385 }, { width: 411, height: 840 }]) {
          await page.setViewportSize(vp);
          await page.waitForTimeout(180);
          const ov = await page.evaluate(() => ({
            ovX: document.documentElement.scrollWidth > window.innerWidth + 2,
            ovY: document.documentElement.scrollHeight > window.innerHeight + 2,
          }));
          assert(!ov.ovX && !ov.ovY, `${g.id}: overflow po obrocie na ${vp.width}x${vp.height}`);
        }
        assert(events.pageErrors.length === 0, `${g.id}: błędy JS po pomocy/obrocie: ${events.pageErrors}`);
        await ctx.close();
      }
      return `${checkGames.length} gry P↔L + 🔊 OK`;
    });

    await runCheck("Flow 4b: Wznowienie zabawy po celu i pomocy", () =>
      openingFlow(browser, {attachKidsEnv, startGame, closeGuide, assert}));

    // -------------------------------------------------------------------------
    // FLOW 5: Mikro-immersja angielska (KidsBilingual) + bezpieczny dotyk (KidsSafeDrag)
    // -------------------------------------------------------------------------
    await runCheck("Flow 5: KidsBilingual (angielskie echo pochwały) i KidsSafeDrag (pointercancel->onCancel)", async () => {
      const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      const { events } = await attachKidsEnv(page, { echo: true });
      await page.goto("https://kids.local/wyjedz-autkiem/index.html", { waitUntil: "load" });
      await startGame(page);

      const res = await page.evaluate(() => {
        if (!window.KidsBilingual || !window.KidsSafeDrag) return { ok: false, reason: "missing globals" };
        window.KidsBilingual.reset();
        const echo = window.KidsBilingual.maybeEcho("Brawo!", { chance: 1 });
        const tooSoon = window.KidsBilingual.maybeEcho("Brawo!", { chance: 1 });

        const box = document.createElement("div");
        box.style.cssText = "position:fixed;left:10px;top:10px;width:60px;height:60px;";
        document.body.appendChild(box);
        let canceled = 0, dropped = 0;
        box.addEventListener("pointerdown", (ev) => {
          window.KidsSafeDrag.begin(ev, {
            slop: 4,
            onEnd() { dropped++; },
            onCancel() { canceled++; },
          });
        });
        box.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, isPrimary: true, clientX: 20, clientY: 20 }));
        window.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerId: 1, isPrimary: true, clientX: 50, clientY: 50 }));
        window.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: 1, isPrimary: true, clientX: 50, clientY: 50 }));
        const pointerCanceled = canceled === 1 && dropped === 0;
        // Po zmianie poziomu przycisk traci fokus czasem już w trakcie pierwszego ruchu.
        const levelButton = document.querySelector("#lvlLabel");
        levelButton.focus();
        box.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 2, isPrimary: true }));
        levelButton.blur();
        window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 2, isPrimary: true }));
        const movedAfterSelection = dropped === 1 && canceled === 1;
        box.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 3, isPrimary: true }));
        window.dispatchEvent(new FocusEvent("blur"));
        window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 3, isPrimary: true }));
        box.remove();
        return { ok: true, echo, tooSoon, pointerCanceled, movedAfterSelection, canceled, dropped };
      });

      assert(res.ok, `KidsBilingual/KidsSafeDrag nie załadowane: ${JSON.stringify(res)}`);
      assert(res.echo === "Well done!" && res.tooSoon === null, `zła kadencja KidsBilingual: ${JSON.stringify(res)}`);
      assert(res.pointerCanceled && res.movedAfterSelection && res.canceled === 2 && res.dropped === 1,
        `KidsSafeDrag nie rozróżnia anulowania gestu, zmiany fokusu i wyjścia z okna: ${JSON.stringify(res)}`);
      // W pierwszym ogródku wystarczy obrócić kolanko. Pierwsza pochwała w wizycie może już mieć echo.
      await page.goto("https://kids.local/doprowadz-wode/index.html", { waitUntil: "load" });
      await startGame(page);
      await page.evaluate(() => {
        Math.random = () => 0;
      });
      await page.click('#tiles button[aria-label*="kolanko"]');
      await page.waitForSelector("#nextBtn:not([hidden])", {timeout: 5000});
      assert(events.levels.some(e => e.level === 1 && e.success), "Ogródek nie zakwitł po obrocie kolanka");
      const echo = events.speakSeqs.at(-1);
      assert(echo?.length === 2 && echo[0].lang === "pl-PL" && echo[1].lang === "en-US"
        && echo[1].text === "Great job! Level complete!", "Brak nagranej pary PL/EN po wygranej");
      await ctx.close();
      return "echo po pierwszej wygranej i bezpieczny cancel";
    });

    // -------------------------------------------------------------------------
    // FLOW 6: Pełny stos 5->8 lat (realny library.json -> Java JVM -> Python CLI)
    // -------------------------------------------------------------------------
    await runCheck(`Flow 6: Realny library.json (${games.length} gier) -> Java Mastery/Rotation/Guest -> Python anomalies + coach`, async () => {
      const outDir = path.join(ROOT, "kids", "build", "e2e-classes");
      fs.mkdirSync(outDir, { recursive: true });
      execFileSync("javac", [
        "--release", "17", "-d", outDir,
        path.join(ROOT, "kids/src/pl/devices/kids/SessionMeter.java"),
        path.join(ROOT, "kids/src/pl/devices/kids/UnlockRules.java"),
        path.join(ROOT, "kids/src/pl/devices/kids/MasteryRules.java"),
        path.join(ROOT, "kids/src/pl/devices/kids/RotationRules.java"),
        path.join(ROOT, "kids/src/pl/devices/kids/ProfileRules.java"),
        path.join(ROOT, "kids/src/pl/devices/kids/ScreenBlocks.java"),
        path.join(ROOT, "tests/KidsE2eFlow.java"),
      ], { stdio: "pipe" });

      const catalogStdin = lib.games.map((g) => {
        const req = (g.learning && Array.isArray(g.learning.requiresAny)) ? g.learning.requiresAny.join(",") : "";
        for (const key of ["goal", "home", "observe", "challenge"]) {
          assert(g.learning?.[key]?.trim(), `${g.id} bez pola ${key} w karcie dla rodzica`);
        }
        return [g.id, g.group || "", g.tier || "", g.unlockDate || "", req, g.learning.domain, g.learning.stage].join("|");
      }).join("\n") + "\n";

      const javaOut = execFileSync("java", ["-cp", outDir, "pl.devices.kids.KidsE2eFlow"], {
        input: catalogStdin,
        encoding: "utf8",
      }).trim();
      assert(javaOut.startsWith("OK: KidsE2eFlow"), `Java E2E flow failed: ${javaOut}`);

      const tmpLib = fs.mkdtempSync(path.join(os.tmpdir(), "misiofon-e2e-"));
      try {
        fs.copyFileSync(LIB_PATH, path.join(tmpLib, "library.json"));
        const repDir = path.join(tmpLib, "reports");
        fs.mkdirSync(repDir, { recursive: true });

        const today = new Date().toISOString().slice(0, 10);
        const nowMs = Date.now();
        const iso = (ms) => new Date(ms).toISOString();
        const ndjson = [
          { type: "game_start", id: "port-i-dzwig", title: "Port i Dźwig", source: "shelf", profile: "main", tsMs: nowMs - 600_000, ts: iso(nowMs - 600_000) },
          { type: "game_level", id: "port-i-dzwig", title: "Port i Dźwig", level: 1, success: true, mistakes: 0, hints: 0, moves: 4, timeSec: 25, profile: "main", tsMs: nowMs - 550_000, ts: iso(nowMs - 550_000) },
          { type: "game_level", id: "port-i-dzwig", title: "Port i Dźwig", level: 2, success: true, mistakes: 1, hints: 0, moves: 5, timeSec: 32, profile: "main", tsMs: nowMs - 500_000, ts: iso(nowMs - 500_000) },
          { type: "game_level", id: "port-i-dzwig", title: "Port i Dźwig", level: 3, success: true, mistakes: 0, hints: 0, moves: 3, timeSec: 20, profile: "main", tsMs: nowMs - 450_000, ts: iso(nowMs - 450_000) },
          { type: "game", id: "port-i-dzwig", title: "Port i Dźwig", durationSec: 160, levelsCleared: 3, voiceClips: 4, voiceInterrupts: 0, completed: false, profile: "main", tsMs: nowMs - 440_000, ts: iso(nowMs - 440_000) },
          { type: "game", id: "koparka-hydrauliczna", title: "Koparka", durationSec: 120, levelsCleared: 1, voiceClips: 22, voiceInterrupts: 12, completed: false, profile: "main", tsMs: nowMs - 300_000, ts: iso(nowMs - 300_000) },
          { type: "game_start", id: "kosmodrom-orbity", title: "Kosmodrom", source: "guest", profile: "gosc", tsMs: nowMs - 200_000, ts: iso(nowMs - 200_000) },
          { type: "game_level", id: "kosmodrom-orbity", title: "Kosmodrom", level: 1, success: true, mistakes: 0, hints: 0, moves: 2, timeSec: 18, profile: "gosc", tsMs: nowMs - 150_000, ts: iso(nowMs - 150_000) },
          { type: "game", id: "kosmodrom-orbity", title: "Kosmodrom — pokaz gościa", durationSec: 1800, voiceClips: 400, levelsCleared: 1, completed: false, profile: "gosc", tsMs: nowMs - 140_000, ts: iso(nowMs - 140_000) },
          { type: "game_level", id: "port-i-dzwig", level: 0, success: true, hints: 4, ts: iso(nowMs - 100_000) },
          { type: "game_level", id: "port-i-dzwig", level: 4, scored: false, success: true, hints: 4, ts: iso(nowMs - 90_000) },
        ].map((e) => JSON.stringify(e)).join("\n") + "\n";

        fs.writeFileSync(path.join(repDir, "events.jsonl"), ndjson, "utf8");
        fs.writeFileSync(path.join(repDir, "progress.json"), JSON.stringify({
          masteryV2: {
            "port-i-dzwig": { recent: [1, 2, 3] },
            "waga-z-klockami": { recent: [1, 2, 1, 2] },
          },
          course: { "port-i-dzwig": [3, 16], "waga-z-klockami": [45, 80] },
        }), "utf8");
        fs.writeFileSync(path.join(repDir, "usage.json"), JSON.stringify({
          days: { [today]: { screenSec: 160, games: { "port-i-dzwig": 160 } } },
        }), "utf8");

        const anomOut = execFileSync("python3", [path.join(ROOT, "kids/kids_lib.py"), "--library", tmpLib, "anomalies", "--days", "7"], {
          encoding: "utf8",
          stdio: "pipe",
        });
        const insightsOut = execFileSync("python3", [path.join(ROOT, "kids/kids_lib.py"), "--library", tmpLib, "insights", "--days", "7"], {
          encoding: "utf8",
          stdio: "pipe",
        });
        execFileSync("python3", [path.join(ROOT, "kids/kids_lib.py"), "--library", tmpLib, "coach", "--days", "7"], {
          encoding: "utf8",
          stdio: "pipe",
        });

        assert(anomOut.includes("voice_chatter"), `anomalies nie wykryło gadatliwej gry (voice_chatter):\n${anomOut}`);
        assert(!anomOut.includes("Kosmodrom") && !anomOut.includes("hint_abuse"), "Gość lub zabawa bez oceny wywołały fałszywy alarm");
        assert(insightsOut.includes("🗣️ Często przerywany lektor") && !insightsOut.includes("Kosmodrom"), "Przerywanie lektora lub profil Gość uwzględniono błędnie");
        const brief = fs.readFileSync(path.join(repDir, "coach-brief.md"), "utf8");
        assert(brief.includes("**Gry** — 4.7 min (2 sesje)") && !brief.includes("pokaz gościa"), "Czas wizyty gościa wszedł do bilansu dziecka");
        assert(brief.includes("Próby i powroty") && brief.includes("ukończono 3/3") && brief.includes("1, 2, 3 |"), "Raport zawyża liczbę ukończonych prób");
        assert(brief.includes("Za półmetkiem** — Waga z klockami (45 z 80)\n- **W drodze** — Port i Dźwig (3 z 16)\n"), "Raport nie mówi, gdzie dziecko stoi według telefonu");
        const latest = lib.games.find(g => g.id === "koparka-hydrauliczna").learning;
        assert([latest.home, latest.observe, latest.challenge].every(s => brief.includes(s)), "Nie ma zadania poza ekranem z ostatniej gry dziecka");
        const trip = lib.expeditions.find(e => e.gameId === "port-i-dzwig");
        const episode = lib.videos.flatMap(s => s.episodes).find(ep => ep.id === trip.episodeId);
        assert(brief.includes("Proponowana Wyprawa") && brief.includes(trip.title) && brief.includes(episode.title),
          "Raport nie połączył gry o dźwigu z pytaniem i dostępnym filmem o budowie");
        return `${javaOut.replace("OK: KidsE2eFlow ", "")} + insights + coach-brief.md OK`;
      } finally {
        fs.rmSync(tmpLib, { recursive: true, force: true });
      }
    });

    // -------------------------------------------------------------------------
    // FLOW 7: Strona WWW Misiofon 1:1 (subpath /misiofon/ + przeciąganie myszką + ramka telefonu + Panel Rodzica)
    // -------------------------------------------------------------------------
    await runCheck("Flow 7: Strona WWW 1:1 (build_web.py -> HTTP /misiofon/ -> myszka drag -> wygrana -> Panel Rodzica)", async () => {
      execFileSync("python3", [path.join(ROOT, "scripts/build_web.py"), "--standalone"], { stdio: "pipe" });
      const webRoot = path.join(ROOT, "dist", "web");

      const server = http.createServer((req, res) => {
        const rawPath = (req.url || "/").split("?")[0];
        if (!rawPath.startsWith("/misiofon/")) {
          res.writeHead(404); res.end("Not found"); return;
        }
        let rel = decodeURIComponent(rawPath.slice("/misiofon/".length));
        if (!rel || rel.endsWith("/")) rel += "index.html";
        const full = path.resolve(webRoot, rel);
        if (!full.startsWith(webRoot) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
          res.writeHead(404); res.end("Not found"); return;
        }
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
        fs.createReadStream(full).pipe(res);
      });

      await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
      const { port } = server.address();
      const baseUrl = `http://127.0.0.1:${port}/misiofon/`;

      try {
        const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        const errs = [];
        const cspViolations = [];
        const failedReqs = [];
        const voiceM4aRequests = [];
        const hasPack = fs.existsSync(VOICE_MANIFEST_PATH);
        await page.addInitScript(() => {
          window.__CSP_VIOLATIONS__ = [];
          document.addEventListener("securitypolicyviolation", (e) => {
            window.__CSP_VIOLATIONS__.push(`${e.effectiveDirective}: ${e.blockedURI}`);
          });
        });
        if (!hasPack) await page.addInitScript(() => {
          const synth = window.speechSynthesis;
          const speak = synth.speak.bind(synth);
          synth.speak = utterance => {
            window.lastTts = { text: utterance.text, lang: utterance.lang };
            speak(utterance);
          };
        });
        page.on("pageerror", (e) => errs.push(String(e)));
        page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
        page.on("response", (r) => {
          if (r.status() >= 400) failedReqs.push(`${r.status()} ${r.url()}`);
          if ((r.status() === 200 || r.status() === 206) && /\/games\/_shared\/voice\/(pl|en)_[a-f0-9]+\.m4a$/.test(r.url())) {
            voiceM4aRequests.push(r.url());
          }
        });

        await page.goto(baseUrl, { waitUntil: "networkidle", timeout: 15000 });

        // 7a. Katalog, półka, etapy i faktyczne dziedziny z library.json.
        const allCount = await page.locator("#gamesGrid .game-card").count();
        assert(allCount === games.length, `strona pokazała ${allCount} kart zamiast ${games.length}`);

        // Zeszyt i książeczki do druku: każda strona mieści się na kartce, rysunki i czcionka są na miejscu.
        const booklet = await ctx.newPage();
        booklet.on("pageerror", (e) => errs.push(String(e)));
        const cards = [];
        for (const href of await page.locator(".pillars a").evaluateAll(links => links.map(a => a.getAttribute("href")))) {
          await booklet.goto(new URL(href, baseUrl).href, { waitUntil: "load" });
          const paper = await booklet.evaluate(async () => {
            await document.fonts.ready;
            return {
              sheets: document.querySelectorAll(".sheet").length,
              tooLong: [...document.querySelectorAll(".sheet, .page")].filter(s => s.scrollHeight > s.clientHeight + 1).map(s => s.dataset.page || s.dataset.foot),
              lost: [...document.querySelectorAll("use")].filter(u => !document.querySelector(u.getAttribute("href"))).length,
              fonts: [...document.fonts].filter(f => f.status === "loaded").length,
              cards: [...document.querySelectorAll(".train .word")].map(w => w.textContent),
            };
          });
          assert(paper.sheets === 16 && !paper.tooLong.length && !paper.lost && paper.fonts === 2, `Do druku, ${href}: ${JSON.stringify(paper)}`);
          cards.push(...paper.cards);
        }
        // Karty do czytania idą trasą „Pociągu”: każde słowo z mówiącej stacji raz, w kolejności nauki.
        await booklet.goto(new URL("games/pociag-glosek/index.html", baseUrl).href, { waitUntil: "load" });
        const taught = await booklet.evaluate(() => [...new Set(routes.syllables.flatMap(i => LEVELS[i]).filter(t => t.parts && !t.given).map(t => t.word))]);
        assert(taught.length > 100 && cards.join() === taught.join(), `Karty w zeszycie: ${cards.length}, słowa na trasie „Pociągu”: ${taught.length}`);
        // Książeczki mają te same zdania i rysunki co gra.
        await booklet.goto(new URL("games/czytanie-przygoda/index.html", baseUrl).href, { waitUntil: "load" });
        const printed = path.join(ROOT, "web/druk/ksiazeczki.html"), saved = fs.readFileSync(printed, "utf8"), fresh = await fillBooklets(booklet, saved);
        if (process.env.UPDATE_BOOKLETS) fs.writeFileSync(printed, fresh);
        else assert(fresh === saved, "Książeczki do druku są inne niż w grze: UPDATE_BOOKLETS=1 E2E_FILTER='Flow 7:' node tests/test_kids_e2e_flow.mjs");
        await booklet.close();

        await page.click("#modeShelfBtn");
        const shelfCount = await page.locator("#gamesGrid .game-card").count();
        assert(shelfCount === 3, `półka pokazała ${shelfCount} gier zamiast 3`);
        assert(!await page.isVisible(".hero") && !await page.isVisible(".expeditions-section"), "Półka pokazuje dodatkowe gry nad kafelkami");

        await page.click("#modeAllBtn");
        const catalog = JSON.parse(fs.readFileSync(path.join(webRoot, "data/catalog.json"), "utf8"));
        assert(catalog.hasVoicePack === hasPack, "Katalog WWW źle określa dostępność paczki głosowej");
        if (hasPack) {
          const voiceDir = path.join(webRoot, "games/_shared/voice");
          const manifest = JSON.parse(fs.readFileSync(path.join(voiceDir, "manifest.json"), "utf8"));
          const files = new Set(["manifest.json", ...Object.values(manifest)]);
          assert(!fs.lstatSync(voiceDir).isSymbolicLink() && fs.readdirSync(voiceDir).length === files.size
            && [...files].every(file => fs.statSync(path.join(voiceDir, file)).size > 0),
            "Paczka WWW zawiera nieużywane nagrania lub brakuje aktywnego nagrania");
        }
        assert(!catalog.videos && !catalog.audio && !catalog.games.some(g => g.domainLabel === "Edukacja"), "W katalogu są prywatne media lub błędna dziedzina");
        assert(!catalog.games.some(g => ["pomoz-robotowi","waga-z-klockami","szachy-mario","uloz-obrazek","wzory-i-rytmy","policz-zwierzatka","geografia-mario","slowka-mario"].includes(g.id) && g.bilingual), "Oznaczenie PL/EN na grze bez zmiany języka");
        if (switchedGames.size) {
          const wrong = catalog.games.filter(g => g.bilingual !== switchedGames.has(g.id));
          assert(!wrong.length, "Etykieta PL/EN nie zgadza się z działaniem gry " + wrong.map(g => g.id));
        }
        await page.click('[data-cat="jezyk"]');
        const languages = await page.locator(".game-card").evaluateAll(cards => cards.map(c => c.dataset.gameId));
        assert(["czytanie-przygoda", "pociag-glosek", "slowka-mario"].every(id => languages.includes(id)), "Filtr języka nie pokazuje wszystkich ćwiczeń");
        await page.click('[data-cat="all"]');
        await page.click('[data-stage="4"]');
        assert(await page.locator(".game-card").count() === lib.games.filter(g => g.learning.stage === 4).length, "Brak najtrudniejszych wyzwań");
        await page.click('[data-stage="0"]');
        await page.fill("#searchInput", "dźwig");
        const searchCount = await page.locator("#gamesGrid .game-card").count();
        assert(searchCount === 1, `wyszukiwanie 'dźwig' zwróciło ${searchCount} zamiast 1`);
        await page.fill("#searchInput", "");

        // 7b. Prawdziwe przeciąganie MYSZKĄ w Wyjedź autkiem wewnątrz iframe
        await page.click('.game-card[data-game-id="wyjedz-autkiem"]');
        await page.waitForSelector("#playerOverlay:not([hidden])");
        const carFrame = page.frameLocator("#gameFrame");
        await carFrame.locator(".block").first().waitFor({ state: "visible", timeout: 5000 });
        await startGame(carFrame);
        assert(!await carFrame.locator("#vPlayBtn").isVisible(), "Pomoc zasłoniła parking");
        await page.waitForTimeout(250);

        // Znajdź pierwszy poziomy blok autka i przeciągnij go realną myszką w lewo/prawo
        const dragResult = await page.evaluate(() => {
          const ifr = document.getElementById("gameFrame");
          const doc = ifr.contentDocument;
          const blocks = Array.from(doc.querySelectorAll(".block"));
          const ir = ifr.getBoundingClientRect();
          for (const b of blocks) {
            const r = b.getBoundingClientRect();
            const isHoriz = r.width > r.height * 1.25;
            if (isHoriz) {
              return {
                x: ir.left + r.left + r.width / 2,
                y: ir.top + r.top + r.height / 2,
                beforeLeft: Math.round(r.left),
                cls: b.className,
                dx: 90,
                dy: 0,
              };
            }
          }
          return null;
        });
        assert(dragResult, "nie znaleziono poziomego autka w wyjedz-autkiem");
        await page.mouse.move(dragResult.x, dragResult.y);
        await page.mouse.down();
        await page.mouse.move(dragResult.x + dragResult.dx, dragResult.y, { steps: 10 });
        await page.mouse.up();
        await page.waitForTimeout(150);
        // Spróbuj także w przeciwną stronę, jeśli startowo stało przy prawej ścianie
        const leftAfterRight = await page.evaluate(() => {
          const doc = document.getElementById("gameFrame").contentDocument;
          const b = Array.from(doc.querySelectorAll(".block")).find((el) => el.getBoundingClientRect().width > el.getBoundingClientRect().height * 1.25);
          return b ? Math.round(b.getBoundingClientRect().left) : -1;
        });
        let movedByMouse = Math.abs(leftAfterRight - dragResult.beforeLeft) >= 15;
        if (!movedByMouse) {
          await page.mouse.move(dragResult.x, dragResult.y);
          await page.mouse.down();
          await page.mouse.move(dragResult.x - dragResult.dx, dragResult.y, { steps: 10 });
          await page.mouse.up();
          await page.waitForTimeout(150);
          const leftAfterLeft = await page.evaluate(() => {
            const doc = document.getElementById("gameFrame").contentDocument;
            const b = Array.from(doc.querySelectorAll(".block")).find((el) => el.getBoundingClientRect().width > el.getBoundingClientRect().height * 1.25);
            return b ? Math.round(b.getBoundingClientRect().left) : -1;
          });
          movedByMouse = Math.abs(leftAfterLeft - dragResult.beforeLeft) >= 15;
        }
        assert(movedByMouse, "przeciągnięcie myszką w Wyjedź autkiem nie przesunęło pojazdu!");

        // Wyjście natywnym przyciskiem Wstecz (⬅)
        await page.click("#nativeBackBtn");
        await page.locator("#playerOverlay").waitFor({ state: "hidden", timeout: 5000 });

        // 7c. Port i Dźwig w ramce telefonu + przejście M1 -> live telemetria w Panelu Rodzica!
        await page.click('.game-card[data-game-id="port-i-dzwig"]');
        await page.waitForSelector("#playerOverlay:not([hidden])");
        await page.click("#viewPortBtn");
        await page.waitForTimeout(200);
        const craneFrame = page.frameLocator("#gameFrame");
        await startGame(craneFrame);
        assert(!await craneFrame.locator("#btnHelpPlay").isVisible(), "Pomoc zasłoniła dźwig");
        // M1: podnieś ze stabilnego nabrzeża -> przesuń 7× w prawo nad barkę -> opuść
        await craneFrame.locator("#btnLift").click({ timeout: 4000 });
        await craneFrame.locator("#btnRight:not([disabled])").waitFor({ state: "visible", timeout: 4000 });
        for (let i = 0; i < 7; i++) {
          await craneFrame.locator("#btnRight").click({ timeout: 4000 });
          await page.waitForTimeout(45);
        }
        await craneFrame.locator("#btnLift").click({ timeout: 4000 });
        await craneFrame.locator("#btnNext.pulse").waitFor({ state: "visible", timeout: 6000 });

        // Sprawdź Panel Rodzica: telemetria na żywo musi pokazać wygraną M1!
        await page.click("#playerTelemetryBtn");
        await page.waitForSelector("#parentDrawer:not([hidden])");
        const kpiWins = (await page.textContent("#kpiWins") || "").trim();
        const evText = (await page.textContent("#eventLog") || "");
        assert(Number(kpiWins) >= 1 && evText.includes("Poziom 1 zaliczony"), `Panel Rodzica nie odebrał live wygranej: wins=${kpiWins} log=${evText.slice(0, 200)}`);

        // 7d. Z lokalną paczką wymagamy realnego .m4a. Czysta kopia repo korzysta z Web Speech.
        const voiceDiag = await page.evaluate(() => ({
          lastVoice: window.__MISIOFON_LAST_VOICE__ || null,
          hasPl: window.__MISIOFON_HOST__?.hasVoiceClip("Brawo!", "pl-PL") || false,
          hasEn: window.__MISIOFON_HOST__?.hasVoiceClip("Great job! Level complete!", "en-US") || false,
        }));
        if (hasPack) {
          assert(voiceDiag.hasPl && voiceDiag.hasEn, `hasVoiceClip MD5 nie rozpoznał nagrań PL/EN: ${JSON.stringify(voiceDiag)}`);
          assert(voiceDiag.lastVoice?.mode === "neural" && /\.m4a$/.test(voiceDiag.lastVoice.clip || ""),
            `lektor WWW nie użył nagrania neuralnego .m4a: ${JSON.stringify(voiceDiag)}`);
          assert(voiceM4aRequests.length >= 1, "Przeglądarka nie pobrała żadnego pliku .m4a lektora");
        } else {
          const tts = await page.evaluate(() => window.lastTts);
          assert(!voiceDiag.hasPl && !voiceDiag.hasEn && !voiceM4aRequests.length && voiceDiag.lastVoice?.mode === "tts"
            && tts?.lang === "pl-PL" && tts.text === voiceDiag.lastVoice.text, "Bez paczki nie przekazano kwestii do Web Speech");
        }

        // 7e. Karty są dostępne podczas gry i po wyjściu, bez mieszania z dziennikiem.
        assert(await page.inputValue("#lessonGame") === "port-i-dzwig", "Panel nie otwiera zabawy dla bieżącej gry");
        assert((await page.innerText("#lessonRecent")).includes("1 z 1"), "Brak wyniku bieżącej gry w karcie");
        const lessonRows = await page.evaluate(() => {
          const select = document.getElementById("lessonGame");
          return [...select.options].map(opt => {
            select.value = opt.value;
            select.dispatchEvent(new Event("change"));
            const fields = [...document.querySelectorAll("#lessonCard [data-lesson]")];
            return [opt.value, Object.fromEntries(fields.map(node => [node.dataset.lesson, node.textContent]))];
          });
        });
        assert(lessonRows.length === games.length, "Lista zabaw rodzica jest niepełna");
        const rendered = new Map(lessonRows);
        for (const game of lib.games) {
          for (const key of ["goal", "home", "challenge", "observe"]) {
            assert(rendered.get(game.id)?.[key] === game.learning[key], `Zła karta dla rodzica: ${game.id} / ${key}`);
          }
        }
        await page.selectOption("#lessonGame", "teatr-cieni");
        assert(!await page.isVisible("#lessonRecent"), "Pokazano wynik innej gry na karcie bez prób");
        await page.click("#lessonChallenge summary");
        assert(await page.isVisible('[data-lesson="challenge"]'), "Nie można rozwinąć drugiego wariantu");

        // 7f. Ten sam rzeczywisty mostek co wyżej. Dokładamy zdarzenia brzegowe z różnych trybów.
        const ledger = await page.evaluate(() => {
          const kb = document.getElementById("gameFrame").contentWindow.KidsBridge;
          function attempt(level, pass, detail = {}) {
            kb.logAction("level_start", JSON.stringify({level, ...detail}));
            kb.logLevel(level, pass, 0, 0, 4, 20);
          }
          const snapshot = () => JSON.parse(localStorage.getItem("misiofon_web_progress_v1"));
          attempt(0, true);
          attempt(2, true, {scored: false});
          attempt(3, true, {mode: "sandbox"});
          attempt(4, true, {mode: "creator"});
          const afterFree = snapshot();
          attempt(2, true);
          attempt(3, true, {step: 127});
          const three = snapshot();
          attempt(4, false);
          kb.logLevel(3, true, 0, 0, 4, 21); // zły poziom
          kb.logLevel(4, true, 1, 0, 5, 23); // poprawa bez ponownego otwierania planszy
          kb.logLevel(4, true, 1, 0, 5, 23); // duplikat
          const corrected = snapshot();
          for (let i=0; i<3; i++) attempt(5, false);
          return [afterFree, three, corrected, snapshot()];
        });
        const [start, three, corrected, older] = ledger;
        const craneSkill = record => record.skills["port-i-dzwig"];
        assert((await page.textContent("#eventLog")).includes("Poziom 127 zaliczony")
          && craneSkill(three).recent.includes(3) && !craneSkill(three).recent.includes(127),
          "Numer kroku na ekranie pomylony z identyfikatorem postępu");
        assert(start.wins === 1 && start.cleanWins === 1, "Wolna zabawa dodała wygrane");
        assert(three.wins === 3 && corrected.wins === 4 && corrected.cleanWins === 4, "Wynik po poprawie lub duplikacie jest niespójny z Androidem");
        assert(craneSkill(older).recent.length === 6, "Okno musi liczyć ostatnie sześć prób");
        assert(await page.inputValue("#lessonGame") === "teatr-cieni" && await page.isVisible('[data-lesson="challenge"]'), "Telemetria przełączyła kartę rodzica");
        await page.selectOption("#lessonGame", "port-i-dzwig");
        assert((await page.innerText("#lessonRecent")).includes("2 z 6"), "Karta pomija nieudane próby albo zawiera stare wyniki");
        // Miarą postępu są zaliczone plansze z całej trasy. Podaje je gra, a połowa trasy daje puchar.
        const [cleared, boards] = craneSkill(older).course;
        const place = () => page.locator(".m-row").filter({has: page.locator("strong", {hasText: "Port i Dźwig"})}).locator(".m-badge").textContent();
        assert(cleared === 1 && boards >= 16 && await place() === `1 z ${boards}` && await page.textContent("#statMastered") === "0",
          `Po jednej wygranej rodzic widzi „${await place()}”, a gra podała ${cleared} z ${boards}`);
        await page.evaluate(total => document.getElementById("gameFrame").contentWindow.KidsBridge.reportCourse(2, total), boards);
        assert(await place() === `2 z ${boards}`, "Otwarty panel czeka z nowym wynikiem na kolejne zdarzenie");
        await page.evaluate(([done, total]) => {
          const kb = document.getElementById("gameFrame").contentWindow.KidsBridge;
          kb.logAction("level_start", JSON.stringify({level: 2}));
          kb.logLevel(2, true, 0, 0, 4, 20);
          kb.reportCourse(done, total);
        }, [Math.ceil(boards / 2), boards]);
        assert(await place() === `🏆 ${Math.ceil(boards / 2)} z ${boards}` && await page.textContent("#statMastered") === "1", "Połowa trasy nie dała pucharu");
        await page.evaluate(() => {
          const kb = document.getElementById("gameFrame").contentWindow.KidsBridge;
          kb.logAction("level_start", JSON.stringify({level: 3}));
          kb.logLevel(3, true, 1, 0, 4, 20);
        });
        assert((await page.innerText("#lessonRecent")).includes("3 z 6"), "Otwarta karta nie odświeżyła wyniku");
        await page.click("#parentCloseBtn");
        await page.click("#nativeBackBtn");
        assert(await page.textContent('.game-card[data-game-id="port-i-dzwig"] .mastered:visible') === `🏆 ${Math.ceil(boards / 2)} z ${boards}`,
          "Po powrocie do katalogu brakuje pucharu na kafelku gry");
        await page.evaluate(() => {
          const saved = JSON.parse(localStorage.getItem("misiofon_web_progress_v1"));
          saved.skills["teatr-cieni"] = { recent: [1, 2, 3], levels: [1, 2, 3], mastered: true };
          localStorage.setItem("misiofon_web_progress_v1", JSON.stringify(saved));
        });
        await page.reload({waitUntil:"networkidle"});
        await page.click("#parentBtn");
        assert(await page.inputValue("#lessonGame") === "port-i-dzwig" && await page.textContent("#statMastered") === "1", "Po otwarciu nie ma ostatniej gry, zniknął puchar albo dostała go gra bez policzonej trasy");
        for (const [width, height] of [[360,740], [411,840], [840,385]]) {
          await page.setViewportSize({width,height});
          await page.click('#lessonChallenge summary');
          await page.locator('[data-lesson="challenge"]').scrollIntoViewIfNeeded();
          assert(await page.evaluate(() => {
            const box = document.querySelector(".drawer-body");
            return box.scrollWidth <= box.clientWidth && document.documentElement.scrollWidth <= innerWidth;
          }), `Karta rodzica wychodzi poza ekran ${width}×${height}`);
          await page.click('#lessonChallenge summary');
        }
        await page.click("#parentCloseBtn");
        await page.clock.setFixedTime(new Date("2026-12-19T13:00:00Z"));
        await page.click("#modeShelfBtn");
        const shelf = () => page.locator(".game-card").evaluateAll(cards => cards.map(c => c.dataset.gameId));
        const initialShelf = await shelf();
        assert(initialShelf.every(id => {
          const g = lib.games.find(g => g.id === id);
          return g.unlockDate <= "2026-12-19" || g.learning.requiresAny.includes("port-i-dzwig");
        }), "Półka ujawniła niedostępną grę");
        // Trzy kafle nie zmieszczą pięciu dziedzin naraz, więc każda ma swoją kolej w ciągu paru dni.
        const groups = new Set();
        for (let day = 10; day < 15; day++) {
          await page.clock.setFixedTime(new Date(`2027-02-${day}T11:00:00Z`));
          await page.click("#modeShelfBtn");
          const laterShelf = await shelf();
          assert(laterShelf.length === 3, `Półka ma ${laterShelf.length} gry zamiast 3`);
          for (const id of laterShelf) {
            const g = catalog.games.find(g => g.id === id);
            groups.add(["jezyk","tworczosc"].includes(g.category) ? g.category : g.group);
          }
        }
        assert(groups.size === 5, "Półka przez pięć dni nie pokazała wszystkich dziedzin: " + [...groups]);

        // Własne dźwięki gry mają być słyszalne przy włączonej muzyce.
        // Obserwuj realny element audio, bez podmiany odtwarzacza.
        if (catalog.hasMusic) {
          await page.click("#modeAllBtn");
          await page.evaluate(() => {
            const play = HTMLMediaElement.prototype.play;
            HTMLMediaElement.prototype.play = function (...args) {
              if (this.dataset.file) window.backgroundTrack = this;
              return play.apply(this, args);
            };
          });
          await page.click("#musicBtn");
          await page.waitForFunction(() => window.backgroundTrack?.currentTime > 0, null, {timeout: 5000});
          for (const id of ["warsztat-tworczy", "wnetrze-pianina", "zmien-regule", "pociag-glosek",
            "czytanie-przygoda", "slowka-mario", "popraw-misia", "akademia-detektywa"]) {
            await page.click('.game-card[data-game-id="' + id + '"]');
            assert(await page.evaluate(() => window.backgroundTrack.paused), "Muzyka zagłusza zadanie w " + id);
            assert(!await page.isVisible("#playerMusicBtn"), "Nieaktywny przycisk muzyki w " + id);
            await page.click("#nativeBackBtn");
            await page.waitForFunction(() => !window.backgroundTrack.paused, null, {timeout: 3000});
          }
          await page.click('.game-card[data-game-id="port-i-dzwig"]');
          assert(await page.isVisible("#playerMusicBtn") && !await page.evaluate(() => window.backgroundTrack.paused),
            "W innych grach nadal ma działać wybrana muzyka");
          await page.click("#nativeBackBtn");
          await page.click("#musicBtn");
        }

        // W ramce Pociągu nazwa funkcji rysującej nie może zastąpić window.parent.
        // Od połączenia z panelem zależą lektor, wyciszenie i zapis wyników.
        await page.click("#modeAllBtn");
        await page.click('.game-card[data-game-id="pociag-glosek"]');
        const train = page.frameLocator("#gameFrame");
        await train.locator("#kidsStartPlay").waitFor();
        assert(await page.evaluate(() => document.getElementById("gameFrame").contentWindow.parent === window),
          "Pociąg Głosek odłączony od panelu i wspólnego lektora");
        const expectVoice = (lang, text) => page.waitForFunction(({lang, text, hasPack}) => {
          const v = hasPack ? window.__MISIOFON_LAST_VOICE__ : window.lastTts;
          return (!hasPack || v?.mode === "neural") && v?.lang === lang && v.text === text;
        }, {lang, text, hasPack}, {timeout: 3500});
        const goal = await train.locator("#kidsStartGoal").innerText();
        assert(!/mama/i.test(goal), "Karta pociągu zdradza odpowiedź");
        assert(await page.evaluate(() => {
          const a = document.getElementById("gameFrame").contentWindow.POCIAG_AUDIO;
          return Boolean(a && a.MP3 && a.MP3.length > 100000 && a.SYLLABLE_MP3 && a.SYLLABLE_MP3.length > 100000 && a.WHOLE_MP3);
        }), "Pociąg Głosek nie załadował wydzielonego audio-sprites.js w ramce WWW");
        await expectVoice("pl-PL", goal);
        await startGame(train);
        // Pusty zapis zaczyna od rodzin sylab, które śpiewa sam pociąg. Lektora słychać dopiero na stacji ze słowem.
        await train.locator("#btnLevels").click();
        await train.locator('[data-station="0"]').click();
        await expectVoice("pl-PL", "Ułóż z wagoników słowo mama.");
        await train.locator("#btnLang").click();
        await expectVoice("en-US", "Build the Polish word mama.");
        await page.click("#nativeBackBtn");

        // Reset z otwartej gry musi też zakończyć rozgrywkę z dawnym stanem w pamięci.
        const craneCard = '.game-card[data-game-id="port-i-dzwig"]';
        await page.click(craneCard);
        await startGame(page.frameLocator("#gameFrame"));
        const gameHint = page.frameLocator("#gameFrame").locator("#btnHint");
        await gameHint.click();
        assert((await gameHint.textContent()).includes("1"), "Nie zapisano podpowiedzi przed resetem");
        await page.click("#playerTelemetryBtn");
        page.once("dialog", dialog => dialog.dismiss());
        await page.click("#resetDemoBtn");
        assert(await page.isVisible("#playerOverlay") && await page.textContent("#kpiWins") !== "0", "Reset skasował wyniki mimo odmowy");
        page.once("dialog", dialog => dialog.accept());
        await page.click("#resetDemoBtn");
        assert(!await page.isVisible("#playerOverlay"), "Po resecie nadal działa gra ze starym zapisem");
        assert(await page.textContent("#kpiWins") === "0" && !await page.isVisible("#lessonRecent"), "Reset pominął wyniki rodzica");
        assert(await page.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith("misiofon_web_state_v1:"))),
          "Gra odtworzyła zapis po resecie");
        await page.click("#parentCloseBtn");
        await page.click(craneCard);
        await startGame(page.frameLocator("#gameFrame"));
        await gameHint.waitFor({state: "visible"});
        assert((await gameHint.textContent()).includes("2"), "Po resecie gra wciąż ma wcześniejszą podpowiedź");
        await page.click("#nativeBackBtn");

        // „Wstecz” w przeglądarce zamyka grę. „Dalej” ją przywraca, także po kilku grach zamkniętych przyciskiem.
        await page.click(craneCard);
        await page.goBack();
        assert(!await page.isVisible("#playerOverlay") && page.url() === baseUrl, "Wstecz nie wrócił z gry do listy: " + page.url());
        await page.goForward();
        assert(await page.isVisible("#playerOverlay") && page.url().endsWith("#game=port-i-dzwig"), "Dalej nie przywrócił gry");
        await page.click("#nativeBackBtn");
        assert(page.url() === baseUrl, "Po zamknięciu gry adres nadal na nią wskazuje");

        // Tytuł i gra są publiczne. Prywatne filmy i słuchowiska zostają w bibliotece domowej.
        assert(catalog.expeditions.length === lib.expeditions.length
          && catalog.expeditions.every(ex => !("trackId" in ex || "episodeId" in ex)), "Błędny katalog wypraw WWW");
        for (const trip of lib.expeditions) {
          await page.locator(".exp-card").filter({hasText: trip.title}).click({timeout: 3000});
          const game = lib.games.find(g => g.id === trip.gameId);
          assert(await page.textContent("#playerTitle") === game.title
            && await page.getAttribute("#gameFrame", "src") === game.entry, "Błędna gra dla wyprawy " + trip.id);
          await page.click("#nativeBackBtn");
        }

        // Regresja: częściowo uszkodzony zapis localStorage nie może wyzerować wygranych ani postępu.
        await page.evaluate(() => {
          localStorage.setItem("misiofon_web_progress_v1", JSON.stringify({
            wins: 5,
            skills: { "port-i-dzwig": { recent: "zepsute", course: [12, 16] } }
          }));
        });
        await page.reload({ waitUntil: "networkidle", timeout: 15000 });
        assert(await page.textContent("#statMastered") === "1", "Uszkodzony wpis skills wyzerował postęp po przeładowaniu");
        await page.click("#modeAllBtn");
        if (hasPack) {
          // Uszkodzone nagranie może wywołać zarówno error, jak i odrzucenie play().
          await page.route("**/games/_shared/voice/*.m4a", route =>
            route.fulfill({ contentType: "audio/mp4", body: "broken" }), { times: 1 });
          await page.evaluate(() => {
            window.ttsCalls = [];
            const speak = speechSynthesis.speak.bind(speechSynthesis);
            speechSynthesis.speak = u => {
              window.ttsCalls.push(u.text);
              speak(u);
            };
          });
        }
        await page.click('.game-card[data-game-id="port-i-dzwig"]');
        if (hasPack) {
          const goal = await page.frameLocator("#gameFrame").locator("#kidsStartGoal").innerText();
          await page.waitForFunction(() => window.ttsCalls.length > 0, null, {timeout: 3500});
          const calls = await page.evaluate(() => window.ttsCalls);
          assert(calls.length === 1 && calls[0] === goal, "Synteza po błędzie nagrania: " + JSON.stringify(calls));
        }
        await startGame(page.frameLocator("#gameFrame"));
        const afterCorrupt = await page.evaluate(() => {
          const kb = document.getElementById("gameFrame").contentWindow.KidsBridge;
          kb.logAction("level_start", JSON.stringify({ level: 1 }));
          kb.logLevel(1, true, 0, 0, 4, 20);
          return JSON.parse(localStorage.getItem("misiofon_web_progress_v1"));
        });
        assert(afterCorrupt.wins === 6 && String(afterCorrupt.skills["port-i-dzwig"].recent) === "1"
          && afterCorrupt.skills["port-i-dzwig"].course.length === 2,
          `Po naprawie uszkodzonego zapisu stan jest nieprawidłowy: ${JSON.stringify(afterCorrupt)}`);
        await page.click("#nativeBackBtn");

        const pageCsp = await page.evaluate(() => window.__CSP_VIOLATIONS__ || []);
        cspViolations.push(...pageCsp);
        assert(cspViolations.length === 0, `naruszenia CSP na stronie WWW: ${JSON.stringify(cspViolations)}`);
        assert(errs.length === 0, `błędy JS na stronie WWW: ${JSON.stringify(errs)}`);
        assert(failedReqs.length === 0, `błędy HTTP (404/500) na stronie WWW: ${JSON.stringify(failedReqs)}`);
        await ctx.close();
        const voice = hasPack ? `lektor neuralny (${voiceM4aRequests.length}× .m4a)` : "Web Speech PL/EN";
        return `${allCount} kart, ${lib.expeditions.length} wypraw, półka 3, myszka drag OK, ${voice} + live Panel Rodzica OK`;
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });
    // -------------------------------------------------------------------------
    // FLOW 8: Nowa fala 9 gier ROI (mieszanie farb, czysta dedukcja, misje LEGO + samoocena, trwałość 2💡)
    // -------------------------------------------------------------------------
    await runCheck("Flow 8: Nowa fala ROI — mieszanie farb (warsztat-tworczy), dedukcja (detektyw), misje LEGO i 2💡", async () => {
      // 8a. Warsztat Twórczy L1: żółty (#tube1) + niebieski (#tube2) -> Mieszaj (#mixBtn) -> Maluj (#paintBtn) = zielona żabka!
      {
        const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        const { events } = await attachKidsEnv(page);
        await page.goto("https://kids.local/warsztat-tworczy/index.html", { waitUntil: "load" });
        await startGame(page);
        await page.click("#tube1", { timeout: 4000 });
        await page.click("#tube2", { timeout: 4000 });
        await page.click("#mixBtn", { timeout: 4000 });
        await page.waitForTimeout(1250);
        await page.click("#paintBtn", { timeout: 4000 });
        const deadline = Date.now() + 4500;
        while (Date.now() < deadline && !events.levels.some((l) => l.level === 1 && l.success === true)) {
          await page.waitForTimeout(100);
        }
        assert(events.pageErrors.length === 0, `warsztat-tworczy errors: ${events.pageErrors}`);
        assert(events.levels.some((l) => l.level === 1 && l.success === true), `warsztat-tworczy L1 nie zaliczone: ${JSON.stringify(events.levels)}`);
        await ctx.close();
      }

      // 8b. Akademia Detektywa L1 (losowa kolejność kart + cichy stempel bez zdradzania!)
      {
        const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        const { events } = await attachKidsEnv(page);
        await page.goto("https://kids.local/akademia-detektywa/index.html", { waitUntil: "load" });
        await startGame(page);
        const cards = page.locator("#board button.photo");
        const cnt = await cards.count();
        assert(cnt === 3, `akademia-detektywa L1 powinna mieć 3 karty kandydatów, ma: ${cnt}`);
        // Odczytaj wizualnie cechy portretu dla L1 ("red noHat": czerwony szalik #ed3340 i brak kapelusza #h)
        const targetIdx = await page.evaluate(() => {
          const btns = Array.from(document.querySelectorAll("#board button.photo"));
          return btns.findIndex((b) => {
            const html = b.innerHTML;
            return html.includes("#ed3340") && !html.includes('href="#h"');
          });
        });
        assert(targetIdx >= 0, "nie znaleziono portretu z czerwonym szalikiem i bez kapelusza w L1");
        // Cichy stempel: sprawcę też da się skreślić i nic go nie zdradza. Przy ostatniej osobie gra sama podaje lupę.
        for (const i of [targetIdx, (targetIdx + 1) % cnt]) await cards.nth(i).click({ timeout: 4000 });
        const stampedCount = await page.locator("#board button.photo.out").count();
        assert(stampedCount === 2 && !events.levels.length, `stempel zdradził sprawcę zamiast skreślić dowolne karty (${stampedCount}/2)`);
        assert(await page.getAttribute("#point", "aria-pressed") === "true", "przy ostatniej osobie lupa nie włączyła się sama");
        await cards.nth(targetIdx).click({ timeout: 4000 });
        const deadline = Date.now() + 4000;
        while (Date.now() < deadline && !events.levels.some((l) => l.level === 1 && l.success === true)) {
          await page.waitForTimeout(100);
        }
        assert(events.pageErrors.length === 0, `akademia-detektywa errors: ${events.pageErrors}`);
        assert(events.levels.some((l) => l.level === 1 && l.success === true), `akademia-detektywa L1 nie zaliczone: ${JSON.stringify(events.levels)}`);
        await ctx.close();
      }

      // 8c. Misje Inżyniera LEGO M1: kliknij Zrobione (#done) -> samoocena (#effort) -> logLevel(0) (nie zawyża MasteryRules!) + offline_mission_done!
      {
        const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        const { events } = await attachKidsEnv(page);
        await page.goto("https://kids.local/misje-poza-ekranem/index.html", { waitUntil: "load" });
        await startGame(page);
        for (const lang of ["en-US", "pl-PL"]) {
          await page.click("#lang");
          for (let id = 24; id >= 1; id--) {
            await page.click("#lvlLabel");
            const before = events.speaks.length;
            await page.click('#panel button[data-id="' + id + '"]');
            const goal = events.speaks.at(-1);
            const words = goal?.text.trim().split(/\s+/).length || 0;
            assert(events.speaks.length === before + 1 && goal.lang === lang && words >= 3 && words <= 7,
              "Brak krótkiego celu misji " + id + " " + lang + " " + JSON.stringify(goal));
            const task = await page.textContent("#task");
            await page.click("#listen");
            assert(events.speaks.at(-1).text === task && events.speaks.at(-1).lang === lang,
              "Misja " + id + " nie czyta zadania na życzenie w " + lang);
          }
        }
        assert(!events.levels.length, "Samo przeglądanie misji dało wynik");
        await page.evaluate(() => { state.started -= 60000; }); // dziecko robi misję przez minutę
        await page.click("#done", { timeout: 4000 });
        await page.click("#effort", { timeout: 4000 });
        const deadline = Date.now() + 4000;
        while (Date.now() < deadline && !events.actions.some((a) => a.action === "offline_mission_done")) {
          await page.waitForTimeout(100);
        }
        assert(events.pageErrors.length === 0, `misje-poza-ekranem errors: ${events.pageErrors}`);
        assert(events.levels.some((l) => l.level === 0 && l.success === true), `misje-poza-ekranem powinny raportować level=0 (nieoceniane dla MasteryRules): ${JSON.stringify(events.levels)}`);
        assert(events.actions.some((a) => a.action === "offline_mission_done"), `brak telemetrii samooceny: ${JSON.stringify(events.actions)}`);
        await ctx.close();
      }

      // 8d. Trwały limit 2 podpowiedzi po resecie i reloadzie w 4 kolejnych nowych grach ROI
      const roiHints = [
        { id: "czytanie-przygoda", hint: "#btnHint", reset: "#btnReset" },
        { id: "port-przedsiebiorcy", hint: "#btnHint", reset: "#btnReset" },
        { id: "cialo-i-roslina", hint: "#btnHint", reset: "#btnReset" },
        { id: "popraw-misia", hint: "#hintBtn", reset: "#resetBtn" },
      ];
      for (const t of roiHints) {
        const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
        const stateBox = { raw: "" };
        const page = await ctx.newPage();
        await attachKidsEnv(page, { stateBox });
        await page.goto(`https://kids.local/${t.id}/index.html`, { waitUntil: "load" });
        await startGame(page);
        await page.click(t.hint, { timeout: 4000 });
        await page.waitForTimeout(150);
        await page.click(t.hint, { timeout: 4000 });
        await page.waitForTimeout(150);
        await page.click(t.reset, { timeout: 4000 });
        await page.waitForTimeout(150);

        const page2 = await ctx.newPage();
        const { events: ev2 } = await attachKidsEnv(page2, { stateBox });
        await page2.goto(`https://kids.local/${t.id}/index.html`, { waitUntil: "load" });
        await startGame(page2);
        const hs = await page2.evaluate((sel) => {
          const el = document.querySelector(sel);
          return el ? { text: (el.innerText || "").replace(/\s+/g, ""), disabled: !!el.disabled, aria: el.getAttribute("aria-disabled") } : null;
        }, t.hint);
        assert(hs && (hs.disabled || hs.aria === "true" || hs.text.endsWith("0")), `${t.id}: limit 2💡 nie przetrwał reloadu (${JSON.stringify(hs)})`);
        assert(ev2.pageErrors.length === 0, `${t.id}: pageErrors po reloadzie`);
        await ctx.close();
      }
      return "żabka z farby + detektyw (cichy stempel) + LEGO (level=0) + 4× trwałe 2💡 OK";
    });

    // -------------------------------------------------------------------------
    // FLOW 9: Bramka anty-banału (Anti-Triviality Bot Gate — AGENTS.md Kontrakt Dobrej Gry)
    // -------------------------------------------------------------------------
    await runCheck("Flow 9: Bramka anty-banału (dźwig kompromis, małe liczby hydrauliki, zero ściąg zegar/pianino/wynalazki)", async () => {
      // 9a. Port i Dźwig L5: mur blokuje pełne rozstawienie podpór + maks przeciwwaga bez ładunku przechyla dźwig w tył!
      {
        const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        const { events } = await attachKidsEnv(page);
        await page.goto("https://kids.local/port-i-dzwig/index.html", { waitUntil: "load" });
        await startGame(page);
        await page.click("#btnLevels", { timeout: 4000 });
        await page.click('#pickerGrid [data-level="5"]', { timeout: 4000 });
        await page.waitForTimeout(120);
        // Próba rozstawienia nóg na maks przy murze (L5) musi zostać zablokowana
        await page.click("#btnLegs", { timeout: 4000 });
        await page.click("#btnLegs", { timeout: 4000 });
        const legsTxt = (await page.textContent("#btnLegs") || "").trim();
        assert(legsTxt !== "⟵⟶", `L5 przy murze pozwoliło rozstawić najszersze nogi (${legsTxt})`);
        // Maks przeciwwaga przy pustym haku -> przechył w tył (tilt side=-1)!
        for (let i = 0; i < 4; i++) {
          await page.click("#btnCw", { timeout: 4000 });
          await page.waitForTimeout(40);
        }
        await page.waitForTimeout(350);
        const backTip = events.actions.some((a) => a.action === "tilt" && /"side"\s*:\s*-1/.test(a.detail));
        assert(backTip, `maks przeciwwaga przy pustym haku w L5 nie wywołała przechyłu w tył: ${JSON.stringify(events.actions)}`);
        assert(events.pageErrors.length === 0, `port-i-dzwig L5 errors: ${events.pageErrors}`);
        await ctx.close();
      }

      // 9b. Koparka Hydrauliczna: małe intuicyjne liczby (⚖️ 1..15, 💪 ×), zero abstrakcyjnych 2000 N / 300 N / bar
      {
        const html = fs.readFileSync(path.join(GAMES_DIR, "koparka-hydrauliczna", "index.html"), "utf8");
        assert(!/\b(300|500|1000|2000|7800)\s*N\b/.test(html), "koparka-hydrauliczna zawiera wielkie liczby w niutonach (300/2000 N)");
        assert(!/\b\d+\s*bar\b/i.test(html), "koparka-hydrauliczna zawiera jednostkę bar zamiast prostych proporcji");
        assert(html.includes("⚖️") && html.includes("💪"), "koparka-hydrauliczna powinna używać małych obrazkowych liczb ⚖️ i 💪");
      }

      // 9c. Zegar i Dzień L3: brak cyfrowej ściągi podczas ustawiania wskazówek
      {
        const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        const { events } = await attachKidsEnv(page);
        await page.goto("https://kids.local/zegar-i-dzien/index.html", { waitUntil: "load" });
        await startGame(page);
        await page.click("#lvlLabel", { timeout: 4000 });
        await page.click("#chapters button:last-child", { timeout: 4000 }); // zegar ma na liście własną zakładkę
        await page.click("#choices [data-level=\"3\"]", { timeout: 4000 });
        await page.waitForTimeout(150);
        const cheat = await page.evaluate(() => ({
          hidden: document.getElementById("display")?.hidden,
          timeText: (document.getElementById("time")?.textContent || "").trim(),
        }));
        assert(cheat.hidden === true && cheat.timeText === "", `zegar-i-dzien L3 pokazuje cyfrową ściągę przed Sprawdź: ${JSON.stringify(cheat)}`);
        assert(events.pageErrors.length === 0, `zegar-i-dzien L3 errors: ${events.pageErrors}`);
        await ctx.close();
      }

      // 9d. Wnętrze Pianina L4: zero strzałek ↑/↓, Hz ani ✓ zanim dziecko zagra strunę
      {
        const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        const { events } = await attachKidsEnv(page);
        await page.goto("https://kids.local/wnetrze-pianina/index.html", { waitUntil: "load" });
        await startGame(page);
        await page.click("#btnLevels", { timeout: 4000 });
        await page.locator("#pickerGrid button").nth(await page.evaluate(() => stepOf(4)-1)).click({ timeout: 4000 });
        await page.waitForTimeout(150);
        const pitchCheat = await page.evaluate(() => {
          const say = document.getElementById("say");
          return {
            pitchAttr: say ? say.getAttribute("data-pitch") : null,
            text: (say?.textContent || "").trim(),
          };
        });
        assert(!pitchCheat.pitchAttr && !/Hz|✓|↑|↓/.test(pitchCheat.text), `wnetrze-pianina L4 zdradza strój przed zagraniem: ${JSON.stringify(pitchCheat)}`);
        assert(events.pageErrors.length === 0, `wnetrze-pianina L4 errors: ${events.pageErrors}`);
        await ctx.close();
      }

      // 9e. Wynalazki Misia L1: natychmiastowe START bez zbudowania maszyny NIE może wygrać
      {
        const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        const { events } = await attachKidsEnv(page);
        await page.goto("https://kids.local/wynalazki-misia/index.html", { waitUntil: "load" });
        await startGame(page);
        await page.click("#run", { timeout: 4000 });
        await page.waitForTimeout(1200);
        assert(!events.levels.some((l) => l.success === true), `wynalazki-misia L1 wygrało samo bez ułożenia maszyny: ${JSON.stringify(events.levels)}`);
        assert(events.pageErrors.length === 0, `wynalazki-misia L1 errors: ${events.pageErrors}`);
        await ctx.close();
      }

      return "5/5 bramek anty-banału PASS";
    });

    const helpers = { attachKidsEnv, startGame, goNext, assert };
    await runCheck("Flow 10: Czytanie i słuchanie głosek", () => readingFlow(browser, helpers));
    await runCheck("Flow 11: Równowaga i równe grupy", () => mathFlow(browser, helpers));
    await runCheck("Flow 12: Ciężar, moment i ciśnienie", () => mechanicsFlow(browser, helpers));
    await runCheck("Flow 13: Oddech roślin i deszcz", () => natureFlow(browser, helpers));
    await runCheck("Flow 14: Światło i kolorowe cienie", () => shadowsFlow(browser, helpers));
    await runCheck("Flow 15: Różne trasy robota i samodzielne powtórki", () => robotFlow(browser, helpers));
    await runCheck("Flow 16: Pianino — wzór, melodia, próg, kołek i grubość ze słuchu, każde najpierw osobno", () => pianoFlow(browser, helpers));
    await runCheck("Flow 17: Trwały limit i nowa próba bez pomocy", () => hintsFlow(browser, helpers));
    await runCheck("Flow 18: Budowa i próby obciążeniowe wszystkich mostów", () => bridgesFlow(browser, helpers));
    await runCheck("Flow 19: Zmiana planszy bez fałszywej oceny", () => switchFlow(browser, helpers));
    await runCheck("Flow 20: Śluzy i przepływ wody", () => lockFlow(browser, helpers));
    await runCheck("Flow 21: Robot od strzałek po podprogramy", () => robotProgression(browser, helpers));
    await runCheck("Flow 22: Parkingi i minimalna liczba przesunięć", () => carsProgression(browser, helpers));
    await runCheck("Flow 23: Kolorowe szybki, obrót i kolejność warstw", () => glassFlow(browser, helpers));
    await runCheck("Flow 24: Sudoku od małych plansz do bloków", () => sudokuProgression(browser, helpers));
    await runCheck("Flow 25: Policz zwierzątka — 33 plansze w 12 rozdziałach, liczenie bez podawania sumy", () => countingFlow(browser, helpers));
    await runCheck("Flow 26: Pociąg, ciągłość sylab i osobny wybór głosek", () => syllablesFlow(browser, helpers));
    await runCheck("Flow 27: Małe ciężary i spokojny start na wadze", () => balanceProgression(browser, helpers));
    await runCheck("Flow 28: Lustro 50 poz., kontrast kolorów i pakiety 32–40 poz.", () => mirrorAndPacksFlow(browser, helpers));
    await runCheck("Flow 29: Krojownia bez komentarza do każdego cięcia", () => fractionsVoiceFlow(browser, helpers));
    await runCheck("Flow 30: Krojownia — cięcie od środka i drabinka ułamków", () => fractionsCutFlow(browser, helpers));
    await runCheck("Flow 31: Nowe poziomy — najpierw braki, potem dalej", () => gapsFlow(browser, { games: chosen, ...helpers }));
    await runCheck("Flow 32: Atomy na lodzie, wiązania i cała trasa", () => atomsFlow(browser, helpers));
    await runCheck("Flow 33: Dotknięcie drżącym palcem i po szybkim machnięciu", () => touchFlow(browser, { games: chosen, ...helpers }));
    await runCheck("Flow 34: Wyjście z planszy, na której dziecko utknęło", () => exitFlow(browser, { games: chosen, ...helpers }));
    await runCheck("Flow 35: Piaskownica materiałów — płynne rozwarstwianie oleju, wody i lodu bez blokad", async () => {
      const ctx = await browser.newContext({ viewport: { width: 411, height: 840 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      const { events } = await attachKidsEnv(page);
      try {
        await page.goto("https://kids.local/piaskownica-materialow/index.html");
        await startGame(page);
        const res = await page.evaluate(() => {
          // 1. L8: szybkie, równe rozwarstwienie mieszanki oleju i wody + zachowanie masy
          start(8);
          let w0 = 0, o0 = 0;
          for (let i = 0; i < N; i++) { if (cells[i] === WATER) w0++; else if (cells[i] === OIL) o0++; }
          for (let t = 0; t < 45; t++) step();
          let w1 = 0, o1 = 0, under = 0, maxOilY = 0, minWaterY = 999;
          for (let y = 30; y < 119; y++) for (let x = 1; x < 77; x++) {
            const c = cells[index(x, y)];
            if (c === OIL) {
              o1++;
              if (y > maxOilY) maxOilY = y;
              if (cells[index(x, y - 1)] === WATER) under++;
            } else if (c === WATER) {
              w1++;
              if (y < minWaterY) minWaterY = y;
            }
          }
          // Przejście L8: wytrzyj dolny korek, spuść czystą wodę, zamroź przejście
          brush(80, 105, ERASE, 8);
          for (let t = 0; t < 120; t++) step();
          for (let t = 0; t < 12; t++) { brush(80, 105, COOL, 14); step(); }
          const l8Won = measure();

          // 2. L15: woda wlana z boku do oleju rozlewa się po dnie zamiast zamarzać w kopcu
          start(15);
          rect(1, 80, 158, 39, OIL);
          rect(20, 50, 20, 30, WATER);
          for (let t = 0; t < 300; t++) step();
          let bottomWater = 0;
          for (let x = 1; x < 159; x++) if (cells[index(x, 118)] === WATER) bottomWater++;

          // 3. L15: olej uwięziony pod półką lodu w wodzie ucieka spod lodu na powierzchnię
          start(15);
          rect(1, 60, 158, 59, WATER);
          rect(40, 80, 80, 4, ICE);
          rect(45, 84, 70, 10, OIL);
          for (let t = 0; t < 360; t++) step();
          let oilUnderIce = 0;
          for (let y = 84; y < 119; y++) for (let x = 40; x < 120; x++) if (cells[index(x, y)] === OIL) oilUnderIce++;

          return { massOk: w0 === w1 && o0 === o1, under, gap: maxOilY - minWaterY, l8Won, bottomWater, oilUnderIce };
        });
        assert(res.massOk, `Zaburzona masa wody/oleju w L8: ${JSON.stringify(res)}`);
        assert(res.under === 0 && res.gap <= 1, `L8 nie rozwarstwił się równo w 45 krokach: ${JSON.stringify(res)}`);
        assert(res.l8Won, `L8 nie zaliczył się po wytarciu dolnego korka i zamrożeniu: ${JSON.stringify(res)}`);
        assert(res.bottomWater >= 140, `Woda nie rozlała się po dnie pod olejem (bottomWater=${res.bottomWater}/158)`);
        assert(res.oilUnderIce < 175, `Olej nadal uwięziony pod lodem (${res.oilUnderIce}/700)`);
        assert(events.pageErrors.length === 0, `pageErrors: ${events.pageErrors.join("; ")}`);
      } finally {
        await ctx.close();
      }
    });
    await runCheck("Flow 36: Elektryk — początek samym dotykaniem, działający obwód nie gaśnie", () => wiringFlow(browser, helpers));
    await runCheck("Flow 37: Fabryka pogody — wiatr spod palca i cała trasa rozdziałami", () => windFlow(browser, helpers));
    await runCheck("Flow 38: Pianino i Teatr cieni — głos przy nowym celu i odpowiedź na każdy dotyk", () => voicesFlow(browser, helpers));
    await runCheck("Flow 39: Autka — powrót na właściwy parking i 60 plansz ze szlabanem", () => gateFlow(browser, helpers));
    await runCheck("Flow 40: Cztery w rzędzie, Znajdź pary i Zmień Regułę — każdy dotyk ma odpowiedź", () => turnsFlow(browser, helpers));
    await runCheck("Flow 41: Zegar — pełne godziny, połówki i odczyt przed minutami", () => clockFlow(browser, helpers));
    await runCheck("Flow 42: Piaskownica, Lustra, Misje i Warsztat odpowiadają na każde dotknięcie", () => repliesFlow(browser, { games: chosen, ...helpers }));
    await runCheck("Flow 43: Przeprawa i Przelewanie — ciągnięcie palcem, kłótnie i łagodny początek", () => crossingFlow(browser, { games: chosen, ...helpers }));
    await runCheck("Flow 44: Waga i Port — ile brakuje i dokąd trafia moneta", () => scalesFlow(browser, { games: chosen, ...helpers }));
    await runCheck("Flow 45: Tangram, Ułóż i Klocki — wybierz, połóż, obróć samymi dotknięciami", () => piecesFlow(browser, helpers));
    await runCheck("Flow 46: Sad — dziesiątki i setka na skrzynkach", () => tensFlow(browser, helpers));
    await runCheck("Flow 47: Robot — napraw program", () => repairFlow(browser, helpers));
    await runCheck("Flow 48: Miś, Akademia i Szachy — wskazówki zamiast ściąg", () => cluesFlow(browser, helpers));
    await runCheck("Flow 49: Mapa — cel w kadrze i przesuwanie", () => mapFlow(browser, helpers));
    await runCheck("Flow 50: Czytanie — ciche stacje i zwoje czytane raz", () => silentFlow(browser, helpers));
    await runCheck("Flow 51: Koparka, Śluza i Stocznia — każdy dotyk ma odpowiedź", () => machinesFlow(browser, helpers));
    await runCheck("Flow 52: Winda — osiem domów od pięter do setki", () => liftFlow(browser, { games: chosen, ...helpers }));
    await runCheck("Flow 53: Sudoku i Skarb — zwierzak w ręce i łagodniejsze plansze", () => pickupFlow(browser, helpers));
    await runCheck("Flow 54: Wiatrak i Wynalazki — akumulator zbiera prąd, a ustawienie na oko dzwoni", () => crankFlow(browser, helpers));
    await runCheck("Flow 55: Kto kogo karmi — każdy ma co jeść", () => foodFlow(browser, helpers));
    await runCheck("Flow 56: Kosmodrom — 37 misji w 13 rozdziałach, palec rusza z dowolnego miejsca, a pas orbity widać", () => launchFlow(browser, helpers));
    await runCheck("Flow 57: Ciało i roślina — 44 misje, każde narzędzie najpierw samo; po nieudanej próbie widać, czego zabrakło", () => bodyFlow(browser, helpers));
    await runCheck("Flow 58: Zbuduj wodociąg — woda pokazuje, gdzie ucieka", () => pipesFlow(browser, helpers));
    await runCheck("Flow 59: Cztery w rzędzie — zagadki między małą a dużą planszą", () => bridgeFlow(browser, helpers));
    await runCheck("Flow 60: Zmień Regułę — tabelka, w której kartę wskazują wiersz i kolumna", () => tableFlow(browser, helpers));
    await runCheck("Flow 61: Misje 25–40 — sprawna ręka i zabawy we dwoje", () => handsFlow(browser, helpers));
    await runCheck("Flow 62: Elektryk — 37 napraw: latarnia, dzwonek, choinka, lodówka i wiatraczek", () => repairsFlow(browser, helpers));
    await runCheck("Flow 63: Film Misia — kolejność zdarzeń: taśma gra dokładnie to, co ułożono", () => filmFlow(browser, helpers));
    await runCheck("Flow 64: Akademia — łagodna trasa, sprawy z sową i skarby", () => witnessFlow(browser, helpers));
    await runCheck("Flow 65: Lustra — 81 plansz, na każdej najwyżej jedna nowa rzecz, wszystkie zagrane palcem", () => mirrorsFlow(browser, helpers));
    await runCheck("Flow 66: Koła zębate — 77 plansz: kierunek, szybkość, siła, usterka, dwie maszyny, pasek, dwa piętra", () => gearsFlow(browser, helpers));
    await runCheck("Flow 67: Kalendarz — koło dnia, tygodnia i roku: 132 plansze, okno, zdjęcia i karty wskazówek", () => calendarFlow(browser, helpers));
    await runCheck("Flow 68: Teatr cieni — cała trasa palcem: cienie, kolorowe latarki, Słońce i Księżyc", () => stageFlow(browser, helpers));
    await runCheck("Flow 69: Szachy — 121 plansz w 18 rozdziałach: każda figura i każda zasada najpierw osobno", () => chessCourseFlow(browser, helpers));
    await runCheck("Flow 70: Wyspy i góry — 68 wypraw w rozdziałach, po jednej nowości na rozdział", () => islandsFlow(browser, helpers));
    await runCheck("Flow 71: Słówka — osiem misji ze słuchu z misiem: polecenia, przyimki, uczucia, „najpierw… potem”", () => bearFlow(browser, helpers));
    await runCheck("Flow 72: Niespodzianka — kto co wie: 120 plansz, dom w przekroju, prezent i chmurki myśli", () => surpriseFlow(browser, helpers));
    await runCheck("Flow 73: Rzeka i śluza — 51 plansz po jednej nowej rzeczy: kolejka łódek, zapas wody, kamienie, bystrze, zastawka", () => queueFlow(browser, helpers));
    await runCheck("Flow 74: Waga — ramka dziesiątki: pięć i jeszcze, do dziesięciu, ile brakuje (60 zadań)", () => tenframeFlow(browser, helpers));
    await runCheck("Flow 75: Czytanie — 59 krótkich zwojów: od jednego słowa do „najpierw, potem”", () => scrollsFlow(browser, helpers));
    await runCheck("Flow 76: Pociąg — odczep zbędny wagon i nieme bilety", () => ticketsFlow(browser, helpers));
    await runCheck("Flow 77: Znajdź pary — rymy ze słuchu", () => rhymesFlow(browser, helpers));
    await runCheck("Flow 78: Podróże — kolorowa mapa prawdziwych granic", () => colormapFlow(browser, helpers));
    await runCheck("Flow 79: Budowle i Cienie — budowla, której cienie pasują do obrysów", () => builderFlow(browser, helpers));
    await runCheck("Flow 80: Muzykanci — 110 wież i orszaków ze słuchu: nad, pod, między, nie", () => musiciansFlow(browser, helpers));
    await runCheck("Flow 81: Szkielet pod Ziemią — z jednej kości i folii do czaszki", () => bonesFlow(browser, {...helpers, games}));
    await runCheck("Flow 82: Początki słów w „Znajdź pary”: pierwsza i ostatnia głoska, obcy na sznurku", () => onsetsFlow(browser, helpers));
    await runCheck("Flow 83: Pociąg — rodziny sylab: głos i napis, słowa wracają do przeczytania", () => familiesFlow(browser, helpers));
    await runCheck("Flow 84: Robot — żarówka najpierw świeci miejsce, potem klocek", () => bulbFlow(browser, helpers));
    await runCheck("Flow 85: Port — statek do czerwonej linii, przeciwwaga na cały kurs i równa barka", () => harborFlow(browser, helpers));
    await runCheck("Flow 86: Koparka — wykopy: piasek się osypuje, glina stoi, kamień waży trzy", () => diggingFlow(browser, helpers));
    await runCheck("Flow 87: Piaskownica — 35 plansz, każdy materiał najpierw osobno, a olej przecieka tylko z pośpiechu", () => sandboxFlow(browser, helpers));
    await runCheck("Flow 88: Czytanie — książeczki: opowieść na pięciu stronach i pytania „Pamiętasz?”", () => booksFlow(browser, helpers));

    await runCheck("Flow 89: Wieża rur — łagodna trasa, nowe plansze i stary zapis", () => tubesFlow(browser, helpers));
    await runCheck("Flow 90: Port Przedsiębiorcy — reszta, zysk, budżet i dwa porty po kolei", () => tradeFlow(browser, helpers));
    await runCheck("Flow 91: Słówka — nowe słowa po sześć: najpierw obejrzyj i posłuchaj, potem wybierz", () => wordsFlow(browser, helpers));
    await runCheck("Flow 92: Labirynt — zaułek, klucze, wir, most i wiadukt, każde najpierw w małym labiryncie", () => mazeFlow(browser, helpers));
    await runCheck("Flow 93: Warsztat twórczy — farby, zaczarowane lustro i rytm ze słuchu", () => studioFlow(browser, helpers));
    await runCheck("Flow 94: Warcaby — każdy ruch i każda zasada najpierw na osobnej planszy", () => draughtsFlow(browser, helpers));
    await runCheck("Flow 95: Wahadło i Wynalazki — każda część najpierw sama, a dobra chwila zawsze starcza dziecku", () => swingFlow(browser, helpers));
    await runCheck("Flow 96: Wzory — kolor, kształt, schodki i skoki liczb po kolei, a nad pierwszymi liczbami słupki", () => patternsFlow(browser, helpers));
    await runCheck("Flow 97: Stocznia — basen, barka i okręt: każda rzecz najpierw sama, każda wyprawa palcem", () => shipyardFlow(browser, helpers));
    await runCheck("Flow 98: Magnes i Wiatrak — baterie, zwoje, ciepło i każda budowla najpierw osobno", () => currentFlow(browser, helpers));
  } finally {
    await browser.close();
  }

  console.log(`\n=== E2E PODSUMOWANIE: PASS=${passed} FAIL=${failed} (${((Date.now() - tAll) / 1000).toFixed(1)}s) ===`);
  if (failed > 0) {
    console.error("BŁĘDY:\n- " + failures.join("\n- "));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
