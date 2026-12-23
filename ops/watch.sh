#!/usr/bin/env bash
# Contrôles internes, toutes les 5 minutes (minuteur code-route-watch) :
# santé de l'application, fraîcheur de la dernière sauvegarde, espace disque.
# Code de sortie 1 au moindre problème : systemd lance alors ops/alert.sh.
# Ne remplace pas la supervision externe (N05, docs/EXPLOITATION.md).
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
DC=(ops/dc.sh)
DISK_MAX=${WATCH_DISK_MAX_PERCENT:-85}

problems=()

if ! "${DC[@]}" exec -T app node -e \
  "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" \
  >/dev/null 2>&1; then
  problems+=("application : /api/health ne répond pas")
fi

if ! "${DC[@]}" run --rm --no-deps backup latest.sh >/dev/null 2>&1; then
  problems+=("sauvegarde : la dernière a plus de 90 minutes ou est introuvable")
fi

for mount in / /var/lib/docker; do
  [[ -d $mount ]] || continue
  used=$(df --output=pcent "$mount" | tail -n 1 | tr -dc '0-9')
  if ((used > DISK_MAX)); then
    problems+=("disque : $mount occupé à $used %")
  fi
done

now=$(date -u +%Y-%m-%dT%H:%M:%SZ)
if ((${#problems[@]})); then
  for p in "${problems[@]}"; do
    printf '{"time":"%s","level":"error","event":"watch","detail":"%s"}\n' "$now" "$p"
  done
  exit 1
fi
printf '{"time":"%s","level":"info","event":"watch","detail":"tout va bien"}\n' "$now"
