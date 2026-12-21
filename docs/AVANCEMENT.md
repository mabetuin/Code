# Avancement

| Phase                      | Statut                                 | Date       | Note                                                                                                                                           |
| -------------------------- | -------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Cadrage                 | Validée                                | 2026-12-21 | Voir `CADRAGE.md` (§7 : décisions Q1 à Q6) et `DECISIONS.md`                                                                                   |
| 1. Socle                   | Validée                                | 2026-12-21 | `make up` affiche l'accueil dans les six langues ; CI verte sur GitHub                                                                         |
| 2. Règles et contenus      | **Terminée, en attente de validation** | 2026-12-22 | Condition de fin atteinte : un changement de règle daté modifie les contenus liés (`tests/integration/rule-change.test.ts`). Détail ci-dessous |
| 3. Entraînement et examens | Non commencée                          |            |                                                                                                                                                |
| 4. Simulation et jeu       | Non commencée                          |            |                                                                                                                                                |
| 5. Comptes et hors ligne   | Non commencée                          |            |                                                                                                                                                |
| 6. Back-office             | Non commencée                          |            |                                                                                                                                                |
| 7. Publicité               | Non commencée                          |            |                                                                                                                                                |
| 8. Exploitation            | Non commencée                          |            |                                                                                                                                                |
| 9. Recette                 | Non commencée                          |            |                                                                                                                                                |

## Phase 2 – Règles et contenus

### Ce qui marche (vérifié)

- **F20** Règles datées en base : pays, clé, valeur typée, unité, source (URL et référence), date de consultation, début et fin de validité, statut. 35 règles des cinq pays (vitesses et alcool, voitures), toutes au statut brouillon, sourcées sur des pages officielles réellement ouvertes (`docs/SOURCES.md`).
- **F21** `scheduleRuleChange` programme une nouvelle valeur, ferme la version en cours à la date d'effet, liste les contenus qui citent la règle et repasse leurs traductions à « à revoir ». La valeur affichée change seule à la date. Un chevauchement est refusé. Test d'intégration de bout en bout (condition de fin de phase).
- **F23** Une traduction garde l'empreinte du texte source dont elle vient ; `staleTranslations` signale celles dont la source a changé. Testé.
- **F24** Chaque texte, dans chaque langue, est versionné et jamais modifié ; restaurer crée une nouvelle version brouillon. Testé.
- **Règle 5** Les textes citent les règles par `{{rule:clé}}`. Le chargeur refuse une clé inconnue, une règle nationale dans le tronc commun et une traduction qui ne cite pas les mêmes règles que la source.
- **Règle 2** En production, seules les règles validées et les contenus publiés sont lus (testé : rien ne s'affiche aujourd'hui en production, tout étant brouillon).
- **F03** 7 leçons (3 du tronc commun, 2 France, 2 Allemagne) avec illustrations originales, durée, valeurs des règles en vigueur, liste des règles citées avec leurs sources, repli sur l'anglais signalé quand la langue manque.
- **F07** Comparaison de deux pays à une adresse stable (`/fr/compare/fr/de`) : seules les différences, avec « pas de règle équivalente », « unités différentes » ou « valeur à confirmer » quand il le faut ; nombre de règles identiques masquées.
- **F09** Recherche de 6 panneaux par forme, couleur, mot (sans accents ni casse, codes officiels compris) et pays ; formulaire utilisable sans JavaScript (testé).
- **F01** Langue et pays indépendants ; page d'accueil d'un pays avec l'action principale « Commencer les leçons ».
- Fiches voyageur des cinq pays, consultables sans compte, avec le texte officiel en lien.
- `make check` : 87 tests (unitaires et intégration), couverture de `regles` ≥ 80 %, sans avertissement. Les tests d'intégration tournent sur une base `<nom>_test` recréée à chaque passage.
- `make e2e` : 61 tests, dont 10 écrans × 2 largeurs × 2 thèmes sans violation axe-core, sans défilement horizontal, cibles ≥ 44 × 44 px. Captures relues à la main ; textes allemands inclus.

### Ce qui manque ou reste partiel

- **F03 audio et sous-titres : partiel.** La lecture passe par la synthèse vocale de l'appareil (bouton masqué si elle manque), avec la phrase lue affichée en sous-titre et le texte complet comme transcription. Aucun enregistrement réel ni fichier de sous-titres WebVTT n'existe ; les leçons n'ont pas de vidéo.
- **Leçons de démonstration plus courtes** que les 5 à 8 minutes visées (3 à 4 minutes).
- **France sans code de panneau**, Légifrance et le site du Cerema refusant les clients automatiques. **Espagne** : 3 panneaux rattachés sur 6.
- **Règles françaises** relevées sur service-public.gouv.fr et non sur le texte du Code (voir `A_VALIDER.md`).
- **Langue des références de source** : la référence d'une source (par exemple « Service-public.gouv.fr, fiche F19460… ») s'affiche dans sa langue d'origine, sans attribut `lang`.
- **Interfaces d'édition** des règles et des contenus (F20, F21, F23, F24) : prévues en phase 6. Les services existent et sont testés, sans écran.
- **OpenAPI** : aucune route métier V1 n'existe encore (l'API publique des règles est F27, en V2, décision D34). Prévue avec la phase 5.
- **Héritées de la phase 1** : Chromium seul testé (Firefox et WebKit en phase 9) ; budgets de performance non mesurés en CI (phase 9) ; fichier `LICENSE` absent ; avertissements tiers à l'installation (`npm ci`) ; paquet `docker-buildx` absent de ce poste ; 4 vulnérabilités modérées dans drizzle-kit (outil de développement, [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99)).

## Phase 1 – Socle

- Pile complète par `make up`, six langues, URL stables avec hreflang, thèmes, bandeau de démonstration, arrêt clair si une variable d'environnement manque.
- Intégration continue verte sur GitHub le 2026-12-21 ([run 50921344637](https://github.com/mabetuin/Code/actions/runs/50921344637)).

## TODO ouverts

Aucun `TODO` dans le code.
