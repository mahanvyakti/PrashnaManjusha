import React from 'react';
import { ModalDialog } from '@quiz/ui-kit';

export interface RiskConfirmSpec {
  severity: 'danger' | 'warn';
  title: string;
  message: string;
  consequences?: string[];
  confirmLabel: string;
  cancelLabel?: string;
  safeAlternative?: {
    label: string;
    onClick: () => void;
  };
  onConfirm: () => void;
}

export interface RiskConfirmDialogProps {
  spec: RiskConfirmSpec | null;
  onClose: () => void;
}

export const RiskConfirmDialog: React.FC<RiskConfirmDialogProps> = ({ spec, onClose }) => {
  if (!spec) return null;
  const isDanger = spec.severity === 'danger';

  return (
    <ModalDialog
      isOpen={Boolean(spec)}
      onClose={onClose}
      title={spec.title}
      maxWidth="520px"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div
          className="quiet-well"
          style={{
            borderColor: isDanger ? 'var(--color-bad)' : 'var(--color-warn)',
            backgroundColor: isDanger ? 'var(--color-bad-soft)' : 'var(--color-warn-soft)',
            color: 'var(--color-ink)',
            fontSize: 'var(--text-sm)',
            lineHeight: 1.5,
          }}
        >
          <div style={{ fontWeight: 700, color: isDanger ? 'var(--color-bad)' : 'var(--color-warn)', marginBottom: '4px' }}>
            {isDanger ? '⚠ Irreversible / High-Impact Action' : '⚠ Please Review Before Continuing'}
          </div>
          <div>{spec.message}</div>
        </div>

        {spec.consequences && spec.consequences.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              What will happen:
            </span>
            <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: 'var(--text-xs)', color: 'var(--color-ink-2)' }}>
              {spec.consequences.map((c, idx) => (
                <li key={idx}>{c}</li>
              ))}
            </ul>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            borderTop: '1px solid var(--color-rule)',
            paddingTop: '12px',
          }}
        >
          <button type="button" className="tool-btn" onClick={onClose}>
            {spec.cancelLabel || 'Cancel'}
          </button>
          {spec.safeAlternative && (
            <button
              type="button"
              className="tool-btn accent"
              onClick={() => {
                spec.safeAlternative!.onClick();
                onClose();
              }}
            >
              {spec.safeAlternative.label}
            </button>
          )}
          <button
            type="button"
            className={`tool-btn ${isDanger ? 'danger' : 'accent'}`}
            style={!isDanger && spec.safeAlternative ? { borderColor: 'var(--color-warn)', color: 'var(--color-warn)' } : undefined}
            onClick={() => {
              spec.onConfirm();
              onClose();
            }}
          >
            {spec.confirmLabel}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
};
