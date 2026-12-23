#!/usr/bin/env bash
# Préparation d'un VPS Ubuntu LTS (24.04) pour code-route. Rejouable : chaque
# étape vérifie l'état avant d'agir et ne modifie que ce qui diffère.
#
#   sudo DEPLOY_SSH_KEY="ssh-ed25519 AAAA… nom" bash ops/install-server.sh
#
# Variables :
#   DEPLOY_USER     compte d'exploitation (défaut : deploy)
#   DEPLOY_SSH_KEY  clé SSH publique de ce compte (obligatoire au premier passage)
#   APP_DIR         dossier de l'application (défaut : /opt/code-route)
#   REPO_URL        dépôt git à cloner dans APP_DIR s'il est vide (facultatif)
#   SSH_PORT        port SSH (défaut : 22)
#
# Ce que fait le script :
#   mises à jour de sécurité automatiques, pare-feu (SSH, 80, 443), SSH par clé
#   seulement, fail2ban, Docker depuis le dépôt officiel, journaux Docker
#   limités, compte d'exploitation, minuteurs systemd (sauvegarde horaire,
#   purge quotidienne, contrôles toutes les 5 minutes).
# Ce qu'il ne fait pas : DNS, fichier .env, premier déploiement (docs/EXPLOITATION.md).
set -euo pipefail

DEPLOY_USER=${DEPLOY_USER:-deploy}
APP_DIR=${APP_DIR:-/opt/code-route}
SSH_PORT=${SSH_PORT:-22}
REPO_URL=${REPO_URL:-}
DEPLOY_SSH_KEY=${DEPLOY_SSH_KEY:-}
SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)

step() { printf '\n== %s\n' "$*"; }
note() { printf '   %s\n' "$*"; }
die() {
  printf 'ÉCHEC : %s\n' "$*" >&2
  exit 1
}

# Écrit un fichier seulement si son contenu change. Retourne 0 si modifié.
put_file() {
  local path=$1 mode=$2 content
  content=$(cat)
  if [[ -f $path ]] && [[ $(cat "$path") == "$content" ]]; then
    return 1
  fi
  install -D -m "$mode" /dev/null "$path"
  printf '%s\n' "$content" >"$path"
  note "écrit : $path"
  return 0
}

[[ $EUID -eq 0 ]] || die "lancer avec sudo"
# shellcheck source=/dev/null
source /etc/os-release
[[ ${ID:-} == ubuntu ]] || die "Ubuntu attendu (trouvé : ${ID:-inconnu})"
[[ $DEPLOY_USER =~ ^[a-z_][a-z0-9_-]*$ ]] || die "DEPLOY_USER invalide"
[[ $SSH_PORT =~ ^[0-9]+$ ]] || die "SSH_PORT invalide"
export DEBIAN_FRONTEND=noninteractive

step "Paquets de base"
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg git ufw fail2ban unattended-upgrades >/dev/null
note "à jour"

step "Mises à jour de sécurité automatiques"
put_file /etc/apt/apt.conf.d/20auto-upgrades 0644 <<'EOF' || true
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF
# Redémarrage automatique désactivé : il est annoncé et fait à la main (N05).
put_file /etc/apt/apt.conf.d/52code-route-upgrades 0644 <<'EOF' || true
Unattended-Upgrade::Automatic-Reboot "false";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
EOF
systemctl enable --now unattended-upgrades >/dev/null

step "Compte d'exploitation $DEPLOY_USER"
if ! id "$DEPLOY_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$DEPLOY_USER" >/dev/null
  note "créé (sans mot de passe : connexion par clé seulement)"
fi
home=$(getent passwd "$DEPLOY_USER" | cut -d: -f6)
install -d -m 0700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$home/.ssh"
keys="$home/.ssh/authorized_keys"
touch "$keys"
chown "$DEPLOY_USER:$DEPLOY_USER" "$keys"
chmod 0600 "$keys"
if [[ -n $DEPLOY_SSH_KEY ]]; then
  [[ $DEPLOY_SSH_KEY =~ ^(ssh-ed25519|ecdsa-sha2-nistp[0-9]+|ssh-rsa|sk-ssh-ed25519@openssh.com)\ [A-Za-z0-9+/=]+ ]] ||
    die "DEPLOY_SSH_KEY ne ressemble pas à une clé publique SSH"
  if ! grep -qxF "$DEPLOY_SSH_KEY" "$keys"; then
    printf '%s\n' "$DEPLOY_SSH_KEY" >>"$keys"
    note "clé ajoutée"
  fi
fi

step "SSH : connexion par clé seulement"
# Ne coupe les mots de passe que si une clé permet déjà d'entrer : pas de
# verrouillage du serveur.
if [[ ! -s $keys ]] && [[ ! -s /root/.ssh/authorized_keys ]]; then
  die "aucune clé SSH autorisée (ni $DEPLOY_USER ni root) : fournir DEPLOY_SSH_KEY"
fi
if put_file /etc/ssh/sshd_config.d/10-code-route.conf 0644 <<EOF; then
# Géré par ops/install-server.sh
Port $SSH_PORT
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
PubkeyAuthentication yes
MaxAuthTries 3
X11Forwarding no
AllowAgentForwarding no
EOF
  sshd -t || die "configuration SSH refusée par sshd -t (rien n'a été rechargé)"
  # Ubuntu 24.04 écoute par ssh.socket, dont le port suit sshd_config.
  if systemctl is-enabled --quiet ssh.socket 2>/dev/null; then
    systemctl daemon-reload
    systemctl restart ssh.socket
  fi
  systemctl try-reload-or-restart ssh
  note "SSH rechargé : garder la session ouverte et tester une nouvelle connexion"
fi

step "Pare-feu"
ufw default deny incoming >/dev/null
ufw default allow outgoing >/dev/null
ufw allow "$SSH_PORT/tcp" comment ssh >/dev/null
ufw allow 80/tcp comment http >/dev/null
ufw allow 443/tcp comment https >/dev/null
ufw allow 443/udp comment http3 >/dev/null
ufw --force enable >/dev/null
note "entrées permises : $SSH_PORT/tcp, 80/tcp, 443/tcp, 443/udp"
note "Docker contourne ufw pour les ports publiés : seul Caddy en publie (compose.prod.yaml)"

step "fail2ban (SSH)"
if put_file /etc/fail2ban/jail.d/code-route.local 0644 <<EOF; then
[sshd]
enabled = true
port = $SSH_PORT
maxretry = 5
findtime = 10m
bantime = 1h
EOF
  systemctl restart fail2ban
fi
systemctl enable fail2ban >/dev/null

step "Docker (dépôt officiel)"
if [[ ! -f /etc/apt/keyrings/docker.asc ]]; then
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
fi
put_file /etc/apt/sources.list.d/docker.list 0644 <<EOF && apt-get update -qq || true
deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable
EOF
apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
# Journaux limités (aussi fixés service par service dans compose.prod.yaml).
if put_file /etc/docker/daemon.json 0644 <<'EOF'; then
{
  "log-driver": "local",
  "log-opts": { "max-size": "20m", "max-file": "5" },
  "live-restore": true,
  "no-new-privileges": true
}
EOF
  systemctl restart docker
fi
systemctl enable --now docker >/dev/null
# Le groupe docker équivaut à root : seul le compte d'exploitation y est.
usermod -aG docker "$DEPLOY_USER"
note "$(docker --version)"

step "Dossier de l'application $APP_DIR"
install -d -m 0750 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$APP_DIR"
if [[ -n $REPO_URL && ! -d $APP_DIR/.git ]]; then
  sudo -u "$DEPLOY_USER" git clone --quiet "$REPO_URL" "$APP_DIR"
  note "dépôt cloné"
fi
if [[ -f $APP_DIR/.env ]]; then
  chown "$DEPLOY_USER:$DEPLOY_USER" "$APP_DIR/.env"
  chmod 0600 "$APP_DIR/.env"
fi

step "Minuteurs systemd"
units_src="$SCRIPT_DIR/systemd"
[[ -d $APP_DIR/ops/systemd ]] && units_src="$APP_DIR/ops/systemd"
changed=false
for unit in "$units_src"/*; do
  name=$(basename "$unit")
  if sed -e "s#@APP_DIR@#$APP_DIR#g" -e "s#@DEPLOY_USER@#$DEPLOY_USER#g" "$unit" |
    put_file "/etc/systemd/system/$name" 0644; then
    changed=true
  fi
done
$changed && systemctl daemon-reload
for timer in code-route-backup code-route-purge code-route-watch; do
  systemctl enable "$timer.timer" >/dev/null 2>&1
  if [[ -f $APP_DIR/.env && -f $APP_DIR/.deploy/current.env ]]; then
    systemctl start "$timer.timer"
  fi
done
if [[ -f $APP_DIR/.deploy/current.env ]]; then
  note "minuteurs actifs"
else
  note "minuteurs installés ; ils démarreront après le premier déploiement (relancer ce script)"
fi

step "Terminé"
note "Suite : DNS, $APP_DIR/.env, premier déploiement (docs/EXPLOITATION.md, « Installer »)."
