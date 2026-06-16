import { useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { socket } from './api/socket';
import { get } from './api/http';
import UrlBar from './components/UrlBar';
import SelectorPanel from './components/SelectorPanel';
import ExtractButton from './components/ExtractButton';
import SessionList from './components/SessionList';
import ExportPanel from './components/ExportPanel';
import './App.css';

function AppShell() {
  const { state, dispatch } = useApp();

  useEffect(() => {
    function onPickerSelected({ selector }) {
      dispatch({ type: 'PICKER_SELECTOR_RECEIVED', selector });
    }
    function onPickerCancelled() {
      dispatch({ type: 'PICKER_STOP' });
    }
    function onBrowserClosed() {
      dispatch({ type: 'BROWSER_CLOSED' });
    }

    socket.on('picker:selected', onPickerSelected);
    socket.on('picker:cancelled', onPickerCancelled);
    socket.on('browser:closed', onBrowserClosed);

    return () => {
      socket.off('picker:selected', onPickerSelected);
      socket.off('picker:cancelled', onPickerCancelled);
      socket.off('browser:closed', onBrowserClosed);
    };
  }, [dispatch]);

  useEffect(() => {
    (async () => {
      try {
        const data = await get('/api/session/status');
        if (data.open) {
          dispatch({ type: 'OPEN_BROWSER_SUCCESS', currentUrl: data.currentUrl });
        }
      } catch {
        // server not reachable yet; ignore
      }

      try {
        const data = await get('/api/session/items');
        dispatch({ type: 'SET_ITEMS', items: data.items });
      } catch {
        // server not reachable yet; ignore
      }
    })();
  }, [dispatch]);

  return (
    <div className="app">
      <h1>Web Scraper → DOCX</h1>

      <section className="panel">
        <UrlBar />
        <SelectorPanel />
        <ExtractButton />
      </section>

      {state.notice && (
        <div className="notice-banner">
          <span>{state.notice}</span>
          <button type="button" onClick={() => dispatch({ type: 'CLEAR_NOTICE' })} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}

      {state.error && (
        <div className="error-banner">
          <span>{state.error}</span>
          <button type="button" onClick={() => dispatch({ type: 'CLEAR_ERROR' })} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}

      <section className="panel">
        <SessionList />
      </section>

      <section className="panel">
        <ExportPanel />
      </section>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
