# PrashnaManjusha (QPMS) — Master Phased Implementation Plan

## Goal Description

Build **PrashnaManjusha** (*Quiz Presentation & Management System*), an offline-first, crash-immune, dual-window desktop and local-network (LAN) application for conducting annual inter-school General Knowledge (GK) quiz competitions in Marathi, Hindi, and English.

This plan synthesizes and aligns:
- [Quiz-App-PRD.md.html](file:///d:/rajan/Projects/PrashnaManjusha/docs/Quiz-App-PRD.md.html) ( identical to [Quiz-App-PRD.md (1).html](file:///d:/Downloads/Quiz-App-PRD.md%20(1).html), v1.3 — all `FR-*`, `NFR-*`, `EC-01..46`, `T-01..19`, `AC-01..23`)
- [Architectural Discovery Log & Interview (Complete).md](file:///d:/rajan/Projects/PrashnaManjusha/docs/Architectural%20Discovery%20Log%20&%20Interview%20(Complete).md) & [Critical PRD Analysis & Interview (Batch 1).md](file:///d:/rajan/Projects/PrashnaManjusha/docs/Critical%20PRD%20Analysis%20&%20Interview%20(Batch%201).md)
- [Architecture Design Document (Part 1_ Core Engine & Data).md](file:///d:/rajan/Projects/PrashnaManjusha/docs/Architecture%20Design%20Document%20(Part%201_%20Core%20Engine%20&%20Data).md) & [Architecture Design Document (Part 2_ UI, Sync, Bundles & Plan).md](file:///d:/rajan/Projects/PrashnaManjusha/docs/Architecture%20Design%20Document%20(Part%202_%20UI,%20Sync,%20Bundles%20&%20Plan).md)
- [Master Functional Specification (SDD - EARS Notation).md](file:///d:/rajan/Projects/PrashnaManjusha/docs/Master%20Functional%20Specification%20(SDD%20-%20EARS%20Notation).md)
- [Principal QA Comprehensive Test Plan.md](file:///d:/rajan/Projects/PrashnaManjusha/docs/Principal%20QA%20Comprehensive%20Test%20Plan.md) & [TDD Execution Plan & Red-Phase Test Code.md](file:///d:/rajan/Projects/PrashnaManjusha/docs/TDD%20Execution%20Plan%20&%20Red-Phase%20Test%20Code.md)

> [!IMPORTANT]
> **Schedule & Scope Reality (10 Nov 2026 $\rightarrow$ ~15 Dec 2026)**: With ~35 days to the event and a strict "zero features cut" mandate, the work is structured into **7 sequential, test-gated phases (Phase 0 – Phase 6)** following strict **Red $\rightarrow$ Green $\rightarrow$ Refactor TDD**. Because `/plan` mode is active, no repository initialization or file modifications have been executed yet; **Phase 0 (`git init` + Monorepo & TDD Red-Phase Harness)** will execute immediately upon your approval of this plan.

---

## User Review Required

1. **Execution Scope After Plan Approval**: Confirm whether you want me to immediately execute **Phase 0 + Phase 1** (Git repo init, monorepo scaffolding, Red-phase tests, and Green implementation of `@quiz/contracts`, `@quiz/domain`, and `@quiz/storage`), or start with **Phase 0 only** and pause for review after each phase.
2. **Duplicate PRD File Cleanup**: [Quiz-App-PRD.md (1).html](file:///d:/Downloads/Quiz-App-PRD.md%20(1).html) and [Quiz-App-PRD.md.html](file:///d:/rajan/Projects/PrashnaManjusha/docs/Quiz-App-PRD.md.html) have identical SHA-256 hashes. During Phase 0 repository initialization, we will standardize `docs/` (lowercase directory name for cross-platform Linux/macOS compatibility) and keep `docs/Quiz-App-PRD.md.html` tracked in Git.

---

## Open Questions

The [Master Functional Specification (SDD - EARS Notation).md](file:///d:/rajan/Projects/PrashnaManjusha/docs/Master%20Functional%20Specification%20(SDD%20-%20EARS%20Notation).md#L457-L483) isolated 3 subtle cross-feature edge cases (`UNRESOLVED-01..03`), plus default product naming (`D13`):

> [!WARNING]
> Please confirm if you approve the proposed safe defaults below so we can lock them into `@quiz/domain` unit tests in Phase 1:
> 1. **`[UNRESOLVED-01]` Speed Bonus on Bounced Attempts (`FR-S-003` $\times$ `FR-RD-003`)**: Speed bonus applies **only** to the primary attempt (`attemptSeq === 1`). Bounced attempts receive a configurable bounce timer (default 15s) with `speedBonus = 0`.
> 2. **`[UNRESOLVED-02]` Wager Minimum Stake When Team Score $\le 0$ (`FR-C-002 #15` $\times$ `EC-24`)**: Using $\text{maxAllowedStake} = \min(\text{maxStake}, \max(\text{minStake}, \text{TeamScore}))$, a team at `0` (or negative) points can still wager up to `minStake` (e.g., 5 pts) so they are never dead-locked on a Wager question.
> 3. **`[UNRESOLVED-03]` Buzzer Pass Lockout & Penalty (`FR-F-032` $\times$ `FR-F-036`)**: If a team buzzes in and then says "Pass", that team is locked out of re-buzzing on that question and incurs `0` penalty by default (unless `penalizeBuzzerPass = true` is explicitly enabled on the round).
> 4. **Product Branding Default (`D13` / `FR-P-035`)**: Use **PrashnaManjusha (प्रश्नमंजुषा)** as the default replaceable product name across the UI and About screen while keeping package imports standardized as `@quiz/*` per the ADD and TDD plan.

---

## Architecture & Phased Dependency Map

```mermaid
flowchart TD
    P0["Phase 0: Git Init, pnpm Monorepo & TDD Red-Phase Harness"] --> P1A["Phase 1A: @quiz/contracts & @quiz/domain (Pure FSM, 17 Plugins, Half-Point Scoring, Undo, Hash Chain)"]
    P0 --> P1B["Phase 1B: @quiz/storage (SQLite WAL Sync=FULL, Immutability Triggers, FTS5, Async USB Replicator, Crash Recovery)"]
    P1A --> P2["Phase 2: @quiz/app-desktop Core (CommandCoordinator, Dual-Window Projector Manager, Fastify/WS LAN Server, Role PIN Auth)"]
    P1B --> P2
    P1A --> P3["Phase 3: @quiz/ui-kit (Bento Design System, Bundled OFL Devanagari Fonts, 17 Projector Stages & 17 Conductor Controls)"]
    P2 --> P4["Phase 4: Authoring, Registration & Live Quiz App Views (Question Bank Easy/Grid, Column-Mapping Importer, Live Conductor & Audience Windows, Pre-Flight)"]
    P3 --> P4
    P1B --> P5["Phase 5: @quiz/bundle-engine & @quiz/print-templates (.quizbundle/.quizpack ZIP64 + AES-256-GCM, Google Drive PKCE, 19 Devanagari PDFs, Paper Fallback)"]
    P3 --> P5
    P4 --> P6["Phase 6: Multi-Year Analytics, Demo Quiz, Guided Mode, Soak/Chaos Suite & Cross-OS Installers (Win/Mac/Linux)"]
    P5 --> P6
```

---

## Proposed Changes (Phased Execution Strategy)

### Phase 0: Repository Initialization, Monorepo Scaffolding & TDD Red-Phase Setup

**Goal**: Initialize the Git repository at the workspace root (`d:/rajan/Projects/PrashnaManjusha`), normalize `docs/` and `specs/` directories, configure the `pnpm` workspace monorepo, enforce package boundary rules (`eslint-plugin-boundaries`), and wire up the Vitest multi-project workspace with the initial TDD Red-phase tests from [TDD Execution Plan & Red-Phase Test Code.md](file:///d:/rajan/Projects/PrashnaManjusha/docs/TDD%20Execution%20Plan%20&%20Red-Phase%20Test%20Code.md).

#### [NEW] .gitignore
#### [NEW] package.json
#### [NEW] pnpm-workspace.yaml
#### [NEW] tsconfig.base.json
#### [NEW] vitest.workspace.ts
#### [NEW] eslint.config.mjs

```yaml
# pnpm-workspace.yaml
packages:
  - "packages/*"
```

```typescript
// vitest.workspace.ts
import { defineWorkspace } from 'vitest/config';

export default defineWorkspace([
  {
    test: {
      name: 'unit:domain',
      root: './packages/domain',
      include: ['test/**/*.unit.test.ts'],
      environment: 'node',
    },
  },
  {
    test: {
      name: 'integration:storage-and-bundles',
      root: './packages',
      include: [
        'storage/test/**/*.int.test.ts',
        'bundle-engine/test/**/*.int.test.ts',
        'print-templates/test/**/*.int.test.ts',
      ],
      environment: 'node',
      poolOptions: { threads: { singleThread: true } },
    },
  },
  {
    test: {
      name: 'e2e:contracts',
      root: './packages/app-desktop',
      include: ['test/**/*.e2e.test.ts'],
      environment: 'node',
    },
  },
]);
```

**Phase 0 Gate**:
- Git repository initialized on branch `main` with clean initial commit of `docs/` and `specs/`.
- `pnpm install` completes cleanly (executed with `BypassSandbox: true` per Windows pnpm rules).
- `pnpm vitest run` discovers the 3 Red-phase test suites (`unit:domain`, `integration:storage-and-bundles`, `e2e:contracts`) and fails predictably on unimplemented stubs (confirming TDD Red state).

---

### Phase 1: Pure Domain Engine (`@quiz/contracts` & `@quiz/domain`) + Crash-Safe Storage (`@quiz/storage`)

**Goal**: Build the mathematical and durability backbone of the system with 100% unit and integration test coverage before any UI is attached.

#### Component 1A: `@quiz/contracts` & `@quiz/domain` (Zero Node/OS/DB/UI Dependencies)

- **Contracts (`packages/contracts`)**:
  - `src/commands.ts`: `LiveCommandRequest`, `LiveCommandResponse`, all error codes (`400`, `401`, `403`, `409`, `422`, `423`, `500`).
  - `src/events.ts`: `QuizDomainEventEnvelope` and Zod schemas for all **54 canonical domain events** across 8 categories (Lifecycle, Teams/Draw, Round Flow, Question/Wager, Timers, Attempts/Buzz/Bounce, Rapid Fire, Corrections/Undo/Sync).
  - `src/projections.ts`: `PrivateConductorProjection`, `ScorerProjection`, `PublicAudienceProjection`.
  - `src/models.ts`: Logical entities (`Event`, `Quiz`, `Round`, `Question`, `QuestionVersion`, `QuizQuestion`, `School`, `Team`, `Draw`, `Attempt`, `ScoreAdjustment`, `EliminationDecision`, `Asset`, `Template`, `Settings`).
- **Pure Domain Engine (`packages/domain`)**:
  - `src/scoring/ScoringEvaluator.ts`: Signed integer **Half-Point** arithmetic (`1 pt = 2 hp`), `roundHalfUp`, base points (fixed / difficulty / question override), negative marking, timeout rules, linear speed bonus decay $\lfloor \text{maxBonus} \times t_{\text{rem}} / t_{\text{tot}} \rfloor$, bounce multiplier, score floor clamping, **Competition Ranking** (`1, 2, 2, 4` broken by draw order).
  - `src/plugins/QuestionPluginRegistry.ts` & `src/plugins/types/*.ts`: All **17 First-Class Question Type Plugins** implementing `QuestionTypePlugin<TTypeId, TConfig, TResponse, TPublicPayload>`:
    1. `MCQ_SINGLE`
    2. `MCQ_MULTI` (`ALL_OR_NOTHING` & `PROPORTIONAL`)
    3. `TRUE_FALSE`
    4. `FILL_BLANK`
    5. `PICTURE` (`OPTION` & `JUDGED`)
    6. `AUDIO_VIDEO` (`OPTION` & `JUDGED`, start/end window, play count)
    7. `MATCH` (`ALL_OR_NOTHING` & `PER_PAIR`, distractor support)
    8. `RAPID_FIRE` (circular pass queue, continuous burst clock, mid-burst undo without clock rewind, lump-sum award)
    9. `OPEN_ENDED`
    10. `SEQUENCE` (`ALL_OR_NOTHING` & `PER_POSITION`, seeded shuffle)
    11. `PIC_REVEAL` (`BLUR`, `TILES_GRID`, `ZOOM_OUT`, step decrement + floor)
    12. `CLUES` (progressive clues, step decrement + floor)
    13. `WORD_REVEAL` (`Intl.Segmenter('mr-IN', { granularity: 'grapheme' })` akshara-safe tiles)
    14. `NUMBER` (Closest-Number multi-team guess map `{ [teamId]: number }`, `SPLIT` vs `BOTH_FULL`)
    15. `WAGER` (cross-cutting wrapper enforcing `WAGER_COLLECTION` pre-state and stake cap)
    16. `ODD_ONE_OUT`
    17. `IDENTIFY`
  - `src/state-machines/QuizEngineReducer.ts`: 3-tier hierarchical FSM (Quiz $\rightarrow$ Round $\rightarrow$ Question + Timer sub-FSM), enforcing the **Legal Command Matrix** (ADD Section 6.3), idempotency (`commandId`), turn-based rotation invariant (`FR-RD-001` + `SEATING_AND_DRAW_ORDER` per `D7`), bounce rotation, buzzer lockout/reopen, and `UndoLastAction` / `RedoLastAction` (depth $\ge 100$) with `SPOILER_GUARD_HOLD` on undoing a revealed question (`EC-15`).
  - `src/elimination/EliminationEvaluator.ts`: `TOP_N_ADVANCE`, `BOTTOM_N_OUT`, `THRESHOLD`, `PERCENT_ADVANCE` over round or cumulative basis; cut-off & podium tie detection; Tie-Breaker state generator (`SUDDEN_DEATH` $\rightarrow$ `CLOSEST_NUMBER` $\rightarrow$ `CONDUCTOR_DECISION`).
  - `src/projections/ProjectionBuilder.ts`: Pure projection builders + `assertNoSecretLeak()` runtime guard (`NFR-064`, `FR-F-050`, `AC-09`).
  - `src/hash-chain/HashChainVerifier.ts`: RFC 8785 JSON Canonicalization Scheme (JCS) + SHA-256 chain generator and verifier (`GENESIS` $\rightarrow \text{seq } N$).

#### [NEW] packages/contracts/src/index.ts
#### [NEW] packages/domain/src/scoring/ScoringEvaluator.ts
#### [NEW] packages/domain/src/plugins/QuestionPluginRegistry.ts
#### [NEW] packages/domain/src/state-machines/QuizEngineReducer.ts
#### [NEW] packages/domain/src/elimination/EliminationEvaluator.ts
#### [NEW] packages/domain/src/projections/ProjectionBuilder.ts
#### [NEW] packages/domain/src/hash-chain/HashChainVerifier.ts

---

#### Component 1B: `@quiz/storage` (SQLite WAL, FTS5, Content-Addressed Assets, USB Replicator & Crash Recovery)

- `src/schema.sql` & `src/SqliteEventStore.ts`:
  - `better-sqlite3` configured with `PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA trusted_schema = OFF;`.
  - All physical tables (`events`, `quizzes`, `rounds`, `questions`, `question_versions`, `quiz_questions`, `schools`, `teams`, `draws`, `quiz_events`, `quiz_state_snapshots`, `timer_checkpoint`, `assets`, `templates`, `settings`, `backup_records`, `app_runtime_state`).
  - `BEFORE UPDATE` and `BEFORE DELETE` triggers on `quiz_events` raising `ERR_IMMUTABLE_LOG` (`FR-U-002`, `AC-07`), with explicit exception only for one-click deletion of `PRACTICE` quizzes (`FR-PR-002`, `AC-15`).
  - `questions_fts` virtual FTS5 table (`tokenize = 'unicode61 remove_diacritics 0'`) preserving Devanagari matras and virama (`< 50 ms` search across 5,000+ trilingual questions, `FR-B-002`) + normalized text hash duplicate detector (`FR-B-004`) + automatic versioning on used questions (`FR-B-005`).
- `src/AssetStore.ts`:
  - Content-addressed asset storage (`<appData>/assets/sha256_<hex>.<ext>`), size validation (warn $>5\text{ MB}$, hard cap $25\text{ MB}$), `sharp` offline image downscaling on import (`FR-P-033`), and MIME magic-byte verification.
- `src/UsbBackupReplicator.ts`:
  - Worker thread tailing committed `quiz_events` into `<backupDir>/QuizBackups/<quizId>/events.jsonl` and backup SQLite replica without blocking the primary thread (`< 15 ms` primary ACK even when USB stalls or disconnects, `EC-06`, `AC-04`).
  - Automatic catch-up batch streaming (`usb_last_seq + 1 .. host_last_seq`) upon USB drive re-insertion.
  - Periodic snapshot generator every 50 actions or 120 seconds, retaining at least the last 20 snapshots (`FR-X-011`).
- `src/RecoveryManager.ts`:
  - Detects `clean_shutdown === 0` on startup, verifies the event hash chain, loads the latest valid `quiz_state_snapshots` row + subsequent `quiz_events`, restores active timers as `PAUSED` at `timer_checkpoint.remaining_ms` (`FR-F-015`), and exposes 1-click `Resume` (`RTO < 10s`, `AC-03`).

#### [NEW] packages/storage/src/schema.sql
#### [NEW] packages/storage/src/SqliteEventStore.ts
#### [NEW] packages/storage/src/AssetStore.ts
#### [NEW] packages/storage/src/UsbBackupReplicator.ts
#### [NEW] packages/storage/src/RecoveryManager.ts
#### [NEW] packages/storage/src/QuestionBankRepository.ts
#### [NEW] packages/storage/src/TeamDirectoryRepository.ts

**Phase 1 Gate**:
- All unit tests (`TC-U-001..009`, worked examples `T-01..T-16`, `fast-check` property tests) and storage integration tests (`TC-I-001..004`, including `SIGKILL` crash recovery and USB unplug simulation) pass 100%.

---

### Phase 2: Electron Host Core, Dual-Window Projector Manager & LAN WebSocket Gateway (`@quiz/app-desktop`)

**Goal**: Wire the domain and storage engines into the Electron Main Process, implement multi-display projector management with HDMI unplug resilience, enforce role PIN authentication with brute-force lockouts, and serve secondary Conductor/Scorer/Viewer devices over an offline LAN Fastify + WebSocket server.

- `src/main/CommandCoordinator.ts`:
  - Single serialized entry point for both local IPC (`qpms:command:dispatch`) and LAN REST/WS (`POST /api/v1/live/command`).
  - Enforces Role permissions (Permission Matrix Section 4.1), single active Conductor control lease (`activeConductorDeviceId`, `FR-R-003`, `EC-02`), optimistic concurrency (`expectedSeq`), idempotency (`commandId`), monotonic clock injection (`process.hrtime.bigint()`), synchronous SQLite WAL commit, and role-filtered broadcast (`PrivateConductorProjection`, `ScorerProjection`, `PublicAudienceProjection`).
- `src/main/AuthAndLeaseService.ts`:
  - Salted `crypto.scrypt` (`N=32768, r=8, p=1, keylen=64`) password/PIN verification (`FR-R-002`).
  - Rate-limiter locking a role for 60s (`423 ERR_ROLE_LOCKED_OUT`) after 5 failed attempts (`EARS-R-002`).
  - WebSocket ping/pong heartbeat every 2s; auto-reverts Conductor lease to `HOST_LOCAL` if a roaming tablet drops Wi-Fi for $>5\text{ s}$ or when Host clicks "Take Over Control" (`EARS-R-004`, `FR-E-011`).
- `src/main/DisplayTopologyManager.ts`:
  - Opens Main Window (Conductor/Admin) and frameless Fullscreen Audience Window on external projector display (`FR-E-004`).
  - Handles `display-removed` / `display-added` / `display-metrics-changed` (`EC-07`, `FR-P-018`): parks Audience window safely on HDMI unplug, raises Host alert, and snaps back to projector fullscreen in $< 200\text{ ms}$ on re-plug.
  - Activates `powerSaveBlocker.start('prevent-display-sleep')` while a quiz is Live (`FR-X-024`, `EC-26`) and intercepts window close (`before-quit` / `close` confirmation dialog `FR-X-023`, `EC-33`).
  - Enforces zero outbound network connections (`session.defaultSession.webRequest.onBeforeRequest`) except explicit Admin-triggered Google Drive uploads (`NFR-060`, `AC-14`).
- `src/main/LanGatewayServer.ts`:
  - Fastify + `@fastify/websocket` listening on `0.0.0.0:4500` (with fallback port selection), mDNS `quizhost.local` advertisement, local IP change watcher (`EC-27`), and QR code generator (`FR-E-005`).
  - Endpoints: `POST /api/v1/auth/session`, `POST /api/v1/live/lease/takeover`, `POST /api/v1/live/command`, `GET /api/v1/live/state`, `GET /ws/v1/live`, `GET /api/v1/assets/:assetId`, and optional LAN Team Registration endpoint (`FR-D-014`).

#### [NEW] packages/app-desktop/src/main/index.ts
#### [NEW] packages/app-desktop/src/main/CommandCoordinator.ts
#### [NEW] packages/app-desktop/src/main/AuthAndLeaseService.ts
#### [NEW] packages/app-desktop/src/main/DisplayTopologyManager.ts
#### [NEW] packages/app-desktop/src/main/LanGatewayServer.ts
#### [NEW] packages/app-desktop/src/preload/index.ts

**Phase 2 Gate**:
- Layer 3 E2E contract tests (`TC-E2E-001..003`) pass: PIN lockout, Conductor lease takeover & 5s Wi-Fi drop auto-recovery, Audience secrecy over WebSocket/IPC, idempotent double-click handling, and outbound network blocker verification.

---

### Phase 3: Projector-Grade Bento UI System, Multilingual Typography & 17 Bespoke Question Components (`@quiz/ui-kit`)

**Goal**: Build the shared design system, bundle open-license Marathi/Hindi/English fonts, enforce WCAG AAA $\ge 7:1$ projector contrast and viewport-relative font floors (`FR-P-004`), and create the 17 bespoke Audience Stage components and 17 Conductor Control surfaces.

- **Bundled Fonts & Localization (`packages/ui-kit/src/assets/fonts` & `src/i18n`)**:
  - Offline SIL OFL bundled fonts: `Noto Sans Devanagari` (400–800), `Tiro Devanagari Marathi`, `Mukta`, `Plus Jakarta Sans`, `JetBrains Mono` (`FR-P-009`, `NFR-070`).
  - HarfBuzz OpenType feature settings (`"akhn" 1, "rphf" 1, "blwf" 1, "half" 1, "vatu" 1, "cjct" 1`) for flawless Marathi/Hindi conjuncts (जोडाक्षरे like क्ष, ज्ञ, ष्ट्र, र्‍य).
  - Complete UI translations (`mr`, `hi`, `en`) + Latin/Devanagari numeral formatter (`NFR-024`, `NFR-041`).
- **Bento Layout & Accessibility Primitives (`packages/ui-kit/src/bento`)**:
  - `AudienceViewportShell.tsx`: `5vw / 5vh` overscan safe margin (`FR-P-007`), 12-column CSS Bento grid adapting to `4:3` (`1024×768`), `16:10`, and `16:9` (`1080p`/`4K`), Dark & Light themes (`FR-P-003`), `Reduce motion` support (`FR-P-010`), cursor/scrollbar hiding (`FR-P-001`), and Washed-Out Projector Simulator filter (`contrast(0.55) brightness(1.25) saturate(0.6)`).
  - Strict viewport typography tokens: `--font-question: max(5vh, 28px)` (auto-switching to `TextFocusBentoLayout` for $>220$ chars per `FR-P-006`), `--font-option: max(4vh, 22px)`, `--font-timer: max(8vh, 44px)`, `--font-meta: max(3vh, 18px)`.
  - Triple-redundant status indicators (`FR-P-012`, `FR-P-013`): Neutral Amber (`#F59E0B` + `◆ SELECTED`), Locked Indigo/Gold (`🔒 LOCKED`), Correct Emerald (`#10B981` + `✔ CORRECT`), Wrong Crimson (`#EF4444` + `✖ WRONG` + diagonal stripe).
  - `ContrastValidator.ts`: WCAG AAA $\ge 7.0:1$ luminance ratio calculator for the Branding Editor (`FR-P-005`).
- **17 Audience Stage Components (`<Stage_${TypeId} />`) & 17 Conductor Control Components (`<Control_${TypeId} />`)**:
  - Adaptive option grids (2–10 options, `A..J` or `क..ज्ञ`, option images `FR-C-006..007`), zoomable Picture stage, pre-loaded Audio waveform & picture-in-tile Video player (`FR-C-009`), SVG bezier Match-the-Following connector lines, Rapid-Fire live burst queue & dramatic Burst Summary grid, FLIP-animated Sequence cards, progressive Blur/Tile/Zoom Picture Reveal, Clue stack, Devanagari grapheme Word Reveal board, Closest-Number delta number line, Wager pre-question prompt card, Odd-One-Out grid, and cinema Identify frame.
- **16 Non-Question Audience Screen Modes (`FR-P-011`)**:
  - `Welcome`, `TeamDraw` (animated seeded draw), `RoundSeatingOrder` (`D7`), `RoundIntro`, `LeaderboardInterstitial`, `RoundSummary`, `EliminationAnnouncement` (all-at-once or bottom-up reveal), `FinalPodium` (3rd $\rightarrow$ 2nd $\rightarrow$ 1st + special mentions), `HoldBlank` (1-click panic screen), `Paused`, `RecoveryWait`, `SpoilerGuardHold`, and `PracticeWatermark`.
- **Original/OFL Sound Engine (`packages/ui-kit/src/audio/SoundManager.ts`)**:
  - Ships with 15 synthesized/OFL sound cues (`FR-P-020`, `FR-P-021`), per-quiz/round/question toggles, and 1-key Master Mute (`FR-P-022`).

#### [NEW] packages/ui-kit/src/bento/AudienceViewportShell.tsx
#### [NEW] packages/ui-kit/src/bento/ContrastValidator.ts
#### [NEW] packages/ui-kit/src/stages/QuestionStageDispatcher.tsx
#### [NEW] packages/ui-kit/src/controls/ConductorControlDispatcher.tsx
#### [NEW] packages/ui-kit/src/screens/AudienceScreenRouter.tsx
#### [NEW] packages/ui-kit/src/audio/SoundManager.ts

**Phase 3 Gate**:
- Component and visual unit tests verify all 17 question types render across `mr`/`hi`/`en` (Single, Stacked, Side-by-Side language modes), enforce the $\ge 3\text{ vh}$ minimum font size at both `1024×768` and `1920×1080`, and pass the 7:1 contrast and Devanagari grapheme segmentation checks (`TC-U-009`).

---

### Phase 4: Authoring, Team Registration, Quiz Builder & Live Conductor Console (`@quiz/app-desktop` Renderer + `@quiz/bundle-engine` Importers)

**Goal**: Deliver the complete teacher-facing application workflows: Organization Profile & Branding, Question Bank (Easy + Spreadsheet Grid + Live Audience Preview), Team Registration (Phone Quick-Add + Grid + Google Forms Excel/CSV Column-Mapping Importer), Quiz & Round Builder, Pre-Flight Check, and the zero-scroll Live Conductor Panel.

- **Organization Profile, Asset Library & Settings (`FR-P-030..035`)**:
  - Configure school name, address, board affiliation, contact details, event title/tagline, signatories with signature images in `mr`/`hi`/`en`, global asset library with usage tracking, backup drive selector, and role PIN setup.
- **Question Bank & Authoring (`FR-B-001..013`)**:
  - Accessible to both **Admin and Conductor** (`FR-B-013`).
  - **Easy Mode** (guided single-question editor with autosave draft `FR-B-011` and live Audience Screen preview toggleable across `mr`/`hi`/`en` and Dark/Light themes `FR-B-010`) and **Spreadsheet Grid Mode** (`FR-B-012`) for rapid bulk entry.
  - FTS5 instant search/filter bar, saved filter views (`FR-B-003`), duplicate detector (`FR-B-004`), "Used in" history badge (`FR-B-007`, `FR-B-008`), and bulk actions (`FR-B-009`).
- **Teams, School Directory & Registration (`FR-D-001..014`, `FR-IE-001..005`)**:
  - **School Directory** (`FR-D-009`) to merge spelling variants across districts/states.
  - **Phone Quick-Add Dialog** (`FR-D-011a`: keyboard-only `Tab`/`Enter` flow, live duplicate warning, school autocomplete, caller read-back summary) and **Registration Spreadsheet Grid** (`FR-D-011b`).
  - **Bulk Excel/CSV Column-Mapping Wizard** (`FR-D-010`, Appendix B): maps arbitrary Google Forms / Excel headers (including Marathi headers like `शाळेचे नाव`, `गटाचे नाव`), splits combined member cells, detects merged cells/formulas (`EC-22`), runs a mandatory **Dry Run** validation report (`FR-IE-002`, `AC-12`), and exports confirmation lists (`FR-D-012`).
  - Event-day **Check-in Desk** (`FR-D-004`) and reproducible **Seeded Team Draw** (`FR-D-005`).
- **Event, Quiz & Round Builder (`FR-A-001..022`, `FR-RD-001..007`)**:
  - Guided Quiz Creation Wizard (`NFR-020`), drag-and-drop rounds (`FR-A-008`), reusable Round Templates (`FR-A-007`), Reserve Question Pool (`FR-RD-007`), Quiz Validator & duration estimator (`FR-A-010..012`), and **Pre-Flight Check** (`FR-F-060..062`: disk space, backup drive write test, media playability check, 3-language font check, projector display check, test tone, crash-recovery test).
- **Live Conductor Panel, Scorer View & Audit Viewer (`FR-F`, `FR-S`, `FR-U`)**:
  - Zero-scroll layout optimized for `1366×768` (`NFR-023`) with touch-sized action buttons, configurable keyboard shortcuts (`FR-F-024`), Safety Lock (`FR-F-023`), 1-click Hold/Blank panic button (`FR-F-021`), live Audience thumbnail mirror (`FR-F-051`), Score Preview before Confirm (`FR-S-006`), plain-language Undo/Redo preview (`FR-U-015`), Buzzer keypad (`1–9` + multi-digit), Manual Score Adjustment & Attempt Result Correction modals (`FR-S-020..023`), Elimination Review & Tie-Breaker console (`FR-S-031..044`), Private Notes (`FR-F-025`), and filterable/exportable Audit Log (`FR-U-004..006`).

#### [NEW] packages/bundle-engine/src/importers/ExcelCsvColumnMapper.ts
#### [NEW] packages/bundle-engine/src/importers/QuestionBankImporter.ts
#### [NEW] packages/app-desktop/src/renderer/views/AdminDashboardView.tsx
#### [NEW] packages/app-desktop/src/renderer/views/QuestionBankView.tsx
#### [NEW] packages/app-desktop/src/renderer/views/TeamRegistrationView.tsx
#### [NEW] packages/app-desktop/src/renderer/views/QuizBuilderView.tsx
#### [NEW] packages/app-desktop/src/renderer/views/PreFlightModal.tsx
#### [NEW] packages/app-desktop/src/renderer/views/ConductorConsoleView.tsx
#### [NEW] packages/app-desktop/src/renderer/views/ScorerAndAuditView.tsx

**Phase 4 Gate**:
- Integration test `TC-I-005` (Marathi Google Forms XLSX column-mapping dry-run, merged-cell detection, UTF-8 BOM CSV round-trip) passes.
- Full end-to-end turn-based and buzzer rounds can be authored, checked in, drawn, pre-flight checked, and conducted across the Conductor and Audience windows.

---

### Phase 5: Portable `.quizbundle`, `.quizpack`, Google Drive Backup & 19 Offline Devanagari PDFs (`@quiz/bundle-engine` & `@quiz/print-templates`)

**Goal**: Implement complete offline portability (`.quizbundle` Levels A, B, C with deterministic content hashing and live handover), full disaster recovery (`.quizpack` + optional encrypted Google Drive backup), and all 19 printable Marathi/Hindi/English PDF documents plus Paper Fallback sync.

- **Portable `.quizbundle` & `.quizpack` Engine (`packages/bundle-engine`)**:
  - Streaming ZIP64 packer/unpacker supporting `> 2 GB` media bundles (`FR-QB-010`) with FAT32 4 GB warning (`EC-45`) and 2× free-space check (`EC-41`).
  - Deterministic `manifest.contentHash` via RFC 8785 JCS (`FR-QB-007`, `T-18`).
  - Optional `scrypt` + `AES-256-GCM` authenticated encryption envelope (`FR-QB-023`, `AC-23`).
  - Pre-extraction security guard rejecting `..`, absolute paths, symlinks, and unknown file types (`FR-QB-043`, `EC-42`), staging checksum verification (`FR-QB-032`, `EC-37`), SHA-256 asset deduplication with filename collision remapping (`FR-QB-036`, `T-19`), re-import detection (`FR-QB-035`, `AC-22`), and Level C **Handover** source locking (`FR-QB-042`, `AC-20`).
  - Optional LAN "Send to device" one-time download link/QR (`FR-QB-047`).
- **Google Drive Backup Plugin (`packages/bundle-engine/src/cloud/GoogleDriveBackupPlugin.ts`)**:
  - Plug-in destination interface (`connect`, `disconnect`, `upload`, `list`, `download`, `delete`, `status` per `FR-X-045`).
  - System browser OAuth 2.0 PKCE loopback (`127.0.0.1:<ephemeral_port>`) with narrow `drive.file` scope (`FR-X-042`), OS `safeStorage` token encryption (`FR-X-044`), resumable chunked upload with `PENDING_UPLOAD` offline queue (`FR-X-043`), and Pre-Flight 48h token-expiry check (`Q4.4`).
- **19 Print-Ready Multilingual PDF Templates & Paper Fallback (`packages/print-templates`)**:
  - Hidden Electron Print Worker Window rendering React + `@media print` CSS templates (`A4` default, `A5` and `Letter` optional) via `webContents.printToPDF()` with bundled OFL Devanagari fonts and `useFitTextToBox` overflow protection (`FR-AR-001..008`, `AC-13`):
    1–5. Winner, Runner-Up, Second Runner-Up, Participation, and Special Mention Certificates (**both Per-Team and Per-Member sets** in `mr`, `hi`, and `en`, with 3 design variants, custom placeholders, signatory signatures, and automatic `DRAFT` watermark before final result confirmation `FR-AR-004`).
    6–7. Appreciation Certificate & School Participation Certificate.
    8–10. Final Result Sheet, Round-Wise Score Sheet, Team-Wise Performance Report handout.
    11–12. Team ID Cards (with check-in QR) & Table Name Cards.
    13–14. Judges' Question Paper & Compact Answer Key.
    15–19. Check-in/Attendance Sheet, Draw Sheet (with seed), Elimination Report, Audit Report, Quiz Summary Report, Question Usage Report, Event Run Sheet / Programme.
  - **Paper Fallback Pack & Slide-Deck PDF (`FR-PF-001..007`)**:
    - Printable Conductor Run Sheet, per-round Scoring Grids, Master Score Sheet, Buzzer Log, Elimination Worksheet, Tie-Breaker Sheet, "Print Current Standing" live button (`FR-PF-003`), and 16:9 progressive **Slide-Deck PDF** (`FR-PF-002`).
    - **Offline Sync Entry Modes (`FR-PF-004..006`, `Q4.5`)**: Both **Quick Carry-Over Mode** (30-second mid-quiz score carry-over per team to resume live immediately) and **Full Grid Entry Mode** (post-event question-by-question entry audited as `manually entered after the fact`, `AC-16`).

#### [NEW] packages/bundle-engine/src/QuizBundleService.ts
#### [NEW] packages/bundle-engine/src/QuizPackService.ts
#### [NEW] packages/bundle-engine/src/crypto/BundleCryptoEnvelope.ts
#### [NEW] packages/bundle-engine/src/cloud/GoogleDriveBackupPlugin.ts
#### [NEW] packages/print-templates/src/PrintWorkerService.ts
#### [NEW] packages/print-templates/src/templates/CertificateTemplates.tsx
#### [NEW] packages/print-templates/src/templates/ReportAndSheetTemplates.tsx
#### [NEW] packages/print-templates/src/templates/PaperFallbackTemplates.tsx
#### [NEW] packages/print-templates/src/templates/SlideDeckFallbackTemplate.tsx

**Phase 5 Gate**:
- Integration tests `TC-I-006` (`.quizbundle` deterministic hash `T-18`, asset deduplication `T-19`, Level C handover `AC-20`, wrong passphrase rejection `AC-23`, path-traversal rejection `EC-42`), `TC-I-007` (offline Marathi/Hindi PDF generation with `NotoSansDevanagari` subset embedding and 0px overflow on long school names), and `TC-I-008` (Google Drive PKCE + resumable upload recovery) all pass.

---

### Phase 6: Multi-Year Analytics, Demo/Practice/Guided Modes, Hardening & Cross-OS Packaging

**Goal**: Complete the multi-year Analytics engine and Public Results View, bundle the out-of-the-box Demo Quiz (all 17 question types in 3 languages), add Practice Mode & Guided Coach Marks, deliver trilingual User Guides, and configure offline installers for Windows, macOS, and Linux.

- **Multi-Year Analytics & Public Results View (`FR-AN-001..006`)**:
  - Offline SQL + domain aggregation computing all 7 metric areas (Team, School/District/State, Question item analysis & option-choice distribution + discrimination index, Category/Type/Language accuracy, Round margins & rank jumps, Event pace timeline, and 10-year Multi-Year trends) in $< 3\text{ s}$.
  - Interactive charts (bar, line, heatmap, distribution) exportable to PDF, XLSX, CSV, and PNG.
  - **Public-Facing Results View** (`FR-AN-003`, `FR-AN-004`, `D3`): shows final standings, round-wise table, and highlights while stripping all internal-only data (category performance hidden by default, toggleable live by Admin/Conductor).
- **Practice Mode, Built-In Demo Quiz, Run-Through & Rehearsal Checklist (`FR-PR-001..006`)**:
  - Built-in **Demo Quiz** (`FR-PR-003`) featuring all 17 question types across 3 rounds in Marathi, Hindi, and English with sample media and teams.
  - **Practice Mode** (`FR-PR-001..002`, `AC-15`) with fake teams, `PRACTICE` watermark, isolated from official analytics/certificates, and 1-click delete.
  - **Guided Mode** coach marks (`FR-PR-004`), fast-forward **Run-Through** projector & sound tester (`FR-PR-005`), **Rehearsal Checklist** (`FR-PR-006`), "Verify Results" replay tool (`NFR-012`), Personal Data Anonymizer (`NFR-063`), Diagnostics Bundle exporter (`NFR-072`), and Open-Source License viewer (`NFR-070`).
- **Trilingual User Documentation (`NFR-075`)**:
  - Quick-Start Guide, Conductor's Guide, Admin Guide (including 1-click Google Cloud OAuth "Publish App" steps and OS gatekeeper bypass visual guide), and 1-Page Event-Day Checklist in **Marathi, Hindi, and English**.
- **Self-Contained Offline Installers (`FR-E-001..002`, `ADR-012`)**:
  - `electron-builder` configuration producing self-contained offline installers: Windows `.exe` (NSIS), macOS `.dmg` (with `Install-Mac.command` quarantine helper), and Linux `.AppImage` + `.deb` (for Ubuntu 24.04 LTS & Arch/Omarchy).

#### [NEW] packages/app-desktop/src/renderer/views/AnalyticsDashboardView.tsx
#### [NEW] packages/app-desktop/src/renderer/views/PublicResultsView.tsx
#### [NEW] packages/app-desktop/src/main/seed/DemoQuizSeed.ts
#### [NEW] packages/app-desktop/electron-builder.yml
#### [NEW] docs/user-guides/Quick-Start-and-Checklist-MR-HI-EN.md

---

## Verification Plan

### Automated Tests

Every phase is gated by automated Vitest and Playwright suites defined in [Principal QA Comprehensive Test Plan.md](file:///d:/rajan/Projects/PrashnaManjusha/docs/Principal%20QA%20Comprehensive%20Test%20Plan.md):

```powershell
# 1. Layer 1: Pure Domain Unit & fast-check Property-Based Tests (TC-U-001..009, T-01..T-16)
pnpm vitest run --project unit:domain

# 2. Layer 2: SQLite WAL Durability, SIGKILL Crash Recovery, FTS5, .quizbundle & Offline PDF Integration Tests (TC-I-001..008, T-17..T-19)
pnpm vitest run --project integration:storage-and-bundles

# 3. Layer 3: Electron Dual-Window, LAN WebSocket Sync, Lease Failover & Secrecy E2E Tests (TC-E2E-001..003, AC-01..23)
pnpm vitest run --project e2e:contracts

# 4. Chaos & Soak Test Suite (SIGKILL at every FSM state, USB removal EIO, Disk Full ENOSPC, 8-hour simulated soak)
pnpm --filter @quiz/storage test:chaos

# 5. Full Workspace Typecheck, Boundary Lint & Coverage Gate
pnpm run lint && pnpm run typecheck && pnpm vitest run --coverage
```

### Manual Verification & Hardware Rehearsal Gates

1. **Projector & Dual-Display Verification (`SPIKE-2`, `AC-18`)**:
   - Launch the app with an external display/projector connected; verify the Audience screen opens fullscreen on the secondary display, survives HDMI unplug/re-plug (`EC-07`), and passes the Washed-Out Projector Simulator legibility check in Marathi, Hindi, and English.
2. **Offline Marathi/Hindi Certificate & Paper Pack Print Check (`SPIKE-3`, `AC-13`)**:
   - Generate Winner and Participation Certificates (Per-Team and Per-Member) and the Paper Fallback Pack in Marathi, Hindi, and English; inspect Devanagari conjunct rendering (`क्ष`, `ज्ञ`, `ष्ट्र`, `र्‍य`) and verify zero text clipping on long school names.
3. **Cross-Machine `.quizbundle` Round-Trip (`AC-19`, `AC-20`)**:
   - Export the Demo/Test Quiz as a `.quizbundle` (Levels B and C with Handover), import on a clean environment with network disabled, run Pre-Flight, and verify identical state, media playback, and scores.
