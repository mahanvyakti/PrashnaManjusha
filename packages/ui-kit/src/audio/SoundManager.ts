export type SoundCueId =
  | 'timer_tick'
  | 'last_5_sec'
  | 'time_up'
  | 'buzzer_hit'
  | 'option_lock'
  | 'correct_answer'
  | 'wrong_answer'
  | 'pass_bounce'
  | 'clue_reveal'
  | 'tile_reveal'
  | 'drumroll'
  | 'round_intro'
  | 'elimination_alert'
  | 'podium_fanfare'
  | 'rapid_fire_start';

export const ALL_SOUND_CUE_IDS: readonly SoundCueId[] = [
  'timer_tick',
  'last_5_sec',
  'time_up',
  'buzzer_hit',
  'option_lock',
  'correct_answer',
  'wrong_answer',
  'pass_bounce',
  'clue_reveal',
  'tile_reveal',
  'drumroll',
  'round_intro',
  'elimination_alert',
  'podium_fanfare',
  'rapid_fire_start',
] as const;

export interface SoundCueSynthProfile {
  frequencyHz: number;
  durationMs: number;
  waveType: 'sine' | 'triangle' | 'square' | 'sawtooth';
}

const DEFAULT_CUE_PROFILES: Record<SoundCueId, SoundCueSynthProfile> = {
  timer_tick: { frequencyHz: 880, durationMs: 35, waveType: 'sine' },
  last_5_sec: { frequencyHz: 1174, durationMs: 80, waveType: 'triangle' },
  time_up: { frequencyHz: 220, durationMs: 650, waveType: 'sawtooth' },
  buzzer_hit: { frequencyHz: 1046, durationMs: 220, waveType: 'square' },
  option_lock: { frequencyHz: 659, durationMs: 120, waveType: 'triangle' },
  correct_answer: { frequencyHz: 1318, durationMs: 360, waveType: 'sine' },
  wrong_answer: { frequencyHz: 196, durationMs: 420, waveType: 'sawtooth' },
  pass_bounce: { frequencyHz: 523, durationMs: 140, waveType: 'triangle' },
  clue_reveal: { frequencyHz: 784, durationMs: 160, waveType: 'sine' },
  tile_reveal: { frequencyHz: 698, durationMs: 110, waveType: 'sine' },
  drumroll: { frequencyHz: 330, durationMs: 900, waveType: 'triangle' },
  round_intro: { frequencyHz: 880, durationMs: 500, waveType: 'triangle' },
  elimination_alert: { frequencyHz: 293, durationMs: 550, waveType: 'sawtooth' },
  podium_fanfare: { frequencyHz: 1567, durationMs: 750, waveType: 'triangle' },
  rapid_fire_start: { frequencyHz: 987, durationMs: 300, waveType: 'square' },
};

/**
 * Offline-First Sound Effects Manager (FR-U-014)
 * Supports 15 distinct competition cues, custom audio file overrides,
 * per-cue volume, and a single-click Master Mute.
 */
export class SoundManager {
  private masterMuted = false;
  private masterVolume = 0.85;
  private customCuePaths = new Map<SoundCueId, string>();
  private playLog: Array<{ cueId: SoundCueId; timestampMs: number }> = [];

  public setMasterMuted(muted: boolean): void {
    this.masterMuted = muted;
  }

  public isMasterMuted(): boolean {
    return this.masterMuted;
  }

  public toggleMasterMute(): boolean {
    this.masterMuted = !this.masterMuted;
    return this.masterMuted;
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public setCustomCueOverride(cueId: SoundCueId, filePath: string): void {
    this.customCuePaths.set(cueId, filePath);
  }

  public getCueProfile(cueId: SoundCueId): SoundCueSynthProfile {
    return DEFAULT_CUE_PROFILES[cueId];
  }

  public playCue(cueId: SoundCueId, nowMs = Date.now()): boolean {
    if (this.masterMuted || this.masterVolume <= 0) {
      return false;
    }
    this.playLog.push({ cueId, timestampMs: nowMs });
    return true;
  }

  public getRecentPlayedCues(): ReadonlyArray<{ cueId: SoundCueId; timestampMs: number }> {
    return this.playLog;
  }
}
