#!/usr/bin/env bash
# Restauration en production (docs/EXPLOITATION.md, « Restaurer »).
#
#   ops/restore.sh <clé privée> [NOM]             copie dans <base>_restore, la base en service ne change pas
#   ops/restore.sh <clé privée> --replace [NOM]   puis échange avec la base en service
#   ops/restore.sh --list                         sauvegardes disponibles
#
# La clé privée age est apportée le temps de l'opération puis retirée du
# serveur. --replace arrête l'application, échange les bases par renommage
# (l'ancienne est gardée), redémarre et contrôle la santé.
set -euo pipefail
cd "$(dirname "$0")/.."
DC=(ops/dc.sh)

if [[ ${1:-} == --list ]]; then
  exec "${DC[@]}" run --rm backup restore.sh --list
fi

key=${1:?usage : ops/restore.sh <clé privée> [--replace] [NOM] | --list}
shift
[[ -r $key ]] || {
  echo "Clé illisible : $key" >&2
  exit 1
}
key=$(realpath "$key")
run=("${DC[@]}" run --rm --user "$(id -u):$(id -g)" --volume "$key:/keys/restore.key:ro")

if [[ ${1:-} != --replace ]]; then
  exec "${run[@]}" backup restore.sh "$@"
fi
shift

read -r -p "Remplacer la base en service par la sauvegarde ${1:-la plus récente} ? Taper REMPLACER : " answer
[[ $answer == REMPLACER ]] || {
  echo "Abandon : rien n'a changé."
  exit 1
}
"${DC[@]}" stop app
trap '"${DC[@]}" up --detach --wait app caddy' EXIT
"${run[@]}" -e RESTORE_CONFIRM=REMPLACER backup restore.sh --replace "$@"
