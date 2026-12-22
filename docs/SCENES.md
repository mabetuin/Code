# Scènes 3D : format et rendu

Ce document décrit le format des scènes. Un studio 3D peut remplacer les rendus sans toucher au code.

Une scène est une situation de conduite. Elle se déroule en plusieurs temps :

1. La voiture approche.
2. La scène s'arrête au moment de décider.
3. L'apprenant choisit.
4. La scène montre la conséquence de son choix.
5. Elle explique la règle.
6. L'apprenant peut revoir la scène au ralenti ou sous un autre angle (celui du piéton, ou une vue de dessus).

Le serveur ne calcule aucune 3D. Les vidéos sont précalculées hors ligne, puis servies comme fichiers statiques.

## 1. Où se trouvent les fichiers

| Élément                     | Emplacement                                   | Rôle                                        |
| --------------------------- | --------------------------------------------- | ------------------------------------------- |
| Définition et textes        | `content/scenes/<fichier>.yaml`               | Source, validée au chargement (`make seed`) |
| Schéma de la définition     | `src/domains/simulation/domain/scene.ts`      | Zod, testé                                  |
| Mouvement (fonctions pures) | `src/domains/simulation/domain/kinematics.ts` | Partagé par le rendu et les tests           |
| Outil de rendu              | `tools/scene-renderer/`                       | Three.js, Playwright, ffmpeg                |
| Rendus                      | `public/scenes/<pays ou common>/<slug>/`      | Vidéos, affiche, `manifest.json`            |
| Schéma du manifeste         | `src/domains/simulation/domain/manifest.ts`   | Lu par le lecteur et par les tests          |

## 2. Fichier de scène (`content/scenes/*.yaml`)

```yaml
slug: stop-sign # identifiant, unique par pays
country: fr # null pour le tronc commun
theme: traffic # un des huit thèmes
sourceLocale: fr # langue source des textes
position: 1 # ordre d'affichage
sources: # textes officiels, en plus des règles citées
  - { url: "https://…", ref: "…" }
definition: { … } # partie sans langue, voir section 3
texts: # une entrée par langue, statut brouillon
  fr:
    title: …
    situation: … # version texte de l'approche, lue par la synthèse vocale
    question: …
    choices: { <id>: … } # exactement les identifiants de definition.choices
    consequences: { <id>: … }
    explanation: … # cite les règles par {{rule:clé}}, jamais par leur valeur
```

### Règles appliquées au chargement

Au chargement, la scène est refusée dans les cas suivants :

- La définition ne respecte pas le schéma.
- Un texte ne couvre pas exactement tous les choix.
- Une traduction ne cite pas les mêmes règles que la source.
- Une scène du tronc commun cite une règle nationale.
- Une scène nationale ne cite ni règle ni source.

### Panneaux de vitesse

Un panneau de vitesse porte une `ruleKey` : son chiffre vient de la règle (règle n° 5).

Le rendu actuel ne sait pas encore dessiner ce chiffre. Il refuse donc ce type de panneau avec un message clair. Aucune des huit scènes n'en contient.

## 3. Définition (`definition`)

### Repère

- L'unité est le mètre.
- L'axe x va vers la droite.
- L'axe z va vers l'observateur.
- La voiture de l'apprenant (`ego`) roule vers les z négatifs, sur la voie de droite (x = 1,75).
- Une route transversale, si elle existe, est centrée en z = `junctionZ`.

### Champs

| Champ               | Contenu                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `environment`       | `urban`, `rural` ou `motorway`                                                                                           |
| `lanesPerDirection` | 1 à 3 (autoroute : 2)                                                                                                    |
| `cycleLane`         | ville seulement : piste cyclable rouge à droite, à la place du stationnement                                             |
| `time`              | `day`, `dusk` ou `night`                                                                                                 |
| `weather`           | `clear`, `rain` ou `fog`                                                                                                 |
| `egoSpeedKmh`       | vitesse de la situation, en km/h. C'est un réglage du scénario, pas une règle                                            |
| `decisionAt`        | moment de la décision, en secondes                                                                                       |
| `ego`, `actors[]`   | usagers : `id`, `type` (`car`, `truck`, `pedestrian`, `child`, `cyclist`, `ball`), `color`, `path`, `keys`               |
| `parked[]`          | voitures garées : `x`, `z`, `color`                                                                                      |
| `signs[]`           | `kind` (`stop`, `give-way`, `speed-limit`, `no-overtaking`, `priority-road`, `pedestrian-crossing`), `x`, `z`, `ruleKey` |
| `markings[]`        | `zebra`, `stop-line` ou `give-way-line`, à la position `z`                                                               |
| `choices[]`         | 2 à 4 choix, voir ci-dessous                                                                                             |
| `altCamera`         | `kind` (`pedestrian` ou `aerial`), `position`, `lookAt`, `follow`                                                        |

Avec `follow: true`, la position et la cible de `altCamera` sont relatives à la voiture de l'apprenant.

### Description d'un choix

| Champ      | Contenu                                                    |
| ---------- | ---------------------------------------------------------- |
| `id`       | identifiant du choix                                       |
| `correct`  | vrai pour la bonne décision                                |
| `duration` | durée de la conséquence, au plus 6 secondes                |
| `ego`      | images clés de la voiture de l'apprenant après la décision |
| `actors`   | images clés d'autres usagers, par identifiant              |

### Mouvement

Le trajet (`path`) d'un usager est une ligne brisée de points `[x, z]`.

Le mouvement est donné par des images clés `[t, s]`. Chacune associe un temps t, en secondes, à une distance s parcourue le long du trajet, en mètres. Entre deux images clés, le mouvement est interpolé linéairement.

Après la décision, les images clés d'un choix remplacent celles de l'approche.

L'orientation et les animations se déduisent du mouvement :

- L'orientation suit le trajet, lissé sur 3,6 m.
- Les roues, les jambes et les pédales suivent la distance parcourue.
- Les feux stop s'allument quand l'usager ralentit ou reste arrêté.

### Sécurité du scénario (test automatique)

Le test mesure la distance entre les emprises au sol des véhicules. Il ne se contente pas de la distance entre leurs centres.

Les emprises utilisées sont les suivantes :

| Usager   | Emprise       |
| -------- | ------------- |
| Voiture  | 1,85 × 4,45 m |
| Camion   | 2,5 × 11 m    |
| Piéton   | 0,5 × 0,4 m   |
| Enfant   | 0,4 × 0,3 m   |
| Cycliste | 0,6 × 1,8 m   |

Le test vérifie deux seuils :

- La bonne décision garde au moins 1 m d'écart avec chaque usager.
- Aucun choix ne montre de contact : l'écart reste supérieur à 0,3 m.

Les accidents sont donc évoqués sans image choquante (F34).

Un second test vérifie qu'au moment de décider, au moins un usager se trouve dans le champ de la caméra conducteur (±33° autour de l'axe de la route, à moins de 120 m). Il ne calcule pas l'occultation par un bâtiment ou une voiture garée : regardez l'affiche avec `make scenes-preview`.

## 4. Rendus et manifeste (`public/scenes/<pays|common>/<slug>/`)

Chaque scène contient les fichiers suivants :

| Fichier                         | Contenu                                             |
| ------------------------------- | --------------------------------------------------- |
| `approach.webm`, `approach.mp4` | approche, vue conducteur, de 0 à `decisionAt`       |
| `<choix>.consequence.webm/.mp4` | conséquence de chaque choix, vue conducteur         |
| `<choix>.alt.webm/.mp4`         | autre angle, de `decisionAt` − 2,5 s à la fin       |
| `poster.jpg`                    | image au moment de la décision                      |
| `manifest.json`                 | description des fichiers, voir le schéma ci-dessous |

Format du manifeste :

```json
{
  "format": 1,
  "slug": "stop-sign",
  "country": "fr",
  "width": 854,
  "height": 480,
  "fps": 24,
  "decisionAt": 3,
  "poster": "poster.jpg",
  "approach": {
    "webm": "approach.webm",
    "mp4": "approach.mp4",
    "start": 0,
    "duration": 3
  },
  "choices": {
    "stop-line": {
      "consequence": { "webm": "…", "mp4": "…", "start": 3, "duration": 5 },
      "alt": { "webm": "…", "mp4": "…", "start": 0.5, "duration": 7.5 }
    }
  }
}
```

### Ce qu'un studio doit respecter

- Garder le même manifeste. Les noms de fichiers, la résolution et la cadence peuvent changer.
- Fournir les deux formats vidéo, WebM et MP4 (H.264).
- Ne mettre aucune piste son.
- Terminer la vidéo d'approche sur l'image du moment de décision : le lecteur s'y arrête.
- Respecter le budget de **8 Mo au plus par scène**, tous fichiers compris (N13). Un test le vérifie.
- N'utiliser que des visuels originaux, puis les inscrire dans `docs/LICENCES.md`.
- Ne montrer aucune image choquante.

## 5. Produire les rendus

```bash
make scenes                         # les huit scènes, environ 2 min chacune
make scenes SCENES="stop-sign"      # une seule
make scenes-preview                 # affiche et une image par angle, dans .scene-frames/
```

`make scenes` se déroule en trois étapes :

1. **Empaquetage.** esbuild empaquette `tools/scene-renderer` dans `.scene-build/`.
2. **Rendu.** Le conteneur Playwright officiel lance Chromium sans écran, avec WebGL logiciel (SwiftShader). Il produit des images JPEG dans `.scene-frames/`.
3. **Encodage.** ffmpeg, sur la machine, encode les images en VP9 et H.264, puis écrit `manifest.json`. La commande échoue si une scène dépasse le budget.

ffmpeg doit être installé (`sudo apt install ffmpeg`).

### Ce que montre le rendu

Tout est créé par code, sans modèle ni texture externe :

- **Matériaux.** Matériaux physiques : vernis des carrosseries, vitres, asphalte avec rugosité variable.
- **Lumière et ciel.** Ciel physique et éclairage d'environnement.
- **Ombres.** Ombres portées.
- **Météo.** Brouillard exponentiel, pluie (traits animés), chaussée mouillée avec reflets et flaques, gerbes d'eau derrière les camions.
- **Nuit.** Phares, réverbères et fenêtres éclairées.
- **Décor.** Façades, arbres, balises et glissières.

### Rendu déterministe

Le hasard est tiré d'une graine fixe : deux rendus successifs donnent les mêmes images.

### Limites connues

- Les modèles restent simples : pas de visage, pas de vêtements détaillés, pas d'intérieur de voiture (une planche de bord sombre en tient lieu).
- Le panneau de vitesse n'est pas encore rendu.
- Le rendu logiciel prend environ 140 ms par image en 854 × 480.
