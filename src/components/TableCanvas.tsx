import { useMemo, useState, type CSSProperties } from 'react';
import type { Guest, Table } from '../types';
import { seatLayout } from '../geometry';

const STAGE = 460;

interface Props {
  table: Table;
  guests: Guest[];
  onSeatClick: (seatIndex: number) => void;
  onDropGuest: (seatIndex: number, guestId: string) => void;
  onSwapWithTable: (fromTableId: string, fromSeatIdx: number, toSeatIdx: number) => void;
}

export default function TableCanvas({
  table,
  guests,
  onSeatClick,
  onDropGuest,
  onSwapWithTable,
}: Props) {
  const [dragGuestOver, setDragGuestOver] = useState<number | null>(null);
  const [dragSeatFrom, setDragSeatFrom] = useState<number | null>(null);
  const [dragSeatOver, setDragSeatOver] = useState<number | null>(null);

  const nameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const g of guests) m.set(g.id, g.name);
    return m;
  }, [guests]);

  const { table: box, seats, seatScale } = useMemo(
    () => seatLayout(table.shape, table.seatCount, STAGE, table.vertical, table.endsPerSide),
    [table.shape, table.seatCount, table.vertical, table.endsPerSide],
  );

  // Aperçu de l'échange (swap) pendant un drag intra-table : SEULES les deux
  // places concernées changent, le reste de la table ne bouge pas.
  const previewSeats = useMemo<(string | null)[]>(() => {
    if (dragSeatFrom === null || dragSeatOver === null || dragSeatFrom === dragSeatOver) {
      return table.seats;
    }
    const next = [...table.seats];
    const tmp = next[dragSeatFrom];
    next[dragSeatFrom] = next[dragSeatOver];
    next[dragSeatOver] = tmp;
    return next;
  }, [table.seats, dragSeatFrom, dragSeatOver]);

  const isSeatDragging = dragSeatFrom !== null;

  const tableStyle =
    box.shape === 'round'
      ? {
          width: box.d,
          height: box.d,
          left: box.cx - (box.d ?? 0) / 2,
          top: box.cy - (box.d ?? 0) / 2,
          borderRadius: '50%',
        }
      : {
          width: box.w,
          height: box.h,
          left: box.cx - (box.w ?? 0) / 2,
          top: box.cy - (box.h ?? 0) / 2,
          borderRadius: 16,
        };

  return (
    <div
      className="stage"
      style={{ width: STAGE, height: STAGE, '--seat-scale': seatScale } as CSSProperties}
    >
      <div className="table-shape" style={tableStyle}>
        <span className="table-shape-name">{table.name}</span>
        {table.subtitle && (
          <span className="table-shape-subtitle">{table.subtitle}</span>
        )}
      </div>

      {seats.map((s, i) => {
        const gid = previewSeats[i];
        const occupied = !!gid;
        const label = gid ? nameById.get(gid) ?? '(inconnu)' : `${i + 1}`;
        const isDropTarget = isSeatDragging ? dragSeatOver === i : dragGuestOver === i;

        return (
          <button
            key={i}
            type="button"
            draggable
            className={
              'seat' +
              (occupied ? ' occupied' : '') +
              (isDropTarget ? ' drag-over' : '')
            }
            style={{ left: s.x, top: s.y }}
            title={occupied ? label : `Place ${i + 1} — cliquer pour assigner`}
            onClick={() => {
              if (!isSeatDragging) onSeatClick(i);
            }}
            // ── Drag source (seat reorder / swap) ─────────────────
            onDragStart={(e) => {
              e.dataTransfer.setData('application/tablator-seat', String(i));
              e.dataTransfer.setData('application/tablator-table', table.id);
              if (gid) e.dataTransfer.setData('text/plain', gid);
              e.dataTransfer.effectAllowed = 'move';
              setDragSeatFrom(i);
            }}
            onDragEnd={() => {
              setDragSeatFrom(null);
              setDragSeatOver(null);
            }}
            // ── Drop target ────────────────────────────────────────
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (e.dataTransfer.types.includes('application/tablator-seat')) {
                if (isSeatDragging) {
                  // Intra-table : prévisualisation du décalage
                  if (dragSeatFrom !== i) setDragSeatOver(i);
                } else {
                  // Inter-table : surlignage comme un drop d'invité
                  setDragGuestOver(i);
                }
              } else {
                setDragGuestOver(i);
              }
            }}
            onDragLeave={() => {
              setDragGuestOver((c) => (c === i ? null : c));
              setDragSeatOver((c) => (c === i ? null : c));
            }}
            onDrop={(e) => {
              e.preventDefault();
              const seatIdx = e.dataTransfer.getData('application/tablator-seat');
              const sourceTableId = e.dataTransfer.getData('application/tablator-table');
              if (seatIdx !== '') {
                const from = parseInt(seatIdx, 10);
                // Échange dans tous les cas (intra ou inter-table) : seules les
                // deux places concernées changent, rien d'autre ne se décale.
                if (sourceTableId !== table.id || from !== i) {
                  onSwapWithTable(sourceTableId, from, i);
                }
                setDragSeatFrom(null);
                setDragSeatOver(null);
              } else {
                setDragGuestOver(null);
                const guestId = e.dataTransfer.getData('text/plain');
                if (guestId) onDropGuest(i, guestId);
              }
            }}
          >
            {occupied ? (
              <span className="seat-name">{label}</span>
            ) : (
              <span className="seat-num">{label}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
