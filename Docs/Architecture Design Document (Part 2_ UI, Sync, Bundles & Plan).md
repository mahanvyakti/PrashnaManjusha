Quiz Presentation & Management System — Architecture Design Document (ADD)

Part 2: Dual-Window & LAN Sync, Bento UI, Devanagari PDF Engine, Bundles, Security, Testing, ADRs & 59-Day Plan

Metadata

Value

Document ID

ADD-QPMS-2026-V1 (Part 2 of 2)

Version

1.0.0 — Final for Implementation

Date

17 October 2026

Paired Document

ADD-QPMS-2026-V1 (Part 1: Core Engine, 17-Type Plugin Registry, Event Catalogue & Storage)

8. Multi-Display Management & Real-Time LAN Synchronization Protocol

8.1 Dual-Window Projector Management (FR-E-004, EC-07, FR-P-018)

The Electron Main process manages display topology via a dedicated DisplayTopologyManager wrapping Electron's screen API:

Automatic Projector Detection & Persistence:

On launch and on screen.on('display-added' | 'display-removed' | 'display-metrics-changed'), the manager inspects screen.getAllDisplays().

If an external display (Projector) is present, the AudienceWindow (BrowserWindow with frame: false, fullscreen: true, autoHideMenuBar: true) is positioned on the external display's bounds.

The external display's id and bounds are saved in device-local settings so it remembers the projector automatically.

Projector Cable Unplug Resilience (EC-07):

If the HDMI/VGA cable is bumped or unplugged mid-quiz (display-removed), the Audience Window is never destroyed. It smoothly parks into a minimized/background state while raising a non-blocking banner on the Conductor Panel ("Projector Display Disconnected — Waiting for signal").

The instant the cable reconnects (display-added), the window snaps back to full-screen on the projector in < 200 ms with zero state loss or page reload.

Live Thumbnail Mirror (FR-F-051):

The Conductor Panel renders a live 16:9 / 4:3 scaled-down React preview component bound to the exact PublicAudienceProjection JSON payload (and verified via periodic AudienceWindow.webContents.capturePage() during Pre-Flight), guaranteeing the Conductor always sees 100% of what the hall sees.

8.2 Local Network (LAN) WebSocket Sync Protocol (FR-E-005..013, FR-F-003)

To support a roaming Conductor tablet (iPad/Android), Scorer laptops, and optional secondary projectors over a local Wi-Fi router with zero internet:

Embedded Server: Fastify + @fastify/websocket listening on 0.0.0.0:<port> (auto-selecting port 4500 or next available) and broadcasting mDNS (quizhost.local) + rendering a high-contrast Connection QR Code (http://192.168.x.x:4500) on the Host Connection Drawer.

Three Strictly Segregated Projection Channels (Enforces FR-F-050 & AC-09):
When any event seq is committed, the ProjectionBuilder produces three distinct state objects in memory:

PrivateConductorProjection: Sent only to authenticated ADMIN and CONDUCTOR sockets. Contains correct answers, accepted answer hints, internal notes, difficulty/category tags, and reserve pool previews.

ScorerProjection: Sent only to authenticated SCORER sockets. Contains full team scores, round-by-round grids, audit log stream, and answer correctness only if Admin enabled scorerCanSeeAnswersBeforeReveal.

PublicAudienceProjection: Sent to the Audience Window and public VIEWER sockets. Physically lacks fields for unrevealed options, correctOptionId, acceptedAnswers, explanation (until EXPLANATION_SHOWN), category, difficulty, tags, or notes.

Automated Security Gate (NFR-064): Before every broadcast on the PUBLIC channel, a runtime guard assertNoSecretLeak(publicPayload, currentQuestionSnapshot) scans the serialized JSON string to verify that neither the unrevealed answer key nor explanation substring is present.

Idempotent Command & Reconnect Resync Flow (FR-E-010, FR-F-003):

[LAN Client (Conductor Tablet / Scorer)]                     [Electron Host Main Process]
                   │                                                       │
                   │─── 1. WS Connect + Auth Token (Role: CONDUCTOR) ─────>│
                   │<── 2. HELLO_SYNC { currentSeq: 84, fullProjection } ──│
                   │                                                       │
                   │─── 3. COMMAND { cmdId: "uuid-1", expectedSeq: 84,     │
                   │                 type: "ConfirmAnswer", payload } ────>│
                   │                                                       │── Validate Role & Lease
                   │                                                       │── Check cmdId in SQLite
                   │                                                       │── Persist Seq #85 (fsync)
                   │<── 4. EVENT_COMMITTED { seq: 85, cmdId: "uuid-1",     │
                   │                         deltaProjection } ────────────│
                   │                                                       │
        (Wi-Fi Drops for 45s)                                   (Host continues uninterrupted;
                   x                                             Host Conductor takes over at Seq #86)
                   │                                                       │
                   │─── 5. WS Auto-Reconnect { lastSeenSeq: 85 } ─────────>│
                   │<── 6. FULL_RESYNC { currentSeq: 88, fullProjection,   │
                   │                     controlHolder: "HOST_LOCAL" } ────│


Single Active Conductor Lease (FR-R-003, FR-E-011, EC-02):

At any instant, activeConductorDeviceId holds the exclusive write lease (default: HOST_LOCAL).

Any secondary device logged in as CONDUCTOR renders in View-Only Mirror Mode with a top banner: "Control held by Host Laptop — [Take Over Control (PIN)]".

If a roaming tablet holds control and its WebSocket heartbeat (ping/pong every 2s) times out after 5s, or if the user clicks "Take Control Here" on the Host laptop, activeConductorDeviceId immediately reverts to HOST_LOCAL (audited).

9. Presentation Engine (Bento UI), Internationalization & Devanagari PDF Architecture

9.1 Projector-Grade Bento UI & Resolution Scaling (FR-P-001..018)

Pure Viewport-Relative Sizing (FR-P-004, FR-P-007):

The Audience Screen root container uses a 5vw / 5vh safe overscan padding (FR-P-007) and CSS Grid (grid-template-columns: repeat(12, 1fr); grid-auto-rows: minmax(0, 1fr)).

Typography uses clamp() and viewport-height (vh) units so it scales seamlessly from 1024×768 (4:3 XGA) to 3840×2160 (16:9 4K) without reload (FR-P-018):

--font-question: max(5vh, 28px) (Wait/Focus mode scales up to 6.5vh; long text $>220$ chars switches to full-width TextFocusBentoLayout at strictly $\ge 5\text{ vh}$).

--font-option: max(4vh, 22px)

--font-timer: max(8vh, 44px) (tabular-nums monospace/display)

--font-meta: max(3vh, 18px) (Strict floor: nothing on the Audience screen is ever smaller than 3vh).

Low-Contrast Projector & Colour-Blind Safety (FR-P-005, FR-P-012, FR-P-013):

Built-in WCAG AAA Contrast Calculator in the Branding Editor blocks or warns whenever background/foreground luminance contrast drops below 7.0 : 1.

Pre-Flight "Washed-Out Projector Simulator" Toggle: Applies a CSS SVG filter (contrast(0.55) brightness(1.25) saturate(0.6)) to preview how the current theme looks on an aging 2,000-lumen school hall projector with ambient daylight.

Triple-Redundant Status Signalling:

Selected (Provisional): Neutral Warm Amber border (#F59E0B), ◆ SELECTED pill badge, double-ring outline.

Confirmed (Locked): High-contrast Indigo/Gold pulse + 🔒 LOCKED badge.

Correct: Emerald Green (#10B981), bold ✔ CORRECT icon badge, elevated scale.

Wrong: Crimson Red (#EF4444), bold ✖ WRONG icon badge, diagonal stripe pattern overlay.

9.2 Bundled Open-License Multilingual Typography (FR-P-009, NFR-040, NFR-070)

To guarantee 100% identical rendering across Windows, macOS, and Linux (Ubuntu/Omarchy) with zero internet:

Bundled Fonts (SIL Open Font License 1.1 — 100% Free Commercial/Redistributable):

Devanagari (Marathi & Hindi): Noto Sans Devanagari (Variable Weight 400–800 for crisp projector legibility), Tiro Devanagari Marathi (for formal/classic certificate headers), and Mukta (clean UI & tables).

Latin (English & Numerals): Plus Jakarta Sans / Inter + JetBrains Mono (for tabular scores and countdown timers).

Devanagari Conjunct & Grapheme Integrity:

CSS enforces font-variant-ligatures: normal; font-feature-settings: "akhn" 1, "rphf" 1, "blwf" 1, "half" 1, "vatu" 1, "cjct" 1; so complex Marathi/Hindi conjuncts (जोडाक्षरे such as क्ष, ज्ञ, द्ध, ष्ट्र, and eyelash reph र्‍य in Marathi) shape cleanly via Chromium's HarfBuzz engine.

All string truncation, word-reveal tiles (WORD_REVEAL), and search normalization use new Intl.Segmenter('mr-IN', { granularity: 'grapheme' }) so a consonant + matra is never split mid-character.

9.3 Offline Print & PDF Generation Pipeline (FR-AR-001..008, FR-PF-001..003)

To generate all 19 Printable Document Types (including Winner/Runner-up/Participation Certificates per-team and per-member in Marathi, Hindi, and English, plus the Paper Fallback Pack and Slide Deck PDF) with zero external dependencies:

[Admin / Conductor requests PDF or Print]
                   │
                   ▼
1. Main Process loads Data Snapshot + Organization Profile + Template Variant
                   │
                   ▼
2. Sends payload to Worker 2: Hidden Print BrowserWindow (Offscreen Chromium)
   - Loads `print-renderer.html` with bundled OFL Devanagari fonts
   - Renders React Print Template (`@quiz/print-templates`)
   - Executes `await document.fonts.ready` + auto-fit hook (`useFitTextToBox`)
     so long school/student names never clip or overflow!
                   │
                   ▼
3. Invokes `webContents.printToPDF({ pageSize: 'A4' | 'A5' | 'Letter', landscape, printBackground: true })`
   - HarfBuzz embeds subsetted Devanagari glyphs directly into the PDF vector stream
   - Records `GeneratedDocumentRecord` (timestamp, dataVersionSeq, draftWatermarkFlag)
                   │
                   ▼
4. Outputs single merged PDF, per-team ZIP of PDFs, or PNG raster export (`capturePage`)


Unified Slide-Deck Fallback PDF (FR-PF-002): Uses the exact same <AudienceStage /> React components stepped sequentially through [SHOWN -> OPTIONS_REVEALED -> REVEALED_ANSWER] in 16:9 landscape pages, allowing any PDF reader to run the quiz on the projector if the host OS ever fails!

10. Portable .quizbundle, .quizpack & Encrypted Google Drive Backup Architecture

10.1 .quizbundle Container & Deterministic Content Hash (FR-QB-001..049, Gap 5)

A .quizbundle file is a standard ZIP64 archive (or an Encrypted Envelope wrapping that ZIP64 archive when passphrase encryption is enabled).

Internal ZIP64 Directory Structure:

annual-gk-quiz-2026.quizbundle
├── manifest.json                 # Format v1.0, Bundle ID, Level (A|B|C), Canonical Content Hash, Asset Checksums
├── schema_version.txt            # "1.0.0"
├── data/
│   ├── quizzes.json              # Quiz definitions, effective branding, sound mappings, tie-break order
│   ├── rounds.json               # Complete round rulesets
│   ├── questions_snapshot.json   # Multilingual questions, options, shuffled orders, reserve flags
│   ├── templates.json            # Certificate & sheet templates used by the quiz
│   ├── teams_and_draw.json       # Present in Levels B & C (excludes teacher phone/email unless opted in)
│   └── live_history.json         # Present in Level C (attempts, adjustments, paused timer, hash-chained events)
└── assets/
    ├── sha256_<64hex>.png        # Deduplicated, content-addressed media, logos, signatures, custom sounds
    └── sha256_<64hex>.mp4


Deterministic Content Hash (FR-QB-007, T-18):

Exporting the same unchanged quiz twice produces the exact same contentHash in manifest.json because contentHash is computed as:


$$\text{contentHash} = \text{SHA256}\left(\text{JCS}\left(\{\text{quizzes}, \text{rounds}, \text{questionsSnapshot}, \text{teams}, \text{sortedAssetSha256List}\}\right)\right)$$


where $\text{JCS}$ is RFC 8785 JSON Canonicalization Scheme (keys sorted lexicographically, volatile export timestamps/bundleId excluded).

Atomic Staging & Untrusted File Safety on Import (FR-QB-032..043):

Pre-Extraction Guard: Reads the ZIP central directory without extracting files. Rejects immediately if any entry contains .., leading /, backslashes, symlinks, unknown extensions, or uncompressed size exceeding limits (EC-42).

Staging Verification: Streams entries into <appData>/staging/<importId>/, computing SHA-256 on the fly and comparing against manifest.json (FR-QB-032, EC-37). Verifies media MIME headers (file-type magic bytes, not file extensions) and tests playability in an offscreen <audio>/<video> element (EC-40).

Single SQLite Transaction Commit (FR-QB-033): All database inserts occur inside one BEGIN IMMEDIATE ... COMMIT transaction. If power fails mid-import, SQLite rolls back automatically and startup cleans <appData>/staging/.

10.2 Cryptographic Envelope (FR-QB-023, FR-X-041, Q4.3)

When an Admin encrypts a .quizbundle or a .quizpack (default ON for Google Drive uploads):

Header (Plaintext UTF-8 JSON line terminated by \n):

{"magic":"QPMS_ENC_V1","encrypted":true,"kdf":"scrypt","kdfParams":{"N":32768,"r":8,"p":1},"saltHex":"...","ivHex":"...","authTagHex":"...","bundleLevel":"B"}


Payload: AES-256-GCM authenticated stream of the ZIP64 archive. Entering a wrong passphrase fails GCM authentication tag verification immediately (AC-23) without exposing a single byte of the archive.

10.3 Google Drive Backup Plugin & Personal Gmail OAuth Safeguard (FR-X-040..045, Q4.4)

Since the school will use a personal @gmail.com account (Q4.4):

OAuth 2.0 PKCE Loopback Flow (FR-X-042):

Opens the system browser to Google OAuth with scope https://www.googleapis.com/auth/drive.file (strictly accesses only the QuizSystemBackups folder created by the app).

Captures the redirect on http://127.0.0.1:<ephemeral_port>/oauth2callback.

Encrypts the refresh_token at rest using Electron's safeStorage.encryptString() (OS Keychain / DPAPI / libsecret) with an Admin passphrase fallback (FR-X-044).

Solving the Personal Gmail 7-Day Testing Expiry (D24 / R16):

In the Admin Setup Guide, we include a 3-step screenshot showing how to click "Publish App" in the user's personal Google Cloud Console (which immediately lifts Google's 7-day "Testing" refresh-token expiry for personal @gmail.com accounts without requiring formal Google verification for drive.file when used by the owner).

Furthermore, the app records tokenIssuedAt and tests token refresh during Pre-Flight (FR-F-060), showing a clear status badge and queuing backups in PENDING_UPLOAD (FR-X-043) if offline.

11. Security, Role PINs, Test Architecture & Week-1 Technical Spikes

11.1 Local Authentication & Role Security (FR-R-001..004, NFR-060..064)

Password & PIN Hashing (FR-R-002): Admin password and Conductor/Scorer PINs are hashed using crypto.scrypt (N=32768, r=8, p=1, keylen=64) with a 16-byte random salt.

Brute-Force Lockout: An in-memory and SQLite-persisted rate limiter tracks failed attempts per (role, clientIp). On the 5th failed attempt, that role is locked for 60 seconds (FR-R-002).

Zero Outbound Telemetry (NFR-060): Electron's session.defaultSession.webRequest.onBeforeRequest blocks all outbound http:/https: requests to external IPs unless the request originates from the explicit Admin-triggered Google Drive Backup service (googleapis.com).

11.2 Comprehensive Test & Chaos Architecture (Section 22, NFR-074)

Deterministic & Property-Based Scoring Suite (Vitest + fast-check):

Codifies all 19 worked examples (T-01 through T-19) as unit tests in @quiz/domain.

Runs 1,000 randomized property-based event sequences asserting:

Replay Determinism (T-16): reduce(events) === reduce(events) across fresh instances.

Undo Involution (T-15, AC-06): For any legal command $C$ producing event $E$, score(state + E + Undo(E)) === score(state).

Hash-Chain Tamper Detection (AC-07): Mutating 1 bit of any past event payload causes verifyHashChain() to fail at that exact seq.

Automated Chaos & Power-Cut Harness (packages/storage/test/chaos):

Spawns a child Node/Electron worker running a scripted 3-round quiz, sends SIGKILL (kill -9) at every question phase (WAGER_COLLECTION, SHOWN, CONFIRMED, REVEALED, mid-timer), restarts the process, and asserts RPO = 0 confirmed actions lost and RTO < 5 seconds (AC-03, EC-05).

Simulates sudden ENOSPC (disk full EC-21) and EIO (unplugged USB drive EC-06) on the backup path to verify the live quiz never stalls.

11.3 Week-1 Proof-of-Concept Spikes (Oct 17 – Oct 23, 2026)

Before writing feature UI, we run these 4 mandatory spikes with hard pass/fail criteria:

Spike ID

Scope

Pass / Fail Criteria

SPIKE-1

Durable SQLite WAL + SIGKILL Recovery + Async USB Tail

Pass: Commit 500 events with synchronous = FULL (< 5ms/event); kill -9 randomly 20 times; 100% of ACKed events survive; unplugging USB thumb drive mid-write causes 0ms pause on primary thread.

SPIKE-2

Dual-Window Projector Control & Unplug Recovery

Pass: Launch Conductor + Fullscreen Audience window on a secondary display (1024x768 and 1080p); unplug HDMI cable and plug back in; Audience window automatically returns to fullscreen on projector within 1s.

SPIKE-3

Offline Marathi & Hindi Certificate PDF via printToPDF()

Pass: Generate A4 Winner Certificate PDF offline containing complex Marathi conjuncts (विद्या मंदिर परभणी, स्पर्धेत प्रथम क्रमांक, र्‍य, क्ष, ज्ञ); inspect PDF font subsetting and print on physical paper with 0 broken ligatures or clipping.

SPIKE-4

LAN WebSocket Reconnect & Audience Secrecy Check

Pass: Connect tablet browser over offline Wi-Fi router; toggle airplane mode for 30s while Host advances 3 questions; disable airplane mode; tablet auto-resyncs in < 2s. Inspect Audience WebSocket frames to confirm 0 unrevealed answers exist in network payload.

12. Complete Architecture Decision Record (ADR) Catalogue

ADR

Title

Context & Options Considered

Decision Chosen

Consequences

ADR-001

Desktop Runtime & Packaging

Options: (A) Tauri (Rust + OS WebView), (B) Electron (Node + Bundled Chromium), (C) Local Go binary + system browser.

Option B: Electron + TypeScript + React.

(+) Deterministic Chromium rendering across Win/Mac/Linux; built-in webContents.printToPDF() for Marathi/Hindi PDFs; native multi-monitor screen API. (-) ~110 MB installer size (irrelevant for USB/local install).

ADR-002

Primary Storage & Event Sourcing

Options: (A) LevelDB/RocksDB KV store, (B) SQLite in WAL + synchronous=FULL mode with append-only event table + materialized views.

Option B: SQLite (better-sqlite3) with Append-Only quiz_events + FTS5.

(+) ACID transactions with < 4ms fsync; SQL analytics for 10 years of data; native FTS5 for instant 3-language search.

ADR-003

Dual-Write Backup Strategy

Options: (A) Synchronous write to both internal disk and USB drive before ACK, (B) Synchronous primary disk write + non-blocking Worker Thread USB replication with UI health badge.

Option B: Sync Primary + Async Worker USB Replication (Gap 3).

(+) Protects Conductor UI from 2,000ms cheap USB flash stalls while maintaining instant continuous replication and automatic reconnect catch-up.

ADR-004

Timer Crash Recovery vs. Audit Log

Options: (A) Write TimerTicked every second to quiz_events, (B) Log only lifecycle events (TimerStarted/Paused) to quiz_events and overwrite a 1-row timer_checkpoint table every 250ms.

Option B: Ephemeral timer_checkpoint row (Gap 4).

(+) Restores paused timer within 250ms accuracy after power cut without polluting the Undo stack or SHA-256 audit log with thousands of ticks.

ADR-005

17 Question Types Architecture

Options: (A) 17 ad-hoc hardcoded screens, (B) 5 generic shared screens, (C) First-Class Type-Safe Plugin Registry (QuestionTypePlugin<...>) with shared UI primitives.

Option C: First-Class Type-Safe Plugin Registry (Q4.1).

(+) Every single one of the 17 question types gets bespoke, uncompromised UX and validation while keeping the core engine 100% extensible (FR-C-005).

ADR-006

Closest-Number & Wager State Extensions

Options: (A) Force into standard single-team SHOWN -> CONFIRMED, (B) Add WAGER_COLLECTION pre-state and multi-team numeric guess map ({ teamId -> number }).

Option B: Explicit WAGER_COLLECTION & Multi-Team Numeric Map (Gaps 1 & 2).

(+) Prevents spoiling Wager questions before stakes are locked and supports simultaneous stage slate guesses for Closest-Number tie-breakers.

ADR-007

Exact Scoring Arithmetic

Options: (A) IEEE-754 number floats, (B) Integer Half-Points (1 pt = 2 hp) with deterministic roundHalfUp.

Option B: Integer Half-Points.

(+) Zero floating-point rounding bugs on proportional multi-MCQ, per-pair match, or half-point adjustments (FR-S-005).

ADR-008

LAN Live Sync & Secrecy

Options: (A) Server-Sent Events + REST, (B) WebSockets with Role-Segregated Server-Side Projections (Private, Scorer, Public).

Option B: WebSocket with 3 Role-Segregated Projections.

(+) Sub-50ms bidirectional sync, built-in heartbeat lease for roaming Conductor tablet, and mathematical impossibility of leaking unrevealed answers to the Audience DOM (FR-F-050).

ADR-009

Offline Devanagari PDF Engine

Options: (A) Programmatic PDFKit/jsPDF canvas drawing, (B) Hidden Electron BrowserWindow + HTML/CSS @media print + printToPDF().

Option B: Chromium printToPDF() + Bundled OFL Fonts (Gap 7).

(+) Uses HarfBuzz for 100% accurate Marathi/Hindi conjunct shaping and allows building all 19 document templates rapidly in React/CSS.

ADR-010

Media Pipeline & Formats

Options: (A) Bundle 80MB ffmpeg for HEIC/transcoding, (B) Native Chromium codecs (PNG/JPG/WebP/SVG/MP3/WAV/AAC/MP4) + sharp for image optimization, dropping HEIC.

Option B: Native Chromium + sharp, no HEIC (Q4.2).

(+) Zero patent/GPL licensing risk (NFR-070), fast import, and instant pre-buffered playback.

ADR-011

Deterministic .quizbundle & Encryption

Options: (A) Custom binary format, (B) ZIP64 container with RFC 8785 Canonical JSON hash in manifest.json + optional outer AES-256-GCM (scrypt) envelope.

Option B: Standard ZIP64 + Canonical Manifest Hash + AES-256-GCM (Gap 5, Q4.3).

(+) Inspectable with standard unzip tools when unencrypted, deterministic contentHash (T-18), and authenticated encryption when locked.

ADR-012

Unsigned OS Installer Strategy

Options: (A) Buy $400/yr EV certs, (B) Self-contained installers (.exe NSIS, .dmg + Install-Mac.command quarantine helper, .AppImage + .deb for Linux Omarchy/Ubuntu).

Option B: Zero-Cost Installers + 1-Click Bypass Helpers (Q1.3).

(+) $0 cost while making installation effortless on Windows 10/11, macOS, Ubuntu 24.04, and Arch-based Omarchy.

13. 59-Day Execution & Verification Roadmap (Oct 17 – Dec 15, 2026)

Sprint / Dates

Engineering Track (Core & Live Engine)

UI, Content & Print Track (Parallel)

Milestone / Verification Gate

Phase 0: Spikes & Skeleton



(Oct 17 – Oct 23)

Monorepo setup (pnpm, Electron, Vite, Vitest); run SPIKE-1 to SPIKE-4; lock SQLite WAL schema & hash chain.

Design Bento token system (Dark/Light themes, 7:1 contrast checker, bundled Marathi/Hindi/English fonts).

Oct 23: ADD Sign-off + All 4 Spikes passing on Windows, macOS, and Linux.

Phase 1: Crash-Safe Foundation



(Oct 24 – Nov 3)

Implement @quiz/domain FSMs, exact Half-Point scoring, Undo/Redo compensator, USB async replicator, Recovery screen, Role PINs, Fastify/WS server.

Build Asset Library, Organization Profile (FR-P-035), and .quizbundle / .quizpack ZIP64 + AES-256-GCM packer.

Nov 3: Chaos harness (kill -9) passes with 0 lost actions; T-01..T-19 unit tests 100% green.

Phase 2: Authoring, Registration & Core 17 Plugins



(Nov 4 – Nov 15)

Implement all 17 Question Type Plugins (schemas, evaluators, public projectors); Question Bank (Easy + Grid modes, FTS5 search, versioning); Excel/CSV Column-Mapping Importer (FR-D-010) + Quick-Add Phone Registration (FR-D-011).

Build Audience Bento Stage & Conductor Panel for all 17 types; build Turn-Based Live flow, Seating/Draw Order screen (D7), Timer ring, and Sound engine.

Nov 10 (First Hardware Build): Installable build tested on school's actual laptop, projector, and buzzer board (D14). Teachers begin entering 150+ Marathi/Hindi/English questions in parallel!

Phase 3: Buzzer, Elimination, Tie-Breakers & Output Stream



(Nov 16 – Nov 24)

Implement Buzzer round lockout/reopen, Bounce engine, Elimination Review screen, Tie-Breakers (Sudden Death, Closest-Number, Conductor Decision), Pre-Flight Check (FR-F-060), Paper Fallback Offline Sync (FR-PF-004/006), and Google Drive Backup (FR-X-042).

Build all 19 Printable PDF Templates (Per-Team & Per-Member Certificates in 3 languages, Paper Pack, Slide PDF) + Multi-Year Analytics Dashboard (FR-AN-001..006) + Demo Quiz & Guided Coach Marks.

Nov 24 (Feature Freeze / RC1): 100% of PRD requirements implemented. Bundle round-trip (AC-19..23) verified across OSs.

Phase 4: Hardening, Soak & Dress Rehearsal 1



(Nov 25 – Dec 1)

8-hour automated soak test (NFR-003); low-contrast projector legibility verification (AC-18); usability testing with 3 teachers (S1).

Finalize 3-language User Guides & 1-page Event-Day Checklist (NFR-075).

Dec 1 (Dress Rehearsal 1): Full mock competition run by teachers on real hall projector, PA audio, and physical buzzers.

Phase 5: Polish, Rehearsal 2 & Event Launch



(Dec 2 – Dec 15)

Bug fixes from Rehearsal 1 only (zero scope creep); final question bank import & validation; pre-generate Paper Fallback Pack & Slide PDF onto USB drives; load .quizbundle onto Primary + Backup Host laptops.

Dec 8–10: Dress Rehearsal 2.



Dec 11–14: Code Freeze & Final Pre-Flight.

~Dec 15, 2026: Live Annual GK Quiz Event Day (Zero Disruption, Zero Data Loss).