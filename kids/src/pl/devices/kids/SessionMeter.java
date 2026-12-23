package pl.devices.kids;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Czysty licznik aktywnych sesji ekranowych (bez zależności od Androida), odporny na przejścia
 * A→B tej samej klasy (np. „Następny odcinek”: PAUSED A → RESUMED B → STOPPED A).
 */
final class SessionMeter {
    private final Map<String, Integer> active = new HashMap<>();
    private final Map<String, Integer> pendingStop = new HashMap<>();
    private final List<long[]> sessions = new ArrayList<>();
    private int totalActive = 0;
    private long start = -1;

    void onResumed(String key, long ts) {
        if (totalActive == 0) start = ts;
        totalActive++;
        active.put(key, active.getOrDefault(key, 0) + 1);
    }

    void onPaused(String key, long ts) {
        int cur = active.getOrDefault(key, 0);
        if (cur <= 0) return;
        if (cur == 1) active.remove(key);
        else active.put(key, cur - 1);
        pendingStop.put(key, pendingStop.getOrDefault(key, 0) + 1);
        totalActive--;
        if (totalActive == 0) close(ts);
    }

    void onStopped(String key, long ts) {
        int pend = pendingStop.getOrDefault(key, 0);
        if (pend > 0) {
            if (pend == 1) pendingStop.remove(key);
            else pendingStop.put(key, pend - 1);
            return;
        }
        // Awaryjne zamknięcie bez wcześniejszego PAUSED.
        int cur = active.getOrDefault(key, 0);
        if (cur <= 0) return;
        if (cur == 1) active.remove(key);
        else active.put(key, cur - 1);
        totalActive--;
        if (totalActive == 0) close(ts);
    }

    /**
     * Na wierzchu stanął ekran spoza limitu, a naraz działa tylko jeden. Gra lub film, które „nadal trwają”,
     * zgubiły więc swój koniec i liczyłyby się do północy.
     */
    void onOtherScreen(long ts) {
        close(ts);
        totalActive = 0;
        active.clear();
    }

    void onShutdown(long ts) {
        onOtherScreen(ts);
        pendingStop.clear();
    }

    private void close(long ts) {
        if (start >= 0 && ts > start) sessions.add(new long[] {start, ts});
        start = -1;
    }

    /** Odcinki [od, do] po kolei; trwający kończy się w chwili `now`. */
    List<long[]> finish(long now) {
        close(now);
        return sessions;
    }
}
