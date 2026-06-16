const express = require('express');
const pickerController = require('../picker/pickerController');

const router = express.Router();

router.post('/start', async (req, res) => {
  try {
    await pickerController.start();
    res.json({ ok: true });
  } catch (err) {
    const status = err.code === 'NO_SESSION' ? 409 : 500;
    res.status(status).json({ ok: false, error: err.message });
  }
});

router.post('/stop', async (req, res) => {
  try {
    await pickerController.stop();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
