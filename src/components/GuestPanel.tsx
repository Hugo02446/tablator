import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { Guest } from '../types';
import type { Assignment } from '../store';

interface Props {
  guests: Guest[];
  assignmentByGuest: Map<string, Assignment>;
  onAddGuest: (name: string) => void;
  onAddBulk: (text: string) => void;
  onRenameGuest: (id: string, name: string) => void;
  onRemoveGuest: (id: string) => void;
}

export default function GuestPanel({
  guests,
  assignmentByGuest,
  onAddGuest,
  onAddBulk,
  onRenameGuest,
  onRemoveGuest,
}: Props) {
  const [single, setSingle] = useState('');
  const [bulk, setBulk] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const [query, setQuery] = useState('');
  const [hidePlaced, setHidePlaced] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const editRef = useRef<HTMLInputElement>(null);

  const startEdit = (g: Guest) => {
    setEditingId(g.id);
    setEditValue(g.name);
  };

  const commitEdit = (id: string) => {
    const trimmed = editValue.trim();
    if (trimmed) onRenameGuest(id, trimmed);
    setEditingId(null);
  };

  const cancelEdit = () => setEditingId(null);

  const handleEditKey = (e: KeyboardEvent, id: string) => {
    if (e.key === 'Enter') { e.preventDefault(); commitEdit(id); }
    if (e.key === 'Escape') cancelEdit();
  };

  const placedCount = guests.filter((g) => assignmentByGuest.has(g.id)).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guests
      .filter((g) => (q ? g.name.toLowerCase().includes(q) : true))
      .filter((g) => (hidePlaced ? !assignmentByGuest.has(g.id) : true))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [guests, query, hidePlaced, assignmentByGuest]);

  const submitSingle = (e: FormEvent) => {
    e.preventDefault();
    onAddGuest(single);
    setSingle('');
  };

  const submitBulk = () => {
    onAddBulk(bulk);
    setBulk('');
    setShowBulk(false);
  };

  return (
    <aside className="panel guests">
      <div className="panel-head">
        <h2>Invités</h2>
        <span className="badge">
          {placedCount}/{guests.length} placés
        </span>
      </div>

      <form className="row" onSubmit={submitSingle}>
        <input
          type="text"
          placeholder="Ajouter un invité…"
          value={single}
          onChange={(e) => setSingle(e.target.value)}
        />
        <button type="submit" className="btn">
          Ajouter
        </button>
      </form>

      <button
        type="button"
        className="btn ghost full"
        onClick={() => setShowBulk((v) => !v)}
      >
        {showBulk ? '▾ Masquer l’ajout en bloc' : '▸ Ajouter une liste (en bloc)'}
      </button>
      {showBulk && (
        <div className="bulk">
          <textarea
            rows={6}
            placeholder={'Un nom par ligne…\nMarie Dupont\nJean Martin'}
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
          />
          <button type="button" className="btn full" onClick={submitBulk}>
            Ajouter ces noms
          </button>
        </div>
      )}

      <div className="row">
        <input
          type="search"
          placeholder="Rechercher…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <label className="checkline">
        <input
          type="checkbox"
          checked={hidePlaced}
          onChange={(e) => setHidePlaced(e.target.checked)}
        />
        Masquer les invités déjà placés
      </label>

      <ul className="guest-list">
        {filtered.length === 0 && (
          <li className="empty">Aucun invité.</li>
        )}
        {filtered.map((g) => {
          const at = assignmentByGuest.get(g.id);
          const isEditing = editingId === g.id;
          return (
            <li
              key={g.id}
              className={(at ? 'placed' : '') + (isEditing ? ' editing' : '')}
              draggable={!isEditing}
              onDragStart={isEditing ? undefined : (e) => {
                e.dataTransfer.setData('text/plain', g.id);
                e.dataTransfer.effectAllowed = 'move';
              }}
              title={isEditing ? undefined : (at ? `Placé à ${at.tableName}` : 'Glisser sur une chaise')}
            >
              <span className="grip">⠿</span>
              {isEditing ? (
                <input
                  ref={editRef}
                  className="gname-edit"
                  value={editValue}
                  autoFocus
                  onChange={(e) => setEditValue(e.target.value)}
                  onBlur={() => commitEdit(g.id)}
                  onKeyDown={(e) => handleEditKey(e, g.id)}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <span
                  className="gname"
                  title="Cliquer pour modifier"
                  onClick={() => startEdit(g)}
                >
                  {g.name}
                </span>
              )}
              {at && !isEditing && (
                <span className="check" title={`Placé à ${at.tableName}`}>
                  ✓ {at.tableName}
                </span>
              )}
              <button
                type="button"
                className="x"
                title="Supprimer cet invité"
                onClick={() => onRemoveGuest(g.id)}
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
