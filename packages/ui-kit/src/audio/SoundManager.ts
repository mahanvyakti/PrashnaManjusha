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
  label: string;
  frequencyHz: number;
  durationMs: number;
  waveType: 'sine' | 'triangle' | 'square' | 'sawtooth';
  notes?: Array<{ freq: number; delayMs: number; durationMs: number }>;
}

const DEFAULT_CUE_PROFILES: Record<SoundCueId, SoundCueSynthProfile> = {
  timer_tick: { label: 'Timer Tick (1s)', frequencyHz: 880, durationMs: 35, waveType: 'sine' },
  last_5_sec: {
    label: 'Final 5-Second Countdown',
    frequencyHz: 1174,
    durationMs: 90,
    waveType: 'triangle',
    notes: [
      { freq: 1046, delayMs: 0, durationMs: 55 },
      { freq: 1318, delayMs: 65, durationMs: 65 },
    ],
  },
  time_up: {
    label: 'Time Up Horn',
    frequencyHz: 220,
    durationMs: 650,
    waveType: 'sawtooth',
    notes: [
      { freq: 246, delayMs: 0, durationMs: 280 },
      { freq: 185, delayMs: 260, durationMs: 400 },
    ],
  },
  buzzer_hit: { label: 'Team Buzzer Hit', frequencyHz: 1046, durationMs: 220, waveType: 'square' },
  option_lock: { label: 'Option Select / Lock', frequencyHz: 659, durationMs: 110, waveType: 'triangle' },
  correct_answer: {
    label: 'Correct Answer Chime',
    frequencyHz: 1318,
    durationMs: 380,
    waveType: 'triangle',
    notes: [
      { freq: 523.25, delayMs: 0, durationMs: 120 },
      { freq: 659.25, delayMs: 100, durationMs: 120 },
      { freq: 783.99, delayMs: 200, durationMs: 240 },
    ],
  },
  wrong_answer: {
    label: 'Wrong Answer Buzzer',
    frequencyHz: 196,
    durationMs: 420,
    waveType: 'sawtooth',
    notes: [
      { freq: 233, delayMs: 0, durationMs: 180 },
      { freq: 174, delayMs: 170, durationMs: 260 },
    ],
  },
  pass_bounce: {
    label: 'Pass / Bounce Turn',
    frequencyHz: 523,
    durationMs: 180,
    waveType: 'triangle',
    notes: [
      { freq: 440, delayMs: 0, durationMs: 80 },
      { freq: 587, delayMs: 80, durationMs: 120 },
    ],
  },
  clue_reveal: { label: 'Clue / Hint Reveal', frequencyHz: 784, durationMs: 160, waveType: 'sine' },
  tile_reveal: { label: 'Picture Tile Uncover', frequencyHz: 698, durationMs: 110, waveType: 'sine' },
  drumroll: {
    label: 'Suspense Drumroll',
    frequencyHz: 330,
    durationMs: 700,
    waveType: 'triangle',
    notes: [
      { freq: 160, delayMs: 0, durationMs: 90 },
      { freq: 180, delayMs: 120, durationMs: 90 },
      { freq: 200, delayMs: 240, durationMs: 90 },
      { freq: 240, delayMs: 360, durationMs: 120 },
      { freq: 320, delayMs: 500, durationMs: 200 },
    ],
  },
  round_intro: {
    label: 'Round Intro Fanfare',
    frequencyHz: 880,
    durationMs: 500,
    waveType: 'triangle',
    notes: [
      { freq: 392, delayMs: 0, durationMs: 140 },
      { freq: 493.88, delayMs: 130, durationMs: 140 },
      { freq: 587.33, delayMs: 260, durationMs: 280 },
    ],
  },
  elimination_alert: {
    label: 'Elimination Reveal',
    frequencyHz: 293,
    durationMs: 550,
    waveType: 'sawtooth',
    notes: [
      { freq: 311, delayMs: 0, durationMs: 200 },
      { freq: 277, delayMs: 200, durationMs: 200 },
      { freq: 233, delayMs: 400, durationMs: 280 },
    ],
  },
  podium_fanfare: {
    label: 'Championship Podium Fanfare',
    frequencyHz: 1567,
    durationMs: 820,
    waveType: 'triangle',
    notes: [
      { freq: 523.25, delayMs: 0, durationMs: 150 },
      { freq: 659.25, delayMs: 140, durationMs: 150 },
      { freq: 783.99, delayMs: 280, durationMs: 150 },
      { freq: 1046.5, delayMs: 420, durationMs: 420 },
    ],
  },
  rapid_fire_start: {
    label: 'Rapid Fire Start',
    frequencyHz: 987,
    durationMs: 300,
    waveType: 'square',
    notes: [
      { freq: 880, delayMs: 0, durationMs: 90 },
      { freq: 1174, delayMs: 110, durationMs: 160 },
    ],
  },
};

export interface CueConfigItem {
  enabled: boolean;
  volume: number; // 0..1
  customUrl?: string;
}

export interface SoundConfigSnapshot {
  masterMuted: boolean;
  masterVolume: number;
  themeUrl: string;
  themeVolume: number;
  cues: Record<SoundCueId, CueConfigItem>;
}

/**
 * Offline-First WebAudio & Custom Audio Sound Engine (FR-U-014)
 * Synthesizes crisp competition cues via AudioContext, supports custom MP3/WAV overrides
 * per cue, per-cue enable/volume, Master Mute, and a Background Theme Music deck.
 */
export class SoundManager {
  private masterMuted = false;
  private masterVolume = 0.85;
  private themeUrl = '';
  private themeVolume = 0.35;
  private themeAudio: HTMLAudioElement | null = null;
  private themePlaying = false;
  private audioCtx: AudioContext | null = null;
  private cueConfig = new Map<SoundCueId, CueConfigItem>();
  private playLog: Array<{ cueId: SoundCueId; timestampMs: number }> = [];

  constructor() {
    for (const id of ALL_SOUND_CUE_IDS) {
      this.cueConfig.set(id, { enabled: true, volume: 0.9 });
    }
    this.restoreFromStorage();
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return null;
    if (!this.audioCtx) {
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private persistToStorage(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem('pm_audio_config', JSON.stringify(this.getConfigSnapshot()));
    } catch {
      // Ignore storage quota errors
    }
  }

  private restoreFromStorage(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem('pm_audio_config');
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SoundConfigSnapshot>;
      if (typeof parsed.masterMuted === 'boolean') this.masterMuted = parsed.masterMuted;
      if (typeof parsed.masterVolume === 'number') this.masterVolume = parsed.masterVolume;
      if (typeof parsed.themeUrl === 'string') this.themeUrl = parsed.themeUrl;
      if (typeof parsed.themeVolume === 'number') this.themeVolume = parsed.themeVolume;
      if (parsed.cues) {
        for (const id of ALL_SOUND_CUE_IDS) {
          if (parsed.cues[id]) {
            this.cueConfig.set(id, {
              enabled: parsed.cues[id].enabled ?? true,
              volume: parsed.cues[id].volume ?? 0.9,
              customUrl: parsed.cues[id].customUrl,
            });
          }
        }
      }
    } catch {
      // Ignore corrupt config
    }
  }

  public getConfigSnapshot(): SoundConfigSnapshot {
    const cues = {} as Record<SoundCueId, CueConfigItem>;
    for (const id of ALL_SOUND_CUE_IDS) {
      cues[id] = { ...(this.cueConfig.get(id) ?? { enabled: true, volume: 0.9 }) };
    }
    return {
      masterMuted: this.masterMuted,
      masterVolume: this.masterVolume,
      themeUrl: this.themeUrl,
      themeVolume: this.themeVolume,
      cues,
    };
  }

  public setMasterMuted(muted: boolean): void {
    this.masterMuted = muted;
    if (this.themeAudio) {
      this.themeAudio.muted = muted;
    }
    this.persistToStorage();
  }

  public isMasterMuted(): boolean {
    return this.masterMuted;
  }

  public toggleMasterMute(): boolean {
    this.setMasterMuted(!this.masterMuted);
    return this.masterMuted;
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.themeAudio) {
      this.themeAudio.volume = this.masterVolume * this.themeVolume;
    }
    this.persistToStorage();
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public setCueEnabled(cueId: SoundCueId, enabled: boolean): void {
    const prev = this.cueConfig.get(cueId) ?? { enabled: true, volume: 0.9 };
    this.cueConfig.set(cueId, { ...prev, enabled });
    this.persistToStorage();
  }

  public setCueVolume(cueId: SoundCueId, volume: number): void {
    const prev = this.cueConfig.get(cueId) ?? { enabled: true, volume: 0.9 };
    this.cueConfig.set(cueId, { ...prev, volume: Math.max(0, Math.min(1, volume)) });
    this.persistToStorage();
  }

  public setCustomCueOverride(cueId: SoundCueId, filePath: string): void {
    const prev = this.cueConfig.get(cueId) ?? { enabled: true, volume: 0.9 };
    this.cueConfig.set(cueId, { ...prev, customUrl: filePath || undefined });
    this.persistToStorage();
  }

  public setThemeMusicUrl(url: string): void {
    this.themeUrl = url;
    if (this.themeAudio) {
      this.themeAudio.pause();
      this.themeAudio = null;
      this.themePlaying = false;
    }
    this.persistToStorage();
  }

  public setThemeVolume(vol: number): void {
    this.themeVolume = Math.max(0, Math.min(1, vol));
    if (this.themeAudio) {
      this.themeAudio.volume = this.masterVolume * this.themeVolume;
    }
    this.persistToStorage();
  }

  public toggleThemePlayback(): boolean {
    if (typeof window === 'undefined' || !this.themeUrl) return false;
    if (!this.themeAudio) {
      this.themeAudio = new Audio(this.themeUrl);
      this.themeAudio.loop = true;
      this.themeAudio.muted = this.masterMuted;
      this.themeAudio.volume = this.masterVolume * this.themeVolume;
    }
    if (this.themePlaying) {
      this.themeAudio.pause();
      this.themePlaying = false;
    } else {
      this.themeAudio.play().catch(() => {});
      this.themePlaying = true;
    }
    return this.themePlaying;
  }

  public isThemePlaying(): boolean {
    return this.themePlaying;
  }

  public getCueProfile(cueId: SoundCueId): SoundCueSynthProfile {
    return DEFAULT_CUE_PROFILES[cueId];
  }

  public playCue(cueId: SoundCueId, nowMs = Date.now()): boolean {
    const cfg = this.cueConfig.get(cueId) ?? { enabled: true, volume: 0.9 };
    if (this.masterMuted || this.masterVolume <= 0 || !cfg.enabled || cfg.volume <= 0) {
      return false;
    }

    this.playLog.push({ cueId, timestampMs: nowMs });
    const effectiveGain = Math.min(1, this.masterVolume * cfg.volume);

    // 1. Custom uploaded audio file override if configured
    if (cfg.customUrl && typeof Audio !== 'undefined') {
      try {
        const audio = new Audio(cfg.customUrl);
        audio.volume = effectiveGain;
        audio.play().catch(() => {});
        return true;
      } catch {
        // Fall through to WebAudio synthesis
      }
    }

    // 2. Real WebAudio synthesis in browser
    const ctx = this.getAudioContext();
    if (ctx) {
      const profile = DEFAULT_CUE_PROFILES[cueId];
      const notes = profile.notes ?? [{ freq: profile.frequencyHz, delayMs: 0, durationMs: profile.durationMs }];
      const baseTime = ctx.currentTime;
      for (const note of notes) {
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = profile.waveType;
          osc.frequency.setValueAtTime(note.freq, baseTime + note.delayMs / 1000);
          const startT = baseTime + note.delayMs / 1000;
          const endT = startT + note.durationMs / 1000;
          gain.gain.setValueAtTime(0.0001, startT);
          gain.gain.exponentialRampToValueAtTime(Math.max(0.01, effectiveGain * 0.25), startT + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, endT);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(startT);
          osc.stop(endT + 0.02);
        } catch {
          // Ignore audio context edge errors
        }
      }
    }

    return true;
  }

  public getRecentPlayedCues(): ReadonlyArray<{ cueId: SoundCueId; timestampMs: number }> {
    return this.playLog;
  }
}
