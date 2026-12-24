#!/usr/bin/env bash
# Buduje kids/build/kids.apk samymi narzędziami Android SDK (bez Gradle).
# Klucz podpisu: ~/.config/misiofon/kids.keystore — musi zostać ten sam, inaczej update Device Ownera się nie uda.
set -euo pipefail
umask 077
cd "$(dirname "$0")"

SDK=${ANDROID_HOME:-$HOME/Android/Sdk}
BT=$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)
JAR=$(ls -d "$SDK"/platforms/android-* | sort -V | tail -1)/android.jar
KEY=${KIDS_KEYSTORE:-$HOME/.config/misiofon/kids.keystore}
PASS=${KIDS_KEYSTORE_PASS:-$HOME/.config/misiofon/kids-keystore.pass}
OUT=build

rm -rf "$OUT"
mkdir -p "$OUT"/classes "$OUT"/dex "$OUT"/gen "$OUT"/test-classes
# Najpierw testy czystej logiki (SessionMeter, UnlockRules, RotationRules, MasteryRules, SpeechText, ProfileRules, PolicyRules, ScreenBlocks) bez zależności od Androida.
javac --release 17 -d "$OUT"/test-classes \
    src/pl/devices/kids/SessionMeter.java \
    src/pl/devices/kids/UnlockRules.java \
    src/pl/devices/kids/RotationRules.java \
    src/pl/devices/kids/MasteryRules.java \
    src/pl/devices/kids/SpeechText.java \
    src/pl/devices/kids/ProfileRules.java \
    src/pl/devices/kids/PolicyRules.java \
    src/pl/devices/kids/ScreenBlocks.java \
    src/pl/devices/kids/DayCard.java \
    ../tests/KidsLogicTest.java
java -cp "$OUT"/test-classes pl.devices.kids.KidsLogicTest

"$BT"/aapt2 compile --dir res -o "$OUT"/res.zip
"$BT"/aapt2 link -I "$JAR" --manifest AndroidManifest.xml --java "$OUT"/gen -o "$OUT"/unsigned.apk "$OUT"/res.zip
mapfile -d '' -t sources < <(find src "$OUT"/gen -name '*.java' -print0)
javac -Xlint:-options --release 17 -cp "$JAR" -d "$OUT"/classes "${sources[@]}"
mapfile -d '' -t classes < <(find "$OUT"/classes -name '*.class' -print0)
"$BT"/d8 --release --lib "$JAR" --min-api 34 --output "$OUT"/dex "${classes[@]}"
(cd "$OUT"/dex && zip -q ../unsigned.apk classes.dex)
"$BT"/zipalign -f 4 "$OUT"/unsigned.apk "$OUT"/aligned.apk

if [ ! -f "$KEY" ]; then
    mkdir -p "$(dirname "$KEY")"
    head -c 24 /dev/urandom | base64 > "$PASS"
    chmod 600 "$PASS"
    keytool -genkeypair -keystore "$KEY" -storepass:file "$PASS" -alias kids \
        -keyalg RSA -keysize 3072 -validity 20000 -dname CN=kids
fi
"$BT"/apksigner sign --ks "$KEY" --ks-pass file:"$PASS" --out "$OUT"/kids.apk "$OUT"/aligned.apk
echo "$OUT/kids.apk"
