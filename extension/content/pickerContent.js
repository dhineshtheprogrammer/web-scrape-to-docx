(function () {
  if (window.__scraperPickerActive) return;
  window.__scraperPickerActive = true;

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;border:2px solid #4f8cff;background:rgba(79,140,255,0.15);box-sizing:border-box;display:none;';
  document.body.appendChild(overlay);

  const label = document.createElement('div');
  label.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;background:#1f2937;color:#fff;font:12px monospace;padding:2px 6px;border-radius:4px;max-width:80vw;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;display:none;';
  document.body.appendChild(label);

  function computeSelector(el) {
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && node !== document.documentElement) {
      if (node.id) { parts.unshift('#' + CSS.escape(node.id)); break; }
      let part = node.tagName.toLowerCase();
      Array.from(node.classList).slice(0, 3).forEach((c) => { part += '.' + CSS.escape(c); });
      const parent = node.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
        if (siblings.length > 1) part += ':nth-of-type(' + (siblings.indexOf(node) + 1) + ')';
      }
      parts.unshift(part);
      node = parent;
    }
    return parts.join(' > ');
  }

  function updateOverlay(el) {
    const rect = el.getBoundingClientRect();
    overlay.style.display = 'block';
    overlay.style.top = rect.top + 'px';
    overlay.style.left = rect.left + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';
    label.textContent = computeSelector(el);
    label.style.display = 'block';
    const top = rect.top > 24 ? rect.top - 22 : rect.bottom + 4;
    label.style.top = Math.max(0, top) + 'px';
    label.style.left = Math.max(0, rect.left) + 'px';
  }

  function cleanup() {
    document.removeEventListener('mouseover', onMouseOver, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKeyDown, true);
    overlay.remove();
    label.remove();
    window.__scraperPickerActive = false;
    window.__scraperPickerCleanup = null;
  }

  function onMouseOver(e) {
    if (e.target === overlay || e.target === label) return;
    updateOverlay(e.target);
  }

  function onClick(e) {
    if (e.target === overlay || e.target === label) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const selector = computeSelector(e.target);
    cleanup();
    chrome.runtime.sendMessage({ type: 'PICKER_SELECTED', selector });
  }

  function onKeyDown(e) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    cleanup();
    chrome.runtime.sendMessage({ type: 'PICKER_CANCELLED' });
  }

  document.addEventListener('mouseover', onMouseOver, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKeyDown, true);
  window.__scraperPickerCleanup = cleanup;

  // Listen for deactivation from background
  chrome.runtime.onMessage.addListener(function onMsg(msg) {
    if (msg.type === 'PICKER_DEACTIVATE') {
      cleanup();
      chrome.runtime.onMessage.removeListener(onMsg);
    }
  });
})();
