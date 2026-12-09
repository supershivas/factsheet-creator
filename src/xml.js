/* Caractères interdits en XML 1.0 (contrôles, U+FFFE, U+FFFF) : à remplacer avant toute sérialisation XML (raster.js, svgimage.js).
   Module sans dépendance, pour être importé partout (state.js compris) sans boucle d'imports. */
export const XML_BAD = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
