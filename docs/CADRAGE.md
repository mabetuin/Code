# Phase 0 – Cadrage

21 décembre 2026 · Statut : **à valider par le porteur**. Aucun code n'a été écrit.

Sources lues en entier : `cahier-des-charges.md` (racine du dossier) et `PROMPT_CLAUDE_CODE.md`.

## 1. Compréhension du projet

1. Une plateforme web unique pour apprendre le code de la route d'un État membre, dans une langue choisie séparément du pays.
2. V1 : 5 pays (FR, DE, ES, IT, NL), 6 langues d'interface, permis B. Le site est adaptatif, installable et utilisable hors ligne.
3. Le cœur du produit est un modèle de **règles nationales datées et sourcées**. Les contenus les référencent sans recopier leur valeur.
4. Le **format d'examen est une configuration** par pays (nombre de questions, pondération, durée, seuil, conditions d'échec).
5. La simulation, en vue conducteur, est **précalculée hors ligne** (Three.js piloté par Playwright) et servie en fichiers statiques.
6. Le jeu (points, niveaux, badges, carte) récompense la maîtrise et la régularité. Il est absent de l'examen blanc et se désactive.
7. Les comptes sont sans mot de passe (lien magique, clé d'accès), avec collecte minimale, accord parental par pays, export et suppression autonomes.
8. Le back-office suit le circuit brouillon → relu → validé → publié, avec des droits par pays et par langue, un historique et la détection des traductions périmées.
9. La publicité AdSense, non personnalisée, n'apparaît que sur les pages d'information. Elle est interdite aux mineurs, chargée après consentement et coupable sans redéploiement.
10. Je livre un dépôt clonable en moins de 30 minutes et un contenu de démonstration au statut `brouillon`, jamais validé par moi.

## 2. Contradictions et écarts relevés

| #   | Prompt                                                                                       | Cahier des charges ou constat                                                                                                                                                                  | Proposition                                                                                                                                                              |
| --- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| C1  | Le cahier est dans `docs/cahier-des-charges.md`                                              | Il est à la racine. Le dossier n'est pas un dépôt git                                                                                                                                          | Déplacer le cahier dans `docs/` et initialiser git en local (question Q1)                                                                                                |
| C2  | `make` est l'interface de toutes les commandes                                               | `make` n'est pas installé sur ce poste Windows                                                                                                                                                 | Développer dans WSL2 Ubuntu (question Q2)                                                                                                                                |
| C3  | Le développement démarre maintenant                                                          | §8 et §9 : AIPD terminée et formats d'examen validés par les autorités **avant** le développement                                                                                              | Coder avec du contenu `brouillon` et inscrire ces deux préalables dans `docs/A_VALIDER.md` (question Q3)                                                                 |
| C4  | Trois logiques de barème (minimum de bonnes réponses, maximum d'erreurs, points de pénalité) | Pays-Bas : « 50 questions, 44 justes », d'après un article de presse (NL Times). À ma connaissance, l'examen du CBR est découpé en parties avec des seuils séparés. **Non vérifié à ce stade** | Prévoir dans le moteur des **sections** avec seuils propres, et fixer la valeur néerlandaise d'après le site du CBR en phase 3 (question Q4)                             |
| C5  | Aucune mention                                                                               | Le cahier cite OpenID Connect, XLIFF et JSON-LD comme standards ouverts                                                                                                                        | Lien magique et WebAuthn en V1, sans fournisseur OIDC. Export et import XLIFF des traductions en phase 6. JSON-LD sur les fiches et leçons. Décision notée D07           |
| C6  | Seuls le développement et la production sont décrits                                         | Le cahier demande quatre environnements (développement, recette, préproduction, production)                                                                                                    | Une même image et une même configuration, paramétrées par `APP_ENV`. Compose fournit dev ; les scripts de déploiement acceptent une cible `recette`, `preprod` ou `prod` |
| C7  | Sauvegarde hors du VPS, courriels réels en production                                        | Les deux exigent un prestataire tiers, donc un compte, ce qui demande ton accord                                                                                                               | Interfaces génériques (stockage compatible S3, SMTP), testées en local avec MinIO et Mailpit (question Q5)                                                               |
| C8  | Phase 4 : « les 8 scènes »                                                                   | 4 (tronc commun) + 2 (FR) + 2 (DE) = 8                                                                                                                                                         | Cohérent, aucune action                                                                                                                                                  |
| C9  | « Les cinq barèmes passent leurs tests aux limites »                                         | La durée allemande est inconnue                                                                                                                                                                | Durée vide et affichage « durée à confirmer » tant qu'aucune source officielle n'est ouverte                                                                             |

## 3. Les cinq risques principaux

| #   | Risque                                                                                                                              | Effet                                                            | Parade                                                                                                                                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Sources officielles inaccessibles ou ambiguës (sites qui bloquent la lecture automatique, textes uniquement en langue nationale)    | Beaucoup de règles restent vides, la démonstration paraît creuse | Le moteur affiche proprement « valeur à confirmer ». Chaque manque est inscrit dans `A_VALIDER.md`. Je privilégie les sites des autorités (service-public.fr, DGT, CBR, Portale dell'Automobilista, gesetze-im-internet.de) |
| R2  | Formats d'examen plus riches que les trois logiques prévues (sections NL, questions de base et complémentaires DE, vrai ou faux IT) | Refonte du moteur en phase 3                                     | Configuration à sections dès le schéma, validée par Zod, et tests aux limites pour chaque pays                                                                                                                              |
| R3  | Périmètre très large pour une V1 (34 exigences F, 14 exigences N)                                                                   | Fonctions superficielles ou partielles                           | Phases verticales et testées. Toute fonction partielle est déclarée comme telle dans `AVANCEMENT.md`, puis `RECETTE.md`                                                                                                     |
| R4  | Rendu 3D hors ligne sous Windows ou Docker (WebGL sans GPU, encodage vidéo, budget de 8 Mo par scène)                               | Rendus lents, laids ou trop lourds                               | Rendu dans un conteneur dédié (Chromium + SwiftShader + ffmpeg), résolution et débit plafonnés, contrôle de taille en CI                                                                                                    |
| R5  | Conformité publicité et consentement (aucune requête avant le choix, mineurs, signal d'âge)                                         | Non-conformité RGPD et DSA, risque pour le compte AdSense        | Fournisseur `aucune` par défaut, tests Playwright qui interceptent tout appel aux domaines Google, nom du paramètre d'âge vérifié dans la documentation AdSense en phase 7                                                  |

## 4. Schéma de données (PostgreSQL, Drizzle)

Les identifiants sont des UUID. Chaque table porte `created_at` et `updated_at`. Les champs `jsonb` sont validés par des schémas Zod partagés.

### Référentiel

- `countries` : `code` (ISO 3166-1), `official_locales[]`, `driving_side`, `authority_url`, `enabled`.
- `locales` : `code`, `name`, `enabled_ui`.
- `themes` : `id`, `chapter` (1 à 8), `scope` (`common` | `country`), `country_code?`, `parent_id?`, `slug`.

### Règles (F20, F21)

- `rules` : `id`, `country_code`, `key` (ex. `speed.urban.max`), `value_type` (`number` | `boolean` | `text` | `enum` | `duration`), `unit?`, `theme_id`.
- `rule_versions` : `id`, `rule_id`, `value jsonb?` (vide tant que la source n'est pas ouverte), `source_url`, `source_ref`, `source_consulted_at`, `verified_at?`, `valid_from`, `valid_to?`, `status` (`draft` | `validated` | `retired`), `author_id`, `validated_by?`.
  Règle applicable à la date d : `valid_from ≤ d < valid_to`. Une version programmée s'active seule à sa date, sans tâche planifiée.

### Contenus (F03, F23, F24)

- `content_items` : `id`, `kind` (`lesson` | `question` | `scene` | `traveller_sheet` | `sign` | `article`), `scope`, `country_code?`, `theme_id`, `published_version_id?`.
- `content_versions` : `id`, `item_id`, `number`, `source_locale`, `body jsonb`, `status` (`draft` | `in_review` | `validated` | `published` | `archived`), `author_id`, `restored_from?`. Une restauration crée une nouvelle version.
- `content_translations` : `version_id`, `locale`, `body jsonb`, `status` (`draft` | `to_review` | `validated`), `source_hash`, `translated_by`, `reviewed_by?`.
- `content_rule_refs` : `item_id`, `rule_id`. Modifier une règle liste les contenus liés et passe leurs traductions à `to_review`.
- `signs` (extension d'un contenu `sign`) : `item_id`, `country_code`, `shape`, `colour`, `official_code?`, `media_id`. Recherche plein texte PostgreSQL par langue.
- `media` : `id`, `kind`, `path`, `bytes`, `licence_id`, `alt` (par langue).
- `licences` : `id`, `name`, `url`, `author`, `scope`. Reflété dans `docs/LICENCES.md`.

### Examens et entraînement (F02, F04 à F06)

- `exam_formats` : `id`, `country_code`, `valid_from`, `valid_to?`, `config jsonb` (`sections[]` avec nombre, sélection et pondération ; `duration_s?` ; `pass_rule` de type `min_correct` | `max_errors` | `max_penalty` ; `fail_conditions[]`), `source_url`, `status`.
- `exam_attempts`, `exam_answers` : format figé à l'instant de la tentative, score, verdict, motif d'échec.
- `practice_sessions`, `practice_answers` (par thème, avec renvoi vers la leçon).
- `placement_results` : 20 réponses et parcours proposé.
- `review_cards` (répétition espacée) : `user_id`, `question_id`, `interval_days`, `ease`, `due_at`.
- `theme_mastery` : `user_id`, `theme_id`, `mastery` (0 à 1), `updated_at`. Sert à la carte (80 %), à F14 et au jeu.

### Simulation et jeu (F28 à F34)

- Une scène est un `content_item` de type `scene`. Son `body` contient le fichier déclaratif validé par schéma.
- `scene_assets` : `version_id`, `variant` (`driver` | `slowmo` | `pedestrian` | …), `format` (`webm` | `mp4` | `jpg`), `path`, `bytes`, `sha256`.
- `scene_plays` : `user_id?`, `scene_id`, `mode` (`discovery` | `challenge` | `exam`), `choice`, `correct`.
- `xp_events`, `badges`, `user_badges`, `streaks`. Les points ne viennent que de la maîtrise et de la régularité.

### Comptes (F08, F12 à F15)

- `users` : `id`, `email?` (unique), `residence_country`, `age_band` (`under_consent_age` | `minor_over_consent_age` | `adult` | `unknown`), `last_active_at`, `purge_notice_at?`, `prefs jsonb` (thème, jeu, sons, animations).
- `passkeys` : `credential_id`, `user_id`, `public_key`, `counter`, `transports`.
- `magic_links` : `token_hash`, `email`, `expires_at`, `used_at?`.
- `sessions` : `id_hash`, `user_id`, `expires_at`.
- `parental_consents` : `user_id`, `parent_email`, `token_hash`, `status`, `decided_at?`.
- Seuil d'accord parental : règle `gdpr.parental_consent_age` par pays, dans `rules`. 16 ans faute de valeur sourcée.

### Éditorial (F22, F25)

- `user_roles` : `user_id`, `role` (`editor` | `expert` | `translator` | `admin`), `country_code?`, `locale?`.
- `audit_log` : acteur, action, objet, avant et après.
- `error_reports` : `id`, `item_id?`, `locale`, `message`, `contact_email?`, `tracking_token_hash`, `status`, `response?`.

### Publicité (F37 à F41)

- `ad_settings` : `global_enabled` (coupure sans redéploiement), `provider`.
- `ad_placements` : `page_type`, `country_code?`, `locale?`, `slot`, `enabled`.
- `ad_blocked_categories`, `ad_reports`.
- Le consentement lui-même reste chez la plateforme de consentement. Le site ne lit que son signal, via une interface.

Seules des colonnes nullables ou des valeurs d'énumération à ajouter anticipent V2 et V3 (permis AM et A, groupes, données ouvertes). Il n'y a ni table ni écran vide.

## 5. Arborescence

```
.
├─ src/
│  ├─ app/                     # Next.js App Router, pages fines
│  │  ├─ [locale]/[country]/   # URL stable par langue et pays : /de/fr/lecons/…
│  │  ├─ admin/                # back-office, en français
│  │  └─ api/v1/               # REST, OpenAPI généré depuis Zod
│  ├─ domains/
│  │  ├─ regles/        { domain/ (fonctions pures + tests), infra/, ui/ }
│  │  ├─ contenus/
│  │  ├─ entrainement/
│  │  ├─ examens/
│  │  ├─ simulation/
│  │  ├─ comptes/
│  │  ├─ editorial/
│  │  └─ publicite/
│  ├─ db/               # schéma Drizzle, client
│  ├─ i18n/             # next-intl, messages/{fr,en,de,es,it,nl}.json
│  ├─ design/           # jetons CSS, composants accessibles
│  ├─ offline/          # service worker, IndexedDB
│  └─ env.ts            # lecture des secrets validée par Zod, arrêt si manquant
├─ drizzle/             # migrations versionnées
├─ content/             # contenu de démonstration (YAML), chargé par make seed
│  ├─ rules/  questions/  lessons/  scenes/  sheets/  signs/  exam-formats/
├─ tools/scene-renderer/ # Three.js + Playwright → WebM, MP4, images
├─ tests/  e2e/  a11y/  ads/  load/ (k6)
├─ infra/
│  ├─ docker/  (Dockerfile prod, non root)   caddy/
│  └─ scripts/ install-server.sh  deploy.sh  backup.sh  restore.sh
├─ docs/  cahier-des-charges.md  CADRAGE.md  DECISIONS.md  AVANCEMENT.md
│        A_VALIDER.md  LICENCES.md  SCENES.md  EXPLOITATION.md  RECETTE.md
├─ .github/workflows/ci.yml
├─ compose.yaml  Makefile  .env.example  README.md  CLAUDE.md
```

## 6. Plan détaillé des phases 1 à 9

Chaque phase se termine par : `make check` vert, commit Conventional Commits, mise à jour de `AVANCEMENT.md`, bilan, puis arrêt.

### Phase 1 – Socle

- Versions stables ou LTS vérifiées dans les documentations officielles, puis figées (Node, Next.js, PostgreSQL, Drizzle, next-intl, Tailwind, Playwright).
- Git, Makefile (`help`, `up`, `down`, `seed`, `check`, `e2e`), Compose (app, Postgres, Caddy, Mailpit), `.env.example`, `env.ts`.
- next-intl avec six langues, routage `[locale]/[country]`, hreflang, sélecteurs pays et langue séparés (base de F01).
- Jetons de design, thèmes clair et sombre, composants de base, accueil.
- CI GitHub Actions (format, lint, types, tests, build, audit). Le fichier est écrit mais rien n'est poussé.
- README en français, `CLAUDE.md` de moins de 100 lignes.
- **Fin** : `make up` affiche l'accueil dans les six langues. Captures à 360 et 1440 px, dans les deux thèmes.

### Phase 2 – Règles et contenus (F01, F03, F07, F09, F20, F21, F23, F24)

- Tests d'abord : règle applicable à une date, changement programmé, contenus touchés, traductions à revoir, restauration de version.
- Chargement du contenu de démonstration, avec sources réellement ouvertes. Les manques vont dans `A_VALIDER.md`.
- Pages leçon (audio, sous-titres, transcription), fiche voyageur, comparaison de deux pays, recherche de panneaux.
- Bandeau « Contenu de démonstration non validé » hors production, refus de servir le non-validé en production.
- **Fin** : un changement de règle daté modifie les contenus liés (test d'intégration).

### Phase 3 – Entraînement et examens (F02, F04 à F06)

- Moteur de barème pur avec sections. Tests aux limites pour FR, DE, ES, IT et NL (juste au-dessus, juste au-dessous, cas d'échec particulier).
- Test de positionnement, séries par thème, examen blanc minuté sans élément de jeu, répétition espacée.
- **Fin** : les cinq barèmes passent leurs tests aux limites, avec une couverture de `examens` ≥ 80 %.

### Phase 4 – Simulation et jeu (F28 à F34)

- Schéma déclaratif de scène, outil `make scenes` (Three.js, matériaux physiques, ombres, brouillard, pluie, reflets), WebM et MP4 sous 8 Mo.
- Lecteur : animation, arrêt sur la décision, conséquence, règle, revue au ralenti ou depuis l'angle du piéton. Version texte et audio.
- Modes Découverte, Défi et Examen. Carte à 80 % de maîtrise, points, niveaux, badges, interrupteurs séparés.
- `docs/SCENES.md` pour le remplacement des rendus par un studio.
- **Fin** : les 8 scènes sont jouables au clavier, au toucher et en version texte.

### Phase 5 – Comptes et hors ligne (F08, F12 à F15)

- Lien magique (Mailpit), clés d'accès WebAuthn, tranche d'âge, accord parental par pays.
- Progression par thème et indicateur de préparation, avec son mode de calcul affiché.
- Export JSON, suppression, purge à 24 mois avec préavis de 30 jours.
- Service worker, téléchargement d'un module, IndexedDB.
- **Fin** : export, suppression, accord parental et hors ligne testés de bout en bout avec Playwright.

### Phase 6 – Back-office (F22, F25, interfaces de F20, F21, F23, F24)

- Rôles par pays et par langue, circuit brouillon → validé → publié, historique et restauration, export et import XLIFF.
- Signalement d'erreur par un visiteur, avec suivi par jeton et limitation de débit.
- **Fin** : un cycle complet est testé avec chaque rôle.

### Phase 7 – Publicité (F37 à F41)

- Interface `FournisseurPublicite` (`aucune`, `adsense`), interface de consentement, emplacements par page, pays et langue, interrupteur global, catégories bloquées, signalement d'annonce, mention « Publicité ».
- Tests Playwright : aucune requête depuis une page interdite, pour un mineur ou avant le choix de consentement. CLS mesuré.
- **Fin** : les tests d'interdiction passent sans identifiant réel. Couverture de `publicite` ≥ 80 %.

### Phase 8 – Exploitation

- Image de production minimale et non root, `install-server.sh` rejouable, déploiement avec contrôle de santé et retour arrière.
- Sauvegarde horaire chiffrée vers un stockage compatible S3 (MinIO en local), script de restauration.
- Supervision, en-têtes de sécurité, limitation de débit, journalisation, `EXPLOITATION.md`. Test k6 en local, présenté comme tel.
- **Fin** : restauration réussie en local depuis une sauvegarde.

### Phase 9 – Recette

- Vérification de chaque exigence V1, axe-core sur tous les parcours, budgets (1 Mo, 8 Mo, CLS, LCP), liste des vérifications manuelles WCAG restantes.
- **Fin** : `docs/RECETTE.md` complet, une ligne par exigence, avec statut honnête.

## 7. Questions bloquantes – tranchées le 21 décembre 2026

Le porteur a validé les six recommandations et le plan.

| Réf. | Question                             | Décision                                                                                                                                                          |
| ---- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1   | Rangement et git                     | Cahier déplacé dans `docs/`, dépôt git local sur `main`, aucun envoi vers un dépôt distant sans accord                                                            |
| Q2   | `make` sous Windows                  | Développement dans WSL2 Ubuntu, Docker Desktop avec intégration WSL                                                                                               |
| Q3   | AIPD et formats d'examen non validés | Développement avec contenu `brouillon` et bandeau de démonstration ; les deux préalables sont inscrits dans `A_VALIDER.md` comme conditions de mise en production |
| Q4   | Format néerlandais                   | Moteur à sections avec seuils propres ; valeur fixée en phase 3 d'après le CBR, vide sans source officielle                                                       |
| Q5   | Sauvegarde et courriels              | Interfaces génériques S3 et SMTP, testées avec MinIO et Mailpit ; prestataires choisis plus tard, aucun compte créé                                               |
| Q6   | Licences                             | Code sous EUPL 1.2 ; contenus sans licence tant qu'ils ne sont pas validés                                                                                        |
