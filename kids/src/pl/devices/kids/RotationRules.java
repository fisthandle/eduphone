package pl.devices.kids;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Automatyczna rotacja półki gier (wzorzec Montessori):
 * - ogranicza jednoczesny wybór do maxVisible gier (domyślnie 7), żeby 5-latek nie tonął w kafelkach,
 * - wpuszcza nowe premiery (unlockDate <= today) z odznaką NEW,
 * - gry nieużywane przez 3 dni na półce (lub proste gry starter po ograniu) chowa na odpoczynek,
 * - po odpoczynku przywraca je z odznaką BACK, dbając o różnorodność zajęć.
 */
final class RotationRules {
    static final int DEFAULT_MAX_VISIBLE = 7;
    static final int IDLE_HIDE_DAYS = 3;
    static final int CORE_REST_DAYS = 5;
    static final int STARTER_REST_DAYS = 10;
    static final int STARTER_OUTGROW_SESSIONS = 3;
    static final int NEW_BADGE_DAYS = 2;
    static final int ACTIVE_FAV_DAYS = 3;
    static final int BUMP_REST_DAYS = 2;

    static final String BADGE_NEW = "NEW";
    static final String BADGE_BACK = "BACK";

    private static final String[] PILLAR_GROUPS = {"swiat", "matematyka", "logika", "jezyk", "tworczosc"};
    /** Rodzaje nagrań na półce słuchania: każdego dnia po jednym z każdego, który nie odpoczywa. */
    static final String[] AUDIO_GROUPS = {"bajki", "powiesci", "wiersze", "swiat", "english"};
    static final int DEFAULT_MAX_VISIBLE_AUDIO = 6;

    private RotationRules() {
    }

    static final class Entry {
        final String id;
        final String group;
        final boolean starter;
        final String unlockDate;
        final Set<String> requiresAny;

        Entry(String id, String group, String tier, String unlockDate) {
            this(id, group, tier, unlockDate, Collections.emptySet());
        }

        Entry(String id, String group, String tier, String unlockDate, Set<String> requiresAny) {
            this(id, group, tier, unlockDate, requiresAny, null);
        }

        Entry(String id, String group, String tier, String unlockDate, Set<String> requiresAny, String domain) {
            this.id = id;
            // Język i tworzenie mają własne miejsce w rotacji wewnątrz kategorii „Świat”.
            if ("jezyk".equals(domain) || "czytanie".equals(domain)) this.group = "jezyk";
            else if ("tworczosc".equals(domain) || "misje".equals(domain)) this.group = "tworczosc";
            else this.group = (group == null || group.isEmpty()) ? "logika" : group;
            this.starter = "starter".equals(tier);
            this.unlockDate = (unlockDate != null && !unlockDate.isEmpty()) ? unlockDate : null;
            this.requiresAny = requiresAny == null ? Collections.emptySet() : Set.copyOf(requiresAny);
        }
    }

    static final class GameMeta {
        String firstShown;
        String lastPlayed;
        String restUntil;
        int sessions;
    }

    static final class State {
        String lastRotationDay;
        final List<String> shelfIds = new ArrayList<>();
        final Map<String, String> shelfBadges = new LinkedHashMap<>();
        final Map<String, GameMeta> games = new HashMap<>();

        GameMeta metaOf(String id) {
            GameMeta m = games.get(id);
            if (m == null) {
                m = new GameMeta();
                games.put(id, m);
            }
            return m;
        }
    }

    static final class Plan {
        final List<String> visibleIds;
        final Map<String, String> badges;
        final int restingCount;
        final String nextLockedId;
        final int daysUntilNextLocked;
        final boolean stateChanged;

        Plan(List<String> visibleIds, Map<String, String> badges, int restingCount,
             String nextLockedId, int daysUntilNextLocked, boolean stateChanged) {
            this.visibleIds = visibleIds;
            this.badges = badges;
            this.restingCount = restingCount;
            this.nextLockedId = nextLockedId;
            this.daysUntilNextLocked = daysUntilNextLocked;
            this.stateChanged = stateChanged;
        }
    }

    static long daysBetween(String fromIso, String toIso) {
        if (fromIso == null || toIso == null) return 0;
        try {
            return ChronoUnit.DAYS.between(LocalDate.parse(fromIso), LocalDate.parse(toIso));
        } catch (Exception e) {
            return 0;
        }
    }

    static String addDays(String iso, int days) {
        try {
            return LocalDate.parse(iso).plusDays(days).toString();
        } catch (Exception e) {
            return iso;
        }
    }

    private static String maxDate(String a, String b) {
        if (a == null) return b;
        if (b == null) return a;
        return a.compareTo(b) >= 0 ? a : b;
    }

    static boolean isUnlocked(String unlockDate, String today, Set<String> requiresAny, Set<String> masteredSkills) {
        return unlockDate == null || unlockDate.compareTo(today) <= 0
            || (!requiresAny.isEmpty() && !Collections.disjoint(requiresAny, masteredSkills));
    }

    private static boolean isResting(GameMeta m, String today) {
        return m != null && m.restUntil != null && today.compareTo(m.restUntil) < 0;
    }

    private static boolean isReturning(GameMeta m, String today) {
        return m != null && m.restUntil != null && today.compareTo(m.restUntil) >= 0;
    }

    private static boolean isNewPremiere(Entry e, GameMeta m, String today) {
        if (e.unlockDate == null) return false;
        // Wśród odblokowanych gier przyszła data oznacza wcześniejszą premierę za umiejętność.
        if (e.unlockDate.compareTo(today) > 0) {
            return m == null || (m.sessions == 0 && (m.firstShown == null || today.equals(m.firstShown)));
        }
        long age = daysBetween(e.unlockDate, today);
        return age >= 0 && age <= NEW_BADGE_DAYS && (m == null || m.sessions == 0);
    }

    private static boolean isActiveFav(GameMeta m, String today) {
        if (m == null || m.lastPlayed == null || isResting(m, today)) return false;
        long since = daysBetween(m.lastPlayed, today);
        return since >= 0 && since <= ACTIVE_FAV_DAYS;
    }

    private static int dailyScore(String today, String id) {
        int h = 0x811c9dc5;
        String key = today + ":" + id;
        for (int i = 0; i < key.length(); i++) {
            h ^= key.charAt(i);
            h *= 0x01000193;
        }
        return h & 0x7fffffff;
    }

    /** Rejestruje realną rozgrywkę (utrzymuje grę aktywną i wyłącza odznakę NEW po wypróbowaniu). */
    static void recordPlay(State state, String gameId, String today) {
        if (state == null || gameId == null || gameId.isEmpty() || today == null) return;
        GameMeta m = state.metaOf(gameId);
        m.lastPlayed = maxDate(m.lastPlayed, today);
        if (m.firstShown == null) m.firstShown = today;
        m.restUntil = null;
        m.sessions++;
        if (BADGE_NEW.equals(state.shelfBadges.get(gameId))) {
            state.shelfBadges.remove(gameId);
        }
    }

    /** Wylicza stabilną dzienną półkę gier, chowając nieużywane gry i rotując powracające oraz premiery. */
    static Plan resolve(List<Entry> catalog, State state, String today, int rawMaxVisible) {
        return resolve(catalog, state, today, rawMaxVisible, Collections.emptySet());
    }

    static Plan resolve(List<Entry> catalog, State state, String today, int rawMaxVisible,
                        Set<String> masteredSkills) {
        return resolve(catalog, state, today, rawMaxVisible, masteredSkills, PILLAR_GROUPS, Collections.emptySet());
    }

    /** keepIds: rozpoczęte pozycje (np. przerwana bajka), które zostają na półce przed premierami i rotacją. */
    static Plan resolve(List<Entry> catalog, State state, String today, int rawMaxVisible,
                        Set<String> masteredSkills, String[] pillarGroups, Set<String> keepIds) {
        int maxVisible = Math.max(3, rawMaxVisible <= 0 ? DEFAULT_MAX_VISIBLE : rawMaxVisible);
        Map<String, Entry> byId = new LinkedHashMap<>();
        List<Entry> unlocked = new ArrayList<>();
        Entry nextLocked = null;

        for (Entry e : catalog) {
            byId.put(e.id, e);
            if (isUnlocked(e.unlockDate, today, e.requiresAny, masteredSkills)) {
                unlocked.add(e);
            } else if (nextLocked == null || e.unlockDate.compareTo(nextLocked.unlockDate) < 0) {
                nextLocked = e;
            }
        }

        int daysUntilNext = nextLocked != null ? (int) Math.max(1, daysBetween(today, nextLocked.unlockDate)) : 0;
        int cap = Math.min(maxVisible, unlocked.size());

        // Jeśli dzisiejsza półka jest już wyliczona, kompletna i nie doszła nowa dzisiejsza premiera — zachowaj stabilność.
        if (today.equals(state.lastRotationDay) && canReuseCurrentShelf(unlocked, state, today, cap)) {
            int resting = countResting(unlocked, state, today, new HashSet<>(state.shelfIds));
            return new Plan(
                new ArrayList<>(state.shelfIds),
                new LinkedHashMap<>(state.shelfBadges),
                resting,
                nextLocked != null ? nextLocked.id : null,
                daysUntilNext,
                false
            );
        }

        // 1. Przejście na nowy dzień: schowaj nieużywane lub ograne proste gry z poprzedniej półki.
        boolean newDay = state.lastRotationDay != null && today.compareTo(state.lastRotationDay) > 0;
        List<String> prevShelf = new ArrayList<>(state.shelfIds);
        if (newDay) {
            for (String prevId : prevShelf) {
                Entry e = byId.get(prevId);
                if (e == null) continue;
                GameMeta m = state.metaOf(prevId);
                String lastActivity = maxDate(m.firstShown, m.lastPlayed);
                boolean idleTooLong = lastActivity != null && daysBetween(lastActivity, today) >= IDLE_HIDE_DAYS;
                boolean starterOutgrown = e.starter
                    && m.sessions >= STARTER_OUTGROW_SESSIONS
                    && m.lastPlayed != null
                    && daysBetween(m.lastPlayed, today) >= 2;
                if (idleTooLong || starterOutgrown) {
                    m.restUntil = addDays(today, e.starter ? STARTER_REST_DAYS : CORE_REST_DAYS);
                    m.firstShown = null;
                }
            }
        }

        // 2. Złóż dzisiejszą półkę do cap pozycji.
        LinkedHashSet<String> selected = new LinkedHashSet<>();
        Map<String, String> badges = new LinkedHashMap<>();
        for (Entry e : unlocked) {
            if (selected.size() >= cap - 1) break;
            if (keepIds.contains(e.id)) selected.add(e.id);
        }

        // Krok A: Świeże premiery (maks. 2 sloty dziennie), żeby nowe gry zawsze były zauważalne.
        List<Entry> premieres = new ArrayList<>();
        for (Entry e : unlocked) {
            if (isNewPremiere(e, state.games.get(e.id), today) && !isResting(state.games.get(e.id), today)) {
                premieres.add(e);
            }
        }
        premieres.sort((a, b) -> {
            int c = b.unlockDate.compareTo(a.unlockDate);
            return c != 0 ? c : Integer.compare(dailyScore(today, a.id), dailyScore(today, b.id));
        });
        int maxNew = cap <= 5 ? 1 : 2;
        int addedNew = 0;
        boolean sameDay = today.equals(state.lastRotationDay);
        for (Entry e : premieres) {
            if (selected.size() >= cap || addedNew >= maxNew) break;
            // Tego samego dnia dawna premiera konkuruje w kroku A2 z innymi niegranymi grami.
            if (sameDay && state.shelfIds.contains(e.id)) continue;
            selected.add(e.id);
            badges.put(e.id, BADGE_NEW);
            addedNew++;
        }

        // Krok A2: Premiera w ciągu dnia (np. odblokowana za umiejętność) dochodzi do obecnej półki
        // zamiast ją przetasować. Miejsce zwalniają najpierw gry, w które dziecko dziś nie grało.
        if (sameDay) {
            List<String> keep = new ArrayList<>();
            for (String id : prevShelf) {
                if (!selected.contains(id) && unlocked.contains(byId.get(id))) keep.add(id);
            }
            keep.sort(Comparator.comparing((String id) -> {
                GameMeta m = state.games.get(id);
                return m == null || !today.equals(m.lastPlayed);
            }));
            for (String id : keep) {
                if (selected.size() >= cap) break;
                String badge = state.shelfBadges.get(id);
                if (BADGE_NEW.equals(badge) && addedNew >= maxNew) continue;
                if (BADGE_NEW.equals(badge)) addedNew++;
                selected.add(id);
                if (badge != null) badges.put(id, badge);
            }
        }

        // Krok B: Po jednym dostępnym zajęciu z każdej dziedziny, jeśli wystarcza miejsca.
        for (String group : pillarGroups) {
            if (selected.size() >= cap) break;
            if (hasGroup(selected, byId, group)) continue;
            Entry pick = pickBestForGroup(unlocked, selected, state, today, group, masteredSkills);
            if (pick != null) {
                selected.add(pick.id);
                if (isReturning(state.games.get(pick.id), today)) badges.put(pick.id, BADGE_BACK);
            }
        }

        // Krok C: Ulubione grane w ostatnich 3 dniach — ale zostaw min. 1 slot na rotację/powroty, jeśli inne czekają.
        List<Entry> activeFavs = new ArrayList<>();
        int waitingFreshCount = 0;
        for (Entry e : unlocked) {
            if (selected.contains(e.id)) continue;
            GameMeta m = state.games.get(e.id);
            if (isActiveFav(m, today)) {
                activeFavs.add(e);
            } else if (!isResting(m, today)) {
                waitingFreshCount++;
            }
        }
        activeFavs.sort((a, b) -> {
            if (a.starter != b.starter) return a.starter ? 1 : -1;
            GameMeta ma = state.games.get(a.id);
            GameMeta mb = state.games.get(b.id);
            String la = ma != null && ma.lastPlayed != null ? ma.lastPlayed : "";
            String lb = mb != null && mb.lastPlayed != null ? mb.lastPlayed : "";
            int c = lb.compareTo(la);
            if (c != 0) return c;
            return Integer.compare(mb != null ? mb.sessions : 0, ma != null ? ma.sessions : 0);
        });
        int favBudget = (waitingFreshCount > 0 && addedNew == 0) ? Math.max(selected.size(), cap - 1) : cap;
        for (Entry e : activeFavs) {
            if (selected.size() >= favBudget) break;
            selected.add(e.id);
        }

        // Krok D: Powracające z pudełka i pozostałe nieodpoczywające gry (deterministycznie na dany dzień).
        List<Entry> rotating = new ArrayList<>();
        for (Entry e : unlocked) {
            if (!selected.contains(e.id) && !isResting(state.games.get(e.id), today)) {
                rotating.add(e);
            }
        }
        rotating.sort((a, b) -> compareRotationCandidates(a, b, state, today));
        for (Entry e : rotating) {
            if (selected.size() >= cap) break;
            selected.add(e.id);
            if (isReturning(state.games.get(e.id), today)) badges.put(e.id, BADGE_BACK);
        }

        // Krok E: Awaryjne dopełnienie, gdyby zbyt wiele gier jednocześnie odpoczywało.
        if (selected.size() < cap) {
            List<Entry> restingList = new ArrayList<>();
            for (Entry e : unlocked) {
                if (!selected.contains(e.id)) restingList.add(e);
            }
            restingList.sort(Comparator.comparing((Entry e) -> {
                GameMeta m = state.games.get(e.id);
                return (m != null && m.restUntil != null) ? m.restUntil : "";
            }).thenComparingInt(e -> dailyScore(today, e.id)));
            for (Entry e : restingList) {
                if (selected.size() >= cap) break;
                selected.add(e.id);
                badges.put(e.id, BADGE_BACK);
            }
        }

        // 3. Zaktualizuj metadane stanu półki.
        if (newDay) {
            for (String prevId : prevShelf) {
                if (!selected.contains(prevId) && byId.containsKey(prevId)) {
                    GameMeta m = state.metaOf(prevId);
                    m.firstShown = null;
                    if (!isResting(m, today)) {
                        m.restUntil = addDays(today, BUMP_REST_DAYS);
                    }
                }
            }
        }
        for (String id : selected) {
            GameMeta m = state.metaOf(id);
            if (m.restUntil != null) {
                if (!badges.containsKey(id) && today.compareTo(m.restUntil) >= 0) {
                    badges.put(id, BADGE_BACK);
                }
                m.restUntil = null;
            }
            if (m.firstShown == null) {
                m.firstShown = today;
            }
        }

        state.lastRotationDay = today;
        state.shelfIds.clear();
        state.shelfIds.addAll(selected);
        state.shelfBadges.clear();
        state.shelfBadges.putAll(badges);

        int restingCount = countResting(unlocked, state, today, selected);
        return new Plan(
            new ArrayList<>(selected),
            new LinkedHashMap<>(badges),
            restingCount,
            nextLocked != null ? nextLocked.id : null,
            daysUntilNext,
            true
        );
    }

    private static boolean canReuseCurrentShelf(List<Entry> unlocked, State state, String today, int cap) {
        if (state.shelfIds.isEmpty() || state.shelfIds.size() > cap) return false;
        if (state.shelfIds.size() < cap) return false;
        Set<String> cur = new HashSet<>(state.shelfIds);
        Set<String> available = new HashSet<>();
        for (Entry e : unlocked) available.add(e.id);
        if (!available.containsAll(cur)) return false;
        // Jeśli w ciągu dnia pojawiła się nowo dodana premiera i jest wolny slot na nowości, przebuduj półkę.
        int maxNew = cap <= 5 ? 1 : 2;
        int newOnShelf = 0;
        for (String b : state.shelfBadges.values()) {
            if (BADGE_NEW.equals(b)) newOnShelf++;
        }
        if (newOnShelf < maxNew) {
            for (Entry e : unlocked) {
                if (!cur.contains(e.id) && e.unlockDate != null && e.unlockDate.compareTo(today) >= 0) {
                    GameMeta m = state.games.get(e.id);
                    if (m == null || (m.sessions == 0 && m.firstShown == null && m.restUntil == null)) {
                        return false;
                    }
                }
            }
        }
        return true;
    }

    private static boolean hasGroup(Set<String> selected, Map<String, Entry> byId, String group) {
        for (String id : selected) {
            Entry e = byId.get(id);
            if (e != null && group.equals(e.group)) return true;
        }
        return false;
    }

    private static Entry pickBestForGroup(List<Entry> unlocked, Set<String> selected,
                                          State state, String today, String group, Set<String> masteredSkills) {
        List<Entry> cands = new ArrayList<>();
        for (Entry e : unlocked) {
            if (!selected.contains(e.id) && group.equals(e.group) && !isResting(state.games.get(e.id), today)) {
                cands.add(e);
            }
        }
        if (cands.isEmpty()) return null;
        cands.sort((a, b) -> {
            boolean fa = isActiveFav(state.games.get(a.id), today);
            boolean fb = isActiveFav(state.games.get(b.id), today);
            if (fa != fb) return fa ? -1 : 1;
            // Data pozwala odkryć grę. Do codziennej próby najpierw proponujemy znane podstawy.
            boolean readyA = a.requiresAny.isEmpty() || !Collections.disjoint(a.requiresAny, masteredSkills);
            boolean readyB = b.requiresAny.isEmpty() || !Collections.disjoint(b.requiresAny, masteredSkills);
            if (readyA != readyB) return readyA ? -1 : 1;
            return compareRotationCandidates(a, b, state, today);
        });
        return cands.get(0);
    }

    private static int compareRotationCandidates(Entry a, Entry b, State state, String today) {
        GameMeta ma = state.games.get(a.id);
        GameMeta mb = state.games.get(b.id);
        boolean ra = isReturning(ma, today);
        boolean rb = isReturning(mb, today);
        if (ra != rb) return ra ? -1 : 1;
        if (a.starter != b.starter) return a.starter ? 1 : -1;
        int sa = ma != null ? ma.sessions : 0;
        int sb = mb != null ? mb.sessions : 0;
        if ((sa == 0) != (sb == 0)) return sa == 0 ? -1 : 1;
        String la = ma != null && ma.lastPlayed != null ? ma.lastPlayed : "";
        String lb = mb != null && mb.lastPlayed != null ? mb.lastPlayed : "";
        int playedCmp = la.compareTo(lb); // dawniej grana wraca przed wczorajszą
        if (playedCmp != 0) return playedCmp;
        return Integer.compare(dailyScore(today, a.id), dailyScore(today, b.id));
    }

    private static int countResting(List<Entry> unlocked, State state, String today, Set<String> visible) {
        int n = 0;
        for (Entry e : unlocked) {
            if (!visible.contains(e.id)) n++;
        }
        return n;
    }
}
