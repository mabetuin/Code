SHELL := /usr/bin/env bash
.SHELLFLAGS := -eu -o pipefail -c
.DEFAULT_GOAL := help

# Les variables de .env sont transmises à toutes les commandes.
-include .env
export

COMPOSE := docker compose
PLAYWRIGHT_IMAGE := mcr.microsoft.com/playwright:v1.66.1-noble
K6_IMAGE := grafana/k6:2.4.0
PEAK_VUS ?= 100
# Tâches de sauvegarde : lancées avec l'utilisateur courant pour lire la clé de .backup/.
TOOLS := $(COMPOSE) --profile tools run --rm --user "$$(id -u):$$(id -g)"
HTTP_PORT ?= 8080

.PHONY: help up down seed purge admin dev check e2e scenes scenes-preview backup restore restore-test rehearsal load

help: ## Affiche les commandes disponibles
	@awk 'BEGIN {FS = ":.*## "} /^[a-z0-9-]+:.*## / {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

.env:
	cp .env.example .env
	@echo "Fichier .env créé depuis .env.example (valeurs de développement)."

node_modules: package.json package-lock.json
	npm ci --no-audit --no-fund
	@touch node_modules

up: .env ## Construit et démarre l'environnement complet (base, migrations, application, Caddy)
	$(COMPOSE) up --build --detach --wait
	@echo "Accueil : http://localhost:$(HTTP_PORT)"

down: ## Arrête l'environnement (les données de la base sont conservées)
	$(COMPOSE) down

seed: .env ## Charge les données de démonstration (idempotent)
	$(COMPOSE) run --rm migrate npm run db:seed

purge: .env ## Préavis et suppression des comptes inactifs (24 mois, préavis de 30 jours) ; tâche quotidienne
	$(COMPOSE) run --rm migrate npm run accounts:purge

admin: .env ## Nomme administrateur des rôles un compte existant : make admin EMAIL=adresse
	@test -n "$(EMAIL)" || { echo "Usage : make admin EMAIL=adresse@exemple.org"; exit 1; }
	$(COMPOSE) run --rm migrate npm run staff:admin -- "$(EMAIL)"

dev: .env node_modules ## Lance Next.js en développement sur la machine, base dans Docker
	$(COMPOSE) up --detach --wait db
	npm run db:migrate
	npm run dev

check: .env node_modules ## Format, lint, types, tests unitaires et d'intégration
	npm run format:check
	npm run lint
	npm run typecheck
	$(COMPOSE) up --detach --wait db
	npm run test:coverage

e2e: node_modules ## Tests de bout en bout et d'accessibilité (après make up)
	docker run --rm --network host --ipc host \
	  --user "$$(id -u):$$(id -g)" -e HOME=/tmp -e NPM_CONFIG_UPDATE_NOTIFIER=false \
	  -e E2E_BASE_URL=http://localhost:$(HTTP_PORT) \
	  -v "$(CURDIR)":/work -w /work \
	  $(PLAYWRIGHT_IMAGE) npx playwright test

scenes: node_modules ## Précalcule les scènes 3D (images, WebM, MP4) dans public/scenes ; SCENES="slug" pour une seule
	node tools/scene-renderer/build.mjs
	docker run --rm --ipc host \
	  --user "$$(id -u):$$(id -g)" -e HOME=/tmp -e NPM_CONFIG_UPDATE_NOTIFIER=false \
	  -v "$(CURDIR)":/work -w /work \
	  $(PLAYWRIGHT_IMAGE) node .scene-build/render.mjs $(SCENES)
	node .scene-build/encode.mjs

scenes-preview: node_modules ## Aperçu rapide (affiche et une image par angle) dans .scene-frames
	node tools/scene-renderer/build.mjs
	docker run --rm --ipc host \
	  --user "$$(id -u):$$(id -g)" -e HOME=/tmp -e NPM_CONFIG_UPDATE_NOTIFIER=false \
	  -v "$(CURDIR)":/work -w /work \
	  $(PLAYWRIGHT_IMAGE) node .scene-build/render.mjs --preview $(SCENES)

# Clé age de développement (jamais versionnée). En production, la clé privée
# reste hors du serveur : voir docs/EXPLOITATION.md.
.backup/dev.key:
	mkdir -p .backup
	$(TOOLS) --no-deps backup age-keygen -o /keys/dev.key
	$(TOOLS) --no-deps backup age-keygen -y -o /keys/dev.pub /keys/dev.key
	chmod 600 .backup/dev.key

backup: .env .backup/dev.key ## Sauvegarde chiffrée de la base vers le stockage S3 (local : service s3)
	$(TOOLS) -e BACKUP_AGE_RECIPIENT="$${BACKUP_AGE_RECIPIENT:-$$(cat .backup/dev.pub)}" backup backup.sh

restore: .env .backup/dev.key ## Restaure la dernière sauvegarde (ou BACKUP=nom) dans <base>_restore ; REPLACE=REMPLACER l'échange avec la base en service
ifeq ($(REPLACE),REMPLACER)
	$(COMPOSE) stop app
	$(TOOLS) -e RESTORE_CONFIRM=REMPLACER backup restore.sh --replace $(BACKUP) || { $(COMPOSE) start app; exit 1; }
	$(COMPOSE) start app
else
	$(TOOLS) backup restore.sh $(BACKUP)
endif

restore-test: .env .backup/dev.key ## Exercice complet : sauvegarde, restauration, comparaison des empreintes
	bash ops/restore-test.sh

rehearsal: ## Répétition de production en local : déploiement, retour arrière, restauration (https://localhost:8443)
	bash ops/rehearsal.sh

load: .env ## Test de charge local (k6) de l'examen blanc (PEAK_VUS=100 candidats), limitation de débit coupée le temps du test
	RATE_LIMIT=off $(COMPOSE) up --detach --wait app
	docker run --rm --network host -v "$(CURDIR)/tests/load":/load:ro \
	  -e BASE_URL=http://localhost:$(HTTP_PORT) -e PEAK_VUS=$(PEAK_VUS) $(K6_IMAGE) run /load/exam.js \
	  || { $(COMPOSE) up --detach --wait app; exit 1; }
	$(COMPOSE) up --detach --wait app
