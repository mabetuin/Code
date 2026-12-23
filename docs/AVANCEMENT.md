# Avancement

| Phase                      | Statut        | Date       | Note                                                                                                       |
| -------------------------- | ------------- | ---------- | ---------------------------------------------------------------------------------------------------------- |
| 0. Cadrage                 | Validée       | 2026-12-21 | Voir `CADRAGE.md` (§7 : décisions Q1 à Q6) et `DECISIONS.md`                                               |
| 1. Socle                   | Validée       | 2026-12-21 | `make up` affiche l'accueil dans les six langues ; CI verte sur GitHub                                     |
| 2. Règles et contenus      | Validée       | 2026-12-22 | Un changement de règle daté modifie les contenus liés ; CI verte                                           |
| 3. Entraînement et examens | Validée       | 2026-12-22 | Les cinq barèmes passent leurs tests aux limites ; CI verte                                                |
| 4. Simulation et jeu       | Validée       | 2026-12-22 | Les 8 scènes sont jouables au clavier, au toucher et en version texte ; CI verte                           |
| 5. Comptes et hors ligne   | Validée       | 2026-12-22 | Export, suppression, accord parental et usage hors ligne testés de bout en bout ; CI verte                 |
| 6. Back-office             | Validée       | 2026-12-22 | Un cycle complet testé avec chaque rôle ; traductions validées par l'expert du pays ; CI verte             |
| 7. Publicité               | Validée       | 2026-12-22 | Les tests d'interdiction passent sans identifiant réel ; couverture de `publicite` ≥ 80 % ; CI verte       |
| 8. Exploitation            | Validée       | 2026-12-23 | Restauration réussie en local depuis une sauvegarde chiffrée (`make restore-test`, aussi en CI) ; CI verte |
| 9. Recette                 | Non commencée |            |                                                                                                            |

## Phase 9 – Recette

### Ce qui marche (vérifié)

- **Condition de fin** : `docs/RECETTE.md` couvre, ligne par ligne, les 31 exigences fonctionnelles V1, les règles de conception, d'interface et de publicité, les 14 exigences non fonctionnelles, les contenus, les données personnelles et l'IA, l'architecture, les 9 règles non négociables et la qualité attendue. Chaque ligne a un statut (conforme, partiel, non conforme, hors du code), une preuve (test ou fichier) et sa réserve. Synthèse : 75 conformes, 19 partielles, 4 non conformes, 7 hors du code, sur 105 lignes.
- **axe-core sur tous les parcours V1** : 6 routes ajoutées (page d'un pays, liste du tronc commun, choix de la comparaison, panneaux filtrés, lien de connexion, accord parental), soit 26 pages à 360 et 1440 px dans les deux thèmes, plus un passage à 320 px sur chacune.
- **Budgets mesurés en laboratoire et lancés par la CI** (`tests/e2e/budgets.spec.ts`, mobile lent, cache vide) : leçons de 230 à 239 Ko (budget 1 Mo) ; LCP de 0,42 à 0,50 s sur 12 pages (budget 2,5 s) ; CLS au plus 0,087 (budget 0,1) ; réaction à une réponse en 56 ms. Poids des scènes vérifié à chaque commit (`scene-files.test.ts`).
- **Compatibilité (N10)** : parcours principaux dans Chromium, Firefox et WebKit, à 320 px (`tests/e2e/compat.spec.ts`).
- **Liste des vérifications WCAG 2.2 AA manuelles** : section 9 de `RECETTE.md`, critère par critère, avec ce qu'il faut vérifier sur ce site.
- **Registre des systèmes d'IA** : `docs/REGISTRE_IA.md` (aucun système d'IA dans le produit ; IA utilisée pour rédiger les brouillons et le code, sous contrôle humain).
- **Écarts trouvés et corrigés pendant la recette** :
  - JSON-LD promis par D07, absent jusque-là : ajouté aux leçons et aux fiches voyageur (testé) ;
  - leçon allemande trop large à 320 px : une valeur de règle écrite en toutes lettres ne passait pas à la ligne (corrigé) ;
  - `make help` ne listait ni `make e2e` ni `make dev` (corrigé) ;
  - premières mesures de budgets faussées par le service worker, qui servait les fichiers depuis son cache (bloqué pendant la mesure).
- `make check` : 354 tests, sans avertissement. `make e2e` : 223 tests (Chromium, Firefox, WebKit, publicité, limites, budgets).

### Ce qui manque ou reste partiel

Le détail est dans `RECETTE.md`. Les points principaux :

- **Non conformes** : N02 (aucune version facile à lire des fiches voyageur), N04 (charge locale saturée vers 130 requêtes par seconde), volumes de contenu V1 (7 leçons, 166 questions, 8 scènes, contre des centaines attendues).
- **Hors du code** : AIPD, audit d'accessibilité, test d'intrusion, tests utilisateurs, supervision externe, hébergement, contrats.
- **Partiels** : audio des leçons par synthèse vocale, âges de l'accord parental non sourcés pour trois pays, plateforme de consentement non choisie, panneau de vitesse non rendu dans les scènes, navigateurs testés dans les versions de Playwright seulement, OpenID Connect absent (D07), environnements de recette et de préproduction inexistants, ajout d'un pays qui demande une ligne de code.
- **Marges faibles** : CLS de 0,071 à 0,087 sur les leçons et la page du compte (seuil 0,1).
- **Non relancé** : `make scenes` (vérifié en phase 4, environ 15 minutes de rendu).

## Phase 8 – Exploitation

### Ce qui marche (vérifié)

- **Condition de fin** : `make restore-test` arrête l'application, fait une sauvegarde chiffrée vers le stockage S3 local, vérifie que le fichier stocké est illisible sans la clé, restaure dans une base à part, compare les 28 tables une à une (nombre de lignes et somme de contrôle du contenu), remplace la base en service, compare de nouveau, redémarre et contrôle la santé : identiques. Ajouté à l'intégration continue.
- **Répétition de la production** (`make rehearsal`, en local, HTTPS par le certificat local de Caddy) : premier déploiement, en-têtes de sécurité en HTTPS (HSTS, CSP avec `upgrade-insecure-requests`, redirection HTTP → HTTPS) ; une version qui ne démarre pas est refusée et la précédente reste servie ; déploiement suivant précédé d'une sauvegarde ; retour arrière manuel ; restauration avec la clé privée apportée, puis remplacement ; contrôles internes. Tout ce que la répétition crée est retiré à la fin.
- **Image de production** : sans npm ni code source, utilisateur non root, code en lecture seule, disque en lecture seule en production, aucune capacité Linux ; version (commit) gravée dans l'image et renvoyée par `/api/health` (D78).
- **Déploiement** (`ops/deploy.sh`) : images construites depuis le commit, sauvegarde, migrations, remplacement du conteneur, contrôle de santé et de la version servie, retour automatique en cas d'échec ; `--rollback` ; un seul déploiement à la fois (D83).
- **Sauvegarde** : horaire (minuteur systemd), chiffrée par age avec la clé publique seulement, envoyée par rclone vers tout stockage compatible S3, 30 jours de conservation, jamais la dernière retirée. Restauration en deux temps, sans suppression (D81, D82). MinIO n'étant plus publié en image, le stockage local est `rclone serve s3`.
- **Serveur** : `ops/install-server.sh`, rejouable (mises à jour de sécurité automatiques, pare-feu, SSH par clé avec garde contre le verrouillage, fail2ban, Docker officiel, journaux limités, compte d'exploitation, minuteurs de sauvegarde, de purge et de contrôle). Vérifié par shellcheck, **pas exécuté sur un VPS** (voir plus bas).
- **En-têtes de sécurité** : CSP avec un nonce par page, sans `eval`, tiers fermés tant que la publicité est coupée et toujours sur l'examen blanc et le back-office ; `nosniff`, `DENY`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy` ; HSTS en production (D79). Testé de bout en bout : un nonce différent par page, porté par tous les scripts, aucune violation de CSP sur huit parcours.
- **Limitation de débit** par adresse IP (connexion, écritures, lectures), 429 avec `Retry-After` ; une adresse forgée dans `X-Forwarded-For` ne contourne rien (testé) (D80).
- **Journaux** JSON, adresses IP tronquées, jetons retirés, rotation ; **supervision** interne toutes les 5 minutes avec alerte vers un webhook facultatif (D84).
- **Documentation** : `docs/EXPLOITATION.md` (installation, mise à jour, sauvegarde, restauration, supervision, journaux, sécurité, incident, changement d'hébergeur, test de charge).
- **Défauts trouvés et corrigés en route** : depuis l'identifiant de déploiement, les fichiers statiques portent `?dpl=<version>` et le hors ligne ne les retrouvait plus (service worker corrigé) ; Zod testait `eval`, bloqué par la CSP (réglé en `jitless`) ; à 1 200 lectures par minute, les préchargements de Next.js faisaient déjà bloquer un seul navigateur rapide (limites relevées) ; Docker Compose laissait les variables du shell écraser celles de `.env` (`ops/dc.sh` lance Compose dans un environnement vide).
- `make check` : 341 tests, sans avertissement. `make e2e` : 151 tests.

### Test de charge (local, ne vérifie pas N04)

Poste de développement (WSL, 16 processeurs logiques, 7 Go), injecteur k6 et pile Docker sur la même machine, une instance de l'application. Scénario pessimiste : chaque candidat recharge la page de l'examen **et** le module hors ligne complet de son pays toutes les 3 à 7 s.

| Candidats simultanés | Requêtes par seconde | API p95 | Page p95 | Erreurs |
| -------------------- | -------------------- | ------- | -------- | ------- |
| 100                  | 34                   | 31 ms   | 34 ms    | 0 %     |
| 1 000                | 131                  | 8,3 s   | 7,4 s    | 0 %     |

L'instance sature vers 130 requêtes par seconde avec ce mélange (environ 74 Ko par passage, page et module, lus en base à chaque appel, sans cache). **N04 (5 000 examens, API ≤ 500 ms au 95e centile) n'est pas tenu en l'état** et ne peut de toute façon être mesuré que sur l'infrastructure de production. Pistes avant l'ouverture : mettre en cache le module par pays et langue, un scénario réaliste (une page par examen, puis les réponses), plusieurs instances derrière Caddy (compteur de limitation partagé).

### Ce qui manque ou reste partiel

- **Rien n'est installé sur un serveur réel** : ni VPS, ni domaine, ni stockage S3, ni SMTP, ni supervision externe ne sont choisis (`A_VALIDER.md`). `install-server.sh` n'a été vérifié que par shellcheck ; le reste de la chaîne est répété en local.
- **Supervision externe (N05)** et canal d'alerte : à choisir ; seule la partie interne existe.
- **Une seule instance** : limitation de débit en mémoire, clé des Server Actions propre à chaque construction, coupure de quelques secondes absorbée par Caddy pendant un déploiement.
- **Base** : l'application utilise le compte propriétaire de la base ; un rôle aux droits réduits reste à créer.
- **Back-office** : même session que les apprenants (clé d'accès et session courte à décider).
- **N07** : aucun test d'intrusion ; ASVS niveau 2 non vérifié.
- **Journaux** : conservation de quelques jours seulement (rotation locale), pas de centralisation.

## Phase 7 – Publicité

### Ce qui marche (vérifié)

- **Condition de fin** : les tests d'interdiction passent sans identifiant réel, avec une plateforme de consentement et un script AdSense factices servis par Playwright (D77) : aucune requête publicitaire avant le choix ni après un refus, aucune depuis les 16 pages interdites (leçons, examen blanc, scènes, entraînement, révision, positionnement, progression, compte, accord parental, comparaison…), aucune pour un mineur déclaré, aucune quand l'interrupteur est coupé. Toute autre requête vers l'extérieur est bloquée et comptée. Couverture de `publicite` ≥ 80 % (seuil ajouté dans `vitest.config.mts`).
- **F37** Interrupteur général et emplacements par type de page, pays et langue dans `/admin/ads` (administrateur), appliqués dès la page suivante, sans nouvelle mise en ligne. Le réglage le plus précis l'emporte et peut couper le général (D72, D73).
- **F38** Annonces toujours non personnalisées (`requestNonPersonalizedAds=1`, vérifié dans le test), choisies par Google selon la page.
- **F39** Consentement lu auprès d'une plateforme certifiée par l'interface IAB TCF v2.2, sans plateforme écrite par le projet ; refus = aucune requête, service complet ; « Gérer mes choix publicitaires » rouvre la plateforme (D74).
- **F40** Mineur déclaré : aucune annonce, aucune plateforme chargée. Âge inconnu ou visiteur sans compte : signal `data-tag-for-age-treatment="1"` (nom actuel vérifié dans l'aide AdSense, D75) ; adulte déclaré : `"0"`.
- **F41** Catégories exclues du cahier en liste de référence ; lien « Signaler cette annonce » sous chaque annonce, formulaire sans compte en six langues, signalements lus dans le back-office (D76).
- **N14** Annonce marquée « Publicité » dans la langue de la page, dans un cadre de taille fixe placé après le contenu. Décalage visuel mesuré (CLS ≤ 0,1) à 360 et 1440 px, avec et sans bloqueur ; avec un bloqueur, la page reste complète.
- Écrans de l'annonce (fiche voyageur, accueil), du signalement d'annonce et de `/admin/ads` : 360 et 1440 px, clair et sombre, sans violation axe-core (le contenu de l'annonce, fourni par Google, est exclu de l'analyse) ; captures relues.
- `make check` : 317 tests, sans avertissement. `make e2e` : 139 tests.

### Ce qui manque ou reste partiel

- **Aucune annonce réelle** : pas de compte AdSense ni de plateforme de consentement choisie (`A_VALIDER.md`) ; le chemin réel n'est testé qu'avec des scripts factices. La commande qui rouvre le choix (`displayConsentUi`) dépend de la plateforme retenue.
- **Catégories exclues** : le site ne voit pas les annonces ; le blocage se règle dans le compte AdSense. La liste du back-office est une référence, pas un filtre.
- **Emplacements** : un seul posé par page (en fin de contenu, pour ne rien déplacer) ; deuxième emplacement de la fiche voyageur et des panneaux prévu dans les règles mais non placé ; « résultats d'une série » sans publicité en V1.
- **Seuils N01 et N03 avec publicité** (budgets de poids et de vitesse) : non mesurés, phase 9.
- **Annonces sans traceur** (vente directe, F42) : V2 ; un refus laisse donc l'emplacement vide.
- **CSP** : les en-têtes de sécurité qui autoriseront le domaine AdSense et la plateforme viendront en phase 8 (fait : D79).

## Phase 6 – Back-office

### Ce qui marche (vérifié)

- **Condition de fin** : un cycle complet est testé avec chaque rôle, en intégration (services, base de test) et de bout en bout (écrans, Chromium). L'administrateur attribue les rôles ; la rédaction écrit et envoie, sans pouvoir valider ; l'expert du pays valide et publie ; le traducteur traduit en allemand ; le relecteur de la langue relit, sans pouvoir valider ni publier ; l'expert valide puis publie la traduction, qui s'affiche au visiteur. Un compte sans rôle n'entre pas. Personne ne valide son propre texte, et qui a relu une traduction ne peut pas aussi la valider (testé).
- **F22** Rôles par pays (rédaction, expertise ; « tronc commun » pour les contenus communs) et par langue (traduction, relecture), administration des rôles sans droit éditorial (D64, D65). Premier administrateur : `make admin EMAIL=…` ; les rôles se donnent à des comptes existants. Droits revérifiés dans chaque action du serveur ; en-tête Origin exigé (D70).
- **F20, F21** Écran des règles d'un pays : toutes les versions datées avec valeur, période, source et auteur ; programmation d'un changement (valeur, date d'entrée en vigueur, source officielle en https, référence, date de consultation), qui liste aussitôt les contenus touchés ; validation par un autre expert du pays ; une version sans valeur sourcée ne peut pas être validée ; retirer une version programmée rouvre la précédente (D67).
- **F23** Une traduction dont le texte source a changé est marquée « périmée » ; elle ne peut être ni envoyée, ni validée, ni publiée avant d'être refaite. Une traduction n'est publiée qu'après sa source.
- **F24** Aucune version n'est modifiée ; chaque langue garde toutes ses versions, avec date et auteur. Restaurer copie une ancienne version dans un nouveau brouillon ; la version publiée reste en ligne jusqu'à la publication suivante. Journal de chaque acte (`editorial_events`), affiché sur la fiche du contenu.
- **XLIFF 2.0** (C5) Export d'un pays d'une langue vers une autre, import d'un fichier rempli par un outil de traduction : un brouillon par contenu, refus contenu par contenu (texte manquant, règle citée changée, langue non couverte par le rôle), traduction d'une source plus ancienne marquée périmée (D68). Aller-retour testé de bout en bout.
- **F25** Lien « Signaler une erreur sur cette page » en bas de chaque page publique, dans les six langues ; formulaire sans compte ni adresse ; jeton de suivi montré une fois ; réponse publique de l'équipe visible avec ce lien. 5 signalements par heure et par source, 200 par heure en tout ; l'adresse IP n'est jamais gardée, seulement une empreinte salée effacée après un jour (D69). API : `POST /api/v1/reports`, `GET /api/v1/reports/{token}`, décrites dans OpenAPI.
- **Corrections trouvées en route** : programmer un changement de règle retirait de la production une traduction publiée (comportement de la phase 2, corrigé, D67) ; `make seed` aurait recouvert un texte retravaillé dans le back-office par celui du fichier (corrigé, D66).
- Écrans du back-office (à faire, contenus, fiche, édition, règles, traductions, signalements, rôles) et du signalement (formulaire et suivi en allemand) : 360 et 1440 px, clair et sombre, sans violation axe-core, sans défilement horizontal, cibles ≥ 44 px ; captures relues.
- `make check` : 295 tests, sans avertissement. `make e2e` : 131 tests.

### Ce qui manque ou reste partiel

- **Structure des contenus** : le back-office modifie les textes un par un ; ajouter une section, une réponse ou une image, ou changer les règles citées, passe encore par les fichiers YAML. Pas de création de contenu depuis le back-office.
- **Back-office en français seulement** (CLAUDE.md) : les captures sont en français, pas en allemand ; seules les pages publiques du signalement sont testées en allemand.
- **Formulaire de signalement** : il demande JavaScript (les formulaires du back-office fonctionnent sans).
- **Limitation de débit** : en base, par empreinte d'adresse ; la limitation générale par adresse IP au frontal viendra en phase 8 (fait dans l'application : D80). Les signalements ne sont pas notifiés par courriel aux équipes.
- **Accès éditorial** : même session de 30 jours que les apprenants ; clé d'accès obligatoire et session courte à décider avant la production (`A_VALIDER.md`).
- **Volume** : le tableau « À faire » lit tous les contenus à chaque affichage ; suffisant pour la démonstration, à paginer avant 27 pays.
- **XLIFF** : les groupes (`<group>`) et les balises en ligne ne sont pas lus ; les placeholders `{{rule:…}}` restent du texte.
- **Test de bout en bout et base de développement** : il travaille sur la leçon « alcohol » (France) et la remet en état (source restaurée, traduction allemande retirée) ; chaque passage ajoute des versions à son historique. La session de `admin@demo.test` est gardée dans `.playwright-auth/` (non versionné) pour respecter la limite de 5 liens par heure.

## Phase 5 – Comptes et hors ligne

### Ce qui marche (vérifié)

- **Condition de fin** : export, suppression, accord parental et usage hors ligne passent de bout en bout dans Chromium (`tests/e2e/accounts.spec.ts`, `tests/e2e/offline.spec.ts`), courriels lus dans Mailpit.
- **F12** Compte sans mot de passe, avec une adresse ou une clé d'accès, plus un pays de résidence et une tranche d'âge (« ne pas le dire » possible). Lien de connexion par courriel (15 minutes, usage unique, 5 par heure, même réponse que l'adresse existe ou non) ; clés d'accès WebAuthn (création sans adresse, ajout, retrait, connexion), testées avec l'authentificateur virtuel de Chromium. Session en cookie HttpOnly, en-tête Origin vérifié (D54, D55).
- **F13** Âge de l'accord parental selon le pays de résidence : France 15 ans et Espagne 14 ans, sourcés ; 16 ans ailleurs, faute de source ouverte (`content/consent-ages.yaml`, `A_VALIDER.md`). Avant l'accord, le compte ne garde aucune progression (403). Le parent reçoit un lien de 7 jours, voit ce que le compte garde, accepte (le compte s'ouvre) ou refuse (suppression immédiate). Testé avec un enfant en France (accord) et en Espagne (refus).
- **F14** Indicateur de préparation avec son mode de calcul affiché (D60), en tête de la page de progression, indépendant des éléments de jeu. Progression, carnet de révision, résultats d'examen blanc et réglages synchronisés avec le compte, par fusion sans perte (D59) : testé avec deux navigateurs.
- **F15** Export JSON lisible de toutes les données (sans jeton ni clé publique) et suppression immédiate, sans assistance. Purge des comptes inactifs : préavis 30 jours avant 24 mois, puis suppression (`make purge`, D61), testée en intégration avec une horloge fixée.
- **F08** Module hors ligne par pays et par langue (`/{langue}/{pays}/offline`) : pages, scripts, styles, images, fichiers des scènes et vidéos (12,1 Mo pour la France en WebM), service worker et Cache API, liste dans IndexedDB. Réseau coupé : leçon, entraînement corrigé et enregistré, scène vidéo jusqu'à la décision ; une page hors module affiche une page « Pas de connexion » en six langues.
- **API REST** documentée : `/api/v1/openapi.json`, OpenAPI 3.1 généré depuis les schémas Zod ; un test vérifie que chaque route est décrite (D63).
- Écrans du compte, de la clé d'accès, du hors ligne et de l'accord parental : 360 et 1440 px, clair et sombre, textes allemands, sans violation axe-core ; captures relues et corrigées (lien trop petit sous la progression, « Mein Konto » sur deux lignes, bouton de synchronisation inutile avant l'accord).
- `make check` : 241 tests, sans avertissement. `make e2e` : 129 tests.

### Ce qui manque ou reste partiel

- **Courriels réels** : aucun ; Mailpit retient tout en développement. Le prestataire SMTP de production reste à choisir (`A_VALIDER.md`).
- **Purge** : la commande existe, sa planification quotidienne sur le serveur viendra en phase 8 (fait : minuteur `code-route-purge`).
- **Âge de l'accord** : Allemagne, Italie, Pays-Bas et les 22 autres États à 16 ans par défaut, à vérifier. Le choix « ne pas le dire » est à confirmer par l'AIPD (D57).
- **Hors ligne** : testé dans Chromium seulement (Firefox et WebKit en phase 9). Une page gardée hors ligne a le thème choisi au moment du téléchargement. Pas de limite de taille ni d'alerte de stockage plein. Le module se met à jour à la demande, ou page par page quand elle est revue en ligne.
- **Synchronisation** : un carnet de révision dont l'historique a dépassé 3 000 réponses peut perdre une carte (la fusion garde alors la copie la plus prudente).
- **Couverture** : pas de seuil sur `comptes` (le prompt n'en exige que sur `regles`, `examens`, `publicite`) ; la logique pure de `comptes` est entièrement testée, l'interface l'est de bout en bout.
- **Limitation de débit** : par adresse (liens, demandes d'accord) seulement ; par adresse IP en phase 8 (fait : D80).
- **Téléchargements en test local** : Chromium annule les téléchargements écrits sur le disque Windows monté dans WSL ; ils sont écrits dans le dossier temporaire du conteneur (`playwright.config.ts`).

## Phase 4 – Simulation et jeu

### Ce qui marche (vérifié)

- **Condition de fin** : les 8 scènes (4 du tronc commun, 2 France, 2 Allemagne) se jouent au clavier (touches 1 à 4, Échap), au toucher (cibles ≥ 44 px, testé en 360 px tactile) et en version texte, avec lecture par la synthèse vocale de l'appareil. Tests de bout en bout dans `tests/e2e/scenes.spec.ts`.
- **F28** Format déclaratif validé par un schéma Zod : décor, météo, heure, usagers, signalisation, moment de décision, choix, conséquences, règle liée, version texte. Chargé depuis `content/scenes/*.yaml` (migration 0003, table `scenes`), textes versionnés en brouillon, règles citées par leur clé ; une scène nationale sans règle ni source est refusée.
- **F29** Déroulé : approche, arrêt sur la décision, conséquence, explication de la règle, revue au ralenti (vitesse 0,5) ou sous un autre angle (piéton ou vue de dessus).
- **F30** Rendu précalculé hors ligne : `make scenes` (Three.js dans Chromium sans écran, WebGL logiciel, puis ffmpeg), WebM VP9 et MP4 H.264, affiche et `manifest.json`. Matériaux physiques, ombres, ciel physique, brouillard, pluie, chaussée mouillée avec reflets, gerbes d'eau, nuit avec phares et réverbères. Tout est créé par code. Format décrit pour un studio dans `docs/SCENES.md`.
- **N13** Budget de 8 Mo par scène, tous fichiers compris : vérifié à l'encodage (échelle de qualité automatique) et par un test d'intégration. Tailles mesurées : voir le bilan.
- **F34** Aucune collision montrée : un test mesure l'écart entre les emprises au sol de chaque usager, pour chaque choix (bonne décision ≥ 1 m, aucun choix sous 0,3 m). Il a révélé et fait corriger un chevauchement et un arrêt au-delà de la ligne de stop. Un second test vérifie qu'au moment de décider, un usager est dans le champ du conducteur ; la revue des captures avait montré deux scènes où le danger restait hors champ (corrigées). L'occultation par un bâtiment ou une voiture garée n'est pas calculée : elle se vérifie à l'œil sur l'affiche (make scenes-preview).
- **F33** Modes Découverte (sans limite), Défi (10 s pour décider, temps écoulé = sans réponse) et Examen (toutes les scènes, correction à la fin, ni point ni son ; temps par scène tiré du format sourcé du pays, sinon pas de minuterie).
- **F31, F32** Carte des huit thèmes (une étape s'ouvre à 80 % de maîtrise de la précédente), points (maîtrise et régularité, jamais la vitesse), niveaux, badges. Jeu, sons et animations se désactivent séparément. Ni monnaie virtuelle ni pénalité d'absence. L'entraînement, la révision, le positionnement et les scènes alimentent la progression ; l'examen blanc compte pour la maîtrise, sans point. Logique pure testée.
- Pendant une scène, seuls restent la route, la question, le temps éventuel, le bouton Quitter et la mention de démonstration.
- **Tailles mesurées** (meilleure qualité de l'échelle pour les huit) : passage piéton 2,90 Mo, cycliste 3,75 Mo, brouillard 1,38 Mo, ballon de nuit sous la pluie 6,34 Mo, stop 2,16 Mo, autoroute sous la pluie 7,11 Mo, priorité à droite 1,81 Mo, virage à droite 3,31 Mo ; 30 Mo au total.
- `make check` : 191 tests, sans avertissement (couverture de `regles` et `examens` ≥ 80 % ; couverture globale 76,8 %, sans seuil sur `simulation`). `make e2e` : 110 tests, dont les écrans des scènes et de la progression à 360 et 1440 px en thèmes clair et sombre, sans violation axe-core ; captures relues.

### Ce qui manque ou reste partiel

- **Réalisme** : modèles simples créés par code (silhouettes sans visage, voitures sans marque ni intérieur, planche de bord sombre). Un studio peut remplacer les rendus (`docs/SCENES.md`).
- **Panneau de vitesse** : prévu dans le format (chiffre tiré de la règle), pas encore dessiné par le rendu, qui le refuse. Aucune scène n'en contient.
- **Textes des scènes** : tronc commun en français et en anglais, scènes allemandes en allemand et en anglais ; les autres langues s'affichent en anglais.
- **Audio** : synthèse vocale de l'appareil, pas d'enregistrement ; les vidéos n'ont pas de son.
- **Délai du mode Examen** : la France et l'Allemagne n'ont pas de durée sourcée, donc pas de minuterie en mode Examen pour elles.
- **Progression** dans le navigateur seulement, jusqu'aux comptes (résolu en phase 5).
- **Rendus versionnés dans git** (D47) : à revoir (Git LFS ou stockage objet) avant d'ajouter beaucoup de scènes.
- Le rendu complet prend environ 15 minutes sur ce poste (WebGL logiciel) ; il n'est pas relancé en CI.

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
- **OpenAPI** : aucune route métier V1 n'existait encore (l'API publique des règles est F27, en V2, décision D34). Faite en phase 5 (D63).
- **Héritées de la phase 1** : Chromium seul testé (Firefox et WebKit en phase 9) ; budgets de performance non mesurés en CI (phase 9) ; fichier `LICENSE` absent ; avertissements tiers à l'installation (`npm ci`) ; paquet `docker-buildx` absent de ce poste ; 4 vulnérabilités modérées dans drizzle-kit (outil de développement, [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99)).

## Phase 1 – Socle

- Pile complète par `make up`, six langues, URL stables avec hreflang, thèmes, bandeau de démonstration, arrêt clair si une variable d'environnement manque.
- Intégration continue verte sur GitHub le 2026-12-21 ([run 50921344637](https://github.com/mabetuin/Code/actions/runs/50921344637)).

## TODO ouverts

Aucun `TODO` dans le code.
