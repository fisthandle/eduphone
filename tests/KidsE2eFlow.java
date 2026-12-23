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

/**
 * End-to-end flow weryfikujący realny katalog library.json
 * przez MasteryRules + RotationRules + ProfileRules bez atrap katalogu.
 */
public class KidsE2eFlow {
    private static void fail(String msg) {
        throw new AssertionError("E2E Java flow failed: " + msg);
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
                if (parts.length != 6) fail("bad catalog row: " + line);
                Set<String> req = new HashSet<>();
                if (!parts[4].isEmpty()) {
                    for (String r : parts[4].split(",")) {
                        if (!r.isEmpty()) req.add(r);
                    }
                }
                RotationRules.Entry entry = new RotationRules.Entry(
                    parts[0], parts[1], parts[2], parts[3], req, parts[5]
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

        // Znajdź w prawdziwym katalogu grę z przyszłą datą odblokowania i wymaganiem requiresAny.
        RotationRules.Entry gatedGame = null;
        String prereqId = null;
        for (RotationRules.Entry e : catalog) {
            if (e.unlockDate != null && e.unlockDate.compareTo(day1) > 0 && !e.requiresAny.isEmpty()) {
                gatedGame = e;
                prereqId = e.requiresAny.iterator().next();
                break;
            }
        }
        if (gatedGame == null || prereqId == null) {
            fail("real library.json missing future-dated learning-gated game with requiresAny");
        }
        if (RotationRules.isUnlocked(gatedGame.unlockDate, day1, gatedGame.requiresAny, mastered)) {
            fail("gated game " + gatedGame.id + " should be locked before mastery of " + prereqId);
        }

        // 2. Sandbox (level=0) oraz próby z podpowiedziami (hints=2) NIE mogą odblokować opanowania.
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
        MasteryRules.State st = new MasteryRules.State();
        st = MasteryRules.record(st, 0, true, 0, 0, day1);
        st = MasteryRules.record(st, 1, true, 0, 2, day1);
        st = MasteryRules.record(st, 2, true, 0, 2, day1);
        st = MasteryRules.record(st, 3, true, 0, 2, day1);
        if (st.mastered()) {
            fail("sandbox or hint-assisted wins must NOT grant mastery");
        }

        // 3. Dziecko samodzielnie (hints=0, mistakes<=1) przechodzi 3 poziomy w 2 dni -> opanowanie!
        st = MasteryRules.record(st, 1, true, 0, 0, "2026-12-19");
        st = MasteryRules.record(st, 2, true, 1, 0, "2026-12-19");
        MasteryRules.State oneDay = MasteryRules.record(st, 3, true, 0, 0, "2026-12-19");
        if (!oneDay.ready() || oneDay.mastered()) fail("three wins in one day are readiness only");
        MasteryRules.State faded = oneDay;
        for (int i = 0; i < 4; i++) faded = MasteryRules.record(faded, 4, false, 1, 0, "2026-12-19");
        if (MasteryRules.record(faded, 4, true, 0, 0, "2026-12-19").mastered()) {
            fail("unearned one-day mastery cannot use attempts outside the last six");
        }
        oneDay = MasteryRules.record(oneDay, 1, true, 0, 0, "2026-12-19");
        if (!oneDay.mastered()) fail("four independent wins on multiple boards within six attempts");
        for (int i = 0; i < 3; i++) oneDay = MasteryRules.record(oneDay, 4, false, 1, 0, "2026-12-19");
        if (!oneDay.mastered() || oneDay.ready()) fail("earned mastery must stay true while readiness tracks last five");
        if (!oneDay.recentSummary().contains("3 z 6") || !new MasteryRules.State().recentSummary().isEmpty())
            fail("parent card should include only the last six assessed trials");
        st = MasteryRules.record(st, 3, true, 0, 0, "2026-12-20");
        if (!st.mastered()) {
            fail("3 distinct independent levels across 2 days should grant mastery");
        }
        mastered.add(prereqId);

        // 4. Natychmiastowe wcześniejsze odblokowanie gry zależnej (mimo że unlockDate jest w przyszłości!).
        if (!RotationRules.isUnlocked(gatedGame.unlockDate, "2026-12-20", gatedGame.requiresAny, mastered)) {
            fail("mastering " + prereqId + " should unlock " + gatedGame.id + " early before " + gatedGame.unlockDate);
        }

        // 5. Tryb Gościa: izolacja profilu, a pokaz w przerwie nie otwiera ekranu i nie opóźnia bloku dziecka.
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
