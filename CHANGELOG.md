# PrashnaManjusha Release Changelog

## v1.0.1 (Schema v1) — 2026-12-14
- Interactive bilingual User Manual & Quick-Start Studio, light/dark token fixes, and locked/revealed timer guards

## v1.0.0 (Schema v1) — 2026-12-14
- Initial zero-dependency cross-platform distributable release (Windows, macOS, Linux + Chrome).
- Isolated OS User-Data storage (`%LOCALAPPDATA%\PrashnaManjusha`, `~/Library/Application Support/PrashnaManjusha`, `~/.local/share/PrashnaManjusha`) plus optional USB Portable Mode (`portable.mode`).
- Transactional SQLite `MigrationEngine` with automatic pre-upgrade `VACUUM INTO` backups and downgrade protection.
- Full atomic SQLite (`.sqlite`) and Complete Vault (`.pmvault.zip`) backup, restore, and 1-click rollback.
- Zero-loss crash resilience with 1s running-timer WAL checkpoints, `sendBeacon` close flush, persisted buzzer state, React `StageErrorBoundary`, and launcher watchdog auto-restart.
