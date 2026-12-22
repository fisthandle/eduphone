package pl.devices.kids;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;

/** Interfejs odtwarzacza audiobooków — deleguje odtwarzanie do usługi pierwszego planu AudioService. */
public class AudioPlayerActivity extends Activity {
    private static volatile AudioPlayerActivity activeInstance;

    private Library.AudioStory story;
    private Library.AudioTrack track;

    private TextView playPauseBtn;
    private TextView timeLabel;
    private SeekBar seekBar;
    private View darkCurtain;
    private TextView nextBtn;
    private ScrollView scroll;
    private LinearLayout suggestions;
    private boolean dimMode = false;
    private boolean userSeeking = false;
    private boolean handledError = false;
    private boolean switchingTrack = false;

    static boolean isActive() {
        return activeInstance != null || AudioService.isRunning();
    }

    static void stopActivePlayback(android.content.Context c) {
        AudioService.stop(c);
        AudioPlayerActivity inst = activeInstance;
        if (inst != null) {
            inst.runOnUiThread(inst::finish);
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (!Policy.canPlayAudio(this, System.currentTimeMillis())) {
            finish();
            return;
        }
        String storyId = getIntent().getStringExtra("storyId");
        String trackId = getIntent().getStringExtra("trackId");
        Library.Catalog cat = Library.load(this);
        story = cat.findStory(storyId);
        if (story == null) {
            finish();
            return;
        }
        int idx = trackId != null ? story.indexOfTrack(trackId) : getIntent().getIntExtra("trackIndex", -1);
        if (idx < 0 || idx >= story.tracks.size()) {
            finish();
            return;
        }
        track = story.tracks.get(idx);
        File file = Library.safeFile(this, track.file);
        if (file == null || !file.isFile()) {
            Toast.makeText(this, "Brak pliku audio", Toast.LENGTH_SHORT).show();
            finish();
            return;
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Ui.DARK_BG);
        root.addView(buildMainUi(), new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        darkCurtain = buildDarkCurtain();
        darkCurtain.setVisibility(View.GONE);
        root.addView(darkCurtain, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        activeInstance = this;
        AudioService.play(this, story.id, track.id);
    }

    private View buildMainUi() {
        boolean landscape = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        scroll = new ScrollView(this);
        scroll.setFillViewport(true);

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        Ui.applySystemBarPadding(col, landscape ? 12 : 20);

        col.addView(Ui.headerBar(this, story.title, Color.WHITE, Ui.DARK_CARD, Color.WHITE, () -> {
            AudioService.stop(this);
            finish();
        }));

        int artSize = Ui.dp(this, landscape ? 104 : 196);
        File coverFile = story.cover != null ? Library.safeFile(this, story.cover) : null;
        Bitmap bm = coverFile != null ? Library.loadBitmap(coverFile, 512) : null;
        View artView;
        if (bm != null) {
            ImageView iv = new ImageView(this);
            iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            iv.setImageBitmap(bm);
            artView = iv;
        } else {
            TextView art = new TextView(this);
            art.setText("🎧");
            art.setTextSize(landscape ? 48 : 86);
            art.setGravity(Gravity.CENTER);
            art.setBackground(Ui.rounded(this, story.color, 28));
            artView = art;
        }

        TextView titleTv = new TextView(this);
        titleTv.setText(track.title);
        titleTv.setTextSize(landscape ? 22 : 24);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setTextColor(Color.WHITE);
        titleTv.setGravity(landscape ? Gravity.START : Gravity.CENTER);
        if (story.credit != null) {
            // Atrybucja licencji (np. CC BY-SA Wolnych Lektur) drobnym drukiem pod tytułem.
            android.text.SpannableStringBuilder sb = new android.text.SpannableStringBuilder(track.title + "\n");
            int from = sb.length();
            sb.append(story.credit);
            sb.setSpan(new android.text.style.RelativeSizeSpan(0.55f), from, sb.length(), 0);
            sb.setSpan(new android.text.style.ForegroundColorSpan(0xFFAEC2DE), from, sb.length(), 0);
            titleTv.setText(sb);
        }

        if (landscape) {
            LinearLayout hero = new LinearLayout(this);
            hero.setOrientation(LinearLayout.HORIZONTAL);
            hero.setGravity(Gravity.CENTER_VERTICAL);
            hero.setPadding(0, Ui.dp(this, 4), 0, Ui.dp(this, 8));
            hero.addView(artView, new LinearLayout.LayoutParams(artSize, artSize));
            titleTv.setPadding(Ui.dp(this, 18), 0, 0, 0);
            hero.addView(titleTv, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
            col.addView(hero);
        } else {
            LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(artSize, artSize);
            clp.topMargin = Ui.dp(this, 14);
            col.addView(artView, clp);
            titleTv.setPadding(0, Ui.dp(this, 18), 0, Ui.dp(this, 14));
            col.addView(titleTv);
        }

        seekBar = new SeekBar(this);
        seekBar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar sb, int progress, boolean fromUser) {
                if (!fromUser) return;
                if (timeLabel != null && sb.getMax() > 0) {
                    timeLabel.setText(Ui.formatDuration(progress / 1000) + " / " + Ui.formatDuration(sb.getMax() / 1000));
                }
                if (!userSeeking) AudioService.seekTo(AudioPlayerActivity.this, progress);
            }

            @Override
            public void onStartTrackingTouch(SeekBar sb) {
                userSeeking = true;
            }

            @Override
            public void onStopTrackingTouch(SeekBar sb) {
                userSeeking = false;
                AudioService.seekTo(AudioPlayerActivity.this, sb.getProgress());
            }
        });
        col.addView(seekBar, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        timeLabel = new TextView(this);
        timeLabel.setTextColor(0xFFAEC2DE);
        timeLabel.setTextSize(15);
        timeLabel.setGravity(Gravity.CENTER);
        timeLabel.setPadding(0, Ui.dp(this, 2), 0, Ui.dp(this, landscape ? 10 : 22));
        col.addView(timeLabel);

        LinearLayout controls = new LinearLayout(this);
        controls.setOrientation(LinearLayout.HORIZONTAL);
        controls.setGravity(Gravity.CENTER);
        controls.addView(Ui.pillButton(this, "⏪ 15s", Ui.DARK_CARD, Color.WHITE,
            v -> AudioService.seekBy(this, -15_000)));

        playPauseBtn = Ui.pillButton(this, "⏸", Ui.ACCENT_AUDIO, Color.WHITE,
            v -> AudioService.sendAction(this, AudioService.ACTION_TOGGLE));
        playPauseBtn.setTextSize(landscape ? 26 : 32);
        LinearLayout.LayoutParams ppLp = new LinearLayout.LayoutParams(
            Ui.dp(this, landscape ? 94 : 110), Ui.dp(this, landscape ? 66 : 82));
        ppLp.leftMargin = Ui.dp(this, 16);
        ppLp.rightMargin = Ui.dp(this, 16);
        controls.addView(playPauseBtn, ppLp);

        controls.addView(Ui.pillButton(this, "15s ⏩", Ui.DARK_CARD, Color.WHITE,
            v -> AudioService.seekBy(this, 15_000)));
        if (landscape) {
            TextView dimBtn = Ui.pillButton(this, "Przyciemnij 🌙", Ui.DARK_CARD, 0xFFC7D7EE, v -> setDimMode(true));
            LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            dlp.leftMargin = Ui.dp(this, 18);
            controls.addView(dimBtn, dlp);
        }
        col.addView(controls);

        nextBtn = Ui.pillButton(this, "Następna część ▶", Ui.ACCENT_GAME, Color.WHITE, v -> {
            Library.AudioStory fresh = Library.load(this).findStory(story.id);
            int cur = fresh != null ? fresh.indexOfTrack(track.id) : -1;
            if (fresh == null || cur < 0 || cur + 1 >= fresh.tracks.size()) {
                AudioService.stop(this);
                finish();
                return;
            }
            openTrack(fresh.id, fresh.tracks.get(cur + 1).id);
        });
        nextBtn.setVisibility(View.GONE);
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        nlp.topMargin = Ui.dp(this, 14);
        col.addView(nextBtn, nlp);

        suggestions = new LinearLayout(this);
        suggestions.setGravity(Gravity.CENTER);
        suggestions.setVisibility(View.GONE);
        col.addView(suggestions, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        if (!landscape) {
            TextView dimBtn = Ui.pillButton(this, "Przyciemnij ekran 🌙", Ui.DARK_CARD, 0xFFC7D7EE, v -> setDimMode(true));
            LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            dlp.topMargin = Ui.dp(this, 24);
            col.addView(dimBtn, dlp);
        }

        scroll.addView(col);
        return scroll;
    }

    private void openTrack(String storyId, String trackId) {
        switchingTrack = true;
        Intent i = new Intent(this, AudioPlayerActivity.class);
        i.putExtra("storyId", storyId);
        i.putExtra("trackId", trackId);
        startActivity(i);
        finish();
    }

    /** Po końcu bajki okładki dwóch innych; ulubioną nadal można włączyć od nowa przyciskiem ▶. */
    private void showSuggestions(Library.Catalog cat) {
        suggestions.removeAllViews();
        for (Library.AudioTrack tr : Library.suggestAudio(this, cat, story)) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                Ui.dp(this, 150), LinearLayout.LayoutParams.MATCH_PARENT);
            lp.setMargins(Ui.dp(this, 6), Ui.dp(this, 16), Ui.dp(this, 6), 0);
            suggestions.addView(suggestionCard(cat.findStory(tr.storyId), tr), lp);
        }
        suggestions.setVisibility(View.VISIBLE);
        if (suggestions.getChildCount() > 0) scroll.post(() -> scroll.smoothScrollTo(0, suggestions.getBottom()));
    }

    private View suggestionCard(Library.AudioStory s, Library.AudioTrack tr) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setPadding(Ui.dp(this, 10), Ui.dp(this, 10), Ui.dp(this, 10), Ui.dp(this, 10));
        card.setBackground(Ui.rounded(this, Ui.DARK_CARD, 20));

        ImageView cover = new ImageView(this);
        cover.setScaleType(ImageView.ScaleType.CENTER_CROP);
        cover.setBackgroundColor(s.color);
        File file = s.cover != null ? Library.safeFile(this, s.cover) : null;
        if (file != null) cover.setImageBitmap(Library.loadBitmap(file, 256));
        Ui.clipRounded(cover, 14);
        card.addView(cover, new LinearLayout.LayoutParams(Ui.dp(this, 88), Ui.dp(this, 88)));

        TextView title = new TextView(this);
        title.setText(s.title);
        title.setTextSize(15);
        title.setMaxLines(2);
        title.setTextColor(Color.WHITE);
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, Ui.dp(this, 6), 0, 0);
        card.addView(title);

        card.setOnClickListener(v -> {
            Library.logUiTap(this, "audio_player", "suggest:" + tr.id, tr.title, false);
            openTrack(s.id, tr.id);
        });
        return card;
    }

    private View buildDarkCurtain() {
        LinearLayout curtain = new LinearLayout(this);
        curtain.setOrientation(LinearLayout.VERTICAL);
        curtain.setGravity(Gravity.CENTER);
        curtain.setBackgroundColor(Color.BLACK);

        TextView moon = new TextView(this);
        moon.setText("🌙\nDotknij, żeby rozjaśnić");
        moon.setTextSize(18);
        moon.setTextColor(0xFF444A58);
        moon.setGravity(Gravity.CENTER);
        curtain.addView(moon);
        curtain.setOnClickListener(v -> setDimMode(false));
        return curtain;
    }

    private void setDimMode(boolean on) {
        if (dimMode != on && story != null && track != null) {
            try {
                JSONObject ev = new JSONObject();
                ev.put("type", "audio_action");
                ev.put("story", story.id);
                ev.put("id", track.id);
                ev.put("action", on ? "dim_on" : "dim_off");
                Library.logEvent(this, ev);
            } catch (Exception ignored) {
            }
        }
        dimMode = on;
        darkCurtain.setVisibility(on ? View.VISIBLE : View.GONE);
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        lp.screenBrightness = on ? 0.01f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
        getWindow().setAttributes(lp);
    }

    private void syncUi() {
        if (isFinishing()) return;
        if (!Policy.canPlayAudio(this, System.currentTimeMillis())) {
            AudioService.stop(this);
            finish();
            return;
        }
        AudioService.Snapshot snap = AudioService.currentSnapshot();
        if (snap == null) return;
        if (snap.error && !handledError) {
            handledError = true;
            Toast.makeText(this, "Błąd odtwarzania nagrania", Toast.LENGTH_SHORT).show();
            finish();
            return;
        }
        // Usługa może jeszcze pokazywać poprzednie nagranie, zanim odbierze nowe PLAY.
        if (!track.id.equals(snap.trackId)) return;
        playPauseBtn.setText(snap.playing ? "⏸" : "▶");
        if (snap.durMs > 0 && !userSeeking) {
            seekBar.setMax(snap.durMs);
            seekBar.setProgress(snap.posMs);
            timeLabel.setText(Ui.formatDuration(snap.posMs / 1000) + " / " + Ui.formatDuration(snap.durMs / 1000));
        }
        if (!snap.completed) {
            nextBtn.setVisibility(View.GONE);
            suggestions.setVisibility(View.GONE);
        } else {
            if (dimMode) setDimMode(false);
            Library.Catalog cat = Library.load(this);
            Library.AudioStory fresh = cat.findStory(story.id);
            int cur = fresh != null ? fresh.indexOfTrack(track.id) : -1;
            nextBtn.setVisibility(fresh != null && cur >= 0 && cur + 1 < fresh.tracks.size()
                ? View.VISIBLE : View.GONE);
            if (suggestions.getVisibility() != View.VISIBLE) showSuggestions(cat);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (!Policy.canPlayAudio(this, System.currentTimeMillis())) {
            AudioService.stop(this);
            finish();
            return;
        }
        AudioService.setListener(this::syncUi);
        AmbientMusic.pauseForMedia();
        syncUi();
    }

    @Override
    protected void onPause() {
        userSeeking = false;
        AudioService.setListener(null);
        AmbientMusic.releaseMedia();
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        AudioService.stop(this);
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (activeInstance == this) activeInstance = null;
        if (isFinishing() && !switchingTrack) {
            AudioService.Snapshot snap = AudioService.currentSnapshot();
            if (snap != null && track != null && track.id.equals(snap.trackId)) {
                AudioService.stop(this);
            }
        }
        super.onDestroy();
    }
}
