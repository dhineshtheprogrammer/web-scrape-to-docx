import { useApp } from '../context/AppContext';
import { post } from '../api/http';

export default function UrlBar() {
  const { state, dispatch } = useApp();

  async function handleOpen() {
    if (!state.urlInput.trim()) return;
    dispatch({ type: 'OPEN_BROWSER_START' });
    try {
      const data = await post('/api/session/open', { url: state.urlInput.trim() });
      dispatch({ type: 'OPEN_BROWSER_SUCCESS', currentUrl: data.currentUrl });
    } catch (err) {
      dispatch({ type: 'OPEN_BROWSER_ERROR', error: err.message });
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') handleOpen();
  }

  return (
    <div className="url-bar">
      <span className={`status-dot ${state.browserOpen ? 'open' : 'closed'}`} />
      <input
        type="text"
        placeholder="https://example.com/article"
        value={state.urlInput}
        onChange={(e) => dispatch({ type: 'SET_URL_INPUT', value: e.target.value })}
        onKeyDown={handleKeyDown}
      />
      <button type="button" onClick={handleOpen} disabled={state.loading.opening}>
        {state.loading.opening ? 'Opening…' : 'Open'}
      </button>
      {state.currentUrl && <span className="current-url">{state.currentUrl}</span>}
    </div>
  );
}
