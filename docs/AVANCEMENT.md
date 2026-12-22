# Avancement

| Phase                      | Statut                                 | Date       | Note                                                                                                                                           |
| -------------------------- | -------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Cadrage                 | Validée                                | 2026-12-21 | Voir `CADRAGE.md` (§7 : décisions Q1 à Q6) et `DECISIONS.md`                                                                                   |
| 1. Socle                   | Validée                                | 2026-12-21 | `make up` affiche l'accueil dans les six langues ; CI verte sur GitHub                                                                         |
| 2. Règles et contenus      | Validée                                | 2026-12-22 | Un changement de règle daté modifie les contenus liés ; CI verte                                                                               |
| 3. Entraînement et examens | **Terminée, en attente de validation** | 2026-12-22 | Condition de fin atteinte : les cinq barèmes passent leurs tests aux limites (`src/domains/examens/domain/scoring.test.ts`). Détail ci-dessous |
| 4. Simulation et jeu       | Non commencée                          |            |                                                                                                                                                |
| 5. Comptes et hors ligne   | Non commencée                          |            |                                                                                                                                                |
| 6. Back-office             | Non commencée                          |            |                                                                                                                                                |
| 7. Publicité               | Non commencée                          |            |                                                                                                                                                |
| 8. Exploitation            | Non commencée                          |            |                                                                                                                                                |
| 9. Recette                 | Non commencée                          |            |                                                                                                                                                |

## Phase 3 – Entraînement et examens

### Ce qui marche (vérifié)

- **Barèmes (condition de fin)** : un moteur pur couvre les trois logiques du cahier, testé sur les cinq formats réels lus dans `content/exam-formats.yaml`, à leurs limites exactes : France 35/34 justes, Pays-Bas 44/43, Espagne et Italie 3/4 erreurs (avec l'arrondi espagnol : 3 erreurs sur 30, 4 sur 35, 5 sur 50), Allemagne 10/11 points et échec à 10 points quand ce sont deux questions à 5 points. Couverture de `examens` ≥ 80 %.
- **Formats d'examen datés et sourcés** : France (F33694), Allemagne (FeV Anlage 7), Espagne (Reglamento General de Conductores), Italie (Région Frioul-Vénétie Julienne), Pays-Bas (CBR, format du 7 avril 2025). Durées de la France et de l'Allemagne introuvables dans les sources ouvertes : « durée à confirmer », sans minuterie.
- **F05** Examen blanc conforme : nombre de questions, types (vrai/faux en Italie), barème, minuterie quand la durée est sourcée, confirmation avant de terminer, résultat avec ses motifs, corrections. Assemblage vérifié pour les cinq pays, Allemagne à 110 points exactement. Aucun élément de jeu ni publicité (testé).
- **F04** Entraînement par thème (les huit chapitres) : correction immédiate, explication, lien vers la leçon.
- **F06** Révision espacée des erreurs (Leitner, 1/3/7/14 jours), sans compte : stockée dans le navigateur.
- **F02** Test de positionnement de 20 questions réparties sur les thèmes, parcours proposé avec sa règle (80 %).
- **Questions de démonstration** : 166 questions originales (24 tronc commun, 40 France, 40 Allemagne, 14 Espagne, 22 Italie, 26 Pays-Bas). Chaque question nationale s'appuie sur une règle citée par sa clé ou sur un texte officiel ; le chargeur refuse sinon. 21 nouvelles règles sourcées (56 au total), pour qu'aucune question ne recopie une valeur.
- `make check` : 140 tests, sans avertissement. `make e2e` : 90 tests, dont 15 écrans × 2 largeurs × 2 thèmes, plus l'examen en cours, le rapport d'examen et la correction, sans violation axe-core.

### Ce qui manque ou reste partiel

- **Durées de l'examen** en France et en Allemagne : non sourcées, donc pas de minuterie.
- **Pondérations allemandes** de 2 à 5 points attribuées par Claude, pas celles du catalogue officiel (droits).
- **Notation** des questions à plusieurs réponses : tout ou rien, faute de source sur une notation partielle (D37).
- **Questions du tronc commun** en français et en anglais seulement : en néerlandais, allemand, espagnol ou italien, elles s'affichent en anglais, avec une mention.
- **Progression** (révision, positionnement) gardée dans le navigateur uniquement, jusqu'aux comptes de la phase 5. Les résultats d'examen ne sont pas conservés.
- **Questions avec images ou vidéos** : aucune pour l'instant (les situations animées viendront avec la simulation, phase 4).
- Les formats d'examen, comme les règles, ne sont chargés qu'une fois : une base de développement déjà chargée garde l'ancienne ponctuation de quelques références de source (corrigée dans le fichier, visible après `docker compose down -v`, qui efface les données locales).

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
