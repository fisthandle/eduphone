package pl.devices.kids;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/** Czysta logika ustawień rodzica: limity, godziny i hash PIN-u (bez zależności od Androida). */
final class PolicyRules {
    private static final int DAY_MIN = 24 * 60;
    /** Najpóźniejszy koniec dnia, gdy rodzic przedłuży czas. */
    static final int EXTENDED_CLOSE_MIN = 20 * 60;
    private static final int PIN_ITERATIONS = 120_000;
    private static final int SALT_BYTES = 16;
    private static final int HASH_BITS = 256;
    private static final HexFormat HEX = HexFormat.of();
    private static final Pattern TIME = Pattern.compile("(?:[01][0-9]|2[0-3]):[0-5][0-9]");
    /** pbkdf2:v1:iteracje:sól:hash; najwyżej 7 cyfr iteracji, żeby uszkodzony zapis nie zawiesił ekranu PIN-u. */
    private static final Pattern PBKDF2 =
        Pattern.compile("pbkdf2:v1:([1-9][0-9]{0,6}):([0-9a-f]{32}):([0-9a-f]{64})");
    /** Historyczny, niesolony SHA-256("kids:" + PIN). */
    private static final Pattern LEGACY = Pattern.compile("[0-9a-f]{64}");

    private PolicyRules() {}

    /** Minuty od północy dla HH:MM (00:00–23:59). */
    static int parseMinutes(String hhmm) {
        if (hhmm == null || !TIME.matcher(hhmm).matches()) {
            throw new IllegalArgumentException("time must use HH:MM (00:00–23:59)");
        }
        return Integer.parseInt(hhmm.substring(0, 2)) * 60 + Integer.parseInt(hhmm.substring(3));
    }

    static String formatMinutes(int m) {
        return String.format("%02d:%02d", m / 60, m % 60);
    }

    /** Koniec okna godzin; przedłużenie nigdy nie skraca późniejszej godziny ustawionej przez rodzica. */
    static int closeMinutes(int toMin, boolean extended) {
        return extended ? Math.max(toMin, EXTENDED_CLOSE_MIN) : toMin;
    }

    /** Odrzuca limit spoza doby oraz puste lub odwrócone okno, które na stałe zablokowałoby ekran. */
    static void validateLimits(int limitMin, int fromMin, int toMin) {
        if (limitMin < 0 || limitMin > DAY_MIN) {
            throw new IllegalArgumentException("limit must be 0..1440 minutes");
        }
        if (fromMin < 0 || fromMin >= DAY_MIN || toMin < 0 || toMin >= DAY_MIN) {
            throw new IllegalArgumentException("hours must be within 00:00–23:59");
        }
        if (fromMin >= toMin) {
            throw new IllegalArgumentException("from must be earlier than to");
        }
    }

    static String hashPin(String pin) {
        byte[] salt = new byte[SALT_BYTES];
        new SecureRandom().nextBytes(salt);
        try {
            return "pbkdf2:v1:" + PIN_ITERATIONS + ":" + HEX.formatHex(salt) + ":"
                + HEX.formatHex(pbkdf2(pin, salt, PIN_ITERATIONS));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Nigdy nie rzuca: uszkodzony lub brakujący zapis to po prostu błędny PIN. */
    static boolean verifyPin(String pin, String stored) {
        if (pin == null || stored == null) return false;
        try {
            if (LEGACY.matcher(stored).matches()) {
                byte[] got = MessageDigest.getInstance("SHA-256")
                    .digest(("kids:" + pin).getBytes(StandardCharsets.UTF_8));
                return MessageDigest.isEqual(HEX.parseHex(stored), got);
            }
            Matcher m = PBKDF2.matcher(stored);
            if (!m.matches()) return false;
            byte[] got = pbkdf2(pin, HEX.parseHex(m.group(2)), Integer.parseInt(m.group(1)));
            return MessageDigest.isEqual(HEX.parseHex(m.group(3)), got);
        } catch (GeneralSecurityException | RuntimeException e) {
            return false;
        }
    }

    /** Czy poprawnie sprawdzony PIN trzeba zapisać ponownie aktualnym algorytmem. */
    static boolean needsPinRehash(String stored) {
        if (stored == null) return false;
        if (LEGACY.matcher(stored).matches()) return true;
        Matcher m = PBKDF2.matcher(stored);
        return m.matches() && Integer.parseInt(m.group(1)) < PIN_ITERATIONS;
    }

    private static byte[] pbkdf2(String pin, byte[] salt, int iterations) throws GeneralSecurityException {
        PBEKeySpec spec = new PBEKeySpec(pin.toCharArray(), salt, iterations, HASH_BITS);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } finally {
            spec.clearPassword();
        }
    }
}
