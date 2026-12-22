# Registre des licences

Tout élément visuel, sonore ou textuel qui n'est pas du code figure ici, avec son origine. Aucun élément d'un jeu existant, aucune marque, aucun véhicule de marque.

| Élément                                                  | Fichier                               | Origine                                                                                                    | Licence                    | Ajouté le  |
| -------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------- | ---------- |
| Icône du site (route stylisée)                           | `src/app/icon.svg`                    | Création originale pour le projet                                                                          | Celle du projet (EUPL 1.2) | 2026-12-21 |
| Polices                                                  | —                                     | Aucune police embarquée : polices système de l'appareil                                                    | —                          | 2026-12-21 |
| Panneaux (6 dessins)                                     | `public/signs/*.svg`                  | Dessins originaux des formes réglementaires, faits pour le projet (inscrits ici avec retard, à la phase 4) | Celle du projet (EUPL 1.2) | 2026-12-22 |
| Illustrations des leçons                                 | `public/illustrations/*.svg`          | Créations originales pour le projet (inscrites ici avec retard, à la phase 4)                              | Celle du projet (EUPL 1.2) | 2026-12-22 |
| Scènes 3D : modèles, décors, textures, faces de panneaux | `tools/scene-renderer/*.ts`           | Créés par code (géométries Three.js, textures dessinées sur canvas), sans modèle ni image externe          | Celle du projet (EUPL 1.2) | 2026-12-22 |
| Scènes 3D : rendus                                       | `public/scenes/**`                    | Produits par `make scenes` à partir des fichiers ci-dessus                                                 | Celle du projet (EUPL 1.2) | 2026-12-22 |
| Sons des scènes                                          | `src/domains/simulation/ui/sounds.ts` | Synthétisés à la volée (WebAudio), aucun fichier                                                           | Celle du projet (EUPL 1.2) | 2026-12-22 |
| Ciel physique                                            | `three/examples/jsm/objects/Sky.js`   | Bibliothèque Three.js (modèle de Preetham)                                                                 | MIT                        | 2026-12-22 |

## Dépendances logicielles

Les dépendances npm sont libres. Leur liste exacte est dans `package-lock.json`. Un contrôle automatisé des licences sera ajouté en phase 9 (recette).
