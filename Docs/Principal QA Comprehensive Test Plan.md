Comprehensive QA Test Plan (specs/test-plan.md)

Metadata

Value

Spec Reference

specs/qpms-system-spec.md

Architecture Reference

ADD-QPMS-2026-V1 (Part 1 & Part 2)

Author

Principal QA Engineer

Coverage Mandate

100% EARS Requirement & PRD Acceptance/Worked-Example Traceability across Unit, Integration, and E2E/Contract Layers

1. LAYER 1: UNIT TESTS (@quiz/domain & @quiz/ui-kit Pure Logic)

Isolated, zero-I/O deterministic tests running in < 500 ms via Vitest + fast-check.

Test ID

Spec / PRD Mapping

Setup / Prerequisites

Input Data / Trigger

Expected Outcome & Assertions

Error / Edge Cases Covered

TC-U-001

EARS-S-001, T-01..T-05

Initialize pure ScoringEvaluator with Round Rules: basePts=10 (20 hp), negPts=2 (4 hp), speedMax=5 (10 hp), timer=30000ms.

Execute attempts: (a) Correct, no bonus; (b) Wrong with neg; (c) Wrong at score 1 (2 hp) with scoreFloor=true; (d) Timeout with neg on wrong only; (e) Correct at 12000ms remaining.

Exact Half-Point outputs: (a) +20 hp (+10 pts); (b) -4 hp (-2 pts); (c) Team total clamped to 0 hp (0 pts); (d) 0 hp; (e) Base 20 hp + Bonus 4 hp = +24 hp (+12 pts).

Negative remaining time clamped to 0; totalTime=0 avoids division-by-zero; [UNRESOLVED-01] bounce speed bonus = 0.

TC-U-002

EARS-S-001, T-06..T-09, EC-23

Initialize MCQ_MULTI (correct={A,C,D}, 10 pts) and MATCH (4 pairs, 10 pts) plugins.

(a) MCQ_MULTI picks {A,C,B} in PROPORTIONAL vs ALL_OR_NOTHING; (b) MATCH gets 3/4 pairs in PER_PAIR (allowHalfPoints=false vs true) and ALL_OR_NOTHING.

(a) Proportional: $\max(0, (2-1)/3) \times 10 = 3.333 \rightarrow +6\text{ hp} (+3\text{ pts})$; All-or-nothing: 0 hp. (b) Per-pair: $7.5\text{ pts} = 15\text{ hp} \rightarrow$ rounds half-up to 16 hp (+8 pts) when whole-points enforced, or stays 15 hp (7.5 pts) when half-points allowed.

More wrong picks than right picks ({B,E}) clamps to 0 hp (never negative proportional credit).

TC-U-003

EARS-S-001, EARS-F-004, T-10..T-12, EC-24, EC-25

Configure CLUES (base=10, dec=2, floor=2), WAGER (score=40, stake=15, loss=1.0), NUMBER (target=1947), and Bounce (multiplier=0.5).

(a) Correct at Clue 3; (b) Wrong Wager of 15; (c) Correct after 1 bounce; (d) Closest-Number guesses {T1: 1945, T2: 1949} with SPLIT vs BOTH_FULL.

(a) 10 - (3-1)*2 = +6 pts (12 hp); (b) 40 - 15 = 25 pts (50 hp); (c) +5 pts (10 hp); (d) Both teams have $\Delta = 2$: SPLIT awards +5 pts each; BOTH_FULL awards +10 pts each.

Wager input 60 when score is 40 auto-caps to 40 (EC-24); Clue step 10 never drops below floor=2.

TC-U-004

EARS-F-001, EARS-F-003..009

Initialize QuizStateMachine in LIVE_RUNNING with 4 active teams [T1, T2, T3, T4].

Dispatch command sequence across Round (PENDING -> SEATING_AND_DRAW_ORDER -> ROUND_INTRO -> IN_PROGRESS) and Question (QUEUED -> WAGER_COLLECTION -> SHOWN -> OPTIONS_REVEALING -> AWAITING_ANSWER -> ANSWER_SELECTED -> CONFIRMED -> REVEALED -> CLOSED).

Every valid command transitions cleanly; turn pointer advances T1 -> T2 on Q2 even after Q1 bounced T1 -> T2 -> T3 (FR-RD-001).

Calling RevealAnswerAndScore before ConfirmAnswer or ShowQuestion before LockWagerStake throws ERR_ILLEGAL_TRANSITION (422).

TC-U-005

EARS-F-010

Initialize RAPID_FIRE plugin with 5 sub-items and burstDurationMs=60000.

Start burst at mono=1000; mark Item 1 CORRECT, Item 2 PASSED, Item 3 WRONG; dispatch UndoLastAction at mono=15000; mark Item 3 CORRECT, Item 4 CORRECT, Item 5 CORRECT, cycled Item 2 CORRECT; complete burst.

UndoLastAction reverts Item 3 to unanswered while burst timer remains running at 45000ms remaining; Item 2 cycles to tail after Item 5; lump sum committed only on RapidFireBurstCompleted.

Burst timer expiry mid-item immediately halts further sub-item marking and transitions to Burst Summary.

TC-U-006

EARS-S-002, EARS-S-003, EARS-S-004, T-13, T-14

Setup 10 teams finishing Round 3 with scores [50, 40, 40, 35, 30, 25, 20, 15, 15, 10] and rule TOP_N_ADVANCE (N=8).

Run LeaderboardProjector and EliminationEvaluator.

Ranks for top 4 are 1, 2, 2, 4 (T-13). Rank 8 and 9 are tied at 15 pts across the 8th-place cut-off; evaluator sets cutOffTieTeamIds = [T8, T9] and blocks AnnounceEliminations until Tie-Breaker (SUDDEN_DEATH $\rightarrow$ CLOSEST_NUMBER $\rightarrow$ CONDUCTOR_DECISION) resolves (T-14).

Reserve pool empty during Sudden Death (EC-13) automatically falls back to CLOSEST_NUMBER, then CONDUCTOR_DECISION.

TC-U-007

EARS-U-001, EARS-U-002, T-15, T-16, AC-06, EC-15

fast-check property generator producing 500 random valid command sequences of length 1..100 with interspersed UndoLastAction and RedoLastAction.

Execute sequence $S$, then undo $k$ steps, redo $k$ steps, and replay full event log on a fresh reducer instance.

1. Score after Command + Undo equals exact score before Command (T-15).



2. Undoing a REVEALED question sets screenMode = 'SPOILER_GUARD_HOLD' (EC-15).



3. Fresh replay produces 100% bit-identical state (T-16).

Attempting to undo past QuizWentLive milestone returns 422 ERR_ILLEGAL_TRANSITION.

TC-U-008

EARS-R-005, EARS-X-003, AC-07, AC-08, AC-09

Build a question containing all internal fields (category="Science", difficulty="Hard", tags=["secret"], correctOptionId="opt_c", explanation="Secret explanation").

1. Project PublicAudienceProjection at phases SHOWN, OPTIONS_REVEALING (2/4), ANSWER_SELECTED, CONFIRMED, REVEALED, EXPLANATION_SHOWN.



2. Mutate 1 character in quiz_events[4].payload_json and run verifyHashChain().

1. Prior to REVEALED, serialized PublicAudienceProjection JSON contains zero occurrences of "opt_c", "Secret explanation", "Science", or unrevealed options 3 & 4.



2. verifyHashChain() returns { valid: false, brokenAtSeq: 4 }.

Injecting correctOptionId into a mock broken plugin throws a fatal SecretLeakSecurityError inside assertNoSecretLeak().

TC-U-009

FR-P-005, FR-P-009

Initialize WCAGContrastValidator and DevanagariGraphemeSegmenter (WORD_REVEAL plugin).

1. Test colour pairs #0F172A on #F8FAFC vs #777777 on #999999.



2. Segment Marathi string "महाराष्ट्र विद्या मंदिर" into word-reveal tiles.

1. Contrast validator passes 17.4:1 ($\ge 7:1$) and rejects 1.6:1.



2. Intl.Segmenter produces exact orthographic akshara clusters (["म", "हा", "रा", "ष्ट्र", " ", "वि", "द्या", " ", "मं", "दि", "र"]), never splitting ष्ट्र or द्या into broken halants/matras.

Empty string or mixed Latin/Devanagari string "२०२६ (2026)" segments cleanly without index out-of-bounds.

2. LAYER 2: INTEGRATION TESTS (@quiz/storage, @quiz/bundle-engine, @quiz/print-templates)

Tests verifying real SQLite WAL files, worker threads, filesystem I/O, ZIP64 streams, AES-256-GCM encryption, and headless Chromium PDF generation.

Test ID

Spec / PRD Mapping

Setup / Prerequisites

Input Data / Trigger

Expected Outcome & Assertions

Error / Edge Cases Covered

TC-I-001

EARS-X-001, EARS-X-002, EARS-X-003, AC-07

Real temporary SQLite database with WAL + synchronous=FULL and immutability triggers.

Append 100 events via SqliteEventStore.appendEvent(). Attempt raw UPDATE quiz_events SET payload_json='{}' WHERE seq=5 and DELETE FROM quiz_events WHERE seq=5.

All 100 events commit in < 5 ms each; UPDATE and DELETE both fail with SQLITE_ABORT: ERR_IMMUTABLE_LOG.

Simulate read-only/full DB (SQLITE_FULL / ENOSPC EC-21): transaction rolls back, state remains at seq=100, returns 500 ERR_STORAGE_WRITE_FAILED.

TC-I-002

EARS-X-004, EARS-X-005, AC-04, EC-06

Primary SQLite DB in /tmp/primary + Secondary USB Backup folder in /tmp/usb-mock.

1. Commit seq 1..10 (verify replicated).



2. Revoke write permissions / unmount /tmp/usb-mock (EIO/EACCES).



3. Commit seq 11..25 on primary.



4. Restore /tmp/usb-mock.

1. During outage (seq 11..25), primary commits still complete in < 10 ms and status emits DISCONNECTED_ALERT.



2. Within 1s of /tmp/usb-mock restoration, worker catches up seq 11..25, verifies hash chain, and emits SYNCED.

Artificial 2500ms delay injected into USB write stream causes 0ms delay on the main thread command ACK.

TC-I-003

EARS-X-006, EARS-X-007, EARS-X-008, AC-03, EC-05

Spawn child worker process running a live quiz at Question 7 with a 30000ms timer currently at 18250ms remaining (seq=112).

Send process.kill(childPid, 'SIGKILL') (kill -9). Reboot RecoveryService against the same SQLite directory.

RecoveryService detects clean_shutdown === 0, loads snapshot at seq=100, replays seq 101..112 in < 2s, verifies hash chain, restores Question 7 with timer PAUSED at 18250ms, and emits RECOVERY_WAIT on public projection.

SIGKILL injected mid-transaction before WAL commit leaves zero partial rows and recovers cleanly to seq=111.

TC-I-004

FR-B-002, FR-B-004, FR-B-005, FR-B-006

Seed SQLite questions + questions_fts with 5,000 trilingual questions (Marathi, Hindi, English).

1. Execute FTS5 query "परभणी इतिहास" with category/difficulty filters.



2. Edit Question #42 (used in Quiz 1) vs Question #4999 (never used).



3. Attempt hard delete on both.

1. Search returns exact matches in < 50 ms (well below 300 ms limit) preserving Devanagari matras.



2. Editing #42 creates version=2 while Quiz 1 snapshot retains version=1.



3. Deleting #42 is blocked (retired instead); #4999 hard-deletes.

Inserting a question with normalized Marathi text identical to #42 triggers duplicate warning (FR-B-004).

TC-I-005

FR-D-010, FR-IE-001..005, AC-12, EC-22

Prepare Google Forms XLSX export with custom headers ("शाळेचे नाव", "गटाचे नाव", "विद्यार्थी १..३") plus a corrupt sheet containing merged cells, formulas, and duplicate buzzer numbers.

Run TeamImportService.dryRun() followed by commitValidRows().

Dry-run maps custom Marathi headers to canonical team fields, flags exact row numbers for merged cells, duplicate buzzer numbers (EC-17), and missing school names with plain-language fixes, and commits zero rows until confirmed.

CSV export includes UTF-8 BOM (\uFEFF) so Excel opens Marathi/Hindi text without mojibake (FR-IE-004).

TC-I-006

EARS-QB-001..003, T-17..T-19, AC-19..23, EC-35..46

Quiz with all 17 question types, media assets, teams, and live history at seq=45.

1. Export twice at Level B (unencrypted) and compare contentHash (T-18).



2. Export at Level C with handover=true and passphrase "Parbhani2026!".



3. Import on fresh DB instance (T-17).

1. Both Level B exports yield identical contentHash.



2. Source quiz locks as HANDED_OVER (AC-20).



3. Import deduplicates shared SHA-256 assets, remaps colliding filenames (T-19), and restores paused live quiz at seq=45.

Wrong passphrase fails AES-256-GCM tag verification (AC-23); truncated ZIP (EC-37) or ZIP containing ../../etc/passwd (EC-42) is rejected before extraction, leaving staging empty.

TC-I-007

EARS-AR-001, AC-13, FR-PF-001, FR-PF-002

Boot headless Electron Print Worker Window with Organization Profile in Marathi, Hindi, and English.

Generate Winner Certificate (Per-Team & Per-Member), Paper Fallback Pack, and Slide-Deck PDF containing long school name "कै. श्री. शिवाजीराव देशमुख माध्यमिक व उच्च माध्यमिक विद्यालय, परभणी".

PDFs generate offline in < 3s; PDF font table contains embedded subset NotoSansDevanagari; useFitTextToBox scales long school name with 0px horizontal/vertical overflow; unconfirmed quiz adds DRAFT watermark (FR-AR-004).

Missing signatory image falls back cleanly or fails pre-check without crashing print worker.

TC-I-008

FR-X-040..045, Q4.4

Mock Google Drive OAuth 2.0 PKCE loopback & Resumable Upload server (127.0.0.1).

1. Connect personal @gmail.com account; verify token encrypted via safeStorage.



2. Trigger encrypted .quizpack upload; drop connection at 50% byte offset; retry.

1. Refresh token is never stored in plaintext.



2. Upload transitions to PENDING_UPLOAD during network drop, resumes from byte 50% on retry, and verifies remote SHA-256/MD5 checksum on completion.

Token within 48h of 7-day testing expiry triggers Pre-Flight warning (Q4.4).

3. LAYER 3: END-TO-END (E2E) & CONTRACT TESTS (@quiz/app-desktop Dual-Window & LAN Gateway)

Full system tests executing against the packaged Electron Main process, Dual Renderer Windows (Conductor + Audience Projector), and Fastify/WebSocket LAN endpoints.

Test ID

Spec / PRD Mapping

Setup / Prerequisites

Input Data / Trigger

Expected Outcome & Assertions

Error / Edge Cases Covered

TC-E2E-001

EARS-R-002, EARS-R-003, EARS-R-004, AC-05, EC-02, EC-08

Launch Electron Host (HOST_LOCAL) + connect 2 LAN WebSocket clients (Tablet-Conductor, Laptop-Scorer).

1. Tablet-Conductor takes over lease (POST /api/v1/live/lease/takeover).



2. HOST_LOCAL attempts ConfirmAnswer while tablet holds lease.



3. Sever Tablet-Conductor WebSocket for 6s.



4. Reconnect Tablet-Conductor after Host advances 2 questions.

1. HOST_LOCAL receives 403 ERR_ROLE_FORBIDDEN while tablet holds lease (EC-02).



2. After 5s heartbeat timeout, lease automatically reverts to HOST_LOCAL.



3. Reconnected tablet receives FULL_RESYNC and matches current Host seq within 1s (AC-05).

5 wrong PIN attempts on POST /api/v1/auth/session returns 423 ERR_ROLE_LOCKED_OUT for 60s (EARS-R-002).

TC-E2E-002

EARS-R-005, EARS-F-002, EARS-F-005, EARS-F-006, AC-01, AC-02, AC-09, EC-01

Live quiz running on Host with Conductor Window + Audience Projector Window + LAN Viewer socket.

1. Conductor shows MCQ question & reveals 4 options.



2. Conductor selects Option B (SelectProvisionalAnswer).



3. Inspect Audience DOM & WebSocket frames.



4. Conductor double-clicks ConfirmAnswer with same commandId.

1. On provisional select, Audience DOM shows neutral amber highlight (#F59E0B) and zero occurrences of correct answer (AC-01, AC-09).



2. Double-click commits exactly once (seq increments by 1, second call returns idempotentReplay: true EC-01).



3. After 1.5s, Audience reveals green/red result with ✔/✖ icons and updates leaderboard (AC-02).

Sending stale expectedSeq returns 409 ERR_SEQ_MISMATCH.

TC-E2E-003

FR-E-004, FR-P-004, FR-P-018, FR-F-021, EC-07

Dual-display environment (Display 1: 1366x768 Host, Display 2: 1024x768 Projector).

1. Emit display-removed (simulate HDMI unplug EC-07), then display-added at 1920x1080.



2. Click Hold / Blank panic button (FR-F-021).

1. Audience window is never destroyed on unplug, raises Host alert, and snaps back to fullscreen on Display 2 on reconnect.



2. Computed CSS font sizes on Audience window satisfy question >= 5vh, option >= 4vh, timer >= 8vh, meta >= 3vh at both 1024x768 and 1920x1080.



3. Hold button switches projector to school logo within 50ms.

Outbound network interceptor verifies 0 external HTTP/DNS packets leave the app during full playthrough (AC-14, NFR-060).