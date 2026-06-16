// This function is serialized and injected into the page via page.evaluate().
// It must be fully self-contained: no references to anything outside its own body.
function extractContent(selector) {
  const root = document.querySelector(selector);
  if (!root) {
    return { error: 'No element found for selector: ' + selector };
  }

  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'SVG', 'CANVAS', 'VIDEO', 'AUDIO', 'OBJECT', 'EMBED',
  ]);
  const HEADING_TAGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']);

  const images = [];
  const imageIndex = new Map();
  let imageCounter = 0;

  function tagOf(el) {
    return el.tagName ? el.tagName.toUpperCase() : '';
  }

  function isHidden(el) {
    const style = window.getComputedStyle(el);
    return style.display === 'none' || style.visibility === 'hidden';
  }

  function normalizeAlignment(value) {
    switch (value) {
      case 'center':
      case 'right':
      case 'justify':
        return value;
      case 'end':
        return 'right';
      default:
        return 'left';
    }
  }

  function rgbToHex(rgbStr) {
    const match = rgbStr && rgbStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!match) return null;
    const toHex = (n) => Number(n).toString(16).padStart(2, '0');
    return ('#' + toHex(match[1]) + toHex(match[2]) + toHex(match[3])).toUpperCase();
  }

  function getRunStyle(el) {
    const cs = window.getComputedStyle(el);
    const fontWeight = cs.fontWeight;
    const bold = fontWeight === 'bold' || parseInt(fontWeight, 10) >= 600;
    const italic = cs.fontStyle === 'italic' || cs.fontStyle === 'oblique';
    const decoration = cs.textDecorationLine || cs.textDecoration || '';
    return {
      bold,
      italic,
      underline: decoration.indexOf('underline') !== -1,
      strikethrough: decoration.indexOf('line-through') !== -1,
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
    const widthPx = el.naturalWidth || rect.width || null;
    const heightPx = el.naturalHeight || rect.height || null;
    const id = 'img-' + (imageCounter++);
    images.push({ id, absoluteUrl: url, widthPx, heightPx, alt: el.alt || '' });
    imageIndex.set(url, id);
    return id;
  }

  function isInlineLevel(el) {
    const tag = tagOf(el);
    if (tag === 'BR' || tag === 'IMG') return false;
    if (tag === 'P' || HEADING_TAGS.has(tag) || tag === 'UL' || tag === 'OL' || tag === 'TABLE' || tag === 'HR') {
      return false;
    }
    const display = window.getComputedStyle(el).display;
    return display === 'inline' || display === 'inline-block' || display === 'inline-flex' || display === 'inline-grid';
  }

  // Walks inline content, returning a flat list of { kind: 'run', ...style, text, link } and
  // { kind: 'image', imageId, alt } items. Block-level descendants are not expected here.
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

      if (tag === 'BR') {
        items.push(Object.assign({ kind: 'run', text: '\n', link }, getRunStyle(container)));
        continue;
      }
      if (tag === 'IMG') {
        const imageId = registerImage(el);
        if (imageId) items.push({ kind: 'image', imageId, alt: el.alt || '' });
        continue;
      }

      let childLink = link;
      if (tag === 'A' && el.href) childLink = el.href;

      items.push(...walkInline(el, childLink));
    }
    return items;
  }

  // Splits a flat list of run/image items into paragraph and image blocks.
  function runsToBlocks(items, alignment) {
    const blocks = [];
    let current = [];
    for (const item of items) {
      if (item.kind === 'image') {
        if (current.length > 0) {
          blocks.push({ type: 'paragraph', alignment, runs: current });
          current = [];
        }
        blocks.push({ type: 'image', imageId: item.imageId, alt: item.alt });
      } else {
        current.push(item);
      }
    }
    if (current.length > 0 || blocks.length === 0) {
      blocks.push({ type: 'paragraph', alignment, runs: current });
    }
    return blocks;
  }

  function walkListItem(li) {
    const runItems = [];
    const children = [];
    for (const child of li.childNodes) {
      if (child.nodeType === Node.ELEMENT_NODE && (tagOf(child) === 'UL' || tagOf(child) === 'OL')) {
        children.push(walkList(child));
        continue;
      }
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.nodeValue.replace(/\s+/g, ' ');
        if (text !== '') {
          runItems.push(Object.assign({ kind: 'run', text, link: undefined }, getRunStyle(li)));
        }
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const tag = tagOf(child);
      if (SKIP_TAGS.has(tag) || isHidden(child)) continue;
      if (tag === 'BR') {
        runItems.push(Object.assign({ kind: 'run', text: '\n', link: undefined }, getRunStyle(li)));
        continue;
      }
      if (tag === 'IMG') continue; // images inside list items are not supported in v1
      runItems.push(...walkInline(child, undefined));
    }
    const runs = runItems.filter((item) => item.kind === 'run');
    return { runs, children };
  }

  function walkList(listEl) {
    const ordered = tagOf(listEl) === 'OL';
    const items = [];
    for (const child of listEl.children) {
      if (tagOf(child) === 'LI') items.push(walkListItem(child));
    }
    return { type: 'list', ordered, items };
  }

  function walkTable(tableEl) {
    const rowEntries = [];
    for (const section of tableEl.children) {
      const sectionTag = tagOf(section);
      if (sectionTag === 'THEAD' || sectionTag === 'TBODY' || sectionTag === 'TFOOT') {
        for (const tr of section.children) {
          if (tagOf(tr) === 'TR') rowEntries.push({ tr, sectionTag });
        }
      } else if (sectionTag === 'TR') {
        rowEntries.push({ tr: section, sectionTag: null });
      }
    }

    const rows = rowEntries.map(({ tr, sectionTag }) => {
      const cells = [];
      let allHeader = true;
      let cellCount = 0;
      for (const cell of tr.children) {
        const cellTag = tagOf(cell);
        if (cellTag !== 'TD' && cellTag !== 'TH') continue;
        cellCount++;
        if (cellTag !== 'TH') allHeader = false;

        const colspan = parseInt(cell.getAttribute('colspan') || '1', 10);
        const rowspan = parseInt(cell.getAttribute('rowspan') || '1', 10);
        const cellBlocks = walkBlockLevel(cell);
        const cellData = {
          blocks: cellBlocks.length ? cellBlocks : [{ type: 'paragraph', alignment: 'left', runs: [] }],
        };
        if (colspan > 1) cellData.colspan = colspan;
        if (rowspan > 1) cellData.rowspan = rowspan;
        cells.push(cellData);
      }
      return { cells, isHeader: sectionTag === 'THEAD' || (cellCount > 0 && allHeader) };
    });

    return { type: 'table', rows };
  }

  function walkBlockLevel(container) {
    const blocks = [];
    let implicitItems = [];

    function flushImplicit() {
      if (implicitItems.length > 0) {
        blocks.push(...runsToBlocks(implicitItems, 'left'));
        implicitItems = [];
      }
    }

    for (const child of container.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (child.nodeValue.trim() === '') continue;
        implicitItems.push(
          Object.assign({ kind: 'run', text: child.nodeValue.replace(/\s+/g, ' '), link: undefined }, getRunStyle(container))
        );
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;

      const el = child;
      const tag = tagOf(el);
      if (SKIP_TAGS.has(tag) || isHidden(el)) continue;

      if (tag === 'P' || HEADING_TAGS.has(tag)) {
        flushImplicit();
        const alignment = normalizeAlignment(window.getComputedStyle(el).textAlign);
        const subBlocks = runsToBlocks(walkInline(el, undefined), alignment);
        if (HEADING_TAGS.has(tag)) {
          const level = parseInt(tag[1], 10);
          for (const b of subBlocks) {
            if (b.type === 'paragraph') {
              b.type = 'heading';
              b.level = level;
            }
          }
        }
        blocks.push(...subBlocks);
        continue;
      }

      if (tag === 'UL' || tag === 'OL') {
        flushImplicit();
        blocks.push(walkList(el));
        continue;
      }

      if (tag === 'TABLE') {
        flushImplicit();
        blocks.push(walkTable(el));
        continue;
      }

      if (tag === 'IMG') {
        flushImplicit();
        const imageId = registerImage(el);
        if (imageId) blocks.push({ type: 'image', imageId, alt: el.alt || '' });
        continue;
      }

      if (tag === 'BR' || tag === 'HR') {
        flushImplicit();
        continue;
      }

      if (isInlineLevel(el)) {
        implicitItems.push(...walkInline(el, undefined));
        continue;
      }

      // Generic block-level container (div, section, article, etc.)
      flushImplicit();
      const hasBlockChild = Array.from(el.children).some((c) => !isInlineLevel(c));
      if (hasBlockChild) {
        blocks.push(...walkBlockLevel(el));
      } else {
        const alignment = normalizeAlignment(window.getComputedStyle(el).textAlign);
        blocks.push(...runsToBlocks(walkInline(el, undefined), alignment));
      }
    }

    flushImplicit();
    return blocks;
  }

  const blocks = walkBlockLevel(root);

  return { blocks, images };
}

module.exports = extractContent;
