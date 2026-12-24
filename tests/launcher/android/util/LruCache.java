package android.util;

/** Pusty: test nie wczytuje obrazków, a klasa {@code Library} tworzy tę pamięć przy starcie. */
public class LruCache<K, V> {
    public LruCache(int maxSize) {
    }

    protected int sizeOf(K key, V value) {
        return 1;
    }
}
