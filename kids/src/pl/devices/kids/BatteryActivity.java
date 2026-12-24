package pl.devices.kids;

import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.os.BatteryManager;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.animation.AccelerateDecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;

/**
 * Obrazek „podłącz ładowarkę”. Osobny ekran, więc gra i film pod spodem same się pauzują, a minuty nie lecą.
 * Przy 10% można go raz zamknąć. Od 3% zostaje do podłączenia ładowarki, bo przy 0% Android próbuje się wyłączyć
 * i zasypuje dziecko oknami „Aplikacja jest niedostępna”.
 */
public class BatteryActivity extends Activity {
    private static final int LOW_PCT = 10;
    private static final int EMPTY_PCT = 3;
    /** Czy dziecko widziało już obrazek od ostatniego ładowania. */
    private static boolean shown = false;

    private ObjectAnimator plugIn;
    private View laterBtn;
    private final BroadcastReceiver batteryReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent battery) {
            if (isPlugged(battery)) finish();
            else laterBtn.setVisibility(percent(battery) > EMPTY_PCT ? View.VISIBLE : View.GONE);
        }
    };

    static boolean isNeeded(Intent battery) {
        if (isPlugged(battery)) {
            shown = false;
            return false;
        }
        int pct = percent(battery);
        return pct <= EMPTY_PCT || (pct <= LOW_PCT && !shown);
    }

    private static boolean isPlugged(Intent battery) {
        return battery.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0;
    }

    private static int percent(Intent battery) {
        return battery.getIntExtra(BatteryManager.EXTRA_LEVEL, 100) * 100
            / battery.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        shown = true;
        boolean landscape = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(landscape ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setBackgroundColor(Ui.BG);
        Ui.applySystemBarPadding(root, 24);

        FrameLayout picture = new FrameLayout(this);
        picture.setContentDescription("Podłącz ładowarkę");
        picture.addView(image(R.drawable.battery_phone));
        ImageView plug = image(R.drawable.battery_plug);
        picture.addView(plug);
        root.addView(picture, landscape
            ? new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f)
            : new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        LinearLayout side = new LinearLayout(this);
        side.setOrientation(LinearLayout.VERTICAL);
        side.setGravity(Gravity.CENTER);
        TextView title = new TextView(this);
        title.setText("Podłącz ładowarkę");
        title.setTextSize(30);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(Ui.INK);
        title.setGravity(Gravity.CENTER);
        side.addView(title);
        laterBtn = Ui.pillButton(this, "▶  Jeszcze chwilę", Ui.ACCENT_GAME, 0xFFFFFFFF, v -> finish());
        laterBtn.setVisibility(View.GONE);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = Ui.dp(this, 20);
        side.addView(laterBtn, lp);
        root.addView(side, landscape
            ? new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            : new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        setContentView(root);

        // Wtyczka raz po raz wsuwa się w telefon: widać, co zrobić, bez czytania.
        plugIn = ObjectAnimator.ofFloat(plug, View.TRANSLATION_Y, Ui.dp(this, 40), 0f);
        plugIn.setDuration(1100);
        plugIn.setInterpolator(new AccelerateDecelerateInterpolator());
        plugIn.setRepeatCount(ValueAnimator.INFINITE);
        plugIn.setRepeatMode(ValueAnimator.REVERSE);

        // Gest wstecz działa tylko wtedy, gdy widać przycisk zamknięcia.
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, () -> {
            if (laterBtn.getVisibility() == View.VISIBLE) finish();
        });
    }

    private ImageView image(int res) {
        ImageView v = new ImageView(this);
        v.setImageResource(res);
        v.setScaleType(ImageView.ScaleType.FIT_CENTER);
        return v;
    }

    @Override
    protected void onResume() {
        super.onResume();
        Ui.enableImmersive(this);
        registerReceiver(batteryReceiver, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        plugIn.start();
    }

    @Override
    protected void onPause() {
        plugIn.cancel();
        unregisterReceiver(batteryReceiver);
        super.onPause();
    }
}
