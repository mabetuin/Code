# Cahier des charges – Plateforme européenne d’apprentissage du code de la route

21 décembre 2026 · Mathieu

## 1. Contexte et objectifs

Le porteur du projet veut un site unique où toute personne peut apprendre le code de la route de n’importe quel État membre, dans une langue qu’elle comprend. Le permis est reconnu dans toute l’Union, mais les règles de circulation et l’examen théorique restent nationaux. Un habitant qui change de pays doit aujourd’hui chercher ces règles site par site.

Le calendrier est favorable. La [directive (UE) 2025/2205](https://eur-lex.europa.eu/eli/dir/2025/2205/oj/eng/pdf) élargit le programme de l’épreuve théorique et s’appliquera partout à partir du 26 novembre 2029.

Le projet poursuit cinq objectifs :

1. **Préparer à l’examen théorique** du pays choisi, avec des contenus à jour.
2. **Aider les conducteurs mobiles** (étudiants, travailleurs, touristes) à repérer ce qui change d’un pays à l’autre.
3. **Améliorer la sécurité routière** par la compréhension du risque, au-delà du par cœur.
4. **Rendre l’apprentissage accessible** aux personnes handicapées et à celles qui maîtrisent mal la langue du pays.
5. **Donner envie de s’entraîner** grâce à des simulations réalistes et à une progression inspirées du jeu vidéo.

Les cibles ci-dessous sont des propositions à valider par le porteur.

| Indicateur | Cible 12 mois après l’ouverture de la V1 | Mesure |
| --- | --- | --- |
| Apprenants actifs par mois | 100 000 | Statistiques anonymisées |
| Parcours commencés et terminés | 35 % | Suivi de progression |
| Réussite déclarée à l’examen dès la première tentative | 10 points au-dessus de la moyenne nationale publiée | Questionnaire volontaire |
| Délai de mise à jour après un changement de règle | 15 jours ouvrés | Journal éditorial |
| Satisfaction | 4,2 sur 5 | Enquête dans le site |

## 2. Périmètre

Le site couvre d’abord 5 pays, puis 15, puis les 27, pour le permis B. Cette montée en charge valide la méthode éditoriale avant de la multiplier.

|  | V1 | V2 | V3 |
| --- | --- | --- | --- |
| Pays | France, Allemagne, Espagne, Italie, Pays-Bas | 10 pays supplémentaires | Les 27 États membres |
| Langues d’interface | Français, anglais, allemand, espagnol, italien, néerlandais | Langues des pays ajoutés | Les 24 langues officielles de l’Union |
| Permis | B | B, AM | B, AM, A1, A2, A |
| Terminaux | Site adaptatif, installable, utilisable hors ligne | Identique | Applications natives si l’usage le justifie |

Chaque module national existe au minimum dans la ou les langues officielles du pays et en anglais.

**Hors périmètre**

- L’inscription à l’examen officiel et la délivrance de toute attestation.
- Les permis professionnels (C, D et dérivés) et la formation continue des conducteurs.
- Les pays hors Union européenne.
- La formation pratique et la mise en relation payante avec des auto-écoles.

## 3. Publics et parcours

Le candidat au permis est le public prioritaire : en cas d’arbitrage, son parcours l’emporte.

| Public | Besoin | Parcours attendu |
| --- | --- | --- |
| Candidat au permis (dès 15 ans selon le pays) | Réussir l’examen de son pays | Choix du pays → test de positionnement → leçons → séries → examens blancs |
| Résident venu d’un autre État membre | Apprendre les règles locales dans sa langue | Pays d’origine et d’accueil → différences → séries ciblées |
| Voyageur | Savoir l’essentiel avant de partir | Fiche pays consultable sans compte et hors ligne |
| Conducteur expérimenté | Remettre ses connaissances à jour | Test rapide → révision des seules lacunes |
| Enseignant, auto-école, association | Suivre un groupe | Création de groupe → devoirs → tableau de suivi |
| Rédacteur et expert national | Tenir les contenus à jour | Rédaction → relecture juridique → traduction → publication |

La consultation des leçons et des fiches pays ne demande pas de compte. Le compte sert uniquement à conserver la progression.

## 4. Cadre réglementaire

Sept textes ou ensembles de règles structurent le projet. Le titulaire les prend en compte dès la conception et signale toute évolution.

| Texte | Ce qu’il change pour le projet | Échéance |
| --- | --- | --- |
| [Directive (UE) 2025/2205](https://eur-lex.europa.eu/eli/dir/2025/2205/oj/eng/pdf) sur le permis de conduire | Fixe à l’annexe II les thèmes de l’épreuve théorique ; laisse aux États la forme de l’examen et le contenu des questions | Transposition au 26 novembre 2028, application au 26 novembre 2029 |
| Directive (UE) 2019/882 sur l’accessibilité | Vise notamment le commerce électronique ; à analyser si le site vend un service. Référence technique : [EN 301 549 V4.1.1](https://nda.ie/news/en301549-published), alignée sur WCAG 2.2 | En vigueur depuis le 28 juin 2025 |
| RGPD, règlement (UE) 2016/679 | Consentement parental sous 16 ans, seuil que chaque État peut abaisser jusqu’à 13 ans (article 8) | En vigueur |
| Règles nationales sur les traceurs (directive 2002/58/CE) | Consentement avant tout traceur publicitaire ; en France, la CNIL exige un refus aussi simple que l’acceptation | En vigueur |
| Règlement (UE) 2022/2065 sur les services numériques | Interdit aux plateformes en ligne la publicité fondée sur le profilage des mineurs (article 28). Le statut du site est à qualifier ; le projet applique la règle dans tous les cas | En vigueur |
| Règlement (UE) 2024/1689 sur l’IA | Certains systèmes d’IA utilisés dans l’éducation sont à haut risque ; la recommandation adaptative doit être qualifiée avant développement | [2 décembre 2027](https://www.orrick.com/ja-JP/Insights/2026/07/EU-AI-Act-Update-Digital-Omnibus-Finalizes-8-Compliance-Changes) pour ces systèmes |
| Droit d’auteur et réutilisation des données publiques | Encadre l’usage des banques de questions et des signalisations officielles | Pays par pays |

Si le porteur est un organisme public français, la directive (UE) 2016/2102 et le RGAA s’ajoutent, avec publication d’une déclaration d’accessibilité.

**Version de la norme d’accessibilité.** La citation de la V4.1.1 au Journal officiel de l’Union était [attendue pour la mi-décembre 2026](https://accessibility.build/blog/en-301-549-v4-1-1-wcag-2-2-eaa). Elle reste à confirmer avant diffusion. L’exigence du projet est WCAG 2.2 AA dans tous les cas.

**Banques de questions.** Aucune question officielle n’est reprise sans droit écrit. En Allemagne, des éditeurs d’applications se présentent comme [partenaires sous licence de TÜV et DEKRA](https://apps.apple.com/DE/app/id1423115391). En Italie, les quiz officiels sont [publiés sur le Portale dell’Automobilista](https://autosupermarket.it/magazine/burocrazia/quiz-patente-b). À défaut de licence, le titulaire rédige des questions originales.

**Publicité Google.** Dans l’Espace économique européen, Google demande aux éditeurs une [plateforme de consentement certifiée](https://support.google.com/adsense/answer/13554020) reliée au cadre TCF. Son [signal d’âge](https://support.google.com/adsense/answer/9009582?hl=en) désactive la personnalisation des annonces. Ces outils ne dispensent pas le porteur de ses propres obligations.

## 5. Contenus pédagogiques

Les contenus se composent d’un tronc commun européen et d’un module par pays. Une règle nationale n’apparaît jamais dans le tronc commun.

### Tronc commun

Il suit les thèmes de l’[annexe II de la directive](https://eur-lex.europa.eu/eli/dir/2025/2205/oj/eng/pdf), regroupés en huit chapitres :

1. Principes de circulation, signalisation et priorités
2. Le conducteur : vigilance, alcool, drogues, fatigue, téléphone
3. La route : distances, freinage, adhérence, tunnels, angles morts
4. Les autres usagers, dont piétons, cyclistes et engins de déplacement personnel
5. Accident, premiers secours et réanimation
6. Le véhicule : équipements de sécurité, pannes, descente sans danger
7. Environnement, écoconduite et recharge électrique
8. Aides à la conduite et conduite automatisée : apports, limites, reprise en main

### Modules nationaux

Chaque module contient :

- les vitesses, seuils d’alcoolémie, équipements obligatoires, zones à faibles émissions et péages ;
- la signalisation propre au pays et le sens de circulation (à gauche en Irlande, à Malte et à Chypre) ;
- les règles applicables aux conducteurs novices et à la conduite accompagnée ;
- le format de l’examen, ses démarches et les liens vers l’autorité compétente ;
- la référence du texte source et la date de dernière vérification de chaque règle.

### Formats d’examen à reproduire en V1

Le barème doit être paramétrable : les cinq pays pilotes utilisent déjà trois logiques différentes.

| Pays | Questions | Seuil de réussite | Durée | Source |
| --- | --- | --- | --- | --- |
| France | 40, choix multiples | 35 bonnes réponses | Environ 30 min | [Service-public](https://www.service-public.gouv.fr/particuliers/vosdroits/F33694?lang=en), [Ornikar](https://www.ornikar.com/code/examen) (durée) |
| Allemagne | 30, pondérées | 10 points de pénalité au plus ; échec si deux questions à 5 points sont fausses | À confirmer | [TÜV NORD](https://www.tuev-nord.de/de/dienstleistungen/fuehrerschein-und-fahrzeug/theoriepruefung/) |
| Espagne | 30, choix multiples | 3 erreurs au plus | 30 min | [Diariomotor](https://www.diariomotor.com/noticia/carnet-conducir-examen-10-preguntas-mas-fallan/) |
| Italie | 30, vrai ou faux | 3 erreurs au plus | 20 min | [Région Frioul-Vénétie Julienne](https://www.regione.fvg.it/rafvg/cms/RAFVG/infrastrutture-lavori-pubblici/motorizzazione-civile/FOGLIA20/) |
| Pays-Bas | 50 | 44 bonnes réponses | 30 min | [NL Times](https://nltimes.nl/node/78550) |

Ces formats sont à faire valider par l’autorité de chaque pays avant développement.

### Volumes attendus en V1

| Contenu | Tronc commun | Par pays |
| --- | --- | --- |
| Leçons de 5 à 8 minutes | 40 | 20 |
| Questions originales corrigées et expliquées | 400 | 600 |
| Animations ou vidéos de situation | 60 | 20 |
| Scènes de simulation en vue conducteur | 40 | 15 |
| Fiche voyageur | – | 1 |

### Validation

Tout contenu passe par quatre étapes : rédaction, relecture par un expert national, traduction relue par un locuteur natif, publication. La traduction automatique est admise en première passe seulement. Une revue complète de chaque pays a lieu tous les six mois.

## 6. Exigences fonctionnelles

Les exigences V1 conditionnent la recette ; les autres doivent être anticipées dans la conception. Le candidat répond à chaque référence.

### Apprentissage

| Réf. | Exigence | Version |
| --- | --- | --- |
| F01 | Choisir séparément le pays étudié et la langue d’affichage, et en changer à tout moment | V1 |
| F02 | Passer un test de positionnement de 20 questions qui propose un parcours | V1 |
| F03 | Suivre des leçons courtes avec illustrations, audio, sous-titres et transcription | V1 |
| F04 | S’entraîner par thème, avec correction expliquée et renvoi à la leçon | V1 |
| F05 | Passer un examen blanc selon le format, le barème et la durée du pays | V1 |
| F06 | Revoir ses erreurs par répétition espacée | V1 |
| F07 | Comparer deux pays et n’afficher que les différences | V1 |
| F08 | Télécharger un module et l’utiliser hors ligne | V1 |
| F09 | Chercher un panneau par forme, couleur, mot ou pays | V1 |
| F10 | S’entraîner à détecter les dangers sur des vidéos filmées en conditions réelles | V2 |
| F11 | Interroger un assistant qui cite la règle et sa source, et s’abstient sans source | V3 |

### Simulation et jeu

Les entraînements se jouent comme un jeu vidéo : l’apprenant voit la route depuis le poste de conduite, décide, puis constate la conséquence. Les scènes sont réalistes et inspirées des jeux de conduite.

*Diagram: Une seule décision à la fois, dans une scène de conduite (Écran de simulation : la scène, la décision, la progression)*

Scène : ville, passage piéton · Mode Découverte\
30 km/h\
Un piéton s’engage. · Que faites-vous ?\
Je m’arrête\
Je klaxonne et je passe\
Je le contourne\
Bonne décision · Voir la règle et la source\
Partager la route · Badge obtenu à la maîtrise du thème\
Schéma de principe : le rendu final est une image 3D réaliste, créée pour le projet.

| Réf. | Exigence | Version |
| --- | --- | --- |
| F28 | Jouer des scènes en vue conducteur : la situation s’anime, se fige au moment de décider, puis montre la conséquence et la règle | V1 |
| F29 | Varier météo, nuit, trafic et usagers vulnérables, avec la signalisation du pays étudié | V1 |
| F30 | Choisir entre trois modes : Découverte (sans limite de temps), Défi (chronométré), Examen (conforme au pays) | V1 |
| F31 | Avancer sur une carte dont chaque étape s’ouvre à 80 % de maîtrise du thème | V1 |
| F32 | Gagner points, niveaux et badges selon la maîtrise et la régularité | V1 |
| F33 | Revoir une scène au ralenti ou sous un autre angle, par exemple celui du piéton | V1 |
| F34 | Désactiver séparément les éléments de jeu, les sons et les animations | V1 |
| F35 | Agir en temps réel dans une scène 3D : regarder autour de soi, freiner, signaler | V2 |
| F36 | Relever des défis à plusieurs, avec un classement volontaire et sous pseudonyme | V2 |

Cinq règles de conception s’appliquent :

1. **L’examen blanc reste fidèle.** Il ne contient ni points, ni badges, ni effets sonores.
2. **La prudence rapporte, jamais la vitesse de conduite.** Aucune scène ne récompense une infraction ou une prise de risque.
3. **Le jeu ne crée pas de dépendance.** Pas de monnaie virtuelle, de tirage aléatoire, de publicité pendant une partie ni de pénalité en cas d’absence.
4. **Les mineurs sont protégés.** Le classement est désactivé pour eux et aucune messagerie n’existe.
5. **Les visuels sont originaux.** Aucun véhicule de marque, décor ou élément d’un jeu existant n’est repris sans licence.

Les accidents sont évoqués sans image choquante. Chaque scène a une version équivalente en texte et en audio. La simulation prépare à la théorie et ne remplace pas les heures de conduite.

### Interface moderne, épurée et ergonomique

Chaque écran porte une seule action principale. Le candidat livre un système de design qui respecte ces principes :

- **Épuré** : fond clair ou sombre au choix, une couleur d’accent, une famille de caractères, espaces généreux, aucun élément décoratif sans fonction.
- **Ergonomique** : reprise de l’entraînement en un geste, commandes à portée du pouce sur mobile, cibles d’au moins 44 × 44 px.
- **Cohérent** : mêmes composants, icônes et emplacements dans tous les pays et toutes les langues, y compris pour les textes longs.
- **Lisible dans l’action** : pendant une scène, seuls restent visibles la route, la question et le temps éventuel.
- **Réactif** : réponse visuelle immédiate à chaque choix, animations brèves et supprimées si l’appareil demande moins de mouvement.

### Compte et suivi

| Réf. | Exigence | Version |
| --- | --- | --- |
| F12 | Créer un compte avec une adresse électronique ou une clé d’accès, sans autre donnée obligatoire | V1 |
| F13 | Recueillir l’accord parental selon l’âge fixé par le pays de résidence | V1 |
| F14 | Voir sa progression par thème et un indicateur de préparation à l’examen, avec son mode de calcul | V1 |
| F15 | Exporter ses données et supprimer son compte sans assistance | V1 |
| F16 | Régler des rappels, désactivés par défaut | V2 |

### Enseignants et organismes

| Réf. | Exigence | Version |
| --- | --- | --- |
| F17 | Créer un groupe par code d’invitation, sans importer de données nominatives | V2 |
| F18 | Assigner des séries et suivre l’avancement avec l’accord de l’apprenant | V2 |
| F19 | Intégrer le site à une plateforme de formation (LTI 1.3, xAPI) | V3 |

### Administration éditoriale

| Réf. | Exigence | Version |
| --- | --- | --- |
| F20 | Gérer chaque règle comme un objet daté : pays, valeur, source, entrée en vigueur, fin de validité | V1 |
| F21 | Programmer un changement de règle et lister tous les contenus touchés | V1 |
| F22 | Appliquer le circuit de validation avec des droits par pays et par langue | V1 |
| F23 | Détecter les traductions périmées quand la source change | V1 |
| F24 | Conserver l’historique complet et restaurer une version | V1 |
| F25 | Permettre à tout visiteur de signaler une erreur, avec suivi de la réponse | V1 |
| F26 | Repérer les questions ambiguës à partir des taux d’erreur | V2 |
| F27 | Publier les règles nationales en données ouvertes (API et JSON) | V2 |

Chaque page de module affiche que le site n’est pas un service officiel d’examen et ne remplace pas la formation obligatoire du pays.

### Publicité en ligne

Le site affiche des annonces Google sur les pages d’information, jamais pendant l’apprentissage. Le service visé est Google AdSense, ou Google Ad Manager si le volume le justifie. Google Ads est l’outil des annonceurs qui achètent ces espaces.

| Page | Publicité |
| --- | --- |
| Fiches voyageur, recherche de panneaux, articles, résultats d’une série | Oui, deux emplacements au plus |
| Accueil | Un emplacement, en bas de page |
| Leçons, scènes de simulation, examens blancs | Non |
| Compte, accord parental, espace enseignant | Non |
| Toute page vue par un mineur déclaré | Non |

| Réf. | Exigence | Version |
| --- | --- | --- |
| F37 | Gérer les emplacements par type de page, pays et langue, et les couper sans nouvelle mise en ligne | V1 |
| F38 | Diffuser des annonces Google non personnalisées, choisies selon la page et non selon le profil | V1 |
| F39 | Recueillir le consentement avec une plateforme certifiée par Google ; refuser est aussi simple qu’accepter, et le choix reste modifiable | V1 |
| F40 | Supprimer la publicité pour les mineurs déclarés et transmettre à Google le signal d’âge restrictif quand l’âge est inconnu | V1 |
| F41 | Bloquer des catégories d’annonces et permettre de signaler une annonce | V1 |
| F42 | Vendre des espaces en direct à des annonceurs, sans traceur, depuis le back-office | V2 |
| F43 | Suivre revenus, affichages et signalements par pays | V2 |

Règles éditoriales :

- **Séparation** : chaque annonce porte la mention « Publicité » et ne ressemble ni à un bouton, ni à une question, ni à un panneau.
- **Formats exclus** : plein écran, fenêtre surgissante, son ou vidéo à lancement automatique, annonce qui déplace le contenu.
- **Catégories exclues** : alcool, jeux d’argent, tabac et vapotage, crédit rapide, détecteurs de radars, vente de permis ou de résultats d’examen.
- **Indépendance** : aucun annonceur n’intervient sur les contenus. Le site ne recommande aucune auto-école contre paiement.
- **Refus du consentement** : le service reste complet. L’espace est masqué ou occupé par une annonce sans traceur.

## 7. Architecture technique

Ajouter un pays doit être un travail éditorial, sans développement. Les règles sont donc séparées du logiciel.

*Diagram: Un moteur commun lit des règles nationales datées (Architecture cible : trois interfaces, une API, quatre services)*

Apprenants · Avec ou sans compte\
Enseignants · Suivi de groupes, dès la V2\
Rédacteurs et experts · Droits par pays et par langue\
Site installable · Pages rendues côté serveur · Modules utilisables hors ligne\
Espace enseignant · Invitations et devoirs · Même système de design\
Back-office éditorial · Validation et traduction · Changements programmés\
API documentée (OpenAPI) · Contrôle des droits, limitation de débit, journalisation, données ouvertes\
Règles et contenus · Pays, source, dates · de validité, versions\
Entraînement · Séries, révisions, · barèmes par pays, · scènes et badges\
Comptes · Accès, accord · parental, effacement\
Statistiques · Données agrégées, · sans identité\
Données hébergées chez Hostinger, dans l’Union européenne · Base relationnelle, médias, recherche multilingue, journaux, sauvegardes chiffrées

Le candidat peut proposer d’autres choix s’il respecte ces contraintes :

- **Modèle de règles** : une question ou une leçon référence une règle et n’en recopie pas la valeur.
- **Barèmes** : le format d’examen est une configuration (nombre, pondération, durée, conditions d’échec).
- **Standards ouverts** : OpenAPI, JSON-LD, XLIFF pour la traduction, OpenID Connect pour l’accès.
- **Socle suggéré** : composants libres et maintenus, base PostgreSQL, conteneurs, infrastructure décrite en code.
- **Environnements** : développement, recette, préproduction et production, avec données fictives hors production.
- **Qualité** : intégration continue, 80 % de couverture de tests sur les barèmes et les règles, analyse des dépendances à chaque livraison.
- **Modularité** : une application modulaire suffit en V1 ; les quatre services n’imposent pas de microservices.

### Hébergement chez Hostinger

Le site est hébergé sur des serveurs privés virtuels (VPS) Hostinger. Les offres Web et Cloud ne conviennent pas : Hostinger réserve [PostgreSQL et Redis aux VPS](https://www.hostinger.com/support/1583709-do-you-offer-pdo-and-pdo_mysql-in-hostinger/).

| Point | Ce que propose Hostinger | Ce que le titulaire doit prévoir |
| --- | --- | --- |
| Localisation | VPS en [France, Allemagne, Lituanie ou Royaume-Uni](https://www.hostinger.com/support/1583267-where-are-your-servers-located) pour l’Europe | France par défaut, secours en Allemagne ; Royaume-Uni exclu |
| Puissance | Au plus [8 vCPU, 32 Go de mémoire et 400 Go de disque](https://www.hostinger.com/vps-hosting.md) par VPS (offre KVM 8) | Plusieurs VPS : application, base, recette ; répartition de charge à installer |
| Administration | VPS [non infogérés](https://www.hostinger.com/vps-hosting.md) | Mises à jour, supervision, durcissement et astreinte |
| Sauvegardes | [Hebdomadaires](https://www.hostinger.com/vps-hosting.md), plus instantanés manuels | Sauvegarde horaire chiffrée hors du VPS, pour tenir N06 |
| Disponibilité | [99,9 % par mois](https://www.hostinger.com/technology), hors maintenance planifiée et attaques DDoS | Confirmer par écrit que l’engagement couvre les VPS |
| Données personnelles | [Accord de sous-traitance](https://hostinger.com/legal/dpa) avec une liste incluant AWS, Google Cloud et Cloudflare | Localisation et transferts confirmés par écrit avant la fin de l’AIPD |

Les scènes sont servies comme des fichiers statiques, derrière un réseau de diffusion (CDN) qui ne reçoit aucune donnée d’apprenant. En V1, elles sont calculées à l’avance : le serveur ne produit aucune image 3D en direct.

Le déploiement en conteneurs permet de changer d’hébergeur sans réécrire le site. Si le test de charge N04 échoue sur les VPS, le comité de pilotage choisit entre un ajout de serveurs et un autre hébergeur.

## 8. Exigences non fonctionnelles

Chaque exigence porte un seuil vérifiable en recette.

| Réf. | Domaine | Seuil | Vérification |
| --- | --- | --- | --- |
| N01 | Accessibilité | WCAG 2.2 AA sur 100 % des parcours V1 | Audit externe et tests avec des personnes handicapées |
| N02 | Lisibilité | Leçons au niveau B1 ; version facile à lire des fiches voyageur | Relecture par des utilisateurs |
| N03 | Performance | Affichage principal (LCP) ≤ 2,5 s et réactivité (INP) ≤ 200 ms au 75e centile sur mobile | Mesure en conditions réelles |
| N04 | Charge | 5 000 examens blancs simultanés, temps de réponse API ≤ 500 ms au 95e centile | Test de charge avant ouverture |
| N05 | Disponibilité | 99,8 % par mois hors maintenance annoncée | Supervision externe |
| N06 | Reprise | Interruption ≤ 4 h, perte de données ≤ 1 h | Exercice de restauration annuel |
| N07 | Sécurité | OWASP ASVS niveau 2 ; aucune faille critique ou haute à l’ouverture | Test d’intrusion externe |
| N08 | Hébergement | Données des apprenants stockées dans l’Union, chez Hostinger ; tout transfert hors de l’Espace économique européen identifié et encadré | Liste contractuelle des sous-traitants |
| N09 | Écoconception | Page de leçon ≤ 1 Mo hors vidéo et simulation, chargées sur demande | Mesure automatisée |
| N10 | Compatibilité | Deux dernières versions des navigateurs principaux, écran dès 320 px | Tests automatisés |
| N11 | Référencement | Une adresse stable par pays et langue, balises hreflang | Contrôle automatisé |
| N12 | Ergonomie | Score SUS ≥ 80 ; première scène lancée en moins de 60 s par 9 débutants sur 10 | Tests avec 15 utilisateurs par langue |
| N13 | Simulation | Scène ≤ 8 Mo, démarrage ≤ 3 s en 4G, 30 images par seconde sur un mobile de milieu de gamme de 4 ans | Banc de test sur appareils réels |
| N14 | Publicité | Annonces chargées après le contenu, décalage visuel (CLS) ≤ 0,1, seuils N01 et N03 tenus avec publicité ; site complet avec un bloqueur | Mesure avec et sans annonces ; contrôle qu’aucun traceur ne part avant le choix |

### Données personnelles

- L’analyse d’impact (AIPD) est terminée avant le début du développement, car le site s’adresse aussi à des mineurs. Elle couvre la publicité et les données reçues par Google.
- Aucune publicité fondée sur le profil en V1, aucune revente de données et aucun traceur publicitaire sans consentement préalable.
- Les comptes inactifs sont supprimés après 24 mois, avec un préavis de 30 jours.
- Les statistiques sont agrégées et ne permettent pas de reconnaître un apprenant.

### Usage de l’IA

- Tout système d’IA est inscrit dans un registre : finalité, données, qualification au regard du règlement européen, contrôle humain.
- Le parcours adaptatif de la V1 repose sur des règles explicables, sans apprentissage automatique.
- Les contenus produits avec l’aide de l’IA sont relus par un humain avant publication.

## 9. Planning

La V1 ouvre début juillet 2028, environ treize mois après le choix du prestataire. Les 27 pays sont couverts fin octobre 2029.

*Chart: Les 27 pays sont couverts avant l’application de la directive (Planning prévisionnel 2027–2029)*

Planning prévisionnel ; losange = jalon\
Consultation et choix\
Cadrage et conception\
Contenus des 5 pays pilotes\
Développement\
Bêta et recette\
Ouverture V1 : 5 pays\
Fin de la transposition\
V2 : 15 pays\
V3 : 27 pays\
Application de la directive

Trois décisions conditionnent la suite :

1. **Fin du cadrage** : budget, droits sur les questions et AIPD validés, sinon le développement ne démarre pas.
2. **Fin de la bêta** : les cinq conditions de recette sont réunies, sinon l’ouverture est décalée.
3. **Bilan de la V1** : coût réel par pays et audience mesurés avant de confirmer les pays de la V3.

La simulation tient dans ce calendrier si le moteur et dix scènes témoins sont validés fin décembre 2027. À défaut, la V1 ouvre avec les seules scènes du tronc commun.

## 10. Budget indicatif

L’enveloppe de travail est d’environ 1,62 M€ HT pour la V1 et 3,34 M€ HT pour les 27 pays, hors exploitation. Ces montants sont des estimations de cadrage, à ± 30 %, à confronter à un sourcing. Ils supposent un tarif moyen de 650 € HT par jour.

| Poste V1 | Hypothèse | Montant (€ HT) |
| --- | --- | --- |
| Cadrage, recherche utilisateur, design | 120 jours | 78 000 |
| Développement de la plateforme | 620 jours | 403 000 |
| Tronc commun | 150 jours | 97 500 |
| Cinq modules nationaux | 5 × 90 jours | 292 500 |
| Traduction et relecture | Forfait | 90 000 |
| Illustrations, animations, vidéos | Forfait | 120 000 |
| Moteur de simulation et de progression | 260 jours | 169 000 |
| Direction artistique et bibliothèque 3D | 100 jours | 65 000 |
| Scènes de simulation | 115 × 1 200 € | 138 000 |
| Publicité et gestion du consentement | 35 jours | 22 750 |
| Audits d’accessibilité et de sécurité | Forfait | 60 000 |
| Pilotage et recette | 130 jours | 84 500 |
| **Total V1** |  | **1 620 250** |

| Après la V1 | Hypothèse | Montant (€ HT) |
| --- | --- | --- |
| Extension à 22 pays (V2 et V3) | 22 × 78 000 €, dont 15 scènes par pays | 1 716 000 |
| Exploitation annuelle à 27 pays | Hostinger, CDN, sauvegardes et administration des serveurs 40 000, maintenance 110 000, veille réglementaire 140 400, support 60 000, gestion publicitaire et outil de consentement 20 000 | 370 400 par an |

Les contenus et leur veille pèsent plus lourd que le logiciel sur la durée. Les nouvelles fonctions des V2 et V3, dont la 3D en temps réel (F35), et les éventuelles licences de questions ne sont pas chiffrées.

### Recettes publicitaires

La publicité rapporterait de 7 200 à 21 600 € par an, soit 2 à 6 % de l’exploitation annuelle. Elle couvre à peine son propre coût de gestion et ne peut pas financer le site à elle seule.

| Hypothèse | Valeur |
| --- | --- |
| Visiteurs actifs par mois | 100 000 |
| Pages avec publicité, par visiteur et par mois | 10 |
| Annonces par page | 2 |
| Part réellement affichée (mineurs, refus et bloqueurs déduits) | 60 % |
| Revenu pour 1 000 annonces affichées | 0,50 à 1,50 € |

Ces valeurs sont des hypothèses de cadrage, sans donnée de marché. Un essai de trois mois sur un pays pilote donnera le revenu réel. Au terme de l’essai, la publicité est maintenue seulement si elle rapporte plus qu’elle ne coûte.

## 11. Livrables, recette et gouvernance

### Livrables

| Phase | Livrables |
| --- | --- |
| Cadrage | Spécifications détaillées, AIPD, plan qualité et sécurité, prototype testé auprès de 15 utilisateurs |
| Conception | Système de design accessible, bible graphique, bibliothèque 3D, modèle de données des règles, guide éditorial et glossaire multilingue |
| Réalisation | Code source, tests automatisés, déploiement scripté, documentation, démonstration toutes les deux semaines |
| Contenus | Tronc commun, modules nationaux, preuves de validation par expert, justificatifs de droits |
| Ouverture | Rapports d’audit, procès-verbal de recette, plan d’exploitation, formation des rédacteurs |
| Fin de contrat | Plan de réversibilité exécuté : code, contenus, données et accès |

Le dépôt de code doit permettre à un tiers de lancer l’environnement complet en moins de 30 minutes en suivant le seul README.

### Recette

La V1 est prononcée quand les cinq conditions sont réunies :

1. Toutes les exigences V1 (F et N) sont vérifiées.
2. Aucune anomalie bloquante ou majeure ne reste ouverte.
3. L’audit d’accessibilité et le test d’intrusion sont soldés.
4. Un expert de chaque pays a validé par écrit son module.
5. La bêta a réuni au moins 200 apprenants, dont 20 en situation de handicap.

Une anomalie bloquante est corrigée sous 1 jour ouvré, une majeure sous 5, une mineure sous 20. Une règle de circulation erronée est traitée comme bloquante. La garantie dure 12 mois.

### Gouvernance

| Instance | Rôle | Rythme |
| --- | --- | --- |
| Comité de pilotage | Arbitre budget, périmètre et ouverture des pays | Tous les deux mois |
| Comité de projet | Suit l’avancement, les risques et les anomalies | Toutes les deux semaines |
| Comité éditorial européen | Valide la doctrine et les contenus sensibles | Trimestriel |
| Référents nationaux | Assurent la veille et valident leur module | En continu |

### Propriété

Le porteur détient les droits sur le code et les contenus créés pour le projet. Il est proposé de publier le code sous licence EUPL 1.2 et les contenus sous CC BY-SA 4.0, hors éléments tiers.

## 12. Réponse des candidats

L’offre tient en 40 pages hors annexes et comprend :

1. la compréhension du besoin et les réserves éventuelles ;
2. la réponse à chaque exigence F et N : conforme, partielle ou non conforme ;
3. l’architecture proposée et sa justification ;
4. la méthode de production et de validation des contenus nationaux ;
5. l’équipe nommée, ses références et sa disponibilité ;
6. le planning, le plan de réversibilité et la liste des sous-traitants ;
7. le prix détaillé par poste, avec un prix unitaire par pays ajouté et par scène ;
8. une scène de démonstration jouable sur mobile et trois écrans clés de l’interface.

| Critère | Poids |
| --- | --- |
| Qualité et fiabilité de la démarche éditoriale | 25 % |
| Qualité technique, sécurité et réversibilité | 25 % |
| Prix sur quatre ans, exploitation comprise | 25 % |
| Expérience utilisateur, simulation et accessibilité | 15 % |
| Équipe et organisation | 10 % |

Un groupement réunissant un éditeur pédagogique et un intégrateur est recommandé. Un acheteur public peut allotir : plateforme d’un côté, contenus par groupe de pays de l’autre.

## 13. Risques et parades

Le risque principal est la diffusion d’une règle périmée ou fausse : elle peut faire échouer un candidat ou le mettre en danger.

| Risque | Parade |
| --- | --- |
| Règle nationale périmée ou erronée | Règles datées et sourcées, référent par pays, signalement public, correction sous 1 jour ouvré |
| Transpositions de la directive à des dates différentes selon les pays | Programmation des changements par pays (F21), veille mensuelle jusqu’à fin 2029 |
| Refus ou coût d’une licence de questions | Questions originales par défaut, demande aux autorités dès le cadrage |
| Traduction trompeuse d’un terme juridique | Glossaire validé, relecture native, terme d’origine affiché |
| Expert national introuvable | Accord signé avec un référent avant l’ouverture de tout pays |
| Confusion avec un site officiel | Mention permanente, charte distincte, liens vers les autorités |
| Coût des contenus sous-estimé | Prix unitaire par pays, bilan chiffré après les cinq pilotes |
| Dépendance au titulaire | Code ouvert, standards, test de réversibilité avant l’ouverture |
| Jeu qui distrait de l’apprentissage ou banalise le risque | Récompenses liées à la maîtrise, examen sans jeu, comparaison des résultats avec et sans jeu pendant la bêta |
| Visuels trop proches d’un jeu existant | Créations originales, registre des licences, contrôle avant publication |
| Capacité ou garanties insuffisantes des VPS Hostinger | Test de charge dès la fin 2027, sauvegardes externes, conteneurs transférables |
| Publicité qui nuit à la confiance, à la vitesse ou à la protection des mineurs | Aucune annonce dans l’apprentissage, annonces non personnalisées, catégories bloquées, coupure immédiate (F37) |
| Recettes publicitaires trop faibles ou compte Google suspendu | Budget équilibré sans la publicité, essai de trois mois, vente directe en V2 |

## 14. Points à arbitrer avant diffusion

- [ ] **Porteur** : public, associatif ou privé ? La procédure d’achat et les obligations d’accessibilité en dépendent. Le document suppose un porteur d’intérêt général.
- [ ] **Modèle économique** : l’accès est supposé gratuit, avec une part de publicité. Quelle source finance le reste des 370 400 € d’exploitation annuelle ?
- [ ] **Pays pilotes** : confirmer les cinq pays proposés ou privilégier des pays frontaliers.
- [ ] **Autorités nationales** : rechercher un partenariat ou rester indépendant ?
- [ ] **Enveloppe** : valider les montants après consultation d’au moins trois prestataires.
- [ ] **Licences** : confirmer l’ouverture du code et des contenus.
- [ ] **Nom et domaine** : vérifier la disponibilité dans les 27 pays.
- [ ] **Hostinger** : qui souscrit et administre les serveurs ? Si le porteur est un acheteur public, imposer une marque dans le marché doit être vérifié par un juriste ; une commande séparée peut être préférable.
- [ ] **Style des scènes** : 3D réaliste, comme supposé ici, ou 3D stylisée, moins coûteuse et plus légère ?
- [ ] **Publicité** : la diffuser dès l’ouverture ou après un essai ? Un porteur public doit d’abord vérifier que l’activité est compatible avec son statut et sa fiscalité.
- [ ] **Annonces personnalisées** : les exclure durablement, comme en V1, ou les proposer plus tard aux seuls adultes consentants ?

## 15. Sources

- [Directive (UE) 2025/2205 du 22 octobre 2025](https://eur-lex.europa.eu/eli/dir/2025/2205/oj/eng/pdf), EUR-Lex : articles 17, 18, 20 et 29, annexe II
- [Publication de la norme EN 301 549 V4.1.1](https://nda.ie/news/en301549-published), National Disability Authority
- [Statut juridique de la V4.1.1](https://accessibility.build/blog/en-301-549-v4-1-1-wcag-2-2-eaa), accessibility.build
- [Report des obligations « haut risque » du règlement IA](https://www.orrick.com/ja-JP/Insights/2026/07/EU-AI-Act-Update-Digital-Omnibus-Finalizes-8-Compliance-Changes), Orrick
- [Épreuve théorique en France](https://www.service-public.gouv.fr/particuliers/vosdroits/F33694?lang=en), Service-public
- [Épreuve théorique en Allemagne](https://www.tuev-nord.de/de/dienstleistungen/fuehrerschein-und-fahrzeug/theoriepruefung/), TÜV NORD
- [Épreuve théorique en Italie](https://www.regione.fvg.it/rafvg/cms/RAFVG/infrastrutture-lavori-pubblici/motorizzazione-civile/FOGLIA20/), Région Frioul-Vénétie Julienne
- [Épreuve théorique aux Pays-Bas](https://nltimes.nl/node/78550), NL Times
- [Épreuve théorique en Espagne](https://www.diariomotor.com/noticia/carnet-conducir-examen-10-preguntas-mas-fallan/), Diariomotor (presse, à recouper avec la DGT)
- Hostinger : [localisation des serveurs](https://www.hostinger.com/support/1583267-where-are-your-servers-located), [offre VPS](https://www.hostinger.com/vps-hosting.md), [bases de données](https://www.hostinger.com/support/1583709-do-you-offer-pdo-and-pdo_mysql-in-hostinger/), [disponibilité](https://www.hostinger.com/technology), [accord de sous-traitance](https://hostinger.com/legal/dpa)
- Google AdSense : [exigences de consentement](https://support.google.com/adsense/answer/13554020), [signal d’âge](https://support.google.com/adsense/answer/9009582?hl=en)
- [Règlement sur les services numériques, article 28](https://www.springlex.eu/fr/packages/dsa/dsa-regulation/article-28/), Springlex
- [Règles sur le refus des traceurs](https://cnil.fr/fr/node/166399), CNIL

Les dispositions du RGPD, de la directive (UE) 2016/2102 et du RGAA sont citées sans relecture des textes : à vérifier par un juriste avant diffusion. Les cibles, volumes, seuils, poids et montants sont des propositions de cadrage.
