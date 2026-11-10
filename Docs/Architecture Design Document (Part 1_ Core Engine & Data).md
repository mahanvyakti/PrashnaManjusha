Quiz Presentation & Management System — Architecture Design Document (ADD)

Part 1: Architectural Drivers, System Topology, Pure Domain Engine, 17-Type Plugin Architecture & Durable Storage

Metadata

Value

Document ID

ADD-QPMS-2026-V1 (Part 1 of 2)

Version

1.0.0 — Final for Implementation

Date

17 October 2026

Target Event Date

~15 December 2026 (59-Day Delivery Window)

Author

Senior Technical Architect & Product Owner

Paired Document

ADD-QPMS-2026-V1 (Part 2: UI, Sync, PDF, Bundles, Security, Testing, ADRs & Plan)

1. Architectural Drivers & Quality Attribute Ranking

To build a zero-defect system for a live hall competition in Parbhani with 100+ students on stage, a projector, human referees, and unpredictable power/Wi-Fi, every architectural trade-off is governed by the following strict priority ranking:

Priority

Quality Attribute

Concrete Architectural Metric & Guarantee

1 (Highest)

Durability & Crash Immunity (FR-X-001..024, S3, S4)

RPO = 0 confirmed actions. RTO $\le$ 60 seconds (target $< 10\text{ s}$). Every state-mutating command is written to an append-only, hash-chained SQLite WAL event log with PRAGMA synchronous = FULL (fsync before UI/network ACK) and replicated asynchronously to a secondary USB/folder backup.

2

Mathematical Correctness & Reproducibility (FR-S-001, S7, NFR-012)

0 discrepancies vs. manual recount. All scores, competition rankings, bounce pointers, and eliminations are deterministic pure projections $f(\text{Snapshot}, \text{Events}_{1..n})$ using exact integer arithmetic (Half-Points / Centi-Points—never IEEE-754 floating-point fractions).

3

Projector Readability & Audience Secrecy (FR-P-004..009, FR-F-050, S6)

$\ge 7:1$ AAA contrast ratio; $\ge 3\% \text{ vh}$ minimum text; 5% overscan safe margin. Zero unrevealed answers, internal tags, or explanations ever cross the IPC/WebSocket wire to Audience or Viewer clients (PublicStateProjector stripping).

4

Operational Simplicity for Teachers (S1, S2, NFR-020)

Single offline installer per OS. Zero CLI, zero external database setup. Guided wizards, 1-click Panic Hold/Blank screen, plain-language Undo preview, and instant Paper Fallback print packs.

5

Architectural Modularity & Delivery Velocity (FR-C-005, R1, R18)

Strict separation of the Pure Domain Engine (@quiz/domain) from Electron/React/SQLite, paired with a First-Class Plugin Registry for all 17 question types and 19 printable documents to hit the 15 December 2026 deadline with zero technical debt.

2. System Context & Container Architecture (C4 Model)

2.1 C4 Level 1 — Physical & System Context Topology

                         +----------------------------------------------------+
                         |             SCHOOL HALL STAGE / PODIUM             |
                         |  Physical Buzzers -> Light Board -> Human Referee  |
                         +-------------------------+--------------------------+
                                                   | Verbal call ("Team 4 buzzed!")
                                                   v
+------------------------+     HDMI / VGA     +----+-----------------------------------+
|   HALL PROJECTOR(S)    |<-------------------|          HOST LAPTOP (Primary)         |
|  Extended Display #2   |   Audio AUX to PA  |  Windows 10/11 | macOS | Linux (Ubuntu)|
|  1024x768 up to 4K     |                    |  - Main Window: Conductor / Admin UI   |
|  [Audience Window]     |                    |  - Secondary Window: Audience Screen   |
+------------------------+                    |  - Embedded SQLite WAL + Asset Store   |
                                              |  - Embedded LAN HTTP/WebSocket Server  |
                                              +----+--------------------+--------------+
                                                   |                    |
                          USB 2.0 / 3.0 Bus        |                    | Local Wi-Fi Router (Offline LAN)
                                                   v                    v
                                      +------------+-------+    +-------+--------------------------------+
                                      | USB FLASH DRIVE /  |    | OPTIONAL SECONDARY LAN CLIENTS         |
                                      | SECONDARY DISK     |    | - Roaming Conductor iPad/Tablet (1 max)|
                                      | - Live Event Tail  |    | - Scorer Laptops/Tablets (View/Audit)  |
                                      | - Periodic Pack    |    | - Second Projector Browser (Optional)  |
                                      +--------------------+    +----------------------------------------+
                                                   .
                                                   . (Optional: Admin-initiated post-event only)
                                                   v
                                      +--------------------+
                                      | GOOGLE DRIVE API   |
                                      | Encrypted .quizpack|
                                      +--------------------+


2.2 C4 Level 2 — Internal Container Architecture (Electron Host Process Model)

The application is packaged as a self-contained Electron 33+ (Chromium 130+ + Node.js 20 LTS) desktop application. It strictly isolates privileged I/O in the Main Process (and dedicated Worker Threads) from the sandboxed Renderer Windows.

+===================================================================================================+
|                                  ELECTRON HOST APPLICATION                                        |
|                                                                                                   |
|  +-------------------------------------------+     +-------------------------------------------+  |
|  |   RENDERER 1: MAIN / CONDUCTOR WINDOW     |     |   RENDERER 2: AUDIENCE PROJECTOR WINDOW   |  |
|  |   (React 19 + Tailwind + Zustand)         |     |   (React 19 + CSS Bento Grid + WebAudio)  |  |
|  |   - Admin Authoring & Bank Management     |     |   - Receives ONLY PublicAudienceProjection|  |
|  |   - Private Conductor Control Panel       |     |   - Zero controls, cursor hidden          |  |
|  |   - Live Thumbnail Mirror of Audience     |     |   - Master Audio Output Engine (Howler)   |  |
|  +---------------------+---------------------+     +---------------------+---------------------+  |
|                        | Typed IPC (contextBridge)                       | Typed IPC              |
|  ======================|=================================================|======================  |
|                        v                                                 v                        |
|  +---------------------------------------------------------------------------------------------+  |
|  |                                ELECTRON MAIN PROCESS (Node.js)                              |  |
|  |                                                                                             |  |
|  |  +---------------------------+    +--------------------------+    +----------------------+  |  |
|  |  |   COMMAND COORDINATOR     |--->|   PURE DOMAIN ENGINE     |--->| PROJECTION BUILDER   |  |  |
|  |  | - Role/Lock Auth Check    |    |   (@quiz/domain)         |    | - PrivateState       |  |  |
|  |  | - Idempotency Filter      |    | - Command Validation     |    | - ScorerState        |  |  |
|  |  | - Monotonic Clock Source  |    | - State Machine Reducer  |    | - PublicAudienceState|  |  |
|  |  +-------------+-------------+    | - 17-Type Plugin Eval    |    +----------+-----------+  |  |
|  |                |                  | - Exact Scoring & Undo   |               |              |  |
|  |                v                  +--------------------------+               |              |  |
|  |  +---------------------------+                                               |              |  |
|  |  | PRIMARY STORAGE ENGINE    |    +--------------------------+               |              |  |
|  |  | (better-sqlite3 Sync WAL) |    | EPHEMERAL TIMER HEARTBEAT|               |              |  |
|  |  | - Append-Only Event Log   |    | - Overwrites single row  |               |              |  |
|  |  | - SHA-256 Hash Chain      |    |   every 250ms while live |               |              |  |
|  |  | - Relational Read Tables  |    +--------------------------+               |              |  |
|  |  +-------------+-------------+                                               |              |  |
|  |                | Enqueues Event                                              v              |  |
|  |                v                                              +--------------------------+  |  |
|  |  +---------------------------+    +----------------------+    | EMBEDDED LAN GATEWAY     |  |  |
|  |  | WORKER 1: BACKUP & BUNDLE |    | WORKER 2: HEADLESS   |    | (Fastify + ws WebSocket) |  |  |
|  |  | - Async USB Dual-Write    |    |   PDF RENDERER       |    | - Serves Browser Clients |  |  |
|  |  | - Snapshot & .quizbundle  |    | - Hidden BrowserWin  |    | - PIN Session Auth       |  |  |
|  |  | - AES-256-GCM + Drive API |    | - printToPDF() A4/A5 |    | - Role-Filtered Broadcast|  |  |
|  |  +---------------------------+    +----------------------+    +--------------------------+  |  |
|  +---------------------------------------------------------------------------------------------+  |
+===================================================================================================+


3. Monorepo Module Boundaries & Strict Dependency Graph

To guarantee that our core scoring, state transitions, tie-breakers, and undo/redo logic can be tested at 10,000 events/second without booting a UI or database, the repository uses a strict pnpm workspace monorepo where @quiz/domain has zero I/O, zero UI, and zero OS dependencies.

quiz-system/
├── packages/
│   ├── domain/                 # PURE TS LIBRARY (Zero Node/Browser/DB imports; only Zod)
│   │   ├── src/
│   │   │   ├── state-machines/ # Quiz, Round, Question, Timer, RapidFire, SuddenDeath FSMs
│   │   │   ├── plugins/        # 17 First-Class Question Type Definitions (Validators + Scorers)
│   │   │   ├── scoring/        # Exact integer (Half-Point) calculators, Competition Ranking
│   │   │   ├── elimination/    # Cut-off evaluators, Tie-detector, Sudden-Death generator
│   │   │   ├── events/         # 54 Domain Event schemas, Command-to-Event reducers, Undo compensator
│   │   │   ├── projections/    # Pure functions: PrivateProjection, ScorerProjection, PublicProjection
│   │   │   └── hash-chain/     # Canonical JSON serializer & SHA-256 chain verifier
│   │
│   ├── contracts/              # Shared TypeScript interfaces, IPC channels, WebSocket protocol DTOs
│   │
│   ├── storage/                # Node.js SQLite WAL Engine, Asset Content-Addressed Store, USB Replicator
│   │
│   ├── bundle-engine/          # .quizbundle & .quizpack ZIP64 stream packer, AES-256-GCM, Excel/CSV mapper
│   │
│   ├── print-templates/        # 19 Print-Ready HTML/CSS (@media print) React templates + Devanagari fonts
│   │
│   ├── ui-kit/                 # Shared Bento Design System, 17 Question Type Stage & Control Components
│   │
│   └── app-desktop/            # Electron Main Process, Fastify/WS LAN Server, Preload, Window Manager


Architectural Enforcement Rule (eslint-plugin-boundaries):

@quiz/domain MUST NOT import fs, path, crypto (uses injected hash interface or pure WebCrypto/noble-hashes), electron, react, or better-sqlite3.

All wall-clock timestamps (nowIso) and monotonic timestamps (monotonicMs) are passed into domain command handlers by the application coordinator. Therefore, every function in @quiz/domain is 100% deterministic.

4. The Pure Domain Engine & First-Class Question Type Plugin Architecture

4.1 First-Class Type-Safe Question Plugin Architecture (Upgraded per Q4.1)

Rather than compromising any of the 17 question types into generic screens, every question type is implemented as a First-Class Plugin conforming to a strict generic contract QuestionTypePlugin<TTypeId, TAuthoringConfig, TAttemptResponse, TPublicStagePayload>.

// packages/domain/src/plugins/QuestionTypePlugin.ts
export interface QuestionTypePlugin<
  TTypeId extends QuestionTypeId,
  TConfig,          // Stored in QuestionVersion & QuizSnapshot
  TResponse,        // Recorded by Conductor per Attempt
  TPublicPayload    // Sent to Audience Screen (NEVER contains unrevealed answers!)
> {
  readonly typeId: TTypeId;
  readonly displayName: LocalizedText;
  readonly captureMode: 'OPTION_SELECT' | 'JUDGED' | 'STRUCTURED' | 'NUMERIC' | 'MULTI_TEAM_NUMERIC' | 'RAPID_FIRE_BURST';

  // 1. Authoring & Pre-Flight Validation (FR-C-004)
  readonly configSchema: z.ZodType<TConfig>;
  validateAuthoring(config: TConfig, defaultLang: LanguageCode): ValidationIssue[];

  // 2. Snapshot & Deterministic Option/Item Shuffling (FR-A-022)
  createSnapshotConfig(config: TConfig, shuffleEnabled: boolean, prngSeed: string): TConfig;

  // 3. Response Validation (before Confirm is allowed)
  readonly responseSchema: z.ZodType<TResponse>;
  isResponseComplete(config: TConfig, response: Partial<TResponse>): boolean;

  // 4. Pure Deterministic Scoring Evaluator (FR-S-001..005)
  evaluateAttempt(params: {
    config: TConfig;
    response: TResponse;
    roundRules: RoundScoringRules;
    questionOverrides?: QuestionScoringOverrides;
    attemptContext: {
      isBounce: boolean;
      bounceIndex: number;
      remainingTimeMs?: number;
      totalTimeMs?: number;
      progressiveStepIndex?: number; // 1-based step for Picture/Clue/Word reveal
      wagerAmountHalfPoints?: number;
    };
  }): AttemptEvaluationResult; // Returns { outcome, rawHalfPoints, breakdownExplanation }

  // 5. Audience Secrecy Filter (FR-F-050)
  projectPublicStage(params: {
    config: TConfig;
    questionPhase: QuestionLifecyclePhase;
    revealedOptionCount: number;
    revealedProgressiveStep: number;
    provisionalResponse?: Partial<TResponse>;
    confirmedEvaluations: AttemptEvaluationRecord[];
    langMode: LanguageDisplayConfig;
  }): TPublicPayload;
}


4.2 Complete Specification of the 17 First-Class Question Plugins

Every single plugin is registered in QuestionPluginRegistry and pairs with a dedicated Projector Stage Component (<Stage_${TypeId} />) and Conductor Control Surface (<Control_${TypeId} />):

#

Plugin ID

Dedicated Config Schema (TConfig)

Dedicated Response Schema (TResponse)

Bespoke Projector Stage & Conductor Control Mechanics

Exact Scoring Formula (in Half-Points, where $1\text{ pt} = 2\text{ hp}$)

1

MCQ_SINGLE

options: OptionItem[2..10], correctOptionId: string

{ selectedOptionId: string }

Step-by-step option reveal (A..J or क..ज्ञ); adaptive Bento grid (2x2, 2x3, 2x5); picture-grid auto-switch if options have images (FR-C-007).

Correct: $+B + S_{\text{speed}}$. Wrong: $-N$ (or $0$).

2

MCQ_MULTI

options: OptionItem[2..10], correctOptionIds: string[1..10], scoringMode: 'ALL_OR_NOTHING' | 'PROPORTIONAL'

{ selectedOptionIds: string[] }

Multi-toggle tiles on Conductor; Audience badge "Select all that apply"; on reveal, marks each picked & unpicked correct option distinctly.

ALL_OR_NOTHING: full $+B$ iff exact set match.



PROPORTIONAL: $\text{roundHalfUp}\left(\max\left(0, \frac{C_{\text{picked}} - W_{\text{picked}}}{C_{\text{total}}}\right) \times B\right)$ (T-06).

3

TRUE_FALSE

statement: LocalizedText, correctValue: boolean

{ value: boolean }

Two massive 50/50 split Bento cards (TRUE / बरोबर / सही vs FALSE / चूक / गलत).

Exact match $= +B$; mismatch $= -N$.

4

FILL_BLANK

sentenceWithBlankTokens: LocalizedText, acceptedAnswers: string[]

{ spokenText?: string, judgment: 'CORRECT' | 'PARTIAL' | 'WRONG' }

Renders typographical blank ________ inline; on reveal, animates the missing word into the sentence in accent green.

CORRECT: $+B$.



PARTIAL: $\text{roundHalfUp}(B \times f_{\text{partial}})$.



WRONG: $-N$.

5

PICTURE

mediaIds: string[1..4], subMode: 'OPTION' | 'JUDGED', options?, acceptedAnswers?

Union of MCQ_SINGLE or JUDGED response

High-resolution zoomable Bento media stage ( conductor has 1-click Full-Screen Zoom toggle FR-P-016) + side/bottom options or prompt.

Delegates to OPTION or JUDGED formula.

6

AUDIO_VIDEO

mediaId: string, startSec?: number, endSec?: number, maxPlays?: number, subMode: 'OPTION' | 'JUDGED'

Union of MCQ_SINGLE or JUDGED response

Pre-buffered HTML5 media (FR-C-009). Audio shows animated frequency visualizer bar; Video plays picture-in-tile alongside options. Conductor has Play/Pause/Seek/Replay counter.

Delegates to OPTION or JUDGED formula.

7

MATCH

leftItems: MatchItem[2..10], rightItems: MatchItem[2..12] (supports distractors), correctPairs: Record<leftId, rightId>, scoringMode: 'ALL_OR_NOTHING' | 'PER_PAIR'

{ pairs: Record<leftId, rightId> }

Conductor pairs items via 2-tap matrix or keypad (1->C, 2->A); Audience shows two columns with colour-coded SVG bezier connector lines & badges on lock/reveal.

ALL_OR_NOTHING: $+B$ if all pairs right.



PER_PAIR: $\text{roundHalfUp}\left(\frac{P_{\text{correct}}}{P_{\text{total}}} \times B\right)$ (T-08).

8

RAPID_FIRE

items: RapidFireSubItem[3..20], burstDurationSec: number, perItemMaxSec?: number, allowPass: boolean, cyclePassedItems: boolean

BurstSubAttempt[] ({ itemId, status: 'CORRECT' | 'WRONG' | 'PASSED', spokenText? })

Dedicated Burst Sub-FSM: Single active team; live burst clock runs continuously; pressing Pass queues item at tail of circular buffer if time remains; Undo reverts sub-item mark without pausing burst clock. Dramatic Burst Summary Bento Grid reveals all answers & awards lump sum at end.

$\sum_{i} \text{score}(i)$ where Correct $= +p_i$, Pass $= 0$, Wrong $= -n_i$. Lump sum committed on RapidFireBurstCompleted.

9

OPEN_ENDED

prompt: LocalizedText, modelAnswer: LocalizedText, acceptedKeyPoints?: string[]

{ spokenText?: string, judgment: 'CORRECT' | 'PARTIAL' | 'WRONG' }

Clean, distraction-free typography stage for long questions; reveals full formatted Model Answer card upon reveal.

CORRECT: $+B$; PARTIAL: $\text{roundHalfUp}(B \times f_{\text{partial}})$; WRONG: $-N$.

10

SEQUENCE

items: SequenceItem[3..8], correctOrderIds: string[], displayedShuffledOrderIds: string[], scoringMode: 'ALL_OR_NOTHING' | 'PER_POSITION'

{ orderedIds: string[] }

Conductor taps items in team's spoken sequence (1st, 2nd, 3rd...); Audience shows numbered slots filling in; on reveal, cards smoothly FLIP-animate into true chronological/logical order.

ALL_OR_NOTHING: $+B$ iff array equals correctOrderIds.



PER_POSITION: $\text{roundHalfUp}\left(\frac{K_{\text{exactIndex}}}{N_{\text{items}}} \times B\right)$.

11

PIC_REVEAL

imageMediaId: string, revealStyle: 'BLUR' | 'TILES_GRID' | 'ZOOM_OUT', totalSteps: number (3..8), stepDecrementPts: number, floorPts: number

{ stepIndexWhenAnswered: number, spokenText?: string, judgment: 'CORRECT' | 'WRONG' }

Deterministic CSS/Canvas progressive stage: BLUR (filter: blur(32px -> 0px)), TILES_GRID (seeded $N\times M$ mask uncovering), or ZOOM_OUT (scale(4 -> 1)). Shows live "Current Value: X pts" badge.

$\max\left(P_{\text{floor}}, B - (k - 1) \times D_{\text{step}}\right)$ where $k \in [1..N]$ (T-10).

12

CLUES

clues: LocalizedText[2..6], answer: LocalizedText, stepDecrementPts: number, floorPts: number

{ clueIndexWhenAnswered: number, spokenText?: string, judgment: 'CORRECT' | 'WRONG' }

Progressive vertical stack of Clue cards (Clue 1 (10 pts) -> Clue 2 (8 pts) -> ...). Conductor clicks Reveal Next Clue if team passes or waits.

$\max\left(P_{\text{floor}}, B - (k - 1) \times D_{\text{step}}\right)$ (T-10).

13

WORD_REVEAL

targetPhrase: LocalizedText, revealOrderIndices: number[], stepDecrementPts: number, floorPts: number

{ lettersRevealedCount: number, spokenText?: string, judgment: 'CORRECT' | 'WRONG' }

Wheel-of-Fortune style grapheme-cluster tile board (uses Intl.Segmenter so Devanagari aksharas/matras like क् + ष = क्ष or मा are treated as single visual tiles, NEVER broken code-points!).

$\max\left(P_{\text{floor}}, B - k_{\text{revealed}} \times D_{\text{step}}\right)$.

14

NUMBER (Closest-Number)

targetNumber: number, unit: LocalizedText, tolerance?: number, tiePolicy: 'SPLIT' | 'BOTH_FULL'

{ guessesByTeamId: Record<TeamId, number> } (Supports single team OR all active/tied teams simultaneously)

Conductor enters numeric guesses for participating teams in a fast tabular grid; on Reveal, Projector renders a dramatic Number Line / Delta Leaderboard sorting teams by $\Delta = \Vert{}g_i - T\Vert{}$.

Winner(s) with $\min(\Delta)$ (and $\Delta \le \text{tolerance}$ if set) earn $+B$ (or $\text{roundHalfUp}(B / k_{\text{tied}})$ if SPLIT).

15

WAGER (Cross-Cutting Wrapper)

Wraps any plugin 1..14 via isWager: true, wagerCategoryHint: LocalizedText, minStakePts, maxStakePts, lossFactor: number (default 1.0)

Adds { wagerHalfPoints: number } locked during WAGER_COLLECTION state

Forces question lifecycle to start at WAGER_COLLECTION (Audience sees only Category/Hint + Team's Current Score & Stake Range). Only after Conductor clicks Lock Stake does question transition to SHOWN.

Stake capped at $\min(\text{maxStake}, \max(\text{minStake}, \text{TeamScore}))$. Correct: $+W$. Wrong: $-\text{roundHalfUp}(W \times f_{\text{loss}})$ (T-11, EC-24).

16

ODD_ONE_OUT

items: OptionItem[3..6] (text or image), oddItemId: string, reasonExplanation: LocalizedText

{ selectedItemId: string }

Visual inspection grid of 3–6 cards; on reveal, highlights the odd card and displays the connecting rule for the remaining items.

Correct: $+B$; Wrong: $-N$.

17

IDENTIFY

mediaId: string (Portrait/Place/Logo/Audio), prompt: LocalizedText, acceptedAnswers: string[]

{ spokenText?: string, judgment: 'CORRECT' | 'PARTIAL' | 'WRONG' }

Cinema-style hero media frame (70% viewport area) designed specifically for visual/audio recognition rounds.

CORRECT: $+B$; PARTIAL: $\text{roundHalfUp}(B \times f_{\text{partial}})$; WRONG: $-N$.

5. Hierarchical State Machines & Exact Lifecycle Transitions

5.1 Three-Tier State Hierarchy

[TIER 1: QUIZ LIFECYCLE]
  DRAFT ──(ValidatePass)──> READY ──(PreFlightPass + StartLive)──> LIVE_RUNNING <──(Pause/Resume)──> LIVE_PAUSED
                                                                        │
                                                           (ConfirmFinalResults)
                                                                        v
                                                                    COMPLETED <──(AdminReopenWithReason)
                                                                        │
                                                                    ARCHIVED

[TIER 2: ROUND LIFECYCLE (Inside LIVE_RUNNING)]
  PENDING ──> SEATING_AND_DRAW_ORDER (D7 requirement) ──> ROUND_INTRO ──> IN_PROGRESS
                                                                               │
       CLOSED <── (AnnounceEliminations) <── ELIMINATION_REVIEW <── ROUND_SUMMARY
                        │
                        └── (If Cut-Off Tie Detected) ──> TIE_BREAKER_SUB_ROUND ──┘

[TIER 3: QUESTION LIFECYCLE (Inside Round IN_PROGRESS)]
  QUEUED
    │
    ├── (If Wager Flag = true) ──> WAGER_COLLECTION ──(LockWager)──┐
    │                                                              v
    └── (If Wager Flag = false) ────────────────────────────────> SHOWN
                                                                   │
        ┌──────────────────────────────────────────────────────────┘
        v
  OPTIONS_OR_CLUES_REVEALING (0..N steps)
        │
        v
  AWAITING_ANSWER  <─── (Timer Sub-FSM: IDLE -> RUNNING <-> PAUSED -> EXPIRED)
        │
        ├── (Option/Structured/Numeric Input) ──> ANSWER_SELECTED (Provisional, Neutral Amber)
        │                                                │
        │                                           (ConfirmAnswer)
        │                                                v
        ├── (Judged Direct Mark) ───────────────> CONFIRMED (Locked on Audience Screen)
        │                                                │
        │                                  (Auto 1.5s Delay OR Manual Reveal)
        │                                                v
        │                                         REVEALED (Shows Correct/Wrong + Score Delta)
        │                                                │
        │                  ┌─────────────────────────────┴─────────────────────────────┐
        │         (If Wrong/Timeout & Bounce/ReopenBuzz Active)               (If Resolved or Max Bounces)
        │                  │                                                           │
        └──────────────────┘ (Advances Attempt Sequence)                               v
                                                                             EXPLANATION_SHOWN (Optional)
                                                                                       │
                                                                                       v
                                                                                    CLOSED


5.2 Exact Integer Scoring & Turn-Rotation Invariants

Half-Point Integer Representation (FR-S-005):

All internal calculations store and compute points as signed 64-bit integers of Half-Points (1 point = 2 halfPoints).

Example: 7.5 points is stored as 15 halfPoints. If the round's allowHalfPoints setting is false (default), the rounding rule roundHalfUp (T-08) converts odd half-points to the next whole point (15 hp -> 16 hp = 8 pts). This guarantees zero IEEE-754 floating-point drift across all platforms and languages.

Turn-Based Rotation Invariant (FR-RD-001 & D7):

At the start of each round, the round enters SEATING_AND_DRAW_ORDER, displaying the active teams in draw order so teams can physically take their stage seats (D7).

Let $T_{\text{active}} = [t_0, t_1, \dots, t_{m-1}]$ be the ordered list of teams currently ACTIVE in the round.

Each new main question $q_k$ ($k = 0, 1, \dots$) is assigned to primary team $t_{\text{ptr}}$.

Regardless of whether $q_k$ bounces $0, 1,$ or $m-1$ times, when $q_{k+1}$ opens, the primary turn pointer advances by exactly 1 slot in $T_{\text{active}}$ (skipping any team that became WITHDRAWN or DISQUALIFIED during $q_k$).

6. Complete Domain Event Catalogue & Legal Command Matrix

Every state change in a live quiz is represented by an immutable Domain Event persisted to the quiz_events table.

6.1 Event Envelope Schema (Persisted & Hash-Chained)

export interface QuizDomainEventEnvelope<TPayload = unknown> {
  readonly eventId: string;           // UUIDv7 (time-ordered unique ID)
  readonly quizId: string;            // Target Quiz ID
  readonly seq: number;               // Strictly monotonic 1, 2, 3... per quizId (UNIQUE constraint)
  readonly eventType: QuizEventType;  // One of the 54 canonical event types below
  readonly schemaVersion: 1;          // For forward/backward migration (FR-X-045)
  readonly occurredAtIso: string;     // Host wall-clock ISO-8601 with timezone offset
  readonly monotonicMs: number;       // Host process.hrtime.bigint() in ms (immune to clock tamper EC-20)
  readonly actorRole: 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'SYSTEM';
  readonly actorName: string;         // Display name of logged-in role session
  readonly deviceId: string;          // Host or LAN Client ID
  readonly commandId: string;         // Client-supplied idempotency key (FR-F-003, EC-01)
  readonly correlationQuestionId?: string;
  readonly correlationRoundId?: string;
  readonly correlationTeamId?: string;
  readonly reason?: string;           // Mandatory for overrides, adjustments, redraws
  readonly payload: TPayload;         // Strongly typed event data
  readonly summaryText: LocalizedText;// Pre-rendered plain-language audit description (FR-U-006)
  readonly prevHash: string;          // SHA-256 hex of (seq - 1) event ("GENESIS" for seq = 1)
  readonly eventHash: string;         // SHA-256(prevHash + canonicalJson(envelopeWithoutEventHash))
}


6.2 Canonical Domain Event Catalogue (All 54 Events)

Category

Event Type (QuizEventType)

Key Payload Fields

Undoable via Compensating Event? (FR-U-011)

1. Lifecycle & Pre-Flight

QuizSnapshotCreated

snapshotId, contentHash, frozenQuizData

No (Pre-Live milestone)



PreFlightCompleted

checkResults, overriddenFailures, overrideReason?

No



QuizWentLive

initialRoundId, activeTeamIdsInDrawOrder

No



QuizPaused

reason?, pausedTimerRemainingMs?

Yes (QuizResumed)



QuizResumed

resumedAtMonotonicMs

Yes (QuizPaused)



AudienceHoldToggled

isHeld: boolean (Panic blank screen FR-F-021)

Immediate Toggle



LiveThemeOrLangSwitched

theme, languageDisplayMode, categoryPublicVisible

Yes



QuizHandedOverToBundle

bundleId, targetDeviceHint, lockedAtSeq

Admin Override only



QuizFinalResultsConfirmed

finalStandings, podiumTeamIds

Admin Reopen only



QuizReopenedByAdmin

reason, previousCompletedSeq

No

2. Teams & Draw

TeamDrawExecuted

seed, orderedTeamIds, isRedraw, reason?

Yes



TeamOrderManuallyAdjusted

previousOrder, newOrder, reason

Yes



TeamStatusChangedLive

teamId, oldStatus, newStatus ('WITHDRAWN'|'DISQUALIFIED'|'REINSTATED'), reason

Yes

3. Round Flow

RoundSeatingDisplayed

roundId, orderedParticipatingTeamIds

Yes



RoundIntroShown

roundId, rulesSummary

Yes



RoundStarted

roundId, initialTurnTeamId

Yes



RoundSummaryShown

roundId, roundScoresByTeamId

Yes



EliminationReviewOpened

roundId, proposedAdvancingIds, proposedEliminatedIds, cutOffTieTeamIds

Yes



EliminationOutcomeOverridden

roundId, teamId, forcedOutcome, reason

Yes



EliminationsAnnounced

roundId, finalAdvancingIds, finalEliminatedIds

Warn first; Correction path (FR-U-016)



RoundClosed

roundId

Yes

4. Question & Wager

WagerCollectionOpened

quizQuestionId, assignedTeamId, minStake, maxStake

Yes



WagerStakeLocked

quizQuestionId, teamId, wagerHalfPoints

Yes



QuestionShown

quizQuestionId, roundId, assignedTeamId?, turnIndex

Yes



OptionOrClueRevealed

quizQuestionId, revealedStepOrOptionIndex, newMaxPoints

Yes



AllOptionsRevealed

quizQuestionId, totalOptions

Yes



QuestionSkipped

quizQuestionId, reason?, preserveTurnPointer: boolean

Yes



SkippedQuestionReturned

quizQuestionId

Yes



QuestionSwappedWithReserve

originalQuizQuestionId, reserveQuizQuestionId, reason

Yes



LiveFutureQuestionEdited

quizQuestionId, oldSnapshot, newSnapshot, reason

Yes



QuestionExplanationShown

quizQuestionId

Yes



QuestionClosed

quizQuestionId, nextTurnPointerIndex

Yes

5. Timers

TimerStarted

quizQuestionId, durationMs, startedAtMonotonicMs

Yes



TimerPaused

quizQuestionId, remainingMs

Yes



TimerResumed

quizQuestionId, remainingMs, resumedAtMonotonicMs

Yes



TimerAdjusted

quizQuestionId, deltaMs (+5000/+10000/+30000/-5000), newRemainingMs

Yes



TimerReset

quizQuestionId, durationMs

Yes



TimerExpired

quizQuestionId, hadProvisionalSelection: boolean

Yes

6. Attempts, Buzz & Bounce

ActiveTeamSelectedOrOverridden

quizQuestionId, attemptSeq, teamId, isBuzzerTap: boolean, reason?

Yes (EC-03)



AnswerSelectionChanged

quizQuestionId, attemptSeq, teamId, provisionalResponse

Yes



AnswerSelectionCleared

quizQuestionId, attemptSeq, teamId

Yes



AttemptConfirmed

quizQuestionId, attemptSeq, teamId, lockedResponse, timeTakenMs

Yes (T-15)



AttemptRevealedAndScored

quizQuestionId, attemptSeq, teamId, outcome, deltaHalfPoints, breakdown

Yes (AC-06)



AttemptMarkedTimedOut

quizQuestionId, attemptSeq, teamId, penaltyHalfPoints

Yes



QuestionBouncedToNextTeam

quizQuestionId, fromTeamId, toTeamId, bounceIndex

Yes



BuzzersReopened

quizQuestionId, lockedOutTeamIds

Yes



QuestionClosedNoBuzz

quizQuestionId

Yes

7. Rapid Fire

RapidFireBurstStarted

quizQuestionId, teamId, durationMs, totalItems

Yes



RapidFireItemRecorded

quizQuestionId, itemIndex, status ('CORRECT'|'WRONG'|'PASSED'), spokenText?

Yes (Mid-burst Undo!)



RapidFireBurstCompleted

quizQuestionId, teamId, totalDeltaHalfPoints, itemResults

Yes

8. Corrections, Undo & Sync

ActionUndone

targetEventSeq, targetEventType, compensatingStateDiff, neutralScreenTriggered

Yes (via ActionRedone)



ActionRedone

undoneEventSeq, restoredStateDiff

Yes (via ActionUndone)



AttemptResultCorrected

attemptId, quizQuestionId, teamId, oldOutcome, newOutcome, netDeltaHalfPoints, reason

Yes (FR-S-022)



ManualScoreAdjusted

adjustmentId, teamId, scope, deltaHalfPoints, reason, isPaperCarryOver: boolean

Yes (FR-S-020)



TieBreakerResolved

roundId, methodUsed, tiedTeamIds, resolvedOrderTeamIds, reason?

Yes



PrivateNoteAttached

targetObjectId, noteText

No (Additive metadata)

6.3 Legal Command Matrix by Question State (FR-F-002)

Any command not marked LEGAL for the current state is rejected at the domain boundary with a typed IllegalStateTransitionError (and its UI button is disabled):

Command

QUEUED

WAGER_COLLECTION

SHOWN

OPTIONS_REVEALING

AWAITING_ANSWER

ANSWER_SELECTED

CONFIRMED

REVEALED

EXPLANATION

CLOSED

OpenWagerCollection

LEGAL (if wager)

–

–

–

–

–

–

–

–

–

LockWagerStake

–

LEGAL

–

–

–

–

–

–

–

–

ShowQuestion

LEGAL (no wager)

–

–

–

–

–

–

–

–

–

RevealNextOptionOrStep

–

–

LEGAL

LEGAL

LEGAL (Clues/Pic)

–

–

–

–

–

StartOrResumeTimer

–

–

LEGAL

LEGAL

LEGAL

LEGAL

–

–

–

–

TapBuzzerTeam

–

–

LEGAL

LEGAL

LEGAL

–

–

–

–

–

SelectProvisionalAnswer

–

–

–

–

LEGAL

LEGAL

–

–

–

–

ClearProvisionalAnswer

–

–

–

–

–

LEGAL

–

–

–

–

ConfirmAnswer

–

–

–

–

LEGAL (Judged)

LEGAL (Option/Num)

–

–

–

–

MarkTimedOut

–

–

–

–

LEGAL

LEGAL (at expiry)

–

–

–

–

RevealAnswerAndScore

–

–

–

–

–

–

LEGAL

–

–

–

TriggerBounceOrReopen

–

–

–

–

–

–

–

LEGAL (if wrong)

–

–

ShowExplanation

–

–

–

–

–

–

–

LEGAL

–

–

CloseQuestion

–

–

–

–

–

–

–

LEGAL

LEGAL

–

SkipOrSwapReserve

LEGAL

LEGAL

LEGAL

LEGAL

LEGAL

–

–

–

–

–

UndoLastAction

LEGAL

LEGAL

LEGAL

LEGAL

LEGAL

LEGAL

LEGAL

LEGAL*

LEGAL*

LEGAL*

*Note on Undo after REVEALED (FR-U-013, EC-15): Undoing a REVEALED state reverts the score and question state to CONFIRMED or ANSWER_SELECTED, and automatically sets audienceSpoilerGuardActive = true on the Public Projection (displaying the neutral school logo screen) until the Conductor clicks "Release Audience Screen".

7. Durable Storage, Non-Blocking Dual-Write & Crash Recovery Architecture

7.1 SQLite Configuration & Physical Schema (packages/storage)

We use better-sqlite3 in the Electron Main process because its synchronous C++ binding avoids async event-loop race conditions during transaction commits and executes single-row WAL fsync commits in 0.8 ms – 3.5 ms on standard laptop SSDs/HDDs.

Mandatory Connection Pragmas on Startup:

PRAGMA journal_mode = WAL;          -- Concurrent readers + fast sequential log append
PRAGMA synchronous = FULL;          -- OS fsync on every transaction commit (RPO = 0, FR-X-002)
PRAGMA foreign_keys = ON;           -- Strict relational integrity
PRAGMA busy_timeout = 5000;         -- Safe lock wait
PRAGMA trusted_schema = OFF;        -- Security hardening for untrusted imports


Core Physical Tables (DDL Excerpt):

-- 1. Immutable Append-Only Event Log (Protected by SQLite BEFORE UPDATE/DELETE triggers)
CREATE TABLE quiz_events (
    quiz_id          TEXT NOT NULL,
    seq              INTEGER NOT NULL,
    event_id         TEXT NOT NULL UNIQUE,
    event_type       TEXT NOT NULL,
    schema_version   INTEGER NOT NULL DEFAULT 1,
    occurred_at_iso  TEXT NOT NULL,
    monotonic_ms     INTEGER NOT NULL,
    actor_role       TEXT NOT NULL,
    actor_name       TEXT NOT NULL,
    device_id        TEXT NOT NULL,
    command_id       TEXT NOT NULL UNIQUE, -- Enforces database-level idempotency (FR-F-003)
    question_id      TEXT,
    round_id         TEXT,
    team_id          TEXT,
    reason           TEXT,
    payload_json     TEXT NOT NULL,
    summary_json     TEXT NOT NULL,
    prev_hash        TEXT NOT NULL,
    event_hash       TEXT NOT NULL,
    PRIMARY KEY (quiz_id, seq)
) STRICT;

-- Immutability Enforcement Triggers (FR-U-002)
CREATE TRIGGER prevent_quiz_events_update BEFORE UPDATE ON quiz_events
BEGIN
    SELECT RAISE(ABORT, 'FATAL: quiz_events is an immutable append-only audit log.');
END;

CREATE TRIGGER prevent_quiz_events_delete BEFORE DELETE ON quiz_events
WHEN OLD.quiz_id NOT IN (SELECT id FROM quizzes WHERE quiz_type = 'PRACTICE' AND status = 'DELETING')
BEGIN
    SELECT RAISE(ABORT, 'FATAL: Official quiz_events cannot be deleted.');
END;

-- 2. Periodic & Milestone State Snapshots (Every 50 events or 2 minutes, FR-X-011)
CREATE TABLE quiz_state_snapshots (
    snapshot_id      TEXT PRIMARY KEY,
    quiz_id          TEXT NOT NULL,
    at_seq           INTEGER NOT NULL,
    label            TEXT, -- 'PRE_LIVE' | 'AUTO_PERIODIC' | 'POST_LIVE' | 'PRE_REPLACE'
    created_at_iso   TEXT NOT NULL,
    state_json       TEXT NOT NULL,
    state_sha256     TEXT NOT NULL,
    UNIQUE (quiz_id, at_seq)
) STRICT;

-- 3. Ephemeral Timer Heartbeat Checkpoint (Solves Gap 4: Crash Recovery without Log Flooding)
CREATE TABLE timer_checkpoint (
    quiz_id          TEXT PRIMARY KEY,
    question_id      TEXT NOT NULL,
    timer_status     TEXT NOT NULL, -- 'RUNNING' | 'PAUSED'
    remaining_ms     INTEGER NOT NULL,
    updated_mono_ms  INTEGER NOT NULL
) STRICT;

-- 4. Full-Text Search (FTS5) for 5,000+ Multilingual Questions (< 50ms search, FR-B-002)
CREATE VIRTUAL TABLE questions_fts USING fts5(
    question_id UNINDEXED,
    text_mr, text_hi, text_en,
    options_all,
    tags_text,
    category_text,
    notes_text,
    tokenize = 'unicode61 remove_diacritics 0' -- Preserves Devanagari matras & Virama!
);


7.2 Non-Blocking USB Dual-Write Replication Architecture (FR-X-010, Gap 3)

To guarantee < 100 ms Conductor UI response even when a school uses a slow USB 2.0 flash drive:

[Conductor Action]
       │
       ▼
1. Main Process validates command & runs Pure Reducer (< 0.5 ms)
       │
       ▼
2. Synchronous SQLite Transaction on Host Internal Disk:
   - INSERT INTO quiz_events (...)
   - Update materialized read-model tables
   - COMMIT + OS fsync (< 4 ms)
       │
       ├──────────────────────────────────────────────────────┐
       ▼                                                      ▼
3a. Immediate ACK to Conductor UI &                 3b. Push Event Envelope to
    Audience Screen (< 15 ms total latency!)            Worker 1: USB Backup Replicator Queue
                                                              │
                                                              ▼
                                                    4. Worker Thread appends to
                                                       `<USB_DRIVE>/QuizBackups/<quizId>/events.jsonl`
                                                       and SQLite replica DB with `fsync`.
                                                              │
                                                              ▼
                                                    5. Emits `BackupSyncStatus` to UI Header Badge:
                                                       - Green: "Backup Synced (Seq #142)"
                                                       - Amber: "Syncing to USB... (2 behind)"
                                                       - Red Alert Banner: "USB Backup Disconnected!
                                                         Retrying... (Local data 100% safe)"


USB Reconnect Catch-Up (EC-06): Because every event has a sequential seq (1..N), when a removed USB drive is plugged back in, Worker 1 reads the highest seq on the USB replica (e.g., seq = 120) and streams all missing events (seq 121..142) from the Host SQLite quiz_events table in a single batch, returning the badge to Green automatically.

7.3 Deterministic Crash & Power-Cut Recovery Sequence (FR-X-020..024)

Unclean Shutdown Detection: When a quiz enters LIVE_RUNNING, a row active_live_session = { quizId, cleanShutdown: 0 } is written to app_runtime_state. Only a deliberate confirmation on quit sets cleanShutdown = 1.

Startup Integrity Self-Check (NFR-011):

On launch, the app checks active_live_session. If cleanShutdown == 0, it Immediately opens the Audience Window to the Neutral Recovery Wait Screen (FR-X-022) and opens the Recovery Modal on the Host screen.

It loads the latest valid quiz_state_snapshots row (at seq = K), replays quiz_events from seq = K + 1 to MAX(seq) through the pure domain reducer, and verifies the cryptographic event_hash chain (FR-U-003).

Timer Restoration (FR-F-015): If the reconstructed state has an active timer, it reads timer_checkpoint.remaining_ms and sets the timer sub-state to PAUSED at that exact millisecond value.

One-Click Resume: The Conductor sees the Quiz Name, Round, Question Number, Team Scores, and the last 5 plain-language actions, and clicks Resume Quiz (RTO < 10 seconds).