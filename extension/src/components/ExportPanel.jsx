import { Packer } from 'docx';
import { useApp } from '../context/AppContext';
import { buildCombinedDoc, buildSeparateDocs } from '../docx/buildDocument';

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
  while (used.has(name)) { name = `${base} (${counter})`; counter++; }
  used.add(name);
  return name;
}

async function saveBlob(filename, blob) {
  if ('showSaveFilePicker' in window) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description: 'Word Document', accept: { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export default function ExportPanel() {
  const { state, dispatch } = useApp();

  const disabled = state.selectedItemIds.size === 0 || state.loading.exporting;

  async function handleExport() {
    dispatch({ type: 'EXPORT_START' });
    try {
      const data = await chrome.runtime.sendMessage({
        type: 'GET_FULL_ITEMS',
        ids: Array.from(state.selectedItemIds),
      });
      if (!data.ok) throw new Error(data.error);
      const { items } = data;

      if (state.exportMode === 'combined') {
        const doc = buildCombinedDoc(items);
        const blob = await Packer.toBlob(doc);
        const title = items.length === 1
          ? sanitizeFilename(items[0].title)
          : `Combined export (${items.length} items)`;
        await saveBlob(`${title}.docx`, blob);
      } else {
        const used = new Set();
        for (const { item, document } of buildSeparateDocs(items)) {
          const blob = await Packer.toBlob(document);
          const name = uniqueFilename(sanitizeFilename(item.title), used);
          await saveBlob(`${name}.docx`, blob);
        }
      }

      dispatch({ type: 'EXPORT_SUCCESS' });
    } catch (err) {
      dispatch({ type: 'EXPORT_ERROR', error: err.message });
    }
  }

  return (
    <div className="export-panel">
      <label>
        <input type="radio" name="exportMode" value="combined"
          checked={state.exportMode === 'combined'}
          onChange={() => dispatch({ type: 'SET_EXPORT_MODE', mode: 'combined' })} />
        Combine into one .docx
      </label>
      <label>
        <input type="radio" name="exportMode" value="separate"
          checked={state.exportMode === 'separate'}
          onChange={() => dispatch({ type: 'SET_EXPORT_MODE', mode: 'separate' })} />
        Export as separate .docx files
      </label>
      <button type="button" onClick={handleExport} disabled={disabled}>
        {state.loading.exporting ? 'Exporting…' : 'Export selected'}
      </button>
    </div>
  );
}
