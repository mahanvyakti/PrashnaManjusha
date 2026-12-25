import type { StoredQuizRecord } from '../renderer/views/QuizzesHubView';

export type AuditEventCategory =
  | 'LIFECYCLE'
  | 'ROUND_MATCH'
  | 'QUESTION'
  | 'TIMER'
  | 'ANSWER_SCORING'
  | 'BUZZER_PASS'
  | 'SEATING_BRACKET'
  | 'OVERRIDE_UNDO'
  | 'STAGE_DISPLAY';

export type AuditSeverity = 'INFO' | 'NOTICE' | 'EXCEPTION';
export type AuditActorRole = 'CONDUCTOR' | 'ADMIN' | 'SCORER' | 'PARTICIPANT' | 'SYSTEM';

export interface QuizAuditEvent {
  id: string;
  seq: number;
  quizId: string;
  timestampIso: string;
  elapsedSeconds?: number;
  category: AuditEventCategory;
  actionType: string;
  severity: AuditSeverity;
  actorRole: AuditActorRole;
  actorName: string;
  deviceId: string;
  roundId?: string;
  roundLabel?: string;
  matchId?: string;
  matchLabel?: string;
  subroundId?: string;
  subroundLabel?: string;
  questionId?: string;
  questionLabel?: string;
  teamId?: string;
  teamLabel?: string;
  scoreBeforeHalf?: number;
  scoreAfterHalf?: number;
  deltaHalfPoints?: number;
  responseSec?: number;
  summary: string;
  details?: Record<string, unknown>;
  reason?: string;
  prevHash: string;
  eventHash: string;
  isReconstructed?: boolean;
}

export interface NewAuditEventInput {
  quizId: string;
  category: AuditEventCategory;
  actionType: string;
  severity?: AuditSeverity;
  actorRole?: AuditActorRole;
  actorName?: string;
  deviceId?: string;
  timestampIso?: string;
  elapsedSeconds?: number;
  roundId?: string;
  roundLabel?: string;
  matchId?: string;
  matchLabel?: string;
  subroundId?: string;
  subroundLabel?: string;
  questionId?: string;
  questionLabel?: string;
  teamId?: string;
  teamLabel?: string;
  scoreBeforeHalf?: number;
  scoreAfterHalf?: number;
  deltaHalfPoints?: number;
  responseSec?: number;
  summary: string;
  details?: Record<string, unknown>;
  reason?: string;
  isReconstructed?: boolean;
}

export interface AuditChainVerificationResult {
  valid: boolean;
  totalEvents: number;
  reconstructedCount: number;
  brokenAtSeq?: number;
  brokenEventId?: string;
  headHash: string;
}

export const GENESIS_AUDIT_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Pure, synchronous, zero-dependency SHA-256 implementation (works identically in Browser & Node/Vitest)
 * so hash chains are 100% deterministic without async WebCrypto timing races!
 */
export function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

function canonicalEventPayload(ev: Omit<QuizAuditEvent, 'eventHash'>): string {
  return JSON.stringify({
    id: ev.id,
    seq: ev.seq,
    quizId: ev.quizId,
    timestampIso: ev.timestampIso,
    category: ev.category,
    actionType: ev.actionType,
    severity: ev.severity,
    actorRole: ev.actorRole,
    actorName: ev.actorName,
    deviceId: ev.deviceId,
    roundId: ev.roundId ?? null,
    matchId: ev.matchId ?? null,
    ...(ev.subroundId ? { subroundId: ev.subroundId } : {}),
    questionId: ev.questionId ?? null,
    teamId: ev.teamId ?? null,
    scoreBeforeHalf: ev.scoreBeforeHalf ?? null,
    scoreAfterHalf: ev.scoreAfterHalf ?? null,
    deltaHalfPoints: ev.deltaHalfPoints ?? null,
    responseSec: ev.responseSec ?? null,
    summary: ev.summary,
    reason: ev.reason ?? null,
    prevHash: ev.prevHash,
  });
}

export function appendAuditEvent(
  existingLog: QuizAuditEvent[],
  input: NewAuditEventInput
): { event: QuizAuditEvent; nextLog: QuizAuditEvent[] } {
  const prev = existingLog.length > 0 ? existingLog[existingLog.length - 1] : undefined;
  const seq = prev ? prev.seq + 1 : 1;
  const prevHash = prev ? prev.eventHash : GENESIS_AUDIT_HASH;
  const timestampIso = input.timestampIso || new Date().toISOString();

  // Compute elapsedSeconds relative to first event if not supplied
  let elapsedSeconds = input.elapsedSeconds;
  if (elapsedSeconds === undefined && existingLog.length > 0) {
    const t0 = Date.parse(existingLog[0].timestampIso);
    const t1 = Date.parse(timestampIso);
    if (!Number.isNaN(t0) && !Number.isNaN(t1) && t1 >= t0) {
      elapsedSeconds = Math.round((t1 - t0) / 1000);
    }
  }

  const base: Omit<QuizAuditEvent, 'eventHash'> = {
    id: `aud_${input.quizId.slice(0, 12)}_${seq}_${Math.random().toString(36).slice(2, 7)}`,
    seq,
    quizId: input.quizId,
    timestampIso,
    elapsedSeconds: elapsedSeconds ?? 0,
    category: input.category,
    actionType: input.actionType,
    severity: input.severity ?? 'INFO',
    actorRole: input.actorRole ?? 'CONDUCTOR',
    actorName: input.actorName?.trim() || 'Primary Conductor',
    deviceId: input.deviceId || 'local-console',
    roundId: input.roundId,
    roundLabel: input.roundLabel,
    matchId: input.matchId,
    matchLabel: input.matchLabel,
    ...(input.subroundId ? { subroundId: input.subroundId } : {}),
    ...(input.subroundLabel ? { subroundLabel: input.subroundLabel } : {}),
    questionId: input.questionId,
    questionLabel: input.questionLabel,
    teamId: input.teamId,
    teamLabel: input.teamLabel,
    scoreBeforeHalf: input.scoreBeforeHalf,
    scoreAfterHalf: input.scoreAfterHalf,
    deltaHalfPoints: input.deltaHalfPoints,
    responseSec: input.responseSec,
    summary: input.summary,
    details: input.details,
    reason: input.reason,
    prevHash,
    isReconstructed: input.isReconstructed,
  };

  const eventHash = sha256HexSync(canonicalEventPayload(base));
  const event: QuizAuditEvent = { ...base, eventHash };
  return { event, nextLog: [...existingLog, event] };
}

export function verifyAuditChain(events: QuizAuditEvent[]): AuditChainVerificationResult {
  if (events.length === 0) {
    return { valid: true, totalEvents: 0, reconstructedCount: 0, headHash: GENESIS_AUDIT_HASH };
  }
  let expectedPrev = GENESIS_AUDIT_HASH;
  let reconstructedCount = 0;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.isReconstructed) reconstructedCount += 1;
    if (ev.prevHash !== expectedPrev) {
      return {
        valid: false,
        totalEvents: events.length,
        reconstructedCount,
        brokenAtSeq: ev.seq,
        brokenEventId: ev.id,
        headHash: events[events.length - 1].eventHash,
      };
    }
    const { eventHash, ...rest } = ev;
    const recomputed = sha256HexSync(canonicalEventPayload(rest));
    if (recomputed !== eventHash) {
      return {
        valid: false,
        totalEvents: events.length,
        reconstructedCount,
        brokenAtSeq: ev.seq,
        brokenEventId: ev.id,
        headHash: events[events.length - 1].eventHash,
      };
    }
    expectedPrev = ev.eventHash;
  }

  return {
    valid: true,
    totalEvents: events.length,
    reconstructedCount,
    headHash: events[events.length - 1].eventHash,
  };
}

/**
 * For legacy/historical quizzes that were conducted before live AuditEventService existed,
 * transparently reconstructs a clearly marked audit log from attemptLog + quiz metadata.
 */
export function resolveOrSynthesizeAuditLog(quiz: StoredQuizRecord): QuizAuditEvent[] {
  if (quiz.auditLog && quiz.auditLog.length > 0) {
    return quiz.auditLog;
  }
  const attempts = quiz.attemptLog || [];
  const teamById = new Map((quiz.teams || []).map((t) => [t.id, t]));
  const roundById = new Map((quiz.rounds || []).map((r) => [r.id, r]));
  const conductorOfficial = (quiz.officials || []).find((o) => /conductor|host|quizmaster/i.test(o.role));
  const actorName = conductorOfficial?.name || 'Quiz Conductor (Reconstructed)';

  const baseTimeMs = quiz.updatedAtIso
    ? Math.max(0, Date.parse(quiz.updatedAtIso) - Math.max(1, attempts.length) * 45_000)
    : Date.now() - Math.max(1, attempts.length) * 45_000;

  let log: QuizAuditEvent[] = [];
  const runningScore: Record<string, number> = {};

  if (attempts.length > 0 || quiz.status === 'COMPLETED' || quiz.status === 'LIVE') {
    ({ nextLog: log } = appendAuditEvent(log, {
      quizId: quiz.id,
      timestampIso: new Date(baseTimeMs).toISOString(),
      elapsedSeconds: 0,
      category: 'LIFECYCLE',
      actionType: 'QUIZ_SESSION_STARTED',
      severity: 'INFO',
      actorRole: 'CONDUCTOR',
      actorName,
      summary: `Quiz session initialized (${quiz.title})`,
      isReconstructed: true,
    }));
  }

  attempts.forEach((att, idx) => {
    const team = teamById.get(att.teamId);
    const round = att.roundId ? roundById.get(att.roundId) : undefined;
    const match = round?.matches?.find((m) => m.id === att.matchId);
    let subroundId: string | undefined;
    let subroundLabel: string | undefined;
    if (round?.subrounds && round.subrounds.length > 0) {
      const targetSr = match?.subroundQuestionIds
        ? round.subrounds.find((sr) => (match.subroundQuestionIds?.[sr.id] || []).includes(att.questionId))
        : undefined;
      if (targetSr) {
        subroundId = targetSr.id;
        subroundLabel = targetSr.title?.en || targetSr.title?.mr || `Subround ${targetSr.index}`;
      }
    }
    const before = runningScore[att.teamId] || 0;
    const after = before + att.deltaHalfPoints;
    runningScore[att.teamId] = after;

    const ts = new Date(baseTimeMs + (idx + 1) * 42_000).toISOString();
    const rLabel = round ? round.title.en || round.title.mr || `Round ${round.index}` : 'Round 1';
    const tLabel = team ? team.teamName : att.teamId;
    const ptsStr = `${att.deltaHalfPoints >= 0 ? '+' : ''}${att.deltaHalfPoints / 2} pts`;

    ({ nextLog: log } = appendAuditEvent(log, {
      quizId: quiz.id,
      timestampIso: ts,
      elapsedSeconds: (idx + 1) * 42,
      category: 'ANSWER_SCORING',
      actionType: att.outcome === 'CORRECT' ? (att.isPassed ? 'PASS_ANSWER_CORRECT' : 'ANSWER_SCORED_CORRECT') : 'ANSWER_SCORED_WRONG',
      severity: 'INFO',
      actorRole: 'PARTICIPANT',
      actorName: `${tLabel} (Recorded by ${actorName})`,
      roundId: att.roundId,
      roundLabel: rLabel,
      matchId: att.matchId,
      matchLabel: match?.title,
      subroundId,
      subroundLabel,
      questionId: att.questionId,
      questionLabel: `Q#${idx + 1}`,
      teamId: att.teamId,
      teamLabel: tLabel,
      scoreBeforeHalf: before,
      scoreAfterHalf: after,
      deltaHalfPoints: att.deltaHalfPoints,
      responseSec: att.responseSec,
      summary: `${tLabel} answered ${att.outcome}${att.isPassed ? ' (Pass/Bounce)' : ''} · ${ptsStr}${att.submittedAnswerText ? ` · "${att.submittedAnswerText}"` : ''}`,
      details: att.submittedAnswerText ? { submittedAnswerText: att.submittedAnswerText } : undefined,
      isReconstructed: true,
    }));
  });

  if (quiz.status === 'COMPLETED' && log.length > 0) {
    ({ nextLog: log } = appendAuditEvent(log, {
      quizId: quiz.id,
      timestampIso: quiz.updatedAtIso || new Date(baseTimeMs + (attempts.length + 2) * 42_000).toISOString(),
      elapsedSeconds: (attempts.length + 2) * 42,
      category: 'LIFECYCLE',
      actionType: 'QUIZ_COMPLETED',
      severity: 'NOTICE',
      actorRole: 'CONDUCTOR',
      actorName,
      summary: `Quiz officially marked COMPLETED`,
      isReconstructed: true,
    }));
  }

  return log;
}
