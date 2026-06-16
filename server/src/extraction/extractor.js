const browserManager = require('../browserManager');
const extractContent = require('./extractionScript');
const { downloadImages } = require('./imageDownloader');

function blockText(block) {
  if (block.type === 'paragraph' || block.type === 'heading') {
    return block.runs.map((r) => r.text).join('');
  }
  if (block.type === 'list') {
    return block.items.map((item) => item.runs.map((r) => r.text).join('')).join(' ');
  }
  return '';
}

function deriveTitle(blocks, pageTitle, selector) {
  for (const block of blocks) {
    if (block.type === 'heading' && block.level === 1) {
      const text = blockText(block).trim();
      if (text) return text;
    }
  }
  if (pageTitle && pageTitle.trim()) return pageTitle.trim();
  for (const block of blocks) {
    if (block.type === 'heading') {
      const text = blockText(block).trim();
      if (text) return text;
    }
  }
  return selector;
}

function derivePreviewText(blocks, maxLen = 200) {
  let text = '';
  for (const block of blocks) {
    text += blockText(block) + ' ';
    if (text.length >= maxLen) break;
  }
  text = text.replace(/\s+/g, ' ').trim();
  return text.length > maxLen ? `${text.slice(0, maxLen)}…` : text;
}

async function runExtraction(selector) {
  const page = browserManager.getPage();
  if (!page) {
    const err = new Error('No browser session open');
    err.code = 'NO_SESSION';
    throw err;
  }

  const result = await page.evaluate(extractContent, selector);
  if (result.error) {
    const err = new Error(result.error);
    err.code = 'SELECTOR_NOT_FOUND';
    throw err;
  }

  const context = browserManager.getContext();
  const images = await downloadImages(context, result.images);

  const pageTitle = await page.title();
  const sourceUrl = page.url();

  return {
    sourceUrl,
    selector,
    extractedAt: new Date().toISOString(),
    title: deriveTitle(result.blocks, pageTitle, selector),
    blocks: result.blocks,
    images,
    previewText: derivePreviewText(result.blocks),
  };
}

module.exports = { runExtraction };
