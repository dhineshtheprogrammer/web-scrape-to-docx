import { useApp } from '../context/AppContext';
import { post } from '../api/http';

async function saveBuffer(filename, base64, mimeType) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const blob = new Blob([bytes], { type: mimeType });

  if ('showSaveFilePicker' in window) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description: 'Word Document', accept: { [mimeType]: ['.docx'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
    } catch (err) {
      if (err.name === 'AbortError') return;
      throw err;
    }
  } else {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}

export default function ExportPanel() {
  const { state, dispatch } = useApp();

  const disabled = state.selectedItemIds.size === 0 || state.loading.exporting;

  async function handleExport() {
    dispatch({ type: 'EXPORT_START' });
    try {
      const data = await post('/api/export', {
        mode: state.exportMode,
        itemIds: Array.from(state.selectedItemIds),
      });
      const mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      for (const file of data.files) {
        await saveBuffer(file.filename, file.dataBase64, mimeType);
      }
      dispatch({ type: 'EXPORT_SUCCESS' });
    } catch (err) {
      dispatch({ type: 'EXPORT_ERROR', error: err.message });
    }
  }

  return (
    <div className="export-panel">
      <label>
        <input
          type="radio"
          name="exportMode"
          value="combined"
          checked={state.exportMode === 'combined'}
          onChange={() => dispatch({ type: 'SET_EXPORT_MODE', mode: 'combined' })}
        />
        Combine into one .docx
      </label>
      <label>
        <input
          type="radio"
          name="exportMode"
          value="separate"
          checked={state.exportMode === 'separate'}
          onChange={() => dispatch({ type: 'SET_EXPORT_MODE', mode: 'separate' })}
        />
        Export as separate .docx files
      </label>
      <button type="button" onClick={handleExport} disabled={disabled}>
        {state.loading.exporting ? 'Exporting…' : 'Export selected'}
      </button>
    </div>
  );
}
