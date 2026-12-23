#!/usr/bin/env bash
# Âge de la dernière sauvegarde. Code de sortie 1 si elle a plus de
# BACKUP_MAX_AGE_MINUTES minutes (90 par défaut) : utilisé par la supervision.
# shellcheck source=ops/backup/lib.sh
source /usr/local/bin/lib.sh

setup_remote
max=${BACKUP_MAX_AGE_MINUTES:-90}
name=$(latest_backup)
[[ -n $name ]] || fail no_backup "aucune sauvegarde dans $REMOTE_DIR"
minutes=$(age_minutes "$name")
if ((minutes > max)); then
  fail backup_stale "dernière sauvegarde $name, il y a $minutes min (seuil $max)"
fi
log info backup_fresh "$name, il y a $minutes min"
