package pl.devices.kids;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import java.io.File;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Ciągłe, delikatne tło muzyki klasycznej działające płynnie między ekranami launchera i gier.
 * - Płynnie wycisza się (fade-out ~260 ms) i pauzuje, gdy lektor TTS zaczyna mówić.
 * - Po zakończeniu mowy czeka chwilę (650 ms), po czym łagodnie wraca (fade-in ~950 ms).
 * - Automatycznie pauzuje się w Filmach, Słuchaniu, przy zgaszonym ekranie oraz gdy limit ekranu śpi.
 */
final class AmbientMusic {
    private static final float BASE_VOLUME = 0.55f;
    private static final long FADE_OUT_MS = 260L;
    private static final long FADE_IN_MS = 950L;
    private static final long LEAVE_GRACE_MS = 450L;
    private static final long SPEECH_TAIL_MS = 650L;
    private static final long BETWEEN_TRACKS_MS = 1600L;
    private static final long FADE_TICK_MS = 25L;

    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private static Context appCtx;
    private static MediaPlayer player;
    private static boolean prepared = false;
    private static float currentVol = 0f;

    private static int activeClients = 0;
    private static boolean speechActive = false;
    private static boolean mediaSuppressed = false;
    private static boolean enabled = true;
    private static boolean prefsLoaded = false;

    private static List<String> catalogFiles = new ArrayList<>();
    private static Map<String, String> trackTitles = new HashMap<>();
    private static final List<String> bag = new ArrayList<>();
    private static String lastTrackRel = null;
    private static volatile String currentTitle = null;
    private static volatile Runnable trackListener = null;
    private static int consecutiveErrors = 0;

    private static Runnable pendingFadeTick;
    private static Runnable pendingLeaveCheck;
    private static Runnable pendingSpeechResume;
    private static Runnable pendingNextTrack;

    private AmbientMusic() {
    }

    static boolean isEnabled(Context c) {
        if (!prefsLoaded && c != null) {
            enabled = Policy.prefs(c.getApplicationContext()).getBoolean("musicEnabled", true);
            prefsLoaded = true;
        }
        return enabled;
    }

    static String currentTrackTitle() {
        if (!enabled || mediaSuppressed || AudioService.isRunning()) return null;
        return currentTitle;
    }

    static void setTrackListener(Runnable listener) {
        trackListener = listener;
    }

    private static void notifyTrackChanged() {
        Runnable l = trackListener;
        if (l != null) MAIN.post(l);
    }

    static void setEnabled(Context c, boolean on) {
        if (c == null) return;
        final Context ctx = c.getApplicationContext();
        Policy.prefs(ctx).edit().putBoolean("musicEnabled", on).apply();
        MAIN.post(() -> {
            appCtx = ctx;
            prefsLoaded = true;
            enabled = on;
            if (!on) {
                cancelPendingResume();
                fadeOutAndPause(FADE_OUT_MS);
            } else {
                refreshCatalogIfNeeded();
                maybeResume(FADE_IN_MS);
            }
            notifyTrackChanged();
        });
    }

    /** Wywoływane w onResume ekranów, na których muzyka w tle ma grać (Home aktywny, Gry, GameActivity). */
    static void onClientVisible(Context c) {
        if (c == null) return;
        final Context ctx = c.getApplicationContext();
        MAIN.post(() -> {
            appCtx = ctx;
            isEnabled(ctx);
            cancelLeaveCheck();
            activeClients++;
            refreshCatalogIfNeeded();
            if (shouldPlay()) {
                maybeResume(FADE_IN_MS);
            }
        });
    }

    /** Wywoływane w onPause ekranu — krótka zwłoka pozwala przejść między ekranami bez przerwy w muzyce. */
    static void onClientHidden() {
        MAIN.post(() -> {
            if (activeClients > 0) activeClients--;
            if (activeClients == 0) {
                cancelLeaveCheck();
                pendingLeaveCheck = () -> {
                    pendingLeaveCheck = null;
                    if (activeClients <= 0) {
                        cancelPendingResume();
                        fadeOutAndPause(420L);
                    }
                };
                MAIN.postDelayed(pendingLeaveCheck, LEAVE_GRACE_MS);
            }
        });
    }

    /** Wywoływane przy starcie wypowiedzi lektora TTS — płynny fade-out i pauza. */
    static void onSpeechStart() {
        MAIN.post(() -> {
            speechActive = true;
            cancelPendingResume();
            fadeOutAndPause(FADE_OUT_MS);
        });
    }

    /** Wywoływane po zakończeniu kolejki mowy TTS — po krótkiej ciszy muzyka łagodnie wraca. */
    static void onSpeechEnd() {
        MAIN.post(() -> {
            speechActive = false;
            cancelPendingResume();
            if (!shouldPlay()) return;
            pendingSpeechResume = () -> {
                pendingSpeechResume = null;
                if (shouldPlay()) {
                    maybeResume(FADE_IN_MS);
                }
            };
            MAIN.postDelayed(pendingSpeechResume, SPEECH_TAIL_MS);
        });
    }

    /** Wywoływane w odtwarzaczu filmów i audiobooków — natychmiastowy, łagodny stop tła. */
    static void pauseForMedia() {
        MAIN.post(() -> {
            mediaSuppressed = true;
            cancelPendingResume();
            fadeOutAndPause(220L);
        });
    }

    static void releaseMedia() {
        MAIN.post(() -> {
            mediaSuppressed = false;
            if (shouldPlay()) {
                maybeResume(FADE_IN_MS);
            }
        });
    }

    /** Wycisza tło np. gdy ekran przechodzi w stan „Ekran śpi”. */
    static void pauseForSleep() {
        MAIN.post(() -> {
            cancelPendingResume();
            fadeOutAndPause(500L);
            currentTitle = null;
            notifyTrackChanged();
        });
    }

    static void reloadCatalog(Context c) {
        if (c == null) return;
        final Context ctx = c.getApplicationContext();
        MAIN.post(() -> {
            appCtx = ctx;
            refreshCatalogIfNeeded();
        });
    }

    private static boolean shouldPlay() {
        return appCtx != null
            && enabled
            && activeClients > 0
            && !speechActive
            && !mediaSuppressed
            && !AudioService.isRunning();
    }

    private static void refreshCatalogIfNeeded() {
        if (appCtx == null) return;
        Library.Catalog cat = Library.load(appCtx);
        trackTitles = new HashMap<>(cat.musicTitles);
        List<String> incoming = cat.music;
        if (incoming.equals(catalogFiles)) return;
        catalogFiles = new ArrayList<>(incoming);
        bag.clear();
        consecutiveErrors = 0;
        if (catalogFiles.isEmpty()) {
            releasePlayer();
        }
    }

    private static String titleForRel(String rel) {
        if (rel == null) return null;
        String t = trackTitles.get(rel);
        if (t != null && !t.isEmpty()) return t;
        int slash = rel.lastIndexOf('/');
        String base = slash >= 0 ? rel.substring(slash + 1) : rel;
        int dot = base.lastIndexOf('.');
        if (dot > 0) base = base.substring(0, dot);
        return base.replaceFirst("^[0-9]+-", "").replace('-', ' ').trim();
    }

    private static void maybeResume(long fadeMs) {
        if (!shouldPlay() || catalogFiles.isEmpty()) return;
        cancelNextTrack();
        if (player != null && prepared) {
            try {
                if (!player.isPlaying()) {
                    currentVol = 0f;
                    player.setVolume(0f, 0f);
                    player.start();
                }
                if (currentTitle == null && lastTrackRel != null) {
                    currentTitle = titleForRel(lastTrackRel);
                }
                notifyTrackChanged();
                fadeTo(BASE_VOLUME, fadeMs, false);
                return;
            } catch (Exception ignored) {
                releasePlayer();
            }
        }
        startNextTrack(fadeMs);
    }

    private static void startNextTrack(long fadeMs) {
        if (!shouldPlay() || catalogFiles.isEmpty()) return;
        if (consecutiveErrors >= Math.min(5, catalogFiles.size())) return;

        String rel = pickNextTrack();
        if (rel == null) return;
        File file = Library.safeFile(appCtx, rel);
        if (file == null || !file.isFile()) {
            consecutiveErrors++;
            scheduleNextTrack(200L);
            return;
        }

        releasePlayer();
        try {
            MediaPlayer mp = new MediaPlayer();
            mp.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build());
            mp.setDataSource(file.getAbsolutePath());
            mp.setVolume(0f, 0f);
            mp.setOnPreparedListener(p -> {
                if (p != player) return;
                prepared = true;
                consecutiveErrors = 0;
                currentVol = 0f;
                if (shouldPlay()) {
                    try {
                        p.start();
                        currentTitle = titleForRel(rel);
                        notifyTrackChanged();
                        fadeTo(BASE_VOLUME, fadeMs, false);
                    } catch (Exception ignored) {
                        releasePlayer();
                    }
                }
            });
            mp.setOnCompletionListener(p -> {
                if (p != player) return;
                releasePlayer();
                if (shouldPlay()) {
                    scheduleNextTrack(BETWEEN_TRACKS_MS);
                }
            });
            mp.setOnErrorListener((p, what, extra) -> {
                if (p == player) {
                    consecutiveErrors++;
                    releasePlayer();
                    if (shouldPlay()) scheduleNextTrack(500L);
                }
                return true;
            });
            player = mp;
            prepared = false;
            mp.prepareAsync();
        } catch (Exception e) {
            consecutiveErrors++;
            releasePlayer();
            if (shouldPlay()) scheduleNextTrack(500L);
        }
    }

    private static String pickNextTrack() {
        if (catalogFiles.isEmpty()) return null;
        if (bag.isEmpty()) {
            bag.addAll(catalogFiles);
            Collections.shuffle(bag);
            if (bag.size() > 1 && bag.get(0).equals(lastTrackRel)) {
                Collections.swap(bag, 0, bag.size() - 1);
            }
        }
        String next = bag.remove(0);
        lastTrackRel = next;
        return next;
    }

    private static void fadeOutAndPause(long durationMs) {
        cancelNextTrack();
        if (player == null || !prepared) return;
        try {
            if (!player.isPlaying()) return;
        } catch (Exception e) {
            releasePlayer();
            return;
        }
        fadeTo(0f, durationMs, true);
    }

    private static void fadeTo(float targetVol, long durationMs, boolean pauseAtEnd) {
        cancelFade();
        if (player == null || !prepared) return;
        final float startVol = currentVol;
        final long startMs = SystemClock.uptimeMillis();
        final long dur = Math.max(1L, durationMs);

        pendingFadeTick = new Runnable() {
            @Override
            public void run() {
                if (player == null || !prepared) {
                    pendingFadeTick = null;
                    return;
                }
                float t = Math.min(1f, (SystemClock.uptimeMillis() - startMs) / (float) dur);
                // Łagodna krzywa (smoothstep), bez słyszalnego przeskoku głośności.
                float smooth = t * t * (3f - 2f * t);
                float v = startVol + (targetVol - startVol) * smooth;
                currentVol = Math.max(0f, Math.min(1f, v));
                try {
                    player.setVolume(currentVol, currentVol);
                } catch (Exception e) {
                    pendingFadeTick = null;
                    releasePlayer();
                    return;
                }
                if (t < 1f) {
                    MAIN.postDelayed(this, FADE_TICK_MS);
                } else {
                    pendingFadeTick = null;
                    if (pauseAtEnd) {
                        try {
                            if (player != null && player.isPlaying()) player.pause();
                        } catch (Exception ignored) {
                            releasePlayer();
                        }
                    }
                }
            }
        };
        MAIN.post(pendingFadeTick);
    }

    private static void releasePlayer() {
        cancelFade();
        prepared = false;
        currentVol = 0f;
        currentTitle = null;
        if (player != null) {
            try {
                player.reset();
                player.release();
            } catch (Exception ignored) {
            }
            player = null;
        }
        notifyTrackChanged();
    }

    private static void scheduleNextTrack(long delayMs) {
        cancelNextTrack();
        pendingNextTrack = () -> {
            pendingNextTrack = null;
            if (shouldPlay()) startNextTrack(FADE_IN_MS);
        };
        MAIN.postDelayed(pendingNextTrack, delayMs);
    }

    private static void cancelFade() {
        if (pendingFadeTick != null) {
            MAIN.removeCallbacks(pendingFadeTick);
            pendingFadeTick = null;
        }
    }

    private static void cancelLeaveCheck() {
        if (pendingLeaveCheck != null) {
            MAIN.removeCallbacks(pendingLeaveCheck);
            pendingLeaveCheck = null;
        }
    }

    private static void cancelPendingResume() {
        if (pendingSpeechResume != null) {
            MAIN.removeCallbacks(pendingSpeechResume);
            pendingSpeechResume = null;
        }
    }

    private static void cancelNextTrack() {
        if (pendingNextTrack != null) {
            MAIN.removeCallbacks(pendingNextTrack);
            pendingNextTrack = null;
        }
    }
}
