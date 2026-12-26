/* Misiofon Web Launcher + 1:1 Audio (Voice Pack + Ducking Classical Music) + Live MasteryRules */
(function () {
  "use strict";

  const PROGRESS_KEY = "misiofon_web_progress_v1";
  const STATE_PREFIX = "misiofon_web_state_v1:";
  const { cleanSpeechText, normVoiceLang, voiceClipKey } = window.MisiofonVoiceKey;

  let catalog = null;
  let gamesById = new Map();
  let voiceClips = {};
  let voiceManifestReady = false;
  let voiceManifestPromise = Promise.resolve();
  let activeGame = null;
  let viewMode = "all"; // "all" (wszystkie gry jak Gość) | "shelf" (trzy gry jak półka Montessori)
  let activeCat = "all";
  let activeStage = 0;
  let searchQuery = "";
  let stageView = "desktop"; // "desktop" | "phone-port" | "phone-land"
  let voiceEnabled = true;

  // Stan postępów i telemetrii (1:1 z MasteryRules.java)
  let progress = loadProgress();
  let liveEvents = [];

  function defaultProgress() {
    return {
      wins: 0,
      cleanWins: 0,
      blockedHints: 0,
      skills: {},
      lastGameId: null,
    };
  }

  function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function count(value) {
    const n = Math.floor(Number(value));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function asList(value) {
    return Array.isArray(value) ? value : [];
  }

  // Każde pole naprawiamy osobno. Uszkodzony wpis jednej gry nie może skasować pozostałych postępów.
  function loadProgress() {
    let parsed = null;
    try {
      parsed = JSON.parse(localStorage.getItem(PROGRESS_KEY));
    } catch (_) {}
    if (!isRecord(parsed)) return defaultProgress();
    const skills = isRecord(parsed.skills)
      ? Object.fromEntries(Object.entries(parsed.skills).filter(([, sk]) => isRecord(sk)))
      : {};
    for (const sk of Object.values(skills)) updateSkill(sk);
    return {
      wins: count(parsed.wins),
      cleanWins: count(parsed.cleanWins),
      blockedHints: count(parsed.blockedHints),
      skills,
      lastGameId: typeof parsed.lastGameId === "string" ? parsed.lastGameId : null,
    };
  }

  function saveProgress() {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch (_) {}
  }

  function dayKey() {
    const d = new Date();
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  }

  // Jak w MasteryRules: okno sześciu ostatnich prób i zaliczone plansze z całej trasy. Połowa trasy to opanowana gra.
  function updateSkill(sk) {
    sk.recent = asList(sk.recent).slice(-6).map(count);
    sk.course = asList(sk.course).slice(0, 2).map(count);
    const [done, total] = sk.course;
    sk.mastered = total > 0 && done * 2 >= total;
  }

  function skillOf(gameId) {
    return progress.skills[gameId] ??= { recent: [], course: [] };
  }

  function recordAttempt(gameId, info) {
    const sk = skillOf(gameId);
    const independent = info.success && info.hints === 0 && info.mistakes <= 1;
    sk.recent.push(independent ? info.level : 0);
    if (info.success) progress.wins++;
    if (independent) progress.cleanWins++;
    updateSkill(sk);
    saveProgress();
  }

  const placeOf = sk => sk?.course?.[1] ? sk.course[0] + " z " + sk.course[1] : "";

  // -------------------------------------------------------------------------
  // Silnik muzyki klasycznej z płynnym duckingiem (1:1 z AmbientMusic.java)
  // -------------------------------------------------------------------------
  const Music = {
    enabled: false,
    ducked: false,
    pausedForGame: false,
    idx: 0,
    audio: null,
    targetVol: 0.24,
    duckVol: 0.05,
    fadeTimer: null,

    ensureAudio() {
      if (this.audio || !catalog || !catalog.music || !catalog.music.length) return;
      this.idx = Math.floor(Math.random() * catalog.music.length);
      this.audio = new Audio();
      this.audio.preload = "auto";
      this.audio.volume = this.targetVol;
      this.audio.addEventListener("ended", () => {
        this.idx = (this.idx + 1) % catalog.music.length;
        this.playCurrent();
      });
      this.audio.addEventListener("error", () => {
        if (!catalog.music.length) return;
        this.idx = (this.idx + 1) % catalog.music.length;
      });
    },

    playCurrent() {
      if (!this.enabled || this.pausedForGame || !catalog || !catalog.music.length) return;
      this.ensureAudio();
      if (!this.audio) return;
      const track = catalog.music[this.idx % catalog.music.length];
      if (this.audio.dataset.file !== track.file) {
        this.audio.src = track.file;
        this.audio.dataset.file = track.file;
      }
      this.audio.play().catch(() => {});
      this.rampTo(this.ducked ? this.duckVol : this.targetVol);
      const np = document.getElementById("musicNowPlaying");
      if (np) np.textContent = "· 🎵 " + track.title;
    },

    rampTo(vol) {
      if (!this.audio) return;
      if (this.fadeTimer) clearInterval(this.fadeTimer);
      this.fadeTimer = setInterval(() => {
        if (!this.audio) { clearInterval(this.fadeTimer); return; }
        const cur = this.audio.volume;
        const diff = vol - cur;
        if (Math.abs(diff) < 0.015) {
          this.audio.volume = Math.max(0, Math.min(1, vol));
          clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        } else {
          this.audio.volume = Math.max(0, Math.min(1, cur + diff * 0.28));
        }
      }, 35);
    },

    setDuck(isDucked) {
      this.ducked = !!isDucked;
      if (this.audio && this.enabled && !this.pausedForGame) {
        this.rampTo(this.ducked ? this.duckVol : this.targetVol);
      }
    },

    setPausedForGame(paused) {
      this.pausedForGame = !!paused;
      if (!this.audio) return;
      if (paused) {
        this.audio.pause();
      } else if (this.enabled) {
        this.playCurrent();
      }
    },

    toggle() {
      if (!catalog || !catalog.music || !catalog.music.length) return;
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.playCurrent();
      } else if (this.audio) {
        this.audio.pause();
        const np = document.getElementById("musicNowPlaying");
        if (np) np.textContent = "";
      }
      syncAudioButtons();
    },
  };

  // -------------------------------------------------------------------------
  // Silnik lektora PL/EN (nagrania .m4a i systemowy SpeechSynthesis)
  // Klucz nagrania liczy wspólny voice-key.js.
  // -------------------------------------------------------------------------
  const SILENT_WAV_DATA_URI = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

  const Voice = {
    queue: [],
    audio: null,
    speaking: false,
    unlocked: false,
    blockedItem: null,
    gen: 0,

    ensureAudio() {
      if (!this.audio) {
        this.audio = new Audio();
        this.audio.preload = "auto";
        this.audio.volume = 1.0;
      }
      return this.audio;
    },

    unlock() {
      const a = this.ensureAudio();
      if (!this.unlocked) {
        this.unlocked = true;
        if (a.paused && !this.speaking && !this.blockedItem) {
          try {
            a.src = SILENT_WAV_DATA_URI;
            const p = a.play();
            if (p && p.catch) p.catch((err) => {
              if (err && err.name === "NotAllowedError") this.unlocked = false;
            });
          } catch (_) {
            this.unlocked = false;
          }
        }
      }
      if (this.blockedItem && voiceEnabled) {
        const retry = this.blockedItem;
        this.blockedItem = null;
        this.queue.unshift(retry);
        if (!this.speaking) this.next();
      }
    },

    stop() {
      this.gen++;
      this.queue = [];
      this.blockedItem = null;
      if (this.audio) {
        this.audio.onended = null;
        this.audio.onerror = null;
        try { this.audio.pause(); this.audio.currentTime = 0; } catch (_) {}
      }
      try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
      this.speaking = false;
      Music.setDuck(false);
    },

    speakItems(items, append) {
      if (!voiceEnabled) return;
      if (!append) this.stop();
      for (const it of items) {
        if (it && it.text) this.queue.push(it);
      }
      if (!this.speaking) this.next();
    },

    next() {
      if (!voiceEnabled || !this.queue.length) {
        this.speaking = false;
        Music.setDuck(false);
        return;
      }
      if (!voiceManifestReady && catalog && catalog.hasVoicePack) {
        const expectedGen = this.gen;
        this.speaking = true;
        voiceManifestPromise.finally(() => {
          if (this.gen !== expectedGen) return;
          this.speaking = false;
          this.next();
        });
        return;
      }

      this.speaking = true;
      Music.setDuck(true);
      const expectedGen = this.gen;
      const item = this.queue.shift();
      const text = cleanSpeechText(item.text);
      if (!text) { this.next(); return; }

      const lang = normVoiceLang(item.lang);
      const key = voiceClipKey(lang, text);
      const clipFile = key && voiceClips[key];
      if (clipFile) {
        const a = this.ensureAudio();
        const clipUrl = "games/_shared/voice/" + clipFile;
        window.__MISIOFON_LAST_VOICE__ = { clip: clipFile, text, lang, mode: "neural", ts: Date.now() };
        a.onended = () => {
          if (this.gen !== expectedGen) return;
          this.next();
        };
        // Ten sam błąd może przyjść przez zdarzenie error i odrzucone play().
        const onError = err => {
          if (this.gen !== expectedGen || a.onerror !== onError) return;
          a.onerror = a.onended = null;
          if (err?.name === "NotAllowedError") {
            // Przeglądarka czeka na pierwszy gest użytkownika.
            this.unlocked = false;
            this.blockedItem = item;
            this.speaking = false;
            Music.setDuck(false);
            return;
          }
          this.fallbackTts(text, lang, !!item.cheer, expectedGen);
        };
        a.onerror = onError;
        try {
          a.pause();
          a.src = clipUrl;
          a.currentTime = 0;
          a.volume = 1.0;
        } catch (_) {}
        const playPromise = a.play();
        if (playPromise && playPromise.catch) playPromise.catch(onError);
        return;
      }
      this.fallbackTts(text, lang, !!item.cheer, expectedGen);
    },

    fallbackTts(text, lang, cheer, expectedGen) {
      window.__MISIOFON_LAST_VOICE__ = { clip: null, text, lang, mode: "tts", ts: Date.now() };
      if (window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined") {
        try {
          const u = new SpeechSynthesisUtterance(text);
          u.lang = lang;
          u.rate = cheer ? 1.04 : 0.96;
          u.pitch = cheer ? 1.08 : 1.0;
          u.onend = () => { if (this.gen === expectedGen) this.next(); };
          u.onerror = () => { if (this.gen === expectedGen) this.next(); };
          window.speechSynthesis.speak(u);
          return;
        } catch (_) {}
      }
      if (this.gen === expectedGen) this.next();
    },
  };

  function syncAudioButtons() {
    const mBtn = document.getElementById("musicBtn");
    const pmBtn = document.getElementById("playerMusicBtn");
    const vBtn = document.getElementById("voiceBtn");
    const pvBtn = document.getElementById("playerVoiceBtn");
    const hasMusic = Boolean(catalog && catalog.music && catalog.music.length);
    if (mBtn) {
      mBtn.hidden = !hasMusic;
      mBtn.setAttribute("aria-pressed", String(Music.enabled));
    }
    if (pmBtn) {
      pmBtn.hidden = !hasMusic || Music.pausedForGame;
      pmBtn.classList.toggle("active", Music.enabled);
    }
    if (vBtn) vBtn.setAttribute("aria-pressed", String(voiceEnabled));
    if (pvBtn) {
      pvBtn.classList.toggle("active", voiceEnabled);
      pvBtn.textContent = voiceEnabled ? "🔊" : "🔇";
    }
  }

  function pushEvent(kind, gameId, text, tone) {
    const g = gamesById.get(gameId);
    const title = g ? g.title : gameId;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    liveEvents.unshift({
      time: `${hh}:${mm}:${ss}`,
      kind,
      title,
      text,
      tone: tone || "info",
    });
    if (liveEvents.length > 60) liveEvents.length = 60;
    if (!document.getElementById("parentDrawer").hidden) renderParentPanel();
  }

  // -------------------------------------------------------------------------
  // Mostek hosta dla wszystkich gier uruchomionych w iframe (same-origin 1:1)
  // -------------------------------------------------------------------------
  window.__MISIOFON_HOST__ = {
    loadGameState(gameId) {
      try { return localStorage.getItem(STATE_PREFIX + gameId) || "{}"; }
      catch (_) { return "{}"; }
    },
    onStateSaved() {},
    onProgress() {},
    onCourse(gameId, done, total) {
      const sk = skillOf(gameId), before = sk.mastered;
      sk.course = [done, total];
      updateSkill(sk);
      saveProgress();
      if (!before && sk.mastered) pushEvent("mastery", gameId, `🏆 Półmetek: ${done} z ${total} plansz.`, "win");
      renderStats();
      showBadge(document.querySelector(`.game-card[data-game-id="${gameId}"]`), sk);
      if (!document.getElementById("parentDrawer").hidden) renderMastery();
    },
    onLevel(gameId, info) {
      if (!info.scored || info.level <= 0) {
        pushEvent("game_level", gameId, "Aktywność bez oceny", "info");
        return;
      }
      recordAttempt(gameId, info);
      const visible = info.visibleLevel ?? info.level;
      if (info.success) {
        pushEvent(
          "game_level",
          gameId,
          `Poziom ${visible} zaliczony (${info.timeSec}s, błędów: ${info.mistakes}, 💡: ${info.hints})`,
          "win"
        );
      } else {
        pushEvent("game_level", gameId, `Próba poziomu ${visible} (błędów: ${info.mistakes}, 💡: ${info.hints})`, "info");
      }
      if (info.success) renderStats();
    },
    onAction(gameId, action, detail) {
      if (action === "hint_blocked") {
        progress.blockedHints++;
        saveProgress();
        pushEvent("hint_blocked", gameId, "Trwały limit 2 podpowiedzi zablokował kolejne kliknięcie 💡", "warn");
      } else if (action === "hint" || action === "hint_used") {
        pushEvent("hint", gameId, "Użyto podpowiedzi 💡 (bez ruchu za dziecko)", "info");
      } else if (action === "adapt") {
        pushEvent("adapt", gameId, `Adaptacja KidsFlow: ${detail || "zmiana tempa"}`, "info");
      }
    },
    speakItems(_gameId, items, append) {
      Voice.speakItems(items, append);
    },
    stopSpeak() {
      Voice.stop();
    },
    hasVoiceClip(textOrKey, langTag) {
      if (!voiceClips) return false;
      if (langTag !== undefined) {
        const k = voiceClipKey(langTag, textOrKey);
        return Boolean(k && voiceClips[k]);
      }
      if (voiceClips[textOrKey]) return true;
      const k = voiceClipKey("pl-PL", textOrKey);
      return Boolean(k && voiceClips[k]);
    },
    unlockAudio() {
      Voice.unlock();
      if (Music.enabled && !Music.pausedForGame && Music.audio && Music.audio.paused) {
        Music.audio.play().catch(() => {});
      }
    },
    closeGame() {
      closePlayer();
    },
    onEscape() {
      if (!document.getElementById("parentDrawer").hidden) {
        closeParentDrawer();
      } else {
        closePlayer();
      }
    },
  };

  // -------------------------------------------------------------------------
  // Pełny katalog służy do przeglądania. Półka pokazuje niewielki wybór na bieżący dzień.
  // -------------------------------------------------------------------------
  function hasFoundation(game) {
    return game.requiresAny.some(id => progress.skills[id]?.mastered);
  }

  function available(game, day) {
    return !game.unlockDate || game.unlockDate <= day || hasFoundation(game);
  }

  function computeShelfGames() {
    const day = dayKey();
    function dailyScore(game) {
      let h = 0x811c9dc5;
      for (const ch of day + ":" + game.id) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
      return h & 0x7fffffff;
    }
    const games = catalog.games.filter(g => available(g, day)).sort((a, b) => dailyScore(a) - dailyScore(b));
    const ready = games.filter(g => !g.requiresAny.length || hasFoundation(g));
    const picked = new Set();
    function pick(game) {
      if (game && picked.size < catalog.maxVisibleGames) picked.add(game);
    }
    // Propozycja powiązana z poprzednimi wygranymi, potem po jednym zajęciu z każdej dziedziny.
    pick(ready.find(g => hasFoundation(g) && !progress.skills[g.id]));
    const group = g => ["jezyk", "tworczosc"].includes(g.category) ? g.category : g.group;
    const kinds = ["swiat", "matematyka", "logika", "jezyk", "tworczosc"];
    // Trzy kafle nie zmieszczą wszystkich dziedzin, więc co dzień zaczyna inna.
    const first = Math.floor(Date.parse(day) / 864e5) % kinds.length;
    for (const key of [...kinds.slice(first), ...kinds.slice(0, first)]) {
      if (![...picked].some(g => group(g) === key)) {
        pick(ready.find(g => group(g) === key) || games.find(g => group(g) === key));
      }
    }
    for (const g of games) pick(g);
    return [...picked];
  }

  function renderStats() {
    if (!catalog) return;
    document.getElementById("statPlayed").textContent = String(progress.wins);
    const masteredCount = Object.values(progress.skills).filter((s) => s && s.mastered).length;
    document.getElementById("statMastered").textContent = String(masteredCount);
    // Nowy gość nie ma jeszcze wyników, więc nie ogląda dwóch zer.
    for (const id of ["statPlayed", "statMastered"]) document.getElementById(id).parentElement.hidden = !progress.wins;
  }

  function renderExpeditions() {
    const row = document.getElementById("expeditionsRow");
    row.innerHTML = "";
    for (const ex of catalog.expeditions || []) {
      const g = gamesById.get(ex.gameId);
      if (!g) continue;
      const btn = document.createElement("button");
      btn.className = "exp-card";
      btn.innerHTML = `
        <img src="${g.icon}" alt="" loading="lazy">
        <div>
          <strong>${escapeHtml(ex.title)}</strong>
          <span>${g.emoji} ${escapeHtml(g.title)} · ${escapeHtml(g.stageLabel)}</span>
        </div>
      `;
      btn.onclick = () => openGame(g.id);
      row.appendChild(btn);
    }
  }

  function showBadge(card, sk) {
    if (!card) return;
    const badge = card.querySelector(".game-thumb-wrap > .tag");
    const place = sk?.course?.[0] && placeOf(sk);
    badge.hidden = !place;
    if (!place) return;
    badge.className = "tag " + (sk.mastered ? "mastered" : "progress");
    badge.textContent = (sk.mastered ? "🏆 " : "★ ") + place;
  }

  function renderGames() {
    if (!catalog) return;
    const grid = document.getElementById("gamesGrid");
    const filtersBar = document.getElementById("filtersBar");
    const searchWrap = document.getElementById("searchWrap");
    const heading = document.getElementById("catalogHeading");
    const sub = document.getElementById("catalogSub");

    document.querySelector(".hero").hidden = viewMode === "shelf";
    document.querySelector(".expeditions-section").hidden = viewMode === "shelf";
    grid.classList.toggle("shelf", viewMode === "shelf");
    let list;
    if (viewMode === "shelf") {
      list = computeShelfGames();
      filtersBar.hidden = true;
      searchWrap.hidden = true;
      heading.textContent = "Półka na dziś";
      sub.textContent = "Wybierzcie jedną grę. W panelu rodzica znajdziecie zabawę bez telefonu.";
    } else {
      filtersBar.hidden = false;
      searchWrap.hidden = false;
      const q = searchQuery.trim().toLowerCase();
      list = catalog.games.filter((g) => {
        if (activeCat !== "all" && g.category !== activeCat) return false;
        if (activeStage > 0 && g.stage !== activeStage) return false;
        if (q) {
          const hay = `${g.title} ${g.domainLabel} ${g.id} ${g.stageLabel} ${g.lesson.goal}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      heading.textContent = `Biblioteka gier i laboratoriów (${list.length} / ${catalog.games.length})`;
      sub.textContent = "Etapy pomagają dobrać wyzwanie. Każdą grę można wypróbować myszką lub dotykiem.";
    }

    grid.innerHTML = "";
    if (!list.length) {
      grid.innerHTML = `<div class="empty-msg" style="grid-column:1/-1">Brak gier pasujących do filtru. Wyczyść wyszukiwanie lub wybierz inną kategorię.</div>`;
      return;
    }

    for (const g of list) {
      const card = document.createElement("button");
      card.className = "game-card";
      card.dataset.gameId = g.id;
      card.innerHTML = `
        <div class="game-thumb-wrap">
          <img src="${g.icon}" alt="" loading="lazy">
          <div class="card-badges">
            <span class="tag stage">${escapeHtml(g.stageLabel)}</span>
            ${g.bilingual ? '<span class="tag lang">PL/EN</span>' : ""}
          </div>
          <span class="tag" hidden></span>
        </div>
        <h3 class="game-card-title">${escapeHtml(g.title)}</h3>
        <div class="game-card-meta">
          <span>${g.emoji} ${escapeHtml(g.domainLabel)}</span>
        </div>
      `;
      showBadge(card, progress.skills[g.id]);
      grid.appendChild(card);
    }
  }

  // -------------------------------------------------------------------------
  // Ekran gry 1:1 (Pełny ekran / Ramka Pixel 8a Pion / Poziom)
  // -------------------------------------------------------------------------
  function sizeDeviceFrame() {
    const stage = document.getElementById("playerStage");
    const shell = document.getElementById("deviceShell");
    if (!stage || !shell) return;
    if (stageView === "desktop") {
      shell.style.width = "100%";
      shell.style.height = "100%";
      return;
    }
    const baseW = stageView === "phone-port" ? 411 : 840;
    const baseH = stageView === "phone-port" ? 840 : 385;
    const pad = 44;
    const availW = Math.max(260, stage.clientWidth - pad);
    const availH = Math.max(260, stage.clientHeight - pad);
    const scale = Math.min(1, availW / (baseW + 28), availH / (baseH + 28));
    shell.style.width = Math.round(baseW * scale + 28) + "px";
    shell.style.height = Math.round(baseH * scale + 28) + "px";
  }

  function setStageView(mode) {
    stageView = mode;
    const stage = document.getElementById("playerStage");
    stage.className = "player-stage view-" + mode;
    for (const btn of document.querySelectorAll(".view-btn")) {
      btn.classList.toggle("active", btn.dataset.view === mode);
    }
    sizeDeviceFrame();
  }

  function openGame(gameId, preferredView) {
    const g = gamesById.get(gameId);
    if (!g) return;
    activeGame = g;
    progress.lastGameId = g.id;
    saveProgress();
    Voice.stop();
    // Odblokuj element <audio> w ramach gestu kliknięcia w kafelek gry (Chrome/Firefox/Safari)
    Voice.unlock();
    // W zadaniach ze słuchu zostają tylko głosy i dźwięki z gry.
    Music.setPausedForGame(g.listening);
    syncAudioButtons();

    document.getElementById("playerIcon").src = g.icon;
    document.getElementById("playerTitle").textContent = g.title;
    document.getElementById("playerMeta").textContent = `${g.emoji} ${g.domainLabel} · ${g.stageLabel}${g.bilingual ? " · PL/EN" : ""}`;

    const overlay = document.getElementById("playerOverlay");
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    if (preferredView) setStageView(preferredView);
    else sizeDeviceFrame();

    const frame = document.getElementById("gameFrame");
    frame.src = g.entry;
    pushEvent("game_start", g.id, `Uruchomiono grę (${stageView === "desktop" ? "pełny ekran" : "ramka telefonu"})`, "info");

    // Adres prowadzi wprost do gry (link do udostępnienia). Gra ma jeden własny wpis w historii,
    // żeby „Wstecz” wracał do listy, a nie opuszczał stronę.
    const address = "#game=" + g.id;
    if (window.location.hash !== address) {
      history[history.state?.game ? "replaceState" : "pushState"]({ game: true }, "", address);
    }
  }

  function closePlayer() {
    const overlay = document.getElementById("playerOverlay");
    if (overlay.hidden) return;
    Voice.stop();
    Music.setPausedForGame(false);
    // Odłącz grę od razu. Przy asynchronicznej nawigacji mogłaby jeszcze zapisać stan po resecie.
    const frame = document.getElementById("gameFrame");
    const empty = frame.cloneNode(false);
    empty.removeAttribute("src");
    frame.replaceWith(empty);
    overlay.hidden = true;
    document.body.style.overflow = "";
    activeGame = null;
    // Nowe wyniki mogą zmienić skład dzisiejszej półki.
    if (viewMode === "shelf") renderGames();
    if (window.location.hash.startsWith("#game=")) {
      history.replaceState(history.state, "", window.location.pathname + window.location.search);
    }
  }

  function followAddress() {
    const id = window.location.hash.match(/^#game=([a-z0-9_-]+)$/i)?.[1];
    if (gamesById.has(id)) openGame(id);
    else closePlayer();
  }

  // -------------------------------------------------------------------------
  // Zabawy dla rodzica i obserwacje z tej przeglądarki
  // -------------------------------------------------------------------------
  function showRecentAttempts() {
    const id = document.getElementById("lessonGame").value;
    const recent = progress.skills[id]?.recent || [];
    const label = document.getElementById("lessonRecent");
    label.hidden = !recent.length;
    label.textContent = recent.length
      ? "Ostatnie ocenione próby · " + recent.filter(n => n > 0).length + " z " + recent.length
        + " ukończono bez podpowiedzi 💡 i z najwyżej jednym błędem."
      : "";
  }

  function showLesson(id) {
    const game = gamesById.get(id) || gamesById.get(catalog.adventure.id) || catalog.games[0];
    document.getElementById("lessonGame").value = game.id;
    for (const node of document.querySelectorAll("#lessonCard [data-lesson]")) {
      node.textContent = game.lesson[node.dataset.lesson];
    }
    document.getElementById("lessonChallenge").open = false;
    showRecentAttempts();
  }

  function openParentDrawer() {
    document.getElementById("parentBackdrop").hidden = false;
    document.getElementById("parentDrawer").hidden = false;
    document.querySelector('.dtab[data-tab="live"]').click();
    showLesson(activeGame?.id || progress.lastGameId);
    renderParentPanel();
    renderMastery();
  }

  function closeParentDrawer() {
    document.getElementById("parentBackdrop").hidden = true;
    document.getElementById("parentDrawer").hidden = true;
  }

  function renderParentPanel() {
    showRecentAttempts();
    document.getElementById("kpiWins").textContent = String(progress.wins);
    document.getElementById("kpiClean").textContent = String(progress.cleanWins);
    document.getElementById("kpiBlocked").textContent = String(progress.blockedHints);

    const logEl = document.getElementById("eventLog");
    if (!liveEvents.length) {
      logEl.innerHTML = `<div class="empty-msg">Uruchom dowolną grę, kliknij podpowiedź albo przejdź poziom — zdarzenia pojawią się tu w czasie rzeczywistym.</div>`;
    } else {
      logEl.innerHTML = liveEvents.slice(0, 35).map((e) => `
        <div class="ev-item ${e.tone}">
          <div class="ev-top">
            <span>${escapeHtml(e.title)} · <code>${escapeHtml(e.kind)}</code></span>
            <span class="ev-time">${e.time}</span>
          </div>
          <div class="ev-detail">${escapeHtml(e.text)}</div>
        </div>
      `).join("");
    }
  }

  function renderMastery() {
    const mList = document.getElementById("masteryList");
    const today = dayKey();
    const ordered = catalog.games.slice().sort((a, b) => a.stage - b.stage || a.title.localeCompare(b.title, "pl"));
    mList.innerHTML = ordered.map((g) => {
      const sk = progress.skills[g.id];
      const isM = Boolean(sk?.mastered);
      const statusText = (isM ? "🏆 " : "") + placeOf(sk) || (available(g, today) ? "Dostępna" : `Od ${g.unlockDate}`);
      const links = g.requiresAny.map(id => gamesById.get(id)?.title).filter(Boolean);
      return `
        <div class="m-row ${isM ? "mastered" : ""}">
          <div>
            <strong>${g.emoji} ${escapeHtml(g.title)}</strong>
            <span>${escapeHtml(g.stageLabel)} · ${escapeHtml(g.domainLabel)}</span>
            ${links.length ? `<span>Powiązane gry — ${escapeHtml(links.join(", "))}</span>` : ""}
          </div>
          <span class="m-badge">${escapeHtml(statusText)}</span>
        </div>
      `;
    }).join("");
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // -------------------------------------------------------------------------
  // Inicjalizacja aplikacji
  // -------------------------------------------------------------------------
  async function init() {
    const res = await fetch("data/catalog.json");
    catalog = await res.json();
    for (const g of catalog.games) gamesById.set(g.id, g);
    document.getElementById("statGames").textContent = String(catalog.games.length);
    document.getElementById("countAllTop").textContent = String(catalog.games.length);
    document.getElementById("statVoice").textContent = "TTS";
    document.getElementById("gamesGrid").onclick = e => {
      const card = e.target.closest(".game-card");
      if (card) openGame(card.dataset.gameId);
    };

    // Przygoda wybrana w katalogu
    const adv = catalog.adventure;
    document.getElementById("advIcon").src = adv.icon;
    document.getElementById("advIcon").alt = adv.title;
    document.getElementById("advTitle").textContent = adv.title;
    document.getElementById("advSub").textContent = adv.subtitle || "Odkryj jak działa świat w interaktywnym laboratorium!";
    document.getElementById("advPlayBtn").onclick = () => openGame(adv.id, "desktop");
    document.getElementById("advPhoneBtn").onclick = () => openGame(adv.id, "phone-port");

    // Załaduj manifest nagrań neuralnych (jeśli obecny w buildzie)
    if (catalog.hasVoicePack) {
      voiceManifestPromise = fetch("games/_shared/voice/manifest.json")
        .then((r) => (r.ok ? r.json() : null))
        .then((m) => {
          if (m && typeof m === "object") {
            voiceClips = m.clips || m;
            const count = Object.keys(voiceClips).length;
            if (count) document.getElementById("statVoice").textContent = String(count);
          }
        })
        .catch(() => {})
        .finally(() => {
          voiceManifestReady = true;
        });
    } else {
      voiceManifestReady = true;
    }

    // Zdarzenia UI
    document.getElementById("modeShelfBtn").onclick = () => {
      viewMode = "shelf";
      document.getElementById("modeShelfBtn").classList.add("active");
      document.getElementById("modeShelfBtn").setAttribute("aria-selected", "true");
      document.getElementById("modeAllBtn").classList.remove("active");
      document.getElementById("modeAllBtn").setAttribute("aria-selected", "false");
      renderGames();
    };
    document.getElementById("modeAllBtn").onclick = () => {
      viewMode = "all";
      document.getElementById("modeAllBtn").classList.add("active");
      document.getElementById("modeAllBtn").setAttribute("aria-selected", "true");
      document.getElementById("modeShelfBtn").classList.remove("active");
      document.getElementById("modeShelfBtn").setAttribute("aria-selected", "false");
      renderGames();
    };

    document.getElementById("musicBtn").onclick = () => Music.toggle();
    document.getElementById("playerMusicBtn").onclick = () => Music.toggle();
    const toggleVoice = () => {
      voiceEnabled = !voiceEnabled;
      if (!voiceEnabled) {
        Voice.stop();
      } else {
        Voice.unlock();
        Voice.speakItems([{ text: "Super!", lang: "pl-PL", cheer: true }], false);
      }
      syncAudioButtons();
    };
    document.getElementById("voiceBtn").onclick = toggleVoice;
    document.getElementById("playerVoiceBtn").onclick = toggleVoice;

    const select = document.getElementById("lessonGame");
    for (const g of [...catalog.games].sort((a, b) => a.title.localeCompare(b.title, "pl"))) {
      select.add(new Option(g.title, g.id));
    }
    select.onchange = () => showLesson(select.value);
    document.getElementById("parentBtn").onclick = openParentDrawer;
    document.getElementById("playerTelemetryBtn").onclick = openParentDrawer;
    document.getElementById("parentCloseBtn").onclick = closeParentDrawer;
    document.getElementById("parentBackdrop").onclick = closeParentDrawer;

    for (const tab of document.querySelectorAll(".dtab")) {
      tab.onclick = () => {
        document.querySelector(".drawer-body").scrollTop = 0;
        for (const t of document.querySelectorAll(".dtab")) t.classList.toggle("active", t === tab);
        document.getElementById("paneLive").classList.toggle("active", tab.dataset.tab === "live");
        document.getElementById("paneGraph").classList.toggle("active", tab.dataset.tab === "graph");
        document.getElementById("paneAbout").classList.toggle("active", tab.dataset.tab === "about");
      };
    }

    document.getElementById("resetDemoBtn").onclick = () => {
      if (!confirm("Skasować wyniki i zapisane plansze w tej przeglądarce?")) return;
      closePlayer();
      try {
        const toDel = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && (k === PROGRESS_KEY || k.startsWith(STATE_PREFIX) || k === "kids_bilingual_v1")) toDel.push(k);
        }
        for (const k of toDel) localStorage.removeItem(k);
      } catch (_) {}
      progress = defaultProgress();
      liveEvents = [];
      showLesson();
      renderStats();
      renderGames();
      renderParentPanel();
      renderMastery();
    };

    for (const btn of document.querySelectorAll("#catChips .chip")) {
      btn.onclick = () => {
        activeCat = btn.dataset.cat;
        for (const b of document.querySelectorAll("#catChips .chip")) b.classList.toggle("active", b === btn);
        renderGames();
      };
    }
    for (const btn of document.querySelectorAll("#stageChips .chip")) {
      btn.onclick = () => {
        activeStage = Number(btn.dataset.stage) || 0;
        for (const b of document.querySelectorAll("#stageChips .chip")) b.classList.toggle("active", b === btn);
        renderGames();
      };
    }
    document.getElementById("searchInput").addEventListener("input", (e) => {
      searchQuery = e.target.value || "";
      renderGames();
    });

    for (const btn of document.querySelectorAll(".view-btn")) {
      btn.onclick = () => setStageView(btn.dataset.view);
    }
    document.getElementById("nativeBackBtn").onclick = closePlayer;
    document.getElementById("playerCloseBtn").onclick = closePlayer;
    window.addEventListener("resize", sizeDeviceFrame);
    window.addEventListener("pointerdown", () => {
      window.__MISIOFON_HOST__.unlockAudio();
    }, { capture: true, passive: true });
    window.addEventListener("keydown", (e) => {
      window.__MISIOFON_HOST__.unlockAudio();
      if (e.key === "Escape") window.__MISIOFON_HOST__.onEscape();
    });

    syncAudioButtons();
    renderStats();
    renderExpeditions();
    renderGames();

    window.addEventListener("popstate", followAddress);
    followAddress();
  }

  init().catch((err) => {
    console.error("Błąd inicjalizacji Misiofon Web:", err);
  });
})();
