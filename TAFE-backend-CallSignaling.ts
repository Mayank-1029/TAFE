/**
 * WebRTC Call Signaling Service
 * Handles voice/video call initialization, SDP exchange, and call state
 */

import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';

export enum CallState {
  INITIATING = 'initiating',
  RINGING = 'ringing',
  CONNECTED = 'connected',
  ON_HOLD = 'on-hold',
  ENDED = 'ended',
  FAILED = 'failed',
  MISSED = 'missed',
}

export enum CallType {
  VOICE = 'voice',
  VIDEO = 'video',
}

interface ICECandidate {
  candidate: string;
  sdpMLineIndex: number;
  sdpMid: string;
}

interface CallSession {
  callId: string;
  callerId: string;
  calleeId: string;
  callType: CallType;
  state: CallState;
  startTime?: Date;
  endTime?: Date;
  duration?: number;
  callerSDP?: string;
  caleeSDP?: string;
  callerICECandidates: ICECandidate[];
  calleeICECandidates: ICECandidate[];
  createdAt: Date;
}

interface CallLog {
  id: string;
  callerId: string;
  calleeId: string;
  callType: CallType;
  state: CallState;
  duration: number;
  startTime: Date;
  endTime: Date;
}

/**
 * WebRTC call signaling and state management
 */
export class CallSignalingService {
  private activeCalls: Map<string, CallSession> = new Map();
  private callLogs: CallLog[] = [];
  private userActiveCalls: Map<string, string[]> = new Map(); // userId -> callIds

  /**
   * Initiate a call
   */
  async initiateCall(
    callerId: string,
    calleeId: string,
    callType: CallType = CallType.VOICE
  ): Promise<CallSession> {
    const callId = uuidv4();

    const callSession: CallSession = {
      callId,
      callerId,
      calleeId,
      callType,
      state: CallState.INITIATING,
      createdAt: new Date(),
      callerICECandidates: [],
      calleeICECandidates: [],
    };

    this.activeCalls.set(callId, callSession);

    // Track active call for both users
    if (!this.userActiveCalls.has(callerId)) {
      this.userActiveCalls.set(callerId, []);
    }
    this.userActiveCalls.get(callerId)!.push(callId);

    if (!this.userActiveCalls.has(calleeId)) {
      this.userActiveCalls.set(calleeId, []);
    }
    this.userActiveCalls.get(calleeId)!.push(callId);

    return callSession;
  }

  /**
   * Set caller SDP offer
   */
  async setCallerSDP(callId: string, sdp: string): Promise<CallSession | null> {
    const call = this.activeCalls.get(callId);
    if (!call) return null;

    call.callerSDP = sdp;
    call.state = CallState.RINGING;

    return call;
  }

  /**
   * Set callee SDP answer
   */
  async setCalleeSDP(callId: string, sdp: string): Promise<CallSession | null> {
    const call = this.activeCalls.get(callId);
    if (!call) return null;

    call.caleeSDP = sdp;
    call.state = CallState.CONNECTED;
    call.startTime = new Date();

    return call;
  }

  /**
   * Add ICE candidate from caller
   */
  async addCallerICECandidate(
    callId: string,
    candidate: ICECandidate
  ): Promise<boolean> {
    const call = this.activeCalls.get(callId);
    if (!call) return false;

    call.callerICECandidates.push(candidate);
    return true;
  }

  /**
   * Add ICE candidate from callee
   */
  async addCalleeICECandidate(
    callId: string,
    candidate: ICECandidate
  ): Promise<boolean> {
    const call = this.activeCalls.get(callId);
    if (!call) return false;

    call.calleeICECandidates.push(candidate);
    return true;
  }

  /**
   * Get caller's ICE candidates (for callee to consume)
   */
  getCallerICECandidates(callId: string): ICECandidate[] {
    const call = this.activeCalls.get(callId);
    return call?.callerICECandidates || [];
  }

  /**
   * Get callee's ICE candidates (for caller to consume)
   */
  getCalleeICECandidates(callId: string): ICECandidate[] {
    const call = this.activeCalls.get(callId);
    return call?.calleeICECandidates || [];
  }

  /**
   * Accept call (callee accepts incoming call)
   */
  async acceptCall(callId: string): Promise<CallSession | null> {
    const call = this.activeCalls.get(callId);
    if (!call) return null;

    // State remains ringing until SDP answer provided
    return call;
  }

  /**
   * Reject call
   */
  async rejectCall(callId: string): Promise<boolean> {
    const call = this.activeCalls.get(callId);
    if (!call) return false;

    call.state = CallState.FAILED;
    call.endTime = new Date();
    call.duration = 0;

    this.logCall(call);
    this.cleanupCall(callId);

    return true;
  }

  /**
   * End call
   */
  async endCall(callId: string): Promise<CallSession | null> {
    const call = this.activeCalls.get(callId);
    if (!call) return null;

    call.state = CallState.ENDED;
    call.endTime = new Date();

    if (call.startTime) {
      call.duration = Math.floor(
        (call.endTime.getTime() - call.startTime.getTime()) / 1000
      );
    }

    this.logCall(call);
    this.cleanupCall(callId);

    return call;
  }

  /**
   * Mark call as missed
   */
  async markAsMissed(callId: string): Promise<boolean> {
    const call = this.activeCalls.get(callId);
    if (!call) return false;

    call.state = CallState.MISSED;
    call.endTime = new Date();
    call.duration = 0;

    this.logCall(call);
    this.cleanupCall(callId);

    return true;
  }

  /**
   * Hold call
   */
  async holdCall(callId: string): Promise<CallSession | null> {
    const call = this.activeCalls.get(callId);
    if (!call) return null;

    if (call.state !== CallState.CONNECTED) {
      throw new Error('Can only hold connected calls');
    }

    call.state = CallState.ON_HOLD;
    return call;
  }

  /**
   * Resume call
   */
  async resumeCall(callId: string): Promise<CallSession | null> {
    const call = this.activeCalls.get(callId);
    if (!call) return null;

    if (call.state !== CallState.ON_HOLD) {
      throw new Error('Can only resume held calls');
    }

    call.state = CallState.CONNECTED;
    return call;
  }

  /**
   * Get call session details
   */
  getCallSession(callId: string): CallSession | null {
    return this.activeCalls.get(callId) || null;
  }

  /**
   * Get user's active calls
   */
  getUserActiveCalls(userId: string): CallSession[] {
    const callIds = this.userActiveCalls.get(userId) || [];
    return callIds
      .map((callId) => this.activeCalls.get(callId))
      .filter((call) => call !== undefined) as CallSession[];
  }

  /**
   * Get call history for user
   */
  getUserCallHistory(userId: string, limit: number = 50): CallLog[] {
    return this.callLogs
      .filter((log) => log.callerId === userId || log.calleeId === userId)
      .sort((a, b) => b.endTime.getTime() - a.endTime.getTime())
      .slice(0, limit);
  }

  /**
   * Get missed calls for user
   */
  getUserMissedCalls(userId: string): CallLog[] {
    return this.callLogs.filter(
      (log) => log.calleeId === userId && log.state === CallState.MISSED
    );
  }

  /**
   * Log call to history
   */
  private logCall(call: CallSession): void {
    const log: CallLog = {
      id: uuidv4(),
      callerId: call.callerId,
      calleeId: call.calleeId,
      callType: call.callType,
      state: call.state,
      duration: call.duration || 0,
      startTime: call.startTime || new Date(),
      endTime: call.endTime || new Date(),
    };

    this.callLogs.push(log);

    // Keep only last 1000 calls in memory
    if (this.callLogs.length > 1000) {
      this.callLogs.shift();
    }
  }

  /**
   * Cleanup call from active calls
   */
  private cleanupCall(callId: string): void {
    const call = this.activeCalls.get(callId);
    if (!call) return;

    // Remove from user's active calls
    const callerCalls = this.userActiveCalls.get(call.callerId) || [];
    const calleeCalls = this.userActiveCalls.get(call.calleeId) || [];

    this.userActiveCalls.set(
      call.callerId,
      callerCalls.filter((id) => id !== callId)
    );
    this.userActiveCalls.set(
      call.calleeId,
      calleeCalls.filter((id) => id !== callId)
    );

    this.activeCalls.delete(callId);
  }

  /**
   * Get call statistics for debugging
   */
  getCallStats(): {
    activeCalls: number;
    totalLogged: number;
    averageDuration: number;
    missedCallsCount: number;
  } {
    const totalDuration = this.callLogs.reduce(
      (sum, log) => sum + log.duration,
      0
    );
    const averageDuration =
      this.callLogs.length > 0 ? totalDuration / this.callLogs.length : 0;
    const missedCount = this.callLogs.filter(
      (log) => log.state === CallState.MISSED
    ).length;

    return {
      activeCalls: this.activeCalls.size,
      totalLogged: this.callLogs.length,
      averageDuration: Math.round(averageDuration),
      missedCallsCount: missedCount,
    };
  }
}

/**
 * Express routes for call signaling
 */
export function createCallSignalingRoutes(
  signaling: CallSignalingService
): Router {
  const router = Router();

  /**
   * POST /calls - Initiate call
   */
  router.post('/', (req: Request, res: Response) => {
    try {
      const { calleeId, callType } = req.body;
      const callerId = (req as any).user.id;

      if (!calleeId) {
        return res.status(400).json({ error: 'Callee ID required' });
      }

      const call = signaling.initiateCall(
        callerId,
        calleeId,
        callType || CallType.VOICE
      );
      res.status(201).json(call);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /calls/:callId - Get call details
   */
  router.get('/:callId', (req: Request, res: Response) => {
    const { callId } = req.params;
    const call = signaling.getCallSession(callId);

    if (!call) {
      return res.status(404).json({ error: 'Call not found' });
    }

    res.json(call);
  });

  /**
   * POST /calls/:callId/offer - Set caller SDP offer
   */
  router.post('/:callId/offer', (req: Request, res: Response) => {
    try {
      const { callId } = req.params;
      const { sdp } = req.body;

      if (!sdp) {
        return res.status(400).json({ error: 'SDP offer required' });
      }

      const call = signaling.setCallerSDP(callId, sdp);
      res.json(call);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * POST /calls/:callId/answer - Set callee SDP answer
   */
  router.post('/:callId/answer', (req: Request, res: Response) => {
    try {
      const { callId } = req.params;
      const { sdp } = req.body;

      if (!sdp) {
        return res.status(400).json({ error: 'SDP answer required' });
      }

      const call = signaling.setCalleeSDP(callId, sdp);
      res.json(call);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * POST /calls/:callId/ice-candidate - Add ICE candidate
   */
  router.post('/:callId/ice-candidate', (req: Request, res: Response) => {
    try {
      const { callId } = req.params;
      const { candidate, sdpMLineIndex, sdpMid, isCallee } = req.body;

      if (!candidate) {
        return res.status(400).json({ error: 'ICE candidate required' });
      }

      const iceCandidate: ICECandidate = {
        candidate,
        sdpMLineIndex,
        sdpMid,
      };

      const added = isCallee
        ? signaling.addCalleeICECandidate(callId, iceCandidate)
        : signaling.addCallerICECandidate(callId, iceCandidate);

      res.json({ success: added });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /calls/:callId/ice-candidates - Get ICE candidates
   */
  router.get('/:callId/ice-candidates', (req: Request, res: Response) => {
    const { callId } = req.params;
    const { isCallee } = req.query;

    const candidates = isCallee
      ? signaling.getCalleeICECandidates(callId)
      : signaling.getCallerICECandidates(callId);

    res.json(candidates);
  });

  /**
   * POST /calls/:callId/accept - Accept call
   */
  router.post('/:callId/accept', (req: Request, res: Response) => {
    try {
      const { callId } = req.params;
      const call = signaling.acceptCall(callId);
      res.json(call);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * POST /calls/:callId/reject - Reject call
   */
  router.post('/:callId/reject', (req: Request, res: Response) => {
    try {
      const { callId } = req.params;
      const rejected = signaling.rejectCall(callId);
      res.json({ success: rejected });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * POST /calls/:callId/end - End call
   */
  router.post('/:callId/end', (req: Request, res: Response) => {
    try {
      const { callId } = req.params;
      const call = signaling.endCall(callId);
      res.json(call);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * POST /calls/:callId/hold - Hold call
   */
  router.post('/:callId/hold', (req: Request, res: Response) => {
    try {
      const { callId } = req.params;
      const call = signaling.holdCall(callId);
      res.json(call);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * POST /calls/:callId/resume - Resume call
   */
  router.post('/:callId/resume', (req: Request, res: Response) => {
    try {
      const { callId } = req.params;
      const call = signaling.resumeCall(callId);
      res.json(call);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /calls/history - Get call history
   */
  router.get('/history/list', (req: Request, res: Response) => {
    const userId = (req as any).user.id;
    const { limit } = req.query;

    const history = signaling.getUserCallHistory(userId, parseInt(limit as string) || 50);
    res.json(history);
  });

  /**
   * GET /calls/missed - Get missed calls
   */
  router.get('/missed/list', (req: Request, res: Response) => {
    const userId = (req as any).user.id;
    const missedCalls = signaling.getUserMissedCalls(userId);
    res.json(missedCalls);
  });

  return router;
}

export default CallSignalingService;
