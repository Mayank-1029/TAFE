import { Router, Response } from 'express';
import { DataTypes, Model, Op } from 'sequelize';
import pino from 'pino';
import { sequelize } from './database.js';
import { authMiddleware, AuthRequest } from './authMiddleware.js';
import Message from './Message.js';
import Chat from './Chat.js';
import User from './User.js';

const logger = pino();
const router = Router();

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export interface PrivacySettings {
  userId: string;
  screenshotDetection: boolean;
  incognitoMode: boolean;
  activityStatus: boolean;
  readReceipts: boolean;
  typingIndicators: boolean;
  viewOnceDefault: boolean;
  recallWindow: number; // milliseconds (default 3600000 = 1 hour)
  privateChats: Set<string>; // Chat IDs with private settings
  blockedUsers: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ViewOnceMessage {
  messageId: string;
  chatId: string;
  senderId: string;
  recipientId: string;
  viewed: boolean;
  viewedAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
}

export interface RecallMessage {
  messageId: string;
  chatId: string;
  senderId: string;
  recalledAt: Date;
  createdAt: Date;
}

// ============================================================================
// PRIVACY SETTINGS MODEL
// ============================================================================

export class PrivacySettingsModel extends Model {
  declare id: string;
  declare userId: string;
  declare screenshotDetection: boolean;
  declare incognitoMode: boolean;
  declare activityStatus: boolean;
  declare readReceipts: boolean;
  declare typingIndicators: boolean;
  declare viewOnceDefault: boolean;
  declare recallWindow: number;
  declare privateChats: string[];
  declare blockedUsers: string[];
  declare createdAt: Date;
  declare updatedAt: Date;
}

PrivacySettingsModel.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true,
      references: { model: 'users', key: 'id' },
      index: true,
    },
    screenshotDetection: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'Enable screenshot detection (requires client support)',
    },
    incognitoMode: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'Disable activity status, typing indicators, read receipts',
    },
    activityStatus: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: 'Show online/offline status',
    },
    readReceipts: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: 'Send read receipts to other users',
    },
    typingIndicators: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: 'Show typing indicators while composing',
    },
    viewOnceDefault: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'Auto-enable view-once mode for messages',
    },
    recallWindow: {
      type: DataTypes.BIGINT,
      defaultValue: 3600000, // 1 hour in milliseconds
      comment: 'Time window for message recall (ms)',
    },
    privateChats: {
      type: DataTypes.JSON,
      defaultValue: [],
      comment: 'Chat IDs where privacy rules apply',
    },
    blockedUsers: {
      type: DataTypes.JSON,
      defaultValue: [],
      comment: 'User IDs blocked from sending messages',
    },
  },
  {
    sequelize,
    modelName: 'PrivacySettings',
    tableName: 'privacy_settings',
    timestamps: true,
  }
);

// ============================================================================
// VIEW-ONCE MESSAGE MODEL
// ============================================================================

export class ViewOnceModel extends Model {
  declare id: string;
  declare messageId: string;
  declare chatId: string;
  declare senderId: string;
  declare recipientId: string;
  declare viewed: boolean;
  declare viewedAt: Date | null;
  declare expiresAt: Date;
  declare createdAt: Date;
}

ViewOnceModel.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    messageId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'messages', key: 'id' },
      index: true,
    },
    chatId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'chats', key: 'id' },
      index: true,
    },
    senderId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
    },
    recipientId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
    },
    viewed: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    viewedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
      index: true,
      comment: 'Time when message auto-deletes if not viewed',
    },
  },
  {
    sequelize,
    modelName: 'ViewOnce',
    tableName: 'view_once_messages',
    timestamps: true,
  }
);

// ============================================================================
// RECALL MESSAGE MODEL
// ============================================================================

export class RecallModel extends Model {
  declare id: string;
  declare messageId: string;
  declare chatId: string;
  declare senderId: string;
  declare recalledAt: Date;
  declare createdAt: Date;
}

RecallModel.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    messageId: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true,
      references: { model: 'messages', key: 'id' },
    },
    chatId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'chats', key: 'id' },
      index: true,
    },
    senderId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
    },
    recalledAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: 'Recall',
    tableName: 'recalled_messages',
    timestamps: true,
  }
);

// ============================================================================
// PRIVACY SERVICE CLASS
// ============================================================================

export class PrivacyService {
  /**
   * Get or create privacy settings for a user
   */
  static async getPrivacySettings(userId: string): Promise<PrivacySettings> {
    let settings = await PrivacySettingsModel.findOne({ where: { userId } });

    if (!settings) {
      settings = await PrivacySettingsModel.create({
        userId,
        screenshotDetection: false,
        incognitoMode: false,
        activityStatus: true,
        readReceipts: true,
        typingIndicators: true,
        viewOnceDefault: false,
        recallWindow: 3600000,
        privateChats: [],
        blockedUsers: [],
      });
    }

    return {
      userId: settings.userId,
      screenshotDetection: settings.screenshotDetection,
      incognitoMode: settings.incognitoMode,
      activityStatus: settings.activityStatus,
      readReceipts: settings.readReceipts,
      typingIndicators: settings.typingIndicators,
      viewOnceDefault: settings.viewOnceDefault,
      recallWindow: settings.recallWindow,
      privateChats: new Set(settings.privateChats || []),
      blockedUsers: settings.blockedUsers || [],
      createdAt: settings.createdAt,
      updatedAt: settings.updatedAt,
    };
  }

  /**
   * Update privacy settings for a user
   */
  static async setPrivacySettings(
    userId: string,
    updates: Partial<PrivacySettings>
  ): Promise<PrivacySettings> {
    const updatePayload: any = {
      screenshotDetection: updates.screenshotDetection,
      incognitoMode: updates.incognitoMode,
      activityStatus: updates.activityStatus,
      readReceipts: updates.readReceipts,
      typingIndicators: updates.typingIndicators,
      viewOnceDefault: updates.viewOnceDefault,
      recallWindow: updates.recallWindow,
      privateChats: updates.privateChats ? Array.from(updates.privateChats) : undefined,
      blockedUsers: updates.blockedUsers,
    };

    // Remove undefined keys
    Object.keys(updatePayload).forEach(
      (key) => updatePayload[key] === undefined && delete updatePayload[key]
    );

    const [, [settings]] = await PrivacySettingsModel.update(updatePayload, {
      where: { userId },
      returning: true,
    });

    if (!settings) {
      return this.getPrivacySettings(userId);
    }

    return {
      userId: settings.userId,
      screenshotDetection: settings.screenshotDetection,
      incognitoMode: settings.incognitoMode,
      activityStatus: settings.activityStatus,
      readReceipts: settings.readReceipts,
      typingIndicators: settings.typingIndicators,
      viewOnceDefault: settings.viewOnceDefault,
      recallWindow: settings.recallWindow,
      privateChats: new Set(settings.privateChats || []),
      blockedUsers: settings.blockedUsers || [],
      createdAt: settings.createdAt,
      updatedAt: settings.updatedAt,
    };
  }

  /**
   * Check if message recall is valid (within recall window)
   */
  static isRecallValid(messageCreatedAt: Date, recallWindow: number): boolean {
    const now = Date.now();
    const messageTime = messageCreatedAt.getTime();
    return now - messageTime <= recallWindow;
  }

  /**
   * Recall a message (delete for everyone with server-side enforcement)
   */
  static async recallMessage(
    messageId: string,
    senderId: string,
    chatId: string
  ): Promise<{ success: boolean; error?: string }> {
    const message = await Message.findByPk(messageId);

    if (!message) {
      return { success: false, error: 'Message not found' };
    }

    if (message.senderId !== senderId) {
      return { success: false, error: 'Only sender can recall message' };
    }

    const settings = await this.getPrivacySettings(senderId);

    if (!this.isRecallValid(message.createdAt, settings.recallWindow)) {
      return {
        success: false,
        error: `Message cannot be recalled after ${settings.recallWindow / 1000 / 60} minutes`,
      };
    }

    // Create recall record
    await RecallModel.create({
      messageId,
      chatId,
      senderId,
      recalledAt: new Date(),
    });

    // Soft delete or mark as recalled (update message status)
    await message.update({
      encryptedContent: '[Message recalled]',
      status: 'deleted',
    });

    logger.info(`✅ Message recalled: ${messageId} by ${senderId}`);

    return { success: true };
  }

  /**
   * Check if a message is recalled
   */
  static async isMessageRecalled(messageId: string): Promise<boolean> {
    const recall = await RecallModel.findOne({ where: { messageId } });
    return !!recall;
  }

  /**
   * Enable view-once mode for a message
   */
  static async enableViewOnce(
    messageId: string,
    senderId: string,
    chatId: string,
    recipientId: string,
    expiresInMs: number = 86400000 // 24 hours default
  ): Promise<ViewOnceMessage | null> {
    const expiresAt = new Date(Date.now() + expiresInMs);

    const viewOnce = await ViewOnceModel.create({
      messageId,
      chatId,
      senderId,
      recipientId,
      viewed: false,
      viewedAt: null,
      expiresAt,
    });

    logger.info(`✅ View-once enabled for message: ${messageId}`);

    return {
      messageId: viewOnce.messageId,
      chatId: viewOnce.chatId,
      senderId: viewOnce.senderId,
      recipientId: viewOnce.recipientId,
      viewed: viewOnce.viewed,
      viewedAt: viewOnce.viewedAt,
      expiresAt: viewOnce.expiresAt,
      createdAt: viewOnce.createdAt,
    };
  }

  /**
   * Mark view-once message as viewed
   */
  static async markViewOnceViewed(messageId: string): Promise<boolean> {
    const viewOnce = await ViewOnceModel.findOne({ where: { messageId } });

    if (!viewOnce) {
      return false;
    }

    await viewOnce.update({
      viewed: true,
      viewedAt: new Date(),
    });

    logger.info(`✅ View-once message marked as viewed: ${messageId}`);

    return true;
  }

  /**
   * Get view-once message status
   */
  static async getViewOnceStatus(messageId: string): Promise<ViewOnceMessage | null> {
    const viewOnce = await ViewOnceModel.findOne({ where: { messageId } });

    if (!viewOnce) {
      return null;
    }

    return {
      messageId: viewOnce.messageId,
      chatId: viewOnce.chatId,
      senderId: viewOnce.senderId,
      recipientId: viewOnce.recipientId,
      viewed: viewOnce.viewed,
      viewedAt: viewOnce.viewedAt,
      expiresAt: viewOnce.expiresAt,
      createdAt: viewOnce.createdAt,
    };
  }

  /**
   * Auto-delete expired view-once messages
   */
  static async cleanupExpiredViewOnce(): Promise<number> {
    const expired = await ViewOnceModel.findAll({
      where: {
        expiresAt: {
          [Op.lt]: new Date(),
        },
      },
    });

    const messageIds = expired.map((e) => e.messageId);

    if (messageIds.length > 0) {
      await Message.destroy({
        where: {
          id: messageIds,
        },
      });

      await ViewOnceModel.destroy({
        where: {
          messageId: messageIds,
        },
      });

      logger.info(`✅ Cleaned up ${messageIds.length} expired view-once messages`);
    }

    return messageIds.length;
  }

  /**
   * Toggle activity status visibility
   */
  static async toggleActivityStatus(userId: string, enabled: boolean): Promise<PrivacySettings> {
    return this.setPrivacySettings(userId, { activityStatus: enabled });
  }

  /**
   * Check if user should receive activity status updates
   */
  static async shouldShowActivityStatus(userId: string): Promise<boolean> {
    const settings = await this.getPrivacySettings(userId);
    if (settings.incognitoMode) {
      return false;
    }
    return settings.activityStatus;
  }

  /**
   * Check if read receipts should be sent
   */
  static async shouldSendReadReceipts(userId: string): Promise<boolean> {
    const settings = await this.getPrivacySettings(userId);
    if (settings.incognitoMode) {
      return false;
    }
    return settings.readReceipts;
  }

  /**
   * Check if typing indicators should be shown
   */
  static async shouldShowTypingIndicators(userId: string): Promise<boolean> {
    const settings = await this.getPrivacySettings(userId);
    if (settings.incognitoMode) {
      return false;
    }
    return settings.typingIndicators;
  }

  /**
   * Check if user is blocked by recipient
   */
  static async isUserBlocked(senderId: string, recipientId: string): Promise<boolean> {
    const settings = await this.getPrivacySettings(recipientId);
    return settings.blockedUsers.includes(senderId);
  }

  /**
   * Check screenshot detection support
   */
  static detectScreenshotSupport(): boolean {
    // This checks if the JavaScript Screenshot Detection API is available
    // Returns true if API is supported (client-side verification needed)
    return typeof window !== 'undefined' && 'onscreenchange' in window;
  }

  /**
   * Verify privacy compliance for message sending
   */
  static async verifyPrivacyCompliance(
    senderId: string,
    recipientId: string,
    chatId: string
  ): Promise<{ compliant: boolean; errors: string[] }> {
    const errors: string[] = [];

    // Check if sender is blocked
    const isBlocked = await this.isUserBlocked(senderId, recipientId);
    if (isBlocked) {
      errors.push('You are blocked by this user');
    }

    // Check if chat is in private chat list
    const settings = await this.getPrivacySettings(recipientId);
    if (settings.privateChats.has(chatId)) {
      // Additional privacy checks can be added here
    }

    return {
      compliant: errors.length === 0,
      errors,
    };
  }

  /**
   * Add user to block list
   */
  static async blockUser(userId: string, blockedUserId: string): Promise<PrivacySettings> {
    const settings = await this.getPrivacySettings(userId);
    const blockedUsers = settings.blockedUsers || [];

    if (!blockedUsers.includes(blockedUserId)) {
      blockedUsers.push(blockedUserId);
    }

    return this.setPrivacySettings(userId, { blockedUsers });
  }

  /**
   * Remove user from block list
   */
  static async unblockUser(userId: string, unblockedUserId: string): Promise<PrivacySettings> {
    const settings = await this.getPrivacySettings(userId);
    const blockedUsers = (settings.blockedUsers || []).filter((id) => id !== unblockedUserId);

    return this.setPrivacySettings(userId, { blockedUsers });
  }

  /**
   * Enable incognito mode (disables all activity tracking)
   */
  static async enableIncognitoMode(userId: string): Promise<PrivacySettings> {
    return this.setPrivacySettings(userId, {
      incognitoMode: true,
      activityStatus: false,
      readReceipts: false,
      typingIndicators: false,
    });
  }

  /**
   * Disable incognito mode
   */
  static async disableIncognitoMode(userId: string): Promise<PrivacySettings> {
    return this.setPrivacySettings(userId, {
      incognitoMode: false,
      activityStatus: true,
      readReceipts: true,
      typingIndicators: true,
    });
  }
}

// ============================================================================
// API ROUTES
// ============================================================================

/**
 * GET /api/privacy/settings
 * Retrieve current user's privacy settings
 */
router.get('/settings', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const settings = await PrivacyService.getPrivacySettings(userId);

    res.json({
      success: true,
      settings: {
        userId: settings.userId,
        screenshotDetection: settings.screenshotDetection,
        incognitoMode: settings.incognitoMode,
        activityStatus: settings.activityStatus,
        readReceipts: settings.readReceipts,
        typingIndicators: settings.typingIndicators,
        viewOnceDefault: settings.viewOnceDefault,
        recallWindow: settings.recallWindow,
        privateChats: Array.from(settings.privateChats),
        blockedUsers: settings.blockedUsers,
      },
    });
  } catch (error: any) {
    logger.error('Get privacy settings error:', error);
    res.status(500).json({ error: 'Failed to retrieve privacy settings' });
  }
});

/**
 * PUT /api/privacy/settings
 * Update privacy settings
 */
router.put('/settings', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const {
      screenshotDetection,
      incognitoMode,
      activityStatus,
      readReceipts,
      typingIndicators,
      viewOnceDefault,
      recallWindow,
    } = req.body;

    const updates: Partial<PrivacySettings> = {};

    if (typeof screenshotDetection === 'boolean') updates.screenshotDetection = screenshotDetection;
    if (typeof incognitoMode === 'boolean') updates.incognitoMode = incognitoMode;
    if (typeof activityStatus === 'boolean') updates.activityStatus = activityStatus;
    if (typeof readReceipts === 'boolean') updates.readReceipts = readReceipts;
    if (typeof typingIndicators === 'boolean') updates.typingIndicators = typingIndicators;
    if (typeof viewOnceDefault === 'boolean') updates.viewOnceDefault = viewOnceDefault;
    if (typeof recallWindow === 'number' && recallWindow > 0) updates.recallWindow = recallWindow;

    const settings = await PrivacyService.setPrivacySettings(userId, updates);

    logger.info(`✅ Privacy settings updated for user: ${userId}`);

    res.json({
      success: true,
      settings: {
        userId: settings.userId,
        screenshotDetection: settings.screenshotDetection,
        incognitoMode: settings.incognitoMode,
        activityStatus: settings.activityStatus,
        readReceipts: settings.readReceipts,
        typingIndicators: settings.typingIndicators,
        viewOnceDefault: settings.viewOnceDefault,
        recallWindow: settings.recallWindow,
      },
    });
  } catch (error: any) {
    logger.error('Update privacy settings error:', error);
    res.status(500).json({ error: 'Failed to update privacy settings' });
  }
});

/**
 * POST /api/privacy/recall
 * Recall a message (delete for everyone)
 */
router.post('/recall', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { messageId, chatId } = req.body;

    if (!messageId || !chatId) {
      return res.status(400).json({ error: 'Missing messageId or chatId' });
    }

    const result = await PrivacyService.recallMessage(messageId, userId, chatId);

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.json({ success: true, message: 'Message recalled successfully' });
  } catch (error: any) {
    logger.error('Recall message error:', error);
    res.status(500).json({ error: 'Failed to recall message' });
  }
});

/**
 * POST /api/privacy/view-once
 * Enable view-once mode for a message
 */
router.post('/view-once', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { messageId, chatId, recipientId, expiresInMs } = req.body;

    if (!messageId || !chatId || !recipientId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const viewOnce = await PrivacyService.enableViewOnce(
      messageId,
      userId,
      chatId,
      recipientId,
      expiresInMs
    );

    res.json({ success: true, viewOnce });
  } catch (error: any) {
    logger.error('Enable view-once error:', error);
    res.status(500).json({ error: 'Failed to enable view-once mode' });
  }
});

/**
 * PUT /api/privacy/view-once/:messageId/mark-viewed
 * Mark a view-once message as viewed
 */
router.put('/view-once/:messageId/mark-viewed', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { messageId } = req.params;

    const success = await PrivacyService.markViewOnceViewed(messageId);

    if (!success) {
      return res.status(404).json({ error: 'View-once message not found' });
    }

    res.json({ success: true, message: 'Message marked as viewed' });
  } catch (error: any) {
    logger.error('Mark view-once viewed error:', error);
    res.status(500).json({ error: 'Failed to mark message as viewed' });
  }
});

/**
 * GET /api/privacy/view-once/:messageId
 * Get view-once message status
 */
router.get('/view-once/:messageId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { messageId } = req.params;

    const status = await PrivacyService.getViewOnceStatus(messageId);

    if (!status) {
      return res.status(404).json({ error: 'View-once message not found' });
    }

    res.json({ success: true, status });
  } catch (error: any) {
    logger.error('Get view-once status error:', error);
    res.status(500).json({ error: 'Failed to get message status' });
  }
});

/**
 * PUT /api/privacy/activity-status
 * Toggle activity status visibility
 */
router.put('/activity-status', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { enabled } = req.body;

    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'enabled must be a boolean' });
    }

    const settings = await PrivacyService.toggleActivityStatus(userId, enabled);

    logger.info(`✅ Activity status toggled for user: ${userId}`);

    res.json({
      success: true,
      activityStatus: settings.activityStatus,
    });
  } catch (error: any) {
    logger.error('Toggle activity status error:', error);
    res.status(500).json({ error: 'Failed to toggle activity status' });
  }
});

/**
 * POST /api/privacy/block
 * Block a user
 */
router.post('/block', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { blockedUserId } = req.body;

    if (!blockedUserId) {
      return res.status(400).json({ error: 'blockedUserId is required' });
    }

    if (blockedUserId === userId) {
      return res.status(400).json({ error: 'Cannot block yourself' });
    }

    const settings = await PrivacyService.blockUser(userId, blockedUserId);

    logger.info(`✅ User blocked: ${blockedUserId} by ${userId}`);

    res.json({
      success: true,
      blockedUsers: settings.blockedUsers,
    });
  } catch (error: any) {
    logger.error('Block user error:', error);
    res.status(500).json({ error: 'Failed to block user' });
  }
});

/**
 * POST /api/privacy/unblock
 * Unblock a user
 */
router.post('/unblock', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { unblockedUserId } = req.body;

    if (!unblockedUserId) {
      return res.status(400).json({ error: 'unblockedUserId is required' });
    }

    const settings = await PrivacyService.unblockUser(userId, unblockedUserId);

    logger.info(`✅ User unblocked: ${unblockedUserId} by ${userId}`);

    res.json({
      success: true,
      blockedUsers: settings.blockedUsers,
    });
  } catch (error: any) {
    logger.error('Unblock user error:', error);
    res.status(500).json({ error: 'Failed to unblock user' });
  }
});

/**
 * POST /api/privacy/incognito/enable
 * Enable incognito mode
 */
router.post('/incognito/enable', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const settings = await PrivacyService.enableIncognitoMode(userId);

    logger.info(`✅ Incognito mode enabled for user: ${userId}`);

    res.json({
      success: true,
      incognitoMode: settings.incognitoMode,
      message: 'Incognito mode enabled - all activity tracking disabled',
    });
  } catch (error: any) {
    logger.error('Enable incognito mode error:', error);
    res.status(500).json({ error: 'Failed to enable incognito mode' });
  }
});

/**
 * POST /api/privacy/incognito/disable
 * Disable incognito mode
 */
router.post('/incognito/disable', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const settings = await PrivacyService.disableIncognitoMode(userId);

    logger.info(`✅ Incognito mode disabled for user: ${userId}`);

    res.json({
      success: true,
      incognitoMode: settings.incognitoMode,
      message: 'Incognito mode disabled',
    });
  } catch (error: any) {
    logger.error('Disable incognito mode error:', error);
    res.status(500).json({ error: 'Failed to disable incognito mode' });
  }
});

/**
 * POST /api/privacy/verify-compliance
 * Verify privacy compliance for message sending
 */
router.post('/verify-compliance', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const senderId = req.user?.id;
    if (!senderId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { recipientId, chatId } = req.body;

    if (!recipientId || !chatId) {
      return res.status(400).json({ error: 'Missing recipientId or chatId' });
    }

    const compliance = await PrivacyService.verifyPrivacyCompliance(senderId, recipientId, chatId);

    res.json({
      success: compliance.compliant,
      compliant: compliance.compliant,
      errors: compliance.errors,
    });
  } catch (error: any) {
    logger.error('Verify compliance error:', error);
    res.status(500).json({ error: 'Failed to verify compliance' });
  }
});

/**
 * POST /api/privacy/cleanup-expired
 * Clean up expired view-once messages (admin endpoint)
 */
router.post('/cleanup-expired', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const count = await PrivacyService.cleanupExpiredViewOnce();

    res.json({
      success: true,
      cleaned: count,
      message: `Cleaned up ${count} expired view-once messages`,
    });
  } catch (error: any) {
    logger.error('Cleanup expired error:', error);
    res.status(500).json({ error: 'Failed to cleanup expired messages' });
  }
});

export default router;
