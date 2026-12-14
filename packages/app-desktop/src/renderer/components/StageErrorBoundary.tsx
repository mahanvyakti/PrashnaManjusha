import React from 'react';

interface StageErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class StageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  StageErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): StageErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error occurred.',
    };
  }

  override componentDidCatch(error: Error) {
    console.error('[PrashnaManjusha StageErrorBoundary]', error);
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          backgroundColor: '#121318',
          color: '#F3F4F6',
          fontFamily: "'Inter', 'Anek Devanagari', system-ui, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: 540,
            width: '100%',
            backgroundColor: '#1B1D24',
            border: '1.5px solid #D4A359',
            borderRadius: 14,
            padding: 28,
            boxShadow: '0 20px 50px rgba(0,0,0,0.55)',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.08em', color: '#D4A359', textTransform: 'uppercase' }}>
            PrashnaManjusha Crash Protection
          </div>
          <h2 style={{ margin: '8px 0 10px 0', fontSize: 22, fontWeight: 800, color: '#FFFFFF' }}>
            Your Live Quiz Data Is Safe in SQLite
          </h2>
          <p style={{ margin: '0 0 16px 0', fontSize: 14, lineHeight: 1.55, color: '#C9CDD6' }}>
            The screen encountered an unexpected error, but your scores, questions, and live match state are
            safely preserved on disk. Click below to immediately resume from your last instant.
          </p>
          <div
            style={{
              backgroundColor: '#111318',
              border: '1px solid #2E323D',
              borderRadius: 8,
              padding: '10px 12px',
              fontSize: 12,
              fontFamily: 'monospace',
              color: '#F87171',
              marginBottom: 20,
              wordBreak: 'break-word',
            }}
          >
            {this.state.errorMessage}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                backgroundColor: '#D4A359',
                color: '#111318',
                border: 'none',
                borderRadius: 8,
                padding: '10px 18px',
                fontSize: 14,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Recover Live Session
            </button>
            <a
              href="/api/v1/system/backup/sqlite"
              download
              style={{
                backgroundColor: '#262A35',
                color: '#F3F4F6',
                border: '1px solid #3C4252',
                borderRadius: 8,
                padding: '10px 16px',
                fontSize: 13,
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Download Emergency SQLite Backup
            </a>
          </div>
        </div>
      </div>
    );
  }
}
