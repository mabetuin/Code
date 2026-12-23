#!/usr/bin/env bash
# Déploiement avec contrôle de santé et retour arrière automatique.
#
#   ops/deploy.sh <ref git>     construit et met en service ce commit
#   ops/deploy.sh --rollback    remet en service la version précédente
#
# Étapes : images construites depuis le commit (git archive, aucun fichier
# local non versionné), sauvegarde, migrations, remplacement du conteneur,
# attente de l'état « healthy » et contrôle de la version servie. En cas
# d'échec, la version précédente est remise en service. Les migrations ne
# sont pas annulées : elles doivent rester compatibles avec la version
# précédente (règle « ajouter, puis retirer », docs/EXPLOITATION.md).
set -euo pipefail
cd "$(dirname "$0")/.."

DC=(ops/dc.sh)
STATE=.deploy
WAIT_S=${DEPLOY_WAIT_SECONDS:-180}
mkdir -p "$STATE"

say() { printf '[déploiement] %s\n' "$*"; }
die() {
  printf '[déploiement] ÉCHEC : %s\n' "$*" >&2
  exit 1
}
version_of() { [[ -f $1 ]] && sed -n 's/^APP_VERSION=//p' "$1" || true; }

# Un seul déploiement à la fois.
exec 9>"$STATE/lock"
flock --nonblock 9 || die "un autre déploiement est en cours"

current=$(version_of "$STATE/current.env")
previous=$(version_of "$STATE/previous.env")

served_version() {
  "${DC[@]}" exec -T app node -e \
    "fetch('http://127.0.0.1:3000/api/health').then(r=>r.json()).then(j=>console.log(j.version)).catch(()=>process.exit(1))" \
    2>/dev/null | tr -d '\r'
}

# Met en service une version et vérifie qu'elle répond, saine, avec ce numéro.
start_version() {
  local version=$1
  APP_VERSION=$version "${DC[@]}" up --detach --wait --wait-timeout "$WAIT_S" app caddy ||
    return 1
  [[ $(served_version) == "$version" ]]
}

record() {
  local new=$1 old=$2
  printf 'APP_VERSION=%s\n' "$new" >"$STATE/current.env.tmp"
  mv "$STATE/current.env.tmp" "$STATE/current.env"
  if [[ -n $old && $old != "$new" ]]; then
    printf 'APP_VERSION=%s\n' "$old" >"$STATE/previous.env"
  fi
  printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$new" >>"$STATE/history"
}

if [[ ${1:-} == --rollback ]]; then
  [[ -n $previous ]] || die "aucune version précédente enregistrée"
  say "retour à la version $previous (actuelle : ${current:-aucune})"
  start_version "$previous" || die "la version $previous ne démarre pas non plus : voir ops/dc.sh logs app"
  record "$previous" "$current"
  say "version $previous en service"
  exit 0
fi

ref=${1:?usage : ops/deploy.sh <ref git> | --rollback}
sha=$(git rev-parse --verify --short=12 "${ref}^{commit}") || die "référence git inconnue : $ref (faire git fetch ?)"
[[ $sha != "$current" ]] || die "la version $sha est déjà en service"
say "version $sha (actuelle : ${current:-aucune})"

for target in runner tools; do
  image=code-route-app
  [[ $target == tools ]] && image=code-route-tools
  if docker image inspect "$image:$sha" >/dev/null 2>&1; then
    say "image $image:$sha déjà construite"
    continue
  fi
  say "construction de $image:$sha"
  git archive --format=tar "$sha" |
    docker build --quiet --target "$target" --build-arg "APP_VERSION=$sha" \
      --tag "$image:$sha" - >/dev/null || die "construction de $image impossible"
done
"${DC[@]}" build --quiet backup >/dev/null ||
  die "construction de l'image de sauvegarde impossible"

if [[ -n $current && ${DEPLOY_SKIP_BACKUP:-} != 1 ]]; then
  say "sauvegarde avant migration"
  "${DC[@]}" run --rm backup backup.sh || die "sauvegarde impossible : déploiement arrêté"
fi

say "migrations"
APP_VERSION=$sha "${DC[@]}" run --rm migrate || die "migrations en échec : la version $current reste en service"

say "mise en service"
if start_version "$sha"; then
  record "$sha" "$current"
  say "version $sha en service et saine"
else
  "${DC[@]}" logs --tail 50 app >&2 || true
  if [[ -z $current ]]; then
    die "la version $sha ne démarre pas (premier déploiement, aucun retour possible)"
  fi
  say "la version $sha ne répond pas : retour à $current"
  start_version "$current" || die "retour à $current impossible : intervention manuelle (docs/EXPLOITATION.md)"
  die "version $sha refusée ; $current est de nouveau en service"
fi

# Garde la version en service et la précédente, retire les autres images.
keep=("$sha" "$current")
for image in code-route-app code-route-tools; do
  docker image ls --format '{{.Tag}}' "$image" | while read -r tag; do
    [[ " ${keep[*]} " == *" $tag "* ]] || docker image rm "$image:$tag" >/dev/null 2>&1 || true
  done
done
