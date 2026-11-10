Critical PRD Analysis & Architectural Interview (Batch 1)

Part 1: Critical Review of the PRD (The "Gotchas" & Hidden Traps)

Claude's PRD is an impressive piece of requirements engineering, especially regarding domain completeness and edge-case tables. However, as your Senior Technical Architect and Product Owner, my job is to look past the clean prose and find where the system will break under real-world pressure—especially with a hard 59-day deadline (target: Dec 15, 2026) and a strict "no features cut" rule.

Here are the 7 Critical Gaps & Contradictions I found in the PRD that we must resolve:

1. The "Closest-Number" Multi-Team State Machine Contradiction

The Gap: In Section 12.1, the question state machine assumes a single active team per attempt (AWAITING_ANSWER -> ANSWER_SELECTED -> CONFIRMED -> REVEALED -> [bounce]). However, Question Type #14 (Closest-number, Section 9.2) states: "all teams’ answers are shown at reveal with differences. The closest team wins the points."

Why it breaks: How does the conductor enter numeric responses for all active teams (e.g., 8 or 10 teams on stage) before pressing Confirm/Reveal if the state machine only binds one team per attempt? Furthermore, in a Turn-based round, does a Closest-Number question pause the turn rotation or consume a turn for everyone?

2. The "Wager" Pre-Question Lifecycle Gap

The Gap: Question Type #15 (Wager) requires the team's stake to be chosen before the question is shown ("Team stake shown before the question"). Yet, the standard state machine starts at QUEUED -> SHOWN.

Why it breaks: If SHOWN displays the question text immediately, the team sees the question before placing their wager! We are missing a pre-question state (WAGER_COLLECTION or CATEGORY_PROMPT) where the category/difficulty is shown on the Audience screen, the stake is locked, and only then does it transition to SHOWN.

3. Synchronous Dual-Write vs. Cheap USB Flash Drives (FR-X-010 vs. NFR-001)

The Gap: FR-X-010 implies writing to both the main disk and the backup location (often a cheap school USB 2.0 pen drive) on every action. NFR-001 requires perceived response under 100 ms.

Why it breaks: Cheap USB flash drives frequently suffer from write-stall spikes of 500 ms to 3,000 ms during flash block erasure or FAT32 allocation table updates. If the primary transaction blocks waiting for the USB fsync, the Conductor UI will freeze mid-quiz.

Architectural Fix: Primary local disk write MUST be synchronous (fsync before ACK, < 5 ms on SSD/HDD). The secondary USB backup write MUST be decoupled via an in-memory ring buffer + asynchronous background writer thread that tails the primary event log within milliseconds, alerting the UI only if the lag exceeds a threshold (e.g., 3 seconds or 5 events).

4. Timer Persistence & Event Log Flooding (FR-F-015 vs. FR-X-002)

The Gap: FR-F-015 says "A crash during a running timer MUST restore the timer as paused at the last persisted value."

Why it breaks: If we persist TimerTicked every second into the immutable, hash-chained audit/event log (FR-U-003), a 60-second timer generates 60 cryptographic hash-chained audit events per question, polluting the undo stack (FR-U-010) and audit exports!

Architectural Fix: We must separate Domain Events (TimerStarted { duration_ms, monotonic_start }, TimerPaused { remaining_ms }) from a lightweight, non-logged Ephemeral Heartbeat Checkpoint (a single overwritten 64-byte file or SQLite row updated every 500ms) used strictly to calculate remaining_ms upon unclean crash recovery.

5. Deterministic Bundle Hashing on ZIP Archives (FR-QB-007 & T-18)

The Gap: FR-QB-007 requires exporting the same unchanged quiz twice to yield the exact same content hash. FR-QB-020 specifies a .quizbundle ZIP64 container.

Why it breaks: Standard ZIP utilities embed OS file modification timestamps, directory traversal order, and OS-specific extra headers into the ZIP binary stream, making two ZIP files of identical content have different SHA-256 hashes.

Architectural Fix: We must clearly define whether content_hash is a Merkle-tree / canonical JSON hash computed over sorted (relative_path, sha256(bytes)) entries inside manifest.json, OR if we must also normalize ZIP entry headers (epoch 1980-01-01 00:00:00, sorted file paths, fixed compression level) for binary-identical archives.

6. Rapid-Fire Granularity & Undo Semantics (FR-C-008 & FR-U-011)

The Gap: Rapid-fire is a set of 5–15 sub-questions fired under a single burst timer (e.g., 60 seconds).

Why it breaks: If a team passes Question #2, answers #3, and then returns to #2 before the 60s clock expires, how does that work? And if the Conductor accidentally marks sub-question #4 "Wrong" instead of "Correct" while the clock is still ticking at 18 seconds left, pressing Undo must revert the mark on #4 without rewinding or pausing the live burst timer!

7. The 59-Day Timeline vs. 19 Custom Printable PDFs + 17 Question Types

The Gap: Building 17 distinct interactive question types AND 19 print-ready, multi-language (Marathi/Hindi/English) PDF document templates with custom layout engines in 59 days is the #1 schedule killer.

Architectural Fix: We cannot use a low-level programmatic PDF coordinate library (like raw PDFKit/ReportLab) where every table and Devanagari ligature has to be manually positioned and shaped in code. We must unify the Screen Rendering Engine and Document Rendering Engine (HTML/CSS print-media templates rendered via an embedded Chromium engine) so HarfBuzz shapes Devanagari identically on screen and in PDF, cutting development time by 70%.

Part 2: Architectural & Product Interview — Batch 1

Please answer the questions below in bulk. You can refer to them by their codes (e.g., Q1.1, Q2.3). Where I have suggested a Recommended Architect's Choice, you can simply reply "Agree" if it matches your vision.

Category A: Team, Resources & Execution Reality (Crucial for the 59-Day Plan)

Q1.1 — Who is building this? Is this being built by a solo developer (with AI coding assistance), or a team of developers? What are your/their strongest programming languages and frameworks (e.g., TypeScript/React, Rust, Go, Python, C#)?

Q1.2 — Target Hardware Specs: For the actual school Host laptop and backup laptop in Parbhani, what OS are they running (Windows 10/11?), how much RAM do they actually have, and what is the native resolution of the school's projector (e.g., XGA 1024×768, WXGA 1280×800, or 1080p)?

Q1.3 — Code Signing & OS Gatekeepers: On Windows (SmartScreen) and macOS (Gatekeeper), unsigned installers show a scary "Windows protected your PC" warning where the user must click More info -> Run anyway. Are we buying commercial code-signing certificates ($300–$500/yr), or is clicking through the one-time OS prompt during pre-event setup acceptable?

Category B: Resolving the Live Engine & Question Type Gaps

Q2.1 — Closest-Number Mechanics: When a Closest-Number question is played:

Do all active teams submit an answer simultaneously (e.g., written on slates/chits and handed to the Conductor to type in for each team before clicking Confirm & Reveal)?

Or is it only for two tied teams during a tie-breaker?
(Recommended Architect's Choice: Support entering a numeric value per active team in a mini-grid on the Conductor Panel before pressing Confirm, and automatically award points to the team(s) with min(|team_answer - target_answer|) within tolerance.)

Q2.2 — Wager Mechanics: Confirming the exact flow for a Wager question:

Screen shows Wager Prompt (e.g., Round/Question number + Category/Clue hint, or just "Place your Wager").

Conductor enters the active team's stake (validated against min_stake <= stake <= max(min_stake, team_score)).

Conductor locks stake -> Screen transitions to SHOWN (Question text appears).
Does this match how your quiz master conducts wager questions?

Q2.3 — Rapid-Fire Mechanics: During a Rapid-Fire burst (e.g., 10 questions in 60 seconds for Team A):

If Team A says "Pass" on Q2, does the system cycle back to passed questions at the end of the burst if time remains, or is a Pass final?

When should points be added to the main Audience Leaderboard—live after every sub-question, or as a dramatic lump sum at the end of the 60-second burst summary?
(Recommended Architect's Choice: Cycle back to passed items automatically if time remains; reveal correct answers and award the lump-sum score on the Burst Summary screen so rapid fire stays fast and doesn't spoil passed questions mid-burst.)

Q2.4 — Audio Routing on Secondary Conductor Devices (FR-P-016 / FR-P-023): If the Quiz Master walks around the stage holding an iPad/tablet or second laptop as the Conductor device over Wi-Fi, while the Host laptop is plugged into the hall's PA sound system and Projector via HDMI/AUX:

Confirm that clicking "Play Audio/Video" on the Conductor tablet should trigger playback and sound on the Host laptop / Audience Screen (connected to the hall speakers), NOT out of the tiny speaker on the Conductor's tablet! (Recommended: Yes, Host/Audience window is the master audio output; Conductor tablet just sends remote transport commands).

Category C: Core Technology Stack & Packaging Decisions

Q3.1 — Desktop Packaging & Dual-Window Engine: To ship a rock-solid single installer for Windows, macOS, and Linux in 59 days with native multi-monitor control, embedded SQLite, local LAN HTTP/WebSocket server for tablets, and headless Chromium PDF generation:

Option 1: Electron (Node.js + TypeScript + React/Vite). Pros: Bundles a guaranteed uniform Chromium rendering engine (100% identical Devanagari font shaping, CSS Bento grid, WebAudio, and native webContents.printToPDF() for offline Marathi/Hindi PDFs without needing an external browser installed on the school PC). Full screen API to detect projector plug/unplug and position the Audience window.

Option 2: Tauri (Rust backend + OS WebView). Pros: Smaller installer (~15 MB vs ~120 MB). Cons: Uses the OS's native webview (WebView2 on Windows, WebKit on macOS/Linux), which has subtle CSS/font differences across OSs and lacks a cross-platform silent printToPDF API for complex Devanagari certificates without bundling an external PDF engine.

(Recommended Architect's Choice: Electron + TypeScript + React + SQLite (better-sqlite3). On a USB stick or offline installer, 120 MB vs 15 MB is irrelevant, whereas having a deterministic Chromium engine with built-in printToPDF() eliminates the single biggest risk to Devanagari certificates and the 19 printable documents.) Do you agree with this choice?

Q3.2 — Dual-Write Backup Architecture (FR-X-010): Do you approve my proposed solution from Part 1 (#3)—where the primary SQLite WAL write on the Host SSD/HDD is strictly synchronous before acknowledging the action (< 5 ms), while the secondary USB/Backup drive write runs on a non-blocking background replication worker with an instant UI health badge (Backup: Synced / Backup: Syncing... / Backup Drive Disconnected)?

Q3.3 — Remaining Open Decisions in Section 25 of PRD: Let's lock down the remaining unconfirmed items from Section 25 so our ADD reflects final rules:

D3: Keep category performance Hidden on public results view? (Default: Hidden)

D6: Keep Scorers View-only by default (Admin toggleable)? (Default: View-only)

D7: Turn rotation across rounds: Restart in draw order each round, or continue from the last team of the previous round? (Default: Restart in draw order)

D8: At timer expiry with a provisional selection: Conductor chooses (Accept vs. Mark Timed Out) rather than auto-accept? (Default: Conductor chooses)

D9 / D10 / D11 / D12 / D23 / D25: Are you happy to lock in all Proposed Defaults for these (1.5s reveal delay, score floor off, Sudden Death -> Closest Number -> Conductor Decision, Dark theme default, Google Drive encryption on by default, no approval step for Conductor-created questions)?