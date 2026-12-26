package pl.devices.kids;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.Configuration;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.Gravity;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Pełnoekranowy, izolowany kontener WebView dla lokalnych gier HTML5 — zero sieci, zero podwójnego nagłówka
 * (jedynie pływający natywny przycisk powrotu ⬅ w lewym górnym rogu).
 */
public class GameActivity extends Activity {
    private static final String HOST = "kids.local";

    private Library.GameItem game;
    private String launchSource = "library";
    private String sessionProfileId = Policy.DEFAULT_PROFILE;
    private boolean sessionParentMode = false;
    private File gameRoot;
    private File sharedRoot;
    private WebView webView;
    private TextView timeWarnPill;
    /** Przez ostatnie 5 minut kurczy się u góry ekranu, więc koniec czasu widać bez czytania. */
    private View lastMinutesBar;
    private long screenEndsAtMs = 0;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable checkTimeWarningTask = this::checkTimeWarning;
    private final Runnable shrinkBarTask = this::shrinkLastMinutesBar;
    private final Runnable hideTimeWarnTask = () -> {
        if (timeWarnPill != null) {
            timeWarnPill.animate().alpha(0f).setDuration(350)
                .withEndAction(() -> timeWarnPill.setVisibility(View.GONE)).start();
        }
    };
    private boolean enforcedInCreate = false;
    private boolean musicRegistered = false;
    private boolean pausedMusicForGame = false;
    private final Object statsLock = new Object();
    private final Object ttsLock = new Object();
    private static final class SpeechItem {
        final String text;
        final String lang;
        final boolean cheerful;

        SpeechItem(String text, String lang, boolean cheerful) {
            this.text = text;
            this.lang = lang;
            this.cheerful = cheerful;
        }
    }

    private TextToSpeech tts;
    private boolean ttsReady = false;
    private boolean ttsSpeaking = false;
    private MediaPlayer voicePlayer = null;
    private File voiceRoot = null;
    private final Map<String, String> voiceManifest = new HashMap<>();
    private long speechGen = 0;
    private long speechStartedAtMs = 0L;
    private String activeUtteranceId = null;
    private final ArrayDeque<SpeechItem> speechQueue = new ArrayDeque<>();
    private volatile boolean activityVisible = false;
    private long lastBackGestureMs = 0;
    private OnBackInvokedCallback backCallback = null;
    private Voice voicePl = null;
    private Voice voiceEn = null;
    private String currentLang = "pl-PL";
    private long startedAtMs;
    private long elapsedMs = 0;
    private int bestScore = -1;
    private int levelsCleared = 0;
    private int highestLevel = 0;
    private int attemptsWithMistakes = 0;
    private int sessionHints = 0;
    private int sessionTaps = 0;
    private int sessionVoiceClips = 0;
    private int sessionVoiceInterrupts = 0;
    private final MasteryRules.Round round = new MasteryRules.Round();
    private long activeLevelStartMs = 0;
    private int activeLevelTaps = 0;
    private int activeLevelMistakes = 0;
    private int activeLevelHints = 0;
    private long lastActionMs = 0;
    private long lastTouchMs = 0;
    private boolean hasResumedOnce = false;
    private boolean completed = false;
    private boolean eventLogged = false;

    /** Uniwersalny obserwator dotknięć, przeciągnięć i kliknięć wstrzykiwany do każdej gry HTML5. */
    private static final String TELEMETRY_JS =
        "(function(){if(window.__kidsTel)return;window.__kidsTel=1;"
        + "var down=null;"
        + "var BOARD_CLS=/\\b(cell|tile|block|disk|peg-col|critter-wrap|slot|card|piece-btn|p-btn|region|pin|q-btn|choice|opt|pick|step|arrow|tool-btn|v-item)\\b/;"
        + "function desc(el){if(!el)return '';var p=el;"
        + "while(p&&p.nodeType===1&&!/^(BUTTON|A|INPUT|SELECT)$/i.test(p.tagName)&&!p.id&&p!==document.body){"
        + "if(p.dataset&&(p.dataset.lvl||p.dataset.tier||p.dataset.sz||p.dataset.idx||p.dataset.block||p.dataset.mode||p.dataset.deck||p.dataset.rid||p.dataset.cid||p.dataset.d||p.dataset.tool))break;"
        + "if(p.className&&typeof p.className==='string'&&BOARD_CLS.test(p.className))break;"
        + "p=p.parentElement;}"
        + "var t=p&&p.nodeType===1?p:el;"
        + "var s=(t.tagName||'').toLowerCase();"
        + "if(t.id)s+='#'+t.id;"
        + "else if(t.className&&typeof t.className==='string'){var c=t.className.trim().split(/\\s+/).slice(0,2).join('.');if(c)s+='.'+c;}"
        + "if(t.dataset){"
        + "var dk=['block','idx','lvl','tier','sz','mode','deck','rid','cid','d','tool','lidx'];"
        + "for(var i=0;i<dk.length;i++){if(t.dataset[dk[i]]!==undefined){s+='['+dk[i]+'='+t.dataset[dk[i]]+']';break;}}"
        + "}"
        + "if(s.indexOf('[')<0&&!t.id&&t.parentElement&&(t.parentElement.id==='grid'||t.parentElement.id==='stage'||t.parentElement.id==='board')){"
        + "var ix=Array.prototype.indexOf.call(t.parentElement.children,t);if(ix>=0)s+='['+ix+']';}"
        + "var txt=(t.textContent||'').replace(/\\s+/g,' ').trim().slice(0,16);"
        + "if(txt)s+=':'+txt;"
        + "return s.slice(0,80);}"
        + "function emit(kind,e,src){"
        + "if(!window.KidsBridge||!window.KidsBridge.logTouch)return;"
        + "var w=Math.max(1,window.innerWidth),h=Math.max(1,window.innerHeight);"
        + "var dx=e.clientX-src.x,dy=e.clientY-src.y,dur=Math.max(0,Date.now()-src.t);"
        + "var xn=Math.round(src.x*1000/w),yn=Math.round(src.y*1000/h);"
        + "var dxn=Math.round(dx*1000/w),dyn=Math.round(dy*1000/h);"
        + "try{window.KidsBridge.logTouch(kind,xn,yn,desc(src.el),dxn,dyn,dur);}catch(_){}}"
        + "document.addEventListener('pointerdown',function(e){"
        + "if(e.isPrimary!==false)down={id:e.pointerId,x:e.clientX,y:e.clientY,t:Date.now(),el:e.target};},true);"
        + "window.addEventListener('blur',function(){down=null;});"
        + "document.addEventListener('visibilitychange',function(){if(document.hidden)down=null;});"
        + "document.addEventListener('lostpointercapture',function(e){if(down&&down.id===e.pointerId)down=null;},true);"
        + "document.addEventListener('pointerup',function(e){"
        + "if(!down||e.pointerId!==down.id)return;"
        + "var dx=e.clientX-down.x,dy=e.clientY-down.y;"
        + "var isDrag=(dx*dx+dy*dy)>=400;"
        + "emit(isDrag?'drag':'tap',e,down);down=null;},true);"
        + "document.addEventListener('pointercancel',function(e){"
        + "if(!down||e.pointerId!==down.id)return;"
        + "emit('cancel',e,down);down=null;},true);"
        + "})();";

    private final BroadcastReceiver reloadReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (Policy.enforce(GameActivity.this)
                    || !sessionProfileId.equals(Policy.activeProfileId(GameActivity.this))) {
                finish();
            }
        }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Library.Catalog cat = Library.load(this);
        if (Policy.enforce(this, cat)) {
            finish();
            return;
        }
        enforcedInCreate = true;
        sessionProfileId = Policy.activeProfileId(this);
        sessionParentMode = Policy.parentMode(this);

        String gameId = getIntent().getStringExtra("gameId");
        String srcExtra = getIntent().getStringExtra("source");
        if (srcExtra != null && srcExtra.matches("[a-zA-Z0-9_-]{1,24}")) {
            launchSource = srcExtra;
        }
        String hashExtra = getIntent().getStringExtra("hash");
        String safeHash = (hashExtra != null && hashExtra.matches("[a-zA-Z0-9_-]{1,32}")) ? ("#" + hashExtra) : "";
        game = cat.findGame(gameId);
        if (game == null) {
            finish();
            return;
        }
        File entryFile = Library.safeFile(this, game.entry);
        if (entryFile == null || !entryFile.isFile()) {
            Toast.makeText(this, "Brak plików gry", Toast.LENGTH_SHORT).show();
            finish();
            return;
        }
        try {
            gameRoot = entryFile.getParentFile().getCanonicalFile();
            sharedRoot = new File(Library.libraryDir(this), "games/_shared").getCanonicalFile();
            loadVoiceManifest();
        } catch (IOException e) {
            finish();
            return;
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Ui.BG);
        Ui.applyCutoutPadding(root);

        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(false);
        s.setDatabaseEnabled(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);

        // Aplikacja nie ma uprawnienia INTERNET, a shouldInterceptRequest nigdy nie zwraca null,
        // więc wszystkie zasoby mogą pochodzić wyłącznie z https://kids.local/ (katalog gry).
        webView.addJavascriptInterface(new Bridge(), "KidsBridge");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) return forbidden();
                if (!"https".equals(request.getUrl().getScheme()) || !HOST.equals(request.getUrl().getHost())) {
                    return forbidden();
                }
                String rawPath = request.getUrl().getPath();
                if (rawPath == null || rawPath.isEmpty() || "/".equals(rawPath)) {
                    rawPath = "/" + entryFile.getName();
                }
                String rel = rawPath.startsWith("/") ? rawPath.substring(1) : rawPath;
                if (rel.contains("..") || rel.contains("\\")) return forbidden();
                try {
                    File base = gameRoot;
                    String sub = rel;
                    if (rel.startsWith("_shared/")) {
                        base = sharedRoot;
                        sub = rel.substring("_shared/".length());
                        if (sub.isEmpty()) return forbidden();
                    }
                    File target = new File(base, sub).getCanonicalFile();
                    String rootPath = base.getPath();
                    if (!target.getPath().startsWith(rootPath + File.separator) || !target.isFile()) {
                        return forbidden();
                    }
                    String mime = mimeType(target.getName());
                    String enc = isTextMime(mime) ? "UTF-8" : null;
                    return new WebResourceResponse(mime, enc, new FileInputStream(target));
                } catch (IOException e) {
                    return forbidden();
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (view != null) {
                    view.evaluateJavascript(TELEMETRY_JS, null);
                }
            }
        });

        root.addView(webView, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        // Gest Wstecz przerywał przeciąganie od krawędzi, a drugi z rzędu zamykał grę. Przy schowanych paskach system
        // wyłącza go na całym ekranie (także w pasie wycięcia aparatu); z gry wychodzi się przez ⬅.
        root.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) ->
            v.setSystemGestureExclusionRects(List.of(new Rect(0, 0, r - l, b - t))));

        // Zawsze dostępny natywny przycisk powrotu (kompaktowy, bez marnowania całej szerokości).
        TextView backBtn = Ui.floatingBackButton(this, () -> {
            Library.logUiTapForProfile(this, sessionProfileId, "game:" + game.id, "back", game.title, false);
            finish();
        });
        FrameLayout.LayoutParams blp = new FrameLayout.LayoutParams(
            Ui.dp(this, 56), Ui.dp(this, 44), Gravity.TOP | Gravity.START);
        blp.leftMargin = Ui.dp(this, 8);
        blp.topMargin = Ui.dp(this, 8);
        root.addView(backBtn, blp);

        lastMinutesBar = new View(this);
        lastMinutesBar.setBackgroundColor(0xFFE88B28);
        lastMinutesBar.setPivotX(0f);
        lastMinutesBar.setVisibility(View.GONE);
        root.addView(lastMinutesBar, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, Ui.dp(this, 5), Gravity.TOP));

        // Delikatny baner 5-minutowego ostrzeżenia (pojawia się raz pod koniec czasu i sam znika).
        timeWarnPill = new TextView(this);
        timeWarnPill.setText("⏳ Jeszcze 5 minut zabawy");
        timeWarnPill.setTextSize(14);
        timeWarnPill.setTypeface(Typeface.DEFAULT_BOLD);
        timeWarnPill.setTextColor(0xFF7A4200);
        timeWarnPill.setBackground(Ui.rounded(this, 0xF5FFF2D2, 18));
        timeWarnPill.setPadding(Ui.dp(this, 14), Ui.dp(this, 7), Ui.dp(this, 14), Ui.dp(this, 7));
        timeWarnPill.setElevation(Ui.dp(this, 6));
        timeWarnPill.setVisibility(View.GONE);
        FrameLayout.LayoutParams wlp = new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
        wlp.rightMargin = Ui.dp(this, 12);
        wlp.topMargin = Ui.dp(this, 10);
        root.addView(timeWarnPill, wlp);

        setContentView(root);
        Ui.enableImmersive(this);
        backCallback = this::handleSystemBack;
        try {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
        } catch (Exception ignored) {
            backCallback = null;
        }
        initTts();
        logGameStart();
        webView.loadUrl("https://" + HOST + "/" + entryFile.getName() + safeHash);
    }

    /** Chroni przed przypadkowym wyjściem gestem krawędziowym podczas przesuwania elementów gry. */
    private void handleSystemBack() {
        long now = System.currentTimeMillis();
        if (now - lastBackGestureMs <= 2200L) {
            Library.logUiTapForProfile(this, sessionProfileId, "game:" + (game != null ? game.id : ""),
                "back_double_swipe", game != null ? game.title : "", false);
            finish();
            return;
        }
        lastBackGestureMs = now;
        if (game != null && !sessionParentMode && !Policy.parentMode(this)) {
            try {
                JSONObject ev = new JSONObject();
                ev.put("type", "game_action");
                ev.put("id", game.id);
                ev.put("action", "back_swipe_blocked");
                synchronized (statsLock) {
                    if (round.level > 0) ev.put("level", round.level);
                }
                Library.logEventForProfile(this, sessionProfileId, ev, false);
            } catch (Exception ignored) {
            }
        }
        Toast.makeText(this, "Aby wyjść, dotknij ⬅ w rogu lub przesuń jeszcze raz", Toast.LENGTH_SHORT).show();
    }

    private void loadVoiceManifest() {
        voiceManifest.clear();
        voiceRoot = null;
        if (sharedRoot == null) return;
        File dir = new File(sharedRoot, "voice");
        File mf = new File(dir, "manifest.json");
        if (!dir.isDirectory() || !mf.isFile()) return;
        try {
            String raw = Files.readString(mf.toPath(), StandardCharsets.UTF_8);
            JSONObject obj = new JSONObject(raw);
            Iterator<String> it = obj.keys();
            while (it.hasNext()) {
                String key = it.next();
                String file = obj.optString(key, "");
                if (key != null && key.length() == 32 && SpeechText.isSafeClipFilename(file)) {
                    voiceManifest.put(key.toLowerCase(Locale.ROOT), file);
                }
            }
            if (!voiceManifest.isEmpty()) {
                voiceRoot = dir.getCanonicalFile();
            }
        } catch (Exception ignored) {
            voiceManifest.clear();
            voiceRoot = null;
        }
    }

    private File findVoiceClipLocked(String langTag, String cleanText) {
        if (voiceRoot == null || voiceManifest.isEmpty()) return null;
        String key = SpeechText.clipKey(langTag, cleanText);
        if (key.isEmpty()) return null;
        String fname = voiceManifest.get(key);
        if (fname == null) return null;
        File f = new File(voiceRoot, fname);
        return f.isFile() ? f : null;
    }

    private void releaseVoicePlayerLocked() {
        MediaPlayer mp = voicePlayer;
        voicePlayer = null;
        if (mp != null) {
            try {
                if (mp.isPlaying()) mp.stop();
            } catch (Exception ignored) {
            }
            try {
                mp.release();
            } catch (Exception ignored) {
            }
        }
    }

    private void initTts() {
        tts = new TextToSpeech(this, status -> {
            if (status != TextToSpeech.SUCCESS) return;
            synchronized (ttsLock) {
                if (tts == null) return;
                voicePl = findBestOfflineVoice("pl");
                voiceEn = findBestOfflineVoice("en");
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {
                    }

                    @Override
                    public void onDone(String utteranceId) {
                        onUtteranceFinished(utteranceId);
                    }

                    @Override
                    public void onError(String utteranceId) {
                        onUtteranceFinished(utteranceId);
                    }

                    @Override
                    public void onError(String utteranceId, int errorCode) {
                        onUtteranceFinished(utteranceId);
                    }
                });
                applyTtsLangLocked("pl-PL", false);
                ttsReady = true;
                if (activityVisible) {
                    drainSpeechQueueLocked();
                } else {
                    speechQueue.clear();
                }
            }
        });
    }

    private void onUtteranceFinished(String utteranceId) {
        boolean queueDone = false;
        synchronized (ttsLock) {
            if (utteranceId == null || !utteranceId.equals(activeUtteranceId)) return;
            activeUtteranceId = null;
            ttsSpeaking = false;
            releaseVoicePlayerLocked();
            if (activityVisible && !speechQueue.isEmpty()) {
                drainSpeechQueueLocked();
                if (!ttsSpeaking && speechQueue.isEmpty()) {
                    queueDone = true;
                }
            } else {
                speechQueue.clear();
                queueDone = true;
            }
        }
        if (queueDone) {
            AmbientMusic.onSpeechEnd();
        }
    }

    private Voice findBestOfflineVoice(String langPrefix) {
        try {
            if (tts == null || tts.getVoices() == null) return null;
            Voice best = null;
            int bestScore = Integer.MIN_VALUE;
            for (Voice v : tts.getVoices()) {
                if (v == null || v.getLocale() == null) continue;
                if (!langPrefix.equalsIgnoreCase(v.getLocale().getLanguage())) continue;
                if (v.isNetworkConnectionRequired()) continue;
                Set<String> feats = v.getFeatures();
                if (feats != null && feats.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                int score = v.getQuality();
                String country = v.getLocale().getCountry();
                if ("en".equalsIgnoreCase(langPrefix) && ("US".equalsIgnoreCase(country) || "GB".equalsIgnoreCase(country))) {
                    score += 50;
                } else if ("pl".equalsIgnoreCase(langPrefix) && "PL".equalsIgnoreCase(country)) {
                    score += 50;
                }
                if (best == null || score > bestScore) {
                    best = v;
                    bestScore = score;
                }
            }
            return best;
        } catch (Exception ignored) {
            return null;
        }
    }

    private void applyTtsLangLocked(String langTag, boolean cheerful) {
        if (tts == null) return;
        boolean isEn = langTag != null && langTag.toLowerCase(Locale.US).startsWith("en");
        String norm = isEn ? "en-US" : "pl-PL";
        try {
            if (!norm.equals(currentLang) || !ttsReady) {
                currentLang = norm;
                Locale loc = Locale.forLanguageTag(norm);
                int langRes = tts.setLanguage(loc);
                Voice v = isEn ? voiceEn : voicePl;
                if (v != null && langRes >= TextToSpeech.LANG_AVAILABLE) {
                    tts.setVoice(v);
                }
            }
            float rate = isEn ? (cheerful ? 0.94f : 0.86f) : (cheerful ? 1.00f : 0.93f);
            float pitch = cheerful ? 1.10f : 1.04f;
            tts.setSpeechRate(rate);
            tts.setPitch(pitch);
        } catch (Exception ignored) {
        }
    }

    private static String cleanSpeechText(String text) {
        return SpeechText.clean(text);
    }

    private static String normLangTag(String langTag) {
        return SpeechText.normLang(langTag);
    }

    private boolean startRecordedClipLocked(File clipFile, String uid) {
        releaseVoicePlayerLocked();
        MediaPlayer mp = new MediaPlayer();
        try {
            mp.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA) // jeden suwak głośności z muzyką i syntezą
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build());
            mp.setDataSource(clipFile.getAbsolutePath());
            mp.setOnCompletionListener(p -> onUtteranceFinished(uid));
            mp.setOnErrorListener((p, what, extra) -> {
                onUtteranceFinished(uid);
                return true;
            });
            mp.prepare();
            voicePlayer = mp;
            AmbientMusic.onSpeechStart();
            mp.start();
            return true;
        } catch (Exception ignored) {
            try {
                mp.release();
            } catch (Exception ignored2) {
            }
            voicePlayer = null;
            return false;
        }
    }

    private void drainSpeechQueueLocked() {
        if (ttsSpeaking || !activityVisible) return;
        while (!speechQueue.isEmpty()) {
            SpeechItem item = speechQueue.pollFirst();
            if (item == null) return;
            String uid = "kids_" + (++speechGen);
            File clip = findVoiceClipLocked(item.lang, item.text);
            if (clip != null) {
                activeUtteranceId = uid;
                ttsSpeaking = true;
                if (startRecordedClipLocked(clip, uid)) {
                    speechStartedAtMs = System.currentTimeMillis();
                    synchronized (statsLock) {
                        sessionVoiceClips++;
                    }
                    return;
                }
                activeUtteranceId = null;
                ttsSpeaking = false;
            }
            if (tts == null || !ttsReady) {
                // Syntezator jeszcze startuje — odłóż kwestię na początek kolejki, initTts ją odegra.
                if (tts != null) {
                    speechQueue.addFirst(item);
                }
                return;
            }
            applyTtsLangLocked(item.lang, item.cheerful);
            activeUtteranceId = uid;
            ttsSpeaking = true;
            try {
                AmbientMusic.onSpeechStart();
                int rc = tts.speak(item.text, TextToSpeech.QUEUE_FLUSH, null, uid);
                if (rc == TextToSpeech.SUCCESS) {
                    speechStartedAtMs = System.currentTimeMillis();
                    synchronized (statsLock) {
                        sessionVoiceClips++;
                    }
                    return;
                }
            } catch (Exception ignored) {
            }
            activeUtteranceId = null;
            ttsSpeaking = false;
        }
        AmbientMusic.onSpeechEnd();
    }

    private void recordVoiceInterruptLocked() {
        if (!ttsSpeaking || speechStartedAtMs <= 0L) return;
        long spokenMs = System.currentTimeMillis() - speechStartedAtMs;
        if (spokenMs >= 200L && spokenMs < 8000L) {
            synchronized (statsLock) {
                sessionVoiceInterrupts++;
            }
        }
    }

    private void speakNow(String text, String langTag, boolean cheerful) {
        String clean = cleanSpeechText(text);
        if (clean.isEmpty() || !activityVisible) return;
        String normLang = normLangTag(langTag);
        synchronized (ttsLock) {
            recordVoiceInterruptLocked();
            speechQueue.clear();
            activeUtteranceId = null;
            ttsSpeaking = false;
            speechStartedAtMs = 0L;
            speechGen++;
            releaseVoicePlayerLocked();
            if (tts != null) {
                try {
                    tts.stop();
                } catch (Exception ignored) {
                }
            }
            speechQueue.addLast(new SpeechItem(clean, normLang, cheerful));
            drainSpeechQueueLocked();
        }
    }

    private void speakAppend(String text, String langTag, boolean cheerful) {
        String clean = cleanSpeechText(text);
        if (clean.isEmpty() || !activityVisible) return;
        String normLang = normLangTag(langTag);
        synchronized (ttsLock) {
            if (speechQueue.size() >= 8) speechQueue.pollFirst();
            speechQueue.addLast(new SpeechItem(clean, normLang, cheerful));
            if (!ttsSpeaking) {
                drainSpeechQueueLocked();
            }
        }
    }

    private void speakSequence(String jsonArray) {
        if (jsonArray == null || jsonArray.isEmpty() || !activityVisible) return;
        try {
            JSONArray arr = new JSONArray(jsonArray);
            ArrayDeque<SpeechItem> items = new ArrayDeque<>();
            int max = Math.min(8, arr.length());
            for (int i = 0; i < max; i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                String clean = cleanSpeechText(o.optString("text", ""));
                if (clean.isEmpty()) continue;
                items.addLast(new SpeechItem(clean, normLangTag(o.optString("lang", "pl-PL")), o.optBoolean("cheer", false)));
            }
            if (items.isEmpty()) return;
            synchronized (ttsLock) {
                recordVoiceInterruptLocked();
                speechQueue.clear();
                speechQueue.addAll(items);
                activeUtteranceId = null;
                ttsSpeaking = false;
                speechStartedAtMs = 0L;
                speechGen++;
                releaseVoicePlayerLocked();
                if (tts != null) {
                    try {
                        tts.stop();
                    } catch (Exception ignored) {
                    }
                }
                drainSpeechQueueLocked();
            }
        } catch (Exception ignored) {
        }
    }

    private void stopSpeech() {
        synchronized (ttsLock) {
            recordVoiceInterruptLocked();
            speechQueue.clear();
            activeUtteranceId = null;
            ttsSpeaking = false;
            speechStartedAtMs = 0L;
            speechGen++;
            releaseVoicePlayerLocked();
            if (tts != null) {
                try {
                    tts.stop();
                } catch (Exception ignored) {
                }
            }
        }
        AmbientMusic.onSpeechEnd();
    }

    private void logGameStart() {
        if (game == null || sessionParentMode) return;
        try {
            JSONObject ev = new JSONObject();
            ev.put("type", "game_start");
            ev.put("id", game.id);
            ev.put("title", game.title);
            ev.put("source", launchSource);
            boolean land = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
            ev.put("orientation", land ? "land" : "port");
            Library.logEventForProfile(this, sessionProfileId, ev, false);
        } catch (Exception ignored) {
        }
    }

    private final class Bridge {
        @JavascriptInterface
        public void reportProgress(int score, boolean done) {
            synchronized (statsLock) {
                if (score > bestScore) bestScore = score;
                if (done) completed = true;
            }
        }

        @JavascriptInterface
        public void reportCourse(int done, int total, int read) {
            if (game == null || sessionParentMode || Policy.parentMode(GameActivity.this)) return;
            if (!Policy.GUEST_PROFILE.equals(sessionProfileId)) {
                Library.recordCourse(GameActivity.this, sessionProfileId, game.id, done, total, read);
            }
        }

        @JavascriptInterface
        public String loadState() {
            return game != null ? Library.loadGameState(GameActivity.this, sessionProfileId, game.id) : "{}";
        }

        @JavascriptInterface
        public void saveState(String json) {
            // W trybie rodzica nie nadpisujemy zapisanego postępu dziecka; zapis zawsze idzie do przypiętego profilu sesji.
            if (game != null && !sessionParentMode && !Policy.parentMode(GameActivity.this)) {
                Library.saveGameState(GameActivity.this, sessionProfileId, game.id, json);
            }
        }

        @JavascriptInterface
        public void logLevel(int level, boolean success, int mistakes, int hints, int moves, int timeSec) {
            if (game == null || sessionParentMode || Policy.parentMode(GameActivity.this)) return;
            int safeMistakes = Math.max(0, mistakes);
            int safeHints = Math.max(0, hints);
            int safeMoves = Math.max(0, moves);
            int safeTime = Math.max(0, timeSec);
            boolean scored;
            synchronized (statsLock) {
                scored = round.accept(level, success);
                if (scored) {
                    if (success) {
                        levelsCleared++;
                        highestLevel = Math.max(highestLevel, level);
                    }
                    // Przy poprawianiu tej samej konstrukcji licznik może obejmować poprzednie testy.
                    if (safeMistakes > 0) attemptsWithMistakes++;
                    activeLevelStartMs = success ? 0 : System.currentTimeMillis();
                    activeLevelTaps = 0;
                    activeLevelMistakes = 0;
                    activeLevelHints = 0;
                }
            }
            if (scored && !Policy.GUEST_PROFILE.equals(sessionProfileId)) {
                Library.recordMastery(GameActivity.this, sessionProfileId, game.id, level, success, safeMistakes, safeHints);
            }
            try {
                JSONObject ev = new JSONObject();
                ev.put("type", "game_level");
                ev.put("id", game.id);
                ev.put("title", game.title);
                ev.put("level", level);
                ev.put("scored", scored);
                ev.put("success", success);
                ev.put("mistakes", safeMistakes);
                ev.put("hints", safeHints);
                ev.put("moves", safeMoves);
                ev.put("timeSec", safeTime);
                Library.logEventForProfile(GameActivity.this, sessionProfileId, ev, false);
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void logAction(String action, String detailJson) {
            if (game == null || action == null || action.isEmpty()
                    || sessionParentMode || Policy.parentMode(GameActivity.this)) return;
            String safeAction = action.length() > 48 ? action.substring(0, 48) : action;
            JSONObject parsedDetail = null;
            if (detailJson != null && !detailJson.isEmpty() && detailJson.length() <= 2048) {
                String trimmed = detailJson.trim();
                if (trimmed.startsWith("{")) {
                    try {
                        parsedDetail = new JSONObject(trimmed);
                    } catch (Exception ignored) {
                    }
                }
            }
            if ("level_start".equals(safeAction) && parsedDetail != null) {
                emitAbandonedLevelIfAny("switch");
                synchronized (statsLock) {
                    round.start(parsedDetail.optInt("level", 0), parsedDetail.optString("mode", ""),
                        parsedDetail.optBoolean("sandbox", false), parsedDetail.optBoolean("scored", true));
                    activeLevelStartMs = round.level > 0 ? System.currentTimeMillis() : 0;
                    activeLevelTaps = 0;
                    activeLevelMistakes = 0;
                    activeLevelHints = 0;
                }
            } else if ("mistake".equals(safeAction) || parsedDetail != null && parsedDetail.optBoolean("failed")) {
                synchronized (statsLock) {
                    activeLevelMistakes++;
                }
            } else if ("hint".equals(safeAction)) {
                synchronized (statsLock) {
                    if (round.level > 0) {
                        activeLevelHints++;
                        sessionHints++;
                    }
                }
            }
            int curLvl;
            long nowMs = System.currentTimeMillis();
            long msInLvl = -1;
            long msSincePrev = -1;
            synchronized (statsLock) {
                curLvl = round.level;
                if (round.level > 0 && activeLevelStartMs > 0) msInLvl = Math.max(0, nowMs - activeLevelStartMs);
                if (lastActionMs > 0) msSincePrev = Math.max(0, nowMs - lastActionMs);
                lastActionMs = nowMs;
            }
            try {
                JSONObject ev = new JSONObject();
                ev.put("type", "game_action");
                ev.put("id", game.id);
                ev.put("action", safeAction);
                if (curLvl > 0) ev.put("level", curLvl);
                if (msInLvl >= 0) ev.put("msInLevel", msInLvl);
                if (msSincePrev >= 0) ev.put("msSincePrev", Math.min(3_600_000L, msSincePrev));
                if (parsedDetail != null) {
                    ev.put("detail", parsedDetail);
                } else if (detailJson != null && !detailJson.isEmpty() && detailJson.length() <= 2048) {
                    ev.put("detail", detailJson.trim());
                }
                Library.logEventForProfile(GameActivity.this, sessionProfileId, ev, false);
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void logTouch(String kind, int xNorm, int yNorm, String target, int dxNorm, int dyNorm, int durMs) {
            if (game == null || sessionParentMode || Policy.parentMode(GameActivity.this)) return;
            long nowMs = System.currentTimeMillis();
            int curLvl;
            long msInLvl = -1;
            long msSincePrev = -1;
            synchronized (statsLock) {
                if (!"cancel".equals(kind)) {
                    sessionTaps++;
                    if (round.level > 0) activeLevelTaps++;
                }
                curLvl = round.level;
                if (round.level > 0 && activeLevelStartMs > 0) msInLvl = Math.max(0, nowMs - activeLevelStartMs);
                if (lastTouchMs > 0) msSincePrev = Math.max(0, nowMs - lastTouchMs);
                if (!"cancel".equals(kind)) lastTouchMs = nowMs;
            }
            try {
                JSONObject ev = new JSONObject();
                ev.put("type", "game_tap");
                ev.put("id", game.id);
                String safeKind = "drag".equals(kind) ? "drag" : ("cancel".equals(kind) ? "cancel" : "tap");
                ev.put("kind", safeKind);
                if (curLvl > 0) ev.put("level", curLvl);
                ev.put("x", Math.max(0, Math.min(1000, xNorm)));
                ev.put("y", Math.max(0, Math.min(1000, yNorm)));
                if (target != null && !target.isEmpty()) {
                    ev.put("target", target.length() > 80 ? target.substring(0, 80) : target);
                }
                if (!"tap".equals(safeKind)) {
                    ev.put("dx", Math.max(-1000, Math.min(1000, dxNorm)));
                    ev.put("dy", Math.max(-1000, Math.min(1000, dyNorm)));
                }
                if (durMs > 0) ev.put("durMs", Math.min(60_000, durMs));
                if (msInLvl >= 0) ev.put("msInLevel", msInLvl);
                if (msSincePrev >= 0) ev.put("msSincePrev", Math.min(3_600_000L, msSincePrev));
                Library.logEventForProfile(GameActivity.this, sessionProfileId, ev, false);
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void speak(String text) {
            speakNow(text, "pl-PL", false);
        }

        @JavascriptInterface
        public void speakCheer(String text) {
            speakNow(text, "pl-PL", true);
        }

        @JavascriptInterface
        public void speakLang(String text, String langTag) {
            speakNow(text, langTag, false);
        }

        @JavascriptInterface
        public void speakLangCheer(String text, String langTag) {
            speakNow(text, langTag, true);
        }

        @JavascriptInterface
        public void speakAdd(String text, String langTag, boolean cheerful) {
            speakAppend(text, langTag, cheerful);
        }

        @JavascriptInterface
        public void speakSeq(String jsonArray) {
            speakSequence(jsonArray);
        }

        @JavascriptInterface
        public void stopSpeak() {
            stopSpeech();
        }

        @JavascriptInterface
        public boolean hasVoiceClip(String text, String langTag) {
            String clean = SpeechText.clean(text);
            if (clean.isEmpty()) return false;
            synchronized (ttsLock) {
                return findVoiceClipLocked(langTag, clean) != null;
            }
        }

        @JavascriptInterface
        public void finishGame() {
            stopSpeech();
            runOnUiThread(GameActivity.this::finish);
        }
    }

    private static WebResourceResponse forbidden() {
        return new WebResourceResponse(
            "text/plain", "UTF-8", 403, "Forbidden", null,
            new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeType(String name) {
        String lower = name.toLowerCase(Locale.US);
        if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".mp3")) return "audio/mpeg";
        if (lower.endsWith(".m4a")) return "audio/mp4";
        if (lower.endsWith(".ogg")) return "audio/ogg";
        if (lower.endsWith(".wav")) return "audio/wav";
        return "application/octet-stream";
    }

    private static boolean isTextMime(String mime) {
        return mime.startsWith("text/") || mime.equals("application/javascript")
            || mime.equals("application/json") || mime.equals("image/svg+xml");
    }

    @Override
    protected void onResume() {
        super.onResume();
        Ui.enableImmersive(this);
        registerReceiver(reloadReceiver, new IntentFilter(Library.ACTION_RELOAD), Context.RECEIVER_NOT_EXPORTED);
        if (enforcedInCreate) {
            enforcedInCreate = false;
        } else if (Policy.enforce(this) || !sessionProfileId.equals(Policy.activeProfileId(this))) {
            finish();
            return;
        }
        startedAtMs = System.currentTimeMillis();
        if (hasResumedOnce && game != null && !sessionParentMode && !Policy.parentMode(this)) {
            try {
                JSONObject ev = new JSONObject();
                ev.put("type", "game_resume");
                ev.put("id", game.id);
                synchronized (statsLock) {
                    if (round.level > 0) ev.put("level", round.level);
                }
                Library.logEventForProfile(this, sessionProfileId, ev, false);
            } catch (Exception ignored) {
            }
        }
        hasResumedOnce = true;
        activityVisible = true;
        scheduleTimeWarningCheck(1500L);
        if (!pausedMusicForGame && game != null && game.listening) {
            AmbientMusic.pauseForMedia();
            pausedMusicForGame = true;
        }
        if (!musicRegistered) {
            musicRegistered = true;
            AmbientMusic.onClientVisible(this);
        }
        if (webView != null) {
            webView.resumeTimers();
            webView.onResume();
        }
    }

    private void scheduleTimeWarningCheck(long delayMs) {
        mainHandler.removeCallbacks(checkTimeWarningTask);
        if (sessionParentMode || Policy.parentMode(this) || isFinishing()) return;
        mainHandler.postDelayed(checkTimeWarningTask, Math.max(500L, delayMs));
    }

    private void checkTimeWarning() {
        if (!activityVisible || isFinishing() || sessionParentMode || Policy.parentMode(this)) return;
        long now = System.currentTimeMillis();
        long remMs;
        String quotaTag;
        if (Policy.isGuestMode(this)) {
            remMs = Policy.guestRemainingMs(this);
            quotaTag = "guest:" + Policy.prefs(this).getLong("guestUntil", 0L);
        } else {
            ScreenBlocks blocks = Policy.screenBlocks(this, now, Library.load(this));
            remMs = Policy.remainingMs(this, now, blocks);
            quotaTag = Library.todayKey() + ":" + blocks.tag();
        }
        screenEndsAtMs = now + remMs;
        shrinkLastMinutesBar();
        if (ScreenBlocks.aboutFiveMinutes(remMs)) {
            String prefKey = "warn5mTag_" + sessionProfileId;
            if (!quotaTag.equals(Policy.prefs(this).getString(prefKey, ""))) {
                Policy.prefs(this).edit().putString(prefKey, quotaTag).apply();
                showFiveMinWarning();
            }
        }
        long untilWarning = remMs - ScreenBlocks.WARNING_MS + 500L;
        scheduleTimeWarningCheck(untilWarning > 0 ? Math.min(60_000L, Math.max(2000L, untilWarning)) : 60_000L);
    }

    private void shrinkLastMinutesBar() {
        mainHandler.removeCallbacks(shrinkBarTask);
        float left = (float) (screenEndsAtMs - System.currentTimeMillis()) / ScreenBlocks.WARNING_MS;
        lastMinutesBar.setVisibility(left <= 1f ? View.VISIBLE : View.GONE);
        lastMinutesBar.setScaleX(Math.max(0f, Math.min(1f, left)));
        if (left > 0f && left <= 1f) mainHandler.postDelayed(shrinkBarTask, 5000L);
    }

    private void showFiveMinWarning() {
        if (timeWarnPill != null) {
            mainHandler.removeCallbacks(hideTimeWarnTask);
            timeWarnPill.setAlpha(0f);
            timeWarnPill.setVisibility(View.VISIBLE);
            timeWarnPill.animate().alpha(1f).setDuration(300).start();
            mainHandler.postDelayed(hideTimeWarnTask, 8500L);
        }
        speakAppend(LauncherVoice.LINE_FIVE_MIN, "pl-PL", false);
        if (game != null) {
            try {
                JSONObject ev = new JSONObject();
                ev.put("type", "game_action");
                ev.put("id", game.id);
                ev.put("action", "time_warn_5m");
                Library.logEventForProfile(this, sessionProfileId, ev, false);
            } catch (Exception ignored) {
            }
        }
    }

    @Override
    protected void onPause() {
        activityVisible = false;
        mainHandler.removeCallbacks(checkTimeWarningTask);
        mainHandler.removeCallbacks(shrinkBarTask);
        mainHandler.removeCallbacks(hideTimeWarnTask);
        if (timeWarnPill != null) {
            timeWarnPill.animate().cancel();
            timeWarnPill.setVisibility(View.GONE);
        }
        if (musicRegistered) {
            musicRegistered = false;
            AmbientMusic.onClientHidden();
        }
        if (pausedMusicForGame) {
            AmbientMusic.releaseMedia();
            pausedMusicForGame = false;
        }
        try {
            unregisterReceiver(reloadReceiver);
        } catch (IllegalArgumentException ignored) {
        }
        if (startedAtMs > 0) {
            elapsedMs += Math.max(0, System.currentTimeMillis() - startedAtMs);
            startedAtMs = 0;
        }
        if (!isFinishing() && game != null && !sessionParentMode && !Policy.parentMode(this)) {
            try {
                JSONObject ev = new JSONObject();
                ev.put("type", "game_pause");
                ev.put("id", game.id);
                synchronized (statsLock) {
                    if (round.level > 0) ev.put("level", round.level);
                }
                Library.logEventForProfile(this, sessionProfileId, ev, false);
            } catch (Exception ignored) {
            }
        }
        if (webView != null) {
            webView.onPause();
            webView.pauseTimers();
        }
        stopSpeech();
        if (isFinishing()) logSession();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (backCallback != null) {
            try {
                getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
            } catch (Exception ignored) {
            }
            backCallback = null;
        }
        stopSpeech();
        synchronized (ttsLock) {
            if (tts != null) {
                try {
                    tts.shutdown();
                } catch (Exception ignored) {
                }
                tts = null;
                ttsReady = false;
            }
        }
        logSession();
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void emitAbandonedLevelIfAny(String reason) {
        if (game == null || sessionParentMode || Policy.parentMode(this)) return;
        int lvl, taps, err, hints;
        long startMs;
        synchronized (statsLock) {
            lvl = round.level;
            taps = activeLevelTaps;
            err = activeLevelMistakes;
            hints = activeLevelHints;
            startMs = activeLevelStartMs;
            round.level = 0;
            activeLevelTaps = 0;
            activeLevelMistakes = 0;
            activeLevelHints = 0;
        }
        if (lvl <= 0 || (taps == 0 && err == 0 && hints == 0)) return;
        int sec = Math.max(1, (int) ((System.currentTimeMillis() - startMs) / 1000L));
        try {
            JSONObject ev = new JSONObject();
            ev.put("type", "game_level");
            ev.put("id", game.id);
            ev.put("title", game.title);
            ev.put("level", lvl);
            ev.put("scored", false);
            ev.put("success", false);
            ev.put("reason", reason);
            ev.put("mistakes", err);
            ev.put("hints", hints);
            ev.put("moves", taps);
            ev.put("timeSec", sec);
            Library.logEventForProfile(this, sessionProfileId, ev, false);
        } catch (Exception ignored) {
        }
    }

    private void logSession() {
        if (eventLogged || game == null || sessionParentMode) return;
        eventLogged = true;
        emitAbandonedLevelIfAny("exit");
        int sec = (int) (elapsedMs / 1000L);
        int snapBestScore, snapLevelsCleared, snapHighestLevel, snapAttemptsWithMistakes, snapHints, snapTaps;
        int snapVoiceClips, snapVoiceInterrupts;
        boolean snapCompleted;
        synchronized (statsLock) {
            snapBestScore = bestScore;
            snapLevelsCleared = levelsCleared;
            snapHighestLevel = highestLevel;
            snapAttemptsWithMistakes = attemptsWithMistakes;
            snapHints = sessionHints;
            snapTaps = sessionTaps;
            snapVoiceClips = sessionVoiceClips;
            snapVoiceInterrupts = sessionVoiceInterrupts;
            snapCompleted = completed;
        }
        try {
            JSONObject ev = new JSONObject();
            ev.put("type", "game");
            ev.put("id", game.id);
            ev.put("title", game.title);
            ev.put("durationSec", sec);
            if (snapBestScore >= 0) ev.put("score", snapBestScore);
            if (snapLevelsCleared > 0) ev.put("levelsCleared", snapLevelsCleared);
            if (snapHighestLevel > 0) ev.put("highestLevel", snapHighestLevel);
            ev.put("attemptsWithMistakes", snapAttemptsWithMistakes);
            if (snapHints > 0) ev.put("hints", snapHints);
            if (snapTaps > 0) ev.put("taps", snapTaps);
            if (snapVoiceClips > 0) ev.put("voiceClips", snapVoiceClips);
            if (snapVoiceInterrupts > 0) ev.put("voiceInterrupts", snapVoiceInterrupts);
            ev.put("completed", snapCompleted);
            Library.logEventForProfile(this, sessionProfileId, ev, true);
            if (!Policy.parentMode(this) && (sec >= 10 || snapLevelsCleared > 0 || snapTaps >= 5)) {
                Library.recordGamePlayed(this, sessionProfileId, game.id);
            }
        } catch (Exception ignored) {
        }
    }
}
