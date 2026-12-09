/* Export PDF — encodeur JPEG de base (DCT séquentielle, tables de Huffman standard, sans sous-échantillonnage).
   Le navigateur ne sait écrire que des JPEG RVB ; le PDF CMJN demande des photos en CMJN : d'où cet encodeur, sans dépendance.
   `encodeJpeg(px, w, h, n, quality)` : `px` = composantes entrelacées 0–255 (n = 1 gris, 3 RVB, 4 CMJN).
   - n = 3 : converti en YCbCr (JFIF), décodé en RVB par tous les lecteurs ;
   - n = 4 : CMJN écrit tel quel, sans marqueur Adobe ni inversion (ColorTransform 0, la valeur par défaut du PDF pour 4 composantes).
   Utilisé par `drawImg` (images.js) pour les photos (source JPEG) : filtre DCTDecode au lieu de Flate. */

/** ZZ[k] = indice naturel (ligne × 8 + colonne) du k-ième coefficient dans l'ordre zigzag */
const ZZ = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57,
  50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
];
/* tables de quantification de la norme (annexe K), ordre naturel */
const Q_LUM = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22,
  37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
];
const Q_CHR = [
  17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99,
].concat(new Array(32).fill(99));
/* tables de Huffman de la norme (luminance), utilisées pour toutes les composantes */
const DC_BITS = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
const DC_VALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const AC_BITS = [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d];
export const AC_VALS = [
  0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1,
  0x08, 0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26,
  0x27, 0x28, 0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56,
  0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85,
  0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa,
  0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6,
  0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9,
  0xfa,
];

function huffTable(bits, vals) {
  const code = new Int32Array(256),
    size = new Uint8Array(256);
  let c = 0,
    k = 0;
  for (let l = 1; l <= 16; l++) {
    for (let i = 0; i < bits[l - 1]; i++, k++, c++) {
      code[vals[k]] = c;
      size[vals[k]] = l;
    }
    c <<= 1;
  }
  return { code, size };
}
const DC = huffTable(DC_BITS, DC_VALS),
  AC = huffTable(AC_BITS, AC_VALS);

/** table de quantification à la qualité voulue (formule de l'IJG), ordre naturel */
function scaled(T, quality) {
  const q = Math.max(1, Math.min(100, quality)),
    s = q < 50 ? 5000 / q : 200 - 2 * q;
  return T.map((v) => Math.max(1, Math.min(255, Math.floor((v * s + 50) / 100))));
}
/* matrice de la DCT 8 × 8 : C[u * 8 + x] */
const C = new Float64Array(64);
for (let u = 0; u < 8; u++)
  for (let x = 0; x < 8; x++) C[u * 8 + x] = (u === 0 ? Math.SQRT1_2 : 1) * 0.5 * Math.cos(((2 * x + 1) * u * Math.PI) / 16);

export function encodeJpeg(px, w, h, n, quality = 90) {
  let out = new Uint8Array(Math.max(1024, (w * h * n) >> 2)),
    len = 0;
  const byte = (b) => {
    if (len === out.length) {
      const o = new Uint8Array(out.length * 2);
      o.set(out);
      out = o;
    }
    out[len++] = b;
  };
  const word = (v) => (byte(v >> 8), byte(v & 255));
  const bytes = (a) => a.forEach(byte);
  let acc = 0,
    nb = 0;
  const put = (code, l) => {
    acc = (acc << l) | code;
    nb += l;
    while (nb >= 8) {
      const b = (acc >> (nb - 8)) & 255;
      byte(b);
      if (b === 255) byte(0); // octet de bourrage
      nb -= 8;
    }
    acc &= (1 << nb) - 1;
  };

  const ycc = n === 3,
    qs = n === 3 ? [scaled(Q_LUM, quality), scaled(Q_CHR, quality), null] : [scaled(Q_LUM, quality)],
    qOf = (c) => (ycc && c > 0 ? 1 : 0);
  /* en-têtes : SOI, APP0 JFIF (RVB), DQT, SOF0, DHT, SOS */
  word(0xffd8);
  if (ycc) bytes([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
  qs.filter(Boolean).forEach((q, i) => {
    word(0xffdb);
    word(67);
    byte(i);
    for (let k = 0; k < 64; k++) byte(q[ZZ[k]]);
  });
  word(0xffc0);
  word(8 + 3 * n);
  byte(8);
  word(h);
  word(w);
  byte(n);
  for (let c = 0; c < n; c++) bytes([c + 1, 0x11, qOf(c)]);
  word(0xffc4);
  word(2 + 17 + DC_VALS.length + 17 + AC_VALS.length);
  byte(0x00);
  bytes(DC_BITS);
  bytes(DC_VALS);
  byte(0x10);
  bytes(AC_BITS);
  bytes(AC_VALS);
  word(0xffda);
  word(6 + 2 * n);
  byte(n);
  for (let c = 0; c < n; c++) bytes([c + 1, 0x00]);
  bytes([0, 63, 0]);

  /* données : un MCU = un bloc 8 × 8 par composante (pas de sous-échantillonnage), bords prolongés */
  const blk = new Float64Array(64),
    tmp = new Float64Array(64),
    coef = new Int32Array(64),
    pred = new Int32Array(n),
    plane = new Float64Array(64 * n);
  const cat = (v) => {
    let a = v < 0 ? -v : v,
      s = 0;
    while (a) {
      s++;
      a >>= 1;
    }
    return s;
  };
  for (let by = 0; by < h; by += 8)
    for (let bx = 0; bx < w; bx += 8) {
      for (let y = 0; y < 8; y++) {
        const row = Math.min(h - 1, by + y) * w;
        for (let x = 0; x < 8; x++) {
          const i = (row + Math.min(w - 1, bx + x)) * n,
            j = y * 8 + x;
          if (ycc) {
            const r = px[i],
              g = px[i + 1],
              b = px[i + 2];
            plane[j] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
            plane[64 + j] = -0.168736 * r - 0.331264 * g + 0.5 * b;
            plane[128 + j] = 0.5 * r - 0.418688 * g - 0.081312 * b;
          } else for (let c = 0; c < n; c++) plane[c * 64 + j] = px[i + c] - 128;
        }
      }
      for (let c = 0; c < n; c++) {
        const q = qs[qOf(c)];
        for (let j = 0; j < 64; j++) blk[j] = plane[c * 64 + j];
        /* DCT séparable : lignes puis colonnes */
        for (let y = 0; y < 8; y++)
          for (let u = 0; u < 8; u++) {
            let s = 0;
            for (let x = 0; x < 8; x++) s += C[u * 8 + x] * blk[y * 8 + x];
            tmp[y * 8 + u] = s;
          }
        for (let u = 0; u < 8; u++)
          for (let v = 0; v < 8; v++) {
            let s = 0;
            for (let y = 0; y < 8; y++) s += C[v * 8 + y] * tmp[y * 8 + u];
            coef[v * 8 + u] = Math.round(s / q[v * 8 + u]);
          }
        /* DC (différence avec le bloc précédent de la composante), puis AC en zigzag avec plages de zéros */
        const diff = coef[0] - pred[c];
        pred[c] = coef[0];
        let s = cat(diff);
        put(DC.code[s], DC.size[s]);
        if (s) put(diff < 0 ? diff + (1 << s) - 1 : diff, s);
        let run = 0;
        for (let k = 1; k < 64; k++) {
          const v = coef[ZZ[k]];
          if (!v) {
            run++;
            continue;
          }
          while (run > 15) {
            put(AC.code[0xf0], AC.size[0xf0]);
            run -= 16;
          }
          s = cat(v);
          const sym = (run << 4) | s;
          put(AC.code[sym], AC.size[sym]);
          put(v < 0 ? v + (1 << s) - 1 : v, s);
          run = 0;
        }
        if (run) put(AC.code[0], AC.size[0]);
      }
    }
  if (nb) put((1 << (8 - nb)) - 1, 8 - nb);
  word(0xffd9);
  return out.subarray(0, len);
}
