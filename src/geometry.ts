import type { Shape } from './types';

export interface SeatPos {
  /** Centre de la chaise, en pixels dans le stage (origine coin haut-gauche). */
  x: number;
  y: number;
  /** Direction (deg) du centre de la table vers la chaise — pour orienter la chaise. */
  angle: number;
}

export interface TableBox {
  shape: Shape;
  cx: number;
  cy: number;
  /** Rond : diamètre. */
  d?: number;
  /** Carré / rectangle : dimensions. */
  w?: number;
  h?: number;
}

export interface SeatLayout {
  table: TableBox;
  seats: SeatPos[];
  /** Facteur à appliquer à la chaise CSS (1 = taille normale, <1 = chaises réduites). */
  seatScale: number;
}

const SEAT_GAP_BASE = 36; // distance bord de table → centre de la chaise (taille normale)
const SEAT_SLOT_BASE = 78; // longueur de périmètre par chaise (≈ chaise 64 + air)
const SEAT_HALF = 32; // demi-largeur d'une chaise (64/2)
const MIN_SEAT_SCALE = 0.45;

interface RectDistribution {
  /** Chaises sur le côté long « A » (haut en horizontal, droit en vertical). */
  nLongA: number;
  /** Chaises sur le côté long « B » (bas en horizontal, gauche en vertical). */
  nLongB: number;
  /** Chaises par bout (chaque bout en aura ce nombre, donc 2× au total). */
  nEndsPerSide: number;
}

/**
 * Répartit n chaises sur les côtés d'une table rectangulaire.
 * - Si endsPerSide est précisé : 2·endsPerSide chaises en bout, le reste sur les longs côtés.
 * - Sinon (par défaut) : heuristique « banquet » — pas de bouts pour 3-5, 1 par bout dès 6.
 * On garantit 2·nEndsPerSide ≤ n.
 */
function distributeRect(n: number, endsPerSide?: number): RectDistribution {
  if (n <= 0) return { nLongA: 0, nLongB: 0, nEndsPerSide: 0 };

  // Valeur effective : si non précisée, on prend l'heuristique automatique.
  let ePerSide: number;
  if (endsPerSide == null) {
    if (n === 1) ePerSide = 1;
    else if (n === 2) ePerSide = 1;
    else if (n < 6) ePerSide = 0;
    else ePerSide = 1;
  } else {
    ePerSide = Math.max(0, Math.floor(endsPerSide));
  }

  // On ne peut pas mettre plus de chaises aux bouts qu'on en a au total.
  const maxEnds = Math.floor(n / 2);
  ePerSide = Math.min(ePerSide, maxEnds);

  const nLong = n - 2 * ePerSide;
  return {
    nLongA: Math.ceil(nLong / 2),
    nLongB: Math.floor(nLong / 2),
    nEndsPerSide: ePerSide,
  };
}

function placeRectSeats(
  cx: number,
  cy: number,
  longLen: number,
  shortLen: number,
  gap: number,
  dist: RectDistribution,
  vertical: boolean,
): SeatPos[] {
  const halfLong = longLen / 2;
  const halfShort = shortLen / 2;
  const seats: SeatPos[] = [];

  if (!vertical) {
    // Horizontal : axe long = X. Ordre horaire depuis le haut-gauche du long côté supérieur.
    const topY = cy - halfShort - gap;
    for (let i = 0; i < dist.nLongA; i++) {
      const f = (i + 0.5) / dist.nLongA;
      seats.push({ x: cx - halfLong + f * longLen, y: topY, angle: -90 });
    }
    // Bout droit : nEndsPerSide chaises réparties verticalement
    const rightX = cx + halfLong + gap;
    for (let i = 0; i < dist.nEndsPerSide; i++) {
      const f = (i + 0.5) / dist.nEndsPerSide;
      seats.push({ x: rightX, y: cy - halfShort + f * shortLen, angle: 0 });
    }
    const botY = cy + halfShort + gap;
    for (let i = 0; i < dist.nLongB; i++) {
      const f = (i + 0.5) / dist.nLongB;
      seats.push({ x: cx + halfLong - f * longLen, y: botY, angle: 90 });
    }
    // Bout gauche : nEndsPerSide chaises réparties verticalement (bas → haut)
    const leftX = cx - halfLong - gap;
    for (let i = 0; i < dist.nEndsPerSide; i++) {
      const f = (i + 0.5) / dist.nEndsPerSide;
      seats.push({ x: leftX, y: cy + halfShort - f * shortLen, angle: 180 });
    }
  } else {
    // Vertical : axe long = Y. Ordre horaire depuis le bout du haut.
    const topY = cy - halfLong - gap;
    for (let i = 0; i < dist.nEndsPerSide; i++) {
      const f = (i + 0.5) / dist.nEndsPerSide;
      seats.push({ x: cx - halfShort + f * shortLen, y: topY, angle: -90 });
    }
    const rightX = cx + halfShort + gap;
    for (let i = 0; i < dist.nLongA; i++) {
      const f = (i + 0.5) / dist.nLongA;
      seats.push({ x: rightX, y: cy - halfLong + f * longLen, angle: 0 });
    }
    const botY = cy + halfLong + gap;
    for (let i = 0; i < dist.nEndsPerSide; i++) {
      const f = (i + 0.5) / dist.nEndsPerSide;
      seats.push({ x: cx + halfShort - f * shortLen, y: botY, angle: 90 });
    }
    const leftX = cx - halfShort - gap;
    for (let i = 0; i < dist.nLongB; i++) {
      const f = (i + 0.5) / dist.nLongB;
      seats.push({ x: leftX, y: cy + halfLong - f * longLen, angle: 180 });
    }
  }

  return seats;
}

export function seatLayout(
  shape: Shape,
  nRaw: number,
  stage: number,
  vertical = false,
  endsPerSide?: number,
): SeatLayout {
  const n = Math.max(1, Math.floor(nRaw));
  const cx = stage / 2;
  const cy = stage / 2;

  const MIN_DIM = stage * 0.22;

  // ──────────────────────────────────────────────────────────────────────
  // ROND : périmètre du cercle des chaises = n × SLOT
  // ──────────────────────────────────────────────────────────────────────
  if (shape === 'round') {
    let d = Math.max(
      MIN_DIM,
      (n * SEAT_SLOT_BASE - 2 * Math.PI * SEAT_GAP_BASE) / Math.PI,
    );
    let gap = SEAT_GAP_BASE;
    let seatScale = 1;
    const required = d + 2 * SEAT_GAP_BASE + 2 * SEAT_HALF;
    if (required > stage) {
      seatScale = Math.max(MIN_SEAT_SCALE, stage / required);
      d *= seatScale;
      gap = SEAT_GAP_BASE * seatScale;
    }
    const r = d / 2 + gap;
    const seats: SeatPos[] = [];
    for (let i = 0; i < n; i++) {
      const rad = (-90 + (360 * i) / n) * (Math.PI / 180);
      seats.push({
        x: cx + r * Math.cos(rad),
        y: cy + r * Math.sin(rad),
        angle: (rad * 180) / Math.PI,
      });
    }
    return { table: { shape, cx, cy, d }, seats, seatScale };
  }

  // ──────────────────────────────────────────────────────────────────────
  // CARRÉ : répartition périmétrique uniforme (équivalent toutes faces)
  // ──────────────────────────────────────────────────────────────────────
  if (shape === 'square') {
    let side = Math.max(MIN_DIM, (n * SEAT_SLOT_BASE - 8 * SEAT_GAP_BASE) / 4);
    let gap = SEAT_GAP_BASE;
    let seatScale = 1;
    const required = side + 2 * SEAT_GAP_BASE + 2 * SEAT_HALF;
    if (required > stage) {
      seatScale = Math.max(MIN_SEAT_SCALE, stage / required);
      side *= seatScale;
      gap = SEAT_GAP_BASE * seatScale;
    }
    const a = side / 2 + gap;
    const segs = [
      { x0: cx - a, y0: cy - a, dx: 2 * a, dy: 0, len: 2 * a },
      { x0: cx + a, y0: cy - a, dx: 0, dy: 2 * a, len: 2 * a },
      { x0: cx + a, y0: cy + a, dx: -2 * a, dy: 0, len: 2 * a },
      { x0: cx - a, y0: cy + a, dx: 0, dy: -2 * a, len: 2 * a },
    ];
    const perim = 8 * a;
    const seats: SeatPos[] = [];
    for (let i = 0; i < n; i++) {
      let t = ((i + 0.5) / n) * perim;
      let seg = segs[0];
      for (const g of segs) {
        if (t <= g.len) {
          seg = g;
          break;
        }
        t -= g.len;
      }
      const f = seg.len === 0 ? 0 : t / seg.len;
      const x = seg.x0 + seg.dx * f;
      const y = seg.y0 + seg.dy * f;
      seats.push({
        x,
        y,
        angle: (Math.atan2(y - cy, x - cx) * 180) / Math.PI,
      });
    }
    return { table: { shape, cx, cy, w: side, h: side }, seats, seatScale };
  }

  // ──────────────────────────────────────────────────────────────────────
  // RECTANGULAIRE : style banquet, placement explicite par section.
  //   • Long côté = nLongMax × SLOT (espacement régulier garanti)
  //   • Court côté = présence visuelle (laisse de la place pour le bout)
  //   • Sièges en bout uniquement si n ≥ 6 (sinon les chaises sont coincées
  //     dans les coins, ce qui donne le rendu « chaises aux 4 coins »).
  // ──────────────────────────────────────────────────────────────────────
  const dist = distributeRect(n, endsPerSide);
  const nLongMax = Math.max(dist.nLongA, dist.nLongB);
  const MIN_SHORT = stage * 0.13; // ≈ 60 px : présence visuelle minimale

  // longueur du long côté : assez pour aligner toutes les chaises longues
  let longLen = nLongMax > 0 ? nLongMax * SEAT_SLOT_BASE : MIN_DIM;
  // largeur (court côté) : s'élargit avec endsPerSide
  let shortLen = Math.max(MIN_SHORT, dist.nEndsPerSide * SEAT_SLOT_BASE);
  // On garde long ≥ court (sinon on intervertit conceptuellement, géré par `vertical`).
  if (shortLen > longLen) longLen = shortLen;
  longLen = Math.max(MIN_DIM, longLen);

  // La dimension qui détermine la rentrée dans le stage = max(long, court)
  let seatScale = 1;
  let gap = SEAT_GAP_BASE;
  const dominant = Math.max(longLen, shortLen);
  const required = dominant + 2 * SEAT_GAP_BASE + 2 * SEAT_HALF;
  if (required > stage) {
    seatScale = Math.max(MIN_SEAT_SCALE, stage / required);
    longLen *= seatScale;
    shortLen *= seatScale;
    gap = SEAT_GAP_BASE * seatScale;
  }

  const seats = placeRectSeats(cx, cy, longLen, shortLen, gap, dist, vertical);
  // w, h dans le repère écran : long axe = X (horizontal) ou Y (vertical)
  const w = vertical ? shortLen : longLen;
  const h = vertical ? longLen : shortLen;
  return { table: { shape, cx, cy, w, h }, seats, seatScale };
}
