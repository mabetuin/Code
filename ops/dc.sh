#!/usr/bin/env bash
# Docker Compose de production : lit .env puis la version déployée
# (.deploy/current.env, écrite par ops/deploy.sh).
#   ops/dc.sh ps | logs app | run --rm backup | …
#
# Compose donne priorité aux variables du shell sur les fichiers : il est donc
# lancé dans un environnement vide, pour que la configuration ne vienne que
# des fichiers. Seule APP_VERSION passe (ops/deploy.sh l'utilise pendant un
# déploiement), avec ce qu'il faut pour joindre Docker.
set -euo pipefail
cd "$(dirname "$0")/.."

[[ -f .env ]] || {
  echo "Fichier .env manquant : copier .env.production.example vers .env et le compléter." >&2
  exit 1
}
env_files=(--env-file .env)
[[ -f .deploy/current.env ]] && env_files+=(--env-file .deploy/current.env)

clean=(PATH="$PATH" HOME="$HOME")
for name in APP_VERSION COMPOSE_PROJECT_NAME DOCKER_HOST DOCKER_CONFIG DOCKER_CONTEXT; do
  [[ -n ${!name:-} ]] && clean+=("$name=${!name}")
done
exec env -i "${clean[@]}" docker compose -f compose.prod.yaml "${env_files[@]}" "$@"
