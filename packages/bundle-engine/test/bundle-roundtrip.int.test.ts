import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { SqliteEventStore, AssetStore } from '@quiz/storage';
import {
  ExcelCsvColumnMapper,
  QuizBundleService,
  GoogleDriveBackupPlugin,
} from '../src/index';

describe('[PHASE 4 & 5 INTEGRATION] Excel/CSV Marathi Importer, .quizbundle/.quizpack Crypto & Google Drive Backup (TC-I-005, TC-I-006, TC-I-008)', () => {
  let tempDir: string;
  let store: SqliteEventStore;
  let assetStore: AssetStore;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qpms-bundle-test-'));
    store = new SqliteEventStore({ dbPath: path.join(tempDir, 'bundle.sqlite') });
    store.initializeSchema();
    assetStore = new AssetStore({
      db: store.getRawDatabase(),
      assetsRootDir: path.join(tempDir, 'assets'),
    });
  });

  afterEach(() => {
    store.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('TC-I-005: maps Marathi Google Forms headers, flags merged cells & formulas (EC-22), and exports CSV with UTF-8 BOM (AC-09)', () => {
    const mapper = new ExcelCsvColumnMapper();
    const dryRun = mapper.dryRunValidateRows([
      {
        rowNumber: 2,
        cells: {
          'प्रश्न (मराठी)': 'महाराष्ट्राची उपराजधानी कोणती?',
          'पर्याय अ': 'मुंबई',
          'पर्याय ब': 'नागपूर',
          'पर्याय क': 'पुणे',
          'पर्याय ड': 'नाशिक',
          'बरोबर पर्याय': 'ब',
          'विषय': 'भूगोल',
        },
      },
      {
        rowNumber: 3,
        hasMergedCells: true,
        cells: {
          'प्रश्न (मराठी)': 'Merged row should fail',
          'बरोबर पर्याय': 'अ',
        },
      },
      {
        rowNumber: 4,
        cells: {
          'प्रश्न (मराठी)': '=VLOOKUP(A1,B1:C10,2)',
          'बरोबर पर्याय': 'अ',
        },
      },
    ]);

    expect(dryRun.validRowsCount).toBe(1);
    expect(dryRun.invalidRowsCount).toBe(2);
    expect(dryRun.validQuestions[0].prompt.mr).toBe('महाराष्ट्राची उपराजधानी कोणती?');
    expect(dryRun.validQuestions[0].secretPayload.correctOptionIds).toEqual(['B']);
    expect(dryRun.diagnostics.map((d) => d.errorCode)).toContain('ERR_MERGED_CELL_DETECTED');
    expect(dryRun.diagnostics.map((d) => d.errorCode)).toContain('ERR_FORMULA_CELL_DETECTED');

    const csv = mapper.exportToCsvWithUtf8Bom(
      ['संघ (Team)', 'गुण (Score)'],
      [['शिवनेरी (Shivneri)', 42.5]]
    );
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('शिवनेरी (Shivneri),42.5');
  });

  it('TC-I-006: verifies deterministic contentHash (T-18), path traversal block (EC-42), AES-256-GCM QPMS_ENC_V1 password check (AC-23), asset collision remapping (T-19), and Level C Handover lock (AC-20)', () => {
    const bundleService = new QuizBundleService({ eventStore: store, assetStore });
    store.beginLiveSession({ quizId: 'quiz-handover-1', eventName: 'District Finals' });

    const sampleQuestions = [
      {
        id: 'q-1',
        typeId: 'STANDARD_MCQ' as const,
        prompt: { mr: 'प्रश्न १', en: 'Question 1' },
        subjectTag: 'History',
        difficulty: 'MEDIUM' as const,
        tags: [],
        options: [],
        secretPayload: {
          correctOptionIds: ['A'],
          officialAnswerDisplay: { en: 'A' },
        },
        usageCount: 0,
        archived: false,
        createdAtIso: '2026-01-01T00:00:00.000Z',
        updatedAtIso: '2026-01-01T00:00:00.000Z',
      },
    ];

    // 1. Two exports at different timestamps must produce identical contentHash (T-18)
    const exp1 = bundleService.exportQuizBundle({
      bundleId: 'b-1',
      bundleLevel: 'LEVEL_A_DESIGN',
      exportedAtIso: '2026-01-01T10:00:00.000Z',
      quizId: 'quiz-handover-1',
      quizName: 'District Finals',
      questions: sampleQuestions,
      rounds: [],
      teams: [],
    });
    const exp2 = bundleService.exportQuizBundle({
      bundleId: 'b-2',
      bundleLevel: 'LEVEL_A_DESIGN',
      exportedAtIso: '2026-06-15T18:30:00.000Z',
      quizId: 'quiz-handover-1',
      quizName: 'District Finals',
      questions: sampleQuestions,
      rounds: [],
      teams: [],
    });
    expect(exp1.manifest.contentHash).toBe(exp2.manifest.contentHash);

    // 2. Re-importing identical bundle detects MATCH_IDENTICAL (AC-22)
    const inspectIdentical = bundleService.inspectBundleBuffer(exp2.buffer);
    expect(inspectIdentical.reImportStatus).toBe('MATCH_IDENTICAL');

    // 3. Path traversal in archive entry is blocked before extraction (EC-42)
    expect(() =>
      bundleService.validateArchiveEntriesSafety([
        { entryPath: '../../Windows/System32/cmd.exe', uncompressedBytes: 100 },
      ])
    ).toThrow(/ERR_UNSAFE_BUNDLE_ARCHIVE/);

    // 4. Encrypted .quizpack with QPMS_ENC_V1 rejects wrong password with ERR_WRONG_BUNDLE_PASSWORD (AC-23)
    const encryptedPack = bundleService.exportQuizBundle({
      bundleId: 'b-enc',
      bundleLevel: 'LEVEL_C_HANDOVER',
      quizId: 'quiz-handover-1',
      quizName: 'District Finals',
      questions: sampleQuestions,
      rounds: [],
      teams: [],
      assets: [
        {
          relativePath: 'assets/map1.png',
          originalFileName: 'map.png',
          mimeType: 'image/png',
          bytes: Buffer.from('IMAGE_VERSION_ONE_BYTES'),
        },
        {
          relativePath: 'assets/map2.png',
          originalFileName: 'map.png', // Same filename, different bytes (T-19 / EC-45)
          mimeType: 'image/png',
          bytes: Buffer.from('IMAGE_VERSION_TWO_DIFFERENT_BYTES'),
        },
      ],
      passphrase: 'Correct-Horse-Battery-Staple',
    });

    // Level C export must lock source quiz as HANDED_OVER_READ_ONLY (AC-20)
    expect(bundleService.isQuizLockedByHandover('quiz-handover-1')).toBe(true);

    expect(() =>
      bundleService.inspectBundleBuffer(encryptedPack.buffer, 'Wrong-Password')
    ).toThrow(/ERR_WRONG_BUNDLE_PASSWORD/);

    // Correct password decrypts and remaps colliding filenames without overwriting (T-19)
    const imported = bundleService.importQuizBundle({
      buffer: encryptedPack.buffer,
      passphrase: 'Correct-Horse-Battery-Staple',
    });
    expect(imported.assetIdMap['assets/map1.png']).toBeDefined();
    expect(imported.assetIdMap['assets/map2.png']).toBeDefined();
    expect(imported.assetIdMap['assets/map1.png']).not.toBe(
      imported.assetIdMap['assets/map2.png']
    );
  });

  it('TC-I-008: queues Google Drive backup as PENDING_UPLOAD when offline (503) and warns on 48h token expiry (Q4.4)', async () => {
    let simulateOffline = true;
    const gdrive = new GoogleDriveBackupPlugin({
      adapter: {
        uploadFileResumable: async () => {
          if (simulateOffline) {
            return { status: 503 };
          }
          return { status: 200, remoteFileId: 'gdrive-file-999' };
        },
      },
    });

    const nowMs = Date.now();
    // Store token expiring in 24 hours (< 48h threshold)
    gdrive.storeEncryptedToken({
      accessToken: 'ya29.mock-token',
      refreshToken: '1//mock-refresh',
      expiresAtMs: nowMs + 24 * 60 * 60 * 1000,
    });

    const health = gdrive.checkPreFlightTokenHealth(nowMs);
    expect(health.healthy).toBe(false);
    expect(health.warningCode).toBe('WARN_TOKEN_EXPIRING_WITHIN_48H');

    // Attempt upload while offline -> stays in PENDING_UPLOAD without throwing
    const queued = await gdrive.enqueueAndTryUpload({
      bundleId: 'b-cloud-1',
      fileName: 'parbhani-finals.quizbundle',
      bytes: Buffer.from('mock-bundle-bytes'),
    });
    expect(queued.state).toBe('PENDING_UPLOAD');

    // Reconnect online -> flush succeeds
    simulateOffline = false;
    const flushed = await gdrive.flushPendingUploads();
    expect(flushed[0].state).toBe('UPLOADED');
    expect(flushed[0].remoteFileId).toBe('gdrive-file-999');
  });
});
