package pl.devices.kids;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import org.json.JSONObject;

import java.io.File;

/**
 * Usługa pierwszego planu (mediaPlayback) odtwarzająca audiobooki przy wygaszonym ekranie
 * i w głębokim Doze na Androidzie 17.
 */
public class AudioService extends Service {
    static final String ACTION_PLAY = "pl.devices.kids.AUDIO_PLAY";
    static final String ACTION_TOGGLE = "pl.devices.kids.AUDIO_TOGGLE";
    static final String ACTION_SEEK_BY = "pl.devices.kids.AUDIO_SEEK_BY";
    static final String ACTION_SEEK_TO = "pl.devices.kids.AUDIO_SEEK_TO";
    static final String ACTION_STOP = "pl.devices.kids.AUDIO_STOP";

    private static final String CHANNEL_ID = "kids_audio";
    private static final int NOTIF_ID = 42;

    static final class Snapshot {
        final String storyId;
        final String trackId;
        final String storyTitle;
        final String trackTitle;
        final boolean playing;
        final boolean completed;
        final boolean error;
        final int posMs;
        final int durMs;

        Snapshot(String storyId, String trackId, String storyTitle, String trackTitle,
                 boolean playing, boolean completed, boolean error, int posMs, int durMs) {
            this.storyId = storyId;
            this.trackId = trackId;
            this.storyTitle = storyTitle;
            this.trackTitle = trackTitle;
            this.playing = playing;
            this.completed = completed;
            this.error = error;
            this.posMs = posMs;
            this.durMs = durMs;
        }
    }

    private static volatile AudioService instance;
    private static volatile Runnable uiListener;

    private MediaPlayer player;
    private Library.AudioStory story;
    private Library.AudioTrack track;
    private String trackProfileId = Policy.DEFAULT_PROFILE;
    private boolean trackParentMode = false;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private long listenedMs = 0;
    private long lastTickMs = 0;
    private long lastSaveMs = 0;
    private boolean prepared = false;
    private boolean completed = false;
    private boolean playbackError = false;
    private boolean eventLogged = false;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            long now = System.currentTimeMillis();
            if (!Policy.canPlayAudio(AudioService.this, now)) {
                stopSelfCleanly();
                return;
            }
            if (player != null && prepared && player.isPlaying()) {
                if (lastTickMs > 0) listenedMs += Math.min(2000, now - lastTickMs);
                if (now - lastSaveMs >= 10_000 && track != null) {
                    lastSaveMs = now;
                    Library.saveAudioPos(AudioService.this, trackProfileId, track.id, player.getCurrentPosition());
                }
            }
            lastTickMs = now;
            notifyUi();
            if (instance == AudioService.this) handler.postDelayed(this, 500);
        }
    };

    static boolean isRunning() {
        return instance != null;
    }

    static Snapshot currentSnapshot() {
        AudioService s = instance;
        if (s == null || s.story == null || s.track == null) return null;
        int pos = 0;
        int dur = s.track.durationSec * 1000;
        boolean playing = false;
        if (s.player != null && s.prepared) {
            try {
                pos = s.player.getCurrentPosition();
                int d = s.player.getDuration();
                if (d > 0) dur = d;
                playing = s.player.isPlaying();
            } catch (Exception ignored) {
            }
        }
        return new Snapshot(
            s.story.id, s.track.id, s.story.title, s.track.title,
            playing, s.completed, s.playbackError, pos, dur
        );
    }

    static void setListener(Runnable listener) {
        uiListener = listener;
    }

    static void play(Context c, String storyId, String trackId) {
        Intent i = new Intent(c, AudioService.class)
            .setAction(ACTION_PLAY)
            .putExtra("storyId", storyId)
            .putExtra("trackId", trackId);
        c.startForegroundService(i);
    }

    static void sendAction(Context c, String action) {
        if (instance == null) return;
        c.startService(new Intent(c, AudioService.class).setAction(action));
    }

    static void seekBy(Context c, int deltaMs) {
        if (instance == null) return;
        c.startService(new Intent(c, AudioService.class).setAction(ACTION_SEEK_BY).putExtra("deltaMs", deltaMs));
    }

    static void seekTo(Context c, int posMs) {
        if (instance == null) return;
        c.startService(new Intent(c, AudioService.class).setAction(ACTION_SEEK_TO).putExtra("posMs", posMs));
    }

    static void stop(Context c) {
        AudioService s = instance;
        if (s != null) {
            s.handler.post(s::stopSelfCleanly);
        } else {
            c.stopService(new Intent(c, AudioService.class));
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        ensureChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_PLAY.equals(action)) {
            // Android wymaga startForeground() niezwłocznie po startForegroundService().
            startForegroundNow(intent.getStringExtra("trackId"));
            if (!Policy.canPlayAudio(this, System.currentTimeMillis())) {
                stopSelfCleanly();
                return START_NOT_STICKY;
            }
            startTrack(intent.getStringExtra("storyId"), intent.getStringExtra("trackId"));
        } else if (ACTION_TOGGLE.equals(action)) {
            togglePlay();
        } else if (ACTION_SEEK_BY.equals(action)) {
            seekByInternal(intent.getIntExtra("deltaMs", 0));
        } else if (ACTION_SEEK_TO.equals(action)) {
            seekToInternal(intent.getIntExtra("posMs", 0));
        } else if (ACTION_STOP.equals(action)) {
            stopSelfCleanly();
        }
        return START_NOT_STICKY;
    }

    private void ensureChannel() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "Słuchanie", NotificationManager.IMPORTANCE_LOW);
        ch.setSound(null, null);
        ch.setShowBadge(false);
        nm.createNotificationChannel(ch);
    }

    private void startForegroundNow(String subtitle) {
        Intent open = new Intent(this, AudioPlayerActivity.class);
        if (story != null && track != null) {
            open.putExtra("storyId", story.id).putExtra("trackId", track.id);
        }
        PendingIntent pi = PendingIntent.getActivity(this, 1, open,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        String text = track != null ? track.title : (subtitle != null ? subtitle : "Audiobook");
        Notification notif = new Notification.Builder(this, CHANNEL_ID)
            .setContentTitle(story != null ? story.title : "Słuchanie")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setOngoing(true)
            .setContentIntent(pi)
            .build();
        startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
    }

    private void startTrack(String storyId, String trackId) {
        // Jeśli gra już dokładnie to samo nagranie (np. ponowne otwarcie Activity), nie restartuj go.
        if (player != null && prepared && story != null && track != null
                && story.id.equals(storyId) && track.id.equals(trackId) && !completed && !playbackError) {
            notifyUi();
            return;
        }
        releaseCurrent(true);

        Library.AudioStory s = Library.load(this).findStory(storyId);
        int idx = s != null ? s.indexOfTrack(trackId) : -1;
        if (s == null || idx < 0) {
            playbackError = true;
            notifyUi();
            stopSelfCleanly();
            return;
        }
        Library.AudioTrack tr = s.tracks.get(idx);
        File file = Library.safeFile(this, tr.file);
        if (file == null || !file.isFile()) {
            playbackError = true;
            notifyUi();
            stopSelfCleanly();
            return;
        }

        story = s;
        track = tr;
        trackProfileId = Policy.activeProfileId(this);
        // Rodzic sprawdzający nagranie nie zmienia półki ani postępów dziecka (jak w grach).
        trackParentMode = Policy.parentMode(this);
        listenedMs = 0;
        prepared = false;
        completed = false;
        playbackError = false;
        eventLogged = false;
        startForegroundNow(tr.title);

        try {
            player = new MediaPlayer();
            player.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
            player.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build());
            player.setDataSource(file.getAbsolutePath());
            player.setOnErrorListener((mp, what, extra) -> {
                // Zwracaj true, żeby Android nie wywołał OnCompletionListener i nie skasował pozycji.
                playbackError = true;
                prepared = false;
                notifyUi();
                stopSelfCleanly();
                return true;
            });
            player.setOnPreparedListener(mp -> {
                prepared = true;
                Integer saved = Library.loadProgress(this, trackProfileId).audioPositions.get(tr.id);
                if (saved != null && saved > 2000 && saved < mp.getDuration() - 3000) {
                    mp.seekTo(saved);
                }
                mp.start();
                if (!trackParentMode) Library.recordAudioListened(this, trackProfileId, s.id);
                lastTickMs = System.currentTimeMillis();
                lastSaveMs = lastTickMs;
                logAudioAction("start", mp.getCurrentPosition() / 1000, mp.getDuration() / 1000);
                handler.removeCallbacks(tick);
                handler.post(tick);
                notifyUi();
            });
            player.setOnCompletionListener(mp -> {
                if (playbackError) return;
                completed = true;
                if (trackParentMode) Library.saveAudioPos(this, trackProfileId, tr.id, 0);
                else Library.markAudioCompleted(this, trackProfileId, tr.id);
                logSession();
                handler.removeCallbacks(tick);
                notifyUi();
                stopForeground(STOP_FOREGROUND_REMOVE);
            });
            player.prepareAsync();
        } catch (Exception e) {
            playbackError = true;
            notifyUi();
            stopSelfCleanly();
        }
    }

    private void togglePlay() {
        if (player == null || !prepared) return;
        if (player.isPlaying()) {
            player.pause();
            if (track != null) Library.saveAudioPos(this, trackProfileId, track.id, player.getCurrentPosition());
            logAudioAction("pause", player.getCurrentPosition() / 1000, player.getDuration() / 1000);
        } else {
            if (!Policy.canPlayAudio(this, System.currentTimeMillis())) {
                stopSelfCleanly();
                return;
            }
            if (completed) {
                completed = false;
                listenedMs = 0;
                eventLogged = false;
            }
            startForegroundNow(track != null ? track.title : null);
            player.start();
            logAudioAction("resume", player.getCurrentPosition() / 1000, player.getDuration() / 1000);
            lastTickMs = System.currentTimeMillis();
            handler.removeCallbacks(tick);
            handler.post(tick);
        }
        notifyUi();
    }

    private void seekByInternal(int deltaMs) {
        if (player == null || !prepared) return;
        int dur = Math.max(0, player.getDuration());
        int target = Math.max(0, Math.min(dur, player.getCurrentPosition() + deltaMs));
        player.seekTo(target);
        logAudioAction(deltaMs < 0 ? "seek_back" : "seek_fwd", target / 1000, dur / 1000);
        notifyUi();
    }

    private void seekToInternal(int posMs) {
        if (player == null || !prepared) return;
        int dur = Math.max(0, player.getDuration());
        int target = Math.max(0, Math.min(dur, posMs));
        player.seekTo(target);
        logAudioAction("seek", target / 1000, dur / 1000);
        notifyUi();
    }

    private void releaseCurrent(boolean log) {
        handler.removeCallbacks(tick);
        int snapPosSec = 0;
        int snapDurSec = track != null ? track.durationSec : 0;
        if (player != null) {
            try {
                if (prepared) {
                    int posMs = Math.max(0, player.getCurrentPosition());
                    snapPosSec = posMs / 1000;
                    if (player.getDuration() > 0) snapDurSec = player.getDuration() / 1000;
                    if (!completed && !playbackError && track != null) {
                        Library.saveAudioPos(this, trackProfileId, track.id, posMs);
                    }
                }
                if (player.isPlaying()) player.stop();
            } catch (Exception ignored) {
            }
            player.release();
            player = null;
        }
        prepared = false;
        if (log) logSession(snapPosSec, snapDurSec);
    }

    private void stopSelfCleanly() {
        releaseCurrent(true);
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
        notifyUi();
    }

    @Override
    public void onDestroy() {
        releaseCurrent(true);
        if (instance == this) instance = null;
        notifyUi();
        super.onDestroy();
    }

    private void logAudioAction(String action, int posSec, int durSec) {
        if (track == null || story == null) return;
        try {
            JSONObject ev = new JSONObject();
            ev.put("type", "audio_action");
            ev.put("story", story.id);
            ev.put("id", track.id);
            ev.put("title", track.title);
            ev.put("action", action);
            ev.put("positionSec", Math.max(0, posSec));
            if (durSec > 0) ev.put("durationSec", durSec);
            Library.logEventForProfile(this, trackProfileId, ev, false);
        } catch (Exception ignored) {
        }
    }

    private void logSession() {
        int posSec = 0;
        int durSec = track != null ? track.durationSec : 0;
        try {
            if (player != null && prepared) {
                posSec = Math.max(0, player.getCurrentPosition() / 1000);
                if (player.getDuration() > 0) durSec = player.getDuration() / 1000;
            }
        } catch (Exception ignored) {
        }
        logSession(posSec, durSec);
    }

    private void logSession(int posSec, int durSec) {
        if (eventLogged || track == null || story == null) return;
        eventLogged = true;
        int sec = (int) (listenedMs / 1000L);
        try {
            JSONObject ev = new JSONObject();
            ev.put("type", "audio");
            ev.put("story", story.id);
            ev.put("id", track.id);
            ev.put("title", track.title);
            ev.put("listenedSec", sec);
            ev.put("positionSec", Math.max(0, posSec));
            if (durSec > 0) ev.put("durationSec", durSec);
            ev.put("completed", completed);
            Library.logEventForProfile(this, trackProfileId, ev, true);
        } catch (Exception ignored) {
        }
    }

    private void notifyUi() {
        Runnable l = uiListener;
        if (l != null) handler.post(l);
    }
}
