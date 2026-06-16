const crypto = require('crypto');

const items = new Map();

function toSummary(item) {
  return {
    id: item.id,
    sourceUrl: item.sourceUrl,
    selector: item.selector,
    extractedAt: item.extractedAt,
    title: item.title,
    blockCount: item.blocks.length,
    imageCount: item.images.length,
    previewText: item.previewText,
  };
}

function addItem(extractionResult) {
  const id = crypto.randomUUID();
  const item = { id, ...extractionResult };
  items.set(id, item);
  return toSummary(item);
}

function getItems() {
  return Array.from(items.values()).map(toSummary);
}

// Returns full items for the given ids, preserving the session's insertion
// order (not the order of `ids`).
function getFullItems(ids) {
  const idSet = new Set(ids);
  return Array.from(items.values()).filter((item) => idSet.has(item.id));
}

function removeItem(id) {
  return items.delete(id);
}

module.exports = { addItem, getItems, getFullItems, removeItem };
