package pl.devices.kids;

import java.util.ArrayList;
import java.util.List;

/** Postęp w jednej grze: ostatnie oceniane próby i to, ile trasy dziecko już zaliczyło. */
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

        State() {
            this(List.of());
        }

        State(List<Integer> recent) {
            this.recent = List.copyOf(recent);
        }

        String recentSummary() {
            if (recent.isEmpty()) return "";
            int count = 0;
            for (int level : recent) if (level > 0) count++;
            return "Ostatnie ocenione próby · " + count + " z " + recent.size()
                + " ukończono bez podpowiedzi 💡 i z najwyżej jednym błędem.";
        }
    }

    /** Opanowana gra to zaliczona połowa jej trasy. Trzy pierwsze plansze z trzystu to jeszcze samouczek. */
    static boolean mastered(int done, int total) {
        return total > 0 && done * 2 >= total;
    }

    /** Zaliczone samodzielnie: bez żarówki i z najwyżej jedną pomyłką. */
    static boolean independent(int level, boolean success, int mistakes, int hints) {
        return level > 0 && success && hints == 0 && mistakes <= 1;
    }

    static State record(State previous, int level, boolean success, int mistakes, int hints) {
        if (level <= 0) return previous;
        List<Integer> recent = new ArrayList<>(previous.recent);
        if (recent.size() == 6) recent.remove(0);
        recent.add(independent(level, success, mistakes, hints) ? level : 0);
        return new State(recent);
    }
}
