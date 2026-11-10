Architectural Discovery Log & Interview (Complete Record)

Part 1: Batch 1 Q&A Record & Approved Architectural Decisions

This section serves as our permanent log of decisions locked in during Batch 1.

Topic / ID

Question/ Gap Summary

User Response & Decision Locked

Gap 1 & Q2.1

Closest-Number Multi-Team State Machine

Explained in Part 2. Approved the multi-team numeric grid approach ({ teamId -> numericGuess }), primarily used for tie-breakers or special rounds.

Gap 2 & Q2.2

Wager Pre-Question Lifecycle State

Approved adding WAGER_COLLECTION pre-question state before SHOWN.

Gap 3 & Q3.2

Synchronous Dual-Write vs. USB Stalls

Approved: Primary SQLite WAL write is synchronous (fsync < 5ms). Secondary USB/Backup folder write uses a decoupled, non-blocking background worker with a live UI sync-health indicator.

Gap 4

Timer Persistence vs. Log Flooding

Approved: Domain events (TimerStarted, TimerPaused) go to the immutable event log; live sub-second timer ticks write to an overwritten ephemeral checkpoint (timer_checkpoint table) for crash recovery.

Gap 5

Deterministic Bundle Hashing

Approved: Use canonical manifest.json content hashing (SHA-256 over sorted asset hashes + canonical quiz JSON) rather than over-engineering raw ZIP binary headers.

Gap 6 & Q2.3

Rapid-Fire Mechanics & Undo

Approved: Rapid-fire never bounces to other teams. A single team answers sequentially within a burst timer; "Passed" questions cycle back at the end if time remains; scores are awarded as a lump sum on the Burst Summary screen; Undoing a mark mid-burst does not pause/rewind the live burst clock.

Gap 7

19 Printable PDFs + 17 Question Types

Approved: Use standard HTML/CSS @media print templates rendered via Electron's built-in Chromium webContents.printToPDF() for zero-effort Devanagari shaping and rapid templating.

Q1.1

Team & Tech Stack Strengths

Solo Developer + AI (Claude & Gemini). Core strengths: TypeScript/React, Go, Python.

Q1.2

Target OS & Hardware

Windows 10/11, macOS, Linux (Omarchy / Ubuntu 24.04). Projector resolution unknown (must support responsive 4:3 XGA 1024x768 through 16:9 1080p/4K).

Q1.3

Code Signing Certificates

No paid certificates ($0 budget). Accept one-time OS gatekeeper bypass; include a 1-page visual setup guide + automated helper script for teachers.

Q2.4

Audio Routing with Secondary Devices

Approved: Master audio always plays from the Host laptop (connected to hall PA/Projector). Secondary tablet/iPad over Wi-Fi is a nice-to-have remote control.

Q3.1

Desktop Runtime & Packaging

Approved: Electron + TypeScript + React + SQLite.

Q3.3 (D3–D25)

Open PRD Decisions

D3: Hidden by default, toggleable live by Admin/Conductor.  D6: Scorers view-only by default.  D7: Restart turn rotation in draw order each round + New Requirement: Show seating/turn order screen before round begins so teams can take seats.  D8: Conductor chooses at timer expiry.  D9–D12, D23, D25: All defaults locked.

Part 2: Batch 2 Q&A Record & Final Locked Decisions

Topic / ID

Question / Gap Summary

User Response & Final Architectural Decision Locked

Q4.1

Question Type Architecture: 5 Grouped Engines vs. Highest-Quality Uncompromised Design

User Decision: "What better options do we have if time constraints are not there? I prefer highest quality work."  Locked Upgrade: Instead of cramming 17 types into 5 generic screens, we will implement a First-Class Type-Safe Question Plugin Registry (QuestionTypeDefinition<TContent, TResponse, TPublicState>). Every single one of the 17 question types is a self-contained, first-class plugin module with its own strict Zod validator, pure scoring function, custom Projector Bento stage component, custom Conductor control surface, and print renderer—built atop shared, battle-tested UI/state primitives. This gives us 100% bespoke quality for every question type while keeping the core engine 100% decoupled (FR-C-005).

Q4.2

Media Conversion Pipeline (FR-P-032)

Locked: Drop HEIC support. Simplify the media pipeline to natively supported Chromium formats (PNG, JPG/JPEG, SVG, WebP, BMP, MP3, WAV, AAC/M4A, MP4/WebM) + sharp for fast offline image optimization/downscaling on import. Zero ffmpeg bloat or licensing headaches.

Q4.3

Encryption Scheme for .quizbundle & Cloud Backups (FR-QB-023, FR-X-041)

Locked: Unencrypted outer JSON header (magic, version, kdf: "scrypt/argon2id", salt, iv, authTag) + AES-256-GCM authenticated ciphertext of the ZIP64 payload.

Q4.4

Google Drive OAuth Account Type (D24 / FR-X-042)

Locked: Personal @gmail.com account.  Critical Architectural Safeguard Added: In Google Cloud OAuth, a free personal project in "Testing" mode expires refresh tokens after 7 days, whereas clicking "Publish App" (Production mode) for an unverified personal app removes the 7-day expiry forever (it simply shows a one-time "Google hasn't verified this app -> Advanced -> Continue" screen during initial Admin sign-in). We will document this 1-click Google Cloud setup AND add a Pre-Flight Check warning if the Google Drive token is within 48 hours of expiry!

Q4.5

Paper Fallback Sync (FR-PF-004 & FR-PF-006)

Locked: Support both workflows: Quick Carry-Over Mode (30-second mid-quiz score carry-over per team so the live show resumes immediately) and Full Grid Entry Mode (post-event question-by-question entry for complete analytics).

Q4.6

ADD Delivery Structure

Locked: Deliver the complete, uncompromised Architecture Design Document (ADD) across 2 separate, exhaustive artifacts (add_part_1_core_and_data.md and add_part_2_delivery_and_ops.md).