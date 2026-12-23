# CLAUDE.md

Plateforme européenne d'apprentissage du code de la route. Besoin : `docs/cahier-des-charges.md`. Méthode et choix techniques : `PROMPT_CLAUDE_CODE.md`. Plan : `docs/CADRAGE.md`. État : `docs/AVANCEMENT.md`. Recette exigence par exigence : `docs/RECETTE.md`.

## Commandes (dans Ubuntu/WSL, jamais dans PowerShell)

- `make up` / `make down` : pile complète (PostgreSQL, migrations, app, Caddy, Mailpit) sur http://localhost:8080 ; courriels de développement sur http://localhost:8025
- `make admin EMAIL=…` : nomme administrateur des rôles un compte existant (premier accès au back-office)
- `make purge` : préavis et suppression des comptes inactifs (24 mois, 30 jours de préavis)
- `make seed` : données de démonstration, idempotent
- `make dev` : Next.js en développement sur l'hôte, base dans Docker
- `make check` : format, lint, types, tests unitaires et d'intégration. Doit passer **sans avertissement**
- `make e2e` : Playwright + axe-core dans le conteneur officiel, après `make up`. Captures dans `test-results/screens/`
- `make scenes` : rendu hors ligne des scènes 3D (`tools/scene-renderer`, format dans `docs/SCENES.md`), ffmpeg sur l'hôte ; `make scenes-preview` pour regarder vite
- `make backup` / `make restore` (`BACKUP=nom`, `REPLACE=REMPLACER`) / `make restore-test` : sauvegarde chiffrée vers le S3 local (service `s3`), restauration dans `<base>_restore`, exercice complet
- `make rehearsal` : répétition de la production en local (déploiement, retour arrière, restauration) ; `make load` : k6 local, ne vérifie pas N04
- `npm run db:generate` : nouvelle migration après une modification de `src/db/schema.ts`
- Node 26.15.1 est installé dans `~/.local/node/bin`

## Architecture

- Une seule application Next.js 16 (App Router, Turbopack, `proxy.ts` et non `middleware.ts`). Lire `node_modules/next/dist/docs/` avant d'utiliser une API Next : elle diffère souvent de l'habitude.
- Routes : `src/app/[locale]/[country]/…`. Langue d'interface et pays étudié sont indépendants (F01).
- `src/domains/<domaine>/domain/` : logique métier en **fonctions pures**, sans Next.js ni base. Domaines : `regles`, `contenus`, `entrainement`, `examens`, `simulation`, `comptes`, `editorial`, `publicite`.
- `src/domains/<domaine>/infra/` : accès base. `src/db/` : schéma Drizzle, client, scripts.
- `src/i18n/` : next-intl, messages des six langues (`messages/*.json`, mêmes clés partout, vérifié par un test).
- `src/design/` : jetons (variables CSS dans `src/app/globals.css`), thèmes, composants communs.
- `src/env.ts` : seul point de lecture de l'environnement (Zod). Ne jamais lire `process.env` ailleurs.
- `content/` : contenu de démonstration en YAML, validé par `src/db/content-files.ts` et chargé par `make seed`. Une règle = clé + versions datées sourcées (`content/rules/<pays>.yaml`). Un texte cite une règle par `{{rule:clé}}`, jamais par sa valeur ; le chargeur refuse une clé inconnue, une règle nationale dans le tronc commun et une traduction qui ne cite pas les mêmes règles.
- Questions : `content/questions/<pays>.yaml`. Une question nationale cite une règle (`{{rule:clé}}` ou `relatedRules`) ou une source officielle, sinon le chargement échoue. Formats d'examen : `content/exam-formats.yaml`, moteur pur dans `src/domains/examens/domain/`.
- Sources ouvertes : `docs/SOURCES.md`. Légifrance et wetten.overheid.nl bloquent les robots : ne pas contourner.
- API : `src/app/api/v1/`, contrat Zod dans `src/api/contract.ts` (toute nouvelle route y est déclarée, un test le vérifie), OpenAPI sur `/api/v1/openapi.json`. Comptes : `src/domains/comptes/` (session en cookie, en-tête Origin vérifié). Back-office : `src/app/admin/` (français, Server Actions, droits revérifiés dans chaque action), circuit et rôles purs dans `src/domains/editorial/domain/`. Publicité : décision pure dans `src/domains/publicite/domain/` (pages permises, mineurs, signal d'âge), réglages dans `/admin/ads`, consentement lu par l'interface TCF, jamais recueilli par le site ; tests dans le projet Playwright `ads`, lancé après les autres. Projets suivants : `limits` (limitation de débit), `firefox` et `webkit` (`compat.spec.ts`, 320 px), puis `budgets` (poids, LCP, CLS en laboratoire), seul et en dernier. Hors ligne : `src/offline/` et `public/sw.js` (jamais de cache pour `/api` ni pour le compte).
- Exploitation : `docs/EXPLOITATION.md`. `compose.prod.yaml` toujours via `ops/dc.sh` (environnement vide, config lue dans `.env`) ; `ops/deploy.sh`, `ops/restore.sh`, `ops/install-server.sh`, minuteurs `ops/systemd/`. CSP à nonce et limitation de débit dans `src/proxy.ts` (logique pure dans `src/ops/`). Migrations « ajouter, puis retirer » (le retour arrière ne les défait pas).
- Tests d'intégration sur la base `<nom>_test`, recréée à chaque passage (`tests/integration/global-setup.ts`).

## Conventions

- TypeScript strict, aucun `any`. Zod à chaque frontière (API, formulaires, fichiers de contenu, environnement).
- Code et identifiants en anglais, sauf les noms de domaines métier ci-dessus. Documentation, messages d'exploitation et back-office en français.
- Tests de la logique métier **avant** le code. Couverture ≥ 80 % sur `regles`, `examens`, `publicite` (seuils dans `vitest.config.mts`).
- Chaque écran terminé : capture Playwright à 360 et 1440 px, thèmes clair et sombre, textes allemands. Regarder les captures et corriger avant de montrer.
- Interface : une action principale par écran, une couleur d'accent, une famille de caractères, cibles ≥ 44 × 44 px, pas de dégradé violet, pas de grille de cartes identiques, pas d'icône décorative.
- Versions figées à l'identique dans `package.json` ; scripts d'installation des dépendances refusés (`allowScripts`).
- Fin de phase : `make check`, commit Conventional Commits, mise à jour de `docs/AVANCEMENT.md`, bilan, arrêt.
- Aucun `TODO` dans le code sans entrée dans `docs/AVANCEMENT.md`. Décisions mineures dans `docs/DECISIONS.md`.

## Règles non négociables

1. N'inventer aucune règle de circulation. Chaque règle nationale porte une source officielle réellement ouverte (URL, référence, date de consultation). Sans source : valeur vide et entrée dans `docs/A_VALIDER.md`.
2. Rien n'est validé par Claude : tout ce qu'il rédige ou traduit est `brouillon`. Seul un expert humain du pays passe un contenu à `validé`. Bandeau de démonstration hors production ; en production, aucun contenu non validé n'est servi.
3. Aucune question officielle ou commerciale copiée : questions originales.
4. Visuels originaux seulement ; registre dans `docs/LICENCES.md`.
5. Une question ou une leçon référence une règle par son identifiant, jamais par sa valeur.
6. L'examen blanc ne contient aucun élément de jeu ni aucune publicité.
7. Aucun secret dans le dépôt : `.env.example` seulement ; arrêt clair au démarrage si un secret manque.
8. Demander avant de déployer, d'acheter, de créer un compte tiers, de pousser vers un dépôt distant, d'envoyer un vrai courriel ou de supprimer des données.
9. Dire la vérité sur l'état du travail. Ne jamais modifier un test pour le faire passer sans corriger la cause.
