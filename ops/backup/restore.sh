#!/usr/bin/env bash
# Restauration d'une sauvegarde chiffrée.
#
#   restore.sh [NOM]            restaure NOM (ou la plus récente) dans la base
#                               « <POSTGRES_DB>_restore », recréée, sans toucher la base en service
#   restore.sh --replace [NOM]  puis l'échange avec la base en service ; l'ancienne
#                               est gardée sous « <POSTGRES_DB>_before_<horodatage> »
#   restore.sh --list           liste les sauvegardes disponibles
#
# La clé privée age (BACKUP_AGE_IDENTITY_FILE) n'est jamais conservée sur le
# serveur : elle est montée le temps de la restauration (docs/EXPLOITATION.md).
# --replace exige RESTORE_CONFIRM=REMPLACER et l'application arrêtée.
# shellcheck source=ops/backup/lib.sh
source /usr/local/bin/lib.sh

replace=false
target_name=""
case ${1:-} in
--list)
  setup_remote
  list_backups
  exit 0
  ;;
--replace)
  replace=true
  target_name=${2:-}
  ;;
*) target_name=${1:-} ;;
esac

require PGHOST PGUSER PGPASSWORD POSTGRES_DB BACKUP_AGE_IDENTITY_FILE
[[ -r $BACKUP_AGE_IDENTITY_FILE ]] ||
  fail key_missing "clé privée illisible : $BACKUP_AGE_IDENTITY_FILE"
if $replace && [[ ${RESTORE_CONFIRM:-} != REMPLACER ]]; then
  fail not_confirmed "--replace remplace la base en service : relancer avec RESTORE_CONFIRM=REMPLACER"
fi
setup_remote

live=$POSTGRES_DB
scratch="${live}_restore"
[[ $live =~ ^[a-z_][a-z0-9_]*$ ]] || fail config_invalid "nom de base inattendu : $live"

name=${target_name:-$(latest_backup)}
[[ -n $name ]] || fail no_backup "aucune sauvegarde dans $REMOTE_DIR"
[[ $name =~ ^[0-9]{8}T[0-9]{6}Z\.dump\.age$ ]] || fail config_invalid "nom de sauvegarde invalide : $name"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

log info restore_started "$name ($(age_minutes "$name") min)"
rclone copyto "$REMOTE_DIR/$name" "$work/$name" ||
  fail download_failed "téléchargement de $name impossible"
age --decrypt --identity "$BACKUP_AGE_IDENTITY_FILE" --output "$work/db.dump" "$work/$name" ||
  fail decrypt_failed "déchiffrement impossible (mauvaise clé ?)"
pg_restore --list "$work/db.dump" >/dev/null ||
  fail dump_invalid "le fichier déchiffré n'est pas une sauvegarde PostgreSQL"

psql_admin() { psql --dbname=postgres --no-psqlrc --quiet --set=ON_ERROR_STOP=1 "$@"; }

# 1. Copie dans une base à part : la base en service n'est pas touchée.
psql_admin --command="DROP DATABASE IF EXISTS \"$scratch\" WITH (FORCE)"
psql_admin --command="CREATE DATABASE \"$scratch\""
pg_restore --no-owner --no-privileges --exit-on-error --single-transaction \
  --dbname="$scratch" "$work/db.dump" ||
  fail restore_failed "pg_restore a échoué ; la base en service est intacte"
tables=$(psql --dbname="$scratch" --no-psqlrc --tuples-only --no-align --command \
  "select count(*) from information_schema.tables where table_schema = 'public'")
log info restore_copied "$name -> $scratch ($tables tables)"

if ! $replace; then
  echo "Sauvegarde $name restaurée dans la base $scratch ($tables tables)."
  echo "La base en service ($live) n'a pas changé."
  exit 0
fi

# 2. Échange par renommage : rien n'est supprimé, le retour arrière reste possible.
busy=$(psql_admin --tuples-only --no-align --command \
  "select count(*) from pg_stat_activity where datname = '$live' and pid <> pg_backend_pid()")
((busy == 0)) || fail database_busy "$busy connexions ouvertes sur $live : arrêter l'application d'abord"
before="${live}_before_$(date -u +%Y%m%d_%H%M%S)"
psql_admin --command="ALTER DATABASE \"$live\" RENAME TO \"$before\""
psql_admin --command="ALTER DATABASE \"$scratch\" RENAME TO \"$live\""
log info restore_replaced "$live remplacée par $name ; ancienne base : $before"
echo "Base $live remplacée par la sauvegarde $name."
echo "L'ancienne base est gardée sous le nom $before (à supprimer quand tout est vérifié)."
