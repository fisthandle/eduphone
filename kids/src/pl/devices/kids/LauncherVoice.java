package pl.devices.kids;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.SystemClock;

import org.json.JSONObject;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;

/**
 * Krótki, ciepły lektor dla ekranów launchera (HomeActivity / GameActivity ostrzeżenia czasu).
 * Korzysta dokładnie z tej samej paczki nagrań neuralnych (_shared/voice/manifest.json)
 * co gry HTML5, więc dziecko słyszy wszędzie ten sam głos i płynne wyciszenie AmbientMusic.
 */
final class LauncherVoice {
    static final String LINE_SLEEP_AUDIO =
        "Ekran już śpi! Ale możesz teraz posłuchać bajek i historii w niebieskim kafelku!";
    static final String LINE_SLEEP_NIGHT =
        "Telefon już śpi. Dobranoc! Wrócimy jutro rano.";
    static final String LINE_FIVE_MIN =
        "Zostało pięć minut ekranu. Spokojnie dokończ swój poziom!";

    private static final Object LOCK = new Object();
    private static MediaPlayer player = null;
    private static long lastSpokenMs = 0;
    private static String lastText = "";
    private static Map<String, String> manifest = new HashMap<>();
    private static File voiceRoot = null;
    private static long manifestMtime = -1;

    private LauncherVoice() {}

    static void speakThrottled(Context c, String text, long minGapMs) {
        if (c == null || text == null || text.isEmpty()) return;
        long now = SystemClock.elapsedRealtime();
        synchronized (LOCK) {
            if (text.equals(lastText) && now - lastSpokenMs < minGapMs) return;
            File clip = findClipLocked(c.getApplicationContext(), "pl-PL", text);
            if (clip == null) return;
            lastText = text;
            lastSpokenMs = now;
            playLocked(clip);
        }
    }

    static void stop() {
        synchronized (LOCK) {
            releaseLocked();
        }
        AmbientMusic.onSpeechEnd();
    }

    private static File findClipLocked(Context appCtx, String langTag, String text) {
        File dir = new File(Library.libraryDir(appCtx), "games/_shared/voice");
        File mf = new File(dir, "manifest.json");
        if (!mf.isFile()) return null;
        long mt = mf.lastModified();
        if (mt != manifestMtime || voiceRoot == null) {
            manifest.clear();
            voiceRoot = null;
            manifestMtime = mt;
            try {
                JSONObject obj = new JSONObject(Files.readString(mf.toPath(), StandardCharsets.UTF_8));
                Iterator<String> it = obj.keys();
                while (it.hasNext()) {
                    String k = it.next();
                    String v = obj.optString(k, "");
                    if (k != null && k.length() == 32 && SpeechText.isSafeClipFilename(v)) {
                        manifest.put(k.toLowerCase(Locale.ROOT), v);
                    }
                }
                if (!manifest.isEmpty()) voiceRoot = dir.getCanonicalFile();
            } catch (Exception ignored) {
                return null;
            }
        }
        if (voiceRoot == null) return null;
        String key = SpeechText.clipKey(langTag, text);
        String fname = manifest.get(key);
        if (fname == null) return null;
        File clip = new File(voiceRoot, fname);
        return clip.isFile() ? clip : null;
    }

    private static void playLocked(File clip) {
        releaseLocked();
        MediaPlayer mp = new MediaPlayer();
        try {
            mp.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA) // jeden suwak głośności z muzyką i syntezą
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build());
            mp.setDataSource(clip.getAbsolutePath());
            mp.setOnCompletionListener(p -> {
                synchronized (LOCK) {
                    if (player == p) releaseLocked();
                }
                AmbientMusic.onSpeechEnd();
            });
            mp.setOnErrorListener((p, what, extra) -> {
                synchronized (LOCK) {
                    if (player == p) releaseLocked();
                }
                AmbientMusic.onSpeechEnd();
                return true;
            });
            mp.prepare();
            player = mp;
            AmbientMusic.onSpeechStart();
            mp.start();
        } catch (Exception ignored) {
            try { mp.release(); } catch (Exception ignored2) {}
            player = null;
        }
    }

    private static void releaseLocked() {
        MediaPlayer mp = player;
        player = null;
        if (mp != null) {
            try { if (mp.isPlaying()) mp.stop(); } catch (Exception ignored) {}
            try { mp.release(); } catch (Exception ignored) {}
        }
    }
}
