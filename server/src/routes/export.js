const express = require('express');
const { Packer } = require('docx');
const sessionStore = require('../store/sessionStore');
const { buildCombinedDoc, buildSeparateDocs } = require('../docx/buildDocument');

const router = express.Router();

function sanitizeFilename(name) {
  const cleaned = (name || 'export')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 100) || 'export';
}

function uniqueFilename(base, used) {
  let name = base;
  let counter = 2;
  while (used.has(name)) {
    name = `${base} (${counter})`;
    counter++;
  }
  used.add(name);
  return name;
}

router.post('/', async (req, res) => {
  const { mode, itemIds } = req.body || {};

  if (mode !== 'combined' && mode !== 'separate') {
    return res.status(400).json({ ok: false, error: 'Invalid "mode"; expected "combined" or "separate"' });
  }
  if (!Array.isArray(itemIds) || itemIds.length === 0) {
    return res.status(400).json({ ok: false, error: 'Missing or empty "itemIds"' });
  }

  const items = sessionStore.getFullItems(itemIds);
  if (items.length === 0) {
    return res.status(404).json({ ok: false, error: 'No matching session items found' });
  }

  try {
    if (mode === 'combined') {
      const doc = buildCombinedDoc(items);
      const buffer = await Packer.toBuffer(doc);
      const filename =
        items.length === 1
          ? `${sanitizeFilename(items[0].title)}.docx`
          : `Combined export (${items.length} items).docx`;
      return res.json({ ok: true, files: [{ filename, dataBase64: buffer.toString('base64') }] });
    }

    const used = new Set();
    const files = [];
    for (const { item, document } of buildSeparateDocs(items)) {
      const buffer = await Packer.toBuffer(document);
      const filename = `${uniqueFilename(sanitizeFilename(item.title), used)}.docx`;
      files.push({ filename, dataBase64: buffer.toString('base64') });
    }
    return res.json({ ok: true, files });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
