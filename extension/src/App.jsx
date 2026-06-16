import { useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import UrlBar from './components/UrlBar';
import SelectorPanel from './components/SelectorPanel';
import ExtractButton from './components/ExtractButton';
import SessionList from './components/SessionList';
import ExportPanel from './components/ExportPanel';
import './App.css';

function AppShell() {
  const { state, dispatch } = useApp();

  useEffect(() => {
    // Long-lived port for push events from background (picker results, tab changes)
    const port = chrome.runtime.connect({ name: 'sidepanel' });
    port.onMessage.addListener((msg) => {
      if (msg.type === 'PICKER_SELECTED') dispatch({ type: 'PICKER_SELECTOR_RECEIVED', selector: msg.selector });
      if (msg.type === 'PICKER_CANCELLED') dispatch({ type: 'PICKER_STOP' });
      if (msg.type === 'TAB_UPDATED') dispatch({ type: 'TAB_UPDATED', url: msg.url, injectable: msg.injectable });
    });

    // Sync initial state from background
    chrome.runtime.sendMessage({ type: 'GET_STATUS' })
      .then((data) => { if (data?.ok) dispatch({ type: 'TAB_READY', url: data.tabUrl, injectable: data.injectable }); })
      .catch(() => {});

    chrome.runtime.sendMessage({ type: 'GET_ITEMS' })
      .then((data) => { if (data?.ok) dispatch({ type: 'SET_ITEMS', items: data.items }); })
      .catch(() => {});

    return () => port.disconnect();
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
          <button type="button" onClick={() => dispatch({ type: 'CLEAR_NOTICE' })} aria-label="Dismiss">×</button>
        </div>
      )}

      {state.error && (
        <div className="error-banner">
          <span>{state.error}</span>
          <button type="button" onClick={() => dispatch({ type: 'CLEAR_ERROR' })} aria-label="Dismiss">×</button>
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
