const express = require('express');
const browserManager = require('../browserManager');
const sessionStore = require('../store/sessionStore');

const router = express.Router();

router.post('/open', async (req, res) => {
  const { url } = req.body || {};

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ ok: false, error: 'Missing "url" in request body' });
  }

  let normalizedUrl = url.trim();
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = `https://${normalizedUrl}`;
  }

  try {
    const { currentUrl } = await browserManager.openUrl(normalizedUrl);
    res.json({ ok: true, currentUrl });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.get('/status', (req, res) => {
  const page = browserManager.getPage();
  res.json({
    open: browserManager.isOpen(),
    currentUrl: page ? page.url() : null,
  });
});

router.get('/items', (req, res) => {
  res.json({ items: sessionStore.getItems() });
});

router.delete('/items/:id', (req, res) => {
  sessionStore.removeItem(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
