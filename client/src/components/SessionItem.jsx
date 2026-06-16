import { useApp } from '../context/AppContext';
import { del } from '../api/http';

export default function SessionItem({ item }) {
  const { state, dispatch } = useApp();

  async function handleRemove() {
    try {
      await del(`/api/session/items/${item.id}`);
      dispatch({ type: 'REMOVE_ITEM', id: item.id });
    } catch (err) {
      dispatch({ type: 'EXTRACT_ERROR', error: err.message });
    }
  }

  return (
    <li className="session-item">
      <input
        type="checkbox"
        checked={state.selectedItemIds.has(item.id)}
        onChange={() => dispatch({ type: 'TOGGLE_ITEM_SELECTION', id: item.id })}
      />
      <div className="session-item-body">
        <strong>{item.title}</strong>
        <div className="session-item-meta">
          <span>{item.sourceUrl}</span>
          <span className="selector-tag">{item.selector}</span>
          <span>{item.blockCount} blocks</span>
          <span>{item.imageCount} images</span>
        </div>
        {item.previewText && <p className="preview-text">{item.previewText}</p>}
      </div>
      <button type="button" onClick={handleRemove}>
        Remove
      </button>
    </li>
  );
}
