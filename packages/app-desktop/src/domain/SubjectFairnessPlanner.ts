import type { QuestionRecord } from '@quiz/contracts';

export interface SubjectCycleReport {
  cycleIndex: number; // 1-based
  questionIds: string[];
  subjects: string[];
  isUniformSubject: boolean;
  dominantSubject: string;
}

export interface SubjectFairnessAudit {
  teamCount: number;
  totalQuestions: number;
  completeCycles: number;
  remainderCount: number;
  isBalanced: boolean;
  cycles: SubjectCycleReport[];
  subjectCounts: Record<string, number>;
  warnings: string[];
}

/**
 * Evaluates whether a round's questions give every team in a round-robin cycle
 * the same subject/category (e.g. 4 teams x 12 questions => 3 cycles of 4 questions,
 * each cycle all from 1 subject).
 */
export function auditSubjectRoundRobin(
  questionIds: string[],
  questionsById: Map<string, QuestionRecord>,
  teamCount: number
): SubjectFairnessAudit {
  const safeTeams = Math.max(1, teamCount);
  const validIds = questionIds.filter((id) => questionsById.has(id));
  const subjectCounts: Record<string, number> = {};

  for (const id of validIds) {
    const subj = (questionsById.get(id)?.subjectTag || 'General').trim() || 'General';
    subjectCounts[subj] = (subjectCounts[subj] || 0) + 1;
  }

  const completeCycles = Math.floor(validIds.length / safeTeams);
  const remainderCount = validIds.length % safeTeams;
  const cycles: SubjectCycleReport[] = [];
  const warnings: string[] = [];

  if (validIds.length < safeTeams) {
    warnings.push(`Only ${validIds.length} question(s) for ${safeTeams} teams — not enough for 1 full cycle.`);
  }
  if (remainderCount > 0) {
    warnings.push(`${remainderCount} extra question(s) do not form a full ${safeTeams}-team cycle.`);
  }

  for (let c = 0; c < completeCycles; c++) {
    const slice = validIds.slice(c * safeTeams, (c + 1) * safeTeams);
    const subjects = slice.map((id) => (questionsById.get(id)?.subjectTag || 'General').trim() || 'General');
    const unique = Array.from(new Set(subjects));
    const isUniformSubject = unique.length === 1;
    const dominantSubject = unique[0] || 'General';
    cycles.push({
      cycleIndex: c + 1,
      questionIds: slice,
      subjects,
      isUniformSubject,
      dominantSubject,
    });
    if (!isUniformSubject) {
      warnings.push(
        `Cycle ${c + 1} mixes subjects (${unique.join(', ')}) — teams in this cycle get different categories.`
      );
    }
  }

  for (const [subj, count] of Object.entries(subjectCounts)) {
    const rem = count % safeTeams;
    if (rem !== 0) {
      warnings.push(
        `Subject "${subj}" has ${count} question(s); need ${safeTeams - rem} more (or ${rem} fewer) for exact ${safeTeams}-team cycles.`
      );
    }
  }

  const isBalanced =
    completeCycles > 0 &&
    remainderCount === 0 &&
    cycles.every((c) => c.isUniformSubject);

  return {
    teamCount: safeTeams,
    totalQuestions: validIds.length,
    completeCycles,
    remainderCount,
    isBalanced,
    cycles,
    subjectCounts,
    warnings,
  };
}

/**
 * Reorders a round's questionIds so complete subject cycles (each of length teamCount)
 * appear first, followed by any leftover questions at the end.
 */
export function autoOrderBySubjectCycles(
  questionIds: string[],
  questionsById: Map<string, QuestionRecord>,
  teamCount: number
): string[] {
  const safeTeams = Math.max(1, teamCount);
  const buckets = new Map<string, string[]>();

  for (const id of questionIds) {
    const subj = (questionsById.get(id)?.subjectTag || 'General').trim() || 'General';
    const list = buckets.get(subj) ?? [];
    list.push(id);
    buckets.set(subj, list);
  }

  const ordered: string[] = [];
  const leftovers: string[] = [];

  // Pull complete cycles of size safeTeams from each subject bucket in round-robin subject order
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const [, list] of buckets) {
      if (list.length >= safeTeams) {
        ordered.push(...list.splice(0, safeTeams));
        progressed = true;
      }
    }
  }

  for (const [, list] of buckets) {
    if (list.length > 0) leftovers.push(...list);
  }

  return [...ordered, ...leftovers];
}
