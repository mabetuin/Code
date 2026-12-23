# Registre des systèmes d'IA

Exigé par le cahier des charges (§8, « Usage de l'IA ») : finalité, données, qualification au regard du règlement (UE) 2024/1689, contrôle humain. État au 23 décembre 2026.

## Dans le produit

**Aucun système d'IA n'est intégré au site en V1.**

| Fonction                                         | Technique                                                                                                      | Système d'IA ?                                                                    |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Test de positionnement et parcours proposé (F02) | Règle explicable : un thème est proposé sous 80 % de réussite (`src/domains/entrainement/domain/placement.ts`) | Non                                                                               |
| Révision espacée (F06)                           | Boîtes de Leitner, intervalles fixes de 1, 3, 7 et 14 jours (`review.ts`)                                      | Non                                                                               |
| Indicateur de préparation (F14)                  | Formule publiée sur la page de progression (`readiness.ts`, D60)                                               | Non                                                                               |
| Carte, points, niveaux et badges (F31, F32)      | Seuils fixes (80 % de maîtrise, régularité), sans profilage (`simulation/domain/progress.ts`)                  | Non                                                                               |
| Lecture audio des leçons et des scènes           | Synthèse vocale du navigateur de l'appareil (Web Speech API) ; aucun texte n'est envoyé par le site            | Hors registre : fonction du système de l'utilisateur, non fournie par le site     |
| Publicité (F38)                                  | Annonces non personnalisées choisies par Google selon la page ; le site ne transmet aucun profil               | Système de Google : à inscrire dans l'AIPD (`A_VALIDER.md`), pas dans ce registre |

Le parcours adaptatif repose donc sur des règles explicables, sans apprentissage automatique, comme le demande le cahier. Toute évolution qui y introduirait un modèle appris (recommandation adaptative) devra être qualifiée avant développement : certains systèmes d'IA utilisés dans l'éducation sont à haut risque (annexe III du règlement), obligations applicables le 2 décembre 2027 selon le cahier.

## Dans la production des contenus et du code

| Usage                                                                                     | Outil                                          | Données transmises                                                          | Contrôle humain                                                                                                                                              |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rédaction et traduction des contenus de démonstration (leçons, questions, scènes, fiches) | Claude (Anthropic), assistant de développement | Sources officielles publiques, textes du projet ; aucune donnée d'apprenant | Tout est au statut `brouillon` ; seul un expert humain du pays peut valider, et le site de production ne sert que des contenus validés (règle 2, F22, testé) |
| Écriture du code, des tests et de la documentation                                        | Claude (Anthropic)                             | Code du dépôt ; aucune donnée d'apprenant ni secret de production           | Relecture et validation de chaque phase par le porteur ; intégration continue                                                                                |

La traduction automatique n'est admise qu'en première passe (cahier §5) : chaque traduction est relue par un relecteur natif puis validée par l'expert du pays (D65).

## À faire

- Faire valider ce registre par le délégué à la protection des données avec l'AIPD.
- Mettre à jour ce registre à chaque nouvel outil d'IA, dans le produit ou dans la chaîne éditoriale.
