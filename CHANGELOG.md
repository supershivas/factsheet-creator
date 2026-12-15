# Changelog

## 1.26.3 — 2026-12-15
- Champ de texte riche du panneau : il démarre sur une ligne et grandit avec le texte, sans barre de défilement

## 1.26.2 — 2026-12-15
- Couleur tapée en hexadécimal puis validée par Entrée : appliquée et enregistrée tout de suite, même si la page se recharge aussitôt

## 1.26.1 — 2026-12-15
- Labo : les sujets dont la variante est déjà dans l’app sont retirés ; restent le chiffre clé, la galerie des dataviz, la barre de texte et les pistes à ajouter

## 1.26.0 — 2026-12-15
- Images importées plus légères : une photo est gardée en JPEG même si le fichier était un PNG (souvent 10 fois moins lourde), sans changer sa définition
- Édition › Compresser les images… : allège les images déjà dans vos documents, avec le gain annoncé avant d’agir (annulable)
- Stockage presque plein : un avertissement apparaît aussi dans l’éditeur et propose de compresser les images

## 1.25.1 — 2026-12-15
- Recherche de l’aide : un réglage sans rapport ne remonte plus (« imprimeur » n’affiche plus « Adresse du lien »), fautes de frappe moins lâches sur les mots courts
- Centre d’aide : un seul cadre autour du champ de recherche
- Mise en ligne : nouvelle tentative automatique si GitHub Pages échoue

## 1.25.0 — 2026-12-14
- Cartes de réglages des dataviz : le choix principal d’abord (emplacement des libellés), réglages du centre regroupés, libellés raccourcis avec l’explication dans le « ? »
- Barre d’un libellé : déplaçable par sa poignée, champ de texte à la hauteur du texte, interlignage serré, normal ou large

## 1.24.1 — 2026-12-14
- Anneau et sunburst : les libellés ne tremblent plus quand on tourne le graphique à la souris
- Listes déroulantes à icônes : une seule colonne dès qu’un choix est long, plus aucun texte coupé

## 1.24.0 — 2026-12-14
- Sunburst : valeurs sous les noms, et noms des petites parts à l’extérieur reliés par un trait
- Barres horizontales : titres d’axes ; barres empilées : grille, valeurs d’axe et ligne de référence (hors 100 %)
- Points des courbes, du nuage et de l’enquête : forme (rond, carré, losange, triangle) et contour ; écart réglable dans la frise et les pictogrammes simples ; liste à icônes sur 2 ou 3 colonnes

## 1.23.0 — 2026-12-14
- Placement : le sunburst et les bulles se déplacent à gauche ou à droite quand ils sont moins larges que la dataviz (réglage ou poignée du centre) ; les pictogrammes simples horizontaux aussi
- « Plus grand en premier » range les lignes des barres, barres empilées, pictogrammes et gaufre ; sunburst, treemap et bulles peuvent garder l’ordre des données
- Nuage de points et noms au bout des courbes : une étiquette se tire à la souris et reste reliée à son point par un trait (« Positions auto » les remet en place)

## 1.22.0 — 2026-12-14
- La légende des dataviz se glisse dans l’aperçu : près d’un bord elle se range en haut, en bas, à gauche ou à droite du graphique ; ailleurs elle se pose sur le graphique, calée sur une grille (aimants désactivables, ou Alt maintenue)
- Nouveaux réglages de la légende : alignement à gauche, au centre ou à droite, légende sur le côté (en haut, au milieu ou en bas), position libre
- Anneau en mode légende et barres empilées : légende au-dessus ou au-dessous

## 1.21.0 — 2026-12-14
- Le sunburst se tourne : angle de départ dans la carte Structure, ou en le faisant tourner à la souris dans l’aperçu
- Gaufre : sens de remplissage (par ligne ou par colonne, depuis le haut ou le bas) ; enquête : réponses en anneaux, en secteurs ou en bandes ; Sankey : flux de haut en bas
- Barres et courbes : libellés sous l’axe inclinés à 45° ou verticaux (carte Axes et grille)

## 1.20.0 — 2026-12-14
- Dans l’éditeur de dataviz, tous les textes se règlent au clic : graduations des axes, valeurs (heatmap, bulles, treemap, pictogrammes), total du sunburst, écarts et notes de la heatmap, noms des colonnes écrits dans les barres ou au bout des courbes, légende du nuage de points
- Une valeur se modifie au clic dans tous les types : directement sur le chiffre, ou dans un champ « Valeur » quand on clique un libellé (anneau, gaufre, enquête, sunburst, bulles, treemap)

## 1.19.3 — 2026-12-10
- À la toute première ouverture, plus de factsheet d’exemple : l’accueil propose directement de créer une factsheet, un projet dataviz ou d’ouvrir un fichier
- La visite guidée commence désormais par le menu principal (Fichier, Édition, Texte, Affichage, Aide)

## 1.19.2 — 2026-12-10
- La pastille des alertes est plus visible : rouge plein quand le contenu dépasse de la page, orange clair pour une image peu définie

## 1.19.1 — 2026-12-10
- Les alertes (dépassement, images peu définies, stockage plein) passent dans une pastille à côté des jauges Recto / Verso : un clic ouvre leur liste par-dessus l’aperçu, et la page ne se décale plus quand une alerte apparaît, même pendant un glisser-déposer

## 1.19.0 — 2026-12-10
- Carte « Styles de paragraphe » dans le panneau Document : taille du texte, interlignage, césure et la liste des styles ; un clic sur un style ouvre sa fenêtre avec la page en aperçu
- Chaque style règle aussi sa police, sa couleur, son interlettrage et ses espaces avant et après

## 1.18.0 — 2026-12-10
- Coller depuis Word, Google Docs ou une page web garde la structure : titres, gras, italique, souligné, listes et liens (jamais les couleurs, polices ni tailles)
- Césure d’un bloc et correcteur d’orthographe dans la langue du document (un document anglais ne coupe plus ses mots à la française)

## 1.17.0 — 2026-12-10
- Aide › Rechercher… (⌘/Ctrl + K) : retrouve une action des menus, un réglage, un guide ou un raccourci, même avec une faute ou sans accent, et y mène directement
- Aide › Centre d’aide : 20 guides « comment faire » par thème, avec « Me montrer » qui pointe les endroits de l’interface pas à pas

## 1.16.1 — 2026-12-09
- Importer ou coller une section en visant une colonne : la question dit qu’on se place par rapport à la section qui la contient, et « Remplacer » n’est plus proposé (il effaçait toute cette section)

## 1.16.0 — 2026-12-09
- Importer un élément (.json) : bouton dans le panneau de chaque section, sous-section ou colonne, menu Édition, ou fichier déposé à l’endroit voulu sur l’aperçu
- Coller ou importer : avant, après ou à la place de l’élément visé ; une colonne collée sur une section ou une sous-section n’est plus refusée

## 1.15.1 — 2026-12-09
- PDF plus léger : les photos (JPEG) y restent en JPEG, en CMJN comme en RVB, au lieu d’être stockées sans compression avec perte

## 1.15.0 — 2026-12-09
- Exportez une section, une sous-section ou une colonne en JSON (carte Exporter)
- Rouvrez ce fichier par Fichier › Ouvrir un fichier… : l’élément se colle à la sélection, dans n’importe quelle factsheet

## 1.14.0 — 2026-12-09
- Cadrage : pour une image recadrée (colonne en format fixe, image de carte), glissez la partie gardée sur la vignette du panneau
- « Choisir… » : reprenez une image déjà dans le document ou dans le dépôt, sans la réimporter

## 1.13.0 — 2026-12-09
- Glissez une image depuis le Finder ou le bureau sur une colonne image, une carte, le logo ou l’image du header : elle s’y place
- Collez une image (capture d’écran, image copiée) avec Cmd/Ctrl + V : elle va à l’élément sélectionné
- Le champ image du panneau accepte aussi un fichier déposé

## 1.12.1 — 2026-12-09
- Import d’image : formats acceptés annoncés (PNG, JPEG, WebP, GIF, AVIF, SVG) ; une photo d’iPhone (HEIC) ou un PDF est refusé avec la marche à suivre
- Les images SVG sont nettoyées à l’import et à l’ouverture d’un document (aucun script, aucune ressource externe), et gardent leur taille
- Export PDF : un logo SVG qui contient une image n’en perd plus une partie

## 1.12.0 — 2026-12-09
- Images importées réduites juste à ce qu’il faut pour une impression nette en pleine largeur (300 ppp), sans perdre de définition
- Une image trop petite pour sa place demande confirmation, et l’aperçu signale toute image sous 300 ppp (avec « Aller à l’image »)
- Le panneau affiche la définition de l’image à sa taille actuelle

## 1.11.5 — 2026-12-09
- Atelier : un jeton GitHub expiré n’empêche plus de voir et d’ouvrir les projets publiés (seule la publication demande un jeton valide)

## 1.11.4 — 2026-12-09
- Accueil : le rappel des données devient une ligne d’état discrète (« Vos projets sont gardés dans ce navigateur · dernière sauvegarde : … ») avec un lien « Télécharger une sauvegarde »
- Le bouton ne passe en principal (avec « Plus tard ») qu’après 90 jours sans sauvegarde

## 1.11.3 — 2026-12-09
- Rappel de l’accueil : il explique pourquoi sauvegarder (les projets ne sont envoyés nulle part) avant le bouton de téléchargement
- Champ de recherche de l’accueil aligné sur les autres champs (marge interne, arrondi)

## 1.11.2 — 2026-12-09
- Fenêtre en lecture seule : l’écran entier est grisé, seul l’accueil reste visible, et le message « Travailler ici » s’affiche au centre ; plus aucune action possible dans cette fenêtre

## 1.11.1 — 2026-12-09
- Les icônes (Tabler) et les polices de l'interface (DM Mono, Inter, Playfair Display) sont hébergées avec l'app : plus de CDN, elles s'affichent aussi hors ligne
- Une seule aide DOM et un seul formateur de date pour la coque et l'éditeur ; mise en forme Prettier étendue à js/, css/ et tests/

## 1.11.0 — 2026-12-08
- Visite guidée au premier document ouvert : 4 bulles (structure, aperçu, réglages, export PDF), Passer / Précédent / Suivant, flèches et Échap
- Relançable à tout moment par le menu Aide › « Visite guidée », aussi en anglais

## 1.10.0 — 2026-12-08
- Accueil sans projet : trois grandes cartes (créer une factsheet, créer un projet dataviz, ouvrir un fichier .json) ; annuler le choix du type de dataviz ramène à l’accueil
- Rappel sur l’accueil : « Vos projets restent dans ce navigateur » avec « Tout télécharger (.json) » ; refermable, il revient après 30 jours sans export ; l’avertissement de stockage presque plein porte le même bouton
- Fenêtre « Raccourcis clavier » (touche ? hors saisie, ou menu Aide), tirée d’une seule liste ; chaque carte du panneau de droite et de l’éditeur de dataviz a son « ? », aussi en anglais

## 1.9.2 — 2026-12-08
- La coque (en-tête, réglages, bandeaux, toast de mise à jour, écran de chargement) suit la langue de l’interface ; <html lang> aussi
- Menus de l’en-tête au clavier : flèches, Début / Fin, Entrée, Échap (le focus revient au bouton) ; l’accueil n’est plus une fenêtre modale
- Traductions : repérage des clés inutilisées dans « npm run check » (118 clés mortes retirées) ; deux tests instables fiabilisés

## 1.9.1 — 2026-12-08
- Le rouge ne marque plus que les boutons principaux : sélections, survols et fil d’Ariane passent en neutre
- Le panneau de gauche se règle à la poignée (double-clic : largeur d’origine) ; les noms tronqués ont une infobulle
- Jauges Recto / Verso expliquées, alerte seulement au-delà de 100 % ; nom du document retiré de l’en-tête (l’onglet suffit) ; infobulles sur chaque icône de la barre de survol

## 1.9.0 — 2026-12-08
- Ouvert dans deux fenêtres, Factsheet creator n’écrit plus que dans une seule : l’autre passe en lecture seule (bandeau « Travailler ici » pour reprendre la main, sans rien perdre)
- La mise à jour automatique ne recharge jamais une fenêtre dont les dernières modifications ne sont pas encore enregistrées

## 1.8.2 — 2026-12-08
- Sécurité : la page refuse tout script ou envoi de données qui ne vient pas de l’app (le jeton de l’Atelier ne peut partir que vers GitHub)
- Une nouvelle version n’est mise en ligne que si tous les tests passent ; le site ne publie plus que les fichiers de l’app

## 1.8.1 — 2026-12-08
- Un écran de chargement s’affiche tant que la page n’est pas prête ; si le démarrage échoue, un message clair et un bouton « Recharger » le remplacent
- Réglages : nouvelle section « Diagnostic » avec les 20 dernières erreurs rencontrées (à copier dans un signalement), gardées dans ce navigateur seulement

## 1.8.0 — 2026-12-08
- Réglages : « Importer mes données » restaure un export sans rien écraser (un projet déjà présent revient en copie « (importé) »)
- L’export des données emporte aussi les factsheets gardées dans ce navigateur ; les réglages montrent l’espace utilisé
- Le navigateur est prié de ne plus effacer vos projets (stockage persistant) ; l’accueil avertit quand le stockage est presque plein

## 1.7.0 — 2026-12-08
- Menus allégés : Fichier › Ouvrir récents regroupe factsheets et projets dataviz, un seul « Exporter en PDF… », zoom, espacement et format des nombres en sous-menus
- Les menus restent disponibles sur l’accueil, même sans document ouvert
- Corbeille sur l’accueil : un projet supprimé y reste 30 jours, restaurable

## 1.6.1 — 2026-12-08
- Barres empilées horizontales et verticales : réglage de la hauteur (automatique, fixe, remplir la place, adapter à la colonne voisine)
- Les deux types de barres empilées sont maintenant rangés avec les autres barres (famille Comparaison) dans le choix du type

## 1.6.0 — 2026-12-07
- Deux nouveaux types de dataviz : barres empilées horizontales et barres empilées verticales
- Valeurs et noms qui ne rentrent pas dans leur segment : reportés hors de la barre avec un trait de repère (mêmes formes que l’anneau), déplaçables à la main dans l’aperçu
- Barres horizontales empilées : nom de chaque segment sous lui, aligné à sa gauche ; textes reportés au-dessus ou en dessous de la barre

## 1.5.0 — 2026-12-07
- Anneau / camembert : forme des traits des libellés (coudé, droit, courbe, à angle droit), angle du coude, courbure et bout du trait (point ou flèche)
- Chaque trait se règle aussi seul : poignée sur le coude ou au milieu de la courbe dans l’aperçu
- Projets dataviz : forme et bout des traits réglables pour tout le projet (catégorie Formes)

## 1.4.0 — 2026-12-07
- Dataviz : nouveau champ « Unité avant la valeur » (ex. € avant, billion après), écrit exactement comme saisi

## 1.3.1 — 2026-12-07
- Survol de l'aperçu : les boutons « + Section » et « + Sous-section » ne passent plus sur le panneau de gauche quand l'aperçu est zoomé ou défilé

## 1.3.0 — 2026-12-07
- Anneau et camembert : décalage vertical par rapport aux textes (champ ou poignée du centre, à tirer aussi en hauteur)
- Panneaux de réglages : plus aucun texte ni champ coupé à droite des cartes

## 1.2.10 — 2026-12-07
- Dataviz : une valeur ronde s'affiche sans décimales (23.0 devient 23)

## 1.2.9 — 2026-12-07
- Tableaux : un nombre rond s'affiche sans décimales (23.0 devient 23)

## 1.2.8 — 2026-12-07
- Projets dataviz : « Coins des barres » (arrondis, arrondis aux deux bouts, droits) se règle pour toutes les barres du projet, catégorie Formes

## 1.2.7 — 2026-12-07
- « Masquer les libellés » aussi pour les barres horizontales, les courbes (axe horizontal), les pictogrammes et le sankey (noms des nœuds)

## 1.2.6 — 2026-12-07
- Barres verticales : coins « Arrondis aux deux bouts » et rayon des coins réglable (6, 10, 16 px ou demi-cercle)
- Barres verticales : option « Masquer les libellés des barres »

## 1.2.5 — 2026-12-07
- Coins « Arrondis aux deux bouts » : plus de trait de grille au départ ni au bout de la barre

## 1.2.4 — 2026-12-07
- Barres horizontales : rayon des coins réglable (6, 10, 16 px ou demi-cercle)
- Coins « Arrondis aux deux bouts » : plus de trait de ligne de base sur le bout gauche de la barre

## 1.2.3 — 2026-12-07
- Barres horizontales et verticales : jusqu'à 8 colonnes de données (4 auparavant), pour une barre empilée à plusieurs segments
- Barres horizontales : coins « Arrondis aux deux bouts », et sans libellé la barre part du bord gauche

## 1.2.2 — 2026-12-04
- L'accueil range toutes les factsheets gardées dans ce navigateur dans une seule catégorie « Factsheets » (fin de « Récents » et « Enregistrés ») ; aucune n'est plus effacée automatiquement

## 1.2.1 — 2026-12-04
- Fermer un onglet garde automatiquement une copie du document dans ce navigateur (accueil › Enregistrés), même un nouveau projet à son nom temporaire

## 1.2.0 — 2026-12-04
- Les projets dataviz peuvent aussi contenir des tableaux, à éditer et exporter en image comme les dataviz
- Dupliquer une factsheet ou un projet dataviz depuis l'écran d'accueil
- Infobulles animées sur les réglages des grilles des dataviz ; corrige l'enregistrement d'un projet dataviz juste avant un rechargement

## 1.1.0 — 2026-12-04
- Exporter un header, une section ou une colonne dans un cadre standard (16:9, 4:3, carré, 4:5, story, A4 paysage ou sur mesure)
- Une fenêtre d'aperçu règle la marge, l'alignement et le fond avant le téléchargement, et signale un texte devenu trop petit

## 1.0.1 — 2026-12-01
- Projets dataviz : la couleur choisie pour les valeurs (chiffres des graphiques) s'applique aussi aux valeurs écrites dans une barre claire, qui restaient à la couleur du texte par défaut

## 1.0.0 — 2026-12-01
- Le Factsheet creator devient une app autonome, reprise de GSC tools (v1.168.0) avec toutes ses fonctionnalités
- Vos documents et projets dataviz restent dans ce navigateur et se retrouvent ici
