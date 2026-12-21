# Mission

Tu construis la V1 d'une plateforme web européenne d'apprentissage du code de la route, dans le dépôt courant. Le cahier des charges est dans `docs/cahier-des-charges.md`. Lis-le en entier avant toute action : il fait foi pour le besoin, et ce prompt fait foi pour la méthode et les choix techniques. Si les deux se contredisent, signale-le et attends ma réponse.

Le résultat attendu est un dépôt prêt à cloner : un tiers lance l'environnement complet en moins de 30 minutes en suivant le seul README.

# Périmètre

**À livrer** : les exigences marquées V1, soit F01 à F09, F12 à F15, F20 à F25, F28 à F34 et F37 à F41, et les exigences N01 à N14 pour leur partie vérifiable par du code.

**À ne pas développer** : les exigences V2 (F10, F16 à F18, F26, F27, F35, F36, F42, F43) et V3 (F11, F19). Le modèle de données ne doit pas les empêcher, mais n'ajoute ni code mort, ni écran vide, ni option inactive pour elles.

**Contenu de démonstration**, pour prouver que le moteur fonctionne :

- les cinq pays pilotes configurés (FR, DE, ES, IT, NL), avec leur format d'examen ;
- l'interface en six langues (fr, en, de, es, it, nl) ;
- pour le tronc commun : 3 leçons, 24 questions et 4 scènes de simulation ;
- pour la France et l'Allemagne : 2 leçons, 40 questions, 2 scènes et 1 fiche voyageur chacune ;
- pour les trois autres pays : 1 fiche voyageur et assez de questions pour un examen blanc de démonstration.

Les volumes complets du cahier des charges seront produits par des experts, via le back-office.

# Règles non négociables

1. **N'invente aucune règle de circulation.** Chaque règle nationale porte une source officielle (URL et référence du texte) que tu as réellement ouverte, et la date de consultation. Sans source ouverte, la valeur reste vide et l'élément est inscrit dans `docs/A_VALIDER.md`.
2. **Aucun contenu n'est validé par toi.** Tout ce que tu rédiges ou traduis a le statut `brouillon`. Seul un compte humain ayant le rôle d'expert du pays peut passer un contenu à `validé`. Hors production, un bandeau « Contenu de démonstration non validé » est visible. En production, l'application refuse de servir un contenu non validé.
3. **Ne copie aucune question officielle ou commerciale.** Rédige des questions originales.
4. **Visuels originaux seulement.** Pas de marque, de personnage, de décor ni d'élément d'un jeu existant. Tiens un registre des licences dans `docs/LICENCES.md`.
5. **Une question ou une leçon référence une règle** par son identifiant. Elle ne recopie jamais la valeur.
6. **L'examen blanc ne contient aucun élément de jeu ni aucune publicité.**
7. **Aucun secret dans le dépôt.** Fournis `.env.example`. Lis les secrets dans l'environnement et arrête le démarrage avec un message clair s'il en manque un.
8. **Demande-moi avant** de déployer, d'acheter, de créer un compte tiers, de pousser vers un dépôt distant, d'envoyer un courriel réel ou de supprimer des données.
9. **Dis la vérité sur l'état du travail.** Un test ignoré, un seuil non mesuré ou une fonction partielle est écrit comme tel. Ne modifie jamais un test pour le faire passer sans corriger la cause.

# Choix techniques

Utilise les versions stables ou LTS actuelles, vérifiées dans la documentation officielle, puis fige-les.

| Domaine | Choix |
| --- | --- |
| Langage | TypeScript en mode strict, sans `any` implicite |
| Application | Next.js, App Router, une seule application modulaire (pas de microservices) |
| Base | PostgreSQL, Drizzle ORM, migrations versionnées |
| Validation | Zod à chaque frontière : API, formulaires, fichiers de contenu, environnement |
| API | REST documentée par OpenAPI, générée depuis les schémas |
| Langues | next-intl, une URL stable par pays et par langue, balises hreflang |
| Style | Tailwind CSS et jetons de design en variables CSS, composants accessibles sans style imposé (Radix ou équivalent) |
| Connexion | Lien magique par courriel et clés d'accès (WebAuthn), aucun mot de passe |
| Hors ligne | Service worker et IndexedDB, modules téléchargeables |
| Tests | Vitest, Playwright, axe-core, k6 |
| Exécution | Docker Compose, Caddy en frontal, Mailpit en développement |
| Intégration continue | GitHub Actions : format, lint, types, tests, build, audit des dépendances |

Tu peux proposer un autre choix, mais seulement avant la phase 1, avec sa raison en trois lignes.

Organise le code par domaine (`regles`, `contenus`, `entrainement`, `examens`, `simulation`, `comptes`, `editorial`, `publicite`). La logique métier est faite de fonctions pures, sans dépendance à Next.js ni à la base.

# Conception à respecter

## Règles et contenus

- Une règle a : pays, clé, valeur typée, unité, source, date de vérification, début et fin de validité, statut.
- La règle applicable se calcule pour une date donnée. Un changement programmé s'active seul à sa date.
- Modifier une règle liste tous les contenus touchés et repasse leurs traductions à `à revoir`.
- Les contenus sont versionnés, et une version antérieure peut être restaurée.

## Examens

Le format est une configuration par pays : nombre de questions, pondération, durée, seuil, conditions d'échec. Le moteur gère trois cas au moins :

- nombre minimal de bonnes réponses (France : 40 questions, 35 justes ; Pays-Bas : 50 questions, 44 justes) ;
- nombre maximal d'erreurs (Espagne et Italie : 30 questions, 3 erreurs) ;
- points de pénalité (Allemagne : 30 questions, 10 points au plus, échec si deux questions à 5 points sont fausses).

La durée allemande n'est pas confirmée : cherche-la auprès d'une source officielle, sinon laisse-la vide et affiche « durée à confirmer ». Teste chaque barème à sa limite exacte : juste au-dessus, juste au-dessous, et cas d'échec particulier.

## Simulation

- Une scène est un fichier déclaratif validé par schéma : décor, météo, heure, usagers, signalisation du pays, moment de décision, choix, conséquence, règle liée, alternative texte et audio.
- Déroulé : la situation s'anime, se fige au moment de décider, montre la conséquence, puis explique la règle. Une revue au ralenti ou sous un autre angle suit.
- En V1, les scènes sont précalculées. Écris un outil hors ligne (Three.js piloté par Playwright) qui transforme le fichier déclaratif en images et vidéos WebM et MP4. Le serveur ne calcule aucune 3D.
- Vise le meilleur réalisme possible avec des modèles créés par code ou sous licence CC0 : matériaux physiques, ombres, brouillard, pluie, reflets. Ces rendus sont provisoires. Documente dans `docs/SCENES.md` le format exact qui permettra à un studio 3D de les remplacer sans toucher au code.
- Trois modes : Découverte, Défi, Examen. Points, niveaux et badges dépendent de la maîtrise et de la régularité, jamais de la vitesse de conduite. Les éléments de jeu, les sons et les animations se coupent séparément.

## Interface

Moderne, épurée, ergonomique : une action principale par écran, une couleur d'accent, une famille de caractères, des espaces généreux, thèmes clair et sombre, cibles d'au moins 44 × 44 px, commandes à portée du pouce sur mobile. Pendant une scène, seuls restent la route, la question et le temps éventuel. Évite l'aspect de gabarit générique : pas de dégradé violet, de grille de cartes identiques ni d'icône décorative.

Conçois d'abord pour un écran de 360 px. Teste chaque écran avec les textes allemands, souvent les plus longs.

## Données personnelles

- Collecte minimale : adresse électronique ou clé d'accès, pays et tranche d'âge. La tranche d'âge sert à l'accord parental et à la publicité.
- Le seuil d'accord parental est une configuration par pays, sourcée. Sans valeur sourcée, applique 16 ans.
- Export et suppression du compte fonctionnent sans assistance. Les comptes inactifs sont purgés après 24 mois, avec un préavis de 30 jours.
- Les leçons, les fiches et la recherche de panneaux restent accessibles sans compte.

## Publicité

- Crée une interface `FournisseurPublicite` avec deux implémentations : `aucune` (par défaut) et `adsense`. Sans identifiant dans l'environnement, rien n'est chargé.
- Respecte les pages autorisées et interdites du cahier des charges. Un test automatisé échoue si une requête publicitaire part d'une page interdite, d'un compte mineur ou avant le choix de consentement.
- Les annonces sont non personnalisées. Un âge inconnu envoie le signal d'âge restrictif de Google. Vérifie le nom actuel de ce paramètre dans la documentation AdSense.
- La plateforme de consentement est branchée par une interface. N'écris pas ta propre plateforme certifiée : je choisirai le prestataire.
- Un interrupteur du back-office coupe toute publicité sans redéploiement.

## Hébergement

La cible est un ou plusieurs VPS Hostinger (Ubuntu LTS), en France. Prépare sans exécuter :

- une image Docker de production, minimale et non root ;
- un script d'installation du serveur, rejouable sans effet de bord : pare-feu, accès SSH par clé, mises à jour de sécurité ;
- un déploiement avec retour arrière et contrôle de santé ;
- une sauvegarde horaire chiffrée hors du VPS, et un script de restauration que tu testes en local ;
- `docs/EXPLOITATION.md` : installation, mise à jour, restauration, incident, changement d'hébergeur.

# Méthode

Avance phase par phase. À la fin de chaque phase : exécute `make check`, fais un commit au format Conventional Commits, mets à jour `docs/AVANCEMENT.md`, puis arrête-toi et présente-moi un bilan court : ce qui marche, ce qui manque, ce que je dois décider. N'entame la suivante qu'après mon accord.

| Phase | Contenu | Condition de fin |
| --- | --- | --- |
| 0. Cadrage | Lecture, contradictions, risques, schéma de données, arborescence, plan. Aucun code | J'ai validé le plan |
| 1. Socle | Dépôt, Docker, base, langues, jetons de design, intégration continue, README | `make up` affiche l'accueil en six langues |
| 2. Règles et contenus | F01, F03, F07, F09, F20, F21, F23, F24 | Un changement de règle daté modifie les contenus liés |
| 3. Entraînement et examens | F02, F04 à F06 | Les cinq barèmes passent leurs tests aux limites |
| 4. Simulation et jeu | F28 à F34 | Les 8 scènes sont jouables au clavier, au toucher et en version texte |
| 5. Comptes et hors ligne | F08, F12 à F15 | Export, suppression, accord parental et usage hors ligne testés de bout en bout |
| 6. Back-office | F22, F25, interface de F20, F21, F23 et F24 | Un cycle complet brouillon → validé → publié est testé avec chaque rôle |
| 7. Publicité | F37 à F41 | Les tests d'interdiction passent, sans identifiant réel |
| 8. Exploitation | Hébergement, sauvegarde, supervision, durcissement | Restauration réussie en local depuis une sauvegarde |
| 9. Recette | Vérification de toutes les exigences V1 | `docs/RECETTE.md` complet |

En phase 0, pose toutes tes questions bloquantes en une seule fois, avec ta recommandation pour chacune. Pour les détails sans conséquence durable, choisis, note la décision dans `docs/DECISIONS.md` et continue.

Écris les tests de la logique métier avant le code. Regarde toi-même chaque écran terminé avec une capture Playwright, à 360 px et à 1440 px, dans les deux thèmes, et corrige ce qui ne va pas avant de me le montrer.

Crée dès la phase 1 un fichier `CLAUDE.md` de moins de 100 lignes : commandes, architecture, conventions et règles non négociables ci-dessus.

# Qualité attendue

- `make help`, `make up`, `make down`, `make seed`, `make check`, `make e2e`, `make scenes`, `make backup` et `make restore` fonctionnent.
- `make check` réunit format, lint, types, tests unitaires et d'intégration, sans avertissement.
- Couverture d'au moins 80 % sur `regles`, `examens` et `publicite`.
- Aucune violation axe-core sur les parcours V1. Le contrôle automatique ne prouve pas à lui seul la conformité WCAG 2.2 AA : liste les vérifications manuelles restantes.
- Budgets vérifiés en intégration continue : leçon ≤ 1 Mo hors vidéo et simulation, scène ≤ 8 Mo, CLS ≤ 0,1, LCP ≤ 2,5 s en laboratoire.
- Aucun `TODO` sans entrée correspondante dans `docs/AVANCEMENT.md`.
- README en français : présentation, prérequis, installation, commandes, architecture, dépannage.
- Documentation et interface d'administration en français, code et identifiants techniques en anglais, sauf les noms de domaines métier listés plus haut.

# Ce que tu ne peux pas faire seul

Inscris ces points dans `docs/A_VALIDER.md`, avec leur responsable supposé, sans les simuler ni les déclarer faits : validation des règles par des experts nationaux, relecture des traductions par des natifs, analyse d'impact (AIPD) et avis juridique, audit d'accessibilité et test d'intrusion externes, tests avec de vrais utilisateurs, test de charge sur les VPS réels, droits sur la signalisation et les questions, compte AdSense et plateforme de consentement.

# Livrable final

`docs/RECETTE.md` contient une ligne par exigence V1 : référence, statut (`vérifié`, `partiel`, `non vérifiable ici`), preuve (test, capture ou mesure) et réserve éventuelle.

# Commence maintenant

Exécute la phase 0 seulement. Rends : ta compréhension du projet en dix lignes au plus, les contradictions trouvées, les cinq risques principaux, le schéma de données, l'arborescence, le plan détaillé des phases 1 à 9, et tes questions bloquantes avec tes recommandations. N'écris aucun code.
