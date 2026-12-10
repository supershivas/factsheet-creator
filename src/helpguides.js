/* Guides du centre d'aide (« comment faire ») : la seule liste. Un guide s'ajoute ici et seulement ici (sa traduction anglaise
   dans src/i18n.js, comme toute chaîne d'interface) : la recherche (helpindex.js) et le centre d'aide (editor/helpcenter.js)
   le trouvent seuls. Textes fondés sur le comportement de l'app (docs/architecture/) : les relire quand une fonctionnalité change.
   - `theme` : clé de THEMES ; `title`, `summary`, `steps` (une phrase par étape) : clés françaises du dictionnaire.
   - `show` (facultatif) : bulles de « Me montrer » (editor/bubbles.js). Une bulle vise :
       `sel` (sélecteur CSS), `menu` (bouton d'un menu de l'en-tête, par son libellé français), `gear` (roue des réglages),
       `card: [sorte, id]` (carte du panneau de droite : sélectionne d'abord le premier élément de cette sorte — 'doc', 'header',
       'sec', 'sub', 'col' — et ouvre la carte `id`) ;
     `side` : côté de la bulle ('right', 'left', 'below', 'inside'). */

export const THEMES = {
  start: { label: 'Démarrer', icon: 'rocket' },
  layout: { label: 'Mise en page', icon: 'layout-board' },
  text: { label: 'Texte', icon: 'typography' },
  viz: { label: 'Dataviz', icon: 'chart-bar' },
  table: { label: 'Tableaux', icon: 'table' },
  images: { label: 'Images', icon: 'photo' },
  pdf: { label: 'Export PDF', icon: 'file-type-pdf' },
  data: { label: 'Données et sauvegarde', icon: 'database' },
};

export const GUIDES = [
  /* ---------- Démarrer ---------- */
  {
    id: 'start-ui',
    theme: 'start',
    title: 'Se repérer dans l’éditeur',
    summary: 'La structure à gauche, la page au centre, les réglages de l’élément sélectionné à droite.',
    steps: [
      'À gauche, l’arborescence liste le header, les sections, les sous-sections et les colonnes du recto et du verso.',
      'Au centre, l’aperçu montre la page telle qu’elle sera exportée : cliquez un élément pour le sélectionner.',
      'À droite, le panneau règle l’élément sélectionné ; sa recherche retrouve un réglage par son nom.',
      'Rien de sélectionné : le panneau montre les réglages de tout le document.',
    ],
    show: [
      { sel: '#tree', side: 'right', title: 'Structure de la page', text: 'Cliquez pour sélectionner, glissez pour réorganiser.' },
      { sel: '#stage .page:not(.ovf-clone)', side: 'inside', title: 'Aperçu', text: 'Cliquez un élément de la page pour le modifier.' },
      { sel: '#props', side: 'left', title: 'Réglages', text: 'Les réglages de l’élément sélectionné, rangés en cartes.' },
      {
        sel: '#props .pp-search',
        side: 'left',
        title: 'Rechercher un réglage',
        text: 'Tapez un mot : seuls les réglages qui correspondent restent.',
      },
    ],
  },
  {
    id: 'start-new',
    theme: 'start',
    title: 'Créer une factsheet et la nommer',
    summary: 'Nouvelle factsheet depuis l’accueil ou le menu Fichier, puis son nom dans la carte Document.',
    steps: [
      'Fichier › Nouvelle factsheet (ou ⌥/Alt + N) ouvre une factsheet vierge dans un nouvel onglet.',
      'Elle s’appelle d’abord AAMMJJ_factsheet (la date du jour).',
      'Cliquez dans le vide autour de la page : la carte Document s’affiche ; changez le nom du fichier.',
      'Ce nom sert à tous les fichiers enregistrés et exportés (nom_AAMMJJ_HHMM).',
    ],
    show: [
      { menu: 'Fichier', side: 'below', title: 'Menu Fichier', text: 'Nouvelle factsheet, ouvrir un fichier, enregistrer, exporter.' },
      { sel: '#fsTabs', side: 'below', title: 'Onglets', text: 'Chaque document ouvert a son onglet ; l’icône grille ramène à l’accueil.' },
      { card: ['doc', 'doc-main'], side: 'left', title: 'Carte Document', text: 'Le nom du fichier et les réglages de tout le document.' },
    ],
  },
  {
    id: 'start-undo',
    theme: 'start',
    title: 'Annuler et revenir à une version précédente',
    summary: 'Cmd/Ctrl + Z annule ; l’historique des modifications ramène à n’importe quel état.',
    steps: [
      '⌘/Ctrl + Z annule la dernière action, ⇧⌘Z ou Ctrl + Y la rétablit.',
      'Les flèches au centre de l’en-tête font de même ; le bouton à leur droite ouvre l’historique des modifications.',
      'Cliquez une ligne de l’historique pour revenir à cet état ; rien n’est perdu, on peut y revenir.',
      'Déplacements et suppressions s’annulent aussi.',
    ],
    show: [{ sel: '.fs-center', side: 'below', title: 'Historique', text: 'Annuler, rétablir et l’historique des modifications.' }],
  },
  /* ---------- Mise en page ---------- */
  {
    id: 'layout-add',
    theme: 'layout',
    title: 'Ajouter une section, une sous-section ou des colonnes',
    summary: 'Les boutons + de l’arborescence, puis le gabarit de la sous-section pour le nombre de colonnes.',
    steps: [
      'Dans l’arborescence, « + Section » sous le recto ou le verso ajoute une section (une bande de la page).',
      '« + Sous-section » dans une section y ajoute une rangée de colonnes.',
      'Sélectionnez la sous-section : la carte Sous-section choisit son gabarit, de 1 à 5 colonnes, ou des largeurs personnalisées.',
      'Réduire le nombre de colonnes retire les dernières : un avertissement le dit si elles ont du contenu.',
    ],
    show: [
      { sel: '#tree .tn-add', side: 'right', title: 'Ajouter', text: 'Les boutons + ajoutent une section ou une sous-section.' },
      { card: ['sub', 'sub-main'], side: 'left', title: 'Gabarit', text: 'Le nombre et la largeur des colonnes de la sous-section.' },
    ],
  },
  {
    id: 'layout-move',
    theme: 'layout',
    title: 'Déplacer, échanger ou supprimer un élément',
    summary: 'Glisser dans l’arborescence ou l’aperçu ; déposer un contenu sur une colonne échange les deux.',
    steps: [
      'Saisissez un élément par sa poignée dans l’arborescence, ou directement dans l’aperçu, et glissez-le.',
      'Le reste se réarrange en direct ; l’arrivée est en pointillés ; Échap annule le geste.',
      'Déposer le contenu d’une colonne sur une autre colonne échange les deux contenus.',
      'Suppr (⌫ sur Mac) supprime l’élément sélectionné ; ⌘/Ctrl + Z le rétablit.',
    ],
    show: [
      {
        sel: '#tree',
        side: 'right',
        title: 'Glisser pour réorganiser',
        text: 'Les poignées à gauche des lignes déplacent sections, sous-sections et contenus.',
      },
    ],
  },
  {
    id: 'layout-overflow',
    theme: 'layout',
    title: 'Faire tenir un contenu qui déborde',
    summary: 'Un avertissement signale ce qui sort de la page ; plusieurs réglages le font tenir.',
    steps: [
      'Ce qui sort de la page est signalé au-dessus de l’aperçu et dans l’arborescence.',
      'Texte › Ajuster pour tenir réduit le texte de tout le document juste ce qu’il faut.',
      'Ou réduisez l’espacement (carte Document › Espacement : serré) ou la hauteur d’une dataviz.',
      'L’export prévient aussi avant de produire un PDF qui déborde.',
    ],
    show: [
      { menu: 'Texte', side: 'below', title: 'Menu Texte', text: 'Ajuster pour tenir, réduire ou agrandir le texte.' },
      {
        card: ['doc', 'doc-main'],
        side: 'left',
        title: 'Espacement',
        text: 'Serré, actuel ou large : les écarts entre sections et colonnes.',
      },
    ],
  },
  /* ---------- Texte ---------- */
  {
    id: 'text-format',
    theme: 'text',
    title: 'Mettre en forme un texte',
    summary: 'Paragraphes, retours à la ligne, gras, styles de paragraphe et listes.',
    steps: [
      'Entrée crée un nouveau paragraphe ; Maj + Entrée passe à la ligne dans le même paragraphe.',
      'La barre du champ donne gras, italique, souligné, exposant et indice ; « … » ajoute couleur, surlignage, lien, note.',
      'Le menu « Style de paragraphe » donne titres, chapeau, citation, source…',
      'Double-cliquez un texte dans l’aperçu pour placer le curseur dans son champ.',
    ],
    show: [
      {
        card: ['col', 'col-content'],
        side: 'left',
        title: 'Contenu',
        text: 'Le type de la colonne et ses textes, avec leur barre de mise en forme.',
      },
    ],
  },
  {
    id: 'text-size',
    theme: 'text',
    title: 'Changer la taille du texte de tout le document',
    summary: 'Le menu Texte agit sur tout le document, header excepté.',
    steps: [
      'Texte › Réduire le texte ou Agrandir le texte change la taille par pas de 5 %.',
      'Texte › Styles de paragraphe… ouvre la carte du document : un clic sur un style règle sa taille, son interlignage, sa graisse, sa police, sa couleur et ses espaces.',
      'Texte › Césure automatique partout coupe les mots en fin de ligne.',
      'Le header n’est jamais touché ; Réinitialiser le texte revient aux valeurs d’origine.',
    ],
    show: [{ menu: 'Texte', side: 'below', title: 'Menu Texte', text: 'Taille, styles de paragraphe, césure et réinitialisation.' }],
  },
  /* ---------- Dataviz ---------- */
  {
    id: 'viz-new',
    theme: 'viz',
    title: 'Ajouter une dataviz',
    summary: 'Une colonne devient une dataviz : on choisit le type, puis on saisit les données.',
    steps: [
      'Sélectionnez une colonne ; dans la carte Contenu, choisissez le type Dataviz.',
      'La fenêtre de choix du type s’ouvre : barres, anneau, courbes, carte de chaleur, pictogrammes…',
      'L’éditeur de dataviz s’ouvre sur l’onglet Données ; Annuler ne crée rien.',
      'Plus tard, double-cliquez la dataviz dans l’aperçu pour la modifier.',
    ],
    show: [
      { card: ['col', 'col-content'], side: 'left', title: 'Type de contenu', text: 'Choisissez Dataviz pour transformer la colonne.' },
    ],
  },
  {
    id: 'viz-data',
    theme: 'viz',
    title: 'Coller ses données depuis Excel ou Sheets',
    summary: 'L’onglet Données est une grille de tableur : copier-coller, import de fichier ou saisie.',
    steps: [
      'Dans Excel ou Sheets, copiez le tableau, en-têtes compris.',
      'Dans l’onglet Données de l’éditeur, cliquez la première case puis collez (⌘/Ctrl + V) : un aperçu propose l’import.',
      'Vous pouvez aussi importer un fichier CSV, TSV ou JSON, ou saisir dans les cases.',
      'Chaque colonne de la grille est une colonne de données de la dataviz ; Terminer garde les modifications.',
    ],
  },
  {
    id: 'viz-style',
    theme: 'viz',
    title: 'Régler l’apparence d’une dataviz',
    summary: 'Onglet Visualisation pour la structure et les axes, aperçu pour les libellés et les couleurs.',
    steps: [
      'Dans l’éditeur, l’onglet Visualisation range les réglages en cartes : Structure, Dimensions, Axes et grille, Étiquettes, Couleurs.',
      'Cliquez un libellé dans l’aperçu : une barre règle son style, pour ce libellé ou pour tous.',
      'Cliquez une forme pour changer sa couleur.',
      'Le ↺ d’une carte la ramène à ses valeurs d’origine.',
    ],
  },
  {
    id: 'viz-project',
    theme: 'viz',
    title: 'Faire des dataviz sans factsheet',
    summary: 'Un projet dataviz regroupe des graphiques nommés, à exporter en image.',
    steps: [
      'Fichier › Nouveau projet dataviz… : choisissez le type de la première dataviz.',
      'Le projet garde plusieurs dataviz et leurs réglages communs ; il se retrouve sur l’accueil.',
      'Le bouton Exporter de l’éditeur produit un PNG (transparent ou non), un JPG ou un SVG.',
    ],
    show: [{ menu: 'Fichier', side: 'below', title: 'Menu Fichier', text: 'Nouveau projet dataviz… est dans ce menu.' }],
  },
  /* ---------- Tableaux ---------- */
  {
    id: 'table',
    theme: 'table',
    title: 'Créer et remplir un tableau',
    summary: 'Une colonne de type Tableau, remplie dans l’éditeur de tableau.',
    steps: [
      'Sélectionnez une colonne ; dans la carte Contenu, choisissez le type Tableau.',
      'Double-cliquez le tableau dans l’aperçu (ou le bouton Tableau… au survol) pour ouvrir son éditeur.',
      'Collez un tableau copié depuis Excel ou Word : les fusions, le gras et l’italique sont repris.',
      'Les cartes de l’éditeur règlent texte, fonds et traits ; les nombres suivent le format du document.',
    ],
    show: [
      { card: ['col', 'col-content'], side: 'left', title: 'Type de contenu', text: 'Choisissez Tableau pour transformer la colonne.' },
    ],
  },
  /* ---------- Images ---------- */
  {
    id: 'images-add',
    theme: 'images',
    title: 'Ajouter une image',
    summary: 'Glisser un fichier sur l’aperçu, coller, ou passer par la colonne Image.',
    steps: [
      'Glissez un fichier image sur l’aperçu : il va à l’endroit survolé (colonne image, carte, header).',
      'Ou copiez une image et collez-la (⌘/Ctrl + V) avec une colonne sélectionnée.',
      'Formats : PNG, JPEG, WebP, GIF, AVIF et SVG ; une image trop grande est réduite à 300 ppp.',
      'Sous 300 ppp à sa taille réelle, l’aperçu le signale ; sous 150 ppp, l’import demande confirmation.',
    ],
    show: [
      {
        sel: '#stage .page:not(.ovf-clone)',
        side: 'inside',
        title: 'Déposer une image',
        text: 'Glissez un fichier sur la place voulue de la page.',
      },
    ],
  },
  {
    id: 'images-header',
    theme: 'images',
    title: 'Personnaliser le header',
    summary: 'Textes, image, logo et image de fond du bandeau du haut.',
    steps: [
      'Cliquez le header dans l’aperçu ou dans l’arborescence.',
      'Carte Texte : surtitre, titre et sous-titre.',
      'Carte Image : une image de la bibliothèque ; carte Logo : quatre versions selon le fond.',
      'Carte Image de fond : une photo derrière le texte, cadrée sur tout le bandeau.',
    ],
    show: [
      { card: ['header', 'hd-text'], side: 'left', title: 'Texte du header', text: 'Surtitre, titre et sous-titre.' },
      { card: ['header', 'hd-image'], side: 'left', title: 'Image du header', text: 'Choisissez ou importez l’image du bandeau.' },
    ],
  },
  /* ---------- Export PDF ---------- */
  {
    id: 'pdf-print',
    theme: 'pdf',
    title: 'Exporter un PDF pour l’imprimeur',
    summary: 'Fichier › Exporter en PDF…, usage Impression : PDF/X-4 en CMJN FOGRA39.',
    steps: [
      'Fichier › Exporter en PDF… ou ⌘/Ctrl + P ouvre la fenêtre d’export.',
      'Choisissez Impression : CMJN FOGRA39, images à 300 dpi, avec ou sans fond perdu et traits de coupe.',
      'Écran donne un PDF RVB léger pour l’envoi par courriel ; Personnalisé règle profil et résolution.',
      'Avant d’envoyer, corrigez les avertissements : débordement, images sous 300 ppp.',
    ],
    show: [{ menu: 'Fichier', side: 'below', title: 'Exporter en PDF', text: 'Fichier › Exporter en PDF… (ou ⌘/Ctrl + P).' }],
  },
  {
    id: 'pdf-element',
    theme: 'pdf',
    title: 'Exporter un seul élément en image',
    summary: 'La carte Exporter d’une section, d’une colonne ou du header.',
    steps: [
      'Sélectionnez l’élément (section, sous-section, colonne ou header).',
      'Dans la carte Exporter, en fin de panneau, choisissez PNG, JPG, SVG, PDF ou JSON.',
      'Le PNG peut avoir un fond transparent ; « Cadre » le place dans un format 16:9, 4:3, carré…',
      'Une dataviz s’exporte aussi depuis son éditeur, en SVG modifiable.',
    ],
    show: [{ card: ['sec', 'export'], side: 'left', title: 'Carte Exporter', text: 'Format, résolution et cadre de l’image.' }],
  },
  /* ---------- Données et sauvegarde ---------- */
  {
    id: 'data-where',
    theme: 'data',
    title: 'Où sont gardés mes projets ?',
    summary: 'Dans ce navigateur ; un fichier .json pour les partager ou les déplacer.',
    steps: [
      'Vos documents sont gardés dans ce navigateur, sur cet ordinateur, à chaque modification.',
      '⌘/Ctrl + S garde une copie sur l’accueil, même après la fermeture de l’onglet.',
      'Fichier › Télécharger le fichier (.json) crée un fichier à envoyer ou à rouvrir ailleurs par Ouvrir un fichier….',
      'Effacer les données du site dans le navigateur efface aussi vos projets : faites des sauvegardes.',
    ],
    show: [
      { menu: 'Fichier', side: 'below', title: 'Enregistrer', text: 'Enregistrer, Télécharger le fichier (.json), Ouvrir un fichier….' },
    ],
  },
  {
    id: 'data-backup',
    theme: 'data',
    title: 'Sauvegarder et restaurer toutes ses données',
    summary: 'Un seul fichier emporte onglets, factsheets gardées et projets dataviz.',
    steps: [
      'Réglages (roue crantée) › Exporter mes données (JSON), ou « Télécharger une sauvegarde » sur l’accueil.',
      'Le fichier contient les onglets, les factsheets gardées et les projets dataviz (pas la corbeille).',
      'Réglages › Importer mes données (JSON) les restaure sans rien écraser : un projet déjà présent arrive en copie « (importé) ».',
      'L’accueil rappelle de sauvegarder après 90 jours.',
    ],
    show: [{ gear: true, side: 'left', title: 'Réglages', text: 'Exporter et importer mes données sont dans les réglages.' }],
  },
  {
    id: 'data-trash',
    theme: 'data',
    title: 'Supprimer un projet et le récupérer',
    summary: 'Les projets supprimés passent 30 jours dans la corbeille de l’accueil.',
    steps: [
      'Sur l’accueil, cliquez un projet puis Supprimer dans le panneau de droite.',
      'Il va dans la catégorie Corbeille, où il reste 30 jours.',
      'Sélectionnez-le dans la corbeille puis Restaurer pour le récupérer.',
      '« Vider la corbeille » supprime définitivement.',
    ],
  },
];
