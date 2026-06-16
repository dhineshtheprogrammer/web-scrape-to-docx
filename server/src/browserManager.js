const path = require('path');
const { chromium } = require('playwright');

const PROFILE_DIR = path.join(__dirname, '..', 'browser-profile');

let context = null;
let page = null;
let onClosedCallback = null;

function setOnClosed(callback) {
  onClosedCallback = callback;
}

async function ensureContext() {
  if (context && page && !page.isClosed()) {
    return { context, page };
  }

  context = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless: false,
    viewport: { width: 1280, height: 900 },
  });

  page = context.pages()[0] || (await context.newPage());

  context.on('close', () => {
    context = null;
    page = null;
    if (onClosedCallback) onClosedCallback();
  });

  return { context, page };
}

async function openUrl(url) {
  const { page } = await ensureContext();
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.bringToFront();
  return { currentUrl: page.url() };
}

function getPage() {
  return page && !page.isClosed() ? page : null;
}

function getContext() {
  return context;
}

function isOpen() {
  return Boolean(page && !page.isClosed());
}

module.exports = {
  ensureContext,
  openUrl,
  getPage,
  getContext,
  isOpen,
  setOnClosed,
};
