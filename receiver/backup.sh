#!/bin/sh
# Daily copy of the hub database. Keeps the 14 newest copies. Cron runs it.
# Restore: copy one file over data/pinz.sqlite and delete data/pinz.sqlite-wal and data/pinz.sqlite-shm.
set -eu
umask 077
cd "$HOME/pinz-private"
[ -f data/pinz.sqlite ] || exit 0
mkdir -p backup
f="backup/pinz-$(date -u +%Y-%m-%d).sqlite"
sqlite3 data/pinz.sqlite ".timeout 10000" ".backup '$f.tmp'"
[ "$(sqlite3 "$f.tmp" 'PRAGMA integrity_check')" = ok ] || { echo "pinz backup: copy is damaged" >&2; exit 1; }
mv "$f.tmp" "$f"
ls -1 backup/pinz-*.sqlite | sort -r | tail -n +15 | xargs -r rm -f
