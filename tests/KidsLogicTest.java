package pl.devices.kids;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Function;

/** Testy jednostkowe czystej logiki launchera (uruchamiane przy każdym buildzie w kids/build.sh). */
public class KidsLogicTest {
    private static void assertEq(long exp, long got, String msg) {
        if (exp != got) throw new AssertionError(msg + ": expected=" + exp + " got=" + got);
    }

    private static void assertEq(boolean exp, boolean got, String msg) {
        if (exp != got) throw new AssertionError(msg + ": expected=" + exp + " got=" + got);
    }

    private static long total(List<long[]> sessions) {
        return sessions.stream().mapToLong(s -> s[1] - s[0]).sum();
    }

    public static void main(String[] args) {
        // 1. Przejście A->B tej samej klasy („Następny odcinek”: PAUSED A -> RESUMED B -> STOPPED A)
        SessionMeter m1 = new SessionMeter();
        m1.onResumed("pkg/Video", 1000);
        m1.onPaused("pkg/Video", 11_000);
        m1.onResumed("pkg/Video", 11_200);
        m1.onStopped("pkg/Video", 11_500);
        m1.onPaused("pkg/Video", 41_200);
        m1.onStopped("pkg/Video", 41_500);
        assertEq(40_000L, total(m1.finish(50_000)), "same-class A->B");

        // 2. Trwająca sesja B po spóźnionym STOPPED A
        SessionMeter m2 = new SessionMeter();
        m2.onResumed("pkg/Video", 1000);
        m2.onPaused("pkg/Video", 6000);
        m2.onResumed("pkg/Video", 6100);
        m2.onStopped("pkg/Video", 6400);
        assertEq(25_000L, total(m2.finish(26_100)), "ongoing B after delayed stop A");

        // 3. Nakładanie się dwóch różnych aktywności
        SessionMeter m3 = new SessionMeter();
        m3.onResumed("pkg/A", 1000);
        m3.onResumed("pkg/B", 2000);
        m3.onPaused("pkg/A", 2500);
        m3.onStopped("pkg/A", 2800);
        m3.onPaused("pkg/B", 11_000);
        assertEq(10_000L, total(m3.finish(20_000)), "overlap");

        // 4. Zamknięcie bez PAUSED + shutdown
        SessionMeter m4 = new SessionMeter();
        m4.onResumed("pkg/Game", 1000);
        m4.onStopped("pkg/Game", 9000);
        assertEq(8000L, total(m4.finish(20_000)), "stop without pause");

        SessionMeter m5 = new SessionMeter();
        m5.onResumed("pkg/Game", 1000);
        m5.onShutdown(7000);
        assertEq(6000L, total(m5.finish(99_000)), "shutdown");

        // Zgubiony koniec gry: po szybkim zgaszeniu i zapaleniu ekranu nie przychodzi STOPPED, więc licznik czeka
        // na nie i połyka zamknięcie po awarii. Półka na wierzchu kończy taką sesję, inaczej trwałaby do północy.
        SessionMeter m6 = new SessionMeter();
        m6.onResumed("pkg/Game", 1000);
        m6.onPaused("pkg/Game", 2000);
        m6.onResumed("pkg/Game", 3000);
        m6.onStopped("pkg/Game", 7000);
        m6.onOtherScreen(7500);
        assertEq(5500L, total(m6.finish(99_000)), "lost stop is closed by the shelf");

        // Szybkie stuknięcie na półce: spóźnione STOPPED poprzedniej gry nie przerywa liczenia następnej
        SessionMeter m7 = new SessionMeter();
        m7.onResumed("pkg/Game", 1000);
        m7.onPaused("pkg/Game", 5000);
        m7.onOtherScreen(5100);
        m7.onResumed("pkg/Game", 5300);
        m7.onStopped("pkg/Game", 5500);
        assertEq(14_000L, total(m7.finish(15_300)), "late stop of the previous game");

        // 5. Kolejkowanie odcinków (sequential, unlockPerDay=2)
        List<String> eps = List.of("e1", "e2", "e3");
        Map<String, String> done = new HashMap<>();
        assertEq(true, UnlockRules.isEpisodeUnlocked(eps, 0, "sequential", 2, done, "2026-12-19"), "day1 start e1");
        assertEq(false, UnlockRules.isEpisodeUnlocked(eps, 1, "sequential", 2, done, "2026-12-19"), "day1 start e2 locked");

        done.put("e1", "2026-12-19");
        assertEq(true, UnlockRules.isEpisodeUnlocked(eps, 0, "sequential", 2, done, "2026-12-19"), "day1 e1 rewatch");
        assertEq(true, UnlockRules.isEpisodeUnlocked(eps, 1, "sequential", 2, done, "2026-12-19"), "day1 e2 unlocked");
        assertEq(false, UnlockRules.isEpisodeUnlocked(eps, 2, "sequential", 2, done, "2026-12-19"), "day1 e3 locked");

        done.put("e2", "2026-12-19");
        assertEq(false, UnlockRules.isEpisodeUnlocked(eps, 2, "sequential", 2, done, "2026-12-19"), "day1 quota hit e3 locked");
        assertEq(true, UnlockRules.isEpisodeUnlocked(eps, 2, "sequential", 2, done, "2026-12-20"), "day2 e3 unlocked");
        assertEq(true, UnlockRules.isEpisodeUnlocked(eps, 2, "all", 1, new HashMap<>(), "2026-12-19"), "mode all");

        // 6. Rotacja półki gier (Montessori): limit widocznych, premiery, chowanie nieużywanych i powrót
        List<RotationRules.Entry> cat = List.of(
            new RotationRules.Entry("g1", "logika", "core", "2026-12-19"),
            new RotationRules.Entry("g2", "logika", "core", "2026-12-19"),
            new RotationRules.Entry("g3", "matematyka", "core", "2026-12-19"),
            new RotationRules.Entry("g4", "swiat", "core", "2026-12-19"),
            new RotationRules.Entry("g5", "logika", "core", "2026-12-19"),
            new RotationRules.Entry("g6", "matematyka", "starter", "2026-12-19"),
            new RotationRules.Entry("g7", "swiat", "core", "2026-12-19"),
            new RotationRules.Entry("g8", "logika", "core", "2026-12-19"),
            new RotationRules.Entry("g9", "logika", "core", "2026-12-20"),
            new RotationRules.Entry("g10", "matematyka", "starter", "2026-12-21")
        );
        RotationRules.State st = new RotationRules.State();
        RotationRules.Plan day1 = RotationRules.resolve(cat, st, "2026-12-19", 5);
        assertEq(5L, day1.visibleIds.size(), "cap visible to 5");
        assertEq(true, day1.stateChanged, "day1 creates shelf");
        assertEq(true, "g9".equals(day1.nextLockedId), "next locked is g9");
        assertEq(1L, day1.daysUntilNextLocked, "g9 unlocks tomorrow");

        // Stabilność w tym samym dniu (brak migotania i zbędnego zapisu)
        RotationRules.Plan day1Again = RotationRules.resolve(cat, st, "2026-12-19", 5);
        assertEq(false, day1Again.stateChanged, "same day shelf stays stable");
        assertEq(true, day1.visibleIds.equals(day1Again.visibleIds), "same day ids identical");

        // Dziecko gra w g1 i g3 (aktywne ulubione)
        RotationRules.recordPlay(st, "g1", "2026-12-19");
        RotationRules.recordPlay(st, "g3", "2026-12-19");
        RotationRules.recordPlay(st, "g6", "2026-12-19");
        RotationRules.recordPlay(st, "g6", "2026-12-19");
        RotationRules.recordPlay(st, "g6", "2026-12-19");

        // Dzień 2: g9 wchodzi jako premiera NEW, półka dalej ma maks. 5 gier
        RotationRules.Plan day2 = RotationRules.resolve(cat, st, "2026-12-20", 5);
        assertEq(5L, day2.visibleIds.size(), "day2 still capped to 5");
        assertEq(true, day2.visibleIds.contains("g9"), "day2 premiere g9 appears");
        assertEq(true, RotationRules.BADGE_NEW.equals(day2.badges.get("g9")), "g9 gets NEW badge");
        assertEq(true, day2.visibleIds.contains("g1"), "active favorite g1 stays");
        RotationRules.recordPlay(st, "g1", "2026-12-20");

        // Po 3 dniach bez dotykania g9 i ograniu prostej gry g6: nieużywane gry chowają się na odpoczynek
        String unusedOnDay2 = null;
        for (String id : day2.visibleIds) {
            if (!id.equals("g1") && !id.equals("g3") && !id.equals("g4") && !id.equals("g7")) {
                unusedOnDay2 = id;
                break;
            }
        }
        RotationRules.recordPlay(st, "g1", "2026-12-22");
        RotationRules.recordPlay(st, "g3", "2026-12-22");
        RotationRules.Plan day4 = RotationRules.resolve(cat, st, "2026-12-23", 5);
        assertEq(5L, day4.visibleIds.size(), "day4 capped to 5");
        if (unusedOnDay2 != null) {
            RotationRules.GameMeta m = st.games.get(unusedOnDay2);
            assertEq(true, m != null && m.restUntil != null && m.restUntil.compareTo("2026-12-23") > 0,
                "unused game hides into rest: " + unusedOnDay2);
        }
        // Po zakończeniu okresu odpoczynku (np. +10 dni) schowana gra może wrócić na półkę
        RotationRules.Plan day14 = RotationRules.resolve(cat, st, "2027-01-02", 5);
        assertEq(5L, day14.visibleIds.size(), "day14 still capped to 5");
        assertEq(true, day14.nextLockedId == null, "all premieres unlocked");

        // 7. SpeechText: czyszczenie emoji, zachowanie polskich znaków i deterministyczny klucz MD5
        String cleaned = SpeechText.clean("🎉  Brawo! 💡 Świetny plan ⬅️  ");
        if (!"Brawo! Świetny plan".equals(cleaned)) {
            throw new AssertionError("SpeechText.clean failed: got=[" + cleaned + "]");
        }
        assertEq(true, "pl-PL".equals(SpeechText.normLang(null)), "default pl-PL");
        assertEq(true, "en-US".equals(SpeechText.normLang("en-GB")), "en-GB -> en-US");
        String k1 = SpeechText.clipKey("pl-PL", "🎉 Brawo!  Świetny plan");
        String k2 = SpeechText.clipKey("pl", "brawo! świetny plan");
        assertEq(true, k1.length() == 32 && k1.equals(k2), "clipKey stable across case/emoji/whitespace");
        String kEn = SpeechText.clipKey("en-US", "Brawo! Świetny plan");
        assertEq(true, !k1.equals(kEn), "clipKey distinguishes language");
        assertEq(true, SpeechText.isSafeClipFilename("pl_0123456789abcdef.m4a"), "safe clip filename");
        assertEq(false, SpeechText.isSafeClipFilename("../evil.m4a"), "reject traversal");
        assertEq(false, SpeechText.isSafeClipFilename("sub/clip.m4a"), "reject slash");
        assertEq(false, SpeechText.isSafeClipFilename("clip.html"), "reject non-audio ext");

        // 8. ProfileRules: izolacja Gościa i ochrona głównego profilu
        assertEq(true, "main".equals(ProfileRules.normalizeSlug("Główny")), "normalize main");
        assertEq(true, "main".equals(ProfileRules.normalizeSlug("default")), "normalize default");
        assertEq(true, "gosc".equals(ProfileRules.normalizeSlug("Gość")), "normalize gosc");
        assertEq(true, "gosc".equals(ProfileRules.normalizeSlug("guest")), "normalize guest");
        assertEq(true, "zosia".equals(ProfileRules.normalizeSlug("Zosia!")), "normalize custom");
        assertEq(false, ProfileRules.canResetProfile("main"), "never reset main");
        assertEq(true, ProfileRules.canResetProfile("gosc"), "can reset gosc");
        assertEq(false, ProfileRules.canResetProfile("../etc"), "reject unsafe profile id");
        assertEq(true, "zosia".equals(ProfileRules.restoreTargetAfterGuest("zosia")), "restore prev custom profile");
        assertEq(true, "main".equals(ProfileRules.restoreTargetAfterGuest("gosc")), "never restore guest itself");

        testAudioRotation();
        testMastery();
        testSkillUnlock();
        testFairShelf();
        testPolicyTimesAndLimits();
        testScreenBlocks();
        testBreakAndLastMinutes();
        testSpotlight();
        testStoryAfterPlay();
        testDayCard();
        testPinHash();
        System.out.println("OK: KidsLogicTest");
    }

    /** Półka słuchania: 6 bajek, różne rodzaje, premiery, słuchana bajka zostaje, nieruszane rotują. */
    private static void testAudioRotation() {
        List<RotationRules.Entry> cat = new java.util.ArrayList<>(List.of(
            new RotationRules.Entry("bajkowisko", "bajki", "core", null),
            new RotationRules.Entry("swiat", "swiat", "core", null),
            new RotationRules.Entry("english", "english", "core", null),
            new RotationRules.Entry("tuwim", "wiersze", "core", "2026-12-21"),
            new RotationRules.Entry("dolittle", "powiesci", "core", "2026-12-21"),
            new RotationRules.Entry("zajac", "bajki", "core", "2026-12-21"),
            new RotationRules.Entry("kapturek", "bajki", "core", "2026-12-22")
        ));
        for (int i = 0; i < 8; i++) cat.add(new RotationRules.Entry("basn" + i, "bajki", "core", "2026-12-21"));
        String[] groups = RotationRules.AUDIO_GROUPS;
        int cap = RotationRules.DEFAULT_MAX_VISIBLE_AUDIO;
        RotationRules.State st = new RotationRules.State();

        RotationRules.Plan d1 = RotationRules.resolve(cat, st, "2026-12-21", cap, Set.of(), groups, Set.of());
        assertEq(6L, d1.visibleIds.size(), "audio shelf capped to 6");
        for (String id : List.of("tuwim", "dolittle", "swiat", "english")) {
            assertEq(true, d1.visibleIds.contains(id), "audio shelf shows every kind: " + id);
        }
        assertEq(true, "kapturek".equals(d1.nextLockedId), "next audio premiere is kapturek");

        // Dziecko zaczyna Dolittle (przerywa w połowie) — jutro i pojutrze rozdziały mają czekać na półce.
        RotationRules.recordPlay(st, "dolittle", "2026-12-21");
        RotationRules.Plan d2 = RotationRules.resolve(cat, st, "2026-12-22", cap, Set.of(), groups, Set.of());
        assertEq(true, d2.visibleIds.contains("dolittle"), "half-listened story stays next day");
        assertEq(true, RotationRules.BADGE_NEW.equals(d2.badges.get("kapturek")), "new story premieres with NEW");
        RotationRules.Plan d3 = RotationRules.resolve(cat, st, "2026-12-23", cap, Set.of(), groups, Set.of());
        assertEq(true, d3.visibleIds.contains("dolittle"), "story listened 2 days ago still stays");

        // Bez słuchania półka się zmienia: po kilku dniach pojawiają się bajki, których wcześniej nie było.
        Set<String> seen = new java.util.HashSet<>(d1.visibleIds);
        seen.addAll(d2.visibleIds);
        seen.addAll(d3.visibleIds);
        for (String day : List.of("2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28")) {
            RotationRules.Plan d = RotationRules.resolve(cat, st, day, cap, Set.of(), groups, Set.of());
            assertEq(6L, d.visibleIds.size(), "audio shelf stays full on " + day);
            seen.addAll(d.visibleIds);
        }
        assertEq(true, seen.size() >= 10, "audio rotation shows many stories over a week: " + seen.size());
        // Rozpoczęta bajka spoza pierwszych slotów zostaje mimo dwóch premier i pełnych rodzajów.
        List<RotationRules.Entry> busy = new java.util.ArrayList<>(cat);
        busy.add(new RotationRules.Entry("legendy", "bajki", "core", "2026-12-21"));
        busy.add(new RotationRules.Entry("premiera1", "bajki", "core", "2026-12-29"));
        busy.add(new RotationRules.Entry("premiera2", "bajki", "core", "2026-12-29"));
        RotationRules.State bs = new RotationRules.State();
        RotationRules.resolve(busy, bs, "2026-12-28", cap, Set.of(), groups, Set.of());
        RotationRules.recordPlay(bs, "legendy", "2026-12-28");
        RotationRules.Plan kept = RotationRules.resolve(busy, bs, "2026-12-29", cap, Set.of(), groups, Set.of("legendy"));
        assertEq(true, kept.visibleIds.contains("legendy"), "started story kept despite premieres: " + kept.visibleIds);
        assertEq(true, kept.visibleIds.contains("premiera1") || kept.visibleIds.contains("premiera2"), "premiere still shown");
        RotationRules.GameMeta lm = bs.games.get("legendy");
        assertEq(true, lm.restUntil == null, "started story is not sent to rest");
    }

    private static void testMastery() {
        MasteryRules.State start = new MasteryRules.State(), state = start;
        // Samodzielnie to bez żarówki i z najwyżej jedną pomyłką. Plansza bez oceny (0) nie wchodzi do okna.
        int[][] tries = {{0, 0, 0}, {1, 1, 0}, {1, 0, 0}, {2, 0, 1}, {2, 2, 0}, {3, 1, 0}};
        for (int[] t : tries) state = MasteryRules.record(state, t[0], true, t[1], t[2]);
        assertEq(true, state.recent.equals(List.of(1, 1, 0, 0, 3)), "samodzielne plansze: " + state.recent);
        for (int i = 0; i < 2; i++) state = MasteryRules.record(state, 4, false, 0, 0);
        assertEq(true, state.recent.equals(List.of(1, 0, 0, 3, 0, 0)), "okno sześciu ostatnich prób: " + state.recent);
        assertEq(true, state.recentSummary().contains("2 z 6"), "parent summary shows last six");
        assertEq(true, start.recent.isEmpty() && start.recentSummary().isEmpty(), "previous state unchanged");

        int[][] routes = {{0, 0, 0}, {0, 16, 0}, {3, 300, 0}, {149, 300, 0}, {150, 300, 1}, {7, 15, 0}, {8, 15, 1}, {16, 16, 1}};
        for (int[] r : routes) assertEq(r[2] == 1, MasteryRules.mastered(r[0], r[1]), "opanowane " + r[0] + " z " + r[1]);
    }

    private static void testSkillUnlock() {
        String today = "2026-12-19";
        List<RotationRules.Entry> games = List.of(
            new RotationRules.Entry("a", "logika", "core", null),
            new RotationRules.Entry("b", "swiat", "core", null),
            new RotationRules.Entry("c", "matematyka", "core", null),
            new RotationRules.Entry("d", "jezyk", "core", null),
            new RotationRules.Entry("e", "tworczosc", "core", null),
            new RotationRules.Entry("next", "logika", "core", "2026-12-23", Set.of("a", "b")),
            new RotationRules.Entry("later", "logika", "core", "2026-12-24")
        );
        RotationRules.State shelf = new RotationRules.State();
        RotationRules.Plan locked = RotationRules.resolve(games, shelf, today, 5);
        assertEq(true, "next".equals(locked.nextLockedId), "date-only compatibility");
        assertEq(false, RotationRules.resolve(games, shelf, today, 5, Set.of("c")).visibleIds.contains("next"),
            "unrelated skill does not unlock");
        RotationRules.Plan opened = RotationRules.resolve(games, shelf, today, 5, Set.of("b"));
        assertEq(true, opened.visibleIds.contains("next"), "any matching skill unlocks on a full shelf");
        assertEq(true, "later".equals(opened.nextLockedId), "skill premiere removed from locked queue");
        assertEq(false, RotationRules.resolve(games, shelf, today, 5, Set.of("b")).stateChanged,
            "early premiere stable on same day");
        assertEq(false, RotationRules.resolve(games, shelf, today, 5).visibleIds.contains("next"),
            "cached shelf cannot bypass skill requirement");
        assertEq(true, RotationRules.resolve(games, shelf, "2026-12-23", 5).visibleIds.contains("next"),
            "date alone still unlocks");

        // Dawniej premiera za umiejętność w trakcie zabawy tasowała całą półkę.
        // Teraz dochodzi do półki, a miejsce oddaje gra nieruszana dziś.
        RotationRules.State day = new RotationRules.State();
        List<String> morning = RotationRules.resolve(games, day, today, 5).visibleIds;
        for (String id : List.of("a", "c")) RotationRules.recordPlay(day, id, today);
        List<String> noon = RotationRules.resolve(games, day, today, 5, Set.of("b")).visibleIds;
        assertEq(true, noon.containsAll(List.of("next", "a", "c")) && noon.size() == 5,
            "same-day premiere keeps games played today: " + morning + " -> " + noon);
        RotationRules.State three = new RotationRules.State();
        List<String> calm = RotationRules.resolve(games, three, today, 3).visibleIds;
        RotationRules.recordPlay(three, calm.get(0), today);
        assertEq(false, RotationRules.resolve(games, three, today, 3, Set.of("b")).stateChanged,
            "a game earned today waits until tomorrow on a small shelf");

        // Dawna, niegrana premiera nie zajmuje miejsca gry, w którą dziecko dziś grało.
        List<RotationRules.Entry> wide = List.of(
            new RotationRules.Entry("a", "logika", "core", null),
            new RotationRules.Entry("b", "swiat", "core", null),
            new RotationRules.Entry("c", "matematyka", "core", null),
            new RotationRules.Entry("d", "jezyk", "core", null),
            new RotationRules.Entry("e", "tworczosc", "core", null),
            new RotationRules.Entry("p", "logika", "core", today),
            new RotationRules.Entry("next", "logika", "core", "2026-12-23", Set.of("a"))
        );
        RotationRules.State busy = new RotationRules.State();
        List<String> before = RotationRules.resolve(wide, busy, today, 6).visibleIds;
        for (String id : List.of("a", "b", "c", "d", "e")) RotationRules.recordPlay(busy, id, today);
        List<String> after = RotationRules.resolve(wide, busy, today, 6, Set.of("a")).visibleIds;
        assertEq(true, after.containsAll(List.of("next", "a", "b", "c", "d", "e")) && !after.contains("p"),
            "unplayed earlier premiere yields to games played today: " + before + " -> " + after);
    }

    /** Półka nie gubi gier, zaczyna od najbliższej premiery i nie chowa ulubionej po dniach bez telefonu. */
    private static void testFairShelf() {
        // Gra zdjęta w ciągu dnia nie ma daty odpoczynku. Dawniej przegrywała z każdą, która ją miała.
        String[] groups = {"swiat", "matematyka", "logika", "jezyk", "tworczosc"};
        List<RotationRules.Entry> many = new java.util.ArrayList<>();
        RotationRules.State st = new RotationRules.State();
        for (int i = 0; i < 24; i++) {
            many.add(new RotationRules.Entry("g" + i, groups[i % 5], "core", "2026-12-01"));
            if (i >= 12) st.metaOf("g" + i).restUntil = "2026-12-20";
        }
        Set<String> unseen = new java.util.TreeSet<>();
        for (RotationRules.Entry e : many) unseen.add(e.id);
        for (int i = 0; i < 56; i++) {
            String day = RotationRules.addDays("2026-12-23", i);
            List<String> shelf = RotationRules.resolve(many, st, day, 7).visibleIds;
            unseen.removeAll(shelf);
            for (String id : shelf.subList(0, 3)) RotationRules.recordPlay(st, id, day);
        }
        assertEq(true, unseen.isEmpty(), "every unlocked game reaches the shelf within 8 weeks, missing " + unseen);

        List<RotationRules.Entry> early = new java.util.ArrayList<>();
        for (String id : List.of("a", "b", "c", "d", "e")) early.add(new RotationRules.Entry(id, "logika", "core", null));
        early.add(new RotationRules.Entry("za5dni", "swiat", "core", "2026-12-28", Set.of("a")));
        early.add(new RotationRules.Entry("za10dni", "swiat", "core", "2027-01-02", Set.of("a")));
        early.add(new RotationRules.Entry("za40dni", "swiat", "core", "2027-02-01", Set.of("a")));
        List<String> first = RotationRules.resolve(early, new RotationRules.State(), "2026-12-23", 7, Set.of("a")).visibleIds;
        assertEq(true, first.containsAll(List.of("za5dni", "za10dni")) && !first.contains("za40dni"),
            "a mastered skill opens the nearest premieres first: " + first);

        // Gra otwarta umiejętnością za wcześnie i porzucona nie wraca przed swoją datą, a w swoim dniu ma premierę.
        List<RotationRules.Entry> tooSoon = new java.util.ArrayList<>(many);
        tooSoon.add(new RotationRules.Entry("trudna", "logika", "core", "2027-01-20", Set.of("a")));
        RotationRules.State left = new RotationRules.State();
        RotationRules.recordPlay(left, "trudna", "2026-12-20");
        left.metaOf("trudna").restUntil = "2026-12-24";
        for (int i = 0; i < 28; i++) {
            String day = RotationRules.addDays("2026-12-23", i);
            List<String> shelf = RotationRules.resolve(tooSoon, left, day, 7, Set.of("a")).visibleIds;
            assertEq(false, shelf.contains("trudna"), "a game left before its date comes back too early: " + day);
            for (String id : shelf.subList(0, 3)) RotationRules.recordPlay(left, id, day);
        }
        RotationRules.Plan its = RotationRules.resolve(tooSoon, left, "2027-01-20", 7, Set.of("a"));
        assertEq(true, its.visibleIds.contains("trudna") && its.badges.containsKey("trudna"), "the date gives the left game a second premiere");

        RotationRules.State friday = new RotationRules.State();
        String favourite = RotationRules.resolve(many, friday, "2026-12-25", 7).visibleIds.get(0);
        RotationRules.recordPlay(friday, favourite, "2026-12-25");
        List<String> monday = RotationRules.resolve(many, friday, "2026-12-28", 7).visibleIds;
        assertEq(true, monday.contains(favourite), "Friday's game waits after a weekend without the phone: " + monday);
        List<String> tuesday = RotationRules.resolve(many, friday, "2026-12-29", 7).visibleIds;
        assertEq(true, tuesday.contains(favourite), "one day without playing it is not three: " + tuesday);
        List<String> wednesday = RotationRules.resolve(many, friday, "2026-12-30", 7).visibleIds;
        assertEq(false, wednesday.contains(favourite), "after three days with the phone the unplayed game rests: " + wednesday);

        // Przy 3 slotach wszystkie 5 dziedzin (w tym język i twórczość) rotują na półce w ciągu kilku dni.
        RotationRules.State compact = new RotationRules.State();
        Set<String> seenGroups = new java.util.HashSet<>();
        java.util.Map<String, String> groupOf = new java.util.HashMap<>();
        for (RotationRules.Entry e : many) groupOf.put(e.id, e.group);
        for (int i = 0; i < 10; i++) {
            String day = RotationRules.addDays("2026-12-23", i);
            List<String> shelf3 = RotationRules.resolve(many, compact, day, 3).visibleIds;
            assertEq(3L, shelf3.size(), "compact shelf capped to 3 on " + day);
            for (String id : shelf3) seenGroups.add(groupOf.get(id));
        }
        assertEq(5L, seenGroups.size(), "all 5 domains appear on a 3-game shelf within 10 days: " + seenGroups);

        // Dziecko co dzień długo gra w jedną grę i zagląda do drugiej. Ta pierwsza ma nazajutrz skrót na ekranie głównym,
        // a czytanie wraca co drugi dzień. Tak samo nowość: nazajutrz stoi jeszcze raz, a obok niej zawsze jest stary znajomy.
        many.add(new RotationRules.Entry("premiera", "swiat", "core", "2026-12-28"));
        many.add(new RotationRules.Entry("sylaby", "swiat", "core", null, Set.of(), "czytanie", 1));
        many.add(new RotationRules.Entry("zdania", "swiat", "core", null, Set.of(), "czytanie", 2));
        for (RotationRules.Entry e : many) groupOf.put(e.id, e.group);
        RotationRules.State small = new RotationRules.State();
        for (int n = 0; n < 9; n++) RotationRules.recordPlay(small, "g2", "2026-12-22");
        Set<String> notShown = new java.util.TreeSet<>(groupOf.keySet());
        String absorbing = "g2";
        String debut = null;
        String friend = null;
        int promised = -1;
        String gift = null;
        int reading = 0;
        int numbers = 0;
        for (int i = 0; i < 84; i++) {
            String day = RotationRules.addDays("2026-12-23", i);
            RotationRules.Plan plan = RotationRules.resolve(many, small, day, 3);
            List<String> shelf3 = new java.util.ArrayList<>(plan.visibleIds);
            String front = shelf3.get(0);
            boolean fresh = notShown.contains(front);
            if (i > 1) {
                assertEq(false, fresh && debut != null, "two new games in a row on " + day + ": " + debut + ", " + front);
                assertEq(true, debut == null || shelf3.contains(debut) || absorbing.equals(debut), "a new game stays for two days: " + day + debut + shelf3);
                assertEq(true, small.games.get(shelf3.get(1)).sessions >= RotationRules.FAMILIAR_SESSIONS, "an old friend every day: " + day + shelf3);
            }
            if (promised == i) assertEq(true, front.equals(gift), "the gift promised " + gift + " on " + day + ": " + shelf3);
            if (i > 7) assertEq(false, shelf3.get(1).equals(friend), "the same old friend two days in a row: " + day + shelf3);
            friend = shelf3.get(1);
            gift = plan.nextLockedId;
            promised = gift == null ? -1 : i + plan.daysUntilNextLocked;
            debut = fresh ? front : null;
            notShown.removeAll(shelf3);
            assertEq(3L, new java.util.HashSet<>(shelf3).size(), "three different games on " + day + shelf3);
            assertEq(true, absorbing.equals(small.favourite) && !shelf3.contains(absorbing),
                "yesterday's most opened game has the shortcut, not a tile: " + day + absorbing + small.favourite + shelf3);
            if (shelf3.contains("sylaby") || shelf3.contains("zdania")) reading++;
            for (String id : shelf3) if ("matematyka".equals(groupOf.get(id))) { numbers++; break; }
            // Co trzy dni wciąga coś innego.
            absorbing = shelf3.get(i / 3 % 3);
            for (int n = 0; n < 4; n++) RotationRules.recordPlay(small, absorbing, day);
            RotationRules.recordPlay(small, shelf3.get((i / 3 + 1) % 3), day);
            assertEq(false, RotationRules.resolve(many, small, day, 3).stateChanged, "a small shelf rests during the day " + day);
        }
        assertEq(true, notShown.isEmpty(), "every game reaches a 3-game shelf within 12 weeks, missing " + notShown);

        // Wczoraj: przebój, dobrze znana gra i całkiem nowa. Pierwszy kafel to drugie spotkanie z nową, a środkowy znajoma.
        RotationRules.State meet = new RotationRules.State();
        for (String day : List.of("2026-12-20", "2026-12-21", "2026-12-22", "2026-12-22")) RotationRules.recordPlay(meet, "g5", day);
        for (int n = 0; n < 5; n++) RotationRules.recordPlay(meet, "g2", "2026-12-22");
        RotationRules.recordPlay(meet, "g7", "2026-12-22");
        List<String> met = RotationRules.resolve(many, meet, "2026-12-23", 3).visibleIds;
        assertEq(true, "g7".equals(met.get(0)) && "g5".equals(met.get(1)), "the game met yesterday, then an old friend: " + met);

        // Zegar telefonu cofnięty przed wszystkie premiery: półka jest pusta, ale ekran główny działa.
        RotationRules.Plan empty = RotationRules.resolve(List.of(new RotationRules.Entry("g", "logika", "core", "2026-12-19")),
            new RotationRules.State(), "2026-12-01", 3);
        assertEq(true, empty.visibleIds.isEmpty() && !empty.stateChanged, "an empty shelf changes nothing");

        // Dzień samego słuchania nie zabiera przeboju.
        RotationRules.State quiet = new RotationRules.State();
        String hit = RotationRules.resolve(many, quiet, "2026-12-23", 3).visibleIds.get(0);
        RotationRules.recordPlay(quiet, hit, "2026-12-23");
        for (String day : List.of("2026-12-24", "2026-12-25")) {
            RotationRules.resolve(many, quiet, day, 3);
            assertEq(true, hit.equals(quiet.favourite), "the shortcut survives a day of listening: " + day + quiet.favourite);
        }
        assertEq(true, reading >= 42 && numbers >= 41, "reading and numbers take turns: " + reading + ", " + numbers);
    }

    private static void assertRejected(Runnable action, String msg) {
        try {
            action.run();
        } catch (IllegalArgumentException expected) {
            return;
        }
        throw new AssertionError(msg + ": expected rejection");
    }

    private static void testPolicyTimesAndLimits() {
        assertEq(0, PolicyRules.parseMinutes("00:00"), "midnight");
        assertEq(420, PolicyRules.parseMinutes("07:00"), "07:00");
        assertEq(1170, PolicyRules.parseMinutes("19:30"), "19:30");
        assertEq(1439, PolicyRules.parseMinutes("23:59"), "23:59");
        for (String bad : new String[] {null, "", "24:00", "7:00", "12:60", "-1:00", "07:00 "}) {
            assertRejected(() -> PolicyRules.parseMinutes(bad), "time " + bad);
        }

        assertEq(true, "19:30".equals(PolicyRules.formatMinutes(1170)), "format 19:30");
        assertEq(1170, PolicyRules.closeMinutes(1170, false), "bez przedłużenia koniec o 19:30");
        assertEq(1200, PolicyRules.closeMinutes(1170, true), "po przedłużeniu koniec o 20:00");
        assertEq(1260, PolicyRules.closeMinutes(1260, true), "przedłużenie nie skraca późniejszego końca");

        PolicyRules.validateLimits(45, 420, 1170);
        PolicyRules.validateLimits(0, 0, 1439);
        PolicyRules.validateLimits(1440, 60, 120);
        int[][] rejected = {
            {-1, 420, 1170}, {1441, 420, 1170},
            {45, 420, 420}, {45, 1170, 420}, // puste i odwrócone okno (19:30..07:00)
            {45, 1200, 1170}, // samo from=20:00 przy zapisanym to=19:30
            {45, -1, 1170}, {45, 420, 1440},
        };
        for (int[] r : rejected) {
            assertRejected(() -> PolicyRules.validateLimits(r[0], r[1], r[2]), "limits " + List.of(r[0], r[1], r[2]));
        }
    }

    private static long clock(String hhmm) {
        return PolicyRules.parseMinutes(hhmm) * 60_000L;
    }

    /** Odcinek od podanej godziny przez tyle minut i sekund. */
    private static long[] use(String from, int minutes, int seconds) {
        return new long[] {clock(from), clock(from) + (minutes * 60L + seconds) * 1000};
    }

    /** Bloki po 40 min: ile sekund zostało i o której kończy się przerwa („-” = przerwa nie trwa). */
    private static void assertScreen(String now, int bonusMin, List<long[]> sessions, List<long[]> visits,
                                     long leftSec, String breakEnd, String msg) {
        ScreenBlocks b = new ScreenBlocks(sessions, visits, clock(now), 40 * 60_000L, bonusMin * 60_000L);
        assertEq(leftSec, b.leftMs() / 1000, msg + " (zostało)");
        assertEq("-".equals(breakEnd) ? 0 : clock(breakEnd), b.breakEndMs(), msg + " (koniec przerwy)");
    }

    private static void assertScreen(String now, int bonusMin, List<long[]> sessions,
                                     long leftMin, String breakEnd, String msg) {
        assertScreen(now, bonusMin, sessions, List.of(), leftMin * 60, breakEnd, msg);
    }

    private static void testScreenBlocks() {
        // 40 min → przerwa 2,5 h → pełne 40 min → koniec dnia. Gra zamyka się 2 s po limicie.
        long[] first = use("08:00", 40, 2);
        long[] second = use("12:00", 40, 2);
        assertScreen("07:00", 0, List.of(), 40, "-", "rano czeka cały blok");
        assertScreen("08:25", 0, List.of(use("08:00", 25, 0)), 15, "-", "w trakcie pierwszego bloku");
        assertScreen("08:41", 0, List.of(first), 0, "11:11", "po 40 min zaczyna się przerwa");
        assertScreen("11:10", 0, List.of(first), 0, "11:11", "przerwa trwa co najmniej 2,5 h");
        assertScreen("11:11", 0, List.of(first), 40, "-", "po przerwie jest pełny drugi blok");
        assertScreen("18:00", 0, List.of(first), 40, "-", "drugi blok czeka do końca dnia");
        assertScreen("12:41", 0, List.of(first, second), 0, "-", "po drugim bloku koniec na dziś");
        assertScreen("19:00", 0, List.of(first, second), 0, "-", "kolejna przerwa nie otwiera trzeciego bloku");

        // Blok na raty: krótka przerwa niczego nie odnawia.
        List<long[]> parts = List.of(use("08:00", 20, 0), use("10:00", 20, 0));
        assertScreen("09:30", 0, parts.subList(0, 1), 20, "-", "krótka przerwa zostawia resztę bloku");
        assertScreen("10:30", 0, parts, 0, "12:50", "przerwa liczy się od końca drugiej raty");

        // Dziecko samo kończy wcześniej: jego przerwa też się liczy, a minuty nie przepadają.
        List<long[]> early = List.of(use("07:30", 15, 0), use("16:30", 40, 0));
        assertScreen("16:30", 0, early.subList(0, 1), 40, "-", "po długiej przerwie pełny blok, nie reszta 25 min");
        assertScreen("17:15", 0, early, 0, "19:40", "zostało 25 min, więc trwa przerwa");
        assertScreen("19:40", 0, early, 25, "-", "niewykorzystane minuty zostają w puli dnia");
        List<long[]> warned = List.of(use("08:00", 37, 0), second);
        assertScreen("09:00", 0, warned.subList(0, 1), 3, "-", "reszta bloku po ostrzeżeniu lektora");
        assertScreen("12:41", 0, warned, 0, "-", "3 min reszty nie otwierają kolejnego bloku");

        // +15 od rodzica: w bloku, w przerwie, w drugim bloku i po wszystkim.
        assertScreen("08:25", 15, List.of(use("08:00", 25, 0)), 30, "-", "bonus wydłuża trwający blok");
        long[] morning = use("08:00", 40, 0);
        assertScreen("10:00", 15, List.of(morning), 15, "-", "bonus otwiera ekran w przerwie");
        List<long[]> extended = List.of(morning, use("10:00", 15, 0));
        assertScreen("10:16", 15, extended, 0, "12:45", "po bonusie przerwa liczy się od nowa");
        assertScreen("12:45", 15, extended, 40, "-", "bonus z przerwy nie skraca drugiego bloku");
        assertScreen("12:20", 15, List.of(morning, use("12:00", 20, 0)), 35, "-", "bonus w drugim bloku go nie zamyka");
        List<long[]> both = List.of(morning, use("12:00", 40, 0));
        assertScreen("12:41", 15, both, 15, "-", "bonus po drugim bloku");
        assertScreen("18:00", 15, both, 15, "-", "bonus wieczorem");
        assertScreen("08:25", -10, List.of(use("08:00", 25, 0)), 5, "-", "odjęte minuty");

        // Gość w przerwie: jego gra kończy się sekundę po jego czasie i nie rusza bloków dziecka.
        List<long[]> visit = List.of(new long[] {clock("10:20"), clock("11:05")});
        List<long[]> withGuest = List.of(first, use("10:21", 10, 0), use("10:40", 25, 1));
        assertScreen("11:06", 0, withGuest, visit, 0, "11:11", "pokaz gościa nie otwiera ekranu ani nie wydłuża przerwy");
        assertScreen("11:11", 0, withGuest, visit, 40 * 60, "-", "drugi blok po pokazie jest pełny");
        List<long[]> guestInside = List.of(use("10:00", 15, 0), use("10:21", 44, 0));
        assertScreen("11:06", 0, guestInside, visit, 25 * 60, "-", "pokaz w środku bloku");

        // Limit 0 wyłącza ekran bez obietnicy powrotu; krótkie limity dalej dają dwa bloki.
        ScreenBlocks off = new ScreenBlocks(List.of(), List.of(), clock("10:00"), 0, 0);
        assertEq(0, off.leftMs() + off.breakEndMs(), "limit 0");
        ScreenBlocks tiny = new ScreenBlocks(List.of(use("08:00", 1, 2)), List.of(), clock("10:32"), 60_000L, 0);
        assertEq(60_000L, tiny.leftMs(), "drugi blok przy limicie 1 min");

        // Lektor ostrzega osobno w każdym bloku i po bonusie, a pasek czasu zna długość bloku.
        ScreenBlocks before = new ScreenBlocks(List.of(first), List.of(), clock("08:41"), 40 * 60_000L, 0);
        ScreenBlocks after = new ScreenBlocks(List.of(first), List.of(), clock("11:11"), 40 * 60_000L, 0);
        ScreenBlocks bonus = new ScreenBlocks(List.of(first), List.of(), clock("08:41"), 40 * 60_000L, 15 * 60_000L);
        assertEq(3, Set.of(before.tag(), after.tag(), bonus.tag()).size(), "znacznik ostrzeżenia");
        assertEq(40 * 60_000L, after.lengthMs(), "długość nowego bloku");
        assertEq(55 * 60_000L, bonus.lengthMs(), "długość bloku z bonusem");
    }

    /** Pasek przerwy rośnie do powrotu gier, a zdanie o pięciu minutach pada tylko wtedy, gdy jest prawdziwe. */
    private static void testBreakAndLastMinutes() {
        long end = clock("11:11");
        assertEq(0, Math.round(100 * ScreenBlocks.restedPart(end, clock("08:41"))), "początek przerwy");
        assertEq(50, Math.round(100 * ScreenBlocks.restedPart(end, clock("09:56"))), "połowa przerwy");
        assertEq(100, Math.round(100 * ScreenBlocks.restedPart(end, end)), "koniec przerwy");
        assertEq(0, Math.round(100 * ScreenBlocks.restedPart(end, clock("08:00"))), "przerwa wydłużona do pełnej minuty");

        for (int sec : new int[] {300, 298, 241}) {
            assertEq(true, ScreenBlocks.aboutFiveMinutes(sec * 1000L), "zostało około pięciu minut: " + sec + " s");
        }
        for (int sec : new int[] {302, 240, 120, 43, 0}) {
            assertEq(false, ScreenBlocks.aboutFiveMinutes(sec * 1000L), "zdanie o pięciu minutach byłoby nieprawdą: " + sec + " s");
        }
    }

    private static void testSpotlight() {
        List<String> shelf = List.of("autka", "robot", "statek", "nowa");
        RotationRules.State st = new RotationRules.State();
        RotationRules.recordPlay(st, "robot", "2026-12-20");
        RotationRules.recordPlay(st, "statek", "2026-12-18");
        RotationRules.recordPlay(st, "autka", "2026-12-23");
        assertEq(true, "nowa".equals(RotationRules.spotlight(shelf, st, "autka")), "najpierw gra, której dziecko jeszcze nie widziało");
        RotationRules.recordPlay(st, "nowa", "2026-12-23");
        assertEq(true, "statek".equals(RotationRules.spotlight(shelf, st, "nowa")), "potem odłożona najdawniej");
        assertEq(true, "robot".equals(RotationRules.spotlight(shelf, st, "statek")), "ostatnio grana ma już własny skrót");
        assertEq(true, RotationRules.spotlight(List.of("autka"), st, "autka") == null, "bez powtarzania skrótu");
    }

    private static void testStoryAfterPlay() {
        Map<String, String> stories = Map.of("robot", "o-robocie", "waga", "o-wadze", "statek", "o-statku");
        RotationRules.State st = new RotationRules.State();
        assertEq(true, RotationRules.storyAfterPlay(stories, st, null, Set.of(), "2026-12-23") == null, "bez zabawy nie ma historii");
        RotationRules.recordPlay(st, "statek", "2026-12-22");
        RotationRules.recordPlay(st, "autka", "2026-12-23");
        assertEq(true, RotationRules.storyAfterPlay(stories, st, "autka", Set.of(), "2026-12-23") == null, "wczorajsza gra i gra bez wyprawy nic nie dają");
        RotationRules.recordPlay(st, "robot", "2026-12-23");
        RotationRules.recordPlay(st, "waga", "2026-12-23");
        assertEq(true, "o-wadze".equals(RotationRules.storyAfterPlay(stories, st, "waga", Set.of(), "2026-12-23")), "najpierw historia do ostatniej gry");
        assertEq(true, "o-robocie".equals(RotationRules.storyAfterPlay(stories, st, "waga", Set.of("o-wadze"), "2026-12-23")), "wysłuchana ustępuje następnej");
        assertEq(true, RotationRules.storyAfterPlay(stories, st, "waga", Set.of("o-wadze", "o-robocie"), "2026-12-23") == null, "wszystkie wysłuchane");
    }

    private static void tryBoard(DayCard day, String id, String title, int level, boolean solved) {
        day.opened(id);
        day.board(id, title, level, solved, true);
    }

    private static void testDayCard() {
        DayCard none = new DayCard();
        String monday = "2026-12-21", today = "2026-12-23";
        TreeMap<String, DayCard> week = new TreeMap<>(Map.of(today, none));
        Map<String, int[]> course = new HashMap<>();
        Function<String, String> lesson = id -> Map.of("waga", "Liczby", "sylaby", "Czytanie", "zegar", "Liczby").get(id);
        Function<String, List<String>> weak = id -> id.equals("sylaby") ? List.of("RY", "ŻA", "KO", "MY", "BU", "ŁO", "SO") : List.of();
        for (TreeMap<String, DayCard> empty : List.of(week, new TreeMap<String, DayCard>())) {
            assertEq(true, DayCard.latest(empty) == null
                && DayCard.text(empty, today, course, lesson, weak).equals("Dziś nie było jeszcze żadnej gry."), "pusty tydzień");
        }

        DayCard day = new DayCard();
        day.played("autka", "Autka", 600);
        day.played("autka", "Autka", 480);
        for (int level : new int[] {3, 4, 4, 5}) tryBoard(day, "autka", "Autka", level, true);
        day.played("waga", "Waga", 400);
        tryBoard(day, "waga", "Waga", 1, true);
        for (int i = 0; i < 3; i++) tryBoard(day, "waga", "Waga", 5, false);
        day.opened("waga");
        day.left("waga", "Waga", 5, 40);
        // Dwie porażki, wygrana i znów dwie: to nauka, a nie utknięcie.
        day.played("robot", "Robot", 90);
        for (boolean ok : new boolean[] {false, false, true, false, false}) tryBoard(day, "robot", "Robot", 7, ok);
        for (int i = 0; i < 3; i++) { day.opened("robot"); day.left("robot", "Robot", 8, 6); } // samo zajrzenie na planszę
        // Most sprawdzony cztery razy podczas jednego podejścia i porzucony. Rozgrzewka bez oceny. To nie utknięcie.
        day.opened("robot");
        for (int i = 0; i < 4; i++) day.board("robot", "Robot", 9, false, true);
        day.left("robot", "Robot", 9, 60);
        for (int i = 0; i < 4; i++) { day.opened("robot"); day.board("robot", "Robot", 1, false, false); }
        day.played("sudoku", "Sudoku", 7);
        day.listened(1890);
        assertEq(true, "waga".equals(day.togetherId()), "razem najlepiej tam, gdzie dziecko utknęło: " + day.togetherId());
        week.put(today, day);
        course.put("autka", new int[] {62, 300});
        course.put("waga", new int[] {23, 80});
        String text = DayCard.text(week, today, course, lesson, weak);
        String played = String.join("\n",
            "• Autka: 18 min, 3 plansze, razem 62 z 300",
            "• Waga: 7 min, 1 plansza, razem 23 z 80",
            "• Robot: 2 min, 1 plansza",
            "",
            "Gdzie utknęło",
            "• Waga: 4 próby jednej planszy",
            "",
            "Ostatnie 7 dni",
            "• Czytanie: ");
        assertEq(true, text.equals("Słuchanie: 31 min\n\nW co grało dziecko\n" + played + "jeszcze nie\n• Liczby: 1 dzień, Waga 23 z 80"),
            "karta dnia:\n" + text);

        // Lekcje z całego tygodnia: liczy się dzień, nie wejście, a z gier zostają dwie ostatnio otwarte.
        DayCard first = new DayCard(), second = new DayCard();
        for (String id : new String[] {"sylaby", "zegar", "waga"}) first.played(id, id, 100);
        for (String id : new String[] {"sylaby", "sylaby", "policz"}) second.played(id, id, 100);
        second.played("zegar", "zegar", 5); // samo zajrzenie
        week.put(monday, first);
        week.put("2026-12-22", second);
        course.put("sylaby", new int[] {8, 202, 1});
        text = DayCard.text(week, today, course, lesson, weak);
        assertEq(true, text.endsWith("• Czytanie: 2 dni, sylaby 8 z 202, w tym przeczytane: 1\n"
            + "  Do przeczytania z kartki: RY, ŻA, KO, MY, BU, ŁO i jeszcze 1\n• Liczby: 2 dni, zegar, Waga 23 z 80"), "tydzień lekcji:\n" + text);

        // Rano nie ma jeszcze dzisiejszej gry: karta pokazuje ostatni dzień, w którym dziecko grało.
        week.put("2026-12-24", new DayCard());
        text = DayCard.text(week, "2026-12-24", course, lesson, weak);
        assertEq(true, DayCard.latest(week) == day && text.startsWith("Dziś nie było jeszcze żadnej gry.\n\nW co grało dziecko 23.12\n" + played),
            "poranna karta:\n" + text);
        week.keySet().removeIf(d -> !d.equals(today));

        for (int i = 0; i < 6; i++) day.played("inna" + i, "Inna", 60 + i);
        for (int tries : new int[] {3, 7}) {
            for (int i = 0; i < tries; i++) tryBoard(day, "inna" + tries % 6, "Trudna" + tries, 2, false);
        }
        text = DayCard.text(week, today, course, lesson, weak);
        assertEq(true, text.contains("• i jeszcze 5 gier") && text.contains("• Inna: 7 prób jednej planszy\n• Waga: 4 próby jednej planszy\n\nOstatnie"),
            "długi dzień mieści się na karcie, a utknięcia idą od największego:\n" + text);

        DayCard calm = new DayCard();
        calm.played("krotka", "Krótka", 60);
        calm.played("dluga", "Długa", 900);
        assertEq(true, "dluga".equals(calm.togetherId()), "bez utknięcia razem do najdłużej granej");
        String[] forms = {"plansza", "plansze", "plansz"};
        int[][] cases = {{1, 0}, {2, 1}, {4, 1}, {5, 2}, {12, 2}, {14, 2}, {22, 1}, {25, 2}, {112, 2}};
        for (int[] c : cases) {
            assertEq(true, DayCard.plural(c[0], forms[0], forms[1], forms[2]).equals(forms[c[1]]), "odmiana " + c[0]);
        }
    }

    private static void testPinHash() {
        String first = PolicyRules.hashPin("1234");
        String second = PolicyRules.hashPin("1234");
        assertEq(false, first.equals(second), "random salt");
        for (String stored : List.of(first, second)) {
            assertEq(true, stored.matches("pbkdf2:v1:120000:[0-9a-f]{32}:[0-9a-f]{64}"), "stored format");
            assertEq(true, PolicyRules.verifyPin("1234", stored), "correct PIN");
            assertEq(false, PolicyRules.verifyPin("1235", stored), "wrong PIN");
            assertEq(false, PolicyRules.needsPinRehash(stored), "current hash stays");
        }

        // Wzorce policzone niezależnie (Python hashlib): PIN zapisany przez starszą wersję musi dalej działać.
        String legacy = "a48262d539a8e1033e21b97049a2c29fa48fe4840544a8e89dbe4c3cb620b8e1";
        String fewerIterations = "pbkdf2:v1:1000:000102030405060708090a0b0c0d0e0f:"
            + "2240ea2a22754a3c4610356ef8e4d7acf25af2ac3d2d11866de97a8b7812c52c";
        for (String stored : List.of(legacy, fewerIterations)) {
            assertEq(true, PolicyRules.verifyPin("1234", stored), "older hash accepted");
            assertEq(false, PolicyRules.verifyPin("4321", stored), "older hash rejects wrong PIN");
            assertEq(true, PolicyRules.needsPinRehash(stored), "older hash upgraded");
        }

        String[] broken = {
            null, "", "1234", legacy.substring(1), "z" + legacy.substring(1), "pbkdf2:v1:", "pbkdf2:v1:::",
            first.substring(0, first.length() - 1), first + "0", first.replace(":v1:", ":v2:"),
            first.replace(":120000:", ":0:"), first.replace(":120000:", ":-1:"),
            first.replace(":120000:", ":99999999999:"),
        };
        for (String stored : broken) {
            assertEq(false, PolicyRules.verifyPin("1234", stored), "broken stored hash " + stored);
            assertEq(false, PolicyRules.needsPinRehash(stored), "broken stored hash is not upgraded " + stored);
        }
        assertEq(false, PolicyRules.verifyPin(null, first), "missing PIN");
        assertEq(false, PolicyRules.verifyPin("", first), "empty PIN");
    }
}
