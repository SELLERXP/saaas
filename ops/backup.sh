#!/usr/bin/env bash
# Run from the Compose project root. Use a private encrypted backup volume.
set -euo pipefail
umask 077
dir=${1:?Supply a private backup directory}
mkdir -p "$dir"
tmp=$(mktemp "$dir/.wassal-XXXXXXXX")
trap 'rm -f -- "$tmp"' EXIT
db(){ docker compose exec -T db "$@"; }
db pg_dump -U wassal -Fc --no-owner wassal >"$tmp"
db pg_restore --list <"$tmp" >/dev/null
if [[ ${2:-} == --verify ]]; then
  scratch="restore_$(date +%s)_$$"
  db createdb -U wassal "$scratch"
  trap 'db dropdb -U wassal "$scratch"; rm -f -- "$tmp"' EXIT
  db pg_restore -U wassal --exit-on-error --no-owner --no-privileges -d "$scratch" <"$tmp"
  db psql -U wassal -d "$scratch" -v ON_ERROR_STOP=1 -c 'SELECT count(*) AS restored_parcels FROM parcels; SELECT count(*) AS restored_users FROM users;'
fi
dest="$dir/wassal-$(date -u +%Y%m%dT%H%M%SZ)-$$.dump"
mv "$tmp" "$dest"
echo "$dest"
