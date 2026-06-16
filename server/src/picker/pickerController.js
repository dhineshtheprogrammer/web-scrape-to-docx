const browserManager = require('../browserManager');
const { activatePicker, deactivatePicker } = require('./pickerScript');

let io = null;
let exposedPage = null;

function init(socketIo) {
  io = socketIo;
}

async function ensureExposedFunctions(page) {
  if (exposedPage === page) return;

  await page.exposeFunction('__reportPickedSelector', (selector) => {
    if (io) io.emit('picker:selected', { selector });
  });
  await page.exposeFunction('__reportPickerCancelled', () => {
    if (io) io.emit('picker:cancelled');
  });

  exposedPage = page;
}

async function start() {
  const page = browserManager.getPage();
  if (!page) {
    const err = new Error('No browser session open');
    err.code = 'NO_SESSION';
    throw err;
  }

  await ensureExposedFunctions(page);
  await page.evaluate(activatePicker);
}

async function stop() {
  const page = browserManager.getPage();
  if (!page) return;
  await page.evaluate(deactivatePicker);
}

module.exports = { init, start, stop };
