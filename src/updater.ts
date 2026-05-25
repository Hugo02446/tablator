/**
 * Vérification des mises à jour Tauri.
 *
 * En contexte Tauri : interroge l'endpoint configuré dans tauri.conf.json,
 * propose la mise à jour, télécharge, vérifie la signature ed25519, applique
 * et redémarre l'app. En mode web pur (npm run dev sans Tauri), no-op.
 */

interface TauriWindow {
  __TAURI_INTERNALS__?: unknown;
}

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in (window as TauriWindow);
}

export async function checkForUpdates(silent = false): Promise<void> {
  if (!isTauri()) {
    if (!silent) {
      alert('Les mises à jour ne sont disponibles que dans l’app installée.');
    }
    return;
  }

  try {
    // Imports dynamiques : ces modules requirent l'environnement Tauri,
    // l'import statique exploserait au démarrage web.
    const { check } = await import('@tauri-apps/plugin-updater');
    const { relaunch } = await import('@tauri-apps/plugin-process');

    const update = await check();
    if (!update?.available) {
      if (!silent) alert('Tablator est à jour.');
      return;
    }

    const message =
      `Nouvelle version ${update.version} disponible.\n\n` +
      (update.body ? update.body + '\n\n' : '') +
      'Installer et redémarrer maintenant ?';
    if (!confirm(message)) return;

    await update.downloadAndInstall();
    await relaunch();
  } catch (err) {
    console.error('Updater error:', err);
    if (!silent) {
      alert(
        'Impossible de vérifier les mises à jour : ' +
          (err instanceof Error ? err.message : 'erreur inconnue.'),
      );
    }
  }
}
