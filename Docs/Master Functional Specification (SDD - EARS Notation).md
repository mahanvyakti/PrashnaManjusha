Functional Specification: Quiz Presentation & Management System (QPMS)

Metadata

Value

Spec Path

specs/qpms-system-spec.md

Source PRD

PRD v1.3 (17 October 2026)

Source ADD

ADD-QPMS-2026-V1 (Part 1 & Part 2)

Methodology

Spec-Driven Development (SDD) with EARS Notation (IEEE 29148 / Mavin)

Target Stack

Electron 33+, TypeScript 5.6+, React 19, better-sqlite3 (WAL), Fastify + WebSocket, Zod

1. GOAL & CONTEXT

The Quiz Presentation & Management System (QPMS) is an offline-first, multi-display, event-sourced desktop and local-network application engineered for conducting annual inter-school General Knowledge (GK) quiz competitions in a physical hall with a projector, human referees, and physical buzzers.

The system eliminates manual scoring errors, calculation delays during elimination rounds, and fragile slide decks while guaranteeing:

Zero Data Loss (RPO = 0, RTO <= 60s): Every state-mutating action is persisted as an append-only, SHA-256 hash-chained event in SQLite (PRAGMA synchronous = FULL) before UI or network acknowledgement, with non-blocking background replication to a secondary USB/folder location.

Mathematical Reproducibility: All scores (in exact integer Half-Points), competition rankings (1, 2, 2, 4), turn-rotation pointers, bounces, and elimination cut-offs are pure deterministic projections of the immutable event log.

Strict Audience Secrecy: The public Audience Projector window and LAN Viewer sockets physically receive only a sanitized PublicAudienceProjection stripped of unrevealed options, correct answers, internal metadata, and unrevealed explanations.

First-Class 17-Question-Type & 19-Document Extensibility: All 17 question types operate via a strict Type-Safe Plugin Registry (QuestionTypePlugin), and all 19 printable certificate/report documents render offline in Marathi, Hindi, and English via bundled OFL fonts (Noto Sans Devanagari, Tiro Devanagari Marathi, Mukta, Plus Jakarta Sans) and Chromium printToPDF().

2. SYSTEM ARCHITECTURE BOUNDARIES

2.1 Monorepo Package & Process Boundaries

Package / Boundary

Runtime Context

Responsibilities & Allowed Dependencies

@quiz/contracts

Universal (Pure TS + Zod)

Shared DTOs, Zod schemas, Event/Command envelopes, IPC channel definitions, REST/WS status codes. Zero runtime I/O.

@quiz/domain

Universal (Pure TS)

Hierarchical FSMs (Quiz, Round, Question, Timer, RapidFire, SuddenDeath), 17 Question Type Plugins, Half-Point scoring calculator, Undo compensating event generator, ProjectionBuilder (Private, Scorer, Public), RFC 8785 JCS + SHA-256 hash-chain verifier. Zero Node/OS/DB/UI imports.

@quiz/storage

Node.js Main Process + Worker Thread 1

Synchronous better-sqlite3 WAL primary store (quiz_events, quiz_state_snapshots, timer_checkpoint, relational read models, questions_fts FTS5), Content-Addressed Asset Store (sha256_<hex>), and non-blocking USB Dual-Write Replicator Worker.

@quiz/bundle-engine

Node.js Worker Thread 1

.quizbundle (Levels A, B, C) and .quizpack ZIP64 streaming packer/unpacker, staging verifier, scrypt + AES-256-GCM cryptographic envelope, CSV/XLSX Column-Mapping Importer (exceljs), and Google Drive OAuth 2.0 PKCE Backup Plugin.

@quiz/print-templates

Offscreen Chromium (Worker Window 2)

19 Print-Ready React + @media print CSS templates, Devanagari HarfBuzz shaping, useFitTextToBox overflow guard, and webContents.printToPDF() orchestrator.

@quiz/ui-kit

Renderer Processes (React 19)

Bento Grid layout primitives, WCAG AAA 7:1 contrast validator, 17 bespoke Stage components (<Stage_${TypeId} />), and 17 bespoke Conductor Control components (<Control_${TypeId} />).

@quiz/app-desktop

Electron Main + Preload + Fastify LAN

CommandCoordinator (Role Auth, Lease Guard, Idempotency check), DisplayTopologyManager (Dual-Window HDMI hotplug), Fastify HTTP/WebSocket LAN Server (0.0.0.0:4500), OS power/sleep blocker (powerSaveBlocker).

3. DATA CONTRACTS

3.1 Physical SQLite Database Schema (@quiz/storage/schema.sql)

PRAGMA journal_mode = WAL;
PRAGMA synchronous = FULL;
PRAGMA foreign_keys = ON;
PRAGMA trusted_schema = OFF;

CREATE TABLE events (
    id                TEXT PRIMARY KEY,
    name              TEXT NOT NULL,
    year              INTEGER NOT NULL,
    event_date_iso    TEXT NOT NULL,
    venue             TEXT NOT NULL,
    organiser         TEXT NOT NULL,
    default_lang      TEXT NOT NULL CHECK (default_lang IN ('mr', 'hi', 'en')),
    notes             TEXT,
    is_archived       INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at_iso    TEXT NOT NULL
) STRICT;

CREATE TABLE quizzes (
    id                TEXT PRIMARY KEY,
    event_id          TEXT NOT NULL REFERENCES events(id),
    name              TEXT NOT NULL,
    quiz_type         TEXT NOT NULL CHECK (quiz_type IN ('LIVE', 'PRACTICE', 'DEMO')),
    status            TEXT NOT NULL CHECK (status IN ('DRAFT', 'READY', 'LIVE_RUNNING', 'LIVE_PAUSED', 'COMPLETED', 'ARCHIVED', 'HANDED_OVER', 'DELETING')),
    settings_json     TEXT NOT NULL, -- Branding overrides, tie-break order, reveal delay, score floor
    active_snapshot_id TEXT,
    last_seq          INTEGER NOT NULL DEFAULT 0,
    created_at_iso    TEXT NOT NULL,
    updated_at_iso    TEXT NOT NULL
) STRICT;

CREATE TABLE questions (
    id                TEXT PRIMARY KEY,
    type_id           TEXT NOT NULL,
    current_version   INTEGER NOT NULL DEFAULT 1,
    status            TEXT NOT NULL CHECK (status IN ('DRAFT', 'ACTIVE', 'RETIRED')),
    category          TEXT NOT NULL,
    difficulty        TEXT NOT NULL,
    tags_json         TEXT NOT NULL, -- JSON string[]
    norm_hash_mr      TEXT,          -- Normalized text hash for duplicate detection (FR-B-004)
    norm_hash_hi      TEXT,
    norm_hash_en      TEXT,
    created_by_role   TEXT NOT NULL CHECK (created_by_role IN ('ADMIN', 'CONDUCTOR')),
    created_by_name   TEXT NOT NULL,
    created_at_iso    TEXT NOT NULL,
    updated_at_iso    TEXT NOT NULL
) STRICT;

CREATE TABLE question_versions (
    question_id       TEXT NOT NULL REFERENCES questions(id),
    version           INTEGER NOT NULL,
    content_json      TEXT NOT NULL, -- Validated against QuestionTypePlugin.configSchema
    created_by_role   TEXT NOT NULL,
    created_by_name   TEXT NOT NULL,
    created_at_iso    TEXT NOT NULL,
    PRIMARY KEY (question_id, version)
) STRICT;

CREATE TABLE quiz_events (
    quiz_id           TEXT NOT NULL REFERENCES quizzes(id),
    seq               INTEGER NOT NULL,
    event_id          TEXT NOT NULL UNIQUE,
    event_type        TEXT NOT NULL,
    schema_version    INTEGER NOT NULL DEFAULT 1,
    occurred_at_iso   TEXT NOT NULL,
    monotonic_ms      INTEGER NOT NULL,
    actor_role        TEXT NOT NULL CHECK (actor_role IN ('ADMIN', 'CONDUCTOR', 'SCORER', 'SYSTEM')),
    actor_name        TEXT NOT NULL,
    device_id         TEXT NOT NULL,
    command_id        TEXT NOT NULL UNIQUE,
    question_id       TEXT,
    round_id          TEXT,
    team_id           TEXT,
    reason            TEXT,
    payload_json      TEXT NOT NULL,
    summary_json      TEXT NOT NULL, -- LocalizedText { mr?, hi?, en }
    prev_hash         TEXT NOT NULL,
    event_hash        TEXT NOT NULL,
    PRIMARY KEY (quiz_id, seq)
) STRICT;

CREATE TRIGGER trg_quiz_events_no_update BEFORE UPDATE ON quiz_events
BEGIN
    SELECT RAISE(ABORT, 'ERR_IMMUTABLE_LOG: quiz_events cannot be updated.');
END;

CREATE TRIGGER trg_quiz_events_no_delete BEFORE DELETE ON quiz_events
WHEN OLD.quiz_id NOT IN (SELECT id FROM quizzes WHERE quiz_type = 'PRACTICE' AND status = 'DELETING')
BEGIN
    SELECT RAISE(ABORT, 'ERR_IMMUTABLE_LOG: Official quiz_events cannot be deleted.');
END;

CREATE TABLE quiz_state_snapshots (
    snapshot_id       TEXT PRIMARY KEY,
    quiz_id           TEXT NOT NULL REFERENCES quizzes(id),
    at_seq            INTEGER NOT NULL,
    label             TEXT NOT NULL CHECK (label IN ('PRE_LIVE', 'AUTO_PERIODIC', 'POST_LIVE', 'PRE_REPLACE', 'HANDOVER')),
    created_at_iso    TEXT NOT NULL,
    state_json        TEXT NOT NULL,
    state_sha256      TEXT NOT NULL,
    UNIQUE (quiz_id, at_seq)
) STRICT;

CREATE TABLE timer_checkpoint (
    quiz_id           TEXT PRIMARY KEY REFERENCES quizzes(id),
    question_id       TEXT NOT NULL,
    timer_status      TEXT NOT NULL CHECK (timer_status IN ('IDLE', 'RUNNING', 'PAUSED', 'EXPIRED')),
    remaining_ms      INTEGER NOT NULL CHECK (remaining_ms >= 0),
    updated_mono_ms   INTEGER NOT NULL
) STRICT;

CREATE TABLE assets (
    asset_id          TEXT PRIMARY KEY, -- "sha256_<64_hex_chars>"
    original_filename TEXT NOT NULL,
    mime_type         TEXT NOT NULL,
    kind              TEXT NOT NULL CHECK (kind IN ('IMAGE', 'AUDIO', 'VIDEO', 'LOGO', 'SIGNATURE', 'SOUND', 'FONT')),
    byte_size         INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 26214400), -- 25 MB default cap
    sha256_hex        TEXT NOT NULL UNIQUE,
    tags_json         TEXT NOT NULL DEFAULT '[]',
    created_at_iso    TEXT NOT NULL
) STRICT;


3.2 Core JSON & TypeScript Data Contracts (@quiz/contracts)

3.2.1 Command Dispatch Request & Response Contract (IPC & LAN REST/WS)

// POST /api/v1/live/command  OR  IPC Channel: 'qpms:command:dispatch'
// WebSocket Frame: { frameType: 'COMMAND_DISPATCH', data: LiveCommandRequest }
export interface LiveCommandRequest<TCommandType extends string = string, TPayload = unknown> {
  commandId: string;           // UUIDv4/v7 idempotency key
  quizId: string;
  expectedSeq: number;         // Optimistic concurrency sequence guard
  commandType: TCommandType;   // e.g., 'ShowQuestion', 'SelectProvisionalAnswer', 'ConfirmAnswer', 'UndoLastAction'
  payload: TPayload;
  reason?: string;             // Required for overrides, adjustments, reopen
}

export type LiveCommandResponse =
  | {
      ok: true;
      statusCode: 200;         // 200 for new commit OR idempotent duplicate replay
      idempotentReplay: boolean;
      committedSeq: number;
      eventId: string;
      eventHash: string;
      backupSyncState: 'SYNCED' | 'SYNCING' | 'DISCONNECTED_ALERT';
    }
  | {
      ok: false;
      statusCode: 400 | 401 | 403 | 409 | 422 | 423 | 500;
      errorCode:
        | 'ERR_INVALID_PAYLOAD'        // 400: Zod schema validation failed
        | 'ERR_UNAUTHENTICATED'        // 401: Missing or expired session token
        | 'ERR_ROLE_FORBIDDEN'         // 403: Role lacks permission or does not hold Conductor lease
        | 'ERR_ROLE_LOCKED_OUT'        // 423: 5 failed PIN attempts -> 60s lockout
        | 'ERR_SEQ_MISMATCH'           // 409: Client expectedSeq != Host last_seq
        | 'ERR_ILLEGAL_TRANSITION'     // 422: Command illegal in current FSM state (FR-F-002)
        | 'ERR_STORAGE_WRITE_FAILED';  // 500: Primary disk fsync failed -> State NOT mutated (FR-F-001)
      message: LocalizedText;
      currentSeq: number;
    };


3.2.2 Public Audience Projection Contract (Enforces FR-F-050 & AC-09)

// Broadcast on WebSocket Topic: 'projection:public' and Electron IPC: 'qpms:projection:public'
export interface PublicAudienceProjection {
  quizId: string;
  seq: number;
  screenMode:
    | 'WELCOME'
    | 'TEAM_DRAW'
    | 'ROUND_SEATING_ORDER' // D7 requirement
    | 'ROUND_INTRO'
    | 'WAGER_COLLECTION'    // Gap 2 requirement
    | 'QUESTION_STAGE'
    | 'LEADERBOARD_INTERSTITIAL'
    | 'ROUND_SUMMARY'
    | 'ELIMINATION_ANNOUNCEMENT'
    | 'FINAL_PODIUM'
    | 'HOLD_BLANK'          // Panic button (FR-F-021)
    | 'PAUSED'
    | 'RECOVERY_WAIT'
    | ' SPOILER_GUARD_HOLD'; // Triggered on Undo of REVEALED question (FR-U-013, EC-15)
  isPracticeMode: boolean;  // Renders visible PRACTICE watermark when true (FR-PR-001)
  theme: 'DARK' | 'LIGHT';
  branding: PublicBrandingConfig;
  footer: {
    visible: boolean;
    eventTitle: LocalizedText;
    roundLabel: LocalizedText;
    questionProgressLabel?: string; // e.g., "Q 7 of 12"
  };
  activeQuestionStage?: {
    quizQuestionId: string;
    typeId: QuestionTypeId;
    phase: 'WAGER_COLLECTION' | 'SHOWN' | 'OPTIONS_REVEALING' | 'AWAITING_ANSWER' | 'ANSWER_SELECTED' | 'CONFIRMED' | 'REVEALED' | 'EXPLANATION_SHOWN';
    languageDisplayMode: 'SINGLE' | 'STACKED' | 'SIDE_BY_SIDE';
    languages: LanguageCode[];
    promptText?: LocalizedText;     // Omitted during WAGER_COLLECTION!
    wagerPrompt?: {
      categoryHint: LocalizedText;
      minStakePts: number;
      maxStakePts: number;
      lockedStakePts?: number;
    };
    activeTeamTile?: PublicTeamBadge;
    timer: {
      visible: boolean;
      status: 'IDLE' | 'RUNNING' | 'PAUSED' | 'EXPIRED';
      totalMs: number;
      remainingMs: number;
    };
    // Plugin-specific sanitized payload (NEVER contains unrevealed options, correctOptionId, acceptedAnswers, or internal metadata)
    stagePayload: unknown;
    // Populated ONLY when phase === 'REVEALED' or 'EXPLANATION_SHOWN'
    revealResult?: {
      outcome: 'CORRECT' | 'PARTIAL' | 'WRONG' | 'TIMED_OUT' | 'NO_BUZZ';
      correctAnswerDisplay: unknown;
      scoreDeltaPts: number; // Formatted from half-points
    };
    // Populated ONLY when phase === 'EXPLANATION_SHOWN'
    explanationText?: LocalizedText;
  };
  leaderboard?: {
    visible: boolean;
    entries: Array<{
      rank: number; // Competition ranking: 1, 2, 2, 4
      team: PublicTeamBadge;
      totalScorePts: number;
      lastDeltaPts?: number;
      status: 'ACTIVE' | 'ELIMINATED' | 'WITHDRAWN';
    }>;
  };
}


3.3 LAN HTTP & WebSocket API Endpoints (0.0.0.0:4500)

Method & Path

Role Auth

Purpose & Contract

POST /api/v1/auth/session

Public (Rate-limited)

Input: { role: 'ADMIN'|'CONDUCTOR'|'SCORER', pin: string, deviceName: string }. Output 200: { sessionToken, role, holdsConductorLease: boolean } or 401 / 423 (60s lockout after 5 failures).

POST /api/v1/live/lease/takeover

CONDUCTOR / ADMIN

Input: { pin: string }. Transfers activeConductorDeviceId to caller, audits ConductorLeaseTransferred, returns 200.

POST /api/v1/live/command

ADMIN / CONDUCTOR

Executes a live state-machine command (idempotent via commandId).

GET /api/v1/live/state

Role-filtered

Returns PrivateConductorProjection (ADMIN/CONDUCTOR), ScorerProjection (SCORER), or PublicAudienceProjection (VIEWER).

GET /ws/v1/live

Upgrade + Bearer Token

Bidirectional WebSocket: pushes HELLO_SYNC, EVENT_COMMITTED, TIMER_HEARTBEAT, and BACKUP_STATUS_CHANGED.

GET /api/v1/assets/:assetId

Any connected client

Serves immutable content-addressed media with Cache-Control: public, max-age=31536000, immutable for instant pre-loading (FR-C-009).

4. FUNCTIONAL BEHAVIOR (EARS Notation)

4.1 Module A: Durable Event Sourcing, Dual-Write & Crash Recovery (FR-X, FR-F-001)

EARS-X-001 (Ubiquitous): The system SHALL persist every live quiz state mutation as an append-only row in quiz_events with PRAGMA synchronous = FULL before updating any UI window or sending any network response.

EARS-X-002 (Unwanted Behavior): IF the primary SQLite transaction or disk fsync fails during command execution, THEN the system SHALL abort the in-memory state transition, return 500 ERR_STORAGE_WRITE_FAILED to the caller, and keep all screens at the previous seq.

EARS-X-003 (Event-Driven): WHEN a domain event is committed to quiz_events at seq, the system SHALL compute event_hash = SHA256(prev_hash + JCS(envelopeWithoutEventHash)) where seq = 1 uses prev_hash = "GENESIS".

EARS-X-004 (Event-Driven): WHEN a primary SQLite transaction commits, the system SHALL enqueue the committed event envelope to the non-blocking USB/Folder Backup Replicator Worker without delaying the primary command response beyond 100 ms.

EARS-X-005 (Unwanted Behavior): IF the secondary backup drive is unplugged or returns an EIO/ENOENT write error, THEN the system SHALL display a non-blocking DISCONNECTED_ALERT banner on the Host and Conductor panels, continue the live quiz without interruption, and automatically stream all missing events (usb_last_seq + 1 .. host_last_seq) once the backup path becomes writable again.

EARS-X-006 (State-Driven): WHILE a question timer is in the RUNNING state, the system SHALL overwrite the single row for that quiz_id in timer_checkpoint every 250 ms using the Host monotonic clock (process.hrtime.bigint()), without appending TimerTicked rows to quiz_events.

EARS-X-007 (Event-Driven): WHEN seq % 50 === 0 OR 120 seconds have elapsed since the last snapshot during a LIVE_RUNNING quiz, the system SHALL write a full serialized state checkpoint to quiz_state_snapshots and retain at least the 20 most recent snapshots.

EARS-X-008 (Event-Driven): WHEN the application starts and detects active_live_session.clean_shutdown === 0, the system SHALL immediately render the RECOVERY_WAIT screen on all Audience displays, verify the quiz_events hash chain, reconstruct the exact state from the latest valid snapshot plus subsequent events, set any active timer to PAUSED at timer_checkpoint.remaining_ms, and present a single Resume Quiz action on the Host Recovery screen within 60 seconds.

4.2 Module B: Role Auth, Conductor Lease & Audience Secrecy (FR-R, FR-E, FR-F-050)

EARS-R-001 (Ubiquitous): The system SHALL hash all Admin passwords and role PINs using salted scrypt (N=32768, r=8, p=1, keylen=64).

EARS-R-002 (Unwanted Behavior): IF a client submits 5 consecutive invalid PIN or password attempts for a given role within a window, THEN the system SHALL lock authentication for that role for 60 seconds and return 423 ERR_ROLE_LOCKED_OUT.

EARS-R-003 (State-Driven): WHILE a device holds the active CONDUCTOR control lease (activeConductorDeviceId), the system SHALL reject state-mutating commands from any other CONDUCTOR session with 403 ERR_ROLE_FORBIDDEN and render those secondary sessions in VIEW_ONLY mirror mode.

EARS-R-004 (Unwanted Behavior): IF the secondary device holding the CONDUCTOR lease fails to respond to WebSocket heartbeats for 5 seconds OR the Host user clicks Take Over Control, THEN the system SHALL immediately transfer activeConductorDeviceId to HOST_LOCAL without altering the quiz or timer state.

EARS-R-005 (Ubiquitous): The system SHALL construct PublicAudienceProjection through an allowlist projector that omits unrevealed options, correctOptionId, acceptedAnswers, explanation (prior to EXPLANATION_SHOWN), category, difficulty, tags, notes, and source, and SHALL run assertNoSecretLeak() before every IPC/WebSocket broadcast.

4.3 Module C: Live State Machine, Wager, Rapid-Fire & Buzzer Flow (FR-F, FR-C, FR-RD)

EARS-F-001 (Ubiquitous): The system SHALL reject any command not marked LEGAL for the current Quiz, Round, and Question lifecycle state in the Legal Command Matrix (ADD Section 6.3) with 422 ERR_ILLEGAL_TRANSITION.

EARS-F-002 (Event-Driven): WHEN the Conductor dispatches a command carrying a commandId that already exists in quiz_events.command_id, the system SHALL return 200 OK with idempotentReplay: true and the original committedSeq without re-applying the state transition (EC-01).

EARS-F-003 (Event-Driven): WHEN a round transitions from PENDING to active play, the system SHALL first enter SEATING_AND_DRAW_ORDER (D7) to display the participating teams in draw order on the Audience screen before advancing to ROUND_INTRO.

EARS-F-004 (Event-Driven): WHEN a question with isWager === true is opened from QUEUED, the system SHALL transition the question to WAGER_COLLECTION, display only the wager category hint and allowed stake bounds on the Audience screen, cap the entered stake at $\min(\text{maxStake}, \max(\text{minStake}, \text{TeamScore}))$, and transition to SHOWN only after LockWagerStake is confirmed.

EARS-F-005 (State-Driven): WHILE a question is in ANSWER_SELECTED (provisional selection prior to ConfirmAnswer), the system SHALL highlight the selected option(s) on the Audience screen in neutral amber (#F59E0B) with a ◆ SELECTED badge and SHALL NOT reveal correctness or update scores (FR-F-005).

EARS-F-006 (Event-Driven): WHEN ConfirmAnswer is executed in automatic reveal mode, the system SHALL lock the attempt in CONFIRMED, wait for the configured reveal delay (default 1500 ms), and transition to REVEALED, displaying triple-redundant correctness indicators (#10B981 + ✔ CORRECT or #EF4444 + ✖ WRONG) and applying the score delta.

EARS-F-007 (Event-Driven): WHEN a countdown timer reaches 0 ms while a provisional selection exists (ANSWER_SELECTED), the system SHALL play the time-up sound, set the timer to EXPIRED, and require the Conductor to explicitly choose either ConfirmAnswer (Accept Selection) or MarkTimedOut (FR-F-012, EC-04).

EARS-F-008 (Event-Driven): WHEN an attempt resolves as WRONG or TIMED_OUT in a round with bounceEnabled === true and remaining bounce attempts, the system SHALL pass the question to the next active team in draw order that has not yet attempted the question, while advancing the main round turn pointer by exactly 1 team when the next new question begins (FR-RD-001, FR-RD-003).

EARS-F-009 (Event-Driven): WHEN the Conductor taps a team tile in a BUZZER round (TapBuzzerTeam), the system SHALL immediately freeze option/clue revealing and pause the countdown timer, open an attempt for that team, and if the attempt is confirmed WRONG with buzzerLockout === true, lock that team out of subsequent ReopenBuzzers cycles on that question (FR-F-031, FR-F-032).

EARS-F-010 (State-Driven): WHILE a RAPID_FIRE burst is running for a single team, the system SHALL cycle PASSED sub-items back to the end of the queue if burst time remains, allow mid-burst UndoLastAction on a sub-item mark without pausing or rewinding the live burst clock, and commit the lump-sum score on RapidFireBurstCompleted.

4.4 Module D: Exact Half-Point Scoring, Elimination, Tie-Breakers & Undo (FR-S, FR-U)

EARS-S-001 (Ubiquitous): The system SHALL compute all scores in signed integer Half-Points (1 point = 2 halfPoints), applying roundHalfUp to whole points when allowHalfPoints === false.

EARS-S-002 (Ubiquitous): The system SHALL rank teams by descending total score using Competition Ranking (1, 2, 2, 4), breaking display order ties using the round's draw order (FR-S-010).

EARS-S-003 (Event-Driven): WHEN a round with an elimination rule ends, the system SHALL open ELIMINATION_REVIEW privately on the Conductor panel showing proposed advancing teams, proposed eliminated teams, and any cut-off ties, and SHALL NOT display elimination outcomes on the Audience screen until AnnounceEliminations is executed (FR-S-031, FR-S-032).

EARS-S-004 (Event-Driven): WHEN a tie occurs at an elimination cut-off or podium position (1st..3rd), the system SHALL initiate the configured tie-breaker sequence (SUDDEN_DEATH using reserve questions $\rightarrow$ CLOSEST_NUMBER multi-team grid $\rightarrow$ CONDUCTOR_DECISION with mandatory reason) without altering main quiz scores unless configured otherwise (FR-S-040..044).

EARS-U-001 (Event-Driven): WHEN UndoLastAction is executed, the system SHALL append an ActionUndone compensating event to quiz_events (never deleting the target event) and recompute all projections deterministically (FR-U-012).

EARS-U-002 (Event-Driven): WHEN UndoLastAction reverts a question from REVEALED or EXPLANATION_SHOWN after the audience has already seen the correct answer, the system SHALL set screenMode = 'SPOILER_GUARD_HOLD' on PublicAudienceProjection until the Conductor clicks ReleaseAudienceScreen (FR-U-013, EC-15).

4.5 Module E: Portable .quizbundle, Offline Devanagari PDFs & Google Drive Backup (FR-QB, FR-AR, FR-X-040)

EARS-QB-001 (Event-Driven): WHEN exporting a .quizbundle, the system SHALL compute manifest.contentHash using SHA256(JCS(canonicalQuizPayload)) excluding volatile export timestamps, package all referenced assets by sha256_<hex> into a ZIP64 container (optionally wrapped in an scrypt + AES-256-GCM envelope), and re-open and verify all checksums before reporting completion (FR-QB-003, FR-QB-007).

EARS-QB-002 (Unwanted Behavior): IF a .quizbundle archive contains path traversal tokens (..), leading slashes, symlinks, unknown file types, or any asset whose SHA-256 digest does not match manifest.json, THEN the system SHALL abort the import in staging before any database transaction commits (FR-QB-032, FR-QB-033, FR-QB-043).

EARS-QB-003 (Event-Driven): WHEN a Live quiz is exported at Level C with handover = true, the system SHALL transition the source quiz status to HANDED_OVER (read-only lock) immediately after export verification (FR-QB-042).

EARS-AR-001 (Event-Driven): WHEN generating any of the 19 printable documents in Marathi (mr), Hindi (hi), or English (en), the system SHALL render the template in the offscreen Chromium print worker using bundled OFL fonts, await document.fonts.ready and useFitTextToBox layout stabilization, and embed subsetted glyphs via printToPDF().

5. EDGE CASES & AMBIGUITIES AUDIT

All 46 explicit edge cases in PRD Section 21 (EC-01..EC-46) are mapped into the EARS requirements above. In accordance with strict Spec-Driven Development, the following 3 subtle cross-feature interactions are flagged as [UNRESOLVED] so no unverified behavior is silently invented:

[UNRESOLVED-01] Speed Bonus Calculation After Bounce (FR-S-003 $\times$ FR-RD-003):

Context: FR-S-003 defines linear speed bonus decay $\text{floor}(\text{max\_bonus} \times \text{remaining\_time} \div \text{total\_time})$. FR-RD-003 applies a bounceMultiplier when a question passes to Team B after Team A fails.

Ambiguity: When a question bounces to Team B, does Team B get a fresh countdown timer (and are they eligible for a Speed Bonus on a bounced attempt), or does the Speed Bonus apply only to the primary attempt (attemptSeq === 1)?

Safe Default Pending Confirmation: Speed bonus applies only on attemptSeq === 1 (primary attempt); bounced attempts receive a fresh configurable bounce timer (default 15s) with speedBonus = 0.

[UNRESOLVED-02] Score Floor Interaction with Wager Loss (FR-S-003 $\times$ FR-C-002 #15 $\times$ EC-24):

Context: In Wager questions, EC-24 states "Stake chosen within min/max and not above the team's score; automatically capped at the allowed maximum." However, FR-C-002 #15 also specifies a configurable lossFactor (default 1.0, could be configured to 1.5 or 2.0), OR a team with 0 points might be allowed a min_stake of 5 points.

Ambiguity: If a team has 0 points (or negative points when scoreFloor = false), can they still wager min_stake (e.g., 5 points), or does the cap $\le \text{TeamScore}$ force their allowed wager to 0?

Safe Default Pending Confirmation: The formula in ADD 4.2 #15 $\text{maxAllowedStake} = \min(\text{maxStake}, \max(\text{minStake}, \text{TeamScore}))$ allows a team at 0 points to wager up to minStake so they are never dead-locked on a Wager question.

[UNRESOLVED-03] Buzzer Pass vs. Wrong Answer Lockout (FR-F-032 $\times$ FR-F-036):

Context: FR-F-036 states "A buzzer round MAY also allow 'passing': the team called on declines, and the question is re-opened for the other teams."

Ambiguity: If Team A buzzes in and then says "Pass" (declines to answer), is Team A locked out when buzzers reopen ( clearly yes), AND does passing after buzzing incur negative marking if the round has negative marking on?

Safe Default Pending Confirmation: Passing after buzzing locks Team A out of re-buzzing on that question, and incurs 0 penalty by default unless penalizeBuzzerPass = true is explicitly toggled on the round.