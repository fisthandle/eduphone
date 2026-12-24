package pl.devices.kids;

import java.util.List;

/**
 * Czas ekranu w blokach (bez zależności od Androida): najwyżej jeden limit naraz, potem co najmniej 2,5 h przerwy,
 * a w całym dniu tyle minut, ile mieszczą dwa bloki i bonus rodzica. Nowy blok otwiera każda tak długa przerwa,
 * także gdy dziecko samo odłoży telefon wcześniej. Podział wynika tylko z dzisiejszych sesji, więc nie gubi go
 * restart ani spóźniony alarm, a bonus dodany później nie przesuwa minionej przerwy.
 */
final class ScreenBlocks {
    static final int PER_DAY = 2;
    static final long BREAK_MS = 150 * 60_000L;
    /** Tyle przed końcem ostrzega lektor. Na krótszą resztę puli nie otwieramy już kolejnego bloku. */
    static final long WARNING_MS = 5 * 60_000L;
    private static final long MINUTE_MS = 60_000L;

    private final long limitMs;
    private final long longestMs;
    private final long poolMs;
    private int number = 1;
    private long earlierMs = 0;
    private long blockMs = 0;
    private long lastUseMs = -1;

    /**
     * @param sessions dzisiejsze odcinki [od, do] użycia ekranu, po kolei
     * @param visits odcinki [od, do], w których telefon miał gość albo rodzic; zaczęte wtedy sesje się nie liczą
     */
    ScreenBlocks(List<long[]> sessions, List<long[]> visits, long now, long limitMs, long bonusMs) {
        this.limitMs = limitMs;
        longestMs = limitMs + bonusMs;
        poolMs = PER_DAY * limitMs + bonusMs;
        for (long[] s : sessions) {
            if (visits.stream().anyMatch(v -> s[0] >= v[0] && s[0] <= v[1])) continue;
            startNextIfRested(s[0]);
            blockMs += s[1] - s[0];
            lastUseMs = s[1];
        }
        startNextIfRested(now);
    }

    private void startNextIfRested(long ts) {
        if (lastUseMs < 0 || ts < restedAtMs() || !hasNext()) return;
        earlierMs += countedMs();
        blockMs = 0;
        lastUseMs = -1;
        number++;
    }

    /** Pełna minuta, żeby godzina pokazana dziecku zgadzała się z chwilą odblokowania. */
    private long restedAtMs() {
        return (lastUseMs + BREAK_MS + MINUTE_MS - 1) / MINUTE_MS * MINUTE_MS;
    }

    private boolean hasNext() {
        long rest = poolMs - earlierMs - countedMs();
        return rest > 0 && rest >= Math.min(limitMs, WARNING_MS);
    }

    /** Gra zamyka się chwilę po limicie; te sekundy nie skracają następnego bloku. */
    private long countedMs() {
        return Math.min(blockMs, longestMs);
    }

    /** Ile ekranu zostało w bieżącym bloku; 0 w przerwie i po wykorzystaniu puli dnia. */
    long leftMs() {
        return Math.max(0, Math.min(longestMs - blockMs, poolMs - earlierMs - blockMs));
    }

    /** Cała długość bieżącego bloku razem z wykorzystaną częścią. */
    long lengthMs() {
        return blockMs + leftMs();
    }

    /** Dzisiejszy czas ekranu dziecka. */
    long usedMs() {
        return earlierMs + blockMs;
    }

    /** Kiedy po przerwie otworzy się następny blok; 0, gdy ekran działa albo pula dnia się skończyła. */
    long breakEndMs() {
        return leftMs() == 0 && lastUseMs >= 0 && hasNext() ? restedAtMs() : 0;
    }

    /** Jaka część przerwy minęła (0–1): pasek na ekranie głównym rośnie aż do powrotu gier. */
    static float restedPart(long breakEndMs, long now) {
        return Math.max(0f, Math.min(1f, 1f - (float) (breakEndMs - now) / BREAK_MS));
    }

    /**
     * Lektor mówi „zostało pięć minut” tylko wtedy, gdy to prawda. Gdy gra otwiera się na dwie minuty przed końcem,
     * zostaje sam pasek.
     */
    static boolean aboutFiveMinutes(long leftMs) {
        return leftMs <= WARNING_MS && leftMs > WARNING_MS - MINUTE_MS;
    }

    /** Zmienia się z każdym blokiem i bonusem, więc lektor ostrzega raz w każdym z nich. */
    String tag() {
        return number + ":" + longestMs / MINUTE_MS;
    }
}
