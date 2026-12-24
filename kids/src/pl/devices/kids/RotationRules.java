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
import java.util.function.Predicate;

/**
 * Automatyczna rotacja półki gier (wzorzec Montessori):
 * - ogranicza jednoczesny wybór do maxVisible gier (domyślnie 3), żeby 5-latek nie tonął w kafelkach,
 * - na małej półce ma stałe miejsca: nowość na dwa dni, stary znajomy, na zmianę czytanie i liczby,
 *   a wczorajszy przebój czeka przez cały dzień pod skrótem na ekranie głównym,
 * - wpuszcza nowe premiery (unlockDate <= today) z odznaką NEW,
 * - gry nieużywane przez 3 dni z telefonem (lub proste gry starter po ograniu) chowa na odpoczynek,
 * - po odpoczynku przywraca je z odznaką BACK, dbając o różnorodność zajęć.
 */
final class RotationRules {
    static final int DEFAULT_MAX_VISIBLE = 3;
    /** Do tylu gier półka ma stałe miejsca i nie zmienia się w ciągu dnia. */
    static final int SMALL_SHELF = 4;
    static final int IDLE_HIDE_DAYS = 3;
    static final int CORE_REST_DAYS = 5;
    static final int STARTER_REST_DAYS = 10;
    static final int STARTER_OUTGROW_SESSIONS = 3;
    static final int NEW_BADGE_DAYS = 2;
    static final int BUMP_REST_DAYS = 2;
    /** Po tylu dniach bez kontaktu dziedzina dostaje pierwszeństwo na małej półce. */
    static final int NEGLECTED_DAYS = 14;
    /** Od tylu wejść dziecko lubi grę tak samo mocno: inaczej jedna ulubiona zajęłaby miejsce wszystkim. */
    static final int LIKED_SESSIONS = 5;
    /** Od tylu wejść gra jest znajoma i wraca jako stary znajomy. Nowość stoi na półce dwa dni, więc wystarczy raz dziennie. */
    static final int FAMILIAR_SESSIONS = 2;
    /** Drugie spotkanie: gra znana z najwyżej tylu dni, ostatnio otwarta najdalej tydzień temu. */
    static final int FRESH_DAYS = 2;
    static final int FRESH_WINDOW = 7;
    /** Lekcja ustępuje następnej po tylu samodzielnych planszach albo dniach, a gdy dziecko utknęło, już po trzech dniach. */
    static final int LESSON_WINS = 24;
    static final int LESSON_DAYS = 6;
    /** Pierwsza tura sylab trwa tyle dni, choćby dziecko szybko wygrywało: dopiero wtedy dochodzi do plansz, na których czyta samo. Skraca ją tylko utknięcie. */
    static final int FIRST_READING_DAYS = 12;
    static final int STUCK_DAYS = 3;
    static final int STUCK_WINS = 3;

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
        /** Gra z drogi do czytania: sylaby, słowa, zdania. */
        final boolean reading;
        /** Etap trudności z katalogu: od najłatwiejszego. */
        final int stage;

        Entry(String id, String group, String tier, String unlockDate) {
            this(id, group, tier, unlockDate, Collections.emptySet());
        }

        Entry(String id, String group, String tier, String unlockDate, Set<String> requiresAny) {
            this(id, group, tier, unlockDate, requiresAny, null, 0);
        }

        Entry(String id, String group, String tier, String unlockDate, Set<String> requiresAny, String domain, int stage) {
            this.id = id;
            this.stage = stage;
            this.reading = "czytanie".equals(domain);
            // Język i tworzenie mają własne miejsce w rotacji wewnątrz kategorii „Świat”.
            if ("jezyk".equals(domain) || "czytanie".equals(domain)) this.group = "jezyk";
            else if ("tworczosc".equals(domain) || "misje".equals(domain)) this.group = "tworczosc";
            else this.group = (group == null || group.isEmpty()) ? "logika" : group;
            this.starter = "starter".equals(tier);
            this.unlockDate = (unlockDate != null && !unlockDate.isEmpty()) ? unlockDate : null;
            this.requiresAny = requiresAny == null ? Collections.emptySet() : Set.copyOf(requiresAny);
        }

        /** Czytanie i liczby mają na małej półce własne miejsce. */
        boolean isLesson() {
            return reading || "matematyka".equals(group);
        }
    }

    static final class GameMeta {
        String firstShown;
        String lastPlayed;
        String restUntil;
        int sessions;
        /** Wejścia w dniu {@code lastPlayed}. */
        int daySessions;
        /** W ilu różnych dniach dziecko grało. */
        int days;
        /** Lekcja: ukończone tury, ostatni dzień na jej miejscu, a w bieżącej turze liczba dni i samodzielne plansze. */
        int turns;
        String turnDay;
        int turnDays;
        int turnWins;
    }

    static final class State {
        String lastRotationDay;
        /** Ostatnie dni z telefonem, od najdawniejszego. */
        final List<String> activeDays = new ArrayList<>();
        final List<String> shelfIds = new ArrayList<>();
        final Map<String, String> shelfBadges = new LinkedHashMap<>();
        final Map<String, GameMeta> games = new HashMap<>();
        /** Mała półka: wczorajszy przebój pod skrótem na ekranie głównym. */
        String favourite;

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

    /**
     * Duży kafel na ekranie głównym: gra z dzisiejszej półki, do której dziecko jeszcze nie zajrzało, a gdy zna wszystkie,
     * ta odłożona najdawniej. Nigdy ta, z której właśnie wyszło.
     */
    static String spotlight(List<String> shelfIds, State state, String lastPlayedId) {
        String best = null;
        String bestDay = null;
        for (String id : shelfIds) {
            if (id.equals(lastPlayedId)) continue;
            GameMeta m = state.games.get(id);
            String day = m != null && m.lastPlayed != null ? m.lastPlayed : "";
            if (best == null || day.compareTo(bestDay) < 0) {
                best = id;
                bestDay = day;
            }
        }
        return best;
    }

    /**
     * Historia na przerwę od ekranu: niewysłuchane nagranie z wyprawy gry, w którą dziecko dziś grało. Najpierw ostatnia gra.
     * `stories` łączy grę z nagraniem.
     */
    static String storyAfterPlay(Map<String, String> stories, State state, String lastPlayedId, Set<String> heard, String today) {
        String found = null;
        for (Map.Entry<String, String> e : stories.entrySet()) {
            GameMeta m = state.games.get(e.getKey());
            if (m == null || !today.equals(m.lastPlayed) || heard.contains(e.getValue())) continue;
            if (found == null || e.getKey().equals(lastPlayedId)) found = e.getValue();
        }
        return found;
    }

    /**
     * Lekcja czeka na swoją datę. Inną grę wcześniej otwiera umiejętność, a raz poznana już się nie zamyka: dziecko grało
     * w nią wczoraj, więc nie może zniknąć do dnia premiery.
     */
    static boolean isUnlocked(Entry e, State state, String today, Set<String> masteredSkills) {
        return e.unlockDate == null || e.unlockDate.compareTo(today) <= 0 || (!e.isLesson()
            && (sessions(state, e) > 0 || !Collections.disjoint(e.requiresAny, masteredSkills)));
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
        // Zabawa sprzed premiery jej nie odbiera: w swoim dniu gra dostaje drugą szansę.
        long age = daysBetween(e.unlockDate, today);
        return age <= NEW_BADGE_DAYS && (m == null || m.lastPlayed == null || m.lastPlayed.compareTo(e.unlockDate) < 0);
    }

    /** Trzeci dzień z telefonem przed dzisiejszym. Bez dni wolnych: po weekendzie znikały wszystkie ulubione naraz. */
    private static String idleSince(State state, String today) {
        List<String> before = new ArrayList<>(state.activeDays);
        before.remove(today);
        int missing = IDLE_HIDE_DAYS - before.size();
        return missing <= 0 ? before.get(-missing) : addDays(before.isEmpty() ? today : before.get(0), -missing);
    }

    /** Dziecko sięgnęło po to dziś albo w którymś z 3 poprzednich dni z telefonem. */
    static boolean playedLately(State state, String id, String today) {
        GameMeta m = state.games.get(id);
        return m != null && m.lastPlayed != null && m.lastPlayed.compareTo(idleSince(state, today)) >= 0;
    }

    private static boolean isActiveFav(State state, String id, String today) {
        return playedLately(state, id, today) && !isResting(state.games.get(id), today);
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
        boolean again = today.equals(m.lastPlayed);
        m.daySessions = again ? m.daySessions + 1 : 1;
        if (!again) m.days++;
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
        boolean small = maxVisible <= SMALL_SHELF;

        for (Entry e : catalog) {
            byId.put(e.id, e);
            if (isUnlocked(e, state, today, masteredSkills)) unlocked.add(e);
        }

        // Biblioteka chwilowo nieczytelna albo zegar sprzed wszystkich premier: zapisana półka czeka nietknięta.
        if (unlocked.isEmpty()) return new Plan(new ArrayList<>(), new LinkedHashMap<>(), 0, null, 0, false);

        int cap = Math.min(maxVisible, unlocked.size());

        // Jeśli dzisiejsza półka jest już wyliczona, kompletna i nie doszła nowa dzisiejsza premiera — zachowaj stabilność.
        if (today.equals(state.lastRotationDay) && canReuseCurrentShelf(unlocked, state, today, cap, small)) {
            return plan(byId, unlocked, state, today, small, false);
        }

        // 1. Przejście na nowy dzień: schowaj nieużywane lub ograne proste gry z poprzedniej półki.
        boolean newDay = state.lastRotationDay != null && today.compareTo(state.lastRotationDay) > 0;
        List<String> prevShelf = new ArrayList<>(state.shelfIds);
        if (newDay) {
            String idleSince = idleSince(state, today);
            for (String prevId : prevShelf) {
                Entry e = byId.get(prevId);
                if (e == null) continue;
                GameMeta m = state.metaOf(prevId);
                String lastActivity = maxDate(m.firstShown, m.lastPlayed);
                boolean idleTooLong = lastActivity != null && lastActivity.compareTo(idleSince) <= 0;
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

        if (small) fillSmallShelf(selected, badges, unlocked, byId, state, today, cap, pillarGroups);

        // Krok A: Świeże premiery (maks. 2 sloty dziennie), żeby nowe gry zawsze były zauważalne.
        List<Entry> premieres = new ArrayList<>();
        for (Entry e : unlocked) {
            if (isNewPremiere(e, state.games.get(e.id), today) && !isResting(state.games.get(e.id), today)) {
                premieres.add(e);
            }
        }
        // Najbliższa data pierwsza: gra otwarta wcześniej za umiejętność nie wyprzedza łatwiejszych.
        premieres.sort((a, b) -> {
            int c = Long.compare(Math.abs(daysBetween(a.unlockDate, today)), Math.abs(daysBetween(b.unlockDate, today)));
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

        // Krok C: Ulubione grane w ostatnich 3 dniach z telefonem — ale zostaw min. 1 slot na rotację/powroty, jeśli inne czekają.
        List<Entry> activeFavs = new ArrayList<>();
        int waitingFreshCount = 0;
        for (Entry e : unlocked) {
            if (selected.contains(e.id)) continue;
            GameMeta m = state.games.get(e.id);
            if (isActiveFav(state, e.id, today)) {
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
                if (!selected.contains(prevId) && byId.containsKey(prevId) && !prevId.equals(state.favourite)) {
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

        if (!state.activeDays.contains(today)) state.activeDays.add(today);
        if (state.activeDays.size() > IDLE_HIDE_DAYS + 1) state.activeDays.remove(0);
        state.lastRotationDay = today;
        state.shelfIds.clear();
        state.shelfIds.addAll(selected);
        state.shelfBadges.clear();
        state.shelfBadges.putAll(badges);
        return plan(byId, unlocked, state, today, small, true);
    }

    /** Dzisiejsza półka i następna premiera. Prezent na półce obiecuje tylko to, co się stanie. */
    private static Plan plan(Map<String, Entry> byId, List<Entry> unlocked, State state, String today, boolean small, boolean changed) {
        Set<String> shelf = new HashSet<>(state.shelfIds);
        Entry next = first(new ArrayList<>(byId.values()), shelf,
            e -> small ? isQueued(state, e) : !unlocked.contains(e), Comparator.comparing(e -> e.unlockDate));
        int days = next == null ? 0 : (int) Math.max(1, daysBetween(today, next.unlockDate));
        if (small && next != null) {
            // Premiera wchodzi w dniu liczb, czyli co drugi dzień.
            Entry lesson = byId.get(state.shelfIds.get(state.shelfIds.size() - 1));
            if ((days % 2 == 1) != lesson.reading) days++;
        }
        return new Plan(new ArrayList<>(state.shelfIds), new LinkedHashMap<>(state.shelfBadges),
            countResting(unlocked, shelf), next == null ? null : next.id, days, changed);
    }

    private static boolean canReuseCurrentShelf(List<Entry> unlocked, State state, String today, int cap, boolean small) {
        if (state.shelfIds.isEmpty() || state.shelfIds.size() > cap) return false;
        if (state.shelfIds.size() < cap) return false;
        Set<String> cur = new HashSet<>(state.shelfIds);
        Set<String> available = new HashSet<>();
        for (Entry e : unlocked) available.add(e.id);
        if (!available.containsAll(cur)) return false;
        if (small) return true;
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

    /**
     * Stałe miejsca małej półki. Pierwsze: w dniu liczb nowość, a w dniu czytania drugie spotkanie z grą, którą dziecko
     * dopiero poznało. Środkowe: stary znajomy. Ostatnie: jednego dnia czytanie, następnego liczby. Wczorajszy przebój ma
     * na cały dzień skrót na ekranie głównym, więc nie zajmuje tu miejsca.
     * Gdy nowość była codziennie, ulubione gry znikały na trzy tygodnie.
     */
    private static void fillSmallShelf(Set<String> selected, Map<String, String> badges, List<Entry> unlocked,
                                       Map<String, Entry> byId, State state, String today, int cap, String[] pillarGroups) {
        List<Entry> free = new ArrayList<>();
        for (Entry e : unlocked) if (!isResting(state.games.get(e.id), today)) free.add(e);
        Comparator<Entry> waiting = (a, b) -> compareRotationCandidates(a, b, state, today);
        Comparator<Entry> latest = Comparator.comparing(e -> met(state, e));
        Comparator<Entry> hits = latest.thenComparingInt(e -> state.games.get(e.id).daySessions).reversed()
            .thenComparingInt(e -> sessions(state, e)).thenComparing(waiting);
        // Im dłużej bez kontaktu i im częściej kiedyś otwierana, tym bardziej czeka. Wczoraj nietknięta ustępuje innej.
        Comparator<Entry> missed = Comparator.comparing((Entry e) -> state.shelfIds.contains(e.id)).thenComparingLong(e ->
            -daysBetween(lastContact(state, e), today) * Math.min(LIKED_SESSIONS, sessions(state, e))).thenComparing(waiting);
        Set<String> taken = new HashSet<>(selected);

        Entry hit = first(free, taken, e -> playedLately(state, e.id, today), hits);
        state.favourite = hit == null ? null : hit.id;
        if (hit != null) taken.add(hit.id);

        Entry before = state.shelfIds.size() == cap ? byId.get(state.shelfIds.get(cap - 1)) : null;
        boolean readingDay = before == null || !before.reading;
        Entry lesson = lesson(unlocked, taken, readingDay, state, today, waiting);
        if (lesson == null) lesson = lesson(unlocked, taken, !readingDay, state, today, waiting);
        if (lesson != null) {
            taken.add(lesson.id);
            GameMeta m = state.metaOf(lesson.id);
            m.turnDays++;
            m.turnDay = today;
        }

        Predicate<Entry> familiar = e -> !e.isLesson() && sessions(state, e) >= FAMILIAR_SESSIONS;
        Entry front = readingDay ? first(unlocked, taken, e -> isFresh(state, e, today), hits)
            : first(unlocked, taken, e -> isQueued(state, e), Comparator.comparing(e -> e.unlockDate));
        if (front == null && readingDay) front = first(unlocked, taken, familiar, missed);
        if (front == null) {
            Set<String> neglected = neglectedGroups(unlocked, state, today, pillarGroups);
            front = first(free, taken, e -> !e.isLesson() && neglected.contains(e.group), waiting);
        }
        if (front == null) front = first(free, taken, e -> !e.isLesson() && sessions(state, e) < FAMILIAR_SESSIONS, waiting);
        if (front == null) front = first(free, taken, e -> true, waiting);
        if (front != null) {
            selected.add(front.id);
            taken.add(front.id);
            if (neverPlayed(state, front)) badges.put(front.id, BADGE_NEW);
        }

        Entry second = first(unlocked, taken, familiar, missed);
        if (second == null) second = first(unlocked, taken, e -> isFresh(state, e, today), hits);
        if (second != null) {
            selected.add(second.id);
            taken.add(second.id);
        }
        // Wolne miejsce, np. pierwszego dnia: co dzień inna dziedzina.
        long day = daysBetween("2026-01-01", today);
        for (int i = 0; i < pillarGroups.length && taken.size() < cap + (hit == null ? 0 : 1); i++) {
            String group = pillarGroups[(int) Math.floorMod(day + i, pillarGroups.length)];
            Entry pick = first(free, taken, e -> group.equals(e.group), waiting);
            if (pick == null) continue;
            selected.add(pick.id);
            taken.add(pick.id);
        }
        if (lesson != null) selected.add(lesson.id);
    }

    /**
     * W czytaniu i w liczbach są naraz dwie bieżące gry, na zmianę. Gdy na jeden dzień liczb przypadało dziewięć gier w kółko,
     * każda wracała po dwóch tygodniach i żadna nie uczyła. Lekcja nie odpoczywa: kolejności pilnuje ta zmiana.
     */
    private static Entry lesson(List<Entry> unlocked, Set<String> taken, boolean reading, State state, String today,
                                Comparator<Entry> waiting) {
        List<Entry> queue = new ArrayList<>();
        for (Entry e : unlocked) {
            if (!e.isLesson() || e.reading != reading) continue;
            GameMeta m = state.metaOf(e.id);
            boolean over = reading && e.stage <= 1 && m.turns == 0 ? m.turnDays >= FIRST_READING_DAYS
                : m.turnWins >= LESSON_WINS || m.turnDays >= LESSON_DAYS;
            if (over || (m.turnDays >= STUCK_DAYS && m.turnWins < STUCK_WINS)) {
                m.turns++;
                m.turnDays = m.turnWins = 0;
            }
            queue.add(e);
        }
        // Kto skończył turę, idzie na koniec kolejki. Pierwsze miejsce w parze mają w czytaniu na stałe sylaby, a w liczbach
        // gra, którą dziecko zna najlepiej. Drugie ta, którą właśnie zaczęło samo. Dalej od najłatwiejszej.
        String since = addDays(today, -FRESH_WINDOW);
        Comparator<Entry> turn = Comparator.comparingInt((Entry e) -> state.games.get(e.id).turns)
            .thenComparing(e -> state.games.get(e.id).turnDays == 0);
        Comparator<Entry> known = Comparator.comparingInt(e -> {
            GameMeta m = state.games.get(e.id);
            return m.turns == 0 && m.sessions >= FAMILIAR_SESSIONS ? -m.sessions : 0;
        });
        Comparator<Entry> started = Comparator.comparing(e -> {
            GameMeta m = state.games.get(e.id);
            return m.turns == 0 && m.lastPlayed != null && m.lastPlayed.compareTo(since) >= 0 ? m.lastPlayed : "";
        }, Comparator.reverseOrder());
        Comparator<Entry> easy = Comparator.comparingInt((Entry e) -> e.stage).thenComparing(waiting);
        Entry main = first(queue, Collections.emptySet(), e -> true, Comparator.comparing((Entry e) -> !reading || e.stage > 1)
            .thenComparing(turn).thenComparing(known).thenComparing(started).thenComparing(easy));
        // Litery widziane raz na cztery dni nie zostają w pamięci, więc pierwsza tura sylab idzie bez przeplatania.
        if (reading && main != null && state.games.get(main.id).turns == 0 && !taken.contains(main.id)) return main;
        Entry other = first(queue, Collections.emptySet(), e -> e != main,
            turn.thenComparing(started).thenComparing(known).thenComparing(easy));
        // W parze nie ta co poprzednio, a nowa dopiero po tej, której tura trwa.
        String previous = queue.stream().map(e -> maxDate(state.games.get(e.id).turnDay, "")).max(Comparator.naturalOrder()).orElse("");
        return first(queue, taken, e -> e == main || e == other,
            Comparator.comparing((Entry e) -> previous.equals(state.games.get(e.id).turnDay))
                .thenComparing(e -> state.games.get(e.id).turnDays == 0).thenComparing(e -> lastContact(state, e)));
    }

    /** Dziecko dopiero poznało tę grę albo premiera czeka drugi dzień. Dłużej nietknięta już się nie narzuca. */
    private static boolean isFresh(State state, Entry e, String today) {
        GameMeta m = state.games.get(e.id);
        if (e.isLesson() || m == null || m.days > FRESH_DAYS) return false;
        if (state.shelfIds.contains(e.id) && met(state, e).compareTo(state.lastRotationDay) < 0) return false;
        return met(state, e).compareTo(addDays(today, -FRESH_WINDOW)) >= 0;
    }

    /** Ostatnia zabawa, a przed pierwszą dzień, w którym gra stanęła na półce. */
    private static String met(State state, Entry e) {
        GameMeta m = state.games.get(e.id);
        return maxDate(m.lastPlayed != null ? m.lastPlayed : m.firstShown, "");
    }

    /**
     * Czeka w kolejce nowości: ani w ręku dziecka, ani na półce od dnia premiery. Pokazana wcześniej i nietknięta nadal czeka
     * na swój dzień. Lekcje wchodzą na własnym miejscu.
     */
    private static boolean isQueued(State state, Entry e) {
        GameMeta m = state.games.get(e.id);
        return e.unlockDate != null && !e.isLesson() && (m == null || (m.lastPlayed == null && m.firstShown == null
            && (m.restUntil == null || m.restUntil.compareTo(e.unlockDate) <= 0)));
    }

    /** Dziedziny bez kontaktu od dwóch tygodni: ani zabawy, ani miejsca na półce. Czytanie i liczby mają własne miejsce. */
    private static Set<String> neglectedGroups(List<Entry> unlocked, State state, String today, String[] pillarGroups) {
        Set<String> neglected = new HashSet<>(List.of(pillarGroups));
        String since = addDays(today, -NEGLECTED_DAYS);
        for (Entry e : unlocked) {
            if (!e.isLesson() && lastContact(state, e).compareTo(since) > 0) neglected.remove(e.group);
        }
        return neglected;
    }

    /** Ostatni kontakt z grą: zabawa albo koniec odpoczynku po pobycie na półce. */
    private static String lastContact(State state, Entry e) {
        GameMeta m = state.games.get(e.id);
        return m == null ? "" : maxDate(maxDate(m.lastPlayed, m.restUntil), "");
    }

    private static int sessions(State state, Entry e) {
        GameMeta m = state.games.get(e.id);
        return m == null ? 0 : m.sessions;
    }

    private static boolean neverPlayed(State state, Entry e) {
        GameMeta m = state.games.get(e.id);
        return m == null || m.lastPlayed == null;
    }

    private static Entry first(List<Entry> from, Set<String> taken, Predicate<Entry> fits, Comparator<Entry> order) {
        return from.stream().filter(e -> !taken.contains(e.id) && fits.test(e)).min(order).orElse(null);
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
            boolean fa = isActiveFav(state, a.id, today);
            boolean fb = isActiveFav(state, b.id, today);
            if (fa != fb) return fa ? -1 : 1;
            // Data pozwala odkryć grę. Do codziennej próby najpierw proponujemy znane podstawy.
            boolean readyA = a.requiresAny.isEmpty() || !Collections.disjoint(a.requiresAny, masteredSkills);
            boolean readyB = b.requiresAny.isEmpty() || !Collections.disjoint(b.requiresAny, masteredSkills);
            if (readyA != readyB) return readyA ? -1 : 1;
            return compareRotationCandidates(a, b, state, today);
        });
        return cands.get(0);
    }

    /**
     * Od kiedy gra czeka poza półką: koniec odpoczynku, a bez niego ostatnia zabawa.
     * Gra otwarta umiejętnością przed premierą czeka co najmniej do swojej daty.
     */
    private static String waitingSince(Entry e, GameMeta m) {
        String since = m == null ? null : m.restUntil != null ? m.restUntil : m.lastPlayed;
        if (since == null) since = "";
        return e.unlockDate != null && e.unlockDate.compareTo(since) > 0 ? e.unlockDate : since;
    }

    private static int compareRotationCandidates(Entry a, Entry b, State state, String today) {
        GameMeta ma = state.games.get(a.id);
        GameMeta mb = state.games.get(b.id);
        // Najdłużej czekająca pierwsza. Gdy pierwszeństwo miały wracające z odpoczynku, reszta nie wchodziła nigdy.
        int wait = waitingSince(a, ma).compareTo(waitingSince(b, mb));
        if (wait != 0) return wait;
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

    private static int countResting(List<Entry> unlocked, Set<String> visible) {
        int n = 0;
        for (Entry e : unlocked) {
            if (!visible.contains(e.id)) n++;
        }
        return n;
    }
}
