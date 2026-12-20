package pl.devices.kids;

import java.util.Locale;

/**
 * Czyste (bez zależności od Androida) reguły profili dzieci i izolacji trybu Gościa.
 * Testowane w tests/KidsLogicTest.java przy każdym buildzie i `make check`.
 */
final class ProfileRules {
    static final String DEFAULT_PROFILE = "main";
    static final String GUEST_PROFILE = "gosc";
    static final long MIN_MS = 60_000L;
    static final int MAX_REFUND_MIN = 60;

    private ProfileRules() {}

    static String normalizeSlug(String raw) {
        if (raw == null) return DEFAULT_PROFILE;
        String s = raw.trim().toLowerCase(Locale.ROOT)
            .replace('ą', 'a').replace('ć', 'c').replace('ę', 'e').replace('ł', 'l')
            .replace('ń', 'n').replace('ó', 'o').replace('ś', 's').replace('ź', 'z').replace('ż', 'z');
        s = s.replaceAll("[^a-z0-9_-]+", "-").replaceAll("^-+|-+$", "");
        if (s.length() > 20) s = s.substring(0, 20);
        if (s.isEmpty() || "default".equals(s) || "main".equals(s) || "glowny".equals(s)) {
            return DEFAULT_PROFILE;
        }
        if ("guest".equals(s) || "demo".equals(s) || "pokaz".equals(s) || "gosc".equals(s)) {
            return GUEST_PROFILE;
        }
        return s;
    }

    static boolean isSafeProfileId(String id) {
        return id != null && id.matches("[a-z0-9_-]{1,20}");
    }

    /** Nigdy nie wolno wyczyścić danych głównego profilu dziecka. */
    static boolean canResetProfile(String id) {
        return isSafeProfileId(id) && !DEFAULT_PROFILE.equals(id);
    }

    /**
     * Oblicza zwrot minut do puli dziecka po zakończeniu trybu Gościa.
     * Zaokrągla w górę do pełnych minut, żeby sesja gościa (np. 10m59s) nie zabrała dziecku ani sekundy.
     * Obsługuje także sesję przechodzącą przez północ (w nowym dniu `curUsedMs` liczy od 00:00).
     */
    static int computeGuestRefundMin(long startDayMs, long curDayMs, long startUsedMs, long curUsedMs) {
        if (startDayMs <= 0 || curUsedMs < 0) return 0;
        long deltaMs;
        if (startDayMs == curDayMs) {
            if (startUsedMs < 0) return 0;
            deltaMs = Math.max(0L, curUsedMs - startUsedMs);
        } else if (curDayMs > startDayMs) {
            // Sesja przekroczyła północ — dzisiejszy licznik pochodzi wyłącznie z czasu po 00:00.
            deltaMs = Math.max(0L, curUsedMs);
        } else {
            return 0;
        }
        if (deltaMs <= 0) return 0;
        long ceilMin = (deltaMs + MIN_MS - 1L) / MIN_MS;
        return (int) Math.min(MAX_REFUND_MIN, ceilMin);
    }

    /** Zwraca profil do przywrócenia po wygaśnięciu Gościa (nigdy samego Gościa). */
    static String restoreTargetAfterGuest(String prevProfile) {
        if (!isSafeProfileId(prevProfile) || GUEST_PROFILE.equals(prevProfile)) {
            return DEFAULT_PROFILE;
        }
        return prevProfile;
    }
}
