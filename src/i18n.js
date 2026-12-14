/* Langue de l'interface du Factsheet creator : anglais par défaut, français en option.
   Les textes du code restent en français et servent de clés : `t('Texte français')` renvoie la traduction
   quand la langue est l'anglais. Les libellés construits avec h() ne sont pas à envelopper : une passe sur le DOM
   (`initI18n`) traduit les textes, placeholders, titres et aria-label de l'interface — jamais le document (.page),
   les champs de saisie ni les zones éditables. Pour ajouter une langue : ajouter un dictionnaire dans LANGS. */

export const LANGS = { en: 'English', fr: 'Français' };
const KEY = 'factsheet-creator-lang';

let lang = 'en';
try {
  const v = localStorage.getItem(KEY);
  if (v && LANGS[v]) lang = v;
} catch (e) {
  /* préférence non lue (voulu : stockage bloqué) */
}
export const getLang = () => lang;

/* français → anglais */
const EN = {
  'Titre du header': 'Header title',
  'Sous-titre du header': 'Header subtitle',
  'Titre de la dataviz': 'Dataviz title',
  'Source de la dataviz': 'Dataviz source',
  'Hauteur minimale de la colonne (px)': 'Column minimum height (px)',
  'Mise en forme': 'Formatting',
  'Rechercher un réglage': 'Search for a setting',
  /* panneau d'élément (tête collante, accordéon) et éditeur de dataviz */
  Avancé: 'Advanced',
  'En-tête': 'Header',
  'Colonne précédente': 'Previous column',
  'Colonne suivante': 'Next column',
  'le contenu dépasse de': 'content overflows by',
  'une partie sera coupée dans le PDF': 'part of it will be cut off in the PDF',
  'Exporter quand même ?': 'Export anyway?',
  'Dépasse de': 'Overflows by',
  'est entièrement hors de la page': 'is entirely off the page',
  'est coupée par le bas de la page': 'is cut off by the bottom of the page',
  'Aller à la section': 'Go to the section',
  'La déplacer sur le verso': 'Move it to the back',
  'La déplacer sur le recto': 'Move it to the front',
  'Section déplacée sur le verso.': 'Section moved to the back.',
  'Section déplacée sur le recto.': 'Section moved to the front.',
  'Entièrement hors de la page': 'Entirely off the page',
  'Coupée par le bas de la page': 'Cut off by the bottom of the page',
  'Ce gabarit a moins de colonnes : le contenu des colonnes en trop serait perdu. Que faire de ce contenu ?':
    'This layout has fewer columns: the content of the extra columns would be lost. What should happen to it?',
  'Le placer dans une nouvelle sous-section, en dessous': 'Move it to a new subsection below',
  'Le supprimer': 'Delete it',
  Réduire: 'Reduce',
  'Contenu déplacé dans une nouvelle sous-section.': 'Content moved to a new subsection.',
  'Contenu des colonnes en trop supprimé.': 'Content of the extra columns deleted.',
  'Annuler le changement de gabarit': 'Undo the layout change',
  'Dupliquer la colonne': 'Duplicate the column',
  'Insérer une colonne à côté (les colonnes deviennent égales)': 'Insert a column beside it (the columns become equal)',
  'Remplacer la colonne suivante': 'Replace the next column',
  'Copier dans une nouvelle sous-section, en dessous': 'Copy into a new subsection below',
  'La colonne suivante contient déjà du contenu. Où mettre la copie ?': 'The next column already has content. Where should the copy go?',
  'Il n’y a plus de place à côté. Où mettre la copie ?': 'There is no room beside it. Where should the copy go?',
  'Colonne dupliquée.': 'Column duplicated.',
  'Annuler la duplication': 'Undo the duplication',
  Proportion: 'Ratio',
  Remplir: 'Fill',
  Voisine: 'Neighbour',
  'Retour à l’aperçu': 'Back to the preview',
  Aperçu: 'Preview',
  /* page */
  Zoom: 'Zoom',
  Ajuster: 'Fit',
  Langue: 'Language',
  Couleurs: 'Colours',
  Cadre: 'Frame',
  'Fond du cadre': 'Frame background',
  Fond: 'Background',
  'Fond et contour': 'Background and outline',
  Disposition: 'Layout',
  Replier: 'Collapse',
  Déplier: 'Expand',
  'Aucun réglage ne correspond à': 'No setting matches',
  'Effacer la recherche': 'Clear search',
  'Abandonner les modifications de la dataviz ?': 'Discard your changes to the dataviz?',
  Abandonner: 'Discard',
  'Glisser un élément pour changer son ordre : les autres se réajustent en gardant des écarts proportionnels.':
    'Drag an item to change its order: the others readjust, keeping proportional gaps.',
  'Modifier, renommer ou ajouter des couleurs': 'Edit, rename or add colours',
  'Nom de la couleur': 'Colour name',
  'Couleurs du document': 'Document colours',
  'Type de contenu': 'Content type',
  Espacement: 'Spacing',
  'Marges et espaces': 'Margins and spacing',
  'Pied de page': 'Footer',
  'Pied de page du recto': 'Front footer',
  'Pied de page du verso': 'Back footer',
  'Dans la marge basse de chaque page, au style Source. Vide = pas de pied de page.':
    'In the bottom margin of each page, in the Source style. Empty = no footer.',
  Défini: 'Set',
  'Aligner en bas de la page': 'Align to the bottom of the page',
  'Toute la hauteur': 'Full height',
  'Hauteur de la section': 'Section height',
  'Taille du texte': 'Text size',
  'Ajuster pour tenir': 'Fit to page',
  'Réduire le texte': 'Smaller text',
  'Agrandir le texte': 'Larger text',
  'Le contenu dépasse de la page.': 'The content overflows the page.',
  Alertes: 'Alerts',
  'Gagner de la place': 'Save space',
  'Ajuster le texte pour tenir': 'Fit text to page',
  'Espacement serré': 'Tight spacing',
  'Interlignage serré': 'Tight line spacing',
  'Texte à': 'Text at',
  'Texte ajusté à': 'Text fitted at',
  'Le texte est déjà à la plus grande taille qui tient': 'The text is already at the largest size that fits',
  'Même à 80 %, le contenu dépasse. Essayez « Gagner de la place » ou déplacez une section.':
    'Even at 80 %, the content overflows. Try “Save space” or move a section.',
  'Plus rien à resserrer : déplacez une section ou raccourcissez un texte.': 'Nothing left to tighten: move a section or shorten a text.',
  'Même à 80 %, le contenu dépasse.': 'Even at 80 %, the content overflows.',
  'Appliquer aux': 'Apply to',
  'Styles de paragraphe…': 'Paragraph styles…',
  'Taille de tous les textes': 'Size of all text',
  'Corps (pt)': 'Size (pt)',
  'Interlignage (pt)': 'Line spacing (pt)',
  'Corps plus petit': 'Smaller size',
  'Corps plus grand': 'Larger size',
  'Interlignage plus serré': 'Tighter line spacing',
  'Interlignage plus large': 'Looser line spacing',
  'Revenir au style du gabarit': 'Back to the template style',
  Corps: 'Size',
  'Titres de section': 'Section titles',
  'Titres de sous-section et de carte': 'Subsection and card titles',
  Tableaux: 'Tables',
  'Titres et sources des dataviz, légendes d’image': 'Dataviz titles and sources, image captions',
  'Chiffres clés': 'Key figures',
  'Dans la page': 'On the page',
  'Moins de': 'Under',
  'lisibilité à l’impression': 'may be hard to read in print',
  Tient: 'Fits',
  'dans le document': 'in the document',
  'Non utilisé': 'Not used',
  'Très serré': 'Very tight',
  'Césure automatique partout': 'Automatic hyphenation everywhere',
  Caractère: 'Character',
  'Espace avant (px)': 'Space before (px)',
  'Espace après (px)': 'Space after (px)',
  'Espace avant (px) : moins': 'Less space before',
  'Espace avant (px) : plus': 'More space before',
  'Espace après (px) : moins': 'Less space after',
  'Espace après (px) : plus': 'More space after',
  Espaces: 'Spacing',
  'Interlettrage (‰)': 'Letter spacing (‰)',
  'Interlettrage plus large': 'Wider letter spacing',
  'Interlettrage plus serré': 'Tighter letter spacing',
  'Le header garde toujours ses styles. Cliquez sur un style pour le modifier.':
    'The header always keeps its styles. Click a style to edit it.',
  'Modifier le style': 'Edit style',
  'Rétablir tous les styles': 'Reset all styles',
  modifié: 'modified',
  modifiés: 'modified',
  'Police, couleur, interlettrage et espaces s’appliquent aux paragraphes de ce style dans les blocs de texte ; une couleur choisie pour une section, une colonne ou une cellule l’emporte, comme les réglages avancés d’un bloc.':
    'Font, colour, letter spacing and spacing apply to paragraphs of this style in text blocks; a colour chosen for a section, column or cell wins, as do a block’s advanced settings.',
  'Réinitialiser le texte': 'Reset text settings',
  'réglages du texte': 'text settings',
  'Ajouter une colonne': 'Add a column',
  'Nouvelle section': 'New section',
  'Nouvelle sous-section': 'New subsection',
  'Gris clair': 'Light grey',
  'Annuler l’action': 'Undo',
  Édition: 'Edit',
  Rétablir: 'Redo',
  'Rétablir la valeur d’origine': 'Restore the original value',
  'Couleurs du document…': 'Document colours…',
  'Historique des modifications': 'Edit history',
  'Historique des modifications…': 'Edit history…',
  'Ouverture du document': 'Document opened',
  Modification: 'Edit',
  'Section ajoutée': 'Section added',
  'Section supprimée': 'Section deleted',
  'Sous-section ajoutée': 'Subsection added',
  'Sous-section supprimée': 'Subsection deleted',
  'Colonne ajoutée': 'Column added',
  'Colonne supprimée': 'Column deleted',
  'Éléments déplacés': 'Items moved',
  réglage: 'setting',
  texte: 'text',
  titre: 'title',
  'sous-titre': 'subtitle',
  surtitre: 'overline',
  fond: 'background',
  'couleur du texte': 'text colour',
  contour: 'outline',
  'couleur du contour': 'outline colour',
  colonnes: 'columns',
  page: 'page',
  'alignement vertical': 'vertical alignment',
  alignement: 'alignment',
  espacement: 'spacing',
  'format des nombres': 'number format',
  image: 'image',
  légende: 'caption',
  logo: 'logo',
  couleurs: 'colours',
  'noms des couleurs': 'colour names',
  dataviz: 'dataviz',
  carte: 'card',
  'chiffre clé': 'key figure',
  'type de contenu': 'content type',
  images: 'images',
  'nom du fichier': 'file name',
  Marges: 'Margins',
  Sections: 'Sections',
  'Sous-sections': 'Subsections',
  Serré: 'Tight',
  Large: 'Wide',
  'Glisser la section (ou la page)': 'Drag the section (to reorder or change page)',
  'Afficher le titre': 'Show title',
  'affichage du titre': 'title visibility',
  'Factsheets gardées dans ce navigateur': 'Factsheets kept in this browser',
  'Impression.': 'Print.',
  'Bureautique.': 'Office.',
  'Écran.': 'Screen.',
  '300 dpi': '300 dpi',
  '150 dpi': '150 dpi',
  '72 dpi': '72 dpi',
  'Format de la feuille, profil du PDF et résolution des images au choix.':
    'Sheet format, PDF profile and image resolution of your choice.',
  'Pour l’e-mail et la lecture à l’écran : couleurs de l’écran, A4 net, images à 72 dpi (fichier léger), liens cliquables.':
    'For e-mail and on-screen reading: screen colours, A4 trimmed, images at 72 dpi (light file), clickable links.',
  'Écran — RVB, 72 dpi': 'Screen — RGB, 72 dpi',
  'Pour l’imprimeur : PDF/X-4, profil ISO Coated v2 300 % incorporé, images à 300 dpi.':
    'For the printer: PDF/X-4, ISO Coated v2 300% profile embedded, images at 300 dpi.',
  'Impression — CMJN, 300 dpi, FOGRA39': 'Print — CMYK, 300 dpi, FOGRA39',
  'Résolution des images': 'Image resolution',
  Usage: 'Use',
  'Enregistré dans ce navigateur.': 'Saved in this browser.',
  'Impossible d’enregistrer dans ce navigateur (stockage indisponible ou plein). Enregistrez un fichier (.json).':
    'Cannot save in this browser (storage unavailable or full). Save a file (.json).',
  Accueil: 'Home',
  'Afficher l’accueil au lancement': 'Show home at launch',
  'Ces projets sont gardés dans ce navigateur seulement. Enregistrez un fichier (.json) pour le garder ailleurs.':
    'These projects are kept in this browser only. Save a file (.json) to keep it elsewhere.',
  Ouverts: 'Open',
  'Fermer l’accueil': 'Close home',
  'Fermer l’accueil (Échap)': 'Close home (Esc)',
  'Nouvelle factsheet': 'New factsheet',
  'Onglet ouvert': 'Open tab',
  'Onglet actif': 'Active tab',
  /* menu Fichier (sous-menu Ouvrir récents) et corbeille de l'accueil */
  'Ouvrir un fichier…': 'Open a file…',
  'Ouvrir récents': 'Open recent',
  'Aucun projet récent': 'No recent projects',
  'Tous les projets…': 'All projects…',
  Enregistrer: 'Save',
  'Télécharger le fichier (.json)': 'Download the file (.json)',
  'Exporter en PDF…': 'Export as PDF…',
  'Aucune factsheet ouverte': 'No factsheet open',
  Corbeille: 'Trash',
  'Mettre à la corbeille': 'Move to trash',
  Factsheet: 'Factsheet',
  'supprimé le {}': 'deleted on {}',
  'Effacé dans {} j': 'Erased in {} d',
  Restaurer: 'Restore',
  '« {} » restauré.': '“{}” restored.',
  'Supprimer définitivement': 'Delete permanently',
  'Supprimer définitivement « {} » ? Cette action est irréversible.': 'Delete “{}” permanently? This cannot be undone.',
  '« {} » est dans la corbeille ({} jours).': '“{}” is in the trash ({} days).',
  'Vider la corbeille ? Les {} éléments seront supprimés définitivement.': 'Empty the trash? The {} items will be deleted permanently.',
  'Vider la corbeille': 'Empty trash',
  'Double-cliquez sur une carte pour la restaurer.': 'Double-click a card to restore it.',
  'Les projets supprimés restent ici {} jours, puis sont effacés.': 'Deleted projects stay here for {} days, then are erased.',
  'Corbeille indisponible dans ce navigateur : une suppression y est définitive.':
    'Trash unavailable in this browser: deleting is permanent.',
  'La corbeille est vide.': 'The trash is empty.',
  'Accueil : tous les projets': 'Home: all projects',
  à: 'at',
  pixels: 'pixels',
  'Évite de rogner les traits de bord. Décochée : l’image a exactement la largeur choisie.':
    'Keeps edge strokes from being clipped. Unchecked: the image has exactly the chosen width.',
  'Marge de 4 px autour du dessin': '4 px margin around the drawing',
  Autre: 'Other',
  'Bureautique · 150 dpi': 'Office · 150 dpi',
  'Écran · 96 dpi (1 px = 1 pixel)': 'Screen · 96 dpi (1 px = 1 pixel)',
  'Résolution en dpi': 'Resolution in dpi',
  Unité: 'Unit',
  'Largeur de la dataviz': 'Dataviz width',
  Largeur: 'Width',
  'Largeur en px': 'Width in px',
  'Gabarit de largeur': 'Width preset',
  'Colonne actuelle': 'Current column',
  'Nouvelle dataviz': 'New dataviz',
  /* espace de travail : onglets, brouillons, fichiers récents (editor/workspace.js, editor/tabs-ui.js) */
  'Sans titre': 'Untitled',
  'Documents ouverts': 'Open documents',
  'Nouvel onglet': 'New tab',
  'Fermer l’onglet': 'Close tab',
  'Modifié depuis le dernier export': 'Modified since last export',
  'Brouillon enregistré': 'Draft saved',
  /* une seule fenêtre écrit (src/writer.js) */
  'Lecture seule : Factsheet creator est ouvert dans une autre fenêtre.': 'Read-only: Factsheet creator is open in another window.',
  'Lecture seule (ouvert dans une autre fenêtre)': 'Read-only (open in another window)',
  'Factsheet creator est ouvert dans une autre fenêtre — modifications désactivées':
    'Factsheet creator is open in another window — editing disabled',
  'L’autre fenêtre de Factsheet creator a été fermée — modifications désactivées ici':
    'The other Factsheet creator window was closed — editing disabled here',
  'Travailler ici': 'Work here',
  'Lecture seule': 'Read-only',
  'L’autre fenêtre a une modification en cours (fenêtre ou éditeur ouvert). Terminez-la, puis réessayez.':
    'The other window has an edit in progress (dialog or editor open). Finish it, then try again.',
  'L’autre fenêtre ne répond pas. Affichez-la un instant, puis réessayez.':
    'The other window is not responding. Bring it up for a moment, then try again.',
  'Factsheet creator est ouvert dans une autre fenêtre. Y enregistrer tout et le passer en lecture seule pour écrire ici ?':
    'Factsheet creator is open in another window. Save everything there and make it read-only so this page can write?',
  Continuer: 'Continue',
  'Annulé : rien n’a été écrit.': 'Cancelled: nothing was written.',
  'L’éditeur a une modification en cours (fenêtre ou éditeur ouvert). Terminez-la, puis réessayez.':
    'The editor has an edit in progress (dialog or editor open). Finish it, then try again.',
  'L’éditeur ne répond pas. Affichez sa fenêtre un instant, puis réessayez.':
    'The editor is not responding. Bring its window up for a moment, then try again.',
  'Brouillon non enregistré : stockage du navigateur plein': 'Draft not saved: browser storage full',
  'Brouillon du document actif seulement (IndexedDB indisponible)': 'Draft of the active document only (IndexedDB unavailable)',
  'Les brouillons restent dans ce navigateur. Fichier › Enregistrer, ou Fichier › Télécharger le fichier (.json) pour garder une copie ailleurs.':
    'Drafts stay in this browser. File › Save, or File › Download the file (.json) to keep a copy elsewhere.',
  'Impossible de garder une copie dans ce navigateur (stockage indisponible ou plein). Fermer l’onglet quand même ? Son brouillon sera supprimé.':
    'Could not keep a copy in this browser (storage unavailable or full). Close the tab anyway? Its draft will be deleted.',
  'gardé dans ce navigateur (accueil › Factsheets).': 'kept in this browser (home › Factsheets).',
  'Ce fichier est déjà ouvert : son onglet est affiché.': 'This file is already open: showing its tab.',
  'Ce fichier est déjà ouvert dans un onglet, avec un contenu différent. Ouvrir aussi cette version dans un nouvel onglet ?':
    'This file is already open in a tab, with different content. Also open this version in a new tab?',
  'Ouvrir une copie': 'Open a copy',
  'Cette copie locale n’existe plus.': 'This local copy no longer exists.',
  'Ouvrir…': 'Open…',
  'Aperçu 3D': '3D preview',
  'Fichier de projet invalide.': 'Invalid project file.',
  'Image illisible.': 'Unreadable image.',
  'à la taille actuelle': 'at the current size',
  'Cadrage de l’image': 'Image framing',
  horizontal: 'horizontal',
  vertical: 'vertical',
  Cadrage: 'Framing',
  'Centrer l’image': 'Center the image',
  'Glissez la zone claire : c’est la partie gardée.': 'Drag the light area: it is the part that is kept.',
  'Choisir une image': 'Choose an image',
  'Choisir une image déjà dans le document ou dans le dépôt': 'Choose an image already in the document or in the repository',
  'Coller l’élément ou une image': 'Paste the element or an image',
  'Déposez l’image sur une colonne image, une carte, le logo ou l’image du header.':
    'Drop the image on an image column, a card, the logo or the header image.',
  'Pour coller une image, sélectionnez d’abord une colonne image, une carte ou le header.':
    'To paste an image, first select an image column, a card or the header.',
  'Logo remplacé.': 'Logo replaced.',
  'Image importée.': 'Image imported.',
  'Ou déposez une image sur l’aperçu, ou collez-la (Cmd/Ctrl + V).': 'Or drop an image on the preview, or paste it (Cmd/Ctrl + V).',
  'Format non pris en charge': 'Unsupported format',
  'Photo d’iPhone (HEIC) : exportez-la en JPEG (Photos › Exporter, ou Aperçu › Exporter), puis importez le JPEG.':
    'iPhone photo (HEIC): export it as JPEG (Photos › Export, or Preview › Export), then import the JPEG.',
  'Fichier vectoriel : enregistrez-le en SVG (ou en PNG), puis importez-le.': 'Vector file: save it as SVG (or PNG), then import it.',
  'Enregistrez l’image en PNG ou en JPEG, puis importez-la.': 'Save the image as PNG or JPEG, then import it.',
  'Formats acceptés : PNG, JPEG, WebP, GIF, AVIF et SVG.': 'Accepted formats: PNG, JPEG, WebP, GIF, AVIF and SVG.',
  'Formats acceptés : PNG, JPEG, WebP, GIF et AVIF.': 'Accepted formats: PNG, JPEG, WebP, GIF and AVIF.',
  'SVG trop lourd (plus de 2 Mo) : simplifiez-le ou enregistrez-le en PNG.': 'SVG too heavy (over 2 MB): simplify it or save it as PNG.',
  'Aller à l’image': 'Go to the image',
  'Image du header': 'Header image',
  Recto: 'Front',
  Verso: 'Back',
  recto: 'front',
  verso: 'back',
  'Exporter en PDF': 'Export to PDF',
  Annuler: 'Cancel',
  'Ce texte': 'This text',
  'Toutes les valeurs': 'All values',
  'Toutes les graduations': 'All tick labels',
  'Tous les libellés de la légende': 'All legend labels',
  'Tous les écarts': 'All differences',
  'Note de la légende': 'Legend note',
  'Couleur de l’icône': 'Icon colour',
  'Texte de la dataviz (réglage)': 'Dataviz text (setting)',
  'Glisser pour déplacer la ligne (flèches : un rang)': 'Drag to move the row (arrow keys: one step)',
  'Glisser pour déplacer la colonne (flèches : un rang)': 'Drag to move the column (arrow keys: one step)',
  'Déplacer la ligne': 'Move the row',
  'Déplacer la colonne': 'Move the column',
  'Comme tous les textes': 'Same as all texts',
  'Tous les textes': 'All texts',
  'Valeurs (chiffres des graphiques)': 'Values (chart figures)',
  'Selon la dataviz (fin)': 'Per dataviz (thin)',
  'Arrondi des coins (px)': 'Corner radius (px)',
  'Contours et arrondis': 'Outlines and corners',
  'Couleur des contours': 'Outline colour',
  'Épaisseur des contours': 'Outline width',
  ppp: 'dpi',
  'assez pour l’impression (300 ppp)': 'enough for print (300 dpi)',
  'trop peu : l’image sera floue': 'too low: the image will look blurry',
  'convient à l’écran, juste pour l’impression': 'fine on screen, borderline for print',
  'il faut': 'needed:',
  'Image de fond du header': 'Header background image',
  'une fois cadrée sur le header': 'once fitted to the header',
  'Pour l’impression (300 ppp), il faut au moins': 'For print (300 dpi), you need at least',
  'En dessous de 150 ppp, l’image sera floue, même à l’écran.': 'Below 150 dpi the image will look blurry, even on screen.',
  'Elle conviendra à l’écran et aux exports légers.': 'It will be fine on screen and for light exports.',
  'Utiliser quand même': 'Use anyway',
  'L’image est très différente du format du header': 'The image shape is very different from the header',
  'en sera coupé.': 'of it will be cropped.',
  'Image recadrée sur tout le header, sous le texte. Pour l’impression (300 ppp) : au moins':
    'Image fitted to the whole header, under the text. For print (300 dpi): at least',
  'Importer une image…': 'Import an image…',
  'Cadrage vertical': 'Vertical framing',
  'Retirer l’image de fond du header ?': 'Remove the header background image?',
  'Image de fond': 'Background image',
  'Image de fond du header…': 'Header background image…',
  'Accueil du projet': 'Project home',
  /* accueil des projets (editor/home.js) */
  Factsheets: 'Factsheets',
  'Projet sélectionné': 'Selected project',
  Désélectionner: 'Deselect',
  'Double-cliquez sur une carte pour l’ouvrir directement.': 'Double-click a card to open it directly.',
  'Aucun projet ne correspond à la recherche.': 'No project matches the search.',
  'Aucun projet dans cette catégorie.': 'No project in this category.',
  'Rechercher un projet': 'Search projects',
  Catégories: 'Categories',
  Ouvrir: 'Open',
  /* accueil d'un projet dataviz (vizhome.js) */
  /* grilles des dataviz pour tout un document ou un projet (vizgrid.js) */
  Grilles: 'Grids',
  'Grilles des dataviz': 'Dataviz grids',
  Mixte: 'Mixed',
  Affichée: 'Shown',
  Masquée: 'Hidden',
  'Aucune dataviz à grille': 'No dataviz with a grid',
  'Couleur de la grille': 'Grid colour',
  'S’applique tout de suite à toutes les dataviz à grille du document et aux nouvelles ; chacune reste réglable à part.':
    'Applies straight away to every dataviz with a grid in the document, and to new ones; each can still be set on its own.',
  'S’applique tout de suite à toutes les dataviz à grille du projet et aux nouvelles ; chacune reste réglable à part.':
    'Applies straight away to every dataviz with a grid in the project, and to new ones; each can still be set on its own.',
  Graisse: 'Weight',
  Gabarit: 'Template',
  gabarit: 'template',
  'Réglages du projet': 'Project settings',
  Formes: 'Shapes',
  Modifié: 'Changed',
  'Ce navigateur': 'This browser',
  'Factsheet ouverte': 'Open factsheet',
  'Aucun autre projet dataviz dans ce navigateur.': 'No other dataviz project in this browser.',
  'Reprendre ce réglage de :': 'Take this setting from:',
  Reprendre: 'Take',
  'Reprendre…': 'Take from…',
  Réinitialiser: 'Reset',
  Ouverte: 'Open',
  'Cliquez sur une dataviz pour la voir seule dans l’aperçu ; double-cliquez pour l’ouvrir.':
    'Click a dataviz to see it alone in the preview; double-click to open it.',
  'Vide = style du gabarit. Corps en pt, interlignage en px. Survolez une ligne pour repérer ses textes dans l’aperçu.':
    'Empty = template style. Size in pt, line spacing in px. Hover a row to spot its texts in the preview.',
  'Par défaut pour toutes les dataviz du projet ; un réglage choisi dans une dataviz garde la priorité.':
    'Default for all the project’s datavizzes; a setting chosen in a dataviz takes priority.',
  'Fond des dataviz du projet, dans l’aperçu et à l’export (PNG avec fond, JPG).':
    'Background of the project’s datavizzes, in the preview and when exporting (PNG with background, JPG).',
  'Valeurs proposées à l’ouverture de la fenêtre d’export pour toutes les dataviz du projet ; vide = celles de ce navigateur.':
    'Values offered when the export window opens, for all the project’s datavizzes; empty = this browser’s.',
  'Résolution (dpi)': 'Resolution (dpi)',
  'Largeur des nouvelles dataviz': 'Width of new datavizzes',
  'Donner cette largeur à toutes les dataviz du projet ?': 'Give this width to all the project’s datavizzes?',
  'Appliquer à toutes les dataviz': 'Apply to all datavizzes',
  'Dataviz montrées dans l’aperçu': 'Datavizzes shown in the preview',
  'Toutes les dataviz': 'All datavizzes',
  'Courbes et points': 'Lines and points',
  Barres: 'Bars',
  'Unité de la largeur': 'Width unit',
  'Marge autour de l’image': 'Margin around the image',
  'Épaisseur des courbes': 'Line thickness',
  'Espace entre les barres d’un groupe': 'Space between bars in a group',
  'Selon chaque dataviz': 'Per dataviz',
  'Celui de ce navigateur': 'This browser’s',
  'Celle de ce navigateur': 'This browser’s',
  'Renommer la dataviz': 'Rename the dataviz',
  'Légende (axes, libellés)': 'Caption (axes, labels)',
  'Interlignage (px)': 'Line spacing (px)',
  'Aucun (blanc)': 'None (white)',
  'Revenir à la dataviz': 'Back to the dataviz',
  'Vide = style du gabarit. Corps en pt, interlignage en px.': 'Empty = template style. Size in pt, line spacing in px.',
  'Valeur de la cellule (onglet Données)': 'Cell value (Data tab)',
  'Choisir le type de dataviz': 'Choose the dataviz type',
  'Le type se change ensuite à tout moment dans l’éditeur (carte Type).': 'You can change the type at any time in the editor (Type card).',
  Exporter: 'Export',
  Terminer: 'Done',
  'Personnalisé (poignées entre les colonnes)': 'Custom (handles between the columns)',
  'Importer une icône ou une image…': 'Import an icon or an image…',
  'Image illisible ou trop lourde.': 'Unreadable or too large image.',
  'Icônes et images importées (SVG, PNG, JPEG…) : disponibles dans chaque choix d’icône du document, par exemple comme drapeau sous une barre. Les retirer les retire partout.':
    'Imported icons and images (SVG, PNG, JPEG…): available in every icon choice of the document, for example as a flag under a bar. Removing one removes it everywhere.',
  'Toute la colonne': 'Whole column',
  'Couleur de la colonne': 'Column colour',
  'Médias importés…': 'Imported media…',
  'Médias importés': 'Imported media',
  'Aucun média importé.': 'No imported media.',
  'Copier l’erreur': 'Copy the error',
  Placement: 'Placement',
  'Libre (glisser dans l’aperçu)': 'Free (drag in the preview)',
  'Au-dessus du contenu': 'Above the content',
  'En dessous du contenu': 'Below the content',
  'Glisser un texte « libre » dans l’aperçu pour le placer où l’on veut dans la colonne ; « au-dessus » ou « en dessous » le met dans le flux, avant ou après le contenu.':
    'Drag a “free” text in the preview to place it anywhere in the column; “above” or “below” puts it in the flow, before or after the content.',
  'Titre de la dataviz (facultatif) — styles de paragraphe : titre 1, titre 2, chiffre clé…':
    'Dataviz title (optional) — paragraph styles: heading 1, heading 2, key figure…',
  'Textes libres': 'Free texts',
  'Ajouter un texte': 'Add a text',
  'X (% de la colonne)': 'X (% of the column)',
  'Largeur (%)': 'Width (%)',
  'Y (px)': 'Y (px)',
  'Chiffre clé (petit)': 'Key figure (small)',
  'Hauteur ajustée au contenu': 'Fit height to content',
  'Style de paragraphe': 'Paragraph style',
  'Titre 1': 'Heading 1',
  'Titre 2': 'Heading 2',
  Légende: 'Caption',
  'Texte libre': 'Free text',
  Position: 'Position',
  'En dessous': 'Below',
  'Position de la légende': 'Legend position',
  'Activez « Afficher le total au centre » ou « Afficher les valeurs » pour régler ce format.':
    'Turn on “Show the total in the centre” or “Show values” to set this format.',
  'Activez « Afficher les noms sur les arcs » pour sortir ceux qui ne tiennent pas.':
    'Turn on “Show names on the arcs” to move out the ones that don’t fit.',
  'Afficher les valeurs (sous les noms, quand la place suffit)': 'Show values (under the names, when there is room)',
  'Choisissez « Tous » ou « Dernier seulement » pour régler la forme des points.': 'Choose “All” or “Last only” to set the point shape.',
  'Contour des points': 'Point outline',
  'Creux (contour seul)': 'Hollow (outline only)',
  'Désactivez « Barres de même longueur » : à 100 %, chaque barre a sa propre échelle.':
    'Turn off “Bars of equal length”: at 100%, each bar has its own scale.',
  'Espace entre les événements': 'Space between events',
  'Forme des points': 'Point shape',
  Losange: 'Diamond',
  'Noms des petites parts à l’extérieur, reliés par un trait': 'Names of small slices outside, joined by a line',
  'Sans contour': 'No outline',
  'Trait fin': 'Thin line',
  Triangle: 'Triangle',
  'Position horizontale du sunburst': 'Horizontal position of the sunburst',
  'Position horizontale des bulles': 'Horizontal position of the bubbles',
  'Position horizontale des pictogrammes': 'Horizontal position of the pictograms',
  'Ordre des parts': 'Order of the parts',
  'Par valeur (plus grande d’abord)': 'By value (largest first)',
  'Ordre des données': 'Data order',
  'Range les lignes de la plus grande à la plus petite valeur (total des colonnes de données)':
    'Sorts the rows from largest to smallest value (total of the data columns)',
  'Remet les étiquettes déplacées à leur place d’origine': 'Puts moved labels back in their original place',
  'Tirer la poignée du centre pour déplacer les bulles · cliquer une bulle ou un nom pour le régler':
    'Pull the centre handle to move the bubbles · click a bubble or a name to set it',
  'Glisser le nom d’un point pour le déplacer (un trait le relie à son point) · cliquer un point ou un nom pour le régler':
    'Drag a point’s name to move it (a line links it to its point) · click a point or a name to set it',
  'À gauche du graphique': 'Left of the chart',
  'À droite du graphique': 'Right of the chart',
  'Libre (glissée dans l’aperçu)': 'Free (dragged in the preview)',
  'Alignement de la légende': 'Legend alignment',
  'Au centre': 'Centre',
  'Au milieu': 'Middle',
  'Affichez la légende en haut ou en bas pour l’aligner.': 'Show the legend at the top or bottom to align it.',
  'Hauteur de la légende sur le côté': 'Height of the side legend',
  'Affichez la légende à gauche ou à droite du graphique pour régler sa hauteur.':
    'Show the legend left or right of the chart to set its height.',
  'Aimants pour glisser la légende': 'Magnets when dragging the legend',
  'Affichez la légende pour la glisser dans l’aperçu.': 'Show the legend to drag it in the preview.',
  'Choisissez « En légende » pour les noms des colonnes de données.': 'Choose “In a legend” for the data column names.',
  'Sous l’anneau': 'Below the ring',
  'Au-dessus de l’anneau': 'Above the ring',
  'Choisissez « Légende » (ou Auto) dans Libellés pour placer la légende.': 'Choose “Legend” (or Auto) in Labels to place the legend.',
  'Glisser la légende pour la déplacer (Alt : sans aimants)': 'Drag the legend to move it (Alt: no magnets)',
  'Dans les barres': 'Inside the bars',
  'Épaisseur des barres': 'Bar thickness',
  'Forme du trait': 'Line shape',
  Droit: 'Straight',
  Lissé: 'Smooth',
  'En escalier': 'Stepped',
  Points: 'Points',
  Tous: 'All',
  'Dernier seulement': 'Last only',
  'Aire sous la courbe': 'Area under the curve',
  'Épaisseur du trait': 'Line thickness',
  Moyen: 'Medium',
  Épais: 'Thick',
  'Très épais': 'Extra thick',
  'Taille des points': 'Point size',
  Petit: 'Small',
  'Choisissez « Tous » ou « Dernier seulement » pour régler la taille des points.': 'Choose “All” or “Last only” to set the point size.',
  'En bout de courbe': 'At line end',
  'Trait en tirets': 'Dashed line',
  Fine: 'Thin',
  Normale: 'Normal',
  Épaisse: 'Thick',
  'Très épaisse': 'Extra thick',
  'Espace entre les lignes': 'Space between rows',
  'Espace entre les barres d’une même ligne': 'Space between bars of the same row',
  'Espace entre les groupes de barres': 'Space between bar groups',
  'Espace entre les barres d’un même groupe': 'Space between bars of the same group',
  'Valeurs dans les barres': 'Values inside the bars',
  Exposant: 'Superscript',
  Indice: 'Subscript',
  'Entrée = nouveau paragraphe · Maj + Entrée = retour à la ligne': 'Enter = new paragraph · Shift + Enter = line break',
  'Cercle autour de l’icône': 'Circle around the icon',
  'Espace entre les éléments': 'Space between items',
  Réduit: 'Reduced',
  'Accolade : espace avant la liste': 'Bracket: space before the list',
  'Accolade : trait de liaison (px)': 'Bracket: link line (px)',
  'Aucun (anneau seul)': 'None (ring only)',
  'Trait de liaison : longueur au-delà de la colonne (px)': 'Link line: length beyond the column (px)',
  'Trait de liaison : couleur': 'Link line: colour',
  'Au-dessus': 'Above',
  'Libellés dans les barres': 'Labels inside the bars',
  'Accolade à gauche': 'Bracket on the left',
  Hachures: 'Stripes',
  'Couleur de la barre': 'Bar colour',
  'Couleur du reste de la barre': 'Colour of the rest of the bar',
  'Icône de l’en-tête': 'Heading icon',
  'Ou glisser la poignée sous la colonne dans l’aperçu : elle se cale sur la colonne voisine.':
    'Or drag the handle under the column in the preview: it snaps to the neighbouring column.',
  'Glisser : hauteur du contenu (se cale sur la colonne voisine) · double-clic : adapter à la colonne voisine':
    'Drag: content height (snaps to the neighbouring column) · double-click: match the neighbouring column',
  'Hauteur du contenu': 'Content height',
  'Annuler (Cmd/Ctrl + Z)': 'Undo (Cmd/Ctrl + Z)',
  'Annuler la dernière modification': 'Undo the last change',
  'Rétablir (Cmd/Ctrl + Maj + Z)': 'Redo (Cmd/Ctrl + Shift + Z)',
  'Rétablir la modification annulée': 'Redo the undone change',
  'A4 net — 210 × 297 mm': 'A4 trimmed — 210 × 297 mm',
  'Sans fond perdu ni repères.': 'No bleed or marks.',
  'Fond perdu 3 mm — 216 × 303 mm': '3 mm bleed — 216 × 303 mm',
  'Les fonds colorés débordent de 3 mm sur les 4 côtés.': 'Coloured backgrounds extend 3 mm past all four edges.',
  'Fond perdu 3 mm + traits de coupe — 228 × 315 mm': '3 mm bleed + crop marks — 228 × 315 mm',
  'Pour l’imprimeur : fond perdu et repères de coupe (feuille de 228 × 315 mm).':
    'For the printer: bleed and crop marks (228 × 315 mm sheet).',
  'Espace de stockage du navigateur plein : les dernières modifications ne sont pas enregistrées. Enregistrez le projet (.json) et allégez les images.':
    'Browser storage is full: the latest changes are not saved. Save the project (.json) and use lighter images.',
  /* panneau document */
  Document: 'Document',
  'Nom du fichier': 'File name',
  'Bleu UE': 'EU blue',
  'Format des nombres': 'Number format',
  'Sélectionnez un élément dans la structure (à gauche) ou sur la page pour modifier ses propriétés.':
    'Select an element in the structure (left) or on the page to edit its properties.',
  Bleu: 'Blue',
  'Bleu ciel': 'Sky blue',
  Ardoise: 'Slate',
  Blanc: 'White',
  /* header */
  Surtitre: 'Overline',
  'Titre (taille fixe)': 'Title (fixed size)',
  'Couleur de fond': 'Background colour',
  Logo: 'Logo',
  'Les 4 versions ont la même taille (138 × 42 px). PNG transparent ou SVG.':
    'The 4 versions share the same size (138 × 42 px). Transparent PNG or SVG.',
  personnalisé: 'custom',
  original: 'original',
  'Charger une autre image…': 'Load another image…',
  'Rétablir l’original': 'Restore the original',
  'Image par défaut': 'Default image',
  Défaut: 'Default',
  Mono: 'Mono',
  'Blanc (white)': 'White',
  Négatif: 'Negative',
  vide: 'empty',
  'Images du header': 'Header images',
  'Image affichée (132 px de haut, largeur selon l’image) — choisissez dans la bibliothèque :':
    'Image shown (132 px high, width follows the image) — pick one from the library:',
  'Famille de logos': 'Logo family',
  'Image du dépôt': 'Repository image',
  'Choisir…': 'Choose…',
  Racine: 'Root',
  'Dans ce document': 'In this document',
  'Aucune image': 'No image',
  'Seulement dans ce navigateur : à déposer dans le dépôt GitHub pour la conserver':
    'Only in this browser: drop it in the GitHub repository to keep it',
  'Images du document': 'Document images',
  'Parcourir…': 'Browse…',
  'Bibliothèque du dépôt (assets/header/) :': 'Repository library (assets/header/):',
  'Logo ou image du header : un clic l’applique. Les images du corps se choisissent dans la colonne image.':
    'Header logo or image: click to apply it. Body images are chosen in the image column.',
  'L’icône nuage barré marque une image qui n’est que dans ce navigateur : déposez-la dans assets/ sur GitHub pour la conserver.':
    'The crossed-out cloud icon marks an image that only exists in this browser: drop it in assets/ on GitHub to keep it.',
  Logos: 'Logos',
  'Autres images': 'Other images',
  'Ajouter une image': 'Add an image',
  Renommer: 'Rename',
  'Nom de l’image :': 'Image name:',
  OK: 'OK',
  Remplacer: 'Replace',
  Créer: 'Create',
  Télécharger: 'Download',
  'Supprimer cette image ?': 'Delete this image?',
  Image: 'Image',
  'Remplacer…': 'Replace…',
  'Importer…': 'Import…',
  Retirer: 'Remove',
  'Pas d’image': 'No image',
  /* section / sous-section / colonne */
  Section: 'Section',
  'Titre de section': 'Section title',
  Page: 'Page',
  Supprimer: 'Delete',
  'Sous-section': 'Subsection',
  'Titre de sous-section': 'Subsection title',
  Colonnes: 'Columns',
  Dupliquer: 'Duplicate',
  /* copier-coller de structure (editor/clip.js) */
  Copier: 'Copy',
  Coller: 'Paste',
  'Copier l’élément sélectionné': 'Copy the selected element',
  'Coller l’élément': 'Paste the element',
  copiée: 'copied',
  collée: 'pasted',
  'Copie lourde': 'Heavy copy',
  Mo: 'MB',
  'elle contient des images incorporées.': 'it contains embedded images.',
  'Sélectionnez une section, une sous-section ou une colonne à copier.': 'Select a section, a subsection or a column to copy.',
  'Le presse-papiers ne contient pas d’élément copié dans la Factsheet : rien n’a été collé.':
    'The clipboard does not contain an element copied in the Factsheet: nothing was pasted.',
  'L’élément copié est illisible ou incomplet : rien n’a été collé.': 'The copied element is unreadable or incomplete: nothing was pasted.',
  'Cet élément a été copié depuis une version plus récente de l’app : rechargez la page, puis collez à nouveau.':
    'This element was copied from a newer version of the app: reload the page, then paste again.',
  'Sélectionnez d’abord l’endroit où coller (section, sous-section ou colonne).':
    'First select where to paste (section, subsection or column).',
  'Remplacer la colonne sélectionnée': 'Replace the selected column',
  'Coller dans une nouvelle sous-section, en dessous': 'Paste into a new subsection, below',
  'Annuler le collage': 'Undo the paste',
  'Annuler l’import': 'Undo the import',
  importée: 'imported',
  'sans titre': 'untitled',
  'Importer un élément (.json)…': 'Import an element (.json)…',
  'Déposez l’élément sur une section, une sous-section ou une colonne de l’aperçu.':
    'Drop the element on a section, a subsection or a column of the preview.',
  'Ce fichier n’est pas un élément exporté de la Factsheet : rien n’a été importé.':
    'This file is not an element exported from the Factsheet: nothing was imported.',
  'Ce fichier d’élément est illisible ou incomplet : rien n’a été importé.':
    'This element file is unreadable or incomplete: nothing was imported.',
  'Cet élément a été exporté depuis une version plus récente de l’app : rechargez la page, puis importez-le à nouveau.':
    'This element was exported from a newer version of the app: reload the page, then import it again.',
  'Où le placer ?': 'Where should it go?',
  'Où le placer par rapport à la section sélectionnée ?': 'Where should it go, relative to the selected section?',
  'Où le placer par rapport à la sous-section sélectionnée ?': 'Where should it go, relative to the selected subsection?',
  'Où le placer par rapport à la colonne sélectionnée ?': 'Where should it go, relative to the selected column?',
  'Où le placer par rapport à la section qui contient la sélection ?':
    'Where should it go, relative to the section that contains the selection?',
  'Où le placer par rapport à la sous-section qui contient la colonne sélectionnée ?':
    'Where should it go, relative to the subsection that contains the selected column?',
  'Où le placer dans la section sélectionnée ?': 'Where should it go in the selected section?',
  'En haut du document, avant la première section': 'At the top of the document, before the first section',
  'Après cette section': 'After this section',
  'Avant cette section': 'Before this section',
  'Remplacer cette section': 'Replace this section',
  'À la fin de cette section': 'At the end of this section',
  'Au début de cette section': 'At the start of this section',
  'Après cette sous-section': 'After this subsection',
  'Avant cette sous-section': 'Before this subsection',
  'Remplacer cette sous-section': 'Replace this subsection',
  'Dans une nouvelle sous-section, à la fin de cette section': 'In a new subsection, at the end of this section',
  'Ajouter une colonne à la fin de cette sous-section (les colonnes deviennent égales)':
    'Add a column at the end of this subsection (the columns become equal)',
  'Dans une nouvelle sous-section, après celle-ci': 'In a new subsection, after this one',
  'Insérer une colonne à droite (les colonnes deviennent égales)': 'Insert a column on the right (the columns become equal)',
  'Insérer une colonne à gauche (les colonnes deviennent égales)': 'Insert a column on the left (the columns become equal)',
  'Couleurs ajoutées au document': 'Colours added to the document',
  'Plus de place dans la palette : couleurs remplacées par la plus proche':
    'No room left in the palette: colours replaced by the closest one',
  'nombre(s) de tableau réécrit(s) au format du document.': 'table number(s) rewritten in the document’s number format.',
  '1 colonne': '1 column',
  '2 colonnes': '2 columns',
  '3 colonnes': '3 columns',
  '2 colonnes (2/3 + 1/3)': '2 columns (2/3 + 1/3)',
  '2 colonnes (1/3 + 2/3)': '2 columns (1/3 + 2/3)',
  Contenu: 'Content',
  Texte: 'Text',
  Dataviz: 'Dataviz',
  Format: 'Ratio',
  'Légende (optionnelle)': 'Caption (optional)',
  'Ouvrir l’éditeur de dataviz': 'Open the dataviz editor',
  'Type de dataviz': 'Dataviz type',
  'Élément introuvable': 'Element not found',
  'Votre texte ici. Une ligne = un paragraphe, **gras** avec les astérisques.':
    'Your text here. One line = one paragraph, **bold** with asterisks.',
  /* structure */
  Header: 'Header',
  'Aucune section — glissez-en une ici.': 'No sections — drag one here.',
  'Section sans titre': 'Untitled section',
  'Texte vide': 'Empty text',
  'Glisser pour réordonner ou changer de page': 'Drag to reorder or change page',
  /* survol */
  Colonne: 'Column',
  'Dataviz…': 'Dataviz…',
  'Tableau…': 'Table…',
  Monter: 'Move up',
  Descendre: 'Move down',
  'Sans fond': 'No background',
  /* éditeur de texte et de tableaux */
  Gras: 'Bold',
  Italique: 'Italic',
  Souligné: 'Underline',
  'Liste à puces': 'Bullet list',
  '+ Ajouter': '+ Add',
  '+ Colonne': '+ Column',
  Libellé: 'Label',
  '+ Ligne': '+ Row',
  'Coller un tableau': 'Paste a table',
  'Remplacer les données': 'Replace data',
  /* heatmap : mise en forme des textes (lot 2b) */
  Textes: 'Texts',
  'Noms des lignes': 'Row names',
  'En-têtes de colonnes': 'Column headers',
  'Largeur des noms': 'Name width',
  'Noms sur plusieurs lignes': 'Names on several lines',
  'Aucun document ouvert : créez ou ouvrez un projet.': 'No document open: create or open a project.',
  'Valeurs des barres empilées': 'Stacked bar values',
  'Total au bout de la barre': 'Total at the end of the bar',
  'Valeur de chaque segment': 'Value of each segment',
  'Choisissez « Empilées » (Structure) et activez « Afficher les valeurs » pour choisir ce que montrent les valeurs.':
    'Choose “Stacked” (Structure) and turn on “Show values” to choose what the values show.',
  'Sélectionner la colonne (glisser : plusieurs ; Maj : étendre ; Cmd/Ctrl : ajouter)':
    'Select the column (drag: several; Shift: extend; Cmd/Ctrl: add)',
  'Sélectionner la ligne (glisser : plusieurs ; Maj : étendre ; Cmd/Ctrl : ajouter)':
    'Select the row (drag: several; Shift: extend; Cmd/Ctrl: add)',
  'Tous les libellés': 'All labels',
  'Ce libellé': 'This label',
  'Appliquer à': 'Apply to',
  'Rétablir le style d’origine de tous les libellés': 'Restore the original style of all labels',
  'Revenir au style de tous les libellés': 'Back to the style of all labels',
  'En panneaux (une colonne par panneau)': 'In panels (one column per panel)',
  'Espace entre les panneaux': 'Space between panels',
  'Choisissez « En panneaux » (Structure) pour régler cet espace.': 'Choose “In panels” (Structure) to set this space.',
  'Aucun fond': 'No background',
  'Fond des barres (piste à 100 %)': 'Bar background (100 % track)',
  'Choisissez « En panneaux » (Structure) pour régler ce fond.': 'Choose “In panels” (Structure) to set this background.',
  'Filets pointillés entre les lignes': 'Dotted rules between rows',
  'Choisissez « En panneaux » (Structure) pour afficher ces filets.': 'Choose “In panels” (Structure) to show these rules.',
  'Ouvrir cette dataviz': 'Open this dataviz',
  'Nom de la dataviz': 'Dataviz name',
  'Nom de la dataviz (nom du fichier exporté)': 'Dataviz name (exported file name)',
  'Dupliquer la dataviz': 'Duplicate the dataviz',
  copie: 'copy',
  'Supprimer la dataviz': 'Delete the dataviz',
  'Supprimer la dataviz « {} » ?': 'Delete the dataviz “{}”?',
  'Projet dataviz': 'Dataviz project',
  'Dataviz du projet': 'Project datavizs',
  'Supprimer ce projet dataviz': 'Delete this dataviz project',
  'Supprimer le projet dataviz « {} » et ses dataviz ?': 'Delete the dataviz project “{}” and its datavizs?',
  'Projets dataviz': 'Dataviz projects',
  'Nouveau projet dataviz': 'New dataviz project',
  'Nouveau projet dataviz…': 'New dataviz project…',
  'Sélection copiée.': 'Selection copied.',
  'Copie impossible : utilisez Cmd/Ctrl + C.': 'Copy failed: use Cmd/Ctrl + C.',
  'Tableau copié.': 'Table copied.',
  'Copier le tableau': 'Copy the table',
  'Copier la sélection': 'Copy the selection',
  'Taille (pt)': 'Size (pt)',
  'Couleur du libellé': 'Label colour',
  'Réduire la taille': 'Decrease size',
  'Agrandir la taille': 'Increase size',
  'Mise en forme du libellé': 'Label formatting',
  'Fermer (Échap)': 'Close (Esc)',
  'Alignement des noms': 'Name alignment',
  'En-têtes sur plusieurs lignes': 'Headers on several lines',
  'Affichez les noms des lignes (Axes et grille) pour les mettre en forme.': 'Show the row names (Axes and grid) to format them.',
  'Affichez les noms des colonnes (Axes et grille) pour les mettre en forme.': 'Show the column names (Axes and grid) to format them.',
  'Type de ligne': 'Row type',
  Ligne: 'Row',
  Total: 'Total',
  Taille: 'Size',
  Oui: 'Yes',
  Non: 'No',
  /* heatmap : hiérarchie des lignes et groupes de colonnes */
  'Groupe de colonnes : les colonnes voisines de même groupe sont réunies sous un en-tête commun':
    'Column group: neighbouring columns with the same group share a common header',
  'Remonter d’un niveau': 'Move up a level',
  'Descendre d’un niveau': 'Move down a level',
  'Remonter d’un niveau (1 à 4)': 'Move up a level (1 to 4)',
  'Descendre d’un niveau (1 à 4)': 'Move down a level (1 to 4)',
  Niveau: 'Level',
  'Inverser donnerait {n} colonnes : {max} au plus.': 'Swapping would give {n} columns: {max} at most.',
  'Inverser fait perdre les niveaux, types de ligne et groupes de colonnes. Continuer ?':
    'Swapping loses the levels, row types and column groups. Continue?',
  Inverser: 'Swap',
  'Les lignes deviennent des colonnes et inversement': 'Rows become columns and the other way round',
  'Inverser lignes et colonnes': 'Swap rows and columns',
  'Aucun : le texte garde la couleur du niveau au-dessus. Une couleur choisie dans le texte l’emporte.':
    'None: the text keeps the colour of the level above. A colour chosen within the text takes precedence.',
  'Groupes de colonnes : {g}.': 'Column groups: {g}.',
  'Glisser une case pour changer l’ordre des lignes · glisser un nom vers la droite ou la gauche pour changer son niveau (1 à 4)':
    'Drag a cell to reorder the rows · drag a name right or left to change its level (1 to 4)',
  /* heatmap : masquer des lignes ou des colonnes */
  Masquer: 'Hide',
  Réafficher: 'Show',
  'Tout réafficher': 'Show all',
  'Masquées (données gardées) : {n}': 'Hidden (data kept): {n}',
  ligne: 'row',
  lignes: 'rows',
  colonne: 'column',
  /* aperçu avant import (vizdata.js) */
  'Aperçu de l’import': 'Import preview',
  'Lignes d’en-tête': 'Header rows',
  'Séparateur décimal': 'Decimal separator',
  'Format du document': 'Document format',
  'Point (1,025.5)': 'Point (1,025.5)',
  'Virgule (1 025,5 ou 1.025,5)': 'Comma (1 025,5 or 1.025,5)',
  Donnée: 'Data',
  Ignorer: 'Ignore',
  'Rôle de la colonne': 'Column role',
  'Non lu : ce n’est pas un nombre': 'Not read: this is not a number',
  '{r} lignes, {c} colonnes de données.': '{r} rows, {c} data columns.',
  '{n} cellules non lues (laissées vides).': '{n} cells not read (left empty).',
  '{n} cellules non lues (comptées 0).': '{n} cells not read (counted as 0).',
  '{n} colonnes de données au plus : les suivantes seront ignorées.': 'At most {n} data columns: the next ones will be ignored.',
  'Aucune colonne de libellés : les lignes resteront sans nom.': 'No label column: rows will have no name.',
  'Collez un tableau depuis Excel ou un CSV : libellé ⇥ colonne 1 ⇥ colonne 2…  (la 1re ligne peut contenir les noms de colonnes)':
    'Paste a table from Excel or a CSV: label ⇥ column 1 ⇥ column 2…  (the first row may hold the column names)',
  /* éditeur de dataviz */
  'Éditeur de dataviz': 'Dataviz editor',
  'Aperçu à la largeur': 'Preview at width',
  'Pleine largeur': 'Full width',
  'Cliquer un segment ou un libellé pour le sélectionner · glisser l’anneau pour le tourner · glisser un libellé (verticalement, ou de l’autre côté) · glisser le point blanc pour déplacer l’ancrage du trait':
    'Click a segment or a label to select it · drag the ring to rotate it · drag a label (vertically, or to the other side) · drag the white dot to move the leader line anchor',
  'Les modifications du formulaire s’appliquent en direct.': 'Changes made in the form apply live.',
  /* éditeur de dataviz : cartes et données */
  Visualisation: 'Visualisation',
  Comparaison: 'Comparison',
  Proportions: 'Proportions',
  Évolution: 'Trend',
  Listes: 'Lists',
  Type: 'Type',
  'Titre et source': 'Title and source',
  'Titre de la dataviz (facultatif)': 'Dataviz title (optional)',
  'Source (facultatif)': 'Source (optional)',
  Structure: 'Structure',
  Dimensions: 'Dimensions',
  'Accolade et liaison': 'Bracket and link',
  Étiquettes: 'Labels',
  'Sélectionnez des cellules pour régler leur texte.': 'Select cells to set their text.',
  'Plusieurs styles': 'Several styles',
  'Alignement vertical': 'Vertical alignment',
  Milieu: 'Middle',
  'Marges intérieures': 'Cell padding',
  Serrées: 'Tight',
  Normales: 'Normal',
  Aérées: 'Roomy',
  Larges: 'Wide',
  'Colonnes numériques': 'Numeric columns',
  'Colonne numérique': 'Numeric column',
  'Rendre numérique': 'Make numeric',
  'Chiffres de largeur fixe, alignés à droite (sauf alignement choisi cellule par cellule).':
    'Fixed-width digits, aligned right (unless an alignment is set cell by cell).',
  'Exporter en TSV': 'Export as TSV',
  'L’import remplace le contenu du tableau ; le fichier peut être séparé par des virgules, des points-virgules ou des tabulations.':
    'Importing replaces the table’s content; the file can be separated by commas, semicolons or tabs.',
  '{r} lignes, {c} colonnes.': '{r} rows, {c} columns.',
  'Tableau limité à 12 colonnes × 40 lignes : le reste sera ignoré.': 'Table limited to 12 columns × 40 rows: the rest will be ignored.',
  'Type de la colonne': 'Column type',
  Nombre: 'Number',
  'Fichier illisible.': 'Unreadable file.',
  'Collez ici un tableau copié depuis Excel, Sheets ou un CSV (la 1re ligne peut contenir les en-têtes)':
    'Paste a table copied from Excel, Sheets or a CSV here (the first row can hold headers)',
  'Glissez un fichier CSV, TSV ou JSON ici, ou': 'Drop a CSV, TSV or JSON file here, or',
  'importez-le…': 'import it…',
  'Exporter en CSV': 'Export as CSV',
  /* nouveaux types de dataviz */
  'Afficher la légende (groupes)': 'Show legend (groups)',
  'Afficher la légende (niveau 1)': 'Show legend (level 1)',
  'Afficher le nom des groupes (niveau 1)': 'Show group names (level 1)',
  'Afficher le nom des groupes': 'Show group names',
  'Afficher les noms': 'Show names',
  'Afficher les noms sur les arcs': 'Show names on the arcs',
  'Afficher le total au centre': 'Show the total in the centre',
  'Afficher le contour des groupes': 'Show group outlines',
  'Afficher le nom des points': 'Show point names',
  'Alignement des nœuds': 'Node alignment',
  'Aucune donnée': 'No data',
  'Axe horizontal démarrant à zéro': 'Horizontal axis starting at zero',
  'Bulles hiérarchiques': 'Hierarchy bubbles',
  Carré: 'Square',
  'Couleur (niveau 1)': 'Colour (level 1)',
  'Couleur de la réponse': 'Answer colour',
  'Couleur du flux': 'Flow colour',
  'Couleur des pictogrammes': 'Pictogram colour',
  Cœur: 'Heart',
  'Décimales des axes': 'Axis decimals',
  'Décimales des pourcentages': 'Percentage decimals',
  'Espace entre les bulles (px)': 'Space between bubbles (px)',
  'Espace entre les cases (px)': 'Space between cells (px)',
  'Espace entre les nœuds (px)': 'Space between nodes (px)',
  'Groupe (facultatif)': 'Group (optional)',
  'Groupes par ligne (0 = automatique)': 'Groups per row (0 = automatic)',
  Importé: 'Imported',
  'Largeur des nœuds (px)': 'Node width (px)',
  'Pictogrammes · barres': 'Pictograms · bars',
  'Pictogrammes · barres verticales': 'Pictograms · vertical bars',
  'Pictogramme simple vertical': 'Simple vertical pictogram',
  'Pictogramme simple horizontal': 'Simple horizontal pictogram',
  Pictogramme: 'Pictogram',
  Pictogrammes: 'Pictograms',
  'Pourcentages dans la légende': 'Percentages in the legend',
  'Rayon maximal des bulles (px)': 'Maximum bubble radius (px)',
  'Recolorer le SVG importé avec la couleur choisie': 'Recolour the imported SVG with the chosen colour',
  Répondants: 'Respondents',
  'Répondants par point (0 = automatique)': 'Respondents per dot (0 = automatic)',
  Réponse: 'Answer',
  'Résultats d’enquête': 'Survey results',
  'Taille (facultatif)': 'Size (optional)',
  'Titre de l’axe horizontal': 'Horizontal axis title',
  'Titre de l’axe vertical': 'Vertical axis title',
  'Trou central (0 à 0,6 du rayon)': 'Central hole (0 to 0.6 of the radius)',
  'Une ligne par feuille ; laissez vides les niveaux inutiles. La couleur du niveau 1 s’applique à toute sa branche.':
    'One row per leaf; leave unused levels empty. The level 1 colour applies to its whole branch.',
  'Une ligne par flux. Les nœuds sont créés d’après les noms ; la couleur d’un flux est celle de sa source si elle n’est pas choisie.':
    'One row per flow. Nodes are created from the names; a flow takes its source colour unless one is chosen.',
  'Une ligne par groupe et par réponse. L’ordre des réponses va du centre vers l’extérieur ; laissez le groupe vide pour un seul nuage.':
    'One row per group and answer. Answers run from the centre outwards; leave the group empty for a single cloud.',
  'Une ligne par point. Le groupe donne la couleur (automatique, ou choisie sur une ligne du groupe : elle vaut pour tout le groupe) ; la taille (facultative) en fait une bulle.':
    'One row per point. The group sets the colour (automatic, or chosen on one row of the group: it applies to the whole group); the (optional) size makes it a bubble.',
  'Couleur du groupe': 'Group colour',
  'Nuage de points': 'Scatter plot',
  Hiérarchies: 'Hierarchies',
  Flux: 'Flows',
  Nom: 'Name',
  Cible: 'Target',
  'Largeur des libellés': 'Label width',
  'Maj + Entrée : retour à la ligne': 'Shift + Enter: line break',
  '1 : texte gras, comme l’en-tête · 2 : texte · 3 : texte petit · 4 : texte petit en retrait.':
    '1: bold text, like the header · 2: text · 3: small text · 4: indented small text.',
  'Texte au centre de l’anneau': 'Text in the centre of the ring',
  'Désactivez la comparaison pour déplacer l’anneau.': 'Turn off the comparison to move the ring.',
  'Position horizontale de l’anneau': 'Horizontal position of the ring',
  'Décalage vertical de l’anneau (px)': 'Vertical offset of the ring (px)',
  'Placez les libellés autour de l’anneau, sans comparaison, pour le monter ou le descendre par rapport aux textes.':
    'Place the labels around the ring, without comparison, to move it up or down relative to the texts.',
  'Comparer deux camemberts côte à côte': 'Compare two pies side by side',
  'Activez la comparaison pour choisir la taille des deux camemberts.': 'Turn on the comparison to choose the size of the two pies.',
  'Taille des deux camemberts': 'Size of the two pies',
  'Même taille': 'Same size',
  'Surface proportionnelle au total': 'Area proportional to the total',
  'Titre du 1er camembert (ex. 2024)': 'Title of the 1st pie (e.g. 2024)',
  'Titre du 2e camembert (ex. 2025)': 'Title of the 2nd pie (e.g. 2025)',
  'Activez la comparaison pour régler le style des titres des camemberts.': 'Turn on the comparison to set the style of the pie titles.',
  'Style des titres des camemberts': 'Style of the pie titles',
  'Légende (gras)': 'Caption (bold)',
  'Style des titres des libellés': 'Style of the label titles',
  'Style des textes des libellés': 'Style of the label texts',
  'Style du titre': 'Title style',
  'Activez la comparaison pour choisir une légende commune.': 'Turn on the comparison to choose a shared legend.',
  'Libellés des deux camemberts': 'Labels of the two pies',
  'Libellés de chaque camembert': 'Labels of each pie',
  'Légende commune en bas': 'Shared legend below',
  'Légende commune en haut': 'Shared legend above',
  'Légende commune à droite': 'Shared legend on the right',
  'Légende commune à gauche': 'Shared legend on the left',
  'Valeur dans chaque segment': 'Value in each segment',
  'Pourcentage du total': 'Percentage of the total',
  'Choisissez une valeur dans les segments pour régler ses décimales.': 'Choose a value in the segments to set its decimals.',
  'Décimales des valeurs des segments': 'Decimals of the segment values',
  'Choisissez « Valeur » pour écrire une unité.': 'Choose “Value” to write a unit.',
  'Avant la valeur du segment (€…)': 'Before the segment value (€…)',
  'Après la valeur du segment ( bn, %…)': 'After the segment value ( bn, %…)',
  'Trait de liaison': 'Link line',
  'Comme la 1re': 'Same as the 1st',
  'Comme le 1er': 'Same as the 1st',
  'Appel de note (le texte de la note suit entre accolades ; les notes vont au bas du verso)':
    'Note reference (the note text goes between the braces; notes are gathered at the bottom of the back page)',
  'Style du total au centre': 'Style of the total in the centre',
  'Affichez le texte au centre de l’anneau pour régler sa taille.': 'Show the text in the centre of the ring to set its size.',
  'Texte petit (gras)': 'Small text (bold)',
  'Marge intérieure': 'Cell padding',
  'Revenir au préréglage': 'Back to the preset',
  'En pixels, côté par côté (ex. 10 à droite) ; un préréglage remet les quatre côtés.':
    'In pixels, side by side (e.g. 10 on the right); a preset resets all four sides.',
  'Position verticale du texte': 'Vertical position of the text',
  'En pixels : négatif = vers le haut, positif = vers le bas. L’image et le logo ne bougent pas.':
    'In pixels: negative = up, positive = down. The image and logo do not move.',
  'Couleur par défaut': 'Default colour',
  'Titre et texte : sélectionnez des mots, puis la barre au-dessus de la cellule (gras, italique, souligné, capitales, couleur). Entrée : retour à la ligne.':
    'Title and text: select words, then use the bar above the cell (bold, italic, underline, capitals, colour). Enter: line break.',
  Léger: 'Light',
  Medium: 'Medium',
  'Demi-gras': 'Semibold',
  'Extra-gras': 'Extra bold',
  Interlettrage: 'Letter spacing',
  'En millièmes de la taille du texte (1000 ‰ = 1 em) ; négatif = lettres plus serrées.':
    'In thousandths of the text size (1000 ‰ = 1 em); negative = tighter letters.',
  'La taille s’applique au texte courant et aux listes ; les styles de paragraphe (titres, source…) gardent leur corps. Interlignage en Auto : celui du style (130 % de la taille choisie, grille de 3 px). Interlignage et interlettrage s’appliquent à tout le bloc.':
    'The size applies to body text and lists; paragraph styles (headings, source…) keep their size. Line spacing on Auto: the style’s (130 % of the chosen size, 3 px grid). Line and letter spacing apply to the whole block.',
  réglé: 'set',
  'Marge des libellés de gauche (px)': 'Left labels gap (px)',
  'Marge des libellés de droite (px)': 'Right labels gap (px)',
  'Niveau 1': 'Level 1',
  'Niveau 2': 'Level 2',
  'Niveau 3': 'Level 3',
  Groupe: 'Group',
  Rond: 'Circle',
  Personne: 'Person',
  Maison: 'House',
  Trait: 'Outline',
  'Flux circulaires non pris en charge': 'Circular flows are not supported',
  Importer: 'Import',
  /* hauteur des dataviz */
  'Automatique (hauteur naturelle)': 'Automatic (natural height)',
  'Proportion de la largeur': 'Proportion of the width',
  Fixe: 'Fixed',
  'Remplir la place disponible': 'Fill the available space',
  Hauteur: 'Height',
  'Hauteur du graphique (px)': 'Chart height (px)',
  'Hauteur minimale (px)': 'Minimum height (px)',
  'Hauteur maximale (px)': 'Maximum height (px)',
  'Place disponible pour cet aperçu (px)': 'Available space for this preview (px)',
  'Dans le document, la dataviz occupe la place restante de la page (partagée s’il y en a plusieurs), entre ces deux bornes.':
    'In the document, the dataviz takes the remaining space on the page (shared if there are several), between these two limits.',
  'Filet entre les sous-sections': 'Rule between subsections',
  'Couleur du filet': 'Rule colour',
  /* texte du centre du donut */
  'Texte du centre': 'Centre text',
  'Titre 1 (grand)': 'Heading 1 (large)',
  'Titre 2 (moyen)': 'Heading 2 (medium)',
  'Texte courant': 'Body text',
  'Une ligne par paragraphe. {total} = somme des valeurs. Le texte passe à la ligne et ne dépasse jamais l’anneau.':
    'One line per paragraph. {total} = sum of the values. The text wraps and never exceeds the ring.',
  /* frise chronologique */
  'Frise chronologique': 'Timeline',
  Orientation: 'Orientation',
  Verticale: 'Vertical',
  Horizontale: 'Horizontal',
  'Alterner les événements de part et d’autre de la ligne': 'Alternate events on both sides of the line',
  'Afficher les dates': 'Show dates',
  Date: 'Date',
  'Une ligne par événement, dans l’ordre d’affichage. Entrée = retour à la ligne dans le titre et le texte.':
    'One row per event, in display order. Enter = line break in the title and the text.',
  /* aide « ? » */
  'Petite ligne en capitales au-dessus du titre, suivie d’un filet. Entrée = retour à la ligne.':
    'Small line in capitals above the title, followed by a rule. Enter = line break.',
  'Le titre du header a une taille fixe (30 px). Un avertissement apparaît si le texte déborde du bandeau.':
    'The header title has a fixed size (30 px). A warning appears if the text overflows the banner.',
  'Masque le titre sans le perdre : il reste saisi, mais n’apparaît ni à l’écran ni à l’export.':
    'Hides the title without losing it: it stays typed in but appears neither on screen nor in the export.',
  'Trait de 0,5 pt sur toute la largeur de la page entre deux sous-sections de cette section.':
    '0.5 pt line across the full page width between two subsections of this section.',
  'Par défaut : blanc sur un fond de section, bleu léger (teinte 20 %) sur fond blanc.':
    'Default: white on a section background, light blue (20 % tint) on white.',
  'Trait de 0,5 pt aux coins arrondis ; le contenu est alors en retrait de 12 px.':
    '0.5 pt line with rounded corners; the content is then inset by 12 px.',
  'Place le contenu en haut, au centre ou en bas quand la colonne est moins haute que sa voisine.':
    'Places the content at the top, centre or bottom when the column is shorter than its neighbour.',
  'Échange de place le contenu de cette colonne avec celui d’une autre (alignements inclus). Annulable.':
    'Swaps this column’s content with another’s (alignments included). Can be undone.',
  'Alignement vertical du contenu et du texte dans la colonne.': 'Vertical alignment of the content and text inside the column.',
  'Fond (couleur ou teinte) et contour de la colonne, indépendants l’un de l’autre.':
    'Background (colour or tint) and outline of the column, independent of each other.',
  'Change le type du graphique en gardant le titre et, quand la forme est la même, les données.':
    'Changes the chart type, keeping the title and, when the shape is the same, the data.',
  'Automatique : hauteur naturelle. Proportion : fraction de la largeur. Fixe : en pixels. Remplir : occupe la place restante de la page.':
    'Automatic: natural height. Proportion: fraction of the width. Fixed: in pixels. Fill: takes the remaining space on the page.',
  'En mode « Remplir », la dataviz ne sera jamais plus basse.': 'In “Fill” mode the dataviz will never be shorter.',
  'En mode « Remplir », la dataviz ne sera jamais plus haute.': 'In “Fill” mode the dataviz will never be taller.',
  'Texte facultatif au-dessus (titre) et sous (source) de la dataviz.': 'Optional text above (title) and below (source) the dataviz.',
  'Collez un tableau depuis Excel ou Sheets, importez un fichier CSV, TSV ou JSON, ou saisissez directement dans les cellules. Entrée passe à la ligne suivante.':
    'Paste a table from Excel or Sheets, import a CSV, TSV or JSON file, or type straight into the cells. Enter moves to the next row.',
  'Comment le graphique est construit : colonnes, orientation, forme, grille, axes.':
    'How the chart is built: columns, orientation, shape, grid, axes.',
  'Épaisseurs, espaces et rayons du graphique.': 'Thicknesses, spaces and radii of the chart.',
  'Accolade d’évolution, accolade de liste et trait de liaison vers la colonne voisine.':
    'Trend bracket, list bracket and link line to the neighbouring column.',
  'Légende, valeurs affichées, décimales et unité.': 'Legend, displayed values, decimals and unit.',
  'Couleurs du document ; les colonnes utilisent les clés de la palette, donc suivent le thème.':
    'Document colours; columns use palette keys, so they follow the theme.',
  'Proportion hauteur / largeur du graphique (en mode « Proportion »).': 'Height / width ratio of the chart (in “Proportion” mode).',
  'Pastilles de couleur avec le nom des colonnes ou des groupes sous le graphique.':
    'Colour swatches with the column or group names below the chart.',
  'Nombre de décimales affichées pour les valeurs.': 'Number of decimals shown for values.',
  'Texte ajouté après chaque valeur, par exemple « % » ou « M€ ».': 'Text added after each value, e.g. “%” or “M€”.',
  'Une ligne par paragraphe. « ## » devant une ligne = titre 2, « ### » = texte courant, rien = titre 1. {total} = somme des valeurs.':
    'One line per paragraph. “##” before a line = heading 2, “###” = body text, nothing = heading 1. {total} = sum of the values.',
  'Un point représente N répondants. 0 choisit une valeur pour afficher environ 400 points.':
    'One dot stands for N respondents. 0 picks a value that shows about 400 dots.',
  'Nombre de nuages côte à côte quand l’enquête a plusieurs groupes.': 'Number of clouds side by side when the survey has several groups.',
  'Valeur représentée par un pictogramme entier ; le dernier peut être partiel.':
    'Value represented by one whole pictogram; the last one can be partial.',
  'Valeur correspondant à un pictogramme entièrement rempli (ex. 100 pour des pourcentages).':
    'Value matching a fully filled pictogram (e.g. 100 for percentages).',
  'Les événements pairs et impairs passent de chaque côté de la ligne : le texte dispose de deux fois plus de largeur.':
    'Even and odd events go on either side of the line: the text gets twice the width.',
  'Épaisseur des barres verticales du diagramme de Sankey.': 'Thickness of the Sankey diagram’s vertical bars.',
  Aide: 'Help',
  /* export PDF */
  'Génération du PDF…': 'Generating the PDF…',
  'Impossible de générer le PDF.': 'Unable to generate the PDF.',
  'Télécharger le PDF': 'Download the PDF',
  /* boîte d'export */
  RVB: 'RGB',
  /* fenêtre d'export (index.html) : texte autour des <b> */
  'Fichier vectoriel généré par l’app, polices incorporées, TrimBox et BleedBox renseignées.':
    'Vector file generated by the app, embedded fonts, TrimBox and BleedBox set.',
  'pour l’imprimeur : couleurs exactes de la palette, images importées converties par une conversion simple.':
    'for the printer: exact palette colours, imported images converted with a simple conversion.',
  'pour l’écran.': 'for the screen.',
  /* PNG 3D */
  'Exporter en PNG': 'Export as PNG',
  'PNG transparent': 'Transparent PNG',
  /* frise : extrémités */
  'Extrémités de la ligne': 'Line ends',
  'Prolongées, en pointillés': 'Extended, dashed',
  'Prolongées, en trait plein': 'Extended, solid',
  'Aucune : la ligne commence au premier cercle': 'None: the line starts at the first circle',
  'Avant le premier et après le dernier cercle, la ligne se prolonge (un tiers plein puis des tirets) ou non : « Aucune » fait commencer la ligne au premier cercle.':
    'Before the first and after the last circle the line extends (a third solid, then dashes) or not: “None” makes the line start at the first circle.',
  /* alignement et interlignage */
  'Alignement vertical de la dataviz': 'Dataviz vertical alignment',
  'En bas': 'Bottom',
  'Quand le conteneur est plus haut que le contenu : le contenu se place en haut, au centre ou en bas.':
    'When the container is taller than the content: the content sits at the top, centre or bottom.',
  /* filet entre sections */
  'Filet au-dessus de la section': 'Rule above the section',
  'Trait de 0,5 pt sur toute la largeur de la page entre cette section et la précédente (sections sur fond blanc, ou deux bandes de couleur côte à côte).':
    '0.5 pt line across the full page width between this section and the previous one (sections on white, or two colour bands side by side).',
  /* hauteur : voisine, anneau */
  'Adapter à la colonne voisine': 'Match the neighbouring column',
  'Position verticale de l’anneau': 'Ring vertical position',
  'Centré sur le contenu': 'Centred on the content',
  'La dataviz prend la hauteur de la colonne voisine la plus haute de sa rangée.':
    'The dataviz takes the height of the tallest neighbouring column in its row.',
  'Quand les textes autour de l’anneau sont plus hauts que lui : l’anneau se place en haut, centré sur le contenu ou en bas ; les traits de repère suivent.':
    'When the texts around the ring are taller than it: the ring sits at the top, centred on the content or at the bottom; the leader lines follow.',
  /* outil main */
  'Outil main (Espace ou H)': 'Hand tool (Space or H)',
  /* poignée de hauteur */
  /* grille waffle */
  'Grille de pourcentage (waffle)': 'Percentage grid (waffle)',
  'Logements endommagés ou détruits': 'Housing damaged or destroyed',
  'Cases par ligne': 'Cells per row',
  'Nombre de lignes': 'Number of rows',
  'Valeur de la grille entière (0 = somme des valeurs)': 'Value of the whole grid (0 = sum of the values)',
  'Forme des cases': 'Cell shape',
  Carrée: 'Square',
  Arrondie: 'Rounded',
  Ronde: 'Round',
  Croix: 'Cross',
  Point: 'Dot',
  Coche: 'Tick',
  'Couleur du repère': 'Mark colour',
  /* colonnes et chiffre du waffle */
  '4 colonnes': '4 columns',
  '5 colonnes': '5 columns',
  '6 colonnes': '6 columns',
  '2 colonnes (3/4 + 1/4)': '2 columns (3/4 + 1/4)',
  '2 colonnes (1/4 + 3/4)': '2 columns (1/4 + 3/4)',
  '2 colonnes (3/5 + 2/5)': '2 columns (3/5 + 2/5)',
  '2 colonnes (2/5 + 3/5)': '2 columns (2/5 + 3/5)',
  '3 colonnes (1/2 + 1/4 + 1/4)': '3 columns (1/2 + 1/4 + 1/4)',
  '3 colonnes (1/4 + 1/2 + 1/4)': '3 columns (1/4 + 1/2 + 1/4)',
  '3 colonnes (1/4 + 1/4 + 1/2)': '3 columns (1/4 + 1/4 + 1/2)',
  'Position verticale du chiffre': 'Figure vertical position',
  /* chiffre à côté, repères du waffle */
  'Chiffre à côté': 'Figure beside',
  'Chiffre ({pct} = part de la 1re donnée)': 'Figure ({pct} = share of the 1st item)',
  'Texte sous le chiffre ({label} = libellé de la 1re donnée)': 'Text under the figure ({label} = label of the 1st item)',
  'Autres logements': 'Other housing',
  Repère: 'Mark',
  'Icône ·': 'Icon ·',
  'Une ligne par catégorie : les cases se remplissent dans cet ordre, dans le sens choisi (carte Structure) ; une catégorie blanche reste une case vide. Le repère se choisit par catégorie.':
    'One row per category: cells fill in this order, in the chosen direction (Structure card); a white category stays an empty cell. The mark is chosen per category.',
  'Glisser le sunburst pour le tourner · tirer la poignée du centre pour le déplacer · cliquer un arc ou un nom pour le régler':
    'Drag the sunburst to rotate it · pull the centre handle to move it · click an arc or a name to set it',
  'Angle de départ (°)': 'Start angle (°)',
  'Sens de remplissage': 'Fill direction',
  'Par ligne, depuis le haut': 'By row, from the top',
  'Par ligne, depuis le bas': 'By row, from the bottom',
  'Par colonne, depuis la gauche': 'By column, from the left',
  'Par colonne, depuis le bas': 'By column, from the bottom',
  'Disposition des réponses': 'Answer layout',
  'En anneaux (la 1re au centre)': 'Rings (first in the centre)',
  'En secteurs (depuis le haut)': 'Sectors (from the top)',
  'En bandes (de haut en bas)': 'Bands (top to bottom)',
  'Sens des flux': 'Flow direction',
  'De gauche à droite': 'Left to right',
  'De haut en bas': 'Top to bottom',
  'Libellés sous l’axe': 'Labels under the axis',
  'À plat': 'Flat',
  'Inclinés (45°)': 'Slanted (45°)',
  'Verticaux (90°)': 'Vertical (90°)',
  'Affichez les libellés sous l’axe pour les incliner.': 'Show the labels under the axis to slant them.',
  'Un chiffre clé (par exemple 14 %) et son texte à côté de la dataviz, qui prend alors la part de largeur choisie.':
    'A key figure (e.g. 14 %) and its text beside the dataviz, which then takes the chosen share of the width.',
  'Taille du chiffre': 'Figure size',
  Normal: 'Normal',
  Grand: 'Large',
  'Très grand': 'Extra large',
  'Largeur du contenu (% de la largeur)': 'Content width (% of the width)',
  /* icônes importées */
  'Taille des icônes et du texte': 'Icon and text size',
  /* types de dataviz */
  'Barres (jumelées, groupées, empilées)': 'Bars (overlapping, grouped, stacked)',
  /* heatmap */
  'Heatmap (écarts à une référence)': 'Heatmap (gaps to a reference)',
  'Colonne de référence': 'Reference column',
  'Couleur selon': 'Colour by',
  'Écart calculé par rapport à': 'Gap measured against',
  'La colonne de référence': 'The reference column',
  'La colonne précédente': 'The previous column',
  'Écart absolu': 'Absolute gap',
  'Écart en %': 'Gap in %',
  'Coins des cases': 'Cell corners',
  Arrondis: 'Rounded',
  'Arrondis aux deux bouts': 'Rounded at both ends',
  'Rayon des coins': 'Corner radius',
  'Masquer les libellés des barres': 'Hide bar labels',
  'Masquer les libellés de l’axe horizontal': 'Hide horizontal axis labels',
  'Masquer les libellés': 'Hide labels',
  'Masquer les noms des nœuds': 'Hide node names',
  'Désactivez « Libellés dans les barres » et « Masquer les libellés des barres » pour régler leur largeur.':
    'Turn off “Labels inside bars” and “Hide bar labels” to set their width.',
  'Désactivez « Masquer les libellés des barres » pour les écrire dans les barres.':
    'Turn off “Hide bar labels” to write them inside the bars.',
  'Celui du projet': 'Project default',
  'Demi-cercle': 'Semicircle',
  'Choisissez des coins arrondis pour régler leur rayon.': 'Choose rounded corners to set their radius.',
  'Désactivez « Libellés dans les barres » et choisissez d’autres coins que « Arrondis aux deux bouts » pour afficher la ligne de base.':
    'Turn off “Labels inside bars” and choose corners other than “Rounded at both ends” to show the baseline.',
  'Coins des barres': 'Bar corners',
  'Épaisseur de l’anneau': 'Ring thickness',
  'Séparation des segments': 'Segment separation',
  'Opacité des flux': 'Flow opacity',
  Fin: 'Thin',
  Légère: 'Light',
  'Coins du cadre': 'Frame corners',
  'Très arrondis': 'Very rounded',
  'Épaisseur du contour': 'Outline thickness',
  'Hauteur de la barre': 'Bar height',
  'Coins de la barre': 'Bar corners',
  'Trait de la pastille de l’icône': 'Icon circle stroke',
  'Choisissez « Dans une pastille » pour régler son trait.': 'Choose “In a circle” to set its stroke.',
  'Coins de l’image': 'Image corners',
  'Contour des barres': 'Bar outline',
  'Contour des segments': 'Segment outline',
  'Contour des nœuds': 'Node outline',
  'Trait de la ligne de base': 'Baseline stroke',
  'Activez « Ligne de base » pour régler son trait.': 'Turn on “Baseline” to set its stroke.',
  'Contour des cases': 'Cell outline',
  'Contour des cases en attente': 'Pending cell outline',
  'Trait plein': 'Solid line',
  'Taille du texte des cases': 'Cell text size',
  'Intensité des teintes': 'Tint strength',
  'Séparation des anneaux': 'Ring separation',
  'Trait du cercle': 'Circle stroke',
  'Trait des icônes': 'Icon stroke',
  'Activez « Cercle autour de l’icône » pour régler son trait.': 'Turn on “Circle around the icon” to set its stroke.',
  'Taille des repères': 'Marker size',
  'Cases vides (hors des valeurs)': 'Empty cells (beyond the values)',
  'Contour seul': 'Outline only',
  'Pictogrammes non remplis': 'Unfilled pictograms',
  Estompés: 'Faded',
  'Espace entre les pictogrammes': 'Space between pictograms',
  Petits: 'Small',
  Normaux: 'Normal',
  Grands: 'Large',
  'Opacité des points': 'Point opacity',
  Opaque: 'Opaque',
  'Semi-transparent': 'Semi-transparent',
  'Les points prennent la taille de la colonne « Taille » : videz-la pour régler leur taille ici.':
    'Points take the size of the “Size” column: empty it to set their size here.',
  Droits: 'Square',
  'Noms des colonnes': 'Column names',
  'Texte des cases de référence': 'Reference cell text',
  'Texte des cases vides (en attente)': 'Empty cell text (pending)',
  'Note sous la légende': 'Note under the legend',
  'Texte de la note (vide = note automatique)': 'Note text (empty = automatic note)',
  'Activez « Afficher la légende » pour ajouter une note.': 'Turn on “Show the legend” to add a note.',
  'Activez la note sous la légende pour la modifier.': 'Turn on the note under the legend to edit it.',
  'Couleur pleine = plus grand écart du tableau ({v}).': 'Full colour = largest gap in the table ({v}).',
  'Couleur pleine = plus grande valeur du tableau ({v}).': 'Full colour = largest value in the table ({v}).',
  'Couleur pleine = écart de {v} ou plus (maximum fixé).': 'Full colour = gap of {v} or more (fixed maximum).',
  'Couleur pleine = valeur de {v} ou plus (maximum fixé).': 'Full colour = value of {v} or more (fixed maximum).',
  'Couleur des baisses': 'Decrease colour',
  'Couleur des hausses (et des valeurs)': 'Increase colour (and values)',
  'Nombre de classes de couleur': 'Number of colour classes',
  référence: 'reference',
  'en attente': 'pending',
  Projet: 'Draft',
  'Position du Conseil': 'Council position',
  'Position du Parlement': 'Parliament position',
  'Accord final': 'Final agreement',
  Engagements: 'Commitments',
  Paiements: 'Payments',
  'Instruments spéciaux': 'Special instruments',
  'Choisissez une colonne de référence pour afficher les écarts.': 'Choose a reference column to show the gaps.',
  'Sans référence ou en couleur selon la valeur, seule la couleur des hausses sert.':
    'Without a reference, or when colouring by value, only the increase colour is used.',
  'Plusieurs colonnes': 'Multiple columns',
  'Jumelées (2 colonnes qui se chevauchent)': 'Overlapping (2 columns overlap)',
  'Côte à côte': 'Side by side',
  Empilées: 'Stacked',
  'Format du graphique': 'Chart ratio',
  '2:1 (large)': '2:1 (wide)',
  '1:1 (carré)': '1:1 (square)',
  'Afficher la légende': 'Show legend',
  'Rétablir la carte': 'Reset the card',
  'Copier les réglages': 'Copy settings',
  'Coller les réglages': 'Paste settings',
  'Réglages copiés': 'Settings copied',
  'Réglages collés': 'Settings pasted',
  'Réglages copiés depuis': 'Settings copied from',
  Diminuer: 'Decrease',
  Augmenter: 'Increase',
  'Copie les réglages de cette dataviz (Structure, Dimensions, Axes et grille, Étiquettes, Couleurs, Accolade, Chiffre à côté) pour les coller dans une autre, même d’un autre type : seuls les réglages communs sont repris.':
    'Copies this dataviz’s settings (Structure, Dimensions, Axes and grid, Labels, Colours, Bracket, Figure beside) so you can paste them into another one, even of another type: only the shared settings are carried over.',
  'Axes et grille': 'Axes and grid',
  Grille: 'Grid',
  Axe: 'Axis',
  Échelle: 'Scale',
  'Ligne de référence': 'Reference line',
  'Ligne de repère': 'Reference line',
  'Valeur du repère': 'Reference value',
  'Texte du repère (Objectif, Moyenne…)': 'Reference text (Target, Average…)',
  'Moyenne des données': 'Average of the data',
  'Repère vertical (X)': 'Vertical reference (X)',
  'Valeur du repère vertical (X)': 'Vertical reference value (X)',
  'Texte du repère vertical (X)': 'Vertical reference text (X)',
  'Moyenne des X': 'Average of X',
  'Repère horizontal (Y)': 'Horizontal reference (Y)',
  'Valeur du repère horizontal (Y)': 'Horizontal reference value (Y)',
  'Texte du repère horizontal (Y)': 'Horizontal reference text (Y)',
  'Moyenne des Y': 'Average of Y',
  'Activez « Ligne de repère » pour régler ce repère.': 'Turn on “Reference line” to set this reference.',
  'Activez « Repère vertical (X) » pour régler ce repère.': 'Turn on “Vertical reference (X)” to set this reference.',
  'Activez « Repère horizontal (Y) » pour régler ce repère.': 'Turn on “Horizontal reference (Y)” to set this reference.',
  'Les deux': 'Both',
  'Style des lignes': 'Line style',
  Plein: 'Solid',
  Tirets: 'Dashed',
  Pointillé: 'Dotted',
  Intensité: 'Intensity',
  Discrète: 'Light',
  Marquée: 'Strong',
  'Valeurs de l’axe': 'Axis values',
  'Ligne de base (axe zéro)': 'Baseline (zero axis)',
  'Maximum de l’échelle': 'Scale maximum',
  'Nombre de lignes de la grille': 'Number of grid lines',
  'Graduations dans les barres': 'Ticks inside the bars',
  'Activez la grille pour régler ses lignes.': 'Turn on the grid to set its lines.',
  'Activez la grille ou « Valeurs de l’axe » pour régler le nombre de lignes.':
    'Turn on the grid or “Axis values” to set the number of lines.',
  'Activez « Afficher les valeurs » ou « Valeurs de l’axe » pour régler ce format.':
    'Turn on “Show values” or “Axis values” to set this format.',
  'Rétablir l’aspect d’origine': 'Restore the original look',
  'Aspect d’origine rétabli': 'Original look restored',
  'Remet tous les réglages d’apparence (Structure, Dimensions, Axes et grille, Étiquettes, Couleurs, Accolade) à leur valeur d’origine, sans toucher aux données ni aux textes saisis.':
    'Puts every appearance setting (Structure, Dimensions, Axes and grid, Labels, Colours, Bracket) back to its original value, without touching the data or the text you typed.',
  'Lignes fines derrière le graphique, sur les nombres ronds de l’axe des valeurs : horizontales pour les barres et les courbes, verticales pour les barres horizontales.':
    'Thin lines behind the chart, on the round numbers of the value axis: horizontal for bars and lines, vertical for horizontal bars.',
  'Teinte de l’encre du texte (discrète, normale ou marquée), sans couleur libre : la grille reste derrière les données.':
    'Tint of the text ink (light, normal or strong), no free colour: the grid stays behind the data.',
  'Auto : le haut de l’échelle suit la plus grande valeur. Donnez la même valeur à plusieurs graphiques d’une fiche pour les comparer ; une donnée plus grande l’emporte, rien n’est coupé.':
    'Auto: the top of the scale follows the largest value. Give several charts of a factsheet the same value to compare them; a larger value wins, nothing is cut off.',
  'Nombre approximatif d’intervalles : les lignes tombent toujours sur des nombres ronds (1, 2 ou 5 × 10ⁿ) et restent régulières.':
    'Approximate number of intervals: lines always fall on round numbers (1, 2 or 5 × 10ⁿ) and stay evenly spaced.',
  'Traits qui découpent la barre la plus longue en segments égaux (0 = aucun), pour lire les valeurs sans axe.':
    'Ticks that cut the longest bar into equal segments (0 = none), to read values without an axis.',
  'Trait de 0,5 pt au pied des barres ou des courbes (le zéro de l’échelle).':
    'A 0.5 pt line at the foot of the bars or lines (the zero of the scale).',
  Valeurs: 'Values',
  'Texte dans les barres': 'Text in the bars',
  'Noms et textes': 'Names and text',
  Axes: 'Axes',
  Nombres: 'Numbers',
  'Activez « Afficher la légende » pour choisir sa position.': 'Turn on “Show legend” to choose its position.',
  'Activez « Afficher les valeurs » pour les écrire dans les barres.': 'Turn on “Show values” to write them inside the bars.',
  'Activez l’accolade pour régler ce texte.': 'Turn on the bracket to set this text.',
  'Allongez le trait de liaison pour choisir sa couleur.': 'Lengthen the link line to choose its colour.',
  'Activez « Accolade à gauche » pour la régler.': 'Turn on “Bracket on the left” to set it.',
  'Activez « Afficher les valeurs » pour régler ce format.': 'Turn on “Show values” to set this format.',
  'Activez « Afficher le total au centre » pour régler ce format.': 'Turn on “Show total in the centre” to set this format.',
  'Activez « Afficher la légende » pour y écrire les pourcentages.': 'Turn on “Show legend” to write the percentages in it.',
  'Activez « Pourcentages dans la légende » pour régler ce format.': 'Turn on “Percentages in the legend” to set this format.',
  'Activez « Afficher la légende » pour y écrire les valeurs.': 'Turn on “Show legend” to write the values in it.',
  'Activez « Valeurs dans la légende » pour régler ce format.': 'Turn on “Values in the legend” to set this format.',
  'Valeurs dans la légende': 'Values in the legend',
  'L’accolade n’existe pas dans la structure « En panneaux ».': 'The bracket is not available with the “In panels” structure.',
  'Afficher les valeurs': 'Show values',
  'Afficher les valeurs (empilées : total)': 'Show values (stacked: total)',
  'Décimales des valeurs': 'Value decimals',
  'Unité avant la valeur (€, $…)': 'Unit before the value (€, $…)',
  'Barres de même longueur (parts de 100 %)': 'Bars of equal length (shares of 100%)',
  'Noms des colonnes de données': 'Data column names',
  'Sous chaque segment': 'Under each segment',
  'En légende': 'In a legend',
  Masqués: 'Hidden',
  'Dans chaque segment': 'In each segment',
  'Textes qui ne rentrent pas': 'Texts that don’t fit',
  'Au-dessus de la barre': 'Above the bar',
  'En dessous de la barre': 'Below the bar',
  'Efface les positions manuelles des libellés reportés et de leurs traits':
    'Clears the manual positions of the moved-out labels and their lines',
  'Barres empilées horizontales': 'Horizontal stacked bars',
  'Barres empilées verticales': 'Vertical stacked bars',
  Santé: 'Health',
  Éducation: 'Education',
  Transports: 'Transport',
  Culture: 'Culture',
  Autres: 'Other',
  Budget: 'Budget',
  'Largeur des colonnes': 'Column width',
  'Espace entre les colonnes': 'Space between columns',
  'Traits de repère': 'Leader lines',
  'Forme des traits': 'Line shape',
  Coudé: 'Elbow',
  Courbe: 'Curved',
  'À angle droit': 'Right angle',
  'Angle du coude': 'Elbow angle',
  'Choisissez des traits coudés pour régler l’angle du coude.': 'Choose elbow lines to set the elbow angle.',
  'Courbure du trait': 'Line curvature',
  'Auto (en S)': 'Auto (S-shaped)',
  'Douce, vers le haut': 'Gentle, upwards',
  'Forte, vers le haut': 'Strong, upwards',
  'Douce, vers le bas': 'Gentle, downwards',
  'Forte, vers le bas': 'Strong, downwards',
  'Choisissez des traits courbes pour régler leur courbure.': 'Choose curved lines to set their curvature.',
  'Bout du trait (côté élément)': 'Line end (element side)',
  Flèche: 'Arrow',
  'Placez les libellés autour de l’anneau pour régler leurs traits.': 'Place the labels around the ring to set their lines.',
  'Unité après la valeur (%, M€…)': 'Unit after the value (%, M€…)',
  'Afficher l’accolade « évolution »': 'Show the “change” bracket',
  'Texte de l’accolade': 'Bracket text',
  'Écart calculé': 'Computed difference',
  'En %': 'In %',
  Brut: 'Raw',
  'Valeur affichée': 'Value shown',
  Données: 'Data',
  'Anneau / camembert': 'Donut / pie',
  Forme: 'Shape',
  'Anneau (total au centre)': 'Donut (total in the centre)',
  Camembert: 'Pie',
  'Décimales du total': 'Total decimals',
  Libellés: 'Labels',
  'Auto (selon la largeur)': 'Auto (depends on the width)',
  'Autour de l’anneau': 'Around the ring',
  'Orientation de l’anneau': 'Ring orientation',
  'Plus grand segment à un angle donné': 'Largest segment at a given angle',
  '1er segment en haut': '1st segment at the top',
  'Manuelle (glisser l’anneau dans l’éditeur)': 'Manual (drag the ring in the editor)',
  'Angle du plus grand segment (°)': 'Largest segment angle (°)',
  'Angle de départ du 1er segment (°)': 'Start angle of the 1st segment (°)',
  Couleur: 'Colour',
  Valeur: 'Value',
  'Côté du libellé': 'Label side',
  Gauche: 'Left',
  Droite: 'Right',
  'Positions auto': 'Auto positions',
  'Efface les positions manuelles des libellés, points d’ancrage et côtés':
    'Clears the manual positions of labels, anchor points and sides',
  'Plus grand en premier': 'Largest first',
  'Fait tourner la liste pour que le plus grand segment soit le 1er': 'Rotates the list so the largest segment comes first',
  Titre: 'Title',
  'Chiffre clé': 'Key figure',
  'Barres horizontales': 'Horizontal bars',
  'Premier critère': 'First criterion',
  'Deuxième critère': 'Second criterion',
  'Troisième critère': 'Third criterion',
  'Quatrième critère': 'Fourth criterion',
  Courbes: 'Lines',
  'Axe vertical démarrant à zéro': 'Vertical axis starts at zero',
  'Liste à icônes': 'Icon list',
  Éléments: 'Items',
  Icône: 'Icon',
  'Nouvel élément': 'New item',
  'Premier élément de liste': 'First list item',
  'Deuxième élément de liste': 'Second list item',
  'Troisième élément de liste': 'Third list item',
  Validé: 'Checked',
  Monde: 'World',
  Personnes: 'People',
  Euro: 'Euro',
  Graphique: 'Chart',
  Sécurité: 'Security',
  Environnement: 'Environment',
  Énergie: 'Energy',
  Logement: 'Housing',
  Protection: 'Protection',
  Objectif: 'Goal',
  Calendrier: 'Calendar',
  Recherche: 'Search',
  Courrier: 'Mail',
  Étoile: 'Star',
  Réglages: 'Settings',
  Envoi: 'Send',
  Rédaction: 'Writing',
  /* menus, réglages, déplacements, alignements */
  Fichier: 'File',
  Affichage: 'View',
  Version: 'Version',
  'Dernières versions': 'Latest versions',
  Diagnostic: 'Diagnostics',
  'Les 20 dernières erreurs rencontrées, gardées dans ce navigateur uniquement.':
    'The last 20 errors encountered, kept in this browser only.',
  'Aucune erreur enregistrée.': 'No errors recorded.',
  'Copier le journal': 'Copy the log',
  Effacer: 'Clear',
  'Journal copié': 'Log copied',
  'Copie impossible : sélectionnez le texte à la main': 'Copy failed: select the text by hand',
  /* sauvegarde : export, import, stockage (backup.js, persist.js, js/shell.js) */
  '(importé)': '(imported)',
  'Importer mes données (JSON)': 'Import my data (JSON)',
  Stockage: 'Storage',
  'Ce fichier n’est pas un export de Factsheet creator : rien n’a été importé.':
    'This file is not a Factsheet creator export: nothing was imported.',
  'Cet export vient d’une version plus récente de l’app : rechargez la page, puis réessayez.':
    'This export comes from a newer version of the app: reload the page, then try again.',
  'Ce fichier ne contient ni factsheet ni projet dataviz.': 'This file contains no factsheet and no dataviz project.',
  'Import terminé : {} factsheet(s), {} projet(s) dataviz, gardés dans ce navigateur (accueil).':
    'Import complete: {} factsheet(s), {} dataviz project(s), kept in this browser (home).',
  'Une partie n’a pas pu être importée (stockage indisponible ou plein).':
    'Some items could not be imported (storage unavailable or full).',
  'Demander le stockage persistant': 'Request persistent storage',
  'Espace utilisé : {} sur {} ({} %).': 'Space used: {} of {} ({} %).',
  'Espace utilisé inconnu dans ce navigateur.': 'Space used is unknown in this browser.',
  'Stockage persistant : ce navigateur n’effacera pas ces données de lui-même.':
    'Persistent storage: this browser will not erase this data on its own.',
  'Stockage non persistant : le navigateur peut effacer ces données s’il manque de place (Safari : après 7 jours sans visite). Exportez-les régulièrement.':
    'Storage is not persistent: the browser may erase this data if it runs out of space (Safari: after 7 days without a visit). Export it regularly.',
  'Stockage presque plein ({} % de l’espace de ce navigateur) : un enregistrement pourrait échouer. Videz la corbeille, ou enregistrez des fichiers (.json) puis supprimez des projets.':
    'Storage almost full ({} % of this browser’s space): saving may fail. Empty the trash, or save files (.json) then delete projects.',
  'Exporter mes données (JSON)': 'Export my data (JSON)',
  'Cette app est prévue pour un écran d’ordinateur': 'This app is designed for a computer screen',
  'Fermer le bandeau': 'Close the banner',
  'Alignement vertical dans la colonne': 'Vertical alignment in the column',
  'Alignement du texte': 'Text alignment',
  Haut: 'Top',
  Centre: 'Middle',
  Bas: 'Bottom',
  'Échanger le contenu avec…': 'Swap content with…',
  'Déplacer vers la section': 'Move to section',
  'Annuler le déplacement': 'Undo move',
  'Contenu déplacé. Vérifiez le remplissage des pages.': 'Content moved. Check how full the pages are.',
  'Glisser la sous-section (autre section possible)': 'Drag the subsection (other sections allowed)',
  'Glisser le contenu sur une autre colonne pour l’échanger': 'Drag the content onto another column to swap them',
  /* contours, images, chiffre clé, labo */
  Contour: 'Outline',
  'Couleur du contour': 'Outline colour',
  'Fond blanc': 'White background',
  'Taille de l’image': 'Image size',
  'Format fixe (recadrée)': 'Fixed ratio (cropped)',
  'Ajustée au conteneur (proportions conservées)': 'Fit to container (keeps proportions)',
  'Taille personnalisée': 'Custom size',
  'Largeur (% de la colonne)': 'Width (% of the column)',
  'Hauteur (px)': 'Height (px)',
  Remplissage: 'Fill',
  'Remplissage du recto': 'Front fill',
  'Remplissage du verso': 'Back fill',
  'Glisser : largeur du panneau de gauche · double-clic : largeur d’origine': 'Drag: left panel width · double-click: default width',
  'Recadrer pour remplir': 'Crop to fill',
  'Image entière': 'Whole image',
  'Position dans la colonne': 'Position in the column',
  'Tous les réglages de la dataviz (type, données, couleurs, options) se font dans l’éditeur.':
    'All dataviz settings (type, data, colours, options) are in the editor.',
  'Icône devant le chiffre': 'Icon before the figure',
  Aucune: 'None',
  'Style de l’icône': 'Icon style',
  'Pictogramme seul': 'Icon only',
  'Dans une pastille': 'In a circle',
  Cartes: 'Cards',
  Options: 'Options',
  'Position de l’image': 'Image position',
  'En haut': 'Top',
  'Icône choisie': 'Chosen icon',
  'Image jusqu’au bord du contour': 'Image to the outline edge',
  'Icône dans une pastille': 'Icon in a circle',
  'Icône à côté du titre': 'Icon next to the title',
  Chiffre: 'Figure',
  Puces: 'Bullets',
  'Réinitialiser la variante': 'Reset the variant',
  'Largeur de colonne': 'Column width',
  'Sur fond de section teinté': 'On a tinted section background',
  actuelle: 'current',
  Précédente: 'Previous',
  Suivante: 'Next',
  'Carte simple': 'Simple card',
  'Titre et texte dans un contour : le minimum, point de départ.': 'Title and text in an outline: the minimum, a starting point.',
  'Image en haut': 'Image on top',
  'Image au-dessus, étiquette, titre, texte et lien ; l’image reste dans les marges du contour.':
    'Image above, tag, title, text and link; the image stays inside the outline padding.',
  'Image jusqu’au bord': 'Image to the edge',
  'Comme B, mais l’image touche le contour (coins hauts arrondis de 3 px).':
    'Like B, but the image touches the outline (top corners rounded to 3 px).',
  'Icône en tête': 'Icon first',
  'Pastille d’icône centrée au-dessus du titre, avec un texte.': 'Icon circle centred above the title, with a text.',
  'Image à côté': 'Image beside',
  'Image à gauche (40 %), contenu à droite : pour les colonnes larges.':
    'Image on the left (40 %), content on the right: for wide columns.',
  'Carte statistique : icône à côté du titre, grand chiffre, texte.': 'Stat card: icon next to the title, big figure, text.',
  Complète: 'Complete',
  'Toutes les options activées ; décochez ce que vous ne voulez pas garder.': 'All options on; untick what you do not want to keep.',
  'Sans icône': 'No icon',
  'Le chiffre clé actuel : contour, fond blanc, chiffre et texte.': 'The current key figure: outline, white background, figure and text.',
  'Pictogramme au trait à la hauteur du chiffre.': 'Line icon at the height of the figure.',
  'Icône en pastille': 'Icon in a circle',
  'Même icône dans une pastille ronde de 0,5 pt, comme dans la liste à icônes.': 'Same icon in a round 0.5 pt circle, as in the icon list.',
  'Centré, sans contour': 'Centred, no outline',
  'Chiffre et icône centrés, pour une bande de plusieurs chiffres.': 'Centred figure and icon, for a row of several figures.',
  /* cmjn */
  CMJN: 'CMYK',
  J: 'Y',
  N: 'K',
  /* suppression */
  'Élément supprimé.': 'Element deleted.',
  'Colonne supprimée : les autres s’étendent.': 'Column deleted: the others expand.',
  'Annuler la suppression': 'Undo delete',
  'Supprimer (Suppr)': 'Delete (Del)',
  'Supprimer la colonne': 'Delete the column',
  /* couleurs, cartes */
  'Modifier la couleur': 'Edit the colour',
  'Importer une palette…': 'Import a palette…',
  'Importer une palette': 'Import a palette',
  'Choisissez d’où viennent les couleurs. Vous pourrez cocher celles à garder.':
    'Choose where the colours come from. You can tick the ones to keep.',
  'Depuis une image': 'From an image',
  'Logo, photo, capture : couleurs dominantes': 'Logo, photo, screenshot: dominant colours',
  'Depuis un fichier de palette': 'From a palette file',
  '.ase (Adobe), .gpl (GIMP), .json, .css, .txt': '.ase (Adobe), .gpl (GIMP), .json, .css, .txt',
  'Depuis un autre document': 'From another document',
  'Un projet Factsheet (.json) : noms et CMJN repris': 'A Factsheet project (.json): names and CMYK are kept',
  'Aucune couleur trouvée dans ce fichier.': 'No colours found in this file.',
  'Ces couleurs sont déjà dans le document.': 'These colours are already in the document.',
  'Le document a déjà le nombre maximal de couleurs ajoutées.': 'The document already has the maximum number of added colours.',
  Retour: 'Back',
  Ajouter: 'Add',
  'couleur(s) trouvée(s)': 'colour(s) found',
  'place restante': 'room left',
  'Supprimer cette couleur ?': 'Delete this colour?',
  'Cette couleur est utilisée dans le document. Choisissez la couleur qui la remplace :':
    'This colour is used in the document. Choose the colour that replaces it:',
  'Cette couleur reste toujours dans le document': 'This colour always stays in the document',
  'Options avancées': 'Advanced options',
  'Réglages avancés': 'Advanced settings',
  'Exporte la dataviz et les réglages du document (thème, couleurs, densité) pour le débogage.':
    'Exports the dataviz and the document settings (theme, colors, density) for debugging.',
  'Exporter pour le débogage (JSON)': 'Export for debugging (JSON)',
  'Fond perdu 3 mm': 'Bleed 3 mm',
  'Le fond coloré déborde de 3 mm sur les bords de la page (sans effet si l’élément n’a pas de fond).':
    'The colored background extends 3 mm past the page edges (no effect if the element has no background).',
  'Impossible d’exporter cet élément dans ce navigateur.': 'Unable to export this element in this browser.',
  'Fond transparent, à placer sur un autre document.': 'Transparent background, to place on another document.',
  'Image avec le fond blanc de la page.': 'Image with the white page background.',
  'Image sans transparence, légère.': 'Image without transparency, lightweight.',
  'Autonome, ouvrable dans un navigateur. Le contenu est du HTML intégré : pour un SVG modifiable dans Illustrator, exporter la dataviz depuis son éditeur.':
    'Self-contained, opens in a browser. The content is embedded HTML: for an SVG editable in Illustrator, export the dataviz from its editor.',
  'Une page de la taille de l’élément, textes et formes vectoriels.': 'One page the size of the element, with vector text and shapes.',
  'Exporter la dataviz': 'Export dataviz',
  'Format du fichier': 'File format',
  'Exporter la dataviz (PNG, JPG, SVG)': 'Export the dataviz (PNG, JPG, SVG)',
  Résolution: 'Resolution',
  'Fond transparent, à placer sur un autre document (Illustrator, InDesign, Keynote…).':
    'Transparent background, to place on another document (Illustrator, InDesign, Keynote…).',
  'PNG avec fond': 'PNG with background',
  'JSON (réimportable)': 'JSON (re-importable)',
  'L’élément modifiable, avec ses images et ses couleurs : à rouvrir par Fichier › Ouvrir un fichier…, il se colle à la sélection.':
    'The editable element, with its images and colors: reopen it with File › Open a file… and it is pasted at the selection.',
  'exportée en JSON': 'exported as JSON',
  'Ouvrez d’abord une factsheet pour y importer cet élément.': 'Open a factsheet first to import this element into it.',
  'Image avec le fond de la colonne.': 'Image with the column background.',
  'Image sans transparence, avec le fond de la colonne : léger, pour l’impression ou le web.':
    'Image without transparency, with the column background: light, for print or web.',
  'SVG vectoriel': 'Vector SVG',
  'Graphique modifiable dans Illustrator ou Figma, titre et source en texte. Le chiffre à côté n’est pas inclus.':
    'Chart editable in Illustrator or Figma, with title and source as text. The side figure is not included.',
  'Impression · 300 dpi': 'Print · 300 dpi',
  'Inclure le titre et la source': 'Include the title and source',
  'Dessin vectoriel : sans perte à toutes les tailles. Les polices ne sont pas incorporées (Source Sans 3 et Source Serif 4 doivent être installées).':
    'Vector drawing: lossless at any size. Fonts are not embedded (Source Sans 3 and Source Serif 4 must be installed).',
  'Génération…': 'Generating…',
  'Impossible d’exporter la dataviz dans ce navigateur.': 'Unable to export the dataviz in this browser.',
  'Couleur des hachures': 'Stripe colour',
  'Épaisseur des hachures': 'Stripe thickness',
  'Espacement des hachures': 'Stripe spacing',
  Rotation: 'Rotation',
  Pointillés: 'Dashed',
  'Longueur des tirets': 'Dash length',
  'Espace entre les tirets': 'Dash gap',
  'Côtés du contour': 'Outline sides',
  'Ajouter une couleur': 'Add a colour',
  Pipette: 'Eyedropper',
  Carte: 'Card',
  'Image de la carte': 'Card image',
  NOUVEAU: 'NEW',
  'Titre de la carte': 'Card title',
  'Texte de la carte. Une ligne = un paragraphe, **gras** avec les astérisques.':
    'Card text. One line = one paragraph, **bold** with asterisks.',
  'En savoir plus': 'Read more',
  /* atelier */
  'Connexion à GitHub': 'GitHub connection',
  'Retirer le jeton': 'Remove the token',
  'Enregistrer et tester': 'Save and test',
  'Connecté : vous pouvez publier.': 'Connected: you can publish.',
  'Jeton invalide ou expiré.': 'Invalid or expired token.',
  'Accès refusé à ce dépôt.': 'Access to this repository denied.',
  'Ce jeton ne peut pas écrire dans le dépôt (permission « Contents : lecture et écriture » requise).':
    'This token cannot write to the repository (“Contents: read and write” permission required).',
  'accès limité au dépôt': 'access limited to the repository',
  permission: 'permission',
  'À publier': 'To publish',
  'Toutes les images du document sont publiées.': 'All the document images are published.',
  Publier: 'Publish',
  'image(s)': 'image(s)',
  'Rien à publier': 'Nothing to publish',
  'Images publiées': 'Published images',
  'Aucune image publiée.': 'No published images.',
  Projets: 'Projects',
  'Nom du projet': 'Project name',
  'Publier le projet en cours': 'Publish the current project',
  'Aucun projet publié.': 'No published projects.',
  'Ouvrir dans l’éditeur': 'Open in the editor',
  'Publication…': 'Publishing…',
  Publié: 'Published',
  'Projet publié': 'Project published',
  'Déploiement du site en cours…': 'Site deployment in progress…',
  Échec: 'Failed',
  'Image supprimée': 'Image deleted',
  'Projet supprimé': 'Project deleted',
  'Supprimer ce projet ?': 'Delete this project?',
  'Des images ne sont pas encore publiées.': 'Some images are not published yet.',
  'Cette image est utilisée par le document en cours. La supprimer quand même ?':
    'This image is used by the current document. Delete it anyway?',
  'Fichiers publiés, mais le site n’est pas encore à jour. Réessayez dans une minute pour finaliser.':
    'Files published, but the site is not up to date yet. Try again in a minute to finish.',
  'Limite de requêtes GitHub atteinte : ajoutez un jeton.': 'GitHub request limit reached: add a token.',
  'Impossible de lire le dépôt.': 'Could not read the repository.',
  'Créer un jeton :': 'Create a token:',
  'Dépôt :': 'Repository:',
  /* aperçu 3D */
  'Aperçu 3D du document': '3D document preview',
  Fermer: 'Close',
  Retourner: 'Flip',
  'Deux pages': 'Both pages',
  'Une feuille': 'One sheet',
  Recentrer: 'Reset view',
  'Glisser : tourner la feuille · clic droit ou Maj : la déplacer · molette : zoomer':
    'Drag: turn the sheet · right click or Shift: move it · wheel: zoom',
  'Préparation de l’aperçu…': 'Preparing the preview…',
  'Impossible de générer l’aperçu 3D dans ce navigateur.': 'The 3D preview could not be generated in this browser.',
  'WebGL indisponible.': 'WebGL unavailable.',
  Chapeau: 'Lead',
  'Texte gras': 'Bold text',
  'Texte petit': 'Small text',
  Citation: 'Quote',
  Étiquette: 'Label',
  Source: 'Source',
  Note: 'Note',
  Titres: 'Headings',
  Annotations: 'Annotations',
  Chiffres: 'Figures',
  'Styles de paragraphe': 'Paragraph styles',
  Interlignage: 'Line spacing',
  'Interlignage du style': 'Style line spacing',
  'Tracking (espacement des lettres)': 'Tracking (letter spacing)',
  Kerning: 'Kerning',
  Automatique: 'Automatic',
  Désactivé: 'Off',
  Alignement: 'Alignment',
  Auto: 'Auto',
  'À gauche': 'Left',
  Centré: 'Centred',
  'À droite': 'Right',
  Justifié: 'Justified',
  'Retrait de première ligne': 'First-line indent',
  Avant: 'Before',
  Après: 'After',
  'Tout remettre comme le style': 'Reset to the style',
  'Valeur du style': 'Style value',
  'Revenir à la valeur du style': 'Back to the style value',
  'sur la grille de 3 px': 'on the 3 px grid',
  'hors de la grille de 3 px': 'off the 3 px grid',
  '1000 ‰ = 1 em': '1000 ‰ = 1 em',
  'Liste numérotée': 'Numbered list',
  'Plus de mise en forme': 'More formatting',
  'Couleur du texte': 'Text colour',
  Surlignage: 'Highlight',
  Barré: 'Strikethrough',
  'Petites capitales': 'Small caps',
  Capitales: 'Capitals',
  Lien: 'Link',
  'Appel de note (le texte de la note suit entre accolades)': 'Footnote call (the note text follows in braces)',
  'Adresse du lien (https://…)': 'Link address (https://…)',
  'Insérer un lien (Cmd/Ctrl + K)': 'Insert a link (Cmd/Ctrl + K)',
  'Insérer un lien': 'Insert a link',
  'Adresse du lien (https://…) — vide pour retirer': 'Link address (https://…) — empty to remove',
  caractères: 'characters',
  mots: 'words',
  'Police et taille': 'Font and size',
  Police: 'Font',
  'Texte avancé': 'Advanced text',
  Vide: 'Empty',
  'Colonne vide : une place réservée dans la rangée, sans contenu. Fond et contour restent réglables.':
    'Empty column: a reserved space in the row, with no content. Fill and outline can still be set.',
  'Les cellules ont des réglages différents : le premier s’affiche, toute modification s’applique à toutes.':
    'The cells have different settings: the first one is shown, any change applies to all.',
  'Taille du texte courant': 'Body text size',
  'Selon le style': 'From the style',
  Style: 'Style',
  Paragraphe: 'Paragraph',
  'Césure automatique': 'Automatic hyphenation',
  'Texte sur deux colonnes': 'Two-column text',
  'Filet au-dessus': 'Rule above',
  'Filet en dessous': 'Rule below',
  'Chiffres tabulaires': 'Tabular figures',
  Aucun: 'None',
  'Justifié : « Disposition ». Interlignage, tracking, kerning, retrait et espaces : icône burger de la barre de texte.':
    'Justified: “Layout”. Line spacing, tracking, kerning, indent and spacing: burger icon in the text bar.',
  'Typographie française': 'French typography',
  'Ordinaux et fractions': 'Ordinals and fractions',
  'Texte ajusté (veuves, orphelines)': 'Balanced text (widows, orphans)',
  'Typographie française : espaces insécables avant ; : ! ? % et dans les guillemets. Ordinaux : 1er, 2e en exposant, ½. Texte ajusté : pas de mot seul en dernière ligne, titres équilibrés.':
    'French typography: non-breaking spaces before ; : ! ? % and inside guillemets. Ordinals: 1st, 2nd as superscript, ½. Balanced text: no single word on the last line, balanced headings.',
  /* export PDF : profils PDF/X, caractères absents des polices */
  'Format de la feuille': 'Sheet size',
  'Profil du PDF': 'PDF profile',
  'RVB (écran)': 'RGB (screen)',
  'Couleurs de l’écran, sans profil : pour l’envoi par e-mail ou la lecture à l’écran, pas pour l’imprimeur. Liens cliquables.':
    'Screen colours, no profile: for e-mail or on-screen reading, not for the printer. Clickable links.',
  'PDF/X-4 — FOGRA39 (ISO Coated v2 300 %)': 'PDF/X-4 — FOGRA39 (ISO Coated v2 300%)',
  'PDF/X-1a — FOGRA39 (ISO Coated v2 300 %)': 'PDF/X-1a — FOGRA39 (ISO Coated v2 300%)',
  'CMJN sans norme': 'Plain CMYK (no standard)',
  'Recommandé : transparences conservées, profil d’impression incorporé. Liens non cliquables.':
    'Recommended: transparency kept, printing profile embedded. Links are not clickable.',
  'Pour un imprimeur qui refuse la transparence : chaque transparence est remplacée par l’aplat équivalent sur son fond. Liens non cliquables.':
    'For a printer that does not accept transparency: each transparency is replaced by the equivalent solid colour on its background. Links are not clickable.',
  'Sans profil incorporé ; les liens restent cliquables (lecture à l’écran).':
    'No embedded profile; links stay clickable (for on-screen reading).',
  'Ces caractères n’existent pas dans les polices du document et n’apparaîtront pas dans le PDF :':
    'These characters do not exist in the document fonts and will not appear in the PDF:',
  'Télécharger quand même ?': 'Download anyway?',
  /* traductions ajoutées par le contrôle de l'interface anglaise (tests/i18n.spec.js) */
  italique: 'italic',
  capitales: 'capitals',
  Propriétés: 'Properties',
  Sélection: 'Selection',
  'Éditeur dataviz': 'Dataviz editor',
  'Panneau colonne': 'Column panel',
  'Styles de texte': 'Text styles',
  'Barre de texte': 'Text bar',
  'Panneau texte': 'Text panel',
  'Pistes à ajouter': 'Ideas to add',
  Tableau: 'Table',
  Lignes: 'Rows',
  Préréglage: 'Preset',
  Personnalisé: 'Custom',
  Zébré: 'Striped',
  'Filets horizontaux': 'Horizontal rules',
  'En-tête coloré': 'Coloured header',
  'Le préréglage remplace les traits et les fonds du tableau.': 'The preset replaces the rules and fills of the table.',
  'Tout sélectionner (Cmd/Ctrl + A)': 'Select all (Cmd/Ctrl + A)',
  'Tout sélectionner': 'Select all',
  'Sélectionner la colonne': 'Select the column',
  'Sélectionner la ligne': 'Select the row',
  'Glisser pour régler la largeur': 'Drag to set the width',
  'Glisser pour régler la hauteur minimale (double-clic : selon le contenu)':
    'Drag to set the minimum height (double-click: fit the content)',
  'Éditeur de tableau': 'Table editor',
  'Grille du tableau': 'Table grid',
  'Plusieurs cellules contiennent du texte : il sera mis bout à bout dans la cellule fusionnée.':
    'Several cells contain text: it will be joined in the merged cell.',
  Fusionner: 'Merge',
  'Remplacer le contenu du tableau par le tableau collé ?': 'Replace the table content with the pasted table?',
  'Tableau limité à 12 colonnes × 40 lignes : une partie du collage a été ignorée':
    'Tables are limited to 12 columns × 40 rows: part of the paste was ignored',
  Scinder: 'Split',
  'Insérer au-dessus': 'Insert above',
  'Insérer en dessous': 'Insert below',
  'Insérer à gauche': 'Insert left',
  'Insérer à droite': 'Insert right',
  'Vers la gauche': 'Move left',
  'Vers la droite': 'Move right',
  'Répartir uniformément': 'Distribute evenly',
  'Ajuster au contenu': 'Fit to content',
  'Colonne trop étroite :': 'Column too narrow:',
  'Colonnes trop étroites :': 'Columns too narrow:',
  'Le tableau est plus haut qu’une page.': 'The table is taller than a page.',
  'Impossible : une cellule fusionnée serait coupée.': 'Not possible: a merged cell would be split.',
  'Aligner à gauche': 'Align left',
  Centrer: 'Centre',
  'Aligner à droite': 'Align right',
  Justifier: 'Justify',
  'Coller (Cmd/Ctrl + V) un tableau de Word, d’Excel, de Google Sheets ou d’une page web : fusions, gras, italique, souligné et alignements sont gardés. Sans cellule sélectionnée, le collage remplace le tableau.':
    'Paste (Cmd/Ctrl + V) a table from Word, Excel, Google Sheets or a web page: merged cells, bold, italic, underline and alignment are kept. With no cell selected, the paste replaces the table.',
  'Aucune cellule': 'No cell',
  'Abandonner les modifications du tableau ?': 'Discard the changes to the table?',
  'Clic, glisser ou Maj + clic : sélectionner · Entrée ou double-clic : écrire · Tab : cellule suivante · Échap : annuler':
    'Click, drag or Shift + click: select · Enter or double-click: type · Tab: next cell · Esc: cancel',
  'Ouvrir l’éditeur de tableau': 'Open the table editor',
  'Double-clic sur le tableau de l’aperçu : même éditeur (texte, fusions, collage depuis Excel ou Word).':
    'Double-click the table in the preview: same editor (text, merged cells, paste from Excel or Word).',
  Contours: 'Borders',
  Préréglages: 'Presets',
  'Cellules sélectionnées': 'Selected cells',
  'Sélectionnez des cellules, une ligne ou une colonne (par son en-tête) pour la colorer.':
    'Select cells, a row or a column (by its header) to color it.',
  'Priorité : cellule, puis ligne, colonne, alternance, en-tête.': 'Priority: cell, then row, column, alternation, header.',
  'Alternance des lignes': 'Alternating rows',
  'Fond de l’en-tête': 'Header fill',
  'Texte de l’en-tête': 'Header text',
  'Lignes de pied': 'Footer rows',
  'Fond du pied': 'Footer fill',
  'Intérieur horizontal': 'Inside horizontal',
  'Intérieur vertical': 'Inside vertical',
  'Sous l’en-tête': 'Under the header',
  'Au-dessus du pied': 'Above the footer',
  'Traits des arêtes de la sélection.': 'Borders of the selection’s edges.',
  'Sans cellule sélectionnée : traits du tableau entier.': 'No cell selected: borders of the whole table.',
  Arêtes: 'Edges',
  Extérieur: 'Outside',
  Tout: 'All',
  'Choisissez les arêtes à régler dans le schéma.': 'Pick the edges to set in the diagram.',
  'Aucun trait': 'No line',
  'Style du trait': 'Line style',
  'Épaisseur (pt)': 'Weight (pt)',
  'Tiret (pt)': 'Dash (pt)',
  'Espace (pt)': 'Gap (pt)',
  'Rétablir les traits du tableau': 'Reset to the table’s borders',
  'En-tête coloré et zébré': 'Colored header, zebra',
  'Filets fins': 'Thin rules',
  'Avec pied': 'With footer',
  'Le préréglage remplace les traits et les fonds du tableau ; le texte et les fusions sont gardés.':
    'The preset replaces the table’s borders and fills; text and merged cells are kept.',
  'Les traits réglés sur des arêtes seront oubliés. Appliquer le préréglage ?':
    'Borders set on individual edges will be lost. Apply the preset?',
  Appliquer: 'Apply',
  /* carte et chiffre clé : réglages regroupés par carte */
  'Libellé du lien': 'Link label',
  'Adresse du lien': 'Link address',
  'Place de l’icône': 'Icon position',
  'Au-dessus du titre': 'Above the title',
  'À côté du titre': 'Next to the title',
  'Adapter à la largeur de la colonne': 'Adapt to the column width',
  'Éléments de la carte': 'Card elements',
  'Avec un contour ou un fond, l’image peut aller jusqu’au bord de la carte.':
    'With an outline or a background, the image can go to the edge of the card.',
  'Style de la carte': 'Card style',
  'Réglez une barre au-dessus de 0 % pour choisir son aspect.': 'Set a bar above 0 % to choose its look.',
  'Choisissez d’abord une icône.': 'Choose an icon first.',
  'Barre de progression (%)': 'Progress bar (%)',
  'Chiffres placés à côté du premier, dans le même cadre.': 'Figures placed beside the first one, in the same frame.',
  'Deux chiffres au plus à côté du premier.': 'Two figures at most beside the first one.',
  Importée: 'Imported',
  'Barre de progression': 'Progress bar',
  'En-tête des chiffres': 'Heading of the figures',
  'Chiffres à côté': 'Figures beside',
  'La carte choisit seule sa forme : image à côté dans une colonne large, image en haut dans une colonne moyenne, icône seule dans une colonne étroite. Se coupe dès que vous modifiez la carte.':
    'The card picks its own shape: image beside in a wide column, image on top in a medium one, icon only in a narrow one. Turns off as soon as you edit the card.',
  'Texte suivi d’une flèche, en bas de la carte. Sans adresse, c’est un simple libellé.':
    'Text followed by an arrow, at the bottom of the card. Without an address it is just a label.',
  'Adresse complète (https://… ou mailto:…). Le lien devient cliquable dans le PDF.':
    'Full address (https://… or mailto:…). The link becomes clickable in the PDF.',
  '0 = pas de barre. La barre se dessine sous le texte, sur la largeur du chiffre.':
    '0 = no bar. The bar is drawn under the text, across the width of the figure.',
  'Jusqu’à deux chiffres de plus dans le même cadre. Dans l’aperçu, glissez la poignée entre deux chiffres pour régler leurs largeurs.':
    'Up to two more figures in the same frame. In the preview, drag the handle between two figures to set their widths.',
  'Petite ligne en capitales au-dessus des chiffres, par exemple « Sous occupation », avec une icône facultative.':
    'Small line in capitals above the figures, e.g. “Under occupation”, with an optional icon.',
  'L’image touche le bord de la carte au lieu de garder une marge.': 'The image touches the edge of the card instead of keeping a margin.',
  'Texte libre : « 5 000 », « 64 % », « €7,5 Md »… Dans un chiffre clé, un chiffre trop long rétrécit pour tenir sur une ligne.':
    'Free text: “5,000”, “64 %”, “€7.5 bn”… In a key figure, a figure that is too long shrinks to fit on one line.',
  /* tableaux dans les projets dataviz (projitem.js, vizsolo.js, table/editor.js) */
  'Nouvelle dataviz ou tableau': 'New dataviz or table',
  'Exporter le tableau': 'Export the table',
  'Exporter le tableau (PNG, JPG)': 'Export the table (PNG, JPG)',
  'Largeur du tableau': 'Table width',
  'Impossible d’exporter le tableau dans ce navigateur.': 'Unable to export the table in this browser.',
  /* export d'un élément dans un cadre (frame.js, props/frame-dialog.js) */
  /* infobulles animées de la carte « Grilles des dataviz » (vizgrid.js, griddemo.js) */
  'Couleur du document': 'Document colour',
  '3 lignes': '3 lines',
  '5 lignes': '5 lines',
  '10 lignes': '10 lines',
  'Autre couleur': 'Another colour',
  'Un seul réglage, toutes les dataviz à grille changent ensemble.': 'One setting: all dataviz with a grid change together.',
  'Les grilles sont les lignes fines derrière les barres, barres horizontales, courbes et nuages de points. Un choix ici s’écrit tout de suite dans toutes ces dataviz, et vaut pour les nouvelles ; chacune reste réglable à part dans son éditeur (« Mixte » = elles diffèrent).':
    'Grids are the thin lines behind bars, horizontal bars, lines and scatter plots. A choice here is written at once into all these dataviz, and applies to new ones; each can still be set on its own in its editor (“Mixed” = they differ).',
  'Lignes fines derrière les barres et les courbes, qui aident à lire les valeurs. Affichée ou masquée dans toutes les dataviz à grille.':
    'Thin lines behind bars and lines that help read the values. Shown or hidden in all dataviz with a grid.',
  'Trait plein, tirets ou pointillé pour les lignes de la grille.': 'Solid, dashed or dotted grid lines.',
  'Plus ou moins visible : la grille reste derrière les données, en teinte de l’encre du texte.':
    'More or less visible: the grid stays behind the data, in a tint of the text ink.',
  'Nombre approximatif de lignes : elles tombent toujours sur des nombres ronds. Auto choisit selon la hauteur.':
    'Approximate number of lines: they always fall on round numbers. Auto chooses according to the height.',
  'Couleur des lignes : celle du texte par défaut, ou une couleur du document.':
    'Line colour: the text colour by default, or a document colour.',
  'Copie enregistrée dans ce navigateur.': 'Copy saved in this browser.',
  'Taille actuelle': 'Current size',
  '16:9 paysage': '16:9 landscape',
  '4:3 paysage': '4:3 landscape',
  '1:1 carré': '1:1 square',
  '4:5 portrait': '4:5 portrait',
  '9:16 story': '9:16 story',
  'A4 paysage': 'A4 landscape',
  Marge: 'Margin',
  'Haut gauche': 'Top left',
  'Haut droite': 'Top right',
  'Bas gauche': 'Bottom left',
  'Bas droite': 'Bottom right',
  'Aucun (transparent)': 'None (transparent)',
  'Exporter dans un cadre': 'Export in a frame',
  'Aperçu et téléchargement…': 'Preview and download…',
  'marge, alignement et fond dans l’aperçu.': 'margin, alignment and background in the preview.',
  'Plus petit texte une fois exporté :': 'Smallest text once exported:',
  'difficile à lire. Réduisez la marge ou choisissez un cadre plus proche de la forme de l’élément.':
    'hard to read. Reduce the margin or choose a frame closer to the shape of the element.',
  'Aperçu indisponible dans ce navigateur.': 'Preview unavailable in this browser.',
  'Une page de la taille du cadre, textes et formes vectoriels.': 'One page the size of the frame, vector text and shapes.',
  'Réglages de tout le document : nom du fichier et espacement, puis styles de paragraphe, couleurs, images, grilles des dataviz et options avancées.':
    'Settings for the whole document: file name and spacing, then paragraph styles, colours, images, dataviz grids and advanced options.',
  'La typographie de tout le document, header excepté : taille de tous les textes, interlignage, césure, types de colonne concernés, puis chaque style (corps, interlignage, graisse, police, couleur, interlettrage, espaces). Un clic sur un style ouvre sa fenêtre, avec la page en aperçu.':
    'Typography of the whole document, except the header: size of all text, line spacing, hyphenation, column types concerned, then each style (size, line spacing, weight, font, colour, letter spacing, spacing). Click a style to open its window, with the page as a live preview.',
  'Texte dans la marge basse de chaque page, au style Source. Un pied de page par page (recto et verso) ; vide = aucun.':
    'Text in the bottom margin of each page, in the Source style. One footer per page (front and back); empty = none.',
  'La palette du document : les éléments gardent des clés de couleur, donc changer une couleur ici la change partout. Ajoutez, renommez ou supprimez des couleurs.':
    'The document palette: elements keep colour keys, so changing a colour here changes it everywhere. Add, rename or delete colours.',
  'Logos, images du header et autres images importées dans ce document ; un clic sur un logo ou une image du header l’applique.':
    'Logos, header images and other images imported into this document; a click on a logo or a header image applies it.',
  'Grille des graphiques : un choix s’applique tout de suite à toutes les dataviz à grille du document, et aux nouvelles.':
    'Chart grid: a choice applies right away to every dataviz with a grid in the document, and to new ones.',
  'Réglages typographiques fins : typographie française (espaces insécables), ordinaux et fractions, texte ajusté (pas de mot seul en dernière ligne).':
    'Fine typographic settings: French typography (non-breaking spaces), ordinals and fractions, balanced text (no lone word on the last line).',
  'Surtitre, titre et sous-titre du header, avec mise en forme en ligne (gras, italique, souligné, exposant, indice).':
    'Eyebrow, title and subtitle of the header, with inline formatting (bold, italic, underline, superscript, subscript).',
  'Image derrière le texte du header, cadrée sur toute sa surface (fond perdu compris). Un avertissement signale une définition trop faible ou un cadrage qui coupe trop.':
    'Image behind the header text, cropped to fill it (bleed included). A warning flags a low resolution or a crop that cuts too much.',
  'Image affichée dans le header ou dans la colonne : choisissez-la dans la bibliothèque, ajoutez-en ou remplacez-la.':
    'Image shown in the header or in the column: pick it from the library, add one or replace it.',
  'Quatre versions de logo de même taille (défaut, mono, blanc, négatif), au choix selon le fond du header.':
    'Four logo versions of the same size (default, mono, white, negative), to suit the header background.',
  'Télécharge cet élément seul en image PNG (fond transparent possible, résolution au choix, fond perdu) ou dans un cadre (16:9, 4:3…).':
    'Downloads this element alone as a PNG image (transparent background possible, resolution of your choice, bleed) or in a frame (16:9, 4:3…).',
  'Titre, filets et page (recto ou verso) de la section : une section est une bande qui contient des sous-sections.':
    'Title, rules and page (front or back) of the section: a section is a band that holds subsections.',
  'Titre, nombre de colonnes et emplacement de la sous-section : elle range ses colonnes côte à côte dans une section.':
    'Title, number of columns and location of the subsection: it lays out its columns side by side within a section.',
  'Le type de contenu de la colonne (texte, chiffre clé, carte, image, dataviz, tableau) et ses textes. Les réglages sont dans les cartes à la suite.':
    'The column’s content type (text, key figure, card, image, dataviz, table) and its texts. Settings are in the cards that follow.',
  'Icône devant le chiffre : son choix, son style (pictogramme seul ou dans une pastille) et le trait de la pastille.':
    'Icon in front of the figure: its choice, its style (icon alone or in a badge) and the badge outline.',
  'Barre sous le chiffre, de 0 à 100 % ; 0 = aucune. Choisissez sa couleur et son aspect.':
    'Bar under the figure, from 0 to 100 %; 0 = none. Choose its colour and look.',
  'Textes placés librement dans la colonne : glissez-les dans l’aperçu, ou mettez-les au-dessus ou en dessous du contenu.':
    'Texts placed freely in the column: drag them in the preview, or put them above or below the content.',
  'Police, taille du texte courant, interlignage et interlettrage (en millièmes de la taille du texte).':
    'Font, body text size, line spacing and letter spacing (in thousandths of the text size).',
  'Césure, deux colonnes de texte, filets au-dessus et en dessous, chiffres tabulaires. L’alignement est dans « Disposition ».':
    'Hyphenation, two text columns, rules above and below, tabular figures. Alignment is under “Layout”.',
  'Ce que la carte affiche : étiquette, icône, titre, chiffre, texte et lien ; chaque élément se coupe ou se règle ici.':
    'What the card shows: label, icon, title, figure, text and link; each element is switched off or adjusted here.',
  'Image de la carte : position (à côté, en haut), cadrage et choix dans la bibliothèque.':
    'Card image: position (beside, on top), crop and choice from the library.',
  'Titre, source et autres textes du graphique ; leur mise en forme se règle dans l’aperçu, en cliquant le texte.':
    'Title, source and other texts of the chart; their formatting is set in the preview, by clicking the text.',
  'Grille derrière le graphique, axes, ligne de base et échelle des valeurs.': 'Grid behind the chart, axes, baseline and value scale.',
  'Copier les réglages de cette dataviz pour les coller dans une autre, ou les remettre à leur valeur d’origine.':
    'Copy this dataviz’s settings to paste them into another, or reset them to their original values.',
  'Icône qui représente une valeur dans le graphique : choix du pictogramme, de sa taille et de son remplissage.':
    'Icon that stands for a value in the chart: the choice of icon, its size and its fill.',
  'Alignement du contenu, contour et fond de la carte.': 'Content alignment, outline and fill of the card.',
  'Enregistrer dans le navigateur': 'Save in this browser',
  ou: 'or',
  clic: 'click',
  Espace: 'Space',
  Échap: 'Esc',
  Suppr: 'Del',
  'Retour arrière': 'Backspace',
  'Raccourcis clavier': 'Keyboard shortcuts',
  'Visite guidée': 'Guided tour',
  Passer: 'Skip',
  Précédent: 'Previous',
  Suivant: 'Next',
  'Menu principal': 'Main menu',
  'Fichier pour créer, ouvrir, enregistrer et exporter ; Édition, Texte et Affichage pour le document ; Aide pour chercher une action (⌘/Ctrl + K) ou relancer cette visite.':
    'File to create, open, save and export; Edit, Text and View for the document; Help to search for an action (⌘/Ctrl + K) or replay this tour.',
  'Structure de la page': 'Page structure',
  'L’arborescence liste les sections, sous-sections et colonnes de la page : cliquez pour sélectionner, glissez pour réorganiser.':
    'The tree lists the sections, sub-sections and columns of the page: click to select, drag to reorder.',
  'Cliquez un élément de la page pour le modifier : ses réglages s’affichent à droite.':
    'Click an element on the page to edit it: its settings appear on the right.',
  'Réglages et recherche': 'Settings and search',
  'Le panneau de droite règle l’élément sélectionné ; la recherche en haut retrouve un réglage par son nom.':
    'The right panel adjusts the selected element; the search at the top finds a setting by name.',
  'Fichier › Exporter en PDF… (ou ⌘/Ctrl + P) : impression CMJN, écran RVB ou réglages personnalisés.':
    'File › Export as PDF… (or ⌘/Ctrl + P): CMYK print, RGB screen or custom settings.',
  'Fichier et onglets': 'File and tabs',
  'Supprimer l’élément sélectionné': 'Delete the selected element',
  'Outil main (déplacer l’aperçu)': 'Hand tool (pan the preview)',
  'Fermer une fenêtre, annuler un glissement': 'Close a window, cancel a drag',
  'Grille de données et tableaux': 'Data grid and tables',
  'Étendre la sélection': 'Extend the selection',
  'Ajouter à la sélection': 'Add to the selection',
  'Copier la sélection (texte tabulé)': 'Copy the selection (tab-separated text)',
  'Vider la sélection': 'Clear the selection',
  'Déplacer une ligne ou une colonne d’un rang (poignée au focus)': 'Move a row or a column by one place (grip focused)',
  'Créer une factsheet': 'Create a factsheet',
  'Créer un projet dataviz': 'Create a dataviz project',
  'Ouvrir un fichier .json': 'Open a .json file',
  'Une fiche A4 recto-verso au design system, avec dataviz, tableaux et export PDF.':
    'A two-sided A4 sheet in the design system, with dataviz, tables and PDF export.',
  'Des graphiques et des tableaux seuls, à exporter en image ou en PDF, sans mise en page de fiche.':
    'Charts and tables on their own, to export as an image or a PDF, without a sheet layout.',
  'Reprenez une factsheet téléchargée depuis le menu Fichier. Une sauvegarde complète se restaure dans Réglages › Importer mes données.':
    'Pick up a factsheet downloaded from the File menu. A full backup is restored in Settings › Import my data.',
  'Tout télécharger (.json)': 'Download everything (.json)',
  'Vos projets sont gardés dans ce navigateur': 'Your projects are kept in this browser',
  'dernière sauvegarde : {}': 'last backup: {}',
  'pas encore de sauvegarde': 'no backup yet',
  'Télécharger une sauvegarde': 'Download a backup',
  'Plus tard': 'Later',
  /* aide qu'on interroge : recherche rapide, centre d'aide, guides (helpsearch.js, helpcenter.js, helpjump.js, helpguides.js) */
  'Rechercher…': 'Search…',
  'Rechercher dans l’aide': 'Search help',
  'Centre d’aide': 'Help centre',
  'Une action, un réglage, un guide…': 'An action, a setting, a guide…',
  Résultats: 'Results',
  résultats: 'results',
  'Aucun résultat': 'No results',
  'Aucun résultat pour': 'No results for',
  '↑ ↓ pour choisir, Entrée pour ouvrir, Échap pour fermer': '↑ ↓ to choose, Enter to open, Esc to close',
  'Tapez quelques lettres : actions des menus, réglages, guides et raccourcis.':
    'Type a few letters: menu actions, settings, guides and shortcuts.',
  Raccourcis: 'Shortcuts',
  'Cette fenêtre est en lecture seule : une autre fenêtre modifie vos projets.':
    'This window is read-only: another window is editing your projects.',
  'Fermez d’abord l’éditeur ouvert (dataviz, tableau ou aperçu 3D).': 'Close the open editor first (dataviz, table or 3D preview).',
  'Aucune factsheet ouverte : créez-en une ou ouvrez-en une d’abord.': 'No factsheet open: create or open one first.',
  'Indisponible pour l’instant.': 'Not available right now.',
  'Fermez d’abord l’accueil : cette action agit sur la factsheet ouverte.':
    'Close the home screen first: this action works on the open factsheet.',
  'Indisponible pour l’instant (rien à annuler, rien de sélectionné…).': 'Not available right now (nothing to undo, nothing selected…).',
  'Ce réglage n’apparaît qu’après un autre choix : cherchez-le dans le panneau de l’élément concerné.':
    'This setting only appears after another choice: look for it in the panel of the element concerned.',
  'Ajoutez d’abord une colonne de ce type (carte Contenu) :': 'First add a column of this type (Content card):',
  'Ajoutez d’abord une dataviz :': 'First add a dataviz:',
  'Ajoutez d’abord une section à la page.': 'First add a section to the page.',
  'Ouvrez d’abord une factsheet : ces bulles montrent l’éditeur.': 'Open a factsheet first: these bubbles point at the editor.',
  'Tous les guides': 'All guides',
  'Ce champ est masqué pour l’instant : il dépend d’un autre réglage de cette carte.':
    'This field is hidden for now: it depends on another setting of this card.',
  'Me montrer': 'Show me',
  Démarrer: 'Getting started',
  'Mise en page': 'Layout',
  'Données et sauvegarde': 'Data and backup',
  'Se repérer dans l’éditeur': 'Find your way around the editor',
  'La structure à gauche, la page au centre, les réglages de l’élément sélectionné à droite.':
    'The structure on the left, the page in the middle, the settings of the selected element on the right.',
  'À gauche, l’arborescence liste le header, les sections, les sous-sections et les colonnes du recto et du verso.':
    'On the left, the tree lists the header, sections, subsections and columns of the front and back.',
  'Au centre, l’aperçu montre la page telle qu’elle sera exportée : cliquez un élément pour le sélectionner.':
    'In the middle, the preview shows the page as it will be exported: click an element to select it.',
  'À droite, le panneau règle l’élément sélectionné ; sa recherche retrouve un réglage par son nom.':
    'On the right, the panel adjusts the selected element; its search finds a setting by name.',
  'Rien de sélectionné : le panneau montre les réglages de tout le document.':
    'With nothing selected, the panel shows the settings of the whole document.',
  'Cliquez pour sélectionner, glissez pour réorganiser.': 'Click to select, drag to reorder.',
  'Cliquez un élément de la page pour le modifier.': 'Click an element on the page to edit it.',
  'Les réglages de l’élément sélectionné, rangés en cartes.': 'The settings of the selected element, arranged in cards.',
  'Tapez un mot : seuls les réglages qui correspondent restent.': 'Type a word: only the matching settings remain.',
  'Créer une factsheet et la nommer': 'Create a factsheet and name it',
  'Nouvelle factsheet depuis l’accueil ou le menu Fichier, puis son nom dans la carte Document.':
    'New factsheet from the home screen or the File menu, then its name in the Document card.',
  'Fichier › Nouvelle factsheet (ou ⌥/Alt + N) ouvre une factsheet vierge dans un nouvel onglet.':
    'File › New factsheet (or ⌥/Alt + N) opens a blank factsheet in a new tab.',
  'Elle s’appelle d’abord AAMMJJ_factsheet (la date du jour).': 'It is first called YYMMDD_factsheet (today’s date).',
  'Cliquez dans le vide autour de la page : la carte Document s’affiche ; changez le nom du fichier.':
    'Click the empty space around the page: the Document card appears; change the file name.',
  'Ce nom sert à tous les fichiers enregistrés et exportés (nom_AAMMJJ_HHMM).':
    'This name is used for every saved and exported file (name_YYMMDD_HHMM).',
  'Menu Fichier': 'File menu',
  'Nouvelle factsheet, ouvrir un fichier, enregistrer, exporter.': 'New factsheet, open a file, save, export.',
  Onglets: 'Tabs',
  'Chaque document ouvert a son onglet ; l’icône grille ramène à l’accueil.':
    'Each open document has its own tab; the grid icon takes you back to the home screen.',
  'Carte Document': 'Document card',
  'Le nom du fichier et les réglages de tout le document.': 'The file name and the settings of the whole document.',
  'Annuler et revenir à une version précédente': 'Undo and go back to an earlier version',
  'Cmd/Ctrl + Z annule ; l’historique des modifications ramène à n’importe quel état.':
    'Cmd/Ctrl + Z undoes; the edit history takes you back to any state.',
  '⌘/Ctrl + Z annule la dernière action, ⇧⌘Z ou Ctrl + Y la rétablit.': '⌘/Ctrl + Z undoes the last action, ⇧⌘Z or Ctrl + Y redoes it.',
  'Les flèches au centre de l’en-tête font de même ; le bouton à leur droite ouvre l’historique des modifications.':
    'The arrows in the middle of the header do the same; the button to their right opens the edit history.',
  'Cliquez une ligne de l’historique pour revenir à cet état ; rien n’est perdu, on peut y revenir.':
    'Click a line of the history to go back to that state; nothing is lost, you can come back.',
  'Déplacements et suppressions s’annulent aussi.': 'Moves and deletions can be undone too.',
  Historique: 'History',
  'Annuler, rétablir et l’historique des modifications.': 'Undo, redo and the edit history.',
  'Ajouter une section, une sous-section ou des colonnes': 'Add a section, a subsection or columns',
  'Les boutons + de l’arborescence, puis le gabarit de la sous-section pour le nombre de colonnes.':
    'The + buttons of the tree, then the subsection layout for the number of columns.',
  'Dans l’arborescence, « + Section » sous le recto ou le verso ajoute une section (une bande de la page).':
    'In the tree, “+ Section” under the front or the back adds a section (a band of the page).',
  '« + Sous-section » dans une section y ajoute une rangée de colonnes.': '“+ Subsection” in a section adds a row of columns to it.',
  'Sélectionnez la sous-section : la carte Sous-section choisit son gabarit, de 1 à 5 colonnes, ou des largeurs personnalisées.':
    'Select the subsection: the Subsection card chooses its layout, from 1 to 5 columns, or custom widths.',
  'Réduire le nombre de colonnes retire les dernières : un avertissement le dit si elles ont du contenu.':
    'Reducing the number of columns removes the last ones: a warning tells you if they have content.',
  'Les boutons + ajoutent une section ou une sous-section.': 'The + buttons add a section or a subsection.',
  'Le nombre et la largeur des colonnes de la sous-section.': 'The number and width of the subsection’s columns.',
  'Déplacer, échanger ou supprimer un élément': 'Move, swap or delete an element',
  'Glisser dans l’arborescence ou l’aperçu ; déposer un contenu sur une colonne échange les deux.':
    'Drag in the tree or the preview; dropping a content on a column swaps the two.',
  'Saisissez un élément par sa poignée dans l’arborescence, ou directement dans l’aperçu, et glissez-le.':
    'Grab an element by its handle in the tree, or directly in the preview, and drag it.',
  'Le reste se réarrange en direct ; l’arrivée est en pointillés ; Échap annule le geste.':
    'The rest rearranges live; the drop place is dotted; Esc cancels the gesture.',
  'Déposer le contenu d’une colonne sur une autre colonne échange les deux contenus.':
    'Dropping a column’s content on another column swaps the two contents.',
  'Suppr (⌫ sur Mac) supprime l’élément sélectionné ; ⌘/Ctrl + Z le rétablit.':
    'Del (⌫ on Mac) deletes the selected element; ⌘/Ctrl + Z brings it back.',
  'Glisser pour réorganiser': 'Drag to reorder',
  'Les poignées à gauche des lignes déplacent sections, sous-sections et contenus.':
    'The handles on the left of the lines move sections, subsections and contents.',
  'Faire tenir un contenu qui déborde': 'Make overflowing content fit',
  'Un avertissement signale ce qui sort de la page ; plusieurs réglages le font tenir.':
    'A warning flags what goes off the page; several settings make it fit.',
  'Ce qui sort de la page est signalé au-dessus de l’aperçu et dans l’arborescence.':
    'What goes off the page is flagged above the preview and in the tree.',
  'Texte › Ajuster pour tenir réduit le texte de tout le document juste ce qu’il faut.':
    'Text › Fit to page shrinks the text of the whole document just as much as needed.',
  'Ou réduisez l’espacement (carte Document › Espacement : serré) ou la hauteur d’une dataviz.':
    'Or reduce the spacing (Document card › Spacing: tight) or the height of a dataviz.',
  'L’export prévient aussi avant de produire un PDF qui déborde.': 'The export also warns you before producing a PDF that overflows.',
  'Menu Texte': 'Text menu',
  'Ajuster pour tenir, réduire ou agrandir le texte.': 'Fit to page, smaller or larger text.',
  'Serré, actuel ou large : les écarts entre sections et colonnes.': 'Tight, current or loose: the gaps between sections and columns.',
  'Mettre en forme un texte': 'Format a text',
  'Paragraphes, retours à la ligne, gras, styles de paragraphe et listes.': 'Paragraphs, line breaks, bold, paragraph styles and lists.',
  'Entrée crée un nouveau paragraphe ; Maj + Entrée passe à la ligne dans le même paragraphe.':
    'Enter creates a new paragraph; Shift + Enter breaks the line within the same paragraph.',
  'La barre du champ donne gras, italique, souligné, exposant et indice ; « … » ajoute couleur, surlignage, lien, note.':
    'The field’s toolbar gives bold, italic, underline, superscript and subscript; “…” adds colour, highlight, link, note.',
  'Le menu « Style de paragraphe » donne titres, chapeau, citation, source…':
    'The “Paragraph style” menu gives headings, lead, quote, source…',
  'Double-cliquez un texte dans l’aperçu pour placer le curseur dans son champ.':
    'Double-click a text in the preview to place the cursor in its field.',
  'Le type de la colonne et ses textes, avec leur barre de mise en forme.':
    'The column’s type and its texts, with their formatting toolbar.',
  'Changer la taille du texte de tout le document': 'Change the text size of the whole document',
  'Le menu Texte agit sur tout le document, header excepté.': 'The Text menu acts on the whole document, except the header.',
  'Texte › Réduire le texte ou Agrandir le texte change la taille par pas de 5 %.':
    'Text › Smaller text or Larger text changes the size in 5% steps.',
  'Texte › Styles de paragraphe… ouvre la carte du document : un clic sur un style règle sa taille, son interlignage, sa graisse, sa police, sa couleur et ses espaces.':
    'Text › Paragraph styles… opens the document card: click a style to set its size, line spacing, weight, font, colour and spacing.',
  'Texte › Césure automatique partout coupe les mots en fin de ligne.':
    'Text › Automatic hyphenation everywhere splits words at line ends.',
  'Le header n’est jamais touché ; Réinitialiser le texte revient aux valeurs d’origine.':
    'The header is never affected; Reset text settings goes back to the original values.',
  'Taille, styles de paragraphe, césure et réinitialisation.': 'Size, paragraph styles, hyphenation and reset.',
  'Ajouter une dataviz': 'Add a dataviz',
  'Une colonne devient une dataviz : on choisit le type, puis on saisit les données.':
    'A column becomes a dataviz: choose the type, then enter the data.',
  'Sélectionnez une colonne ; dans la carte Contenu, choisissez le type Dataviz.':
    'Select a column; in the Content card, choose the Dataviz type.',
  'La fenêtre de choix du type s’ouvre : barres, anneau, courbes, carte de chaleur, pictogrammes…':
    'The type picker opens: bars, donut, lines, heatmap, pictograms…',
  'L’éditeur de dataviz s’ouvre sur l’onglet Données ; Annuler ne crée rien.':
    'The dataviz editor opens on the Data tab; Cancel creates nothing.',
  'Plus tard, double-cliquez la dataviz dans l’aperçu pour la modifier.': 'Later, double-click the dataviz in the preview to edit it.',
  'Choisissez Dataviz pour transformer la colonne.': 'Choose Dataviz to turn the column into one.',
  'Coller ses données depuis Excel ou Sheets': 'Paste your data from Excel or Sheets',
  'L’onglet Données est une grille de tableur : copier-coller, import de fichier ou saisie.':
    'The Data tab is a spreadsheet grid: copy-paste, file import or typing.',
  'Dans Excel ou Sheets, copiez le tableau, en-têtes compris.': 'In Excel or Sheets, copy the table, headers included.',
  'Dans l’onglet Données de l’éditeur, cliquez la première case puis collez (⌘/Ctrl + V) : un aperçu propose l’import.':
    'In the editor’s Data tab, click the first cell then paste (⌘/Ctrl + V): a preview offers the import.',
  'Vous pouvez aussi importer un fichier CSV, TSV ou JSON, ou saisir dans les cases.':
    'You can also import a CSV, TSV or JSON file, or type in the cells.',
  'Chaque colonne de la grille est une colonne de données de la dataviz ; Terminer garde les modifications.':
    'Each column of the grid is a data column of the dataviz; Done keeps the changes.',
  'Régler l’apparence d’une dataviz': 'Adjust the look of a dataviz',
  'Onglet Visualisation pour la structure et les axes, aperçu pour les libellés et les couleurs.':
    'Visualisation tab for structure and axes, preview for labels and colours.',
  'Dans l’éditeur, l’onglet Visualisation range les réglages en cartes : Structure, Dimensions, Axes et grille, Étiquettes, Couleurs.':
    'In the editor, the Visualisation tab arranges the settings in cards: Structure, Dimensions, Axes and grid, Labels, Colours.',
  'Cliquez un libellé dans l’aperçu : une barre règle son style, pour ce libellé ou pour tous.':
    'Click a label in the preview: a toolbar sets its style, for this label or for all of them.',
  'Cliquez une forme pour changer sa couleur.': 'Click a shape to change its colour.',
  'Le ↺ d’une carte la ramène à ses valeurs d’origine.': 'A card’s ↺ resets it to its original values.',
  'Faire des dataviz sans factsheet': 'Make dataviz without a factsheet',
  'Un projet dataviz regroupe des graphiques nommés, à exporter en image.': 'A dataviz project groups named charts, to export as images.',
  'Fichier › Nouveau projet dataviz… : choisissez le type de la première dataviz.':
    'File › New dataviz project…: choose the type of the first dataviz.',
  'Le projet garde plusieurs dataviz et leurs réglages communs ; il se retrouve sur l’accueil.':
    'The project keeps several dataviz and their shared settings; you find it on the home screen.',
  'Le bouton Exporter de l’éditeur produit un PNG (transparent ou non), un JPG ou un SVG.':
    'The editor’s Export button produces a PNG (transparent or not), a JPG or an SVG.',
  'Nouveau projet dataviz… est dans ce menu.': 'New dataviz project… is in this menu.',
  'Créer et remplir un tableau': 'Create and fill a table',
  'Une colonne de type Tableau, remplie dans l’éditeur de tableau.': 'A column of the Table type, filled in the table editor.',
  'Sélectionnez une colonne ; dans la carte Contenu, choisissez le type Tableau.':
    'Select a column; in the Content card, choose the Table type.',
  'Double-cliquez le tableau dans l’aperçu (ou le bouton Tableau… au survol) pour ouvrir son éditeur.':
    'Double-click the table in the preview (or the Table… button on hover) to open its editor.',
  'Collez un tableau copié depuis Excel ou Word : les fusions, le gras et l’italique sont repris.':
    'Paste a table copied from Excel or Word: merges, bold and italic are kept.',
  'Les cartes de l’éditeur règlent texte, fonds et traits ; les nombres suivent le format du document.':
    'The editor’s cards set text, fills and lines; numbers follow the document’s number format.',
  'Choisissez Tableau pour transformer la colonne.': 'Choose Table to turn the column into one.',
  'Glisser un fichier sur l’aperçu, coller, ou passer par la colonne Image.':
    'Drag a file onto the preview, paste, or use an Image column.',
  'Glissez un fichier image sur l’aperçu : il va à l’endroit survolé (colonne image, carte, header).':
    'Drag an image file onto the preview: it goes where you hover (image column, card, header).',
  'Ou copiez une image et collez-la (⌘/Ctrl + V) avec une colonne sélectionnée.':
    'Or copy an image and paste it (⌘/Ctrl + V) with a column selected.',
  'Formats : PNG, JPEG, WebP, GIF, AVIF et SVG ; une image trop grande est réduite à 300 ppp.':
    'Formats: PNG, JPEG, WebP, GIF, AVIF and SVG; an oversized image is reduced to 300 ppi.',
  'Sous 300 ppp à sa taille réelle, l’aperçu le signale ; sous 150 ppp, l’import demande confirmation.':
    'Below 300 ppi at its actual size, the preview flags it; below 150 ppi, the import asks for confirmation.',
  'Déposer une image': 'Drop an image',
  'Glissez un fichier sur la place voulue de la page.': 'Drag a file onto the place you want on the page.',
  'Personnaliser le header': 'Customise the header',
  'Textes, image, logo et image de fond du bandeau du haut.': 'Texts, image, logo and background image of the top banner.',
  'Cliquez le header dans l’aperçu ou dans l’arborescence.': 'Click the header in the preview or in the tree.',
  'Carte Texte : surtitre, titre et sous-titre.': 'Text card: overline, title and subtitle.',
  'Carte Image : une image de la bibliothèque ; carte Logo : quatre versions selon le fond.':
    'Image card: an image from the library; Logo card: four versions depending on the background.',
  'Carte Image de fond : une photo derrière le texte, cadrée sur tout le bandeau.':
    'Background image card: a photo behind the text, framed across the whole banner.',
  'Texte du header': 'Header text',
  'Surtitre, titre et sous-titre.': 'Overline, title and subtitle.',
  'Choisissez ou importez l’image du bandeau.': 'Choose or import the banner image.',
  'Exporter un PDF pour l’imprimeur': 'Export a PDF for the printer',
  'Fichier › Exporter en PDF…, usage Impression : PDF/X-4 en CMJN FOGRA39.': 'File › Export as PDF…, Print use: PDF/X-4 in CMYK FOGRA39.',
  'Fichier › Exporter en PDF… ou ⌘/Ctrl + P ouvre la fenêtre d’export.': 'File › Export as PDF… or ⌘/Ctrl + P opens the export window.',
  'Choisissez Impression : CMJN FOGRA39, images à 300 dpi, avec ou sans fond perdu et traits de coupe.':
    'Choose Print: CMYK FOGRA39, images at 300 dpi, with or without bleed and crop marks.',
  'Écran donne un PDF RVB léger pour l’envoi par courriel ; Personnalisé règle profil et résolution.':
    'Screen gives a light RGB PDF to send by email; Custom sets the profile and resolution.',
  'Avant d’envoyer, corrigez les avertissements : débordement, images sous 300 ppp.':
    'Before sending, fix the warnings: overflow, images below 300 ppi.',
  'Fichier › Exporter en PDF… (ou ⌘/Ctrl + P).': 'File › Export as PDF… (or ⌘/Ctrl + P).',
  'Exporter un seul élément en image': 'Export a single element as an image',
  'La carte Exporter d’une section, d’une colonne ou du header.': 'The Export card of a section, a column or the header.',
  'Sélectionnez l’élément (section, sous-section, colonne ou header).': 'Select the element (section, subsection, column or header).',
  'Dans la carte Exporter, en fin de panneau, choisissez PNG, JPG, SVG, PDF ou JSON.':
    'In the Export card, at the end of the panel, choose PNG, JPG, SVG, PDF or JSON.',
  'Le PNG peut avoir un fond transparent ; « Cadre » le place dans un format 16:9, 4:3, carré…':
    'The PNG can have a transparent background; “Frame” places it in a 16:9, 4:3, square… format.',
  'Une dataviz s’exporte aussi depuis son éditeur, en SVG modifiable.':
    'A dataviz can also be exported from its editor, as an editable SVG.',
  'Carte Exporter': 'Export card',
  'Format, résolution et cadre de l’image.': 'Format, resolution and frame of the image.',
  'Où sont gardés mes projets ?': 'Where are my projects kept?',
  'Dans ce navigateur ; un fichier .json pour les partager ou les déplacer.': 'In this browser; a .json file to share or move them.',
  'Vos documents sont gardés dans ce navigateur, sur cet ordinateur, à chaque modification.':
    'Your documents are kept in this browser, on this computer, at every change.',
  '⌘/Ctrl + S garde une copie sur l’accueil, même après la fermeture de l’onglet.':
    '⌘/Ctrl + S keeps a copy on the home screen, even after the tab is closed.',
  'Fichier › Télécharger le fichier (.json) crée un fichier à envoyer ou à rouvrir ailleurs par Ouvrir un fichier….':
    'File › Download the file (.json) creates a file to send or to reopen elsewhere with Open a file….',
  'Effacer les données du site dans le navigateur efface aussi vos projets : faites des sauvegardes.':
    'Clearing the site’s data in the browser also erases your projects: make backups.',
  'Enregistrer, Télécharger le fichier (.json), Ouvrir un fichier….': 'Save, Download the file (.json), Open a file….',
  'Sauvegarder et restaurer toutes ses données': 'Back up and restore all your data',
  'Un seul fichier emporte onglets, factsheets gardées et projets dataviz.':
    'A single file carries tabs, kept factsheets and dataviz projects.',
  'Réglages (roue crantée) › Exporter mes données (JSON), ou « Télécharger une sauvegarde » sur l’accueil.':
    'Settings (gear) › Export my data (JSON), or “Download a backup” on the home screen.',
  'Le fichier contient les onglets, les factsheets gardées et les projets dataviz (pas la corbeille).':
    'The file contains the tabs, the kept factsheets and the dataviz projects (not the trash).',
  'Réglages › Importer mes données (JSON) les restaure sans rien écraser : un projet déjà présent arrive en copie « (importé) ».':
    'Settings › Import my data (JSON) restores them without overwriting anything: a project already there arrives as an “(imported)” copy.',
  'L’accueil rappelle de sauvegarder après 90 jours.': 'The home screen reminds you to back up after 90 days.',
  'Exporter et importer mes données sont dans les réglages.': 'Export and import my data are in the settings.',
  'Supprimer un projet et le récupérer': 'Delete a project and get it back',
  'Les projets supprimés passent 30 jours dans la corbeille de l’accueil.': 'Deleted projects spend 30 days in the home screen’s trash.',
  'Sur l’accueil, cliquez un projet puis Supprimer dans le panneau de droite.':
    'On the home screen, click a project then Delete in the right panel.',
  'Il va dans la catégorie Corbeille, où il reste 30 jours.': 'It goes to the Trash category, where it stays for 30 days.',
  'Sélectionnez-le dans la corbeille puis Restaurer pour le récupérer.': 'Select it in the trash then Restore to get it back.',
  '« Vider la corbeille » supprime définitivement.': '“Empty trash” deletes permanently.',
  'Le 2e camembert lit la 2e valeur de chaque segment (onglet Données).': 'The 2nd pie reads the 2nd value of each segment (Data tab).',
  'Milieu du plus grand segment : 0 = en haut, 90 = à droite, 180 = en bas, 210 = en bas à gauche.':
    'Middle of the largest segment: 0 = top, 90 = right, 180 = bottom, 210 = bottom left.',
  'Orientation manuelle : se règle aussi en tournant l’anneau à la souris dans l’aperçu.':
    'Manual orientation: also set by rotating the ring with the mouse in the preview.',
  '−100 = à gauche, 0 = centré, 100 = à droite. Se règle aussi en tirant la poignée du centre dans l’aperçu.':
    '−100 = left, 0 = centred, 100 = right. Also set by dragging the centre handle in the preview.',
  'Négatif = plus haut, positif = plus bas. Se règle aussi en tirant la poignée du centre dans l’aperçu.':
    'Negative = higher, positive = lower. Also set by dragging the centre handle in the preview.',
  'Distance entre l’anneau et la colonne de libellés (0 = automatique). Se règle aussi en tirant le trait orange dans l’aperçu.':
    'Distance between the ring and the label column (0 = automatic). Also set by dragging the orange line in the preview.',
  'Écrite seulement si elle tient dans le segment : un anneau épais en accueille plus.':
    'Written only if it fits in the segment: a thick ring holds more.',
  'Se règle aussi libellé par libellé : poignée du coude dans l’aperçu.': 'Also set label by label: elbow handle in the preview.',
  'Se règle aussi libellé par libellé : poignée au milieu de la courbe dans l’aperçu.':
    'Also set label by label: handle in the middle of the curve in the preview.',
  'En haut, en bas, sur le côté ou libre (glissée dans l’aperçu). « Dans les barres » et « En bout de courbe » écrivent le nom de chaque colonne à côté de sa forme, sans légende séparée.':
    'Top, bottom, on the side or free (dragged in the preview). “Inside the bars” and “At line end” write each column’s name next to its shape, with no separate legend.',
  'La légende s’accroche à une grille virtuelle en glissant. Maintenir Alt pour l’ignorer.':
    'The legend snaps to a virtual grid while dragging. Hold Alt to ignore it.',
  'Le nom de chaque ligne s’écrit dans sa barre, au pied de la barre, au lieu d’à côté.':
    'Each row’s name is written inside its bar, at the foot of the bar, instead of beside it.',
  'Part de la largeur réservée aux libellés. Se règle aussi en tirant le trait entre libellés et barres dans l’aperçu.':
    'Share of the width kept for the labels. Also set by dragging the line between labels and bars in the preview.',
  'Quand elles tiennent ; sinon, elles s’écrivent après la barre.': 'When they fit; otherwise they are written after the bar.',
  'Place des valeurs trop longues pour leur segment. Elles se déplacent aussi une à une dans l’aperçu.':
    'Where values too long for their segment go. They can also be moved one by one in the preview.',
  '« Opaque » : points pleins, bulles à 80 %.': '“Opaque”: solid points, bubbles at 80 %.',
  '0 = en haut. Se règle aussi en tournant le sunburst à la souris dans l’aperçu.':
    '0 = top. Also set by rotating the sunburst with the mouse in the preview.',
  '−100 = à gauche, 0 = centrés, 100 = à droite.': '−100 = left, 0 = centred, 100 = right.',
  'Longueur du trait vers l’extérieur, au-delà de la colonne ; 0 = aucun trait.':
    'Length of the line outwards, beyond the column; 0 = no line.',
  'Vide = écart calculé entre la 1re et la dernière ligne.': 'Empty = change computed between the first and last rows.',
  Emplacement: 'Placement',
  'Texte central': 'Centre text',
  'Déplacer la barre': 'Move the bar',
  'Interlignage normal': 'Normal line spacing',
  'Interlignage large': 'Wide line spacing',
};
export const DICT = { en: EN }; // exporté pour scripts/check-i18n.mjs

/* Motifs à valeurs variables */
const PATTERNS = [
  [
    /^(Recto|Verso) : le contenu dépasse de (\d+) px — déplacez une section vers l’autre page ou raccourcissez-la\.$/,
    (_, p, n) => `${p === 'Recto' ? 'Front' : 'Back'}: content overflows by ${n} px — move a section to the other page or shorten it.`,
  ],
  [
    /^Header : titre trop long, il ne tient pas dans la hauteur du header\.$/,
    () => 'Header: title too long, it does not fit in the header height.',
  ],
  [/^Mis à jour en v(\S+)$/, (_, v) => `Updated to v${v}`],
  [/^Colonne (\d+)$/, (_, n) => `Column ${n}`],
  [/^Colonne actuelle \((\d+) px\)$/, (_, n) => `Current column (${n} px)`],
  [/^Série (\d+)$/, (_, n) => `Column ${n}`],
  [/^Colonne (\d+)$/, (_, n) => `Column ${n}`],
  [/^Chiffre clé · (.+)$/, (_, x) => `Key figure · ${x}`],
  [/^Teinte · (.+)$/, (_, x) => `Tint · ${tr(x)}`],
  [/^Carte · (.+)$/, (_, x) => `Card · ${x}`],
  [/^Tableau · (.+)$/, (_, x) => `Table · ${x}`],
  [/^Dataviz · (.+)$/, (_, x) => `Dataviz · ${tr(x)}`],
  [/^(\d+) images? à publier — ouvrir l’Atelier$/, (_, n) => `${n} image${n === '1' ? '' : 's'} to publish — open the Atelier`],
  [
    /^Dépôt : (\S+) \(branche main\)\. Le jeton reste dans ce navigateur, il n’est jamais exporté\.$/,
    (_, r) => `Repository: ${r} (main branch). The token stays in this browser and is never exported.`,
  ],
  [/^Header — (.+)$/, (_, x) => `Header — ${x}`],
  [/^Logo — (.+)$/, (_, x) => `Logo — ${tr(x)}`],
  [/^Supprime /, (s) => s],
  [/^Image · (.+)$/, (_, x) => `Image · ${x}`],
];

function tr(s) {
  if (lang === 'fr') return s;
  const d = DICT[lang];
  if (!d) return s;
  const core = s.trim();
  if (!core) return s;
  let out = d[core];
  if (out == null)
    for (const [re, fn] of PATTERNS) {
      const m = core.match(re);
      if (m) {
        out = fn(...m);
        break;
      }
    }
  if (out == null) return s;
  return s.slice(0, s.indexOf(core)) + out + s.slice(s.indexOf(core) + core.length);
}
/** Traduit un texte français (pour alert, confirm, valeurs créées dans le document…). */
export const t = (s) => tr(s);
/** Texte français d'une chaîne déjà traduite (le nom d'une carte, par exemple) : sert à retrouver une entrée indexée par le français
    (help.js). Une chaîne non traduite est rendue telle quelle. */
let rev = { lang: '', map: null };
export function frOf(s) {
  if (lang === 'fr' || !DICT[lang]) return s;
  if (rev.lang !== lang) {
    rev = { lang, map: new Map() };
    for (const [k, v] of Object.entries(DICT[lang])) if (!rev.map.has(v)) rev.map.set(v, k);
  }
  return rev.map.get(String(s).trim()) ?? s;
}

/* ---------- Passe DOM ---------- */
const ATTRS = ['placeholder', 'title', 'aria-label'];
const SKIP = '.page, [contenteditable], textarea, input, script, style, .no-i18n';
const seen = new WeakMap(); // nœud ou élément → { src, out } (texte français d'origine et dernière valeur posée)

function fixValue(rec, cur) {
  return rec && rec.out === cur ? rec.src : cur;
}
function fixText(n) {
  const el = n.parentElement;
  if (!el || el.closest(SKIP)) return;
  const src = fixValue(seen.get(n), n.nodeValue),
    out = lang === 'fr' ? src : tr(src);
  seen.set(n, { src, out });
  if (out !== n.nodeValue) n.nodeValue = out;
}
function fixAttrs(el) {
  if (el.closest(SKIP) && el.tagName !== 'TEXTAREA' && el.tagName !== 'INPUT') return;
  if (el.closest('.page, [contenteditable]')) return;
  let recs = seen.get(el);
  if (!recs) seen.set(el, (recs = {}));
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const src = fixValue(recs[a], el.getAttribute(a)),
      out = lang === 'fr' ? src : tr(src);
    recs[a] = { src, out };
    if (out !== el.getAttribute(a)) el.setAttribute(a, out);
  }
}
function walk(root) {
  if (root.nodeType === 3) return fixText(root);
  if (root.nodeType !== 1 || (root.closest && root.closest('.page, [contenteditable]') && !root.matches('.page'))) return;
  if (root.matches && root.matches('.page, [contenteditable], script, style')) return;
  fixAttrs(root);
  for (const c of root.childNodes) walk(c);
}

let observer = null,
  pending = new Set(),
  queued = false;
const collect = (list) => {
  for (const m of list) {
    if (m.type === 'childList') m.addedNodes.forEach((n) => pending.add(n));
    else pending.add(m.target);
  }
};
function flush() {
  queued = false;
  /* changements notés mais pas encore livrés (une fenêtre qui se ferme et un éditeur qui s'ouvre dans la même tâche) :
     `disconnect` les jetterait, l'éditeur resterait en français */
  collect(observer.takeRecords());
  const batch = pending;
  pending = new Set();
  observer.disconnect();
  for (const n of batch) if (n.isConnected) walk(n);
  observe();
}
function observe() {
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

export function initI18n(onChange) {
  document.documentElement.lang = lang;
  walk(document.body);
  observer = new MutationObserver((list) => {
    collect(list);
    if (!queued) {
      queued = true;
      queueMicrotask(flush);
    }
  });
  observe();
  return {
    set(l) {
      if (!LANGS[l] || l === lang) return;
      lang = l;
      try {
        localStorage.setItem(KEY, l);
      } catch (e) {
        /* préférence non gardée (voulu : stockage plein ou bloqué) */
      }
      document.documentElement.lang = l;
      observer.disconnect();
      walk(document.body);
      observe();
      if (onChange) onChange(l);
    },
  };
}
