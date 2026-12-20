/*
 * Klucz nagrania lektora — jedno źródło dla launchera WWW (app.js) i mostka gier (web-bridge.js).
 * Wspólny kontrakt z kids/voice_pack.py i SpeechText.java:
 *   voiceClipKey(lang, text) = md5(normVoiceLang(lang) + "|" + cleanSpeechText(text).toLowerCase())
 */
(function () {
  "use strict";

  const MD5_S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const MD5_K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;

  function md5(str) {
    const bytes = new TextEncoder().encode(str);
    const len = bytes.length;
    const wordsLen = (((len + 8) >>> 6) + 1) << 4;
    const x = new Uint32Array(wordsLen);
    for (let i = 0; i < len; i++) x[i >>> 2] |= bytes[i] << ((i & 3) << 3);
    x[len >>> 2] |= 0x80 << ((len & 3) << 3);
    const bitLen = len * 8;
    x[wordsLen - 2] = bitLen >>> 0;
    x[wordsLen - 1] = Math.floor(bitLen / 0x100000000) >>> 0;

    let a = 0x67452301, b = 0xefcdab89, c = 0x98badcfe, d = 0x10325476;
    for (let off = 0; off < wordsLen; off += 16) {
      let A = a, B = b, C = c, D = d;
      for (let i = 0; i < 64; i++) {
        let F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) & 15; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) & 15; }
        else { F = C ^ (B | ~D); g = (7 * i) & 15; }
        const sum = (A + F + MD5_K[i] + x[off + g]) >>> 0;
        const rot = (sum << MD5_S[i]) | (sum >>> (32 - MD5_S[i]));
        A = D; D = C; C = B; B = (B + rot) >>> 0;
      }
      a = (a + A) >>> 0; b = (b + B) >>> 0; c = (c + C) >>> 0; d = (d + D) >>> 0;
    }
    let hex = "";
    for (const w of [a, b, c, d]) {
      for (let j = 0; j < 4; j++) hex += ((w >>> (j * 8)) & 0xff).toString(16).padStart(2, "0");
    }
    return hex;
  }

  function normVoiceLang(langTag) {
    return langTag && String(langTag).toLowerCase().startsWith("en") ? "en-US" : "pl-PL";
  }

  function stripEmoji(raw) {
    if (!raw) return "";
    let out = "";
    for (const ch of String(raw)) {
      const cp = ch.codePointAt(0);
      const drop = cp === 0xfe0f || cp === 0xfe0e || cp === 0x200d || cp === 0x20e3
        || (cp >= 0x1f000 && cp <= 0x1faff)
        || (cp >= 0x2600 && cp <= 0x27bf)
        || (cp >= 0x2b00 && cp <= 0x2bff)
        || (cp >= 0x2300 && cp <= 0x23ff)
        || (cp >= 0x2190 && cp <= 0x21ff);
      out += drop ? " " : ch;
    }
    return out;
  }

  function cleanSpeechText(raw) {
    let clean = stripEmoji(raw).replace(/\s+/g, " ").trim();
    if (clean.length > 600) clean = clean.slice(0, 600).trim();
    return clean;
  }

  function voiceClipKey(langTag, text) {
    const cleaned = cleanSpeechText(text);
    if (!cleaned) return "";
    return md5(normVoiceLang(langTag) + "|" + cleaned.toLowerCase());
  }

  window.MisiofonVoiceKey = { md5, stripEmoji, cleanSpeechText, normVoiceLang, voiceClipKey };
})();
