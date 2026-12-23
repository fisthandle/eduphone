#!/usr/bin/env bash
# Sterowanie telefonem edukacyjnym (Pixel 8a) przez ADB (USB lub Wi-Fi mDNS). Opis: docs/pixel8a-setup.md
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

PKG=pl.devices.kids
ADMIN=$PKG/.Admin
ADB_TARGET=""

adb_cmd() {
    if [[ -n "${KIDS_ADB_DIRECT:-}" ]]; then
        adb "$@"
        return
    fi
    if [[ -z "$ADB_TARGET" ]]; then
        ADB_TARGET="$(python3 "$SCRIPT_DIR/kids_lib.py" adb-target)"
    fi
    adb -s "$ADB_TARGET" "$@"
}

cfg() {
    local command="am broadcast -n $PKG/.ConfigReceiver --es cmd" arg
    # adb shell przekazuje jeden ciąg do powłoki Androida.
    for arg in "$@"; do
        command+=" '${arg//\'/\'\\\'\'}'"
    done
    adb_cmd shell "$command" | sed -n 's/.*data="\(.*\)"/\1/p'
}

usage() {
    cat >&2 <<EOF
użycie: $0 <komenda>
  install|owner|remove-owner|pin|limits MIN_BLOKU OD DO|bonus MIN|brightness auto|0..100
  status|setup|reload|harden|soften|debloat|restore
  sync|validate|voice-build|voice-verify|report [--days N]|coach [--days N]|insights [--days N]|anomalies [--days N]|timeline [--days N] [--game ID] [--detail] [--limit N]
  profile [main|gosc|NAZWA]|guest-reset
  import-video ...|import-audio ...|init-library|adb-target
EOF
    exit 2
}

case "${1:-}" in
    install)
        "$SCRIPT_DIR/build.sh"
        adb_cmd install -r -t "$SCRIPT_DIR/build/kids.apk"
        adb_cmd shell appops set "$PKG" GET_USAGE_STATS allow
        adb_cmd shell am start -n "$PKG/.HomeActivity" >/dev/null
        ;;
    owner)
        adb_cmd shell dpm set-device-owner "$ADMIN"
        cfg setup
        ;;
    remove-owner)
        adb_cmd shell dpm remove-active-admin "$ADMIN"
        ;;
    pin)
        if ! IFS= read -rsp "Nowy PIN: " pin || [[ -z "$pin" ]]; then
            printf '\nPIN nie może być pusty\n' >&2
            exit 2
        fi
        echo
        cfg pin --es pin "$pin"
        ;;
    limits)
        # kidsctl.sh limits 40 07:00 19:30 (minuty jednego z dwóch bloków ekranu)
        [[ $# == 4 ]] || usage
        cfg limits --ei limit "$2" --es from "$3" --es to "$4"
        ;;
    bonus)
        [[ $# == 2 ]] || usage
        cfg bonus --ei min "$2"
        ;;
    brightness)
        [[ $# == 2 ]] || usage
        cfg brightness --es val "$2"
        ;;
    debloat | restore)
        [ "$1" = debloat ] && cmd=hide || cmd=unhide
        packages="$(awk 'NF && !/^[[:space:]]*#/ {print $1}' "$SCRIPT_DIR/debloat.txt" | paste -sd,)"
        cfg "$cmd" --esa pkgs "$packages" | tr ' ' '\n'
        ;;
    status | setup | reload | harden | soften)
        cfg "$1"
        ;;
    sync | report | coach | insights | anomalies | timeline | import-video | import-audio | adb-target)
        python3 "$SCRIPT_DIR/kids_lib.py" "$@"
        ;;
    profile)
        if [[ $# -eq 1 ]]; then
            cfg status
        else
            cfg profile --es profile "$2"
        fi
        ;;
    guest-reset)
        cfg guest_reset
        ;;
    validate)
        python3 "$SCRIPT_DIR/kids_lib.py" "$@"
        if [[ -f "$SCRIPT_DIR/../kids-library/games/_shared/voice/manifest.json" ]]; then
            python3 "$SCRIPT_DIR/voice_pack.py" verify
        fi
        ;;
    voice-build)
        python3 "$SCRIPT_DIR/voice_pack.py" build "${@:2}"
        ;;
    voice-verify)
        python3 "$SCRIPT_DIR/voice_pack.py" verify "${@:2}"
        ;;
    init-library)
        python3 "$SCRIPT_DIR/kids_lib.py" init "${@:2}"
        ;;
    *)
        usage
        ;;
esac
