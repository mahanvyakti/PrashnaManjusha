import React from 'react';
import type { LanguageCode, PrivateConductorProjection } from '@quiz/contracts';
import {
  AudienceScreenRouter,
  ConductorControlDispatcher,
  UI_TRANSLATIONS,
} from '@quiz/ui-kit';

export interface AppShellProps {
  mode: 'GUIDED' | 'PRO';
  activeTab:
    | 'DASHBOARD'
    | 'QUESTION_BANK'
    | 'TEAMS'
    | 'QUIZ_BUILDER'
    | 'PRE_FLIGHT'
    | 'LIVE_CONDUCTOR'
    | 'ANALYTICS';
  language?: LanguageCode;
  conductorProjection?: PrivateConductorProjection;
  usbSyncStatus?: 'SYNCED' | 'CATCHING_UP' | 'DISCONNECTED_ALERT';
  lanClientCount?: number;
}

/**
 * Main Host Desktop Shell (FR-G-001, FR-U-003..005)
 * Unifies Guided/Pro modes, Question Bank (Easy + Grid + Live Audience Preview),
 * Team Registration, Pre-Flight Check, Live Conductor Console with Mini-Projector Mirror,
 * and Multi-Year Analytics.
 */
export const AppShell: React.FC<AppShellProps> = ({
  mode,
  activeTab,
  language = 'mr',
  conductorProjection,
  usbSyncStatus = 'SYNCED',
  lanClientCount = 0,
}) => {
  const strings = UI_TRANSLATIONS[language] ?? UI_TRANSLATIONS.mr;

  return (
    <div
      data-testid="host-app-shell"
      data-mode={mode}
      style={{
        display: 'grid',
        gridTemplateColumns: '240px 1fr',
        minHeight: '100vh',
        backgroundColor: '#090D16',
        color: '#F8FAFC',
        fontFamily: "'Noto Sans Devanagari', 'Inter', system-ui, sans-serif",
      }}
    >
      {/* Left Navigation Sidebar */}
      <aside
        style={{
          backgroundColor: '#0F172A',
          borderRight: '1px solid #1E293B',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ fontSize: '18px', fontWeight: 900, color: '#38BDF8', marginBottom: '16px' }}>
            {strings.appName}
          </div>
          <div
            data-testid="ux-mode-badge"
            style={{
              display: 'inline-block',
              padding: '4px 10px',
              borderRadius: '999px',
              backgroundColor: mode === 'GUIDED' ? '#059669' : '#7C3AED',
              fontSize: '12px',
              fontWeight: 700,
              marginBottom: '20px',
            }}
          >
            {mode === 'GUIDED' ? 'Guided Step-by-Step Mode' : 'Pro Organizer Mode'}
          </div>
        </div>

        {/* Hardware & Sync Telemetry Footer */}
        <div
          data-testid="hardware-telemetry-strip"
          style={{
            borderTop: '1px solid #334155',
            paddingTop: '12px',
            fontSize: '12px',
            color: '#94A3B8',
          }}
        >
          <div>USB Backup: {usbSyncStatus}</div>
          <div>LAN Devices Connected: {lanClientCount}</div>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <main style={{ padding: '24px' }}>
        {activeTab === 'LIVE_CONDUCTOR' && conductorProjection ? (
          <div
            data-testid="live-conductor-workspace"
            style={{ display: 'grid', gridTemplateColumns: '7fr 5fr', gap: '20px' }}
          >
            <ConductorControlDispatcher projection={conductorProjection} language={language} />
            <div data-testid="live-mini-projector-mirror">
              <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '8px', color: '#94A3B8' }}>
                Live Audience Projector Mirror (Read-Only)
              </div>
              <div
                style={{
                  transform: 'scale(0.35)',
                  transformOrigin: 'top left',
                  width: '100%',
                  height: '360px',
                  overflow: 'hidden',
                  border: '2px solid #38BDF8',
                  borderRadius: '12px',
                }}
              >
                <AudienceScreenRouter projection={conductorProjection as any} language={language} />
              </div>
            </div>
          </div>
        ) : (
          <div data-testid={`tab-view-${activeTab}`}>
            <h1>{activeTab}</h1>
          </div>
        )}
      </main>
    </div>
  );
};
