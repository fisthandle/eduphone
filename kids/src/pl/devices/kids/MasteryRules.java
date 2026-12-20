package pl.devices.kids;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Postęp jednej umiejętności. Tylko oceniane próby dziecka trafiają do okna. */
final class MasteryRules {
    private MasteryRules() {}

    /** Jedno otwarcie planszy może obejmować poprawianie kilku nieudanych prób. */
    static final class Round {
        int level;

        void start(int number, String mode, boolean sandbox, boolean scored) {
            boolean free = sandbox || "explore".equals(mode) || "learn".equals(mode)
                || "creator".equals(mode) || "sandbox".equals(mode);
            level = number > 0 && scored && !free ? number : 0;
        }

        boolean accept(int number, boolean success) {
            if (level == 0 || number != level) return false;
            if (success) level = 0;
            return true;
        }
    }

    static final class State {
        // Numer samodzielnie zaliczonego poziomu lub 0 dla pozostałych prób, od najstarszej.
        final List<Integer> recent;
        // Do drugiej ścieżki opanowania wystarczą trzy różne poziomy i dwa dni z sukcesem.
        final Set<Integer> levels;
        final Set<String> days;
        final boolean achieved;

        State() {
            this(List.of(), Set.of(), Set.of(), false);
        }

        State(List<Integer> recent, Set<Integer> levels, Set<String> days, boolean achieved) {
            this.recent = List.copyOf(recent);
            this.levels = Set.copyOf(levels);
            this.days = Set.copyOf(days);
            this.achieved = achieved || meetsMastery(this.recent, this.levels, this.days);
        }

        private static boolean meetsMastery(List<Integer> recent, Set<Integer> levels, Set<String> days) {
            if (levels.size() >= 3 && days.size() >= 2) return true;
            int successes = 0;
            Set<Integer> distinct = new HashSet<>();
            for (int level : recent) {
                if (level > 0) {
                    successes++;
                    distinct.add(level);
                }
            }
            return successes >= 4 && distinct.size() >= 2;
        }

        String recentSummary() {
            if (recent.isEmpty()) return "";
            int count = 0;
            for (int level : recent) if (level > 0) count++;
            return "Ostatnie ocenione próby · " + count + " z " + recent.size()
                + " ukończono bez podpowiedzi 💡 i z najwyżej jednym błędem.";
        }

        boolean ready() {
            int successes = 0;
            Set<Integer> distinct = new HashSet<>();
            for (int i = Math.max(0, recent.size() - 5); i < recent.size(); i++) {
                int level = recent.get(i);
                if (level > 0) {
                    successes++;
                    distinct.add(level);
                }
            }
            return successes >= 3 && distinct.size() >= 2;
        }

        boolean mastered() {
            return achieved;
        }
    }

    static State record(State previous, int level, boolean success, int mistakes, int hints, String day) {
        if (level <= 0) return previous;
        boolean independent = success && hints == 0 && mistakes <= 1;
        List<Integer> recent = new ArrayList<>(previous.recent);
        if (recent.size() == 6) recent.remove(0);
        recent.add(independent ? level : 0);
        Set<Integer> levels = new HashSet<>(previous.levels);
        Set<String> days = new HashSet<>(previous.days);
        if (independent) {
            if (levels.size() < 3) levels.add(level);
            if (days.size() < 2) days.add(day);
        }
        return new State(recent, levels, days, previous.mastered());
    }
}
