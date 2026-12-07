# Forge Chorée

Application web à page unique pour écrire un projet chorégraphique de sabre laser (SL) dans le cadre de la pratique FFE. Chaque ligne associe un attaquant à un mouvement de main et/ou de pieds, un détail libre et, si besoin, un défenseur avec sa réaction. Les propositions d’autocomplétion aident à la saisie sans imposer les noms du lexique.

## Utiliser l’éditeur

- Le bouton **Vue Représentation**, à côté de la visite guidée, ouvre une lecture seule du projet. Son chronomètre suit les horaires des phrases et des temps chorégraphiques, répartit chaque phrase uniformément entre ses actions commencées et surligne l’action estimée. Le champ **Durée** sert au dépassement ; s’il est inutilisable, la fin de la chronologie sert de seuil. Le chrono est temporaire, revient en pause à l’éditeur et repart de zéro après une modification du projet.
- Le bouton **Comment ça marche ?** lance une visite guidée des principaux panneaux. Utilisez **Suivant** pour avancer, **Annuler** ou Échap pour quitter. Les textes des étapes se modifient dans `src/data/tutoriel.json`.
- Le tutoriel passe par les combattants, les assistants/figurants, les mouvements, le projet, les informations générales, les phrases, les temps chorégraphiques, les lignes, le brouillon local, l’import, le téléchargement et la Vue Représentation.
- L’équipe commence avec « Combattant A » et « Combattant B ». Chaque nom utilisé dans les actions possède une fiche FFE repliable avec prénom, nom, licence et statut de capitaine. Le nom d’action reste indépendant ; son renommage par Entrée ou perte de focus met à jour ses occurrences exactes dans les rôles Attaquant et Défenseur.
- Le panneau **Informations générales** contient le titre, le club, la durée, la durée d’opposition, l’intrigue et les musiques. La catégorie est calculée d’après les fiches FFE renseignées (Prénom, Nom, Licence ou Capitaine coché), et l’option Mouvement d’ensemble. Les fiches vides ne sont pas comptées, même si un nom de combattant est déclaré. Le bouton calculatrice à côté de la durée d’opposition additionne, au clic, les durées des phrases qui contiennent une ligne commencée. Les phrases vides sont ignorées ; la valeur calculée reste modifiable.
- Le panneau Assistants / Figurants permet d’ajouter des fiches avec prénom, nom, licence et rôle. Les assistants ne sont pas proposés dans les actions.
- Les mouvements `main` sont proposés dans le champ de main, les mouvements `pieds` dans celui de pieds. Les actions `combine` réunissent les deux et se choisissent dans le champ de main ; elles effacent le mouvement de pieds déjà saisi et masquent ce champ.
- Le défenseur est facultatif. Lorsqu’il est renseigné, les champs de réaction (« qui », mouvement de main, mouvement de pieds et détail libre) apparaissent. Les suggestions sont filtrées par catégorie comme pour l’attaquant ; une saisie libre reste possible. Le bouton `+` ajoute une ligne.
- Les lignes sont regroupées dans des **Phrases d’armes** (au moins une). Le panneau de chaque phrase reste à gauche de ses lignes ; faites glisser leur numéro pour réordonner ou changer de phrase. Les boutons fléchés permettent aussi de déplacer les lignes au clavier. Le bouton **Supprimer** dans l’encart retire la phrase et ses lignes ; les phrases suivantes avancent pour garder leur durée. Une confirmation apparaît si la phrase contient une action, et la dernière phrase ne peut pas être supprimée.
- Chaque phrase commence à la fin de la précédente (la première commence à `0.0`). Saisissez sa fin ; les fins suivantes avancent si nécessaire pour garder une chronologie valide. Une nouvelle phrase reprend la fin précédente. Les phrases vides restent dans l’éditeur, mais ne figurent pas dans l’export.
- **Télécharger le projet** ouvre trois formats : `.txt` pour les phrases et actions (une ligne commencée doit avoir un attaquant et au moins un mouvement), PDF ASL-FFE avec choix A4/A3 portrait ou paysage, et JSON Forge Chorégraphique pour reprendre le brouillon complet, y compris les champs incomplets. Le PDF inclut les informations générales, les participants et une ligne par échange.
- Les Temps chorégraphiques disposent d’une description libre des actions de l’intervalle. Elle est enregistrée avec le brouillon, affichée dans la Vue Représentation et ajoutée aux exports TXT, PDF et JSON. Elle ne crée pas de ligne d’action et ne compte pas dans la durée d’opposition.
- En catégorie **Kata**, l’export propose un **Bloc Kata (.json)** lorsque le projet contient une seule phrase. Un bloc importé s’ajoute après association de ses noms aux combattants. Ses actions sont verrouillées ; son timing, son déplacement et sa suppression restent possibles. Quitter la catégorie Kata demande confirmation et convertit définitivement les blocs en phrases modifiables.
- Le sélecteur à côté de chaque combattant permet de choisir la couleur de son nom dans le projet et dans la Vue Représentation. La couleur est conservée dans le brouillon et dans le JSON du projet.
- **Importer JSON** accepte les projets Forge Chorégraphique version 7 et migre les versions 1 à 6. Il accepte aussi les blocs Kata balisés, qui s’ajoutent au projet en catégorie Kata. La structure est vérifiée avant toute modification ; les fichiers dépassant 10 Mo ou les versions inconnues sont rejetés.

## Phrases et temps chorégraphiques

Le projet contient au moins une **Phrase d’armes**, qui regroupe les lignes d’action, et peut contenir autant de **Temps chorégraphiques** que nécessaire. Ces temps ont un début et une fin, sans ligne d’action, et ne comptent pas dans la durée d’opposition. Les deux types de sections se déplacent dans la chronologie ; leurs durées sont conservées et leurs noms se recalculent après déplacement. La suppression d’un temps non nul demande confirmation et décale la suite en préservant les durées. TXT et PDF suivent cet ordre ; le TXT accepte un projet composé uniquement de temps chorégraphiques.

## Lexique des mouvements et source FFE

Les décisions d’architecture et leurs compromis sont résumés dans [l’ADR 0001](./docs/adr/0001-architecture-forge-choree.md).

Le lexique est dans [`src/data/mouvements.json`](./src/data/mouvements.json). Chaque entrée contient `nom` (autocomplétion), `description` et `categorie` (`main`, `pieds` ou `combine`), avec éventuellement `caracteristiques` pour le détail libre et `cible` pour proposer des cibles aux mouvements éligibles. Les champs Cible de l’attaquant et du défenseur restent facultatifs et n’apparaissent que lorsque le mouvement associé fournit `cible`. Les détails de l’attaquant et la réaction du défenseur proposent les caractéristiques des mouvements saisis, limitées au segment entre virgules sous le curseur. Cliquez sur un mouvement pour lire sa description ; elle disparaît lorsque le pointeur quitte sa ligne. La liste reste unique ; les icônes de main et de chaussure identifient les catégories, et une action combinée affiche les deux. Les SVG sont dans `public/resources/icons/`.

Les mouvements FFE ajoutés proviennent du document de la Fédération française d’escrime, *Sabre Laser — Livret 1, Cahier technique*, version 02.7.2, décembre 2025 : positions et postures de garde, déplacements, techniques combinées et actions offensives (chapitres correspondants). Le fichier JSON sert d’aide à l’écriture et ne reprend pas exhaustivement le livret.

## Démarrer

Prérequis : Node.js 22.12+ et npm 10+.

```sh
npm ci
npm run dev
```

`npm test` lance Vitest ; `npm run build` vérifie TypeScript et crée `dist/` ; `npm run security:audit` contrôle les dépendances.

## Avec Docker

Avec Docker et le plugin Compose installés, lancez l’application compilée sur [http://localhost:8080](http://localhost:8080) :

```sh
docker compose up --build
```

Arrêtez le conteneur avec `Ctrl+C`, puis `docker compose down` si nécessaire.

Le brouillon, y compris les informations générales, les fiches des participants et les sections chronologiques, est enregistré dans le stockage local du navigateur. Les anciens brouillons sont migrés automatiquement vers le format courant. Les exports PDF et JSON incluent les informations générales, les participants et les temps chorégraphiques ; le texte conserve les sections et leurs actions. **Effacer le brouillon local** le supprime de cet appareil. Ce stockage n’est pas chiffré : ne saisissez pas de secrets. Avant une mise en ligne, appliquez les en-têtes décrits dans [SECURITY.md](./SECURITY.md).
