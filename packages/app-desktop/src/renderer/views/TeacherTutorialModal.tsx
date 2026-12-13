import React, { useState } from 'react';
import { ModalDialog } from '@quiz/ui-kit';

export interface TeacherTutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: string) => void;
}

const TUTORIAL_STEPS = [
  {
    title: '1. Select or Create a Quiz',
    badge: 'All Quizzes',
    tab: 'QUIZZES',
    summary:
      'Start in "All Quizzes" to pick an existing competition (like the BVM Inter-School Quiz 2026) or create a new Official or Practice quiz.',
    tips: [
      'Use the status dropdown (Open / Live / Paused / Completed) to control when scoring is allowed.',
      'Completed quizzes stay read-only so final scores and certificates are never modified by accident.',
    ],
  },
  {
    title: '2. Customize Question Template, School Emblem & President Photo',
    badge: 'Question Templates',
    tab: 'STAGE_THEMES',
    summary:
      'Choose a layout template (School Classic, KBC Studio, Heritage Tribute, or Custom) and upload your School Emblem and Former School President portrait.',
    tips: [
      'Test the live 16:9 preview across Question, Paused, Scores, and Podium screens.',
      'Configure optional sounds for Question Display, Option Lock, Correct/Wrong, and Round End.',
    ],
  },
  {
    title: '3. Enroll Teams, Configure Rounds & Subject Fairness',
    badge: 'Teams & Rounds',
    tab: 'TEAMS',
    summary:
      'Use "Teams & Seating" to enroll teams from the Master Directory into any quiz. Use "Rounds & Branding" to check Subject Round-Robin fairness or set up Buzzer rounds.',
    tips: [
      'For large 16-team events, open "Tournament Heats" to split into 4 heats -> 8 semi-finalists -> 4 finalists with tie-breaker guards.',
      'Use "Import & Export" to export questions to Excel (.xlsx) for teacher review and re-import without duplicates.',
    ],
  },
  {
    title: '4. Connect HDMI Projector & Run Pre-Flight Check',
    badge: 'Pre-Flight Check',
    tab: 'PRE_FLIGHT',
    summary:
      'Connect your laptop to the hall projector via HDMI (Extend Display mode), run "Pre-Flight Check" to verify HDMI display + audio, and open Audience Projector in a second window on the projector.',
    tips: [
      'Drag the Audience Projector window to the HDMI screen and press F11 for fullscreen.',
      'Every click in Live Conductor syncs instantaneously to the Audience Projector window.',
    ],
  },
  {
    title: '5. Conduct Live (Standard or Simplified View)',
    badge: 'Live Conductor',
    tab: 'LIVE_CONDUCTOR',
    summary:
      'Switch between Standard and Simplified view at any time. Click an option (or press 1-4), Lock (L), and Reveal & Score (R).',
    tips: [
      'For Buzzer rounds: click the buzzing team on screen (or let teams tap BUZZ on their phones at /#BUZZER).',
      'Use Ctrl+Z to Undo the last score safely (triggers a 2.5s Spoiler Guard automatically).',
    ],
  },
  {
    title: '6. Print Certificates & Explore Analytics',
    badge: 'Outputs',
    tab: 'PRINT_CENTER',
    summary:
      'After the quiz, mark it Completed, generate printable certificates/scorecards in "Print & Certificates", and explore multi-year trends in "Analytics".',
    tips: [
      'Save custom certificate templates with school logos and event photos.',
      'Analytics combines historical completed quizzes and live quizzes automatically.',
    ],
  },
];

export const TeacherTutorialModal: React.FC<TeacherTutorialModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const step = TUTORIAL_STEPS[stepIdx];

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Teacher Quick-Start Guide"
      headerMeta={
        <span className="status-pill cool">
          Step {stepIdx + 1} of {TUTORIAL_STEPS.length}
        </span>
      }
      footer={
        <>
          <button
            type="button"
            className="tool-btn"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          >
            ← Back
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={() => {
              onNavigate(step.tab);
              onClose();
            }}
          >
            Open {step.badge} →
          </button>
          {stepIdx < TUTORIAL_STEPS.length - 1 ? (
            <button
              type="button"
              className="tool-btn accent"
              onClick={() => setStepIdx((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1))}
            >
              Next Step →
            </button>
          ) : (
            <button
              type="button"
              className="tool-btn accent"
              onClick={() => {
                if (typeof window !== 'undefined') localStorage.setItem('pm_tutorial_seen', 'true');
                onClose();
              }}
            >
              Finish Guide ✓
            </button>
          )}
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Step Progress Dots */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {TUTORIAL_STEPS.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              className={`tool-btn ${idx === stepIdx ? 'accent' : ''}`}
              style={{ padding: '3px 8px', fontSize: '0.72rem' }}
              onClick={() => setStepIdx(idx)}
            >
              {idx + 1}. {s.badge}
            </button>
          ))}
        </div>

        <div className="quiet-well" style={{ gap: '8px', padding: '14px' }}>
          <div style={{ fontWeight: 700, fontSize: 'var(--text-md)' }}>{step.title}</div>
          <div style={{ fontSize: 'var(--text-sm)', lineHeight: 1.5 }}>{step.summary}</div>
          <ul style={{ margin: '4px 0 0 18px', padding: 0, display: 'flex', flexDirection: 'column', gap: '6px', fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
            {step.tips.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
        </div>
      </div>
    </ModalDialog>
  );
};
