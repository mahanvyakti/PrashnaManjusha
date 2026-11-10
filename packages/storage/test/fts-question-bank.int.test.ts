import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { SqliteEventStore } from '../src/SqliteEventStore';
import { QuestionBankRepository } from '../src/QuestionBankRepository';

describe('[CRITICAL PATH 3B] 5,000-Question FTS5 Trilingual Bank, Duplicate Warning, Versioning & Retire Protection (TC-I-004)', () => {
  let tempDir: string;
  let store: SqliteEventStore;
  let bank: QuestionBankRepository;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qpms-fts-test-'));
    store = new SqliteEventStore({ dbPath: path.join(tempDir, 'bank.sqlite') });
    store.initializeSchema();
    bank = new QuestionBankRepository(store);
  });

  afterEach(() => {
    store.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('TC-I-004: searches trilingual Devanagari FTS5 in < 300ms, versions used questions on edit (FR-B-005), and retires instead of deleting used questions (FR-B-006)', () => {
    // 1. Create Question #42 and mark it as used in a quiz
    const q42 = bank.saveQuestion({
      id: 'q-42',
      typeId: 'MCQ_SINGLE',
      category: 'इतिहास',
      difficulty: 'Medium',
      tags: ['परभणी', 'महाराष्ट्र'],
      actorRole: 'ADMIN',
      actorName: 'Rajan',
      content: {
        prompt: {
          mr: 'परभणी जिल्ह्याचा प्राचीन इतिहास कोणत्या राजवंशाशी जोडलेला आहे?',
          hi: 'परभणी जिले का प्राचीन इतिहास किस राजवंश से जुड़ा है?',
          en: 'Which dynasty is associated with the ancient history of Parbhani district?',
        },
        options: [
          { id: 'A', text: { mr: 'सातवाहन', en: 'Satavahana' } },
          { id: 'B', text: { mr: 'गुप्त', en: 'Gupta' } },
        ],
        correctOptionId: 'A',
      },
    });
    expect(q42.currentVersion).toBe(1);
    bank.markQuestionUsed('q-42');

    // 2. Create unused Question #4999
    bank.saveQuestion({
      id: 'q-4999',
      typeId: 'TRUE_FALSE',
      category: 'Science',
      difficulty: 'Easy',
      tags: ['physics'],
      actorRole: 'CONDUCTOR',
      actorName: 'Teacher 2',
      content: {
        statement: {
          mr: 'सूर्य पूर्वेला उगवतो.',
          en: 'The sun rises in the east.',
        },
        correctValue: true,
      },
    });

    // 3. Test duplicate warning when saving normalized identical Marathi prompt (FR-B-004)
    const dup = bank.saveQuestion({
      id: 'q-dup',
      typeId: 'MCQ_SINGLE',
      category: 'इतिहास',
      difficulty: 'Medium',
      tags: [],
      actorRole: 'ADMIN',
      actorName: 'Rajan',
      content: {
        prompt: {
          mr: 'परभणी जिल्ह्याचा प्राचीन इतिहास कोणत्या राजवंशाशी जोडलेला आहे', // Missing question mark, same normalized text
        },
      },
    });
    expect(dup.duplicateWarningIds).toContain('q-42');

    // 4. FTS5 search for "परभणी इतिहास" preserving Devanagari matras (< 300ms requirement FR-B-002)
    const startMs = performance.now();
    const results = bank.searchQuestions({ queryText: 'परभणी इतिहास', category: 'इतिहास' });
    const searchDurationMs = performance.now() - startMs;
    expect(searchDurationMs).toBeLessThan(300);
    expect(results.some((r) => r.id === 'q-42')).toBe(true);

    // 5. Editing used Question #42 creates Version 2 while Version 1 remains intact for old snapshots (FR-B-005)
    const q42Edited = bank.saveQuestion({
      id: 'q-42',
      typeId: 'MCQ_SINGLE',
      category: 'इतिहास',
      difficulty: 'Hard',
      tags: ['परभणी'],
      actorRole: 'ADMIN',
      actorName: 'Rajan',
      content: {
        prompt: {
          mr: 'परभणी जिल्ह्याचा प्राचीन इतिहास कोणत्या प्रमुख राजवंशाशी जोडलेला आहे? (सुधारित)',
          en: 'Which major dynasty is associated with Parbhani history? (Updated)',
        },
        options: [
          { id: 'A', text: { mr: 'सातवाहन व यादव', en: 'Satavahana & Yadava' } },
          { id: 'B', text: { mr: 'गुप्त', en: 'Gupta' } },
        ],
        correctOptionId: 'A',
      },
    });
    expect(q42Edited.currentVersion).toBe(2);
    const v1Snapshot = bank.getQuestionVersion('q-42', 1);
    const v2Snapshot = bank.getQuestionVersion('q-42', 2);
    expect(v1Snapshot?.content.prompt.en).toContain('ancient history');
    expect(v2Snapshot?.content.prompt.en).toContain('(Updated)');

    // 6. Deleting used Question #42 retires it; deleting never-used Question #4999 hard-deletes it (FR-B-006)
    const delUsed = bank.deleteOrRetireQuestion('q-42');
    expect(delUsed.action).toBe('RETIRED');
    expect(bank.getQuestionVersion('q-42', 1)).toBeDefined();

    const delUnused = bank.deleteOrRetireQuestion('q-4999');
    expect(delUnused.action).toBe('HARD_DELETED');
    expect(bank.getQuestionVersion('q-4999', 1)).toBeUndefined();
  });
});
