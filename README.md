# Code de la route en Europe

Plateforme web pour apprendre le code de la route de chaque État membre de l'Union européenne, dans une langue choisie indépendamment du pays. La V1 couvre la France, l'Allemagne, l'Espagne, l'Italie et les Pays-Bas, en six langues d'interface (français, anglais, allemand, espagnol, italien, néerlandais).

> **État : phase 9 (recette) terminée** ; bilan exigence par exigence dans [docs/RECETTE.md](docs/RECETTE.md). Leçons, fiches voyageur, comparaison, panneaux, entraînement, test de positionnement, révision, examen blanc au format de chacun des cinq pays, huit scènes 3D précalculées, comptes sans mot de passe (lien par courriel ou clé d'accès), accord parental, export et suppression du compte, indicateur de préparation, modules hors ligne, back-office éditorial (rôles par pays et par langue, validation, historique, XLIFF) signalement d'erreur, publicité (coupée par défaut, sans fournisseur choisi) et outillage d'exploitation (image de production, déploiement avec retour arrière, sauvegarde chiffrée et restauration testées en local, en-têtes de sécurité, limitation de débit) fonctionnent sur un contenu de démonstration : 56 règles sourcées, 7 leçons, 166 questions, 8 scènes (voir [docs/AVANCEMENT.md](docs/AVANCEMENT.md)). Tout contenu affiché est une **démonstration non validée** par un expert. En développement, aucun courriel ne part : Mailpit les retient sur <http://localhost:8025>.

Le besoin est décrit dans [docs/cahier-des-charges.md](docs/cahier-des-charges.md), le plan dans [docs/CADRAGE.md](docs/CADRAGE.md).

## Prérequis

Linux, macOS ou Windows avec WSL2 (Ubuntu). Sous Windows, toutes les commandes se lancent **dans Ubuntu (WSL)**.

| Outil                                 | Version                                  | Vérification             |
| ------------------------------------- | ---------------------------------------- | ------------------------ |
| Docker Engine et Docker Compose v2    | Docker 29, Compose 2.40 ou plus récent   | `docker compose version` |
| GNU Make                              | 4 ou plus récent                         | `make --version`         |
| Node.js                               | 26.15.1 (LTS), voir `.node-version`      | `node -v`                |
| git                                   | toute version récente                    | `git --version`          |
| ffmpeg (pour `make scenes` seulement) | 6 ou plus récent, avec libvpx et libx264 | `ffmpeg -version`        |

Installation sur Ubuntu (le mot de passe `sudo` est demandé) :

```bash
sudo apt-get update
sudo apt-get install -y make docker.io docker-compose-v2 docker-buildx ffmpeg
sudo usermod -aG docker "$USER"   # puis fermer et rouvrir la session (sous Windows : wsl --shutdown)
```

Node.js s'installe depuis [nodejs.org](https://nodejs.org/) ou avec un gestionnaire de versions qui lit `.node-version` (fnm, nvm, volta).

## Installation

```bash
git clone <adresse-du-dépôt> code-route && cd code-route
make up      # crée .env depuis .env.example, construit l'image, migre la base, démarre
make seed    # charge les données de démonstration
```

Ouvrir ensuite <http://localhost:8080>. La première construction prend quelques minutes (téléchargement des images).

Le fichier `.env` créé automatiquement contient des valeurs de **développement uniquement**. Il n'est jamais versionné. L'application refuse de démarrer si une variable obligatoire manque, et refuse le mot de passe de développement en production.

## Commandes

| Commande      | Effet                                                                                                                                                                                                                                                             |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `make help`   | Liste les commandes                                                                                                                                                                                                                                               |
| `make up`     | Construit et démarre l'environnement complet : PostgreSQL, migrations, application, Caddy, Mailpit (courriels de développement)                                                                                                                                   |
| `make down`   | Arrête l'environnement. Les données de la base sont conservées                                                                                                                                                                                                    |
| `make seed`   | Charge les données de démonstration (rejouable sans effet de bord)                                                                                                                                                                                                |
| `make dev`    | Lance Next.js en mode développement sur la machine, la base restant dans Docker (<http://localhost:3000>)                                                                                                                                                         |
| `make check`  | Format, lint, types, tests unitaires et d'intégration avec couverture. Doit passer sans avertissement                                                                                                                                                             |
| `make e2e`    | Tests de bout en bout et d'accessibilité (Playwright et axe-core), à lancer après `make up`. Les captures sont dans `test-results/screens/`                                                                                                                       |
| `make admin`  | Nomme administrateur des rôles un compte existant : `make admin EMAIL=adresse`. Les autres rôles s'attribuent ensuite dans le back-office                                                                                                                         |
| `make purge`  | Envoie les préavis et supprime les comptes inactifs depuis 24 mois (tâche quotidienne, planifiée sur le serveur par un minuteur systemd)                                                                                                                          |
| `make scenes` | Précalcule les scènes 3D (Three.js dans le conteneur Playwright, puis ffmpeg) dans `public/scenes/`, et refuse une scène de plus de 8 Mo. `SCENES="slug"` pour une seule ; `make scenes-preview` pour un aperçu rapide. Format : [docs/SCENES.md](docs/SCENES.md) |

| Commande            | Effet                                                                                                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `make backup`       | Sauvegarde chiffrée (age) de la base vers le stockage S3 local (service `s3`) ; la clé de développement est créée dans `.backup/`                                 |
| `make restore`      | Restaure la dernière sauvegarde (ou `BACKUP=nom`) dans la base `<base>_restore` ; `REPLACE=REMPLACER` l'échange avec la base en service, gardée sous un autre nom |
| `make restore-test` | Exercice complet : sauvegarde, restauration, comparaison table par table, remplacement                                                                            |
| `make rehearsal`    | Répétition de la production en local (https://localhost:8443) : déploiement, refus d'une version en panne, retour arrière, restauration                           |
| `make load`         | Test de charge local de l'examen blanc avec k6 (ne vérifie pas N04)                                                                                               |

Production (serveur, déploiement, sauvegarde, restauration, supervision, incident, changement d'hébergeur) : [docs/EXPLOITATION.md](docs/EXPLOITATION.md).

## Back-office éditorial

En français, à <http://localhost:8080/admin>. On s'y connecte avec un compte ordinaire (lien par courriel ou clé d'accès) qui a reçu un rôle : rédaction ou expertise pour un pays (ou le tronc commun), traduction ou relecture pour une langue, administration des rôles. Circuit : la rédaction envoie, l'expert du pays valide et publie ; la traduction est envoyée par le traducteur, validée par le relecteur de la langue, publiée par l'expert. Personne ne valide son propre texte. En développement, `make seed` crée un compte par rôle (`admin@demo.test`, `redaction.fr@demo.test`, `expertise.fr@demo.test`, `expertise.eu@demo.test`, `traduction.de@demo.test`, `relecture.de@demo.test`) ; leurs liens de connexion arrivent dans Mailpit.

## Publicité

Coupée par défaut : aucun script publicitaire n'est envoyé. L'administrateur règle dans `/admin/ads` l'interrupteur général, le fournisseur (Google AdSense), la plateforme de consentement certifiée (IAB TCF v2.2) et les emplacements par page, pays et langue. Les annonces sont non personnalisées, chargées après le consentement, jamais sur les pages d'apprentissage, d'examen ou de compte, jamais pour un mineur déclaré.

## Architecture

Une seule application Next.js modulaire (App Router), sans microservices.

```
src/
  app/[locale]/[country]/   pages, adresse stable par langue et par pays : /de/fr = interface allemande, module France
  app/admin/                back-office éditorial, en français, hors des routes de langue
  app/api/v1/               API REST : connexion, compte, accord parental, progression, modules, signalements ; documentation /api/v1/openapi.json
  api/                      contrat de l'API (schémas Zod) et génération OpenAPI
  offline/                  modules hors ligne (Cache API, IndexedDB) ; service worker dans public/sw.js
  domains/                  logique métier par domaine, en fonctions pures (regles, contenus, examens, editorial…)
  db/                       schéma Drizzle, connexion, migration, données de démonstration
  i18n/                     langues (next-intl), messages des six langues, hreflang
  design/                   jetons de design, thèmes, composants communs
  env.ts                    lecture validée de l'environnement (Zod)
drizzle/                    migrations SQL versionnées
content/                    contenu de démonstration (YAML) : règles sourcées, leçons, fiches, panneaux
public/                     illustrations et dessins de panneaux originaux
tests/integration/          tests avec la base
tests/e2e/                  Playwright et axe-core
infra/caddy/                frontal Caddy (développement et production)
ops/                        déploiement, sauvegarde, installation du serveur, minuteurs systemd
tests/load/                 test de charge k6
```

| Domaine              | Choix                                                              |
| -------------------- | ------------------------------------------------------------------ |
| Langage              | TypeScript strict                                                  |
| Application          | Next.js 16 (App Router, Turbopack)                                 |
| Base                 | PostgreSQL 18, Drizzle ORM, migrations versionnées                 |
| Validation           | Zod                                                                |
| Langues              | next-intl, balises hreflang, `lang` sur chaque page                |
| Style                | Tailwind CSS 4, jetons en variables CSS, thèmes clair et sombre    |
| Tests                | Vitest, Playwright, axe-core                                       |
| Exécution            | Docker Compose, Caddy en frontal (HTTPS automatique en production) |
| Sauvegarde           | pg_dump chiffré par age, rclone vers un stockage compatible S3     |
| Intégration continue | GitHub Actions (`.github/workflows/ci.yml`)                        |

Les choix et leurs raisons sont dans [docs/DECISIONS.md](docs/DECISIONS.md). Ce qui reste à valider par des humains est dans [docs/A_VALIDER.md](docs/A_VALIDER.md).

## Dépannage

| Symptôme                                                            | Cause probable et solution                                                                                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `permission denied … docker.sock`                                   | Votre compte n'est pas dans le groupe `docker`. Lancer `sudo usermod -aG docker "$USER"`, puis rouvrir la session (`wsl --shutdown` sous Windows) |
| `Bind for 127.0.0.1:8080 failed: port is already allocated`         | Le port est pris. Changer `HTTP_PORT` (ou `DB_PORT`) dans `.env`, puis `make up`                                                                  |
| `Configuration incomplète : l'application ne peut pas démarrer`     | Une variable de `.env` manque ou est invalide. Le message liste lesquelles ; comparer avec `.env.example`                                         |
| `POSTGRES_PASSWORD manquante dans .env`                             | Même cause, détectée par Docker Compose                                                                                                           |
| La base refuse la connexion après un changement de mot de passe     | Le mot de passe est fixé à la création du volume. En développement : `docker compose down -v` (**efface les données locales**), puis `make up`    |
| Avertissement `buildx isn't installed`                              | Installer le paquet `docker-buildx`                                                                                                               |
| Sous Windows, `make` ou `docker` introuvable                        | Les commandes se lancent dans Ubuntu (WSL), pas dans PowerShell                                                                                   |
| `SMTP_URL : manquante` avec un `.env` d'avant la phase 5            | Ajouter `SMTP_URL`, `MAIL_FROM` et `MAILPIT_PORT` depuis `.env.example`                                                                           |
| `Trop de demandes` en se connectant au back-office de démonstration | 5 liens par heure et par adresse : attendre, ou utiliser un autre compte de démonstration                                                         |
| Aucun lien de connexion reçu                                        | En développement, les courriels sont dans Mailpit : <http://localhost:8025>                                                                       |
| Le hors ligne ne marche pas avec `make dev`                         | Le service worker n'est enregistré que dans l'image de production : utiliser `make up`                                                            |
| `429 Trop de requêtes`                                              | Limitation de débit par adresse (D80). Pour un test de charge local : `make load`, qui la coupe le temps du test                                  |
| Un mot de passe contient `@`, `:` ou `/`                            | Il doit être encodé dans `DATABASE_URL` (par exemple `@` devient `%40`)                                                                           |

## Licence

Code sous licence [EUPL 1.2](https://eupl.eu/). Les contenus pédagogiques ne sont pas encore sous licence : ils le seront une fois validés par des experts (voir [docs/CADRAGE.md](docs/CADRAGE.md), décision Q6).
