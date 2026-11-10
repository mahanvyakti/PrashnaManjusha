import path from 'node:path';
import type {
  QuestionRecord,
  QuizDomainEventEnvelope,
  RoundConfig,
  TeamRecord,
} from '@quiz/contracts';
import { canonicalizeJcs, sha256Hex } from '@quiz/domain';
import type { AssetStore, SqliteEventStore } from '@quiz/storage';
import {
  decryptBundlePayload,
  encryptBundlePayload,
  isEncryptedBundleBuffer,
} from './crypto/BundleCryptoEnvelope';

export type QuizBundleLevel = 'LEVEL_A_DESIGN' | 'LEVEL_B_ARCHIVE' | 'LEVEL_C_HANDOVER';

export interface BundleAssetEntry {
  relativePath: string; // e.g. "assets/map.png"
  originalFileName: string;
  mimeType: string;
  dataBase64: string;
  sha256: string;
}

export interface QuizBundleManifest {
  bundleId: string;
  schemaVersion: 1;
  bundleLevel: QuizBundleLevel;
  exportedAtIso: string;
  quizId: string;
  quizName: string;
  contentHash: string; // Deterministic RFC 8785 JCS SHA-256 of { questions, rounds, teams, rubric } (T-18)
  questions: QuestionRecord[];
  rounds: RoundConfig[];
  teams: TeamRecord[];
  rubric: Record<string, unknown>;
  events?: QuizDomainEventEnvelope[];
  handoverActiveSeq?: number;
  assets: BundleAssetEntry[];
}

export type ReImportStatus = 'NEW_QUIZ' | 'MATCH_IDENTICAL' | 'CONFLICT_MODIFIED';

export interface BundleInspectReport {
  manifest: QuizBundleManifest;
  reImportStatus: ReImportStatus;
  existingContentHash?: string;
}

export class QuizBundleService {
  private readonly eventStore: SqliteEventStore;
  private readonly assetStore: AssetStore;
  private readonly knownQuizHashes = new Map<string, string>();
  private readonly handedOverQuizzes = new Set<string>();

  constructor(options: { eventStore: SqliteEventStore; assetStore: AssetStore }) {
    this.eventStore = options.eventStore;
    this.assetStore = options.assetStore;
  }

  /**
   * Computes deterministic contentHash over canonical quiz design (T-18, EARS-B-001).
   * Excludes exportedAtIso and bundleId so two exports of identical content produce the exact same hash.
   */
  public computeDeterministicContentHash(params: {
    questions: QuestionRecord[];
    rounds: RoundConfig[];
    teams: TeamRecord[];
    rubric: Record<string, unknown>;
  }): string {
    const canonicalPayload = canonicalizeJcs({
      questions: params.questions,
      rounds: params.rounds,
      rubric: params.rubric,
      teams: params.teams,
    });
    return sha256Hex(canonicalPayload);
  }

  /**
   * Pre-extraction security guard against zip-slip path traversal and archive bombs (FR-W-012, EC-42).
   */
  public validateArchiveEntriesSafety(
    entries: Array<{ entryPath: string; uncompressedBytes: number }>
  ): void {
    if (entries.length > 2500) {
      throw new Error('ERR_UNSAFE_BUNDLE_ARCHIVE: Archive exceeds 2,500 maximum entry count limit.');
    }

    let totalBytes = 0;
    const maxBytes = 2 * 1024 * 1024 * 1024; // 2 GB

    for (const entry of entries) {
      const p = entry.entryPath;
      if (
        p.includes('..') ||
        p.startsWith('/') ||
        p.startsWith('\\') ||
        p.includes('\\') ||
        path.isAbsolute(p)
      ) {
        throw new Error(
          `ERR_UNSAFE_BUNDLE_ARCHIVE: Path traversal or unsafe path detected in archive entry "${p}" (EC-42).`
        );
      }
      totalBytes += entry.uncompressedBytes;
      if (totalBytes > maxBytes) {
        throw new Error(
          'ERR_UNSAFE_BUNDLE_ARCHIVE: Uncompressed size exceeds 2 GB safety ceiling.'
        );
      }
    }
  }

  /**
   * Exports a .quizbundle (Level A Design, Level B Full Archive, or Level C Live Handover)
   * or encrypted .quizpack buffer.
   */
  public exportQuizBundle(params: {
    bundleId: string;
    bundleLevel: QuizBundleLevel;
    exportedAtIso?: string;
    quizId: string;
    quizName: string;
    questions: QuestionRecord[];
    rounds: RoundConfig[];
    teams: TeamRecord[];
    rubric?: Record<string, unknown>;
    assets?: Array<{
      relativePath?: string;
      originalFileName: string;
      mimeType: string;
      bytes: Buffer;
    }>;
    passphrase?: string;
  }): { buffer: Buffer; manifest: QuizBundleManifest } {
    const rubric = params.rubric ?? {};
    const contentHash = this.computeDeterministicContentHash({
      questions: params.questions,
      rounds: params.rounds,
      teams: params.teams,
      rubric,
    });

    const assetEntries: BundleAssetEntry[] = (params.assets ?? []).map((a) => ({
      relativePath: a.relativePath ?? `assets/${a.originalFileName}`,
      originalFileName: a.originalFileName,
      mimeType: a.mimeType,
      dataBase64: a.bytes.toString('base64'),
      sha256: sha256Hex(a.bytes),
    }));

    // Validate entry paths even on export
    this.validateArchiveEntriesSafety(
      assetEntries.map((a) => ({
        entryPath: a.relativePath,
        uncompressedBytes: Buffer.byteLength(a.dataBase64, 'base64'),
      }))
    );

    const events =
      params.bundleLevel === 'LEVEL_A_DESIGN'
        ? undefined
        : this.eventStore.getEventsForQuiz(params.quizId, 0);

    const handoverActiveSeq =
      params.bundleLevel === 'LEVEL_C_HANDOVER'
        ? this.eventStore.getHighestSeq(params.quizId)
        : undefined;

    // AC-20 / EARS-B-004: Level C Handover locks source machine quiz as HANDED_OVER
    if (params.bundleLevel === 'LEVEL_C_HANDOVER') {
      this.handedOverQuizzes.add(params.quizId);
      const rawDb = this.eventStore.getRawDatabase();
      rawDb
        .prepare(`UPDATE quizzes SET status = 'HANDED_OVER' WHERE id = ?`)
        .run(params.quizId);
    }

    this.knownQuizHashes.set(params.quizId, contentHash);

    const manifest: QuizBundleManifest = {
      bundleId: params.bundleId,
      schemaVersion: 1,
      bundleLevel: params.bundleLevel,
      exportedAtIso: params.exportedAtIso ?? new Date().toISOString(),
      quizId: params.quizId,
      quizName: params.quizName,
      contentHash,
      questions: params.questions,
      rounds: params.rounds,
      teams: params.teams,
      rubric,
      events,
      handoverActiveSeq,
      assets: assetEntries,
    };

    const plainBuffer = Buffer.from(JSON.stringify(manifest), 'utf8');
    const outputBuffer = params.passphrase
      ? encryptBundlePayload(plainBuffer, params.passphrase)
      : plainBuffer;

    return { buffer: outputBuffer, manifest };
  }

  public isQuizLockedByHandover(quizId: string): boolean {
    if (this.handedOverQuizzes.has(quizId)) return true;
    const rawDb = this.eventStore.getRawDatabase();
    const row = rawDb
      .prepare(`SELECT status FROM quizzes WHERE id = ?`)
      .get(quizId) as { status: string } | undefined;
    return row?.status === 'HANDED_OVER' || row?.status === 'HANDED_OVER_READ_ONLY';
  }

  /**
   * Inspects and validates an incoming .quizbundle / .quizpack buffer before importing (EARS-B-003, AC-22).
   */
  public inspectBundleBuffer(buffer: Buffer, passphrase?: string): BundleInspectReport {
    let jsonBuf = buffer;
    if (isEncryptedBundleBuffer(buffer)) {
      if (!passphrase) {
        throw new Error('ERR_WRONG_BUNDLE_PASSWORD: Passphrase is required to open encrypted bundle.');
      }
      jsonBuf = decryptBundlePayload(buffer, passphrase);
    }

    const manifest = JSON.parse(jsonBuf.toString('utf8')) as QuizBundleManifest;

    // Pre-extraction security check on all asset paths (EC-42)
    this.validateArchiveEntriesSafety(
      (manifest.assets ?? []).map((a) => ({
        entryPath: a.relativePath,
        uncompressedBytes: Buffer.byteLength(a.dataBase64, 'base64'),
      }))
    );

    const existingHash = this.knownQuizHashes.get(manifest.quizId);
    let reImportStatus: ReImportStatus = 'NEW_QUIZ';
    if (existingHash) {
      reImportStatus =
        existingHash === manifest.contentHash ? 'MATCH_IDENTICAL' : 'CONFLICT_MODIFIED';
    }

    return {
      manifest,
      reImportStatus,
      existingContentHash: existingHash,
    };
  }

  /**
   * Imports a validated bundle into local storage, deduplicating identical SHA-256 assets
   * and remapping same-filename collisions with different SHA-256 hashes (T-19, EARS-B-002, EC-45).
   */
  public importQuizBundle(params: {
    buffer: Buffer;
    passphrase?: string;
    conflictStrategy?: 'IMPORT_AS_NEW_COPY' | 'REPLACE_EXISTING' | 'CANCEL';
  }): {
    importedQuizId: string;
    reImportStatus: ReImportStatus;
    assetIdMap: Record<string, string>;
    resumedAtSeq: number;
  } {
    const report = this.inspectBundleBuffer(params.buffer, params.passphrase);
    const { manifest, reImportStatus } = report;

    if (reImportStatus === 'CONFLICT_MODIFIED' && params.conflictStrategy === 'CANCEL') {
      throw new Error('ERR_IMPORT_CANCELLED: User cancelled conflicting bundle import.');
    }

    let targetQuizId = manifest.quizId;
    if (
      reImportStatus === 'CONFLICT_MODIFIED' &&
      params.conflictStrategy === 'IMPORT_AS_NEW_COPY'
    ) {
      targetQuizId = `${manifest.quizId}-copy-${Date.now()}`;
    } else if (
      reImportStatus === 'CONFLICT_MODIFIED' &&
      params.conflictStrategy === 'REPLACE_EXISTING'
    ) {
      // Save PRE_REPLACE snapshot before replacing (EARS-B-003)
      const currentSeq = this.eventStore.getHighestSeq(manifest.quizId);
      this.eventStore.saveStateSnapshot({
        quizId: manifest.quizId,
        atSeq: currentSeq,
        label: 'PRE_REPLACE',
        stateObj: { backedUpBeforeReplaceAtIso: new Date().toISOString() },
      });
    }

    // Import and deduplicate/remap assets (T-19, EC-45)
    const assetIdMap: Record<string, string> = {};
    const seenFileNamesToAssetId = new Map<string, { assetId: string; sha256: string }>();

    for (const assetEntry of manifest.assets ?? []) {
      const bytes = Buffer.from(assetEntry.dataBase64, 'base64');
      const stored = this.assetStore.putAsset({
        originalFileName: assetEntry.originalFileName,
        mimeType: assetEntry.mimeType,
        bytes,
      });

      const prevByName = seenFileNamesToAssetId.get(assetEntry.originalFileName);
      if (prevByName && prevByName.sha256 !== stored.sha256) {
        // Same filename, different bytes -> distinct AssetIds preserved without overwriting
        assetIdMap[`${assetEntry.originalFileName}#${stored.sha256.slice(0, 8)}`] = stored.assetId;
      }
      seenFileNamesToAssetId.set(assetEntry.originalFileName, {
        assetId: stored.assetId,
        sha256: stored.sha256,
      });
      assetIdMap[assetEntry.relativePath] = stored.assetId;
    }

    this.knownQuizHashes.set(targetQuizId, manifest.contentHash);

    return {
      importedQuizId: targetQuizId,
      reImportStatus,
      assetIdMap,
      resumedAtSeq: manifest.handoverActiveSeq ?? manifest.events?.length ?? 0,
    };
  }
}
