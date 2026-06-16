'use strict';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const items = new Map();
let sidepanelPort = null;
let pickerTabId = null;

// ---------------------------------------------------------------------------
// Side-panel long-lived port (for push events: picker results, tab changes)
// ---------------------------------------------------------------------------

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'sidepanel') return;
  sidepanelPort = port;
  port.onDisconnect.addListener(() => {
    sidepanelPort = null;
  });
});

// ---------------------------------------------------------------------------
// Open side panel when the action icon is clicked
// ---------------------------------------------------------------------------

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});

// ---------------------------------------------------------------------------
// Tab change tracking
// ---------------------------------------------------------------------------

chrome.tabs.onActivated.addListener(async (info) => {
  const tab = await chrome.tabs.get(info.tabId).catch(() => null);
  if (!tab || !sidepanelPort) return;
  const injectable = isInjectable(tab.url);
  sidepanelPort.postMessage({ type: 'TAB_UPDATED', url: tab.url, injectable });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete') return;
  if (pickerTabId === tabId) {
    pickerTabId = null;
    if (sidepanelPort) sidepanelPort.postMessage({ type: 'PICKER_CANCELLED' });
  }
  if (sidepanelPort) {
    const injectable = isInjectable(tab.url);
    sidepanelPort.postMessage({ type: 'TAB_UPDATED', url: tab.url, injectable });
  }
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isInjectable(url) {
  return typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'));
}

function generateId() {
  return crypto.randomUUID();
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab || null;
}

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
  return text.length > maxLen ? text.slice(0, maxLen) + '…' : text;
}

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

// ---------------------------------------------------------------------------
// Functions injected into the page via chrome.scripting.executeScript
// Each must be fully self-contained (no closure references).
// ---------------------------------------------------------------------------

function extractContentInPage(selector) {
  const root = document.querySelector(selector);
  if (!root) return { error: 'No element found for selector: ' + selector };

  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'SVG', 'CANVAS',
    'VIDEO', 'AUDIO', 'OBJECT', 'EMBED',
  ]);
  const HEADING_TAGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']);

  const images = [];
  const imageIndex = new Map();
  let imageCounter = 0;

  function tagOf(el) { return el.tagName ? el.tagName.toUpperCase() : ''; }

  function isHidden(el) {
    const s = window.getComputedStyle(el);
    return s.display === 'none' || s.visibility === 'hidden';
  }

  function normalizeAlignment(v) {
    if (v === 'center' || v === 'right' || v === 'justify') return v;
    if (v === 'end') return 'right';
    return 'left';
  }

  function rgbToHex(rgb) {
    const m = rgb && rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!m) return null;
    const h = (n) => Number(n).toString(16).padStart(2, '0');
    return ('#' + h(m[1]) + h(m[2]) + h(m[3])).toUpperCase();
  }

  function getRunStyle(el) {
    const cs = window.getComputedStyle(el);
    const fw = cs.fontWeight;
    const deco = cs.textDecorationLine || cs.textDecoration || '';
    return {
      bold: fw === 'bold' || parseInt(fw, 10) >= 600,
      italic: cs.fontStyle === 'italic' || cs.fontStyle === 'oblique',
      underline: deco.includes('underline'),
      strikethrough: deco.includes('line-through'),
      color: rgbToHex(cs.color),
      fontFamily: cs.fontFamily ? cs.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '') : null,
      fontSizePx: parseFloat(cs.fontSize) || null,
    };
  }

  function registerImage(el) {
    const url = el.src;
    if (!url) return null;
    if (imageIndex.has(url)) return imageIndex.get(url);
    const rect = el.getBoundingClientRect();
    const id = 'img-' + (imageCounter++);
    images.push({ id, absoluteUrl: url, widthPx: el.naturalWidth || rect.width || null, heightPx: el.naturalHeight || rect.height || null, alt: el.alt || '' });
    imageIndex.set(url, id);
    return id;
  }

  function isInlineLevel(el) {
    const tag = tagOf(el);
    if (tag === 'BR' || tag === 'IMG') return false;
    if (tag === 'P' || HEADING_TAGS.has(tag) || tag === 'UL' || tag === 'OL' || tag === 'TABLE' || tag === 'HR') return false;
    const d = window.getComputedStyle(el).display;
    return d === 'inline' || d === 'inline-block' || d === 'inline-flex' || d === 'inline-grid';
  }

  function walkInline(container, link) {
    const items = [];
    for (const child of container.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.nodeValue.replace(/\s+/g, ' ');
        if (text === '') continue;
        items.push(Object.assign({ kind: 'run', text, link }, getRunStyle(container)));
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const el = child;
      const tag = tagOf(el);
      if (SKIP_TAGS.has(tag) || isHidden(el)) continue;
      if (tag === 'BR') { items.push(Object.assign({ kind: 'run', text: '\n', link }, getRunStyle(container))); continue; }
      if (tag === 'IMG') { const id = registerImage(el); if (id) items.push({ kind: 'image', imageId: id, alt: el.alt || '' }); continue; }
      let childLink = link;
      if (tag === 'A' && el.href) childLink = el.href;
      items.push(...walkInline(el, childLink));
    }
    return items;
  }

  function runsToBlocks(items, alignment) {
    const blocks = [];
    let current = [];
    for (const item of items) {
      if (item.kind === 'image') {
        if (current.length > 0) { blocks.push({ type: 'paragraph', alignment, runs: current }); current = []; }
        blocks.push({ type: 'image', imageId: item.imageId, alt: item.alt });
      } else {
        current.push(item);
      }
    }
    if (current.length > 0 || blocks.length === 0) blocks.push({ type: 'paragraph', alignment, runs: current });
    return blocks;
  }

  function walkListItem(li) {
    const runItems = [];
    const children = [];
    for (const child of li.childNodes) {
      if (child.nodeType === Node.ELEMENT_NODE && (tagOf(child) === 'UL' || tagOf(child) === 'OL')) { children.push(walkList(child)); continue; }
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.nodeValue.replace(/\s+/g, ' ');
        if (text !== '') runItems.push(Object.assign({ kind: 'run', text, link: undefined }, getRunStyle(li)));
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const tag = tagOf(child);
      if (SKIP_TAGS.has(tag) || isHidden(child)) continue;
      if (tag === 'BR') { runItems.push(Object.assign({ kind: 'run', text: '\n', link: undefined }, getRunStyle(li))); continue; }
      if (tag === 'IMG') continue;
      runItems.push(...walkInline(child, undefined));
    }
    return { runs: runItems.filter((i) => i.kind === 'run'), children };
  }

  function walkList(listEl) {
    const ordered = tagOf(listEl) === 'OL';
    const its = [];
    for (const child of listEl.children) { if (tagOf(child) === 'LI') its.push(walkListItem(child)); }
    return { type: 'list', ordered, items: its };
  }

  function walkTable(tableEl) {
    const rowEntries = [];
    for (const section of tableEl.children) {
      const st = tagOf(section);
      if (st === 'THEAD' || st === 'TBODY' || st === 'TFOOT') {
        for (const tr of section.children) { if (tagOf(tr) === 'TR') rowEntries.push({ tr, sectionTag: st }); }
      } else if (st === 'TR') {
        rowEntries.push({ tr: section, sectionTag: null });
      }
    }
    const rows = rowEntries.map(({ tr, sectionTag }) => {
      const cells = [];
      let allHeader = true;
      let cellCount = 0;
      for (const cell of tr.children) {
        const ct = tagOf(cell);
        if (ct !== 'TD' && ct !== 'TH') continue;
        cellCount++;
        if (ct !== 'TH') allHeader = false;
        const colspan = parseInt(cell.getAttribute('colspan') || '1', 10);
        const rowspan = parseInt(cell.getAttribute('rowspan') || '1', 10);
        const cellBlocks = walkBlockLevel(cell);
        const cd = { blocks: cellBlocks.length ? cellBlocks : [{ type: 'paragraph', alignment: 'left', runs: [] }] };
        if (colspan > 1) cd.colspan = colspan;
        if (rowspan > 1) cd.rowspan = rowspan;
        cells.push(cd);
      }
      return { cells, isHeader: sectionTag === 'THEAD' || (cellCount > 0 && allHeader) };
    });
    return { type: 'table', rows };
  }

  function walkBlockLevel(container) {
    const blocks = [];
    let implicit = [];
    function flush() { if (implicit.length > 0) { blocks.push(...runsToBlocks(implicit, 'left')); implicit = []; } }
    for (const child of container.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (child.nodeValue.trim() === '') continue;
        implicit.push(Object.assign({ kind: 'run', text: child.nodeValue.replace(/\s+/g, ' '), link: undefined }, getRunStyle(container)));
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const el = child;
      const tag = tagOf(el);
      if (SKIP_TAGS.has(tag) || isHidden(el)) continue;
      if (tag === 'P' || HEADING_TAGS.has(tag)) {
        flush();
        const alignment = normalizeAlignment(window.getComputedStyle(el).textAlign);
        const sub = runsToBlocks(walkInline(el, undefined), alignment);
        if (HEADING_TAGS.has(tag)) {
          const level = parseInt(tag[1], 10);
          for (const b of sub) { if (b.type === 'paragraph') { b.type = 'heading'; b.level = level; } }
        }
        blocks.push(...sub);
        continue;
      }
      if (tag === 'UL' || tag === 'OL') { flush(); blocks.push(walkList(el)); continue; }
      if (tag === 'TABLE') { flush(); blocks.push(walkTable(el)); continue; }
      if (tag === 'IMG') { flush(); const id = registerImage(el); if (id) blocks.push({ type: 'image', imageId: id, alt: el.alt || '' }); continue; }
      if (tag === 'BR' || tag === 'HR') { flush(); continue; }
      if (isInlineLevel(el)) { implicit.push(...walkInline(el, undefined)); continue; }
      flush();
      const hasBlockChild = Array.from(el.children).some((c) => !isInlineLevel(c));
      if (hasBlockChild) blocks.push(...walkBlockLevel(el));
      else blocks.push(...runsToBlocks(walkInline(el, undefined), normalizeAlignment(window.getComputedStyle(el).textAlign)));
    }
    flush();
    return blocks;
  }

  return { blocks: walkBlockLevel(root), images };
}

async function downloadImagesInPage(imageRefs) {
  const results = [];
  for (const img of imageRefs) {
    try {
      const res = await fetch(img.absoluteUrl, { credentials: 'include' });
      const blob = await res.blob();
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      results.push({ id: img.id, absoluteUrl: img.absoluteUrl, widthPx: img.widthPx, heightPx: img.heightPx, alt: img.alt, mimeType: blob.type, dataBase64: base64 });
    } catch {
      results.push({ id: img.id, absoluteUrl: img.absoluteUrl, widthPx: img.widthPx, heightPx: img.heightPx, alt: img.alt, mimeType: null, dataBase64: null });
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// Message handling
// ---------------------------------------------------------------------------

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Content script → background (picker events): forward to sidepanel port
  if (msg.type === 'PICKER_SELECTED') {
    pickerTabId = null;
    if (sidepanelPort) sidepanelPort.postMessage({ type: 'PICKER_SELECTED', selector: msg.selector });
    sendResponse({ ok: true });
    return;
  }
  if (msg.type === 'PICKER_CANCELLED') {
    pickerTabId = null;
    if (sidepanelPort) sidepanelPort.postMessage({ type: 'PICKER_CANCELLED' });
    sendResponse({ ok: true });
    return;
  }

  // Sidepanel → background
  handleMessage(msg)
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: err.message }));
  return true; // async sendResponse
});

async function handleMessage(msg) {
  switch (msg.type) {
    case 'GET_STATUS': {
      const tab = await getActiveTab();
      const injectable = tab ? isInjectable(tab.url) : false;
      return { ok: true, tabUrl: tab?.url ?? null, injectable };
    }

    case 'NAVIGATE': {
      const tab = await getActiveTab();
      if (!tab) throw new Error('No active tab');
      await chrome.tabs.update(tab.id, { url: msg.url });
      return { ok: true };
    }

    case 'EXTRACT': {
      const tab = await getActiveTab();
      if (!tab || !isInjectable(tab.url)) throw new Error('No injectable tab active');

      const [extractResult] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractContentInPage,
        args: [msg.selector],
      });
      const { blocks, images: imageRefs, error } = extractResult.result;
      if (error) throw new Error(error);

      const [imgResult] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: downloadImagesInPage,
        args: [imageRefs],
      });
      const images = imgResult.result;

      const title = deriveTitle(blocks, tab.title, msg.selector);
      const id = generateId();
      const item = {
        id,
        sourceUrl: tab.url,
        selector: msg.selector,
        extractedAt: new Date().toISOString(),
        title,
        blocks,
        images,
        previewText: derivePreviewText(blocks),
      };
      items.set(id, item);
      return { ok: true, item: toSummary(item) };
    }

    case 'PICKER_START': {
      const tab = await getActiveTab();
      if (!tab || !isInjectable(tab.url)) throw new Error('No injectable tab active');
      pickerTabId = tab.id;
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content/pickerContent.js'],
      });
      return { ok: true };
    }

    case 'PICKER_STOP': {
      const tab = await getActiveTab();
      pickerTabId = null;
      if (tab && isInjectable(tab.url)) {
        await chrome.tabs.sendMessage(tab.id, { type: 'PICKER_DEACTIVATE' }).catch(() => {});
      }
      return { ok: true };
    }

    case 'GET_ITEMS':
      return { ok: true, items: Array.from(items.values()).map(toSummary) };

    case 'GET_FULL_ITEMS': {
      const idSet = new Set(msg.ids);
      return { ok: true, items: Array.from(items.values()).filter((item) => idSet.has(item.id)) };
    }

    case 'REMOVE_ITEM':
      items.delete(msg.id);
      return { ok: true };

    default:
      throw new Error('Unknown message type: ' + msg.type);
  }
}
