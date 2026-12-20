#!/usr/bin/env bash
# Wdraża dist/web na serwer WWW: upload obok działającej wersji, podmiana katalogu, smoke-check, rollback przy błędzie.
#   scripts/deploy_web.sh             wdrożenie (najpierw make web-build-standalone)
#   scripts/deploy_web.sh --dry-run   sam plan i rsync --dry-run; KIDS_DEPLOY_LOCAL_DRY_RUN=1 pomija SSH
set -euo pipefail
cd "$(dirname "$0")/.."

# Ładuje opcjonalne lokalne ustawienia (KIDS_WEB_HOST, KIDS_WEB_DIR, KIDS_WEB_URL) z ~/.config/misiofon/env.
env_file="${KIDS_ENV_FILE-$HOME/.config/misiofon/env}"
if [[ -n "$env_file" && -f "$env_file" ]]; then
    while IFS='=' read -r k v; do
        k="${k#"${k%%[![:space:]]*}"}"
        k="${k%"${k##*[![:space:]]}"}"
        [[ -z "$k" || "$k" == \#* ]] && continue
        v="${v#"${v%%[![:space:]]*}"}"
        v="${v%"${v##*[![:space:]]}"}"
        v="${v#\"}"; v="${v%\"}"
        v="${v#\'}"; v="${v%\'}"
        case "$k" in
            KIDS_WEB_HOST) [[ -z "${KIDS_WEB_HOST:-}" ]] && KIDS_WEB_HOST="$v" ;;
            KIDS_WEB_DIR)  [[ -z "${KIDS_WEB_DIR:-}" ]]  && KIDS_WEB_DIR="$v" ;;
            KIDS_WEB_URL)  [[ -z "${KIDS_WEB_URL:-}" ]]  && KIDS_WEB_URL="$v" ;;
            KIDS_WEB_DIST) [[ -z "${KIDS_WEB_DIST:-}" ]] && KIDS_WEB_DIST="$v" ;;
        esac
    done < "$env_file"
fi

if [[ "${KIDS_DEPLOY_LOCAL_DRY_RUN:-}" == 1 ]]; then
    KIDS_WEB_HOST="${KIDS_WEB_HOST:-example-host}"
    KIDS_WEB_DIR="${KIDS_WEB_DIR:-/var/www/eduphone/public}"
    KIDS_WEB_URL="${KIDS_WEB_URL:-https://example.com/}"
else
    KIDS_WEB_HOST="${KIDS_WEB_HOST:-}"
    KIDS_WEB_DIR="${KIDS_WEB_DIR:-}"
    KIDS_WEB_URL="${KIDS_WEB_URL:-}"
fi
KIDS_WEB_DIST="${KIDS_WEB_DIST:-dist/web}"

die() {
    echo "BŁĄD: $*" >&2
    exit 1
}

[[ -n "$KIDS_WEB_HOST" && -n "$KIDS_WEB_DIR" && -n "$KIDS_WEB_URL" ]] \
    || die "ustaw KIDS_WEB_HOST, KIDS_WEB_DIR i KIDS_WEB_URL (np. w ~/.config/misiofon/env)"

dry_run=0
case "$#:${1:-}" in
    0:) ;;
    1:--dry-run) dry_run=1 ;;
    *)
        echo "użycie: $0 [--dry-run]" >&2
        exit 2
        ;;
esac

dist=${KIDS_WEB_DIST%/}
dir=${KIDS_WEB_DIR%/}
url=${KIDS_WEB_URL%/}/
stage=$dir.staging
backup=$dir.backup

# Na serwerze kasujemy i przenosimy katalogi obok $dir, więc ścieżka musi być bezwzględna i jednoznaczna.
[[ "$dir" =~ ^(/[A-Za-z0-9_-][A-Za-z0-9._-]*){2,}$ ]] || die "niedozwolony KIDS_WEB_DIR: $KIDS_WEB_DIR"
for file in index.html data/catalog.json; do
    [[ -s "$dist/$file" ]] || die "brak lub pusty $dist/$file (uruchom make web-build-standalone)"
done
python3 -c 'import json, sys; sys.exit(not json.load(open(sys.argv[1], encoding="utf-8"))["games"])' \
    "$dist/data/catalog.json" || die "niepoprawny lub pusty katalog gier: $dist/data/catalog.json"
[[ -z "$(find "$dist" -type l -print -quit)" ]] \
    || die "$dist zawiera symlinki (build deweloperski); uruchom make web-build-standalone"

tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT

if ((dry_run)); then
    cat <<PLAN
PLAN (dry-run, bez zmian):
  1. rsync $dist/ -> $KIDS_WEB_HOST:$stage/ (hardlinki do $dir)
  2. kopia rollbackowa: $dir -> $backup (hardlinki, bez ruszania inode $dir / bind-mounta)
  3. lokalny sync in-place: $stage/ -> $dir/ (rsync --delete --delay-updates)
  4. smoke-check: $url i ${url}data/catalog.json (błąd przywraca $backup in-place)
  5. usunięcie $stage i $backup
PLAN
    if [[ "${KIDS_DEPLOY_LOCAL_DRY_RUN:-}" == 1 ]]; then
        rsync -az --delete --dry-run --stats "$dist/" "$tmp/"
    else
        rsync -az --delete --dry-run --stats "$dist/" "$KIDS_WEB_HOST:$dir/"
    fi
    echo "OK: dry-run"
    exit 0
fi

remote() {
    ssh "$KIDS_WEB_HOST" bash -s -- "$dir" "$stage" "$backup"
}

smoke() {
    curl -fsS --max-time 15 -o "$tmp/index.html" "$url" || return 1
    curl -fsS --max-time 15 -o "$tmp/catalog.json" "${url}data/catalog.json" || return 1
    [[ -s "$tmp/index.html" ]] || { echo "pusta strona główna" >&2; return 1; }
    # Identyczny katalog potwierdza też, że serwer naprawdę podaje nową wersję.
    cmp "$dist/data/catalog.json" "$tmp/catalog.json" >&2
}

# Pozostałość po przerwanym uploadzie mogłaby trafić do nowej wersji.
remote <<'REMOTE'
set -eu
mkdir -p -- "$1"
rm -rf -- "$2"
REMOTE
rsync -az --delete --delay-updates --link-dest="$dir" "$dist/" "$KIDS_WEB_HOST:$stage/"

# $dir bywa bind-mountem w kontenerze (np. infra_caddy), więc nigdy go nie przenosimy ani nie usuwamy;
# aktualizujemy zawartość in-place z kopią hardlinkową w $backup na wypadek rollbacku.
remote <<'REMOTE'
set -eu
rm -rf -- "$3"
mkdir -p -- "$3"
rsync -a --link-dest="$1" "$1/" "$3/"
rsync -a --delete --delay-updates "$2/" "$1/"
REMOTE

if ! smoke; then
    echo "Smoke-check nieudany; przywracam poprzednią wersję in-place." >&2
    remote <<'REMOTE'
set -eu
[ -d "$3" ] || { echo "brak poprzedniej wersji do przywrócenia" >&2; exit 1; }
rsync -a --delete --delay-updates "$3/" "$1/"
REMOTE
    die "wdrożenie wycofane; odrzucona wersja została w $KIDS_WEB_HOST:$stage"
fi

remote <<'REMOTE'
set -eu
rm -rf -- "$2" "$3"
REMOTE
echo "OK: wdrożono na $url"
