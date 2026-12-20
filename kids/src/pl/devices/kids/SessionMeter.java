package pl.devices.kids;

import java.util.HashMap;
import java.util.Map;

/**
 * Czysty licznik aktywnych sesji ekranowych (bez zależności od Androida), odporny na przejścia
 * A→B tej samej klasy (np. „Następny odcinek”: PAUSED A → RESUMED B → STOPPED A).
 */
final class SessionMeter {
    private final Map<String, Integer> active = new HashMap<>();
    private final Map<String, Integer> pendingStop = new HashMap<>();
    private int totalActive = 0;
    private long total = 0;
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
        if (totalActive == 0 && start >= 0) {
            total += Math.max(0, ts - start);
            start = -1;
        }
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
        if (totalActive == 0 && start >= 0) {
            total += Math.max(0, ts - start);
            start = -1;
        }
    }

    void onShutdown(long ts) {
        if (start >= 0) total += Math.max(0, ts - start);
        start = -1;
        totalActive = 0;
        active.clear();
        pendingStop.clear();
    }

    long finish(long now) {
        long res = total;
        if (start >= 0) res += Math.max(0, now - start);
        return res;
    }
}
