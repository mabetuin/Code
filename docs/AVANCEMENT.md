# Avancement

| Phase                      | Statut                                 | Date       | Note                                                                                                                     |
| -------------------------- | -------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| 0. Cadrage                 | Validée                                | 2026-12-21 | Voir `CADRAGE.md` (§7 : décisions Q1 à Q6) et `DECISIONS.md`                                                             |
| 1. Socle                   | **Terminée, en attente de validation** | 2026-12-21 | Condition de fin atteinte : `make up` affiche l'accueil dans les six langues (vérifié par `make e2e`). Détail ci-dessous |
| 2. Règles et contenus      | Non commencée                          |            |                                                                                                                          |
| 3. Entraînement et examens | Non commencée                          |            |                                                                                                                          |
| 4. Simulation et jeu       | Non commencée                          |            |                                                                                                                          |
| 5. Comptes et hors ligne   | Non commencée                          |            |                                                                                                                          |
| 6. Back-office             | Non commencée                          |            |                                                                                                                          |
| 7. Publicité               | Non commencée                          |            |                                                                                                                          |
| 8. Exploitation            | Non commencée                          |            |                                                                                                                          |
| 9. Recette                 | Non commencée                          |            |                                                                                                                          |

## Phase 1 – Socle

### Ce qui marche (vérifié)

- `make up` : PostgreSQL 18.7, migrations, application Next.js 16.5.3 (image autonome, utilisateur non root, contrôle de santé), Caddy 2.11.9 sur <http://localhost:8080>.
- Six langues d'interface, une adresse stable par langue et par pays (`/de/nl`), redirection de `/` selon la langue du navigateur, attribut `lang`, balises hreflang et canonique (N11).
- Changement de langue en gardant le pays et la page.
- Jetons de design, thèmes clair, sombre et automatique, mémorisés sans JavaScript.
- Bandeau « Contenu de démonstration non validé » hors production, `noindex` et `robots.txt` bloquant hors production.
- Mention « pas un service officiel d'examen » sur chaque page.
- Arrêt du serveur avec un message clair si une variable d'environnement manque.
- `make check` : format, lint, types, 19 tests unitaires et 2 tests d'intégration, couverture de `regles` ≥ 80 %, sans avertissement.
- `make e2e` : 29 tests Playwright (six langues, redirection, changement de langue, thème, 404, santé, robots) et, sur 4 écrans × 2 largeurs (360 et 1440 px) × 2 thèmes : aucune violation axe-core (WCAG 2.0, 2.1, 2.2 A et AA), aucun défilement horizontal, cibles ≥ 44 × 44 px. Captures relues à la main.

### Ce qui manque ou reste partiel

- **Intégration continue** : premier passage réussi sur GitHub le 2026-12-21 ([run 50921344637](https://github.com/mabetuin/Code/actions/runs/50921344637)). Étape 1 (format, lint, types, tests, construction, audit) en 52 s, étape 2 (bout en bout et accessibilité) en 1 min 52 s. Toutes ses étapes ont été lancées en local, avec succès.
- **Audit des dépendances** : aucune vulnérabilité dans les dépendances de production. `npm audit --audit-level=high` passe, mais signale 4 vulnérabilités **modérées** dans les outils de développement : l'avis [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) sur le serveur de développement d'une ancienne version d'esbuild, embarquée par drizzle-kit, qui ne lance pas ce serveur. La seule correction proposée par npm rétrograderait drizzle-kit en 0.18 : elle n'est pas appliquée. À revoir à chaque nouvelle version de drizzle-kit.
- **Page pays** : elle n'affiche encore que le nom du pays, un texte « en préparation » et la mention légale. Son contenu arrive en phase 2 (F01 complet, F03, F07, F09).
- **OpenAPI** : la génération de la documentation de l'API commencera avec les premières routes métier (phase 2). Seule `/api/health` existe.
- **Navigateurs** : seul Chromium est testé. Firefox et WebKit (N10) seront ajoutés en phase 9.
- **Budgets** de performance (LCP, CLS, poids) : pas encore mesurés en CI. Prévu en phase 9.
- **Licence** : `package.json` déclare EUPL-1.2, mais le fichier `LICENSE` avec le texte officiel manque (voir `A_VALIDER.md`).
- **Avertissements connus à l'installation** (`npm ci`), qui viennent de dépendances tierces : contrainte de version d'eslint-plugin-import (D19) et module `@esbuild-kit` déprécié (dépendance de drizzle-kit). Ils n'affectent ni `make check` ni l'application.
- **Avertissement de `make up`** « buildx isn't installed » : le paquet Ubuntu `docker-buildx` n'est pas installé sur ce poste.

## TODO ouverts

Aucun `TODO` dans le code.
