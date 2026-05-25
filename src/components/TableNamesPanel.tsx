import { useMemo, useRef, useState, type FormEvent } from 'react';
import type { Guest, Table } from '../types';
import { SHAPE_LABELS } from '../types';

interface Props {
  tables: Table[];
  guests: Guest[];
  activeTableIds: string[];
  onAddByName: (name: string) => void;
  onAddBulk: (text: string) => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onExportPdf: () => void;
}

export default function TableNamesPanel({
  tables,
  guests,
  activeTableIds,
  onAddByName,
  onAddBulk,
  onSelect,
  onDelete,
  onExport,
  onImport,
  onExportPdf,
}: Props) {
  const [single, setSingle] = useState('');
  const [bulk, setBulk] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const [search, setSearch] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const q = search.trim().toLowerCase();

  const nameById = useMemo(
    () => new Map(guests.map((g) => [g.id, g.name] as const)),
    [guests],
  );

  // ids des invités dont le nom correspond à la recherche
  const matchedGuestIds = useMemo(() => {
    if (!q) return null;
    const set = new Set<string>();
    for (const g of guests) {
      if (g.name.toLowerCase().includes(q)) set.add(g.id);
    }
    return set;
  }, [guests, q]);

  // Quand on recherche : ne garde que les tables contenant un invité trouvé
  const visibleTables = matchedGuestIds
    ? tables.filter((t) =>
        t.seats.some((gid) => gid && matchedGuestIds.has(gid)),
      )
    : tables;

  const totalSeated = tables.reduce(
    (s, t) => s + t.seats.filter(Boolean).length,
    0,
  );
  const totalSeats = tables.reduce((s, t) => s + t.seatCount, 0);

  const submitSingle = (e: FormEvent) => {
    e.preventDefault();
    onAddByName(single);
    setSingle('');
  };

  const submitBulk = () => {
    onAddBulk(bulk);
    setBulk('');
    setShowBulk(false);
  };

  return (
    <aside className="panel table-names">
      <div className="panel-head">
        <h2>Tables</h2>
        <span className="badge">
          {tables.length} · {totalSeated}/{totalSeats} placés
        </span>
      </div>

      <form className="row" onSubmit={submitSingle}>
        <input
          type="text"
          placeholder="Nom de la table…"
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
        {showBulk ? "▾ Masquer l'ajout en bloc" : "▸ Ajouter une liste (en bloc)"}
      </button>
      {showBulk && (
        <div className="bulk">
          <textarea
            rows={5}
            placeholder={'Une table par ligne…\nTable des mariés\nFamille Dupont\nAmis Paris'}
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
          />
          <button type="button" className="btn full" onClick={submitBulk}>
            Ajouter ces tables
          </button>
        </div>
      )}

      <input
        type="search"
        className="table-search"
        placeholder="Chercher un invité → sa table…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <ul className="table-list">
        {tables.length === 0 && (
          <li className="empty">Aucune table.</li>
        )}
        {tables.length > 0 && visibleTables.length === 0 && (
          <li className="empty">Aucun invité « {search.trim()} » placé.</li>
        )}
        {visibleTables.map((t) => {
          const seated = t.seats.filter(Boolean).length;
          const matches = matchedGuestIds
            ? t.seats.flatMap((gid, i) =>
                gid && matchedGuestIds.has(gid)
                  ? [{ name: nameById.get(gid) ?? '(inconnu)', seat: i + 1 }]
                  : [],
              )
            : [];
          return (
            <li
              key={t.id}
              className={activeTableIds.includes(t.id) ? 'active' : ''}
              onClick={() => onSelect(t.id)}
            >
              <div className="t-main">
                <span className="t-name">{t.name}</span>
                {t.subtitle && (
                  <span className="t-subtitle">{t.subtitle}</span>
                )}
                <span className="t-meta">
                  {SHAPE_LABELS[t.shape]} · {seated}/{t.seatCount} placés
                </span>
                {matches.map((m, idx) => (
                  <span className="t-match" key={idx}>
                    ✓ {m.name} — place {m.seat}
                  </span>
                ))}
              </div>
              <button
                type="button"
                className="x"
                title="Supprimer la table"
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm(`Supprimer « ${t.name} » ?`)) onDelete(t.id);
                }}
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        className="btn full"
        onClick={onExportPdf}
        disabled={tables.length === 0}
        title="Génère un PDF : une table par page, tout fusionné"
      >
        Exporter en PDF
      </button>

      <div className="backup">
        <button type="button" className="btn ghost" onClick={onExport}>
          Exporter (JSON)
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => fileRef.current?.click()}
        >
          Importer (JSON)
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImport(f);
            e.target.value = '';
          }}
        />
      </div>
    </aside>
  );
}
