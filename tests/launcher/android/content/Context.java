package android.content;

import java.io.File;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/** Telefon dla {@code LauncherFlow}: katalog plików na dysku i ustawienia w pamięci. */
public class Context {
    public static final int MODE_PRIVATE = 0;
    private final File dir;
    private final Map<String, SharedPreferences> prefs = new HashMap<>();

    public Context(File dir) {
        this.dir = dir;
    }

    public File getExternalFilesDir(String type) {
        return dir;
    }

    public File getFilesDir() {
        return dir;
    }

    public Context getApplicationContext() {
        return this;
    }

    public ContentResolver getContentResolver() {
        return null;
    }

    public SharedPreferences getSharedPreferences(String name, int mode) {
        return prefs.computeIfAbsent(name, k -> new Prefs());
    }

    private static final class Prefs implements SharedPreferences, SharedPreferences.Editor {
        private final Map<String, Object> values = new HashMap<>();

        @SuppressWarnings("unchecked")
        private <T> T get(String key, T missing) {
            return values.containsKey(key) ? (T) values.get(key) : missing;
        }

        private Editor set(String key, Object value) {
            values.put(key, value);
            return this;
        }

        @Override public Map<String, ?> getAll() { return values; }
        @Override public String getString(String k, String d) { return get(k, d); }
        @Override public Set<String> getStringSet(String k, Set<String> d) { return get(k, d); }
        @Override public int getInt(String k, int d) { return get(k, d); }
        @Override public long getLong(String k, long d) { return get(k, d); }
        @Override public float getFloat(String k, float d) { return get(k, d); }
        @Override public boolean getBoolean(String k, boolean d) { return get(k, d); }
        @Override public boolean contains(String k) { return values.containsKey(k); }
        @Override public Editor edit() { return this; }
        @Override public Editor putString(String k, String v) { return set(k, v); }
        @Override public Editor putStringSet(String k, Set<String> v) { return set(k, v); }
        @Override public Editor putInt(String k, int v) { return set(k, v); }
        @Override public Editor putLong(String k, long v) { return set(k, v); }
        @Override public Editor putFloat(String k, float v) { return set(k, v); }
        @Override public Editor putBoolean(String k, boolean v) { return set(k, v); }
        @Override public Editor remove(String k) { values.remove(k); return this; }
        @Override public Editor clear() { values.clear(); return this; }
        @Override public boolean commit() { return true; }
        @Override public void apply() { }
        @Override public void registerOnSharedPreferenceChangeListener(OnSharedPreferenceChangeListener l) { }
        @Override public void unregisterOnSharedPreferenceChangeListener(OnSharedPreferenceChangeListener l) { }
    }
}
