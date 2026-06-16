const { TextRun, ExternalHyperlink, UnderlineType } = require('docx');

// CSS generic font families have no direct Word equivalent; map them to common
// installed fonts so the output doesn't fall back to an arbitrary default.
const GENERIC_FONT_MAP = {
  serif: 'Times New Roman',
  'sans-serif': 'Arial',
  monospace: 'Courier New',
  cursive: 'Comic Sans MS',
  fantasy: 'Impact',
  'system-ui': 'Arial',
  'ui-sans-serif': 'Arial',
  'ui-serif': 'Times New Roman',
  'ui-monospace': 'Courier New',
};

function resolveFontFamily(fontFamily) {
  if (!fontFamily) return undefined;
  const mapped = GENERIC_FONT_MAP[fontFamily.toLowerCase()];
  return mapped || fontFamily;
}

function pxToHalfPoints(px) {
  if (!px) return undefined;
  return Math.round(px * 1.5);
}

function buildTextRuns(run) {
  const lines = run.text.split('\n');
  const font = resolveFontFamily(run.fontFamily);
  const size = pxToHalfPoints(run.fontSizePx);

  return lines.map((line, idx) => {
    const props = { text: line };
    if (run.bold) props.bold = true;
    if (run.italic) props.italics = true;
    if (run.strikethrough) props.strike = true;
    if (run.underline) props.underline = { type: UnderlineType.SINGLE };
    if (run.color) props.color = run.color.replace('#', '');
    if (font) props.font = font;
    if (size) props.size = size;
    if (idx > 0) props.break = 1;
    return new TextRun(props);
  });
}

// Maps a RunNode to one or more docx run/hyperlink instances suitable for
// Paragraph.children.
function mapRun(run) {
  const textRuns = buildTextRuns(run);
  if (run.link) {
    return [new ExternalHyperlink({ children: textRuns, link: run.link })];
  }
  return textRuns;
}

module.exports = { mapRun, pxToHalfPoints, resolveFontFamily };
