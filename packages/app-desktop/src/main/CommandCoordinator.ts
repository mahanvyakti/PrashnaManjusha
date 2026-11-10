import type {
  BackupSyncState,
  LiveCommandRequest,
  LiveCommandResponse,
  PrivateConductorProjection,
  PublicAudienceProjection,
  ScorerProjection,
} from '@quiz/contracts';
import {
  executeLiveCommand,
  projectPrivateConductorState,
  projectPublicAudienceState,
  projectScorerState,
  type LiveQuizState,
} from '@quiz/domain';
import type { SqliteEventStore, UsbBackupReplicator } from '@quiz/storage';
import type { AuthAndLeaseService } from './AuthAndLeaseService';

export interface CommandCoordinatorOptions {
  initialState: LiveQuizState;
  store: SqliteEventStore;
  replicator?: UsbBackupReplicator;
  authService: AuthAndLeaseService;
  scorerCanAdjustScores?: boolean;
  scorerCanSeeAnswersBeforeReveal?: boolean;
}

export type ProjectionListener = (projections: {
  seq: number;
  commandId: string;
  publicProjection: PublicAudienceProjection;
  scorerProjection: ScorerProjection;
  privateProjection: PrivateConductorProjection;
}) => void;

/**
 * Central Command Coordinator (ADD Section 2.2, FR-F-001..004, EARS-X-001..004, EARS-R-003).
 * Enforces Role & Lease guards, runs the pure domain reducer, commits synchronously to SQLite WAL
 * BEFORE acknowledging or updating screens, triggers non-blocking USB replication, and broadcasts role-segregated projections.
 */
export class CommandCoordinator {
  private state: LiveQuizState;
  private readonly store: SqliteEventStore;
  private readonly replicator?: UsbBackupReplicator;
  private readonly authService: AuthAndLeaseService;
  private scorerCanAdjustScores: boolean;
  private scorerCanSeeAnswersBeforeReveal: boolean;
  private listeners: Set<ProjectionListener> = new Set();

  constructor(options: CommandCoordinatorOptions) {
    this.state = options.initialState;
    this.store = options.store;
    this.replicator = options.replicator;
    this.authService = options.authService;
    this.scorerCanAdjustScores = options.scorerCanAdjustScores ?? false;
    this.scorerCanSeeAnswersBeforeReveal = options.scorerCanSeeAnswersBeforeReveal ?? false;
  }

  public onProjectionsUpdated(listener: ProjectionListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public getState(): LiveQuizState {
    return this.state;
  }

  public getPublicProjection(): PublicAudienceProjection {
    return projectPublicAudienceState(this.state);
  }

  public getScorerProjection(): ScorerProjection {
    return projectScorerState(this.state, {
      canAdjustScores: this.scorerCanAdjustScores,
      canSeeAnswersBeforeReveal: this.scorerCanSeeAnswersBeforeReveal,
    });
  }

  public getPrivateConductorProjection(nowMs = Date.now()): PrivateConductorProjection {
    const syncStatus = this.replicator?.getSyncHealthStatus();
    const backupState: BackupSyncState =
      syncStatus?.state === 'DISCONNECTED_ALERT' ? 'DISCONNECTED_ALERT' : 'SYNCED';
    return projectPrivateConductorState(this.state, {
      activeConductorDeviceId: this.authService.getActiveConductorDeviceId(nowMs),
      backupSyncState: backupState,
    });
  }

  public dispatchCommand(
    request: LiveCommandRequest<string, any>,
    caller: {
      deviceId: string;
      role: 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'VIEWER';
      actorName: string;
      nowMs?: number;
    }
  ): LiveCommandResponse {
    const nowMs = caller.nowMs ?? Date.now();
    const activeLeaseHolder = this.authService.getActiveConductorDeviceId(nowMs);

    // 1. Role & Single-Active-Conductor Lease Check (FR-R-003, EARS-R-003, EC-02)
    if (caller.role === 'VIEWER') {
      return {
        ok: false,
        statusCode: 403,
        errorCode: 'ERR_ROLE_FORBIDDEN',
        message: { en: 'Viewer role is strictly read-only.' },
        currentSeq: this.state.lastSeq,
      };
    }

    if (caller.role === 'SCORER') {
      if (!this.scorerCanAdjustScores || request.commandType !== 'AdjustManualScore') {
        return {
          ok: false,
          statusCode: 403,
          errorCode: 'ERR_ROLE_FORBIDDEN',
          message: { en: 'Scorer role is view-only unless score adjustments are enabled by Admin.' },
          currentSeq: this.state.lastSeq,
        };
      }
    }

    if (caller.role === 'CONDUCTOR' && caller.deviceId !== activeLeaseHolder) {
      return {
        ok: false,
        statusCode: 403,
        errorCode: 'ERR_ROLE_FORBIDDEN',
        message: {
          en: `View only: Conductor control is currently held by '${activeLeaseHolder}'.`,
        },
        currentSeq: this.state.lastSeq,
      };
    }

    // 2. Run Pure Domain Reducer
    const monotonicMs = Number(process.hrtime.bigint() / 1_000_000n);
    const nowIso = new Date(nowMs).toISOString();
    const domainResult = executeLiveCommand(this.state, request, {
      actorRole: (caller.role as string) === 'VIEWER' ? 'CONDUCTOR' : (caller.role as any),
      actorName: caller.actorName,
      deviceId: caller.deviceId,
      nowIso,
      monotonicMs,
    });

    if (!domainResult.response.ok || domainResult.response.idempotentReplay) {
      return domainResult.response;
    }

    const committedEvt = domainResult.committedEvent!;

    // 3. Persist synchronously to Primary SQLite WAL BEFORE mutating active state or notifying screens (FR-F-001, EARS-X-001, EARS-X-002)
    try {
      this.store.appendCommittedEvent({
        quizId: committedEvt.quizId,
        seq: committedEvt.seq,
        eventId: committedEvt.eventId,
        eventType: committedEvt.eventType,
        commandId: committedEvt.commandId,
        actorRole: committedEvt.actorRole,
        actorName: committedEvt.actorName,
        deviceId: committedEvt.deviceId,
        occurredAtIso: committedEvt.occurredAtIso,
        monotonicMs: committedEvt.monotonicMs,
        questionId: committedEvt.correlationQuestionId,
        roundId: committedEvt.correlationRoundId,
        teamId: committedEvt.correlationTeamId,
        reason: committedEvt.reason,
        payload: committedEvt.payload,
        summary: committedEvt.summaryText,
      });

      if (domainResult.nextState.activeQuestion) {
        this.store.updateTimerCheckpoint({
          quizId: domainResult.nextState.quizId,
          questionId: domainResult.nextState.activeQuestion.quizQuestionId,
          timerStatus: domainResult.nextState.activeQuestion.timer.status,
          remainingMs: domainResult.nextState.activeQuestion.timer.remainingMs,
          updatedMonoMs: monotonicMs,
        });
      }
    } catch (storageErr: any) {
      // EARS-X-002: Abort in-memory state transition on primary disk write failure!
      return {
        ok: false,
        statusCode: 500,
        errorCode: 'ERR_STORAGE_WRITE_FAILED',
        message: {
          en: `Primary disk write failed; action was not applied: ${storageErr?.message ?? 'IO Error'}`,
        },
        currentSeq: this.state.lastSeq,
      };
    }

    // 4. Commit in-memory state and trigger non-blocking USB backup replication
    this.state = domainResult.nextState;
    if (this.replicator) {
      void this.replicator.flushPendingCycle();
    }

    const publicProjection = this.getPublicProjection();
    const scorerProjection = this.getScorerProjection();
    const privateProjection = this.getPrivateConductorProjection(nowMs);

    for (const listener of this.listeners) {
      listener({
        seq: this.state.lastSeq,
        commandId: request.commandId,
        publicProjection,
        scorerProjection,
        privateProjection,
      });
    }

    return {
      ...domainResult.response,
      backupSyncState: privateProjection.backupSyncState ?? 'SYNCED',
    };
  }
}
