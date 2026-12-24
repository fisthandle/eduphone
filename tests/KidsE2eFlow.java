package pl.devices.kids;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * End-to-end flow weryfikujący realny katalog library.json
 * przez MasteryRules + RotationRules + ProfileRules bez atrap katalogu.
 */
public class KidsE2eFlow {
    private static void fail(String msg) {
        throw new AssertionError("E2E Java flow failed: " + msg);
    }

    /**
     * Dziecko zna gry z pierwszych dni, zagląda raz do każdego kafla i nie ma telefonu w weekendy. Dopóki czeka gra
     * z minioną datą, której nie zna, w dniu liczb pierwszy kafel należy do niej. Nowo poznana gra zostaje na drugi dzień.
     */
    private static void checkSecondMeeting(List<RotationRules.Entry> catalog, String from) {
        RotationRules.State state = new RotationRules.State();
        Set<String> met = new HashSet<>();
        for (RotationRules.Entry e : catalog) {
            if (e.unlockDate.compareTo(from) >= 0) {
                // Dawna półka pokazała ją przed datą, a dziecko jej nie tknęło.
                state.metaOf(e.id).restUntil = from;
                continue;
            }
            RotationRules.recordPlay(state, e.id, RotationRules.addDays(from, -1));
            met.add(e.id);
        }
        RotationRules.Entry yesterday = null;
        for (int i = 0; i < 100; i++) {
            java.time.LocalDate date = java.time.LocalDate.parse(from).plusDays(i);
            if (date.getDayOfWeek().getValue() > 5) continue;
            String d = date.toString();
            List<String> three = RotationRules.resolve(catalog, state, d, 3).visibleIds;
            // Lekcja po premierze czeka na swoją kolej na trzecim kaflu.
            if (yesterday != null && !yesterday.isLesson() && !three.contains(yesterday.id) && !yesterday.id.equals(state.favourite)) {
                fail("a game met for the first time should be back on " + d + ": " + yesterday.id + three);
            }
            yesterday = null;
            for (RotationRules.Entry e : catalog) {
                if (e.unlockDate.compareTo(d) <= 0 && !met.contains(e.id)) {
                    boolean numbers = catalog.stream().noneMatch(g -> g.reading && g.id.equals(three.get(2)));
                    if (numbers && !e.isLesson() && met.contains(three.get(0))) {
                        fail("an overdue premiere waits behind a known game on " + d + ": " + e.id + three);
                    }
                    if (e.id.equals(three.get(0))) yesterday = e;
                }
            }
            for (String id : three) RotationRules.recordPlay(state, id, d);
            met.addAll(three);
        }
        for (RotationRules.Entry e : catalog) if (!met.contains(e.id)) fail("a child without the phone at weekends never met " + e.id);
    }

    /**
     * Trzeci kafel. Lekcja nie przychodzi przed swoją datą nawet za umiejętność. Liczby mają dwie bieżące gry: każda wraca
     * co cztery dni, dopóki dziecko robi postępy, a odłożona ustępuje po trzech swoich dniach. Sylaby są najpierw w każdy
     * dzień czytania, dwanaście razy, a potem na zmianę z drugą grą.
     */
    private static void checkLessons(List<RotationRules.Entry> catalog, Map<String, RotationRules.Entry> byId, String from) {
        Set<String> all = byId.keySet();
        for (int wins : new int[] {5, 2, 0}) {
            RotationRules.State state = new RotationRules.State();
            List<String> numbers = new ArrayList<>();
            List<String> reads = new ArrayList<>();
            for (int i = 0; i < 100; i++) {
                String d = RotationRules.addDays(from, i);
                String id = RotationRules.resolve(catalog, state, d, 3, all).visibleIds.get(2);
                RotationRules.Entry e = byId.get(id);
                if (!e.isLesson() || e.unlockDate.compareTo(d) > 0) fail("no lesson for " + d + ": " + id + " " + e.unlockDate);
                (e.reading ? reads : numbers).add(id);
                if (wins == 0) continue;
                RotationRules.recordPlay(state, id, d);
                state.metaOf(id).turnWins += wins;
            }
            // Pięć plansz na wizytę: 24 plansze to pięć spotkań. Po dwie: tura kończy się po sześciu. Bez postępu po trzech.
            int visits = wins == 5 ? 5 : wins == 2 ? 6 : 3;
            for (int i = 0; i < 2 * visits; i++) {
                if (!numbers.get(i).equals(numbers.get(i % 2)) || numbers.get(0).equals(numbers.get(1))) {
                    fail("two number games should take turns " + visits + " times each: " + numbers);
                }
            }
            for (int i = 2 * visits; i < 2 * visits + 2; i++) {
                if (numbers.subList(0, 2).contains(numbers.get(i))) fail("the next number games never come: " + numbers);
            }
            String order = reads.stream().map(id -> id.equals("pociag-glosek") ? "S" : "-").collect(Collectors.joining());
            int first = wins == 0 ? visits : 12;
            if (!order.matches("S{" + first + "}(--?S)+-*")) fail("syllables " + first + " times in a row, then in turns: " + reads);
        }
    }

    /** Zapis sprzed tur: od pierwszych liczb na zmianę gra, którą dziecko zna najlepiej, i ta, której dotknęło na końcu. */
    private static void checkKnownNumbers(List<RotationRules.Entry> catalog, String from) {
        String known = "waga-z-klockami";
        for (RotationRules.Entry last : catalog) {
            if (!last.isLesson() || last.reading || last.unlockDate.compareTo(from) >= 0 || last.id.equals(known)) continue;
            RotationRules.State state = new RotationRules.State();
            for (int i = 0; i < 9; i++) RotationRules.recordPlay(state, known, RotationRules.addDays(from, -3));
            for (RotationRules.Entry e : catalog) {
                boolean other = e.isLesson() && !e.reading && e.unlockDate.compareTo(from) < 0 && e != last && !e.id.equals(known);
                for (int i = 0; other && i < 4; i++) RotationRules.recordPlay(state, e.id, RotationRules.addDays(from, -2));
            }
            RotationRules.recordPlay(state, last.id, RotationRules.addDays(from, -1));
            Set<String> numbers = new HashSet<>();
            for (int i = 0; i < 4; i++) {
                String d = RotationRules.addDays(from, i);
                String id = RotationRules.resolve(catalog, state, d, 3).visibleIds.get(2);
                if (i % 2 == 1) numbers.add(id);
                for (int n = 0; n < 5; n++) RotationRules.recordPlay(state, "pomoz-robotowi", d);
            }
            if (!numbers.equals(Set.of(known, last.id))) fail("first numbers after the update, last touched " + last.id + ": " + numbers);
        }
    }

    /** Gra raz poznana przed premierą nie zamyka się do swojej daty. Nauka i tak na nią czeka. */
    private static void checkKnownStaysOpen(List<RotationRules.Entry> catalog, String from) {
        for (RotationRules.Entry e : catalog) {
            if (e.unlockDate.compareTo(from) <= 0) continue;
            RotationRules.State state = new RotationRules.State();
            RotationRules.recordPlay(state, e.id, RotationRules.addDays(from, -1));
            List<String> three = RotationRules.resolve(catalog, state, from, 3).visibleIds;
            if (e.id.equals(state.favourite) == e.isLesson() || three.contains(e.id)) {
                fail("yesterday's game before its date: " + e.id + ", shortcut " + state.favourite + three);
            }
        }
    }

    public static void main(String[] args) throws Exception {
        List<RotationRules.Entry> catalog = new ArrayList<>();
        Map<String, RotationRules.Entry> byId = new HashMap<>();
        try (BufferedReader br = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) {
                line = line.trim();
                if (line.isEmpty()) continue;
                String[] parts = line.split("\\|", -1);
                if (parts.length != 7) fail("bad catalog row: " + line);
                Set<String> req = new HashSet<>();
                if (!parts[4].isEmpty()) {
                    for (String r : parts[4].split(",")) {
                        if (!r.isEmpty()) req.add(r);
                    }
                }
                RotationRules.Entry entry = new RotationRules.Entry(
                    parts[0], parts[1], parts[2], parts[3], req, parts[5], Integer.parseInt(parts[6])
                );
                catalog.add(entry);
                byId.put(entry.id, entry);
            }
        }

        if (catalog.size() < 40) {
            fail("expected full real library.json catalog (>=40 games), got " + catalog.size());
        }

        // 1. Dzień startowy: półka spokojna (<= 7 kafelków), gry stage 2+ z przyszłą datą i requiresAny są zamknięte.
        String day1 = "2026-12-19";
        RotationRules.State shelfState = new RotationRules.State();
        Set<String> mastered = new HashSet<>();

        RotationRules.Plan initialPlan = RotationRules.resolve(catalog, shelfState, day1, 7, mastered);
        if (initialPlan.visibleIds.isEmpty() || initialPlan.visibleIds.size() > 7) {
            fail("initial shelf size out of bounds: " + initialPlan.visibleIds.size());
        }
        RotationRules.State later = new RotationRules.State();
        String day = "2027-02-06";
        RotationRules.Plan balanced = RotationRules.resolve(catalog, later, day, 7, mastered);
        Set<String> groups = new HashSet<>();
        for (String id : balanced.visibleIds) groups.add(byId.get(id).group);
        if (balanced.visibleIds.size() != 7 || !groups.containsAll(Set.of("swiat", "matematyka", "logika", "jezyk", "tworczosc"))) {
            fail("shelf lacks a domain: " + balanced.visibleIds);
        }
        if (!balanced.visibleIds.equals(RotationRules.resolve(catalog, later, day, 7, mastered).visibleIds)) {
            fail("shelf changed in the same day");
        }

        // Trzy kafle na prawdziwym katalogu: co drugi dzień wchodzi nowość, w kolejności dat, a do wiosny na półkę
        // trafia każda gra. Wczorajsza zabawa czeka pod skrótem, a gra do czytania wraca co drugi dzień.
        RotationRules.State small = new RotationRules.State();
        Set<String> unseen = new java.util.TreeSet<>(byId.keySet());
        String played = null;
        int reading = 0;
        for (int i = 0; i < 100; i++) {
            String d = RotationRules.addDays(day1, i);
            List<String> three = RotationRules.resolve(catalog, small, d, 3, mastered).visibleIds;
            if (three.size() != 3) fail("small shelf has " + three.size() + " games on " + d);
            String next = catalog.stream().filter(e -> !e.isLesson() && unseen.contains(e.id)).map(e -> e.unlockDate).min(String::compareTo).orElse(d);
            if (!byId.get(three.get(2)).reading && next.compareTo(d) < 0 && !next.equals(byId.get(three.get(0)).unlockDate)) {
                fail("the next new game should open the shelf on " + d + ": " + next + three);
            }
            if (played != null && !(played.equals(small.favourite) && !three.contains(played))) {
                fail("yesterday's game should have the shortcut on " + d + ": " + played + " vs " + small.favourite + three);
            }
            if (three.stream().anyMatch(id -> byId.get(id).reading)) reading++;
            unseen.removeAll(three);
            played = three.get(i % 3);
            RotationRules.recordPlay(small, played, d);
        }
        if (reading < 50) fail("reading was on the small shelf only on " + reading + " of 100 days");
        if (!unseen.isEmpty()) fail("games never reach a small shelf: " + unseen);
        checkSecondMeeting(catalog, "2026-12-24");
        checkKnownNumbers(catalog, "2026-12-24");
        checkKnownStaysOpen(catalog, "2026-12-24");
        checkLessons(catalog, byId, day1);

        // Znajdź w prawdziwym katalogu grę z przyszłą datą odblokowania i wymaganiem requiresAny.
        RotationRules.Entry gatedGame = null;
        String prereqId = null;
        for (RotationRules.Entry e : catalog) {
            if (e.unlockDate != null && e.unlockDate.compareTo(day1) > 0 && !e.requiresAny.isEmpty() && !e.isLesson()) {
                gatedGame = e;
                prereqId = e.requiresAny.iterator().next();
                break;
            }
        }
        if (gatedGame == null || prereqId == null) {
            fail("real library.json missing future-dated learning-gated game with requiresAny");
        }
        if (RotationRules.isUnlocked(gatedGame, shelfState, day1, mastered)) {
            fail("gated game " + gatedGame.id + " should be locked before mastery of " + prereqId);
        }

        // 2. Plansza bez oceny (warsztat, pokaz, rozgrzewka) nie trafia do ocenianych prób.
        MasteryRules.Round round = new MasteryRules.Round();
        for (String mode : List.of("creator", "learn", "explore", "sandbox")) {
            round.start(7, mode, false, true);
            if (round.accept(7, true)) fail("unscored activity " + mode);
        }
        round.start(1, "puzzle", false, false);
        if (round.accept(1, true)) fail("scored:false ignored");
        round.start(7, "puzzle", false, true);
        if (round.accept(6, true) || !round.accept(7, false) || !round.accept(7, true) || round.accept(7, true)) {
            fail("level must match, allow correction after a failed test and close after success");
        }

        // 3. Opanowanie to połowa trasy, a nie kilka pierwszych plansz. Dopiero ono otwiera grę zależną przed jej datą.
        if (MasteryRules.mastered(3, 246) || !MasteryRules.mastered(123, 246)) fail("mastery is half of the route");
        mastered.add(prereqId);
        if (!RotationRules.isUnlocked(gatedGame, shelfState, "2026-12-20", mastered)) {
            fail("mastering " + prereqId + " should unlock " + gatedGame.id + " early before " + gatedGame.unlockDate);
        }

        // 4. Tryb Gościa: izolacja profilu, a pokaz w przerwie nie otwiera ekranu i nie opóźnia bloku dziecka.
        if (!"gosc".equals(ProfileRules.normalizeSlug("Gość"))) {
            fail("Gość slug normalization failed");
        }
        if (ProfileRules.canResetProfile("main") || !ProfileRules.canResetProfile("gosc")) {
            fail("profile reset guard failed");
        }
        long minute = 60_000L;
        SessionMeter meter = new SessionMeter();
        meter.onPaused("kids/Game", 3 * minute); // gra gościa zaczęta przed północą
        meter.onResumed("kids/Game", 480 * minute); // 08:00: gra, potem film do końca 40 minut
        meter.onPaused("kids/Game", 505 * minute);
        meter.onResumed("kids/Video", 505 * minute);
        meter.onStopped("kids/Game", 505 * minute + 400);
        meter.onPaused("kids/Video", 520 * minute + 2000);
        meter.onResumed("kids/Game", 621 * minute); // 10:21–11:05: pokaz, zamknięty sekundę po czasie gościa
        meter.onPaused("kids/Game", 665 * minute + 1000);
        List<long[]> sessions = meter.finish(666 * minute);
        List<long[]> guest = List.of(new long[] {620 * minute, 665 * minute});
        ScreenBlocks pause = new ScreenBlocks(sessions, guest, 666 * minute, 40 * minute, 0);
        if (pause.leftMs() != 0 || pause.breakEndMs() != 671 * minute) {
            fail("guest demo changed the child's break: left=" + pause.leftMs() + " end=" + pause.breakEndMs());
        }
        ScreenBlocks second = new ScreenBlocks(sessions, guest, 671 * minute, 40 * minute, 0);
        if (second.leftMs() != 40 * minute) {
            fail("expected a full second block after the break, got " + second.leftMs());
        }

        System.out.println("OK: KidsE2eFlow catalog=" + catalog.size()
            + " initialShelf=" + initialPlan.visibleIds.size()
            + " earlyUnlock=" + prereqId + "->" + gatedGame.id);
    }
}
