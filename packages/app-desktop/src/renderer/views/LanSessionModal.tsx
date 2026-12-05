import React, { useEffect, useState } from 'react';
import { ModalDialog } from '@quiz/ui-kit';

export type UserRole = 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'VIEWER';

export interface LanLeaseInfo {
  deviceId: string;
  deviceName: string;
  role: UserRole;
  lastHeartbeatMs: number;
}

export interface LanSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRole: UserRole;
  currentDeviceId: string;
  currentDeviceName: string;
  activeLease: LanLeaseInfo | null;
  onSessionAuthenticated: (session: {
    role: UserRole;
    deviceName: string;
    sessionToken: string;
    lease: LanLeaseInfo | null;
  }) => void;
}

export const LanSessionModal: React.FC<LanSessionModalProps> = ({
  isOpen,
  onClose,
  currentRole,
  currentDeviceId,
  currentDeviceName,
  activeLease,
  onSessionAuthenticated,
}) => {
  const [role, setRole] = useState<UserRole>(currentRole);
  const [deviceName, setDeviceName] = useState(currentDeviceName);
  const [pin, setPin] = useState('');
  const [takeoverPin, setTakeoverPin] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [connectedDevices, setConnectedDevices] = useState<Array<{ deviceId: string; deviceName: string; role: string }>>([]);
  const [wsCount, setWsCount] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const loadLanStatus = async () => {
    try {
      const res = await fetch('/api/v1/lan/status');
      if (res.ok) {
        const data = await res.json();
        setConnectedDevices(data.connectedDevices || []);
        setWsCount(data.wsClientsCount || 0);
      }
    } catch {
      // Offline standalone mode
    }
  };

  useEffect(() => {
    if (isOpen) {
      setStatusMsg(null);
      loadLanStatus();
    }
  }, [isOpen]);

  const handleAuthenticate = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      const res = await fetch('/api/v1/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          pin: role === 'VIEWER' ? undefined : pin,
          deviceId: currentDeviceId,
          deviceName: deviceName.trim() || `${role} Device`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setStatusMsg({ kind: 'bad', text: data.message || 'Authentication failed.' });
        return;
      }
      onSessionAuthenticated({
        role: data.role,
        deviceName: data.deviceName,
        sessionToken: data.sessionToken,
        lease: data.lease ?? null,
      });
      setPin('');
      setStatusMsg({ kind: 'ok', text: `Authenticated as ${data.role} (${data.deviceName}).` });
      loadLanStatus();
    } catch {
      setStatusMsg({ kind: 'bad', text: 'Backend server unreachable on port 4200.' });
    }
  };

  const handleTakeover = async () => {
    setStatusMsg(null);
    try {
      const res = await fetch('/api/v1/live/lease/takeover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: takeoverPin,
          deviceId: currentDeviceId,
          deviceName: deviceName.trim() || 'Conductor Device',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setStatusMsg({ kind: 'bad', text: data.message || 'Lease takeover denied.' });
        return;
      }
      onSessionAuthenticated({
        role: data.lease.role,
        deviceName: data.lease.deviceName,
        sessionToken: 'lease_takeover',
        lease: data.lease,
      });
      setTakeoverPin('');
      setStatusMsg({ kind: 'ok', text: 'Conductor control lease transferred to this device.' });
      loadLanStatus();
    } catch {
      setStatusMsg({ kind: 'bad', text: 'Backend server unreachable.' });
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5200';
  const copyLink = (url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="LAN Multi-Device Session & Role Control"
      maxWidth="760px"
      headerMeta={<span className="status-pill ok">{wsCount} Live WS Client(s)</span>}
      footer={
        <button type="button" className="tool-btn" onClick={onClose}>
          Done
        </button>
      }
    >
      {statusMsg && (
        <div
          role="status"
          className="quiet-well"
          style={{
            border: `1px solid ${statusMsg.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)'}`,
            backgroundColor: statusMsg.kind === 'ok' ? 'var(--color-ok-soft)' : 'var(--color-bad-soft)',
            color: statusMsg.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)',
            fontWeight: 600,
            fontSize: 'var(--text-sm)',
          }}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Role PIN Login Form */}
      <form onSubmit={handleAuthenticate} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
        <div className="panel-title">Switch Role / Authenticate Device</div>
        <div className="form-grid-3">
          <label className="form-field">
            <span className="form-label">Role</span>
            <select className="form-select" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              <option value="ADMIN">Admin (Full Control)</option>
              <option value="CONDUCTOR">Conductor (Live Stage)</option>
              <option value="SCORER">Scorer (Scoreboard & Audit)</option>
              <option value="VIEWER">Viewer (Projector Only)</option>
            </select>
          </label>
          <label className="form-field">
            <span className="form-label">Device Name</span>
            <input
              className="form-input"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="Host Laptop"
            />
          </label>
          <label className="form-field">
            <span className="form-label">{role === 'VIEWER' ? 'PIN (Not Required)' : 'Role PIN'}</span>
            <input
              type="password"
              className="form-input"
              disabled={role === 'VIEWER'}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder={role === 'VIEWER' ? 'No PIN' : 'Enter PIN'}
            />
          </label>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <span className="panel-subtext">
            Default Dev PINs — Admin: <strong className="num">1234</strong> · Conductor: <strong className="num">5678</strong> · Scorer: <strong className="num">9999</strong> (5 wrong attempts = 60s lockout)
          </span>
          <button type="submit" className="tool-btn accent">
            Sign In as {role}
          </button>
        </div>
      </form>

      {/* Active Conductor Lease & Takeover */}
      <div className="quiet-well" style={{ border: '1px solid var(--color-rule)', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <div className="panel-title">Single-Active-Conductor Lease (5s Auto-Failover)</div>
            <div className="panel-subtext">
              {activeLease
                ? `Active Holder: ${activeLease.deviceName} (${activeLease.role})${activeLease.deviceId === currentDeviceId ? ' — This Device' : ''}`
                : 'No active lease claimed — any authenticated Admin/Conductor can claim control.'}
            </div>
          </div>
          <span className={`status-pill ${activeLease?.deviceId === currentDeviceId ? 'ok' : 'warn'}`}>
            {activeLease?.deviceId === currentDeviceId ? 'You Hold Control' : activeLease ? 'Held by Peer' : 'Unclaimed'}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-xs)', alignItems: 'center' }}>
          <input
            type="password"
            className="form-input"
            style={{ maxWidth: '220px' }}
            value={takeoverPin}
            onChange={(e) => setTakeoverPin(e.target.value)}
            placeholder="Admin/Conductor PIN"
          />
          <button type="button" className="tool-btn" onClick={handleTakeover}>
            Take Over Control
          </button>
        </div>
      </div>

      {/* Quick LAN Join URLs */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div className="panel-title">Secondary Device LAN Links</div>
        <div className="form-grid-2">
          {[
            { label: 'Audience Projector Screen', url: `${origin}/#FULL_PROJECTOR` },
            { label: 'Conductor Tablet Console', url: `${origin}/#LIVE_CONDUCTOR` },
          ].map((item) => (
            <div key={item.label} className="quiet-well" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>{item.label}</div>
                <div className="num" style={{ fontSize: '0.72rem', color: 'var(--color-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.url}
                </div>
              </div>
              <button type="button" className="tool-btn" onClick={() => copyLink(item.url)}>
                {copiedUrl === item.url ? 'Copied' : 'Copy'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {connectedDevices.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div className="panel-title">Authenticated Devices ({connectedDevices.length})</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {connectedDevices.map((d) => (
              <span key={d.deviceId} className="status-pill cool">
                {d.deviceName} ({d.role})
              </span>
            ))}
          </div>
        </div>
      )}
    </ModalDialog>
  );
};
