/**
 * Status/Stories Service
 * Handles 24-hour ephemeral content (text, image, video)
 * Auto-deletes after 24 hours
 */

import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';

export enum StatusType {
  TEXT = 'text',
  IMAGE = 'image',
  VIDEO = 'video',
}

export enum StatusVisibility {
  OPEN = 'open', // Anyone can see
  CONTACTS = 'contacts', // Only contacts
  PRIVATE = 'private', // Specific users only
}

interface StatusViewer {
  userId: string;
  viewedAt: Date;
}

interface Status {
  id: string;
  userId: string;
  type: StatusType;
  content: string; // Text, or media URL
  visibility: StatusVisibility;
  allowedViewers?: string[]; // For PRIVATE visibility
  blockedViewers?: string[]; // Users who cannot see
  viewers: StatusViewer[];
  caption?: string;
  createdAt: Date;
  expiresAt: Date; // Auto-delete after 24h
}

interface StatusList {
  userId: string;
  tafeId: string;
  profilePic?: string;
  statuses: Status[];
  lastStatusTime: Date;
}

/**
 * Status/Stories management service
 * 24-hour ephemeral content with view tracking
 */
export class StatusService {
  private statuses: Map<string, Status> = new Map();
  private userStatuses: Map<string, string[]> = new Map(); // userId -> statusIds
  private cleanupInterval: NodeJS.Timer | null = null;

  constructor() {
    // Start cleanup interval (remove expired statuses)
    this.startCleanupTimer();
  }

  /**
   * Start periodic cleanup of expired statuses
   */
  private startCleanupTimer(): void {
    // Run cleanup every 5 minutes
    this.cleanupInterval = setInterval(() => {
      const now = new Date();
      const expiredStatuses: string[] = [];

      for (const [id, status] of this.statuses.entries()) {
        if (status.expiresAt <= now) {
          expiredStatuses.push(id);
        }
      }

      // Delete expired statuses
      for (const id of expiredStatuses) {
        this.deleteStatus(id);
      }

      if (expiredStatuses.length > 0) {
        console.log(`Cleaned up ${expiredStatuses.length} expired statuses`);
      }
    }, 5 * 60 * 1000); // 5 minutes
  }

  /**
   * Create a new status
   */
  async createStatus(
    userId: string,
    type: StatusType,
    content: string,
    visibility: StatusVisibility = StatusVisibility.OPEN,
    caption?: string,
    allowedViewers?: string[]
  ): Promise<Status> {
    const statusId = uuidv4();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours

    const status: Status = {
      id: statusId,
      userId,
      type,
      content,
      visibility,
      allowedViewers: visibility === StatusVisibility.PRIVATE ? allowedViewers || [] : undefined,
      blockedViewers: [],
      viewers: [],
      caption,
      createdAt: now,
      expiresAt,
    };

    this.statuses.set(statusId, status);

    // Track by user
    if (!this.userStatuses.has(userId)) {
      this.userStatuses.set(userId, []);
    }
    this.userStatuses.get(userId)!.push(statusId);

    return status;
  }

  /**
   * Add view to a status
   */
  async addViewer(statusId: string, viewerId: string): Promise<Status | null> {
    const status = this.statuses.get(statusId);
    if (!status) return null;

    // Check if already viewed
    const existingView = status.viewers.find((v) => v.userId === viewerId);
    if (existingView) {
      return status; // Already viewed, don't add again
    }

    // Add viewer
    status.viewers.push({
      userId: viewerId,
      viewedAt: new Date(),
    });

    return status;
  }

  /**
   * Get viewers for a status
   */
  getViewers(statusId: string): StatusViewer[] {
    const status = this.statuses.get(statusId);
    return status?.viewers || [];
  }

  /**
   * Get view count for status
   */
  getViewCount(statusId: string): number {
    return this.getViewers(statusId).length;
  }

  /**
   * Check if user can see status
   */
  canViewStatus(statusId: string, viewerId: string): boolean {
    const status = this.statuses.get(statusId);
    if (!status) return false;

    // Owner can always see their own status
    if (status.userId === viewerId) return true;

    // Check blocked list
    if (status.blockedViewers?.includes(viewerId)) return false;

    // Check visibility
    switch (status.visibility) {
      case StatusVisibility.OPEN:
        return true;
      case StatusVisibility.CONTACTS:
        // In production: check if viewerId is contact of status.userId
        return true;
      case StatusVisibility.PRIVATE:
        return status.allowedViewers?.includes(viewerId) || false;
      default:
        return false;
    }
  }

  /**
   * Block user from viewing statuses
   */
  async blockViewer(statusId: string, viewerId: string): Promise<Status | null> {
    const status = this.statuses.get(statusId);
    if (!status) return null;

    if (!status.blockedViewers) {
      status.blockedViewers = [];
    }

    if (!status.blockedViewers.includes(viewerId)) {
      status.blockedViewers.push(viewerId);
    }

    return status;
  }

  /**
   * Unblock user
   */
  async unblockViewer(statusId: string, viewerId: string): Promise<Status | null> {
    const status = this.statuses.get(statusId);
    if (!status) return null;

    if (status.blockedViewers) {
      const index = status.blockedViewers.indexOf(viewerId);
      if (index > -1) {
        status.blockedViewers.splice(index, 1);
      }
    }

    return status;
  }

  /**
   * Get user's active statuses (not expired)
   */
  getUserStatuses(userId: string): Status[] {
    const now = new Date();
    const statusIds = this.userStatuses.get(userId) || [];

    return statusIds
      .map((id) => this.statuses.get(id))
      .filter((status) => status !== undefined && status.expiresAt > now) as Status[];
  }

  /**
   * Get feed of statuses from contacts
   */
  getStatusFeed(viewerId: string, contactIds: string[]): StatusList[] {
    const now = new Date();
    const feed: StatusList[] = [];

    for (const contactId of contactIds) {
      const statuses = this
        .getUserStatuses(contactId)
        .filter(
          (status) =>
            status.expiresAt > now && this.canViewStatus(status.id, viewerId)
        )
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      if (statuses.length > 0) {
        feed.push({
          userId: contactId,
          tafeId: '', // Would be populated from user DB
          statuses,
          lastStatusTime: statuses[0].createdAt,
        });
      }
    }

    // Sort by last status time (most recent first)
    feed.sort((a, b) => b.lastStatusTime.getTime() - a.lastStatusTime.getTime());

    return feed;
  }

  /**
   * Get single status (with permission check)
   */
  getStatus(statusId: string, requesterId: string): Status | null {
    const status = this.statuses.get(statusId);
    if (!status) return null;

    if (!this.canViewStatus(statusId, requesterId)) {
      return null;
    }

    return status;
  }

  /**
   * Delete status
   */
  async deleteStatus(statusId: string): Promise<boolean> {
    const status = this.statuses.get(statusId);
    if (!status) return false;

    // Remove from user's statuses
    const userStatuses = this.userStatuses.get(status.userId);
    if (userStatuses) {
      const index = userStatuses.indexOf(statusId);
      if (index > -1) {
        userStatuses.splice(index, 1);
      }
    }

    return this.statuses.delete(statusId);
  }

  /**
   * Update status visibility
   */
  async updateVisibility(
    statusId: string,
    visibility: StatusVisibility,
    allowedViewers?: string[]
  ): Promise<Status | null> {
    const status = this.statuses.get(statusId);
    if (!status) return null;

    status.visibility = visibility;
    if (visibility === StatusVisibility.PRIVATE) {
      status.allowedViewers = allowedViewers || [];
    } else {
      status.allowedViewers = undefined;
    }

    return status;
  }

  /**
   * Get status statistics
   */
  getStats(): {
    totalStatuses: number;
    activeStatuses: number;
    expiredStatuses: number;
    totalViews: number;
    averageViewsPerStatus: number;
  } {
    const now = new Date();
    let totalViews = 0;
    let activeCount = 0;
    let expiredCount = 0;

    for (const status of this.statuses.values()) {
      totalViews += status.viewers.length;
      if (status.expiresAt > now) {
        activeCount++;
      } else {
        expiredCount++;
      }
    }

    const activeStatuses = activeCount;
    const averageViewsPerStatus =
      activeStatuses > 0 ? Math.round(totalViews / activeStatuses) : 0;

    return {
      totalStatuses: this.statuses.size,
      activeStatuses,
      expiredStatuses: expiredCount,
      totalViews,
      averageViewsPerStatus,
    };
  }

  /**
   * Cleanup (called on shutdown)
   */
  cleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
  }
}

/**
 * Express routes for status/stories
 */
export function createStatusRoutes(statusService: StatusService): Router {
  const router = Router();

  /**
   * POST /status - Create new status
   */
  router.post('/', (req: Request, res: Response) => {
    try {
      const { type, content, visibility, caption, allowedViewers } = req.body;
      const userId = (req as any).user.id;

      if (!type || !content) {
        return res.status(400).json({ error: 'Type and content required' });
      }

      const status = statusService.createStatus(
        userId,
        type,
        content,
        visibility || StatusVisibility.OPEN,
        caption,
        allowedViewers
      );

      res.status(201).json(status);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /status/:statusId - Get status details
   */
  router.get('/:statusId', (req: Request, res: Response) => {
    const { statusId } = req.params;
    const userId = (req as any).user.id;

    const status = statusService.getStatus(statusId, userId);
    if (!status) {
      return res.status(404).json({ error: 'Status not found' });
    }

    res.json(status);
  });

  /**
   * POST /status/:statusId/view - Mark as viewed
   */
  router.post('/:statusId/view', (req: Request, res: Response) => {
    try {
      const { statusId } = req.params;
      const userId = (req as any).user.id;

      const status = statusService.addViewer(statusId, userId);
      res.json(status);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /status/:statusId/viewers - Get status viewers
   */
  router.get('/:statusId/viewers', (req: Request, res: Response) => {
    const { statusId } = req.params;
    const viewers = statusService.getViewers(statusId);
    res.json(viewers);
  });

  /**
   * GET /status/:statusId/viewCount - Get view count
   */
  router.get('/:statusId/viewCount', (req: Request, res: Response) => {
    const { statusId } = req.params;
    const count = statusService.getViewCount(statusId);
    res.json({ count });
  });

  /**
   * DELETE /status/:statusId - Delete status
   */
  router.delete('/:statusId', (req: Request, res: Response) => {
    try {
      const { statusId } = req.params;
      const deleted = statusService.deleteStatus(statusId);
      res.json({ success: deleted });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * PUT /status/:statusId/visibility - Update visibility
   */
  router.put('/:statusId/visibility', (req: Request, res: Response) => {
    try {
      const { statusId } = req.params;
      const { visibility, allowedViewers } = req.body;

      const status = statusService.updateVisibility(statusId, visibility, allowedViewers);
      res.json(status);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * POST /status/:statusId/block/:viewerId - Block viewer
   */
  router.post('/:statusId/block/:viewerId', (req: Request, res: Response) => {
    try {
      const { statusId, viewerId } = req.params;
      const status = statusService.blockViewer(statusId, viewerId);
      res.json(status);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * POST /status/:statusId/unblock/:viewerId - Unblock viewer
   */
  router.post('/:statusId/unblock/:viewerId', (req: Request, res: Response) => {
    try {
      const { statusId, viewerId } = req.params;
      const status = statusService.unblockViewer(statusId, viewerId);
      res.json(status);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /status/user/:userId - Get user's statuses
   */
  router.get('/user/:userId', (req: Request, res: Response) => {
    const { userId } = req.params;
    const statuses = statusService.getUserStatuses(userId);
    res.json(statuses);
  });

  /**
   * GET /status/feed - Get status feed
   */
  router.get('/', (req: Request, res: Response) => {
    const userId = (req as any).user.id;
    const { contacts } = req.body; // Array of contact IDs

    if (!Array.isArray(contacts)) {
      return res.status(400).json({ error: 'Contacts array required' });
    }

    const feed = statusService.getStatusFeed(userId, contacts);
    res.json(feed);
  });

  return router;
}

export default StatusService;
