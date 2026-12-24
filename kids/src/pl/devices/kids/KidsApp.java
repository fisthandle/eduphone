package pl.devices.kids;

import android.app.Activity;
import android.app.Application;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Bundle;

/** Na każdym ekranie dziecka pilnuje baterii i w porę pokazuje obrazek z ładowarką. */
public class KidsApp extends Application implements Application.ActivityLifecycleCallbacks {
    private final BroadcastReceiver batteryReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent battery) {
            if (BatteryActivity.isNeeded(battery) && !Policy.parentMode(KidsApp.this)) {
                watched.startActivity(new Intent(watched, BatteryActivity.class));
            }
        }
    };
    private Activity watched = null;

    @Override
    public void onCreate() {
        super.onCreate();
        registerActivityLifecycleCallbacks(this);
    }

    @Override
    public void onActivityResumed(Activity a) {
        if (a instanceof BatteryActivity) return;
        watched = a;
        // Stan baterii jest „sticky”, więc przychodzi od razu po rejestracji, a potem przy każdej zmianie.
        a.registerReceiver(batteryReceiver, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
    }

    @Override
    public void onActivityPaused(Activity a) {
        if (a != watched) return;
        a.unregisterReceiver(batteryReceiver);
        watched = null;
    }

    @Override public void onActivityCreated(Activity a, Bundle b) {}
    @Override public void onActivityStarted(Activity a) {}
    @Override public void onActivityStopped(Activity a) {}
    @Override public void onActivitySaveInstanceState(Activity a, Bundle b) {}
    @Override public void onActivityDestroyed(Activity a) {}
}
