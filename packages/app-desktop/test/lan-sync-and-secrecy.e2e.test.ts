import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import WebSocket from 'ws';
import { createInitialLiveQuizState } from '@quiz/domain';
import { SqliteEventStore } from '@quiz/storage';
import {
  AuthAndLeaseService,
  CommandCoordinator,
  DisplayTopologyManager,
  LanGatewayServer,
} from '../src/index';

function waitForWsMessage(ws: WebSocket): Promise<any> {
  return new Promise((resolve, reject) => {
    ws.once('message', (data) => resolve(JSON.parse(data.toString())));
    ws.once('error', reject);
  });
}

describe('[LAYER 3 E2E CONTRACTS] Dual-Window Topology, LAN WebSocket Lease Failover, Idempotency & Audience Secrecy (TC-E2E-001..003)', () => {
  let tempDir: string;
  let store: SqliteEventStore;
  let authService: AuthAndLeaseService;
  let coordinator: CommandCoordinator;
  let lanServer: LanGatewayServer;
  let baseUrl: string;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qpms-e2e-test-'));
    store = new SqliteEventStore({ dbPath: path.join(tempDir, 'e2e.sqlite') });
    store.initializeSchema();
    store.beginLiveSession({ quizId: 'quiz-e2e-2026', eventName: 'Annual GK Quiz 2026' });

    authService = new AuthAndLeaseService({
      adminPin: 'admin999',
      conductorPin: '1234',
      scorerPin: '5678',
    });

    const initialState = createInitialLiveQuizState({
      quizId: 'quiz-e2e-2026',
      teamsInDrawOrder: ['team-1', 'team-2'],
      roundId: 'round-1',
      questions: [
        {
          quizQuestionId: 'qq-1',
          typeId: 'MCQ_SINGLE',
          isWager: false,
          category: 'InternalScienceCat',
          difficulty: 'HardInternal',
          tags: ['secret-tag'],
          config: {
            prompt: { mr: 'महाराष्ट्राची राजधानी कोणती?', en: 'Capital of Maharashtra?' },
            options: [
              { id: 'opt_a', text: { en: 'Pune' } },
              { id: 'opt_b', text: { en: 'Mumbai' } },
            ],
            correctOptionId: 'opt_b',
            explanation: { en: 'Mumbai is the capital of Maharashtra.' },
          },
        },
        {
          quizQuestionId: 'qq-2',
          typeId: 'MCQ_SINGLE',
          isWager: false,
          category: 'Geo',
          difficulty: 'Easy',
          tags: [],
          config: {
            prompt: { en: 'Second question?' },
            options: [
              { id: 'opt_1', text: { en: 'One' } },
              { id: 'opt_2', text: { en: 'Two' } },
            ],
            correctOptionId: 'opt_1',
          },
        },
      ],
    });

    coordinator = new CommandCoordinator({
      initialState,
      store,
      authService,
    });

    lanServer = new LanGatewayServer({ authService, coordinator });
    baseUrl = await lanServer.start(0, '127.0.0.1');
  });

  afterEach(async () => {
    await lanServer.stop();
    store.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('TC-E2E-001: enforces 5-attempt PIN lockout (423), single active Conductor lease (403 EC-02), 5s heartbeat auto-revert, and WebSocket FULL_RESYNC (AC-05)', async () => {
    // 1. Test 5 failed PIN attempts -> 423 ERR_ROLE_LOCKED_OUT (EARS-R-002)
    for (let i = 1; i <= 4; i++) {
      const badRes = await fetch(`${baseUrl}/api/v1/auth/session`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: 'SCORER', pin: 'wrong', deviceName: 'BadDevice' }),
      });
      expect(badRes.status).toBe(401);
    }
    const fifthRes = await fetch(`${baseUrl}/api/v1/auth/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ role: 'SCORER', pin: 'wrong', deviceName: 'BadDevice' }),
    });
    expect(fifthRes.status).toBe(423);
    const fifthBody = (await fifthRes.json()) as any;
    expect(fifthBody.errorCode).toBe('ERR_ROLE_LOCKED_OUT');

    // 2. Authenticate Roaming Tablet as CONDUCTOR and take over lease
    const authTabletRes = await fetch(`${baseUrl}/api/v1/auth/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        role: 'CONDUCTOR',
        pin: '1234',
        deviceName: 'Stage-iPad',
        deviceId: 'TABLET_1',
      }),
    });
    expect(authTabletRes.status).toBe(200);
    const tabletSession = (await authTabletRes.json()) as any;

    const takeoverRes = await fetch(`${baseUrl}/api/v1/live/lease/takeover`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${tabletSession.sessionToken}`,
      },
      body: JSON.stringify({ pin: '1234' }),
    });
    expect(takeoverRes.status).toBe(200);
    expect(authService.getActiveConductorDeviceId()).toBe('TABLET_1');

    // 3. HOST_LOCAL attempts a command while TABLET_1 holds the lease -> rejected with 403 ERR_ROLE_FORBIDDEN (EC-02)
    const hostBlockedRes = coordinator.dispatchCommand(
      {
        commandId: 'cmd-host-blocked',
        quizId: 'quiz-e2e-2026',
        expectedSeq: 0,
        commandType: 'ShowQuestion',
        payload: { quizQuestionId: 'qq-1' },
      },
      { deviceId: 'HOST_LOCAL', role: 'CONDUCTOR', actorName: 'Host' }
    );
    expect(hostBlockedRes).toMatchObject({
      ok: false,
      statusCode: 403,
      errorCode: 'ERR_ROLE_FORBIDDEN',
    });

    // 4. Simulate 6 seconds of Wi-Fi drop on TABLET_1 -> lease automatically reverts to HOST_LOCAL (EARS-R-004)
    const futureNowMs = Date.now() + 6_500;
    expect(authService.getActiveConductorDeviceId(futureNowMs)).toBe('HOST_LOCAL');

    // Host advances quiz by 2 commands while tablet is disconnected
    coordinator.dispatchCommand(
      {
        commandId: 'cmd-host-1',
        quizId: 'quiz-e2e-2026',
        expectedSeq: 0,
        commandType: 'ShowQuestion',
        payload: { quizQuestionId: 'qq-1' },
      },
      { deviceId: 'HOST_LOCAL', role: 'CONDUCTOR', actorName: 'Host', nowMs: futureNowMs }
    );
    coordinator.dispatchCommand(
      {
        commandId: 'cmd-host-2',
        quizId: 'quiz-e2e-2026',
        expectedSeq: 1,
        commandType: 'RevealAllOptions',
        payload: { quizQuestionId: 'qq-1' },
      },
      { deviceId: 'HOST_LOCAL', role: 'CONDUCTOR', actorName: 'Host', nowMs: futureNowMs }
    );

    // 5. Tablet reconnects over WebSocket with lastSeenSeq=0 -> receives FULL_RESYNC at currentSeq=2 (AC-05)
    const wsUrl = baseUrl.replace(/^http/, 'ws') + `/ws/v1/live?token=${tabletSession.sessionToken}&lastSeenSeq=0`;
    const ws = new WebSocket(wsUrl);
    const syncFrame = await waitForWsMessage(ws);
    expect(syncFrame.frameType).toBe('FULL_RESYNC');
    expect(syncFrame.currentSeq).toBe(2);
    expect(syncFrame.controlHolder).toBe('HOST_LOCAL');
    ws.close();
  });

  it('TC-E2E-002: enforces Audience WebSocket secrecy before reveal (AC-01, AC-09) and idempotent double-click handling (EC-01, AC-02)', async () => {
    const wsUrl = baseUrl.replace(/^http/, 'ws') + `/ws/v1/live`; // Public VIEWER/Audience socket
    const viewerWs = new WebSocket(wsUrl);
    const helloFrame = await waitForWsMessage(viewerWs);
    expect(helloFrame.frameType).toBe('HELLO_SYNC');

    // Host shows question, reveals options, and selects provisional answer 'opt_b'
    coordinator.dispatchCommand(
      {
        commandId: 'c-show',
        quizId: 'quiz-e2e-2026',
        expectedSeq: 0,
        commandType: 'ShowQuestion',
        payload: { quizQuestionId: 'qq-1' },
      },
      { deviceId: 'HOST_LOCAL', role: 'CONDUCTOR', actorName: 'Host' }
    );
    await waitForWsMessage(viewerWs);

    coordinator.dispatchCommand(
      {
        commandId: 'c-rev',
        quizId: 'quiz-e2e-2026',
        expectedSeq: 1,
        commandType: 'RevealAllOptions',
        payload: { quizQuestionId: 'qq-1' },
      },
      { deviceId: 'HOST_LOCAL', role: 'CONDUCTOR', actorName: 'Host' }
    );
    await waitForWsMessage(viewerWs);

    const nextFramePromise = waitForWsMessage(viewerWs);
    coordinator.dispatchCommand(
      {
        commandId: 'c-sel',
        quizId: 'quiz-e2e-2026',
        expectedSeq: 2,
        commandType: 'SelectProvisionalAnswer',
        payload: { quizQuestionId: 'qq-1', response: { selectedOptionId: 'opt_b' } },
      },
      { deviceId: 'HOST_LOCAL', role: 'CONDUCTOR', actorName: 'Host' }
    );
    const provisionalFrame = await nextFramePromise;
    const rawViewerJson = JSON.stringify(provisionalFrame);

    // AC-01 & AC-09: Viewer/Audience frame has provisional highlight, but ZERO occurrences of internal metadata or explanation
    expect(provisionalFrame.projection.activeQuestionStage.phase).toBe('ANSWER_SELECTED');
    expect(provisionalFrame.projection.activeQuestionStage.revealResult).toBeUndefined();
    expect(rawViewerJson).not.toContain('InternalScienceCat');
    expect(rawViewerJson).not.toContain('HardInternal');
    expect(rawViewerJson).not.toContain('secret-tag');
    expect(rawViewerJson).not.toContain('Mumbai is the capital of Maharashtra');

    // EC-01: Double-clicking ConfirmAndRevealAnswer with the same commandId applies once
    const firstConfirm = coordinator.dispatchCommand(
      {
        commandId: 'c-confirm-double',
        quizId: 'quiz-e2e-2026',
        expectedSeq: 3,
        commandType: 'ConfirmAndRevealAnswer',
        payload: { quizQuestionId: 'qq-1' },
      },
      { deviceId: 'HOST_LOCAL', role: 'CONDUCTOR', actorName: 'Host' }
    );
    const secondConfirm = coordinator.dispatchCommand(
      {
        commandId: 'c-confirm-double',
        quizId: 'quiz-e2e-2026',
        expectedSeq: 3,
        commandType: 'ConfirmAndRevealAnswer',
        payload: { quizQuestionId: 'qq-1' },
      },
      { deviceId: 'HOST_LOCAL', role: 'CONDUCTOR', actorName: 'Host' }
    );

    expect(firstConfirm.ok && firstConfirm.idempotentReplay).toBe(false);
    expect(secondConfirm.ok && secondConfirm.idempotentReplay).toBe(true);
    expect(coordinator.getState().lastSeq).toBe(4);
    viewerWs.close();
  });

  it('TC-E2E-003: verifies HDMI unplug/re-plug resilience (EC-07), viewport font floors at 1024x768 & 1920x1080 (FR-P-004), and zero-outbound network guard (AC-14)', () => {
    const topology = new DisplayTopologyManager([
      { id: 1, label: 'Laptop Internal', bounds: { x: 0, y: 0, width: 1366, height: 768 }, isInternal: true },
      { id: 2, label: 'Hall Projector XGA', bounds: { x: 1366, y: 0, width: 1024, height: 768 }, isInternal: false },
    ]);

    expect(topology.getAudienceWindowState().assignedDisplayId).toBe(2);
    expect(topology.getAudienceWindowState().isFullScreen).toBe(true);

    // Font floor check at 1024x768 (4:3 XGA)
    const metrics768 = topology.computeAudienceTypographyMetrics();
    expect(metrics768.meetsMinimumFloor).toBe(true);
    expect(metrics768.questionFontPx).toBeGreaterThanOrEqual(38); // >= 5% of 768

    // Simulate HDMI cable unplugged (EC-07)
    const unpluggedState = topology.onDisplayRemoved(2);
    expect(unpluggedState.isDestroyed).toBe(false);
    expect(unpluggedState.isParkedWaitingForSignal).toBe(true);
    expect(topology.getHostAlerts().length).toBeGreaterThan(0);

    // Simulate HDMI cable plugged back in at 1920x1080 (16:9 Full HD)
    const repluggedState = topology.onDisplayAdded({
      id: 2,
      label: 'Hall Projector 1080p',
      bounds: { x: 1366, y: 0, width: 1920, height: 1080 },
      isInternal: false,
    });
    expect(repluggedState.isFullScreen).toBe(true);
    expect(repluggedState.isParkedWaitingForSignal).toBe(false);

    const metrics1080 = topology.computeAudienceTypographyMetrics();
    expect(metrics1080.meetsMinimumFloor).toBe(true);
    expect(metrics1080.questionFontPx).toBe(54); // 5% of 1080p
    expect(metrics1080.optionFontPx).toBe(43); // 4% of 1080p
    expect(metrics1080.timerFontPx).toBe(86); // 8% of 1080p
    expect(metrics1080.metaFontPx).toBe(32); // 3% of 1080p

    // AC-14 / NFR-060: Outbound network guard blocks external telemetry/HTTP while allowing LAN & explicit Google Drive backup
    expect(topology.shouldAllowNetworkRequest('http://192.168.1.10:4500/api/v1/live/state')).toBe(true);
    expect(topology.shouldAllowNetworkRequest('https://telemetry.example.com/ping')).toBe(false);
    expect(topology.shouldAllowNetworkRequest('https://www.googleapis.com/upload/drive/v3/files')).toBe(false);

    topology.setGoogleDriveUploadActive(true);
    expect(topology.shouldAllowNetworkRequest('https://www.googleapis.com/upload/drive/v3/files')).toBe(true);
  });
});
