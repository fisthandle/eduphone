package pl.devices.kids;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Okresowa kontrola limitu i okna godzin; także po starcie telefonu. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        boolean parentEnded = Policy.clearExpiredParentMode(c);
        boolean guestEnded = Policy.clearExpiredGuestMode(c);
        Policy.enforceAndRoute(c, parentEnded || guestEnded);
    }
}
