#!/usr/bin/env bash
# Lancé par systemd quand une tâche échoue (OnFailure). Écrit l'alerte dans le
# journal et, si ALERT_WEBHOOK_URL est défini dans .env, l'envoie en POST JSON
# vers ce service (choisi par l'exploitant, voir docs/A_VALIDER.md).
#   ops/alert.sh <unité systemd en échec>
set -euo pipefail
cd "$(dirname "$0")/.."

unit=${1:-inconnue}
host=$(hostname)
message="code-route sur $host : la tâche $unit a échoué. Voir journalctl -u $unit."
echo "$message"

url=$(sed -n 's/^ALERT_WEBHOOK_URL=//p' .env 2>/dev/null | tail -n 1)
[[ -n $url ]] || exit 0
[[ $url == https://* ]] || {
  echo "ALERT_WEBHOOK_URL doit commencer par https:// : alerte non envoyée." >&2
  exit 1
}
payload=$(printf '{"text":"%s"}' "${message//\"/\\\"}")
curl --fail --silent --show-error --max-time 10 \
  --header 'Content-Type: application/json' --data "$payload" "$url" >/dev/null
