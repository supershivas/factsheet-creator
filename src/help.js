/* Petits « ? » d'aide : une icône au trait à côté d'un libellé ; le texte s'affiche en infobulle au survol ou au focus.
   Les textes sont dans HELP, indexés par le libellé (clé française, comme le dictionnaire i18n) : il suffit d'ajouter une entrée
   pour qu'un champ, un interrupteur ou une carte reçoive son « ? » automatiquement (props/kit.js, editor.js, cards.js, vizheight.js). */
import { h, ico } from './render.js';
import { t, frOf } from './i18n.js';

export const HELP = {
  /* header */
  Surtitre: 'Petite ligne en capitales au-dessus du titre, suivie d’un filet. Entrée = retour à la ligne.',
  'Titre du header': 'Le titre du header a une taille fixe (30 px). Un avertissement apparaît si le texte déborde du bandeau.',
  'Sous-titre du header': 'Optionnel : vide, il est masqué. Deux lignes tiennent dans le header ; au-delà, un avertissement s’affiche.',
  'Titre de la dataviz':
    'Facultatif, au-dessus du graphique. Une ligne = un paragraphe ; le bouton « Mise en forme » donne les styles (titre 1, titre 2, chiffre clé…).',
  'Source de la dataviz': 'Facultatif, sous le graphique.',
  'Hauteur minimale de la colonne (px)':
    '0 = automatique : la hauteur suit le contenu. Se règle aussi avec la poignée sous la colonne dans l’aperçu.',
  'Nom du fichier': 'Nom utilisé pour les fichiers enregistrés et exportés (titre_AAMMJJ.extension).',
  Espacement: 'Écarts entre sections, sous-sections et colonnes : serré (75 %), actuel, large (125 %).',
  'Afficher l’image': 'Image de 132 px de haut à gauche du header, choisie dans la bibliothèque.',
  'Afficher le logo': 'Logo à droite du header ; quatre versions de même taille sont disponibles.',
  /* section et sous-section */
  'Titre de section (vide = masqué)':
    'Titre de la section. Entrée = retour à la ligne ; vide ou interrupteur éteint = titre masqué (la section se déplace alors par son fond).',
  'Titre de sous-section (vide = masqué)': 'Titre de la sous-section, sous le titre de section. Vide = masqué.',
  'Afficher le titre': 'Masque le titre sans le perdre : il reste saisi, mais n’apparaît ni à l’écran ni à l’export.',
  'Filet au-dessus de la section':
    'Trait de 0,5 pt sur toute la largeur de la page entre cette section et la précédente (sections sur fond blanc, ou deux bandes de couleur côte à côte).',
  'Filet entre les sous-sections': 'Trait de 0,5 pt sur toute la largeur de la page entre deux sous-sections de cette section.',
  'Couleur du filet': 'Par défaut : blanc sur un fond de section, bleu léger (teinte 20 %) sur fond blanc.',
  'Fond de la section': 'Bande de couleur sur toute la largeur de la page, derrière la section.',
  Cadre: 'Contour de 0,5 pt et fond facultatif autour de la section, aligné sur les marges.',
  Contour: 'Trait de 0,5 pt aux coins arrondis ; le contenu est alors en retrait de 12 px.',
  'Alignement vertical dans la colonne': 'Place le contenu en haut, au centre ou en bas quand la colonne est moins haute que sa voisine.',
  'Échanger le contenu avec…': 'Échange de place le contenu de cette colonne avec celui d’une autre (alignements inclus). Annulable.',
  Disposition: 'Alignement vertical du contenu et du texte dans la colonne.',
  'Fond et contour': 'Fond (couleur ou teinte) et contour de la colonne, indépendants l’un de l’autre.',
  'Couleur du texte':
    'Couleur de tout le texte de cet élément (titres, textes, dataviz). Une couleur choisie dans le texte lui-même l’emporte.',
  /* dataviz */
  'Type de dataviz': 'Change le type du graphique en gardant le titre et, quand la forme est la même, les données.',
  Hauteur:
    'Automatique : hauteur naturelle. Proportion : fraction de la largeur. Fixe : en pixels. Remplir : occupe la place restante de la page.',
  'Hauteur minimale (px)': 'En mode « Remplir », la dataviz ne sera jamais plus basse.',
  'Hauteur maximale (px)': 'En mode « Remplir », la dataviz ne sera jamais plus haute.',
  'Place disponible pour cet aperçu (px)': 'Simule l’espace libre de la page pour voir l’effet du mode « Remplir » (non enregistré).',
  'Titre et source': 'Texte facultatif au-dessus (titre) et sous (source) de la dataviz.',
  Données:
    'Collez un tableau depuis Excel ou Sheets, importez un fichier CSV, TSV ou JSON, ou saisissez directement dans les cellules. Entrée passe à la ligne suivante.',
  Structure: 'Comment le graphique est construit : colonnes, orientation, forme, grille, axes.',
  Dimensions: 'Épaisseurs, espaces et rayons du graphique.',
  'Accolade et liaison': 'Accolade d’évolution, accolade de liste et trait de liaison vers la colonne voisine.',
  Étiquettes: 'Légende, valeurs affichées, décimales et unité.',
  Couleurs: 'Couleurs du document ; les colonnes utilisent les clés de la palette, donc suivent le thème.',
  'Format du graphique': 'Proportion hauteur / largeur du graphique (en mode « Proportion »).',
  'Afficher la légende': 'Pastilles de couleur avec le nom des colonnes ou des groupes sous le graphique.',
  'Décimales des valeurs': 'Nombre de décimales affichées pour les valeurs.',
  /* carte « Axes et grille » des dataviz */
  Grille:
    'Lignes fines derrière le graphique, sur les nombres ronds de l’axe des valeurs : horizontales pour les barres et les courbes, verticales pour les barres horizontales.',
  Intensité: 'Teinte de l’encre du texte (discrète, normale ou marquée), sans couleur libre : la grille reste derrière les données.',
  'Maximum de l’échelle':
    'Auto : le haut de l’échelle suit la plus grande valeur. Donnez la même valeur à plusieurs graphiques d’une fiche pour les comparer ; une donnée plus grande l’emporte, rien n’est coupé.',
  'Nombre de lignes de la grille':
    'Nombre approximatif d’intervalles : les lignes tombent toujours sur des nombres ronds (1, 2 ou 5 × 10ⁿ) et restent régulières.',
  'Graduations dans les barres':
    'Traits qui découpent la barre la plus longue en segments égaux (0 = aucun), pour lire les valeurs sans axe.',
  'Ligne de base (axe zéro)': 'Trait de 0,5 pt au pied des barres ou des courbes (le zéro de l’échelle).',
  'Unité après la valeur (%, M€…)': 'Texte ajouté après chaque valeur, par exemple « % » ou « M€ ».',
  'Texte du centre':
    'Une ligne par paragraphe. « ## » devant une ligne = titre 2, « ### » = texte courant, rien = titre 1. {total} = somme des valeurs.',
  'Répondants par point (0 = automatique)': 'Un point représente N répondants. 0 choisit une valeur pour afficher environ 400 points.',
  'Groupes par ligne (0 = automatique)': 'Nombre de nuages côte à côte quand l’enquête a plusieurs groupes.',
  'Valeur d’un pictogramme': 'Valeur représentée par un pictogramme entier ; le dernier peut être partiel.',
  'Valeur du pictogramme plein (ex. 100)': 'Valeur correspondant à un pictogramme entièrement rempli (ex. 100 pour des pourcentages).',
  'Alterner les événements de part et d’autre de la ligne':
    'Les événements pairs et impairs passent de chaque côté de la ligne : le texte dispose de deux fois plus de largeur.',
  'Chiffre à côté': 'Un chiffre clé (par exemple 14 %) et son texte à côté de la dataviz, qui prend alors la part de largeur choisie.',
  'Adapter à la colonne voisine': 'La dataviz prend la hauteur de la colonne voisine la plus haute de sa rangée.',
  'Position verticale de l’anneau':
    'Quand les textes autour de l’anneau sont plus hauts que lui : l’anneau se place en haut, centré sur le contenu ou en bas ; les traits de repère suivent.',
  'Alignement vertical de la dataviz':
    'Quand le conteneur est plus haut que le contenu : le contenu se place en haut, au centre ou en bas.',
  'Interlignage des textes': 'Espace entre les lignes des libellés : serré, normal (18 px) ou large (21 px).',
  'Extrémités de la ligne':
    'Avant le premier et après le dernier cercle, la ligne se prolonge (un tiers plein puis des tirets) ou non : « Aucune » fait commencer la ligne au premier cercle.',
  'Largeur des nœuds (px)': 'Épaisseur des barres verticales du diagramme de Sankey.',
  /* carte et chiffre clé */
  'Adapter à la largeur de la colonne':
    'La carte choisit seule sa forme : image à côté dans une colonne large, image en haut dans une colonne moyenne, icône seule dans une colonne étroite. Se coupe dès que vous modifiez la carte.',
  'Libellé du lien': 'Texte suivi d’une flèche, en bas de la carte. Sans adresse, c’est un simple libellé.',
  'Adresse du lien': 'Adresse complète (https://… ou mailto:…). Le lien devient cliquable dans le PDF.',
  'Barre de progression (%)': '0 = pas de barre. La barre se dessine sous le texte, sur la largeur du chiffre.',
  'Chiffres à côté':
    'Jusqu’à deux chiffres de plus dans le même cadre. Dans l’aperçu, glissez la poignée entre deux chiffres pour régler leurs largeurs.',
  'En-tête des chiffres': 'Petite ligne en capitales au-dessus des chiffres, par exemple « Sous occupation », avec une icône facultative.',
  'Image jusqu’au bord': 'L’image touche le bord de la carte au lieu de garder une marge.',
  Chiffre: 'Texte libre : « 5 000 », « 64 % », « €7,5 Md »… Dans un chiffre clé, un chiffre trop long rétrécit pour tenir sur une ligne.',
};

/* Aide des cartes du panneau de droite, indexée par le titre de la carte (clé française). À part de HELP : des titres génériques
   (Texte, Image, Section…) sont aussi des libellés de champ, qui ne doivent pas hériter de ces textes. Chaque carte a son « ? »
   (tests/help.spec.js le vérifie pour chaque sorte d'élément). */
export const CARD_HELP = {
  Document:
    'Réglages de tout le document : nom du fichier, espacement, taille et interlignage du texte, puis couleurs, images, grilles des dataviz et options avancées.',
  'Pied de page': 'Texte dans la marge basse de chaque page, au style Source. Un pied de page par page (recto et verso) ; vide = aucun.',
  'Couleurs du document':
    'La palette du document : les éléments gardent des clés de couleur, donc changer une couleur ici la change partout. Ajoutez, renommez ou supprimez des couleurs.',
  'Images du document':
    'Logos, images du header et autres images importées dans ce document ; un clic sur un logo ou une image du header l’applique.',
  'Grilles des dataviz':
    'Grille des graphiques : un choix s’applique tout de suite à toutes les dataviz à grille du document, et aux nouvelles.',
  'Options avancées':
    'Réglages typographiques fins : typographie française (espaces insécables), ordinaux et fractions, texte ajusté (pas de mot seul en dernière ligne).',
  Texte: 'Surtitre, titre et sous-titre du header, avec mise en forme en ligne (gras, italique, souligné, exposant, indice).',
  'Image de fond':
    'Image derrière le texte du header, cadrée sur toute sa surface (fond perdu compris). Un avertissement signale une définition trop faible ou un cadrage qui coupe trop.',
  Image: 'Image affichée dans le header ou dans la colonne : choisissez-la dans la bibliothèque, ajoutez-en ou remplacez-la.',
  Logo: 'Quatre versions de logo de même taille (défaut, mono, blanc, négatif), au choix selon le fond du header.',
  Exporter:
    'Télécharge cet élément seul en image PNG (fond transparent possible, résolution au choix, fond perdu) ou dans un cadre (16:9, 4:3…).',
  Section: 'Titre, filets et page (recto ou verso) de la section : une section est une bande qui contient des sous-sections.',
  'Sous-section': 'Titre, nombre de colonnes et emplacement de la sous-section : elle range ses colonnes côte à côte dans une section.',
  Contenu:
    'Le type de contenu de la colonne (texte, chiffre clé, carte, image, dataviz, tableau) et ses textes. Les réglages sont dans les cartes à la suite.',
  Icône: 'Icône devant le chiffre : son choix, son style (pictogramme seul ou dans une pastille) et le trait de la pastille.',
  'Barre de progression': 'Barre sous le chiffre, de 0 à 100 % ; 0 = aucune. Choisissez sa couleur et son aspect.',
  'Textes libres': 'Textes placés librement dans la colonne : glissez-les dans l’aperçu, ou mettez-les au-dessus ou en dessous du contenu.',
  'Police et taille': 'Police, taille du texte courant, interlignage et interlettrage (en millièmes de la taille du texte).',
  Paragraphe: 'Césure, deux colonnes de texte, filets au-dessus et en dessous, chiffres tabulaires. L’alignement est dans « Disposition ».',
  'Éléments de la carte':
    'Ce que la carte affiche : étiquette, icône, titre, chiffre, texte et lien ; chaque élément se coupe ou se règle ici.',
  'Image de la carte': 'Image de la carte : position (à côté, en haut), cadrage et choix dans la bibliothèque.',
  Textes: 'Titre, source et autres textes du graphique ; leur mise en forme se règle dans l’aperçu, en cliquant le texte.',
  'Axes et grille': 'Grille derrière le graphique, axes, ligne de base et échelle des valeurs.',
  'Réglages avancés': 'Copier les réglages de cette dataviz pour les coller dans une autre, ou les remettre à leur valeur d’origine.',
  Pictogramme: 'Icône qui représente une valeur dans le graphique : choix du pictogramme, de sa taille et de son remplissage.',
  'Style de la carte': 'Alignement du contenu, contour et fond de la carte.',
};

let tip = null;
const place = (btn) => {
  const r = btn.getBoundingClientRect(),
    w = tip.offsetWidth,
    hgt = tip.offsetHeight;
  let x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8)),
    y = r.bottom + 8;
  if (y + hgt > window.innerHeight - 8) y = r.top - hgt - 8;
  Object.assign(tip.style, { left: x + 'px', top: y + 'px' });
};
const show = (btn, msg, demo) => {
  if (!tip) {
    tip = h('div', { class: 'hlp-tip', role: 'tooltip' });
    document.body.append(tip);
  }
  tip.replaceChildren(h('span', { textContent: t(msg) }), ...(demo ? [demo()] : []));
  tip.classList.toggle('has-demo', !!demo);
  tip.style.display = 'block';
  place(btn);
};
const hide = () => {
  if (tip) tip.style.display = 'none';
};
window.addEventListener('scroll', hide, true);

/** « ? » pour un libellé (ou pour un texte donné) ; null s'il n'y a rien à dire. `demo` : fonction qui rend une petite animation
    montrée sous le texte (griddemo.js), recréée à chaque ouverture pour repartir du début. */
export function helpBtn(label, text, demo) {
  const msg = text || HELP[label] || HELP[frOf(label)]; // en anglais, le libellé est déjà traduit : on retrouve son français
  if (!msg) return null;
  const b = h('button', { type: 'button', class: 'hlp', 'aria-label': t('Aide'), tabindex: 0 }, ico('help-circle'));
  b.addEventListener('pointerenter', () => show(b, msg, demo));
  b.addEventListener('pointerleave', hide);
  b.addEventListener('focus', () => show(b, msg, demo));
  b.addEventListener('blur', hide);
  b.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    tip && tip.style.display === 'block' ? hide() : show(b, msg, demo);
  });
  return b;
}

/** « ? » de l'en-tête d'une carte : son texte propre (CARD_HELP), sinon celui du même libellé dans HELP */
export const cardHelpBtn = (name) =>
  helpBtn(name, CARD_HELP[name] || CARD_HELP[frOf(name)] || (/^Type · /.test(name) ? HELP['Type de dataviz'] : undefined));
