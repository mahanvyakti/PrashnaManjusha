PRAGMA journal_mode = WAL;
PRAGMA synchronous = FULL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS events (
    id                TEXT PRIMARY KEY,
    name_json         TEXT NOT NULL,
    year              INTEGER NOT NULL,
    event_date_iso    TEXT NOT NULL,
    venue_json        TEXT NOT NULL,
    organiser_json    TEXT NOT NULL,
    default_lang      TEXT NOT NULL CHECK (default_lang IN ('mr', 'hi', 'en')),
    notes             TEXT,
    is_archived       INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at_iso    TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS quizzes (
    id                 TEXT PRIMARY KEY,
    event_id           TEXT NOT NULL,
    name               TEXT NOT NULL,
    quiz_type          TEXT NOT NULL CHECK (quiz_type IN ('LIVE', 'PRACTICE', 'DEMO')),
    status             TEXT NOT NULL CHECK (status IN ('DRAFT', 'READY', 'LIVE_RUNNING', 'LIVE_PAUSED', 'COMPLETED', 'ARCHIVED', 'HANDED_OVER', 'DELETING')),
    settings_json      TEXT NOT NULL DEFAULT '{}',
    active_snapshot_id TEXT,
    last_seq           INTEGER NOT NULL DEFAULT 0,
    created_at_iso     TEXT NOT NULL,
    updated_at_iso     TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS questions (
    id                TEXT PRIMARY KEY,
    type_id           TEXT NOT NULL,
    current_version   INTEGER NOT NULL DEFAULT 1,
    status            TEXT NOT NULL CHECK (status IN ('DRAFT', 'ACTIVE', 'RETIRED')),
    category          TEXT NOT NULL,
    difficulty        TEXT NOT NULL,
    tags_json         TEXT NOT NULL DEFAULT '[]',
    norm_hash_mr      TEXT,
    norm_hash_hi      TEXT,
    norm_hash_en      TEXT,
    used_count        INTEGER NOT NULL DEFAULT 0,
    created_by_role   TEXT NOT NULL CHECK (created_by_role IN ('ADMIN', 'CONDUCTOR')),
    created_by_name   TEXT NOT NULL,
    created_at_iso    TEXT NOT NULL,
    updated_at_iso    TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS question_versions (
    question_id       TEXT NOT NULL REFERENCES questions(id),
    version           INTEGER NOT NULL,
    content_json      TEXT NOT NULL,
    created_by_role   TEXT NOT NULL,
    created_by_name   TEXT NOT NULL,
    created_at_iso    TEXT NOT NULL,
    PRIMARY KEY (question_id, version)
) STRICT;

CREATE VIRTUAL TABLE IF NOT EXISTS questions_fts USING fts5(
    question_id UNINDEXED,
    text_mr,
    text_hi,
    text_en,
    options_all,
    tags_text,
    category_text,
    notes_text,
    tokenize = 'unicode61 remove_diacritics 0'
);

CREATE TABLE IF NOT EXISTS quiz_events (
    quiz_id           TEXT NOT NULL,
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
    summary_json      TEXT NOT NULL,
    prev_hash         TEXT NOT NULL,
    event_hash        TEXT NOT NULL,
    PRIMARY KEY (quiz_id, seq)
) STRICT;

CREATE TRIGGER IF NOT EXISTS trg_quiz_events_no_update BEFORE UPDATE ON quiz_events
BEGIN
    SELECT RAISE(ABORT, 'ERR_IMMUTABLE_LOG: quiz_events cannot be updated.');
END;

CREATE TRIGGER IF NOT EXISTS trg_quiz_events_no_delete BEFORE DELETE ON quiz_events
WHEN OLD.quiz_id NOT IN (SELECT id FROM quizzes WHERE quiz_type = 'PRACTICE' AND status = 'DELETING')
BEGIN
    SELECT RAISE(ABORT, 'ERR_IMMUTABLE_LOG: Official quiz_events cannot be deleted.');
END;

CREATE TABLE IF NOT EXISTS quiz_state_snapshots (
    snapshot_id       TEXT PRIMARY KEY,
    quiz_id           TEXT NOT NULL,
    at_seq            INTEGER NOT NULL,
    label             TEXT NOT NULL CHECK (label IN ('PRE_LIVE', 'AUTO_PERIODIC', 'POST_LIVE', 'PRE_REPLACE', 'HANDOVER')),
    created_at_iso    TEXT NOT NULL,
    state_json        TEXT NOT NULL,
    state_sha256      TEXT NOT NULL,
    UNIQUE (quiz_id, at_seq)
) STRICT;

CREATE TABLE IF NOT EXISTS timer_checkpoint (
    quiz_id           TEXT PRIMARY KEY,
    question_id       TEXT NOT NULL,
    timer_status      TEXT NOT NULL CHECK (timer_status IN ('IDLE', 'RUNNING', 'PAUSED', 'EXPIRED')),
    remaining_ms      INTEGER NOT NULL CHECK (remaining_ms >= 0),
    updated_mono_ms   INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS app_runtime_state (
    singleton_key     TEXT PRIMARY KEY CHECK (singleton_key = 'ACTIVE_SESSION'),
    active_quiz_id    TEXT,
    event_name        TEXT,
    clean_shutdown    INTEGER NOT NULL DEFAULT 1 CHECK (clean_shutdown IN (0, 1)),
    updated_at_iso    TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS schools (
    id                TEXT PRIMARY KEY,
    name              TEXT NOT NULL,
    district          TEXT NOT NULL,
    state             TEXT NOT NULL,
    aliases_json      TEXT NOT NULL DEFAULT '[]'
) STRICT;

CREATE TABLE IF NOT EXISTS teams (
    id                TEXT PRIMARY KEY,
    quiz_id           TEXT NOT NULL,
    school_id         TEXT NOT NULL,
    school_name       TEXT NOT NULL,
    district          TEXT,
    state             TEXT,
    name              TEXT NOT NULL,
    members_json      TEXT NOT NULL,
    contact_teacher   TEXT,
    contact_phone     TEXT,
    contact_email     TEXT,
    registration_no   TEXT NOT NULL UNIQUE,
    buzzer_number     INTEGER NOT NULL,
    color_hex         TEXT NOT NULL,
    shape_name        TEXT NOT NULL,
    status            TEXT NOT NULL,
    source            TEXT NOT NULL,
    registered_on_iso TEXT NOT NULL,
    notes             TEXT,
    UNIQUE (quiz_id, name),
    UNIQUE (quiz_id, buzzer_number)
) STRICT;

CREATE TABLE IF NOT EXISTS assets (
    asset_id          TEXT PRIMARY KEY,
    original_filename TEXT NOT NULL,
    mime_type         TEXT NOT NULL,
    kind              TEXT NOT NULL CHECK (kind IN ('IMAGE', 'AUDIO', 'VIDEO', 'LOGO', 'SIGNATURE', 'SOUND', 'FONT')),
    byte_size         INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 26214400),
    sha256_hex        TEXT NOT NULL UNIQUE,
    tags_json         TEXT NOT NULL DEFAULT '[]',
    created_at_iso    TEXT NOT NULL
) STRICT;
