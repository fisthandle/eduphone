package pl.devices.kids;

import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Wspólne elementy wizualne: ciepłe kolory, duże kafelki i bezpieczny padding dla Androida 17. */
final class Ui {
    static final int BG = 0xFFFFF6E0;
    static final int CARD_LIGHT = 0xFFFFFFFF;
    static final int INK = 0xFF3E2A14;
    static final int MUTED = 0xFF7A6348;
    static final int DARK_BG = 0xFF141A26;
    static final int DARK_CARD = 0xFF212B3D;
    static final int ACCENT_VIDEO = 0xFFE85D5D;
    static final int ACCENT_AUDIO = 0xFF4A8FE7;
    static final int ACCENT_GAME = 0xFF49A867;
    static final int ACCENT_GOLD = 0xFFF2B632;

    private Ui() {
    }

    static int dp(Context c, int v) {
        return Math.round(v * c.getResources().getDisplayMetrics().density);
    }

    static GradientDrawable rounded(Context c, int fillColor, int radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fillColor);
        d.setCornerRadius(dp(c, radiusDp));
        return d;
    }

    static GradientDrawable roundedBorder(Context c, int fillColor, int strokeColor, int strokeDp, int radiusDp) {
        GradientDrawable d = rounded(c, fillColor, radiusDp);
        d.setStroke(dp(c, strokeDp), strokeColor);
        return d;
    }

    /** Karta z delikatnym 3D gradientem światła z góry i miękkim obramowaniem. */
    static GradientDrawable glossyCard(Context c, int accentColor, int radiusDp) {
        int top = lighten(accentColor, 0.14f);
        int bottom = darken(accentColor, 0.84f);
        GradientDrawable d = new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM, new int[] {top, accentColor, bottom});
        d.setCornerRadius(dp(c, radiusDp));
        d.setStroke(dp(c, 2), lighten(accentColor, 0.25f));
        return d;
    }

    static void clipRounded(View v, int radiusDp) {
        final int r = dp(v.getContext(), radiusDp);
        v.setClipToOutline(true);
        v.setOutlineProvider(new android.view.ViewOutlineProvider() {
            @Override
            public void getOutline(View view, android.graphics.Outline outline) {
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), r);
            }
        });
    }

    static int lighten(int color, float amount) {
        int r = Math.min(255, Math.round(Color.red(color) + (255 - Color.red(color)) * amount));
        int g = Math.min(255, Math.round(Color.green(color) + (255 - Color.green(color)) * amount));
        int b = Math.min(255, Math.round(Color.blue(color) + (255 - Color.blue(color)) * amount));
        return Color.rgb(r, g, b);
    }

    static void applySystemBarPadding(View view, int extraDp) {
        int extra = dp(view.getContext(), extraDp);
        view.setPadding(extra, extra, extra, extra);
        view.setOnApplyWindowInsetsListener((v, insets) -> {
            android.graphics.Insets sys = insets.getInsets(
                WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            v.setPadding(
                sys.left + extra,
                sys.top + extra,
                sys.right + extra,
                sys.bottom + extra
            );
            return insets;
        });
        view.requestApplyInsets();
    }

    /** Ukrywa pasek stanu i nawigacji w grach oraz wideo (powrót gestem tymczasowo). */
    static void enableImmersive(Activity a) {
        WindowInsetsController ctrl = a.getWindow().getInsetsController();
        if (ctrl == null) return;
        ctrl.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        ctrl.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
    }

    /** Kompaktowy, pewny natywny przycisk powrotu w lewym górnym rogu pełnoekranowej gry. */
    static TextView floatingBackButton(Context c, Runnable onBack) {
        TextView btn = new TextView(c);
        btn.setText("⬅");
        btn.setTextSize(24);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setTextColor(INK);
        btn.setGravity(Gravity.CENTER);
        btn.setBackground(roundedBorder(c, 0xF0EAD9B7, 0xFFCDB588, 2, 16));
        btn.setElevation(dp(c, 5));
        btn.setOnClickListener(v -> onBack.run());
        return btn;
    }

    static void applyCutoutPadding(View view) {
        view.setOnApplyWindowInsetsListener((v, insets) -> {
            android.graphics.Insets cut = insets.getInsets(WindowInsets.Type.displayCutout());
            v.setPadding(cut.left, cut.top, cut.right, cut.bottom);
            return insets;
        });
        view.requestApplyInsets();
    }

    static TextView pillButton(Context c, String label, int bgColor, int textColor, View.OnClickListener onClick) {
        TextView btn = new TextView(c);
        btn.setText(label);
        btn.setTextSize(19);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setTextColor(textColor);
        btn.setGravity(Gravity.CENTER);
        btn.setBackground(rounded(c, bgColor, 18));
        btn.setPadding(dp(c, 18), dp(c, 12), dp(c, 18), dp(c, 12));
        btn.setOnClickListener(onClick);
        return btn;
    }

    static LinearLayout headerBar(Context c, String title, int textColor, int backBg, int backFg, Runnable onBack) {
        LinearLayout bar = new LinearLayout(c);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(0, 0, 0, dp(c, 12));

        TextView back = pillButton(c, "⬅ Wróć", backBg, backFg, v -> onBack.run());
        bar.addView(back);

        TextView tv = new TextView(c);
        tv.setText(title);
        tv.setTextSize(26);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setTextColor(textColor);
        tv.setPadding(dp(c, 16), 0, 0, 0);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        bar.addView(tv, lp);
        return bar;
    }

    static TextView badge(Context c, String text, int bgColor, int textColor) {
        TextView tv = new TextView(c);
        tv.setText(text);
        tv.setTextSize(13);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setTextColor(textColor);
        tv.setBackground(rounded(c, bgColor, 10));
        tv.setPadding(dp(c, 10), dp(c, 4), dp(c, 10), dp(c, 4));
        return tv;
    }

    static String formatDuration(int totalSec) {
        if (totalSec <= 0) return "";
        int m = totalSec / 60;
        int s = totalSec % 60;
        return String.format(java.util.Locale.US, "%d:%02d", m, s);
    }

    static int darken(int color, float factor) {
        int r = Math.max(0, Math.round(Color.red(color) * factor));
        int g = Math.max(0, Math.round(Color.green(color) * factor));
        int b = Math.max(0, Math.round(Color.blue(color) * factor));
        return Color.rgb(r, g, b);
    }
}
