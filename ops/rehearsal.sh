#!/usr/bin/env bash
# Répétition locale de l'exploitation de production (make rehearsal).
# Copie isolée du dépôt dans un dossier temporaire, projet Docker séparé
# (code-route-rehearsal), HTTPS sur https://localhost:8443 (certificat local
# de Caddy). Vérifie :
#   1. premier déploiement, en-têtes de sécurité en HTTPS ;
#   2. une version qui ne démarre pas est refusée, la précédente reste servie ;
#   3. déploiement suivant avec sauvegarde avant migration ;
#   4. retour arrière manuel ;
#   5. restauration (copie, puis remplacement) avec la clé privée apportée ;
#   6. contrôles internes (ops/watch.sh).
# Tout ce que la répétition crée est retiré à la fin (conteneurs, volumes,
# images et dossier temporaire de la répétition seulement).
# shellcheck disable=SC2015 # ok() n'échoue jamais : A && ok || ko est sûr.
set -euo pipefail
main_pid=$BASHPID
src=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d /tmp/code-route-rehearsal.XXXXXX)
export COMPOSE_PROJECT_NAME=code-route-rehearsal
export DEPLOY_WAIT_SECONDS=${DEPLOY_WAIT_SECONDS:-90}
s3="code-route-rehearsal-s3"
base=https://localhost:8443

step() { printf '\n==== %s\n' "$*"; }
ok() { printf '  OK  %s\n' "$*"; }
ko() {
  printf '  ÉCHEC  %s\n' "$*" >&2
  exit 1
}
served() { curl -fsSk "$base/api/health" | sed -n 's/.*"version":"\([^"]*\)".*/\1/p'; }

cleanup() {
  [[ $BASHPID == "$main_pid" ]] || return 0
  step "Nettoyage"
  if [[ -f $work/.env ]]; then
    (cd "$work" && ops/dc.sh --profile tools down --volumes --remove-orphans >/dev/null 2>&1) || true
  fi
  docker rm -f "$s3" >/dev/null 2>&1 || true
  for v in "${versions[@]:-}"; do
    [[ -n $v ]] && docker image rm "code-route-app:$v" "code-route-tools:$v" >/dev/null 2>&1 || true
  done
  rm -rf "$work"
  echo "  dossier, conteneurs, volumes et images de la répétition retirés"
}
versions=()

step "Copie isolée du dépôt (fichiers suivis et modifiés) dans $work"
(cd "$src" && git ls-files -z --cached --others --exclude-standard) |
  (cd "$src" && xargs -0 cp --parents -t "$work" 2>/dev/null) || true
trap cleanup EXIT
cd "$work"
git init --quiet --initial-branch=main
git -c user.name=rehearsal -c user.email=rehearsal@localhost.test add --all
git -c user.name=rehearsal -c user.email=rehearsal@localhost.test commit --quiet -m "v1"
v1=$(git rev-parse --short=12 HEAD)
versions+=("$v1")

key_dir=$work/.rehearsal-keys
mkdir -p "$key_dir"
docker build --quiet -t code-route-backup:local ops/backup >/dev/null
docker run --rm --user "$(id -u):$(id -g)" -v "$key_dir":/k code-route-backup:local age-keygen -o /k/key.txt 2>/dev/null
recipient=$(docker run --rm --user "$(id -u):$(id -g)" -v "$key_dir":/k code-route-backup:local age-keygen -y /k/key.txt)

cat >.env <<EOF
APP_ENV=production
APP_URL=$base
SITE_DOMAIN=localhost
HTTP_PUBLIC_PORT=8081
HTTPS_PUBLIC_PORT=8443
POSTGRES_USER=code_route
POSTGRES_PASSWORD=rehearsal-$(openssl rand -hex 12)
POSTGRES_DB=code_route
SMTP_URL=smtp://smtp.rehearsal.invalid:25
MAIL_FROM=Répétition <no-reply@localhost>
BACKUP_S3_ENDPOINT=http://$s3:9000
BACKUP_S3_ACCESS_KEY=rehearsal-key
BACKUP_S3_SECRET_KEY=rehearsal-secret
BACKUP_S3_BUCKET=rehearsal
BACKUP_AGE_RECIPIENT=$recipient
EOF
chmod 600 .env

step "1. Premier déploiement ($v1)"
ops/deploy.sh "$v1"
[[ $(served) == "$v1" ]] && ok "version $v1 servie en HTTPS" || ko "version servie : $(served)"
headers=$(curl -fsSk -D - -o /dev/null "$base/fr")
for h in strict-transport-security content-security-policy x-frame-options x-content-type-options; do
  grep -qi "^$h:" <<<"$headers" && ok "en-tête $h" || ko "en-tête $h absent"
done
grep -qi "upgrade-insecure-requests" <<<"$headers" && ok "CSP : upgrade-insecure-requests en HTTPS" || ko "upgrade-insecure-requests absent : $(grep -i "^content-security" <<<"$headers")"
code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:8081/fr")
[[ $code == 308 || $code == 301 ]] && ok "HTTP redirigé vers HTTPS ($code)" || ko "HTTP non redirigé ($code)"
docker run -d --name "$s3" --network code-route-rehearsal_default rclone/rclone:1.76.1 \
  serve s3 /data --addr :9000 --auth-key rehearsal-key,rehearsal-secret >/dev/null
docker exec "$s3" mkdir -p /data/rehearsal

step "2. Version qui ne démarre pas : refus et retour arrière automatique"
cat >src/app/api/health/route.ts <<'EOF'
export const dynamic = "force-dynamic";
/** Répétition : version volontairement en panne. */
export function GET() {
  return Response.json({ status: "error" }, { status: 503 });
}
EOF
git -c user.name=rehearsal -c user.email=rehearsal@localhost.test commit --quiet -am "v2 en panne"
v2=$(git rev-parse --short=12 HEAD)
versions+=("$v2")
if ops/deploy.sh "$v2"; then ko "la version en panne a été acceptée"; fi
[[ $(served) == "$v1" ]] && ok "version $v2 refusée, $v1 toujours servie" || ko "version servie : $(served)"

step "3. Déploiement suivant, avec sauvegarde avant migration"
git -c user.name=rehearsal -c user.email=rehearsal@localhost.test revert --quiet --no-edit HEAD
v3=$(git rev-parse --short=12 HEAD)
versions+=("$v3")
ops/deploy.sh "$v3"
[[ $(served) == "$v3" ]] && ok "version $v3 servie" || ko "version servie : $(served)"
[[ -n $(ops/dc.sh run --rm backup restore.sh --list) ]] && ok "sauvegarde présente dans le stockage S3" || ko "aucune sauvegarde"

step "4. Retour arrière manuel"
ops/deploy.sh --rollback
[[ $(served) == "$v1" ]] && ok "retour à $v1" || ko "version servie : $(served)"

step "5. Restauration avec la clé privée apportée"
ops/dc.sh run --rm backup backup.sh >/dev/null
ops/restore.sh "$key_dir/key.txt" && ok "copie restaurée dans code_route_restore"
echo REMPLACER | ops/restore.sh "$key_dir/key.txt" --replace
[[ $(served) == "$v1" ]] && ok "base remplacée, application de nouveau saine" || ko "application non saine après remplacement"

step "6. Contrôles internes"
ops/watch.sh && ok "ops/watch.sh : tout va bien" || ko "ops/watch.sh signale un problème"

step "RÉPÉTITION RÉUSSIE"
