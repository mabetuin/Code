#!/usr/bin/env bash
# Sauvegarde chiffrée de la base vers le stockage S3, puis retrait des
# sauvegardes plus anciennes que BACKUP_RETENTION_DAYS jours.
# Lancée chaque heure par le minuteur systemd code-route-backup (N06 : perte ≤ 1 h).
# shellcheck source=ops/backup/lib.sh
source /usr/local/bin/lib.sh

require PGHOST PGUSER PGPASSWORD POSTGRES_DB BACKUP_AGE_RECIPIENT
setup_remote
retention=${BACKUP_RETENTION_DAYS:-30}
if [[ ! $retention =~ ^[0-9]+$ ]] || ((retention < 1)); then
  fail config_invalid "BACKUP_RETENTION_DAYS doit être un nombre de jours ≥ 1"
fi

name="$(date -u +%Y%m%dT%H%M%SZ).dump.age"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

log info backup_started "$name"
# Format « custom » : compressé, restaurable table par table.
# Le chiffrement se fait avant que rien ne quitte le conteneur.
pg_dump --format=custom --compress=6 --no-owner --no-privileges \
  --dbname="$POSTGRES_DB" |
  age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" --output "$work/$name" ||
  fail backup_failed "pg_dump ou age a échoué"

size=$(stat -c %s "$work/$name")
((size > 512)) || fail backup_failed "fichier trop petit ($size octets)"

# copyto vérifie la somme de contrôle après l'envoi.
rclone copyto "$work/$name" "$REMOTE_DIR/$name" ||
  fail upload_failed "envoi vers $BACKUP_S3_ENDPOINT impossible"
log info backup_done "$name ($size octets)"

# Rétention : les fichiers plus anciens que la durée choisie sont retirés,
# jamais la dernière sauvegarde.
count=$(list_backups | wc -l)
if ((count > 1)); then
  rclone delete --min-age "${retention}d" --include '*.dump.age' "$REMOTE_DIR/" ||
    log warn retention_failed "retrait des anciennes sauvegardes impossible"
fi
