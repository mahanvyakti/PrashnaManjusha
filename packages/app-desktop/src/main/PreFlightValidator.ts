import type { QuestionRecord, RoundConfig, TeamRecord } from '@quiz/contracts';
import type { AssetStore } from '@quiz/storage';

export interface PreFlightIssue {
  code: string;
  severity: 'BLOCKER' | 'WARNING';
  message: string;
}

export interface PreFlightCheckReport {
  canGoLive: boolean;
  blockers: PreFlightIssue[];
  warnings: PreFlightIssue[];
}

export class PreFlightValidator {
  /**
   * Executes the 12-point Pre-Flight Check before transitioning a quiz to LIVE_RUNNING (FR-F-060..062, AC-06).
   */
  public validateQuizReadiness(params: {
    teams: TeamRecord[];
    rounds: RoundConfig[];
    questionsById: Record<string, QuestionRecord>;
    assetStore?: AssetStore;
    externalDisplayConnected: boolean;
    usbBackupConfigured: boolean;
    paperFallbackExported: boolean;
    gdriveTokenWarning?: string;
  }): PreFlightCheckReport {
    const blockers: PreFlightIssue[] = [];
    const warnings: PreFlightIssue[] = [];

    const checkedInTeams = params.teams.filter((t) => t.checkedIn);
    if (checkedInTeams.length < 2) {
      blockers.push({
        code: 'ERR_PREFLIGHT_MIN_TEAMS',
        severity: 'BLOCKER',
        message: `At least 2 checked-in teams are required to Go Live (found ${checkedInTeams.length}).`,
      });
    }

    if (params.rounds.length === 0) {
      blockers.push({
        code: 'ERR_PREFLIGHT_NO_ROUNDS',
        severity: 'BLOCKER',
        message: 'Quiz must have at least 1 configured round.',
      });
    }

    let expectedActiveTeams = checkedInTeams.length;
    for (const round of params.rounds) {
      if (!round.questionIds || round.questionIds.length === 0) {
        blockers.push({
          code: 'ERR_PREFLIGHT_EMPTY_ROUND',
          severity: 'BLOCKER',
          message: `Round "${round.title.en ?? round.title.mr ?? round.id}" has 0 assigned questions.`,
        });
      }

      if (round.mode === 'RAPID_FIRE' && round.questionIds.length < checkedInTeams.length) {
        blockers.push({
          code: 'ERR_PREFLIGHT_RAPID_FIRE_POOL',
          severity: 'BLOCKER',
          message: `Rapid-Fire round "${round.id}" requires at least 1 question set per active team.`,
        });
      }

      if (
        round.isEliminationRound &&
        typeof round.keepTopN === 'number' &&
        round.keepTopN >= expectedActiveTeams &&
        expectedActiveTeams >= 2
      ) {
        blockers.push({
          code: 'ERR_PREFLIGHT_INVALID_ELIMINATION',
          severity: 'BLOCKER',
          message: `Elimination round "${round.id}" keepTopN (${round.keepTopN}) must be strictly less than active teams (${expectedActiveTeams}).`,
        });
      } else if (round.isEliminationRound && typeof round.keepTopN === 'number') {
        expectedActiveTeams = round.keepTopN;
      }

      for (const qId of round.questionIds) {
        const q = params.questionsById[qId];
        if (!q) {
          blockers.push({
            code: 'ERR_PREFLIGHT_MISSING_QUESTION',
            severity: 'BLOCKER',
            message: `Question ID "${qId}" referenced in round "${round.id}" does not exist.`,
          });
          continue;
        }
        if (q.mediaAssetId && params.assetStore && !params.assetStore.verifyAssetOnDisk(q.mediaAssetId)) {
          blockers.push({
            code: 'ERR_PREFLIGHT_MISSING_ASSET',
            severity: 'BLOCKER',
            message: `Media asset "${q.mediaAssetId}" for question "${q.id}" is missing or corrupted on disk.`,
          });
        }
      }
    }

    if (!params.externalDisplayConnected) {
      warnings.push({
        code: 'WARN_NO_EXTERNAL_PROJECTOR',
        severity: 'WARNING',
        message: 'No secondary HDMI/VGA projector display detected. Audience window will open on primary screen.',
      });
    }

    if (!params.usbBackupConfigured) {
      warnings.push({
        code: 'WARN_NO_USB_BACKUP',
        severity: 'WARNING',
        message: 'Continuous USB backup folder is not configured.',
      });
    }

    if (!params.paperFallbackExported) {
      warnings.push({
        code: 'WARN_NO_PAPER_PACK_EXPORTED',
        severity: 'WARNING',
        message: 'Paper Fallback Master Booklet has not been exported yet for emergency power-outage readiness.',
      });
    }

    if (params.gdriveTokenWarning) {
      warnings.push({
        code: 'WARN_GDRIVE_TOKEN_EXPIRING',
        severity: 'WARNING',
        message: params.gdriveTokenWarning,
      });
    }

    return {
      canGoLive: blockers.length === 0,
      blockers,
      warnings,
    };
  }
}
