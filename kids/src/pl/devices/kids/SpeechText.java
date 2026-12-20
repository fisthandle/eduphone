package pl.devices.kids;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * Czyste (bez zależności od Androida) narzędzia normalizacji tekstu lektora i kluczy klipów głosowych.
 * Wspólny kontrakt z kids/voice_pack.py:
 *   clipKey(lang, text) = md5(normLang(lang) + "|" + clean(text).toLowerCase(Locale.ROOT))
 */
final class SpeechText {
    private SpeechText() {}

    static String normLang(String langTag) {
        return (langTag != null && langTag.toLowerCase(Locale.US).startsWith("en")) ? "en-US" : "pl-PL";
    }

    /** Usuwa emoji i symbole dekoracyjne, żeby syntezator Androida nigdy nie czytał „żarówka” / „gwiazdka”. */
    static String stripEmoji(String text) {
        if (text == null || text.isEmpty()) return "";
        StringBuilder sb = new StringBuilder(text.length());
        int i = 0;
        int len = text.length();
        while (i < len) {
            int cp = text.codePointAt(i);
            int n = Character.charCount(cp);
            boolean drop = cp == 0xFE0F || cp == 0xFE0E || cp == 0x200D || cp == 0x20E3
                || (cp >= 0x1F000 && cp <= 0x1FAFF)
                || (cp >= 0x2600 && cp <= 0x27BF)
                || (cp >= 0x2B00 && cp <= 0x2BFF)
                || (cp >= 0x2300 && cp <= 0x23FF)
                || (cp >= 0x2190 && cp <= 0x21FF);
            if (!drop) {
                sb.appendCodePoint(cp);
            } else {
                sb.append(' ');
            }
            i += n;
        }
        return sb.toString();
    }

    static String clean(String text) {
        if (text == null) return "";
        String clean = stripEmoji(text).replaceAll("\\s+", " ").trim();
        if (clean.length() > 600) clean = clean.substring(0, 600).trim();
        return clean;
    }

    static String clipKey(String langTag, String text) {
        String cleaned = clean(text);
        if (cleaned.isEmpty()) return "";
        String payload = normLang(langTag) + "|" + cleaned.toLowerCase(Locale.ROOT);
        try {
            byte[] digest = MessageDigest.getInstance("MD5")
                .digest(payload.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                int v = b & 0xFF;
                if (v < 16) hex.append('0');
                hex.append(Integer.toHexString(v));
            }
            return hex.toString();
        } catch (Exception e) {
            return "";
        }
    }

    static boolean isSafeClipFilename(String name) {
        if (name == null || name.isEmpty() || name.length() > 96) return false;
        if (name.contains("/") || name.contains("\\") || name.contains("..")) return false;
        return name.matches("[a-z0-9][a-z0-9._-]*\\.(m4a|mp3|ogg|wav)");
    }
}
