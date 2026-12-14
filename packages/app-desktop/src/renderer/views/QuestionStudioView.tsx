import React, { useEffect, useMemo, useState } from 'react';
import type { QuestionRecord, QuestionTypeId, QuestionVersionEntry } from '@quiz/contracts';
import { QUESTION_TYPE_META_LIST, getQuestionTypeMeta } from '@quiz/ui-kit';
import type { StoredQuizRecord } from './QuizzesHubView';
import { RiskConfirmDialog, type RiskConfirmSpec } from '../components/RiskConfirmDialog';

export interface QuestionUsageRef {
  quizId: string;
  quizTitle: string;
  quizStatus: 'OPEN' | 'LIVE' | 'PAUSED' | 'COMPLETED';
  roundId?: string;
  roundIndex?: number;
  roundTitle?: string;
}

export interface QuestionStudioViewProps {
  libraryQuestions: QuestionRecord[];
  quizzes: StoredQuizRecord[];
  activeQuizId: string;
  onSaveLibraryQuestion: (params: {
    question: QuestionRecord;
    mode: 'UPDATE_ALL_LINKED' | 'FORK_FOR_ACTIVE_QUIZ';
    assignToQuizId?: string;
    assignToRoundId?: string;
    changeSummary?: string;
  }) => Promise<QuestionRecord | null>;
  onRevertLibraryQuestion: (questionId: string, version: number) => Promise<QuestionRecord | null>;
  onDeleteLibraryQuestion: (questionId: string) => void;
  onBulkAssignQuestions: (questionIds: string[], quizId: string, roundId: string) => void;
  onBulkUpdateMeta: (questionIds: string[], patch: { subjectTag?: string; difficulty?: 'EASY' | 'MEDIUM' | 'HARD' }) => void;
}

const OPTION_BASED_TYPES = new Set<string>([
  'MCQ_SINGLE',
  'STANDARD_MCQ',
  'MCQ_MULTI',
  'MULTI_SELECT',
  'TRUE_FALSE',
  'ODD_ONE_OUT',
  'PICTURE',
  'AUDIO_VIDEO',
  'PIC_REVEAL',
  'CLUES',
]);

export const QuestionStudioView: React.FC<QuestionStudioViewProps> = ({
  libraryQuestions,
  quizzes,
  activeQuizId,
  onSaveLibraryQuestion,
  onRevertLibraryQuestion,
  onDeleteLibraryQuestion,
  onBulkAssignQuestions,
  onBulkUpdateMeta,
}) => {
  // Filter, Group & Sort State
  const [search, setSearch] = useState('');
  const [quizFilter, setQuizFilter] = useState<string>('ALL');
  const [roundFilter, setRoundFilter] = useState<string>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [originFilter, setOriginFilter] = useState<string>('ALL');
  const [groupBy, setGroupBy] = useState<'NONE' | 'SUBJECT' | 'DIFFICULTY' | 'TYPE' | 'QUIZ'>('NONE');
  const [sortBy, setSortBy] = useState<'UPDATED' | 'SUBJECT' | 'DIFFICULTY' | 'USAGE' | 'ID'>('UPDATED');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Bulk Assign Controls
  const [bulkQuizId, setBulkQuizId] = useState<string>(activeQuizId || quizzes[0]?.id || '');
  const [bulkRoundId, setBulkRoundId] = useState<string>('');
  const [bulkDifficulty, setBulkDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [bulkSubject, setBulkSubject] = useState('');

  // Slide-Over Editor & Version History State
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'EDIT' | 'HISTORY'>('EDIT');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [promptLangTab, setPromptLangTab] = useState<'mr' | 'en' | 'hi'>('mr');
  const [qType, setQType] = useState<QuestionTypeId>('MCQ_SINGLE');
  const [qSubject, setQSubject] = useState('General Knowledge');
  const [qDifficulty, setQDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [qPromptMr, setQPromptMr] = useState('');
  const [qPromptEn, setQPromptEn] = useState('');
  const [qPromptHi, setQPromptHi] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctIds, setCorrectIds] = useState<string[]>(['A']);
  const [officialKey, setOfficialKey] = useState('');
  const [hostClue, setHostClue] = useState('');
  const [didYouKnow, setDidYouKnow] = useState('');
  const [qTimerSec, setQTimerSec] = useState(30);
  const [qAutoStartTimer, setQAutoStartTimer] = useState(false);
  const [qMediaAssetId, setQMediaAssetId] = useState('');
  const [assignQuizIdOnCreate, setAssignQuizIdOnCreate] = useState<string>(activeQuizId || '');
  const [assignRoundIdOnCreate, setAssignRoundIdOnCreate] = useState<string>('');
  const [saveScope, setSaveScope] = useState<'UPDATE_ALL_LINKED' | 'FORK_FOR_ACTIVE_QUIZ'>('UPDATE_ALL_LINKED');
  const [changeNote, setChangeNote] = useState('');
  const [versions, setVersions] = useState<QuestionVersionEntry[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [confirmSpec, setConfirmSpec] = useState<RiskConfirmSpec | null>(null);

  useEffect(() => {
    if (activeQuizId && !bulkQuizId) setBulkQuizId(activeQuizId);
    if (activeQuizId && !assignQuizIdOnCreate) setAssignQuizIdOnCreate(activeQuizId);
  }, [activeQuizId, bulkQuizId, assignQuizIdOnCreate]);

  // Cross-quiz usage index: questionId -> QuestionUsageRef[]
  const usageByQuestionId = useMemo(() => {
    const map = new Map<string, QuestionUsageRef[]>();
    for (const qz of quizzes) {
      const roundByQId = new Map<string, { id: string; index: number; title: string }>();
      for (const r of qz.rounds || []) {
        const rTitle = r.title?.en || r.title?.mr || `Round ${r.index}`;
        for (const qid of r.questionIds || []) {
          roundByQId.set(qid, { id: r.id, index: r.index, title: rTitle });
        }
      }
      for (const q of qz.questions || []) {
        const list = map.get(q.id) || [];
        const rInfo = roundByQId.get(q.id);
        list.push({
          quizId: qz.id,
          quizTitle: qz.title,
          quizStatus: qz.status || 'OPEN',
          roundId: rInfo?.id,
          roundIndex: rInfo?.index,
          roundTitle: rInfo?.title,
        });
        map.set(q.id, list);
      }
    }
    return map;
  }, [quizzes]);

  const uniqueSubjects = useMemo(
    () => Array.from(new Set(libraryQuestions.map((q) => q.subjectTag || 'General'))).sort(),
    [libraryQuestions]
  );

  const selectedFilterQuiz = quizzes.find((q) => q.id === quizFilter);
  const bulkTargetQuiz = quizzes.find((q) => q.id === bulkQuizId);
  const assignCreateQuiz = quizzes.find((q) => q.id === assignQuizIdOnCreate);

  const filteredQuestions = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return libraryQuestions
      .filter((q) => {
        const usages = usageByQuestionId.get(q.id) || [];
        if (quizFilter === 'UNASSIGNED' && usages.length > 0) return false;
        if (quizFilter !== 'ALL' && quizFilter !== 'UNASSIGNED') {
          const matchingQuizUsage = usages.find((u) => u.quizId === quizFilter);
          if (!matchingQuizUsage) return false;
          if (roundFilter !== 'ALL' && matchingQuizUsage.roundId !== roundFilter) return false;
        }
        if (subjectFilter !== 'ALL' && (q.subjectTag || 'General') !== subjectFilter) return false;
        if (difficultyFilter !== 'ALL' && (q.difficulty || 'MEDIUM') !== difficultyFilter) return false;
        if (typeFilter !== 'ALL' && q.typeId !== typeFilter) return false;
        if (originFilter !== 'ALL' && (q.sourceOrigin || 'MANUAL') !== originFilter) return false;
        if (qLower) {
          const haystack = [
            q.id,
            q.subjectTag || '',
            q.prompt?.mr || '',
            q.prompt?.en || '',
            q.prompt?.hi || '',
            q.secretPayload?.officialAnswerDisplay?.mr || '',
            q.secretPayload?.officialAnswerDisplay?.en || '',
            q.secretPayload?.hostClue?.en || q.secretPayload?.hostClue?.mr || '',
            q.secretPayload?.didYouKnow?.en || q.secretPayload?.didYouKnow?.mr || q.secretPayload?.hostNotes?.en || '',
            ...(q.tags || []),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(qLower)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'SUBJECT') return (a.subjectTag || '').localeCompare(b.subjectTag || '');
        if (sortBy === 'DIFFICULTY') {
          const rank = { EASY: 1, MEDIUM: 2, HARD: 3 };
          return (rank[a.difficulty || 'MEDIUM'] || 2) - (rank[b.difficulty || 'MEDIUM'] || 2);
        }
        if (sortBy === 'USAGE') {
          return (usageByQuestionId.get(b.id)?.length || 0) - (usageByQuestionId.get(a.id)?.length || 0);
        }
        if (sortBy === 'ID') return a.id.localeCompare(b.id);
        return (b.updatedAtIso || '').localeCompare(a.updatedAtIso || '');
      });
  }, [libraryQuestions, usageByQuestionId, quizFilter, roundFilter, subjectFilter, difficultyFilter, typeFilter, originFilter, search, sortBy]);

  const groupedQuestions = useMemo(() => {
    if (groupBy === 'NONE') {
      return [{ key: 'ALL', label: `All Matching Questions (${filteredQuestions.length})`, items: filteredQuestions }];
    }
    const groups = new Map<string, QuestionRecord[]>();
    for (const q of filteredQuestions) {
      let key = 'Other';
      if (groupBy === 'SUBJECT') key = q.subjectTag || 'General';
      else if (groupBy === 'DIFFICULTY') key = q.difficulty || 'MEDIUM';
      else if (groupBy === 'TYPE') key = getQuestionTypeMeta(q.typeId).shortLabel;
      else if (groupBy === 'QUIZ') {
        const u = usageByQuestionId.get(q.id) || [];
        key = u.length > 0 ? u[0].quizTitle : 'Unassigned';
      }
      const list = groups.get(key) || [];
      list.push(q);
      groups.set(key, list);
    }
    return Array.from(groups.entries()).map(([key, items]) => ({ key, label: `${key} (${items.length})`, items }));
  }, [filteredQuestions, groupBy, usageByQuestionId]);

  const loadVersions = async (qId: string) => {
    setLoadingVersions(true);
    try {
      const res = await fetch(`/api/v1/questions/${encodeURIComponent(qId)}/versions`);
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && Array.isArray(data.versions)) {
          setVersions(data.versions);
          setLoadingVersions(false);
          return;
        }
      }
    } catch {
      // ignore offline
    }
    setVersions([]);
    setLoadingVersions(false);
  };

  const openEditorForQuestion = (q: QuestionRecord | null, initialTab: 'EDIT' | 'HISTORY' = 'EDIT') => {
    setDrawerOpen(true);
    setDrawerTab(initialTab);
    setFeedback(null);
    setChangeNote('');
    setSaveScope('UPDATE_ALL_LINKED');
    if (!q) {
      setEditingId(null);
      setQType('MCQ_SINGLE');
      setQSubject('General Knowledge');
      setQDifficulty('MEDIUM');
      setQPromptMr('');
      setQPromptEn('');
      setQPromptHi('');
      setOptA('');
      setOptB('');
      setOptC('');
      setOptD('');
      setCorrectIds(['A']);
      setOfficialKey('');
      setHostClue('');
      setDidYouKnow('');
      setQTimerSec(30);
      setQAutoStartTimer(false);
      setQMediaAssetId('');
      setVersions([]);
      return;
    }
    setEditingId(q.id);
    setQType(q.typeId);
    setQSubject(q.subjectTag || 'General Knowledge');
    setQDifficulty(q.difficulty || 'MEDIUM');
    setQPromptMr(q.prompt?.mr || '');
    setQPromptEn(q.prompt?.en || '');
    setQPromptHi(q.prompt?.hi || '');
    setOptA(q.options?.[0]?.label?.mr || q.options?.[0]?.label?.en || '');
    setOptB(q.options?.[1]?.label?.mr || q.options?.[1]?.label?.en || '');
    setOptC(q.options?.[2]?.label?.mr || q.options?.[2]?.label?.en || '');
    setOptD(q.options?.[3]?.label?.mr || q.options?.[3]?.label?.en || '');
    setCorrectIds(q.secretPayload?.correctOptionIds?.length ? q.secretPayload.correctOptionIds : ['A']);
    setOfficialKey(q.secretPayload?.officialAnswerDisplay?.mr || q.secretPayload?.officialAnswerDisplay?.en || '');
    setHostClue(q.secretPayload?.hostClue?.mr || q.secretPayload?.hostClue?.en || '');
    setDidYouKnow(
      q.secretPayload?.didYouKnow?.mr ||
        q.secretPayload?.didYouKnow?.en ||
        q.secretPayload?.hostNotes?.mr ||
        q.secretPayload?.hostNotes?.en ||
        ''
    );
    setQTimerSec(q.timerDurationSeconds || 30);
    setQAutoStartTimer(Boolean(q.autoStartTimer));
    setQMediaAssetId(q.mediaAssetId || '');
    loadVersions(q.id);
  };

  const editingUsages = editingId ? usageByQuestionId.get(editingId) || [] : [];
  const hasCompletedUsage = editingUsages.some((u) => u.quizStatus === 'COMPLETED');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qPromptMr.trim() && !qPromptEn.trim()) {
      setFeedback({ kind: 'bad', text: 'Enter the question prompt in Marathi or English.' });
      return;
    }
    const existing = editingId ? libraryQuestions.find((x) => x.id === editingId) : undefined;
    const isOptBased = OPTION_BASED_TYPES.has(qType);
    // P1-17: Preserve untouched English/Hindi option labels when editing bilingual questions!
    const buildOpt = (key: 'A' | 'B' | 'C' | 'D', val: string) => {
      const trimmed = val.trim();
      if (!trimmed) return null;
      const prevOpt = existing?.options?.find((o) => o.optionId === key);
      const prevMr = prevOpt?.label.mr?.trim() || '';
      const unchangedFromMr = Boolean(prevOpt && prevMr === trimmed);
      return {
        optionId: key,
        displayKey: key,
        label: {
          mr: trimmed,
          en: unchangedFromMr && prevOpt?.label.en ? prevOpt.label.en : trimmed,
          ...(prevOpt?.label.hi ? { hi: unchangedFromMr ? prevOpt.label.hi : prevOpt.label.hi } : {}),
        },
      };
    };
    const builtOptions = isOptBased
      ? [buildOpt('A', optA), buildOpt('B', optB), buildOpt('C', optC), buildOpt('D', optD)].filter(
          (x): x is NonNullable<typeof x> => x !== null
        )
      : [];

    const finalId =
      editingId && saveScope === 'UPDATE_ALL_LINKED'
        ? editingId
        : `Q_${Date.now().toString(36).toUpperCase()}`;

    const prevAnsMr = existing?.secretPayload?.officialAnswerDisplay?.mr?.trim() || '';
    const ansUnchanged = Boolean(existing?.secretPayload?.officialAnswerDisplay && prevAnsMr === officialKey.trim());
    const prevClueMr = existing?.secretPayload?.hostClue?.mr?.trim() || '';
    const clueUnchanged = Boolean(existing?.secretPayload?.hostClue && prevClueMr === hostClue.trim());
    const prevFactMr = existing?.secretPayload?.didYouKnow?.mr?.trim() || '';
    const factUnchanged = Boolean(existing?.secretPayload?.didYouKnow && prevFactMr === didYouKnow.trim());

    const record: QuestionRecord = {
      ...(existing || {}),
      id: finalId,
      typeId: qType,
      subjectTag: qSubject.trim() || 'General',
      difficulty: qDifficulty,
      prompt: {
        mr: qPromptMr.trim() || qPromptEn.trim(),
        en: qPromptEn.trim() || qPromptMr.trim(),
        hi: qPromptHi.trim() || undefined,
      },
      options: builtOptions,
      timerDurationSeconds: Math.max(5, Math.min(300, qTimerSec || 30)),
      autoStartTimer: qAutoStartTimer,
      mediaAssetId: qMediaAssetId.trim() || undefined,
      sourceOrigin: existing?.sourceOrigin || 'MANUAL',
      secretPayload: {
        ...(existing?.secretPayload || {}),
        correctOptionIds: builtOptions.length > 0 ? correctIds.filter((c) => builtOptions.some((o) => o.optionId === c)) : undefined,
        officialAnswerDisplay: {
          mr: officialKey.trim() || (builtOptions.find((o) => correctIds.includes(o.optionId))?.label.mr ?? ''),
          en: ansUnchanged && existing?.secretPayload?.officialAnswerDisplay?.en
            ? existing.secretPayload.officialAnswerDisplay.en
            : officialKey.trim() || (builtOptions.find((o) => correctIds.includes(o.optionId))?.label.en ?? ''),
        },
        hostClue: hostClue.trim()
          ? {
              mr: hostClue.trim(),
              en: clueUnchanged && existing?.secretPayload?.hostClue?.en ? existing.secretPayload.hostClue.en : hostClue.trim(),
            }
          : undefined,
        didYouKnow: didYouKnow.trim()
          ? {
              mr: didYouKnow.trim(),
              en: factUnchanged && existing?.secretPayload?.didYouKnow?.en ? existing.secretPayload.didYouKnow.en : didYouKnow.trim(),
            }
          : undefined,
        hostNotes: didYouKnow.trim()
          ? {
              mr: didYouKnow.trim(),
              en: factUnchanged && existing?.secretPayload?.didYouKnow?.en ? existing.secretPayload.didYouKnow.en : didYouKnow.trim(),
            }
          : existing?.secretPayload?.hostNotes,
      },
    };

    const saved = await onSaveLibraryQuestion({
      question: record,
      mode: editingId ? saveScope : 'UPDATE_ALL_LINKED',
      assignToQuizId: !editingId && assignQuizIdOnCreate ? assignQuizIdOnCreate : undefined,
      assignToRoundId: !editingId && assignRoundIdOnCreate ? assignRoundIdOnCreate : undefined,
      changeSummary: changeNote.trim() || undefined,
    });
    if (saved) {
      setEditingId(saved.id);
      setFeedback({ kind: 'ok', text: `Saved ${saved.id} (v${saved.version || 1}).` });
      loadVersions(saved.id);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="section-container" style={{ maxWidth: '100%' }}>
      {/* Header */}
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Question Studio (Global Library &amp; Versions)</h2>
          <div className="panel-subtext">
            Filter, group, edit inline, assign questions to any quiz/round, and revert mistakes via immutable version history.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span className="status-pill ok">{libraryQuestions.length} Total Questions</span>
          <button type="button" className="tool-btn accent" onClick={() => openEditorForQuestion(null, 'EDIT')}>
            + New Question
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="quiet-well"
          style={{
            border: `1px solid ${feedback.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)'}`,
            backgroundColor: feedback.kind === 'ok' ? 'var(--color-ok-soft)' : 'var(--color-bad-soft)',
            color: feedback.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)',
            fontWeight: 600,
            fontSize: 'var(--text-sm)',
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Faceted Filter, Group & Sort Toolbar */}
      <div className="panel-card" style={{ gap: '8px', padding: '12px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            className="search-input"
            style={{ flex: '1 1 240px' }}
            placeholder="Search Marathi, Hindi, English, ID, subject, clues, or Did You Know facts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="filter-select"
            value={quizFilter}
            onChange={(e) => {
              setQuizFilter(e.target.value);
              setRoundFilter('ALL');
            }}
          >
            <option value="ALL">All Quizzes</option>
            <option value="UNASSIGNED">Unassigned Only</option>
            {quizzes.map((qz) => (
              <option key={qz.id} value={qz.id}>
                Quiz: {qz.title}
              </option>
            ))}
          </select>
          {selectedFilterQuiz && (
            <select className="filter-select" value={roundFilter} onChange={(e) => setRoundFilter(e.target.value)}>
              <option value="ALL">All Rounds</option>
              {(selectedFilterQuiz.rounds || []).map((r) => (
                <option key={r.id} value={r.id}>
                  R{r.index}: {r.title?.en || r.title?.mr}
                </option>
              ))}
            </select>
          )}
          <select className="filter-select" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
            <option value="ALL">All Subjects</option>
            {uniqueSubjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select className="filter-select" value={difficultyFilter} onChange={(e) => setDifficultyFilter(e.target.value)}>
            <option value="ALL">All Difficulties</option>
            <option value="EASY">EASY</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HARD">HARD</option>
          </select>
          <select className="filter-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="ALL">All Types</option>
            {QUESTION_TYPE_META_LIST.map((m) => (
              <option key={m.id} value={m.id}>{m.shortLabel}</option>
            ))}
          </select>
          <select className="filter-select" value={originFilter} onChange={(e) => setOriginFilter(e.target.value)}>
            <option value="ALL">All Sources</option>
            <option value="MANUAL">Manual</option>
            <option value="EXCEL_CSV">Excel / CSV</option>
            <option value="QUIZ_IMPORT">Quiz Import</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingTop: '6px', borderTop: '1px solid var(--color-rule)' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="panel-subtext" style={{ fontWeight: 600 }}>Group:</span>
            <select className="filter-select" value={groupBy} onChange={(e) => setGroupBy(e.target.value as any)}>
              <option value="NONE">Flat List</option>
              <option value="SUBJECT">By Subject / Topic</option>
              <option value="DIFFICULTY">By Difficulty</option>
              <option value="TYPE">By Question Type</option>
              <option value="QUIZ">By Quiz</option>
            </select>
            <span className="panel-subtext" style={{ fontWeight: 600 }}>Sort:</span>
            <select className="filter-select" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)}>
              <option value="UPDATED">Recently Updated</option>
              <option value="SUBJECT">Subject A–Z</option>
              <option value="DIFFICULTY">Difficulty</option>
              <option value="USAGE">Most Used</option>
              <option value="ID">Question ID</option>
            </select>
            <span className="panel-subtext">Showing <strong>{filteredQuestions.length}</strong> of {libraryQuestions.length}</span>
          </div>

          {selectedIds.length > 0 && (
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="status-pill accent">{selectedIds.length} selected</span>
              <select
                className="filter-select"
                value={bulkQuizId}
                onChange={(e) => {
                  setBulkQuizId(e.target.value);
                  setBulkRoundId('');
                }}
              >
                {quizzes.filter((q) => q.status !== 'COMPLETED').map((q) => (
                  <option key={q.id} value={q.id}>{q.title}</option>
                ))}
              </select>
              <select className="filter-select" value={bulkRoundId} onChange={(e) => setBulkRoundId(e.target.value)}>
                <option value="">Select Round...</option>
                {(bulkTargetQuiz?.rounds || []).map((r) => (
                  <option key={r.id} value={r.id}>R{r.index}: {r.title?.en || r.title?.mr}</option>
                ))}
              </select>
              <button
                type="button"
                className="tool-btn accent"
                disabled={!bulkQuizId || !bulkRoundId}
                onClick={() => {
                  onBulkAssignQuestions(selectedIds, bulkQuizId, bulkRoundId);
                  setFeedback({ kind: 'ok', text: `Assigned ${selectedIds.length} question(s) to selected round.` });
                  setSelectedIds([]);
                }}
              >
                Assign to Round
              </button>
              <select className="filter-select" value={bulkDifficulty} onChange={(e) => setBulkDifficulty(e.target.value as any)}>
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
              <input
                type="text"
                className="form-input"
                style={{ width: '130px', height: '30px' }}
                placeholder="Subject..."
                value={bulkSubject}
                onChange={(e) => setBulkSubject(e.target.value)}
              />
              <button
                type="button"
                className="tool-btn"
                onClick={() => {
                  onBulkUpdateMeta(selectedIds, {
                    difficulty: bulkDifficulty,
                    ...(bulkSubject.trim() ? { subjectTag: bulkSubject.trim() } : {}),
                  });
                  setFeedback({ kind: 'ok', text: `Updated metadata on ${selectedIds.length} question(s).` });
                  setSelectedIds([]);
                  setBulkSubject('');
                }}
              >
                Apply Meta
              </button>
              <button type="button" className="tool-btn" onClick={() => setSelectedIds([])}>Clear</button>
            </div>
          )}
        </div>
      </div>

      {/* Main Split View: Compact List on Left + Slide-Over Editor/History on Right */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: drawerOpen ? 'minmax(0, 7fr) minmax(380px, 5fr)' : '1fr',
          gap: 'var(--space-md)',
          alignItems: 'start',
        }}
      >
        {/* Left: Grouped Compact Question Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
          {groupedQuestions.map((grp) => {
            const isCollapsed = Boolean(collapsedGroups[grp.key]);
            return (
              <div key={grp.key} className="panel-card" style={{ padding: '10px 12px', gap: '8px' }}>
                {groupBy !== 'NONE' && (
                  <button
                    type="button"
                    onClick={() => setCollapsedGroups((p) => ({ ...p, [grp.key]: !p[grp.key] }))}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      color: 'var(--color-ink)',
                      fontWeight: 700,
                      fontSize: 'var(--text-sm)',
                    }}
                  >
                    <span>{isCollapsed ? '▸' : '▾'} {grp.label}</span>
                  </button>
                )}

                {!isCollapsed && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {grp.items.length === 0 ? (
                      <div className="panel-subtext" style={{ padding: '12px', textAlign: 'center' }}>
                        No questions match the current filters.
                      </div>
                    ) : (
                      grp.items.map((q, qRowIdx) => {
                        const usages = usageByQuestionId.get(q.id) || [];
                        const isEditing = drawerOpen && editingId === q.id;
                        const checked = selectedIds.includes(q.id);
                        const hasFact = Boolean(q.secretPayload?.didYouKnow?.en || q.secretPayload?.didYouKnow?.mr || q.secretPayload?.hostNotes?.en);
                        return (
                          <div
                            key={q.id}
                            className={qRowIdx >= 6 ? 'deferred-card-item' : undefined}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 'var(--space-sm)',
                              padding: '10px 12px',
                              borderRadius: 'var(--radius-card)',
                              border: `1px solid ${isEditing ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                              backgroundColor: isEditing ? 'var(--color-accent-soft)' : 'var(--color-paper-2)',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelect(q.id)}
                              style={{ marginTop: '4px', cursor: 'pointer' }}
                              aria-label={`Select ${q.id}`}
                            />
                            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                                <span className="status-pill cool" style={{ fontSize: '0.68rem' }}>
                                  {getQuestionTypeMeta(q.typeId).shortLabel}
                                </span>
                                <span className="status-pill" style={{ fontSize: '0.68rem' }}>
                                  {q.subjectTag || 'General'}
                                </span>
                                <span
                                  className={`status-pill ${q.difficulty === 'HARD' ? 'bad' : q.difficulty === 'EASY' ? 'ok' : 'warn'}`}
                                  style={{ fontSize: '0.68rem' }}
                                >
                                  {q.difficulty || 'MEDIUM'}
                                </span>
                                <span className="num" style={{ fontSize: '0.68rem', color: 'var(--color-muted)' }}>
                                  v{q.version || 1} · {q.timerDurationSeconds || 30}s
                                </span>
                                {hasFact && (
                                  <span className="status-pill ok" style={{ fontSize: '0.64rem' }} title="Has Did You Know / Host Facts">
                                    Fact
                                  </span>
                                )}
                                {q.sourceOrigin && q.sourceOrigin !== 'MANUAL' && (
                                  <span className="status-pill" style={{ fontSize: '0.64rem' }}>
                                    {q.sourceOrigin}
                                  </span>
                                )}
                              </div>
                              <div
                                style={{ fontWeight: 600, fontSize: 'var(--text-sm)', lineHeight: 1.35, cursor: 'pointer' }}
                                onClick={() => openEditorForQuestion(q, 'EDIT')}
                              >
                                {q.prompt?.mr || q.prompt?.en || '(Untitled Question)'}
                              </div>
                              {q.prompt?.en && q.prompt?.mr && q.prompt.en !== q.prompt.mr && (
                                <div className="panel-subtext" style={{ fontSize: '0.74rem' }}>
                                  {q.prompt.en}
                                </div>
                              )}
                              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center' }}>
                                {usages.length === 0 ? (
                                  <span className="panel-subtext" style={{ fontSize: '0.7rem', fontStyle: 'italic' }}>
                                    Unassigned (Library Only)
                                  </span>
                                ) : (
                                  usages.map((u, idx) => (
                                    <span key={`${u.quizId}-${idx}`} className="status-pill" style={{ fontSize: '0.66rem' }}>
                                      {u.quizTitle.slice(0, 26)}{u.roundIndex ? ` · R${u.roundIndex}` : ''}
                                    </span>
                                  ))
                                )}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                              <button type="button" className="tool-btn" style={{ padding: '3px 8px', fontSize: '0.72rem' }} onClick={() => openEditorForQuestion(q, 'EDIT')}>
                                Edit
                              </button>
                              <button type="button" className="tool-btn" style={{ padding: '3px 8px', fontSize: '0.72rem' }} onClick={() => openEditorForQuestion(q, 'HISTORY')}>
                                History
                              </button>
                              <button
                                type="button"
                                className="tool-btn danger"
                                style={{ padding: '3px 7px', fontSize: '0.72rem' }}
                                disabled={usages.some((u) => u.quizStatus === 'LIVE' || u.quizStatus === 'COMPLETED')}
                                title={usages.some((u) => u.quizStatus === 'LIVE' || u.quizStatus === 'COMPLETED') ? 'Protected: used in LIVE or COMPLETED quiz' : 'Delete from library'}
                                onClick={() =>
                                  setConfirmSpec({
                                    severity: 'danger',
                                    title: 'Delete Question from Global Library?',
                                    message: `"${(q.prompt?.mr || q.prompt?.en || q.id).slice(0, 120)}" will be permanently deleted along with its version history.`,
                                    consequences: [
                                      usages.length > 0
                                        ? `Currently referenced in ${usages.length} draft/open quiz assignment(s).`
                                        : 'Not currently used in any quiz.',
                                    ],
                                    confirmLabel: 'Delete Question',
                                    onConfirm: () => {
                                      onDeleteLibraryQuestion(q.id);
                                      if (editingId === q.id) setDrawerOpen(false);
                                    },
                                  })
                                }
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right: Quick Editor & Version History Drawer */}
        {drawerOpen && (
          <div className="panel-card" style={{ position: 'sticky', top: '12px', gap: '10px', maxHeight: 'calc(100vh - 110px)', overflowY: 'auto' }}>
            <div className="panel-card-header">
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <button
                  type="button"
                  className={`tool-btn ${drawerTab === 'EDIT' ? 'accent' : ''}`}
                  onClick={() => setDrawerTab('EDIT')}
                >
                  {editingId ? `Edit ${editingId}` : 'New Question'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className={`tool-btn ${drawerTab === 'HISTORY' ? 'accent' : ''}`}
                    onClick={() => {
                      setDrawerTab('HISTORY');
                      loadVersions(editingId);
                    }}
                  >
                    Versions ({versions.length || 1})
                  </button>
                )}
              </div>
              <button type="button" className="tool-btn" onClick={() => setDrawerOpen(false)}>Close ×</button>
            </div>

            {drawerTab === 'EDIT' ? (
              <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div className="form-grid-2">
                  <label className="form-field">
                    <span className="form-label">Question Type</span>
                    <select className="form-select" value={qType} onChange={(e) => setQType(e.target.value)}>
                      {QUESTION_TYPE_META_LIST.map((m) => (
                        <option key={m.id} value={m.id}>{m.shortLabel} — {m.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="form-field">
                    <span className="form-label">Subject / Topic</span>
                    <input className="form-input" value={qSubject} onChange={(e) => setQSubject(e.target.value)} placeholder="Science, History..." />
                  </label>
                </div>

                <div className="form-grid-3">
                  <label className="form-field">
                    <span className="form-label">Difficulty</span>
                    <select className="form-select" value={qDifficulty} onChange={(e) => setQDifficulty(e.target.value as any)}>
                      <option value="EASY">EASY</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HARD">HARD</option>
                    </select>
                  </label>
                  <label className="form-field">
                    <span className="form-label">Timer (sec)</span>
                    <input type="number" className="form-input" min={5} max={300} value={qTimerSec} onChange={(e) => setQTimerSec(Number(e.target.value))} />
                  </label>
                  <label className="form-field" style={{ justifyContent: 'flex-end' }}>
                    <span className="form-label">Auto-Start</span>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', height: '34px' }}>
                      <input type="checkbox" checked={qAutoStartTimer} onChange={(e) => setQAutoStartTimer(e.target.checked)} />
                      Start on open
                    </label>
                  </label>
                </div>

                {/* Trilingual Prompt Tabs */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {(['mr', 'en', 'hi'] as const).map((lc) => (
                      <button
                        key={lc}
                        type="button"
                        className={`tool-btn ${promptLangTab === lc ? 'accent' : ''}`}
                        style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                        onClick={() => setPromptLangTab(lc)}
                      >
                        {lc === 'mr' ? 'मराठी' : lc === 'en' ? 'English' : 'हिन्दी'}
                      </button>
                    ))}
                  </div>
                  <textarea
                    className="form-input"
                    rows={3}
                    placeholder={`Question prompt (${promptLangTab.toUpperCase()})`}
                    value={promptLangTab === 'mr' ? qPromptMr : promptLangTab === 'en' ? qPromptEn : qPromptHi}
                    onChange={(e) => {
                      if (promptLangTab === 'mr') setQPromptMr(e.target.value);
                      else if (promptLangTab === 'en') setQPromptEn(e.target.value);
                      else setQPromptHi(e.target.value);
                    }}
                  />
                </div>

                {/* Options (if option-based) */}
                {OPTION_BASED_TYPES.has(qType) && (
                  <div className="form-grid-2">
                    {[
                      { key: 'A', val: optA, set: setOptA },
                      { key: 'B', val: optB, set: setOptB },
                      { key: 'C', val: optC, set: setOptC },
                      { key: 'D', val: optD, set: setOptD },
                    ].map((o) => {
                      const isCorrect = correctIds.includes(o.key);
                      return (
                        <div key={o.key} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span className="form-label">Option {o.key}</span>
                            <label style={{ fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={isCorrect}
                                onChange={(e) => {
                                  if (qType === 'MCQ_MULTI' || qType === 'MULTI_SELECT') {
                                    setCorrectIds((prev) => (e.target.checked ? [...prev, o.key] : prev.filter((x) => x !== o.key)));
                                  } else {
                                    setCorrectIds([o.key]);
                                  }
                                }}
                              />
                              Correct
                            </label>
                          </div>
                          <input className="form-input" value={o.val} onChange={(e) => o.set(e.target.value)} placeholder={`Option ${o.key}`} />
                        </div>
                      );
                    })}
                  </div>
                )}

                <label className="form-field">
                  <span className="form-label">Official Answer Key (Shown to Host &amp; on Reveal)</span>
                  <input className="form-input" value={officialKey} onChange={(e) => setOfficialKey(e.target.value)} placeholder="e.g. Option A: H2O" />
                </label>

                <label className="form-field">
                  <span className="form-label">Conductor Clue / Hint (Optional — Host Only)</span>
                  <input className="form-input" value={hostClue} onChange={(e) => setHostClue(e.target.value)} placeholder="Hint conductor can share verbally..." />
                </label>

                <label className="form-field">
                  <span className="form-label">More Facts / &ldquo;Did You Know?&rdquo; (Share After Reveal)</span>
                  <textarea className="form-input" rows={2} value={didYouKnow} onChange={(e) => setDidYouKnow(e.target.value)} placeholder="Interesting background fact for audience & students..." />
                </label>

                <label className="form-field">
                  <span className="form-label">Media Image/Audio/Video URL (Optional)</span>
                  <input className="form-input" value={qMediaAssetId} onChange={(e) => setQMediaAssetId(e.target.value)} placeholder="/assets/..." />
                </label>

                {/* Assign to Quiz & Round on Create */}
                {!editingId && (
                  <div className="form-grid-2">
                    <label className="form-field">
                      <span className="form-label">Also Assign to Quiz</span>
                      <select
                        className="form-select"
                        value={assignQuizIdOnCreate}
                        onChange={(e) => {
                          setAssignQuizIdOnCreate(e.target.value);
                          setAssignRoundIdOnCreate('');
                        }}
                      >
                        <option value="">Library Only (Unassigned)</option>
                        {quizzes.filter((q) => q.status !== 'COMPLETED').map((q) => (
                          <option key={q.id} value={q.id}>{q.title}</option>
                        ))}
                      </select>
                    </label>
                    {assignCreateQuiz && (
                      <label className="form-field">
                        <span className="form-label">Round</span>
                        <select className="form-select" value={assignRoundIdOnCreate} onChange={(e) => setAssignRoundIdOnCreate(e.target.value)}>
                          <option value="">First Round</option>
                          {(assignCreateQuiz.rounds || []).map((r) => (
                            <option key={r.id} value={r.id}>R{r.index}: {r.title?.en || r.title?.mr}</option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                )}

                {/* Shared Question Edit Guard */}
                {editingId && editingUsages.length > 0 && (
                  <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: 'var(--text-xs)' }}>
                    <strong>Used in {editingUsages.length} quiz(zes):</strong>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="saveScope"
                        checked={saveScope === 'UPDATE_ALL_LINKED'}
                        onChange={() => setSaveScope('UPDATE_ALL_LINKED')}
                      />
                      <span>
                        Update library &amp; all editable linked quizzes {hasCompletedUsage ? '(Completed quizzes stay frozen)' : ''}
                      </span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="saveScope"
                        checked={saveScope === 'FORK_FOR_ACTIVE_QUIZ'}
                        onChange={() => setSaveScope('FORK_FOR_ACTIVE_QUIZ')}
                      />
                      <span>Save as forked copy for active quiz only</span>
                    </label>
                  </div>
                )}

                <label className="form-field">
                  <span className="form-label">Version Change Note (Optional)</span>
                  <input className="form-input" value={changeNote} onChange={(e) => setChangeNote(e.target.value)} placeholder="e.g. Fixed typo in Option B, added Did You Know fact" />
                </label>

                <button type="submit" className="tool-btn accent" style={{ justifyContent: 'center' }}>
                  {editingId ? 'Save New Version' : 'Create Question'}
                </button>
              </form>
            ) : (
              /* Version History Panel */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div className="panel-subtext">
                  Every save creates an immutable version. Reverting restores the older snapshot as a new version so no history is ever lost.
                </div>
                {loadingVersions ? (
                  <div className="panel-subtext">Loading version history...</div>
                ) : versions.length === 0 ? (
                  <div className="panel-subtext">No saved versions found yet. Save an edit to start tracking versions.</div>
                ) : (
                  versions.map((v, idx) => (
                    <div
                      key={v.id}
                      style={{
                        padding: '10px',
                        borderRadius: '8px',
                        border: `1px solid ${idx === 0 ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                        backgroundColor: 'var(--color-paper-2)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <span className={`status-pill ${idx === 0 ? 'ok' : 'cool'}`}>
                          v{v.version} {idx === 0 ? '(Current)' : ''}
                        </span>
                        <span className="panel-subtext" style={{ fontSize: '0.7rem' }}>
                          {new Date(v.createdAtIso).toLocaleString()}
                        </span>
                      </div>
                      <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>{v.changeSummary}</div>
                      <div className="panel-subtext" style={{ fontSize: '0.74rem' }}>
                        {v.snapshot?.prompt?.mr || v.snapshot?.prompt?.en}
                      </div>
                      {idx > 0 && (
                        <button
                          type="button"
                          className="tool-btn"
                          style={{ alignSelf: 'flex-start', padding: '3px 8px', fontSize: '0.72rem', marginTop: '4px' }}
                          onClick={() =>
                            setConfirmSpec({
                              severity: 'warn',
                              title: `Revert Question to Version v${v.version}?`,
                              message: `This will restore the prompt, options, and answer key from v${v.version} ("${v.changeSummary}") as a new latest version.`,
                              consequences: [
                                'All editable quizzes linked to this question will receive the reverted text.',
                                'Completed quizzes remain frozen and unaffected.',
                              ],
                              confirmLabel: `Revert to v${v.version}`,
                              onConfirm: async () => {
                                const reverted = await onRevertLibraryQuestion(v.questionId, v.version);
                                if (reverted) {
                                  openEditorForQuestion(reverted, 'HISTORY');
                                  setFeedback({ kind: 'ok', text: `Reverted ${v.questionId} to v${v.version} (saved as v${reverted.version}).` });
                                }
                              },
                            })
                          }
                        >
                          ↺ Revert to v{v.version}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <RiskConfirmDialog spec={confirmSpec} onClose={() => setConfirmSpec(null)} />
    </div>
  );
};
