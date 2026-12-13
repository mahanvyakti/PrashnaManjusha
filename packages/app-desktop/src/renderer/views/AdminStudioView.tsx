import React, { useMemo, useState } from 'react';
import {
  type QuestionRecord,
  type QuestionTypeId,
  type RoundConfig,
  type TeamPocContact,
  type TeamRecord,
} from '@quiz/contracts';
import { QUESTION_TYPE_META_LIST, ModalDialog, getQuestionTypeMeta } from '@quiz/ui-kit';
import { auditSubjectRoundRobin, autoOrderBySubjectCycles } from '../../domain/SubjectFairnessPlanner';
import {
  applyDeduplicatedImport,
  buildExcelWorkbookBuffer,
  classifyQuestionDuplicates,
  parseExcelQuestionsBuffer,
  type DuplicateResolution,
  type QuestionImportCandidate,
} from '../../domain/ExcelAndDedupeService';

export interface QuizSummaryForEnrollment {
  id: string;
  title: string;
  quizType: 'LIVE' | 'PRACTICE';
  status?: 'OPEN' | 'LIVE' | 'PAUSED' | 'COMPLETED';
  teams: TeamRecord[];
}

export interface AdminStudioViewProps {
  initialSection?: 'QUESTIONS' | 'TEAMS' | 'QUIZ_ROUNDS' | 'IMPORT_BUNDLE';
  hideSubTabs?: boolean;
  organizationName: string;
  eventTitle: string;
  teams: TeamRecord[];
  masterTeams?: TeamRecord[];
  quizzes?: QuizSummaryForEnrollment[];
  activeQuizId?: string;
  activeQuizStatus?: 'OPEN' | 'LIVE' | 'PAUSED' | 'COMPLETED';
  onReopenActiveQuiz?: () => void;
  rounds: RoundConfig[];
  questions: QuestionRecord[];
  onUpdateBranding: (org: string, event: string) => void;
  onSaveTeam: (team: TeamRecord) => void;
  onDeleteTeam: (teamId: string) => void;
  onReorderTeams: (teams: TeamRecord[]) => void;
  onUpsertMasterTeam?: (team: TeamRecord) => void;
  onDeleteMasterTeam?: (teamId: string) => void;
  onEnrollTeamInQuiz?: (quizId: string, team: TeamRecord) => void;
  onUnenrollTeamFromQuiz?: (quizId: string, teamId: string) => void;
  onUpdateQuizTeam?: (quizId: string, team: TeamRecord) => void;
  onReorderQuizTeams?: (quizId: string, teams: TeamRecord[]) => void;
  onCopyTeamsBetweenQuizzes?: (sourceQuizId: string, targetQuizId: string, mode: 'MERGE' | 'REPLACE') => void;
  onSaveRound: (round: RoundConfig) => void;
  onDeleteRound: (roundId: string) => void;
  onSaveQuestion: (question: QuestionRecord) => void;
  onDeleteQuestion: (questionId: string) => void;
  onBulkImportQuestions: (questions: QuestionRecord[]) => void;
  onReplaceAllQuestions?: (questions: QuestionRecord[]) => void;
  teamScores?: Record<string, number>;
  onRestoreBundle: (bundle: {
    organizationName: string;
    eventTitle: string;
    teams: TeamRecord[];
    rounds: RoundConfig[];
    questions: QuestionRecord[];
  }) => void;
}

export const AdminStudioView: React.FC<AdminStudioViewProps> = ({
  initialSection = 'QUESTIONS',
  hideSubTabs = false,
  organizationName,
  eventTitle,
  teams,
  masterTeams = teams,
  quizzes = [],
  activeQuizId = '',
  activeQuizStatus = 'OPEN',
  onReopenActiveQuiz,
  rounds,
  questions,
  onUpdateBranding,
  onSaveTeam,
  onDeleteTeam,
  onReorderTeams,
  onUpsertMasterTeam,
  onDeleteMasterTeam,
  onEnrollTeamInQuiz,
  onUnenrollTeamFromQuiz,
  onUpdateQuizTeam,
  onReorderQuizTeams,
  onCopyTeamsBetweenQuizzes,
  onSaveRound,
  onDeleteRound,
  onSaveQuestion,
  onDeleteQuestion,
  onBulkImportQuestions,
  onReplaceAllQuestions,
  teamScores = {},
  onRestoreBundle,
}) => {
  const [subTab, setSubTab] = useState<'QUESTIONS' | 'TEAMS' | 'QUIZ_ROUNDS' | 'IMPORT_BUNDLE'>(initialSection);
  React.useEffect(() => {
    setSubTab(initialSection);
  }, [initialSection]);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);

  // Question Master-Detail State
  const [poolSearch, setPoolSearch] = useState('');
  const [showPoolList, setShowPoolList] = useState(true);
  const [promptLangTab, setPromptLangTab] = useState<'mr' | 'en' | 'hi'>('mr');
  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [qType, setQType] = useState<QuestionTypeId>('MCQ_SINGLE');
  const [qSubject, setQSubject] = useState('History & Forts');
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
  const [hostNotes, setHostNotes] = useState('');
  const [qTimerSec, setQTimerSec] = useState(30);
  const [qAutoStartTimer, setQAutoStartTimer] = useState(false);
  const [qMediaAssetId, setQMediaAssetId] = useState('');

  // Team & Enrollment State
  const [selectedEnrollQuizId, setSelectedEnrollQuizId] = useState<string>(activeQuizId || quizzes[0]?.id || '');
  React.useEffect(() => {
    if (activeQuizId && !quizzes.some((q) => q.id === selectedEnrollQuizId)) {
      setSelectedEnrollQuizId(activeQuizId);
    }
  }, [activeQuizId, quizzes, selectedEnrollQuizId]);
  const targetQuiz = quizzes.find((q) => q.id === selectedEnrollQuizId) || quizzes.find((q) => q.id === activeQuizId);
  const targetQuizId = targetQuiz?.id || activeQuizId;
  const enrolledTeams = targetQuiz ? targetQuiz.teams : teams;
  const isActiveQuizCompleted = activeQuizStatus === 'COMPLETED';
  const isTargetQuizCompleted = (targetQuiz?.status || activeQuizStatus) === 'COMPLETED';

  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [editingScope, setEditingScope] = useState<'MASTER' | 'QUIZ'>('MASTER');
  const [teamName, setTeamName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [tableBadge, setTableBadge] = useState(`Table ${teams.length + 1}`);
  const [membersCsv, setMembersCsv] = useState('');
  const [teamPocs, setTeamPocs] = useState<TeamPocContact[]>([
    { id: 'POC_INIT', name: '', role: 'Teacher-in-Charge', mobile: '' },
  ]);
  const [autoEnrollOnCreate, setAutoEnrollOnCreate] = useState(true);
  const [alsoSyncToMaster, setAlsoSyncToMaster] = useState(false);
  const [directorySearch, setDirectorySearch] = useState('');
  const [showMasterDirectory, setShowMasterDirectory] = useState(true);
  const [showEnrollmentMatrix, setShowEnrollmentMatrix] = useState(true);
  const [copySourceQuizId, setCopySourceQuizId] = useState('');

  // Branding & Round State
  const [orgInput, setOrgInput] = useState(organizationName);
  const [eventInput, setEventInput] = useState(eventTitle);
  const [editingRoundId, setEditingRoundId] = useState<string | null>(null);
  const [roundTitleMr, setRoundTitleMr] = useState('');
  const [roundTitleEn, setRoundTitleEn] = useState('');
  const [roundMode, setRoundMode] = useState<RoundConfig['mode']>('PASS_BOUNCE');
  const [roundTimerSec, setRoundTimerSec] = useState(30);
  const [directPts, setDirectPts] = useState(10);
  const [passPts, setPassPts] = useState(5);

  // CSV Importer State
  const [csvText, setCsvText] = useState(
    'MCQ_SINGLE,Science,EASY,पाण्याचे रासायनिक सूत्र काय आहे?,What is the chemical formula of water?,H2O,CO2,O2,NaCl,A,Option A: H2O'
  );
  const [parsedPreview, setParsedPreview] = useState<
    Array<{ line: number; valid: boolean; error?: string; record?: QuestionRecord }>
  >([]);

  // Excel / Selective Export + Deduplication Review State
  const [exportQuestions, setExportQuestions] = useState(true);
  const [exportTeams, setExportTeams] = useState(false);
  const [exportRounds, setExportRounds] = useState(false);
  const [exportScores, setExportScores] = useState(false);
  const [exportFormat, setExportFormat] = useState<'XLSX' | 'CSV' | 'JSON'>('XLSX');
  const [dedupeCandidates, setDedupeCandidates] = useState<QuestionImportCandidate[]>([]);
  const [dedupeErrors, setDedupeErrors] = useState<Array<{ rowNumber: number; message: string }>>([]);
  const [dedupeModalOpen, setDedupeModalOpen] = useState(false);

  // Buzzer Round Config State
  const [buzzerPenaltyPts, setBuzzerPenaltyPts] = useState(5);
  const [allowRebuzz, setAllowRebuzz] = useState(true);

  const showMsg = (kind: 'ok' | 'bad', text: string) => setFeedback({ kind, text });

  const filteredPool = useMemo(() => {
    const q = poolSearch.trim().toLowerCase();
    if (!q) return questions;
    return questions.filter(
      (item) =>
        (item.prompt.mr ?? '').toLowerCase().includes(q) ||
        (item.prompt.en ?? '').toLowerCase().includes(q) ||
        (item.subjectTag ?? '').toLowerCase().includes(q) ||
        item.typeId.toLowerCase().includes(q)
    );
  }, [questions, poolSearch]);

  const resetQuestionForm = () => {
    setEditingQId(null);
    setQType('MCQ_SINGLE');
    setQSubject('History & Forts');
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
    setHostNotes('');
    setQTimerSec(30);
    setQAutoStartTimer(false);
    setQMediaAssetId('');
  };

  const loadQuestionIntoForm = (q: QuestionRecord) => {
    setEditingQId(q.id);
    setQType(q.typeId);
    setQSubject(q.subjectTag ?? 'General');
    setQDifficulty(q.difficulty ?? 'MEDIUM');
    setQPromptMr(q.prompt.mr ?? '');
    setQPromptEn(q.prompt.en ?? '');
    setQPromptHi(q.prompt.hi ?? '');
    setOptA(q.options?.[0]?.label.mr ?? q.options?.[0]?.label.en ?? '');
    setOptB(q.options?.[1]?.label.mr ?? q.options?.[1]?.label.en ?? '');
    setOptC(q.options?.[2]?.label.mr ?? q.options?.[2]?.label.en ?? '');
    setOptD(q.options?.[3]?.label.mr ?? q.options?.[3]?.label.en ?? '');
    setCorrectIds(q.secretPayload?.correctOptionIds ?? ['A']);
    setOfficialKey(q.secretPayload?.officialAnswerDisplay?.mr ?? q.secretPayload?.officialAnswerDisplay?.en ?? '');
    setHostNotes(q.secretPayload?.hostNotes?.mr ?? q.secretPayload?.hostNotes?.en ?? '');
    setQTimerSec(q.timerDurationSeconds ?? 30);
    setQAutoStartTimer(Boolean(q.autoStartTimer));
    setQMediaAssetId(q.mediaAssetId ?? '');
    setFeedback(null);
  };

  const handleDuplicateQuestion = (q: QuestionRecord) => {
    const copy: QuestionRecord = {
      ...q,
      id: `Q_${Date.now()}`,
      prompt: {
        mr: `${q.prompt.mr ?? ''} (Copy)`.trim(),
        hi: `${q.prompt.hi ?? ''} (Copy)`.trim(),
        en: `${q.prompt.en ?? ''} (Copy)`.trim(),
      },
      createdAtIso: new Date().toISOString().slice(0, 10),
    };
    onSaveQuestion(copy);
    loadQuestionIntoForm(copy);
    showMsg('ok', 'Duplicated question. Edit and save your changes.');
  };

  const toggleCorrectId = (id: string) => {
    if (qType === 'MCQ_MULTI' || qType === 'MULTI_SELECT') {
      setCorrectIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    } else {
      setCorrectIds([id]);
    }
  };

  const handleSaveQuestionForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qPromptMr.trim() && !qPromptEn.trim() && !qPromptHi.trim()) {
      showMsg('bad', 'Enter the question prompt in at least one language.');
      return;
    }
    const rawOpts = [
      { optionId: 'A', displayKey: 'A', val: optA.trim() },
      { optionId: 'B', displayKey: 'B', val: optB.trim() },
      { optionId: 'C', displayKey: 'C', val: optC.trim() },
      { optionId: 'D', displayKey: 'D', val: optD.trim() },
    ].filter((o) => o.val.length > 0);

    const requiresOptions = ['MCQ_SINGLE', 'MCQ_MULTI', 'TRUE_FALSE', 'ODD_ONE_OUT'].includes(qType);
    if (requiresOptions && rawOpts.length < 2) {
      showMsg('bad', `${qType} requires at least 2 options.`);
      return;
    }
    const validCorrect = correctIds.filter((id) => rawOpts.some((o) => o.optionId === id));
    if (requiresOptions && validCorrect.length === 0) {
      showMsg('bad', 'Mark at least one option as correct.');
      return;
    }

    const fallback = qPromptMr.trim() || qPromptEn.trim() || qPromptHi.trim();
    const record: QuestionRecord = {
      id: editingQId ?? `Q_${Date.now()}`,
      typeId: qType,
      subjectTag: qSubject.trim() || 'General',
      difficulty: qDifficulty,
      timerDurationSeconds: Math.max(5, Math.min(300, Number(qTimerSec) || 30)),
      autoStartTimer: qAutoStartTimer,
      mediaAssetId: qMediaAssetId.trim() || undefined,
      visualRevealConfig: qType === 'PIC_REVEAL' ? { rows: 3, cols: 3 } : undefined,
      prompt: {
        mr: qPromptMr.trim() || fallback,
        en: qPromptEn.trim() || fallback,
        hi: qPromptHi.trim() || fallback,
      },
      options: rawOpts.map((o) => ({
        optionId: o.optionId,
        displayKey: o.displayKey,
        label: { mr: o.val, hi: o.val, en: o.val },
      })),
      secretPayload: {
        correctOptionIds: validCorrect,
        officialAnswerDisplay: {
          mr: officialKey.trim() || (validCorrect.length ? `पर्याय ${validCorrect.join(', ')}` : fallback),
          hi: officialKey.trim() || (validCorrect.length ? `विकल्प ${validCorrect.join(', ')}` : fallback),
          en: officialKey.trim() || (validCorrect.length ? `Option ${validCorrect.join(', ')}` : fallback),
        },
        hostNotes: hostNotes.trim() ? { mr: hostNotes.trim(), en: hostNotes.trim() } : undefined,
      },
      createdAtIso: new Date().toISOString().slice(0, 10),
    };
    onSaveQuestion(record);
    setEditingQId(record.id);
    showMsg('ok', editingQId ? 'Question updated and persisted to SQLite.' : 'New question created and persisted to SQLite.');
  };

  // Team Handlers
  const resetTeamForm = () => {
    setEditingTeamId(null);
    setEditingScope('MASTER');
    setTeamName('');
    setSchoolName('');
    setTableBadge(`Table ${enrolledTeams.length + 1}`);
    setMembersCsv('');
    setTeamPocs([{ id: `POC_${Date.now()}`, name: '', role: 'Teacher-in-Charge', mobile: '' }]);
    setAlsoSyncToMaster(false);
  };

  const handleSaveTeamForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim() || !schoolName.trim()) {
      showMsg('bad', 'Team name and School name are required.');
      return;
    }
    const badge = tableBadge.trim() || `Table ${enrolledTeams.length + 1}`;
    const members = membersCsv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((fullName, idx) => ({ id: `M_${Date.now()}_${idx}`, fullName, isCaptain: idx === 0 }));

    const cleanPocs = teamPocs
      .map((p, idx) => ({
        id: p.id || `POC_${Date.now()}_${idx}`,
        name: p.name.trim(),
        role: p.role?.trim() || 'Coordinator',
        mobile: p.mobile.trim(),
      }))
      .filter((p) => p.name || p.mobile);

    const record: TeamRecord = {
      id: editingTeamId ?? `TEAM_${Date.now()}`,
      teamName: teamName.trim(),
      schoolName: schoolName.trim(),
      tableBadge: badge,
      checkedIn: true,
      seatingOrder: enrolledTeams.length + 1,
      contactTeacher: cleanPocs[0]?.name || undefined,
      contactPhone: cleanPocs[0]?.mobile || undefined,
      pocs: cleanPocs,
      members: members.length > 0 ? members : [{ id: `M_${Date.now()}`, fullName: 'Team Captain', isCaptain: true }],
    };

    if (editingTeamId && editingScope === 'QUIZ') {
      const duplicate = enrolledTeams.some(
        (t) => t.id !== editingTeamId && (t.tableBadge ?? '').toLowerCase() === badge.toLowerCase()
      );
      if (duplicate) {
        showMsg('bad', `Table badge "${badge}" is already assigned in this quiz.`);
        return;
      }
      if (onUpdateQuizTeam && targetQuizId) {
        onUpdateQuizTeam(targetQuizId, record);
      } else {
        onSaveTeam(record);
      }
      if (alsoSyncToMaster && onUpsertMasterTeam) {
        onUpsertMasterTeam(record);
      }
      showMsg('ok', `Updated ${record.teamName} for ${targetQuiz?.title || 'this quiz'}${alsoSyncToMaster ? ' & Master Directory' : ''}.`);
    } else {
      if (onUpsertMasterTeam) {
        onUpsertMasterTeam(record);
      }
      if (!editingTeamId && autoEnrollOnCreate) {
        if (onEnrollTeamInQuiz && targetQuizId) {
          onEnrollTeamInQuiz(targetQuizId, record);
        } else {
          onSaveTeam(record);
        }
      }
      showMsg(
        'ok',
        editingTeamId
          ? `Updated ${record.teamName} in Master Directory.`
          : `Added ${record.teamName} to Master Directory${autoEnrollOnCreate ? ' and enrolled in quiz' : ''}.`
      );
    }
    resetTeamForm();
  };

  const handleRandomizeDraw = () => {
    const shuffled = [...enrolledTeams].sort(() => Math.random() - 0.5).map((t, idx) => ({
      ...t,
      tableBadge: `Table ${idx + 1}`,
      seatingOrder: idx + 1,
    }));
    if (onReorderQuizTeams && targetQuizId) {
      onReorderQuizTeams(targetQuizId, shuffled);
    } else {
      onReorderTeams(shuffled);
    }
    showMsg('ok', `Randomized seating draw for ${targetQuiz?.title || 'this quiz'}.`);
  };

  // Branding & Round Handlers
  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgInput.trim() || !eventInput.trim()) {
      showMsg('bad', 'Organization name and Event title cannot be empty.');
      return;
    }
    onUpdateBranding(orgInput.trim(), eventInput.trim());
    showMsg('ok', 'Organization branding saved.');
  };

  const handleSaveRoundForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roundTitleMr.trim() && !roundTitleEn.trim()) {
      showMsg('bad', 'Enter a Round Title in Marathi or English.');
      return;
    }
    if (roundTimerSec < 5 || roundTimerSec > 300) {
      showMsg('bad', 'Timer must be between 5 and 300 seconds.');
      return;
    }
    const round: RoundConfig = {
      id: editingRoundId ?? `R_${Date.now()}`,
      index: editingRoundId ? rounds.find((r) => r.id === editingRoundId)?.index ?? rounds.length + 1 : rounds.length + 1,
      title: {
        mr: roundTitleMr.trim() || roundTitleEn.trim(),
        en: roundTitleEn.trim() || roundTitleMr.trim(),
      },
      mode: roundMode,
      allocationMode: roundMode === 'BUZZER' ? 'BUZZER' : 'TURN_BASED',
      buzzerWrongPenaltyHalfPoints: roundMode === 'BUZZER' ? Math.round(buzzerPenaltyPts * 2) : 0,
      allowRebuzzOnWrong: roundMode === 'BUZZER' ? allowRebuzz : false,
      questionIds: editingRoundId ? rounds.find((r) => r.id === editingRoundId)?.questionIds ?? [] : [],
      timerDurationSeconds: roundTimerSec,
      scoringRule: {
        directCorrectHalfPoints: Math.round(directPts * 2),
        directWrongHalfPoints: roundMode === 'BUZZER' ? -Math.round(buzzerPenaltyPts * 2) : 0,
        passBounceCorrectHalfPoints: Math.round(passPts * 2),
        passBounceWrongHalfPoints: 0,
        maxPasses: 2,
      },
    };
    onSaveRound(round);
    setEditingRoundId(null);
    setRoundTitleMr('');
    setRoundTitleEn('');
    showMsg('ok', editingRoundId ? 'Round updated.' : 'Round added.');
  };

  // CSV & Bundle Handlers
  const handleDownloadSampleCsv = () => {
    const sample = [
      'MCQ_SINGLE,Science,EASY,पाण्याचे रासायनिक सूत्र काय आहे?,What is the chemical formula of water?,H2O,CO2,O2,NaCl,A,Option A: H2O',
      'MCQ_SINGLE,Geography,MEDIUM,महाराष्ट्राची सर्वात लांब नदी कोणती?,Which is the longest river in Maharashtra?,गोदावरी (Godavari),कृष्णा (Krishna),तापी (Tapi),भीमा (Bhima),A,Option A: Godavari',
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'prashnamanjusha-sample-questions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file);
  };

  const handleParseCsv = () => {
    const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) {
      showMsg('bad', 'Paste or upload at least one CSV row.');
      return;
    }
    const results = lines.map((line, i) => {
      const cols = line.split(',').map((c) => c.trim());
      if (cols.length < 10) return { line: i + 1, valid: false, error: `Expected 10–11 columns, got ${cols.length}` };
      const [typeId, subj, diff, mr, en, a, b, c, d, correctKey, ansDisplay] = cols;
      if (!mr && !en) return { line: i + 1, valid: false, error: 'Missing prompt text' };
      const difficulty = (['EASY', 'MEDIUM', 'HARD'].includes(diff.toUpperCase()) ? diff.toUpperCase() : 'MEDIUM') as
        | 'EASY'
        | 'MEDIUM'
        | 'HARD';
      const opts = [
        { optionId: 'A', displayKey: 'A', label: { mr: a, hi: a, en: a } },
        { optionId: 'B', displayKey: 'B', label: { mr: b, hi: b, en: b } },
        { optionId: 'C', displayKey: 'C', label: { mr: c, hi: c, en: c } },
        { optionId: 'D', displayKey: 'D', label: { mr: d, hi: d, en: d } },
      ].filter((o) => o.label.mr.length > 0);
      if (opts.length < 2) return { line: i + 1, valid: false, error: 'Needs at least 2 options' };
      const correctOptionIds = correctKey
        .split('|')
        .map((k) => k.trim().toUpperCase())
        .filter((k) => opts.some((o) => o.optionId === k));
      if (correctOptionIds.length === 0) return { line: i + 1, valid: false, error: `Invalid CorrectKey "${correctKey}"` };
      return {
        line: i + 1,
        valid: true,
        record: {
          id: `IMP_${Date.now()}_${i}`,
          typeId: (typeId || 'MCQ_SINGLE') as QuestionTypeId,
          subjectTag: subj || 'General',
          difficulty,
          prompt: { mr: mr || en, hi: mr || en, en: en || mr },
          options: opts,
          secretPayload: {
            correctOptionIds,
            officialAnswerDisplay: {
              mr: ansDisplay || `पर्याय ${correctOptionIds.join(', ')}`,
              en: ansDisplay || `Option ${correctOptionIds.join(', ')}`,
            },
          },
          createdAtIso: new Date().toISOString().slice(0, 10),
        } as QuestionRecord,
      };
    });
    setParsedPreview(results);
    const ok = results.filter((r) => r.valid).length;
    showMsg(ok > 0 ? 'ok' : 'bad', `Validated ${results.length} row(s): ${ok} ready, ${results.length - ok} errors.`);
  };

  const handleExportBundle = () => {
    const bundle = {
      format: 'PRASHNAMANJUSHA_BUNDLE_V1',
      exportedAtIso: new Date().toISOString(),
      organizationName,
      eventTitle,
      teams,
      rounds,
      questions,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'prashnamanjusha-quiz-bundle.json';
    a.click();
    URL.revokeObjectURL(url);
    showMsg('ok', 'Quiz bundle downloaded.');
  };

  const handleImportBundleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.teams) || !Array.isArray(parsed.questions) || !Array.isArray(parsed.rounds)) {
          showMsg('bad', 'Invalid quiz bundle: missing teams, rounds, or questions.');
          return;
        }
        onRestoreBundle({
          organizationName: parsed.organizationName || organizationName,
          eventTitle: parsed.eventTitle || eventTitle,
          teams: parsed.teams,
          rounds: parsed.rounds,
          questions: parsed.questions,
        });
        showMsg('ok', `Restored ${parsed.questions.length} questions, ${parsed.teams.length} teams, ${parsed.rounds.length} rounds.`);
      } catch {
        showMsg('bad', 'Could not parse JSON bundle file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="section-container" style={{ maxWidth: '1240px' }}>
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Admin Studio</h2>
          <div className="panel-subtext">
            Author trilingual questions, register teams, configure rounds, and manage offline quiz bundles.
          </div>
        </div>
        {!hideSubTabs && (
          <div className="segmented-group" role="tablist" aria-label="Admin Studio Sections">
            {[
              { id: 'QUESTIONS', label: `Questions (${questions.length})` },
              { id: 'TEAMS', label: `Teams (${teams.length})` },
              { id: 'QUIZ_ROUNDS', label: `Quiz & Rounds (${rounds.length})` },
              { id: 'IMPORT_BUNDLE', label: 'Import & Backup' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                className={`segmented-btn ${subTab === t.id ? 'active' : ''}`}
                onClick={() => {
                  setSubTab(t.id as any);
                  setFeedback(null);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {isActiveQuizCompleted && subTab !== 'TEAMS' && (
        <div
          role="alert"
          className="panel-card"
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            padding: '10px 14px',
            borderColor: 'var(--color-accent)',
            backgroundColor: 'var(--color-accent-soft)',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
              Completed Quiz — Editing Locked (Read-Only Archive)
            </div>
            <div className="panel-subtext">
              Questions, rounds, and branding are locked to protect completed competition records. Reopen this quiz to make changes.
            </div>
          </div>
          {onReopenActiveQuiz && (
            <button type="button" className="tool-btn accent" onClick={onReopenActiveQuiz}>
              Reopen Quiz
            </button>
          )}
        </div>
      )}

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

      {/* SUB-TAB 1: MASTER-DETAIL QUESTION AUTHORING */}
      {subTab === 'QUESTIONS' && (
        <fieldset disabled={isActiveQuizCompleted} style={{ border: 'none', padding: 0, margin: 0, minWidth: 0, opacity: isActiveQuizCompleted ? 0.65 : 1 }}>
        <div style={{ display: 'grid', gridTemplateColumns: showPoolList ? 'minmax(280px, 4fr) minmax(0, 8fr)' : '1fr', gap: 'var(--space-md)', alignItems: 'start' }}>
          {/* Left Master List (Collapsible) */}
          {showPoolList && (
          <div className="panel-card" style={{ gap: '10px' }}>
            <div className="panel-card-header">
              <span className="panel-title">Question Pool ({filteredPool.length})</span>
              <button type="button" className="tool-btn accent" onClick={resetQuestionForm}>
                + New
              </button>
            </div>
            <input
              className="form-input"
              value={poolSearch}
              onChange={(e) => setPoolSearch(e.target.value)}
              placeholder="Search pool..."
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '560px', overflowY: 'auto' }}>
              {filteredPool.map((q) => {
                const idx = questions.findIndex((x) => x.id === q.id);
                const isSelected = editingQId === q.id;
                return (
                  <div
                    key={q.id}
                    onClick={() => loadQuestionIntoForm(q)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-pill)',
                      border: `1px solid ${isSelected ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                      backgroundColor: isSelected ? 'var(--color-accent-soft)' : 'var(--color-paper)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                      <span className="num" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-cool)' }}>
                        #{idx + 1} · {getQuestionTypeMeta(q.typeId).shortLabel}
                      </span>
                      <span className="panel-subtext">{q.difficulty ?? 'MEDIUM'}</span>
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {q.prompt.mr || q.prompt.en}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
                      <span className="panel-subtext">{q.subjectTag ?? 'General'}</span>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          type="button"
                          className="tool-btn"
                          style={{ padding: '2px 6px', fontSize: '0.7rem' }}
                          onClick={(e) => { e.stopPropagation(); handleDuplicateQuestion(q); }}
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          className="tool-btn danger"
                          style={{ padding: '2px 6px', fontSize: '0.7rem' }}
                          disabled={questions.length <= 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteQuestion(q.id);
                            if (editingQId === q.id) resetQuestionForm();
                          }}
                        >
                          Del
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          )}

          {/* Right Compact Authoring Editor */}
          <form className="panel-card" onSubmit={handleSaveQuestionForm} style={{ gap: '14px' }}>
            <div className="panel-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button type="button" className="tool-btn" style={{ padding: '3px 8px' }} onClick={() => setShowPoolList((p) => !p)}>
                  {showPoolList ? '« Hide Pool' : '» Show Pool'}
                </button>
                <span className="panel-title">
                  {editingQId ? `Edit Question (${editingQId})` : 'Create New Question'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                {editingQId && (
                  <button type="button" className="tool-btn" onClick={resetQuestionForm}>
                    Clear Form
                  </button>
                )}
                <button type="submit" className="tool-btn accent">
                  {editingQId ? 'Save Changes' : 'Save New Question'}
                </button>
              </div>
            </div>

            <div className="form-grid-3">
              <label className="form-field">
                <span className="form-label">Question Format</span>
                <select className="form-select" value={qType} onChange={(e) => setQType(e.target.value as QuestionTypeId)}>
                  {(['Choice & Binary', 'Visual & Media', 'Interactive & Puzzle', 'Speed & Open'] as const).map((cat) => (
                    <optgroup key={cat} label={cat}>
                      {QUESTION_TYPE_META_LIST.filter((m) => m.category === cat).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span className="form-label">Subject Tag</span>
                <input className="form-input" value={qSubject} onChange={(e) => setQSubject(e.target.value)} placeholder="e.g. Science" />
              </label>
              <label className="form-field">
                <span className="form-label">Difficulty</span>
                <select className="form-select" value={qDifficulty} onChange={(e) => setQDifficulty(e.target.value as any)}>
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
              </label>
            </div>
            <div className="quiet-well" style={{ padding: '6px 10px', fontSize: 'var(--text-xs)', color: 'var(--color-ink-2)' }}>
              <strong>{getQuestionTypeMeta(qType).label}:</strong> {getQuestionTypeMeta(qType).description}
            </div>

            {/* Trilingual Prompt Tabs (Clean, Zero Vertical Bloat) */}
            <div className="form-field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                <span className="form-label">Question Prompt (Trilingual)</span>
                <div className="segmented-group" role="tablist">
                  {[
                    { id: 'mr' as const, label: `मराठी ${qPromptMr.trim() ? '✓' : ''}` },
                    { id: 'en' as const, label: `English ${qPromptEn.trim() ? '✓' : ''}` },
                    { id: 'hi' as const, label: `हिन्दी ${qPromptHi.trim() ? '✓' : ''}` },
                  ].map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      className={`segmented-btn ${promptLangTab === l.id ? 'active' : ''}`}
                      onClick={() => setPromptLangTab(l.id)}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
              {promptLangTab === 'mr' && (
                <textarea
                  className="form-textarea"
                  value={qPromptMr}
                  onChange={(e) => setQPromptMr(e.target.value)}
                  placeholder="मराठी प्रश्न येथे लिहा..."
                />
              )}
              {promptLangTab === 'en' && (
                <textarea
                  className="form-textarea"
                  value={qPromptEn}
                  onChange={(e) => setQPromptEn(e.target.value)}
                  placeholder="Write English question prompt..."
                />
              )}
              {promptLangTab === 'hi' && (
                <textarea
                  className="form-textarea"
                  value={qPromptHi}
                  onChange={(e) => setQPromptHi(e.target.value)}
                  placeholder="हिन्दी प्रश्न यहाँ लिखें (वैकल्पिक)..."
                />
              )}
            </div>

            {/* 2x2 Options Grid */}
            <div className="form-field">
              <span className="form-label">
                Answer Options ({qType === 'MCQ_MULTI' || qType === 'MULTI_SELECT' ? 'Select all correct options' : 'Click letter to mark correct'})
              </span>
              <div className="form-grid-2">
                {[
                  { key: 'A', val: optA, set: setOptA },
                  { key: 'B', val: optB, set: setOptB },
                  { key: 'C', val: optC, set: setOptC },
                  { key: 'D', val: optD, set: setOptD },
                ].map((o) => {
                  const isCorr = correctIds.includes(o.key);
                  return (
                    <div key={o.key} style={{ display: 'flex', gap: '6px', alignItems: 'center', minWidth: 0 }}>
                      <button
                        type="button"
                        className={`tool-btn ${isCorr ? 'success' : ''}`}
                        onClick={() => toggleCorrectId(o.key)}
                        style={{ minWidth: '44px', height: '36px', paddingInline: '6px', flexShrink: 0 }}
                      >
                        {o.key}{isCorr ? ' ✓' : ''}
                      </button>
                      <input
                        className="form-input"
                        style={{ flex: 1, minWidth: 0 }}
                        value={o.val}
                        onChange={(e) => o.set(e.target.value)}
                        placeholder={`Option ${o.key}`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Host Answer Key, Notes & Timer Behavior */}
            <div className="form-grid-2">
              <label className="form-field">
                <span className="form-label">Official Answer Display (Host Private)</span>
                <input
                  className="form-input"
                  value={officialKey}
                  onChange={(e) => setOfficialKey(e.target.value)}
                  placeholder="e.g. Option A: Fort Raigad (1674)"
                />
              </label>
              <label className="form-field">
                <span className="form-label">Host Notes / Trivia (Optional)</span>
                <input
                  className="form-input"
                  value={hostNotes}
                  onChange={(e) => setHostNotes(e.target.value)}
                  placeholder="Short trivia for the host..."
                />
              </label>
            </div>

            <div className="form-grid-2" style={{ alignItems: 'center' }}>
              <label className="form-field">
                <span className="form-label">Question Timer (seconds)</span>
                <input
                  type="number"
                  min={5}
                  max={300}
                  className="form-input"
                  value={qTimerSec}
                  onChange={(e) => setQTimerSec(Number(e.target.value))}
                />
              </label>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 600,
                  marginTop: '18px',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={qAutoStartTimer}
                  onChange={(e) => setQAutoStartTimer(e.target.checked)}
                />
                Auto-start timer when conductor opens this question
              </label>
            </div>

            {/* Phase E: Real Media Asset Upload for Visual/Audio/Video Questions */}
            <div className="form-field" style={{ borderTop: '1px solid var(--color-rule)', paddingTop: '10px' }}>
              <span className="form-label">Question Media Attachment (Optional — Image / Audio / Video, SHA-256 Stored)</span>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <label className="tool-btn" style={{ cursor: 'pointer' }}>
                  Upload Media File
                  <input
                    type="file"
                    accept="image/*,audio/*,video/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = async () => {
                        try {
                          const res = await fetch('/api/v1/assets/upload', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              filename: file.name,
                              mimeType: file.type,
                              base64Data: String(reader.result || ''),
                            }),
                          });
                          const data = await res.json();
                          if (!res.ok || !data.ok) {
                            showMsg('bad', data.error || 'Media upload failed.');
                            return;
                          }
                          setQMediaAssetId(data.assetId);
                          showMsg('ok', `Media stored (${data.assetId}${data.deduplicated ? ', deduplicated' : ''}).`);
                        } catch {
                          showMsg('bad', 'Backend server unreachable for media upload.');
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {qMediaAssetId && (
                  <>
                    <span className="status-pill ok">{qMediaAssetId}</span>
                    <button type="button" className="tool-btn danger" onClick={() => setQMediaAssetId('')}>
                      Remove Media
                    </button>
                  </>
                )}
              </div>
            </div>
          </form>
        </div>
        </fieldset>
      )}

      {/* SUB-TAB 2: TEAMS & QUIZ ENROLLMENT */}
      {subTab === 'TEAMS' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          {/* Target Quiz Selector Bar */}
          {quizzes.length > 0 && (
            <div className="panel-card" style={{ padding: '12px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
                  <span className="panel-title">Managing Quiz Enrollment:</span>
                  <select
                    className="form-select"
                    style={{ maxWidth: '380px' }}
                    aria-label="Select Quiz for Team Enrollment"
                    value={targetQuizId}
                    onChange={(e) => setSelectedEnrollQuizId(e.target.value)}
                  >
                    {quizzes.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.title} ({q.quizType}) — {q.teams.length} Teams
                      </option>
                    ))}
                  </select>
                  {targetQuizId === activeQuizId && <span className="status-pill ok">Active Quiz</span>}
                  {isTargetQuizCompleted && <span className="status-pill warn">Completed · Roster Locked</span>}
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="status-pill cool">{enrolledTeams.length} Enrolled</span>
                  <span className="status-pill">{masterTeams.length} In Master Directory</span>
                </div>
              </div>
            </div>
          )}

          <div className="analytics-grid-2" style={{ alignItems: 'start' }}>
            {/* Left Column: Register/Edit Form + Master Team Directory */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
              <form className="panel-card" onSubmit={handleSaveTeamForm} style={{ gap: '12px' }}>
                <div className="panel-card-header">
                  <span className="panel-title">
                    {editingTeamId
                      ? editingScope === 'QUIZ'
                        ? `Edit Team for This Quiz`
                        : `Edit Master Directory Team`
                      : 'Register New Team'}
                  </span>
                  {editingTeamId && (
                    <button type="button" className="tool-btn" onClick={resetTeamForm}>
                      Cancel
                    </button>
                  )}
                </div>
                <div className="form-grid-2">
                  <label className="form-field">
                    <span className="form-label">Team Name</span>
                    <input className="form-input" value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="e.g. तोरणा (Torna)" />
                  </label>
                  <label className="form-field">
                    <span className="form-label">Table Badge</span>
                    <input className="form-input" value={tableBadge} onChange={(e) => setTableBadge(e.target.value)} placeholder="e.g. Table 5" />
                  </label>
                </div>
                <label className="form-field">
                  <span className="form-label">School / Institution Name</span>
                  <input className="form-input" value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="e.g. Z.P. High School, Parbhani" />
                </label>
                <label className="form-field">
                  <span className="form-label">Student Members (comma-separated)</span>
                  <input className="form-input" value={membersCsv} onChange={(e) => setMembersCsv(e.target.value)} placeholder="Aarav Deshmukh, Diya Kulkarni" />
                </label>

                {/* Multiple POC Contacts (Teacher-in-Charge / Coordinator + Mobile Numbers) */}
                <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="form-label">POC Contacts (Teacher / Coordinator Name &amp; Mobile)</span>
                    <button
                      type="button"
                      className="tool-btn"
                      style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                      onClick={() =>
                        setTeamPocs((prev) => [
                          ...prev,
                          { id: `POC_${Date.now()}_${prev.length}`, name: '', role: 'Alternate POC', mobile: '' },
                        ])
                      }
                    >
                      + Add POC
                    </button>
                  </div>
                  {teamPocs.map((poc, idx) => (
                    <div key={poc.id} style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1.1fr auto', gap: '6px', alignItems: 'center' }}>
                      <input
                        className="form-input"
                        placeholder="POC Full Name"
                        value={poc.name}
                        onChange={(e) =>
                          setTeamPocs((prev) => prev.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p)))
                        }
                      />
                      <input
                        className="form-input"
                        placeholder="Role (e.g. Teacher)"
                        value={poc.role || ''}
                        onChange={(e) =>
                          setTeamPocs((prev) => prev.map((p, i) => (i === idx ? { ...p, role: e.target.value } : p)))
                        }
                      />
                      <input
                        className="form-input"
                        placeholder="Mobile (10 digits)"
                        value={poc.mobile}
                        onChange={(e) =>
                          setTeamPocs((prev) => prev.map((p, i) => (i === idx ? { ...p, mobile: e.target.value } : p)))
                        }
                      />
                      {teamPocs.length > 1 && (
                        <button
                          type="button"
                          className="tool-btn danger"
                          style={{ padding: '4px 8px' }}
                          onClick={() => setTeamPocs((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {!editingTeamId && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={autoEnrollOnCreate}
                      onChange={(e) => setAutoEnrollOnCreate(e.target.checked)}
                    />
                    <span>Enroll in "{targetQuiz?.title || eventTitle}" right away</span>
                  </label>
                )}

                {editingTeamId && editingScope === 'QUIZ' && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={alsoSyncToMaster}
                      onChange={(e) => setAlsoSyncToMaster(e.target.checked)}
                    />
                    <span>Also update this team in Master Directory (for future quizzes)</span>
                  </label>
                )}

                <button type="submit" className="tool-btn accent" style={{ alignSelf: 'flex-start' }}>
                  {editingTeamId
                    ? editingScope === 'QUIZ'
                      ? 'Save Quiz Roster Changes'
                      : 'Save Master Team'
                    : 'Add Team'}
                </button>
              </form>

              {/* Master Team Directory */}
              <div className="panel-card" style={{ gap: '10px' }}>
                <div className="panel-card-header">
                  <div>
                    <span className="panel-title">Master Team Directory ({masterTeams.length})</span>
                    <div className="panel-subtext">Reusable teams across all quizzes. Enroll or unenroll with 1 click.</div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="tool-btn"
                      disabled={isTargetQuizCompleted}
                      onClick={() => {
                        masterTeams.forEach((mt) => {
                          if (!enrolledTeams.some((et) => et.id === mt.id)) {
                            onEnrollTeamInQuiz?.(targetQuizId, mt);
                          }
                        });
                        showMsg('ok', `Enrolled all master teams into ${targetQuiz?.title || 'this quiz'}.`);
                      }}
                    >
                      Enroll All
                    </button>
                    <button type="button" className="tool-btn" onClick={() => setShowMasterDirectory((p) => !p)}>
                      {showMasterDirectory ? '▾ Hide' : '▸ Show'}
                    </button>
                  </div>
                </div>

                {showMasterDirectory && (
                  <>
                    <input
                      className="form-input"
                      value={directorySearch}
                      onChange={(e) => setDirectorySearch(e.target.value)}
                      placeholder="Search master teams by name or school..."
                    />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '360px', overflowY: 'auto' }}>
                      {masterTeams
                        .filter((mt) => {
                          const s = directorySearch.trim().toLowerCase();
                          if (!s) return true;
                          return mt.teamName.toLowerCase().includes(s) || mt.schoolName.toLowerCase().includes(s);
                        })
                        .map((mt) => {
                          const isEnrolled = enrolledTeams.some((et) => et.id === mt.id);
                          const quizCount = quizzes.filter((q) => q.teams.some((t) => t.id === mt.id)).length;
                          return (
                            <div
                              key={mt.id}
                              className="quiet-well"
                              style={{
                                padding: '8px 10px',
                                flexDirection: 'row',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '8px',
                                border: `1px solid ${isEnrolled ? 'var(--color-ok)' : 'var(--color-rule)'}`,
                                backgroundColor: isEnrolled ? 'var(--color-ok-soft)' : 'var(--color-paper)',
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>{mt.teamName}</div>
                                <div className="panel-subtext">
                                  {mt.schoolName} · {mt.members?.length ?? 1} members · In {quizCount} quiz(zes)
                                </div>
                                {(mt.pocs && mt.pocs.length > 0) || mt.contactTeacher ? (
                                  <div className="panel-subtext" style={{ fontSize: '0.7rem', color: 'var(--color-cool)' }}>
                                    POC:{' '}
                                    {mt.pocs && mt.pocs.length > 0
                                      ? mt.pocs.map((p) => `${p.name}${p.mobile ? ` (${p.mobile})` : ''}`).join(' · ')
                                      : `${mt.contactTeacher || ''}${mt.contactPhone ? ` (${mt.contactPhone})` : ''}`}
                                  </div>
                                ) : null}
                              </div>
                              <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                                {isEnrolled ? (
                                  <button
                                    type="button"
                                    className="tool-btn danger"
                                    disabled={isTargetQuizCompleted}
                                    style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                                    onClick={() => {
                                      onUnenrollTeamFromQuiz?.(targetQuizId, mt.id);
                                      showMsg('ok', `Unenrolled ${mt.teamName} from ${targetQuiz?.title || 'quiz'}.`);
                                    }}
                                  >
                                    Unenroll
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="tool-btn accent"
                                    disabled={isTargetQuizCompleted}
                                    style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                                    onClick={() => {
                                      onEnrollTeamInQuiz?.(targetQuizId, mt);
                                      showMsg('ok', `Enrolled ${mt.teamName} into ${targetQuiz?.title || 'quiz'}.`);
                                    }}
                                  >
                                    + Enroll
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="tool-btn"
                                  style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                                  onClick={() => {
                                    setEditingTeamId(mt.id);
                                    setEditingScope('MASTER');
                                    setTeamName(mt.teamName);
                                    setSchoolName(mt.schoolName);
                                    setTableBadge(mt.tableBadge ?? '');
                                    setMembersCsv((mt.members ?? []).map((m) => m.fullName).join(', '));
                                setTeamPocs(
                                  mt.pocs && mt.pocs.length > 0
                                    ? mt.pocs
                                    : mt.contactTeacher || mt.contactPhone
                                    ? [{ id: `POC_${mt.id}`, name: mt.contactTeacher || '', role: 'Teacher-in-Charge', mobile: mt.contactPhone || '' }]
                                    : [{ id: `POC_${Date.now()}`, name: '', role: 'Teacher-in-Charge', mobile: '' }]
                                );
                                  }}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="tool-btn danger"
                                  style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                                  onClick={() => {
                                    onDeleteMasterTeam?.(mt.id);
                                    showMsg('ok', `Removed ${mt.teamName} from Master Directory.`);
                                  }}
                                >
                                  Del
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Right Column: Enrolled Teams in Selected Quiz + Copy from Another Quiz */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
              <div className="panel-card" style={{ gap: '12px' }}>
                <div className="panel-card-header">
                  <div>
                    <span className="panel-title">Enrolled in "{targetQuiz?.title || eventTitle}" ({enrolledTeams.length})</span>
                    <div className="panel-subtext">
                      Edits here apply to this quiz only (member swaps, table badges) without affecting other quizzes.
                    </div>
                  </div>
                  <button type="button" className="tool-btn" disabled={isTargetQuizCompleted || enrolledTeams.length < 2} onClick={handleRandomizeDraw}>
                    Randomize Seating Draw
                  </button>
                </div>

                {/* Copy Teams from Another Quiz */}
                {quizzes.length > 1 && onCopyTeamsBetweenQuizzes && (
                  <div className="quiet-well" style={{ padding: '8px 10px', flexDirection: 'row', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="form-label" style={{ margin: 0 }}>Copy Roster From:</span>
                    <select
                      className="form-select"
                      style={{ flex: 1, minWidth: '160px', height: '32px' }}
                      value={copySourceQuizId}
                      onChange={(e) => setCopySourceQuizId(e.target.value)}
                    >
                      <option value="">Select another quiz...</option>
                      {quizzes
                        .filter((q) => q.id !== targetQuizId)
                        .map((q) => (
                          <option key={q.id} value={q.id}>
                            {q.title} ({q.teams.length} teams)
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      className="tool-btn"
                      disabled={isTargetQuizCompleted || !copySourceQuizId}
                      onClick={() => {
                        onCopyTeamsBetweenQuizzes(copySourceQuizId, targetQuizId, 'MERGE');
                        showMsg('ok', 'Added missing teams from selected quiz.');
                      }}
                    >
                      Add Missing
                    </button>
                    <button
                      type="button"
                      className="tool-btn"
                      disabled={isTargetQuizCompleted || !copySourceQuizId}
                      onClick={() => {
                        onCopyTeamsBetweenQuizzes(copySourceQuizId, targetQuizId, 'REPLACE');
                        showMsg('ok', 'Replaced roster with teams from selected quiz.');
                      }}
                    >
                      Replace Roster
                    </button>
                  </div>
                )}

                {enrolledTeams.length === 0 ? (
                  <div className="quiet-well" style={{ textAlign: 'center', padding: '24px' }}>
                    <div style={{ fontWeight: 600 }}>No teams enrolled in this quiz yet.</div>
                    <div className="panel-subtext">Click "+ Enroll" on any team in the Master Directory or register a new team.</div>
                  </div>
                ) : (
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th scope="col">Badge</th>
                          <th scope="col">Team & School</th>
                          <th scope="col">Members</th>
                          <th scope="col">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {enrolledTeams.map((t) => (
                          <tr key={t.id}>
                            <td className="num" style={{ fontWeight: 600 }}>{t.tableBadge}</td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{t.teamName}</div>
                              <div className="panel-subtext">{t.schoolName}</div>
                            </td>
                            <td style={{ fontSize: 'var(--text-xs)' }}>
                              {(t.members ?? []).map((m) => m.fullName).join(', ') || '—'}
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <button
                                  type="button"
                                  className="tool-btn"
                                  disabled={isTargetQuizCompleted}
                                  onClick={() => {
                                    setEditingTeamId(t.id);
                                    setEditingScope('QUIZ');
                                    setTeamName(t.teamName);
                                    setSchoolName(t.schoolName);
                                    setTableBadge(t.tableBadge ?? '');
                                    setMembersCsv((t.members ?? []).map((m) => m.fullName).join(', '));
                                  setTeamPocs(
                                    t.pocs && t.pocs.length > 0
                                      ? t.pocs
                                      : t.contactTeacher || t.contactPhone
                                      ? [{ id: `POC_${t.id}`, name: t.contactTeacher || '', role: 'Teacher-in-Charge', mobile: t.contactPhone || '' }]
                                      : [{ id: `POC_${Date.now()}`, name: '', role: 'Teacher-in-Charge', mobile: '' }]
                                  );
                                    setAlsoSyncToMaster(false);
                                  }}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="tool-btn danger"
                                  disabled={isTargetQuizCompleted}
                                  onClick={() => {
                                    if (onUnenrollTeamFromQuiz && targetQuizId) {
                                      onUnenrollTeamFromQuiz(targetQuizId, t.id);
                                    } else {
                                      onDeleteTeam(t.id);
                                    }
                                    showMsg('ok', `Unenrolled ${t.teamName} from this quiz.`);
                                  }}
                                >
                                  Unenroll
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Cross-Quiz Enrollment Matrix (Collapsible) */}
          {quizzes.length > 0 && masterTeams.length > 0 && (
            <div className="panel-card" style={{ gap: '10px' }}>
              <div className="panel-card-header">
                <div>
                  <span className="panel-title">Cross-Quiz Enrollment Matrix</span>
                  <div className="panel-subtext">Toggle which master teams participate in each quiz at a glance.</div>
                </div>
                <button type="button" className="tool-btn" onClick={() => setShowEnrollmentMatrix((p) => !p)}>
                  {showEnrollmentMatrix ? '▾ Hide Matrix' : '▸ Show Matrix'}
                </button>
              </div>
              {showEnrollmentMatrix && (
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Team (Master Directory)</th>
                        {quizzes.map((q) => (
                          <th key={q.id} scope="col" style={{ textAlign: 'center' }}>
                            <div>{q.title}</div>
                            <div className="panel-subtext">{q.teams.length} teams</div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {masterTeams.map((mt) => (
                        <tr key={mt.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{mt.teamName}</div>
                            <div className="panel-subtext">{mt.schoolName}</div>
                          </td>
                          {quizzes.map((q) => {
                            const enrolled = q.teams.some((t) => t.id === mt.id);
                            const qLocked = q.status === 'COMPLETED';
                            return (
                              <td key={q.id} style={{ textAlign: 'center' }}>
                                <input
                                  type="checkbox"
                                  disabled={qLocked}
                                  title={qLocked ? `${q.title} is Completed (locked)` : `Toggle ${mt.teamName} in ${q.title}`}
                                  aria-label={`Enroll ${mt.teamName} in ${q.title}`}
                                  checked={enrolled}
                                  onChange={() => {
                                    if (qLocked) return;
                                    if (enrolled) {
                                      onUnenrollTeamFromQuiz?.(q.id, mt.id);
                                    } else {
                                      onEnrollTeamInQuiz?.(q.id, mt);
                                    }
                                  }}
                                  style={{ width: '16px', height: '16px', cursor: qLocked ? 'not-allowed' : 'pointer' }}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: QUIZ BRANDING & ROUNDS */}
      {subTab === 'QUIZ_ROUNDS' && (
        <fieldset disabled={isActiveQuizCompleted} style={{ border: 'none', padding: 0, margin: 0, minWidth: 0, opacity: isActiveQuizCompleted ? 0.65 : 1 }}>
        <div className="analytics-grid-2" style={{ alignItems: 'start' }}>
          <form className="panel-card" onSubmit={handleSaveBranding} style={{ gap: '12px' }}>
            <span className="panel-title">Event & Organization Branding</span>
            <label className="form-field">
              <span className="form-label">Organization Name</span>
              <input className="form-input" value={orgInput} onChange={(e) => setOrgInput(e.target.value)} />
            </label>
            <label className="form-field">
              <span className="form-label">Event Title</span>
              <input className="form-input" value={eventInput} onChange={(e) => setEventInput(e.target.value)} />
            </label>
            <button type="submit" className="tool-btn accent" style={{ alignSelf: 'flex-start' }}>
              Save Branding
            </button>
          </form>

          <div className="panel-card" style={{ gap: '14px' }}>
            <form onSubmit={handleSaveRoundForm} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span className="panel-title">{editingRoundId ? 'Edit Round' : 'Add Competition Round'}</span>
              <div className="form-grid-2">
                <label className="form-field">
                  <span className="form-label">Title (Marathi)</span>
                  <input className="form-input" value={roundTitleMr} onChange={(e) => setRoundTitleMr(e.target.value)} placeholder="फेरी ३..." />
                </label>
                <label className="form-field">
                  <span className="form-label">Title (English)</span>
                  <input className="form-input" value={roundTitleEn} onChange={(e) => setRoundTitleEn(e.target.value)} placeholder="Round 3..." />
                </label>
              </div>
              <div className="form-grid-3">
                <label className="form-field">
                  <span className="form-label">Mode</span>
                  <select className="form-select" value={roundMode} onChange={(e) => setRoundMode(e.target.value as any)}>
                    <option value="PASS_BOUNCE">Pass / Bounce</option>
                    <option value="DIRECT_ONLY">Direct Only</option>
                    <option value="RAPID_FIRE">Rapid Fire</option>
                    <option value="BUZZER">Buzzer</option>
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-label">Timer (sec)</span>
                  <input type="number" className="form-input" min={5} max={300} value={roundTimerSec} onChange={(e) => setRoundTimerSec(Number(e.target.value))} />
                </label>
                <label className="form-field">
                  <span className="form-label">Direct / Pass Pts</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    <input type="number" className="form-input" value={directPts} onChange={(e) => setDirectPts(Number(e.target.value))} title="Direct pts" />
                    <input type="number" className="form-input" value={passPts} onChange={(e) => setPassPts(Number(e.target.value))} title="Pass pts" />
                  </div>
                </label>
              </div>
              {roundMode === 'BUZZER' && (
                <div className="quiet-well" style={{ padding: '8px 10px', gap: '8px' }}>
                  <div className="form-grid-2">
                    <label className="form-field">
                      <span className="form-label">Wrong Buzz Penalty (pts)</span>
                      <input type="number" className="form-input" min={0} max={50} value={buzzerPenaltyPts} onChange={(e) => setBuzzerPenaltyPts(Math.max(0, Number(e.target.value)))} />
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', cursor: 'pointer', alignSelf: 'end', paddingBottom: '8px' }}>
                      <input type="checkbox" checked={allowRebuzz} onChange={(e) => setAllowRebuzz(e.target.checked)} />
                      <span>Allow re-open buzzer after wrong answer</span>
                    </label>
                  </div>
                </div>
              )}
              <button type="submit" className="tool-btn accent" style={{ alignSelf: 'flex-start' }}>
                {editingRoundId ? 'Save Round' : 'Add Round'}
              </button>
            </form>

            <div style={{ borderTop: '1px solid var(--color-rule)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {rounds.map((r) => {
                const qMap = new Map(questions.map((q) => [q.id, q]));
                const audit = auditSubjectRoundRobin(r.questionIds ?? [], qMap, Math.max(1, teams.length));
                return (
                  <div key={r.id} className="quiet-well" style={{ gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                          Round {r.index}: {r.title.mr || r.title.en}
                        </div>
                        <div className="panel-subtext">
                          {r.mode} · {r.timerDurationSeconds ?? 30}s · {(r.questionIds ?? []).length} Qs
                          {r.mode === 'BUZZER' ? ` · Penalty -${(r.buzzerWrongPenaltyHalfPoints ?? 0) / 2} pts` : ''}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span className={`status-pill ${audit.isBalanced ? 'ok' : 'warn'}`} title={audit.warnings.join(' ')}>
                          {audit.isBalanced ? `Subject Fair (${audit.completeCycles} cycles)` : 'Subject Mix Unbalanced'}
                        </span>
                        {!audit.isBalanced && (r.questionIds ?? []).length >= teams.length && (
                          <button
                            type="button"
                            className="tool-btn"
                            onClick={() => {
                              const reordered = autoOrderBySubjectCycles(r.questionIds ?? [], qMap, Math.max(1, teams.length));
                              onSaveRound({ ...r, questionIds: reordered });
                              showMsg('ok', `Auto-ordered Round ${r.index} into balanced ${teams.length}-team subject cycles.`);
                            }}
                          >
                            Auto-Order Subjects
                          </button>
                        )}
                        <button
                          type="button"
                          className="tool-btn"
                          onClick={() => {
                            setEditingRoundId(r.id);
                            setRoundTitleMr(r.title.mr ?? '');
                            setRoundTitleEn(r.title.en ?? '');
                            setRoundMode(r.mode);
                            setRoundTimerSec(r.timerDurationSeconds ?? 30);
                            setBuzzerPenaltyPts((r.buzzerWrongPenaltyHalfPoints ?? 10) / 2);
                            setAllowRebuzz(r.allowRebuzzOnWrong ?? true);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="tool-btn danger"
                          disabled={rounds.length <= 1}
                          onClick={() => onDeleteRound(r.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    {audit.warnings.length > 0 && (
                      <div className="panel-subtext" style={{ color: 'var(--color-warn)', fontSize: '0.72rem' }}>
                        {audit.warnings[0]}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </fieldset>
      )}

      {/* SUB-TAB 4: SELECTIVE EXPORT, EXCEL IMPORT & DEDUPLICATION STUDIO */}
      {subTab === 'IMPORT_BUNDLE' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <div className="analytics-grid-2" style={{ alignItems: 'start' }}>
            {/* Left: Selective Export Studio */}
            <div className="panel-card" style={{ gap: '12px' }}>
              <div className="panel-card-header">
                <span className="panel-title">Selective Export Studio</span>
                <span className="status-pill ok">Offline .xlsx / .csv / .json</span>
              </div>
              <span className="panel-subtext">
                Pick exact entities and export format. Export Questions-Only as Excel (.xlsx) for teacher review and re-import.
              </span>

              <div className="quiet-well" style={{ gap: '8px', padding: '10px 12px' }}>
                <span className="form-label">Select Entities to Export</span>
                <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={exportQuestions} onChange={(e) => setExportQuestions(e.target.checked)} />
                    <span>Questions ({questions.length})</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={exportTeams} onChange={(e) => setExportTeams(e.target.checked)} />
                    <span>Teams ({teams.length})</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={exportRounds} onChange={(e) => setExportRounds(e.target.checked)} />
                    <span>Rounds ({rounds.length})</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={exportScores} onChange={(e) => setExportScores(e.target.checked)} />
                    <span>Live Scores</span>
                  </label>
                </div>

                <label className="form-field" style={{ marginTop: '4px' }}>
                  <span className="form-label">Export Format</span>
                  <select className="form-select" value={exportFormat} onChange={(e) => setExportFormat(e.target.value as any)}>
                    <option value="XLSX">Excel Workbook (.xlsx) — Best for Teachers</option>
                    <option value="CSV">CSV UTF-8 with BOM (.csv) — Marathi/Hindi Safe</option>
                    <option value="JSON">Quiz Bundle Backup (.quizbundle.json) — Lossless</option>
                  </select>
                </label>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="tool-btn accent"
                  onClick={() => {
                    if (!exportQuestions && !exportTeams && !exportRounds) {
                      showMsg('bad', 'Select at least one entity to export.');
                      return;
                    }
                    const stamp = new Date().toISOString().slice(0, 10);
                    if (exportFormat === 'XLSX') {
                      const buf = buildExcelWorkbookBuffer({
                        questions: exportQuestions ? questions : undefined,
                        teams: exportTeams ? teams : undefined,
                        rounds: exportRounds ? rounds : undefined,
                        teamScores: exportScores ? teamScores : undefined,
                      });
                      const blob = new Blob([buf.buffer as ArrayBuffer], {
                        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `prashnamanjusha-export-${stamp}.xlsx`;
                      a.click();
                      URL.revokeObjectURL(url);
                      showMsg('ok', 'Exported selected entities as Excel (.xlsx).');
                    } else if (exportFormat === 'CSV') {
                      const header = 'ID,Type,Subject,Difficulty,Prompt_MR,Prompt_EN,OptA,OptB,OptC,OptD,CorrectKeys,AnswerKey\n';
                      const rows = questions
                        .map((q) =>
                          [
                            q.id,
                            q.typeId,
                            `"${(q.subjectTag ?? '').replace(/"/g, '""')}"`,
                            q.difficulty ?? 'MEDIUM',
                            `"${(q.prompt.mr ?? '').replace(/"/g, '""')}"`,
                            `"${(q.prompt.en ?? '').replace(/"/g, '""')}"`,
                            `"${(q.options?.[0]?.label.mr ?? '').replace(/"/g, '""')}"`,
                            `"${(q.options?.[1]?.label.mr ?? '').replace(/"/g, '""')}"`,
                            `"${(q.options?.[2]?.label.mr ?? '').replace(/"/g, '""')}"`,
                            `"${(q.options?.[3]?.label.mr ?? '').replace(/"/g, '""')}"`,
                            (q.secretPayload.correctOptionIds ?? []).join('|'),
                            `"${(q.secretPayload.officialAnswerDisplay?.mr ?? '').replace(/"/g, '""')}"`,
                          ].join(',')
                        )
                        .join('\n');
                      const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `prashnamanjusha-questions-${stamp}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                      showMsg('ok', 'Exported questions as UTF-8 BOM CSV.');
                    } else {
                      handleExportBundle();
                    }
                  }}
                >
                  Export Selected ({exportFormat})
                </button>
                <button
                  type="button"
                  className="tool-btn"
                  onClick={() => {
                    const buf = buildExcelWorkbookBuffer({ questions: [] });
                    const blob = new Blob([buf.buffer as ArrayBuffer], {
                      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'prashnamanjusha-questions-template.xlsx';
                    a.click();
                    URL.revokeObjectURL(url);
                    showMsg('ok', 'Downloaded blank Excel (.xlsx) question template.');
                  }}
                >
                  Download Excel Template (.xlsx)
                </button>
              </div>
            </div>

            {/* Right: Excel / CSV / Bundle Importer with Deduplication */}
            <div className="panel-card" style={{ gap: '12px' }}>
              <div className="panel-card-header">
                <span className="panel-title">Import Questions & Quiz Bundles (With Deduplication)</span>
              </div>
              <span className="panel-subtext">
                Upload an Excel (.xlsx/.xls) file to detect duplicates before importing, or paste/upload CSV or a full `.quizbundle.json`.
              </span>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <label className="tool-btn accent" style={{ cursor: isActiveQuizCompleted ? 'not-allowed' : 'pointer' }}>
                  + Import Excel (.xlsx / .xls)
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    disabled={isActiveQuizCompleted}
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        try {
                          const res = parseExcelQuestionsBuffer(reader.result as ArrayBuffer, questions);
                          setDedupeCandidates(res.candidates);
                          setDedupeErrors(res.errors);
                          setDedupeModalOpen(true);
                        } catch {
                          showMsg('bad', 'Could not read Excel workbook. Use the downloadable .xlsx template.');
                        }
                      };
                      reader.readAsArrayBuffer(file);
                      e.target.value = '';
                    }}
                  />
                </label>

                <label className="tool-btn" style={{ cursor: isActiveQuizCompleted ? 'not-allowed' : 'pointer' }}>
                  Import Quiz Bundle (.json)
                  <input type="file" accept=".json,.quizbundle" disabled={isActiveQuizCompleted} onChange={handleImportBundleFile} style={{ display: 'none' }} />
                </label>

                <button type="button" className="tool-btn" onClick={handleDownloadSampleCsv}>
                  Sample CSV
                </button>
                <label className="tool-btn" style={{ cursor: isActiveQuizCompleted ? 'not-allowed' : 'pointer' }}>
                  Upload CSV
                  <input type="file" accept=".csv,.tsv,.txt" disabled={isActiveQuizCompleted} onChange={handleUploadCsvFile} style={{ display: 'none' }} />
                </label>
              </div>

              <textarea
                className="form-textarea"
                rows={4}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                style={{ fontFamily: 'var(--font-outlier)', fontSize: '0.76rem' }}
              />
              <div style={{ display: 'flex', gap: 'var(--space-xs)' }}>
                <button type="button" className="tool-btn" onClick={handleParseCsv}>
                  Validate CSV
                </button>
                <button
                  type="button"
                  className="tool-btn accent"
                  disabled={isActiveQuizCompleted || !parsedPreview.some((p) => p.valid)}
                  onClick={() => {
                    const valid = parsedPreview
                      .filter((p) => p.valid && p.record)
                      .map((p) => ({ rowNumber: p.line, record: p.record! }));
                    const cands = classifyQuestionDuplicates(valid, questions);
                    setDedupeCandidates(cands);
                    setDedupeErrors(
                      parsedPreview
                        .filter((p) => !p.valid)
                        .map((p) => ({ rowNumber: p.line, message: p.error || 'Invalid row' }))
                    );
                    setDedupeModalOpen(true);
                  }}
                >
                  Review & Deduplicate CSV ({parsedPreview.filter((p) => p.valid).length})
                </button>
              </div>
            </div>
          </div>

          {/* Deduplication Review Modal */}
          <ModalDialog
            isOpen={dedupeModalOpen}
            onClose={() => setDedupeModalOpen(false)}
            title="Import Deduplication Review"
            headerMeta={
              <>
                <span className="status-pill ok">{dedupeCandidates.filter((c) => c.matchKind === 'NEW').length} New</span>
                <span className="status-pill warn">
                  {dedupeCandidates.filter((c) => c.matchKind !== 'NEW').length} Duplicate(s)
                </span>
                {dedupeErrors.length > 0 && <span className="status-pill bad">{dedupeErrors.length} Errors</span>}
              </>
            }
            footer={
              <>
                <button
                  type="button"
                  className="tool-btn"
                  onClick={() =>
                    setDedupeCandidates((prev) =>
                      prev.map((c) => (c.matchKind === 'NEW' ? c : { ...c, resolution: 'SKIP' as DuplicateResolution }))
                    )
                  }
                >
                  Skip All Duplicates
                </button>
                <button
                  type="button"
                  className="tool-btn"
                  onClick={() =>
                    setDedupeCandidates((prev) =>
                      prev.map((c) => (c.matchKind === 'NEW' ? c : { ...c, resolution: 'OVERWRITE' as DuplicateResolution }))
                    )
                  }
                >
                  Overwrite All
                </button>
                <button
                  type="button"
                  className="tool-btn accent"
                  disabled={dedupeCandidates.length === 0}
                  onClick={() => {
                    const res = applyDeduplicatedImport(questions, dedupeCandidates);
                    if (onReplaceAllQuestions) {
                      onReplaceAllQuestions(res.nextQuestions);
                    } else {
                      onBulkImportQuestions(res.nextQuestions.slice(questions.length));
                    }
                    setDedupeModalOpen(false);
                    setParsedPreview([]);
                    showMsg(
                      'ok',
                      `Import complete: ${res.added} added, ${res.overwritten} overwritten, ${res.skipped} duplicate(s) skipped.`
                    );
                  }}
                >
                  Commit Import
                </button>
              </>
            }
          >
            {dedupeErrors.length > 0 && (
              <div className="quiet-well" style={{ borderColor: 'var(--color-bad)', backgroundColor: 'var(--color-bad-soft)', padding: '8px 10px', fontSize: 'var(--text-xs)' }}>
                {dedupeErrors.map((err, i) => (
                  <div key={i}>Row {err.rowNumber}: {err.message}</div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
              {dedupeCandidates.map((c, idx) => (
                <div
                  key={`${c.rowNumber}_${idx}`}
                  className="quiet-well"
                  style={{
                    border: `1px solid ${c.matchKind === 'NEW' ? 'var(--color-ok)' : 'var(--color-warn)'}`,
                    padding: '8px 10px',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="num" style={{ fontSize: 'var(--text-xs)', fontWeight: 700 }}>
                      Row {c.rowNumber} ·{' '}
                      {c.matchKind === 'NEW'
                        ? 'New Question'
                        : c.matchKind === 'EXACT_ID'
                        ? 'Exact ID Match'
                        : c.matchKind === 'EXACT_PROMPT'
                        ? 'Exact Prompt Duplicate'
                        : `Similar Prompt (${Math.round(c.similarity * 100)}%)`}
                    </span>
                    {c.matchKind !== 'NEW' && (
                      <div className="segmented-group">
                        {(['SKIP', 'OVERWRITE', 'KEEP_BOTH'] as const).map((resMode) => (
                          <button
                            key={resMode}
                            type="button"
                            className={`segmented-btn ${c.resolution === resMode ? 'active' : ''}`}
                            onClick={() =>
                              setDedupeCandidates((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, resolution: resMode } : item))
                              )
                            }
                          >
                            {resMode === 'SKIP' ? 'Skip' : resMode === 'OVERWRITE' ? 'Overwrite' : 'Keep Both'}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)' }}>
                    <strong>Incoming:</strong> {c.incoming.prompt.mr || c.incoming.prompt.en}
                  </div>
                  {c.existingMatch && (
                    <div className="panel-subtext" style={{ fontSize: '0.72rem' }}>
                      <strong>Existing ({c.existingMatch.id}):</strong> {c.existingMatch.prompt.mr || c.existingMatch.prompt.en}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </ModalDialog>
        </div>
      )}
    </div>
  );
};
