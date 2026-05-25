import { useMemo, useState } from 'react';
import type { Guest, Table } from '../types';
import type { Assignment } from '../store';

interface Props {
  table: Table;
  seatIndex: number;
  guests: Guest[];
  assignmentByGuest: Map<string, Assignment>;
  onAssign: (guestId: string) => void;
  onUnassign: () => void;
  onClose: () => void;
}

export default function SeatPicker({
  table,
  seatIndex,
  guests,
  assignmentByGuest,
  onAssign,
  onUnassign,
  onClose,
}: Props) {
  const [query, setQuery] = useState('');
  const currentGuestId = table.seats[seatIndex];
  const currentGuest = guests.find((g) => g.id === currentGuestId) ?? null;

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guests
      .filter((g) => g.id !== currentGuestId)
      .filter((g) => (q ? g.name.toLowerCase().includes(q) : true))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [guests, query, currentGuestId]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>
            {table.name} — Place {seatIndex + 1}
          </h3>
          <button type="button" className="x" onClick={onClose}>
            ×
          </button>
        </div>

        {currentGuest && (
          <div className="current">
            <span>
              Occupée par <strong>{currentGuest.name}</strong>
            </span>
            <button type="button" className="btn danger" onClick={onUnassign}>
              Retirer
            </button>
          </div>
        )}

        <input
          autoFocus
          type="search"
          placeholder="Rechercher un invité…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <ul className="pick-list">
          {list.length === 0 && <li className="empty">Aucun invité.</li>}
          {list.map((g) => {
            const at = assignmentByGuest.get(g.id);
            return (
              <li key={g.id}>
                <button
                  type="button"
                  className="pick"
                  onClick={() => onAssign(g.id)}
                >
                  <span>{g.name}</span>
                  {at && (
                    <span className="moved" title={`Déjà à ${at.tableName}`}>
                      déplacer depuis {at.tableName}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
