/* Export PDF — PDF/X-4 et PDF/X-1a : version, profil de sortie FOGRA39 incorporé, métadonnées Info et XMP, identifiant. */
import { PDFString, PDFHexString, PDFName } from 'pdf-lib';
import { PDF_PROFILES } from '../export.js';

const xmlEsc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------- PDF/X : version, profil de sortie, métadonnées (Info et XMP identiques), identifiant ---------- */
export async function makePdfX(pdf, profile, title) {
  const x1a = profile === 'x1a',
    P = PDF_PROFILES[profile];
  const now = new Date(Math.floor(Date.now() / 1000) * 1000),
    iso = now.toISOString().replace(/\.\d+Z$/, 'Z');
  const producer = 'Factsheet creator (PDF CMJN)',
    creator = 'Factsheet creator',
    version = x1a ? 'PDF/X-1a:2003' : 'PDF/X-4';
  pdf.setTitle(title);
  pdf.setProducer(producer);
  pdf.setCreator(creator);
  pdf.setCreationDate(now);
  pdf.setModificationDate(now);
  const info = pdf.getInfoDict();
  info.set(PDFName.of('Trapped'), PDFName.of('False'));
  info.set(PDFName.of('GTS_PDFXVersion'), PDFString.of(version));
  const res = await fetch(new URL(P.icc, document.baseURI));
  if (!res.ok) throw new Error(P.icc);
  const icc = pdf.context.register(pdf.context.flateStream(new Uint8Array(await res.arrayBuffer()), { N: 4 }));
  pdf.catalog.set(
    PDFName.of('OutputIntents'),
    pdf.context.obj([
      pdf.context.obj({
        Type: 'OutputIntent',
        S: 'GTS_PDFX',
        OutputConditionIdentifier: PDFString.of(P.condition),
        OutputCondition: PDFString.of(P.conditionText),
        RegistryName: PDFString.of('http://www.color.org'),
        Info: PDFString.of(P.iccName),
        DestOutputProfile: icc,
      }),
    ]),
  );
  const hex = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const uuid = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  pdf.context.trailerInfo.ID = pdf.context.obj([PDFHexString.of(hex), PDFHexString.of(hex)]);
  const xmp = `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"
 xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/" xmlns:pdfxid="http://www.npes.org/pdfx/ns/id/" xmlns:pdfx="http://ns.adobe.com/pdfx/1.3/">
<dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlEsc(title)}</rdf:li></rdf:Alt></dc:title>
<xmp:CreateDate>${iso}</xmp:CreateDate><xmp:ModifyDate>${iso}</xmp:ModifyDate><xmp:MetadataDate>${iso}</xmp:MetadataDate><xmp:CreatorTool>${xmlEsc(creator)}</xmp:CreatorTool>
<pdf:Producer>${xmlEsc(producer)}</pdf:Producer><pdf:Trapped>False</pdf:Trapped>
<xmpMM:DocumentID>uuid:${uuid}</xmpMM:DocumentID><xmpMM:InstanceID>uuid:${uuid}</xmpMM:InstanceID><xmpMM:RenditionClass>default</xmpMM:RenditionClass><xmpMM:VersionID>1</xmpMM:VersionID>
<pdfxid:GTS_PDFXVersion>${version}</pdfxid:GTS_PDFXVersion><pdfx:GTS_PDFXVersion>${version}</pdfx:GTS_PDFXVersion>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
  pdf.catalog.set(
    PDFName.of('Metadata'),
    pdf.context.register(pdf.context.stream(new TextEncoder().encode(xmp), { Type: 'Metadata', Subtype: 'XML' })),
  );
}
