/* Wspólna warstwa informacji zwrotnej, konfetti i lektora dla gier HTML5 (serwowana z /_shared/). */
(function() {
  if (window.__kidsStudioV07) return;
  window.__kidsStudioV07 = true;
  const CFG = window.KIDS_STUDIO_CFG || { gameId: "", quickRound: false, lang: "pl-PL", quietPerTap: false };

  let confettiFrame = null;
  function stopConfetti() {
    if (confettiFrame === null) return;
    cancelAnimationFrame(confettiFrame);
    confettiFrame = null;
    document.getElementById("kidsConfettiCanvas")?.remove();
  }
  function burstConfetti(heavy) {
    if (confettiFrame !== null || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    try {
      const cv = document.createElement("canvas");
      cv.id = "kidsConfettiCanvas";
      document.body.appendChild(cv);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(window.innerWidth * dpr);
      cv.height = Math.round(window.innerHeight * dpr);
      const ctx = cv.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = window.innerWidth, H = window.innerHeight;
      const colors = ["#FF4B4B","#FFD42A","#43D154","#3BA5FF","#B06BFF","#FF8F2B","#FF66B2"];
      const count = heavy ? 46 : 24;
      const parts = [];
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
        const spd = (heavy ? 7 : 5) + Math.random() * (heavy ? 8 : 6);
        parts.push({
          x: W * (0.25 + Math.random() * 0.5),
          y: H * (heavy ? 0.52 : 0.42),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 2,
          sz: 6 + Math.random() * 6,
          col: colors[i % colors.length],
          rot: Math.random() * 6.28,
          vr: (Math.random() - 0.5) * 0.25,
          life: 1.0
        });
      }
      let frames = 0;
      function tick() {
        ctx.clearRect(0, 0, W, H);
        let alive = false;
        for (const p of parts) {
          p.x += p.vx; p.y += p.vy; p.vy += 0.34; p.vx *= 0.99;
          p.rot += p.vr; p.life -= 0.022;
          if (p.life > 0 && p.y < H + 30) {
            alive = true;
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.col;
            ctx.fillRect(-p.sz / 2, -p.sz * 0.35, p.sz, p.sz * 0.7);
            ctx.restore();
          }
        }
        if (alive && ++frames < 55) confettiFrame = requestAnimationFrame(tick);
        else stopConfetti();
      }
      confettiFrame = requestAnimationFrame(tick);
    } catch (e) {}
  }
  window.kidsCelebrate = burstConfetti;

  // Lektor potwierdza wynik. Czas ani liczba ruchów nie mówią, jak powstał pomysł.
  const CHEERS_PL = [
    "Brawo! Poziom zaliczony!",
    "Udało się! Dobre rozwiązanie!",
    "Kolejna zagadka rozpracowana!",
    "Wspaniale! Dokładnie o to chodziło!"
  ];
  const QUICK_PL = [
    "Dobrze!", "Zgadza się!", "Trafione!", "Pasuje!", "Super!", "Brawo!"
  ];
  const CHEERS_EN = [
    "You did it!",
    "Fantastic work!",
    "Great job! Level complete!"
  ];
  // Krótkie, naturalne echa angielskie dokładane okazjonalnie po znanych polskich zwrotach (mikro-immersja EN).
  const BILINGUAL_PAIRS = {
    "Brawo! Poziom zaliczony!": "Great job! Level complete!",
    "Udało się! Dobre rozwiązanie!": "You did it!",
    "Kolejna zagadka rozpracowana!": "You did it!",
    "Wspaniale! Dokładnie o to chodziło!": "Fantastic work!",
    "Super!": "Super! Well done!",
    "Dobrze!": "Good job!",
    "Brawo!": "Well done!"
  };
  const BILINGUAL_EN = [
    "Great job! Level complete!",
    "You did it!",
    "Fantastic work!",
    "Super! Well done!",
    "Good job!",
    "Well done!"
  ];

  window.KidsStudioPools = {
    CHEERS_PL, QUICK_PL, CHEERS_EN, BILINGUAL_EN,
    FIXED_PL: [
      "Droga wolna! Brumm, wyjeżdżamy!",
      "Podpowiedzi już się skończyły — sprawdź, które auto blokuje drogę!",
      "Podpowiedzi na ten poziom już się skończyły — teraz Twoja kolej!",
      "Został ostatni element — teraz Twoja kolej!",
      "Do tej rury pasuje tylko ta sama postać albo pusta rura!",
      "Rury się zablokowały! Cofnij krok albo zacznij od nowa!",
      "Oj, skrzynka utknęła i nie ma już drogi! Cofnij krok albo zacznij poziom od nowa!",
      "Ta plansza może poczekać. Możesz wybrać inną."
    ],
    FIXED_EN: [
      "No more hints for this level — now it is your turn!",
      "This level can wait. You can pick another one."
    ]
  };

  /**
   * Bezpieczny kontroler przeciągania (wzorzec QLOBE interaction-patterns §11):
   * - listenery na window filtrowane po pojedynczym pointerId (ignoruje drugi palec),
   * - pointercancel i utrata fokusu całego okna anulują ruch,
   * - try/catch/finally gwarantuje brak „przyklejonego” elementu po błędzie.
   */
  window.KidsSafeDrag = {
    begin(ev, opts) {
      if (!ev || ev.isPrimary === false) return null;
      if (ev.pointerType === "mouse" && typeof ev.button === "number" && ev.button !== 0) return null;
      const o = opts || {};
      const pid = ev.pointerId;
      const srcEl = o.captureEl || ev.currentTarget || null;
      let active = true;
      let moved = false;
      const startX = ev.clientX;
      const startY = ev.clientY;
      const slop = typeof o.slop === "number" ? o.slop : 12; // ok. 2 mm: palec małego dziecka tyle drży
      if (o.preventDefault !== false && ev.preventDefault) {
        try { ev.preventDefault(); } catch (_) {}
      }
      if (srcEl && srcEl.setPointerCapture && pid != null) {
        try { srcEl.setPointerCapture(pid); } catch (_) {}
      }
      const cleanup = () => {
        if (!active) return;
        active = false;
        window.removeEventListener("pointermove", onMove, true);
        window.removeEventListener("pointerup", onUp, true);
        window.removeEventListener("pointercancel", onCancel, true);
        window.removeEventListener("blur", onBlur);
        if (srcEl && srcEl.releasePointerCapture && pid != null) {
          try { srcEl.releasePointerCapture(pid); } catch (_) {}
        }
      };
      const onMove = (m) => {
        if (!active || m.pointerId !== pid) return;
        if (m.pointerType === "mouse" && typeof m.buttons === "number" && m.buttons === 0) {
          onUp(m);
          return;
        }
        const dx = m.clientX - startX;
        const dy = m.clientY - startY;
        if (!moved && (dx * dx + dy * dy) >= slop * slop) moved = true;
        try { if (o.onMove) o.onMove(m, { dx, dy, moved, startX, startY }); } catch (_) {}
      };
      const onUp = (u) => {
        if (!active || u.pointerId !== pid) return;
        const dx = u.clientX - startX;
        const dy = u.clientY - startY;
        try { if (o.onEnd) o.onEnd(u, { dx, dy, moved, startX, startY }); }
        catch (_) {}
        finally { cleanup(); }
      };
      const onCancel = (c) => {
        if (!active || (c && c.pointerId !== undefined && c.pointerId !== pid)) return;
        try { if (o.onCancel) o.onCancel(c, { moved, startX, startY }); }
        catch (_) {}
        finally { cleanup(); }
      };
      const onBlur = () => onCancel(null);
      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointerup", onUp, true);
      window.addEventListener("pointercancel", onCancel, true);
      // Nie przechwytuj blur przycisku zamykanego panelu podczas pierwszego ruchu.
      window.addEventListener("blur", onBlur);
      return { cancel: () => onCancel(null), isActive: () => active };
    }
  };
  if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener("dragstart", (e) => {
      if (e && e.preventDefault) e.preventDefault();
    }, true);
  }

  // Szybkie machnięcie po planszy uruchamia w przeglądarce ukryte przewijanie, a następne dotknięcie
  // tylko je zatrzymuje, więc przycisk milczy. Przewijać mogą się tylko listy, pomoc i suwaki.
  function scrolls(el) {
    if (el.closest("input, select, textarea")) return true;
    for (; el; el = el.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(el);
      if (/auto|scroll/.test(overflowY) && el.scrollHeight > el.clientHeight) return true;
      if (/auto|scroll/.test(overflowX) && el.scrollWidth > el.clientWidth) return true;
    }
    return false;
  }
  let scrolling = false;
  // Palec małego dziecka drży, a już po 1–2 mm ruchu przeglądarka uznaje stuknięcie za przesunięcie i nie wysyła `click`.
  // Gdy palec zszedł i podniósł się nad tym samym elementem, klikamy za nią. Dłuższy ruch to przeciąganie.
  const CLICK_ITSELF = 6, STILL_TAP = 24;
  const control = (el) => el && (el.closest("button, a, label, [role=button]") || el);
  let press = null;
  window.addEventListener("touchstart", (e) => {
    const { clientX: x, clientY: y } = e.changedTouches[0];
    scrolling = scrolls(e.target);
    press = e.touches.length === 1 ? { on: control(e.target), x, y, far: 0 } : null;
  }, { capture: true, passive: true });
  function follow({ clientX, clientY }) {
    if (press) press.far = Math.max(press.far, Math.hypot(clientX - press.x, clientY - press.y));
  }
  window.addEventListener("touchmove", (e) => {
    if (!scrolling && e.cancelable) e.preventDefault();
    follow(e.changedTouches[0]);
  }, { capture: true, passive: false });
  window.addEventListener("touchend", (e) => {
    const finger = e.changedTouches[0], { clientX, clientY } = finger;
    follow(finger);
    const { on, far = 0 } = press || {};
    press = null;
    if (far < CLICK_ITSELF || far > STILL_TAP || scrolling || !e.cancelable) return;
    const el = document.elementFromPoint(clientX, clientY);
    if (!el || control(el) !== on || el.closest(":disabled")) return;
    e.preventDefault(); // żeby przeglądarka nie kliknęła drugi raz
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, detail: 1, clientX, clientY }));
  }, { capture: true, passive: false });

  /**
   * Narzędzia adaptacyjne (wzorzec Brainforest engine.js + QLOBE idle-nudge.js):
   * - spreadNumberChoices: równomierna ranga poprawnej odpowiedzi (bez zgadywania „drugiej od końca”),
   * - createConfidenceGuard: natychmiastowy „bounce-back” po 3 pomyłkach z rzędu,
   * - createIdleNudger: delikatna podpowiedź po bezczynności, zerowana każdym dotykiem.
   */
  window.KidsAdaptive = {
    spreadNumberChoices(answer, opts) {
      const o = opts || {};
      const ans = Math.round(Number(answer));
      const count = Math.max(2, Math.min(8, Number(o.count) || 4));
      const minVal = typeof o.min === "number" ? o.min : 1;
      const maxVal = typeof o.max === "number" ? o.max : Math.max(minVal + count - 1, ans + count + 2);
      const step = Math.max(1, Number(o.step) || 1);
      const rng = typeof o.rng === "function" ? o.rng : Math.random;
      const clampedMax = Math.max(minVal + (count - 1) * step, maxVal);
      // Równomiernie wylosuj pozycję (rangę) poprawnej odpowiedzi wśród posortowanych opcji [0 .. count-1].
      const maxBelow = Math.min(count - 1, Math.floor((ans - minVal) / step));
      const minBelow = Math.max(0, (count - 1) - Math.floor((clampedMax - ans) / step));
      const rank = minBelow + Math.floor(rng() * Math.max(1, maxBelow - minBelow + 1));
      let lo = ans - rank * step;
      if (lo < minVal) lo = minVal;
      if (lo + (count - 1) * step > clampedMax) lo = Math.max(minVal, clampedMax - (count - 1) * step);
      const set = new Set([ans]);
      for (let i = 0; i < count; i++) {
        const v = lo + i * step;
        if (v >= minVal && v <= clampedMax) set.add(v);
      }
      // Uzupełnij w razie ciasnego przedziału lub nietypowego kroku (zawsze skończona pętla).
      for (let delta = step; set.size < count && delta <= (clampedMax - minVal) + count; delta += step) {
        if (ans + delta <= clampedMax) set.add(ans + delta);
        if (set.size < count && ans - delta >= minVal) set.add(ans - delta);
      }
      const arr = Array.from(set).slice(0, count);
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
      return arr;
    },

    createConfidenceGuard(opts) {
      const o = opts || {};
      const threshold = Math.max(2, Number(o.threshold) || 3);
      let missStreak = 0;
      let winStreak = 0;
      return {
        recordMiss() {
          winStreak = 0;
          missStreak++;
          const triggered = missStreak >= threshold;
          if (triggered) {
            missStreak = 0;
            if (typeof o.onBounceBack === "function") {
              try { o.onBounceBack(); } catch (_) {}
            }
          }
          return { missStreak, bounceBack: triggered };
        },
        recordWin() {
          missStreak = 0;
          winStreak++;
          return { winStreak, bounceBack: false };
        },
        reset() { missStreak = 0; winStreak = 0; },
        getMissStreak() { return missStreak; },
        getWinStreak() { return winStreak; }
      };
    },

    createIdleNudger(opts) {
      const o = opts || {};
      const firstMs = Math.max(3000, Number(o.firstMs) || 12000);
      const repeatMs = Math.max(3000, Number(o.repeatMs) || 14000);
      let armed = false;
      let timer = null;
      let count = 0;
      const scheduleNext = (delay) => {
        clearTimeout(timer);
        if (!armed) return;
        timer = setTimeout(() => {
          if (!armed) return;
          if (typeof document !== "undefined" && document.hidden) {
            scheduleNext(repeatMs);
            return;
          }
          const idx = count++;
          try { if (typeof o.onNudge === "function") o.onNudge(idx); } catch (_) {}
          scheduleNext(repeatMs);
        }, delay);
      };
      const onPointer = () => { if (armed) { count = 0; scheduleNext(firstMs); } };
      return {
        arm() {
          if (!armed && typeof window !== "undefined") {
            window.addEventListener("pointerdown", onPointer, true);
          }
          armed = true;
          count = 0;
          scheduleNext(firstMs);
        },
        poke() {
          if (!armed) return;
          count = 0;
          scheduleNext(firstMs);
        },
        stop() {
          if (armed && typeof window !== "undefined") {
            window.removeEventListener("pointerdown", onPointer, true);
          }
          armed = false;
          clearTimeout(timer);
          timer = null;
        }
      };
    }
  };

  /**
   * Mikro-immersja angielska: pochwały dziecko zna na pamięć, więc co kilka razy dostają ciepłe angielskie echo
   * przez speakSeq / speakAdd. Zdania, które gra dopisze do `pairs`, czekają na trzeci raz w tej samej wizycie.
   */
  const KNOWN_PL = new Set(Object.keys(BILINGUAL_PAIRS));
  let lastBilingualEchoAt = 0;
  let heardPl = {};
  function pickBilingualEcho(plTxt, opts) {
    const enTxt = BILINGUAL_PAIRS[plTxt];
    if (!enTxt) return null;
    const o = opts || {};
    const now = Date.now();
    const minGapMs = typeof o.minGapMs === "number" ? o.minGapMs : 18000;
    heardPl[plTxt] = (heardPl[plTxt] | 0) + 1;
    if (!KNOWN_PL.has(plTxt) && heardPl[plTxt] < 3) return null;
    if (!o.force && now - lastBilingualEchoAt < minGapMs) return null;
    const chance = typeof o.chance === "number" ? o.chance : 0.35;
    if (!o.force && Math.random() > chance) return null;
    lastBilingualEchoAt = now;
    return enTxt;
  }
  window.KidsBilingual = {
    pairs: BILINGUAL_PAIRS,
    maybeEcho: pickBilingualEcho,
    reset() { lastBilingualEchoAt = 0; heardPl = {}; }
  };

  /**
   * Wspólny silnik adaptacyjnego tempa (KidsFlow v1 — wzorzec Brainforest + DragonBox):
   * - bez ręcznych suwaków trudności,
   * - 2 samodzielne szybkie wygrane -> fast-track (+1 dodatkowy krok),
   * - ~20% nienastępujących po sobie powtórek z wcześniejszych poziomów,
   * - 3 kolejne pomyłki -> łagodny krok w dół dla odbudowy pewności.
   */
  window.KidsFlow = {
    create(opts) {
      const o = opts || {};
      const min = Math.max(1, Number(o.min) || 1);
      const max = Math.max(min, Number(o.max) || 12);
      const kind = o.kind || "mission";
      const allowSkip = o.allowSkip !== undefined ? !!o.allowSkip : (kind !== "mission");
      const st = Object.assign({
        level: min,
        cleanStreak: 0,
        missStreak: 0,
        lastReview: false,
        history: []
      }, o.state || {});
      return {
        record(attempt) {
          const a = attempt || {};
          const lvl = Math.max(min, Math.min(max, Number(a.level) || st.level));
          const ok = !!a.success;
          const clean = ok && (a.mistakes | 0) <= 1 && (a.hints | 0) === 0;
          st.history.push({ level: lvl, ok, clean, t: Date.now() });
          if (st.history.length > 30) st.history.shift();
          if (clean) {
            st.cleanStreak++;
            st.missStreak = 0;
            const step = (allowSkip && st.cleanStreak >= 2 && (a.timeSec || 99) <= 25) ? 2 : 1;
            st.level = Math.min(max, lvl + step);
            if (step > 1) st.cleanStreak = 0;
          } else if (ok) {
            st.cleanStreak = 0;
            st.missStreak = 0;
            st.level = Math.min(max, lvl + 1);
          } else {
            st.cleanStreak = 0;
            st.missStreak++;
            if (st.missStreak >= 3) {
              st.missStreak = 0;
              st.level = Math.max(min, lvl - 1);
            }
          }
          return { level: st.level, clean, state: st };
        },
        next(rng) {
          const r = typeof rng === "function" ? rng : Math.random;
          const canReview = allowSkip && !st.lastReview && st.level > min + 1;
          if (canReview && r() < 0.20) {
            st.lastReview = true;
            const rev = min + Math.floor(r() * (st.level - min));
            return { level: rev, review: true, reason: "spaced_review" };
          }
          st.lastReview = false;
          return { level: st.level, review: false, reason: "progression" };
        },
        getState() { return st; }
      };
    }
  };

  // Limit żarówki dotyczy całej planszy, a wynik tylko pracy od ostatniego rozwiązania.
  // Wywołaj raz przy ocenie, przed zapisem stanu. Reset i nieudana próba nie kasują pomocy.
  window.KidsHints = {
    finish(state, key, spent, success) {
      const used = Math.max(0, (spent | 0) - (state.hintsAtWin?.[key] | 0));
      if (success && used > 0) {
        state.hintsAtWin ??= {};
        state.hintsAtWin[key] = spent;
      }
      return used;
    }
  };

  const lastPick = {};
  function pickFrom(key, arr) {
    let idx = Math.floor(Math.random() * arr.length);
    if (arr.length > 1 && idx === lastPick[key]) idx = (idx + 1) % arr.length;
    lastPick[key] = idx;
    return arr[idx];
  }

  let speechUntil = 0;
  function noteSpeech(text) {
    if (!text) return;
    // Zmierzone na 600 nagraniach: tylko co setne kończy się ponad 0,3 s po tym czasie.
    const est = Math.min(8200, String(text).length * 90 + 700);
    speechUntil = Math.max(speechUntil, Date.now() + est);
  }

  function cheerSay(txt, lang = "pl-PL", append = false) {
    try {
      if (window.KidsBridge) {
        const echoEn = (lang === "pl-PL" && !append && !CFG.noBilingualEcho) ? KidsBilingual.maybeEcho(txt) : null;
        if (echoEn && window.KidsBridge.speakSeq) {
          noteSpeech(txt + " " + echoEn);
          window.KidsBridge.speakSeq(JSON.stringify([
            { text: txt, lang: "pl-PL", cheer: true },
            { text: echoEn, lang: "en-US", cheer: true }
          ]));
          return;
        }
        noteSpeech(txt);
        if (append && window.KidsBridge.speakAdd) { window.KidsBridge.speakAdd(txt, lang, true); return; }
        if (lang !== "pl-PL" && window.KidsBridge.speakLangCheer) { window.KidsBridge.speakLangCheer(txt, lang); return; }
        if (lang === "pl-PL" && window.KidsBridge.speakCheer) { window.KidsBridge.speakCheer(txt); return; }
        if (lang !== "pl-PL" && window.KidsBridge.speakLang) { window.KidsBridge.speakLang(txt, lang); return; }
        if (window.KidsBridge.speak) { window.KidsBridge.speak(txt); return; }
      }
    } catch (e) {}
  }

  let autoExit = false;
  let lastLevelSuccess = null;

  // Płynne, oddechowe auto-przejście po wygranej (~1.8 s, wydłużane pod czas trwania lektora).
  // Zostawia planszę widoczną (toast zamiast kurtyny). To chwila oddechu: dopóki pasek się wypełnia,
  // strzałka „dalej” jest ukryta i dotknięcia jej nie przyspieszają.
  const TOAST_WIN_GAMES = new Set([
    "film-misia",
    "lustro-kolorow", "wyjedz-autkiem", "pomoz-robotowi", "uloz-obrazek",
    "klocki-mario", "skarb-mario", "wieza-rur", "szachy-mario", "niespodzianka",
    "sudoku-mario", "znajdz-pary", "przelewanie-butelek", "przeprawa-rzeka",
    "warcaby-trener", "atomy-na-lodzie", "winda-i-pietra", "kto-kogo-karmi",
    "budowle-i-cienie", "wieza-muzykantow", "szkielet-pod-ziemia"
  ]);
  const INLINE_NEXT_RULES = {
    "doprowadz-wode": () => document.getElementById("nextBtn"),
    "kolorowe-szybki": () => document.querySelector("#board.complete") ? document.getElementById("checkBtn") : null,
    "krojownia-ulamki": () => document.getElementById("btnNext"),
    "tangram-ksztalty": () => document.getElementById("btnNext"),
    "labirynt-palcem": () => document.getElementById("next"),
    "cztery-w-rzedzie": () => lastLevelSuccess === true ? document.getElementById("next") : null,
    "czytanie-przygoda": () => document.getElementById("next"),
    "wzory-i-rytmy": () => document.querySelector("#stage.good") ? document.getElementById("checkBtn") : null,
    "policz-zwierzatka": () => {
      const b = document.getElementById("check");
      return (b && (b.textContent || "").includes("➜")) ? b : null;
    },
    "pociag-glosek": () => {
      const b = document.getElementById("action");
      return (b && (b.textContent || "").includes("▶")) ? b : null;
    },
    "popraw-misia": () => {
      const b = document.querySelector("#actions button.forward");
      return (b && (b.textContent || "").includes("▶")) ? b : null;
    }
  };
  const RESTART_RE = /↺|↻|od początku|jeszcze raz|buduj dalej|puchar|mapa|map|poziomy|levels|start again|play again|rewanż|rematch|mecz|match/i;
  const MODAL_SEL = [
    "dialog[open]",
    "[role='dialog']:not([hidden])",
    "[aria-modal='true']:not([hidden])",
    ".picker.show",
    ".v-intro.show",
    ".overlay.show",
    ".overlay:not([hidden])",
    ".modal.show",
    ".modal:not([hidden])",
    "#picker:not([hidden])",
    "#pickerOverlay:not([hidden])",
    "#helpOverlay:not([hidden])",
    "#voiceIntro:not([hidden])",
    "#lvlOverlay.show",
    "#guideOverlay.show"
  ].join(", ");
  const AUTO_DELAY_MS = 1800;

  let autoTimer = null;
  let autoTarget = null;
  let autoBar = null;

  function isVisibleEl(el) {
    if (!el || el.hidden || el.disabled) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    if (cs.animationName === "none" && parseFloat(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function hasBlockingModal(winEl) {
    const overlays = document.querySelectorAll(MODAL_SEL);
    for (const ov of overlays) {
      if (ov !== winEl && isVisibleEl(ov)) return true;
    }
    return false;
  }

  function clearAutoAdvance() {
    if (autoTimer !== null) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    if (autoTarget) {
      autoTarget.classList.remove("kids-auto-btn", "kids-auto-hidden");
      autoTarget = null;
    }
    if (autoBar) {
      autoBar.remove();
      autoBar = null;
    }
  }

  function findAutoCandidate() {
    const gid = CFG.gameId || "";
    if (TOAST_WIN_GAMES.has(gid)) {
      const winEl = document.getElementById("win");
      if (!isVisibleEl(winEl) || hasBlockingModal(winEl)) return null;
      const retBtn = winEl.querySelector("#returnBtn");
      if (retBtn && isVisibleEl(retBtn)) return null;
      const btn = winEl.querySelector("#nextBtn, #againBtn");
      if (!isVisibleEl(btn) || btn.dataset.kidsNoAuto === "1") return null;
      const txt = (btn.textContent || "").trim();
      if (RESTART_RE.test(txt)) return null;
      return { btn, host: winEl, toast: true };
    }
    const rule = INLINE_NEXT_RULES[gid];
    if (rule) {
      if (hasBlockingModal(null)) return null;
      const btn = rule();
      if (!isVisibleEl(btn) || btn.dataset.kidsNoAuto === "1") return null;
      const txt = (btn.textContent || "").trim();
      if (RESTART_RE.test(txt)) return null;
      return { btn, host: null, toast: false };
    }
    return null;
  }

  let checkQueued = false;
  function scheduleCheckAuto() {
    if (checkQueued) return;
    checkQueued = true;
    Promise.resolve().then(() => {
      checkQueued = false;
      const cand = findAutoCandidate();
      if (!cand) {
        clearAutoAdvance();
        return;
      }
      if (autoTarget === cand.btn && autoTimer !== null) return;
      clearAutoAdvance();
      const delayMs = Math.max(AUTO_DELAY_MS, speechUntil - Date.now());
      autoTarget = cand.btn;
      if (cand.toast && cand.host) {
        const bar = document.createElement("div");
        bar.className = "kids-auto-bar";
        bar.style.setProperty("--kids-auto-ms", delayMs + "ms");
        bar.appendChild(document.createElement("i"));
        cand.host.appendChild(bar);
        autoBar = bar;
        cand.btn.classList.add("kids-auto-hidden");
      } else {
        cand.btn.style.setProperty("--kids-auto-ms", delayMs + "ms");
        cand.btn.classList.add("kids-auto-btn");
      }
      const btnRef = cand.btn;
      autoTimer = setTimeout(() => {
        autoTimer = null;
        const still = findAutoCandidate();
        if (still && still.btn === btnRef) {
          clearAutoAdvance();
          btnRef.click();
        } else {
          clearAutoAdvance();
        }
      }, delayMs);
    });
  }

  function isInteractiveControl(el) {
    const btn = el && el.closest && el.closest("button, a, [role='button']");
    if (!btn || btn.disabled) return false;
    if (btn.closest("header, .hud, .top, .bar, nav, .rail-head, #win, .picker, .overlay, dialog")) return true;
    return /lvl|level|picker|help|reset|lang|easy|easier|return|next|again/i.test((btn.id || "") + " " + (btn.className || ""));
  }

  function initAutoAdvance() {
    const gid = CFG.gameId || "";
    if (!TOAST_WIN_GAMES.has(gid) && !INLINE_NEXT_RULES[gid]) return;
    if (TOAST_WIN_GAMES.has(gid)) {
      const winEl = document.getElementById("win");
      if (winEl) winEl.classList.add("kids-toast-win");
    }
    const obs = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "childList") {
          const nodes = [...m.addedNodes, ...m.removedNodes];
          if (nodes.length && nodes.every((n) => n.nodeType === 1 && n.classList && n.classList.contains("kids-auto-bar"))) {
            continue;
          }
        }
        scheduleCheckAuto();
        return;
      }
    });
    obs.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "hidden", "disabled", "open"]
    });
    document.addEventListener("pointerdown", (e) => {
      if (autoTimer === null) return;
      // Inny przycisk (poziomy, pomoc…) odlicza od nowa; otwarte okno samo anuluje przejście.
      if (!autoTarget.contains(e.target) && isInteractiveControl(e.target)) {
        clearAutoAdvance();
        scheduleCheckAuto();
      }
    }, true);
    document.addEventListener("click", (e) => {
      if (autoTarget && autoTarget.contains(e.target)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) clearAutoAdvance();
    });
    scheduleCheckAuto();
  }

  window.KidsAutoAdvance = {
    delayMs: AUTO_DELAY_MS,
    cancel: clearAutoAdvance,
    check: scheduleCheckAuto,
    isActive: () => autoTimer !== null
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAutoAdvance, { once: true });
  } else {
    initAutoAdvance();
  }

  // Plansza, na której dziecko utknęło, może poczekać: po wyczerpaniu podpowiedzi albo po trzecim podejściu
  // bez wygranej pulsuje 🐢 (łatwiejsze ćwiczenie), a gdy gra go nie ma, lista plansz. Po piątym mówi o tym lektor.
  // Nic nie przełącza się samo.
  const EXIT_BUTTONS = ["#easier, #easierBtn, #easyBtn", "button:is(#lvlLabel, #btnLevels, #levels, #level, #levelBtn, #lvlBadge)"];
  const [EXIT_PL, EXIT_EN] = [window.KidsStudioPools.FIXED_PL, window.KidsStudioPools.FIXED_EN].map((pool) => pool[pool.length - 1]);
  // Gra, która uczy angielskiego, chwali po angielsku, ale radzi w języku dziecka (`helpLang`).
  const adviceInEnglish = () => (CFG.helpLang || CFG.lang) === "en-US";
  const stuck = {sandbox: false, touched: false, failed: 0, blocked: 0, told: false, btn: null, timer: 0};

  function closeExit() {
    clearTimeout(stuck.timer);
    stuck.btn?.removeAttribute("data-kids-exit");
    stuck.btn = null;
  }

  function offerExit(say) {
    if (stuck.btn && !stuck.btn.offsetParent) closeExit(); // gra schowała „Łatwiej”, a dziecko znów utknęło
    if (!stuck.btn) {
      const buttons = EXIT_BUTTONS.map((sel) => [...document.querySelectorAll(sel)]);
      stuck.btn = buttons.map((found) => found.find(isVisibleEl)).find(Boolean);
      if (!stuck.btn && buttons.flat().some((b) => b.offsetParent)) { // robot jeszcze wraca na start i wszystko jest zablokowane
        clearTimeout(stuck.timer);
        stuck.timer = setTimeout(() => offerExit(say), 400);
        return;
      }
      stuck.btn?.setAttribute("data-kids-exit", ""); // nie klasa: gry nadpisują className przycisku
    }
    if (!stuck.btn || !say || stuck.told) return;
    stuck.told = true;
    const en = adviceInEnglish();
    stuck.timer = setTimeout(() => cheerSay(en ? EXIT_EN : EXIT_PL, en ? "en-US" : "pl-PL", true), 600);
  }

  function failedTry() {
    if (!stuck.touched || stuck.sandbox) return;
    stuck.touched = false;
    if (++stuck.failed >= 3) offerExit(stuck.failed >= 5);
  }

  function enterBoard({level, missionId, scored, practice} = {}) {
    const board = level ?? missionId;
    if (!("board" in stuck)) stuck.board = board; // pierwszą planszę gra mogła wczytać przed tą nakładką
    if (board !== stuck.board) {
      closeExit();
      Object.assign(stuck, {board, touched: false, failed: 0, blocked: 0, told: false});
    }
    stuck.sandbox = scored === false && !practice;
    failedTry();
  }

  window.addEventListener("pointerdown", (e) => { if (!isInteractiveControl(e.target)) stuck.touched = true; }, true);
  window.addEventListener("click", (e) => { if (stuck.btn?.contains(e.target)) closeExit(); }, true);

  if (typeof KB !== "undefined" && KB) {
    if (typeof KB.speak === "function") {
      const origSpeak = KB.speak;
      KB.speak = function(text) {
        noteSpeech(text);
        return origSpeak.apply(this, arguments);
      };
    }
    if (typeof KB.stopSpeak === "function") {
      const origStop = KB.stopSpeak;
      KB.stopSpeak = function() {
        speechUntil = 0;
        return origStop.apply(this, arguments);
      };
    }
    const origLogLevel = KB.logLevel;
    KB.logLevel = function(level, success, mistakes, hints, moves, timeSec) {
      lastLevelSuccess = !!success;
      const res = origLogLevel ? origLogLevel.apply(this, arguments) : undefined;
      if (!success) failedTry();
      if (success) {
        closeExit();
        stuck.board = null;
        queueMicrotask(KidsCourse.report); // gra dopisuje zaliczenie raz przed wynikiem, raz po nim
        burstConfetti(!CFG.quickRound);
        if (!CFG.quietWinCheer && !(CFG.quickRound && CFG.lang !== "en-US" && mistakes) && KidsVoice.praise()) {
          if (autoExit) {
            cheerSay("Droga wolna! Brumm, wyjeżdżamy!");
          } else if (CFG.lang === "en-US") {
            cheerSay(pickFrom("en", CHEERS_EN), "en-US", true);
          } else if (CFG.quickRound) {
            cheerSay(pickFrom("qk", QUICK_PL));
          } else {
            cheerSay(pickFrom("pl", CHEERS_PL));
          }
        }
        scheduleCheckAuto();
      }
      return res;
    };

    const origLogAction = KB.logAction;
    KB.logAction = function(action, detail) {
      const res = origLogAction ? origLogAction.apply(this, arguments) : undefined;
      if (detail?.failed) failedTry(); // nieudana próba bez ↺: chybiony lot, zły program, spalona żarówka
      if (action === "level_start" || action === "reset") {
        autoExit = false;
        lastLevelSuccess = null;
        speechUntil = 0;
        clearAutoAdvance();
        stopConfetti();
        if (action === "reset") failedTry();
        else enterBoard(detail);
      } else if (action === "picker_open" || action === "help_open") {
        clearAutoAdvance();
      } else if (action === "auto_exit") {
        autoExit = true;
      } else if (action === "adapt" && (detail?.reason === "half_step" || detail?.reason === "step_down")) {
        closeExit(); // gra sama podaje łatwiejsze zadanie
        Object.assign(stuck, {failed: 0, told: false});
      } else if (action === "hint_blocked") {
        // Za pierwszym razem dziecko często i tak kończy samo, więc przycisk tylko pulsuje.
        const told = stuck.told;
        offerExit(++stuck.blocked > 1);
        if (stuck.told !== told || CFG.ownHintLimitVoice || !KidsVoice.remind("hint_blocked:" + CFG.lang)) return res;
        if (adviceInEnglish()) {
          cheerSay("No more hints for this level — now it is your turn!", "en-US", false);
        } else {
          const msg = CFG.gameId === "wyjedz-autkiem"
            ? "Podpowiedzi już się skończyły — sprawdź, które auto blokuje drogę!"
            : "Podpowiedzi na ten poziom już się skończyły — teraz Twoja kolej!";
          cheerSay(msg, "pl-PL", false);
        }
      }
      return res;
    };
  }
})();
