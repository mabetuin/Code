#!/usr/bin/env bash
# Exercice de restauration en local (make restore-test), critère de fin de la phase 8.
#  1. arrête l'application pour figer la base ;
#  2. sauvegarde chiffrée vers le stockage S3 local ;
#  3. restaure dans <base>_restore et compare les empreintes table par table ;
#  4. échange la copie avec la base en service, compare de nouveau ;
#  5. retire l'ancienne base (identique, vérifiée) et redémarre l'application.
set -euo pipefail
cd "$(dirname "$0")/.."

compose=(docker compose)
tools=(docker compose --profile tools run --rm --user "$(id -u):$(id -g)")
db=$(sed -n 's/^POSTGRES_DB=//p' .env)
db=${db:-code_route}
recipient=${BACKUP_AGE_RECIPIENT:-$(cat .backup/dev.pub)}

step() { printf '\n== %s\n' "$*"; }
fingerprint() { "${tools[@]}" backup fingerprint.sh "$1"; }

restart_app() { "${compose[@]}" start app >/dev/null; }
trap restart_app EXIT

step "Arrêt de l'application (base figée)"
"${compose[@]}" stop app

step "Empreinte de la base en service ($db)"
before=$(fingerprint "$db")
tables=$(wc -l <<<"$before")
echo "$tables tables"

step "Sauvegarde chiffrée"
"${tools[@]}" -e BACKUP_AGE_RECIPIENT="$recipient" backup backup.sh
latest=$("${tools[@]}" backup restore.sh --list | tail -n 1)
echo "Dernière sauvegarde : $latest"

step "Le fichier stocké est chiffré"
# shellcheck disable=SC2016 # $REMOTE_DIR est lu dans le conteneur.
if ! "${tools[@]}" --entrypoint bash backup -c '
  source /usr/local/bin/lib.sh; setup_remote
  [[ $(rclone cat --head 21 "$REMOTE_DIR/'"$latest"'") == age-encryption.org/v1 ]]'; then
  echo "ÉCHEC : le fichier stocké ne commence pas par l'en-tête age." >&2
  exit 1
fi
echo "En-tête age présent : le contenu n'est pas lisible sans la clé privée."

step "Restauration dans ${db}_restore"
"${tools[@]}" backup restore.sh "$latest"
copy=$(fingerprint "${db}_restore")
if [[ $copy != "$before" ]]; then
  diff <(echo "$before") <(echo "$copy") || true
  echo "ÉCHEC : la copie restaurée diffère de la base sauvegardée." >&2
  exit 1
fi
echo "Copie identique à la base sauvegardée ($tables tables)."

step "Remplacement de la base en service par la sauvegarde"
log=$(mktemp)
"${tools[@]}" -e RESTORE_CONFIRM=REMPLACER backup restore.sh --replace "$latest" | tee "$log"
after=$(fingerprint "$db")
[[ $after == "$before" ]] || { echo "ÉCHEC : la base remplacée diffère." >&2; exit 1; }
echo "Base en service identique après remplacement."

old=$(sed -n 's/.*gardée sous le nom \([a-z0-9_]*\) .*/\1/p' "$log")
rm -f "$log"
if [[ $old != "${db}"_before_* ]]; then
  echo "ÉCHEC : nom de l'ancienne base introuvable dans la sortie." >&2
  exit 1
else
  step "Retrait de l'ancienne base $old (identique, vérifiée ci-dessus)"
  "${compose[@]}" exec -T db sh -c "psql -U \"\$POSTGRES_USER\" -d postgres -c 'DROP DATABASE \"$old\"'"
  "${compose[@]}" exec -T db sh -c "psql -U \"\$POSTGRES_USER\" -d postgres -c 'DROP DATABASE \"${db}_restore\"'" 2>/dev/null || true
fi

step "Redémarrage et contrôle de santé"
trap - EXIT
"${compose[@]}" up --detach --wait app
curl -fsS "http://localhost:${HTTP_PORT:-8080}/api/health"
echo
echo "RESTAURATION RÉUSSIE"
