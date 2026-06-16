const { LevelFormat, AlignmentType, convertInchesToTwip } = require('docx');

const MAX_LEVELS = 4;
const BULLET_REF = 'bullet-list';
const ORDERED_REF = 'ordered-list';

const BULLET_CHARS = ['●', '○', '■', '▪']; // ● ○ ■ ▪
const ORDERED_FORMATS = [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN, LevelFormat.DECIMAL];

function levelStyle(level) {
  return {
    paragraph: {
      indent: { left: convertInchesToTwip(0.25 * (level + 1)), hanging: convertInchesToTwip(0.25) },
    },
  };
}

function buildBulletLevels() {
  return Array.from({ length: MAX_LEVELS }, (_, level) => ({
    level,
    format: LevelFormat.BULLET,
    text: BULLET_CHARS[level % BULLET_CHARS.length],
    alignment: AlignmentType.LEFT,
    style: levelStyle(level),
  }));
}

function buildOrderedLevels() {
  return Array.from({ length: MAX_LEVELS }, (_, level) => ({
    level,
    format: ORDERED_FORMATS[level % ORDERED_FORMATS.length],
    text: `%${level + 1}.`,
    alignment: AlignmentType.LEFT,
    style: levelStyle(level),
  }));
}

// Returns a fresh INumberingOptions object for the `numbering` property of a
// new Document. Each document needs its own config instance.
function createNumbering() {
  return {
    config: [
      { reference: BULLET_REF, levels: buildBulletLevels() },
      { reference: ORDERED_REF, levels: buildOrderedLevels() },
    ],
  };
}

module.exports = { createNumbering, BULLET_REF, ORDERED_REF, MAX_LEVELS };
