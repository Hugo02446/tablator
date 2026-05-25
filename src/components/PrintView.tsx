import type { CSSProperties } from 'react';
import type { Guest, Table } from '../types';
import { SHAPE_LABELS } from '../types';
import { seatLayout } from '../geometry';

const PRINT_STAGE = 400;

interface Props {
  tables: Table[];
  guests: Guest[];
}

/**
 * Vue d'impression : cachée à l'écran, affichée uniquement via window.print().
 * Une table par page (page-break-after), tout dans un seul document → un seul
 * PDF quand l'utilisateur choisit « Enregistrer en PDF ».
 */
export default function PrintView({ tables, guests }: Props) {
  const nameById = new Map(guests.map((g) => [g.id, g.name] as const));

  return (
    <div className="print-only">
      {tables.map((table) => {
        const { table: box, seats, seatScale } = seatLayout(
          table.shape,
          table.seatCount,
          PRINT_STAGE,
          table.vertical,
          table.endsPerSide,
        );
        const seated = table.seats.filter(Boolean).length;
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
                borderRadius: 12,
              };

        return (
          <section className="print-page" key={table.id}>
            <header className="print-head">
              <h1>{table.name}</h1>
              {table.subtitle && <p className="print-sub">{table.subtitle}</p>}
              <p className="print-meta">
                {SHAPE_LABELS[table.shape]} · {seated}/{table.seatCount} places
                occupées
              </p>
            </header>

            <div
              className="print-stage"
              style={{ width: PRINT_STAGE, height: PRINT_STAGE, '--seat-scale': seatScale } as CSSProperties}
            >
              <div className="print-table" style={tableStyle}>
                <span className="print-table-name">{table.name}</span>
                {table.subtitle && (
                  <span className="print-table-sub">{table.subtitle}</span>
                )}
              </div>
              {seats.map((s, i) => {
                const gid = table.seats[i];
                const name = gid ? (nameById.get(gid) ?? '(inconnu)') : null;
                return (
                  <div
                    key={i}
                    className={'print-seat' + (gid ? ' occupied' : '')}
                    style={{ left: s.x, top: s.y }}
                  >
                    {name ? (
                      <span className="print-seat-name">{name}</span>
                    ) : (
                      <span className="print-seat-num">{i + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>

            <ol className="print-list">
              {table.seats.map((gid, i) => (
                <li key={i}>
                  <span className="print-list-num">{i + 1}.</span>{' '}
                  {gid ? (
                    (nameById.get(gid) ?? '(inconnu)')
                  ) : (
                    <em className="print-empty">— libre —</em>
                  )}
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
