import Fastify, { type FastifyInstance } from 'fastify';
import fastifyWebsocket from '@fastify/websocket';
import type { WebSocket } from 'ws';
import type { LiveCommandRequest } from '@quiz/contracts';
import type { AuthAndLeaseService } from './AuthAndLeaseService';
import type { CommandCoordinator } from './CommandCoordinator';

export interface LanGatewayServerOptions {
  port?: number;
  host?: string;
  authService: AuthAndLeaseService;
  coordinator: CommandCoordinator;
}

interface ClientSocketContext {
  socket: WebSocket;
  sessionToken?: string;
  deviceId: string;
  role: 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'VIEWER';
}

/**
 * Embedded LAN HTTP & WebSocket Sync Server (ADD Section 8.2, SDD Section 3.3, FR-E-005..013).
 * Broadcasts strictly segregated projections (PrivateConductorProjection, ScorerProjection, PublicAudienceProjection)
 * and manages single-active-conductor lease heartbeats.
 */
export class LanGatewayServer {
  private readonly app: FastifyInstance;
  private readonly authService: AuthAndLeaseService;
  private readonly coordinator: CommandCoordinator;
  private readonly clients: Set<ClientSocketContext> = new Set();
  private unsubscribeProjections?: () => void;
  private boundAddress = '';

  constructor(options: LanGatewayServerOptions) {
    this.authService = options.authService;
    this.coordinator = options.coordinator;
    this.app = Fastify({ logger: false });
  }

  public async start(port = 0, host = '127.0.0.1'): Promise<string> {
    await this.app.register(fastifyWebsocket);

    // 1. POST /api/v1/auth/session
    this.app.post('/api/v1/auth/session', async (req, reply) => {
      const body = (req.body ?? {}) as {
        role?: 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'VIEWER';
        pin?: string;
        deviceName?: string;
        deviceId?: string;
      };
      const authRes = this.authService.authenticateSession({
        role: body.role ?? 'VIEWER',
        pin: body.pin,
        deviceName: body.deviceName ?? 'LAN Client',
        deviceId: body.deviceId,
      });
      return reply.status(authRes.statusCode).send(authRes);
    });

    // 2. POST /api/v1/live/lease/takeover
    this.app.post('/api/v1/live/lease/takeover', async (req, reply) => {
      const token = req.headers.authorization;
      const body = (req.body ?? {}) as { pin?: string; deviceId?: string };
      const res = this.authService.takeoverConductorLease({
        sessionToken: token,
        deviceId: body.deviceId,
        pin: body.pin ?? '',
      });
      return reply.status(res.statusCode).send(res);
    });

    // 3. POST /api/v1/live/command
    this.app.post('/api/v1/live/command', async (req, reply) => {
      const token = req.headers.authorization;
      const session = this.authService.getSession(token);
      if (!session) {
        return reply.status(401).send({
          ok: false,
          statusCode: 401,
          errorCode: 'ERR_UNAUTHENTICATED',
          message: { en: 'Missing or invalid session token.' },
          currentSeq: this.coordinator.getState().lastSeq,
        });
      }

      const cmd = req.body as LiveCommandRequest<string, any>;
      const res = this.coordinator.dispatchCommand(cmd, {
        deviceId: session.deviceId,
        role: session.role,
        actorName: session.deviceName,
      });
      return reply.status(res.statusCode).send(res);
    });

    // 4. GET /api/v1/live/state (Role-filtered projection)
    this.app.get('/api/v1/live/state', async (req, reply) => {
      const token = req.headers.authorization;
      const session = this.authService.getSession(token);
      const role = session?.role ?? 'VIEWER';

      if (role === 'ADMIN' || role === 'CONDUCTOR') {
        return reply.send({
          role,
          projection: this.coordinator.getPrivateConductorProjection(),
        });
      }
      if (role === 'SCORER') {
        return reply.send({
          role,
          projection: this.coordinator.getScorerProjection(),
        });
      }
      return reply.send({
        role: 'VIEWER',
        projection: this.coordinator.getPublicProjection(),
      });
    });

    // 5. GET /ws/v1/live (Bidirectional WebSocket Sync)
    this.app.get('/ws/v1/live', { websocket: true }, (socket, req) => {
      const query = (req.query ?? {}) as { token?: string; lastSeenSeq?: string };
      const token = query.token ?? req.headers.authorization;
      const session = this.authService.getSession(token);

      const clientCtx: ClientSocketContext = {
        socket,
        sessionToken: session?.sessionToken,
        deviceId: session?.deviceId ?? 'viewer-anon',
        role: session?.role ?? 'VIEWER',
      };
      this.clients.add(clientCtx);

      const currentSeq = this.coordinator.getState().lastSeq;
      const fullProjection = this.getProjectionForRole(clientCtx.role);
      const isReconnect = query.lastSeenSeq !== undefined;

      socket.send(
        JSON.stringify({
          frameType: isReconnect ? 'FULL_RESYNC' : 'HELLO_SYNC',
          currentSeq,
          controlHolder: this.authService.getActiveConductorDeviceId(),
          fullProjection,
        })
      );

      socket.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg.frameType === 'HEARTBEAT_PING') {
            this.authService.recordHeartbeat(clientCtx.deviceId);
            socket.send(
              JSON.stringify({
                frameType: 'HEARTBEAT_PONG',
                controlHolder: this.authService.getActiveConductorDeviceId(),
              })
            );
          } else if (msg.frameType === 'COMMAND_DISPATCH' && msg.data) {
            this.authService.recordHeartbeat(clientCtx.deviceId);
            const res = this.coordinator.dispatchCommand(msg.data, {
              deviceId: clientCtx.deviceId,
              role: clientCtx.role,
              actorName: session?.deviceName ?? clientCtx.deviceId,
            });
            socket.send(
              JSON.stringify({
                frameType: 'COMMAND_RESPONSE',
                commandId: msg.data.commandId,
                response: res,
              })
            );
          }
        } catch {
          // Ignore malformed WS frames
        }
      });

      socket.on('close', () => {
        this.clients.delete(clientCtx);
      });
    });

    this.unsubscribeProjections = this.coordinator.onProjectionsUpdated((update) => {
      for (const client of this.clients) {
        if (client.socket.readyState === 1) {
          const roleProjection =
            client.role === 'ADMIN' || client.role === 'CONDUCTOR'
              ? update.privateProjection
              : client.role === 'SCORER'
              ? update.scorerProjection
              : update.publicProjection;

          client.socket.send(
            JSON.stringify({
              frameType: 'EVENT_COMMITTED',
              seq: update.seq,
              cmdId: update.commandId,
              projection: roleProjection,
            })
          );
        }
      }
    });

    this.boundAddress = await this.app.listen({ port, host });
    return this.boundAddress;
  }

  private getProjectionForRole(role: 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'VIEWER') {
    if (role === 'ADMIN' || role === 'CONDUCTOR') {
      return this.coordinator.getPrivateConductorProjection();
    }
    if (role === 'SCORER') {
      return this.coordinator.getScorerProjection();
    }
    return this.coordinator.getPublicProjection();
  }

  public async stop(): Promise<void> {
    if (this.unsubscribeProjections) {
      this.unsubscribeProjections();
    }
    for (const c of this.clients) {
      c.socket.close();
    }
    this.clients.clear();
    await this.app.close();
  }
}
