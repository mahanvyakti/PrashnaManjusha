import type { BuzzerState, LanguageCode, QuizStageBranding, StageTemplateConfig } from '@quiz/contracts';

export type AudioRoutingMode = 'AUTO_PROJECTOR' | 'PROJECTOR_ONLY' | 'CONDUCTOR_ONLY';

export interface StageAudioCommand {
  id: string;
  cueId: string;
  issuedAtMs: number;
}

export interface PersistedLiveSnapshot {
  quizId?: string;
  seq?: number;
  activeRoundIdx?: number;
  activeMatchId?: string;
  rulesViewScope?: 'QUIZ' | 'ROUND' | 'MATCH' | 'SUBROUND';
  currentQuestionIdx: number;
  activeTeamIdx: number;
  passedToTeamIdx: number | null;
  passCount?: number;
  screenMode: string;
  wrappedSlideIdx?: number;
  bracketDrawState?: any;
  selectedOptionIds?: string[];
  isSelectionLocked?: boolean;
  revealedPhase?: 'SHOWN' | 'LOCKED' | 'REVEALED';
  timerRemainingMs?: number;
  timerTotalDurationMs?: number;
  timerEndsAtEpochMs?: number | null;
  timerStatus?: 'IDLE' | 'RUNNING' | 'PAUSED' | 'EXPIRED';
  timerSyncedAtMs?: number;
  audioRoutingMode?: AudioRoutingMode;
  showDidYouKnowOnAudience?: boolean;
  openEndedAnswerText?: string;
  openEndedOutcome?: 'CORRECT' | 'WRONG' | 'PARTIAL' | null;
  revealedCluesCount?: number;
  revealedTiles?: number[];
  revealedGraphemes?: number[];
  wageredHalfPoints?: number;
  language?: LanguageCode;
  useDevanagariNumerals?: boolean;
  themeMode?: 'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT';
  projectorScoreBadge?: any;
  buzzerState?: BuzzerState;
  stageTemplate?: StageTemplateConfig;
  stageBranding?: QuizStageBranding;
  teamScores: Record<string, number>;
  attemptLog: Array<{
    questionId: string;
    teamId: string;
    roundId?: string;
    matchId?: string;
    slotId?: string;
    outcome: 'CORRECT' | 'WRONG';
    deltaHalfPoints: number;
    isPassed: boolean;
    responseSec: number;
    submittedAnswerText?: string;
  }>;
  clientId?: string;
  actionType?: string;
  updatedAtIso?: string;
}

export interface AuthoringCatalogPayload {
  quizId?: string;
  organizationName: string;
  eventTitle: string;
  teams: any[];
  rounds: any[];
  questions: any[];
  clientId?: string;
  updatedAtIso?: string;
}

const BROADCAST_CHANNEL_NAME = 'pm_live_sync_v2';

export class BackendClient {
  public readonly clientId = `ui_${Math.random().toString(36).slice(2, 10)}`;
  private ws: WebSocket | null = null;
  private bc: BroadcastChannel | null = null;
  private localSeq = 0;
  private lastSeenSeqByClient = new Map<string, number>();
  private lastAppliedSyncedAtMs = 0;
  private lastAppliedSeq = 0;
  private hasLiveConductorSync = false;
  private seenAudioCmdIds = new Set<string>();

  public getCurrentSeq(): number {
    return this.localSeq;
  }

  public getLastAppliedSeq(): number {
    return this.lastAppliedSeq;
  }

  private ensureBroadcastChannel(): BroadcastChannel | null {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
    if (!this.bc) {
      try {
        this.bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      } catch {
        this.bc = null;
      }
    }
    return this.bc;
  }

  public async fetchCatalog(): Promise<{
    connected: boolean;
    catalog: AuthoringCatalogPayload | null;
  }> {
    try {
      const res = await fetch('/api/v1/authoring/catalog', { method: 'GET' });
      if (!res.ok) return { connected: false, catalog: null };
      const data = await res.json();
      return {
        connected: Boolean(data.ok),
        catalog: data.hasCatalog ? (data.catalog as AuthoringCatalogPayload) : null,
      };
    } catch {
      return { connected: false, catalog: null };
    }
  }

  public async saveCatalog(catalog: AuthoringCatalogPayload): Promise<boolean> {
    const payload = { ...catalog, clientId: this.clientId };
    try {
      this.ensureBroadcastChannel()?.postMessage({ frameType: 'CATALOG_SYNC', catalog: payload });
    } catch {
      // ignore broadcast errors
    }
    try {
      const res = await fetch('/api/v1/authoring/catalog', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async fetchBootstrap(): Promise<{
    connected: boolean;
    state: PersistedLiveSnapshot | null;
  }> {
    try {
      const res = await fetch('/api/v1/bootstrap', { method: 'GET' });
      if (!res.ok) return { connected: false, state: null };
      const data = await res.json();
      return {
        connected: Boolean(data.ok),
        state: data.hasPersistedState ? (data.state as PersistedLiveSnapshot) : null,
      };
    } catch {
      return { connected: false, state: null };
    }
  }

  public async saveSnapshot(snapshot: PersistedLiveSnapshot, broadcastOnly = false): Promise<boolean> {
    this.localSeq += 1;
    const nowMs = Date.now();
    const payload: PersistedLiveSnapshot = {
      ...snapshot,
      seq: this.localSeq,
      clientId: this.clientId,
      timerSyncedAtMs: nowMs,
    };
    this.hasLiveConductorSync = true;
    this.lastAppliedSyncedAtMs = Math.max(this.lastAppliedSyncedAtMs, nowMs);
    // Instant local same-browser tab sync (zero latency, survives backend restart)
    try {
      this.ensureBroadcastChannel()?.postMessage({ frameType: 'STATE_SYNC', state: payload });
    } catch {
      // ignore broadcast errors
    }
    if (broadcastOnly) return true;
    try {
      const res = await fetch('/api/v1/live/snapshot', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public flushSnapshotBeacon(snapshot: PersistedLiveSnapshot): boolean {
    this.localSeq += 1;
    const nowMs = Date.now();
    const payload: PersistedLiveSnapshot = {
      ...snapshot,
      seq: this.localSeq,
      clientId: this.clientId,
      timerSyncedAtMs: nowMs,
    };
    try {
      window.localStorage?.setItem('pm_crash_recovery_v1', JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
    try {
      this.ensureBroadcastChannel()?.postMessage({ frameType: 'STATE_SYNC', state: payload });
    } catch {
      // ignore
    }
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([JSON.stringify(payload)], { type: 'text/plain;charset=UTF-8' });
        return navigator.sendBeacon('/api/v1/live/snapshot-beacon', blob);
      } catch {
        return false;
      }
    }
    return false;
  }

  public requestSyncFromPeers(): void {
    try {
      this.ensureBroadcastChannel()?.postMessage({ frameType: 'REQUEST_FULL_SYNC', clientId: this.clientId });
    } catch {
      // ignore
    }
  }

  public broadcastBuzzerUpdate(buzzer: BuzzerState): void {
    try {
      this.ensureBroadcastChannel()?.postMessage({ frameType: 'BUZZER_UPDATE', buzzer, clientId: this.clientId });
    } catch {
      // ignore
    }
  }

  public broadcastProjectorHeartbeat(meta?: { quizId?: string; lastSeq?: number }): void {
    try {
      this.ensureBroadcastChannel()?.postMessage({
        frameType: 'PROJECTOR_HEARTBEAT',
        clientId: this.clientId,
        quizId: meta?.quizId,
        lastSeq: meta?.lastSeq ?? this.lastAppliedSeq,
        ts: Date.now(),
      });
    } catch {
      // ignore
    }
  }

  public broadcastAudioCommand(command: StageAudioCommand): void {
    try {
      this.ensureBroadcastChannel()?.postMessage({
        frameType: 'AUDIO_COMMAND',
        command,
        clientId: this.clientId,
      });
    } catch {
      // ignore
    }
  }

  public connectLiveSync(
    onRemoteState: (state: PersistedLiveSnapshot) => void,
    onRemoteCatalog?: (catalog: AuthoringCatalogPayload) => void,
    onBuzzerUpdate?: (buzzer: BuzzerState) => void,
    onSyncRequested?: () => void,
    onProjectorHeartbeat?: (meta?: { quizId?: string; lastSeq?: number }) => void,
    onAudioCommand?: (command: StageAudioCommand) => void,
    onDbRestored?: (reason: string) => void
  ): () => void {
    if (typeof window === 'undefined') {
      return () => {};
    }

    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectAttempt = 0;

    const handleFrame = (msg: any) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.frameType === 'DB_RESTORED_RELOAD') {
        onDbRestored?.(String(msg.reason || 'RESTORE'));
        return;
      }
      if (msg.frameType === 'REQUEST_FULL_SYNC' && msg.clientId !== this.clientId) {
        onSyncRequested?.();
      } else if (
        (msg.frameType === 'STATE_SYNC' || msg.frameType === 'HELLO_SYNC') &&
        msg.state &&
        msg.state.clientId !== this.clientId &&
        !msg.state.reset
      ) {
        const isHello = msg.frameType === 'HELLO_SYNC';
        const incomingTs = typeof msg.state.timerSyncedAtMs === 'number' ? msg.state.timerSyncedAtMs : 0;
        // Never allow a stale server HELLO_SYNC to overwrite live Conductor state!
        if (isHello && this.hasLiveConductorSync) {
          return;
        }
        if (incomingTs > 0 && this.lastAppliedSyncedAtMs > 0 && incomingTs < this.lastAppliedSyncedAtMs - 500) {
          return;
        }
        // Deduplicate BroadcastChannel + WebSocket echoes using monotonic (clientId, seq)
        const sender = String(msg.state.clientId || 'server');
        const incomingSeq = typeof msg.state.seq === 'number' ? msg.state.seq : 0;
        const lastSeq = this.lastSeenSeqByClient.get(sender) ?? 0;
        if (incomingSeq > 0 && incomingSeq <= lastSeq) {
          return;
        }
        if (incomingSeq > 0) {
          this.lastSeenSeqByClient.set(sender, incomingSeq);
          this.lastAppliedSeq = incomingSeq;
        }
        if (incomingTs > 0) {
          this.lastAppliedSyncedAtMs = Math.max(this.lastAppliedSyncedAtMs, incomingTs);
        }
        if (!isHello) {
          this.hasLiveConductorSync = true;
        }
        onRemoteState(msg.state as PersistedLiveSnapshot);
      } else if (
        msg.frameType === 'CATALOG_SYNC' &&
        msg.catalog &&
        msg.catalog.clientId !== this.clientId
      ) {
        onRemoteCatalog?.(msg.catalog as AuthoringCatalogPayload);
      } else if (msg.frameType === 'BUZZER_UPDATE' && msg.buzzer) {
        onBuzzerUpdate?.(msg.buzzer as BuzzerState);
      } else if (msg.frameType === 'PROJECTOR_HEARTBEAT' && msg.clientId !== this.clientId) {
        onProjectorHeartbeat?.({ quizId: msg.quizId, lastSeq: msg.lastSeq });
      } else if (msg.frameType === 'AUDIO_COMMAND' && msg.command && msg.clientId !== this.clientId) {
        const cmd = msg.command as StageAudioCommand;
        if (cmd.id && !this.seenAudioCmdIds.has(cmd.id)) {
          this.seenAudioCmdIds.add(cmd.id);
          if (this.seenAudioCmdIds.size > 200) {
            const first = this.seenAudioCmdIds.values().next().value;
            if (first) this.seenAudioCmdIds.delete(first);
          }
          onAudioCommand?.(cmd);
        }
      }
    };

    // Channel 1: BroadcastChannel for instant zero-lag multi-tab sync
    const bc = this.ensureBroadcastChannel();
    const onBcMessage = (ev: MessageEvent) => handleFrame(ev.data);
    if (bc) {
      bc.addEventListener('message', onBcMessage);
    }

    // Channel 2: WebSocket with exponential-backoff auto-reconnect for LAN multi-device sync
    const connectWs = () => {
      if (closed || typeof WebSocket === 'undefined') return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/v1/live`;
      try {
        const ws = new WebSocket(wsUrl);
        this.ws = ws;
        ws.onopen = () => {
          reconnectAttempt = 0;
        };
        ws.onmessage = (event) => {
          try {
            handleFrame(JSON.parse(event.data));
          } catch {
            // Ignore malformed frames
          }
        };
        ws.onclose = () => {
          if (closed) return;
          reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
          const delayMs = Math.min(5000, 800 * Math.pow(1.6, reconnectAttempt - 1));
          reconnectTimer = setTimeout(connectWs, delayMs);
        };
        ws.onerror = () => {
          try {
            ws.close();
          } catch {
            // ignore
          }
        };
      } catch {
        // Standalone mode without backend
      }
    };

    connectWs();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (bc) bc.removeEventListener('message', onBcMessage);
      if (this.ws) {
        try {
          this.ws.close();
        } catch {
          // ignore
        }
        this.ws = null;
      }
    };
  }
}
