# Parachute Club d'Aix-en-Provence — site (ordinateur + mobile)

Site statique multi-pages, prêt à être mis en ligne. Aucune base de données.

## Pages et idée de chaque en-tête
| Fichier | En-tête |
|---|---|
| `index.html` | Le saut : sortie d'avion, traversée des nuages (WebGL), 3-2-1, 50 secondes de chute libre, puis le club |
| `tandem.html` | « Sautez en TANDEM » découpé dans la photo : au scroll, on traverse la lettre et on entre dans le ciel |
| `formation-pac.html` | « Formation PAC » centré, puis l'acronyme se déplie tout seul en « Progression Accompagnée en Chute » |
| `formation-traditionnelle.html` | Automatique, sans scroll : le titre chute au bout de la sangle, la sangle se rompt et la voile éclate |
| `pro-flyers.html` | Photo plein écran des pro-flyers en chute libre, titre révélé |
| `planning.html` | Planning Google Sheets en grand, sans défilement interne ; les années 2026 / 2027 coulissent |
| `equipe.html` | Moniteurs (portrait au survol), avion F-GFUM, initiateurs, comité |
| `evenements.html` | Boogie de Noël, Ski Mountain Fly, Tiquet's Trophy, stage d'été |
| `contact.html` | Téléphone, e-mail, siège, zones |
| `diplomes.html` | Affichage des diplômes (agrandissement au clic) |
| `confidentialite.html`, `conditions-generales.html` | Pages légales |

Communs à toutes les pages : menu « rideau de ciel » (photo plein écran au survol), transitions entre
pages à travers les nuages, pied de page révélé sous la page où le parachutiste du logo atterrit.
CTA « bouton de saut » (3-2-1 au survol) sur Tandem, PAC et Trad. FAQ en accordéon (titre à gauche,
questions à droite).
Sur un écran de PC (1600 × 900 et plus), chaque section tient dans un écran, sauf les listes longues
(équipe, évènements, diplômes, pages légales) et le planning.

## Voir le site sur cet ordinateur
Double-cliquer sur **`Lancer le site.bat`** : le site s'ouvre dans le navigateur, à l'adresse
http://localhost:8090/. Une petite fenêtre noire reste ouverte pendant la visite : la fermer arrête le site.
Si le site tourne déjà, le double-clic ouvre simplement le navigateur.
Le lanceur utilise Python s'il est installé, sinon PowerShell (présent sur tous les Windows, script
`_src/serveur.ps1`). Il faut passer par ce lanceur plutôt que d'ouvrir `index.html` directement :
certains navigateurs bloquent les polices et le préchargement des pages en ouverture directe.

## Mise en ligne (GitHub + Netlify)
Le site est publié par Netlify à partir du dépôt GitHub. Tout le réglage est dans `netlify.toml` :
Netlify copie les pages (`*.html`) et le dossier `assets/` dans `dist/`, puis publie `dist/`.
Les sources (`_src/`), ce README et le lanceur Windows ne sont jamais mis en ligne.

Première connexion : Netlify → « Add new project » → « Import an existing project » → GitHub →
choisir le dépôt → laisser les champs proposés (ils viennent de `netlify.toml`) → « Deploy ».

Ensuite, chaque modification :
1. modifier les fichiers dans `_src/` (ou `assets/`) ;
2. régénérer les pages : `python _src/build.py` ;
3. envoyer sur GitHub (`git add -A`, `git commit -m "…"`, `git push`) : Netlify republie tout seul.

Une page « introuvable » (`404.html`) est servie automatiquement pour toute adresse inexistante.
Pour utiliser le nom de domaine du club : Netlify → « Domain management » → « Add a domain ».

## Modifier le site
Les pages sont générées à partir de `_src/` :

- `_src/layout.html` : gabarit commun (barre, menu, scripts)
- `_src/partials/` : pied de page, carte des zones, FAQ tandem, bloc « Et après ? », CTA, logo (sprite SVG)
- `_src/pages/` : le contenu propre à chaque page

Après une modification dans `_src/`, régénérer les pages :

```
python _src/build.py
```

Chaque génération ajoute un numéro de version aux CSS/JS (`style.css?v=…`) : après une mise en ligne,
les visiteurs reçoivent toujours la dernière version.

## Technique
- `assets/css/style.css` : tout le design (couleurs du logo en variables en haut du fichier)
- `assets/js/main.js` : Lenis, GSAP / ScrollTrigger / SplitText, menu, transitions, en-têtes animés
- `assets/js/gl.js` : shaders WebGL faits main (nuages, carte topographique)
- `assets/vendor/` : GSAP 3.13, Lenis 1.3.4, hébergés en local
- `assets/img/logo/` : logo vectoriel reconstruit (`paraclub-aix.svg`, version blanche, favicon)

## Version mobile (écrans de 820 px et moins : téléphones, tablettes en portrait)
Volontairement plus simple, pour ne jamais buguer :
- une seule colonne, textes et titres redimensionnés, barre compacte (menu, logo, « Réserver ») qui
  prend un fond plein dès qu'on défile ;
- aucune section épinglée ni défilement horizontal : l'accueil devient deux écrans (« Le grand saut »
  puis « 50 secondes de chute libre »), le déroulé du tandem une liste, la carte des zones une liste ;
- pas de WebGL (nuages, carte) ;
- pas d'effet au survol : les portes de l'accueil affichent directement leur texte, l'équipe est une
  simple liste, chaque évènement porte sa propre photo ;
- menu : un panneau qui glisse, sans photos ;
- planning : le tableau se fait défiler au doigt, avec un lien « Ouvrir le planning en plein écran ».
Les styles mobiles sont regroupés à la fin de `assets/css/style.css` (bloc « VERSION MOBILE ») ; côté
JavaScript, la variable `mobile` dans `main.js` coupe les effets lourds.

## Fluidité sur tous les ordinateurs
- Pas d'écran de chargement : la page s'affiche tout de suite ; on peut défiler pendant les animations d'entrée.
- Aperçus flous : chaque photo affiche instantanément une miniature floue (intégrée à la page), puis
  la vraie image. Après avoir ajouté ou remplacé une photo : `python _src/lqip.py` puis `python _src/build.py`.
- Les textes animés restent prêts (invisibles) jusqu'au démarrage du script, puis s'animent : ils ne
  clignotent jamais. Si une image prend du retard, l'animation ralentit au lieu de sauter.
- Effets WebGL : ceux des en-têtes démarrent tout de suite, les autres (CTA, carte des zones) sont
  préparés un par un juste après l'arrivée, quand le navigateur est libre.
- En-tête Tandem : le mot « TANDEM » est dessiné en canvas à chaque image (plus léger qu'un SVG
  agrandi 60 fois) : aucun gel ni flash blanc en avançant ou en revenant en arrière.
- Bouton « retour » du navigateur : on revient exactement à l'endroit où l'on était sur la page.
- Transitions entre pages : fondu très court ; la page suivante est préchargée au survol du lien.
- Polices hébergées sur le site (`assets/fonts/`, préchargées) : aucun appel à Google Fonts.
- Qualité adaptative (`main.js`, « Qualité adaptative ») : le site part en qualité complète, sauf sur
  les machines modestes (peu de mémoire ou de cœurs, pas de carte graphique). S'il descend
  durablement sous ~38 images/s, il s'allège seul : défilement natif et nuages en basse définition,
  puis plus aucun effet WebGL sur les machines les plus lentes. Le réglage vaut pour la visite.

## Photos
Les photos du club trop petites ou pixelisées (PAC, Tandem, pro-flyers, évènements, « Seul, partout en
France », sangle, avion F-GFUM, portraits de l'équipe…) ont été agrandies ×4 avec Real-ESRGAN (IA libre,
hors ligne), puis réexportées en WebP. Aucune photo extérieure n'a été ajoutée.

## À faire valider par le club
- Les tarifs (269 / 299 €, options 95 / 130 €, PAC 1490 €, trad. 790 €, jump ticket 35 €)
- La politique de confidentialité : le passage sur les cookies WordPress a été remplacé par un texte adapté
  à un site statique, et un paragraphe sur la réservation en ligne a été ajouté
- Les conditions générales : reprises à l'identique, avec la faute de frappe de l'e-mail corrigée
- Les textes du site d'origine sont repris mot pour mot ; seules les fautes d'orthographe évidentes
  ont été corrigées (« vidéos prises », « elles vous sont fournies », « au-delà »…)
