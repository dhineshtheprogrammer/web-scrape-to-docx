import { Document, Paragraph, HeadingLevel, TextRun } from 'docx';
import { mapBlocks } from './blockMappers';
import { createNumbering } from './numberingConfig';

function buildImageMap(images) {
  const map = new Map();
  for (const image of images || []) map.set(image.id, image);
  return map;
}

function itemHeading(item, pageBreakBefore) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    pageBreakBefore: Boolean(pageBreakBefore),
    children: [new TextRun(item.title || item.sourceUrl)],
  });
}

function sourceLine(item) {
  return new Paragraph({
    children: [new TextRun({ text: item.sourceUrl, italics: true, color: '666666', size: 18 })],
  });
}

function buildDocumentForItem(item) {
  const imageMap = buildImageMap(item.images);
  return new Document({
    numbering: createNumbering(),
    sections: [{
      children: [itemHeading(item, false), sourceLine(item), new Paragraph({}), ...mapBlocks(item.blocks, imageMap)],
    }],
  });
}

export function buildSeparateDocs(items) {
  return items.map((item) => ({ item, document: buildDocumentForItem(item) }));
}

export function buildCombinedDoc(items) {
  const children = [];
  items.forEach((item, index) => {
    const imageMap = buildImageMap(item.images);
    children.push(itemHeading(item, index > 0));
    children.push(sourceLine(item));
    children.push(new Paragraph({}));
    children.push(...mapBlocks(item.blocks, imageMap));
  });
  return new Document({ numbering: createNumbering(), sections: [{ children }] });
}
