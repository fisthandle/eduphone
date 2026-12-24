#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT

cp "$ROOT/kids/kidsctl.sh" "$tmp/"
cp "$ROOT"/kids/kids_*.py "$tmp/"
cat > "$tmp/debloat.txt" <<'EOF'
# mock packages
com.example.first

  # another comment
com.example.second
EOF

cat > "$tmp/adb" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
if [[ "$1" == "devices" ]]; then
  printf 'List of devices attached\nTESTSERIAL0001\tdevice\n'
  exit 0
fi
[[ $# == 4 && $1 == -s && $2 == TESTSERIAL0001 && $3 == shell ]]
dash -c "set -- $4
printf '%s\n' \"\$@\"" > "$ADB_ARGS"
printf 'Broadcast completed: result=0, data="ok"\n'
EOF
chmod +x "$tmp/adb"
export PATH="$tmp:$PATH" ADB_ARGS="$tmp/args" KIDS_ENV_FILE="" KIDS_SERIAL="TESTSERIAL0001"
unset KIDS_ADB_SERIAL KIDS_ADB_DIRECT || true
script="$tmp/kidsctl.sh"

pin="O'Brien \$12"
printf '%s\n' "$pin" | "$script" pin > "$tmp/out"
printf '%s\n' am broadcast -n pl.devices.kids/.ConfigReceiver --es cmd pin --es pin "$pin" > "$tmp/expected"
cmp "$tmp/expected" "$ADB_ARGS"
grep -Fxq 'ok' "$tmp/out"

"$script" limits 45 07:00 19:30 >/dev/null
printf '%s\n' am broadcast -n pl.devices.kids/.ConfigReceiver --es cmd limits --ei limit 45 \
  --es from 07:00 --es to 19:30 > "$tmp/expected"
cmp "$tmp/expected" "$ADB_ARGS"

"$script" reload >/dev/null
printf '%s\n' am broadcast -n pl.devices.kids/.ConfigReceiver --es cmd reload > "$tmp/expected"
cmp "$tmp/expected" "$ADB_ARGS"

for cmd in debloat restore; do
  "$script" "$cmd" >/dev/null
  action=hide
  if [[ "$cmd" == restore ]]; then action=unhide; fi
  printf '%s\n' am broadcast -n pl.devices.kids/.ConfigReceiver --es cmd "$action" \
    --esa pkgs com.example.first,com.example.second > "$tmp/expected"
  cmp "$tmp/expected" "$ADB_ARGS"
done

rm "$ADB_ARGS"
for cmd in pin limits bonus; do
  rc=0
  printf '\n' | "$script" "$cmd" > "$tmp/out" 2> "$tmp/err" || rc=$?
  [[ "$rc" == 2 && ! -e "$ADB_ARGS" ]]
  if [[ "$cmd" == pin ]]; then
    grep -Fq 'PIN nie może być pusty' "$tmp/err"
  else
    grep -Fq 'użycie:' "$tmp/err"
  fi
done

# Dziennik zapisuje tę samą wersję, którą ma APK.
version="$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' "$ROOT/kids/AndroidManifest.xml")"
grep -Fq "APP_VERSION = \"$version\"" "$ROOT/kids/src/pl/devices/kids/Library.java"

printf 'OK: kidsctl\n'
