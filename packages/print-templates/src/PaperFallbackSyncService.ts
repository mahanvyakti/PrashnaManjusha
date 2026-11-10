import type { SqliteEventStore } from '@quiz/storage';

export interface QuickRoundCarryOverInput {
  quizId: string;
  roundId: string;
  actorName: string;
  deviceId: string;
  roundDeltaHalfPointsByTeam: Record<string, number>;
  reason: string;
}

export interface FullGridQuestionBackfillItem {
  quizQuestionId: string;
  teamId: string;
  outcome: 'CORRECT' | 'WRONG' | 'PASS';
  deltaHalfPoints: number;
}

export class PaperFallbackSyncService {
  private readonly eventStore: SqliteEventStore;

  constructor(options: { eventStore: SqliteEventStore }) {
    this.eventStore = options.eventStore;
  }

  /**
   * Mode 1: Quick Round Score Carry-Over (FR-PF-005)
   * Commits a single PaperFallbackRoundScoresSynced audit event when resuming after a power outage.
   */
  public commitQuickRoundCarryOver(input: QuickRoundCarryOverInput): number {
    const nextSeq = this.eventStore.getHighestSeq(input.quizId) + 1;
    this.eventStore.appendCommittedEvent({
      quizId: input.quizId,
      seq: nextSeq,
      eventId: `evt-pf-carry-${nextSeq}`,
      eventType: 'PaperFallbackRoundScoresSynced',
      commandId: `cmd-pf-carry-${nextSeq}`,
      actorRole: 'ADMIN',
      actorName: input.actorName,
      deviceId: input.deviceId,
      roundId: input.roundId,
      reason: input.reason,
      payload: {
        mode: 'QUICK_ROUND_CARRY_OVER',
        roundId: input.roundId,
        roundDeltaHalfPointsByTeam: input.roundDeltaHalfPointsByTeam,
      },
      summary: {
        mr: `कागदी गुणपत्रिकेवरून फेरीचे गुण समाविष्ट केले (${input.reason})`,
        en: `Synced paper fallback round carry-over scores (${input.reason})`,
      },
    });
    return nextSeq;
  }

  /**
   * Mode 2: Full Question-by-Question Offline Grid Backfill (FR-PF-006)
   * Commits itemized paper score grid entries to the audit log.
   */
  public commitFullOfflineGridBackfill(params: {
    quizId: string;
    roundId: string;
    actorName: string;
    deviceId: string;
    items: FullGridQuestionBackfillItem[];
    reason: string;
  }): number {
    const nextSeq = this.eventStore.getHighestSeq(params.quizId) + 1;
    this.eventStore.appendCommittedEvent({
      quizId: params.quizId,
      seq: nextSeq,
      eventId: `evt-pf-grid-${nextSeq}`,
      eventType: 'PaperFallbackRoundScoresSynced',
      commandId: `cmd-pf-grid-${nextSeq}`,
      actorRole: 'ADMIN',
      actorName: params.actorName,
      deviceId: params.deviceId,
      roundId: params.roundId,
      reason: params.reason,
      payload: {
        mode: 'FULL_QUESTION_GRID_BACKFILL',
        roundId: params.roundId,
        items: params.items,
      },
      summary: {
        mr: `कागदी गुणपत्रिकेवरून सर्व प्रश्नांचे गुण समाविष्ट केले`,
        en: `Backfilled ${params.items.length} question outcomes from paper fallback sheet`,
      },
    });
    return nextSeq;
  }
}
