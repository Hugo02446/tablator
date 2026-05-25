import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Guest, Table } from '../types';
import type { Assignment } from '../store';
import TableCanvas from './TableCanvas';
import SeatPicker from './SeatPicker';

const FULL_STAGE = 460;

interface Props {
  tables: Table[];
  guests: Guest[];
  assignmentByGuest: Map<string, Assignment>;
  onAssign: (tableId: string, seatIndex: number, guestId: string) => void;
  onUnassign: (tableId: string, seatIndex: number) => void;
  onSwapSeats: (tableAId: string, seatAIdx: number, tableBId: string, seatBIdx: number) => void;
}

interface PickerState {
  tableId: string;
  seatIndex: number;
}

/**
 * Mesure SA PROPRE largeur (la cellule de grille qui le contient) et met le
 * canvas 460px à l'échelle pour qu'il rentre exactement. Robuste : chaque
 * fiche s'adapte indépendamment, aucune mesure globale fragile.
 */
function ScaledCanvas({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(FULL_STAGE);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = Math.min(1, width / FULL_STAGE);

  return (
    <div
      ref={ref}
      style={{ width: '100%', height: FULL_STAGE * scale, overflow: 'hidden' }}
    >
      <div
        style={{
          width: FULL_STAGE,
          height: FULL_STAGE,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        {children}
      </div>
    </div>
  );
}

export default function MultiTableView({
  tables,
  guests,
  assignmentByGuest,
  onAssign,
  onUnassign,
  onSwapSeats,
}: Props) {
  const [picker, setPicker] = useState<PickerState | null>(null);

  const pickerTable = picker
    ? (tables.find((t) => t.id === picker.tableId) ?? null)
    : null;

  return (
    <div className="multi-view">
      {tables.map((table) => {
        const seated = table.seats.filter(Boolean).length;
        return (
          <div key={table.id} className="multi-card">
            <div className="multi-card-head">
              <span className="multi-card-name">{table.name}</span>
              {table.subtitle && (
                <span className="multi-card-sub">{table.subtitle}</span>
              )}
              <span className="multi-card-meta">
                {seated}/{table.seatCount} placés
              </span>
            </div>
            <ScaledCanvas>
              <TableCanvas
                table={table}
                guests={guests}
                onSeatClick={(i) => setPicker({ tableId: table.id, seatIndex: i })}
                onDropGuest={(i, gid) => onAssign(table.id, i, gid)}
                onSwapWithTable={(fromTableId, fromSeatIdx, toSeatIdx) =>
                  onSwapSeats(fromTableId, fromSeatIdx, table.id, toSeatIdx)
                }
              />
            </ScaledCanvas>
          </div>
        );
      })}

      {picker !== null && pickerTable !== null && (
        <SeatPicker
          table={pickerTable}
          seatIndex={picker.seatIndex}
          guests={guests}
          assignmentByGuest={assignmentByGuest}
          onAssign={(gid) => {
            onAssign(picker.tableId, picker.seatIndex, gid);
            setPicker(null);
          }}
          onUnassign={() => {
            onUnassign(picker.tableId, picker.seatIndex);
            setPicker(null);
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  );
}
