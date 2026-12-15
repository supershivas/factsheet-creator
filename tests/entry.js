/* Point d'entrée de test : compilé par esbuild en tests/entry.bundle.js (ignoré par git, voir `npm run test:build`).
   Expose dans la page les briques qui fabriquent des documents. */
import { defaultDoc, newSection, newSub, newCol, migrate, safeImgSrc } from '../src/state.js';
import { newViz, switchKind, VIZ_TYPES, renderViz } from '../src/viz/index.js';
import { DOCS, docEvilIcon } from './docs.js';
import { renderDocument, measure } from '../src/render.js';
import { groupOf, VALID_G } from '../src/vizgroups.js';
import { heatCells, heatLegend } from '../src/viz/heatmap.js';
import { logoFamilies, parseAssets } from '../src/assetlib.js';
import * as dataparse from '../src/dataparse.js';
import { tableAdapter, recordsAdapter } from '../src/vizdata.js';
import * as table from '../src/table/model.js';
import * as tablePaste from '../src/table/paste.js';
import * as tableTabular from '../src/table/tabular.js';
import { removeColor, colorUses } from '../src/state.js';
import * as clip from '../src/editor/clip.js';
import { renderCtx } from '../src/renderctx.js';
import { inkOn, fmt as vizFmt, tickFmt as vizTickFmt } from '../src/viz/util.js';
import { paletteOf } from '../src/tokens.js';
import { applyLookText } from '../src/look.js';
import * as imgimport from '../src/imgimport.js';
import * as imgcompress from '../src/imgcompress.js';
import * as svgimage from '../src/svgimage.js';
import * as textPaste from '../src/fields/paste.js';
import { htmlToMk, mkToHtml } from '../src/fields/rich.js';
import { HELP, CARD_HELP } from '../src/help.js';
import { SHORTCUTS } from '../src/editor/shortcut-list.js';
import { GUIDES } from '../src/helpguides.js';

window.FSTEST = {
  HELP,
  CARD_HELP,
  SHORTCUTS,
  GUIDES,
  imgimport,
  imgcompress,
  svgimage,
  defaultDoc,
  migrate,
  safeImgSrc,
  logoFamilies,
  parseAssets,
  newSection,
  newSub,
  newCol,
  newViz,
  switchKind,
  VIZ_TYPES,
  docs: DOCS,
  evilIcon: docEvilIcon,
  renderDocument,
  measure,
  groupOf,
  VALID_G: [...VALID_G],
  heatCells,
  heatLegend,
  dataparse,
  tableAdapter,
  recordsAdapter,
  table,
  tablePaste,
  tableTabular,
  removeColor,
  colorUses,
  clip,
  renderCtx,
  renderViz,
  inkOn,
  vizUtil: { fmt: vizFmt, tickFmt: vizTickFmt },
  paletteOf,
  applyLookText,
  textPaste,
  htmlToMk,
  mkToHtml,
};
