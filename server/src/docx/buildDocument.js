const { Document, Paragraph, HeadingLevel, TextRun } = require('docx');
const { mapBlocks } = require('./blockMappers');
const { createNumbering } = require('./numberingConfig');

function buildImageMap(images) {
  const map = new Map();
  for (const image of images || []) {
    map.set(image.id, image);
  }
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

// Builds a single Document for one extraction item.
function buildDocumentForItem(item) {
  const imageMap = buildImageMap(item.images);
  const children = [itemHeading(item, false), sourceLine(item), new Paragraph({}), ...mapBlocks(item.blocks, imageMap)];

  return new Document({
    numbering: createNumbering(),
    sections: [{ children }],
  });
}

// Builds one Document per item, for "separate files" export.
function buildSeparateDocs(items) {
  return items.map((item) => ({ item, document: buildDocumentForItem(item) }));
}

// Builds a single Document containing all items as sections separated by
// page breaks, each prefixed with a title heading and source URL.
function buildCombinedDoc(items) {
  const children = [];
  items.forEach((item, index) => {
    const imageMap = buildImageMap(item.images);
    children.push(itemHeading(item, index > 0));
    children.push(sourceLine(item));
    children.push(new Paragraph({}));
    children.push(...mapBlocks(item.blocks, imageMap));
  });

  return new Document({
    numbering: createNumbering(),
    sections: [{ children }],
  });
}

module.exports = { buildDocumentForItem, buildSeparateDocs, buildCombinedDoc };
