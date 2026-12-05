import React, { useState } from 'react';
import {
  ALL_SOUND_CUE_IDS,
  ModalDialog,
  type SoundCueId,
  type SoundManager,
} from '@quiz/ui-kit';

export interface AudioStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  sound: SoundManager;
  onMasterMuteChange: (muted: boolean) => void;
}

export const AudioStudioModal: React.FC<AudioStudioModalProps> = ({
  isOpen,
  onClose,
  sound,
  onMasterMuteChange,
}) => {
  const [snap, setSnap] = useState(() => sound.getConfigSnapshot());
  const [themePlaying, setThemePlaying] = useState(() => sound.isThemePlaying());
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const refresh = () => {
    setSnap(sound.getConfigSnapshot());
    setThemePlaying(sound.isThemePlaying());
  };

  const uploadAudioFile = (file: File, onUploaded: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch('/api/v1/assets/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            mimeType: file.type || 'audio/mpeg',
            base64Data: String(reader.result || ''),
          }),
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          onUploaded(data.url);
          setUploadStatus(`Uploaded custom audio: ${file.name}`);
          refresh();
        } else {
          setUploadStatus(data.error || 'Audio upload failed.');
        }
      } catch {
        setUploadStatus('Backend server unavailable — using local data URL.');
        onUploaded(String(reader.result || ''));
        refresh();
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Audio & Sound Effects Studio (15 Competition Cues)"
      maxWidth="880px"
      headerMeta={
        <span className={`status-pill ${snap.masterMuted ? 'bad' : 'ok'}`}>
          {snap.masterMuted ? 'Master Muted' : `Master ${Math.round(snap.masterVolume * 100)}%`}
        </span>
      }
      footer={
        <button type="button" className="tool-btn accent" onClick={onClose}>
          Done
        </button>
      }
    >
      {uploadStatus && (
        <div className="quiet-well" style={{ border: '1px solid var(--color-ok)', fontSize: 'var(--text-xs)' }}>
          {uploadStatus}
        </div>
      )}

      {/* Master Audio & Theme Music Controls */}
      <div className="analytics-grid-2">
        <div className="quiet-well" style={{ border: '1px solid var(--color-rule)', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="panel-title">Master Output</span>
            <button
              type="button"
              className={`tool-btn ${snap.masterMuted ? 'danger' : 'success'}`}
              onClick={() => {
                const muted = sound.toggleMasterMute();
                onMasterMuteChange(muted);
                refresh();
              }}
            >
              {snap.masterMuted ? 'Unmute Master' : 'Mute Master'}
            </button>
          </div>
          <label className="form-field">
            <span className="form-label">Master Volume ({Math.round(snap.masterVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(snap.masterVolume * 100)}
              onChange={(e) => {
                sound.setMasterVolume(Number(e.target.value) / 100);
                refresh();
              }}
            />
          </label>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button type="button" className="tool-btn" onClick={() => sound.playCue('correct_answer')}>
              Test Correct Chime
            </button>
            <button type="button" className="tool-btn" onClick={() => sound.playCue('podium_fanfare')}>
              Test Podium Fanfare
            </button>
          </div>
        </div>

        <div className="quiet-well" style={{ border: '1px solid var(--color-rule)', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="panel-title">Background Theme Music</span>
            <button
              type="button"
              className={`tool-btn ${themePlaying ? 'accent' : ''}`}
              disabled={!snap.themeUrl}
              onClick={() => {
                sound.toggleThemePlayback();
                refresh();
              }}
            >
              {themePlaying ? 'Pause Theme' : 'Play Theme Loop'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="tool-btn" style={{ cursor: 'pointer' }}>
              Upload Theme (.mp3 / .wav)
              <input
                type="file"
                accept="audio/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadAudioFile(file, (url) => sound.setThemeMusicUrl(url));
                }}
              />
            </label>
            {snap.themeUrl && (
              <button type="button" className="tool-btn danger" onClick={() => { sound.setThemeMusicUrl(''); refresh(); }}>
                Remove
              </button>
            )}
          </div>
          <label className="form-field">
            <span className="form-label">Theme Volume ({Math.round(snap.themeVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(snap.themeVolume * 100)}
              onChange={(e) => {
                sound.setThemeVolume(Number(e.target.value) / 100);
                refresh();
              }}
            />
          </label>
        </div>
      </div>

      {/* Per-Event 15 Sound Cues Table */}
      <div className="data-table-wrap" style={{ maxHeight: '360px', overflowY: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">On</th>
              <th scope="col">Competition Event Cue</th>
              <th scope="col">Volume</th>
              <th scope="col">Custom Audio Override</th>
              <th scope="col">Test</th>
            </tr>
          </thead>
          <tbody>
            {ALL_SOUND_CUE_IDS.map((cueId: SoundCueId) => {
              const profile = sound.getCueProfile(cueId);
              const cfg = snap.cues[cueId];
              return (
                <tr key={cueId}>
                  <td>
                    <input
                      type="checkbox"
                      checked={cfg.enabled}
                      aria-label={`Enable ${profile.label}`}
                      onChange={(e) => {
                        sound.setCueEnabled(cueId, e.target.checked);
                        refresh();
                      }}
                    />
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, fontSize: 'var(--text-xs)' }}>{profile.label}</div>
                    <div className="num" style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>{cueId}</div>
                  </td>
                  <td style={{ minWidth: '110px' }}>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(cfg.volume * 100)}
                      style={{ width: '90px' }}
                      onChange={(e) => {
                        sound.setCueVolume(cueId, Number(e.target.value) / 100);
                        refresh();
                      }}
                    />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                      <label className="tool-btn" style={{ cursor: 'pointer', padding: '3px 8px' }}>
                        {cfg.customUrl ? 'Replace' : 'Upload'}
                        <input
                          type="file"
                          accept="audio/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) uploadAudioFile(file, (url) => sound.setCustomCueOverride(cueId, url));
                          }}
                        />
                      </label>
                      {cfg.customUrl ? (
                        <button
                          type="button"
                          className="tool-btn danger"
                          style={{ padding: '3px 7px' }}
                          onClick={() => {
                            sound.setCustomCueOverride(cueId, '');
                            refresh();
                          }}
                        >
                          Reset
                        </button>
                      ) : (
                        <span className="panel-subtext">Synth</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="tool-btn"
                      style={{ padding: '3px 10px' }}
                      onClick={() => sound.playCue(cueId)}
                    >
                      Play
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </ModalDialog>
  );
};
