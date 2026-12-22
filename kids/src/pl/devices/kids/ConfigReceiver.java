package pl.devices.kids;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Polecenia z `kids/kidsctl.sh` (am broadcast z powłoki ADB). */
public class ConfigReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String cmd = String.valueOf(i.getStringExtra("cmd"));
        boolean checkActiveBlock = false;
        switch (cmd) {
            case "setup":
            case "reload":
                Policy.setup(c);
                checkActiveBlock = true;
                break;
            case "pin":
                String pin = i.getStringExtra("pin");
                if (pin == null || pin.isEmpty()) {
                    setResultData("PIN must not be empty");
                    return;
                }
                Policy.setPin(c, pin);
                break;
            case "limits":
                try {
                    int limit = i.hasExtra("limit") ? i.getIntExtra("limit", 45) : Policy.limitMin(c);
                    int from = i.hasExtra("from")
                        ? PolicyRules.parseMinutes(i.getStringExtra("from")) : Policy.fromMin(c);
                    int to = i.hasExtra("to")
                        ? PolicyRules.parseMinutes(i.getStringExtra("to")) : Policy.toMin(c);
                    PolicyRules.validateLimits(limit, from, to);
                    Policy.prefs(c).edit()
                        .putInt("limit", limit).putInt("from", from).putInt("to", to).apply();
                } catch (IllegalArgumentException ex) {
                    setResultData(ex.getMessage());
                    return;
                }
                checkActiveBlock = true;
                break;
            case "bonus":
                Policy.extendToday(c, i.getIntExtra("min", 0));
                break;
            case "brightness": {
                String val = i.getStringExtra("val");
                if ("auto".equalsIgnoreCase(val)) {
                    Policy.setBrightnessAuto(c);
                } else {
                    try {
                        int pct = Integer.parseInt(val != null ? val.trim() : "");
                        Policy.setBrightnessManual(c, Policy.pctToBrightness(pct));
                    } catch (NumberFormatException ex) {
                        setResultData("brightness must be 'auto' or 0..100");
                        return;
                    }
                }
                break;
            }
            case "profile":
                Policy.switchProfile(c, i.getStringExtra("profile"));
                checkActiveBlock = true;
                break;
            case "guest_reset":
                Library.resetProfileState(c, Policy.GUEST_PROFILE);
                break;
            case "harden":
                Policy.restrictions(c, true);
                break;
            case "soften":
                Policy.restrictions(c, false);
                break;
            case "hide":
            case "unhide":
                setResultData(Policy.hide(c, i.getStringArrayExtra("pkgs"), cmd.equals("hide")));
                return;
            case "status":
                break;
            default:
                setResultData("unknown cmd: " + cmd);
                return;
        }
        if (checkActiveBlock) Policy.enforceAndRoute(c, false);
        else Policy.enforce(c);
        c.sendBroadcast(new Intent(Library.ACTION_RELOAD).setPackage(c.getPackageName()));
        setResultData(Policy.status(c));
    }
}
