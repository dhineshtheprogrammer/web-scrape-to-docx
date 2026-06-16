const express = require('express');
const { runExtraction } = require('../extraction/extractor');
const sessionStore = require('../store/sessionStore');

const router = express.Router();

router.post('/', async (req, res) => {
  const { selector } = req.body || {};
  if (!selector || typeof selector !== 'string') {
    return res.status(400).json({ ok: false, error: 'Missing "selector" in request body' });
  }

  try {
    const result = await runExtraction(selector.trim());
    const summary = sessionStore.addItem(result);
    res.json({ ok: true, item: summary });
  } catch (err) {
    const status = err.code === 'SELECTOR_NOT_FOUND' ? 404 : err.code === 'NO_SESSION' ? 409 : 500;
    res.status(status).json({ ok: false, error: err.message });
  }
});

module.exports = router;
