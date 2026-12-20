package pl.devices.kids;

import java.util.List;
import java.util.Map;

/** Czyste reguły kolejkowania odcinków (bez zależności od Androida — testowalne w zwykłym JDK). */
final class UnlockRules {
    private UnlockRules() {
    }

    static boolean isEpisodeUnlocked(
            List<String> episodeIds,
            int index,
            String unlockMode,
            int unlockPerDay,
            Map<String, String> completedVideos,
            String today) {
        if (index < 0 || index >= episodeIds.size()) return false;
        if ("all".equals(unlockMode)) return true;
        String id = episodeIds.get(index);
        if (completedVideos.containsKey(id)) return true;

        int completedToday = 0;
        int firstPending = -1;
        for (int i = 0; i < episodeIds.size(); i++) {
            String doneDay = completedVideos.get(episodeIds.get(i));
            if (doneDay != null) {
                if (today.equals(doneDay)) completedToday++;
            } else if (firstPending < 0) {
                firstPending = i;
            }
        }
        return completedToday < Math.max(1, unlockPerDay) && index == firstPending;
    }
}
