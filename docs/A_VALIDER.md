# À valider par des humains

Ce que Claude ne peut ni faire ni déclarer fait. Rien ici n'est simulé.

## Conditions avant toute mise en production

| Sujet                            | Détail                                                                                                                                                                                                                                                                                                                               | Responsable supposé                          | Statut  |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- | ------- |
| Analyse d'impact (AIPD)          | Exigée par le cahier avant le développement (§8) ; le développement continue avec du contenu de démonstration (décision Q3)                                                                                                                                                                                                          | Porteur, délégué à la protection des données | À faire |
| Formats d'examen des cinq pays   | Saisis en brouillon d'après des sources officielles (`content/exam-formats.yaml`) ; à faire valider par l'autorité de chaque pays (§5). Durées de la France et de l'Allemagne non trouvées : « à confirmer »                                                                                                                         | Porteur, référents nationaux                 | À faire |
| Avis juridique                   | RGPD, directive 2016/2102 et RGAA si porteur public, statut au regard du règlement sur les services numériques, textes cités sans relecture dans le cahier (§15)                                                                                                                                                                     | Juriste                                      | À faire |
| Âge de l'accord parental (F13)   | France 15 ans (loi 78-17, art. 45, texte publié par la CNIL) et Espagne 14 ans (LO 3/2018, art. 7, BOE) sourcés. Allemagne, Italie, Pays-Bas et autres États : valeur vide, 16 ans appliqués (`content/consent-ages.yaml`) : EUR-Lex a répondu vide, Normattiva et le Garante renvoient à un PDF, l'autorité néerlandaise répond 403 | Juriste, référents nationaux                 | À faire |
| Tranche d'âge « ne pas le dire » | F12 interdit toute donnée obligatoire hors adresse ou clé : le choix « je préfère ne pas le dire » ouvre le compte sans accord parental (D57). À confirmer par l'AIPD, car un enfant peut ainsi l'éviter                                                                                                                             | Juriste, délégué à la protection des données | À faire |

## Contenus et traductions

| Sujet                                        | Détail                                                                                                                                                                                                                                                                  | Responsable supposé              | Statut     |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ---------- |
| Règles nationales                            | 56 règles saisies en brouillon (`content/rules/*.yaml`, sources dans `docs/SOURCES.md`) : vitesses, alcool, points retirés (France), équipements, dépassement. Validation par un expert de chaque pays avant toute publication                                          | Référents nationaux              | À faire    |
| Règles françaises                            | Prises sur service-public.gouv.fr, Légifrance n'ayant pas pu être ouvert : vérifier chaque valeur sur le Code de la route (R413-1 à R413-16, R234-1 à R234-7)                                                                                                           | Expert France                    | À faire    |
| Durée « conducteur débutant » aux Pays-Bas   | La loi (WVW art. 8, lid 3) pose des conditions détaillées ; la note reprend aussi les 5 ans de rijksoverheid.nl. À vérifier                                                                                                                                             | Expert Pays-Bas                  | À faire    |
| Leçons, fiches voyageur, panneaux            | 7 leçons, 5 fiches, 6 panneaux rédigés par Claude (`content/`), statut brouillon. Relecture pédagogique et juridique, traductions anglaises et nationales à relire                                                                                                      | Rédacteurs, experts, traducteurs | À faire    |
| Questions                                    | 166 questions originales rédigées par Claude (`content/questions/`) : 24 tronc commun, 40 France, 40 Allemagne, 14 Espagne, 22 Italie, 26 Pays-Bas ; en brouillon, traduites en anglais seulement. Relecture pédagogique et juridique, pondérations allemandes à revoir | Rédacteurs, experts, traducteurs | À faire    |
| Notation des questions à plusieurs réponses  | Tout ou rien (D37). Vérifier la règle officielle de chaque pays                                                                                                                                                                                                         | Référents nationaux              | À faire    |
| Codes officiels des panneaux                 | France : aucun code, l'arrêté du 24 novembre 1967 n'a pas pu être ouvert. Espagne : seuls R-1, R-2, R-301 sont confirmés ; sens interdit, dépassement et giratoire non rattachés                                                                                        | Expert France, expert Espagne    | À faire    |
| Dessins des panneaux                         | Dessins originaux simplifiés (`public/signs/`), différents des modèles officiels. Décider s'il faut reproduire les modèles officiels (droits, §4)                                                                                                                       | Porteur, juriste                 | À arbitrer |
| Audio des leçons (F03)                       | Lu par la synthèse vocale de l'appareil. Des enregistrements réels, avec sous-titres WebVTT, sont à produire                                                                                                                                                            | Porteur, studio                  | À décider  |
| Textes d'interface                           | Rédigés par Claude dans les six langues (`src/i18n/messages/`). Relecture native nécessaire pour en, de, es, it, nl, et relecture éditoriale pour fr                                                                                                                    | Traducteurs natifs               | À faire    |
| Nom du site                                  | « Code de la route en Europe » et ses équivalents sont des noms de travail. Disponibilité du nom et du domaine dans les 27 pays (§14)                                                                                                                                   | Porteur                          | À arbitrer |
| Droits sur la signalisation et les questions | Réutilisation des panneaux officiels ; licence éventuelle de banques de questions                                                                                                                                                                                       | Porteur, juriste                 | À faire    |

## Audits et tests externes

| Sujet                                                                             | Responsable supposé | Statut  |
| --------------------------------------------------------------------------------- | ------------------- | ------- |
| Audit d'accessibilité WCAG 2.2 AA (axe-core ne couvre qu'une partie des critères) | Auditeur externe    | À faire |
| Test d'intrusion (OWASP ASVS niveau 2)                                            | Prestataire externe | À faire |
| Tests avec de vrais utilisateurs (SUS, 15 par langue, personnes handicapées)      | Porteur, équipe UX  | À faire |
| Test de charge sur les VPS Hostinger réels (N04)                                  | Exploitant          | À faire |

## Comptes et prestataires

| Sujet                                                                                                                                             | Responsable supposé | Statut                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | -------------------------------------------------- |
| Compte Google AdSense                                                                                                                             | Porteur             | À faire                                            |
| Plateforme de consentement certifiée par Google                                                                                                   | Porteur             | À choisir                                          |
| Stockage externe compatible S3 pour les sauvegardes                                                                                               | Porteur             | À choisir (décision Q5)                            |
| Service d'envoi de courriels en production (SMTP, dans l'Union) : liens de connexion, accord parental, préavis de purge. Mailpit en développement | Porteur             | À choisir (décision Q5)                            |
| Dépôt distant (GitHub) pour lancer l'intégration continue                                                                                         | Porteur             | Fait : `mabetuin/Code`, intégration continue verte |
| VPS Hostinger (France, secours en Allemagne)                                                                                                      | Porteur             | À souscrire                                        |

## Licence

| Sujet                                                  | Responsable supposé                                              | Statut    |
| ------------------------------------------------------ | ---------------------------------------------------------------- | --------- |
| Fichier `LICENSE` avec le texte officiel de l'EUPL 1.2 | Porteur (accord pour le télécharger depuis la source officielle) | À ajouter |
