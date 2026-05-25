/**
 * Phase 3: Location Sharing Service
 * Real-time GPS location sharing with privacy controls
 * Supports 15min, 1hr, 8hr share timers with contacts-only or public visibility
 */

import { DataTypes, Model, Sequelize, Op } from 'sequelize';
import { Router, Response } from 'express';
import pino from 'pino';
import { Server } from 'socket.io';
import User from '../models/User.js';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js';

const logger = pino();

// ============================================================================
// DATABASE MODELS
// ============================================================================

/**
 * Location Model
 * Stores user location shares with expiration and privacy settings
 */
export class Location extends Model {
  declare id: string;
  declare userId: string;
  declare latitude: number;
  declare longitude: number;
  declare accuracy: number;
  declare altitude: number | null;
  declare speed: number | null;
  declare heading: number | null;
  declare visibility: 'contacts' | 'public';
  declare expiresAt: Date;
  declare allowedViewers: string[];
  declare blockedViewers: string[];
  declare isActive: boolean;
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initLocationModel(sequelize: Sequelize): void {
  Location.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        index: true,
      },
      latitude: {
        type: DataTypes.DECIMAL(10, 8),
        allowNull: false,
        validate: {
          min: -90,
          max: 90,
        },
      },
      longitude: {
        type: DataTypes.DECIMAL(11, 8),
        allowNull: false,
        validate: {
          min: -180,
          max: 180,
        },
      },
      accuracy: {
        type: DataTypes.FLOAT,
        allowNull: false,
        validate: { min: 0 },
        comment: 'GPS accuracy in meters',
      },
      altitude: {
        type: DataTypes.FLOAT,
        allowNull: true,
        comment: 'Altitude in meters',
      },
      speed: {
        type: DataTypes.FLOAT,
        allowNull: true,
        validate: { min: 0 },
        comment: 'Speed in m/s',
      },
      heading: {
        type: DataTypes.FLOAT,
        allowNull: true,
        validate: { min: 0, max: 360 },
        comment: 'Heading in degrees',
      },
      visibility: {
        type: DataTypes.ENUM('contacts', 'public'),
        defaultValue: 'contacts',
        comment: 'contacts: only friends, public: all authenticated users',
      },
      allowedViewers: {
        type: DataTypes.JSON,
        defaultValue: [],
        comment: 'Additional specific user IDs with permission',
      },
      blockedViewers: {
        type: DataTypes.JSON,
        defaultValue: [],
        comment: 'User IDs blocked from viewing location',
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        index: true,
      },
      expiresAt: {
        type: DataTypes.DATE,
        allowNull: false,
        index: true,
        comment: 'Automatic expiration time',
      },
      createdAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      updatedAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      modelName: 'Location',
      tableName: 'locations',
      timestamps: true,
      indexes: [
        { fields: ['userId', 'isActive'] },
        { fields: ['expiresAt', 'isActive'] },
        { fields: ['visibility'] },
        { fields: ['createdAt'] },
      ],
    }
  );
}

/**
 * LocationHistory Model
 * Maintains historical record of all location shares for analytics
 */
export class LocationHistory extends Model {
  declare id: string;
  declare userId: string;
  declare latitude: number;
  declare longitude: number;
  declare accuracy: number;
  declare altitude: number | null;
  declare speed: number | null;
  declare heading: number | null;
  declare visibility: 'contacts' | 'public';
  declare viewerCount: number;
  declare stoppedAt: Date | null;
  declare createdAt: Date;
}

export function initLocationHistoryModel(sequelize: Sequelize): void {
  LocationHistory.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
        index: true,
      },
      latitude: {
        type: DataTypes.DECIMAL(10, 8),
        allowNull: false,
      },
      longitude: {
        type: DataTypes.DECIMAL(11, 8),
        allowNull: false,
      },
      accuracy: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      altitude: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      speed: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      heading: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      visibility: {
        type: DataTypes.ENUM('contacts', 'public'),
        defaultValue: 'contacts',
      },
      viewerCount: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      stoppedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      createdAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      modelName: 'LocationHistory',
      tableName: 'location_history',
      timestamps: false,
      indexes: [
        { fields: ['userId', 'createdAt'] },
        { fields: ['createdAt'] },
      ],
    }
  );
}

// ============================================================================
// LOCATION SERVICE
// ============================================================================

interface ShareLocationPayload {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude?: number;
  speed?: number;
  heading?: number;
  duration: '15min' | '1hr' | '8hr';
  visibility: 'contacts' | 'public';
}

interface LocationData {
  id: string;
  userId: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude: number | null;
  speed: number | null;
  heading: number | null;
  visibility: string;
  expiresAt: Date;
  createdAt: Date;
}

export class LocationService {
  private durationMap: Record<string, number> = {
    '15min': 15 * 60 * 1000,
    '1hr': 60 * 60 * 1000,
    '8hr': 8 * 60 * 60 * 1000,
  };

  /**
   * Share user location with expiration timer
   */
  async shareLocation(
    userId: string,
    payload: ShareLocationPayload
  ): Promise<LocationData> {
    const { latitude, longitude, accuracy, altitude, speed, heading, duration, visibility } =
      payload;

    // Validate coordinates
    if (latitude < -90 || latitude > 90) {
      throw new Error('Invalid latitude: must be between -90 and 90');
    }
    if (longitude < -180 || longitude > 180) {
      throw new Error('Invalid longitude: must be between -180 and 180');
    }
    if (accuracy < 0) {
      throw new Error('Accuracy must be non-negative');
    }

    // Stop any existing active shares
    await Location.update({ isActive: false }, { where: { userId, isActive: true } });

    const durationMs = this.durationMap[duration];
    if (!durationMs) {
      throw new Error('Invalid duration: must be 15min, 1hr, or 8hr');
    }

    const expiresAt = new Date(Date.now() + durationMs);

    const location = await Location.create({
      userId,
      latitude: parseFloat(latitude.toString()),
      longitude: parseFloat(longitude.toString()),
      accuracy: parseFloat(accuracy.toString()),
      altitude: altitude ? parseFloat(altitude.toString()) : null,
      speed: speed ? parseFloat(speed.toString()) : null,
      heading: heading ? parseFloat(heading.toString()) : null,
      visibility,
      expiresAt,
      isActive: true,
    });

    logger.info(`✅ Location shared: ${userId} (${visibility}) expires ${expiresAt}`);

    return this.formatLocationData(location);
  }

  /**
   * Update active location share
   */
  async updateLocation(userId: string, payload: ShareLocationPayload): Promise<LocationData> {
    const activeLocation = await Location.findOne({
      where: { userId, isActive: true },
    });

    if (!activeLocation) {
      throw new Error('No active location share found');
    }

    const { latitude, longitude, accuracy, altitude, speed, heading } = payload;

    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new Error('Invalid coordinates');
    }

    await activeLocation.update({
      latitude: parseFloat(latitude.toString()),
      longitude: parseFloat(longitude.toString()),
      accuracy: parseFloat(accuracy.toString()),
      altitude: altitude ? parseFloat(altitude.toString()) : null,
      speed: speed ? parseFloat(speed.toString()) : null,
      heading: heading ? parseFloat(heading.toString()) : null,
    });

    logger.debug(`📍 Location updated: ${userId}`);

    return this.formatLocationData(activeLocation);
  }

  /**
   * Get active locations for the requesting user
   * Respects privacy levels and friend relationships
   */
  async getActiveLocations(requesterId: string): Promise<LocationData[]> {
    const activeLocations = await Location.findAll({
      where: {
        isActive: true,
        expiresAt: { [Op.gt]: new Date() },
      },
      include: [
        {
          model: User,
          attributes: ['id', 'tafeId', 'privacyLevel'],
        },
      ],
    });

    const filtered = activeLocations.filter((location) => {
      // Can always see own location
      if (location.userId === requesterId) {
        return true;
      }

      // Check if requesterId is blocked
      if (location.blockedViewers.includes(requesterId)) {
        return false;
      }

      // Check visibility
      if (location.visibility === 'public') {
        return true;
      }

      // For contacts-only: would need friend relationship check
      // This is a simplified implementation - integrate with friend service in production
      if (location.visibility === 'contacts') {
        return location.allowedViewers.includes(requesterId);
      }

      return false;
    });

    return filtered.map((loc) => this.formatLocationData(loc));
  }

  /**
   * Get specific user's active location
   */
  async getUserActiveLocation(userId: string, requesterId: string): Promise<LocationData | null> {
    const location = await Location.findOne({
      where: {
        userId,
        isActive: true,
        expiresAt: { [Op.gt]: new Date() },
      },
    });

    if (!location) {
      return null;
    }

    // Privacy check
    if (userId !== requesterId) {
      if (location.blockedViewers.includes(requesterId)) {
        return null;
      }

      if (location.visibility === 'contacts' && !location.allowedViewers.includes(requesterId)) {
        return null;
      }
    }

    return this.formatLocationData(location);
  }

  /**
   * Stop sharing location
   */
  async stopSharing(userId: string): Promise<void> {
    const location = await Location.findOne({
      where: { userId, isActive: true },
    });

    if (!location) {
      throw new Error('No active location share found');
    }

    await location.update({ isActive: false });

    // Record in history
    await LocationHistory.create({
      userId: location.userId,
      latitude: location.latitude as unknown as number,
      longitude: location.longitude as unknown as number,
      accuracy: location.accuracy,
      altitude: location.altitude,
      speed: location.speed,
      heading: location.heading,
      visibility: location.visibility,
      stoppedAt: new Date(),
    });

    logger.info(`⏹️ Location sharing stopped: ${userId}`);
  }

  /**
   * Get location history for a user
   */
  async getLocationHistory(
    userId: string,
    limit: number = 100,
    offset: number = 0
  ): Promise<LocationData[]> {
    const history = await LocationHistory.findAll({
      where: { userId },
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return history.map((h) => ({
      id: h.id,
      userId: h.userId,
      latitude: h.latitude as unknown as number,
      longitude: h.longitude as unknown as number,
      accuracy: h.accuracy,
      altitude: h.altitude,
      speed: h.speed,
      heading: h.heading,
      visibility: h.visibility,
      expiresAt: h.stoppedAt || new Date(),
      createdAt: h.createdAt,
    }));
  }

  /**
   * Cleanup expired location shares
   * Runs periodically to maintain database health
   */
  async cleanupExpiredLocations(): Promise<number> {
    const expiredLocations = await Location.findAll({
      where: {
        isActive: true,
        expiresAt: { [Op.lte]: new Date() },
      },
    });

    for (const location of expiredLocations) {
      await LocationHistory.create({
        userId: location.userId,
        latitude: location.latitude as unknown as number,
        longitude: location.longitude as unknown as number,
        accuracy: location.accuracy,
        altitude: location.altitude,
        speed: location.speed,
        heading: location.heading,
        visibility: location.visibility,
        stoppedAt: location.expiresAt,
      });

      await location.update({ isActive: false });
    }

    logger.info(`🧹 Cleaned up ${expiredLocations.length} expired locations`);
    return expiredLocations.length;
  }

  /**
   * Add user to blocked viewers list
   */
  async blockViewer(userId: string, blockedUserId: string): Promise<void> {
    const location = await Location.findOne({
      where: { userId, isActive: true },
    });

    if (!location) {
      throw new Error('No active location share found');
    }

    const blocked = location.blockedViewers as string[];
    if (!blocked.includes(blockedUserId)) {
      blocked.push(blockedUserId);
      await location.update({ blockedViewers: blocked });
    }

    logger.debug(`🚫 Blocked ${blockedUserId} from viewing ${userId}'s location`);
  }

  /**
   * Remove user from blocked viewers
   */
  async unblockViewer(userId: string, unblockedUserId: string): Promise<void> {
    const location = await Location.findOne({
      where: { userId, isActive: true },
    });

    if (!location) {
      throw new Error('No active location share found');
    }

    const blocked = location.blockedViewers as string[];
    const index = blocked.indexOf(unblockedUserId);
    if (index > -1) {
      blocked.splice(index, 1);
      await location.update({ blockedViewers: blocked });
    }
  }

  /**
   * Check if location share is expired
   */
  isExpired(expiresAt: Date): boolean {
    return new Date() > expiresAt;
  }

  /**
   * Get time remaining for location share in seconds
   */
  getTimeRemaining(expiresAt: Date): number {
    const remaining = expiresAt.getTime() - Date.now();
    return Math.max(0, Math.ceil(remaining / 1000));
  }

  /**
   * Format location data for API response
   */
  private formatLocationData(location: Location): LocationData {
    return {
      id: location.id,
      userId: location.userId,
      latitude: location.latitude as unknown as number,
      longitude: location.longitude as unknown as number,
      accuracy: location.accuracy,
      altitude: location.altitude,
      speed: location.speed,
      heading: location.heading,
      visibility: location.visibility,
      expiresAt: location.expiresAt,
      createdAt: location.createdAt,
    };
  }
}

// ============================================================================
// ROUTES
// ============================================================================

export function createLocationRoutes(io: Server): Router {
  const router = Router();
  const locationService = new LocationService();

  /**
   * POST /api/locations/share
   * Start sharing location with specified duration and visibility
   */
  router.post('/share', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      const {
        latitude,
        longitude,
        accuracy,
        altitude,
        speed,
        heading,
        duration,
        visibility,
      } = req.body;

      if (
        !latitude ||
        !longitude ||
        !accuracy ||
        !duration ||
        !visibility ||
        typeof latitude !== 'number' ||
        typeof longitude !== 'number'
      ) {
        return res.status(400).json({
          error: 'Missing or invalid required fields: latitude, longitude, accuracy, duration, visibility',
        });
      }

      if (!['15min', '1hr', '8hr'].includes(duration)) {
        return res.status(400).json({
          error: 'Invalid duration. Must be 15min, 1hr, or 8hr',
        });
      }

      if (!['contacts', 'public'].includes(visibility)) {
        return res.status(400).json({
          error: 'Invalid visibility. Must be contacts or public',
        });
      }

      const location = await locationService.shareLocation(userId, {
        latitude,
        longitude,
        accuracy,
        altitude,
        speed,
        heading,
        duration,
        visibility,
      });

      // Broadcast to connected clients
      io.emit('location-shared', {
        userId,
        location,
      });

      res.status(201).json({
        success: true,
        location,
        timeRemaining: locationService.getTimeRemaining(location.expiresAt),
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to share location';
      logger.error('Share location error:', error);
      res.status(400).json({ error: message });
    }
  });

  /**
   * PUT /api/locations/update
   * Update active location share
   */
  router.put('/update', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      const {
        latitude,
        longitude,
        accuracy,
        altitude,
        speed,
        heading,
      } = req.body;

      if (!latitude || !longitude || !accuracy) {
        return res.status(400).json({
          error: 'Missing required fields: latitude, longitude, accuracy',
        });
      }

      const location = await locationService.updateLocation(userId, {
        latitude,
        longitude,
        accuracy,
        altitude,
        speed,
        heading,
        duration: '1hr',
        visibility: 'contacts',
      });

      io.emit('location-updated', {
        userId,
        location,
      });

      res.json({
        success: true,
        location,
        timeRemaining: locationService.getTimeRemaining(location.expiresAt),
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update location';
      logger.error('Update location error:', error);
      res.status(400).json({ error: message });
    }
  });

  /**
   * GET /api/locations/active
   * Get all active locations visible to requester
   */
  router.get('/active', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      const locations = await locationService.getActiveLocations(userId);

      res.json({
        success: true,
        locations,
        count: locations.length,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch locations';
      logger.error('Fetch active locations error:', error);
      res.status(500).json({ error: message });
    }
  });

  /**
   * GET /api/locations/:userId
   * Get specific user's active location
   */
  router.get('/:userId', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { userId } = req.params;
      const requesterId = req.user?.id;

      const location = await locationService.getUserActiveLocation(userId, requesterId);

      if (!location) {
        return res.status(404).json({
          error: 'Location not found or not accessible',
        });
      }

      res.json({
        success: true,
        location,
        timeRemaining: locationService.getTimeRemaining(location.expiresAt),
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch location';
      logger.error('Get user location error:', error);
      res.status(500).json({ error: message });
    }
  });

  /**
   * POST /api/locations/stop
   * Stop sharing location
   */
  router.post('/stop', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user?.id;

      await locationService.stopSharing(userId);

      io.emit('location-stopped', { userId });

      res.json({
        success: true,
        message: 'Location sharing stopped',
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to stop location sharing';
      logger.error('Stop location error:', error);
      res.status(400).json({ error: message });
    }
  });

  /**
   * GET /api/locations/history
   * Get user's location history
   */
  router.get('/history', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      const { limit = '50', offset = '0' } = req.query;

      const history = await locationService.getLocationHistory(
        userId,
        Math.min(parseInt(limit as string) || 50, 200),
        parseInt(offset as string) || 0
      );

      res.json({
        success: true,
        history,
        count: history.length,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch history';
      logger.error('Get location history error:', error);
      res.status(500).json({ error: message });
    }
  });

  /**
   * POST /api/locations/block/:userId
   * Block a user from viewing location
   */
  router.post('/block/:blockedUserId', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user?.id;
      const { blockedUserId } = req.params;

      if (!blockedUserId) {
        return res.status(400).json({ error: 'blockedUserId is required' });
      }

      await locationService.blockViewer(userId, blockedUserId);

      res.json({
        success: true,
        message: `User ${blockedUserId} blocked from viewing location`,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to block user';
      logger.error('Block viewer error:', error);
      res.status(400).json({ error: message });
    }
  });

  /**
   * POST /api/locations/unblock/:userId
   * Unblock a user from viewing location
   */
  router.post(
    '/unblock/:unblockedUserId',
    authMiddleware,
    async (req: AuthRequest, res: Response) => {
      try {
        const userId = req.user?.id;
        const { unblockedUserId } = req.params;

        if (!unblockedUserId) {
          return res.status(400).json({ error: 'unblockedUserId is required' });
        }

        await locationService.unblockViewer(userId, unblockedUserId);

        res.json({
          success: true,
          message: `User ${unblockedUserId} unblocked`,
        });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to unblock user';
        logger.error('Unblock viewer error:', error);
        res.status(400).json({ error: message });
      }
    }
  );

  return router;
}

// ============================================================================
// WEBSOCKET HANDLERS
// ============================================================================

export function setupLocationSocketHandlers(io: Server): void {
  const locationService = new LocationService();

  io.on('connection', (socket) => {
    logger.debug(`📍 Location socket connected: ${socket.id}`);

    /**
     * User joins location sharing room
     */
    socket.on('join-location', (userId: string) => {
      socket.join(`location:${userId}`);
      logger.debug(`User ${userId} joined location updates room`);
    });

    /**
     * User leaves location sharing room
     */
    socket.on('leave-location', (userId: string) => {
      socket.leave(`location:${userId}`);
      logger.debug(`User ${userId} left location updates room`);
    });

    /**
     * Real-time location update via WebSocket
     */
    socket.on('location-update', async (data: any) => {
      try {
        const { userId, latitude, longitude, accuracy, altitude, speed, heading } = data;

        if (!userId || !latitude || !longitude || !accuracy) {
          logger.warn('Invalid location update received');
          socket.emit('location-error', {
            error: 'Missing required fields',
          });
          return;
        }

        const location = await locationService.updateLocation(userId, {
          latitude,
          longitude,
          accuracy,
          altitude,
          speed,
          heading,
          duration: '1hr',
          visibility: 'contacts',
        });

        io.to(`location:${userId}`).emit('location-real-time-update', {
          userId,
          location,
          timestamp: new Date(),
        });

        logger.debug(`📍 Real-time location update: ${userId}`);
      } catch (error: unknown) {
        logger.error('Location update error:', error);
        socket.emit('location-error', {
          error: 'Failed to update location',
        });
      }
    });

    /**
     * Subscribe to location updates for multiple users
     */
    socket.on('subscribe-locations', (userIds: string[]) => {
      userIds.forEach((id) => {
        socket.join(`location:${id}`);
      });
      logger.debug(`Subscribed to ${userIds.length} location streams`);
    });

    /**
     * Unsubscribe from location updates
     */
    socket.on('unsubscribe-locations', (userIds: string[]) => {
      userIds.forEach((id) => {
        socket.leave(`location:${id}`);
      });
    });

    /**
     * Broadcast location expiration warning
     */
    socket.on('location-expiring-soon', (data: any) => {
      const { userId, timeRemaining } = data;
      io.to(`location:${userId}`).emit('location-expiration-warning', {
        userId,
        timeRemaining,
        message: `Location share expires in ${timeRemaining} seconds`,
      });
    });

    socket.on('disconnect', () => {
      logger.debug(`📍 Location socket disconnected: ${socket.id}`);
    });
  });
}

// ============================================================================
// BACKGROUND JOBS
// ============================================================================

/**
 * Initialize cleanup job that runs every 5 minutes
 * Removes expired location shares and archives to history
 */
export function initializeLocationCleanupJob(locationService: LocationService): void {
  const CLEANUP_INTERVAL = 5 * 60 * 1000; // 5 minutes

  setInterval(async () => {
    try {
      const cleaned = await locationService.cleanupExpiredLocations();
      if (cleaned > 0) {
        logger.info(`📍 Location cleanup job completed: ${cleaned} shares expired`);
      }
    } catch (error) {
      logger.error('Location cleanup job failed:', error);
    }
  }, CLEANUP_INTERVAL);

  logger.info('✅ Location cleanup job initialized (5 min interval)');
}

/**
 * Initialize warning job for expiring locations
 * Notifies users when their location share is about to expire
 */
export function initializeExpirationWarningJob(io: Server): void {
  const WARNING_INTERVAL = 60 * 1000; // Check every minute
  const WARNING_THRESHOLD = 5 * 60 * 1000; // Warn when 5 minutes remain

  setInterval(async () => {
    try {
      const expiringSoon = await Location.findAll({
        where: {
          isActive: true,
          expiresAt: {
            [Op.lte]: new Date(Date.now() + WARNING_THRESHOLD),
            [Op.gt]: new Date(),
          },
        },
      });

      expiringSoon.forEach((location) => {
        const timeRemaining = location.expiresAt.getTime() - Date.now();
        io.emit('location-expiring-soon', {
          userId: location.userId,
          timeRemaining: Math.ceil(timeRemaining / 1000),
        });
      });

      if (expiringSoon.length > 0) {
        logger.debug(`⏰ ${expiringSoon.length} locations expiring soon`);
      }
    } catch (error) {
      logger.error('Expiration warning job failed:', error);
    }
  }, WARNING_INTERVAL);

  logger.info('✅ Location expiration warning job initialized (1 min interval)');
}

// ============================================================================
// INITIALIZATION
// ============================================================================

/**
 * Initialize Phase 3 Location models
 */
export function initPhase3LocationModels(sequelize: Sequelize): void {
  initLocationModel(sequelize);
  initLocationHistoryModel(sequelize);
  logger.info('✅ Phase 3 Location models initialized');
}

/**
 * Setup Location relationships
 */
export function setupLocationRelationships(): void {
  Location.belongsTo(User, { foreignKey: 'userId', as: 'user' });
  User.hasMany(Location, { foreignKey: 'userId', as: 'locations' });

  LocationHistory.belongsTo(User, { foreignKey: 'userId', as: 'user' });
  User.hasMany(LocationHistory, { foreignKey: 'userId', as: 'locationHistory' });

  logger.info('✅ Location relationships configured');
}

export default LocationService;
