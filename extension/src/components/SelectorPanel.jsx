import { useApp } from '../context/AppContext';

export default function SelectorPanel() {
  const { state, dispatch } = useApp();

  async function togglePicker() {
    if (!state.tabReady) return;
    try {
      if (state.pickerActive) {
        await chrome.runtime.sendMessage({ type: 'PICKER_STOP' });
        dispatch({ type: 'PICKER_STOP' });
      } else {
        dispatch({ type: 'PICKER_START' });
        await chrome.runtime.sendMessage({ type: 'PICKER_START' });
      }
    } catch (err) {
      dispatch({ type: 'EXTRACT_ERROR', error: err.message });
      dispatch({ type: 'PICKER_STOP' });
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
          disabled={!state.tabReady}
        />
        <button type="button" onClick={togglePicker} disabled={!state.tabReady}>
          {state.pickerActive ? 'Cancel picking' : 'Pick element'}
        </button>
      </div>
      {state.pickerActive && (
        <p className="picker-hint">
          Click an element in the page to select it. Press Esc to cancel.
        </p>
      )}
    </div>
  );
}
