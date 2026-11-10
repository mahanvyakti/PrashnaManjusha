# प्रश्नमंजुषा (PrashnaManjusha) — Offline-First Quiz Presentation & Management System (QPMS)

An offline-first, crash-immune, dual-window desktop and local-network (LAN) Quiz Presentation & Management System purpose-built for Marathi (`mr`), Hindi (`hi`), and English (`en`) school, college, and district quiz competitions.

---

## Monorepo Architecture (`packages/*`)

| Package | Responsibility |
| :--- | :--- |
| [`@quiz/contracts`](file:///d:/rajan/Projects/PrashnaManjusha/packages/contracts/src/index.ts) | Pure TypeScript domain models, 17 Question Type IDs, Signed Half-Point math types, commands, 54 domain events, and role-segregated projections. |
| [`@quiz/domain`](file:///d:/rajan/Projects/PrashnaManjusha/packages/domain/src/index.ts) | Pure deterministic 3-tier Finite State Machine (`QuizEngineReducer`), all 17 Question Type Plugins, Devanagari grapheme cluster segmenter (`Intl.Segmenter` + virama coalescer), Competition Ranking (`1, 2, 2, 4`), Elimination & Tie-Break evaluator, `assertNoSecretLeak` guard, and RFC 8785 JCS + SHA-256 tamper-evident hash chain verifier. |
| [`@quiz/storage`](file:///d:/rajan/Projects/PrashnaManjusha/packages/storage/src/index.ts) | Crash-safe SQLite (`node:sqlite` `WAL` + `synchronous = FULL`), `BEFORE UPDATE/DELETE` immutability triggers (`ERR_IMMUTABLE_LOG`), FTS5 trilingual question bank (`unicode61 remove_diacritics 0`), School/Team directory, SHA-256 content-addressed `AssetStore`, non-blocking `UsbBackupReplicator`, and `RecoveryManager`. |
| [`@quiz/ui-kit`](file:///d:/rajan/Projects/PrashnaManjusha/packages/ui-kit/src/index.ts) | Projector-grade 12-column Bento UI (`AudienceViewportShell` with 5% overscan safe margin and `3vh–8vh` font floors), WCAG AAA ($\ge 7.0:1$) `ContrastValidator`, Washed-Out Projector Simulator, trilingual dictionary & Devanagari numeral formatter, all 17 `<Stage_${TypeId} />` & `<Control_${TypeId} />` components, 16 Audience screen modes, and 15-cue `SoundManager`. |
| [`@quiz/bundle-engine`](file:///d:/rajan/Projects/PrashnaManjusha/packages/bundle-engine/src/index.ts) | Marathi/Hindi/English Excel & Google Forms CSV column mapper (`ExcelCsvColumnMapper`), UTF-8 BOM CSV exporter, `.quizbundle` (Levels A, B, C) & encrypted `.quizpack` (`QPMS_ENC_V1` `scrypt` + `AES-256-GCM`), deterministic `contentHash`, zip-slip guard, SHA-256 asset collision remapping, and `GoogleDriveBackupPlugin`. |
| [`@quiz/print-templates`](file:///d:/rajan/Projects/PrashnaManjusha/packages/print-templates/src/index.ts) | 19 offline Devanagari PDF templates (`PrintWorkerService` — Per-Team & Per-Member certificates, Joint Rank support, Audit & Scoreboard reports, Paper Fallback Pack, 16:9 Two-Slide-Per-Question Slide Deck) and `PaperFallbackSyncService`. |
| [`@quiz/app-desktop`](file:///d:/rajan/Projects/PrashnaManjusha/packages/app-desktop/src/index.ts) | Host coordinator (`CommandCoordinator`), PIN auth & 5s heartbeat lease failover (`AuthAndLeaseService`), dual-window projector topology & zero-outbound network guard (`DisplayTopologyManager`), Fastify + WebSocket LAN gateway (`LanGatewayServer`), 12-point `PreFlightValidator`, Multi-Year `AnalyticsService`, 17-type `DemoQuizSeed`, and `AppShell`. |

---

## Running Verification Suites

```powershell
# Run all Unit, Property-Based, Integration, and E2E Contract tests
npx.cmd vitest run
```
