/**
 * Phase 3 Broadcast Channels Service
 * Handles channel creation, broadcast messaging, subscriber management, and discovery
 * Production-grade TypeScript with full error handling and role-based permissions
 */

import { Router, Request, Response } from 'express';
import { DataTypes, Model, Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import pino from 'pino';
import { v4 as uuidv4 } from 'uuid';

const logger = pino();

// ==================== Types ====================

interface Subscriber {
  userId: string;
  tafeId: string;
  status: 'active' | 'muted' | 'blocked';
  subscribedAt: Date;
  lastViewedAt?: Date;
}

interface BroadcastMetadata {
  timestamp: Date;
  viewCount: number;
  likeCount: number;
  senderId: string;
  senderTafeId: string;
}

interface ChannelSettings {
  isArchived?: boolean;
  isPrivate?: boolean;
  description?: string;
  avatarUrl?: string;
}

interface TrendingMetrics {
  channelId: string;
  channelName: string;
  subscriberCount: number;
  totalViews: number;
  trend: number; // 1-5 stars
  lastActivityAt: Date;
}

// ==================== Sequelize Models ====================

export class Channel extends Model {
  declare id: string;
  declare name: string;
  declare description: string;
  declare creatorId: string;
  declare avatarUrl: string | null;
  declare subscribers: string[];
  declare isArchived: boolean;
  declare isPrivate: boolean;
  declare createdAt: Date;
  declare updatedAt: Date;
}

Channel.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: { len: [1, 100] },
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    creatorId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      index: true,
    },
    avatarUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    subscribers: {
      type: DataTypes.ARRAY(DataTypes.UUID),
      defaultValue: [],
      allowNull: false,
    },
    isArchived: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      index: true,
    },
    isPrivate: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    sequelize,
    modelName: 'Channel',
    tableName: 'channels',
    timestamps: true,
    indexes: [
      { fields: ['creatorId'] },
      { fields: ['subscribers'], using: 'GIN' },
      { fields: ['isArchived', 'createdAt'] },
    ],
  }
);

export class Broadcast extends Model {
  declare id: string;
  declare channelId: string;
  declare senderId: string;
  declare content: string;
  declare metadata: BroadcastMetadata;
  declare viewedBy: string[];
  declare likedBy: string[];
  declare createdAt: Date;
  declare updatedAt: Date;
}

Broadcast.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    channelId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'channels', key: 'id' },
      index: true,
    },
    senderId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {
        timestamp: new Date(),
        viewCount: 0,
        likeCount: 0,
      },
    },
    viewedBy: {
      type: DataTypes.ARRAY(DataTypes.UUID),
      defaultValue: [],
      allowNull: false,
    },
    likedBy: {
      type: DataTypes.ARRAY(DataTypes.UUID),
      defaultValue: [],
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'Broadcast',
    tableName: 'broadcasts',
    timestamps: true,
    indexes: [
      { fields: ['channelId', 'createdAt'] },
      { fields: ['senderId'] },
    ],
  }
);

export class SubscriberStatus extends Model {
  declare id: string;
  declare channelId: string;
  declare userId: string;
  declare status: 'active' | 'muted' | 'blocked';
  declare mutedBy: string[];
  declare blockedBy: string[];
  declare createdAt: Date;
  declare updatedAt: Date;
}

SubscriberStatus.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    channelId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'channels', key: 'id' },
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
    },
    status: {
      type: DataTypes.ENUM('active', 'muted', 'blocked'),
      defaultValue: 'active',
    },
    mutedBy: {
      type: DataTypes.ARRAY(DataTypes.UUID),
      defaultValue: [],
      allowNull: false,
    },
    blockedBy: {
      type: DataTypes.ARRAY(DataTypes.UUID),
      defaultValue: [],
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'SubscriberStatus',
    tableName: 'subscriber_statuses',
    timestamps: true,
    indexes: [
      { fields: ['channelId', 'userId'], unique: true },
      { fields: ['status'] },
    ],
  }
);

// ==================== Service Class ====================

export class ChannelService {
  /**
   * Create a new broadcast channel
   */
  async createChannel(
    creatorId: string,
    name: string,
    description?: string,
    avatarUrl?: string
  ): Promise<Channel> {
    if (!name || name.trim().length === 0) {
      throw new Error('Channel name is required');
    }

    const channel = await Channel.create({
      name: name.trim(),
      description: description?.trim() || null,
      creatorId,
      avatarUrl: avatarUrl || null,
      subscribers: [creatorId],
      isArchived: false,
      isPrivate: false,
    });

    // Initialize subscriber status for creator
    await SubscriberStatus.create({
      channelId: channel.id,
      userId: creatorId,
      status: 'active',
    });

    logger.info(`✅ Channel created: ${channel.id} by ${creatorId}`);
    return channel;
  }

  /**
   * Broadcast message to all subscribers
   */
  async broadcastMessage(
    channelId: string,
    senderId: string,
    content: string,
    senderTafeId: string
  ): Promise<Broadcast> {
    if (!content || content.trim().length === 0) {
      throw new Error('Message content cannot be empty');
    }

    const channel = await Channel.findByPk(channelId);
    if (!channel) {
      throw new Error('Channel not found');
    }

    // Verify sender is channel creator (admin-only)
    if (channel.creatorId !== senderId) {
      throw new Error('Only channel creator can broadcast messages');
    }

    if (channel.isArchived) {
      throw new Error('Cannot broadcast to archived channel');
    }

    const broadcast = await Broadcast.create({
      channelId,
      senderId,
      content: content.trim(),
      metadata: {
        timestamp: new Date(),
        viewCount: 0,
        likeCount: 0,
        senderId,
        senderTafeId,
      },
      viewedBy: [senderId],
      likedBy: [],
    });

    logger.info(`📢 Broadcast created: ${broadcast.id} in channel ${channelId}`);
    return broadcast;
  }

  /**
   * Subscribe user to channel
   */
  async subscribeToChannel(
    channelId: string,
    userId: string
  ): Promise<Channel> {
    const channel = await Channel.findByPk(channelId);
    if (!channel) {
      throw new Error('Channel not found');
    }

    if (channel.subscribers.includes(userId)) {
      throw new Error('User is already subscribed to this channel');
    }

    channel.subscribers.push(userId);
    await channel.save();

    // Create subscriber status record
    await SubscriberStatus.create({
      channelId,
      userId,
      status: 'active',
    });

    logger.info(`➕ User ${userId} subscribed to channel ${channelId}`);
    return channel;
  }

  /**
   * Unsubscribe user from channel
   */
  async unsubscribeFromChannel(
    channelId: string,
    userId: string
  ): Promise<Channel> {
    const channel = await Channel.findByPk(channelId);
    if (!channel) {
      throw new Error('Channel not found');
    }

    channel.subscribers = channel.subscribers.filter((id) => id !== userId);
    await channel.save();

    // Delete subscriber status record
    await SubscriberStatus.destroy({
      where: { channelId, userId },
    });

    logger.info(`➖ User ${userId} unsubscribed from channel ${channelId}`);
    return channel;
  }

  /**
   * Get channel feed with pagination
   */
  async getChannelFeed(
    channelId: string,
    userId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{
    broadcasts: Broadcast[];
    total: number;
    page: number;
    pages: number;
  }> {
    const channel = await Channel.findByPk(channelId);
    if (!channel) {
      throw new Error('Channel not found');
    }

    // Check if user is subscriber
    if (!channel.subscribers.includes(userId)) {
      throw new Error('User is not subscribed to this channel');
    }

    const offset = (page - 1) * limit;

    const { count, rows } = await Broadcast.findAndCountAll({
      where: { channelId },
      order: [['createdAt', 'DESC']],
      limit,
      offset,
      raw: true,
    });

    // Mark broadcasts as viewed by this user
    const broadcastIds = rows.map((b) => b.id);
    if (broadcastIds.length > 0) {
      await Broadcast.update(
        {
          viewedBy: sequelize.where(
            sequelize.fn('array_append', sequelize.col('viewedBy'), userId),
            Op.ne,
            null
          ),
        },
        {
          where: {
            id: broadcastIds,
            viewedBy: { [Op.notContains]: [userId] },
          },
        }
      );
    }

    return {
      broadcasts: rows as Broadcast[],
      total: count,
      page,
      pages: Math.ceil(count / limit),
    };
  }

  /**
   * Mute subscriber (per user - hide from my view)
   */
  async muteSubscriber(
    channelId: string,
    subscriberId: string,
    requestingUserId: string
  ): Promise<SubscriberStatus> {
    const status = await SubscriberStatus.findOne({
      where: { channelId, userId: subscriberId },
    });

    if (!status) {
      throw new Error('Subscriber not found in channel');
    }

    // Add requesting user to mutedBy array if not already there
    if (!status.mutedBy.includes(requestingUserId)) {
      status.mutedBy.push(requestingUserId);
      await status.save();
    }

    logger.info(
      `🔇 Subscriber ${subscriberId} muted in channel ${channelId} by ${requestingUserId}`
    );
    return status;
  }

  /**
   * Unmute subscriber
   */
  async unmuteSubscriber(
    channelId: string,
    subscriberId: string,
    requestingUserId: string
  ): Promise<SubscriberStatus> {
    const status = await SubscriberStatus.findOne({
      where: { channelId, userId: subscriberId },
    });

    if (!status) {
      throw new Error('Subscriber not found in channel');
    }

    status.mutedBy = status.mutedBy.filter((id) => id !== requestingUserId);
    await status.save();

    logger.info(
      `🔊 Subscriber ${subscriberId} unmuted in channel ${channelId} by ${requestingUserId}`
    );
    return status;
  }

  /**
   * Block subscriber from channel (admin-only)
   */
  async blockSubscriber(
    channelId: string,
    subscriberId: string,
    adminId: string
  ): Promise<SubscriberStatus> {
    const channel = await Channel.findByPk(channelId);
    if (!channel) {
      throw new Error('Channel not found');
    }

    // Only creator can block
    if (channel.creatorId !== adminId) {
      throw new Error('Only channel creator can block subscribers');
    }

    const status = await SubscriberStatus.findOne({
      where: { channelId, userId: subscriberId },
    });

    if (!status) {
      throw new Error('Subscriber not found');
    }

    // Update status to blocked
    status.status = 'blocked';
    if (!status.blockedBy.includes(adminId)) {
      status.blockedBy.push(adminId);
    }
    await status.save();

    // Remove from subscribers list
    channel.subscribers = channel.subscribers.filter(
      (id) => id !== subscriberId
    );
    await channel.save();

    logger.info(`🚫 Subscriber ${subscriberId} blocked from channel ${channelId}`);
    return status;
  }

  /**
   * Unblock subscriber
   */
  async unblockSubscriber(
    channelId: string,
    subscriberId: string,
    adminId: string
  ): Promise<SubscriberStatus> {
    const channel = await Channel.findByPk(channelId);
    if (!channel) {
      throw new Error('Channel not found');
    }

    if (channel.creatorId !== adminId) {
      throw new Error('Only channel creator can unblock subscribers');
    }

    const status = await SubscriberStatus.findOne({
      where: { channelId, userId: subscriberId },
    });

    if (!status) {
      throw new Error('Subscriber not found');
    }

    status.status = 'active';
    status.blockedBy = status.blockedBy.filter((id) => id !== adminId);
    await status.save();

    // Add back to subscribers list
    if (!channel.subscribers.includes(subscriberId)) {
      channel.subscribers.push(subscriberId);
      await channel.save();
    }

    logger.info(
      `✅ Subscriber ${subscriberId} unblocked from channel ${channelId}`
    );
    return status;
  }

  /**
   * Get subscriber list with status
   */
  async getSubscriberList(
    channelId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<{
    subscribers: SubscriberStatus[];
    total: number;
    page: number;
    pages: number;
  }> {
    const offset = (page - 1) * limit;

    const { count, rows } = await SubscriberStatus.findAndCountAll({
      where: { channelId },
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return {
      subscribers: rows,
      total: count,
      page,
      pages: Math.ceil(count / limit),
    };
  }

  /**
   * Update channel settings (admin-only)
   */
  async updateChannelSettings(
    channelId: string,
    adminId: string,
    settings: ChannelSettings
  ): Promise<Channel> {
    const channel = await Channel.findByPk(channelId);
    if (!channel) {
      throw new Error('Channel not found');
    }

    if (channel.creatorId !== adminId) {
      throw new Error('Only channel creator can update settings');
    }

    if (settings.description !== undefined) {
      channel.description = settings.description;
    }
    if (settings.avatarUrl !== undefined) {
      channel.avatarUrl = settings.avatarUrl;
    }
    if (settings.isArchived !== undefined) {
      channel.isArchived = settings.isArchived;
    }
    if (settings.isPrivate !== undefined) {
      channel.isPrivate = settings.isPrivate;
    }

    await channel.save();
    logger.info(`⚙️ Channel settings updated: ${channelId}`);
    return channel;
  }

  /**
   * Archive channel (soft delete)
   */
  async archiveChannel(channelId: string, adminId: string): Promise<Channel> {
    const channel = await Channel.findByPk(channelId);
    if (!channel) {
      throw new Error('Channel not found');
    }

    if (channel.creatorId !== adminId) {
      throw new Error('Only channel creator can archive channel');
    }

    channel.isArchived = true;
    await channel.save();

    logger.info(`📦 Channel archived: ${channelId}`);
    return channel;
  }

  /**
   * Delete channel (hard delete)
   */
  async deleteChannel(channelId: string, adminId: string): Promise<boolean> {
    const channel = await Channel.findByPk(channelId);
    if (!channel) {
      throw new Error('Channel not found');
    }

    if (channel.creatorId !== adminId) {
      throw new Error('Only channel creator can delete channel');
    }

    // Delete related broadcasts
    await Broadcast.destroy({ where: { channelId } });

    // Delete subscriber statuses
    await SubscriberStatus.destroy({ where: { channelId } });

    // Delete channel
    await channel.destroy();

    logger.info(`🗑️ Channel deleted: ${channelId}`);
    return true;
  }

  /**
   * Calculate trending score based on views and subscribers
   */
  private calculateTrendScore(
    viewCount: number,
    subscriberCount: number
  ): number {
    const viewScore = Math.min(viewCount / 100, 5);
    const subscriberScore = Math.min(subscriberCount / 50, 5);
    const average = (viewScore + subscriberScore) / 2;
    return Math.round(average * 10) / 10;
  }

  /**
   * Discover channels (search, trending, filter)
   */
  async discoverChannels(
    options: {
      query?: string;
      filter?: 'trending' | 'latest' | 'most-subscribed';
      page?: number;
      limit?: number;
    } = {}
  ): Promise<{
    channels: (Channel & { trendScore?: number })[];
    total: number;
    page: number;
    pages: number;
  }> {
    const { query = '', filter = 'trending', page = 1, limit = 20 } = options;
    const offset = (page - 1) * limit;

    const where: any = { isArchived: false };
    if (query) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${query}%` } },
        { description: { [Op.iLike]: `%${query}%` } },
      ];
    }

    let order: any[] = [];
    switch (filter) {
      case 'latest':
        order = [['createdAt', 'DESC']];
        break;
      case 'most-subscribed':
        order = [
          sequelize.fn(
            'array_length',
            sequelize.col('subscribers'),
            1
          ),
          'DESC',
        ];
        break;
      case 'trending':
      default:
        order = [['updatedAt', 'DESC']];
        break;
    }

    const { count, rows } = await Channel.findAndCountAll({
      where,
      order,
      limit,
      offset,
      attributes: { exclude: ['encryptionSession'] },
    });

    // Enhance with trend scores
    const broadcastStats = await Promise.all(
      rows.map(async (channel) => {
        const broadcasts = await Broadcast.findAll({
          where: { channelId: channel.id },
          attributes: [
            [sequelize.fn('SUM', sequelize.col('metadata.viewCount')), 'totalViews'],
          ],
          raw: true,
        });

        const totalViews = (broadcasts[0] as any)?.totalViews || 0;
        const trendScore = this.calculateTrendScore(
          totalViews,
          channel.subscribers.length
        );

        return {
          ...channel.toJSON(),
          trendScore,
        };
      })
    );

    return {
      channels: broadcastStats,
      total: count,
      page,
      pages: Math.ceil(count / limit),
    };
  }

  /**
   * Get trending channels
   */
  async getTrendingChannels(limit: number = 10): Promise<TrendingMetrics[]> {
    const channels = await Channel.findAll({
      where: { isArchived: false },
      order: [['updatedAt', 'DESC']],
      limit,
    });

    const trending = await Promise.all(
      channels.map(async (channel) => {
        const broadcasts = await Broadcast.count({
          where: { channelId: channel.id },
        });

        return {
          channelId: channel.id,
          channelName: channel.name,
          subscriberCount: channel.subscribers.length,
          totalViews: broadcasts * 10, // Estimate based on broadcast count
          trend: this.calculateTrendScore(broadcasts * 10, channel.subscribers.length),
          lastActivityAt: channel.updatedAt,
        };
      })
    );

    return trending.sort((a, b) => b.trend - a.trend);
  }

  /**
   * Record broadcast view
   */
  async recordView(broadcastId: string, userId: string): Promise<Broadcast> {
    const broadcast = await Broadcast.findByPk(broadcastId);
    if (!broadcast) {
      throw new Error('Broadcast not found');
    }

    // Add view if not already viewed
    if (!broadcast.viewedBy.includes(userId)) {
      broadcast.viewedBy.push(userId);
      (broadcast.metadata as any).viewCount = broadcast.viewedBy.length;
      await broadcast.save();
    }

    return broadcast;
  }

  /**
   * Like broadcast
   */
  async likeBroadcast(broadcastId: string, userId: string): Promise<Broadcast> {
    const broadcast = await Broadcast.findByPk(broadcastId);
    if (!broadcast) {
      throw new Error('Broadcast not found');
    }

    if (!broadcast.likedBy.includes(userId)) {
      broadcast.likedBy.push(userId);
      (broadcast.metadata as any).likeCount = broadcast.likedBy.length;
      await broadcast.save();
    }

    return broadcast;
  }

  /**
   * Unlike broadcast
   */
  async unlikeBroadcast(broadcastId: string, userId: string): Promise<Broadcast> {
    const broadcast = await Broadcast.findByPk(broadcastId);
    if (!broadcast) {
      throw new Error('Broadcast not found');
    }

    broadcast.likedBy = broadcast.likedBy.filter((id) => id !== userId);
    (broadcast.metadata as any).likeCount = broadcast.likedBy.length;
    await broadcast.save();

    return broadcast;
  }
}

// ==================== Express Routes ====================

export function createChannelRoutes(channelService: ChannelService): Router {
  const router = Router();

  // ========== Channel Management ==========

  // POST /channels - Create channel
  router.post('/', async (req: Request, res: Response) => {
    try {
      const { name, description, avatarUrl } = req.body;
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const channel = await channelService.createChannel(
        userId,
        name,
        description,
        avatarUrl
      );

      res.status(201).json({
        success: true,
        channel: {
          id: channel.id,
          name: channel.name,
          description: channel.description,
          creatorId: channel.creatorId,
          subscriberCount: channel.subscribers.length,
          createdAt: channel.createdAt,
        },
      });
    } catch (error: any) {
      logger.error('Create channel error:', error);
      res.status(400).json({ error: error.message });
    }
  });

  // GET /channels - Discover channels
  router.get('/', async (req: Request, res: Response) => {
    try {
      const { query, filter, page = 1, limit = 20 } = req.query;

      const result = await channelService.discoverChannels({
        query: query as string,
        filter: (filter as 'trending' | 'latest' | 'most-subscribed') || 'trending',
        page: parseInt(page as string) || 1,
        limit: parseInt(limit as string) || 20,
      });

      res.json({
        success: true,
        ...result,
      });
    } catch (error: any) {
      logger.error('Discover channels error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // GET /channels/trending - Get trending channels
  router.get('/trending', async (req: Request, res: Response) => {
    try {
      const { limit = 10 } = req.query;

      const trending = await channelService.getTrendingChannels(
        parseInt(limit as string) || 10
      );

      res.json({
        success: true,
        channels: trending,
      });
    } catch (error: any) {
      logger.error('Get trending error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // GET /channels/:channelId - Get channel details
  router.get('/:channelId', async (req: Request, res: Response) => {
    try {
      const { channelId } = req.params;

      const channel = await (Channel as any).findByPk(channelId);
      if (!channel) {
        return res.status(404).json({ error: 'Channel not found' });
      }

      res.json({
        success: true,
        channel: {
          id: channel.id,
          name: channel.name,
          description: channel.description,
          creatorId: channel.creatorId,
          avatarUrl: channel.avatarUrl,
          subscriberCount: channel.subscribers.length,
          isArchived: channel.isArchived,
          isPrivate: channel.isPrivate,
          createdAt: channel.createdAt,
        },
      });
    } catch (error: any) {
      logger.error('Get channel error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // ========== Subscription Management ==========

  // POST /channels/:channelId/subscribe - Subscribe to channel
  router.post('/:channelId/subscribe', async (req: Request, res: Response) => {
    try {
      const { channelId } = req.params;
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const channel = await channelService.subscribeToChannel(channelId, userId);

      res.json({
        success: true,
        message: 'Subscribed to channel',
        subscriberCount: channel.subscribers.length,
      });
    } catch (error: any) {
      logger.error('Subscribe error:', error);
      res.status(400).json({ error: error.message });
    }
  });

  // POST /channels/:channelId/unsubscribe - Unsubscribe from channel
  router.post('/:channelId/unsubscribe', async (req: Request, res: Response) => {
    try {
      const { channelId } = req.params;
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const channel = await channelService.unsubscribeFromChannel(
        channelId,
        userId
      );

      res.json({
        success: true,
        message: 'Unsubscribed from channel',
        subscriberCount: channel.subscribers.length,
      });
    } catch (error: any) {
      logger.error('Unsubscribe error:', error);
      res.status(400).json({ error: error.message });
    }
  });

  // ========== Broadcast Management ==========

  // POST /channels/:channelId/broadcast - Send broadcast
  router.post('/:channelId/broadcast', async (req: Request, res: Response) => {
    try {
      const { channelId } = req.params;
      const { content } = req.body;
      const userId = (req as any).user?.id;
      const tafeId = (req as any).user?.tafeId;

      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const broadcast = await channelService.broadcastMessage(
        channelId,
        userId,
        content,
        tafeId
      );

      res.status(201).json({
        success: true,
        broadcast: {
          id: broadcast.id,
          channelId: broadcast.channelId,
          content: broadcast.content,
          viewCount: broadcast.metadata.viewCount,
          likeCount: broadcast.metadata.likeCount,
          createdAt: broadcast.createdAt,
        },
      });
    } catch (error: any) {
      logger.error('Broadcast error:', error);
      res.status(400).json({ error: error.message });
    }
  });

  // GET /channels/:channelId/feed - Get channel feed
  router.get('/:channelId/feed', async (req: Request, res: Response) => {
    try {
      const { channelId } = req.params;
      const { page = 1, limit = 20 } = req.query;
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const result = await channelService.getChannelFeed(
        channelId,
        userId,
        parseInt(page as string) || 1,
        parseInt(limit as string) || 20
      );

      res.json({
        success: true,
        ...result,
      });
    } catch (error: any) {
      logger.error('Get feed error:', error);
      res.status(400).json({ error: error.message });
    }
  });

  // POST /broadcasts/:broadcastId/view - Record view
  router.post('/broadcasts/:broadcastId/view', async (req: Request, res: Response) => {
    try {
      const { broadcastId } = req.params;
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const broadcast = await channelService.recordView(broadcastId, userId);

      res.json({
        success: true,
        viewCount: broadcast.metadata.viewCount,
      });
    } catch (error: any) {
      logger.error('Record view error:', error);
      res.status(400).json({ error: error.message });
    }
  });

  // POST /broadcasts/:broadcastId/like - Like broadcast
  router.post('/broadcasts/:broadcastId/like', async (req: Request, res: Response) => {
    try {
      const { broadcastId } = req.params;
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const broadcast = await channelService.likeBroadcast(broadcastId, userId);

      res.json({
        success: true,
        likeCount: broadcast.metadata.likeCount,
      });
    } catch (error: any) {
      logger.error('Like broadcast error:', error);
      res.status(400).json({ error: error.message });
    }
  });

  // POST /broadcasts/:broadcastId/unlike - Unlike broadcast
  router.post(
    '/broadcasts/:broadcastId/unlike',
    async (req: Request, res: Response) => {
      try {
        const { broadcastId } = req.params;
        const userId = (req as any).user?.id;

        if (!userId) {
          return res.status(401).json({ error: 'Unauthorized' });
        }

        const broadcast = await channelService.unlikeBroadcast(broadcastId, userId);

        res.json({
          success: true,
          likeCount: broadcast.metadata.likeCount,
        });
      } catch (error: any) {
        logger.error('Unlike broadcast error:', error);
        res.status(400).json({ error: error.message });
      }
    }
  );

  // ========== Subscriber Management ==========

  // GET /channels/:channelId/subscribers - Get subscriber list
  router.get('/:channelId/subscribers', async (req: Request, res: Response) => {
    try {
      const { channelId } = req.params;
      const { page = 1, limit = 50 } = req.query;
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const result = await channelService.getSubscriberList(
        channelId,
        parseInt(page as string) || 1,
        parseInt(limit as string) || 50
      );

      res.json({
        success: true,
        ...result,
      });
    } catch (error: any) {
      logger.error('Get subscribers error:', error);
      res.status(400).json({ error: error.message });
    }
  });

  // POST /channels/:channelId/subscribers/:subscriberId/mute - Mute subscriber
  router.post(
    '/:channelId/subscribers/:subscriberId/mute',
    async (req: Request, res: Response) => {
      try {
        const { channelId, subscriberId } = req.params;
        const userId = (req as any).user?.id;

        if (!userId) {
          return res.status(401).json({ error: 'Unauthorized' });
        }

        await channelService.muteSubscriber(channelId, subscriberId, userId);

        res.json({
          success: true,
          message: 'Subscriber muted',
        });
      } catch (error: any) {
        logger.error('Mute subscriber error:', error);
        res.status(400).json({ error: error.message });
      }
    }
  );

  // POST /channels/:channelId/subscribers/:subscriberId/unmute - Unmute subscriber
  router.post(
    '/:channelId/subscribers/:subscriberId/unmute',
    async (req: Request, res: Response) => {
      try {
        const { channelId, subscriberId } = req.params;
        const userId = (req as any).user?.id;

        if (!userId) {
          return res.status(401).json({ error: 'Unauthorized' });
        }

        await channelService.unmuteSubscriber(channelId, subscriberId, userId);

        res.json({
          success: true,
          message: 'Subscriber unmuted',
        });
      } catch (error: any) {
        logger.error('Unmute subscriber error:', error);
        res.status(400).json({ error: error.message });
      }
    }
  );

  // POST /channels/:channelId/subscribers/:subscriberId/block - Block subscriber
  router.post(
    '/:channelId/subscribers/:subscriberId/block',
    async (req: Request, res: Response) => {
      try {
        const { channelId, subscriberId } = req.params;
        const userId = (req as any).user?.id;

        if (!userId) {
          return res.status(401).json({ error: 'Unauthorized' });
        }

        await channelService.blockSubscriber(channelId, subscriberId, userId);

        res.json({
          success: true,
          message: 'Subscriber blocked',
        });
      } catch (error: any) {
        logger.error('Block subscriber error:', error);
        res.status(400).json({ error: error.message });
      }
    }
  );

  // POST /channels/:channelId/subscribers/:subscriberId/unblock - Unblock subscriber
  router.post(
    '/:channelId/subscribers/:subscriberId/unblock',
    async (req: Request, res: Response) => {
      try {
        const { channelId, subscriberId } = req.params;
        const userId = (req as any).user?.id;

        if (!userId) {
          return res.status(401).json({ error: 'Unauthorized' });
        }

        await channelService.unblockSubscriber(channelId, subscriberId, userId);

        res.json({
          success: true,
          message: 'Subscriber unblocked',
        });
      } catch (error: any) {
        logger.error('Unblock subscriber error:', error);
        res.status(400).json({ error: error.message });
      }
    }
  );

  // ========== Channel Admin ==========

  // PUT /channels/:channelId - Update channel settings
  router.put('/:channelId', async (req: Request, res: Response) => {
    try {
      const { channelId } = req.params;
      const userId = (req as any).user?.id;
      const settings = req.body;

      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const channel = await channelService.updateChannelSettings(
        channelId,
        userId,
        settings
      );

      res.json({
        success: true,
        channel: {
          id: channel.id,
          name: channel.name,
          description: channel.description,
          avatarUrl: channel.avatarUrl,
          isArchived: channel.isArchived,
          updatedAt: channel.updatedAt,
        },
      });
    } catch (error: any) {
      logger.error('Update channel error:', error);
      res.status(400).json({ error: error.message });
    }
  });

  // POST /channels/:channelId/archive - Archive channel
  router.post('/:channelId/archive', async (req: Request, res: Response) => {
    try {
      const { channelId } = req.params;
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      await channelService.archiveChannel(channelId, userId);

      res.json({
        success: true,
        message: 'Channel archived',
      });
    } catch (error: any) {
      logger.error('Archive channel error:', error);
      res.status(400).json({ error: error.message });
    }
  });

  // DELETE /channels/:channelId - Delete channel
  router.delete('/:channelId', async (req: Request, res: Response) => {
    try {
      const { channelId } = req.params;
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      await channelService.deleteChannel(channelId, userId);

      res.json({
        success: true,
        message: 'Channel deleted',
      });
    } catch (error: any) {
      logger.error('Delete channel error:', error);
      res.status(400).json({ error: error.message });
    }
  });

  return router;
}

export default ChannelService;
