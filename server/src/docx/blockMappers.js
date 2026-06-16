const { Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, ImageRun, WidthType, ShadingType } = require('docx');
const { mapRun } = require('./runMapper');
const { BULLET_REF, ORDERED_REF, MAX_LEVELS } = require('./numberingConfig');

const HEADING_LEVELS = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4,
  5: HeadingLevel.HEADING_5,
  6: HeadingLevel.HEADING_6,
};

const MAX_IMAGE_WIDTH_PX = 600;
const IMAGE_TYPE_BY_MIME = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
};

function mapAlignment(alignment) {
  switch (alignment) {
    case 'center':
      return AlignmentType.CENTER;
    case 'right':
      return AlignmentType.RIGHT;
    case 'justify':
      return AlignmentType.JUSTIFIED;
    default:
      return AlignmentType.LEFT;
  }
}

function mapRuns(runs) {
  return (runs || []).flatMap(mapRun);
}

function mapParagraph(block) {
  return new Paragraph({
    alignment: mapAlignment(block.alignment),
    children: mapRuns(block.runs),
  });
}

function mapHeading(block) {
  return new Paragraph({
    heading: HEADING_LEVELS[block.level] || HeadingLevel.HEADING_6,
    alignment: mapAlignment(block.alignment),
    children: mapRuns(block.runs),
  });
}

function mapListItems(items, ordered, level, imageMap, out) {
  for (const item of items || []) {
    out.push(
      new Paragraph({
        children: mapRuns(item.runs),
        numbering: { reference: ordered ? ORDERED_REF : BULLET_REF, level: Math.min(level, MAX_LEVELS - 1) },
      })
    );
    for (const child of item.children || []) {
      mapListItems(child.items, child.ordered, level + 1, imageMap, out);
    }
  }
}

function mapList(block, imageMap) {
  const out = [];
  mapListItems(block.items, block.ordered, 0, imageMap, out);
  return out;
}

function placeholderParagraph(alt) {
  const label = alt ? `[Image: ${alt}]` : '[Image could not be loaded]';
  return new Paragraph({ children: [new TextRun({ text: label, italics: true })] });
}

function mapImage(block, imageMap) {
  const image = imageMap.get(block.imageId);
  if (!image || !image.dataBase64 || !image.mimeType) {
    return placeholderParagraph(block.alt);
  }

  const type = IMAGE_TYPE_BY_MIME[image.mimeType.toLowerCase()];
  if (!type) {
    return placeholderParagraph(block.alt);
  }

  let widthPx = image.widthPx || 100;
  let heightPx = image.heightPx || 100;
  if (widthPx > MAX_IMAGE_WIDTH_PX) {
    const scale = MAX_IMAGE_WIDTH_PX / widthPx;
    widthPx = Math.round(widthPx * scale);
    heightPx = Math.round(heightPx * scale);
  }

  return new Paragraph({
    children: [
      new ImageRun({
        type,
        data: Buffer.from(image.dataBase64, 'base64'),
        transformation: { width: widthPx, height: heightPx },
        altText: { name: block.imageId, title: image.alt || '', description: image.alt || '' },
      }),
    ],
  });
}

function mapTable(block, imageMap) {
  const rows = block.rows.map((row) => {
    const cellCount = row.cells.length || 1;
    const cells = row.cells.map((cell) => {
      const children = mapBlocks(cell.blocks, imageMap);
      const cellProps = {
        children: children.length ? children : [new Paragraph({})],
        width: { size: Math.floor(100 / cellCount), type: WidthType.PERCENTAGE },
      };
      if (cell.colspan) cellProps.columnSpan = cell.colspan;
      if (cell.rowspan) cellProps.rowSpan = cell.rowspan;
      if (row.isHeader) {
        cellProps.shading = { fill: 'D9D9D9', type: ShadingType.CLEAR, color: 'auto' };
      }
      return new TableCell(cellProps);
    });
    return new TableRow({ children: cells, tableHeader: row.isHeader });
  });

  return new Table({
    rows,
    width: { size: 100, type: WidthType.PERCENTAGE },
  });
}

function mapBlock(block, imageMap) {
  switch (block.type) {
    case 'heading':
      return [mapHeading(block)];
    case 'paragraph':
      return [mapParagraph(block)];
    case 'list':
      return mapList(block, imageMap);
    case 'table':
      return [mapTable(block, imageMap)];
    case 'image':
      return [mapImage(block, imageMap)];
    default:
      return [];
  }
}

function mapBlocks(blocks, imageMap) {
  return (blocks || []).flatMap((block) => mapBlock(block, imageMap));
}

module.exports = { mapBlocks, mapAlignment };
