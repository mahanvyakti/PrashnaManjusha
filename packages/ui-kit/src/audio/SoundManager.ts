export type SoundCueId =
  | 'question_display'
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
  | 'round_end'
  | 'elimination_alert'
  | 'podium_fanfare'
  | 'rapid_fire_start';

export const ALL_SOUND_CUE_IDS: readonly SoundCueId[] = [
  'question_display',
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
  'round_end',
  'elimination_alert',
  'podium_fanfare',
  'rapid_fire_start',
] as const;

export type AudioPackId = 'CLASSIC' | 'KBC_DRAMATIC';

export interface SoundCueSynthProfile {
  label: string;
  frequencyHz: number;
  durationMs: number;
  waveType: 'sine' | 'triangle' | 'square' | 'sawtooth';
  notes?: Array<{ freq: number; delayMs: number; durationMs: number; wave?: 'sine' | 'triangle' | 'square' | 'sawtooth'; gainScale?: number }>;
}

const DEFAULT_CUE_PROFILES: Record<SoundCueId, SoundCueSynthProfile> = {
  question_display: {
    label: 'Question Display (Optional)',
    frequencyHz: 440,
    durationMs: 360,
    waveType: 'triangle',
    notes: [
      { freq: 392, delayMs: 0, durationMs: 160 },
      { freq: 523.25, delayMs: 120, durationMs: 240 },
    ],
  },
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
  round_end: {
    label: 'Round End Flourish (Optional)',
    frequencyHz: 659,
    durationMs: 650,
    waveType: 'triangle',
    notes: [
      { freq: 392, delayMs: 0, durationMs: 160 },
      { freq: 493.88, delayMs: 140, durationMs: 160 },
      { freq: 587.33, delayMs: 280, durationMs: 180 },
      { freq: 783.99, delayMs: 420, durationMs: 360 },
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

/**
 * KBC Dramatic Orchestral/Synth Sound Pack (Offline WebAudio Multi-Voice Synthesis)
 * Tuned to dramatic game-show intervals: deep D-minor suspense swells, metallic lock thuds,
 * crisp studio clock ticks, triumphant ascending brass-bell fanfare, and dark minor wrong stings.
 */
const KBC_CUE_PROFILES: Record<SoundCueId, SoundCueSynthProfile> = {
  question_display: {
    label: 'KBC Question Reveal Swell',
    frequencyHz: 146.83,
    durationMs: 900,
    waveType: 'triangle',
    notes: [
      { freq: 73.42, delayMs: 0, durationMs: 850, wave: 'sawtooth', gainScale: 0.65 },
      { freq: 146.83, delayMs: 0, durationMs: 820, wave: 'triangle', gainScale: 0.9 },
      { freq: 220.0, delayMs: 40, durationMs: 780, wave: 'triangle', gainScale: 0.75 },
      { freq: 293.66, delayMs: 90, durationMs: 700, wave: 'sine', gainScale: 0.8 },
      { freq: 349.23, delayMs: 150, durationMs: 650, wave: 'sine', gainScale: 0.7 },
      { freq: 440.0, delayMs: 220, durationMs: 620, wave: 'triangle', gainScale: 0.6 },
    ],
  },
  timer_tick: {
    label: 'KBC Studio Clock Tick',
    frequencyHz: 1180,
    durationMs: 55,
    waveType: 'triangle',
    notes: [
      { freq: 1180, delayMs: 0, durationMs: 32, wave: 'triangle', gainScale: 0.9 },
      { freq: 110, delayMs: 0, durationMs: 65, wave: 'sine', gainScale: 0.6 },
    ],
  },
  last_5_sec: {
    label: 'KBC Final 5-Sec Heartbeat Tick',
    frequencyHz: 1320,
    durationMs: 140,
    waveType: 'triangle',
    notes: [
      { freq: 1320, delayMs: 0, durationMs: 45, wave: 'square', gainScale: 0.75 },
      { freq: 98, delayMs: 0, durationMs: 90, wave: 'sine', gainScale: 0.9 },
      { freq: 990, delayMs: 75, durationMs: 55, wave: 'triangle', gainScale: 0.7 },
    ],
  },
  time_up: {
    label: 'KBC Time Up Dramatic Gong',
    frequencyHz: 146.83,
    durationMs: 950,
    waveType: 'sawtooth',
    notes: [
      { freq: 146.83, delayMs: 0, durationMs: 900, wave: 'sawtooth', gainScale: 0.7 },
      { freq: 155.56, delayMs: 0, durationMs: 880, wave: 'triangle', gainScale: 0.75 },
      { freq: 73.42, delayMs: 0, durationMs: 950, wave: 'sine', gainScale: 1.0 },
    ],
  },
  buzzer_hit: {
    label: 'KBC Buzzer Lock',
    frequencyHz: 880,
    durationMs: 280,
    waveType: 'sawtooth',
    notes: [
      { freq: 587.33, delayMs: 0, durationMs: 120, wave: 'sawtooth', gainScale: 0.7 },
      { freq: 880.0, delayMs: 45, durationMs: 220, wave: 'triangle', gainScale: 0.9 },
    ],
  },
  option_lock: {
    label: 'KBC Option Lock ("Lock Kiya Jaye")',
    frequencyHz: 293.66,
    durationMs: 520,
    waveType: 'triangle',
    notes: [
      { freq: 98.0, delayMs: 0, durationMs: 240, wave: 'sine', gainScale: 1.0 },
      { freq: 146.83, delayMs: 0, durationMs: 460, wave: 'sawtooth', gainScale: 0.55 },
      { freq: 293.66, delayMs: 20, durationMs: 440, wave: 'triangle', gainScale: 0.85 },
      { freq: 440.0, delayMs: 60, durationMs: 420, wave: 'sine', gainScale: 0.75 },
      { freq: 587.33, delayMs: 110, durationMs: 390, wave: 'triangle', gainScale: 0.65 },
    ],
  },
  correct_answer: {
    label: 'KBC Correct Answer Triumph',
    frequencyHz: 587.33,
    durationMs: 920,
    waveType: 'triangle',
    notes: [
      { freq: 293.66, delayMs: 0, durationMs: 220, wave: 'triangle', gainScale: 0.85 },
      { freq: 369.99, delayMs: 95, durationMs: 240, wave: 'triangle', gainScale: 0.85 },
      { freq: 440.0, delayMs: 190, durationMs: 260, wave: 'triangle', gainScale: 0.9 },
      { freq: 587.33, delayMs: 290, durationMs: 620, wave: 'triangle', gainScale: 1.0 },
      { freq: 739.99, delayMs: 310, durationMs: 600, wave: 'sine', gainScale: 0.85 },
      { freq: 880.0, delayMs: 330, durationMs: 580, wave: 'sine', gainScale: 0.75 },
      { freq: 146.83, delayMs: 290, durationMs: 620, wave: 'sine', gainScale: 0.9 },
    ],
  },
  wrong_answer: {
    label: 'KBC Wrong Answer Dramatic Sting',
    frequencyHz: 155.56,
    durationMs: 850,
    waveType: 'sawtooth',
    notes: [
      { freq: 196.0, delayMs: 0, durationMs: 260, wave: 'sawtooth', gainScale: 0.65 },
      { freq: 185.0, delayMs: 210, durationMs: 280, wave: 'sawtooth', gainScale: 0.7 },
      { freq: 146.83, delayMs: 420, durationMs: 440, wave: 'sawtooth', gainScale: 0.75 },
      { freq: 73.42, delayMs: 420, durationMs: 460, wave: 'sine', gainScale: 1.0 },
    ],
  },
  pass_bounce: {
    label: 'KBC Pass Turn',
    frequencyHz: 392,
    durationMs: 260,
    waveType: 'triangle',
    notes: [
      { freq: 329.63, delayMs: 0, durationMs: 110, wave: 'triangle', gainScale: 0.8 },
      { freq: 440.0, delayMs: 95, durationMs: 165, wave: 'sine', gainScale: 0.85 },
    ],
  },
  clue_reveal: { label: 'KBC Clue Reveal', frequencyHz: 659.25, durationMs: 200, waveType: 'sine' },
  tile_reveal: { label: 'KBC Tile Reveal', frequencyHz: 587.33, durationMs: 140, waveType: 'sine' },
  drumroll: {
    label: 'KBC Tension Pulse',
    frequencyHz: 110,
    durationMs: 850,
    waveType: 'triangle',
    notes: [
      { freq: 110, delayMs: 0, durationMs: 120, wave: 'sine', gainScale: 0.9 },
      { freq: 146.83, delayMs: 150, durationMs: 120, wave: 'triangle', gainScale: 0.8 },
      { freq: 110, delayMs: 300, durationMs: 120, wave: 'sine', gainScale: 0.95 },
      { freq: 164.81, delayMs: 450, durationMs: 140, wave: 'triangle', gainScale: 0.85 },
      { freq: 220, delayMs: 620, durationMs: 240, wave: 'triangle', gainScale: 0.9 },
    ],
  },
  round_intro: {
    label: 'KBC Round Intro Theme',
    frequencyHz: 293.66,
    durationMs: 900,
    waveType: 'triangle',
    notes: [
      { freq: 146.83, delayMs: 0, durationMs: 250, wave: 'triangle', gainScale: 0.9 },
      { freq: 220.0, delayMs: 180, durationMs: 260, wave: 'triangle', gainScale: 0.9 },
      { freq: 293.66, delayMs: 360, durationMs: 520, wave: 'triangle', gainScale: 1.0 },
      { freq: 440.0, delayMs: 380, durationMs: 500, wave: 'sine', gainScale: 0.8 },
    ],
  },
  round_end: {
    label: 'KBC Round End Grand Flourish',
    frequencyHz: 523.25,
    durationMs: 1050,
    waveType: 'triangle',
    notes: [
      { freq: 261.63, delayMs: 0, durationMs: 200, wave: 'triangle', gainScale: 0.85 },
      { freq: 329.63, delayMs: 150, durationMs: 200, wave: 'triangle', gainScale: 0.85 },
      { freq: 392.0, delayMs: 300, durationMs: 220, wave: 'triangle', gainScale: 0.9 },
      { freq: 523.25, delayMs: 450, durationMs: 600, wave: 'triangle', gainScale: 1.0 },
      { freq: 659.25, delayMs: 470, durationMs: 580, wave: 'sine', gainScale: 0.85 },
      { freq: 130.81, delayMs: 450, durationMs: 600, wave: 'sine', gainScale: 0.9 },
    ],
  },
  elimination_alert: {
    label: 'KBC Elimination Alert',
    frequencyHz: 220,
    durationMs: 650,
    waveType: 'sawtooth',
    notes: [
      { freq: 220, delayMs: 0, durationMs: 260, wave: 'sawtooth', gainScale: 0.7 },
      { freq: 164.81, delayMs: 250, durationMs: 380, wave: 'sawtooth', gainScale: 0.75 },
    ],
  },
  podium_fanfare: {
    label: 'KBC Grand Finale Fanfare',
    frequencyHz: 587.33,
    durationMs: 1100,
    waveType: 'triangle',
    notes: [
      { freq: 293.66, delayMs: 0, durationMs: 180, wave: 'triangle', gainScale: 0.9 },
      { freq: 369.99, delayMs: 160, durationMs: 180, wave: 'triangle', gainScale: 0.9 },
      { freq: 440.0, delayMs: 320, durationMs: 200, wave: 'triangle', gainScale: 0.95 },
      { freq: 587.33, delayMs: 480, durationMs: 620, wave: 'triangle', gainScale: 1.0 },
      { freq: 880.0, delayMs: 510, durationMs: 590, wave: 'sine', gainScale: 0.85 },
    ],
  },
  rapid_fire_start: {
    label: 'KBC Rapid Fire Bell',
    frequencyHz: 987,
    durationMs: 340,
    waveType: 'triangle',
    notes: [
      { freq: 784, delayMs: 0, durationMs: 110, wave: 'square', gainScale: 0.65 },
      { freq: 1174, delayMs: 110, durationMs: 220, wave: 'triangle', gainScale: 0.9 },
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
  private activeOneShotAudio: HTMLAudioElement | null = null;
  private timerLoopUrl = '';
  private timerLoopAudio: HTMLAudioElement | null = null;
  private timerLoopPlaying = false;
  private timerLoopPausedAtSec = 0;
  private suspenseBedUrl = '';
  private suspenseBedAudio: HTMLAudioElement | null = null;
  private suspenseBedPlaying = false;
  private audioCtx: AudioContext | null = null;
  private cueConfig = new Map<SoundCueId, CueConfigItem>();
  private audioPack: AudioPackId = 'CLASSIC';
  private templateCueUrls: Record<string, string> = {};
  private playLog: Array<{ cueId: SoundCueId; timestampMs: number }> = [];

  public setAudioPack(pack: AudioPackId): void {
    this.audioPack = pack;
  }

  public getAudioPack(): AudioPackId {
    return this.audioPack;
  }

  public setTemplateCueOverrides(urls?: Record<string, string>): void {
    this.templateCueUrls = urls ? { ...urls } : {};
  }

  public setTimerLoopUrl(url?: string): void {
    const next = url || '';
    if (this.timerLoopUrl === next) return;
    this.stopTimerLoop();
    this.timerLoopUrl = next;
    this.timerLoopAudio = null;
    this.timerLoopPausedAtSec = 0;
  }

  public hasTimerLoop(): boolean {
    return Boolean(this.timerLoopUrl);
  }

  public startTimerLoop(resumeFromPause = false, fallbackElapsedSec = 0): boolean {
    const cfg = this.cueConfig.get('timer_tick') ?? { enabled: true, volume: 0.9 };
    if (
      typeof window === 'undefined' ||
      typeof Audio === 'undefined' ||
      !this.timerLoopUrl ||
      this.masterMuted ||
      this.masterVolume <= 0 ||
      !cfg.enabled ||
      cfg.volume <= 0
    ) {
      return false;
    }
    if (!this.timerLoopAudio) {
      this.timerLoopAudio = new Audio(this.timerLoopUrl);
      this.timerLoopAudio.loop = true;
    }
    this.timerLoopAudio.muted = this.masterMuted;
    this.timerLoopAudio.volume = Math.min(1, this.masterVolume * cfg.volume * 0.85);
    if (!this.timerLoopPlaying) {
      if (resumeFromPause) {
        const targetSec = this.timerLoopPausedAtSec > 0 ? this.timerLoopPausedAtSec : fallbackElapsedSec;
        if (targetSec > 0 && Number.isFinite(targetSec)) {
          try {
            const dur = this.timerLoopAudio.duration;
            this.timerLoopAudio.currentTime = Number.isFinite(dur) && dur > 0 ? targetSec % dur : targetSec;
          } catch {
            // Ignore seek before metadata ready
          }
        }
      } else {
        this.timerLoopPausedAtSec = 0;
        this.timerLoopAudio.currentTime = 0;
      }
      this.timerLoopAudio.play().catch(() => {});
      this.timerLoopPlaying = true;
    }
    return true;
  }

  public pauseTimerLoop(): void {
    if (this.timerLoopAudio) {
      try {
        if (this.timerLoopAudio.currentTime > 0) {
          this.timerLoopPausedAtSec = this.timerLoopAudio.currentTime;
        }
        this.timerLoopAudio.pause();
      } catch {
        // Ignore
      }
    }
    this.timerLoopPlaying = false;
  }

  public stopTimerLoop(): void {
    this.timerLoopPausedAtSec = 0;
    if (this.timerLoopAudio) {
      try {
        this.timerLoopAudio.pause();
        this.timerLoopAudio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    this.timerLoopPlaying = false;
  }

  public setSuspenseBedUrl(url?: string): void {
    const next = url || '';
    if (this.suspenseBedUrl === next) return;
    this.stopSuspenseBed();
    this.suspenseBedUrl = next;
    this.suspenseBedAudio = null;
  }

  public hasSuspenseBed(): boolean {
    return Boolean(this.suspenseBedUrl);
  }

  public startSuspenseBed(): boolean {
    const cfg = this.cueConfig.get('drumroll') ?? { enabled: true, volume: 0.9 };
    if (
      typeof window === 'undefined' ||
      typeof Audio === 'undefined' ||
      !this.suspenseBedUrl ||
      this.masterMuted ||
      this.masterVolume <= 0 ||
      !cfg.enabled ||
      cfg.volume <= 0
    ) {
      return false;
    }
    if (!this.suspenseBedAudio) {
      this.suspenseBedAudio = new Audio(this.suspenseBedUrl);
      this.suspenseBedAudio.loop = true;
    }
    this.suspenseBedAudio.muted = this.masterMuted;
    this.suspenseBedAudio.volume = Math.min(1, this.masterVolume * cfg.volume * 0.45);
    if (!this.suspenseBedPlaying) {
      this.suspenseBedAudio.play().catch(() => {});
      this.suspenseBedPlaying = true;
    }
    return true;
  }

  public stopSuspenseBed(): void {
    if (this.suspenseBedAudio) {
      try {
        this.suspenseBedAudio.pause();
        this.suspenseBedAudio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    this.suspenseBedPlaying = false;
  }

  public stopActiveOneShot(): void {
    if (this.activeOneShotAudio) {
      try {
        this.activeOneShotAudio.pause();
        this.activeOneShotAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activeOneShotAudio = null;
    }
  }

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
    if (this.timerLoopAudio) {
      this.timerLoopAudio.muted = muted;
      if (muted) this.stopTimerLoop();
    }
    if (this.suspenseBedAudio) {
      this.suspenseBedAudio.muted = muted;
      if (muted) this.stopSuspenseBed();
    }
    if (this.activeOneShotAudio && muted) {
      this.stopActiveOneShot();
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
    if (this.timerLoopAudio) {
      const tCfg = this.cueConfig.get('timer_tick') ?? { enabled: true, volume: 0.9 };
      this.timerLoopAudio.volume = Math.min(1, this.masterVolume * tCfg.volume * 0.85);
    }
    if (this.suspenseBedAudio) {
      const sCfg = this.cueConfig.get('drumroll') ?? { enabled: true, volume: 0.9 };
      this.suspenseBedAudio.volume = Math.min(1, this.masterVolume * sCfg.volume * 0.45);
    }
    this.persistToStorage();
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public setCueEnabled(cueId: SoundCueId, enabled: boolean): void {
    const prev = this.cueConfig.get(cueId) ?? { enabled: true, volume: 0.9 };
    this.cueConfig.set(cueId, { ...prev, enabled });
    if (cueId === 'timer_tick' && !enabled) this.stopTimerLoop();
    if (cueId === 'drumroll' && !enabled) this.stopSuspenseBed();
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
    return this.audioPack === 'KBC_DRAMATIC' ? KBC_CUE_PROFILES[cueId] : DEFAULT_CUE_PROFILES[cueId];
  }

  public playCue(cueId: SoundCueId, nowMs = Date.now()): boolean {
    const cfg = this.cueConfig.get(cueId) ?? { enabled: true, volume: 0.9 };
    if (this.masterMuted || this.masterVolume <= 0 || !cfg.enabled || cfg.volume <= 0) {
      return false;
    }

    this.playLog.push({ cueId, timestampMs: nowMs });
    const effectiveGain = Math.min(1, this.masterVolume * cfg.volume);

    // 1. Template-level or global custom uploaded audio file override if configured
    const customFileUrl = this.templateCueUrls[cueId] || cfg.customUrl;
    if (customFileUrl && typeof Audio !== 'undefined') {
      try {
        // Stop any previous long one-shot cue so KBC clips stay crisp and never stack
        this.stopActiveOneShot();
        const audio = new Audio(customFileUrl);
        audio.volume = effectiveGain;
        this.activeOneShotAudio = audio;
        audio.addEventListener('ended', () => {
          if (this.activeOneShotAudio === audio) this.activeOneShotAudio = null;
        });
        audio.play().catch(() => {});
        return true;
      } catch {
        // Fall through to WebAudio synthesis
      }
    }

    // 2. Real WebAudio synthesis in browser (Classic or KBC Dramatic multi-voice pack)
    const ctx = this.getAudioContext();
    if (ctx) {
      const profile = this.getCueProfile(cueId);
      const notes = profile.notes ?? [{ freq: profile.frequencyHz, delayMs: 0, durationMs: profile.durationMs }];
      const baseTime = ctx.currentTime;
      for (const note of notes) {
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = note.wave ?? profile.waveType;
          osc.frequency.setValueAtTime(note.freq, baseTime + note.delayMs / 1000);
          const startT = baseTime + note.delayMs / 1000;
          const endT = startT + note.durationMs / 1000;
          const peak = Math.max(0.01, effectiveGain * 0.22 * (note.gainScale ?? 1));
          gain.gain.setValueAtTime(0.0001, startT);
          gain.gain.exponentialRampToValueAtTime(peak, startT + 0.02);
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
