export type Shape = 'round' | 'square' | 'rectangular';

export interface Guest {
  id: string;
  name: string;
}

export interface Table {
  id: string;
  name: string;
  subtitle?: string;
  shape: Shape;
  seatCount: number;
  /** Pour les rectangulaires : true = orientation verticale (h > w), false/absent = horizontale. */
  vertical?: boolean;
  /** Pour les rectangulaires : nombre de chaises à chaque bout (largeur de la table). */
  endsPerSide?: number;
  /** Longueur === seatCount. Chaque case : id d'invité ou null. */
  seats: (string | null)[];
}

export interface AppData {
  guests: Guest[];
  tables: Table[];
}

export const SHAPE_LABELS: Record<Shape, string> = {
  round: 'Ronde',
  square: 'Carrée',
  rectangular: 'Rectangulaire',
};
