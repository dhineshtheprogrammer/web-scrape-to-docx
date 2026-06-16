import { useApp } from '../context/AppContext';
import { post } from '../api/http';

export default function SelectorPanel() {
  const { state, dispatch } = useApp();

  async function togglePicker() {
    if (!state.browserOpen) return;
    try {
      if (state.pickerActive) {
        await post('/api/picker/stop');
        dispatch({ type: 'PICKER_STOP' });
      } else {
        dispatch({ type: 'PICKER_START' });
        await post('/api/picker/start');
      }
    } catch (err) {
      dispatch({ type: 'EXTRACT_ERROR', error: err.message });
    }
  }

  return (
    <div className="selector-panel">
      <div className="selector-row">
        <input
          type="text"
          placeholder="CSS selector, e.g. #main-content or .article-body"
          value={state.selectorInput}
          onChange={(e) => dispatch({ type: 'SET_SELECTOR_INPUT', value: e.target.value })}
          disabled={!state.browserOpen}
        />
        <button type="button" onClick={togglePicker} disabled={!state.browserOpen}>
          {state.pickerActive ? 'Cancel picking' : 'Pick element'}
        </button>
      </div>
      {state.pickerActive && (
        <p className="picker-hint">
          Hover and click an element in the browser window to select it. Press Esc to cancel.
        </p>
      )}
    </div>
  );
}
