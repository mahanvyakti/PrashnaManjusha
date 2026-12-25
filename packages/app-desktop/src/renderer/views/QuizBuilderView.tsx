import React, { useEffect, useMemo, useState } from 'react';
import type {
  ConductorLayoutMode,
  MatchConfig,
  QuestionRecord,
  QuizFixtureSlot,
  QuizStageBranding,
  RoundConfig,
  StageTemplateConfig,
  SubroundConfig,
  TeamPocContact,
  TeamRecord,
} from '@quiz/contracts';
import { BUILT_IN_STAGE_TEMPLATES, ModalDialog, getQuestionTypeMeta } from '@quiz/ui-kit';
import type {
  QuizLifecycleStatus,
  QuizOfficialRecord,
  QuizPrizeDetails,
  StoredQuizRecord,
} from './QuizzesHubView';
import {
  formatFixtureTeamLabel,
  generateFixtureSlots,
  materializeQuizTeamsFromFixtures,
} from '../../domain/FixtureSlotService';
import {
  advanceRoundWinnersToNextRound,
  autoPartitionMatchQuestionsIntoSubrounds,
  buildDefaultSeatMap,
  buildMatchesForRounds,
  canRunPreQuizBracketDraw,
  computeMatchQuestionTurnAssignments,
  createStandardSubroundPresets,
  distributeQuestionsEvenlyAcrossMatches,
  getMatchSubroundBuckets,
  hasExplicitSubrounds,
  isQuestionBuzzerInMatch,
  moveSlotBetweenRoundMatches,
  refreshDownstreamSeedSources,
  resolveSlotDisplayLabel,
  roundHasAnyBuzzerQuestion,
  syncMatchQuestionOrderFromSubrounds,
  validateQuizMatchIntegrity,
} from '../../domain/MatchStructureEngine';
import { auditSubjectRoundRobin, autoOrderBySubjectCycles } from '../../domain/SubjectFairnessPlanner';
import { TournamentBracketCanvas } from './TournamentBracketCanvas';
import { QuizMindmapCanvas } from './QuizMindmapCanvas';
import { QuizGraphVisualizer } from './QuizGraphVisualizer';
import { RiskConfirmDialog, type RiskConfirmSpec } from '../components/RiskConfirmDialog';

export type QuizBuilderTab = 'OVERVIEW' | 'STRUCTURE' | 'QUESTIONS' | 'FIXTURES';

export interface QuizBuilderViewProps {
  quizzes: StoredQuizRecord[];
  activeQuizId: string;
  initialTab?: QuizBuilderTab;
  masterTeams: TeamRecord[];
  questionLibrary: QuestionRecord[];
  customStageTemplates: StageTemplateConfig[];
  onSelectQuiz: (quizId: string) => void;
  onCreateQuiz: (params: {
    title: string;
    organizationName: string;
    year: number;
    eventStartDate?: string;
    eventEndDate?: string;
    venue?: string;
    officials?: QuizOfficialRecord[];
    prizeDetails?: QuizPrizeDetails;
    quizType: 'LIVE' | 'PRACTICE';
    status: QuizLifecycleStatus;
    fixtureCount: number;
    stageTemplateId: string;
    cloneFromQuizId?: string;
  }) => void;
  onUpdateQuizRecord: (updated: StoredQuizRecord) => void;
  onDuplicateQuiz: (quizId: string) => void;
  onDeleteQuiz: (quizId: string) => void;
  onOpenLiveConductor: (quizId: string) => void;
  onOpenLiveBracketDraw?: (quizId: string) => void;
  onUpsertMasterTeam: (team: TeamRecord) => void;
}

const STATUS_META: Record<QuizLifecycleStatus, { label: string; pillClass: string }> = {
  OPEN: { label: 'Open', pillClass: 'cool' },
  LIVE: { label: 'Live', pillClass: 'ok' },
  PAUSED: { label: 'Paused', pillClass: 'warn' },
  COMPLETED: { label: 'Completed', pillClass: '' },
};

const SOUND_CUES_LIST = [
  { id: 'round_intro', label: 'Round Intro' },
  { id: 'question_display', label: 'Question Display' },
  { id: 'drumroll', label: 'Suspense Bed' },
  { id: 'option_lock', label: 'Option Lock' },
  { id: 'timer_tick', label: 'Clock Tick' },
  { id: 'time_up', label: 'Time Up' },
  { id: 'correct_answer', label: 'Correct Answer' },
  { id: 'wrong_answer', label: 'Wrong Answer' },
  { id: 'rapid_fire_start', label: 'Fastest Finger / Rapid Fire' },
  { id: 'round_end', label: 'Round End' },
  { id: 'podium_fanfare', label: 'Winning Song' },
];

export const QuizBuilderView: React.FC<QuizBuilderViewProps> = ({
  quizzes,
  activeQuizId,
  initialTab = 'OVERVIEW',
  masterTeams,
  questionLibrary,
  customStageTemplates,
  onSelectQuiz,
  onCreateQuiz,
  onUpdateQuizRecord,
  onDuplicateQuiz,
  onDeleteQuiz,
  onOpenLiveConductor,
  onOpenLiveBracketDraw,
  onUpsertMasterTeam,
}) => {
  const [selectedQuizId, setSelectedQuizId] = useState<string>(activeQuizId || quizzes[0]?.id || '');
  const [builderTab, setBuilderTab] = useState<QuizBuilderTab>(initialTab);
  const [showQuizzesList, setShowQuizzesList] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [confirmSpec, setConfirmSpec] = useState<RiskConfirmSpec | null>(null);
  const [saveState, setSaveState] = useState<{ status: 'IDLE' | 'SAVING' | 'SAVED'; timeLabel: string }>({
    status: 'IDLE',
    timeLabel: '',
  });

  // Uploaded Local Assets for Drag-Drop / File Picker Branding
  const [savedAssets, setSavedAssets] = useState<Array<{ id: string; filename: string; url: string }>>([
    { id: 'builtin-emblem', filename: 'BVM School Emblem', url: '/assets/bvm-emblem.jpg' },
    { id: 'builtin-president', filename: 'Late Dr. Pandurang Navandar', url: '/assets/bvm-president.jpg' },
  ]);
  const [uploadingSlot, setUploadingSlot] = useState<'LOGO' | 'PORTRAIT' | null>(null);

  useEffect(() => {
    if (activeQuizId) setSelectedQuizId(activeQuizId);
  }, [activeQuizId]);

  useEffect(() => {
    setBuilderTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    fetch('/api/v1/assets')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok && Array.isArray(data.assets)) {
          const uploaded = data.assets.map((a: any) => ({
            id: a.id || a.filename,
            filename: a.filename || a.name || a.url,
            url: a.url,
          }));
          setSavedAssets((prev) => {
            const seen = new Set(prev.map((x) => x.url));
            return [...prev, ...uploaded.filter((u: any) => u.url && !seen.has(u.url))];
          });
        }
      })
      .catch(() => {});
  }, []);

  // Create New Quiz Modal State (Dates, Venue, Officials, Prizes)
  const [newTitle, setNewTitle] = useState('');
  const [newOrg, setNewOrg] = useState('बाल विद्यामंदिर शिक्षण संस्था, परभणी');
  const [newYear, setNewYear] = useState(2026);
  const [newStartDate, setNewStartDate] = useState('');
  const [newEndDate, setNewEndDate] = useState('');
  const [newVenue, setNewVenue] = useState('School Auditorium');
  const [newOfficials, setNewOfficials] = useState<QuizOfficialRecord[]>([
    { id: 'OFF_1', name: '', role: 'Quiz Master / Conductor' },
    { id: 'OFF_2', name: '', role: 'Score Keeper' },
  ]);
  const [newPrizeFirst, setNewPrizeFirst] = useState('Rolling Trophy + Gold Medals');
  const [newPrizeSecond, setNewPrizeSecond] = useState('Silver Medals + Certificates');
  const [newPrizeThird, setNewPrizeThird] = useState('Bronze Medals + Certificates');
  const [newPrizeConsolation, setNewPrizeConsolation] = useState('Participation Certificates');
  const [newType, setNewType] = useState<'LIVE' | 'PRACTICE'>('LIVE');
  const [newFixtureCount, setNewFixtureCount] = useState(6);
  const [newTemplateId, setNewTemplateId] = useState('tpl-kbc-classic');
  const [newCloneId, setNewCloneId] = useState('');

  // Tab 2: Round Sequence & Bracket State
  const [editingRoundId, setEditingRoundId] = useState<string | null>(null);
  const [draggedRoundIdx, setDraggedRoundIdx] = useState<number | null>(null);
  const [dropRoundIdx, setDropRoundIdx] = useState<number | null>(null);
  const [teamsPerHeat, setTeamsPerHeat] = useState(4);
  const [advancePerHeat, setAdvancePerHeat] = useState(2);

  // Tab 3: Round & Match Questions View Mode (Simple List | Split Picker | Mindmap Canvas | Graph View)
  const [questionsViewMode, setQuestionsViewMode] = useState<'SIMPLE' | 'SPLIT' | 'MINDMAP' | 'GRAPH'>('SIMPLE');
  const [showQuickAddDrawer, setShowQuickAddDrawer] = useState(false);
  const [activeRoundIdForQs, setActiveRoundIdForQs] = useState<string>('');
  const [activeMatchIdForQs, setActiveMatchIdForQs] = useState<string>('');
  const [activeSubroundIdForQs, setActiveSubroundIdForQs] = useState<string>('ALL');
  const [qPickerSearch, setQPickerSearch] = useState('');
  const [qPickerSubject, setQPickerSubject] = useState('ALL');
  const [qPickerOnlyUnused, setQPickerOnlyUnused] = useState(false);
  const [draggedQIdx, setDraggedQIdx] = useState<number | null>(null);

  // Tab 4: Fixtures Drag-Drop & Quick Team Registration
  const [draggedTeamIdForSlot, setDraggedTeamIdForSlot] = useState<string | null>(null);
  const [dropSlotId, setDropSlotId] = useState<string | null>(null);
  const [teamPoolSearch, setTeamPoolSearch] = useState('');
  const [showQuickTeamForm, setShowQuickTeamForm] = useState(false);
  const [qtName, setQtName] = useState('');
  const [qtSchool, setQtSchool] = useState('');
  const [qtMembers, setQtMembers] = useState('');
  const [qtPocName, setQtPocName] = useState('');
  const [qtPocRole, setQtPocRole] = useState('Teacher-in-Charge');
  const [qtPocMobile, setQtPocMobile] = useState('');
  const [qtMapToSlotId, setQtMapToSlotId] = useState('');

  const allTemplates = useMemo(
    () => [...BUILT_IN_STAGE_TEMPLATES, ...customStageTemplates],
    [customStageTemplates]
  );

  const selectedQuiz =
    quizzes.find((q) => q.id === selectedQuizId) || quizzes.find((q) => q.id === activeQuizId) || quizzes[0];
  const isCompleted = (selectedQuiz?.status || 'OPEN') === 'COMPLETED';

  // Ensure fixture slots always exist
  const effectiveFixtures: QuizFixtureSlot[] = useMemo(() => {
    if (!selectedQuiz) return [];
    if (selectedQuiz.fixtureSlots && selectedQuiz.fixtureSlots.length > 0) {
      return selectedQuiz.fixtureSlots;
    }
    const baseCount = Math.max(4, selectedQuiz.teams.length || 4);
    const slots = generateFixtureSlots(baseCount);
    selectedQuiz.teams.forEach((t, idx) => {
      if (slots[idx]) {
        slots[idx].mappedTeamId = t.id;
        slots[idx].tableBadge = t.tableBadge || `Table ${idx + 1}`;
      }
    });
    return slots;
  }, [selectedQuiz]);

  const masterTeamById = useMemo(() => {
    const map = new Map<string, TeamRecord>();
    for (const t of masterTeams) map.set(t.id, t);
    if (selectedQuiz) {
      for (const t of selectedQuiz.teams) {
        if (!map.has(t.id)) map.set(t.id, t);
      }
    }
    return map;
  }, [masterTeams, selectedQuiz]);

  const guardWarnings = useMemo(() => {
    if (!selectedQuiz) return [];
    return validateQuizMatchIntegrity({
      rounds: selectedQuiz.rounds,
      fixtureSlots: effectiveFixtures,
    });
  }, [selectedQuiz, effectiveFixtures]);

  const mutateQuiz = (updater: (q: StoredQuizRecord) => StoredQuizRecord) => {
    if (!selectedQuiz) return;
    setSaveState({ status: 'SAVING', timeLabel: '' });
    const next = updater(selectedQuiz);
    onUpdateQuizRecord({ ...next, updatedAtIso: new Date().toISOString() });
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setTimeout(() => setSaveState({ status: 'SAVED', timeLabel: nowTime }), 180);
  };

  const applyFixtureSlotsUpdate = (nextSlots: QuizFixtureSlot[]) => {
    mutateQuiz((qz) => {
      const prevSlots = qz.fixtureSlots || [];
      const nextTeams = materializeQuizTeamsFromFixtures(nextSlots, masterTeams, qz.teams);

      // P1-9: Migrate teamScores keys if any slot's mappedTeamId changed!
      const nextScores = { ...(qz.teamScores || {}) };
      for (const ns of nextSlots) {
        const ps = prevSlots.find((s) => s.slotId === ns.slotId);
        if (ps && ps.mappedTeamId !== ns.mappedTeamId) {
          const oldKey = ps.mappedTeamId || ps.slotId;
          const newKey = ns.mappedTeamId || ns.slotId;
          if (oldKey !== newKey && typeof nextScores[oldKey] === 'number') {
            nextScores[newKey] = nextScores[oldKey];
            delete nextScores[oldKey];
          }
        }
      }

      // P0-9: Reconcile rounds[].matches[] when fixture slot IDs are added or removed!
      const nextSlotIds = new Set(nextSlots.map((s) => s.slotId));
      let nextRounds = qz.rounds;
      const prevIdsStr = prevSlots.map((s) => s.slotId).join(',');
      const nextIdsStr = nextSlots.map((s) => s.slotId).join(',');
      if (prevIdsStr !== nextIdsStr && qz.rounds.length > 0) {
        nextRounds = qz.rounds.map((r, rIdx) => {
          if (!r.matches || r.matches.length === 0) return r;
          // 1. Prune deleted slot IDs from every match
          let matches = r.matches.map((m) => {
            const filtered = m.participantSlotIds.filter((sid) => nextSlotIds.has(sid));
            const cleanedScores: Record<string, number> = {};
            filtered.forEach((sid) => {
              cleanedScores[sid] = m.scoresBySlot?.[sid] ?? 0;
            });
            return {
              ...m,
              participantSlotIds: filtered,
              seatMapBySlot: buildDefaultSeatMap(filtered, m.seatMapBySlot),
              scoresBySlot: cleanedScores,
            };
          });
          // 2. Append newly added slot IDs into Round 1's smallest match(es)
          if (rIdx === 0) {
            const assignedInR1 = new Set(matches.flatMap((m) => m.participantSlotIds));
            const addedSlots = nextSlots.map((s) => s.slotId).filter((sid) => !assignedInR1.has(sid));
            for (const sid of addedSlots) {
              let minIdx = 0;
              for (let i = 1; i < matches.length; i++) {
                if (matches[i].participantSlotIds.length < matches[minIdx].participantSlotIds.length) {
                  minIdx = i;
                }
              }
              const target = matches[minIdx];
              const updatedIds = [...target.participantSlotIds, sid];
              matches[minIdx] = {
                ...target,
                participantSlotIds: updatedIds,
                seatMapBySlot: buildDefaultSeatMap(updatedIds, target.seatMapBySlot),
                scoresBySlot: { ...target.scoresBySlot, [sid]: 0 },
              };
            }
          }
          return { ...r, matches };
        });
      }

      return { ...qz, fixtureSlots: nextSlots, teams: nextTeams, teamScores: nextScores, rounds: nextRounds };
    });
  };

  // Drag-Drop / File Picker Local Asset Upload Handler (School Emblem & President Portrait)
  const uploadBrandingImage = async (file: File, target: 'LOGO' | 'PORTRAIT') => {
    if (!selectedQuiz || isCompleted) return;
    setUploadingSlot(target);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      let finalUrl = dataUrl;
      try {
        const res = await fetch('/api/v1/assets/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            mimeType: file.type || 'image/png',
            dataBase64: base64,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ok && data.url) {
            finalUrl = data.url;
            setSavedAssets((prev) =>
              prev.some((x) => x.url === finalUrl)
                ? prev
                : [{ id: data.id || file.name, filename: file.name, url: finalUrl }, ...prev]
            );
          }
        }
      } catch {
        // Fallback to local data URL if offline
      }
      mutateQuiz((qz) => ({
        ...qz,
        stageBranding: {
          ...(qz.stageBranding || {}),
          ...(target === 'LOGO' ? { schoolLogoUrl: finalUrl } : { presidentPortraitUrl: finalUrl }),
        } as QuizStageBranding,
      }));
      setFeedback({ kind: 'ok', text: `Uploaded ${target === 'LOGO' ? 'School Emblem' : 'President Portrait'} (${file.name}).` });
    } catch (err: any) {
      setFeedback({ kind: 'bad', text: err?.message || 'Image upload failed.' });
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newOrg.trim()) {
      setFeedback({ kind: 'bad', text: 'Quiz Title and Institution Name are required.' });
      return;
    }
    const cleanOfficials = newOfficials
      .map((o, i) => ({ id: o.id || `OFF_${Date.now()}_${i}`, name: o.name.trim(), role: o.role.trim() || 'Official' }))
      .filter((o) => o.name);
    onCreateQuiz({
      title: newTitle.trim(),
      organizationName: newOrg.trim(),
      year: newYear,
      eventStartDate: newStartDate || undefined,
      eventEndDate: newEndDate || undefined,
      venue: newVenue.trim() || undefined,
      officials: cleanOfficials,
      prizeDetails: {
        first: newPrizeFirst.trim() || undefined,
        second: newPrizeSecond.trim() || undefined,
        third: newPrizeThird.trim() || undefined,
        consolation: newPrizeConsolation.trim() || undefined,
      },
      quizType: newType,
      status: 'OPEN',
      fixtureCount: newFixtureCount,
      stageTemplateId: newTemplateId,
      cloneFromQuizId: newCloneId || undefined,
    });
    setShowCreateModal(false);
    setNewTitle('');
    setFeedback({ kind: 'ok', text: `Created quiz "${newTitle.trim()}" with ${newFixtureCount} fixture slots.` });
  };

  // Round & Match Question Ordering helpers (Match-Native)
  const activeRoundForQs =
    selectedQuiz?.rounds.find((r) => r.id === activeRoundIdForQs) || selectedQuiz?.rounds[0];
  const activeMatchForQs =
    activeRoundForQs?.matches?.find((m) => m.id === activeMatchIdForQs) || activeRoundForQs?.matches?.[0];

  const resolveSlotLabel = (slotId: string): string =>
    resolveSlotDisplayLabel(slotId, effectiveFixtures, selectedQuiz?.teams || [], masterTeams);

  const questionById = useMemo(() => {
    const map = new Map<string, QuestionRecord>();
    for (const q of questionLibrary) map.set(q.id, q);
    if (selectedQuiz) {
      for (const q of selectedQuiz.questions) {
        if (!map.has(q.id)) map.set(q.id, q);
      }
    }
    return map;
  }, [questionLibrary, selectedQuiz]);

  const roundAssignedMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!selectedQuiz) return map;
    for (const r of selectedQuiz.rounds) {
      for (const qid of r.questionIds || []) map.set(qid, r.index);
    }
    return map;
  }, [selectedQuiz]);

  const uniqueLibSubjects = useMemo(
    () => Array.from(new Set(questionLibrary.map((q) => q.subjectTag || 'General'))).sort(),
    [questionLibrary]
  );

  const pickerQuestions = useMemo(() => {
    const qLower = qPickerSearch.trim().toLowerCase();
    return questionLibrary.filter((q) => {
      if (qPickerOnlyUnused && roundAssignedMap.has(q.id)) return false;
      if (qPickerSubject !== 'ALL' && (q.subjectTag || 'General') !== qPickerSubject) return false;
      if (qLower) {
        const hay = `${q.id} ${q.subjectTag || ''} ${q.prompt?.mr || ''} ${q.prompt?.en || ''}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [questionLibrary, qPickerOnlyUnused, qPickerSubject, qPickerSearch, roundAssignedMap]);

  // Compute which Team / Seed Slot receives each question inside the active Match!
  const getAssignedTeamLabelForQuestion = (
    round: RoundConfig,
    explicitMatch: MatchConfig | undefined,
    qIdxInMatch: number
  ): string => {
    const match = explicitMatch || round.matches?.[0];
    const qId = match?.questionIds?.[qIdxInMatch] || round.questionIds?.[qIdxInMatch];
    if (isQuestionBuzzerInMatch(round, match, qId)) {
      return '⚡ Open Buzzer (All Teams)';
    }
    const slotIds =
      match && match.participantSlotIds.length > 0
        ? match.participantSlotIds
        : match && match.seedSources && match.seedSources.length > 0
        ? match.seedSources.map((_, i) => `SEED_${i}`)
        : effectiveFixtures.map((f) => f.slotId);
    const assignments = computeMatchQuestionTurnAssignments(round, match, slotIds);
    const entry = assignments[qIdxInMatch];
    if (!entry || entry.isBuzzer) return '⚡ Open Buzzer (All Teams)';
    if (entry.assignedTeamIndex !== null) {
      if (match && match.participantSlotIds.length > 0) {
        return resolveSlotLabel(match.participantSlotIds[entry.assignedTeamIndex]);
      }
      if (match && match.seedSources && match.seedSources.length > 0) {
        return match.seedSources[entry.assignedTeamIndex]?.label || `Slot ${entry.assignedTeamIndex + 1}`;
      }
      if (effectiveFixtures.length > 0) {
        return effectiveFixtures[entry.assignedTeamIndex % effectiveFixtures.length].slotLabel;
      }
      return `Team ${String.fromCharCode(65 + (entry.assignedTeamIndex % 4))}`;
    }
    return `Team ${String.fromCharCode(65 + (qIdxInMatch % 4))}`;
  };

  const handleToggleQuestionDeliveryMode = (roundId: string, matchId: string, qId: string) => {
    mutateQuiz((qz) => ({
      ...qz,
      rounds: qz.rounds.map((r) => {
        if (r.id !== roundId) return r;
        const roundDefaultBuzzer = r.mode === 'BUZZER' || r.allocationMode === 'BUZZER';
        return {
          ...r,
          matches: (r.matches || []).map((m) => {
            if (m.id !== matchId) return m;
            const currentlyBuzzer = isQuestionBuzzerInMatch(r, m, qId);
            const nextMode: 'REGULAR' | 'BUZZER' = currentlyBuzzer ? 'REGULAR' : 'BUZZER';
            const nextMap = { ...(m.questionDeliveryModes || {}) };
            if ((nextMode === 'BUZZER') === roundDefaultBuzzer) {
              delete nextMap[qId];
            } else {
              nextMap[qId] = nextMode;
            }
            return { ...m, questionDeliveryModes: Object.keys(nextMap).length > 0 ? nextMap : undefined };
          }),
        };
      }),
    }));
  };

  const syncRoundQuestionUnion = (round: RoundConfig): RoundConfig => {
    const union = Array.from(new Set((round.matches || []).flatMap((m) => m.questionIds)));
    return { ...round, questionIds: union };
  };

  const handleAddQuestionToMatch = (q: QuestionRecord, roundId: string, matchId?: string) => {
    if (!selectedQuiz || isCompleted) return;
    mutateQuiz((qz) => {
      const hasQ = qz.questions.some((x) => x.id === q.id);
      const nextQs = hasQ ? qz.questions : [...qz.questions, q];
      const nextRounds = qz.rounds.map((r) => {
        if (r.id !== roundId) return r;
        const targetMId = matchId || r.matches?.[0]?.id;
        const nextMatches = (r.matches || []).map((m) => {
          if (m.id !== targetMId || m.questionIds.includes(q.id)) return m;
          if (hasExplicitSubrounds(r)) {
            const targetSrId =
              activeSubroundIdForQs !== 'ALL' && r.subrounds?.some((sr) => sr.id === activeSubroundIdForQs)
                ? activeSubroundIdForQs
                : r.subrounds![0].id;
            const nextMap = { ...(m.subroundQuestionIds || {}) };
            nextMap[targetSrId] = [...(nextMap[targetSrId] || []), q.id];
            return syncMatchQuestionOrderFromSubrounds(r, { ...m, subroundQuestionIds: nextMap });
          }
          return { ...m, questionIds: [...m.questionIds, q.id] };
        });
        return syncRoundQuestionUnion({ ...r, matches: nextMatches });
      });
      return { ...qz, questions: nextQs, rounds: nextRounds };
    });
  };

  const handleRemoveQuestionFromMatch = (qId: string, roundId: string, matchId?: string) => {
    if (!selectedQuiz || isCompleted) return;
    mutateQuiz((qz) => ({
      ...qz,
      rounds: qz.rounds.map((r) => {
        if (r.id !== roundId) return r;
        const targetMId = matchId || r.matches?.[0]?.id;
        const nextMatches = (r.matches || []).map((m) => {
          if (m.id !== targetMId) return m;
          if (hasExplicitSubrounds(r) && m.subroundQuestionIds) {
            const nextMap: Record<string, string[]> = {};
            for (const [k, list] of Object.entries(m.subroundQuestionIds)) {
              nextMap[k] = list.filter((id) => id !== qId);
            }
            return syncMatchQuestionOrderFromSubrounds(r, { ...m, subroundQuestionIds: nextMap });
          }
          return { ...m, questionIds: m.questionIds.filter((id) => id !== qId) };
        });
        return syncRoundQuestionUnion({ ...r, matches: nextMatches });
      }),
    }));
  };

  const handleMoveQuestionBetweenMatches = (
    qId: string,
    fromRoundId: string,
    fromMatchId: string,
    toRoundId: string,
    toMatchId: string
  ) => {
    if (!selectedQuiz || isCompleted || (fromRoundId === toRoundId && fromMatchId === toMatchId)) return;
    mutateQuiz((qz) => ({
      ...qz,
      rounds: qz.rounds.map((r) => {
        if (r.id !== fromRoundId && r.id !== toRoundId) return r;
        const nextMatches = (r.matches || []).map((m) => {
          if (r.id === fromRoundId && m.id === fromMatchId) {
            return { ...m, questionIds: m.questionIds.filter((id) => id !== qId) };
          }
          if (r.id === toRoundId && m.id === toMatchId && !m.questionIds.includes(qId)) {
            return { ...m, questionIds: [...m.questionIds, qId] };
          }
          return m;
        });
        return syncRoundQuestionUnion({ ...r, matches: nextMatches });
      }),
    }));
  };

  const handleReorderMatchQuestions = (roundId: string, matchId: string, fromIdx: number, toIdx: number) => {
    if (!selectedQuiz || isCompleted || fromIdx === toIdx) return;
    mutateQuiz((qz) => ({
      ...qz,
      rounds: qz.rounds.map((r) => {
        if (r.id !== roundId) return r;
        const nextMatches = (r.matches || []).map((m) => {
          if (m.id !== matchId) return m;
          const copy = [...m.questionIds];
          const [moved] = copy.splice(fromIdx, 1);
          copy.splice(toIdx, 0, moved);
          return { ...m, questionIds: copy };
        });
        return syncRoundQuestionUnion({ ...r, matches: nextMatches });
      }),
    }));
  };

  const handleDistributeRoundQuestionsEvenly = (roundId: string) => {
    if (!selectedQuiz || isCompleted) return;
    mutateQuiz((qz) => ({
      ...qz,
      rounds: qz.rounds.map((r) => {
        if (r.id !== roundId || !r.matches || r.matches.length <= 1) return r;
        const allQs = Array.from(new Set([...r.questionIds, ...r.matches.flatMap((m) => m.questionIds)]));
        const distributed = distributeQuestionsEvenlyAcrossMatches(r.matches, allQs);
        return syncRoundQuestionUnion({ ...r, matches: distributed });
      }),
    }));
    setFeedback({ kind: 'ok', text: 'Distributed round questions evenly across all matches.' });
  };

  const normalizeRoundChain = (rawRounds: RoundConfig[]): RoundConfig[] => {
    const allSlotIds = effectiveFixtures.map((s) => s.slotId);
    const renumbered = rawRounds.map((r, idx) => {
      const isLast = idx === rawRounds.length - 1;
      let matches = r.matches;
      if (idx === 0 && (!matches || matches.length === 0 || matches.every((m) => m.participantSlotIds.length === 0))) {
        matches = [
          {
            id: `${r.id}_M1`,
            index: 1,
            title: 'Main Match',
            status: 'PENDING',
            participantSlotIds: allSlotIds,
            seatMapBySlot: buildDefaultSeatMap(allSlotIds),
            questionIds: r.questionIds || [],
            scoresBySlot: Object.fromEntries(allSlotIds.map((sid) => [sid, 0])),
          },
        ];
      }
      const nextRule = r.advancementRule
        ? {
            ...r.advancementRule,
            mode: isLast
              ? ('FINAL_WINNERS' as const)
              : r.advancementRule.mode === 'FINAL_WINNERS'
              ? ((matches?.length || 1) > 1 ? ('TOP_X_PER_MATCH' as const) : ('TOP_X_OVERALL' as const))
              : r.advancementRule.mode,
          }
        : undefined;
      return { ...r, index: idx + 1, matches, advancementRule: nextRule };
    });
    return refreshDownstreamSeedSources(renumbered);
  };

  const handleReorderRounds = (fromIdx: number, toIdx: number) => {
    if (!selectedQuiz || isCompleted || fromIdx === toIdx) return;
    mutateQuiz((qz) => {
      const copy = [...qz.rounds];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return { ...qz, rounds: normalizeRoundChain(copy) };
    });
  };

  const handleAddNewRound = () => {
    if (!selectedQuiz || isCompleted) return;
    const nextIdx = selectedQuiz.rounds.length + 1;
    const roundId = `R_${Date.now().toString(36).toUpperCase()}`;
    const newRound: RoundConfig = {
      id: roundId,
      index: nextIdx,
      title: { mr: `फेरी ${nextIdx}`, en: `Round ${nextIdx}` },
      mode: 'PASS_BOUNCE',
      allocationMode: 'TURN_BASED',
      questionIds: [],
      matches: [
        {
          id: `${roundId}_M1`,
          index: 1,
          title: 'Main Match',
          status: 'PENDING',
          participantSlotIds: nextIdx === 1 ? effectiveFixtures.map((s) => s.slotId) : [],
          seatMapBySlot: nextIdx === 1 ? buildDefaultSeatMap(effectiveFixtures.map((s) => s.slotId)) : {},
          questionIds: [],
          scoresBySlot: {},
        },
      ],
      timerDurationSeconds: 30,
      scoringRule: {
        directCorrectHalfPoints: 20,
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 10,
        passBounceWrongHalfPoints: 0,
        maxPasses: 2,
      },
    };
    mutateQuiz((qz) => ({ ...qz, rounds: normalizeRoundChain([...qz.rounds, newRound]) }));
    setEditingRoundId(newRound.id);
  };

  const handleUpdateRound = (roundId: string, patch: Partial<RoundConfig>) => {
    if (!selectedQuiz || isCompleted) return;
    mutateQuiz((qz) => ({
      ...qz,
      rounds: qz.rounds.map((r) => (r.id === roundId ? { ...r, ...patch } : r)),
    }));
  };

  const handleDeleteRound = (roundId: string) => {
    if (!selectedQuiz || isCompleted || selectedQuiz.rounds.length <= 1) return;
    const target = selectedQuiz.rounds.find((r) => r.id === roundId);
    setConfirmSpec({
      severity: 'danger',
      title: `Delete Round ${target?.index ?? ''} (${target?.title?.en || target?.title?.mr || 'Round'})?`,
      message: `This will permanently remove Round ${target?.index ?? ''}, its ${target?.matches?.length || 1} match(es), and unassign ${target?.questionIds.length || 0} question(s) from this round.`,
      consequences: [
        'Questions remain safe in the Global Question Studio.',
        'Remaining rounds will be renumbered sequentially and bracket seeds refreshed.',
      ],
      confirmLabel: 'Delete Round',
      onConfirm: () => {
        mutateQuiz((qz) => ({
          ...qz,
          rounds: normalizeRoundChain(qz.rounds.filter((r) => r.id !== roundId)),
        }));
      },
    });
  };

  const handleGenerateTournamentHeats = () => {
    if (!selectedQuiz || isCompleted) return;
    if (effectiveFixtures.length < 2) {
      setFeedback({ kind: 'bad', text: 'Define at least 2 fixture slots first.' });
      return;
    }
    const runBuild = () => {
      const nextRounds = buildMatchesForRounds({
        rounds: selectedQuiz.rounds,
        fixtureSlots: effectiveFixtures,
        teamsPerMatch: teamsPerHeat,
        advancePerMatch: advancePerHeat,
      });
      mutateQuiz((qz) => ({ ...qz, fixtureSlots: effectiveFixtures, rounds: nextRounds }));
      setFeedback({
        kind: 'ok',
        text: `Built disjoint Match structure across ${nextRounds.length} round(s) for ${effectiveFixtures.length} fixture slots.`,
      });
    };
    const hasExistingMultiMatches = selectedQuiz.rounds.some((r) => (r.matches?.length || 0) > 1);
    const hasRecordedMatchProgress = selectedQuiz.rounds.some((r) =>
      (r.matches || []).some((m) => m.status !== 'PENDING')
    );
    if (hasExistingMultiMatches || hasRecordedMatchProgress) {
      setConfirmSpec({
        severity: hasRecordedMatchProgress ? 'danger' : 'warn',
        title: `Rebuild Bracket for ${effectiveFixtures.length} Fixture Slots?`,
        message: hasRecordedMatchProgress
          ? 'One or more matches already have LIVE or COMPLETED status. Rebuilding will reset match partitions, stage tables, and question distributions.'
          : 'This will regenerate all matches across rounds, resetting any custom team drags or manual per-match question splits.',
        consequences: [
          `Round 1 will be re-partitioned into ${Math.ceil(effectiveFixtures.length / Math.max(2, teamsPerHeat))} disjoint match(es) of ${teamsPerHeat} teams.`,
          'Round questions will be evenly redistributed across the new matches.',
        ],
        confirmLabel: 'Rebuild Bracket Structure',
        onConfirm: runBuild,
      });
      return;
    }
    runBuild();
  };

  const handleMoveSlotBetweenHeats = (roundId: string, slotId: string, fromMatchId: string, toMatchId: string) => {
    if (!selectedQuiz || isCompleted || fromMatchId === toMatchId) return;
    mutateQuiz((qz) => ({
      ...qz,
      rounds: qz.rounds.map((r) => (r.id === roundId ? moveSlotBetweenRoundMatches(r, slotId, fromMatchId, toMatchId) : r)),
    }));
  };

  const handleAdvanceTournamentStage = (roundIdx: number) => {
    if (!selectedQuiz || isCompleted) return;
    const res = advanceRoundWinnersToNextRound(selectedQuiz.rounds, roundIdx);
    if (!res.ok) {
      setFeedback({ kind: 'bad', text: res.error || 'Could not advance round winners.' });
      return;
    }
    mutateQuiz((qz) => ({ ...qz, rounds: res.rounds }));
    setFeedback({ kind: 'ok', text: `Seeded Round ${roundIdx + 2} matches from Round ${roundIdx + 1} winners.` });
  };

  const activeRoundFairness = useMemo(() => {
    if (!selectedQuiz || !activeRoundForQs) return null;
    const qIds = activeMatchForQs ? activeMatchForQs.questionIds : activeRoundForQs.questionIds || [];
    const teamCount = Math.max(
      1,
      activeMatchForQs?.participantSlotIds.length || activeMatchForQs?.seedSources?.length || effectiveFixtures.length
    );
    return auditSubjectRoundRobin(qIds, questionById, teamCount);
  }, [selectedQuiz, activeRoundForQs, activeMatchForQs, questionById, effectiveFixtures.length]);

  const handleQuickRegisterTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qtName.trim()) {
      setFeedback({ kind: 'bad', text: 'Team name is required.' });
      return;
    }
    const pocs: TeamPocContact[] = qtPocName.trim()
      ? [{ id: `POC_${Date.now()}`, name: qtPocName.trim(), role: qtPocRole.trim() || 'Coordinator', mobile: qtPocMobile.trim() }]
      : [];
    const newTeam: TeamRecord = {
      id: `T_${Date.now().toString(36).toUpperCase()}`,
      teamName: qtName.trim(),
      schoolName: qtSchool.trim() || qtName.trim(),
      members: qtMembers
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)
        .map((fullName) => ({ fullName })),
      contactTeacher: pocs[0]?.name,
      contactPhone: pocs[0]?.mobile,
      pocs,
    };
    onUpsertMasterTeam(newTeam);
    if (qtMapToSlotId) {
      const nextSlots = effectiveFixtures.map((s) =>
        s.slotId === qtMapToSlotId ? { ...s, mappedTeamId: newTeam.id } : s
      );
      mutateQuiz((qz) => ({
        ...qz,
        fixtureSlots: nextSlots,
        teams: materializeQuizTeamsFromFixtures(nextSlots, [...masterTeams, newTeam], qz.teams),
      }));
    }
    setQtName('');
    setQtSchool('');
    setQtMembers('');
    setQtPocName('');
    setQtPocMobile('');
    setShowQuickTeamForm(false);
    setFeedback({ kind: 'ok', text: `Registered "${newTeam.teamName}" with POC details.` });
  };

  const realMasterTeams = useMemo(
    () =>
      masterTeams.filter(
        (t) =>
          !t.id.startsWith('SLOT_') &&
          t.schoolName !== 'Pending Registration' &&
          !(t.teamName || '').includes('(Unassigned)')
      ),
    [masterTeams]
  );

  const mappedSlotCount = effectiveFixtures.filter((s) => Boolean(s.mappedTeamId)).length;
  const mappedTeamIdSet = new Set(effectiveFixtures.map((s) => s.mappedTeamId).filter(Boolean));
  const unassignedMasterTeams = realMasterTeams.filter((t) => {
    if (mappedTeamIdSet.has(t.id)) return false;
    if (!teamPoolSearch.trim()) return true;
    const s = teamPoolSearch.toLowerCase();
    return t.teamName.toLowerCase().includes(s) || t.schoolName.toLowerCase().includes(s);
  });

  // Helper to show which Round 1 Match a fixture slot belongs to (from native round.matches)
  const getSlotHeatLabel = (slot: QuizFixtureSlot): string | null => {
    const r1 = selectedQuiz?.rounds?.[0];
    const match = r1?.matches?.find((m) => m.participantSlotIds.includes(slot.slotId));
    return match ? `Round 1 · ${match.title}` : null;
  };

  return (
    <div className="section-container" style={{ maxWidth: '100%' }}>
      {/* Top Header with Collapsible Quizzes Toggle, Live Save Status & Create Modal Button */}
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Quizzes &amp; Visual Builder</h2>
          <div className="panel-subtext">
            Every round, fixture slot (Team A..Z), bracket match, theme, and audio rule belongs cleanly to its parent Quiz.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Live Save Status Indicator (Item #8) */}
          <span
            data-testid="quiz-builder-save-indicator"
            className={`status-pill ${saveState.status === 'SAVING' ? 'warn' : 'ok'}`}
            style={{ fontSize: '0.72rem' }}
          >
            {saveState.status === 'SAVING'
              ? '⏳ Saving changes...'
              : saveState.status === 'SAVED'
              ? `✓ Saved to SQLite · ${saveState.timeLabel}`
              : '✓ All Changes Saved'}
          </span>
          <button type="button" className="tool-btn" onClick={() => setShowQuizzesList((p) => !p)}>
            {showQuizzesList ? `▾ Hide Quizzes (${quizzes.length})` : `▸ Show Quizzes (${quizzes.length})`}
          </button>
          <button type="button" className="tool-btn accent" onClick={() => setShowCreateModal(true)}>
            + New Quiz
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

      {/* Collapsible Horizontal Quiz Selector Strip (Item #1) */}
      {showQuizzesList ? (
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
          {quizzes.map((q) => {
            const isSel = selectedQuiz?.id === q.id;
            const st = STATUS_META[q.status || 'OPEN'];
            return (
              <div
                key={q.id}
                onClick={() => {
                  setSelectedQuizId(q.id);
                  onSelectQuiz(q.id);
                }}
                style={{
                  minWidth: '248px',
                  maxWidth: '300px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: `1.5px solid ${isSel ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                  backgroundColor: isSel ? 'var(--color-accent-soft)' : 'var(--color-paper-2)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  flexShrink: 0,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <span className={`status-pill ${st.pillClass}`} style={{ fontSize: '0.68rem' }}>{st.label}</span>
                  <span className="panel-subtext" style={{ fontSize: '0.7rem' }}>
                    {q.eventStartDate || q.year} · {q.quizType}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)', lineHeight: 1.25 }}>{q.title}</div>
                <div className="panel-subtext" style={{ fontSize: '0.72rem' }}>
                  {q.rounds.length} Rounds · {q.questions.length} Qs · {q.fixtureSlots?.length || q.teams.length} Teams
                </div>
                <div style={{ display: 'flex', gap: '4px', marginTop: '2px' }} onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="tool-btn accent"
                    style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                    onClick={() => {
                      onSelectQuiz(q.id);
                      onOpenLiveConductor(q.id);
                    }}
                  >
                    Conduct
                  </button>
                  <button type="button" className="tool-btn" style={{ padding: '2px 7px', fontSize: '0.7rem' }} onClick={() => onDuplicateQuiz(q.id)}>
                    Clone
                  </button>
                  {quizzes.length > 1 && (
                    <button
                      type="button"
                      className="tool-btn danger"
                      style={{ padding: '2px 7px', fontSize: '0.7rem' }}
                      onClick={() =>
                        setConfirmSpec({
                          severity: 'danger',
                          title: `Delete Quiz "${q.title}"?`,
                          message: `This permanently deletes "${q.title}" including all ${q.rounds.length} round(s), match brackets, scores, and ${(q.attemptLog || []).length} attempt record(s).`,
                          consequences: [
                            'This action cannot be undone unless you have a .pmquiz.zip backup.',
                            'Master Teams and the Global Question Library remain safe.',
                          ],
                          confirmLabel: 'Delete Quiz Permanently',
                          safeAlternative: {
                            label: 'Clone Backup First',
                            onClick: () => onDuplicateQuiz(q.id),
                          },
                          onConfirm: () => onDeleteQuiz(q.id),
                        })
                      }
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        selectedQuiz && (
          <div className="quiet-well" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span className={`status-pill ${STATUS_META[selectedQuiz.status || 'OPEN'].pillClass}`}>
                {STATUS_META[selectedQuiz.status || 'OPEN'].label}
              </span>
              <strong>{selectedQuiz.title}</strong>
              <span className="panel-subtext">
                {selectedQuiz.venue ? `${selectedQuiz.venue} · ` : ''}
                {selectedQuiz.rounds.length} Rounds · {selectedQuiz.questions.length} Qs · {effectiveFixtures.length} Slots
              </span>
            </div>
            <button type="button" className="tool-btn accent" style={{ padding: '3px 10px', fontSize: '0.74rem' }} onClick={() => onOpenLiveConductor(selectedQuiz.id)}>
              Open Live Conductor ➔
            </button>
          </div>
        )
      )}

      {/* Selected Quiz 4-Tab Architect */}
      {selectedQuiz && (
        <div className="panel-card" style={{ gap: '12px' }}>
          {/* Architect Tab Bar + Guard Warnings */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderBottom: '1px solid var(--color-rule)', paddingBottom: '10px' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'OVERVIEW', label: '1. Overview, Theme & Audio' },
                  { id: 'STRUCTURE', label: `2. Rounds & Bracket Canvas (${selectedQuiz.rounds.length})` },
                  { id: 'QUESTIONS', label: `3. Round Questions & Mindmap (${selectedQuiz.questions.length})` },
                  { id: 'FIXTURES', label: `4. Fixtures & Team Mapping (${mappedSlotCount}/${effectiveFixtures.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`tool-btn ${builderTab === t.id ? 'accent' : ''}`}
                  onClick={() => setBuilderTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              {isCompleted && <span className="status-pill warn">Completed (Read-Only)</span>}
              {guardWarnings.length === 0 ? (
                <span className="status-pill ok">✓ All Guards Passed</span>
              ) : (
                <span className={`status-pill ${guardWarnings.some((w) => w.severity === 'ERROR') ? 'bad' : 'warn'}`}>
                  {guardWarnings.length} Guard Check(s)
                </span>
              )}
            </div>
          </div>

          {guardWarnings.length > 0 && (
            <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: 'var(--text-xs)' }}>
              {guardWarnings.map((w, i) => (
                <div key={i} style={{ color: w.severity === 'ERROR' ? 'var(--color-bad)' : 'var(--color-accent)', fontWeight: 600 }}>
                  {w.severity === 'ERROR' ? '⛔' : '⚠'} {w.message}
                </div>
              ))}
            </div>
          )}

          {/* TAB 1: OVERVIEW, EVENT DETAILS, DRAG-DROP BRANDING & AUDIO */}
          {builderTab === 'OVERVIEW' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="form-grid-3">
                <label className="form-field">
                  <span className="form-label">Quiz Title</span>
                  <input className="form-input" disabled={isCompleted} value={selectedQuiz.title} onChange={(e) => mutateQuiz((qz) => ({ ...qz, title: e.target.value }))} />
                </label>
                <label className="form-field">
                  <span className="form-label">Organizing Institution</span>
                  <input className="form-input" disabled={isCompleted} value={selectedQuiz.organizationName} onChange={(e) => mutateQuiz((qz) => ({ ...qz, organizationName: e.target.value }))} />
                </label>
                <label className="form-field">
                  <span className="form-label">Lifecycle Status</span>
                  <select className="form-select" value={selectedQuiz.status || 'OPEN'} onChange={(e) => mutateQuiz((qz) => ({ ...qz, status: e.target.value as QuizLifecycleStatus }))}>
                    <option value="OPEN">Open (Editable)</option>
                    <option value="LIVE">Live / Active</option>
                    <option value="PAUSED">Paused</option>
                    <option value="COMPLETED">Completed (Locked)</option>
                  </select>
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px' }}>
                <label className="form-field" style={{ minWidth: 0 }}>
                  <span className="form-label">Start Date</span>
                  <input type="date" className="form-input" style={{ width: '100%', minWidth: 0 }} disabled={isCompleted} value={selectedQuiz.eventStartDate || ''} onChange={(e) => mutateQuiz((qz) => ({ ...qz, eventStartDate: e.target.value || undefined }))} />
                </label>
                <label className="form-field" style={{ minWidth: 0 }}>
                  <span className="form-label">End Date (Optional)</span>
                  <input type="date" className="form-input" style={{ width: '100%', minWidth: 0 }} disabled={isCompleted} value={selectedQuiz.eventEndDate || ''} onChange={(e) => mutateQuiz((qz) => ({ ...qz, eventEndDate: e.target.value || undefined }))} />
                </label>
                <label className="form-field" style={{ minWidth: 0 }}>
                  <span className="form-label">Venue / Auditorium</span>
                  <input className="form-input" style={{ width: '100%', minWidth: 0 }} disabled={isCompleted} value={selectedQuiz.venue || ''} onChange={(e) => mutateQuiz((qz) => ({ ...qz, venue: e.target.value || undefined }))} placeholder="e.g. BVM Main Auditorium, Parbhani" />
                </label>
                <label className="form-field" style={{ minWidth: 0 }}>
                  <span className="form-label">Stage Question Template</span>
                  <select className="form-select" style={{ width: '100%', minWidth: 0 }} disabled={isCompleted} value={selectedQuiz.stageTemplateId || 'tpl-school-classic'} onChange={(e) => mutateQuiz((qz) => ({ ...qz, stageTemplateId: e.target.value }))}>
                    {allTemplates.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="form-grid-2">
                <label className="form-field">
                  <span className="form-label">Conductor Screen Layout</span>
                  <select className="form-select" disabled={isCompleted} value={selectedQuiz.conductorLayout || 'STANDARD'} onChange={(e) => mutateQuiz((qz) => ({ ...qz, conductorLayout: e.target.value as ConductorLayoutMode }))}>
                    <option value="STANDARD">Standard (Full Desk + 16:9 Mirror)</option>
                    <option value="SIMPLIFIED">Simplified (Clean Single-Column Focus)</option>
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-label">Event Mode</span>
                  <select className="form-select" disabled={isCompleted} value={selectedQuiz.quizType} onChange={(e) => mutateQuiz((qz) => ({ ...qz, quizType: e.target.value as 'LIVE' | 'PRACTICE' }))}>
                    <option value="LIVE">Official Competition</option>
                    <option value="PRACTICE">Practice / Rehearsal</option>
                  </select>
                </label>
              </div>

              {/* Stage Branding with Drag-Drop / File Picker Asset Cards (Item #2) */}
              <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <span className="panel-title" style={{ fontSize: 'var(--text-sm)' }}>Stage Branding (Drag &amp; Drop or Upload Local Images)</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
                  {(
                    [
                      { key: 'LOGO' as const, title: 'School Emblem / Logo', currentUrl: selectedQuiz.stageBranding?.schoolLogoUrl },
                      { key: 'PORTRAIT' as const, title: 'Former School President Portrait', currentUrl: selectedQuiz.stageBranding?.presidentPortraitUrl },
                    ]
                  ).map((slot) => (
                    <div
                      key={slot.key}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const f = e.dataTransfer.files?.[0];
                        if (f && f.type.startsWith('image/')) uploadBrandingImage(f, slot.key);
                      }}
                      style={{
                        padding: '10px',
                        borderRadius: '8px',
                        border: '1.5px dashed var(--color-rule)',
                        backgroundColor: 'var(--color-paper-2)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 'var(--text-xs)' }}>{slot.title}</strong>
                        {slot.currentUrl && (
                          <button
                            type="button"
                            className="tool-btn danger"
                            disabled={isCompleted}
                            style={{ padding: '1px 6px', fontSize: '0.68rem' }}
                            onClick={() =>
                              mutateQuiz((qz) => ({
                                ...qz,
                                stageBranding: {
                                  ...(qz.stageBranding || {}),
                                  ...(slot.key === 'LOGO' ? { schoolLogoUrl: undefined } : { presidentPortraitUrl: undefined }),
                                },
                              }))
                            }
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        {slot.currentUrl ? (
                          <img
                            src={slot.currentUrl}
                            alt={slot.title}
                            style={{ width: '58px', height: '58px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--color-accent)', flexShrink: 0 }}
                          />
                        ) : (
                          <div style={{ width: '58px', height: '58px', borderRadius: '6px', border: '1px dashed var(--color-rule)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', color: 'var(--color-muted)', flexShrink: 0 }}>
                            No Image
                          </div>
                        )}
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '5px' }}>
                          <label className="tool-btn accent" style={{ justifyContent: 'center', fontSize: '0.72rem', cursor: isCompleted ? 'not-allowed' : 'pointer' }}>
                            {uploadingSlot === slot.key ? 'Uploading...' : 'Upload / Drop Image'}
                            <input
                              type="file"
                              accept="image/*"
                              disabled={isCompleted}
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) uploadBrandingImage(f, slot.key);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <select
                            className="filter-select"
                            disabled={isCompleted}
                            style={{ height: '26px', fontSize: '0.7rem' }}
                            value={slot.currentUrl || ''}
                            onChange={(e) =>
                              mutateQuiz((qz) => ({
                                ...qz,
                                stageBranding: {
                                  ...(qz.stageBranding || {}),
                                  ...(slot.key === 'LOGO' ? { schoolLogoUrl: e.target.value || undefined } : { presidentPortraitUrl: e.target.value || undefined }),
                                },
                              }))
                            }
                          >
                            <option value="">Choose saved asset...</option>
                            {savedAssets.map((a) => (
                              <option key={a.url} value={a.url}>{a.filename}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="form-grid-2">
                  <label className="form-field">
                    <span className="form-label">Tribute Name (Shown beside President Portrait)</span>
                    <input
                      className="form-input"
                      disabled={isCompleted}
                      value={selectedQuiz.stageBranding?.presidentTributeName || ''}
                      onChange={(e) =>
                        mutateQuiz((qz) => ({
                          ...qz,
                          stageBranding: { ...(qz.stageBranding || {}), presidentTributeName: e.target.value || undefined },
                        }))
                      }
                      placeholder="Late Dr. Pandurang Navandar"
                    />
                  </label>
                  <label className="form-field">
                    <span className="form-label">Projector Footer / Sponsor Text (Blank = Hidden)</span>
                    <input
                      className="form-input"
                      disabled={isCompleted}
                      value={selectedQuiz.stageBranding?.footerText ?? ''}
                      onChange={(e) =>
                        mutateQuiz((qz) => ({
                          ...qz,
                          stageBranding: { ...(qz.stageBranding || {}), footerText: e.target.value },
                        }))
                      }
                      placeholder="e.g. Hosted by Bal Vidya Mandir Shikshan Sanstha, Parbhani"
                    />
                  </label>
                </div>
              </div>

              {/* Officials & Prize Details (Editable in Overview) */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="panel-title" style={{ fontSize: 'var(--text-sm)' }}>Conducting Officials &amp; Roles</span>
                    <button
                      type="button"
                      className="tool-btn"
                      disabled={isCompleted}
                      style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                      onClick={() =>
                        mutateQuiz((qz) => ({
                          ...qz,
                          officials: [...(qz.officials || []), { id: `OFF_${Date.now()}`, name: '', role: 'Score Keeper' }],
                        }))
                      }
                    >
                      + Add Person
                    </button>
                  </div>
                  {(selectedQuiz.officials || []).length === 0 ? (
                    <span className="panel-subtext" style={{ fontSize: '0.74rem' }}>No officials listed yet. Click + Add Person.</span>
                  ) : (
                    (selectedQuiz.officials || []).map((off, idx) => (
                      <div key={off.id} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr auto', gap: '6px' }}>
                        <input
                          className="form-input"
                          disabled={isCompleted}
                          placeholder="Person Name"
                          value={off.name}
                          onChange={(e) =>
                            mutateQuiz((qz) => ({
                              ...qz,
                              officials: (qz.officials || []).map((o, i) => (i === idx ? { ...o, name: e.target.value } : o)),
                            }))
                          }
                        />
                        <input
                          className="form-input"
                          disabled={isCompleted}
                          placeholder="Role (Conductor, Judge...)"
                          value={off.role}
                          onChange={(e) =>
                            mutateQuiz((qz) => ({
                              ...qz,
                              officials: (qz.officials || []).map((o, i) => (i === idx ? { ...o, role: e.target.value } : o)),
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="tool-btn danger"
                          disabled={isCompleted}
                          style={{ padding: '2px 7px' }}
                          onClick={() =>
                            mutateQuiz((qz) => ({
                              ...qz,
                              officials: (qz.officials || []).filter((_, i) => i !== idx),
                            }))
                          }
                        >
                          ×
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span className="panel-title" style={{ fontSize: 'var(--text-sm)' }}>Prize Details</span>
                  <div className="form-grid-2">
                    <input className="form-input" disabled={isCompleted} placeholder="1st Prize" value={selectedQuiz.prizeDetails?.first || ''} onChange={(e) => mutateQuiz((qz) => ({ ...qz, prizeDetails: { ...(qz.prizeDetails || {}), first: e.target.value } }))} />
                    <input className="form-input" disabled={isCompleted} placeholder="2nd Prize" value={selectedQuiz.prizeDetails?.second || ''} onChange={(e) => mutateQuiz((qz) => ({ ...qz, prizeDetails: { ...(qz.prizeDetails || {}), second: e.target.value } }))} />
                    <input className="form-input" disabled={isCompleted} placeholder="3rd Prize" value={selectedQuiz.prizeDetails?.third || ''} onChange={(e) => mutateQuiz((qz) => ({ ...qz, prizeDetails: { ...(qz.prizeDetails || {}), third: e.target.value } }))} />
                    <input className="form-input" disabled={isCompleted} placeholder="Consolation / Certificates" value={selectedQuiz.prizeDetails?.consolation || ''} onChange={(e) => mutateQuiz((qz) => ({ ...qz, prizeDetails: { ...(qz.prizeDetails || {}), consolation: e.target.value } }))} />
                  </div>
                </div>
              </div>

              {/* Trilingual Quiz Rules & Regulations (Displayed on Audience Screen via Conductor) */}
              <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div>
                  <span className="panel-title" style={{ fontSize: 'var(--text-sm)' }}>Quiz Rules &amp; Regulations (Marathi / Hindi / English)</span>
                  <div className="panel-subtext" style={{ fontSize: '0.72rem' }}>Enter one rule per line. Conductor can project these rules directly onto the Audience screen.</div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
                  {(
                    [
                      { code: 'mr' as const, label: 'मराठी (Marathi Rules)', ph: 'प्रत्येक प्रश्नासाठी ३० सेकंद वेळ असेल.\nनिर्णायकांचा निर्णय अंतिम राहील.' },
                      { code: 'hi' as const, label: 'हिन्दी (Hindi Rules)', ph: 'प्रत्येक प्रश्न के लिए 30 सेकंड का समय होगा।\nनिर्णायक मंडल का निर्णय अंतिम होगा।' },
                      { code: 'en' as const, label: 'English Rules', ph: 'Each question has a 30-second timer.\nThe Quizmaster decision is final.' },
                    ]
                  ).map((langOpt) => (
                    <label key={langOpt.code} className="form-field">
                      <span className="form-label">{langOpt.label}</span>
                      <textarea
                        className="form-input"
                        disabled={isCompleted}
                        rows={4}
                        style={{ height: 'auto', minHeight: '86px', padding: '8px', lineHeight: 1.4, resize: 'vertical' }}
                        placeholder={langOpt.ph}
                        value={selectedQuiz.rules?.[langOpt.code] || ''}
                        onChange={(e) =>
                          mutateQuiz((qz) => ({
                            ...qz,
                            rules: {
                              mr: qz.rules?.mr || '',
                              hi: qz.rules?.hi || '',
                              en: qz.rules?.en || '',
                              [langOpt.code]: e.target.value,
                            },
                          }))
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Per-Quiz Audio Cue Toggles */}
              <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <span className="panel-title" style={{ fontSize: 'var(--text-sm)' }}>Per-Quiz Audio Cues</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 16px' }}>
                  {SOUND_CUES_LIST.map((c) => {
                    const enabled = (selectedQuiz.soundCueToggles || {})[c.id] !== false;
                    return (
                      <label key={c.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          disabled={isCompleted}
                          checked={enabled}
                          onChange={(e) =>
                            mutateQuiz((qz) => ({
                              ...qz,
                              soundCueToggles: { ...(qz.soundCueToggles || {}), [c.id]: e.target.checked },
                            }))
                          }
                        />
                        <span>{c.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PROMINENT DRAG-DROP ROUNDS & AUTHENTIC SVG TOURNAMENT BRACKET CANVAS */}
          {builderTab === 'STRUCTURE' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Part A: Rounds Sequence with Prominent Drag Handle Bar (Item #3) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span className="panel-title">Rounds Sequence</span>
                    <div className="panel-subtext">Grab the <strong>⋮⋮ Drag to Reorder</strong> handle bar on any round card to change order.</div>
                  </div>
                  <button type="button" className="tool-btn accent" disabled={isCompleted} onClick={handleAddNewRound}>
                    + Add Round
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))', gap: '10px' }}>
                  {selectedQuiz.rounds.map((r, rIdx) => {
                    const isEditingR = editingRoundId === r.id;
                    const isDropHere = dropRoundIdx === rIdx && draggedRoundIdx !== rIdx;
                    return (
                      <div
                        key={r.id}
                        draggable={!isCompleted}
                        onDragStart={() => setDraggedRoundIdx(rIdx)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDropRoundIdx(rIdx);
                        }}
                        onDragLeave={() => setDropRoundIdx(null)}
                        onDragEnd={() => {
                          setDraggedRoundIdx(null);
                          setDropRoundIdx(null);
                        }}
                        onDrop={() => {
                          if (draggedRoundIdx !== null) handleReorderRounds(draggedRoundIdx, rIdx);
                          setDraggedRoundIdx(null);
                          setDropRoundIdx(null);
                        }}
                        style={{
                          borderRadius: '10px',
                          border: `2px ${isDropHere ? 'dashed var(--color-accent)' : `solid ${isEditingR ? 'var(--color-accent)' : 'var(--color-rule)'}`}`,
                          backgroundColor: isEditingR ? 'var(--color-accent-soft)' : 'var(--color-paper-2)',
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                        }}
                      >
                        {/* Prominent Drag Handle Strip */}
                        <div
                          style={{
                            padding: '5px 10px',
                            backgroundColor: 'var(--color-paper-3)',
                            borderBottom: '1px solid var(--color-rule)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            cursor: isCompleted ? 'default' : 'grab',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            color: 'var(--color-accent)',
                          }}
                        >
                          <span>⋮⋮ DRAG TO REORDER · ROUND {r.index}</span>
                          <span style={{ color: 'var(--color-muted)' }}>{r.mode}</span>
                        </div>
                        <div style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>{r.title?.en || r.title?.mr}</div>
                          <div className="panel-subtext" style={{ fontSize: '0.72rem' }}>
                            {r.questionIds.length} Questions · {r.timerDurationSeconds || 30}s Timer
                          </div>
                          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                            <button type="button" className="tool-btn" style={{ padding: '2px 8px', fontSize: '0.7rem' }} onClick={() => setEditingRoundId(isEditingR ? null : r.id)}>
                              {isEditingR ? 'Done' : 'Configure'}
                            </button>
                            <button
                              type="button"
                              className="tool-btn"
                              style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                              onClick={() => {
                                setActiveRoundIdForQs(r.id);
                                setBuilderTab('QUESTIONS');
                              }}
                            >
                              Questions ({r.questionIds.length})
                            </button>
                            {rIdx > 0 && (
                              <button type="button" className="tool-btn" disabled={isCompleted} style={{ padding: '2px 6px', fontSize: '0.7rem' }} onClick={() => handleReorderRounds(rIdx, rIdx - 1)}>←</button>
                            )}
                            {rIdx < selectedQuiz.rounds.length - 1 && (
                              <button type="button" className="tool-btn" disabled={isCompleted} style={{ padding: '2px 6px', fontSize: '0.7rem' }} onClick={() => handleReorderRounds(rIdx, rIdx + 1)}>→</button>
                            )}
                            {selectedQuiz.rounds.length > 1 && (
                              <button type="button" className="tool-btn danger" disabled={isCompleted} style={{ padding: '2px 6px', fontSize: '0.7rem' }} onClick={() => handleDeleteRound(r.id)}>×</button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Inline Round Config Drawer */}
                {editingRoundId && (() => {
                  const r = selectedQuiz.rounds.find((x) => x.id === editingRoundId);
                  if (!r) return null;
                  return (
                    <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderColor: 'var(--color-accent)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>Configure Round {r.index}</strong>
                        <button type="button" className="tool-btn" onClick={() => setEditingRoundId(null)}>Close</button>
                      </div>
                      <div className="form-grid-3">
                        <label className="form-field">
                          <span className="form-label">Round Title (English)</span>
                          <input className="form-input" disabled={isCompleted} value={r.title?.en || ''} onChange={(e) => handleUpdateRound(r.id, { title: { ...r.title, en: e.target.value } })} />
                        </label>
                        <label className="form-field">
                          <span className="form-label">Round Title (Marathi)</span>
                          <input className="form-input" disabled={isCompleted} value={r.title?.mr || ''} onChange={(e) => handleUpdateRound(r.id, { title: { ...r.title, mr: e.target.value } })} />
                        </label>
                        <label className="form-field">
                          <span className="form-label">Round Mode</span>
                          <select
                            className="form-select"
                            disabled={isCompleted}
                            value={r.mode}
                            onChange={(e) => {
                              const mode = e.target.value as RoundConfig['mode'];
                              handleUpdateRound(r.id, { mode, allocationMode: mode === 'BUZZER' ? 'BUZZER' : 'TURN_BASED' });
                            }}
                          >
                            <option value="PASS_BOUNCE">Pass / Bounce (Turn-Based)</option>
                            <option value="DIRECT_ONLY">Direct Only (No Pass)</option>
                            <option value="BUZZER">Buzzer Round (First-to-Buzz)</option>
                            <option value="RAPID_FIRE">Rapid Fire (Speed Burst)</option>
                          </select>
                        </label>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: r.mode === 'PASS_BOUNCE' || r.mode === 'BUZZER' ? 'repeat(4, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
                        <label className="form-field">
                          <span className="form-label">Timer (sec)</span>
                          <input type="number" className="form-input" disabled={isCompleted} value={r.timerDurationSeconds || 30} onChange={(e) => handleUpdateRound(r.id, { timerDurationSeconds: Number(e.target.value) })} />
                        </label>
                        <label className="form-field">
                          <span className="form-label">Direct Pts</span>
                          <input
                            type="number"
                            className="form-input"
                            disabled={isCompleted}
                            value={(r.scoringRule?.directCorrectHalfPoints ?? 20) / 2}
                            onChange={(e) =>
                              handleUpdateRound(r.id, {
                                scoringRule: {
                                  directCorrectHalfPoints: Math.round(Number(e.target.value) * 2),
                                  directWrongHalfPoints: r.scoringRule?.directWrongHalfPoints ?? 0,
                                  passBounceCorrectHalfPoints: r.scoringRule?.passBounceCorrectHalfPoints ?? 10,
                                  passBounceWrongHalfPoints: r.scoringRule?.passBounceWrongHalfPoints ?? 0,
                                  maxPasses: r.scoringRule?.maxPasses ?? 2,
                                },
                              })
                            }
                          />
                        </label>
                        {r.mode === 'PASS_BOUNCE' && (
                          <label className="form-field">
                            <span className="form-label">Pass Pts</span>
                            <input
                              type="number"
                              className="form-input"
                              disabled={isCompleted}
                              value={(r.scoringRule?.passBounceCorrectHalfPoints ?? 10) / 2}
                              onChange={(e) =>
                                handleUpdateRound(r.id, {
                                  scoringRule: {
                                    directCorrectHalfPoints: r.scoringRule?.directCorrectHalfPoints ?? 20,
                                    directWrongHalfPoints: r.scoringRule?.directWrongHalfPoints ?? 0,
                                    passBounceCorrectHalfPoints: Math.round(Number(e.target.value) * 2),
                                    passBounceWrongHalfPoints: r.scoringRule?.passBounceWrongHalfPoints ?? 0,
                                    maxPasses: r.scoringRule?.maxPasses ?? 2,
                                  },
                                })
                              }
                            />
                          </label>
                        )}
                        {roundHasAnyBuzzerQuestion(r) && (
                          <>
                            <label className="form-field">
                              <span className="form-label">⚡ Buzzer Correct (+Pts)</span>
                              <input
                                type="number"
                                className="form-input"
                                disabled={isCompleted}
                                min={0}
                                value={(r.buzzerCorrectHalfPoints ?? r.scoringRule?.directCorrectHalfPoints ?? 20) / 2}
                                onChange={(e) =>
                                  handleUpdateRound(r.id, {
                                    buzzerCorrectHalfPoints: Math.round(Number(e.target.value) * 2),
                                  })
                                }
                              />
                            </label>
                            <label className="form-field">
                              <span className="form-label">⚡ Buzzer Wrong Penalty (-Pts)</span>
                              <input
                                type="number"
                                className="form-input"
                                disabled={isCompleted}
                                min={0}
                                value={(r.buzzerWrongPenaltyHalfPoints ?? 10) / 2}
                                onChange={(e) =>
                                  handleUpdateRound(r.id, {
                                    buzzerWrongPenaltyHalfPoints: Math.round(Number(e.target.value) * 2),
                                  })
                                }
                              />
                            </label>
                            <label className="form-field" style={{ justifyContent: 'flex-end' }}>
                              <span className="form-label">Re-buzz on Wrong</span>
                              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', cursor: 'pointer', height: '32px' }}>
                                <input
                                  type="checkbox"
                                  disabled={isCompleted}
                                  checked={r.allowRebuzzOnWrong ?? true}
                                  onChange={(e) => handleUpdateRound(r.id, { allowRebuzzOnWrong: e.target.checked })}
                                />
                                Allow remaining teams
                              </label>
                            </label>
                          </>
                        )}
                        <label className="form-field">
                          <span className="form-label">Elimination Keep Top N</span>
                          <input
                            type="number"
                            className="form-input"
                            disabled={isCompleted}
                            min={0}
                            value={r.keepTopN || 0}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              handleUpdateRound(r.id, { isEliminationRound: n > 0, keepTopN: n > 0 ? n : undefined });
                            }}
                          />
                        </label>
                      </div>

                      {/* Trilingual Round Rules & Regulations (Optional Match Override Note) */}
                      <div style={{ borderTop: '1px solid var(--color-rule)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <span className="form-label">Round {r.index} Rules &amp; Regulations (Marathi / Hindi / English — 1 rule per line)</span>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
                          {(
                            [
                              { code: 'mr' as const, label: 'मराठी', ph: 'थेट बरोबर उत्तरास १० गुण.\nपास उत्तरास ५ गुण.' },
                              { code: 'hi' as const, label: 'हिन्दी', ph: 'सीधे सही उत्तर पर 10 अंक।\nपास उत्तर पर 5 अंक।' },
                              { code: 'en' as const, label: 'English', ph: '+10 pts for Direct correct.\n+5 pts for Passed correct.' },
                            ]
                          ).map((lo) => (
                            <textarea
                              key={lo.code}
                              className="form-input"
                              disabled={isCompleted}
                              rows={3}
                              aria-label={`Round ${r.index} rules (${lo.label})`}
                              style={{ height: 'auto', minHeight: '68px', padding: '6px 8px', fontSize: '0.76rem', resize: 'vertical' }}
                              placeholder={`${lo.label}: ${lo.ph}`}
                              value={r.rules?.[lo.code] || ''}
                              onChange={(e) =>
                                handleUpdateRound(r.id, {
                                  rules: {
                                    mr: r.rules?.mr || '',
                                    hi: r.rules?.hi || '',
                                    en: r.rules?.en || '',
                                    [lo.code]: e.target.value,
                                  },
                                })
                              }
                            />
                          ))}
                        </div>
                      </div>

                      {/* Match Subrounds Blueprint Editor (Shared across all Matches in this Round) */}
                      <div style={{ borderTop: '1px solid var(--color-rule)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                          <div>
                            <span className="form-label" style={{ color: 'var(--color-accent)' }}>
                              Match Subrounds Blueprint (Objective · Subjective · Buzzer)
                            </span>
                            <div className="panel-subtext" style={{ fontSize: '0.7rem' }}>
                              Every Match in Round {r.index} inherits these Subrounds, timers, passing rules, and Match-Scoped Matrix Scoresheet blocks.
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="tool-btn accent"
                              disabled={isCompleted}
                              style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                              onClick={() => {
                                const preset = createStandardSubroundPresets('OBJ_SUBJ_BUZZ', r.id);
                                mutateQuiz((qz) => ({
                                  ...qz,
                                  rounds: qz.rounds.map((rd) => {
                                    if (rd.id !== r.id) return rd;
                                    const updatedR: RoundConfig = { ...rd, subrounds: preset };
                                    return {
                                      ...updatedR,
                                      matches: (rd.matches || []).map((m) =>
                                        autoPartitionMatchQuestionsIntoSubrounds(updatedR, m, questionById)
                                      ),
                                    };
                                  }),
                                }));
                                setFeedback({ kind: 'ok', text: `Applied 3-Subround blueprint (Objective, Subjective, Buzzer) to Round ${r.index} and auto-sorted questions.` });
                              }}
                            >
                              Preset: Obj + Subj + Buzzer
                            </button>
                            <button
                              type="button"
                              className="tool-btn"
                              disabled={isCompleted}
                              style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                              onClick={() => {
                                const nextSrIdx = (r.subrounds?.length || 0) + 1;
                                const newSr: SubroundConfig = {
                                  id: `${r.id}_SR_${Date.now().toString(36).toUpperCase()}`,
                                  index: nextSrIdx,
                                  title: { mr: `उपफेरी ${nextSrIdx}`, hi: `उप-राउंड ${nextSrIdx}`, en: `Subround ${nextSrIdx}` },
                                  mode: 'DIRECT_ONLY',
                                  allocationMode: 'TURN_BASED',
                                  timerDurationSeconds: 30,
                                  targetQuestionsPerTeam: 3,
                                  promptMatrixAfter: true,
                                  scoringRule: {
                                    directCorrectHalfPoints: 20,
                                    directWrongHalfPoints: 0,
                                    passBounceCorrectHalfPoints: 0,
                                    passBounceWrongHalfPoints: 0,
                                    maxPasses: 0,
                                  },
                                };
                                handleUpdateRound(r.id, { subrounds: [...(r.subrounds || []), newSr] });
                              }}
                            >
                              + Add Subround
                            </button>
                            {hasExplicitSubrounds(r) && (
                              <button
                                type="button"
                                className="tool-btn"
                                disabled={isCompleted}
                                style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                                onClick={() => {
                                  mutateQuiz((qz) => ({
                                    ...qz,
                                    rounds: qz.rounds.map((rd) =>
                                      rd.id !== r.id
                                        ? rd
                                        : {
                                            ...rd,
                                            matches: (rd.matches || []).map((m) =>
                                              autoPartitionMatchQuestionsIntoSubrounds(rd, m, questionById)
                                            ),
                                          }
                                    ),
                                  }));
                                  setFeedback({ kind: 'ok', text: `Auto-partitioned Round ${r.index} match questions into subrounds by type.` });
                                }}
                              >
                                Auto-Sort Qs
                              </button>
                            )}
                          </div>
                        </div>

                        {(r.subrounds || []).length === 0 ? (
                          <div className="panel-subtext" style={{ fontSize: '0.72rem', fontStyle: 'italic' }}>
                            No subrounds configured (legacy flat match mode). Click &ldquo;Preset: Obj + Subj + Buzzer&rdquo; to enable structured subrounds.
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {(r.subrounds || []).map((sr, srIdx) => (
                              <div
                                key={sr.id}
                                style={{
                                  display: 'grid',
                                  gridTemplateColumns: '32px minmax(120px, 1.3fr) minmax(120px, 1.3fr) 125px 72px 72px 72px auto',
                                  gap: '6px',
                                  alignItems: 'center',
                                  padding: '6px 8px',
                                  borderRadius: '6px',
                                  backgroundColor: 'var(--color-paper-2)',
                                  border: '1px solid var(--color-rule)',
                                }}
                              >
                                <span style={{ fontWeight: 800, fontSize: '0.72rem', color: 'var(--color-accent)', textAlign: 'center' }}>
                                  #{srIdx + 1}
                                </span>
                                <input
                                  className="form-input"
                                  style={{ height: '28px', fontSize: '0.74rem' }}
                                  disabled={isCompleted}
                                  placeholder="English title"
                                  value={sr.title?.en || ''}
                                  onChange={(e) => {
                                    const next = (r.subrounds || []).map((x) =>
                                      x.id === sr.id ? { ...x, title: { ...x.title, en: e.target.value } } : x
                                    );
                                    handleUpdateRound(r.id, { subrounds: next });
                                  }}
                                />
                                <input
                                  className="form-input"
                                  style={{ height: '28px', fontSize: '0.74rem' }}
                                  disabled={isCompleted}
                                  placeholder="मराठी शीर्षक"
                                  value={sr.title?.mr || ''}
                                  onChange={(e) => {
                                    const next = (r.subrounds || []).map((x) =>
                                      x.id === sr.id ? { ...x, title: { ...x.title, mr: e.target.value } } : x
                                    );
                                    handleUpdateRound(r.id, { subrounds: next });
                                  }}
                                />
                                <select
                                  className="form-select"
                                  style={{ height: '28px', fontSize: '0.72rem' }}
                                  disabled={isCompleted}
                                  value={sr.mode}
                                  onChange={(e) => {
                                    const mode = e.target.value as SubroundConfig['mode'];
                                    const next = (r.subrounds || []).map((x) =>
                                      x.id === sr.id
                                        ? { ...x, mode, allocationMode: mode === 'BUZZER' ? ('BUZZER' as const) : ('TURN_BASED' as const) }
                                        : x
                                    );
                                    handleUpdateRound(r.id, { subrounds: next });
                                  }}
                                >
                                  <option value="DIRECT_ONLY">No Pass</option>
                                  <option value="PASS_BOUNCE">Pass/Bounce</option>
                                  <option value="BUZZER">⚡ Buzzer</option>
                                  <option value="RAPID_FIRE">Rapid Fire</option>
                                </select>
                                <input
                                  type="number"
                                  className="form-input"
                                  style={{ height: '28px', fontSize: '0.72rem' }}
                                  disabled={isCompleted}
                                  title="Timer (sec)"
                                  value={sr.timerDurationSeconds ?? 30}
                                  onChange={(e) => {
                                    const next = (r.subrounds || []).map((x) =>
                                      x.id === sr.id ? { ...x, timerDurationSeconds: Number(e.target.value) } : x
                                    );
                                    handleUpdateRound(r.id, { subrounds: next });
                                  }}
                                />
                                <input
                                  type="number"
                                  className="form-input"
                                  style={{ height: '28px', fontSize: '0.72rem' }}
                                  disabled={isCompleted}
                                  title="Correct +Pts"
                                  value={(sr.mode === 'BUZZER' ? sr.buzzerCorrectHalfPoints ?? sr.scoringRule?.directCorrectHalfPoints ?? 20 : sr.scoringRule?.directCorrectHalfPoints ?? 20) / 2}
                                  onChange={(e) => {
                                    const hp = Math.round(Number(e.target.value) * 2);
                                    const next = (r.subrounds || []).map((x) =>
                                      x.id === sr.id
                                        ? {
                                            ...x,
                                            buzzerCorrectHalfPoints: x.mode === 'BUZZER' ? hp : x.buzzerCorrectHalfPoints,
                                            scoringRule: {
                                              directCorrectHalfPoints: hp,
                                              directWrongHalfPoints: x.scoringRule?.directWrongHalfPoints ?? 0,
                                              passBounceCorrectHalfPoints: x.scoringRule?.passBounceCorrectHalfPoints ?? 0,
                                              passBounceWrongHalfPoints: x.scoringRule?.passBounceWrongHalfPoints ?? 0,
                                              maxPasses: x.scoringRule?.maxPasses ?? 0,
                                            },
                                          }
                                        : x
                                    );
                                    handleUpdateRound(r.id, { subrounds: next });
                                  }}
                                />
                                <input
                                  type="number"
                                  className="form-input"
                                  style={{ height: '28px', fontSize: '0.72rem' }}
                                  disabled={isCompleted}
                                  title="Wrong Penalty (-Pts)"
                                  min={0}
                                  value={Math.abs(sr.mode === 'BUZZER' ? sr.buzzerWrongPenaltyHalfPoints ?? 0 : sr.scoringRule?.directWrongHalfPoints ?? 0) / 2}
                                  onChange={(e) => {
                                    const hp = Math.round(Math.abs(Number(e.target.value)) * 2);
                                    const next = (r.subrounds || []).map((x) =>
                                      x.id === sr.id
                                        ? {
                                            ...x,
                                            buzzerWrongPenaltyHalfPoints: x.mode === 'BUZZER' ? hp : x.buzzerWrongPenaltyHalfPoints,
                                            scoringRule: {
                                              directCorrectHalfPoints: x.scoringRule?.directCorrectHalfPoints ?? 20,
                                              directWrongHalfPoints: hp,
                                              passBounceCorrectHalfPoints: x.scoringRule?.passBounceCorrectHalfPoints ?? 0,
                                              passBounceWrongHalfPoints: x.scoringRule?.passBounceWrongHalfPoints ?? 0,
                                              maxPasses: x.scoringRule?.maxPasses ?? 0,
                                            },
                                          }
                                        : x
                                    );
                                    handleUpdateRound(r.id, { subrounds: next });
                                  }}
                                />
                                <button
                                  type="button"
                                  className="tool-btn danger"
                                  disabled={isCompleted}
                                  style={{ padding: '2px 7px', fontSize: '0.7rem' }}
                                  title="Delete subround (keeps questions safely in match)"
                                  onClick={() => {
                                    setConfirmSpec({
                                      severity: 'warn',
                                      title: `Remove Subround "${sr.title?.en || sr.title?.mr}"?`,
                                      message: 'Questions inside this subround will be safely moved into the remaining subround (or kept flat if this is the last subround).',
                                      confirmLabel: 'Remove Subround',
                                      onConfirm: () => {
                                        mutateQuiz((qz) => ({
                                          ...qz,
                                          rounds: qz.rounds.map((rd) => {
                                            if (rd.id !== r.id) return rd;
                                            const remaining = (rd.subrounds || [])
                                              .filter((x) => x.id !== sr.id)
                                              .map((x, idx) => ({ ...x, index: idx + 1 }));
                                            return { ...rd, subrounds: remaining.length > 0 ? remaining : undefined };
                                          }),
                                        }));
                                      },
                                    });
                                  }}
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Part B: Authentic SVG Tournament Bracket Visualizer & Editor (Items #4 & #5) */}
              <div style={{ borderTop: '1px solid var(--color-rule)', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <span className="panel-title">Tournament Bracket Visualizer &amp; Match Canvas</span>
                    <div className="panel-subtext">
                      All matches in Stage 1 run as <strong>Round 1</strong>; winners flow right into <strong>Round 2</strong> ➔ <strong>Finale</strong>. Drag teams between matches inside a stage to rebalance.
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                    <label className="form-field" style={{ width: '120px' }}>
                      <span className="form-label">Teams / Match</span>
                      <input type="number" className="form-input" min={2} max={12} value={teamsPerHeat} onChange={(e) => setTeamsPerHeat(Number(e.target.value))} />
                    </label>
                    <label className="form-field" style={{ width: '120px' }}>
                      <span className="form-label">Top X Advance</span>
                      <input type="number" className="form-input" min={1} max={10} value={advancePerHeat} onChange={(e) => setAdvancePerHeat(Number(e.target.value))} />
                    </label>
                    <button type="button" className="tool-btn accent" disabled={isCompleted} onClick={handleGenerateTournamentHeats}>
                      Build Bracket ({effectiveFixtures.length} Slots)
                    </button>
                    {onOpenLiveBracketDraw && (() => {
                      const drawCheck = canRunPreQuizBracketDraw(selectedQuiz);
                      return (
                        <button
                          type="button"
                          className="tool-btn"
                          data-testid="builder-open-live-draw-btn"
                          disabled={!drawCheck.allowed}
                          title={drawCheck.allowed ? 'Run a transparent animated team draw on the Audience Projector' : drawCheck.reason}
                          onClick={() => onOpenLiveBracketDraw(selectedQuiz.id)}
                        >
                          {drawCheck.allowed ? '🎲 Live Transparent Draw' : '🔒 Draw Locked'}
                        </button>
                      );
                    })()}
                  </div>
                </div>

                <TournamentBracketCanvas
                  rounds={selectedQuiz.rounds}
                  isCompleted={isCompleted}
                  resolveSlotLabel={resolveSlotLabel}
                  onMoveSlotBetweenMatches={handleMoveSlotBetweenHeats}
                  onUpdateRoundAdvancement={(roundId, rule) => {
                    mutateQuiz((qz) => ({
                      ...qz,
                      rounds: refreshDownstreamSeedSources(
                        qz.rounds.map((r) => (r.id === roundId ? { ...r, advancementRule: rule } : r))
                      ),
                    }));
                  }}
                  onAdvanceRound={handleAdvanceTournamentStage}
                />
              </div>
            </div>
          )}

          {/* TAB 3: ROUND QUESTIONS — SIMPLE LIST / SPLIT PICKER / MINDMAP CANVAS + TEAM BADGE (Item #6) */}
          {builderTab === 'QUESTIONS' && activeRoundForQs && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {/* View Switcher + Round Pills */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {selectedQuiz.rounds.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className={`tool-btn ${activeRoundForQs.id === r.id ? 'accent' : ''}`}
                      onClick={() => setActiveRoundIdForQs(r.id)}
                    >
                      R{r.index}: {r.title?.en || r.title?.mr} ({r.questionIds.length})
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                  <button type="button" className={`tool-btn ${questionsViewMode === 'SIMPLE' ? 'accent' : ''}`} style={{ fontSize: '0.74rem' }} onClick={() => setQuestionsViewMode('SIMPLE')}>
                    Simple List
                  </button>
                  <button type="button" className={`tool-btn ${questionsViewMode === 'SPLIT' ? 'accent' : ''}`} style={{ fontSize: '0.74rem' }} onClick={() => setQuestionsViewMode('SPLIT')}>
                    Split Picker
                  </button>
                  <button type="button" className={`tool-btn ${questionsViewMode === 'MINDMAP' ? 'accent' : ''}`} style={{ fontSize: '0.74rem' }} onClick={() => setQuestionsViewMode('MINDMAP')}>
                    Mindmap Canvas
                  </button>
                  <button type="button" className={`tool-btn ${questionsViewMode === 'GRAPH' ? 'accent' : ''}`} style={{ fontSize: '0.74rem' }} onClick={() => setQuestionsViewMode('GRAPH')}>
                    Graph View
                  </button>
                </div>
              </div>

              {questionsViewMode === 'GRAPH' ? (
                <QuizGraphVisualizer
                  quizTitle={selectedQuiz.title}
                  rounds={selectedQuiz.rounds}
                  questionById={questionById}
                  resolveSlotLabel={resolveSlotLabel}
                />
              ) : questionsViewMode === 'MINDMAP' ? (
                <QuizMindmapCanvas
                  quizTitle={selectedQuiz.title}
                  rounds={selectedQuiz.rounds}
                  questionById={questionById}
                  isCompleted={isCompleted}
                  resolveSlotLabel={resolveSlotLabel}
                  onMoveQuestionToMatch={handleMoveQuestionBetweenMatches}
                  onRemoveQuestionFromMatch={handleRemoveQuestionFromMatch}
                  onDistributeRoundEvenly={handleDistributeRoundQuestionsEvenly}
                  onOpenAddQuestionsForMatch={(rId, mId) => {
                    setActiveRoundIdForQs(rId);
                    setActiveMatchIdForQs(mId);
                    setQuestionsViewMode('SPLIT');
                  }}
                />
              ) : (() => {
                const roundMatches = activeRoundForQs.matches && activeRoundForQs.matches.length > 0 ? activeRoundForQs.matches : [];
                const activeMatchId = activeMatchForQs?.id || roundMatches[0]?.id || '';
                const activeMatchQIds =
                  activeMatchForQs && hasExplicitSubrounds(activeRoundForQs) && activeSubroundIdForQs !== 'ALL'
                    ? getMatchSubroundBuckets(activeRoundForQs, activeMatchForQs).find((b) => b.subround.id === activeSubroundIdForQs)?.questionIds || []
                    : activeMatchForQs
                    ? activeMatchForQs.questionIds
                    : activeRoundForQs.questionIds;
                const allRoundMatchTargets = selectedQuiz.rounds.flatMap((r) =>
                  (r.matches && r.matches.length > 0
                    ? r.matches
                    : [{ id: `${r.id}_M1`, title: 'Main Match' }]
                  ).map((m) => ({
                    key: `${r.id}::${m.id}`,
                    roundId: r.id,
                    matchId: m.id,
                    label: (r.matches?.length || 0) > 1 ? `R${r.index} · ${m.title}` : `R${r.index}`,
                  }))
                );
                return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {roundMatches.length > 1 && (
                    <div
                      className="quiet-well"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '8px 10px' }}
                    >
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-accent)' }}>
                          Round {activeRoundForQs.index} Matches:
                        </span>
                        {roundMatches.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            className={`tool-btn ${activeMatchId === m.id ? 'accent' : ''}`}
                            style={{ fontSize: '0.72rem', padding: '3px 9px' }}
                            onClick={() => setActiveMatchIdForQs(m.id)}
                          >
                            {m.title} ({m.questionIds.length} Qs)
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="tool-btn"
                        disabled={isCompleted || activeRoundForQs.questionIds.length === 0}
                        style={{ fontSize: '0.72rem' }}
                        onClick={() => handleDistributeRoundQuestionsEvenly(activeRoundForQs.id)}
                      >
                        ⇄ Distribute Round Qs Evenly
                      </button>
                    </div>
                  )}
                  {hasExplicitSubrounds(activeRoundForQs) && activeMatchForQs && (
                    <div
                      className="quiet-well"
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', padding: '7px 10px' }}
                    >
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-accent)' }}>
                        Subrounds in {activeMatchForQs.title}:
                      </span>
                      <button
                        type="button"
                        className={`tool-btn ${activeSubroundIdForQs === 'ALL' ? 'accent' : ''}`}
                        style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                        onClick={() => setActiveSubroundIdForQs('ALL')}
                      >
                        All ({activeMatchForQs.questionIds.length})
                      </button>
                      {getMatchSubroundBuckets(activeRoundForQs, activeMatchForQs).map((b) => (
                        <button
                          key={b.subround.id}
                          type="button"
                          className={`tool-btn ${activeSubroundIdForQs === b.subround.id ? 'accent' : ''}`}
                          style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                          onClick={() => setActiveSubroundIdForQs(b.subround.id)}
                        >
                          {b.subround.index}. {b.subround.mode === 'BUZZER' ? '⚡ ' : ''}
                          {b.subround.title?.en || b.subround.title?.mr} ({b.questionIds.length} Qs)
                        </button>
                      ))}
                    </div>
                  )}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns:
                      questionsViewMode === 'SPLIT' || showQuickAddDrawer
                        ? 'minmax(280px, 5fr) minmax(0, 7fr)'
                        : '1fr',
                    gap: '14px',
                    alignItems: 'start',
                  }}
                >
                  {(questionsViewMode === 'SPLIT' || showQuickAddDrawer) && (
                    <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '620px', overflowY: 'auto' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 'var(--text-sm)' }}>
                          Add to {activeMatchForQs ? activeMatchForQs.title : `R${activeRoundForQs.index}`} ({pickerQuestions.length})
                        </strong>
                        {questionsViewMode === 'SIMPLE' && (
                          <button type="button" className="tool-btn" style={{ padding: '1px 6px', fontSize: '0.7rem' }} onClick={() => setShowQuickAddDrawer(false)}>Close</button>
                        )}
                      </div>
                      <input className="form-input" placeholder="Search questions..." value={qPickerSearch} onChange={(e) => setQPickerSearch(e.target.value)} />
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <select className="filter-select" style={{ flex: 1 }} value={qPickerSubject} onChange={(e) => setQPickerSubject(e.target.value)}>
                          <option value="ALL">All Subjects</option>
                          {uniqueLibSubjects.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                        <label style={{ fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <input type="checkbox" checked={qPickerOnlyUnused} onChange={(e) => setQPickerOnlyUnused(e.target.checked)} />
                          Unused
                        </label>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        {pickerQuestions.slice(0, 60).map((q) => {
                          const assignedRoundIdx = roundAssignedMap.get(q.id);
                          const inThisMatch = activeMatchQIds.includes(q.id);
                          return (
                            <div
                              key={q.id}
                              style={{
                                padding: '6px 8px',
                                borderRadius: '6px',
                                border: '1px solid var(--color-rule)',
                                backgroundColor: 'var(--color-paper-2)',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '8px',
                              }}
                            >
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' }}>
                                  <span className="status-pill cool" style={{ fontSize: '0.62rem' }}>{getQuestionTypeMeta(q.typeId).shortLabel}</span>
                                  <span className="panel-subtext" style={{ fontSize: '0.66rem' }}>{q.subjectTag || 'General'} · {q.difficulty || 'MED'}</span>
                                  {assignedRoundIdx && <span className="status-pill warn" style={{ fontSize: '0.62rem' }}>In R{assignedRoundIdx}</span>}
                                </div>
                                <div style={{ fontSize: '0.75rem', fontWeight: 600, marginTop: '2px', lineHeight: 1.25 }}>
                                  {q.prompt?.mr || q.prompt?.en}
                                </div>
                              </div>
                              <button
                                type="button"
                                className="tool-btn accent"
                                disabled={isCompleted || inThisMatch}
                                style={{ padding: '2px 8px', fontSize: '0.7rem', flexShrink: 0 }}
                                onClick={() => handleAddQuestionToMatch(q, activeRoundForQs.id, activeMatchId)}
                              >
                                {inThisMatch ? 'Added' : '+ Add'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Active Match Ordered List with Assigned Team Badges */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div className="quiet-well" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: 'var(--text-xs)' }}>
                      <span>
                        <strong>{activeMatchForQs ? `${activeMatchForQs.title} · ` : ''}Subject Fairness:</strong>{' '}
                        {activeRoundFairness?.isBalanced ? '✓ Balanced across teams' : activeRoundFairness?.warnings[0] || 'Check cycles'}
                      </span>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        {questionsViewMode === 'SIMPLE' && !showQuickAddDrawer && (
                          <button type="button" className="tool-btn accent" disabled={isCompleted} onClick={() => setShowQuickAddDrawer(true)}>
                            + Add Questions
                          </button>
                        )}
                        <button
                          type="button"
                          className="tool-btn"
                          disabled={isCompleted || activeMatchQIds.length < 2}
                          onClick={() => {
                            const teamCount = Math.max(1, activeMatchForQs?.participantSlotIds.length || effectiveFixtures.length);
                            const orderedIds = autoOrderBySubjectCycles(activeMatchQIds, questionById, teamCount);
                            mutateQuiz((qz) => ({
                              ...qz,
                              rounds: qz.rounds.map((r) => {
                                if (r.id !== activeRoundForQs.id) return r;
                                const nextMatches = (r.matches || []).map((m) =>
                                  m.id === activeMatchId ? { ...m, questionIds: orderedIds } : m
                                );
                                return syncRoundQuestionUnion({ ...r, matches: nextMatches });
                              }),
                            }));
                          }}
                        >
                          Auto-Balance Subjects
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      {activeMatchQIds.length === 0 ? (
                        <div className="quiet-well" style={{ textAlign: 'center', padding: '24px' }}>
                          No questions in {activeMatchForQs ? activeMatchForQs.title : `Round ${activeRoundForQs.index}`} yet. Click <strong>+ Add Questions</strong> to assign from the library.
                        </div>
                      ) : (
                        activeMatchQIds.map((qId, idx) => {
                          const q = questionById.get(qId);
                          const isBuzzerQ = isQuestionBuzzerInMatch(activeRoundForQs, activeMatchForQs, qId);
                          const teamBadge = getAssignedTeamLabelForQuestion(activeRoundForQs, activeMatchForQs, idx);
                          return (
                            <div
                              key={`${qId}-${idx}`}
                              draggable={!isCompleted}
                              onDragStart={() => setDraggedQIdx(idx)}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={() => {
                                if (draggedQIdx !== null) handleReorderMatchQuestions(activeRoundForQs.id, activeMatchId, draggedQIdx, idx);
                                setDraggedQIdx(null);
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                padding: '7px 10px',
                                borderRadius: '6px',
                                border: `1px solid ${isBuzzerQ ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                                backgroundColor: isBuzzerQ ? 'var(--color-accent-soft)' : 'var(--color-paper-2)',
                                cursor: isCompleted ? 'default' : 'grab',
                              }}
                            >
                              <span className="num" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-muted)', width: '36px', flexShrink: 0 }}>
                                ⋮⋮ #{idx + 1}
                              </span>
                              <span
                                className={`status-pill ${isBuzzerQ ? 'warn' : 'ok'}`}
                                style={{ fontSize: '0.68rem', flexShrink: 0 }}
                                title={isBuzzerQ ? 'Open Buzzer Question — assigned live to physical buzzer winner (does not consume a regular turn)' : 'Scheduled Regular Turn Team / Slot'}
                              >
                                {teamBadge}
                              </span>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: '0.78rem', fontWeight: 600, lineHeight: 1.25 }}>
                                  {q?.prompt?.mr || q?.prompt?.en || qId}
                                </div>
                                <div className="panel-subtext" style={{ fontSize: '0.68rem' }}>
                                  {q ? `${getQuestionTypeMeta(q.typeId).shortLabel} · ${q.subjectTag || 'General'} · ${q.difficulty || 'MED'} · ${q.timerDurationSeconds || 30}s` : 'Missing question ref'}
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexShrink: 0 }}>
                                <button
                                  type="button"
                                  className={`tool-btn ${isBuzzerQ ? 'accent' : ''}`}
                                  disabled={isCompleted}
                                  style={{ padding: '2px 7px', fontSize: '0.66rem' }}
                                  title="Toggle this question between Regular Turn-Based and Physical Buzzer (scoped to this quiz only; configure Buzzer +/- pts in Tab 2)"
                                  onClick={() => handleToggleQuestionDeliveryMode(activeRoundForQs.id, activeMatchId, qId)}
                                >
                                  {isBuzzerQ ? '⚡ Buzzer' : 'Regular'}
                                </button>
                                {allRoundMatchTargets.length > 1 && (
                                  <select
                                    className="filter-select"
                                    disabled={isCompleted}
                                    style={{ height: '24px', fontSize: '0.68rem', padding: '0 4px' }}
                                    value={`${activeRoundForQs.id}::${activeMatchId}`}
                                    onChange={(e) => {
                                      const [toRId, toMId] = e.target.value.split('::');
                                      if (toRId && toMId) {
                                        handleMoveQuestionBetweenMatches(qId, activeRoundForQs.id, activeMatchId, toRId, toMId);
                                      }
                                    }}
                                  >
                                    {allRoundMatchTargets.map((t) => (
                                      <option key={t.key} value={t.key}>{t.label}</option>
                                    ))}
                                  </select>
                                )}
                                <button type="button" className="tool-btn" disabled={isCompleted || idx === 0} style={{ padding: '1px 5px', fontSize: '0.68rem' }} onClick={() => handleReorderMatchQuestions(activeRoundForQs.id, activeMatchId, idx, idx - 1)}>↑</button>
                                <button type="button" className="tool-btn" disabled={isCompleted || idx === activeMatchQIds.length - 1} style={{ padding: '1px 5px', fontSize: '0.68rem' }} onClick={() => handleReorderMatchQuestions(activeRoundForQs.id, activeMatchId, idx, idx + 1)}>↓</button>
                                <button type="button" className="tool-btn danger" disabled={isCompleted} style={{ padding: '1px 6px', fontSize: '0.68rem' }} onClick={() => handleRemoveQuestionFromMatch(qId, activeRoundForQs.id, activeMatchId)}>×</button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
                </div>
                );
              })()}
            </div>
          )}

          {/* TAB 4: FIRST-PRINCIPLES 2-COLUMN DRAG-DROP FIXTURE MAPPER (Item #7) */}
          {builderTab === 'FIXTURES' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Clear 2-Step Header + Progress Bar */}
              <div className="quiet-well" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <strong style={{ fontSize: 'var(--text-sm)' }}>
                    Step 1: Choose Total Fixture Slots ➔ Step 2: Drag or Pick Real Schools into Each Slot
                  </strong>
                  <div className="panel-subtext">
                    Mapped: <strong>{mappedSlotCount} / {effectiveFixtures.length}</strong> slots. Projector &amp; Certificates will display <strong>Team A — &lt;Team Name&gt;</strong>.
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)' }}>
                    Total Slots:
                    <input
                      type="number"
                      className="form-input"
                      disabled={isCompleted}
                      style={{ width: '66px', height: '30px' }}
                      min={2}
                      max={26}
                      value={effectiveFixtures.length}
                      onChange={(e) => applyFixtureSlotsUpdate(generateFixtureSlots(Number(e.target.value), effectiveFixtures))}
                    />
                  </label>
                  <button
                    type="button"
                    className="tool-btn"
                    disabled={isCompleted || unassignedMasterTeams.length === 0}
                    onClick={() => {
                      const pool = [...unassignedMasterTeams];
                      const nextSlots = effectiveFixtures.map((s) => {
                        if (s.mappedTeamId || pool.length === 0) return s;
                        const nextTeam = pool.shift()!;
                        return { ...s, mappedTeamId: nextTeam.id };
                      });
                      applyFixtureSlotsUpdate(nextSlots);
                    }}
                  >
                    Auto-Fill Empty Slots
                  </button>
                  <button type="button" className="tool-btn accent" disabled={isCompleted} onClick={() => setShowQuickTeamForm((p) => !p)}>
                    {showQuickTeamForm ? 'Close Form' : '+ Register Real Team (with POC)'}
                  </button>
                </div>
              </div>

              {showQuickTeamForm && (
                <form className="quiet-well" onSubmit={handleQuickRegisterTeam} style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderColor: 'var(--color-accent)' }}>
                  <strong style={{ fontSize: 'var(--text-sm)' }}>Register New School Team + Teacher POC</strong>
                  <div className="form-grid-3">
                    <input className="form-input" placeholder="Team Name (e.g. Shivneri)" value={qtName} onChange={(e) => setQtName(e.target.value)} />
                    <input className="form-input" placeholder="School / Institution Name" value={qtSchool} onChange={(e) => setQtSchool(e.target.value)} />
                    <input className="form-input" placeholder="Participants (comma-separated)" value={qtMembers} onChange={(e) => setQtMembers(e.target.value)} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                    <input className="form-input" placeholder="POC Name (Teacher-in-Charge)" value={qtPocName} onChange={(e) => setQtPocName(e.target.value)} />
                    <input className="form-input" placeholder="POC Role" value={qtPocRole} onChange={(e) => setQtPocRole(e.target.value)} />
                    <input className="form-input" placeholder="POC Mobile (10 digits)" value={qtPocMobile} onChange={(e) => setQtPocMobile(e.target.value)} />
                    <select className="form-select" value={qtMapToSlotId} onChange={(e) => setQtMapToSlotId(e.target.value)}>
                      <option value="">Map Directly to Slot...</option>
                      {effectiveFixtures.map((s) => (
                        <option key={s.slotId} value={s.slotId}>{s.slotLabel} ({s.tableBadge})</option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="tool-btn accent" style={{ alignSelf: 'flex-start' }}>Save Team &amp; Map</button>
                </form>
              )}

              {/* 2-Column Drag-Drop Fixture Workbench */}
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 4fr) minmax(0, 8fr)', gap: '14px', alignItems: 'start' }}>
                {/* Left: Unassigned Registered Teams Pool */}
                <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '540px', overflowY: 'auto' }}>
                  <strong style={{ fontSize: 'var(--text-sm)' }}>Registered Teams Pool ({unassignedMasterTeams.length} available)</strong>
                  <div className="panel-subtext" style={{ fontSize: '0.7rem' }}>Drag any team card onto a Fixture Slot on the right.</div>
                  <input className="form-input" placeholder="Search registered teams..." value={teamPoolSearch} onChange={(e) => setTeamPoolSearch(e.target.value)} />
                  {unassignedMasterTeams.length === 0 ? (
                    <div className="panel-subtext" style={{ padding: '12px', textAlign: 'center', fontStyle: 'italic' }}>
                      All registered teams are mapped (or click + Register Real Team above).
                    </div>
                  ) : (
                    unassignedMasterTeams.map((t) => {
                      const poc = t.pocs?.[0];
                      return (
                        <div
                          key={t.id}
                          draggable={!isCompleted}
                          onDragStart={() => setDraggedTeamIdForSlot(t.id)}
                          onDragEnd={() => {
                            setDraggedTeamIdForSlot(null);
                            setDropSlotId(null);
                          }}
                          style={{
                            padding: '8px 10px',
                            borderRadius: '8px',
                            border: '1px solid var(--color-rule)',
                            backgroundColor: 'var(--color-paper-2)',
                            cursor: isCompleted ? 'default' : 'grab',
                          }}
                        >
                          <div style={{ fontWeight: 700, fontSize: 'var(--text-xs)' }}>⋮⋮ {t.teamName}</div>
                          <div className="panel-subtext" style={{ fontSize: '0.7rem' }}>{t.schoolName}</div>
                          {(poc?.name || t.contactTeacher) && (
                            <div className="panel-subtext" style={{ fontSize: '0.68rem', color: 'var(--color-cool)' }}>
                              POC: {poc?.name || t.contactTeacher} ({poc?.mobile || t.contactPhone || 'No mobile'})
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Right: Visual Fixture Slot Drop Zones */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))', gap: '10px' }}>
                  {effectiveFixtures.map((slot) => {
                    const mapped = slot.mappedTeamId ? masterTeamById.get(slot.mappedTeamId) : undefined;
                    const heatLabel = getSlotHeatLabel(slot);
                    const isDropHere = dropSlotId === slot.slotId;
                    const pocSummary = mapped?.pocs?.length
                      ? mapped.pocs.map((p) => `${p.name} (${p.mobile || '—'})`).join(' · ')
                      : mapped?.contactTeacher
                      ? `${mapped.contactTeacher} (${mapped.contactPhone || '—'})`
                      : '';
                    return (
                      <div
                        key={slot.slotId}
                        onDragOver={(e) => {
                          if (!isCompleted && draggedTeamIdForSlot) {
                            e.preventDefault();
                            setDropSlotId(slot.slotId);
                          }
                        }}
                        onDragLeave={() => setDropSlotId(null)}
                        onDrop={() => {
                          if (!isCompleted && draggedTeamIdForSlot) {
                            const nextSlots = effectiveFixtures.map((s) =>
                              s.slotId === slot.slotId ? { ...s, mappedTeamId: draggedTeamIdForSlot } : s
                            );
                            applyFixtureSlotsUpdate(nextSlots);
                          }
                          setDraggedTeamIdForSlot(null);
                          setDropSlotId(null);
                        }}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '10px',
                          border: `2px ${isDropHere ? 'dashed var(--color-accent)' : `solid ${mapped ? 'var(--color-ok)' : 'var(--color-rule)'}`}`,
                          backgroundColor: isDropHere ? 'var(--color-accent-soft)' : 'var(--color-paper-2)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                          <span className="status-pill cool" style={{ fontSize: '0.7rem' }}>
                            {slot.slotLabel} · {slot.tableBadge}
                          </span>
                          {heatLabel ? (
                            <span className="status-pill" style={{ fontSize: '0.64rem' }}>{heatLabel}</span>
                          ) : (
                            <span className={`status-pill ${mapped ? 'ok' : 'warn'}`} style={{ fontSize: '0.64rem' }}>
                              {mapped ? '✓ Mapped' : 'Drop Team Here'}
                            </span>
                          )}
                        </div>
                        <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
                          {formatFixtureTeamLabel(slot, mapped)}
                        </div>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <select
                            className="form-select"
                            style={{ flex: 1, height: '30px', fontSize: '0.74rem' }}
                            disabled={isCompleted}
                            value={slot.mappedTeamId || ''}
                            onChange={(e) => {
                              const nextTeamId = e.target.value || undefined;
                              const nextSlots = effectiveFixtures.map((s) =>
                                s.slotId === slot.slotId ? { ...s, mappedTeamId: nextTeamId } : s
                              );
                              applyFixtureSlotsUpdate(nextSlots);
                            }}
                          >
                            <option value="">— Placeholder ({slot.slotLabel}) —</option>
                            {realMasterTeams
                              .filter((t) => t.id === slot.mappedTeamId || !mappedTeamIdSet.has(t.id))
                              .map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.teamName} ({t.schoolName})
                                </option>
                              ))}
                          </select>
                          {mapped && (
                            <button
                              type="button"
                              className="tool-btn"
                              disabled={isCompleted}
                              style={{ padding: '2px 7px', fontSize: '0.72rem' }}
                              title="Unassign slot"
                              onClick={() => {
                                const nextSlots = effectiveFixtures.map((s) =>
                                  s.slotId === slot.slotId ? { ...s, mappedTeamId: undefined } : s
                                );
                                applyFixtureSlotsUpdate(nextSlots);
                              }}
                            >
                              ×
                            </button>
                          )}
                        </div>
                        {pocSummary && (
                          <div className="panel-subtext" style={{ fontSize: '0.68rem', color: 'var(--color-cool)' }}>
                            POC: {pocSummary}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Dedicated Create New Quiz Modal (Item #9: Dates, Venue, Dynamic Officials & Prizes) */}
      <ModalDialog
        isOpen={showCreateModal}
        title="Create New Quiz Competition"
        onClose={() => setShowCreateModal(false)}
        maxWidth="760px"
      >
        <form onSubmit={handleCreateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="form-grid-2">
            <label className="form-field">
              <span className="form-label">Quiz / Event Title *</span>
              <input className="form-input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Annual Inter-School Quiz 2026" />
            </label>
            <label className="form-field">
              <span className="form-label">Organizing Institution *</span>
              <input className="form-input" value={newOrg} onChange={(e) => setNewOrg(e.target.value)} />
            </label>
          </div>

          <div className="form-grid-3">
            <label className="form-field">
              <span className="form-label">Start Date</span>
              <input type="date" className="form-input" value={newStartDate} onChange={(e) => setNewStartDate(e.target.value)} />
            </label>
            <label className="form-field">
              <span className="form-label">End Date (Optional)</span>
              <input type="date" className="form-input" value={newEndDate} onChange={(e) => setNewEndDate(e.target.value)} />
            </label>
            <label className="form-field">
              <span className="form-label">Year</span>
              <input type="number" className="form-input" min={2020} max={2050} value={newYear} onChange={(e) => setNewYear(Number(e.target.value))} />
            </label>
          </div>

          <div className="form-grid-2">
            <label className="form-field">
              <span className="form-label">Venue / Auditorium</span>
              <input className="form-input" value={newVenue} onChange={(e) => setNewVenue(e.target.value)} placeholder="e.g. BVM Main Auditorium, Parbhani" />
            </label>
            <label className="form-field">
              <span className="form-label">Event Mode</span>
              <select className="form-select" value={newType} onChange={(e) => setNewType(e.target.value as any)}>
                <option value="LIVE">Official Live Competition</option>
                <option value="PRACTICE">Practice / Rehearsal</option>
              </select>
            </label>
          </div>

          <div className="form-grid-3">
            <label className="form-field">
              <span className="form-label">Fixture Slots (Team A..Z)</span>
              <input type="number" className="form-input" min={2} max={26} value={newFixtureCount} onChange={(e) => setNewFixtureCount(Number(e.target.value))} />
            </label>
            <label className="form-field">
              <span className="form-label">Stage Theme Template</span>
              <select className="form-select" value={newTemplateId} onChange={(e) => setNewTemplateId(e.target.value)}>
                {allTemplates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span className="form-label">Clone Rounds/Questions From</span>
              <select className="form-select" value={newCloneId} onChange={(e) => setNewCloneId(e.target.value)}>
                <option value="">Start Fresh (Blank Round 1)</option>
                {quizzes.map((q) => (
                  <option key={q.id} value={q.id}>{q.title}</option>
                ))}
              </select>
            </label>
          </div>

          {/* Dynamic Officials / Staff Roster */}
          <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="form-label">Officials &amp; Conducting Team (Dynamic Roles)</span>
              <button
                type="button"
                className="tool-btn"
                style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                onClick={() => setNewOfficials((p) => [...p, { id: `OFF_${Date.now()}`, name: '', role: 'Time Keeper' }])}
              >
                + Add Person
              </button>
            </div>
            {newOfficials.map((off, idx) => (
              <div key={off.id} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr auto', gap: '6px' }}>
                <input
                  className="form-input"
                  placeholder="Person Name (e.g. Prof. Kulkarni)"
                  value={off.name}
                  onChange={(e) => setNewOfficials((p) => p.map((o, i) => (i === idx ? { ...o, name: e.target.value } : o)))}
                />
                <input
                  className="form-input"
                  placeholder="Role (Conductor, Score Keeper, Judge...)"
                  value={off.role}
                  onChange={(e) => setNewOfficials((p) => p.map((o, i) => (i === idx ? { ...o, role: e.target.value } : o)))}
                />
                {newOfficials.length > 1 && (
                  <button type="button" className="tool-btn danger" style={{ padding: '2px 7px' }} onClick={() => setNewOfficials((p) => p.filter((_, i) => i !== idx))}>×</button>
                )}
              </div>
            ))}
          </div>

          {/* Prize Details */}
          <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span className="form-label">Prize Details</span>
            <div className="form-grid-2">
              <input className="form-input" placeholder="1st Prize" value={newPrizeFirst} onChange={(e) => setNewPrizeFirst(e.target.value)} />
              <input className="form-input" placeholder="2nd Prize" value={newPrizeSecond} onChange={(e) => setNewPrizeSecond(e.target.value)} />
              <input className="form-input" placeholder="3rd Prize" value={newPrizeThird} onChange={(e) => setNewPrizeThird(e.target.value)} />
              <input className="form-input" placeholder="Consolation / Participation" value={newPrizeConsolation} onChange={(e) => setNewPrizeConsolation(e.target.value)} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
            <button type="button" className="tool-btn" onClick={() => setShowCreateModal(false)}>Cancel</button>
            <button type="submit" className="tool-btn accent">Create Quiz &amp; Open Builder</button>
          </div>
        </form>
      </ModalDialog>
      <RiskConfirmDialog spec={confirmSpec} onClose={() => setConfirmSpec(null)} />
    </div>
  );
};
