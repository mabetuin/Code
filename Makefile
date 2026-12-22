SHELL := /usr/bin/env bash
.SHELLFLAGS := -eu -o pipefail -c
.DEFAULT_GOAL := help

# Les variables de .env sont transmises à toutes les commandes.
-include .env
export

COMPOSE := docker compose
PLAYWRIGHT_IMAGE := mcr.microsoft.com/playwright:v1.66.1-noble
HTTP_PORT ?= 8080

.PHONY: help up down seed purge admin dev check e2e scenes scenes-preview

help: ## Affiche les commandes disponibles
	@awk 'BEGIN {FS = ":.*## "} /^[a-z-]+:.*## / {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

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

dev: .env node_modules ##Lance Next.js en développement sur la machine, base dans Docker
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