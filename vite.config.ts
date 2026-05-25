import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
} from 'fs';
import { join } from 'path';
import type { Plugin } from 'vite';

const DATA_FILE = join(__dirname, 'tablator-data.json');
const BACKUP_DIR = join(__dirname, 'tablator-backups');
const MAX_BACKUPS = 60;

function countEntries(json: string): { g: number; t: number } | null {
  try {
    const d = JSON.parse(json);
    if (!d || !Array.isArray(d.guests) || !Array.isArray(d.tables)) return null;
    return { g: d.guests.length, t: d.tables.length };
  } catch {
    return null;
  }
}

function backupExisting(existing: string) {
  mkdirSync(BACKUP_DIR, { recursive: true });
  const files = readdirSync(BACKUP_DIR)
    .filter((f) => f.startsWith('tablator-') && f.endsWith('.json'))
    .sort();

  // Dédoublonne : ne pas resauvegarder si identique au dernier backup
  const last = files[files.length - 1];
  if (last) {
    try {
      if (readFileSync(join(BACKUP_DIR, last), 'utf-8') === existing) return;
    } catch {
      /* ignore */
    }
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  writeFileSync(join(BACKUP_DIR, `tablator-${stamp}.json`), existing, 'utf-8');

  // Ne garde que les MAX_BACKUPS plus récents
  const all = readdirSync(BACKUP_DIR)
    .filter((f) => f.startsWith('tablator-') && f.endsWith('.json'))
    .sort();
  while (all.length > MAX_BACKUPS) {
    const old = all.shift();
    if (old) {
      try {
        unlinkSync(join(BACKUP_DIR, old));
      } catch {
        /* ignore */
      }
    }
  }
}

function savePlugin(): Plugin {
  return {
    name: 'tablator-save',
    configureServer(server) {
      server.middlewares.use('/api/data', (_req, res) => {
        try {
          const content = readFileSync(DATA_FILE, 'utf-8');
          res.setHeader('Content-Type', 'application/json');
          res.end(content);
        } catch {
          res.statusCode = 404;
          res.end();
        }
      });

      server.middlewares.use('/api/save', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = '';
        req.on('data', (chunk: Buffer) => {
          body += chunk.toString();
        });
        req.on('end', () => {
          try {
            const incoming = countEntries(body);
            if (!incoming) {
              res.statusCode = 400;
              res.end('invalid');
              return;
            }

            let existing: string | null = null;
            try {
              existing = readFileSync(DATA_FILE, 'utf-8');
            } catch {
              /* fichier inexistant */
            }

            if (existing) {
              // Backup horodaté AVANT toute écriture → rien n'est jamais perdu
              backupExisting(existing);

              // Garde-fou : refus d'écraser des données par du vide
              const prev = countEntries(existing);
              if (prev && prev.g >= 5 && incoming.g === 0) {
                res.statusCode = 409;
                res.end(`refus: ${prev.g} invités vs 0 entrant`);
                return;
              }
            }

            writeFileSync(DATA_FILE, body, 'utf-8');
            res.end('ok');
          } catch (e) {
            res.statusCode = 500;
            res.end(String(e));
          }
        });
      });
    },
  };
}

export default defineConfig({
  // Chemins relatifs : requis pour que le build statique fonctionne aussi bien
  // dans le WebView Tauri (protocole tauri://) qu'en file:// ou sous-chemin.
  base: './',
  plugins: [react(), savePlugin()],
  // Tauri attend devUrl à http://localhost:5173 → strictPort empêche Vite de
  // se rabattre sur un autre port si occupé (sinon Tauri pointe dans le vide).
  server: {
    open: true,
    strictPort: true,
    port: 5173,
  },
  // Quand `tauri dev` lance le frontend, il définit TAURI_DEV_HOST pour les
  // builds mobile ; inoffensif pour desktop, on l'ignore. Limite warnings.
});
