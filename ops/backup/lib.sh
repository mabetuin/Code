#!/usr/bin/env bash
# Fonctions communes aux scripts de sauvegarde. Lu par « source ».
#
# Variables attendues (voir .env.example) :
#   PGHOST, PGUSER, PGPASSWORD, POSTGRES_DB      base à sauvegarder
#   BACKUP_S3_ENDPOINT, BACKUP_S3_REGION          stockage compatible S3
#   BACKUP_S3_ACCESS_KEY, BACKUP_S3_SECRET_KEY
#   BACKUP_S3_BUCKET, BACKUP_PREFIX               emplacement des fichiers

set -euo pipefail

log() {
  # Une ligne JSON par événement : lue par journald et par docker logs.
  local level=$1 event=$2 detail=${3:-}
  detail=${detail//\\/\\\\}
  detail=${detail//\"/\\\"}
  printf '{"time":"%s","level":"%s","event":"%s","detail":"%s"}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$level" "$event" "$detail"
}

fail() {
  log error "$1" "${2:-}"
  echo "Erreur : ${2:-$1}" >&2
  exit 1
}

require() {
  local name missing=()
  for name in "$@"; do
    [[ -n ${!name:-} ]] || missing+=("$name")
  done
  if ((${#missing[@]})); then
    fail config_missing "variables manquantes : ${missing[*]} (voir .env.example)"
  fi
}

# rclone lit sa configuration dans l'environnement : aucun fichier de secret.
setup_remote() {
  require BACKUP_S3_ENDPOINT BACKUP_S3_ACCESS_KEY BACKUP_S3_SECRET_KEY BACKUP_S3_BUCKET
  export RCLONE_CONFIG_STORE_TYPE=s3
  export RCLONE_CONFIG_STORE_PROVIDER=Other
  export RCLONE_CONFIG_STORE_ENDPOINT=$BACKUP_S3_ENDPOINT
  export RCLONE_CONFIG_STORE_REGION=${BACKUP_S3_REGION:-us-east-1}
  export RCLONE_CONFIG_STORE_ACCESS_KEY_ID=$BACKUP_S3_ACCESS_KEY
  export RCLONE_CONFIG_STORE_SECRET_ACCESS_KEY=$BACKUP_S3_SECRET_KEY
  export RCLONE_CONFIG_STORE_FORCE_PATH_STYLE=true
  export RCLONE_CONFIG_STORE_NO_CHECK_BUCKET=true
  # Aucun cache ni fichier de configuration dans le conteneur en lecture seule.
  export RCLONE_CONFIG=/dev/null
  export RCLONE_CACHE_DIR=/tmp/rclone-cache
  REMOTE_DIR="store:${BACKUP_S3_BUCKET}/${BACKUP_PREFIX:-code-route}"
}

# Nom des fichiers : <horodatage UTC>.dump.age, l'ordre alphabétique est l'ordre chronologique.
list_backups() {
  rclone lsf --files-only --include '*.dump.age' "$REMOTE_DIR/" | sort
}

latest_backup() {
  list_backups | tail -n 1
}

# Minutes écoulées depuis l'horodatage d'un nom de fichier.
age_minutes() {
  local name=$1 stamp
  stamp=${name%%.dump.age}
  stamp="${stamp:0:4}-${stamp:4:2}-${stamp:6:2}T${stamp:9:2}:${stamp:11:2}:${stamp:13:2}Z"
  echo $((($(date -u +%s) - $(date -u -d "$stamp" +%s)) / 60))
}
