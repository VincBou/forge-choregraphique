# ADR 0001 — Architecture de Forge Chorée

- **Statut :** Accepté, rétrospectif
- **Référence :** application 0.7.1, JSON de projet v7, brouillon local v11, bloc Kata v6
- **Date de rédaction :** 2026-12-07

## Contexte

Forge Chorée est un éditeur léger de projets chorégraphiques de sabre laser dans le cadre FFE. Cet ADR récapitule les décisions visibles dans le dépôt et son historique. Il décrit l’architecture actuelle, pas une cible de refonte.

Les commits d’origine consignent les fonctionnalités livrées. Quand ils ne documentent pas la motivation, celle-ci est marquée comme **inférence** à partir de la conception actuelle.

## Décisions

### Application statique côté navigateur

L’application utilise React, TypeScript et Vite. L’éditeur, la validation des données, les exports et la Vue Représentation fonctionnent côté client. Le site de production est construit dans une étape Docker Node.js, puis servi par Nginx non privilégié (Dockerfile, nginx/default.conf, compose.yaml). Aucun serveur applicatif, compte ou API n’est requis.

**Motivation attestée :** le README présente une application web à page unique et le déploiement Docker ne sert que les fichiers générés. **Conséquence :** l’état collaboratif ou partagé entre navigateurs n’existe pas.

### Brouillon local et formats d’échange versionnés

Le navigateur conserve le projet dans localStorage. Les brouillons locaux évoluent par clés versionnées et migrations dans src/lib/project.ts. L’import et l’export complet utilisent l’enveloppe JSON forge-choregraphique, actuellement version 7. Le JSON Bloc Kata est un format distinct, actuellement version 6. Les exports TXT et PDF servent à consulter ou transmettre le rendu.

**Motivation attestée :** le README indique que le brouillon reste local et que JSON reprend le projet. **Conséquence :** le stockage n’est pas chiffré et n’est pas une sauvegarde indépendante du navigateur. Les limites de taille, la validation stricte et les garanties de migration sont précisées dans [SECURITY.md](../../SECURITY.md).

### Modèle du projet et règles métier FFE

Le projet contient des fiches de combattants et assistants, ainsi qu’une chronologie ordonnée de phrases d’armes et de temps chorégraphiques. Une phrase regroupe les lignes d’action. Un temps chorégraphique porte une description libre, sans ligne d’action. Le calcul du temps d’opposition ne compte que les phrases comportant une ligne commencée. La catégorie est calculée depuis les fiches FFE renseignées et l’option Mouvement d’ensemble.

Le nom employé dans une action reste distinct de l’identité FFE. Le renommage du combattant met à jour ses occurrences d’attaquant et de défenseur. Sa couleur identifie visuellement son nom dans l’éditeur et la Vue Représentation.

**Motivation attestée :** les décisions de regroupement, d’identités FFE et de calcul de catégorie sont consignées par les commits 988ea88, ba7207e, 9b07b51 et 8e42589. **Conséquence :** les exports et la Vue Représentation doivent respecter la même chronologie et les mêmes règles de calcul.

### Lexique embarqué, suggestions et saisie libre

src/data/mouvements.json fournit les mouvements et leurs catégories main, pieds ou combine, ainsi que les suggestions facultatives de caractéristiques et de cibles. Le lexique est chargé depuis les ressources locales. La saisie reste libre, car les suggestions assistent l’écriture sans imposer une entrée du lexique.

Les entrées issues du livret technique FFE sont identifiées dans le README. Les icônes SVG des catégories résident dans public/resources/icons/.

**Motivation attestée :** le README qualifie explicitement les suggestions d’aide à la saisie et reconnaît que le lexique n’est pas exhaustif. **Conséquence :** l’absence d’un mouvement dans le JSON ne doit pas interdire sa saisie.

### Représentation et exports

La Vue Représentation est une vue en lecture seule. Elle suit les temps déclarés. Dans une phrase, elle estime la ligne courante par progression linéaire entre ses bornes. Cette estimation n’observe pas le mouvement réel.

L’export PDF ASL-FFE est généré dans le navigateur et chargé à la demande depuis src/lib/pdf.ts, afin de séparer cette dépendance du chargement initial. TXT conserve une représentation textuelle des sections. Le JSON complet permet de reprendre les données structurées. En catégorie Kata, un bloc nommé s’exporte si le projet contient une seule phrase ; l’import ajoute une phrase après association explicite des combattants. Ses actions sont verrouillées jusqu’à une conversion confirmée quand le projet quitte Kata.

**Motivation attestée :** les commits faa8b54, 426a43e, fd7410d et b89a2bb enregistrent ces évolutions. **Conséquence :** les blocs Kata restent des sections du projet, et non des fichiers exécutables ou des remplacements de projet.

### Validation, sécurité et livraison

Les imports JSON sont bornés en taille et validés contre des schémas connus avant remplacement ou ajout. Les valeurs sont rendues comme texte. Le build configure une politique CSP et Nginx ajoute les en-têtes HTTP de sécurité (vite.config.ts, nginx/default.conf, SECURITY.md).

GitHub Actions exécute l’installation, le build et les tests. La publication Docker se déclenche sur les releases (.github/workflows/main.yaml, .github/workflows/dh_publisher.yaml).

**Motivation attestée :** les contrôles de validation et d’hébergement sont décrits dans SECURITY.md et l’automatisation est versionnée dans .github/workflows/. **Conséquence :** toute nouvelle source de données, ressource distante ou interprétation de contenu nécessite de réexaminer la CSP, la validation et la documentation de sécurité.

## Compromis et limites connus

- Le navigateur local simplifie l’usage sans compte, mais ne synchronise pas les appareils et ne chiffre pas le brouillon.
- Le temps d’action en Vue Représentation est estimé uniformément. Il ne reflète pas nécessairement la durée réelle de chaque échange.
- Le PDF reste généré côté client et sa dépendance produit un bundle séparé de grande taille.
- Les noms libres et les couleurs attachées aux fiches permettent d’adapter le projet. La résolution des couleurs se fait par nom exact après retrait des espaces périphériques.

## Sources

- [README.md](../../README.md) et [SECURITY.md](../../SECURITY.md)
- [Code du modèle, des migrations et des formats](../../src/lib/project.ts)
- [Vue Représentation](../../src/components/RepresentationView.tsx) et [calcul de la chronologie](../../src/lib/representation.ts)
- Historique Git : 988ea88, ba7207e, faa8b54, 426a43e, fd7410d, 9b07b51, 8e42589, b89a2bb

