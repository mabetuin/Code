# À valider par des humains

Ce que Claude ne peut ni faire ni déclarer fait. Rien ici n'est simulé.

## Conditions avant toute mise en production

| Sujet                          | Détail                                                                                                                                                           | Responsable supposé                          | Statut  |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------- |
| Analyse d'impact (AIPD)        | Exigée par le cahier avant le développement (§8) ; le développement continue avec du contenu de démonstration (décision Q3)                                      | Porteur, délégué à la protection des données | À faire |
| Formats d'examen des cinq pays | À faire valider par l'autorité de chaque pays (§5)                                                                                                               | Porteur, référents nationaux                 | À faire |
| Avis juridique                 | RGPD, directive 2016/2102 et RGAA si porteur public, statut au regard du règlement sur les services numériques, textes cités sans relecture dans le cahier (§15) | Juriste                                      | À faire |

## Contenus et traductions

| Sujet                                        | Détail                                                                                                                                               | Responsable supposé | Statut                         |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------ |
| Règles nationales                            | Validation par un expert de chaque pays                                                                                                              | Référents nationaux | Aucune règle saisie à ce stade |
| Textes d'interface                           | Rédigés par Claude dans les six langues (`src/i18n/messages/`). Relecture native nécessaire pour en, de, es, it, nl, et relecture éditoriale pour fr | Traducteurs natifs  | À faire                        |
| Nom du site                                  | « Code de la route en Europe » et ses équivalents sont des noms de travail. Disponibilité du nom et du domaine dans les 27 pays (§14)                | Porteur             | À arbitrer                     |
| Droits sur la signalisation et les questions | Réutilisation des panneaux officiels ; licence éventuelle de banques de questions                                                                    | Porteur, juriste    | À faire                        |

## Audits et tests externes

| Sujet                                                                             | Responsable supposé | Statut  |
| --------------------------------------------------------------------------------- | ------------------- | ------- |
| Audit d'accessibilité WCAG 2.2 AA (axe-core ne couvre qu'une partie des critères) | Auditeur externe    | À faire |
| Test d'intrusion (OWASP ASVS niveau 2)                                            | Prestataire externe | À faire |
| Tests avec de vrais utilisateurs (SUS, 15 par langue, personnes handicapées)      | Porteur, équipe UX  | À faire |
| Test de charge sur les VPS Hostinger réels (N04)                                  | Exploitant          | À faire |

## Comptes et prestataires

| Sujet                                                     | Responsable supposé | Statut                                                |
| --------------------------------------------------------- | ------------------- | ----------------------------------------------------- |
| Compte Google AdSense                                     | Porteur             | À faire                                               |
| Plateforme de consentement certifiée par Google           | Porteur             | À choisir                                             |
| Stockage externe compatible S3 pour les sauvegardes       | Porteur             | À choisir (décision Q5)                               |
| Service d'envoi de courriels en production                | Porteur             | À choisir (décision Q5)                               |
| Dépôt distant (GitHub) pour lancer l'intégration continue | Porteur             | `mabetuin/Code` configuré ; premier envoi à autoriser |
| VPS Hostinger (France, secours en Allemagne)              | Porteur             | À souscrire                                           |

## Licence

| Sujet                                                  | Responsable supposé                                              | Statut    |
| ------------------------------------------------------ | ---------------------------------------------------------------- | --------- |
| Fichier `LICENSE` avec le texte officiel de l'EUPL 1.2 | Porteur (accord pour le télécharger depuis la source officielle) | À ajouter |
