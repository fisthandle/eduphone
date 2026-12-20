package pl.devices.kids;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.Toast;
import android.widget.VideoView;

import org.json.JSONObject;

import java.io.File;

/** Pełnoekranowy odtwarzacz filmów offline z dużymi przyciskami i odblokowywaniem kolejnych odcinków. */
public class VideoPlayerActivity extends Activity {
    private VideoView videoView;
    private View controlsOverlay;
    private View doneOverlay;
    private TextView playPauseBtn;
    private TextView timeLabel;
    private SeekBar seekBar;
    private TextView nextBtn;

    private Library.VideoSeries series;
    private Library.VideoEpisode episode;
    private int episodeIndex;
    private String sessionProfileId = Policy.DEFAULT_PROFILE;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private long watchedMs = 0;
    private long lastTickMs = 0;
    private long lastPolicyCheckMs = 0;
    private int savedPosMs = 0;
    private boolean completed = false;
    private boolean eventLogged = false;
    private boolean userSeeking = false;
    private boolean userPaused = false;

    private final BroadcastReceiver reloadReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (Policy.enforce(VideoPlayerActivity.this)
                    || !sessionProfileId.equals(Policy.activeProfileId(VideoPlayerActivity.this))) {
                finish();
            }
        }
    };

    private final Runnable hideControls = () -> {
        if (videoView != null && videoView.isPlaying() && doneOverlay.getVisibility() != View.VISIBLE) {
            controlsOverlay.setVisibility(View.GONE);
        }
    };

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            long now = System.currentTimeMillis();
            // Pełne Policy.enforce co 15 s (AlarmReceiver i ACTION_RELOAD pilnują końca limitu natychmiast).
            if (now - lastPolicyCheckMs >= 15_000L) {
                lastPolicyCheckMs = now;
                if (Policy.enforce(VideoPlayerActivity.this)) {
                    finish();
                    return;
                }
            }
            if (videoView != null && videoView.isPlaying()) {
                if (lastTickMs > 0) watchedMs += Math.min(2000, now - lastTickMs);
                int pos = videoView.getCurrentPosition();
                int dur = videoView.getDuration();
                savedPosMs = pos;
                if (dur > 0) {
                    if (!userSeeking) {
                        seekBar.setMax(dur);
                        seekBar.setProgress(pos);
                    }
                    timeLabel.setText(Ui.formatDuration(pos / 1000) + " / " + Ui.formatDuration(dur / 1000));
                    if (!completed && pos >= dur * 0.85 && hasWatchedEnough(dur)) {
                        completed = true;
                        Library.markVideoCompleted(VideoPlayerActivity.this, sessionProfileId, episode.id);
                    }
                }
            }
            lastTickMs = now;
            if (!isFinishing()) handler.postDelayed(this, 500);
        }
    };

    private boolean hasWatchedEnough(int durMs) {
        if (durMs <= 0) return false;
        long required = Math.min((long) (durMs * 0.65), Math.max(0L, durMs - 15_000L));
        return watchedMs >= Math.max(2000L, required);
    }

    private void setKeepScreenOn(boolean on) {
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Policy.enforce(this)) {
            finish();
            return;
        }
        sessionProfileId = Policy.activeProfileId(this);

        String seriesId = getIntent().getStringExtra("seriesId");
        String episodeId = getIntent().getStringExtra("episodeId");
        Library.Catalog cat = Library.load(this);
        series = cat.findSeries(seriesId);
        if (series == null) {
            finish();
            return;
        }
        episodeIndex = episodeId != null
            ? series.indexOfEpisode(episodeId)
            : getIntent().getIntExtra("episodeIndex", -1);
        if (episodeIndex < 0 || episodeIndex >= series.episodes.size()) {
            finish();
            return;
        }
        if (!Library.isEpisodeUnlocked(series, episodeIndex, Library.loadProgress(this, sessionProfileId), Library.todayKey())) {
            Toast.makeText(this, "Odcinek jeszcze zablokowany", Toast.LENGTH_SHORT).show();
            finish();
            return;
        }
        episode = series.episodes.get(episodeIndex);
        File file = Library.safeFile(this, episode.file);
        if (file == null || !file.isFile()) {
            Toast.makeText(this, "Brak pliku wideo", Toast.LENGTH_SHORT).show();
            finish();
            return;
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        videoView = new VideoView(this);
        FrameLayout.LayoutParams vlp = new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT, Gravity.CENTER);
        root.addView(videoView, vlp);

        View tapLayer = new View(this);
        tapLayer.setOnClickListener(v -> toggleControls());
        root.addView(tapLayer, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        controlsOverlay = buildControlsOverlay();
        root.addView(controlsOverlay, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        doneOverlay = buildDoneOverlay();
        doneOverlay.setVisibility(View.GONE);
        root.addView(doneOverlay, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        setContentView(root);
        Ui.enableImmersive(this);

        videoView.setVideoPath(file.getAbsolutePath());
        videoView.setOnPreparedListener(mp -> {
            if (savedPosMs > 0) videoView.seekTo(savedPosMs);
            if (!userPaused) {
                videoView.start();
                setKeepScreenOn(true);
                scheduleHide();
            }
            updatePlayIcon();
            logVideoAction("start", savedPosMs / 1000, mp.getDuration() / 1000);
        });
        videoView.setOnCompletionListener(mp -> onVideoCompleted());
        videoView.setOnErrorListener((mp, what, extra) -> {
            setKeepScreenOn(false);
            Toast.makeText(this, "Nie można odtworzyć filmu", Toast.LENGTH_SHORT).show();
            finish();
            return true;
        });
    }

    private View buildControlsOverlay() {
        LinearLayout overlay = new LinearLayout(this);
        overlay.setOrientation(LinearLayout.VERTICAL);
        overlay.setBackgroundColor(0x77000000);
        Ui.applySystemBarPadding(overlay, 18);

        overlay.addView(Ui.headerBar(this, episode.title, Color.WHITE, 0xAA222222, Color.WHITE, this::finish));

        LinearLayout center = new LinearLayout(this);
        center.setOrientation(LinearLayout.HORIZONTAL);
        center.setGravity(Gravity.CENTER);
        center.addView(Ui.pillButton(this, "⏪ 10s", 0xBB222222, Color.WHITE, v -> {
            int target = Math.max(0, videoView.getCurrentPosition() - 10_000);
            videoView.seekTo(target);
            logVideoAction("rewind_10s", target / 1000, videoView.getDuration() / 1000);
            scheduleHide();
        }));

        playPauseBtn = Ui.pillButton(this, "⏸", Ui.ACCENT_VIDEO, Color.WHITE, v -> {
            if (videoView.isPlaying()) {
                userPaused = true;
                videoView.pause();
                setKeepScreenOn(false);
                logVideoAction("pause", videoView.getCurrentPosition() / 1000, videoView.getDuration() / 1000);
            } else {
                userPaused = false;
                videoView.start();
                setKeepScreenOn(true);
                logVideoAction("resume", videoView.getCurrentPosition() / 1000, videoView.getDuration() / 1000);
            }
            updatePlayIcon();
            scheduleHide();
        });
        playPauseBtn.setTextSize(30);
        LinearLayout.LayoutParams ppLp = new LinearLayout.LayoutParams(Ui.dp(this, 104), Ui.dp(this, 76));
        ppLp.leftMargin = Ui.dp(this, 24);
        center.addView(playPauseBtn, ppLp);

        overlay.addView(center, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        LinearLayout bottom = new LinearLayout(this);
        bottom.setOrientation(LinearLayout.VERTICAL);
        seekBar = new SeekBar(this);
        seekBar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar sb, int progress, boolean fromUser) {
                if (fromUser) {
                    videoView.seekTo(progress);
                    timeLabel.setText(Ui.formatDuration(progress / 1000) + " / " + Ui.formatDuration(sb.getMax() / 1000));
                }
            }

            @Override
            public void onStartTrackingTouch(SeekBar sb) {
                userSeeking = true;
                handler.removeCallbacks(hideControls);
            }

            @Override
            public void onStopTrackingTouch(SeekBar sb) {
                userSeeking = false;
                logVideoAction("seek", sb.getProgress() / 1000, sb.getMax() / 1000);
                scheduleHide();
            }
        });
        bottom.addView(seekBar);

        timeLabel = new TextView(this);
        timeLabel.setTextColor(Color.WHITE);
        timeLabel.setTextSize(15);
        timeLabel.setGravity(Gravity.END);
        bottom.addView(timeLabel);

        overlay.addView(bottom);
        return overlay;
    }

    private View buildDoneOverlay() {
        LinearLayout wrap = new LinearLayout(this);
        wrap.setOrientation(LinearLayout.VERTICAL);
        wrap.setGravity(Gravity.CENTER);
        wrap.setBackgroundColor(0xDD1A1510);
        Ui.applySystemBarPadding(wrap, 24);

        TextView star = new TextView(this);
        star.setText("⭐");
        star.setTextSize(72);
        star.setGravity(Gravity.CENTER);
        wrap.addView(star);

        TextView msg = new TextView(this);
        msg.setText("Brawo! Odcinek obejrzany");
        msg.setTextSize(28);
        msg.setTypeface(Typeface.DEFAULT_BOLD);
        msg.setTextColor(Color.WHITE);
        msg.setGravity(Gravity.CENTER);
        msg.setPadding(0, Ui.dp(this, 8), 0, Ui.dp(this, 24));
        wrap.addView(msg);

        nextBtn = Ui.pillButton(this, "Następny odcinek ▶", Ui.ACCENT_GAME, Color.WHITE, v -> {
            if (Policy.enforce(this)) {
                finish();
                return;
            }
            Library.VideoSeries fresh = Library.load(this).findSeries(series.id);
            int cur = fresh != null ? fresh.indexOfEpisode(episode.id) : -1;
            if (fresh == null || cur < 0 || cur + 1 >= fresh.episodes.size()) {
                finish();
                return;
            }
            logSession();
            Intent i = new Intent(this, VideoPlayerActivity.class);
            i.putExtra("seriesId", fresh.id);
            i.putExtra("episodeId", fresh.episodes.get(cur + 1).id);
            startActivity(i);
            finish();
        });
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        nlp.bottomMargin = Ui.dp(this, 16);
        wrap.addView(nextBtn, nlp);

        TextView backBtn = Ui.pillButton(this, "⬅ Wróć do listy", 0xFF444444, Color.WHITE, v -> finish());
        wrap.addView(backBtn, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        return wrap;
    }

    private void onVideoCompleted() {
        setKeepScreenOn(false);
        int dur = videoView != null ? videoView.getDuration() : episode.durationSec * 1000;
        if (hasWatchedEnough(dur)) {
            completed = true;
            Library.markVideoCompleted(this, sessionProfileId, episode.id);
        }
        logSession();
        handler.removeCallbacks(hideControls);
        controlsOverlay.setVisibility(View.GONE);

        Library.VideoSeries fresh = Library.load(this).findSeries(series.id);
        int cur = fresh != null ? fresh.indexOfEpisode(episode.id) : -1;
        boolean canNext = !Policy.enforce(this)
            && fresh != null && cur >= 0 && cur + 1 < fresh.episodes.size()
            && Library.isEpisodeUnlocked(fresh, cur + 1, Library.loadProgress(this, sessionProfileId), Library.todayKey());
        nextBtn.setVisibility(canNext ? View.VISIBLE : View.GONE);
        doneOverlay.setVisibility(View.VISIBLE);
    }

    private void toggleControls() {
        if (doneOverlay.getVisibility() == View.VISIBLE) return;
        if (controlsOverlay.getVisibility() == View.VISIBLE) {
            controlsOverlay.setVisibility(View.GONE);
        } else {
            controlsOverlay.setVisibility(View.VISIBLE);
            scheduleHide();
        }
    }

    private void scheduleHide() {
        handler.removeCallbacks(hideControls);
        handler.postDelayed(hideControls, 3500);
    }

    private void updatePlayIcon() {
        playPauseBtn.setText(videoView.isPlaying() ? "⏸" : "▶");
    }

    @Override
    protected void onResume() {
        super.onResume();
        Ui.enableImmersive(this);
        registerReceiver(reloadReceiver, new IntentFilter(Library.ACTION_RELOAD), Context.RECEIVER_NOT_EXPORTED);
        if (Policy.enforce(this) || !sessionProfileId.equals(Policy.activeProfileId(this))) {
            finish();
            return;
        }
        AmbientMusic.pauseForMedia();
        lastTickMs = System.currentTimeMillis();
        lastPolicyCheckMs = lastTickMs;
        handler.post(tick);
        if (doneOverlay.getVisibility() != View.VISIBLE && savedPosMs > 0) {
            videoView.seekTo(savedPosMs);
            if (!userPaused) {
                videoView.start();
                setKeepScreenOn(true);
            }
            updatePlayIcon();
        }
    }

    @Override
    protected void onPause() {
        try {
            unregisterReceiver(reloadReceiver);
        } catch (IllegalArgumentException ignored) {
        }
        handler.removeCallbacks(tick);
        handler.removeCallbacks(hideControls);
        setKeepScreenOn(false);
        if (videoView != null && videoView.isPlaying()) {
            savedPosMs = videoView.getCurrentPosition();
            videoView.pause();
        }
        if (isFinishing()) logSession();
        AmbientMusic.releaseMedia();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        logSession();
        super.onDestroy();
    }

    private void logVideoAction(String action, int posSec, int durSec) {
        if (episode == null || series == null) return;
        try {
            JSONObject ev = new JSONObject();
            ev.put("type", "video_action");
            ev.put("series", series.id);
            ev.put("id", episode.id);
            ev.put("title", episode.title);
            ev.put("action", action);
            ev.put("positionSec", Math.max(0, posSec));
            if (durSec > 0) ev.put("durationSec", durSec);
            Library.logEventForProfile(this, sessionProfileId, ev, false);
        } catch (Exception ignored) {
        }
    }

    private void logSession() {
        if (eventLogged || episode == null) return;
        eventLogged = true;
        int sec = (int) (watchedMs / 1000L);
        int durSec = episode.durationSec;
        try {
            if (videoView != null && videoView.getDuration() > 0) durSec = videoView.getDuration() / 1000;
        } catch (Exception ignored) {
        }
        try {
            JSONObject ev = new JSONObject();
            ev.put("type", "video");
            ev.put("series", series.id);
            ev.put("id", episode.id);
            ev.put("title", episode.title);
            ev.put("watchedSec", sec);
            ev.put("positionSec", Math.max(0, savedPosMs / 1000));
            if (durSec > 0) ev.put("durationSec", durSec);
            ev.put("completed", completed);
            Library.logEventForProfile(this, sessionProfileId, ev, true);
        } catch (Exception ignored) {
        }
    }
}
