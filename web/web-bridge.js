/*
 * Misiofon Web Bridge — 1:1 odpowiednik Android KidsBridge (GameActivity.java) dla przeglądarki.
 * Wstrzykiwany (zaraz po voice-key.js) na początku <head> każdej gry przy `make web-build`,
 * żeby gry działały zarówno w WebView, jak i w przeglądarce.
 */
(function () {
  "use strict";
  if (window.KidsBridge && window.KidsBridge.__misiofonWeb) return;

  const pathMatch = (window.location.pathname || "").match(/\/games\/([a-z0-9_-]+)\//i);
  const GAME_ID = pathMatch ? pathMatch[1] : "demo";
  const STATE_PREFIX = "misiofon_web_state_v1:";
  const { cleanSpeechText, normVoiceLang, voiceClipKey } = window.MisiofonVoiceKey;
  let scoredLevel = 0;
  let visibleLevel;

  function getHost() {
    try {
      if (window.parent && window.parent !== window && window.parent.__MISIOFON_HOST__) {
        return window.parent.__MISIOFON_HOST__;
      }
    } catch (_) {}
    return null;
  }

  // Samodzielny fallback lektora (gdy ktoś otworzy pojedynczą grę bez launchera hosta)
  let localQueue = [];
  let localAudio = null;
  let localVoiceMap = null;
  let localVoiceBase = "../_shared/voice/";

  function ensureLocalManifest() {
    if (localVoiceMap !== null || typeof fetch !== "function") return;
    localVoiceMap = {};
    fetch(localVoiceBase + "manifest.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (m && typeof m === "object") localVoiceMap = m.clips || m;
      })
      .catch(() => {});
  }

  function localStop() {
    localQueue = [];
    if (localAudio) {
      try { localAudio.pause(); localAudio.currentTime = 0; } catch (_) {}
      localAudio = null;
    }
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
  }

  function localSpeakNext() {
    if (!localQueue.length) return;
    const item = localQueue.shift();
    const clean = cleanSpeechText(item.text);
    if (!clean) { localSpeakNext(); return; }
    const lang = normVoiceLang(item.lang);
    const key = voiceClipKey(lang, clean);
    const clip = localVoiceMap && key && localVoiceMap[key];
    if (clip) {
      const a = new Audio(localVoiceBase + clip);
      localAudio = a;
      a.onended = () => { if (localAudio === a) { localAudio = null; localSpeakNext(); } };
      a.onerror = () => { if (localAudio === a) { localAudio = null; localSpeakNext(); } };
      a.play().catch(() => { localAudio = null; localSpeakNext(); });
      return;
    }
    if (window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined") {
      try {
        const u = new SpeechSynthesisUtterance(clean);
        u.lang = lang;
        u.rate = item.cheer ? 1.04 : 0.96;
        u.pitch = item.cheer ? 1.08 : 1.0;
        u.onend = () => localSpeakNext();
        u.onerror = () => localSpeakNext();
        window.speechSynthesis.speak(u);
        return;
      } catch (_) {}
    }
    localSpeakNext();
  }

  function speakItems(items, append) {
    const host = getHost();
    if (host && host.speakItems) {
      host.speakItems(GAME_ID, items, !!append);
      return;
    }
    ensureLocalManifest();
    if (!append) localStop();
    for (const it of items) localQueue.push(it);
    if (!localAudio && (!window.speechSynthesis || !window.speechSynthesis.speaking)) {
      localSpeakNext();
    }
  }

  function loadLocalState() {
    try {
      return window.localStorage.getItem(STATE_PREFIX + GAME_ID) || "{}";
    } catch (_) {
      return "{}";
    }
  }

  function saveLocalState(json) {
    const str = typeof json === "string" ? json : JSON.stringify(json || {});
    try {
      window.localStorage.setItem(STATE_PREFIX + GAME_ID, str);
    } catch (_) {}
    const host = getHost();
    if (host && host.onStateSaved) host.onStateSaved(GAME_ID, str);
  }

  window.KidsBridge = {
    __misiofonWeb: true,
    reportProgress(score, done) {
      const host = getHost();
      if (host && host.onProgress) host.onProgress(GAME_ID, Number(score) || 0, !!done);
    },
    reportCourse(done, total) {
      getHost()?.onCourse?.(GAME_ID, done, total);
    },
    loadState() {
      const host = getHost();
      if (host && host.loadGameState) return host.loadGameState(GAME_ID);
      return loadLocalState();
    },
    saveState(json) {
      saveLocalState(json);
    },
    logLevel(level, success, mistakes, hints, moves, timeSec) {
      // Jak MasteryRules.Round w Androidzie. Po nieudanej próbie można poprawić tę samą planszę.
      const scored = scoredLevel > 0 && Number(level) === scoredLevel;
      if (scored && success) scoredLevel = 0;
      const host = getHost();
      if (host && host.onLevel) {
        host.onLevel(GAME_ID, {
          level: Number(level) || 0,
          visibleLevel: scored ? visibleLevel : undefined,
          scored,
          success: !!success,
          mistakes: Math.max(0, Number(mistakes) || 0),
          hints: Math.max(0, Number(hints) || 0),
          moves: Math.max(0, Number(moves) || 0),
          timeSec: Math.max(1, Math.round(Number(timeSec) || 1)),
        });
      }
    },
    logAction(action, detailJson) {
      if (action === "level_start") {
        scoredLevel = 0;
        try {
          const d = JSON.parse(detailJson);
          const free = d.sandbox || d.scored === false || ["explore", "learn", "creator", "sandbox"].includes(d.mode);
          if (!free && Number.isInteger(d.level) && d.level > 0) {
            scoredLevel = d.level;
            const step = Number.isInteger(d.step) && d.step > 0 ? d.step : d.level;
            visibleLevel = d.track ? d.track + " " + step : step;
          }
        } catch (_) {}
      }
      const host = getHost();
      if (host && host.onAction) {
        host.onAction(GAME_ID, String(action || ""), detailJson ? String(detailJson) : "");
      }
    },
    logTouch() {},
    speak(text) {
      speakItems([{ text: String(text || ""), lang: "pl-PL", cheer: false }], false);
    },
    speakCheer(text) {
      speakItems([{ text: String(text || ""), lang: "pl-PL", cheer: true }], false);
    },
    speakLang(text, langTag) {
      speakItems([{ text: String(text || ""), lang: String(langTag || "pl-PL"), cheer: false }], false);
    },
    speakLangCheer(text, langTag) {
      speakItems([{ text: String(text || ""), lang: String(langTag || "pl-PL"), cheer: true }], false);
    },
    speakAdd(text, langTag, cheerful) {
      speakItems([{ text: String(text || ""), lang: String(langTag || "pl-PL"), cheer: !!cheerful }], true);
    },
    speakSeq(jsonArray) {
      let arr = [];
      try {
        arr = typeof jsonArray === "string" ? JSON.parse(jsonArray) : (Array.isArray(jsonArray) ? jsonArray : []);
      } catch (_) {}
      if (arr.length) speakItems(arr, false);
    },
    stopSpeak() {
      const host = getHost();
      if (host && host.stopSpeak) host.stopSpeak();
      else localStop();
    },
    hasVoiceClip(text, langTag) {
      const clean = cleanSpeechText(text);
      if (!clean) return false;
      const lang = normVoiceLang(langTag);
      const host = getHost();
      if (host && host.hasVoiceClip) return !!host.hasVoiceClip(clean, lang);
      ensureLocalManifest();
      const key = voiceClipKey(lang, clean);
      return Boolean(localVoiceMap && key && localVoiceMap[key]);
    },
    finishGame() {
      const host = getHost();
      if (host && host.closeGame) host.closeGame();
    },
    getLang() { return "pl"; },
    isGuest() { return false; },
    getProfile() { return "web-demo"; },
  };

  // Usprawnienia myszki desktopowej 1:1 (zero „duchów” przy przeciąganiu obrazków i brak przypadkowego PPM na planszy)
  window.addEventListener("dragstart", (e) => {
    if (e && e.preventDefault) e.preventDefault();
  }, true);

  window.addEventListener("contextmenu", (e) => {
    const t = e && e.target;
    if (t && (t.tagName === "CANVAS" || t.closest?.(".board, .grid, #scene, #stage, #board, .playfield, .frame"))) {
      e.preventDefault();
    }
  }, true);

  // Klawisz Escape pozwala szybko wyjść na komputerze
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const host = getHost();
      if (host && host.onEscape) host.onEscape();
    }
  });

  // Odblokowanie kontekstu audio przy pierwszym kliknięciu wewnątrz iframe
  window.addEventListener("pointerdown", () => {
    const host = getHost();
    if (host && host.unlockAudio) host.unlockAudio();
  }, { capture: true, passive: true });
})();
