export interface PersistedLiveSnapshot {
  quizId?: string;
  currentQuestionIdx: number;
  activeTeamIdx: number;
  passedToTeamIdx: number | null;
  screenMode: string;
  teamScores: Record<string, number>;
  attemptLog: Array<{
    questionId: string;
    teamId: string;
    outcome: 'CORRECT' | 'WRONG';
    deltaHalfPoints: number;
    isPassed: boolean;
    responseSec: number;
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

export class BackendClient {
  public readonly clientId = `ui_${Math.random().toString(36).slice(2, 10)}`;
  private ws: WebSocket | null = null;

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
    try {
      const res = await fetch('/api/v1/authoring/catalog', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...catalog, clientId: this.clientId }),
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

  public async saveSnapshot(snapshot: PersistedLiveSnapshot): Promise<boolean> {
    try {
      const res = await fetch('/api/v1/live/snapshot', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...snapshot, clientId: this.clientId }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public connectLiveSync(
    onRemoteState: (state: PersistedLiveSnapshot) => void,
    onRemoteCatalog?: (catalog: AuthoringCatalogPayload) => void
  ): () => void {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      return () => {};
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/v1/live`;

    try {
      this.ws = new WebSocket(wsUrl);
      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (
            (msg.frameType === 'STATE_SYNC' || msg.frameType === 'HELLO_SYNC') &&
            msg.state &&
            msg.state.clientId !== this.clientId &&
            !msg.state.reset
          ) {
            onRemoteState(msg.state as PersistedLiveSnapshot);
          } else if (
            msg.frameType === 'CATALOG_SYNC' &&
            msg.catalog &&
            msg.catalog.clientId !== this.clientId
          ) {
            onRemoteCatalog?.(msg.catalog as AuthoringCatalogPayload);
          }
        } catch {
          // Ignore malformed frames
        }
      };
    } catch {
      // Standalone UI mode without backend
    }

    return () => {
      if (this.ws) {
        this.ws.close();
        this.ws = null;
      }
    };
  }
}
