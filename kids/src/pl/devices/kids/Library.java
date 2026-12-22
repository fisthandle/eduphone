package pl.devices.kids;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.util.LruCache;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

/** Odczyt zsynchronizowanej biblioteki (library.json), postępu i logów aktywności. */
final class Library {
    static final String ACTION_RELOAD = "pl.devices.kids.ACTION_RELOAD";

    private Library() {
    }

    static final class VideoEpisode {
        final String id;
        final String seriesId;
        final String title;
        final String file;
        final String thumb;
        final int durationSec;

        VideoEpisode(String id, String seriesId, String title, String file, String thumb, int durationSec) {
            this.id = id;
            this.seriesId = seriesId;
            this.title = title;
            this.file = file;
            this.thumb = thumb;
            this.durationSec = durationSec;
        }
    }

    static final class VideoSeries {
        final String id;
        final String title;
        final String lang;
        final int color;
        final String cover;
        final String unlockMode;
        final int unlockPerDay;
        final List<VideoEpisode> episodes;

        VideoSeries(String id, String title, String lang, int color, String cover,
                    String unlockMode, int unlockPerDay, List<VideoEpisode> episodes) {
            this.id = id;
            this.title = title;
            this.lang = lang;
            this.color = color;
            this.cover = cover;
            this.unlockMode = unlockMode;
            this.unlockPerDay = unlockPerDay;
            this.episodes = episodes;
        }

        int indexOfEpisode(String episodeId) {
            if (episodeId == null) return -1;
            for (int i = 0; i < episodes.size(); i++) {
                if (episodes.get(i).id.equals(episodeId)) return i;
            }
            return -1;
        }
    }

    static final class AudioTrack {
        final String id;
        final String storyId;
        final String title;
        final String file;
        final int durationSec;

        AudioTrack(String id, String storyId, String title, String file, int durationSec) {
            this.id = id;
            this.storyId = storyId;
            this.title = title;
            this.file = file;
            this.durationSec = durationSec;
        }
    }

    static final class AudioStory {
        final String id;
        final String title;
        final String lang;
        final int color;
        final String cover;
        final String group;
        final String unlockDate;
        final String credit;
        final List<AudioTrack> tracks;

        AudioStory(String id, String title, String lang, int color, String cover,
                   String group, String unlockDate, String credit, List<AudioTrack> tracks) {
            this.id = id;
            this.title = title;
            this.lang = lang;
            this.color = color;
            this.cover = cover;
            this.group = group;
            this.unlockDate = unlockDate;
            this.credit = credit;
            this.tracks = tracks;
        }

        int indexOfTrack(String trackId) {
            if (trackId == null) return -1;
            for (int i = 0; i < tracks.size(); i++) {
                if (tracks.get(i).id.equals(trackId)) return i;
            }
            return -1;
        }
    }

    static final class GameItem {
        final String id;
        final String title;
        final String lang;
        final int color;
        final String icon;
        final String entry;
        final String group;
        final String tier;
        final String unlockDate;
        final String learningDomain;
        final String learningStage;
        final boolean listening;
        final String goal;
        final String home;
        final String observe;
        final String challenge;
        final Set<String> requiresAny;

        GameItem(String id, String title, String lang, int color, String icon, String entry,
                 String group, String tier, String unlockDate, JSONObject learning) {
            this.id = id;
            this.title = title;
            this.lang = lang;
            this.color = color;
            this.icon = icon;
            this.entry = entry;
            this.group = group;
            this.tier = tier;
            this.unlockDate = unlockDate;
            Object domain = learning != null ? learning.opt("domain") : null;
            Object stage = learning != null ? learning.opt("stage") : null;
            learningDomain = domain instanceof String ? ((String) domain).trim() : null;
            learningStage = stage instanceof String || stage instanceof Number ? stage.toString().trim() : null;
            listening = learning != null && learning.optBoolean("listening", false);
            goal = learning != null ? optNonEmpty(learning, "goal") : null;
            home = learning != null ? optNonEmpty(learning, "home") : null;
            observe = learning != null ? optNonEmpty(learning, "observe") : null;
            challenge = learning != null ? optNonEmpty(learning, "challenge") : null;
            requiresAny = stringSet(learning != null ? learning.optJSONArray("requiresAny") : null);
        }

        boolean hasLesson() {
            return goal != null && home != null && observe != null && challenge != null;
        }
    }

    private static Set<String> stringSet(JSONArray array) {
        if (array == null) return Set.of();
        Set<String> values = new HashSet<>();
        for (int i = 0; i < array.length(); i++) {
            Object value = array.opt(i);
            if (!(value instanceof String)) continue;
            String text = ((String) value).trim();
            if (!text.isEmpty()) values.add(text);
        }
        return values;
    }

    static boolean isGameUnlocked(GameItem g, String today, Set<String> masteredSkills) {
        return g != null && RotationRules.isUnlocked(g.unlockDate, today, g.requiresAny, masteredSkills);
    }

    static final class ShelfResult {
        final List<GameItem> visible;
        final Map<String, String> badges;
        final int restingCount;
        final GameItem nextLocked;
        final int daysUntilNextLocked;
        final RotationRules.State state;
        final Set<String> masteredSkills;

        ShelfResult(List<GameItem> visible, Map<String, String> badges, int restingCount,
                    GameItem nextLocked, int daysUntilNextLocked, RotationRules.State state, Set<String> masteredSkills) {
            this.visible = visible;
            this.badges = badges;
            this.restingCount = restingCount;
            this.nextLocked = nextLocked;
            this.daysUntilNextLocked = daysUntilNextLocked;
            this.state = state;
            this.masteredSkills = masteredSkills;
        }
    }

    static final class ExternalApp {
        final String pkg;
        final String title;
        final String category;
        final boolean home;
        final boolean enabled;

        ExternalApp(String pkg, String title, String category, boolean home, boolean enabled) {
            this.pkg = pkg;
            this.title = title;
            this.category = category;
            this.home = home;
            this.enabled = enabled;
        }
    }

    static final class Adventure {
        final String gameId;
        final String title;
        final String subtitle;
        final int color;
        final String icon;
        final String hash;

        Adventure(String gameId, String title, String subtitle, int color, String icon, String hash) {
            this.gameId = gameId;
            this.title = title;
            this.subtitle = subtitle;
            this.color = color;
            this.icon = icon;
            this.hash = hash;
        }
    }

    static final class Catalog {
        final String loadError;
        final int maxVisibleGames;
        final Adventure adventure;
        final List<VideoSeries> videos;
        final List<AudioStory> audio;
        final List<GameItem> games;
        final List<String> music;
        final Map<String, String> musicTitles;
        final List<ExternalApp> externalApps;

        Catalog(String loadError, int maxVisibleGames, Adventure adventure, List<VideoSeries> videos,
                List<AudioStory> audio, List<GameItem> games, List<String> music,
                Map<String, String> musicTitles, List<ExternalApp> externalApps) {
            this.loadError = loadError;
            this.maxVisibleGames = maxVisibleGames > 0 ? maxVisibleGames : RotationRules.DEFAULT_MAX_VISIBLE;
            this.adventure = adventure;
            this.videos = videos;
            this.audio = audio;
            this.games = games;
            this.music = music;
            this.musicTitles = musicTitles != null ? musicTitles : new HashMap<>();
            this.externalApps = externalApps;
        }

        VideoSeries findSeries(String id) {
            for (VideoSeries s : videos) {
                if (s.id.equals(id)) return s;
            }
            return null;
        }

        AudioStory findStory(String id) {
            for (AudioStory s : audio) {
                if (s.id.equals(id)) return s;
            }
            return null;
        }

        GameItem findGame(String id) {
            for (GameItem g : games) {
                if (g.id.equals(id)) return g;
            }
            return null;
        }

        int totalEpisodes() {
            int n = 0;
            for (VideoSeries s : videos) n += s.episodes.size();
            return n;
        }

        int totalAudioTracks() {
            int n = 0;
            for (AudioStory s : audio) n += s.tracks.size();
            return n;
        }
    }

    static final class Progress {
        final Map<String, String> completedVideos = new HashMap<>();
        final Map<String, Integer> audioPositions = new HashMap<>();
        final Map<String, String> completedAudio = new HashMap<>();
        final RotationRules.State rotation = new RotationRules.State();
        final RotationRules.State audioRotation = new RotationRules.State();
        String lastPlayedGameId;
        JSONObject masteryV2 = new JSONObject();

        MasteryRules.State attemptsFor(String gameId) {
            return readMastery(masteryV2.optJSONObject(gameId));
        }

        Set<String> masteredSkills() {
            Set<String> skills = new HashSet<>();
            for (Iterator<String> it = masteryV2.keys(); it.hasNext(); ) {
                String id = it.next();
                JSONObject skill = masteryV2.optJSONObject(id);
                if (skill != null && Boolean.TRUE.equals(skill.opt("mastered"))) skills.add(id);
            }
            return skills;
        }
    }

    static File baseDir(Context c) {
        File ext = c.getExternalFilesDir(null);
        return ext != null ? ext : c.getFilesDir();
    }

    static File libraryDir(Context c) {
        File d = new File(baseDir(c), "library");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    static final String APP_VERSION = "0.13.1";

    static File stateDir(Context c) {
        return stateDir(c, Policy.activeProfileId(c));
    }

    static File stateDir(Context c, String profileId) {
        String pid = ProfileRules.isSafeProfileId(profileId) ? profileId : Policy.DEFAULT_PROFILE;
        File d = Policy.DEFAULT_PROFILE.equals(pid)
            ? new File(baseDir(c), "state")
            : new File(new File(new File(baseDir(c), "profiles"), pid), "state");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    /** Czyści stan wybranego profilu (np. Gościa przed pokazem). Nigdy nie czyści domyślnego profilu głównego. */
    static synchronized void resetProfileState(Context c, String profileId) {
        if (!ProfileRules.canResetProfile(profileId)) return;
        File dir = new File(new File(new File(baseDir(c), "profiles"), profileId), "state");
        deleteRecursive(dir);
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) {
                for (File child : children) deleteRecursive(child);
            }
        }
        f.delete();
    }

    static File gameStateFile(Context c, String gameId) {
        return gameStateFile(c, Policy.activeProfileId(c), gameId);
    }

    static File gameStateFile(Context c, String profileId, String gameId) {
        if (gameId == null || !gameId.matches("[a-zA-Z0-9_-]{1,64}")) return null;
        File dir = new File(stateDir(c, profileId), "games");
        if (!dir.exists()) dir.mkdirs();
        return new File(dir, gameId + ".json");
    }

    static synchronized String loadGameState(Context c, String gameId) {
        return loadGameState(c, Policy.activeProfileId(c), gameId);
    }

    static synchronized String loadGameState(Context c, String profileId, String gameId) {
        File f = gameStateFile(c, profileId, gameId);
        if (f == null || !f.isFile()) return "{}";
        try {
            String raw = Files.readString(f.toPath(), StandardCharsets.UTF_8).trim();
            return new JSONObject(raw).toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    static synchronized void saveGameState(Context c, String gameId, String json) {
        saveGameState(c, Policy.activeProfileId(c), gameId, json);
    }

    static synchronized void saveGameState(Context c, String profileId, String gameId, String json) {
        if (json == null || json.length() > 32_768) return;
        File f = gameStateFile(c, profileId, gameId);
        if (f == null) return;
        try {
            // Waliduj poprawność JSON obiektu i limit 32 KB w bajtach UTF-8 przed zapisem.
            String serialized = new JSONObject(json).toString() + "\n";
            if (serialized.getBytes(StandardCharsets.UTF_8).length > 32_768) return;
            writeAtomic(f, serialized);
        } catch (Exception ignored) {
        }
    }

    /** Bezpieczne rozwiązanie ścieżki względnej ściśle wewnątrz libraryDir. */
    static File safeFile(Context c, String rel) {
        if (rel == null || rel.isEmpty() || rel.startsWith("/") || rel.contains("\\")) return null;
        try {
            File root = libraryDir(c).getCanonicalFile();
            File target = new File(root, rel).getCanonicalFile();
            String rootPath = root.getPath();
            String targetPath = target.getPath();
            if (!targetPath.equals(rootPath) && !targetPath.startsWith(rootPath + File.separator)) {
                return null;
            }
            return target;
        } catch (IOException e) {
            return null;
        }
    }

    static Catalog load(Context c) {
        File manifest = new File(libraryDir(c), "library.json");
        boolean hadManifestBefore = Policy.prefs(c).getBoolean("hadManifest", false);
        if (!manifest.exists()) {
            if (hadManifestBefore) {
                // Fail-closed: wcześniej istniał manifest, więc błąd FUSE / usunięcie nie może otworzyć YouTube Kids.
                return new Catalog("missing_manifest", RotationRules.DEFAULT_MAX_VISIBLE, null, new ArrayList<>(),
                    new ArrayList<>(), new ArrayList<>(), new ArrayList<>(), new HashMap<>(), new ArrayList<>());
            }
            return initialFallbackCatalog();
        }
        try {
            String raw = Files.readString(manifest.toPath(), StandardCharsets.UTF_8);
            JSONObject root = new JSONObject(raw);
            int maxVisible = root.optInt("maxVisibleGames", RotationRules.DEFAULT_MAX_VISIBLE);
            Adventure adventure = parseAdventure(root.optJSONObject("adventure"));
            List<VideoSeries> videos = parseVideos(root.optJSONArray("videos"));
            List<AudioStory> audio = parseAudio(root.optJSONArray("audio"));
            List<GameItem> games = parseGames(root.optJSONArray("games"));
            JSONArray musicArr = root.optJSONArray("music");
            List<String> music = parseMusic(musicArr);
            Map<String, String> musicTitles = parseMusicTitles(musicArr);
            List<ExternalApp> apps = parseApps(root.optJSONArray("externalApps"));
            if (!hadManifestBefore) {
                Policy.prefs(c).edit().putBoolean("hadManifest", true).apply();
            }
            return new Catalog(null, maxVisible, adventure, videos, audio, games, music, musicTitles, apps);
        } catch (Exception e) {
            // Fail-closed przy uszkodzonym lub nieczytelnym library.json.
            return new Catalog("invalid_manifest", RotationRules.DEFAULT_MAX_VISIBLE, null, new ArrayList<>(),
                new ArrayList<>(), new ArrayList<>(), new ArrayList<>(), new HashMap<>(), new ArrayList<>());
        }
    }

    private static List<String> parseMusic(JSONArray arr) {
        List<String> out = new ArrayList<>();
        if (arr == null) return out;
        for (int i = 0; i < arr.length(); i++) {
            Object item = arr.opt(i);
            String file = null;
            if (item instanceof String) {
                file = (String) item;
            } else if (item instanceof JSONObject) {
                file = ((JSONObject) item).optString("file", "");
            }
            if (file != null && !file.isEmpty()) out.add(file);
        }
        return out;
    }

    private static Map<String, String> parseMusicTitles(JSONArray arr) {
        Map<String, String> out = new HashMap<>();
        if (arr == null) return out;
        for (int i = 0; i < arr.length(); i++) {
            Object item = arr.opt(i);
            if (item instanceof JSONObject) {
                JSONObject o = (JSONObject) item;
                String file = o.optString("file", "");
                String title = o.optString("title", "").trim();
                if (!file.isEmpty() && !title.isEmpty()) out.put(file, title);
            }
        }
        return out;
    }

    private static Adventure parseAdventure(JSONObject o) {
        if (o == null) return null;
        String id = o.optString("id", "");
        String title = o.optString("title", "");
        if (id.isEmpty() || title.isEmpty()) return null;
        String subtitle = o.optString("subtitle", "");
        int color = parseColor(o.optString("color", "#167369"), 0xFF167369);
        return new Adventure(id, title, subtitle, color, optNonEmpty(o, "icon"), optNonEmpty(o, "hash"));
    }

    private static Catalog initialFallbackCatalog() {
        List<ExternalApp> apps = new ArrayList<>();
        // Domyślnie YouTube Kids wyłączony do czasu jawnego włączenia w library.json.
        apps.add(new ExternalApp(Policy.YT, "YouTube Kids", "video", false, false));
        return new Catalog(null, RotationRules.DEFAULT_MAX_VISIBLE, null, new ArrayList<>(), new ArrayList<>(),
            new ArrayList<>(), new ArrayList<>(), new HashMap<>(), apps);
    }

    private static List<VideoSeries> parseVideos(JSONArray arr) {
        List<VideoSeries> out = new ArrayList<>();
        if (arr == null) return out;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            String id = o.optString("id", "");
            String title = o.optString("title", "");
            if (id.isEmpty() || title.isEmpty()) continue;
            String lang = o.optString("lang", "en");
            int color = parseColor(o.optString("color", "#E85D5D"), 0xFFE85D5D);
            String cover = optNonEmpty(o, "cover");
            String unlockMode = o.optString("unlockMode", "sequential");
            int unlockPerDay = Math.max(1, o.optInt("unlockPerDay", 2));
            List<VideoEpisode> eps = new ArrayList<>();
            JSONArray earr = o.optJSONArray("episodes");
            if (earr != null) {
                for (int j = 0; j < earr.length(); j++) {
                    JSONObject eo = earr.optJSONObject(j);
                    if (eo == null) continue;
                    String eid = eo.optString("id", "");
                    String etitle = eo.optString("title", "");
                    String file = eo.optString("file", "");
                    if (eid.isEmpty() || etitle.isEmpty() || file.isEmpty()) continue;
                    eps.add(new VideoEpisode(eid, id, etitle, file, optNonEmpty(eo, "thumb"), eo.optInt("durationSec", 0)));
                }
            }
            out.add(new VideoSeries(id, title, lang, color, cover, unlockMode, unlockPerDay, eps));
        }
        return out;
    }

    private static List<AudioStory> parseAudio(JSONArray arr) {
        List<AudioStory> out = new ArrayList<>();
        if (arr == null) return out;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            String id = o.optString("id", "");
            String title = o.optString("title", "");
            if (id.isEmpty() || title.isEmpty()) continue;
            String lang = o.optString("lang", "pl");
            int color = parseColor(o.optString("color", "#4A8FE7"), 0xFF4A8FE7);
            String cover = optNonEmpty(o, "cover");
            List<AudioTrack> tracks = new ArrayList<>();
            JSONArray tarr = o.optJSONArray("tracks");
            if (tarr != null) {
                for (int j = 0; j < tarr.length(); j++) {
                    JSONObject to = tarr.optJSONObject(j);
                    if (to == null) continue;
                    String tid = to.optString("id", "");
                    String ttitle = to.optString("title", "");
                    String file = to.optString("file", "");
                    if (tid.isEmpty() || ttitle.isEmpty() || file.isEmpty()) continue;
                    tracks.add(new AudioTrack(tid, id, ttitle, file, to.optInt("durationSec", 0)));
                }
            }
            String group = optNonEmpty(o, "group");
            if (group == null) group = "en".equals(lang) ? "english" : "bajki";
            out.add(new AudioStory(id, title, lang, color, cover, group,
                optNonEmpty(o, "unlockDate"), optNonEmpty(o, "credit"), tracks));
        }
        return out;
    }

    private static List<GameItem> parseGames(JSONArray arr) {
        List<GameItem> out = new ArrayList<>();
        if (arr == null) return out;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            String id = o.optString("id", "");
            String title = o.optString("title", "");
            String entry = o.optString("entry", "");
            if (id.isEmpty() || title.isEmpty() || entry.isEmpty()) continue;
            String lang = o.optString("lang", "pl");
            int color = parseColor(o.optString("color", "#49A867"), 0xFF49A867);
            String group = o.optString("group", "logika");
            String tier = o.optString("tier", "core");
            String unlockDate = optNonEmpty(o, "unlockDate");
            out.add(new GameItem(id, title, lang, color, optNonEmpty(o, "icon"), entry, group, tier,
                unlockDate, o.optJSONObject("learning")));
        }
        return out;
    }

    private static List<ExternalApp> parseApps(JSONArray arr) {
        List<ExternalApp> out = new ArrayList<>();
        if (arr == null) return out;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            String pkg = o.optString("package", "");
            String title = o.optString("title", "");
            if (pkg.isEmpty() || title.isEmpty()) continue;
            String category = o.optString("category", "other");
            boolean home = strictBool(o, "home", false);
            boolean enabled = strictBool(o, "enabled", true);
            out.add(new ExternalApp(pkg, title, category, home, enabled));
        }
        return out;
    }

    private static boolean strictBool(JSONObject o, String key, boolean fallback) {
        if (!o.has(key)) return fallback;
        Object v = o.opt(key);
        if (v instanceof Boolean) return (Boolean) v;
        return false;
    }

    private static String optNonEmpty(JSONObject o, String key) {
        String v = o.optString(key, "");
        return v.isEmpty() ? null : v;
    }

    static int parseColor(String hex, int fallback) {
        try {
            return Color.parseColor(hex);
        } catch (Exception e) {
            return fallback;
        }
    }

    // --- postęp i kolejkowanie odcinków ---

    static String todayKey() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    static synchronized Progress loadProgress(Context c) {
        return loadProgress(c, Policy.activeProfileId(c));
    }

    static synchronized Progress loadProgress(Context c, String profileId) {
        Progress p = new Progress();
        File f = new File(stateDir(c, profileId), "progress.json");
        if (!f.isFile()) return p;
        try {
            JSONObject root = new JSONObject(Files.readString(f.toPath(), StandardCharsets.UTF_8));
            JSONObject cv = root.optJSONObject("completedVideos");
            if (cv != null) {
                for (Iterator<String> it = cv.keys(); it.hasNext(); ) {
                    String k = it.next();
                    String v = cv.optString(k, "");
                    if (!v.isEmpty()) p.completedVideos.put(k, v);
                }
            }
            JSONObject ap = root.optJSONObject("audioPositions");
            if (ap != null) {
                for (Iterator<String> it = ap.keys(); it.hasNext(); ) {
                    String k = it.next();
                    int pos = ap.optInt(k, 0);
                    if (pos > 0) p.audioPositions.put(k, pos);
                }
            }
            p.lastPlayedGameId = optNonEmpty(root, "lastPlayedGame");
            JSONObject mastery = root.optJSONObject("masteryV2");
            if (mastery != null) p.masteryV2 = mastery;
            JSONObject ca = root.optJSONObject("completedAudio");
            if (ca != null) {
                for (Iterator<String> it = ca.keys(); it.hasNext(); ) {
                    String k = it.next();
                    String v = ca.optString(k, "");
                    if (!v.isEmpty()) p.completedAudio.put(k, v);
                }
            }
            readRotation(root.optJSONObject("rotation"), p.rotation);
            readRotation(root.optJSONObject("audioRotation"), p.audioRotation);
        } catch (Exception ignored) {
        }
        return p;
    }

    private static void readRotation(JSONObject rot, RotationRules.State state) {
        if (rot == null) return;
        state.lastRotationDay = optNonEmpty(rot, "day");
        JSONArray shelf = rot.optJSONArray("shelf");
        if (shelf != null) {
            for (int i = 0; i < shelf.length(); i++) {
                String id = shelf.optString(i, "");
                if (!id.isEmpty()) state.shelfIds.add(id);
            }
        }
        JSONObject badges = rot.optJSONObject("badges");
        if (badges != null) {
            for (Iterator<String> it = badges.keys(); it.hasNext(); ) {
                String k = it.next();
                String v = badges.optString(k, "");
                if (!v.isEmpty()) state.shelfBadges.put(k, v);
            }
        }
        JSONObject gamesObj = rot.optJSONObject("games");
        if (gamesObj != null) {
            for (Iterator<String> it = gamesObj.keys(); it.hasNext(); ) {
                String k = it.next();
                JSONObject go = gamesObj.optJSONObject(k);
                if (go == null) continue;
                RotationRules.GameMeta m = state.metaOf(k);
                m.firstShown = optNonEmpty(go, "firstShown");
                m.lastPlayed = optNonEmpty(go, "lastPlayed");
                m.restUntil = optNonEmpty(go, "restUntil");
                m.sessions = Math.max(0, go.optInt("sessions", 0));
            }
        }
    }

    private static JSONObject writeRotation(RotationRules.State state) throws org.json.JSONException {
        JSONObject rot = new JSONObject();
        if (state.lastRotationDay != null) rot.put("day", state.lastRotationDay);
        JSONArray shelf = new JSONArray();
        for (String id : state.shelfIds) shelf.put(id);
        rot.put("shelf", shelf);
        JSONObject badges = new JSONObject();
        for (Map.Entry<String, String> e : state.shelfBadges.entrySet()) {
            badges.put(e.getKey(), e.getValue());
        }
        rot.put("badges", badges);
        JSONObject gamesObj = new JSONObject();
        for (Map.Entry<String, RotationRules.GameMeta> e : state.games.entrySet()) {
            RotationRules.GameMeta m = e.getValue();
            JSONObject go = new JSONObject();
            if (m.firstShown != null) go.put("firstShown", m.firstShown);
            if (m.lastPlayed != null) go.put("lastPlayed", m.lastPlayed);
            if (m.restUntil != null) go.put("restUntil", m.restUntil);
            if (m.sessions > 0) go.put("sessions", m.sessions);
            gamesObj.put(e.getKey(), go);
        }
        rot.put("games", gamesObj);
        return rot;
    }

    private static synchronized void saveProgress(Context c, String profileId, Progress p) {
        try {
            JSONObject root = new JSONObject();
            JSONObject cv = new JSONObject();
            for (Map.Entry<String, String> e : p.completedVideos.entrySet()) {
                cv.put(e.getKey(), e.getValue());
            }
            JSONObject ap = new JSONObject();
            for (Map.Entry<String, Integer> e : p.audioPositions.entrySet()) {
                ap.put(e.getKey(), e.getValue());
            }
            JSONObject ca = new JSONObject();
            for (Map.Entry<String, String> e : p.completedAudio.entrySet()) {
                ca.put(e.getKey(), e.getValue());
            }
            root.put("completedVideos", cv);
            root.put("audioPositions", ap);
            if (p.lastPlayedGameId != null) root.put("lastPlayedGame", p.lastPlayedGameId);
            root.put("rotation", writeRotation(p.rotation));
            if (ca.length() > 0) root.put("completedAudio", ca);
            if (!p.audioRotation.games.isEmpty() || p.audioRotation.lastRotationDay != null) {
                root.put("audioRotation", writeRotation(p.audioRotation));
            }
            if (p.masteryV2.length() > 0) root.put("masteryV2", p.masteryV2);
            writeAtomic(new File(stateDir(c, profileId), "progress.json"), root.toString(2) + "\n");
        } catch (Exception ignored) {
        }
    }

    private static MasteryRules.State readMastery(JSONObject skill) {
        if (skill == null) return new MasteryRules.State();
        List<Integer> recent = new ArrayList<>();
        JSONArray attempts = skill.optJSONArray("recent");
        if (attempts != null) {
            for (int i = Math.max(0, attempts.length() - 6); i < attempts.length(); i++) {
                recent.add(Math.max(0, attempts.optInt(i, 0)));
            }
        }
        Set<Integer> levels = new HashSet<>();
        JSONArray ids = skill.optJSONArray("levels");
        if (ids != null) {
            for (int i = 0; i < ids.length() && levels.size() < 3; i++) {
                int level = ids.optInt(i, 0);
                if (level > 0) levels.add(level);
            }
        }
        return new MasteryRules.State(recent, levels, stringSet(skill.optJSONArray("days")),
            Boolean.TRUE.equals(skill.opt("mastered")));
    }

    // Identyfikator gry z game_level jest kluczem umiejętności także dla starszych katalogów.
    static synchronized void recordMastery(Context c, String profileId, String gameId, int level,
                                           boolean success, int mistakes, int hints) {
        Progress p = loadProgress(c, profileId);
        MasteryRules.State previous = p.attemptsFor(gameId);
        MasteryRules.State next = MasteryRules.record(previous, level, success, mistakes, hints, todayKey());
        try {
            JSONObject skill = new JSONObject();
            skill.put("recent", new JSONArray(next.recent));
            skill.put("levels", new JSONArray(next.levels));
            skill.put("days", new JSONArray(next.days));
            skill.put("ready", next.ready());
            skill.put("mastered", next.mastered());
            p.masteryV2.put(gameId, skill);
            saveProgress(c, profileId, p);
        } catch (org.json.JSONException ignored) {
        }
    }

    static synchronized void recordGamePlayed(Context c, String gameId) {
        recordGamePlayed(c, Policy.activeProfileId(c), gameId);
    }

    static synchronized void recordGamePlayed(Context c, String profileId, String gameId) {
        if (gameId == null || gameId.isEmpty()) return;
        Progress p = loadProgress(c, profileId);
        RotationRules.recordPlay(p.rotation, gameId, todayKey());
        p.lastPlayedGameId = gameId;
        saveProgress(c, profileId, p);
    }

    /** Ostatnio grana (lub najpopularniejsza) gra do szybkiego 1-dotykowego skrótu na ekranie głównym. */
    static GameItem getQuickFavoriteGame(Progress p, Catalog cat, String excludeGameId, String today,
                                         Set<String> masteredSkills) {
        if (p.lastPlayedGameId != null && !p.lastPlayedGameId.equals(excludeGameId)) {
            GameItem g = cat.findGame(p.lastPlayedGameId);
            if (g != null && isGameUnlocked(g, today, masteredSkills)) return g;
        }
        GameItem best = null;
        String bestDay = "";
        int bestSessions = -1;
        for (GameItem g : cat.games) {
            if (g.id.equals(excludeGameId) || !isGameUnlocked(g, today, masteredSkills)) continue;
            RotationRules.GameMeta m = p.rotation.games.get(g.id);
            if (m == null || m.lastPlayed == null) continue;
            int cmp = m.lastPlayed.compareTo(bestDay);
            if (cmp > 0 || (cmp == 0 && m.sessions > bestSessions)) {
                best = g;
                bestDay = m.lastPlayed;
                bestSessions = m.sessions;
            }
        }
        if (best != null) return best;
        // Fallback: ulubione „Wyjedź autkiem” lub pierwsza odblokowana gra.
        GameItem cars = cat.findGame("wyjedz-autkiem");
        if (cars != null && !cars.id.equals(excludeGameId) && isGameUnlocked(cars, today, masteredSkills)) return cars;
        for (GameItem g : cat.games) {
            if (!g.id.equals(excludeGameId) && isGameUnlocked(g, today, masteredSkills)) return g;
        }
        return null;
    }

    /** Wylicza dzisiejszą zrotowaną półkę gier (maks. maxVisibleGames) i zapisuje stan przy zmianie dnia. */
    static ShelfResult resolveGameShelf(Context c, Catalog cat, String today) {
        return resolveGameShelf(c, cat, today, Policy.activeProfileId(c));
    }

    private static synchronized ShelfResult resolveGameShelf(Context c, Catalog cat, String today, String profileId) {
        // Gość może wygasnąć między odczytem a zapisem. Cała rotacja należy do jednego profilu.
        Progress p = loadProgress(c, profileId);
        boolean seeded = false;
        if (p.rotation.games.isEmpty()) {
            // Przy pierwszym włączeniu rotacji wczytaj ślady już granych gier ze state/games/*.json.
            File gamesStateDir = new File(stateDir(c, profileId), "games");
            File[] files = gamesStateDir.isDirectory() ? gamesStateDir.listFiles() : null;
            if (files != null) {
                SimpleDateFormat df = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
                for (File f : files) {
                    String name = f.getName();
                    if (!name.endsWith(".json")) continue;
                    String gid = name.substring(0, name.length() - 5);
                    RotationRules.GameMeta m = p.rotation.metaOf(gid);
                    long lm = f.lastModified();
                    m.lastPlayed = lm > 0 ? df.format(new Date(lm)) : today;
                    m.sessions = 1;
                    seeded = true;
                }
            }
        }
        List<RotationRules.Entry> entries = new ArrayList<>(cat.games.size());
        Map<String, GameItem> byId = new HashMap<>();
        for (GameItem g : cat.games) {
            entries.add(new RotationRules.Entry(g.id, g.group, g.tier, g.unlockDate, g.requiresAny, g.learningDomain));
            byId.put(g.id, g);
        }
        Set<String> masteredSkills = p.masteredSkills();
        RotationRules.Plan plan = RotationRules.resolve(entries, p.rotation, today, cat.maxVisibleGames, masteredSkills);
        if (plan.stateChanged || seeded) {
            saveProgress(c, profileId, p);
        }
        List<GameItem> visible = new ArrayList<>(plan.visibleIds.size());
        for (String id : plan.visibleIds) {
            GameItem g = byId.get(id);
            if (g != null) visible.add(g);
        }
        GameItem nextLocked = plan.nextLockedId != null ? byId.get(plan.nextLockedId) : null;
        return new ShelfResult(visible, plan.badges, plan.restingCount, nextLocked, plan.daysUntilNextLocked, p.rotation, masteredSkills);
    }

    static final class AudioShelf {
        final List<AudioStory> visible;
        final Map<String, String> badges;
        final int restingCount;
        final AudioStory nextLocked;
        final int daysUntilNextLocked;
        final Progress progress;

        AudioShelf(List<AudioStory> visible, Map<String, String> badges, int restingCount,
                   AudioStory nextLocked, int daysUntilNextLocked, Progress progress) {
            this.visible = visible;
            this.badges = badges;
            this.restingCount = restingCount;
            this.nextLocked = nextLocked;
            this.daysUntilNextLocked = daysUntilNextLocked;
            this.progress = progress;
        }
    }

    /** Dzienna półka słuchania: ta sama rotacja co w grach, ale z własnym stanem i rodzajami nagrań. */
    static synchronized AudioShelf resolveAudioShelf(Context c, Catalog cat, String today) {
        String profileId = Policy.activeProfileId(c);
        Progress p = loadProgress(c, profileId);
        List<RotationRules.Entry> entries = new ArrayList<>(cat.audio.size());
        Map<String, AudioStory> byId = new HashMap<>();
        for (AudioStory s : cat.audio) {
            if (s.tracks.isEmpty()) continue;
            entries.add(new RotationRules.Entry(s.id, s.group, "core", s.unlockDate));
            byId.put(s.id, s);
        }
        // Do 3 historii słuchanych w ostatnich dniach zostaje na półce (najpierw niedokończone, potem
        // najświeższe), żeby dziecko mogło dokończyć albo posłuchać ulubionej jeszcze raz.
        List<AudioStory> recent = new ArrayList<>();
        for (AudioStory s : byId.values()) {
            RotationRules.GameMeta m = p.audioRotation.games.get(s.id);
            if (m != null && m.lastPlayed != null
                    && RotationRules.daysBetween(m.lastPlayed, today) <= RotationRules.ACTIVE_FAV_DAYS) {
                recent.add(s);
            }
        }
        recent.sort((a, b) -> {
            boolean ua = nextAudioIndex(a, p) >= 0;
            boolean ub = nextAudioIndex(b, p) >= 0;
            if (ua != ub) return ua ? -1 : 1;
            return p.audioRotation.games.get(b.id).lastPlayed.compareTo(p.audioRotation.games.get(a.id).lastPlayed);
        });
        Set<String> keep = new HashSet<>();
        for (int i = 0; i < Math.min(3, recent.size()); i++) keep.add(recent.get(i).id);
        RotationRules.Plan plan = RotationRules.resolve(entries, p.audioRotation, today,
            RotationRules.DEFAULT_MAX_VISIBLE_AUDIO, Collections.emptySet(), RotationRules.AUDIO_GROUPS, keep);
        if (plan.stateChanged) saveProgress(c, profileId, p);
        List<AudioStory> visible = new ArrayList<>(plan.visibleIds.size());
        for (String id : plan.visibleIds) {
            AudioStory s = byId.get(id);
            if (s != null) visible.add(s);
        }
        AudioStory nextLocked = plan.nextLockedId != null ? byId.get(plan.nextLockedId) : null;
        return new AudioShelf(visible, plan.badges, plan.restingCount, nextLocked, plan.daysUntilNextLocked, p);
    }

    /** Odsłuch utrzymuje bajkę na półce i gasi odznakę NEW — zapisywany w profilu, który słucha. */
    static synchronized void recordAudioListened(Context c, String profileId, String storyId) {
        Progress p = loadProgress(c, profileId);
        RotationRules.recordPlay(p.audioRotation, storyId, todayKey());
        saveProgress(c, profileId, p);
    }

    static synchronized void markAudioCompleted(Context c, String profileId, String trackId) {
        Progress p = loadProgress(c, profileId);
        p.completedAudio.put(trackId, todayKey());
        p.audioPositions.remove(trackId);
        saveProgress(c, profileId, p);
    }

    /** Indeks nagrania, od którego warto kontynuować: przerwane, a potem pierwsze niewysłuchane. */
    static int nextAudioIndex(AudioStory s, Progress p) {
        for (int i = 0; i < s.tracks.size(); i++) {
            if (p.audioPositions.containsKey(s.tracks.get(i).id)) return i;
        }
        for (int i = 0; i < s.tracks.size(); i++) {
            if (!p.completedAudio.containsKey(s.tracks.get(i).id)) return i;
        }
        return -1;
    }

    /**
     * Propozycje po wysłuchanej bajce: najwyżej dwa niewysłuchane nagrania z innych pozycji dzisiejszej półki,
     * najpierw nietknięte, a wśród nich z tej samej grupy.
     */
    static List<AudioTrack> suggestAudio(Context c, Catalog cat, AudioStory current) {
        AudioShelf shelf = resolveAudioShelf(c, cat, todayKey());
        Progress p = shelf.progress;
        List<AudioStory> stories = new ArrayList<>(shelf.visible);
        stories.sort(java.util.Comparator.comparing((AudioStory s) -> !s.group.equals(current.group)));
        List<AudioTrack> untouched = new ArrayList<>();
        List<AudioTrack> started = new ArrayList<>();
        for (AudioStory s : stories) {
            if (s.id.equals(current.id)) continue;
            for (AudioTrack t : s.tracks) {
                // Powtarzana bajka ma zapisaną pozycję, ale nadal jest wysłuchana.
                if (p.completedAudio.containsKey(t.id)) continue;
                (p.audioPositions.containsKey(t.id) ? started : untouched).add(t);
                break;
            }
        }
        untouched.addAll(started);
        return untouched.subList(0, Math.min(2, untouched.size()));
    }

    static int completedAudioCount(AudioStory s, Progress p) {
        int n = 0;
        for (AudioTrack t : s.tracks) {
            if (p.completedAudio.containsKey(t.id)) n++;
        }
        return n;
    }

    static synchronized void markVideoCompleted(Context c, String episodeId) {
        markVideoCompleted(c, Policy.activeProfileId(c), episodeId);
    }

    static synchronized void markVideoCompleted(Context c, String profileId, String episodeId) {
        Progress p = loadProgress(c, profileId);
        if (!p.completedVideos.containsKey(episodeId)) {
            p.completedVideos.put(episodeId, todayKey());
            saveProgress(c, profileId, p);
        }
    }

    static synchronized void saveAudioPos(Context c, String trackId, int posMs) {
        saveAudioPos(c, Policy.activeProfileId(c), trackId, posMs);
    }

    static synchronized void saveAudioPos(Context c, String profileId, String trackId, int posMs) {
        Progress p = loadProgress(c, profileId);
        if (posMs <= 1500) p.audioPositions.remove(trackId);
        else p.audioPositions.put(trackId, posMs);
        saveProgress(c, profileId, p);
    }

    /** Czy dany odcinek serii jest dziś odblokowany (kolejno, do unlockPerDay nowych dziennie). */
    static boolean isEpisodeUnlocked(VideoSeries s, int index, Progress p, String today) {
        List<String> ids = new ArrayList<>(s.episodes.size());
        for (VideoEpisode ep : s.episodes) ids.add(ep.id);
        return UnlockRules.isEpisodeUnlocked(ids, index, s.unlockMode, s.unlockPerDay, p.completedVideos, today);
    }

    static int firstPendingIndex(VideoSeries s, Progress p) {
        for (int i = 0; i < s.episodes.size(); i++) {
            if (!p.completedVideos.containsKey(s.episodes.get(i).id)) return i;
        }
        return -1;
    }

    static int completedCount(VideoSeries s, Progress p) {
        int n = 0;
        for (VideoEpisode ep : s.episodes) {
            if (p.completedVideos.containsKey(ep.id)) n++;
        }
        return n;
    }

    static int completedTodayCount(VideoSeries s, Progress p, String today) {
        int n = 0;
        for (VideoEpisode ep : s.episodes) {
            if (today.equals(p.completedVideos.get(ep.id))) n++;
        }
        return n;
    }

    // --- log aktywności ---

    private static final long MAX_EVENTS_BYTES = 16L * 1024L * 1024L;
    private static final ExecutorService LOG_EXECUTOR = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "kids-event-log");
        t.setDaemon(true);
        return t;
    });

    /** Asynchroniczny zapis zdarzenia do events.jsonl (katalog profilu i timestamp łapane synchronicznie). */
    static void logEvent(Context c, JSONObject event) {
        submitEvent(c, null, event, false);
    }

    /** Zapis zdarzenia przypięty jawnie do profilu sesji (wyklucza wyciek danych Gościa po wygaśnięciu pokazu). */
    static void logEventForProfile(Context c, String profileId, JSONObject event, boolean sync) {
        submitEvent(c, profileId, event, sync);
    }

    /** Zapis zdarzenia z krótkim oczekiwaniem na flush (np. przy zamykaniu aktywności/usługi). */
    static void logEventSync(Context c, JSONObject event) {
        submitEvent(c, null, event, true);
    }

    private static void submitEvent(Context c, String explicitProfileId, JSONObject event, boolean wait) {
        if (c == null || event == null) return;
        final Context appCtx = c.getApplicationContext();
        // W trybie rodzica logujemy wyłącznie akcje rodzica (nigdy dotknięć, sesji ani gier).
        if (Policy.parentMode(appCtx) && !"parent_action".equals(event.optString("type"))) {
            return;
        }
        // Złap profil i katalog docelowy SYNCHRONICZNIE przed przekazaniem do wątku tła!
        final String pid = ProfileRules.isSafeProfileId(explicitProfileId)
            ? explicitProfileId : Policy.activeProfileId(appCtx);
        final File targetDir = stateDir(appCtx, pid);
        final long nowMs = System.currentTimeMillis();
        final String line;
        try {
            if (!event.has("tsMs")) event.put("tsMs", nowMs);
            if (!event.has("ts")) {
                String ts = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSSXXX", Locale.US).format(new Date(nowMs));
                event.put("ts", ts);
            }
            if (!event.has("appVer")) event.put("appVer", APP_VERSION);
            if (!Policy.DEFAULT_PROFILE.equals(pid) && !event.has("profile")) event.put("profile", pid);
            line = event.toString() + "\n";
        } catch (Exception ignored) {
            return;
        }
        Future<?> fut = LOG_EXECUTOR.submit(() -> appendEventLine(targetDir, line));
        if (wait) {
            try {
                fut.get(250, TimeUnit.MILLISECONDS);
            } catch (Exception ignored) {
            }
        }
    }

    private static void appendEventLine(File dir, String line) {
        try {
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, "events.jsonl");
            if (f.isFile() && f.length() >= MAX_EVENTS_BYTES) {
                File prev = new File(dir, "events.prev.jsonl");
                try {
                    Files.move(f.toPath(), prev.toPath(), StandardCopyOption.REPLACE_EXISTING);
                } catch (IOException ignored) {
                    // Nie kasuj aktualnego logu, jeśli rotacja nie powiodła się — lepiej dopisywać dalej.
                }
            }
            try (FileOutputStream fos = new FileOutputStream(f, true)) {
                fos.write(line.getBytes(StandardCharsets.UTF_8));
            }
        } catch (Exception ignored) {
        }
    }

    static void logUiTap(Context c, String screen, String target, String title, boolean blocked) {
        logUiTapForProfile(c, null, screen, target, title, blocked);
    }

    static void logUiTapForProfile(Context c, String profileId, String screen, String target,
                                   String title, boolean blocked) {
        try {
            JSONObject ev = new JSONObject();
            ev.put("type", "ui_tap");
            ev.put("screen", screen);
            ev.put("target", target);
            if (title != null && !title.isEmpty()) ev.put("title", title);
            if (blocked) ev.put("blocked", true);
            submitEvent(c, profileId, ev, false);
        } catch (Exception ignored) {
        }
    }

    static void logUiTouch(Context c, String screen, int xNorm, int yNorm, String orientation) {
        try {
            JSONObject ev = new JSONObject();
            ev.put("type", "ui_touch");
            ev.put("screen", screen);
            ev.put("x", Math.max(0, Math.min(1000, xNorm)));
            ev.put("y", Math.max(0, Math.min(1000, yNorm)));
            ev.put("orientation", orientation);
            logEvent(c, ev);
        } catch (Exception ignored) {
        }
    }

    static void logScreenView(Context c, String screen, String detail, String orientation) {
        try {
            JSONObject ev = new JSONObject();
            ev.put("type", "screen_view");
            ev.put("screen", screen);
            if (detail != null && !detail.isEmpty()) ev.put("detail", detail);
            ev.put("orientation", orientation);
            logEvent(c, ev);
        } catch (Exception ignored) {
        }
    }

    private static void writeAtomic(File target, String content) throws IOException {
        File tmp = new File(target.getParentFile(), target.getName() + ".tmp");
        try {
            try (FileOutputStream fos = new FileOutputStream(tmp)) {
                fos.write(content.getBytes(StandardCharsets.UTF_8));
                fos.getFD().sync();
            }
            Files.move(tmp.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            tmp.delete();
            throw e;
        }
    }

    private static final LruCache<String, Bitmap> BITMAP_CACHE = new LruCache<String, Bitmap>(12 * 1024) {
        @Override
        protected int sizeOf(String key, Bitmap value) {
            return Math.max(1, value.getAllocationByteCount() / 1024);
        }
    };

    static Bitmap loadBitmap(File file, int maxDim) {
        if (file == null || !file.isFile()) return null;
        String key = file.getAbsolutePath() + ":" + file.lastModified() + ":" + maxDim;
        Bitmap cached = BITMAP_CACHE.get(key);
        if (cached != null && !cached.isRecycled()) return cached;
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(file.getAbsolutePath(), bounds);
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;
            int sample = 1;
            int longest = Math.max(bounds.outWidth, bounds.outHeight);
            while (longest / sample > maxDim) sample *= 2;
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sample;
            Bitmap bm = BitmapFactory.decodeFile(file.getAbsolutePath(), opts);
            if (bm != null) BITMAP_CACHE.put(key, bm);
            return bm;
        } catch (Exception e) {
            return null;
        }
    }
}
