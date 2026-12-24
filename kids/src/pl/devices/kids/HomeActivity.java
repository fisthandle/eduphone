package pl.devices.kids;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.AlertDialog;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.os.BatteryManager;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.SortedMap;

/** Ekran główny dziecka: duże kafelki (Filmy, Słuchanie, Gry, opcjonalne apki), wizualny pasek czasu i wejście rodzica. */
public class HomeActivity extends Activity {
    private TextView helloTitle;
    private TextView statusPill;
    private TextView nowPlayingTv;
    private TextView brightnessBtn;
    private TextView musicToggleBtn;
    private View timeBarTrack;
    private View timeBarFill;
    private View audioTileRef;
    private LinearLayout tilesContainer;
    private LinearLayout parentBar;
    private boolean pinDialogOpen = false;
    private boolean musicRegistered = false;
    private boolean lastScreenBlocked = false;
    private long lastTouchLogMs = 0;
    private String lastSetupSignature = null;
    private final BroadcastReceiver reloadReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            AmbientMusic.reloadCatalog(HomeActivity.this);
            refresh();
        }
    };
    /** W przerwie co minutę przesuwa pasek, a gdy przerwa mija przy włączonym ekranie, przywraca gry bez dotykania. */
    private final Runnable tickBreak = this::refresh;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        boolean landscape = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Ui.BG);
        scroll.setFillViewport(true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        Ui.applySystemBarPadding(root, landscape ? 14 : 20);

        android.widget.FrameLayout topRow = new android.widget.FrameLayout(this);
        TextView hello = new TextView(this);
        helloTitle = hello;
        hello.setText("Cześć!");
        hello.setTextSize(landscape ? 34 : 42);
        hello.setTypeface(Typeface.DEFAULT_BOLD);
        hello.setTextColor(Ui.INK);
        hello.setGravity(Gravity.CENTER);
        hello.setPadding(Ui.dp(this, 56), Ui.dp(this, landscape ? 2 : 8), Ui.dp(this, 56), Ui.dp(this, 4));
        // Wejście rodzica: długie przytrzymanie powitania, potem PIN.
        hello.setOnLongClickListener(v -> {
            askPin();
            return true;
        });
        topRow.addView(hello, new android.widget.FrameLayout.LayoutParams(
            android.widget.FrameLayout.LayoutParams.MATCH_PARENT,
            android.widget.FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER));

        brightnessBtn = new TextView(this);
        brightnessBtn.setTextSize(20);
        brightnessBtn.setGravity(Gravity.CENTER);
        brightnessBtn.setOnClickListener(v -> {
            Library.logUiTap(this, "home", "brightness", "Jasność", false);
            showBrightnessDialog();
        });
        android.widget.FrameLayout.LayoutParams blp = new android.widget.FrameLayout.LayoutParams(
            Ui.dp(this, 46), Ui.dp(this, 46), Gravity.START | Gravity.CENTER_VERTICAL);
        topRow.addView(brightnessBtn, blp);

        musicToggleBtn = new TextView(this);
        musicToggleBtn.setTextSize(20);
        musicToggleBtn.setGravity(Gravity.CENTER);
        musicToggleBtn.setOnClickListener(v -> {
            boolean next = !AmbientMusic.isEnabled(this);
            AmbientMusic.setEnabled(this, next);
            Library.logUiTap(this, "home", "music_toggle", next ? "on" : "off", false);
            updateMusicToggle();
        });
        android.widget.FrameLayout.LayoutParams mlp = new android.widget.FrameLayout.LayoutParams(
            Ui.dp(this, 46), Ui.dp(this, 46), Gravity.END | Gravity.CENTER_VERTICAL);
        topRow.addView(musicToggleBtn, mlp);
        root.addView(topRow, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        LinearLayout statusWrap = new LinearLayout(this);
        statusWrap.setOrientation(LinearLayout.VERTICAL);
        statusWrap.setGravity(Gravity.CENTER_HORIZONTAL);

        statusPill = new TextView(this);
        statusPill.setTextSize(17);
        statusPill.setTypeface(Typeface.DEFAULT_BOLD);
        statusPill.setGravity(Gravity.CENTER);
        statusPill.setPadding(Ui.dp(this, 18), Ui.dp(this, 7), Ui.dp(this, 18), Ui.dp(this, 7));
        statusWrap.addView(statusPill, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        // Wizualny pasek pozostałego czasu ekranowego (czytelny dla 5-latka bez czytania cyfr).
        LinearLayout barOuter = new LinearLayout(this);
        barOuter.setOrientation(LinearLayout.HORIZONTAL);
        barOuter.setBackground(Ui.rounded(this, 0xFFE8DAC0, 8));
        timeBarTrack = barOuter;
        timeBarFill = new View(this);
        barOuter.addView(timeBarFill, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f));
        View barEmpty = new View(this);
        barOuter.addView(barEmpty, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 0f));

        LinearLayout.LayoutParams barLp = new LinearLayout.LayoutParams(Ui.dp(this, 220), Ui.dp(this, 10));
        barLp.topMargin = Ui.dp(this, 6);
        statusWrap.addView(barOuter, barLp);

        nowPlayingTv = new TextView(this);
        nowPlayingTv.setTextSize(12);
        nowPlayingTv.setTextColor(0xFF7B6852);
        nowPlayingTv.setGravity(Gravity.CENTER);
        nowPlayingTv.setSingleLine(true);
        nowPlayingTv.setEllipsize(TextUtils.TruncateAt.END);
        nowPlayingTv.setVisibility(View.GONE);
        LinearLayout.LayoutParams npLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        npLp.topMargin = Ui.dp(this, 5);
        statusWrap.addView(nowPlayingTv, npLp);

        LinearLayout.LayoutParams swLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        swLp.bottomMargin = Ui.dp(this, landscape ? 14 : 22);
        root.addView(statusWrap, swLp);

        tilesContainer = new LinearLayout(this);
        tilesContainer.setOrientation(LinearLayout.VERTICAL);
        root.addView(tilesContainer, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        parentBar = new LinearLayout(this);
        parentBar.setOrientation(LinearLayout.VERTICAL);
        parentBar.setPadding(0, Ui.dp(this, 20), 0, Ui.dp(this, 12));
        addParentButton("Ustawienia Androida", v -> startActivity(new Intent(Settings.ACTION_SETTINGS)));
        addParentButton("Sklep Play", v -> launchExternal("com.android.vending"));
        addParentButton("Odśwież bibliotekę", v -> {
            lastSetupSignature = null;
            Policy.setup(this);
            refresh();
            Toast.makeText(this, "Odświeżono", Toast.LENGTH_SHORT).show();
        });
        addParentButton("Zakończ tryb rodzica", v -> {
            logParentAction("parent_mode_end");
            Policy.endParentMode(this);
            refresh();
        });
        root.addView(parentBar, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        scroll.addView(root);
        setContentView(scroll);
    }

    private void addParentButton(String label, View.OnClickListener l) {
        TextView btn = Ui.pillButton(this, label, 0xFFE5D4B3, Ui.INK, l);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = Ui.dp(this, 10);
        parentBar.addView(btn, lp);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent ev) {
        if (ev != null && ev.getActionMasked() == MotionEvent.ACTION_DOWN
                && !pinDialogOpen && !Policy.parentMode(this)) {
            long now = System.currentTimeMillis();
            if (now - lastTouchLogMs >= 80) {
                lastTouchLogMs = now;
                View decor = getWindow().getDecorView();
                int w = Math.max(1, decor.getWidth());
                int h = Math.max(1, decor.getHeight());
                int xn = (int) (ev.getRawX() * 1000f / w);
                int yn = (int) (ev.getRawY() * 1000f / h);
                Library.logUiTouch(this, "home", xn, yn, orientationTag());
            }
        }
        return super.dispatchTouchEvent(ev);
    }

    private String orientationTag() {
        return getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE ? "land" : "port";
    }

    private void logParentAction(String action) {
        try {
            JSONObject ev = new JSONObject();
            ev.put("type", "parent_action");
            ev.put("action", action);
            Library.logEvent(this, ev);
        } catch (Exception ignored) {
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        registerReceiver(reloadReceiver, new IntentFilter(Library.ACTION_RELOAD), Context.RECEIVER_NOT_EXPORTED);
        AmbientMusic.setTrackListener(this::updateNowPlaying);
        refresh();
        Library.logScreenView(this, "home", Policy.parentMode(this) ? "parent" : "kid", orientationTag());
    }

    @Override
    protected void onPause() {
        AmbientMusic.setTrackListener(null);
        LauncherVoice.stop();
        tilesContainer.removeCallbacks(tickBreak);
        try {
            unregisterReceiver(reloadReceiver);
        } catch (IllegalArgumentException ignored) {
        }
        if (musicRegistered) {
            musicRegistered = false;
            AmbientMusic.onClientHidden();
        }
        super.onPause();
    }

    private void updateMusicToggle() {
        if (musicToggleBtn == null) return;
        boolean on = AmbientMusic.isEnabled(this);
        musicToggleBtn.setText(on ? "🎵" : "🔇");
        musicToggleBtn.setBackground(Ui.rounded(this, on ? 0xFFDDF3E4 : 0xFFEAD9B7, 23));
        updateNowPlaying();
    }

    private void updateBrightnessButton() {
        if (brightnessBtn == null) return;
        boolean auto = Policy.isAutoBrightness(this);
        int pct = Policy.brightnessToPct(Policy.screenBrightness(this));
        boolean dim = !auto && pct <= 25;
        brightnessBtn.setText(dim ? "🌙" : "☀️");
        brightnessBtn.setBackground(Ui.rounded(this, dim ? 0xFFE6E0F5 : 0xFFFFF0C2, 23));
    }

    private void showBrightnessDialog() {
        pinDialogOpen = true;
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(Ui.dp(this, 22), Ui.dp(this, 16), Ui.dp(this, 22), Ui.dp(this, 8));

        TextView label = new TextView(this);
        label.setTextSize(16);
        label.setTypeface(Typeface.DEFAULT_BOLD);
        label.setTextColor(Ui.INK);
        label.setGravity(Gravity.CENTER);
        label.setPadding(0, 0, 0, Ui.dp(this, 10));
        box.addView(label);

        SeekBar slider = new SeekBar(this);
        slider.setMax(100);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        slp.bottomMargin = Ui.dp(this, 16);
        box.addView(slider, slp);

        LinearLayout presets = new LinearLayout(this);
        presets.setOrientation(LinearLayout.HORIZONTAL);
        presets.setGravity(Gravity.CENTER);

        final boolean[] programmatic = {false};
        Runnable syncView = () -> {
            boolean auto = Policy.isAutoBrightness(this);
            int pct = Policy.brightnessToPct(Policy.screenBrightness(this));
            programmatic[0] = true;
            slider.setProgress(pct);
            programmatic[0] = false;
            label.setText(auto ? "✨ Auto (" + pct + "%)" : "☀️ Ręczna: " + pct + "%");
            updateBrightnessButton();
        };

        String[] names = {"🌙 Noc", "⛅ Dom", "☀️ Jasno", "✨ Auto"};
        int[] pcts = {20, 52, 76, -1};
        for (int i = 0; i < names.length; i++) {
            final int p = pcts[i];
            TextView btn = new TextView(this);
            btn.setText(names[i]);
            btn.setTextSize(13);
            btn.setTypeface(Typeface.DEFAULT_BOLD);
            btn.setTextColor(Ui.INK);
            btn.setGravity(Gravity.CENTER);
            btn.setBackground(Ui.rounded(this, p < 0 ? 0xFFDDF3E4 : 0xFFF3E4C6, 16));
            btn.setPadding(Ui.dp(this, 6), Ui.dp(this, 10), Ui.dp(this, 6), Ui.dp(this, 10));
            btn.setOnClickListener(v -> {
                if (p < 0) Policy.setBrightnessAuto(this);
                else Policy.setBrightnessManual(this, Policy.pctToBrightness(p));
                syncView.run();
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            if (i > 0) lp.leftMargin = Ui.dp(this, 6);
            presets.addView(btn, lp);
        }
        box.addView(presets, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        slider.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar sb, int progress, boolean fromUser) {
                if (!fromUser || programmatic[0]) return;
                Policy.setBrightnessManual(HomeActivity.this, Policy.pctToBrightness(progress));
                label.setText("☀️ Ręczna: " + progress + "%");
                updateBrightnessButton();
            }

            @Override
            public void onStartTrackingTouch(SeekBar sb) {
            }

            @Override
            public void onStopTrackingTouch(SeekBar sb) {
                syncView.run();
            }
        });

        syncView.run();

        AlertDialog dlg = new AlertDialog.Builder(this)
            .setTitle("Jasność ekranu")
            .setView(box)
            .setPositiveButton("Gotowe", null)
            .create();
        dlg.setOnDismissListener(d -> {
            pinDialogOpen = false;
            updateBrightnessButton();
        });
        dlg.show();
    }

    private void updateNowPlaying() {
        if (nowPlayingTv == null) return;
        String title = lastScreenBlocked ? null : AmbientMusic.currentTrackTitle();
        if (title == null || title.isEmpty()) {
            nowPlayingTv.setVisibility(View.GONE);
        } else {
            nowPlayingTv.setText("🎵 " + title);
            nowPlayingTv.setVisibility(View.VISIBLE);
        }
    }

    private void handleBlockedScreenTap() {
        boolean audioOk = Policy.canPlayAudio(this, System.currentTimeMillis());
        LauncherVoice.speakThrottled(this,
            audioOk ? LauncherVoice.LINE_SLEEP_AUDIO : LauncherVoice.LINE_SLEEP_NIGHT,
            15_000L);
        refresh();
        if (audioOk && audioTileRef != null) {
            View target = audioTileRef;
            target.post(() -> {
                target.animate().cancel();
                target.animate().scaleX(1.06f).scaleY(1.06f).setDuration(170)
                    .withEndAction(() -> target.animate().scaleX(1f).scaleY(1f).setDuration(230).start())
                    .start();
            });
        }
    }

    private void refresh() {
        Policy.clearExpiredParentMode(this);
        Policy.clearExpiredGuestMode(this);
        Library.Catalog cat = Library.load(this);
        boolean parent = Policy.parentMode(this);
        String activePid = Policy.activeProfileId(this);
        if (helloTitle != null) {
            helloTitle.setText(Policy.DEFAULT_PROFILE.equals(activePid)
                ? "Cześć!"
                : "Cześć, " + Policy.activeProfileName(this) + "!");
        }
        ActivityManager am = getSystemService(ActivityManager.class);
        boolean locked = am.getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
        if (Policy.isOwner(this) && !parent) {
            String sig = String.join(",", Policy.allowedExternalPackages(this, cat));
            if (!locked || !sig.equals(lastSetupSignature)) {
                Policy.setup(this, cat);
                lastSetupSignature = sig;
            }
        }
        boolean screenBlocked = Policy.enforce(this, cat);
        lastScreenBlocked = screenBlocked;
        if (Policy.isOwner(this) && !parent && !locked) {
            startLockTask();
        }
        musicToggleBtn.setVisibility(cat.music.isEmpty() ? View.GONE : View.VISIBLE);
        updateBrightnessButton();
        updateMusicToggle();
        if (!screenBlocked && !cat.music.isEmpty()) {
            if (!musicRegistered) {
                musicRegistered = true;
                AmbientMusic.onClientVisible(this);
            }
        } else if (musicRegistered) {
            musicRegistered = false;
            AmbientMusic.onClientHidden();
            AmbientMusic.pauseForSleep();
        }
        parentBar.setVisibility(parent ? View.VISIBLE : View.GONE);
        render(cat, screenBlocked);
    }

    private void render(Library.Catalog cat, boolean screenBlocked) {
        long now = System.currentTimeMillis();
        boolean parent = Policy.parentMode(this);
        boolean guest = Policy.isGuestMode(this);
        boolean audioAllowed = Policy.canPlayAudio(this, now);
        ScreenBlocks blocks = Policy.screenBlocks(this, now, cat);

        renderStatus(cat, now, parent, guest, screenBlocked, audioAllowed, blocks);

        String todayKey = Library.todayKey();
        boolean landscape = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;

        tilesContainer.removeAllViews();
        tilesContainer.removeCallbacks(tickBreak);
        audioTileRef = null;
        if (screenBlocked) {
            renderSleep(cat, now, audioAllowed, landscape, blocks);
            return;
        }

        Library.Progress progress = Library.loadProgress(this);
        Set<String> masteredSkills = progress.masteredSkills();
        Library.ShelfResult shelf = parent || guest ? null : Library.resolveGameShelf(this, cat, todayKey);
        Library.Adventure adventure = Library.adventureFor(cat, progress, shelf, todayKey);
        String advGameId = adventure != null ? adventure.gameId : null;
        if (adventure != null) {
            View hero = adventureHeroCard(adventure, landscape);
            LinearLayout.LayoutParams hlp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            hlp.bottomMargin = Ui.dp(this, landscape ? 10 : 14);
            tilesContainer.addView(hero, hlp);
        }

        List<View> cards = new ArrayList<>();

        // Skrót do wczorajszego przeboju, a rodzicowi i gościowi do ostatniej gry.
        Library.GameItem quickFav = Library.getQuickFavoriteGame(progress, cat, advGameId, todayKey, masteredSkills, shelf);
        if (quickFav != null) {
            cards.add(quickGameCard(quickFav));
        }

        int gameCount = shelf != null ? shelf.visible.size() : cat.games.size();
        for (Library.ExternalApp app : cat.externalApps) {
            if (app.enabled && !app.home && "game".equals(app.category) && Policy.isInstalled(this, app.pkg)) {
                gameCount++;
            }
        }
        String gameSub = gameCount > 0 ? gameCount + " na dziś" : "Łamigłówki i liczby";
        cards.add(tileCard("🎮", "Gry", gameSub, Ui.ACCENT_GAME, v -> {
            boolean blocked = Policy.enforce(this);
            Library.logUiTap(this, "home", "category:game", "Gry", blocked);
            if (blocked) {
                handleBlockedScreenTap();
                return;
            }
            openLibrary("game");
        }));

        String videoSub = cat.totalEpisodes() > 0 ? cat.totalEpisodes() + " odc." : "Brak filmów";
        cards.add(tileCard("🎬", "Filmy", videoSub, Ui.ACCENT_VIDEO, v -> {
            boolean blocked = Policy.enforce(this);
            Library.logUiTap(this, "home", "category:video", "Filmy", blocked);
            if (blocked) {
                handleBlockedScreenTap();
                return;
            }
            openLibrary("video");
        }));

        cards.add(audioTile(cat));

        for (Library.ExternalApp app : cat.externalApps) {
            if (!app.enabled || !app.home || !Policy.isInstalled(this, app.pkg)) continue;
            cards.add(externalAppCard(app));
        }

        int cols = landscape ? Math.min(4, Math.max(2, cards.size())) : 2;
        int cardH = Ui.dp(this, landscape ? 148 : 162);
        int gap = Ui.dp(this, 6);

        for (int i = 0; i < cards.size(); i += cols) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            rowLp.bottomMargin = Ui.dp(this, 12);

            int end = Math.min(i + cols, cards.size());
            for (int j = i; j < end; j++) {
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, cardH, 1f);
                if (j > i) lp.leftMargin = gap;
                if (j + 1 < end) lp.rightMargin = gap;
                row.addView(cards.get(j), lp);
            }
            tilesContainer.addView(row, rowLp);
        }
    }

    /** Przerwa albo koniec czasu: zamiast wyszarzonych gier, w które dziecko stuka, jedna spokojna karta i Słuchanie. */
    private void renderSleep(Library.Catalog cat, long now, boolean audioAllowed, boolean landscape, ScreenBlocks blocks) {
        boolean noAccess = !Policy.hasUsageAccess(this);
        long breakEnd = Policy.breakEndMs(this, now, blocks);
        String emoji = "🌙";
        String title = "Na dziś koniec grania";
        String subtitle = "Wrócimy jutro";
        if (noAccess) {
            emoji = "🔧";
            title = "Poproś tatę o naprawę";
            subtitle = "Gry na chwilę odpoczywają";
        } else if (now < Policy.at(now, 0, Policy.fromMin(this))) {
            title = "Jeszcze śpimy";
            subtitle = "Do zobaczenia rano";
        } else if (breakEnd > 0) {
            emoji = "⏰";
            title = "Przerwa od ekranu";
            subtitle = "Gry wrócą o " + Policy.clock(breakEnd);
            tilesContainer.postDelayed(tickBreak, Math.min(Policy.MIN, breakEnd - now + 1000));
        }
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(landscape ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);

        View sleep = tileCard(emoji, title, subtitle, 0xFF5B62A6, v -> {
            boolean blocked = Policy.enforce(this);
            Library.logUiTap(this, "home", "sleep_card", "Koniec czasu", blocked);
            if (blocked) handleBlockedScreenTap();
            else refresh();
        });
        addSleepCard(row, sleep, landscape);
        if (audioAllowed) {
            View story = storyCard(cat);
            if (story != null) addSleepCard(row, story, landscape);
            addSleepCard(row, audioTile(cat), landscape);
        }
        tilesContainer.addView(row, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        // Raz na każdy wyczerpany blok lektor sam mówi, co jest teraz możliwe.
        String quotaTag = Library.todayKey() + ":" + blocks.tag();
        String prefKey = "sleepTag_" + Policy.activeProfileId(this);
        if (audioAllowed && !noAccess && !quotaTag.equals(Policy.prefs(this).getString(prefKey, ""))) {
            Policy.prefs(this).edit().putString(prefKey, quotaTag).apply();
            LauncherVoice.speakThrottled(this, LauncherVoice.LINE_SLEEP_AUDIO, 15_000L);
        }
    }

    private void addSleepCard(LinearLayout row, View card, boolean landscape) {
        card.setElevation(0f);
        int height = Ui.dp(this, landscape ? 190 : 200);
        LinearLayout.LayoutParams lp = landscape
            ? new LinearLayout.LayoutParams(0, height, 1f)
            : new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, height);
        if (row.getChildCount() > 0) {
            if (landscape) lp.leftMargin = Ui.dp(this, 12);
            else lp.topMargin = Ui.dp(this, 16);
        }
        row.addView(card, lp);
    }

    private View audioTile(Library.Catalog cat) {
        int count = cat.totalAudioTracks();
        audioTileRef = tileCard("🎧", "Słuchanie",
            count > 0 ? count + " " + DayCard.plural(count, "nagranie", "nagrania", "nagrań") + " · bez limitu"
                : "Bajki i historie", Ui.ACCENT_AUDIO,
            audioTap("category:audio", "Słuchanie", () -> openLibrary("audio")));
        return audioTileRef;
    }

    /** Historia do gry, w którą dziecko dziś grało, np. po robocie słuchowisko o robocie. Łączą je wyprawy z library.json. */
    private View storyCard(Library.Catalog cat) {
        Library.Progress p = Library.loadProgress(this);
        String trackId = RotationRules.storyAfterPlay(cat.stories, p.rotation, p.lastPlayedGameId,
            p.completedAudio.keySet(), Library.todayKey());
        for (Library.AudioStory s : cat.audio) {
            int i = s.indexOfTrack(trackId);
            if (i < 0) continue;
            Library.AudioTrack t = s.tracks.get(i);
            File file = Library.safeFile(this, t.file);
            if (file == null || !file.isFile()) return null;
            return pictureCard(s.cover, 104, "🎧", s.color, t.title, 2, "🎧 Posłuchaj",
                audioTap("after_play:" + t.id, t.title, () -> startActivity(new Intent(this, AudioPlayerActivity.class)
                    .putExtra("storyId", s.id).putExtra("trackId", t.id))));
        }
        return null;
    }

    private View.OnClickListener audioTap(String target, String title, Runnable open) {
        return v -> {
            boolean ok = Policy.canPlayAudio(this, System.currentTimeMillis());
            Library.logUiTap(this, "home", target, title, !ok);
            if (ok) {
                open.run();
                return;
            }
            LauncherVoice.speakThrottled(this, LauncherVoice.LINE_SLEEP_NIGHT, 4500L);
            refresh();
        };
    }

    private View adventureHeroCard(Library.Adventure adv, boolean landscape) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(Gravity.CENTER_VERTICAL);
        card.setBackground(Ui.glossyCard(this, adv.color, 28));
        card.setPadding(Ui.dp(this, 14), Ui.dp(this, landscape ? 10 : 14), Ui.dp(this, 14), Ui.dp(this, landscape ? 10 : 14));
        card.setElevation(Ui.dp(this, 7));
        card.setOnClickListener(v -> {
            boolean blocked = Policy.enforce(this);
            Library.logUiTap(this, "home", "adventure:" + adv.gameId, adv.title, blocked);
            if (blocked) {
                handleBlockedScreenTap();
                return;
            }
            openGame(adv.gameId, "today", adv.hash);
        });

        int imgSz = Ui.dp(this, landscape ? 72 : 84);
        File imgFile = adv.icon != null ? Library.safeFile(this, adv.icon) : null;
        Bitmap bm = imgFile != null ? Library.loadBitmap(imgFile, 320) : null;
        if (bm != null) {
            ImageView iv = new ImageView(this);
            iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            iv.setImageBitmap(bm);
            Ui.clipRounded(iv, 20);
            card.addView(iv, new LinearLayout.LayoutParams(imgSz, imgSz));
        } else {
            TextView em = new TextView(this);
            em.setText("🏗️");
            em.setTextSize(42);
            em.setGravity(Gravity.CENTER);
            em.setBackground(Ui.rounded(this, Ui.darken(adv.color, 0.8f), 20));
            card.addView(em, new LinearLayout.LayoutParams(imgSz, imgSz));
        }

        LinearLayout info = new LinearLayout(this);
        info.setOrientation(LinearLayout.VERTICAL);
        info.setPadding(Ui.dp(this, 14), 0, Ui.dp(this, 10), 0);

        TextView tag = new TextView(this);
        tag.setText(adv.tag);
        tag.setTextSize(12);
        tag.setTypeface(Typeface.DEFAULT_BOLD);
        tag.setTextColor(0xFFFFEA9A);
        info.addView(tag);

        TextView titleTv = new TextView(this);
        titleTv.setText(adv.title);
        titleTv.setTextSize(landscape ? 22 : 24);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setTextColor(Color.WHITE);
        titleTv.setShadowLayer(2f, 0f, 1.5f, 0x55000000);
        info.addView(titleTv);

        if (adv.subtitle != null && !adv.subtitle.isEmpty()) {
            TextView subTv = new TextView(this);
            subTv.setText(adv.subtitle);
            subTv.setTextSize(14);
            subTv.setTextColor(0xF0FFFFFF);
            subTv.setPadding(0, Ui.dp(this, 2), 0, 0);
            info.addView(subTv);
        }
        card.addView(info, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        TextView play = new TextView(this);
        play.setText("▶");
        play.setTextSize(26);
        play.setTypeface(Typeface.DEFAULT_BOLD);
        play.setTextColor(adv.color);
        play.setGravity(Gravity.CENTER);
        play.setBackground(Ui.rounded(this, 0xFFFFF8E6, 22));
        card.addView(play, new LinearLayout.LayoutParams(Ui.dp(this, 50), Ui.dp(this, 50)));
        return card;
    }

    private View quickGameCard(Library.GameItem g) {
        return pictureCard(g.icon, 74, "⭐", g.color, g.title, 1, "⚡ Ulubiona", v -> {
            boolean blocked = Policy.enforce(this);
            Library.logUiTap(this, "home", "quick_game:" + g.id, g.title, blocked);
            if (blocked) {
                handleBlockedScreenTap();
                return;
            }
            openGame(g.id, "quick", null);
        });
    }

    private View pictureCard(String picture, int pictureDp, String emoji, int color, String title, int titleLines,
                             String subtitle, View.OnClickListener onClick) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER);
        card.setBackground(Ui.glossyCard(this, color, 28));
        card.setPadding(Ui.dp(this, 10), Ui.dp(this, 10), Ui.dp(this, 10), Ui.dp(this, 10));
        card.setElevation(Ui.dp(this, 6));
        card.setOnClickListener(onClick);

        int iconSz = Ui.dp(this, pictureDp);
        File imgFile = picture != null ? Library.safeFile(this, picture) : null;
        Bitmap bm = imgFile != null ? Library.loadBitmap(imgFile, 320) : null;
        if (bm != null) {
            ImageView iv = new ImageView(this);
            iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            iv.setImageBitmap(bm);
            Ui.clipRounded(iv, 18);
            card.addView(iv, new LinearLayout.LayoutParams(iconSz, iconSz));
        } else {
            TextView em = new TextView(this);
            em.setText(emoji);
            em.setTextSize(46);
            em.setGravity(Gravity.CENTER);
            card.addView(em);
        }

        TextView titleTv = new TextView(this);
        titleTv.setText(title);
        titleTv.setTextSize(19);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setTextColor(Color.WHITE);
        titleTv.setShadowLayer(2f, 0f, 1.5f, 0x55000000);
        titleTv.setGravity(Gravity.CENTER);
        titleTv.setMaxLines(titleLines);
        titleTv.setPadding(0, Ui.dp(this, 6), 0, Ui.dp(this, 2));
        card.addView(titleTv);

        TextView subTv = new TextView(this);
        subTv.setText(subtitle);
        subTv.setTextSize(13);
        subTv.setTextColor(0xEEFFFFFF);
        subTv.setGravity(Gravity.CENTER);
        card.addView(subTv);
        return card;
    }

    private void openGame(String gameId, String source, String hash) {
        Intent i = new Intent(this, GameActivity.class);
        i.putExtra("gameId", gameId);
        i.putExtra("source", source);
        if (hash != null && !hash.isEmpty()) i.putExtra("hash", hash);
        startActivity(i);
    }

    private void renderStatus(Library.Catalog cat, long now, boolean parent, boolean guest, boolean screenBlocked,
                              boolean audioAllowed, ScreenBlocks blocks) {
        long breakEnd = Policy.breakEndMs(this, now, blocks);
        String text;
        int bg;
        int fg;
        boolean showBar = false;
        float ratio = 0f;
        int barColor = Ui.ACCENT_GAME;

        if (!Policy.hasUsageAccess(this)) {
            text = "Poproś tatę o naprawę";
            bg = 0xFFFFD6D6;
            fg = 0xFF8A1F1F;
        } else if (cat.loadError != null) {
            text = "Błąd biblioteki — zrób kidsctl.sh sync";
            bg = 0xFFFFD6D6;
            fg = 0xFF8A1F1F;
        } else if (parent) {
            text = "Tryb rodzica (blokada zdjęta)";
            bg = 0xFFFFE4A8;
            fg = Ui.INK;
        } else if (guest) {
            long gRem = Policy.guestRemainingMs(this);
            long gMin = Math.max(1, gRem / Policy.MIN);
            text = "👤 Gość · " + gMin + " min";
            bg = 0xFFE3DCFA;
            fg = 0xFF3E2978;
            barColor = 0xFF7B5AC8;
            ratio = Math.max(0.05f, Math.min(1f, (float) gRem / (float) (45L * Policy.MIN)));
            showBar = true;
        } else if (!screenBlocked) {
            long remMs = Policy.remainingMs(this, now, blocks);
            long mins = Math.max(1, remMs / Policy.MIN);
            ratio = Math.max(0.04f, Math.min(1f, (float) remMs / (float) Math.max(1L, blocks.lengthMs())));
            showBar = true;
            if (mins <= 10) {
                text = "⏳ " + mins + " min";
                bg = 0xFFFFE8C8;
                fg = 0xFF8A4B00;
                barColor = 0xFFE88B28;
            } else {
                text = "⏳ " + mins + " min";
                bg = 0xFFDDF3E4;
                fg = 0xFF1F5D33;
                barColor = Ui.ACCENT_GAME;
            }
        } else if (audioAllowed) {
            text = (breakEnd > 0 ? "Przerwa do " + Policy.clock(breakEnd) : "Ekran śpi 🌙") + " · możesz słuchać 🎧";
            bg = 0xFFDCEBFF;
            fg = 0xFF1D497A;
            if (breakEnd > 0) {
                // Ten sam pasek, który w zabawie się kurczy, w przerwie rośnie aż do powrotu gier.
                ratio = Math.max(0.04f, ScreenBlocks.restedPart(breakEnd, now));
                barColor = Ui.ACCENT_AUDIO;
                showBar = true;
            }
        } else if (now < Policy.at(now, 0, Policy.fromMin(this))) {
            text = "Jeszcze śpimy 🌙";
            bg = 0xFFE6E0F5;
            fg = 0xFF3E3266;
        } else {
            text = "Na dziś koniec. Dobranoc! 🌙";
            bg = 0xFFE6E0F5;
            fg = 0xFF3E3266;
        }
        statusPill.setText(text);
        statusPill.setTextColor(fg);
        statusPill.setBackground(Ui.rounded(this, bg, 20));

        timeBarTrack.setVisibility(showBar ? View.VISIBLE : View.GONE);
        if (showBar) {
            timeBarFill.setBackground(Ui.rounded(this, barColor, 8));
            LinearLayout track = (LinearLayout) timeBarTrack;
            ((LinearLayout.LayoutParams) timeBarFill.getLayoutParams()).weight = ratio;
            ((LinearLayout.LayoutParams) track.getChildAt(1).getLayoutParams()).weight = Math.max(0f, 1f - ratio);
            track.requestLayout();
        }
    }

    private View tileCard(String emoji, String title, String subtitle, int color,
                          View.OnClickListener onClick) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER);
        card.setBackground(Ui.glossyCard(this, color, 28));
        card.setPadding(Ui.dp(this, 12), Ui.dp(this, 14), Ui.dp(this, 12), Ui.dp(this, 14));
        card.setElevation(Ui.dp(this, 6));
        card.setOnClickListener(onClick);

        TextView iconTv = new TextView(this);
        iconTv.setText(emoji);
        iconTv.setTextSize(54);
        // Domyślny kolor tekstu jest półprzezroczysty i przygaszałby emoji.
        iconTv.setTextColor(Color.WHITE);
        iconTv.setGravity(Gravity.CENTER);
        card.addView(iconTv);

        TextView titleTv = new TextView(this);
        titleTv.setText(title);
        titleTv.setTextSize(23);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setTextColor(Color.WHITE);
        titleTv.setGravity(Gravity.CENTER);
        titleTv.setPadding(0, Ui.dp(this, 6), 0, Ui.dp(this, 2));
        card.addView(titleTv);

        TextView subTv = new TextView(this);
        subTv.setText(subtitle);
        subTv.setTextSize(13);
        subTv.setTextColor(0xEEFFFFFF);
        subTv.setGravity(Gravity.CENTER);
        card.addView(subTv);
        return card;
    }

    private View externalAppCard(Library.ExternalApp app) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER);
        card.setBackground(Ui.roundedBorder(this, Ui.CARD_LIGHT, 0xFFE5D4B3, 2, 26));
        card.setPadding(Ui.dp(this, 12), Ui.dp(this, 14), Ui.dp(this, 12), Ui.dp(this, 14));
        card.setElevation(Ui.dp(this, 3));
        card.setOnClickListener(v -> {
            boolean blocked = Policy.enforce(this);
            Library.logUiTap(this, "home", "ext:" + app.pkg, app.title, blocked);
            if (blocked) {
                handleBlockedScreenTap();
                return;
            }
            launchExternal(app.pkg);
        });

        ImageView icon = new ImageView(this);
        try {
            Drawable d = getPackageManager().getApplicationIcon(app.pkg);
            icon.setImageDrawable(d);
        } catch (Exception ignored) {
        }
        card.addView(icon, new LinearLayout.LayoutParams(Ui.dp(this, 74), Ui.dp(this, 74)));

        TextView titleTv = new TextView(this);
        titleTv.setText(app.title);
        titleTv.setTextSize(20);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setTextColor(Ui.INK);
        titleTv.setGravity(Gravity.CENTER);
        titleTv.setPadding(0, Ui.dp(this, 10), 0, 0);
        card.addView(titleTv);
        return card;
    }

    private void openLibrary(String mode) {
        Intent i = new Intent(this, LibraryActivity.class);
        i.putExtra("mode", mode);
        startActivity(i);
    }

    private void launchExternal(String pkg) {
        Intent i = getPackageManager().getLaunchIntentForPackage(pkg);
        if (i != null) startActivity(i);
        else Toast.makeText(this, "Brak aplikacji: " + pkg, Toast.LENGTH_SHORT).show();
    }

    private void askPin() {
        if (!Policy.hasPin(this)) {
            Toast.makeText(this, "PIN nieustawiony (kidsctl.sh pin)", Toast.LENGTH_LONG).show();
            return;
        }
        pinDialogOpen = true;
        EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        AlertDialog dlg = new AlertDialog.Builder(this)
            .setTitle("PIN rodzica")
            .setView(input)
            .setPositiveButton("OK", (d, w) -> {
                if (Policy.checkPin(this, input.getText().toString())) {
                    parentMenu();
                    return;
                }
                int wait = Policy.pinLockMinutes(this);
                Toast.makeText(this, wait > 0 ? "Za dużo pomyłek. Spróbuj za " + wait + " min." : "Zły PIN",
                    Toast.LENGTH_LONG).show();
            })
            .setNegativeButton("Anuluj", null)
            .create();
        dlg.setOnDismissListener(d -> pinDialogOpen = false);
        dlg.show();
    }

    private void parentMenu() {
        int bonus = Policy.bonusToday(this, System.currentTimeMillis());
        Map<String, Runnable> actions = new LinkedHashMap<>();
        actions.put("📋 Co dziecko robiło", this::showDay);
        actions.put("+15 min na dziś", () -> extendToday(15));
        actions.put("+30 min na dziś", () -> extendToday(30));
        if (bonus > 0) actions.put("Cofnij dodane minuty (+" + bonus + ")", () -> extendToday(-bonus));
        if (Policy.DEFAULT_PROFILE.equals(Policy.activeProfileId(this))) {
            actions.put("👤 Pokaz dla gościa (czysty start, 45 min)", () -> {
                Policy.startGuestMode(this, 45, true);
                logParentAction("guest_demo_start");
                Toast.makeText(this, "Tryb Gościa: czyste gry na 45 min (dane głównego profilu bezpieczne)", Toast.LENGTH_LONG).show();
                refresh();
            });
        } else {
            actions.put("🏠 Wróć do profilu głównego", () -> {
                Policy.switchProfile(this, Policy.DEFAULT_PROFILE);
                logParentAction("profile_main");
                Toast.makeText(this, "Powrót do profilu głównego", Toast.LENGTH_SHORT).show();
                refresh();
            });
        }
        actions.put("👶 Przełącz / dodaj profil dziecka", this::showProfilePicker);
        actions.put("Tryb rodzica (15 min)", () -> {
            Policy.startParentMode(this, 15);
            logParentAction("parent_mode_start");
            stopLockTask();
            refresh();
        });
        actions.put("Zabawa poza ekranem", () -> showLesson(Library.loadProgress(this).lastPlayedGameId));
        String[] items = actions.keySet().toArray(new String[0]);
        new AlertDialog.Builder(this)
            .setTitle("Rodzic (" + Policy.activeProfileName(this) + ")")
            .setItems(items, (d, which) -> actions.get(items[which]).run())
            .show();
    }

    /** Dzień i tydzień dziecka na jednym ekranie i jedna rzecz do zrobienia razem. */
    private void showDay() {
        logParentAction("day_card");
        long now = System.currentTimeMillis();
        Library.Catalog cat = Library.load(this);
        ScreenBlocks blocks = Policy.screenBlocks(this, now, cat);
        long left = Policy.remainingMs(this, now, blocks) / Policy.MIN;
        long breakEnd = Policy.breakEndMs(this, now, blocks);
        int battery = getSystemService(BatteryManager.class).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
        SortedMap<String, DayCard> week = Library.loadWeek(this);
        DayCard day = DayCard.latest(week);
        Library.GameItem together = day != null ? cat.findGame(day.togetherId()) : null;
        String child = Policy.childProfileId(this);
        String text = DayCard.text(week, Library.todayKey(), Library.loadProgress(this, child).course,
            id -> Library.lessonOf(cat.findGame(id)), id -> Library.weakParts(this, child, id));
        boolean lesson = together != null && together.hasLesson();
        AlertDialog.Builder dialog = new AlertDialog.Builder(this)
            .setTitle("Dziś")
            .setMessage("Ekran: " + blocks.usedMs() / Policy.MIN + " min, "
                + (left > 0 ? "zostało " + left + " min"
                    : breakEnd > 0 ? "przerwa do " + Policy.clock(breakEnd) : "na dziś koniec")
                + "\nBateria: " + battery + "%\n" + text
                + (lesson ? "\n\nRazem przy stole: " + together.title + "\n" + together.home : ""))
            .setPositiveButton("Zamknij", null);
        if (lesson) dialog.setNeutralButton("Więcej o tej zabawie", (d, w) -> showLesson(together.id));
        dialog.show();
    }

    private void extendToday(int min) {
        Policy.extendToday(this, min);
        logParentAction("bonus_" + min);
        long now = System.currentTimeMillis();
        String close = PolicyRules.formatMinutes(Policy.closeMin(this, now));
        Toast.makeText(this, now < Policy.at(now, 0, Policy.closeMin(this, now))
            ? "Dziś można grać najpóźniej do " + close
            : "Po " + close + " działa tylko tryb rodzica", Toast.LENGTH_LONG).show();
        refresh();
    }

    private void showLesson(String gameId) {
        Library.Catalog catalog = Library.load(this);
        Library.GameItem game = gameId != null ? catalog.findGame(gameId) : null;
        if (game != null && game.hasLesson()) {
            String recent = Library.loadProgress(this).attemptsFor(game.id).recentSummary();
            new AlertDialog.Builder(this)
                .setTitle(game.title)
                .setMessage(game.goal + "\n\nNa początek\n" + game.home
                    + "\n\nCo można zauważyć\n" + game.observe
                    + "\n\nGdy dziecko chce więcej\n" + game.challenge
                    + (recent.isEmpty() ? "" : "\n\n" + recent))
                .setNeutralButton("Inna gra", (dialog, which) -> showLesson(null))
                .setPositiveButton("Zamknij", null)
                .show();
            return;
        }
        List<Library.GameItem> choices = new ArrayList<>();
        for (Library.GameItem g : catalog.games) if (g.hasLesson()) choices.add(g);
        if (choices.isEmpty()) {
            Toast.makeText(this, "W tej bibliotece nie ma jeszcze zabaw dla rodzica.", Toast.LENGTH_LONG).show();
            return;
        }
        java.text.Collator polish = java.text.Collator.getInstance(java.util.Locale.forLanguageTag("pl"));
        choices.sort((a, b) -> polish.compare(a.title, b.title));
        String[] titles = new String[choices.size()];
        for (int i = 0; i < titles.length; i++) titles[i] = choices.get(i).title;
        new AlertDialog.Builder(this)
            .setTitle("Zabawa poza ekranem")
            .setItems(titles, (dialog, which) -> showLesson(choices.get(which).id))
            .setNegativeButton("Zamknij", null)
            .show();
    }

    private void showProfilePicker() {
        List<String> slugs = new ArrayList<>();
        List<String> labels = new ArrayList<>();
        String cur = Policy.activeProfileId(this);

        slugs.add(Policy.DEFAULT_PROFILE);
        String defaultName = Policy.profileDisplayName(this, Policy.DEFAULT_PROFILE);
        String defaultLabel = "Główny".equals(defaultName) ? "Główny profil" : defaultName + " (główny)";
        labels.add((Policy.DEFAULT_PROFILE.equals(cur) ? "✓ " : "") + defaultLabel);

        slugs.add(Policy.GUEST_PROFILE);
        labels.add((Policy.GUEST_PROFILE.equals(cur) ? "✓ " : "") + "Gość (pokaz od zera, 45 min)");

        for (String s : Policy.listSavedProfileSlugs(this)) {
            slugs.add(s);
            labels.add((s.equals(cur) ? "✓ " : "") + Policy.profileDisplayName(this, s));
        }
        labels.add("+ Dodaj profil innego dziecka...");

        new AlertDialog.Builder(this)
            .setTitle("Wybierz profil dziecka")
            .setItems(labels.toArray(new String[0]), (d, which) -> {
                if (which == slugs.size()) {
                    askNewProfileName();
                    return;
                }
                String chosen = slugs.get(which);
                if (Policy.GUEST_PROFILE.equals(chosen)) {
                    Policy.startGuestMode(this, 45, true);
                    logParentAction("guest_demo_start");
                } else {
                    Policy.switchProfile(this, chosen);
                    logParentAction("profile_" + chosen);
                }
                refresh();
            })
            .setNegativeButton("Anuluj", null)
            .show();
    }

    private void askNewProfileName() {
        EditText input = new EditText(this);
        input.setHint("Imię dziecka (np. Zosia)");
        new AlertDialog.Builder(this)
            .setTitle("Nowy profil dziecka")
            .setView(input)
            .setPositiveButton("Utwórz", (d, w) -> {
                String name = input.getText().toString().trim();
                if (name.isEmpty()) return;
                String slug = Policy.switchProfile(this, name);
                logParentAction("profile_create_" + slug);
                Toast.makeText(this, "Profil: " + Policy.activeProfileName(this), Toast.LENGTH_SHORT).show();
                refresh();
            })
            .setNegativeButton("Anuluj", null)
            .show();
    }
}
