# PrashnaManjusha Release Changelog

## v1.0.6 (Schema v1) — 2026-12-19
- Auto-replace stale background server version on upgrade launch in launcherSupervisor.mjs

## v1.0.5 (Schema v1) — 2026-12-19
- Fix Vite/browser JSZip UTF-8 filename and content decoding when importing .pmquiz.zip packages

## v1.0.4 (Schema v1) — 2026-12-19
- Add Per-Quiz Mixed Buzzer questions, Read-Only Audience Bracket, Live Animated Team Draw, and updated BVM default signatories

## v1.0.3 (Schema v1) — 2026-12-19
- Add trilingual Matrix Scoresheet (गुणतालिका तक्ता) report, Excel export & Projector SCORESHEET_MATRIX mode + minimal trilingual copyright footer

## v1.0.2 (Schema v1) — 2026-12-18
- Add offline Ed25519 .pmlicense school licensing, About & License studio, and stage layout/header improvements

## v1.0.1 (Schema v1) — 2026-12-14
- Interactive bilingual User Manual & Quick-Start Studio, light/dark token fixes, and locked/revealed timer guards

## v1.0.0 (Schema v1) — 2026-12-14
- Initial zero-dependency cross-platform distributable release (Windows, macOS, Linux + Chrome).
- Isolated OS User-Data storage (`%LOCALAPPDATA%\PrashnaManjusha`, `~/Library/Application Support/PrashnaManjusha`, `~/.local/share/PrashnaManjusha`) plus optional USB Portable Mode (`portable.mode`).
- Transactional SQLite `MigrationEngine` with automatic pre-upgrade `VACUUM INTO` backups and downgrade protection.
- Full atomic SQLite (`.sqlite`) and Complete Vault (`.pmvault.zip`) backup, restore, and 1-click rollback.
- Zero-loss crash resilience with 1s running-timer WAL checkpoints, `sendBeacon` close flush, persisted buzzer state, React `StageErrorBoundary`, and launcher watchdog auto-restart.
