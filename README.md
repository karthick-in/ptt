# PTT — Personal Task Tracker

A compact, local-first Windows desktop task tracker built with Electron, React, TypeScript, Vite, and SQLite.

See [requirement.md](./requirement.md) for the full product requirements.

## Tech Stack

- **Desktop:** Electron 45
- **Frontend:** React 19, Vite 6, TypeScript (plain CSS variables for light/dark themes)
- **Database:** SQLite via `better-sqlite3` 13 (Node-API prebuild — no native C++ rebuild needed)
- **Packaging:** `electron-builder` (per-user Windows NSIS installer, no admin/UAC prompt)

## Prerequisites

- Windows 10/11 (x64)
- Node.js 22+ (includes `npm`)

> **Windows PowerShell note:** If `npm` is blocked by execution policy (`npm.ps1 cannot be loaded`), use `npm.cmd` instead.

## Getting Started

```bash
# Install dependencies
npm.cmd install

# Run in development (Vite hot reload + Electron)
npm.cmd run dev
```

## Scripts

| Command | Description |
| --- | --- |
| `npm.cmd run dev` | Start Vite dev server and launch Electron with live reload |
| `npm.cmd run build` | Build renderer (`dist/renderer`) and main/preload (`dist/main`) |
| `npm.cmd start` | Run the built Electron app (`dist/`) |
| `npm.cmd run typecheck` | Typecheck both renderer and main/preload configs |
| `npm.cmd run dist:win` | Build and package the per-user Windows installer in `release/` |
| `npm.cmd run dist:win:portable` | Build a standalone portable Windows `.exe` (no install) in `release/` |

## Packaging

```bash
# One-click per-user installer (no admin/UAC prompt)
npm.cmd run dist:win

# Standalone portable executable (runs directly without installing)
npm.cmd run dist:win:portable
```

Output:
- Installer: `release/ptt-setup-<version>.exe` (one-click, per-user, no UAC prompt, creates Desktop/Start Menu shortcuts)
- Portable: `release/ptt-portable-<version>.exe` (single file, run directly with no install)
- Unpacked app: `release/win-unpacked/PTT.exe`

To share the app with someone else, send **only** `ptt-setup-<version>.exe` (or `ptt-portable-<version>.exe`). Because builds are unsigned, Windows SmartScreen may show *"Windows protected your PC"* on first run — click **More info → Run anyway**.

Configuration lives in [electron-builder.yml](./electron-builder.yml). It sets `npmRebuild: false` because `better-sqlite3` 13 ships prebuilt Node-API binaries (`win32-x64.node`), and excludes source files and non-Windows prebuilds to keep the output smaller.

## Project Structure

```text
src/
  shared/      # Shared TypeScript types, date helpers, duration parser/formatter
  main/        # Electron main process, preload IPC bridge, SQLite DB, domain service
  renderer/    # React UI, components, styles (light & dark themes)
```

## Local Data

Stored under the user's application data folder:

```text
%APPDATA%/ptt/
  ptt.db       # SQLite database (WAL mode, foreign keys enabled)
  backups/     # Automatic daily backups (last 14 kept)
  exports/     # Default folder for CSV exports
```

## Development Notes

- **Security:** `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` are enabled. All database and filesystem access goes through the `window.ptt` bridge defined in `src/main/preload.ts`.
- **Single-instance lock:** Launching a second instance focuses the existing window instead of opening a duplicate process against the SQLite DB.
- **Database schema:** Managed in `src/main/db.ts`. Multi-record operations (auto-copy, move, copy, reorder, timer append, midnight rollover) run inside SQLite transactions.
- **First run:** Creates a default `Personal` profile with `TODO` (deep-copy daily) and `DAILY DONE` (start fresh). Deleting the last profile leaves an empty create-profile screen and does not auto-recreate one.
