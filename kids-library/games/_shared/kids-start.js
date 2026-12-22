// Jedna karta przy wejściu do gry. Kolejne plansze mają tylko własny komunikat głosowy.
(() => {
  const pictures = document.currentScript?.dataset?.pictures || "";
  const LINES = {
    pl: {
      help: "Tu znajdziesz pomoc. Dotknij obrazka, żeby usłyszeć, co robi.",
      repeat: "Głośnik obok słów powtarza polecenie."
    },
    en: {
      help: "Find help here. Tap a picture to hear what it does.",
      repeat: "The speaker beside the words repeats the message."
    }
  };
  let shown = false;
  let onPlay;

  // Pytanie lub krótki pokaz zaczyna się dopiero po odsłonięciu planszy,
  // także gdy dziecko najpierw otworzyło instrukcję przez „?”.
  function resume() {
    const begin = onPlay;
    onPlay = undefined;
    if (!begin) return false;
    begin();
    return true;
  }

  function goal(text, lang = "pl", begin) {
    if (shown || !text || document.readyState === "complete") return false;
    shown = true;
    onPlay = begin;
    const en = String(lang || "pl").startsWith("en");
    const help = document.querySelector("button#helpBtn, button#btnHelp, button#help");
    const bars = ".hud, #hud, header, nav, .rail-head, .pills, .rail";
    const toolbar = help ? help.closest(bars) : document.querySelector(bars);
    const card = document.createElement("dialog");
    card.id = "kidsStart";
    card.lang = en ? "en" : "pl";
    card.setAttribute("aria-labelledby", "kidsStartGoal");
    card.innerHTML = `
      <div id="kidsStartCard">
        <div id="kidsStartPictures" aria-hidden="true"></div>
        <h2 id="kidsStartGoal"></h2>
        <button id="kidsStartPlay" type="button" autofocus>▶ ${en ? "PLAY" : "GRAJ"}!</button>
      </div>
      <button id="kidsStartHelp" type="button" aria-label="${en ? "How to play" : "Jak grać?"}">?</button>`;
    card.querySelector("#kidsStartPictures").textContent = pictures;
    card.querySelector("#kidsStartGoal").textContent = text;

    function dismiss() {
      card.close();
      card.remove();
      toolbar?.classList.remove("kids-start-muted");
      window.KidsBridge?.stopSpeak?.();
      window.speechSynthesis?.cancel();
    }

    card.querySelector("#kidsStartPlay").onclick = card.oncancel = () => {
      dismiss();
      resume();
    };
    const helpButton = card.querySelector("#kidsStartHelp");
    if (help) {
      helpButton.onclick = () => {
        dismiss();
        help.click();
      };
    } else {
      helpButton.remove();
    }
    toolbar?.classList.add("kids-start-muted");
    document.body.append(card);
    card.showModal();
    return true;
  }

  // Gry bez osobnego paska odtwarzania mają powtórkę wśród obrazków.
  function replay(legend, lang, listen) {
    const button = document.createElement("button");
    button.id = "kidsReplay";
    button.type = "button";
    button.textContent = lang === "en" ? "🔊 Listen" : "🔊 Posłuchaj";
    button.onclick = listen;
    legend.prepend(button);
  }

  window.KidsStart = { goal, resume, replay, ...LINES };

  // Tylko automatyczne wypowiedzi w bieżącej grze. Pytania, pomoc i ręczne
  // powtórki trafiają do lektora bezpośrednio, również po zmianie języka.
  const introductions = new Map();
  const reminders = new Map();
  let lastGoal;
  let wins = 0;
  window.KidsVoice = {
    // Stałą zasadę pokazujemy na dwóch różnych planszach. Reset się nie liczy.
    introduce(cue, board) {
      if (!introductions.has(cue)) introductions.set(cue, new Set());
      const boards = introductions.get(cue);
      if (boards.has(board) || boards.size >= 2) return false;
      boards.add(board);
      return true;
    },
    // Konkretny cel misji jest potrzebny także przy powrocie z innej misji.
    changedGoal(goal) {
      if (goal === lastGoal) return false;
      lastGoal = goal;
      return true;
    },
    // Szybkie stuknięcia nie powinny przerywać i wznawiać tej samej kwestii.
    remind(text) {
      const now = performance.now();
      if (now < reminders.get(text)) return false;
      reminders.set(text, now + 4500);
      return true;
    },
    // Pierwszy sukces, potem co trzeci. Gra nadal potwierdza każdy wynik.
    praise() { return wins++ % 3 === 0; }
  };

  // Wersjonowanie kolejności i treści poziomów. Gdy zmienia się trasa lub dochodzą nowe plansze,
  // wracamy na pierwszy niezaliczony krok, zachowując zaliczenia i limity podpowiedzi.
  function hashList(items) {
    let h = 2166136261;
    for (const item of items) {
      const s = String(item);
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
      h = Math.imul(h ^ 31, 16777619);
    }
    return items.length + ":" + (h >>> 0).toString(36);
  }
  function firstUnsolved(orderedIds, solved) {
    const done = new Set(solved || []);
    return orderedIds.find(id => !done.has(id)) ?? orderedIds[0];
  }
  function nextUnsolved(orderedIds, pos, solved) {
    const done = new Set(solved || []);
    const ahead = orderedIds.slice(pos + 1).find(id => !done.has(id));
    if (ahead !== undefined) return ahead;
    const earlier = orderedIds.find(id => !done.has(id));
    if (earlier !== undefined) return earlier;
    return orderedIds[(pos + 1) % orderedIds.length];
  }
  // Wspólna trasa gry: `gap` to najniższy brak do nadrobienia przy tym uruchomieniu (tylko gdy zestaw
  // poziomów się zmienił albo zapis powstał przed tą zasadą), a `next` przeskakuje zaliczone poziomy.
  // Bez braków oba zwracają undefined i gra idzie swoją zwykłą drogą (warsztat, mecz, powtórka).
  // `course` to lista id albo liczba poziomów 1..N, bez trybów swobodnych; `solved` to żywa kolekcja.
  function track(state, course, solved) {
    const ids = typeof course === "number" ? Array.from({ length: course }, (_, i) => i + 1) : course;
    const missing = () => {
      const done = new Set(typeof solved === "function" ? solved() : solved);
      return ids.filter(id => !done.has(id));
    };
    const sig = hashList(ids);
    const changed = state.courseSig !== sig;
    state.courseSig = sig;
    return {
      gap: changed ? missing()[0] : undefined,
      next(id) {
        const left = missing();
        return left.find(other => ids.indexOf(other) > ids.indexOf(id)) ?? left[0];
      }
    };
  }
  function reconcilePack(state, levelKeys) {
    const sig = hashList(levelKeys);
    const indices = levelKeys.map((_, i) => i);
    if (state.courseSig === sig) {
      if (!Array.isArray(state.solvedKeys)) {
        state.solvedKeys = (state.solved || []).map(i => levelKeys[i]).filter(Boolean);
      }
      return false;
    }
    if (Array.isArray(state.solvedKeys)) {
      const doneKeys = new Set(state.solvedKeys);
      state.solved = indices.filter(i => doneKeys.has(levelKeys[i]));
      const start = firstUnsolved(indices, state.solved);
      state.curLevel = start;
      state.maxUnlocked = Math.max(start, ...state.solved);
    } else if (Array.isArray(state.solved) && state.solved.length > 0) {
      state.solved = [];
      state.solvedKeys = [];
      state.curLevel = 0;
      state.maxUnlocked = 0;
      if (state.best) state.best = {};
      if (state.hintsUsedByLevel) state.hintsUsedByLevel = {};
      if (state.hints) state.hints = {};
      if (state.hintsAtWin) state.hintsAtWin = {};
    } else {
      state.solvedKeys = [];
    }
    state.courseSig = sig;
    return true;
  }
  function markSolvedKey(state, levelKeys, idx) {
    if (!Array.isArray(state.solvedKeys)) state.solvedKeys = [];
    const key = levelKeys[idx];
    if (key && !state.solvedKeys.includes(key)) state.solvedKeys.push(key);
  }
  window.KidsCourse = { signature: hashList, firstUnsolved, nextUnsolved, track, reconcilePack, markSolvedKey };
})();
