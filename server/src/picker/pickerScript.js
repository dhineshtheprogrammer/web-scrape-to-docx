// These functions are serialized and injected into the page via page.evaluate().
// Each must be fully self-contained: no references to anything outside its own body,
// other than the __reportPickedSelector / __reportPickerCancelled bindings exposed
// by pickerController.

function activatePicker() {
  if (window.__scraperPickerActive) return;
  window.__scraperPickerActive = true;

  const overlay = document.createElement('div');
  overlay.style.position = 'fixed';
  overlay.style.pointerEvents = 'none';
  overlay.style.zIndex = '2147483647';
  overlay.style.border = '2px solid #4f8cff';
  overlay.style.background = 'rgba(79, 140, 255, 0.15)';
  overlay.style.boxSizing = 'border-box';
  overlay.style.display = 'none';
  document.body.appendChild(overlay);

  const label = document.createElement('div');
  label.style.position = 'fixed';
  label.style.pointerEvents = 'none';
  label.style.zIndex = '2147483647';
  label.style.background = '#1f2937';
  label.style.color = '#fff';
  label.style.font = '12px monospace';
  label.style.padding = '2px 6px';
  label.style.borderRadius = '4px';
  label.style.maxWidth = '80vw';
  label.style.overflow = 'hidden';
  label.style.whiteSpace = 'nowrap';
  label.style.textOverflow = 'ellipsis';
  label.style.display = 'none';
  document.body.appendChild(label);

  function computeSelector(el) {
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && node !== document.documentElement) {
      if (node.id) {
        parts.unshift('#' + CSS.escape(node.id));
        break;
      }
      let part = node.tagName.toLowerCase();
      const classes = Array.from(node.classList).slice(0, 3);
      for (const c of classes) {
        part += '.' + CSS.escape(c);
      }
      const parent = node.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
        if (siblings.length > 1) {
          part += ':nth-of-type(' + (siblings.indexOf(node) + 1) + ')';
        }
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
    if (window.__reportPickedSelector) window.__reportPickedSelector(selector);
  }

  function onKeyDown(e) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    cleanup();
    if (window.__reportPickerCancelled) window.__reportPickerCancelled();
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

  document.addEventListener('mouseover', onMouseOver, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKeyDown, true);

  window.__scraperPickerCleanup = cleanup;
}

function deactivatePicker() {
  if (window.__scraperPickerCleanup) window.__scraperPickerCleanup();
}

module.exports = { activatePicker, deactivatePicker };
