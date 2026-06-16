import { useApp } from '../context/AppContext';
import { post } from '../api/http';

export default function ExtractButton() {
  const { state, dispatch } = useApp();

  const disabled = !state.browserOpen || !state.selectorInput.trim() || state.loading.extracting;

  async function handleExtract() {
    dispatch({ type: 'EXTRACT_START' });
    try {
      const data = await post('/api/extract', { selector: state.selectorInput.trim() });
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
