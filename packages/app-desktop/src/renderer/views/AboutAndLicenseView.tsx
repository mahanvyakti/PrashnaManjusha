import React, { useState } from 'react';
import type { LanguageCode } from '@quiz/contracts';
import { RiskConfirmDialog, type RiskConfirmSpec } from '../components/RiskConfirmDialog';

export interface InstalledLicensePayload {
  licenseId: string;
  schoolName: string;
  city?: string;
  edition: string;
  issuedAtIso: string;
  expiresAtIso: string | null;
  issuedBy?: string;
}

export interface LicenseStatusInfo {
  status: 'VALID' | 'DEMO' | 'EXPIRED' | 'TAMPERED' | 'INVALID';
  valid: boolean;
  error?: string | null;
  clockWarning?: string | null;
  license: InstalledLicensePayload | null;
}

export interface AboutAndLicenseViewProps {
  language: LanguageCode;
  appVersion: string;
  schemaVersion: number;
  storageMode: string;
  isPortableMode: boolean;
  licenseInfo: LicenseStatusInfo | null;
  onLicenseChanged: (next: LicenseStatusInfo) => void;
}

export const AboutAndLicenseView: React.FC<AboutAndLicenseViewProps> = ({
  language,
  appVersion,
  schemaVersion,
  storageMode,
  isPortableMode,
  licenseInfo,
  onLicenseChanged,
}) => {
  const isMr = language === 'mr';
  const [busy, setBusy] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [confirmSpec, setConfirmSpec] = useState<RiskConfirmSpec | null>(null);

  const handleInstallFile = async (file: File) => {
    setFeedback(null);
    setBusy(true);
    try {
      const licenseText = await file.text();
      const res = await fetch('/api/v1/system/license/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licenseText }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setFeedback({ kind: 'bad', text: data?.error || 'Could not verify license file.' });
        return;
      }
      const next: LicenseStatusInfo = {
        status: data.status,
        valid: Boolean(data.valid),
        error: data.error || null,
        clockWarning: data.clockWarning || null,
        license: data.license || null,
      };
      onLicenseChanged(next);
      setFeedback({
        kind: 'ok',
        text: `License activated cleanly for "${next.license?.schoolName}" (${next.license?.licenseId}).`,
      });
    } catch (err: any) {
      setFeedback({ kind: 'bad', text: `License upload failed: ${err?.message || 'Unexpected error'}` });
    } finally {
      setBusy(false);
    }
  };

  const requestRemoveLicense = () => {
    setConfirmSpec({
      severity: 'warn',
      title: 'Remove Installed School License?',
      message: 'This will remove the saved .pmlicense file and return the app to Evaluation Mode. Your quizzes, questions, and scores will NOT be affected.',
      consequences: [
        'You can re-install your .pmlicense file at any time.',
        'All existing quizzes, teams, and SQLite data remain 100% untouched.',
      ],
      confirmLabel: 'Remove License',
      onConfirm: async () => {
        setConfirmSpec(null);
        setBusy(true);
        try {
          const res = await fetch('/api/v1/system/license', { method: 'DELETE' });
          const data = await res.json();
          if (res.ok && data?.ok) {
            onLicenseChanged({
              status: 'DEMO',
              valid: false,
              error: null,
              clockWarning: null,
              license: null,
            });
            setFeedback({ kind: 'ok', text: 'License removed. Switched to Evaluation Mode.' });
          }
        } catch {
          setFeedback({ kind: 'bad', text: 'Failed to remove license.' });
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText('rajan.gaul123@gmail.com');
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // ignore
    }
  };

  const isValid = Boolean(licenseInfo?.valid && licenseInfo.license);
  const statusPillClass = isValid ? 'ok' : licenseInfo?.status === 'EXPIRED' || licenseInfo?.status === 'TAMPERED' ? 'bad' : 'warn';
  const statusLabel = isValid
    ? isMr
      ? 'अधिकृत परवाना सक्रिय'
      : 'Licensed Edition'
    : licenseInfo?.status === 'EXPIRED'
    ? 'License Expired'
    : licenseInfo?.status === 'TAMPERED'
    ? 'Invalid / Modified License'
    : isMr
    ? 'चाचणी (Evaluation) आवृत्ती'
    : 'Evaluation / Demo Mode';

  return (
    <div className="section-container" style={{ maxWidth: '1080px' }}>
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 700 }}>
            {isMr ? 'माहिती आणि परवाना (About & License)' : 'About PrashnaManjusha & School License'}
          </h2>
          <div className="panel-subtext">
            {isMr
              ? 'विकसक संपर्क तपशील, आवृत्ती माहिती आणि ऑफलाइन .pmlicense व्यवस्थापन'
              : 'Developer details, software version information, and offline Ed25519 .pmlicense management'}
          </div>
        </div>
        <span className={`status-pill ${statusPillClass}`}>{statusLabel}</span>
      </div>

      {feedback && (
        <div
          role="status"
          style={{
            padding: '10px 14px',
            borderRadius: '8px',
            border: `1px solid ${feedback.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)'}`,
            backgroundColor: feedback.kind === 'ok' ? 'var(--color-ok-soft)' : 'var(--color-bad-soft)',
            color: 'var(--color-ink)',
            fontSize: 'var(--text-xs)',
            fontWeight: 600,
          }}
        >
          {feedback.text}
        </div>
      )}

      {licenseInfo?.clockWarning && (
        <div
          role="alert"
          style={{
            padding: '10px 14px',
            borderRadius: '8px',
            border: '1px solid var(--color-warn)',
            backgroundColor: 'var(--color-warn-soft)',
            color: 'var(--color-ink)',
            fontSize: 'var(--text-xs)',
            fontWeight: 600,
          }}
        >
          ⚠️ {licenseInfo.clockWarning}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 'var(--space-md)', alignItems: 'start' }}>
        {/* Left Card: Developer & Application Information */}
        <div className="panel-card" style={{ gap: 'var(--space-md)' }}>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-accent)' }}>
              {isMr ? 'विकसक आणि संपर्क' : 'Developer & Creator'}
            </div>
            <h3 style={{ margin: '4px 0 4px 0', fontSize: '1.35rem', fontWeight: 700, color: 'var(--color-ink)' }}>
              Rajan Gaul
            </h3>
            <p style={{ margin: 0, fontSize: 'var(--text-xs)', lineHeight: 1.6, color: 'var(--color-ink-2)' }}>
              {isMr
                ? 'प्रश्नमंजुषा (PrashnaManjusha) हे शाळा आणि शैक्षणिक संस्थांसाठी बनवलेले १००% ऑफलाइन, त्रिभाषिक (मराठी / हिंदी / इंग्रजी) स्पर्धा संचालन सॉफ्टवेअर आहे.'
                : 'PrashnaManjusha is an offline-first, trilingual (Marathi / Hindi / English) quiz presentation and tournament management system crafted for schools and educational institutions.'}
            </p>
          </div>

          <div className="quiet-well" style={{ gap: '8px', fontSize: 'var(--text-xs)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div>
                <span style={{ color: 'var(--color-muted)' }}>Email: </span>
                <a
                  href="mailto:rajan.gaul123@gmail.com"
                  style={{ color: 'var(--color-accent)', fontWeight: 700, textDecoration: 'none' }}
                >
                  rajan.gaul123@gmail.com
                </a>
              </div>
              <button type="button" className="tool-btn" style={{ padding: '3px 8px', fontSize: '11px' }} onClick={handleCopyEmail}>
                {copiedEmail ? 'Copied ✓' : 'Copy'}
              </button>
            </div>
            <div>
              <span style={{ color: 'var(--color-muted)' }}>Locations: </span>
              <strong style={{ color: 'var(--color-ink)' }}>Parbhani / Pune / Mumbai</strong>
            </div>
          </div>

          <div className="quiet-well" style={{ gap: '6px', fontSize: 'var(--text-xs)' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-muted)' }}>
              {isMr ? 'सॉफ्टवेअर तपशील' : 'Build & Runtime Info'}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-muted)' }}>Application Version</span>
              <strong className="num">v{appVersion}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-muted)' }}>Database Schema</span>
              <strong className="num">Schema v{schemaVersion} (SQLite WAL)</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-muted)' }}>Storage Mode</span>
              <strong>{isPortableMode ? 'USB Portable Mode' : storageMode}</strong>
            </div>
          </div>
        </div>

        {/* Right Card: Offline Ed25519 .pmlicense Management */}
        <div className="panel-card" style={{ gap: 'var(--space-md)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span className="panel-title">
              {isMr ? 'शाळा परवाना (.pmlicense)' : 'School License Activation (.pmlicense)'}
            </span>
            <span className={`status-pill ${statusPillClass}`}>{statusLabel}</span>
          </div>

          {isValid && licenseInfo?.license ? (
            <div
              style={{
                padding: '16px',
                borderRadius: '10px',
                border: '1.5px solid var(--color-ok)',
                backgroundColor: 'var(--color-ok-soft)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--color-ok)' }}>
                Verified Offline Ed25519 School License
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-ink)' }}>
                {licenseInfo.license.schoolName}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: 'var(--text-xs)', color: 'var(--color-ink-2)' }}>
                <div><strong>License ID:</strong> <span className="num">{licenseInfo.license.licenseId}</span></div>
                <div><strong>Edition:</strong> {licenseInfo.license.edition.replace(/_/g, ' ')}</div>
                {licenseInfo.license.city && <div><strong>City:</strong> {licenseInfo.license.city}</div>}
                <div><strong>Issued:</strong> {licenseInfo.license.issuedAtIso.slice(0, 10)}</div>
                <div>
                  <strong>Validity:</strong>{' '}
                  {licenseInfo.license.expiresAtIso ? `Until ${licenseInfo.license.expiresAtIso.slice(0, 10)}` : 'Lifetime (Offline)'}
                </div>
              </div>
            </div>
          ) : (
            <div className="quiet-well" style={{ gap: '6px', fontSize: 'var(--text-xs)' }}>
              <strong style={{ color: 'var(--color-ink)' }}>
                {licenseInfo?.error || 'Currently running in Evaluation / Demo Mode.'}
              </strong>
              <span style={{ color: 'var(--color-ink-2)', lineHeight: 1.55 }}>
                Install your cryptographically signed <code>.pmlicense</code> file below to register this installation to your school name permanently across all future upgrades. To request a school license, email{' '}
                <a href="mailto:rajan.gaul123@gmail.com" style={{ color: 'var(--color-accent)', fontWeight: 600 }}>
                  rajan.gaul123@gmail.com
                </a>.
              </span>
            </div>
          )}

          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '20px 16px',
              borderRadius: '10px',
              border: '1.5px dashed var(--color-rule-2)',
              backgroundColor: 'var(--color-paper-3)',
              cursor: busy ? 'wait' : 'pointer',
              textAlign: 'center',
            }}
          >
            <strong style={{ fontSize: 'var(--text-sm)', color: 'var(--color-ink)' }}>
              {busy
                ? 'Verifying Ed25519 Signature…'
                : isValid
                ? 'Replace / Update .pmlicense File'
                : 'Select .pmlicense File to Activate'}
            </strong>
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
              100% offline verification — saved safely in user data so app upgrades never erase your license
            </span>
            <input
              type="file"
              accept=".pmlicense,.json"
              disabled={busy}
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void handleInstallFile(file);
              }}
            />
          </label>

          {isValid && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="tool-btn" disabled={busy} onClick={requestRemoveLicense}>
                Remove License
              </button>
            </div>
          )}
        </div>
      </div>

      <RiskConfirmDialog spec={confirmSpec} onClose={() => setConfirmSpec(null)} />
    </div>
  );
};
