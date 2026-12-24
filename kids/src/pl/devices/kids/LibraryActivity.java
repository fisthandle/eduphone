package pl.devices.kids;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.util.ArrayList;
import java.util.List;

/** Przeglądarka biblioteki w układzie dużych wizualnych kafelków dopasowanych do 5-latka. */
public class LibraryActivity extends Activity {
    private static final int CARD_ICON_DP = 106;
    private String mode;
    private String itemId;
    private LinearLayout content;
    private long lastTouchLogMs = 0;
    private boolean musicRegistered = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        mode = getIntent().getStringExtra("mode");
        if (mode == null) mode = "video";
        itemId = getIntent().getStringExtra("id");

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Ui.BG);
        scroll.setFillViewport(true);

        content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        Ui.applySystemBarPadding(content, 16);
        scroll.addView(content);
        setContentView(scroll);
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent ev) {
        if (ev != null && ev.getActionMasked() == MotionEvent.ACTION_DOWN && !Policy.parentMode(this)) {
            long now = System.currentTimeMillis();
            if (now - lastTouchLogMs >= 80) {
                lastTouchLogMs = now;
                View decor = getWindow().getDecorView();
                int w = Math.max(1, decor.getWidth());
                int h = Math.max(1, decor.getHeight());
                int xn = (int) (ev.getRawX() * 1000f / w);
                int yn = (int) (ev.getRawY() * 1000f / h);
                Library.logUiTouch(this, "library:" + mode, xn, yn, isLandscape() ? "land" : "port");
            }
        }
        return super.dispatchTouchEvent(ev);
    }

    @Override
    protected void onResume() {
        super.onResume();
        long now = System.currentTimeMillis();
        if ("audio".equals(mode)) {
            if (!Policy.canPlayAudio(this, now)) {
                finish();
                return;
            }
        } else {
            if (Policy.enforce(this)) {
                finish();
                return;
            }
        }
        render();
        if (!"audio".equals(mode) && !musicRegistered) {
            musicRegistered = true;
            AmbientMusic.onClientVisible(this);
        }
        Library.logScreenView(this, "library:" + mode, itemId, isLandscape() ? "land" : "port");
    }

    @Override
    protected void onPause() {
        if (musicRegistered) {
            musicRegistered = false;
            AmbientMusic.onClientHidden();
        }
        super.onPause();
    }

    private boolean isLandscape() {
        return getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
    }

    private void render() {
        content.removeAllViews();
        Library.Catalog cat = Library.load(this);
        if ("video".equals(mode)) {
            if (itemId != null) renderEpisodes(cat.findSeries(itemId));
            else renderVideoSeries(cat);
        } else if ("audio".equals(mode)) {
            if (itemId != null) renderAudioTracks(cat.findStory(itemId));
            else renderAudioStories(cat);
        } else {
            renderGames(cat);
        }
    }

    private void addGrid(List<View> cards, int portraitCols, int landscapeCols, int cardHeightDp) {
        int cols = isLandscape() ? landscapeCols : portraitCols;
        int gap = Ui.dp(this, 6);
        int h = cardHeightDp > 0 ? Ui.dp(this, cardHeightDp) : LinearLayout.LayoutParams.WRAP_CONTENT;

        for (int i = 0; i < cards.size(); i += cols) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            rowLp.bottomMargin = Ui.dp(this, 12);

            for (int j = 0; j < cols; j++) {
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, h, 1f);
                if (j > 0) lp.leftMargin = gap;
                if (j + 1 < cols) lp.rightMargin = gap;
                if (i + j < cards.size()) {
                    row.addView(cards.get(i + j), lp);
                } else {
                    row.addView(new View(this), lp);
                }
            }
            content.addView(row, rowLp);
        }
    }

    private void renderVideoSeries(Library.Catalog cat) {
        content.addView(Ui.headerBar(this, "🎬 Filmy", Ui.INK, 0xFFEAD9B7, Ui.INK, this::finish));
        if (cat.videos.isEmpty()) {
            content.addView(emptyHint("Brak filmów w bibliotece.\nDodaj je z laptopa: kidsctl.sh import-video + sync."));
            return;
        }
        Library.Progress p = Library.loadProgress(this);
        List<View> cards = new ArrayList<>();
        for (Library.VideoSeries s : cat.videos) {
            int done = Library.completedCount(s, p);
            String sub = done + " / " + s.episodes.size() + " · " + s.lang.toUpperCase(java.util.Locale.US);
            cards.add(squareGridCard(s.title, sub, s.color, s.cover, "🎬", v -> {
                Library.logUiTap(this, "library:video", "series:" + s.id, s.title, false);
                Intent i = new Intent(this, LibraryActivity.class);
                i.putExtra("mode", "video");
                i.putExtra("id", s.id);
                startActivity(i);
            }));
        }
        addGrid(cards, 2, 3, 178);
    }

    private void renderEpisodes(Library.VideoSeries s) {
        if (s == null) {
            finish();
            return;
        }
        content.addView(Ui.headerBar(this, s.title, Ui.INK, 0xFFEAD9B7, Ui.INK, this::finish));
        Library.Progress p = Library.loadProgress(this);
        String today = Library.todayKey();
        int firstPending = Library.firstPendingIndex(s, p);
        boolean lockedPreviewShown = false;

        List<View> cards = new ArrayList<>();
        for (int idx = 0; idx < s.episodes.size(); idx++) {
            Library.VideoEpisode ep = s.episodes.get(idx);
            boolean done = p.completedVideos.containsKey(ep.id);
            boolean unlocked = Library.isEpisodeUnlocked(s, idx, p, today);
            if (!unlocked) {
                if (!lockedPreviewShown) {
                    lockedPreviewShown = true;
                    cards.add(episodeRow(s, idx, ep, false, false, false, p, today));
                }
                continue;
            }
            boolean isNext = (idx == firstPending);
            cards.add(episodeRow(s, idx, ep, true, done, isNext, p, today));
        }
        addGrid(cards, 1, 2, 0);
    }

    private View episodeRow(Library.VideoSeries s, int idx, Library.VideoEpisode ep,
                            boolean unlocked, boolean done, boolean isNext,
                            Library.Progress p, String today) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(Gravity.CENTER_VERTICAL);
        int bg = isNext ? 0xFFFFFBF0 : Ui.CARD_LIGHT;
        int border = isNext ? Ui.ACCENT_GOLD : 0xFFE5D4B3;
        card.setBackground(Ui.roundedBorder(this, bg, border, isNext ? 3 : 1, 20));
        card.setPadding(Ui.dp(this, 12), Ui.dp(this, 12), Ui.dp(this, 14), Ui.dp(this, 12));
        card.setAlpha(unlocked ? 1f : 0.45f);

        ImageView thumb = new ImageView(this);
        thumb.setScaleType(ImageView.ScaleType.CENTER_CROP);
        Bitmap bm = ep.thumb != null ? Library.loadBitmap(Library.safeFile(this, ep.thumb), 320) : null;
        if (bm != null) {
            thumb.setImageBitmap(bm);
        } else {
            thumb.setBackground(Ui.rounded(this, s.color, 12));
        }
        card.addView(thumb, new LinearLayout.LayoutParams(Ui.dp(this, 118), Ui.dp(this, 76)));

        LinearLayout info = new LinearLayout(this);
        info.setOrientation(LinearLayout.VERTICAL);
        info.setPadding(Ui.dp(this, 14), 0, Ui.dp(this, 8), 0);

        TextView title = new TextView(this);
        title.setText((idx + 1) + ". " + ep.title);
        title.setTextSize(19);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(Ui.INK);
        info.addView(title);

        String meta = Ui.formatDuration(ep.durationSec);
        if (!unlocked) {
            int todayDone = Library.completedTodayCount(s, p, today);
            meta = todayDone >= s.unlockPerDay ? "🔒 Następny jutro!" : "🔒 Obejrzyj najpierw poprzedni";
        } else if (isNext) {
            meta = "⭐ Następny" + (meta.isEmpty() ? "" : " · " + meta);
        } else if (done) {
            meta = "✓ Obejrzany" + (meta.isEmpty() ? "" : " · " + meta);
        }

        TextView sub = new TextView(this);
        sub.setText(meta);
        sub.setTextSize(14);
        sub.setTextColor(isNext ? 0xFFB07800 : Ui.MUTED);
        sub.setPadding(0, Ui.dp(this, 4), 0, 0);
        info.addView(sub);

        card.addView(info, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        TextView play = new TextView(this);
        play.setText(unlocked ? "▶" : "🔒");
        play.setTextSize(26);
        play.setTextColor(unlocked ? s.color : Ui.MUTED);
        card.addView(play);

        if (unlocked) {
            card.setOnClickListener(v -> {
                boolean blocked = Policy.enforce(this);
                Library.logUiTap(this, "library:episodes", "episode:" + ep.id, ep.title, blocked);
                if (blocked) {
                    finish();
                    return;
                }
                Intent i = new Intent(this, VideoPlayerActivity.class);
                i.putExtra("seriesId", s.id);
                i.putExtra("episodeId", ep.id);
                startActivity(i);
            });
        } else {
            card.setOnClickListener(v ->
                Library.logUiTap(this, "library:episodes", "locked_episode:" + ep.id, ep.title, true));
        }
        return card;
    }

    private void renderAudioStories(Library.Catalog cat) {
        content.addView(Ui.headerBar(this, "🎧 Słuchanie", Ui.INK, 0xFFD9E6FA, Ui.INK, this::finish));
        if (cat.audio.isEmpty()) {
            content.addView(emptyHint("Brak nagrań audio.\nDodaj je z laptopa: kidsctl.sh import-audio + sync."));
            return;
        }
        String today = Library.todayKey();
        boolean parent = Policy.parentMode(this);
        boolean showAll = parent || Policy.isGuestMode(this);
        Library.AudioShelf shelf = Library.resolveAudioShelf(this, cat, today);
        Library.Progress p = shelf.progress;
        java.util.Set<String> onShelf = new java.util.HashSet<>();
        for (Library.AudioStory vs : shelf.visible) onShelf.add(vs.id);

        List<View> cards = new ArrayList<>();
        for (Library.AudioStory s : showAll ? cat.audio : shelf.visible) {
            if (s.tracks.isEmpty()) continue;
            String sub;
            String badge = shelf.badges.get(s.id);
            if (parent) {
                if (s.unlockDate != null && s.unlockDate.compareTo(today) > 0) sub = "📅 " + s.unlockDate;
                else if (!onShelf.contains(s.id)) sub = "📦 Odpoczywa";
                else sub = RotationRules.BADGE_NEW.equals(badge) ? "🆕 Na półce (nowa)" : "📌 Dziś na półce";
            } else {
                sub = audioStoryStatus(s, p);
                if (!showAll && RotationRules.BADGE_NEW.equals(badge)) sub = "🆕 Nowa!";
                else if (!showAll && RotationRules.BADGE_BACK.equals(badge) && !sub.startsWith("▶")) sub = "✨ Wróciła!";
            }
            cards.add(squareGridCard(s.title, sub, s.color, s.cover, "🎧", v -> {
                Library.logUiTap(this, "library:audio", "story:" + s.id, s.title, false);
                if (s.tracks.size() == 1) {
                    openAudioPlayer(s.id, s.tracks.get(0).id);
                } else {
                    Intent i = new Intent(this, LibraryActivity.class);
                    i.putExtra("mode", "audio");
                    i.putExtra("id", s.id);
                    startActivity(i);
                }
            }));
        }
        if (!showAll && shelf.nextLocked != null) {
            final Library.AudioStory lockedRef = shelf.nextLocked;
            final String waitMsg = shelf.daysUntilNextLocked <= 1
                ? "🎁 Już jutro!"
                : ("🎁 Za " + shelf.daysUntilNextLocked + " dni");
            View gift = squareGridCard("Nowa bajka wkrótce!", waitMsg, 0xFF8AA6D6, null, "🎁", v -> {
                Library.logUiTap(this, "library:audio", "locked_story:" + lockedRef.id, lockedRef.title, true);
                String toast = shelf.daysUntilNextLocked <= 1
                    ? "🎁 Nowa bajka już jutro!"
                    : ("🎁 Nowa bajka za " + shelf.daysUntilNextLocked + " dni!");
                Toast.makeText(this, toast, Toast.LENGTH_SHORT).show();
            });
            gift.setAlpha(0.8f);
            cards.add(gift);
        }
        // Każdy kafelek bajki ma podpis, więc jest wyższy niż w grach (dwuwierszowy tytuł się mieści).
        addGrid(cards, 2, 3, isLandscape() ? 186 : 212);
        if (!showAll && shelf.restingCount > 0) {
            TextView note = new TextView(this);
            note.setText("🔄 Inne bajki odpoczywają w pudełku i wrócą za kilka dni");
            note.setTextSize(13);
            note.setTextColor(Ui.MUTED);
            note.setGravity(Gravity.CENTER);
            note.setPadding(Ui.dp(this, 8), Ui.dp(this, 4), Ui.dp(this, 8), Ui.dp(this, 12));
            content.addView(note);
        }
    }

    /** Krótki, obrazkowy stan bajki dla dziecka: słuchaj dalej, ile rozdziałów, wysłuchana albo czas. */
    private String audioStoryStatus(Library.AudioStory s, Library.Progress p) {
        int done = Library.completedAudioCount(s, p);
        int next = Library.nextAudioIndex(s, p);
        if (next >= 0 && p.audioPositions.containsKey(s.tracks.get(next).id)) return "▶ Słuchaj dalej";
        if (s.tracks.size() > 1) return "📖 " + done + " / " + s.tracks.size();
        if (done > 0) return "✓ Wysłuchana";
        int min = Math.max(1, Math.round(s.tracks.get(0).durationSec / 60f));
        return "⏱ " + min + " min";
    }

    private void renderAudioTracks(Library.AudioStory s) {
        if (s == null) {
            finish();
            return;
        }
        content.addView(Ui.headerBar(this, s.title, Ui.INK, 0xFFD9E6FA, Ui.INK, this::finish));
        Library.Progress p = Library.loadProgress(this);
        int next = Library.nextAudioIndex(s, p);

        if (s.cover != null || s.credit != null) {
            LinearLayout hero = new LinearLayout(this);
            hero.setOrientation(LinearLayout.HORIZONTAL);
            hero.setGravity(Gravity.CENTER_VERTICAL);
            hero.setPadding(Ui.dp(this, 4), 0, Ui.dp(this, 4), Ui.dp(this, 14));
            Bitmap bm = s.cover != null ? Library.loadBitmap(Library.safeFile(this, s.cover), 320) : null;
            if (bm != null) {
                ImageView iv = new ImageView(this);
                iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
                iv.setImageBitmap(bm);
                Ui.clipRounded(iv, 18);
                hero.addView(iv, new LinearLayout.LayoutParams(Ui.dp(this, 96), Ui.dp(this, 96)));
            }
            TextView info = new TextView(this);
            String count = s.tracks.size() + " części · ✓ " + Library.completedAudioCount(s, p);
            info.setText(s.credit != null ? count + "\n" + s.credit : count);
            info.setTextSize(13);
            info.setTextColor(Ui.MUTED);
            info.setPadding(Ui.dp(this, 14), 0, 0, 0);
            hero.addView(info, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            content.addView(hero);
        }

        List<View> cards = new ArrayList<>();
        for (int idx = 0; idx < s.tracks.size(); idx++) {
            Library.AudioTrack tr = s.tracks.get(idx);
            boolean done = p.completedAudio.containsKey(tr.id);
            boolean isNext = idx == next;
            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.HORIZONTAL);
            card.setGravity(Gravity.CENTER_VERTICAL);
            card.setBackground(Ui.roundedBorder(this, isNext ? 0xFFFFFBF0 : Ui.CARD_LIGHT,
                isNext ? Ui.ACCENT_GOLD : 0xFFE5D4B3, isNext ? 3 : 1, 20));
            card.setPadding(Ui.dp(this, 12), Ui.dp(this, 12), Ui.dp(this, 16), Ui.dp(this, 12));

            TextView num = new TextView(this);
            num.setText(done ? "✓" : String.valueOf(idx + 1));
            num.setTextSize(20);
            num.setTypeface(Typeface.DEFAULT_BOLD);
            num.setTextColor(Color.WHITE);
            num.setGravity(Gravity.CENTER);
            num.setBackground(Ui.rounded(this, done ? Ui.ACCENT_GAME : s.color, 16));
            card.addView(num, new LinearLayout.LayoutParams(Ui.dp(this, 52), Ui.dp(this, 52)));

            LinearLayout info = new LinearLayout(this);
            info.setOrientation(LinearLayout.VERTICAL);
            info.setPadding(Ui.dp(this, 14), 0, Ui.dp(this, 8), 0);
            TextView title = new TextView(this);
            title.setText(tr.title);
            title.setTextSize(19);
            title.setTypeface(Typeface.DEFAULT_BOLD);
            title.setTextColor(Ui.INK);
            info.addView(title);

            String meta = Ui.formatDuration(tr.durationSec);
            if (isNext || p.audioPositions.containsKey(tr.id)) {
                String lead = p.audioPositions.containsKey(tr.id) ? "▶ Słuchaj dalej" : "⭐ Następna";
                meta = meta.isEmpty() ? lead : lead + " · " + meta;
            } else if (done) {
                meta = meta.isEmpty() ? "✓ Wysłuchana" : "✓ Wysłuchana · " + meta;
            }
            if (!meta.isEmpty()) {
                TextView sub = new TextView(this);
                sub.setText(meta);
                sub.setTextSize(14);
                sub.setTextColor(isNext ? 0xFFB07800 : Ui.MUTED);
                sub.setPadding(0, Ui.dp(this, 4), 0, 0);
                info.addView(sub);
            }
            card.addView(info, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

            TextView play = new TextView(this);
            play.setText("▶");
            play.setTextSize(26);
            play.setTextColor(s.color);
            card.addView(play);

            final String tid = tr.id;
            final String ttitle = tr.title;
            card.setOnClickListener(v -> {
                Library.logUiTap(this, "library:audio_tracks", "track:" + tid, ttitle, false);
                openAudioPlayer(s.id, tid);
            });
            cards.add(card);
        }
        addGrid(cards, 1, 2, 0);
    }

    private void openAudioPlayer(String storyId, String trackId) {
        if (!Policy.canPlayAudio(this, System.currentTimeMillis())) {
            finish();
            return;
        }
        Intent i = new Intent(this, AudioPlayerActivity.class);
        i.putExtra("storyId", storyId);
        i.putExtra("trackId", trackId);
        startActivity(i);
    }

    private void renderGames(Library.Catalog cat) {
        content.addView(Ui.headerBar(this, "🎮 Gry", Ui.INK, 0xFFEAD9B7, Ui.INK, this::finish));
        String today = Library.todayKey();
        boolean parent = Policy.parentMode(this);
        boolean guest = Policy.isGuestMode(this);
        boolean showAll = parent || guest;
        Library.ShelfResult shelf = Library.resolveGameShelf(this, cat, today);

        List<View> shelfCards = new ArrayList<>();
        List<View> logicCards = new ArrayList<>();
        List<View> mathCards = new ArrayList<>();
        List<View> worldCards = new ArrayList<>();
        int icon = showAll ? CARD_ICON_DP : 150;

        List<Library.GameItem> items = showAll ? cat.games : shelf.visible;
        java.util.Set<String> onShelf = new java.util.HashSet<>();
        for (Library.GameItem vg : shelf.visible) onShelf.add(vg.id);

        for (Library.GameItem g : items) {
            String sub = null;
            if (parent) {
                if (!Library.isGameUnlocked(g, today, shelf.state, shelf.masteredSkills) && g.unlockDate != null) {
                    sub = "📅 " + g.unlockDate;
                } else if (onShelf.contains(g.id)) {
                    String b = shelf.badges.get(g.id);
                    sub = RotationRules.BADGE_NEW.equals(b) ? "🆕 Na półce (nowa)"
                        : (RotationRules.BADGE_BACK.equals(b) ? "✨ Na półce (wróciła)" : "📌 Dziś na półce");
                } else {
                    RotationRules.GameMeta m = shelf.state.games.get(g.id);
                    sub = (m != null && m.restUntil != null && m.restUntil.length() >= 10)
                        ? "📦 Odpoczywa do " + m.restUntil.substring(5)
                        : "📦 W rotacji";
                }
            } else if (!guest) {
                String b = shelf.badges.get(g.id);
                if (RotationRules.BADGE_NEW.equals(b)) sub = "🆕 Nowa!";
                else if (RotationRules.BADGE_BACK.equals(b)) sub = "✨ Wróciła!";
            }
            View card = squareGridCard(g.title, sub, g.color, g.icon, "🎮", icon, v -> {
                boolean blocked = Policy.enforce(this);
                Library.logUiTap(this, "library:game", "game:" + g.id, g.title, blocked);
                if (blocked) {
                    finish();
                    return;
                }
                Intent i = new Intent(this, GameActivity.class);
                i.putExtra("gameId", g.id);
                startActivity(i);
            });
            if (!showAll) shelfCards.add(card);
            else if ("matematyka".equals(g.group)) mathCards.add(card);
            else if ("swiat".equals(g.group)) worldCards.add(card);
            else logicCards.add(card);
        }

        for (Library.ExternalApp app : cat.externalApps) {
            if (!app.enabled || !"game".equals(app.category) || !Policy.isInstalled(this, app.pkg)) continue;
            (showAll ? worldCards : shelfCards).add(externalGameGridCard(app));
        }

        if (!showAll && shelf.nextLocked != null) {
            final Library.GameItem lockedRef = shelf.nextLocked;
            final String waitMsg = shelf.daysUntilNextLocked <= 1
                ? "🎁 Już jutro!"
                : ("🎁 Za " + shelf.daysUntilNextLocked + " dni");
            View gift = squareGridCard("Nowa gra wkrótce!", waitMsg, 0xFFC59B5F, null, "🎁", icon, v -> {
                Library.logUiTap(this, "library:game", "locked_game:" + lockedRef.id, lockedRef.title, true);
                String toast = shelf.daysUntilNextLocked <= 1
                    ? "🎁 Niespodzianka otworzy się już jutro!"
                    : ("🎁 Niespodzianka otworzy się za " + shelf.daysUntilNextLocked + " dni!");
                Toast.makeText(this, toast, Toast.LENGTH_SHORT).show();
            });
            gift.setAlpha(0.78f);
            shelfCards.add(gift);
        }

        if (shelfCards.isEmpty() && logicCards.isEmpty() && mathCards.isEmpty() && worldCards.isEmpty()) {
            content.addView(emptyHint("Brak gier.\nDodaj grę HTML5 w kids-library/games/ albo zainstaluj Khan Academy Kids."));
            return;
        }
        // Trzy gry i prezent to siatka 2 × 2. Nagłówki działów czyta dopiero rodzic albo gość w pełnej bibliotece.
        addGrid(shelfCards, 2, 4, isLandscape() ? 226 : 250);
        int cardH = isLandscape() ? 156 : 186;
        int landCols = 4;
        addGameSection("🧩 Logika i Strategie", logicCards, landCols, cardH);
        addGameSection("🔢 Liczby i Algebra", mathCards, landCols, cardH);
        addGameSection("🌍 Świat i Angielski", worldCards, landCols, cardH);
        if (!showAll && shelf.restingCount > 0) {
            TextView note = new TextView(this);
            note.setText("🔄 Inne gry odpoczywają w pudełku");
            note.setTextSize(13);
            note.setTextColor(Ui.MUTED);
            note.setGravity(Gravity.CENTER);
            note.setPadding(Ui.dp(this, 8), Ui.dp(this, 4), Ui.dp(this, 8), Ui.dp(this, 12));
            content.addView(note);
        }
    }

    private void addGameSection(String heading, List<View> cards, int landCols, int cardH) {
        if (cards.isEmpty()) return;
        TextView tv = new TextView(this);
        tv.setText(heading);
        tv.setTextSize(17);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setTextColor(Ui.MUTED);
        tv.setPadding(Ui.dp(this, 4), Ui.dp(this, 6), Ui.dp(this, 4), Ui.dp(this, 8));
        content.addView(tv);
        addGrid(cards, 2, Math.min(landCols, Math.max(2, cards.size())), cardH);
    }

    private View externalGameGridCard(Library.ExternalApp app) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER);
        card.setBackground(Ui.roundedBorder(this, Ui.CARD_LIGHT, 0xFFE5D4B3, 2, 24));
        card.setPadding(Ui.dp(this, 12), Ui.dp(this, 14), Ui.dp(this, 12), Ui.dp(this, 12));
        card.setElevation(Ui.dp(this, 3));

        ImageView icon = new ImageView(this);
        try {
            Drawable d = getPackageManager().getApplicationIcon(app.pkg);
            icon.setImageDrawable(d);
        } catch (Exception ignored) {
        }
        card.addView(icon, new LinearLayout.LayoutParams(Ui.dp(this, 76), Ui.dp(this, 76)));

        TextView title = new TextView(this);
        title.setText(app.title);
        title.setTextSize(19);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(Ui.INK);
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, Ui.dp(this, 10), 0, 0);
        card.addView(title);

        card.setOnClickListener(v -> {
            boolean blocked = Policy.enforce(this);
            Library.logUiTap(this, "library:game", "ext:" + app.pkg, app.title, blocked);
            if (blocked) {
                finish();
                return;
            }
            Intent launch = getPackageManager().getLaunchIntentForPackage(app.pkg);
            if (launch != null) startActivity(launch);
            else Toast.makeText(this, "Nie można otworzyć " + app.title, Toast.LENGTH_SHORT).show();
        });
        return card;
    }

    /** Kwadratowy, obrazkowy kafelek do siatki z zaokrągloną okładką 3D i gradientem. */
    private View squareGridCard(String title, String subtitle, int accentColor,
                                String imageRel, String fallbackEmoji, View.OnClickListener onClick) {
        return squareGridCard(title, subtitle, accentColor, imageRel, fallbackEmoji, CARD_ICON_DP, onClick);
    }

    private View squareGridCard(String title, String subtitle, int accentColor,
                                String imageRel, String fallbackEmoji, int iconDp, View.OnClickListener onClick) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER);
        card.setBackground(Ui.glossyCard(this, accentColor, 26));
        card.setPadding(Ui.dp(this, 10), Ui.dp(this, 10), Ui.dp(this, 10), Ui.dp(this, 10));
        card.setElevation(Ui.dp(this, 5));
        card.setOnClickListener(onClick);

        int iconSize = Ui.dp(this, isLandscape() ? iconDp - 18 : iconDp);
        File imgFile = imageRel != null ? Library.safeFile(this, imageRel) : null;
        Bitmap bm = imgFile != null ? Library.loadBitmap(imgFile, 320) : null;
        if (bm != null) {
            ImageView iv = new ImageView(this);
            iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            iv.setImageBitmap(bm);
            iv.setElevation(Ui.dp(this, 3));
            Ui.clipRounded(iv, 20);
            card.addView(iv, new LinearLayout.LayoutParams(iconSize, iconSize));
        } else {
            TextView em = new TextView(this);
            em.setText(fallbackEmoji);
            em.setTextSize(46);
            em.setGravity(Gravity.CENTER);
            em.setBackground(Ui.rounded(this, Ui.darken(accentColor, 0.82f), 20));
            card.addView(em, new LinearLayout.LayoutParams(iconSize, iconSize));
        }

        TextView tvTitle = new TextView(this);
        tvTitle.setText(title);
        tvTitle.setTextSize(18);
        tvTitle.setTypeface(Typeface.DEFAULT_BOLD);
        tvTitle.setTextColor(Color.WHITE);
        tvTitle.setShadowLayer(2f, 0f, 1.5f, 0x55000000);
        tvTitle.setGravity(Gravity.CENTER);
        tvTitle.setMaxLines(2);
        tvTitle.setPadding(0, Ui.dp(this, 7), 0, 0);
        card.addView(tvTitle);

        if (subtitle != null && !subtitle.isEmpty()) {
            TextView tvSub = new TextView(this);
            tvSub.setText(subtitle);
            tvSub.setTextSize(13);
            tvSub.setTextColor(0xEEFFFFFF);
            tvSub.setGravity(Gravity.CENTER);
            tvSub.setPadding(0, Ui.dp(this, 2), 0, 0);
            card.addView(tvSub);
        }
        return card;
    }

    private TextView emptyHint(String text) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextSize(18);
        tv.setTextColor(Ui.MUTED);
        tv.setGravity(Gravity.CENTER);
        tv.setPadding(Ui.dp(this, 24), Ui.dp(this, 48), Ui.dp(this, 24), Ui.dp(this, 24));
        return tv;
    }
}
