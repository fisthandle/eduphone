package pl.devices.kids;

import android.content.Context;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Pierwszy start po aktualizacji: prawdziwy kod {@code Library} na zapisie z wersji 0.13, z JSON-em wprost z Androida 14.
 * Udawany jest tylko telefon ({@code tests/launcher}). Launcher to jedyny ekran telefonu dziecka, więc nie może ani paść,
 * ani zgubić postępów.
 */
public class LauncherFlow {
    private static final String NUMBERS = "waga-z-klockami";
    private static final String EARLY = "piaskownica-materialow";
    private static final String LESSON = "krojownia-ulamki";
    private static final String READING = "pociag-glosek";

    private static void check(boolean ok, String msg) {
        if (!ok) throw new AssertionError("Launcher flow failed: " + msg);
    }

    private static JSONObject played(String day, int sessions) throws Exception {
        return new JSONObject().put("firstShown", day).put("lastPlayed", day).put("sessions", sessions);
    }

    private static List<String> shelf(Context c, Library.Catalog cat, String day) {
        List<String> ids = new ArrayList<>();
        for (Library.GameItem g : Library.resolveGameShelf(c, cat, day).visible) ids.add(g.id);
        check(ids.size() == 3 && new HashSet<>(ids).size() == 3, "three different tiles on " + day + ": " + ids);
        return ids;
    }

    public static void main(String[] args) throws Exception {
        Path phone = Files.createTempDirectory("launcher");
        Path progress = phone.resolve("state/progress.json");
        Files.createDirectories(phone.resolve("library"));
        Files.createDirectories(progress.getParent());
        String today = Library.todayKey();
        String yesterday = RotationRules.addDays(today, -1);

        // Dawniej kilka plansz otwierało grę przed jej datą, więc dziecko zna już jedną zabawę i jedną lekcję z przyszłości.
        JSONObject library = new JSONObject(Files.readString(Path.of(args[0])));
        JSONArray all = library.getJSONArray("games");
        for (int i = 0; i < all.length(); i++) {
            String id = all.getJSONObject(i).getString("id");
            if (id.equals(EARLY)) all.getJSONObject(i).put("unlockDate", RotationRules.addDays(today, 20));
            if (id.equals(LESSON)) all.getJSONObject(i).put("unlockDate", RotationRules.addDays(today, 10));
        }
        Files.writeString(phone.resolve("library/library.json"), library.toString());
        JSONObject games = new JSONObject().put(EARLY, played(yesterday, 7)).put(LESSON, played(yesterday, 3))
            .put("zegar-i-dzien", played(yesterday, 1)).put(NUMBERS, played(RotationRules.addDays(today, -2), 9))
            .put("pomoz-robotowi", played(RotationRules.addDays(today, -2), 12));
        JSONObject flag = new JSONObject().put("recent", new JSONArray(List.of(1, 2, 3))).put("levels", new JSONArray(List.of(1, 2, 3)))
            .put("days", new JSONArray(List.of(yesterday, today))).put("ready", true).put("mastered", true);
        JSONObject old = new JSONObject().put("completedVideos", new JSONObject().put("film", yesterday))
            .put("audioPositions", new JSONObject().put("bajka", 120_000)).put("completedAudio", new JSONObject().put("wiersz", yesterday))
            .put("lastPlayedGame", EARLY).put("masteryV2", new JSONObject().put(EARLY, flag).put(NUMBERS, flag))
            .put("rotation", new JSONObject().put("day", yesterday).put("shelf", new JSONArray(List.of(EARLY, LESSON, "zegar-i-dzien")))
                .put("badges", new JSONObject()).put("games", games));
        Files.writeString(progress, old.toString(2));

        Context c = new Context(phone.toFile());
        Library.Catalog cat = Library.load(c);
        List<String> first = shelf(c, cat, today);
        Library.ShelfResult now = Library.resolveGameShelf(c, cat, today);
        Library.Progress p = Library.loadProgress(c);
        Library.GameItem shortcut = Library.getQuickFavoriteGame(p, cat, null, today, now.masteredSkills, now);
        check(shortcut != null && shortcut.id.equals(EARLY) && !first.contains(EARLY),
            "yesterday's game vanished: " + (shortcut == null ? null : shortcut.id) + first);
        check(Library.adventureFor(cat, p, now, today) != null, "no big tile");
        check(!Library.resolveAudioShelf(c, cat, today).visible.isEmpty(), "nothing to listen to");
        JSONObject saved = new JSONObject(Files.readString(progress));
        for (String key : List.of("completedVideos", "audioPositions", "completedAudio", "lastPlayedGame")) {
            check(old.get(key).toString().equals(String.valueOf(saved.opt(key))), key + " lost: " + saved.opt(key));
        }
        for (Iterator<String> it = games.keys(); it.hasNext(); ) {
            String id = it.next();
            RotationRules.GameMeta m = p.rotation.games.get(id);
            check(m.sessions == games.getJSONObject(id).getInt("sessions") && m.lastPlayed.equals(games.getJSONObject(id).getString("lastPlayed")),
                "play history lost: " + id);
        }

        // Dziecko gra: wejście, plansza i miara postępu, którą podaje gra. Rodzic widzi ją na karcie.
        String child = Policy.activeProfileId(c);
        Library.recordGamePlayed(c, child, NUMBERS);
        Library.recordCourse(c, child, NUMBERS, 23, 80, -1);
        Library.recordMastery(c, child, NUMBERS, 5, true, 0, 0);
        Library.recordCourse(c, child, NUMBERS, 24, 80, -1);
        Library.recordCourse(c, child, READING, 73, 278, 0);
        Library.logEventForProfile(c, child, new JSONObject().put("type", "game").put("id", NUMBERS).put("title", "Waga")
            .put("durationSec", 300), true);
        Library.logEventForProfile(c, child, new JSONObject().put("type", "game").put("id", READING).put("title", "Pociąg")
            .put("durationSec", 300), true);
        p = Library.loadProgress(c);
        RotationRules.GameMeta m = p.rotation.games.get(NUMBERS);
        check(p.course.get(NUMBERS)[0] == 24 && p.course.get(NUMBERS)[1] == 80 && m.sessions == 10 && m.turnWins == 1
            && Arrays.equals(p.course.get(READING), new int[] {73, 278, 0}), "play not saved");
        check(p.masteredSkills().isEmpty(), "24 of 80 is not half of the course: " + p.masteredSkills());
        Library.saveGameState(c, child, READING, "{\"weak\":[\"KO\",\"RY\"]}");
        String card = DayCard.text(Library.loadWeek(c), today, p.course,
            id -> Library.lessonOf(cat.findGame(id)), id -> Library.weakParts(c, child, id));
        check(card.contains("Waga") && card.contains("24 z 80")
            && card.contains("73 z 278, w tym przeczytane: 0\n  Do przeczytania z kartki: RY, KO\n"), "parent card: " + card);
        Library.recordCourse(c, child, NUMBERS, 40, 80, -1);
        check(Library.loadProgress(c).masteredSkills().contains(NUMBERS), "half of the course");
        check(first.equals(shelf(c, cat, today)), "the shelf changed during the day");

        // Biblioteka chwilowo nieczytelna, np. w trakcie synchronizacji: ekran główny odświeża się dalej, a potem wraca ta sama
        // półka i ten sam skrót.
        Path manifest = phone.resolve("library/library.json");
        for (String broken : List.of("", "{\"games\":[]}")) {
            Files.writeString(manifest, broken);
            for (int i = 0; i < 2; i++) {
                Library.Catalog none = Library.load(c);
                Library.ShelfResult empty = Library.resolveGameShelf(c, none, today);
                check(empty.visible.isEmpty() && Library.adventureFor(none, p, empty, today) == null
                    && Library.getQuickFavoriteGame(p, none, null, today, empty.masteredSkills, empty) == null
                    && Library.resolveAudioShelf(c, none, today).visible.isEmpty(), "games without a library");
            }
        }
        Files.writeString(manifest, library.toString());
        check(first.equals(shelf(c, Library.load(c), today)), "the shelf changed after a broken library.json");

        // Pokaz dla gościa nie rusza zapisu dziecka.
        String before = Files.readString(progress);
        Policy.startGuestMode(c, 45, true);
        Library.recordGamePlayed(c, "szachy-mario");
        Library.recordCourse(c, Policy.activeProfileId(c), NUMBERS, 1, 80, -1);
        check(!Policy.activeProfileId(c).equals(child), "guest plays on the child's profile");
        Policy.endGuestMode(c);
        check(Policy.activeProfileId(c).equals(child) && before.equals(Files.readString(progress)), "guest changed the child's progress");

        // Dwa tygodnie zabawy: nowa gra najwyżej co drugi dzień i zawsze z powtórką nazajutrz, a ulubione sprzed aktualizacji
        // wracają w tydzień. Gdy nowość była codziennie, znikały na trzy.
        RotationRules.State weeks = Library.loadProgress(c).rotation;
        List<RotationRules.Entry> entries = new ArrayList<>();
        for (Library.GameItem g : cat.games) entries.add(Library.entryOf(g));
        Set<String> met = new HashSet<>(first), loved = new HashSet<>(List.of("pomoz-robotowi", NUMBERS, EARLY));
        for (Iterator<String> it = games.keys(); it.hasNext(); ) met.add(it.next());
        String debut = null;
        for (int i = 1; i <= 14; i++) {
            String day = RotationRules.addDays(today, i);
            List<String> hand = new ArrayList<>(RotationRules.resolve(entries, weeks, day, cat.maxVisibleGames).visibleIds);
            hand.add(weeks.favourite);
            boolean fresh = !met.contains(hand.get(0));
            check(debut == null || !fresh && hand.contains(debut), "new game " + debut + " has no second day: " + day + hand);
            debut = fresh ? hand.get(0) : null;
            met.addAll(hand);
            loved.removeAll(hand);
            for (String id : hand) RotationRules.recordPlay(weeks, id, day);
            check(i < 7 || loved.isEmpty(), "favourites gone for a week: " + loved);
        }

        for (int i = 1; i < 10; i++) {
            List<String> next = shelf(c, cat, RotationRules.addDays(today, i));
            check(!next.contains(LESSON), "lesson before its date on day " + i + ": " + next);
        }
        for (String broken : List.of("", "{", "[]", "{\"rotation\":[],\"course\":7}",
            "{\"rotation\":{\"games\":{\"" + NUMBERS + "\":5},\"shelf\":7,\"days\":{}},\"course\":{\"" + NUMBERS + "\":\"x\"}}")) {
            Files.writeString(progress, broken);
            shelf(c, cat, today);
            Library.recordCourse(c, child, NUMBERS, 1, 80, -1);
            check(Library.loadProgress(c).course.get(NUMBERS)[1] == 80, "no recovery after " + broken);
        }
        System.out.println("OK: LauncherFlow catalog=" + cat.games.size() + " shelf=" + first + " shortcut=" + shortcut.id);
        System.exit(0);
    }
}
