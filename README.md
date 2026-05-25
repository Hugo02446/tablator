# Tablator

Application desktop locale pour gérer un plan de table de mariage. Liste d'invités, tables (rondes / carrées / rectangulaires), placement par glisser-déposer, recherche, export PDF — toutes les données restent en local sur la machine de l'utilisateur (localStorage).

## Télécharger

Va sur [la dernière Release](https://github.com/hugozerbib/tablator/releases/latest) et choisis :

- **macOS** : `Tablator_x.y.z_aarch64.dmg` (ou `universal.dmg`)
- **Windows** : `Tablator_x.y.z_x64-setup.exe` ou `Tablator_x.y.z_x64_en-US.msi`

Première ouverture :
- **macOS** : clic-droit sur l'app dans Applications → « Ouvrir » (contourne Gatekeeper, app non signée Apple).
- **Windows** : SmartScreen affichera un warning → « Plus d'infos » → « Exécuter quand même ».

Les mises à jour suivantes sont **automatiques et signées cryptographiquement** (ed25519) — l'app les détecte au lancement et propose de les appliquer.

## Sauvegarder ses données

Les données restent dans le stockage local de l'app installée. Utilise régulièrement le bouton **« Exporter (JSON) »** pour télécharger une sauvegarde sur le disque (à conserver dans iCloud / Drive / etc.).

## Développement local

Prérequis : Node ≥ 18, Rust stable (`rustup`), npm.

```bash
npm install
npm run dev          # mode web pur (avec persistance fichier dev via plugin Vite)
npm run tauri:dev    # mode desktop natif
npm run tauri:build  # build .dmg / .msi local
```

## Release

```bash
# Bump version dans package.json + src-tauri/tauri.conf.json
git commit -am "v0.2.0"
git tag v0.2.0
git push origin main --tags
```

Le workflow `.github/workflows/release.yml` se déclenche automatiquement, construit Mac + Windows en parallèle, signe les artefacts, et publie la Release avec `latest.json` (utilisé par l'updater intégré).
