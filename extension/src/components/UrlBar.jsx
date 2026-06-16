import { useApp } from '../context/AppContext';

export default function UrlBar() {
  const { state, dispatch } = useApp();

  async function handleNavigate() {
    const url = state.urlInput.trim();
    if (!url) return;
    try {
      await chrome.runtime.sendMessage({ type: 'NAVIGATE', url });
      dispatch({ type: 'SET_URL_INPUT', value: '' });
    } catch (err) {
      dispatch({ type: 'EXTRACT_ERROR', error: err.message });
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') handleNavigate();
  }

  return (
    <div className="url-bar">
      <span className={`status-dot ${state.tabReady ? 'open' : 'closed'}`} title={state.tabReady ? 'Tab ready' : 'Navigate to an http/https page'} />
      <input
        type="text"
        placeholder="Navigate to URL…"
        value={state.urlInput}
        onChange={(e) => dispatch({ type: 'SET_URL_INPUT', value: e.target.value })}
        onKeyDown={handleKeyDown}
      />
      <button type="button" onClick={handleNavigate} disabled={!state.urlInput.trim()}>
        Go
      </button>
      {state.currentUrl && <span className="current-url">{state.currentUrl}</span>}
    </div>
  );
}
