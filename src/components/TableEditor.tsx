import { useState } from 'react';
import type { Guest, Shape, Table } from '../types';
import { SHAPE_LABELS } from '../types';
import type { Assignment } from '../store';
import { SHAPES } from '../store';
import TableCanvas from './TableCanvas';
import SeatPicker from './SeatPicker';

interface Props {
  table: Table;
  guests: Guest[];
  assignmentByGuest: Map<string, Assignment>;
  onRename: (name: string) => void;
  onSetSubtitle: (subtitle: string) => void;
  onSetShape: (shape: Shape) => void;
  onSetSeatCount: (n: number) => void;
  onToggleVertical: () => void;
  onSetEndsPerSide: (n: number) => void;
  onAssign: (seatIndex: number, guestId: string) => void;
  onUnassign: (seatIndex: number) => void;
  onSwapWithTable: (fromTableId: string, fromSeatIdx: number, toSeatIdx: number) => void;
  onRotate: (dir: 1 | -1) => void;
}

export default function TableEditor({
  table,
  guests,
  assignmentByGuest,
  onRename,
  onSetSubtitle,
  onSetShape,
  onSetSeatCount,
  onToggleVertical,
  onSetEndsPerSide,
  onAssign,
  onUnassign,
  onSwapWithTable,
  onRotate,
}: Props) {
  const [picker, setPicker] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);

  const seated = table.seats.filter(Boolean).length;

  const confirmSave = () => {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <section className="panel editor">
      <div className="editor-toolbar">
        <div className="table-name-stack">
          <input
            className="table-name-input"
            value={table.name}
            onChange={(e) => onRename(e.target.value)}
            aria-label="Nom de la table"
          />
          <input
            className="table-subtitle-input"
            value={table.subtitle ?? ''}
            onChange={(e) => onSetSubtitle(e.target.value)}
            placeholder="Sous-titre (optionnel)"
            aria-label="Sous-titre de la table"
          />
        </div>
        <div className="shape-switch">
          {SHAPES.map((s) => (
            <button
              key={s}
              type="button"
              className={'btn pill' + (table.shape === s ? ' active' : '')}
              onClick={() => onSetShape(s)}
            >
              {SHAPE_LABELS[s]}
            </button>
          ))}
          {table.shape === 'rectangular' && (
            <button
              type="button"
              className="btn pill"
              onClick={onToggleVertical}
              title={
                table.vertical
                  ? 'Passer en orientation horizontale'
                  : 'Passer en orientation verticale'
              }
            >
              {table.vertical ? '↔ Horizontal' : '↕ Vertical'}
            </button>
          )}
        </div>
        <div className="seat-stepper">
          <span>Places</span>
          <button
            type="button"
            className="btn"
            onClick={() => onSetSeatCount(table.seatCount - 1)}
            disabled={table.seatCount <= 1}
          >
            −
          </button>
          <input
            type="number"
            min={1}
            max={40}
            value={table.seatCount}
            onChange={(e) => onSetSeatCount(Number(e.target.value))}
          />
          <button
            type="button"
            className="btn"
            onClick={() => onSetSeatCount(table.seatCount + 1)}
            disabled={table.seatCount >= 40}
          >
            +
          </button>
        </div>
        {table.shape === 'rectangular' && (() => {
          // Valeur effective : si l'utilisateur n'a rien défini, on prend l'heuristique.
          const auto =
            table.seatCount < 6 && table.seatCount > 2 ? 0 : 1;
          const eff = table.endsPerSide ?? auto;
          const maxEnds = Math.floor(table.seatCount / 2);
          return (
            <div className="seat-stepper" title="Nombre de chaises à chaque bout (largeur de la table)">
              <span>Siège en bouts de table</span>
              <button
                type="button"
                className="btn"
                onClick={() => onSetEndsPerSide(eff - 1)}
                disabled={eff <= 0}
              >
                −
              </button>
              <span style={{ minWidth: 24, textAlign: 'center', fontWeight: 600 }}>
                {eff}
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => onSetEndsPerSide(eff + 1)}
                disabled={eff >= maxEnds}
              >
                +
              </button>
            </div>
          );
        })()}
        <button type="button" className="btn primary" onClick={confirmSave}>
          {saved ? 'Enregistré ✓' : 'Enregistrer'}
        </button>
      </div>

      <p className="editor-sub">
        {seated}/{table.seatCount} places occupées · sauvegarde automatique
      </p>

      <div className="canvas-wrap">
        <TableCanvas
          table={table}
          guests={guests}
          onSeatClick={(i) => setPicker(i)}
          onDropGuest={(i, gid) => onAssign(i, gid)}
          onSwapWithTable={onSwapWithTable}
        />
      </div>

      <div className="rotate-tool">
        <span>Décaler tout le monde d'un cran&nbsp;:</span>
        <button
          type="button"
          className="btn"
          title="Décaler dans le sens antihoraire"
          onClick={() => onRotate(-1)}
          disabled={table.seatCount < 2}
        >
          ↺
        </button>
        <button
          type="button"
          className="btn"
          title="Décaler dans le sens horaire"
          onClick={() => onRotate(1)}
          disabled={table.seatCount < 2}
        >
          ↻
        </button>
      </div>

      {picker !== null && (
        <SeatPicker
          table={table}
          seatIndex={picker}
          guests={guests}
          assignmentByGuest={assignmentByGuest}
          onAssign={(gid) => {
            onAssign(picker, gid);
            setPicker(null);
          }}
          onUnassign={() => {
            onUnassign(picker);
            setPicker(null);
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </section>
  );
}
