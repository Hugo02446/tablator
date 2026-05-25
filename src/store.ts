import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppData, Guest, Shape, Table } from './types';

const STORAGE_KEY = 'tablator:data:v1';
const BACKUP_KEY  = 'tablator:data:backup:v1';
const DEFAULT_SEATS = 8;

function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function emptyData(): AppData {
  return { guests: [], tables: [] };
}

function isValidData(value: unknown): value is AppData {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return Array.isArray(v.guests) && Array.isArray(v.tables);
}

function tryParse(raw: string | null): AppData | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    return isValidData(p) ? p : null;
  } catch {
    return null;
  }
}

function loadData(): AppData {
  return (
    tryParse(localStorage.getItem(STORAGE_KEY)) ??
    tryParse(localStorage.getItem(BACKUP_KEY)) ??
    tryParse(sessionStorage.getItem(STORAGE_KEY)) ??
    emptyData()
  );
}

function resizeSeats(seats: (string | null)[], count: number): (string | null)[] {
  const next = seats.slice(0, count);
  while (next.length < count) next.push(null);
  return next;
}

/** "Hugo & Julie" ou "Hugo et Julie" → ["Hugo", "Julie"]. Un seul nom → ["Hugo LEFEBVRE"]. */
function splitNames(raw: string): string[] {
  return raw
    .trim()
    .split(/\s*&\s*|\s+et\s+|\s+and\s+/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** Modèle hérité de la dernière table créée — pour reproduire shape, seatCount,
 *  vertical, endsPerSide. Première table : ronde / 8 par défaut. */
function templateFromLast(tables: Table[]) {
  const last = tables[tables.length - 1];
  if (!last) {
    return {
      shape: 'round' as const,
      seatCount: DEFAULT_SEATS,
      vertical: undefined as boolean | undefined,
      endsPerSide: undefined as number | undefined,
    };
  }
  return {
    shape: last.shape,
    seatCount: last.seatCount,
    vertical: last.vertical,
    endsPerSide: last.endsPerSide,
  };
}

/** Crée un objet Table à partir d'un nom et d'un modèle (shape/seats/...). */
function tableFromTemplate(
  name: string,
  t: ReturnType<typeof templateFromLast>,
): Table {
  const next: Table = {
    id: uid(),
    name,
    shape: t.shape,
    seatCount: t.seatCount,
    seats: Array(t.seatCount).fill(null),
  };
  if (t.vertical !== undefined) next.vertical = t.vertical;
  if (t.endsPerSide !== undefined) next.endsPerSide = t.endsPerSide;
  return next;
}

export interface Assignment {
  tableId: string;
  tableName: string;
  seatIndex: number;
}

export function useTablatorStore() {
  const [data, setDataRaw] = useState<AppData>(() => loadData());
  const [activeTableIds, setActiveTableIds] = useState<string[]>([]);
  const historyRef = useRef<AppData[]>([]);

  // Référence toujours synchronisée sur l'état committé (sûre sous StrictMode :
  // mise à jour synchrone dans setData, resynchronisée après chaque rendu).
  const committedRef = useRef(data);
  useEffect(() => {
    committedRef.current = data;
  });

  // Persistance : SEULE voie d'écriture. Appelée UNIQUEMENT sur une vraie
  // mutation utilisateur (ou un undo) — JAMAIS au montage ni au chargement
  // fichier. C'est ce qui élimine la classe de bugs qui écrasait les données.
  const persist = useCallback((d: AppData) => {
    try {
      const s = JSON.stringify(d);
      localStorage.setItem(STORAGE_KEY, s);
      localStorage.setItem(BACKUP_KEY, s);
      sessionStorage.setItem(STORAGE_KEY, s);
      fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: s,
      }).catch(() => {});
    } catch {
      /* quota / mode privé : l'export JSON reste le filet de sécurité */
    }
  }, []);

  // Mutation utilisateur : next calculé HORS setState (appel d'event handler,
  // donc non doublé par StrictMode) → historique → état → persistance.
  const setData = useCallback(
    (updaterOrValue: AppData | ((prev: AppData) => AppData)) => {
      const prev = committedRef.current;
      const next =
        typeof updaterOrValue === 'function' ? updaterOrValue(prev) : updaterOrValue;
      if (next === prev) return;
      committedRef.current = next;
      historyRef.current = [...historyRef.current.slice(-49), prev];
      setDataRaw(next);
      persist(next);
    },
    [persist],
  );

  const undo = useCallback(() => {
    const prev = historyRef.current.pop();
    if (prev !== undefined) {
      committedRef.current = prev;
      setDataRaw(prev);
      persist(prev);
    }
  }, [persist]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo]);

  // Chargement depuis le fichier JSON au démarrage (LECTURE SEULE STRICTE).
  // Le fichier est la source maîtresse. Aucune écriture n'est jamais déclenchée
  // ici : si le fichier est absent/illisible on garde simplement localStorage
  // en mémoire ; le fichier sera créé par la 1re vraie action utilisateur.
  useEffect(() => {
    fetch('/api/data')
      .then((r) => (r.ok ? r.json() : null))
      .then((parsed: unknown) => {
        if (isValidData(parsed)) {
          setDataRaw(parsed); // adoption du fichier, AUCUNE persistance
        }
      })
      .catch(() => {});
  }, []);

  /** guestId -> où il est assis (au plus une place). */
  const assignmentByGuest = useMemo(() => {
    const map = new Map<string, Assignment>();
    for (const table of data.tables) {
      table.seats.forEach((gid, seatIndex) => {
        if (gid) {
          map.set(gid, { tableId: table.id, tableName: table.name, seatIndex });
        }
      });
    }
    return map;
  }, [data.tables]);

  const activeTable = useMemo(() => {
    if (activeTableIds.length === 0) return null;
    const lastId = activeTableIds[activeTableIds.length - 1];
    return data.tables.find((t) => t.id === lastId) ?? null;
  }, [data.tables, activeTableIds]);

  const addGuestsBulk = useCallback((text: string) => {
    setData((d) => {
      const existing = new Set(d.guests.map((g) => g.name.toLowerCase()));
      const added: Guest[] = [];
      for (const line of text.split(/\r?\n/)) {
        for (const name of splitNames(line)) {
          const key = name.toLowerCase();
          if (existing.has(key)) continue;
          existing.add(key);
          added.push({ id: uid(), name });
        }
      }
      if (added.length === 0) return d;
      return { ...d, guests: [...d.guests, ...added] };
    });
  }, []);

  const addGuest = useCallback((nameRaw: string) => {
    const names = splitNames(nameRaw);
    if (names.length === 0) return;
    setData((d) => {
      const existing = new Set(d.guests.map((g) => g.name.toLowerCase()));
      const added: Guest[] = [];
      for (const name of names) {
        if (existing.has(name.toLowerCase())) continue;
        existing.add(name.toLowerCase());
        added.push({ id: uid(), name });
      }
      if (added.length === 0) return d;
      return { ...d, guests: [...d.guests, ...added] };
    });
  }, []);

  const updateGuest = useCallback((id: string, nameRaw: string) => {
    const name = nameRaw.trim();
    if (!name) return;
    setData((d) => ({
      ...d,
      guests: d.guests.map((g) => (g.id === id ? { ...g, name } : g)),
    }));
  }, []);

  const removeGuest = useCallback((guestId: string) => {
    setData((d) => ({
      guests: d.guests.filter((g) => g.id !== guestId),
      tables: d.tables.map((t) => ({
        ...t,
        seats: t.seats.map((s) => (s === guestId ? null : s)),
      })),
    }));
  }, []);

  const addTableByName = useCallback((nameRaw: string) => {
    const name = nameRaw.trim();
    if (!name) return;
    setData((d) => {
      if (d.tables.some((t) => t.name.toLowerCase() === name.toLowerCase())) return d;
      const table = tableFromTemplate(name, templateFromLast(d.tables));
      return { ...d, tables: [...d.tables, table] };
    });
  }, []);

  const addTablesBulk = useCallback((text: string) => {
    setData((d) => {
      const tmpl = templateFromLast(d.tables); // une seule fois pour tout le bloc
      const existing = new Set(d.tables.map((t) => t.name.toLowerCase()));
      const added: Table[] = [];
      for (const line of text.split(/\r?\n/)) {
        const name = line.trim();
        if (!name || existing.has(name.toLowerCase())) continue;
        existing.add(name.toLowerCase());
        added.push(tableFromTemplate(name, tmpl));
      }
      if (added.length === 0) return d;
      return { ...d, tables: [...d.tables, ...added] };
    });
  }, []);

  const createTable = useCallback(() => {
    let id = '';
    setData((d) => {
      const name = `Table ${d.tables.length + 1}`;
      const table = tableFromTemplate(name, templateFromLast(d.tables));
      id = table.id;
      return { ...d, tables: [...d.tables, table] };
    });
    setActiveTableIds((prev) => [...prev, id]);
    return id;
  }, []);

  const selectTable = useCallback((id: string) => {
    setActiveTableIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const deleteTable = useCallback((id: string) => {
    setData((d) => ({ ...d, tables: d.tables.filter((t) => t.id !== id) }));
    setActiveTableIds((prev) => prev.filter((x) => x !== id));
  }, []);

  const updateTable = useCallback(
    (id: string, patch: Partial<Pick<Table, 'name' | 'subtitle' | 'shape' | 'seatCount' | 'vertical' | 'endsPerSide'>>) => {
      setData((d) => ({
        ...d,
        tables: d.tables.map((t) => {
          if (t.id !== id) return t;
          const next: Table = { ...t, ...patch };
          if (patch.seatCount != null) {
            const count = Math.max(1, Math.min(40, Math.floor(patch.seatCount)));
            next.seatCount = count;
            next.seats = resizeSeats(t.seats, count);
          }
          return next;
        }),
      }));
    },
    [],
  );

  const assignGuest = useCallback(
    (tableId: string, seatIndex: number, guestId: string) => {
      setData((d) => ({
        ...d,
        tables: d.tables.map((t) => {
          // Retire l'invité de toute autre place (1 invité = 1 place).
          const cleared = t.seats.map((s) => (s === guestId ? null : s));
          if (t.id !== tableId) return { ...t, seats: cleared };
          const seats = cleared.slice();
          if (seatIndex >= 0 && seatIndex < seats.length) seats[seatIndex] = guestId;
          return { ...t, seats };
        }),
      }));
    },
    [],
  );

  const swapSeats = useCallback(
    (tableAId: string, seatAIdx: number, tableBId: string, seatBIdx: number) => {
      setData((d) => {
        const guestA = d.tables.find((t) => t.id === tableAId)?.seats[seatAIdx] ?? null;
        const guestB = d.tables.find((t) => t.id === tableBId)?.seats[seatBIdx] ?? null;
        if (guestA === guestB) return d;
        return {
          ...d,
          tables: d.tables.map((t) => {
            if (t.id !== tableAId && t.id !== tableBId) return t;
            const seats = [...t.seats];
            if (t.id === tableAId) seats[seatAIdx] = guestB;
            if (t.id === tableBId) seats[seatBIdx] = guestA;
            return { ...t, seats };
          }),
        };
      });
    },
    [],
  );

  // Rotation circulaire : tout le monde décale d'un cran, l'ordre relatif est
  // conservé. dir = 1 (horaire : dernier → premier), -1 (antihoraire).
  const rotateSeats = useCallback((tableId: string, dir: 1 | -1) => {
    setData((d) => {
      const t = d.tables.find((x) => x.id === tableId);
      if (!t || t.seats.length < 2) return d;
      const seats = t.seats.slice();
      if (dir === 1) seats.unshift(seats.pop()!);
      else seats.push(seats.shift()!);
      return {
        ...d,
        tables: d.tables.map((x) => (x.id === tableId ? { ...x, seats } : x)),
      };
    });
  }, []);

  const unassignSeat = useCallback((tableId: string, seatIndex: number) => {
    setData((d) => ({
      ...d,
      tables: d.tables.map((t) => {
        if (t.id !== tableId) return t;
        const seats = t.seats.slice();
        if (seatIndex >= 0 && seatIndex < seats.length) seats[seatIndex] = null;
        return { ...t, seats };
      }),
    }));
  }, []);

  const exportJSON = useCallback(() => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    a.download = `tablator-${stamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [data]);

  const importJSON = useCallback(async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!isValidData(parsed)) {
      throw new Error('Fichier invalide : structure attendue { guests, tables }.');
    }
    setData(parsed);
    setActiveTableIds([]);
  }, []);

  return {
    guests: data.guests,
    tables: data.tables,
    activeTable,
    activeTableIds,
    assignmentByGuest,
    addGuestsBulk,
    addGuest,
    updateGuest,
    removeGuest,
    addTableByName,
    addTablesBulk,
    createTable,
    selectTable,
    deleteTable,
    updateTable,
    assignGuest,
    swapSeats,
    rotateSeats,
    unassignSeat,
    undo,
    exportJSON,
    importJSON,
  };
}

export type TablatorStore = ReturnType<typeof useTablatorStore>;

export const SHAPES: Shape[] = ['round', 'square', 'rectangular'];
