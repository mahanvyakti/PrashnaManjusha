import React, { useEffect, useId, useRef } from 'react';

export interface ModalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  headerMeta?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  height?: string;
  bodyPadding?: string;
  closeLabel?: string;
  dismissMode?: 'any' | 'closerequest' | 'none';
  children: React.ReactNode;
}

/**
 * Native top-layer <dialog> modal component (modern-web-guidance: dialog & light-dismiss-a-dialog).
 * Renders in the browser top layer via showModal(), immune to ancestor stacking contexts or filters.
 */
export const ModalDialog: React.FC<ModalDialogProps> = ({
  isOpen,
  onClose,
  title,
  headerMeta,
  footer,
  maxWidth = '820px',
  height,
  bodyPadding,
  closeLabel = 'Close',
  dismissMode = 'any',
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  // Sync React isOpen prop with native showModal() / close()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Listen for native close event (Esc, form method="dialog", closedby="any")
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  // Light-dismiss fallback for browsers without native closedby support
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dismissMode !== 'any') return;
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutsideRef.current = isOutside(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutsideRef.current && isOutside(e)) {
        dialog.close();
      }
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dismissMode]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      className="pm-dialog"
      aria-labelledby={titleId}
      {...({ closedby: dismissMode } as any)}
      style={
        {
          '--dialog-max-width': maxWidth,
          ...(height ? { height } : {}),
        } as React.CSSProperties
      }
    >
      <div className="modal-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', minWidth: 0, flexWrap: 'wrap' }}>
          <h1 id={titleId} className="modal-title">
            {title}
          </h1>
          {headerMeta}
        </div>
        <button
          type="button"
          className="tool-btn"
          onClick={() => dialogRef.current?.close()}
          aria-label={closeLabel}
        >
          {closeLabel}
        </button>
      </div>

      <div
        className="modal-body"
        style={bodyPadding !== undefined ? { padding: bodyPadding, flex: 1 } : undefined}
      >
        {children}
      </div>

      {footer && <div className="modal-footer">{footer}</div>}
    </dialog>
  );
};
