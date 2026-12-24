package pl.devices.kids;

import android.app.AlarmManager;
import android.app.AppOpsManager;
import android.app.PendingIntent;
import android.app.admin.DevicePolicyManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Process;
import android.os.SystemClock;
import android.os.UserManager;
import android.provider.Settings;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Czas ekranowy w blokach, słuchanie w oknie godzin, tryb rodzica i polityki Device Ownera. */
final class Policy {
    static final String YT = "com.google.android.apps.youtube.kids";
    static final String DEFAULT_PROFILE = ProfileRules.DEFAULT_PROFILE;
    static final String GUEST_PROFILE = ProfileRules.GUEST_PROFILE;
    static final long MIN = 60_000L;
    private static final long PIN_LOCK_DURATION = 5 * MIN;
    private static final Object PROFILE_LOCK = new Object();

    static final String[] RESTRICTIONS = {
        UserManager.DISALLOW_FACTORY_RESET,
        UserManager.DISALLOW_ADD_USER,
        UserManager.DISALLOW_SAFE_BOOT,
        UserManager.DISALLOW_INSTALL_UNKNOWN_SOURCES_GLOBALLY,
        UserManager.DISALLOW_UNINSTALL_APPS,
        UserManager.DISALLOW_MODIFY_ACCOUNTS,
        UserManager.DISALLOW_CONFIG_DATE_TIME,
    };

    private Policy() {
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("kids", Context.MODE_PRIVATE);
    }

    static ComponentName admin(Context c) {
        return new ComponentName(c, Admin.class);
    }

    static DevicePolicyManager dpm(Context c) {
        return c.getSystemService(DevicePolicyManager.class);
    }

    static boolean isOwner(Context c) {
        return dpm(c).isDeviceOwnerApp(c.getPackageName());
    }

    static boolean isInstalled(Context c, String pkg) {
        try {
            c.getPackageManager().getPackageInfo(pkg, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    /** Włączone i zainstalowane aplikacje zewnętrzne dopuszczone w trybie lock task. */
    static List<String> allowedExternalPackages(Context c, Library.Catalog cat) {
        LinkedHashSet<String> pkgs = new LinkedHashSet<>();
        for (Library.ExternalApp app : cat.externalApps) {
            if (app.enabled && isInstalled(c, app.pkg)) {
                pkgs.add(app.pkg);
            }
        }
        return new ArrayList<>(pkgs);
    }

    /**
     * Wszystkie pakiety zewnętrzne, które dziś podlegały limitowi (aktualny manifest + zapamiętane w prefs),
     * żeby usunięcie apki z manifestu w trakcie dnia nie zwracało wykorzystanych minut ani nie zostawiało zawieszenia.
     */
    private static Set<String> trackedExternalPackages(Context c, Library.Catalog cat, long now) {
        SharedPreferences p = prefs(c);
        long today = at(now, 0, 0);
        Set<String> storedToday = p.getLong("trackedDay", 0) == today
            ? new HashSet<>(p.getStringSet("trackedTodayPkgs", Collections.emptySet()))
            : new HashSet<>();
        Set<String> managed = new HashSet<>(p.getStringSet("managedExternalPkgs", Collections.emptySet()));

        Set<String> current = new LinkedHashSet<>();
        for (Library.ExternalApp app : cat.externalApps) {
            current.add(app.pkg);
        }

        boolean changed = storedToday.addAll(current) || p.getLong("trackedDay", 0) != today;
        boolean managedChanged = managed.addAll(current);
        if (changed || managedChanged) {
            p.edit()
                .putLong("trackedDay", today)
                .putStringSet("trackedTodayPkgs", storedToday)
                .putStringSet("managedExternalPkgs", managed)
                .apply();
        }

        Set<String> union = new LinkedHashSet<>();
        union.add(YT);
        union.addAll(current);
        union.addAll(storedToday);
        union.addAll(managed);
        return union;
    }

    static void setup(Context c) {
        setup(c, Library.load(c));
    }

    static void setup(Context c, Library.Catalog cat) {
        if (!isOwner(c)) return;
        DevicePolicyManager d = dpm(c);
        IntentFilter home = new IntentFilter(Intent.ACTION_MAIN);
        home.addCategory(Intent.CATEGORY_HOME);
        home.addCategory(Intent.CATEGORY_DEFAULT);
        d.addPersistentPreferredActivity(admin(c), home, new ComponentName(c, HomeActivity.class));

        List<String> lockPkgs = new ArrayList<>();
        lockPkgs.add(c.getPackageName());
        lockPkgs.addAll(allowedExternalPackages(c, cat));
        d.setLockTaskPackages(admin(c), lockPkgs.toArray(new String[0]));
        // Bez Home, powiadomień i Ostatnich; obce aktywności nie wejdą też do zablokowanego zadania.
        d.setLockTaskFeatures(admin(c), DevicePolicyManager.LOCK_TASK_FEATURE_BLOCK_ACTIVITY_START_IN_TASK);
    }

    static void restrictions(Context c, boolean on) {
        if (!isOwner(c)) return;
        for (String r : RESTRICTIONS) {
            if (on) dpm(c).addUserRestriction(admin(c), r);
            else dpm(c).clearUserRestriction(admin(c), r);
        }
    }

    /** Debloat przez Device Ownera: ukrycie jest odwracalne i nie wymaga roota. */
    static String hide(Context c, String[] pkgs, boolean hidden) {
        if (!isOwner(c) || pkgs == null) return "not owner or no pkgs";
        StringBuilder sb = new StringBuilder();
        for (String p : pkgs) {
            sb.append(p).append('=').append(dpm(c).setApplicationHidden(admin(c), p, hidden)).append(' ');
        }
        return sb.toString().trim();
    }

    // --- czas ---

    /** Znacznik czasu dzisiejszej (lub jutrzejszej) godziny podanej w minutach od północy. */
    static long at(long now, int dayOffset, int minuteOfDay) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        cal.add(Calendar.DAY_OF_MONTH, dayOffset);
        cal.set(Calendar.HOUR_OF_DAY, minuteOfDay / 60);
        cal.set(Calendar.MINUTE, minuteOfDay % 60);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        return cal.getTimeInMillis();
    }

    static String clock(long ts) {
        return String.format(Locale.ROOT, "%tR", ts);
    }

    /** Minuty jednego bloku ekranu; ile jest bloków i jak długa jest przerwa, mówi ScreenBlocks. */
    static int limitMin(Context c) {
        return prefs(c).getInt("limit", 40);
    }

    static int fromMin(Context c) {
        return prefs(c).getInt("from", 7 * 60);
    }

    static int toMin(Context c) {
        return prefs(c).getInt("to", 19 * 60 + 30);
    }

    /** Dzisiejszy koniec okna: przedłużenie przez rodzica przesuwa go do 20:00. */
    static int closeMin(Context c, long now) {
        return PolicyRules.closeMinutes(toMin(c), bonusToday(c, now) > 0);
    }

    static boolean isWithinHours(Context c, long now) {
        return now >= at(now, 0, fromMin(c)) && now < at(now, 0, closeMin(c, now));
    }

    static int bonusToday(Context c, long now) {
        SharedPreferences p = prefs(c);
        return p.getLong("bonusDay", 0) == at(now, 0, 0) ? p.getInt("bonusMin", 0) : 0;
    }

    /** Przedłużenie przez rodzica: dodatkowe minuty i późniejszy koniec okna, tylko na dziś. */
    static void extendToday(Context c, int min) {
        long now = System.currentTimeMillis();
        prefs(c).edit()
            .putLong("bonusDay", at(now, 0, 0))
            .putInt("bonusMin", Math.max(0, bonusToday(c, now) + min))
            .apply();
    }

    static boolean hasUsageAccess(Context c) {
        AppOpsManager ops = c.getSystemService(AppOpsManager.class);
        return ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName())
            == AppOpsManager.MODE_ALLOWED;
    }

    private static boolean isTimedScreenEvent(Context c, Set<String> externalPkgs, String pkg, String cls) {
        if (pkg == null) return false;
        if (externalPkgs.contains(pkg)) return true;
        if (c.getPackageName().equals(pkg) && cls != null) {
            return VideoPlayerActivity.class.getName().equals(cls)
                || GameActivity.class.getName().equals(cls);
        }
        return false;
    }

    /**
     * Dzisiejsze sesje ekranowe (zewnętrzne apki + nasze odtwarzanie wideo + gry HTML5).
     * Ekran główny i słuchanie audio nie wchodzą do limitu ekranowego.
     */
    private static List<long[]> screenSessions(Context c, long now, Library.Catalog cat) {
        Set<String> externalPkgs = trackedExternalPackages(c, cat, now);
        UsageEvents events = c.getSystemService(UsageStatsManager.class).queryEvents(at(now, 0, 0), now);
        UsageEvents.Event e = new UsageEvents.Event();
        SessionMeter meter = new SessionMeter();
        while (events.hasNextEvent()) {
            events.getNextEvent(e);
            int type = e.getEventType();
            long ts = e.getTimeStamp();
            if (type == UsageEvents.Event.DEVICE_SHUTDOWN) {
                meter.onShutdown(ts);
                continue;
            }
            String pkg = e.getPackageName();
            String cls = e.getClassName();
            if (!isTimedScreenEvent(c, externalPkgs, pkg, cls)) {
                if (type == UsageEvents.Event.ACTIVITY_RESUMED) meter.onOtherScreen(ts);
                continue;
            }
            String key = pkg + "/" + (cls != null ? cls : "");
            if (type == UsageEvents.Event.ACTIVITY_RESUMED) meter.onResumed(key, ts);
            else if (type == UsageEvents.Event.ACTIVITY_PAUSED) meter.onPaused(key, ts);
            else if (type == UsageEvents.Event.ACTIVITY_STOPPED) meter.onStopped(key, ts);
        }
        return meter.finish(now);
    }

    /** Dzisiejsze bloki ekranu; bez dostępu do statystyk nie ma żadnego (blokada domyślna). */
    static ScreenBlocks screenBlocks(Context c, long now, Library.Catalog cat) {
        if (!hasUsageAccess(c)) return new ScreenBlocks(List.of(), List.of(), now, 0, 0);
        return new ScreenBlocks(screenSessions(c, now, cat), visits(c, now), now,
            limitMin(c) * MIN, bonusToday(c, now) * MIN);
    }

    /** Pozostały czas ekranowy; 0 w przerwie, po wykorzystaniu puli dnia i poza oknem godzin. */
    static long remainingMs(Context c, long now, ScreenBlocks blocks) {
        return isWithinHours(c, now) ? Math.min(blocks.leftMs(), at(now, 0, closeMin(c, now)) - now) : 0;
    }

    /** Kiedy po trwającej przerwie wróci ekran; 0, gdy działa albo dziś już nie wróci. */
    static long breakEndMs(Context c, long now, ScreenBlocks blocks) {
        long end = blocks.breakEndMs();
        return end < at(now, 0, closeMin(c, now)) ? end : 0;
    }

    /** Odcinki [od, do], w których telefon miał gość albo rodzic: zakończone i trwające. */
    private static List<long[]> visits(Context c, long now) {
        SharedPreferences p = prefs(c);
        List<long[]> out = new ArrayList<>();
        for (String v : p.getStringSet("visits", Collections.emptySet())) {
            String[] ends = v.split("-");
            out.add(new long[] {Long.parseLong(ends[0]), Long.parseLong(ends[1])});
        }
        if (p.getLong("guestUntil", 0) != 0) out.add(new long[] {p.getLong("guestStartWall", now), now});
        if (p.getLong("parentUntil", 0) != 0) out.add(new long[] {p.getLong("parentStartWall", now), now});
        return out;
    }

    /** Zapisuje koniec wizyty, żeby jej czas nie obciążył dziecka ani nie przedłużył mu przerwy. */
    private static SharedPreferences.Editor endVisit(SharedPreferences p, String startKey) {
        long now = System.currentTimeMillis();
        Set<String> visits = new HashSet<>(p.getStringSet("visits", Collections.emptySet()));
        visits.removeIf(v -> Long.parseLong(v.split("-")[1]) < at(now, 0, 0));
        visits.add(p.getLong(startKey, now) + "-" + now);
        return p.edit().putStringSet("visits", visits);
    }

    /** Słuchanie audiobooków jest poza limitem ekranu — działa w całym oknie godzin. */
    static boolean canPlayAudio(Context c, long now) {
        return parentMode(c) || isGuestMode(c) || isWithinHours(c, now);
    }

    // --- profile dzieci i tryb gościa (czysty pokaz bez ruszania głównego profilu) ---

    static String normalizeProfileSlug(String raw) {
        return ProfileRules.normalizeSlug(raw);
    }

    static boolean isGuestMode(Context c) {
        synchronized (PROFILE_LOCK) {
            SharedPreferences p = prefs(c);
            if (!GUEST_PROFILE.equals(p.getString("activeProfile", DEFAULT_PROFILE))) return false;
            return p.getLong("guestUntil", 0) > SystemClock.elapsedRealtime()
                && p.getInt("guestBoot", -1) == bootCount(c);
        }
    }

    static long guestRemainingMs(Context c) {
        synchronized (PROFILE_LOCK) {
            if (!isGuestMode(c)) return 0;
            return Math.max(0, prefs(c).getLong("guestUntil", 0) - SystemClock.elapsedRealtime());
        }
    }

    static String activeProfileId(Context c) {
        synchronized (PROFILE_LOCK) {
            SharedPreferences p = prefs(c);
            String id = p.getString("activeProfile", DEFAULT_PROFILE);
            if (GUEST_PROFILE.equals(id) && !isGuestMode(c)) {
                // Tryb gościa wygasł albo nastąpił restart — wracamy bezpiecznie do poprzedniego profilu.
                endGuestMode(c);
                id = p.getString("activeProfile", DEFAULT_PROFILE);
            }
            if (!ProfileRules.isSafeProfileId(id)) return DEFAULT_PROFILE;
            if (!DEFAULT_PROFILE.equals(id) && !GUEST_PROFILE.equals(id)
                && !p.getStringSet("savedProfiles", Collections.emptySet()).contains(id)) {
                // Migracja ze starszego identyfikatora profilu głównego bez ruszania zapisów w state/.
                p.edit().putString("activeProfile", DEFAULT_PROFILE).apply();
                return DEFAULT_PROFILE;
            }
            return id;
        }
    }

    /** Profil dziecka, także w czasie pokazu dla gościa. */
    static String childProfileId(Context c) {
        synchronized (PROFILE_LOCK) {
            String id = activeProfileId(c);
            return GUEST_PROFILE.equals(id)
                ? ProfileRules.restoreTargetAfterGuest(prefs(c).getString("guestPrevProfile", DEFAULT_PROFILE)) : id;
        }
    }

    static String activeProfileName(Context c) {
        return profileDisplayName(c, activeProfileId(c));
    }

    static void startGuestMode(Context c, int minutes, boolean resetState) {
        synchronized (PROFILE_LOCK) {
            SharedPreferences p = prefs(c);
            if (GUEST_PROFILE.equals(p.getString("activeProfile", DEFAULT_PROFILE))) {
                endGuestMode(c);
            }
            if (resetState) {
                Library.resetProfileState(c, GUEST_PROFILE);
            }
            String cur = p.getString("activeProfile", DEFAULT_PROFILE);
            String prev = ProfileRules.restoreTargetAfterGuest(cur);
            p.edit()
                .putString("activeProfile", GUEST_PROFILE)
                .putString("guestPrevProfile", prev)
                .putLong("guestUntil", SystemClock.elapsedRealtime() + Math.max(5, minutes) * MIN)
                .putInt("guestBoot", bootCount(c))
                .putLong("guestStartWall", System.currentTimeMillis())
                .commit();
        }
    }

    static void endGuestMode(Context c) {
        synchronized (PROFILE_LOCK) {
            SharedPreferences p = prefs(c);
            if (!GUEST_PROFILE.equals(p.getString("activeProfile", DEFAULT_PROFILE))
                && p.getLong("guestUntil", 0) == 0) {
                return;
            }
            String restoreTo = ProfileRules.restoreTargetAfterGuest(p.getString("guestPrevProfile", DEFAULT_PROFILE));
            if (!DEFAULT_PROFILE.equals(restoreTo)
                && !p.getStringSet("savedProfiles", Collections.emptySet()).contains(restoreTo)) {
                restoreTo = DEFAULT_PROFILE;
            }
            endVisit(p, "guestStartWall")
                .putString("activeProfile", restoreTo)
                .putLong("guestUntil", 0)
                .remove("guestPrevProfile")
                .commit();
        }
    }

    static boolean clearExpiredGuestMode(Context c) {
        synchronized (PROFILE_LOCK) {
            SharedPreferences p = prefs(c);
            if (!GUEST_PROFILE.equals(p.getString("activeProfile", DEFAULT_PROFILE))) return false;
            if (isGuestMode(c)) return false;
            endGuestMode(c);
            return true;
        }
    }

    static String switchProfile(Context c, String rawName) {
        synchronized (PROFILE_LOCK) {
            String slug = normalizeProfileSlug(rawName);
            if (DEFAULT_PROFILE.equals(slug)) {
                if (GUEST_PROFILE.equals(prefs(c).getString("activeProfile", DEFAULT_PROFILE))) {
                    endGuestMode(c);
                }
                prefs(c).edit().putString("activeProfile", DEFAULT_PROFILE).commit();
                return DEFAULT_PROFILE;
            }
            if (GUEST_PROFILE.equals(slug)) {
                // Zgodnie z docs/pixel8a-setup.md: `kidsctl.sh profile gosc` daje czysty start.
                startGuestMode(c, 45, true);
                return GUEST_PROFILE;
            }
            if (GUEST_PROFILE.equals(prefs(c).getString("activeProfile", DEFAULT_PROFILE))) {
                endGuestMode(c);
            }
            String display = rawName != null ? rawName.trim() : slug;
            if (display.isEmpty()) display = slug;
            if (display.length() > 24) display = display.substring(0, 24);
            SharedPreferences p = prefs(c);
            Set<String> saved = new HashSet<>(p.getStringSet("savedProfiles", Collections.emptySet()));
            saved.add(slug);
            p.edit()
                .putString("activeProfile", slug)
                .putString("profileName_" + slug, display)
                .putStringSet("savedProfiles", saved)
                .commit();
            return slug;
        }
    }

    static List<String> listSavedProfileSlugs(Context c) {
        List<String> out = new ArrayList<>(prefs(c).getStringSet("savedProfiles", Collections.emptySet()));
        Collections.sort(out);
        return out;
    }

    static String profileDisplayName(Context c, String slug) {
        if (GUEST_PROFILE.equals(slug)) return "Gość";
        String stored = prefs(c).getString("profileName_" + slug, null);
        if (stored != null && !stored.isEmpty()) return stored;
        if (DEFAULT_PROFILE.equals(slug)) return "Główny";
        return slug;
    }

    // --- tryb rodzica ---

    // Termin w zegarze monotonicznym (odporny na zmianę godziny), ważny tylko w bieżącym uruchomieniu.

    private static int bootCount(Context c) {
        return Settings.Global.getInt(c.getContentResolver(), Settings.Global.BOOT_COUNT, 0);
    }

    static boolean parentMode(Context c) {
        SharedPreferences p = prefs(c);
        return p.getLong("parentUntil", 0) > SystemClock.elapsedRealtime()
            && p.getInt("parentBoot", -1) == bootCount(c);
    }

    static void startParentMode(Context c, int minutes) {
        SharedPreferences p = prefs(c);
        SharedPreferences.Editor e = p.edit()
            .putLong("parentUntil", SystemClock.elapsedRealtime() + minutes * MIN)
            .putInt("parentBoot", bootCount(c));
        if (p.getLong("parentUntil", 0) == 0) e.putLong("parentStartWall", System.currentTimeMillis());
        e.apply();
    }

    static void endParentMode(Context c) {
        synchronized (PROFILE_LOCK) {
            SharedPreferences p = prefs(c);
            if (p.getLong("parentUntil", 0) == 0) return;
            endVisit(p, "parentStartWall").putLong("parentUntil", 0).apply();
        }
    }

    /** Czy tryb rodzica właśnie wygasł (wtedy trzeba wrócić do blokady). */
    static boolean clearExpiredParentMode(Context c) {
        if (prefs(c).getLong("parentUntil", 0) == 0 || parentMode(c)) return false;
        endParentMode(c);
        return true;
    }

    static boolean hasPin(Context c) {
        return prefs(c).contains("pin");
    }

    static void setPin(Context c, String pin) {
        clearPinLock(prefs(c).edit()).putString("pin", PolicyRules.hashPin(pin)).putInt("pinFails", 0).apply();
    }

    private static SharedPreferences.Editor clearPinLock(SharedPreferences.Editor editor) {
        return editor.remove("pinLockedUntil").remove("pinLockBoot").remove("pinLockWallUntil");
    }

    private static boolean pinLocked(SharedPreferences p, long now, int boot) {
        long until = p.getLong("pinLockedUntil", 0);
        int lockBoot = p.getInt("pinLockBoot", -1);
        if (until <= 0 || lockBoot < 0) return false;
        if (lockBoot == boot) return until > now;

        // Po restarcie odtwórz pozostały czas i wróć do zegara monotonicznego.
        long remaining = p.getLong("pinLockWallUntil", 0) - System.currentTimeMillis();
        if (remaining <= 0) return false;
        p.edit().putLong("pinLockedUntil", now + Math.min(remaining, PIN_LOCK_DURATION))
            .putInt("pinLockBoot", boot).apply();
        return true;
    }

    /** Ile minut potrwa jeszcze blokada PIN-u po trzech pomyłkach. 0 oznacza, że można próbować. */
    static int pinLockMinutes(Context c) {
        SharedPreferences p = prefs(c);
        long now = SystemClock.elapsedRealtime();
        if (!pinLocked(p, now, bootCount(c))) return 0;
        return (int) ((p.getLong("pinLockedUntil", 0) - now + 59_999) / 60_000);
    }

    /** Po 3 błędach PIN jest zablokowany na 5 minut. */
    static boolean checkPin(Context c, String pin) {
        SharedPreferences p = prefs(c);
        long now = SystemClock.elapsedRealtime();
        int boot = bootCount(c);
        if (pinLocked(p, now, boot)) return false;

        SharedPreferences.Editor e = clearPinLock(p.edit());
        String stored = p.getString("pin", null);
        if (PolicyRules.verifyPin(pin, stored)) {
            if (PolicyRules.needsPinRehash(stored)) {
                try {
                    e.putString("pin", PolicyRules.hashPin(pin));
                } catch (IllegalStateException ex) {
                    // Nieudana zmiana formatu nie może zamknąć rodzicowi drogi; stary hash dalej działa.
                }
            }
            e.putInt("pinFails", 0).apply();
            return true;
        }
        int fails = p.getInt("pinFails", 0) + 1;
        if (fails >= 3) {
            // Zapisz blokadę na dysku przed powrotem do ekranu PIN-u.
            e.putInt("pinFails", 0).putLong("pinLockedUntil", now + PIN_LOCK_DURATION)
                .putInt("pinLockBoot", boot)
                .putLong("pinLockWallUntil", System.currentTimeMillis() + PIN_LOCK_DURATION)
                .commit();
        } else {
            e.putInt("pinFails", fails).apply();
        }
        return false;
    }

    // --- egzekwowanie ---

    static boolean enforce(Context c) {
        return enforce(c, Library.load(c));
    }

    /** Zawiesza/odwiesza zewnętrzne apki i planuje następną kontrolę. Zwraca, czy ekran jest zablokowany. */
    static boolean enforce(Context c, Library.Catalog cat) {
        long now = System.currentTimeMillis();
        boolean parent = parentMode(c);
        boolean guest = isGuestMode(c);
        long open = at(now, 0, fromMin(c));
        long close = at(now, 0, closeMin(c, now));
        ScreenBlocks blocks = screenBlocks(c, now, cat);
        long remaining = remainingMs(c, now, blocks);
        boolean screenBlocked = !parent && !guest && remaining <= 0;

        if (isOwner(c)) {
            Set<String> allowed = new HashSet<>(allowedExternalPackages(c, cat));
            List<String> toSuspend = new ArrayList<>();
            List<String> toUnsuspend = new ArrayList<>();
            for (String pkg : trackedExternalPackages(c, cat, now)) {
                if (!isInstalled(c, pkg)) continue;
                boolean shouldSuspend = !parent && (screenBlocked || !allowed.contains(pkg));
                if (shouldSuspend) toSuspend.add(pkg);
                else toUnsuspend.add(pkg);
            }
            if (!toSuspend.isEmpty()) {
                dpm(c).setPackagesSuspended(admin(c), toSuspend.toArray(new String[0]), true);
            }
            if (!toUnsuspend.isEmpty()) {
                dpm(c).setPackagesSuspended(admin(c), toUnsuspend.toArray(new String[0]), false);
            }
        }

        if (parent) {
            schedule(c, AlarmManager.ELAPSED_REALTIME_WAKEUP, prefs(c).getLong("parentUntil", 0));
        } else if (guest) {
            schedule(c, AlarmManager.ELAPSED_REALTIME_WAKEUP, prefs(c).getLong("guestUntil", 0));
        } else if (now < open) {
            schedule(c, AlarmManager.RTC_WAKEUP, open + 1000);
        } else if (now >= close) {
            schedule(c, AlarmManager.RTC_WAKEUP, at(now, 1, fromMin(c)) + 1000);
        } else if (!screenBlocked) {
            schedule(c, AlarmManager.RTC_WAKEUP, Math.min(now + remaining + 1000, close + 1000));
        } else {
            // Ekran zablokowany: wróci po przerwie, a gdy dziś już nie, słuchanie trwa do końca okna godzin.
            long breakEnd = breakEndMs(c, now, blocks);
            schedule(c, AlarmManager.RTC_WAKEUP, (breakEnd > 0 ? breakEnd : close) + 1000);
        }
        return screenBlocked;
    }

    /** Egzekwuje politykę i natychmiast wraca na ekran główny, gdy aktywna treść nie ma już uprawnień. */
    static void enforceAndRoute(Context c, boolean parentEnded) {
        long now = System.currentTimeMillis();
        Library.Catalog cat = Library.load(c);
        boolean screenBlocked = enforce(c, cat);
        boolean audioAllowed = canPlayAudio(c, now);

        if (parentEnded || !audioAllowed) {
            AudioPlayerActivity.stopActivePlayback(c);
            goHome(c);
            return;
        }
        if (screenBlocked && !AudioPlayerActivity.isActive()) {
            goHome(c);
        }
    }

    static void goHome(Context c) {
        // HomeActivity ma singleTask — wyczyści otwarty odtwarzacz wideo i gry, a jako Device Owner może startować z tła.
        Intent home = new Intent(c, HomeActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        c.startActivity(home);
    }

    private static void schedule(Context c, int type, long at) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 0, new Intent(c, AlarmReceiver.class),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(type, at, pi);
        else am.setAndAllowWhileIdle(type, at, pi);
    }

    static boolean isAutoBrightness(Context c) {
        return Settings.System.getInt(c.getContentResolver(),
            Settings.System.SCREEN_BRIGHTNESS_MODE,
            Settings.System.SCREEN_BRIGHTNESS_MODE_AUTOMATIC)
            == Settings.System.SCREEN_BRIGHTNESS_MODE_AUTOMATIC;
    }

    static int screenBrightness(Context c) {
        return Settings.System.getInt(c.getContentResolver(),
            Settings.System.SCREEN_BRIGHTNESS, 37);
    }

    /** Percepcyjna skala suwaka 0..100 <-> 4..255 (na ekranie OLED Pixela 8a mała zmiana w dole to duży skok nitów). */
    static int pctToBrightness(int pct) {
        double p = Math.max(0.0, Math.min(100.0, pct)) / 100.0;
        return Math.max(4, Math.min(255, (int) Math.round(4.0 + 251.0 * Math.pow(p, 2.2))));
    }

    static int brightnessToPct(int raw) {
        double norm = Math.max(0.0, Math.min(251.0, raw - 4)) / 251.0;
        return Math.max(0, Math.min(100, (int) Math.round(100.0 * Math.pow(norm, 1.0 / 2.2))));
    }

    static boolean setBrightnessAuto(Context c) {
        if (!isOwner(c)) return false;
        try {
            dpm(c).setSystemSetting(admin(c),
                Settings.System.SCREEN_BRIGHTNESS_MODE,
                String.valueOf(Settings.System.SCREEN_BRIGHTNESS_MODE_AUTOMATIC));
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    static boolean setBrightnessManual(Context c, int rawLevel) {
        if (!isOwner(c)) return false;
        int clamped = Math.max(4, Math.min(255, rawLevel));
        try {
            DevicePolicyManager d = dpm(c);
            ComponentName a = admin(c);
            d.setSystemSetting(a, Settings.System.SCREEN_BRIGHTNESS_MODE,
                String.valueOf(Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL));
            d.setSystemSetting(a, Settings.System.SCREEN_BRIGHTNESS, String.valueOf(clamped));
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    static String status(Context c) {
        long now = System.currentTimeMillis();
        Library.Catalog cat = Library.load(c);
        ScreenBlocks blocks = screenBlocks(c, now, cat);
        long breakEnd = breakEndMs(c, now, blocks);
        List<String> allowed = allowedExternalPackages(c, cat);
        return "owner=" + isOwner(c)
            + " usageAccess=" + hasUsageAccess(c)
            + " apps=" + String.join(",", allowed)
            + " library=" + cat.videos.size() + "s/" + cat.totalEpisodes() + "v/"
            + cat.audio.size() + "a/" + cat.games.size() + "g"
            + (cat.loadError != null ? " loadError=" + cat.loadError : "")
            + " pin=" + hasPin(c)
            + " limit=" + ScreenBlocks.PER_DAY + "x" + limitMin(c) + "+" + bonusToday(c, now)
            + " hours=" + PolicyRules.formatMinutes(fromMin(c)) + "-" + PolicyRules.formatMinutes(closeMin(c, now))
            + " usedMin=" + blocks.usedMs() / MIN
            + " remainingMin=" + remainingMs(c, now, blocks) / MIN
            + (breakEnd > 0 ? " breakUntil=" + clock(breakEnd) : "")
            + " audioAllowed=" + canPlayAudio(c, now)
            + " parentMode=" + parentMode(c)
            + " profile=" + activeProfileId(c)
            + (isGuestMode(c) ? " guestMin=" + Math.max(1, guestRemainingMs(c) / MIN) : "");
    }
}
