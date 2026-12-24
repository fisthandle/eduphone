package pl.devices.kids;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.SortedMap;
import java.util.function.Function;

/** Karta „Dziś” dla rodzica: w co dziecko grało, gdzie utknęło i jak idzie czytanie i liczenie w tym tygodniu (bez zależności od Androida). */
final class DayCard {
    private static final int LISTED_GAMES = 4;
    private static final int LISTED_STUCK = 2;
    private static final int LISTED_WEAK = 6;
    /** Tyle nieudanych albo porzuconych prób z rzędu na jednej planszy liczymy jako utknięcie. */
    private static final int STUCK_TRIES = 3;
    /** Krótsze wejście do gry albo na planszę bez ukończenia to tylko zajrzenie. */
    private static final int GLANCE_SEC = 20;
    static final int WEEK_DAYS = 7;

    private static final class Game {
        final String id;
        final String title;
        int sec;
        final Set<Integer> solved = new HashSet<>();
        final Map<Integer, Integer> lostInRow = new HashMap<>();

        Game(String id, String title) {
            this.id = id;
            this.title = title;
        }

        int stuckTries() {
            int most = lostInRow.values().stream().mapToInt(Integer::intValue).max().orElse(0);
            return most >= STUCK_TRIES ? most : 0;
        }
    }

    private final Map<String, Game> games = new LinkedHashMap<>();
    /** Gry z planszą, na której dziecko jeszcze niczego nie sprawdziło. */
    private final Set<String> opened = new HashSet<>();
    private int listenedSec;

    private Game game(String id, String title) {
        return games.computeIfAbsent(id, k -> new Game(k, title));
    }

    void played(String id, String title, int sec) {
        game(id, title).sec += Math.max(0, sec);
    }

    void opened(String id) {
        opened.add(id);
    }

    /** Kolejne sprawdzenia jednej konstrukcji to nadal jedno podejście. Rozgrzewka bez oceny nie jest utknięciem. */
    void board(String id, String title, int level, boolean solved, boolean scored) {
        if (level <= 0) return;
        Game g = game(id, title);
        if (solved) {
            g.solved.add(level);
            g.lostInRow.remove(level);
        } else if (scored && opened.contains(id)) {
            g.lostInRow.merge(level, 1, Integer::sum);
        }
        opened.remove(id);
    }

    /** Wyjście albo zmiana planszy to porzucona próba, chyba że dziecko tylko tam zajrzało. */
    void left(String id, String title, int level, int sec) {
        if (sec >= GLANCE_SEC) board(id, title, level, false, true);
    }

    void listened(int sec) {
        listenedSec += Math.max(0, sec);
    }

    /** Gra do wspólnej zabawy: ta, w której dziecko utknęło, a bez utknięcia ta, w którą grało najdłużej. */
    String togetherId() {
        Game best = null;
        for (Game g : byTime()) {
            if (best == null || g.stuckTries() > best.stuckTries()) best = g;
        }
        return best != null ? best.id : null;
    }

    private List<Game> byTime() {
        List<Game> out = new ArrayList<>();
        for (Game g : games.values()) if (g.sec >= GLANCE_SEC || !g.solved.isEmpty()) out.add(g);
        out.sort(Comparator.comparingInt((Game g) -> g.sec).reversed());
        return out;
    }

    /** Dzisiejszy dzień, a dopóki dziś nikt nie grał, ostatni dzień z grą. */
    static DayCard latest(SortedMap<String, DayCard> week) {
        DayCard found = null;
        for (DayCard day : week.values()) if (!day.byTime().isEmpty()) found = day;
        return found;
    }

    /**
     * Karta z ostatnich dni ułożonych po dacie. `course` to zaliczone plansze i długość trasy, w nauce czytania także plansze
     * przeczytane bez głosu. `lesson` nazywa dział gry do nauki, a `weak` daje sylaby, których dziecko nie przeczytało w niej od razu.
     */
    static String text(SortedMap<String, DayCard> week, String today, Map<String, int[]> course, Function<String, String> lesson,
                       Function<String, List<String>> weak) {
        StringBuilder out = new StringBuilder();
        DayCard now = week.get(today), shown = latest(week);
        if (now != null && now.listenedSec >= 60) out.append("Słuchanie: ").append(now.listenedSec / 60).append(" min\n");
        if (shown != now || shown == null) out.append("\nDziś nie było jeszcze żadnej gry.\n");
        if (shown == null) return out.toString().trim();
        String date = week.entrySet().stream().filter(e -> e.getValue() == shown).findFirst().orElseThrow().getKey();
        out.append("\nW co grało dziecko").append(shown == now ? "" : " " + date.substring(8) + "." + date.substring(5, 7)).append('\n');
        shown.write(out, course);
        out.append("\nOstatnie ").append(WEEK_DAYS).append(" dni\n");
        for (String name : new String[] {"Czytanie", "Liczby"}) {
            int days = 0;
            Map<String, String> where = new LinkedHashMap<>();
            for (DayCard day : week.values()) {
                boolean met = false;
                for (Game g : day.byTime()) {
                    if (!name.equals(lesson.apply(g.id))) continue;
                    met = true;
                    where.remove(g.id); // na końcu ta z ostatniego dnia
                    where.put(g.id, ", " + g.title + place(course.get(g.id), " "));
                }
                if (met) days++;
            }
            out.append("• ").append(name).append(": ")
                .append(days == 0 ? "jeszcze nie" : days + " " + plural(days, "dzień", "dni", "dni"));
            List<String> games = new ArrayList<>(where.values());
            for (String game : games.subList(Math.max(0, games.size() - 2), games.size())) out.append(game);
            out.append('\n');
            for (String id : where.keySet()) out.append(fromPaper(weak.apply(id)));
        }
        return out.toString().trim();
    }

    private static String fromPaper(List<String> weak) {
        int more = weak.size() - LISTED_WEAK;
        return weak.isEmpty() ? "" : "  Do przeczytania z kartki: " + String.join(", ", weak.subList(0, Math.min(LISTED_WEAK, weak.size())))
            + (more > 0 ? " i jeszcze " + more : "") + "\n";
    }

    private static String place(int[] course, String before) {
        return course == null ? "" : before + course[0] + " z " + course[1]
            + (course.length > 2 ? ", w tym przeczytane: " + course[2] : "");
    }

    private void write(StringBuilder out, Map<String, int[]> course) {
        List<Game> played = byTime();
        for (Game g : played.subList(0, Math.min(LISTED_GAMES, played.size()))) {
            out.append("• ").append(g.title).append(": ").append(Math.max(1, Math.round(g.sec / 60f))).append(" min");
            int n = g.solved.size();
            if (n > 0) out.append(", ").append(n).append(' ').append(plural(n, "plansza", "plansze", "plansz"));
            out.append(place(course.get(g.id), ", razem ")).append('\n');
        }
        int more = played.size() - LISTED_GAMES;
        if (more > 0) out.append("• i jeszcze ").append(more).append(' ').append(plural(more, "gra", "gry", "gier")).append('\n');
        List<Game> stuck = new ArrayList<>(played);
        stuck.removeIf(g -> g.stuckTries() == 0);
        stuck.sort(Comparator.comparingInt(Game::stuckTries).reversed());
        if (!stuck.isEmpty()) out.append("\nGdzie utknęło\n");
        for (Game g : stuck.subList(0, Math.min(LISTED_STUCK, stuck.size()))) {
            out.append("• ").append(g.title).append(": ").append(g.stuckTries()).append(' ')
                .append(plural(g.stuckTries(), "próba", "próby", "prób")).append(" jednej planszy\n");
        }
    }

    /** Polska odmiana po liczbie: 1 plansza, 2 plansze, 5 plansz, 12 plansz, 22 plansze. */
    static String plural(int n, String one, String few, String many) {
        if (n == 1) return one;
        int unit = n % 10, tens = n % 100;
        return unit >= 2 && unit <= 4 && (tens < 12 || tens > 14) ? few : many;
    }
}
