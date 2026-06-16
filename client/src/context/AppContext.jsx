import { createContext, useContext, useReducer } from 'react';

const AppContext = createContext(null);

const initialState = {
  browserOpen: false,
  currentUrl: null,
  urlInput: '',
  selectorInput: '',
  pickerActive: false,
  items: [],
  selectedItemIds: new Set(),
  exportMode: 'combined',
  loading: { opening: false, extracting: false, exporting: false },
  error: null,
  notice: null,
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_URL_INPUT':
      return { ...state, urlInput: action.value };

    case 'OPEN_BROWSER_START':
      return { ...state, loading: { ...state.loading, opening: true }, error: null };
    case 'OPEN_BROWSER_SUCCESS':
      return {
        ...state,
        loading: { ...state.loading, opening: false },
        browserOpen: true,
        currentUrl: action.currentUrl,
        notice: null,
      };
    case 'OPEN_BROWSER_ERROR':
      return { ...state, loading: { ...state.loading, opening: false }, error: action.error };

    case 'BROWSER_CLOSED':
      return {
        ...state,
        browserOpen: false,
        currentUrl: null,
        pickerActive: false,
        notice: 'The browser window was closed. Click "Open" to start a new session.',
      };

    case 'SET_SELECTOR_INPUT':
      return { ...state, selectorInput: action.value };

    case 'PICKER_START':
      return { ...state, pickerActive: true, error: null };
    case 'PICKER_STOP':
      return { ...state, pickerActive: false };
    case 'PICKER_SELECTOR_RECEIVED':
      return { ...state, pickerActive: false, selectorInput: action.selector };

    case 'EXTRACT_START':
      return { ...state, loading: { ...state.loading, extracting: true }, error: null };
    case 'EXTRACT_SUCCESS':
      return {
        ...state,
        loading: { ...state.loading, extracting: false },
        items: [...state.items, action.item],
      };
    case 'EXTRACT_ERROR':
      return { ...state, loading: { ...state.loading, extracting: false }, error: action.error };

    case 'SET_ITEMS':
      return { ...state, items: action.items };

    case 'REMOVE_ITEM': {
      const selectedItemIds = new Set(state.selectedItemIds);
      selectedItemIds.delete(action.id);
      return {
        ...state,
        items: state.items.filter((item) => item.id !== action.id),
        selectedItemIds,
      };
    }

    case 'TOGGLE_ITEM_SELECTION': {
      const selectedItemIds = new Set(state.selectedItemIds);
      if (selectedItemIds.has(action.id)) {
        selectedItemIds.delete(action.id);
      } else {
        selectedItemIds.add(action.id);
      }
      return { ...state, selectedItemIds };
    }

    case 'SET_EXPORT_MODE':
      return { ...state, exportMode: action.mode };

    case 'EXPORT_START':
      return { ...state, loading: { ...state.loading, exporting: true }, error: null };
    case 'EXPORT_SUCCESS':
      return { ...state, loading: { ...state.loading, exporting: false } };
    case 'EXPORT_ERROR':
      return { ...state, loading: { ...state.loading, exporting: false }, error: action.error };

    case 'CLEAR_ERROR':
      return { ...state, error: null };
    case 'CLEAR_NOTICE':
      return { ...state, notice: null };

    case 'SELECT_ALL_ITEMS':
      return { ...state, selectedItemIds: new Set(state.items.map((item) => item.id)) };
    case 'CLEAR_SELECTION':
      return { ...state, selectedItemIds: new Set() };

    default:
      return state;
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  return <AppContext.Provider value={{ state, dispatch }}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within an AppProvider');
  return ctx;
}
