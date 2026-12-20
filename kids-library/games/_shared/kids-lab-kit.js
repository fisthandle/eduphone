/* Wspólny zestaw narzędzi Misiofon Framework v2 (opt-in dla nowych i modernizowanych gier HTML5). */
(function() {
  if (window.KidsLab) return;

  function createBridge(gameId) {
    const lsKey = "kids_state_" + (gameId || "game");
    return {
      load() {
        try {
          if (window.KidsBridge && typeof window.KidsBridge.loadState === "function") {
            return JSON.parse(window.KidsBridge.loadState() || "{}") || {};
          }
          if (typeof localStorage !== "undefined") {
            return JSON.parse(localStorage.getItem(lsKey) || "{}") || {};
          }
        } catch (_) {}
        return {};
      },
      save(obj) {
        try {
          const s = JSON.stringify(obj || {});
          if (window.KidsBridge && typeof window.KidsBridge.saveState === "function") {
            window.KidsBridge.saveState(s);
          } else if (typeof localStorage !== "undefined") {
            localStorage.setItem(lsKey, s);
          }
        } catch (_) {}
      },
      report(score, done) {
        try {
          if (window.KidsBridge && typeof window.KidsBridge.reportProgress === "function") {
            window.KidsBridge.reportProgress(score | 0, !!done);
          }
        } catch (_) {}
      },
      logLevel(level, success, mistakes, hints, moves, timeSec) {
        try {
          if (window.KidsBridge && typeof window.KidsBridge.logLevel === "function") {
            window.KidsBridge.logLevel(
              level | 0, !!success, mistakes | 0, hints | 0, moves | 0, Math.max(0, Math.round(timeSec || 0))
            );
          }
        } catch (_) {}
      },
      logAction(action, detail) {
        try {
          if (window.KidsBridge && typeof window.KidsBridge.logAction === "function") {
            window.KidsBridge.logAction(String(action), detail ? JSON.stringify(detail) : "");
          }
        } catch (_) {}
      },
      speak(txt, lang, cheer) {
        KidsStart.goal(txt, lang);
        try {
          const b = window.KidsBridge;
          if (!b || !txt) return;
          const tag = lang && String(lang).toLowerCase().startsWith("en") ? "en-US" : "pl-PL";
          if (cheer && tag === "en-US" && b.speakLangCheer) { b.speakLangCheer(txt, tag); return; }
          if (cheer && tag === "pl-PL" && b.speakCheer) { b.speakCheer(txt); return; }
          if (tag === "en-US" && b.speakLang) { b.speakLang(txt, tag); return; }
          if (b.speak) b.speak(txt);
        } catch (_) {}
      },
      speakSeq(items) {
        try {
          const b = window.KidsBridge;
          if (!b || !Array.isArray(items) || !items.length) return;
          if (typeof b.speakSeq === "function") {
            b.speakSeq(JSON.stringify(items));
            return;
          }
          const first = items[0];
          if (first && first.text) this.speak(first.text, first.lang, first.cheer);
        } catch (_) {}
      },
      stopSpeak() {
        try {
          if (window.KidsBridge && typeof window.KidsBridge.stopSpeak === "function") {
            window.KidsBridge.stopSpeak();
          }
        } catch (_) {}
      }
    };
  }

  function bindHiDpiCanvas(canvas, wrapEl, onResize) {
    let disposed = false;
    const ctx = canvas.getContext("2d");
    const resize = () => {
      if (disposed) return;
      const rect = (wrapEl || canvas).getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(200, Math.round(rect.width));
      const h = Math.max(140, Math.round(rect.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (typeof onResize === "function") onResize({ ctx, width: w, height: h, dpr });
    };
    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(resize);
      ro.observe(wrapEl || canvas);
    } else {
      window.addEventListener("resize", resize);
    }
    resize();
    return {
      resize,
      dispose() {
        disposed = true;
        if (ro) ro.disconnect();
        else window.removeEventListener("resize", resize);
      }
    };
  }

  let audioCtx = null;
  function playSfx(kind) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const t = audioCtx.currentTime;
      const tone = (freq, dur, type, vol, slideTo) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = type || "sine";
        o.frequency.setValueAtTime(freq, t);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(vol || 0.08, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(t);
        o.stop(t + dur + 0.02);
      };
      if (kind === "tap" || kind === "click") tone(520, 0.06, "triangle", 0.07, 680);
      else if (kind === "good") { tone(523, 0.11, "triangle", 0.09, 659); }
      else if (kind === "bad" || kind === "bump") { tone(210, 0.16, "sawtooth", 0.06, 140); }
      else if (kind === "win") {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          const o = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          o.type = "triangle";
          o.frequency.setValueAtTime(f, t + idx * 0.085);
          g.gain.setValueAtTime(0.001, t + idx * 0.085);
          g.gain.linearRampToValueAtTime(0.09, t + idx * 0.085 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.085 + 0.24);
          o.connect(g);
          g.connect(audioCtx.destination);
          o.start(t + idx * 0.085);
          o.stop(t + idx * 0.085 + 0.26);
        });
      }
    } catch (_) {}
  }

  window.KidsLab = {
    bridge: createBridge,
    canvas: bindHiDpiCanvas,
    sfx: playSfx
  };
})();
