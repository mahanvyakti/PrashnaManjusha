import type { LanguageCode, LocalizedText, QuestionTypeId } from '@quiz/contracts';
import { sha256Hex } from '@quiz/domain';
import type { SqliteEventStore } from './SqliteEventStore';

export interface CreateOrUpdateQuestionInput {
  id?: string;
  typeId: QuestionTypeId;
  category: string;
  difficulty: string;
  tags: string[];
  status?: 'DRAFT' | 'ACTIVE' | 'RETIRED';
  content: {
    prompt?: LocalizedText;
    statement?: LocalizedText;
    options?: Array<{ id: string; text?: LocalizedText; imageMediaId?: string }>;
    explanation?: LocalizedText;
    internalNotes?: string;
    source?: string;
    [key: string]: any;
  };
  actorRole: 'ADMIN' | 'CONDUCTOR';
  actorName: string;
}

export interface StoredQuestionRecord {
  id: string;
  typeId: QuestionTypeId;
  currentVersion: number;
  status: 'DRAFT' | 'ACTIVE' | 'RETIRED';
  category: string;
  difficulty: string;
  tags: string[];
  usedCount: number;
  content: Record<string, any>;
  createdByRole: 'ADMIN' | 'CONDUCTOR';
  createdByName: string;
  duplicateWarningIds: string[];
}

export function normalizeTextForDuplicateCheck(text?: string): string | null {
  if (!text) return null;
  const normalized = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s\p{P}]+/gu, ' ')
    .trim();
  return normalized.length > 0 ? sha256Hex(normalized) : null;
}

/**
 * Trilingual Question Bank Repository with FTS5 Search (< 50ms for 5,000+ questions),
 * Duplicate Detection (FR-B-004), Automatic Versioning on Used Questions (FR-B-005),
 * and Retire-Instead-Of-Delete Protection (FR-B-006, TC-I-004).
 */
export class QuestionBankRepository {
  private readonly store: SqliteEventStore;

  constructor(store: SqliteEventStore) {
    this.store = store;
  }

  public saveQuestion(input: CreateOrUpdateQuestionInput): StoredQuestionRecord {
    const db = this.store.getRawDatabase();
    const nowIso = new Date().toISOString();
    const prompt = input.content.prompt ?? input.content.statement ?? {};

    const normHashMr = normalizeTextForDuplicateCheck(prompt.mr);
    const normHashHi = normalizeTextForDuplicateCheck(prompt.hi);
    const normHashEn = normalizeTextForDuplicateCheck(prompt.en);

    // Check probable duplicates across any language (FR-B-004)
    const duplicateRows = db
      .prepare(
        `SELECT id FROM questions
         WHERE id != ?
           AND (
             (norm_hash_mr IS NOT NULL AND norm_hash_mr = ?)
             OR (norm_hash_hi IS NOT NULL AND norm_hash_hi = ?)
             OR (norm_hash_en IS NOT NULL AND norm_hash_en = ?)
           )`
      )
      .all(
        input.id ?? '',
        normHashMr ?? '__NONE__',
        normHashHi ?? '__NONE__',
        normHashEn ?? '__NONE__'
      ) as Array<{ id: string }>;
    const duplicateWarningIds = duplicateRows.map((r) => String(r.id));

    const existing = input.id
      ? (db.prepare(`SELECT * FROM questions WHERE id = ?`).get(input.id) as
          | Record<string, any>
          | undefined)
      : undefined;

    const questionId = input.id ?? `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let nextVersion = 1;
    let usedCount = 0;

    db.exec('BEGIN IMMEDIATE;');
    try {
      if (existing) {
        usedCount = Number(existing.used_count ?? 0);
        // FR-B-005: Editing a question that has been used in any quiz MUST create a new version!
        nextVersion =
          usedCount > 0
            ? Number(existing.current_version) + 1
            : Number(existing.current_version);

        db.prepare(
          `UPDATE questions
           SET type_id = ?, current_version = ?, status = ?, category = ?, difficulty = ?,
               tags_json = ?, norm_hash_mr = ?, norm_hash_hi = ?, norm_hash_en = ?, updated_at_iso = ?
           WHERE id = ?`
        ).run(
          input.typeId,
          nextVersion,
          input.status ?? String(existing.status),
          input.category,
          input.difficulty,
          JSON.stringify(input.tags),
          normHashMr,
          normHashHi,
          normHashEn,
          nowIso,
          questionId
        );
      } else {
        db.prepare(
          `INSERT INTO questions (
            id, type_id, current_version, status, category, difficulty, tags_json,
            norm_hash_mr, norm_hash_hi, norm_hash_en, used_count,
            created_by_role, created_by_name, created_at_iso, updated_at_iso
          ) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`
        ).run(
          questionId,
          input.typeId,
          input.status ?? 'ACTIVE',
          input.category,
          input.difficulty,
          JSON.stringify(input.tags),
          normHashMr,
          normHashHi,
          normHashEn,
          input.actorRole,
          input.actorName,
          nowIso,
          nowIso
        );
      }

      db.prepare(
        `INSERT INTO question_versions (question_id, version, content_json, created_by_role, created_by_name, created_at_iso)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(question_id, version) DO UPDATE SET
           content_json = excluded.content_json,
           created_by_role = excluded.created_by_role,
           created_by_name = excluded.created_by_name,
           created_at_iso = excluded.created_at_iso`
      ).run(
        questionId,
        nextVersion,
        JSON.stringify(input.content),
        input.actorRole,
        input.actorName,
        nowIso
      );

      // Update FTS5 index
      const optionsAll = Array.isArray(input.content.options)
        ? input.content.options
            .map((o) => `${o.text?.mr ?? ''} ${o.text?.hi ?? ''} ${o.text?.en ?? ''}`)
            .join(' ')
        : '';

      db.prepare(`DELETE FROM questions_fts WHERE question_id = ?`).run(questionId);
      db.prepare(
        `INSERT INTO questions_fts (question_id, text_mr, text_hi, text_en, options_all, tags_text, category_text, notes_text)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        questionId,
        prompt.mr ?? '',
        prompt.hi ?? '',
        prompt.en ?? '',
        optionsAll,
        input.tags.join(' '),
        input.category,
        input.content.internalNotes ?? ''
      );

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    return {
      id: questionId,
      typeId: input.typeId,
      currentVersion: nextVersion,
      status: input.status ?? 'ACTIVE',
      category: input.category,
      difficulty: input.difficulty,
      tags: input.tags,
      usedCount,
      content: input.content,
      createdByRole: input.actorRole,
      createdByName: input.actorName,
      duplicateWarningIds,
    };
  }

  public markQuestionUsed(questionId: string): void {
    const db = this.store.getRawDatabase();
    db.prepare(`UPDATE questions SET used_count = used_count + 1 WHERE id = ?`).run(questionId);
  }

  public getQuestionVersion(questionId: string, version?: number): StoredQuestionRecord | undefined {
    const db = this.store.getRawDatabase();
    const qRow = db.prepare(`SELECT * FROM questions WHERE id = ?`).get(questionId) as
      | Record<string, any>
      | undefined;
    if (!qRow) return undefined;

    const targetVersion = version ?? Number(qRow.current_version);
    const vRow = db
      .prepare(`SELECT * FROM question_versions WHERE question_id = ? AND version = ?`)
      .get(questionId, targetVersion) as Record<string, any> | undefined;
    if (!vRow) return undefined;

    return {
      id: String(qRow.id),
      typeId: qRow.type_id as QuestionTypeId,
      currentVersion: targetVersion,
      status: qRow.status,
      category: String(qRow.category),
      difficulty: String(qRow.difficulty),
      tags: JSON.parse(String(qRow.tags_json)),
      usedCount: Number(qRow.used_count),
      content: JSON.parse(String(vRow.content_json)),
      createdByRole: vRow.created_by_role,
      createdByName: String(vRow.created_by_name),
      duplicateWarningIds: [],
    };
  }

  /**
   * FR-B-006: Hard deletion is allowed ONLY for questions that were never used in any quiz.
   * Used questions MUST be retired instead!
   */
  public deleteOrRetireQuestion(questionId: string): { action: 'HARD_DELETED' | 'RETIRED' } {
    const db = this.store.getRawDatabase();
    const qRow = db
      .prepare(`SELECT used_count FROM questions WHERE id = ?`)
      .get(questionId) as { used_count: number } | undefined;
    if (!qRow) {
      throw new Error(`Question ${questionId} not found.`);
    }

    if (qRow.used_count > 0) {
      db.prepare(`UPDATE questions SET status = 'RETIRED', updated_at_iso = ? WHERE id = ?`).run(
        new Date().toISOString(),
        questionId
      );
      return { action: 'RETIRED' };
    }

    db.exec('BEGIN IMMEDIATE;');
    try {
      db.prepare(`DELETE FROM questions_fts WHERE question_id = ?`).run(questionId);
      db.prepare(`DELETE FROM question_versions WHERE question_id = ?`).run(questionId);
      db.prepare(`DELETE FROM questions WHERE id = ?`).run(questionId);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
    return { action: 'HARD_DELETED' };
  }

  public searchQuestions(params: {
    queryText?: string;
    category?: string;
    difficulty?: string;
    typeId?: QuestionTypeId;
    status?: 'DRAFT' | 'ACTIVE' | 'RETIRED';
    onlyNeverUsed?: boolean;
    limit?: number;
  }): StoredQuestionRecord[] {
    const db = this.store.getRawDatabase();
    const limit = params.limit ?? 100;

    let sql = `
      SELECT q.*, qv.content_json
      FROM questions q
      JOIN question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
    `;
    const conditions: string[] = [];
    const bindParams: Array<string | number> = [];

    if (params.queryText && params.queryText.trim().length > 0) {
      const ftsTokens = params.queryText
        .trim()
        .split(/\s+/)
        .map((tok) => `"${tok.replace(/"/g, '')}"*`)
        .join(' AND ');
      sql += ` JOIN questions_fts fts ON fts.question_id = q.id `;
      conditions.push(`questions_fts MATCH ?`);
      bindParams.push(ftsTokens);
    }

    if (params.category) {
      conditions.push(`q.category = ?`);
      bindParams.push(params.category);
    }
    if (params.difficulty) {
      conditions.push(`q.difficulty = ?`);
      bindParams.push(params.difficulty);
    }
    if (params.typeId) {
      conditions.push(`q.type_id = ?`);
      bindParams.push(params.typeId);
    }
    if (params.status) {
      conditions.push(`q.status = ?`);
      bindParams.push(params.status);
    } else {
      conditions.push(`q.status != 'RETIRED'`);
    }
    if (params.onlyNeverUsed) {
      conditions.push(`q.used_count = 0`);
    }

    if (conditions.length > 0) {
      sql += ` WHERE ` + conditions.join(' AND ');
    }
    sql += ` LIMIT ?`;
    bindParams.push(limit);

    const rows = db.prepare(sql).all(...bindParams) as Array<Record<string, any>>;
    return rows.map((r) => ({
      id: String(r.id),
      typeId: r.type_id as QuestionTypeId,
      currentVersion: Number(r.current_version),
      status: r.status,
      category: String(r.category),
      difficulty: String(r.difficulty),
      tags: JSON.parse(String(r.tags_json)),
      usedCount: Number(r.used_count),
      content: JSON.parse(String(r.content_json)),
      createdByRole: r.created_by_role,
      createdByName: String(r.created_by_name),
      duplicateWarningIds: [],
    }));
  }
}
