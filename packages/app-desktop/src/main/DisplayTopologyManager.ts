export interface DisplayDescriptor {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  isInternal: boolean;
}

export interface AudienceWindowState {
  isCreated: boolean;
  isDestroyed: boolean;
  isFullScreen: boolean;
  isParkedWaitingForSignal: boolean;
  assignedDisplayId?: number;
  bounds: { x: number; y: number; width: number; height: number };
}

export interface ComputedTypographyMetrics {
  viewportHeightPx: number;
  questionFontPx: number;
  optionFontPx: number;
  timerFontPx: number;
  metaFontPx: number;
  meetsMinimumFloor: boolean;
}

/**
 * Dual-Window Projector Topology & Network Isolation Manager (ADD Section 8.1, FR-E-004, EC-07, FR-P-004, FR-P-018, NFR-060).
 * Manages the Main (Conductor) and Secondary (Audience Projector) windows, survives HDMI cable hotplugs without
 * destroying the Audience window, computes viewport-relative font sizes, and blocks unauthorized outbound traffic.
 */
export class DisplayTopologyManager {
  private displays: DisplayDescriptor[] = [];
  private preferredExternalDisplayId?: number;
  private audienceWindow: AudienceWindowState = {
    isCreated: true,
    isDestroyed: false,
    isFullScreen: false,
    isParkedWaitingForSignal: false,
    bounds: { x: 0, y: 0, width: 1920, height: 1080 },
  };
  private hostAlerts: string[] = [];
  private googleDriveUploadActive = false;
  private blockedOutboundUrls: string[] = [];

  constructor(initialDisplays: DisplayDescriptor[]) {
    this.displays = [...initialDisplays];
    this.positionAudienceWindowOnBestDisplay();
  }

  private positionAudienceWindowOnBestDisplay(): void {
    const external =
      this.displays.find((d) => d.id === this.preferredExternalDisplayId) ??
      this.displays.find((d) => !d.isInternal);

    if (external) {
      this.preferredExternalDisplayId = external.id;
      this.audienceWindow.assignedDisplayId = external.id;
      this.audienceWindow.bounds = { ...external.bounds };
      this.audienceWindow.isFullScreen = true;
      this.audienceWindow.isParkedWaitingForSignal = false;
    } else if (this.displays.length > 0) {
      const primary = this.displays[0];
      this.audienceWindow.assignedDisplayId = primary.id;
      this.audienceWindow.bounds = { ...primary.bounds };
      this.audienceWindow.isFullScreen = false;
    }
  }

  public onDisplayRemoved(removedDisplayId: number): AudienceWindowState {
    this.displays = this.displays.filter((d) => d.id !== removedDisplayId);
    if (this.audienceWindow.assignedDisplayId === removedDisplayId) {
      // EC-07: Audience window is NEVER destroyed on HDMI unplug; it parks safely and alerts Host
      this.audienceWindow.isDestroyed = false;
      this.audienceWindow.isFullScreen = false;
      this.audienceWindow.isParkedWaitingForSignal = true;
      this.hostAlerts.push('Projector Display Disconnected — Waiting for HDMI/VGA signal');
    }
    return this.getAudienceWindowState();
  }

  public onDisplayAdded(addedDisplay: DisplayDescriptor): AudienceWindowState {
    this.displays = [...this.displays.filter((d) => d.id !== addedDisplay.id), addedDisplay];
    if (!addedDisplay.isInternal) {
      this.preferredExternalDisplayId = addedDisplay.id;
      this.audienceWindow.assignedDisplayId = addedDisplay.id;
      this.audienceWindow.bounds = { ...addedDisplay.bounds };
      this.audienceWindow.isFullScreen = true;
      this.audienceWindow.isParkedWaitingForSignal = false;
    }
    return this.getAudienceWindowState();
  }

  public onDisplayMetricsChanged(
    displayId: number,
    newBounds: { x: number; y: number; width: number; height: number }
  ): AudienceWindowState {
    const target = this.displays.find((d) => d.id === displayId);
    if (target) {
      target.bounds = { ...newBounds };
    }
    if (this.audienceWindow.assignedDisplayId === displayId) {
      this.audienceWindow.bounds = { ...newBounds };
    }
    return this.getAudienceWindowState();
  }

  /**
   * Computes viewport-relative font sizes for the Audience screen (FR-P-004, ADD Section 9.1):
   * - Question text >= 5% vh
   * - Option text >= 4% vh
   * - Timer digits >= 8% vh
   * - Meta / any other text >= 3% vh
   */
  public computeAudienceTypographyMetrics(): ComputedTypographyMetrics {
    const vh = this.audienceWindow.bounds.height;
    const questionFontPx = Math.max(Math.round(vh * 0.05), 28);
    const optionFontPx = Math.max(Math.round(vh * 0.04), 22);
    const timerFontPx = Math.max(Math.round(vh * 0.08), 44);
    const metaFontPx = Math.max(Math.round(vh * 0.03), 18);

    const meetsMinimumFloor =
      questionFontPx >= Math.floor(vh * 0.05) &&
      optionFontPx >= Math.floor(vh * 0.04) &&
      timerFontPx >= Math.floor(vh * 0.08) &&
      metaFontPx >= Math.floor(vh * 0.03);

    return {
      viewportHeightPx: vh,
      questionFontPx,
      optionFontPx,
      timerFontPx,
      metaFontPx,
      meetsMinimumFloor,
    };
  }

  /**
   * NFR-060 / AC-14: Blocks all outbound internet requests unless Google Drive backup is explicitly active.
   */
  public shouldAllowNetworkRequest(urlStr: string): boolean {
    const parsed = new URL(urlStr);
    if (
      parsed.protocol === 'file:' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === 'quizhost.local' ||
      parsed.hostname.startsWith('192.168.') ||
      parsed.hostname.startsWith('10.')
    ) {
      return true;
    }

    if (
      this.googleDriveUploadActive &&
      (parsed.hostname.endsWith('googleapis.com') || parsed.hostname.endsWith('accounts.google.com'))
    ) {
      return true;
    }

    this.blockedOutboundUrls.push(urlStr);
    return false;
  }

  public setGoogleDriveUploadActive(active: boolean): void {
    this.googleDriveUploadActive = active;
  }

  public getBlockedOutboundUrls(): string[] {
    return [...this.blockedOutboundUrls];
  }

  public getHostAlerts(): string[] {
    return [...this.hostAlerts];
  }

  public getAudienceWindowState(): AudienceWindowState {
    return JSON.parse(JSON.stringify(this.audienceWindow));
  }
}
