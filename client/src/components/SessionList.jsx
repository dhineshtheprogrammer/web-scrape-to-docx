import { useApp } from '../context/AppContext';
import SessionItem from './SessionItem';

export default function SessionList() {
  const { state, dispatch } = useApp();

  if (state.items.length === 0) {
    return <p className="empty-state">No extractions yet.</p>;
  }

  return (
    <>
      <div className="session-list-header">
        <span>
          {state.items.length} extraction{state.items.length === 1 ? '' : 's'} ·{' '}
          {state.selectedItemIds.size} selected
        </span>
        <div className="session-list-actions">
          <button type="button" onClick={() => dispatch({ type: 'SELECT_ALL_ITEMS' })}>
            Select all
          </button>
          <button type="button" onClick={() => dispatch({ type: 'CLEAR_SELECTION' })}>
            Clear selection
          </button>
        </div>
      </div>
      <ul className="session-list">
        {state.items.map((item) => (
          <SessionItem key={item.id} item={item} />
        ))}
      </ul>
    </>
  );
}
