// Polska karta „Jak grać?” ze stałą legendą. Teksty zostają w grze dla voice_pack.py.
(() => {
  function speak(text) {
    try {
      if (window.KidsBridge?.speak) {
        window.KidsBridge.speak(text);
        return;
      }
    } catch (_) {}
    try {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const line = new SpeechSynthesisUtterance(text);
        line.lang = "pl-PL";
        line.rate = 0.92;
        window.speechSynthesis.speak(line);
      }
    } catch (_) {}
  }

  function setup(cfg, log, beforeOpen) {
    const overlay = document.createElement("div");
    overlay.id = "voiceIntro";
    overlay.className = "v-intro";
    overlay.innerHTML = `
      <div class="v-card">
        <div class="v-head">
          <div class="v-demo">${cfg.demo}</div>
          <div class="v-title">${cfg.title}</div>
        </div>
        <div class="v-legend">
          ${cfg.legend.map((item, i) => `
            <button class="v-item" data-lidx="${i}">
              <span class="v-chip" style="background:${item.bg};color:${item.fg || "inherit"}">${item.icon}</span>
              <span class="v-lbl">${item.label}</span>
            </button>`).join("")}
        </div>
        <div class="v-actions">
          <button class="v-speak" id="vSpeakBtn">🔊 Posłuchaj</button>
          <button class="v-play" id="vPlayBtn">▶ GRAJ!</button>
        </div>
      </div>`;
    document.body.append(overlay);

    let activeTimer;
    overlay.querySelector(".v-legend").onclick = e => {
      const btn = e.target.closest(".v-item");
      if (!btn) return;
      const item = cfg.legend[btn.dataset.lidx];
      overlay.querySelector(".speaking")?.classList.remove("speaking");
      btn.classList.add("speaking");
      clearTimeout(activeTimer);
      activeTimer = setTimeout(() => btn.classList.remove("speaking"), 2600);
      log("help_item", { item: item.label });
      speak(item.say);
    };
    const help = document.getElementById("helpBtn");
    help.classList.add("btn-help");
    help.onclick = () => {
      beforeOpen?.();
      overlay.classList.add("show");
      log("help_open", {});
      speak(cfg.speech);
    };
    overlay.querySelector("#vSpeakBtn").onclick = () => {
      log("help_replay", {});
      speak(cfg.speech);
    };
    overlay.querySelector("#vPlayBtn").onclick = () => {
      try { window.KidsBridge?.stopSpeak?.(); } catch (_) {}
      try { window.speechSynthesis?.cancel(); } catch (_) {}
      overlay.classList.remove("show");
      log("intro_close", {});
      KidsStart.resume();
    };
  }

  window.KidsHelp = { setup, speak };
})();
