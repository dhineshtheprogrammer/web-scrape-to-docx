import { useApp } from '../context/AppContext';

export default function ExtractButton() {
  const { state, dispatch } = useApp();

  const disabled = !state.tabReady || !state.selectorInput.trim() || state.loading.extracting;

  async function handleExtract() {
    dispatch({ type: 'EXTRACT_START' });
    try {
      const data = await chrome.runtime.sendMessage({
        type: 'EXTRACT',
        selector: state.selectorInput.trim(),
      });
      if (!data.ok) throw new Error(data.error);
      dispatch({ type: 'EXTRACT_SUCCESS', item: data.item });
    } catch (err) {
      dispatch({ type: 'EXTRACT_ERROR', error: err.message });
    }
  }

  return (
    <button type="button" className="extract-button" onClick={handleExtract} disabled={disabled}>
      {state.loading.extracting ? 'Extracting…' : 'Extract'}
    </button>
  );
}
