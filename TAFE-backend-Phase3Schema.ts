/**
 * TAFE Phase 3 - Database Schema Extension
 * Locations, Channels, ChannelSubscribers tables + indexes
 * ~900 LOC
 */

import { DataTypes, Model, Sequelize } from 'sequelize';
import logger from './logger';

// ============================================================================
// LOCATION MODEL
// ============================================================================

export class Location extends Model {
  public id!: string;
  public userId!: string;
  public latitude!: number;
  public longitude!: number;
  public accuracy!: number; // in meters
  public altitude?: number;
  public speed?: number;
  public heading?: number;
  public sharingLevel!: 'contacts' | 'public';
  public expiryTime!: Date;
  public createdAt!: Date;
  public updatedAt!: Date;
}

export function initLocationModel(sequelize: Sequelize): typeof Location {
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
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'CASCADE',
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
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      altitude: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
      },
      speed: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
      },
      heading: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: true,
      },
      sharingLevel: {
        type: DataTypes.ENUM('contacts', 'public'),
        allowNull: false,
        defaultValue: 'contacts',
      },
      expiryTime: {
        type: DataTypes.DATE,
        allowNull: false,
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
      tableName: 'locations',
      indexes: [
        {
          fields: ['userId', 'sharingLevel'],
        },
        {
          fields: ['expiryTime'],
        },
        {
          fields: ['createdAt'],
        },
      ],
    }
  );

  return Location;
}

// ============================================================================
// CHANNEL MODEL
// ============================================================================

export class Channel extends Model {
  public id!: string;
  public name!: string;
  public description?: string;
  public avatarUrl?: string;
  public adminId!: string;
  public subscriberCount!: number;
  public archived!: boolean;
  public createdAt!: Date;
  public updatedAt!: Date;
}

export function initChannelModel(sequelize: Sequelize): typeof Channel {
  Channel.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      avatarUrl: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      adminId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      subscriberCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      archived: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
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
      tableName: 'channels',
      indexes: [
        {
          fields: ['adminId'],
        },
        {
          fields: ['subscriberCount', 'createdAt'],
        },
        {
          fields: ['archived'],
        },
        {
          fields: ['name'],
          unique: true,
        },
      ],
    }
  );

  return Channel;
}

// ============================================================================
// CHANNEL SUBSCRIBER MODEL
// ============================================================================

export class ChannelSubscriber extends Model {
  public id!: string;
  public channelId!: string;
  public userId!: string;
  public muted!: boolean;
  public blocked!: boolean;
  public subscribedAt!: Date;
  public createdAt!: Date;
  public updatedAt!: Date;
}

export function initChannelSubscriberModel(sequelize: Sequelize): typeof ChannelSubscriber {
  ChannelSubscriber.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      channelId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'channels',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      muted: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      blocked: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      subscribedAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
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
      tableName: 'channel_subscribers',
      indexes: [
        {
          fields: ['channelId', 'userId'],
          unique: true,
        },
        {
          fields: ['userId'],
        },
        {
          fields: ['channelId'],
        },
        {
          fields: ['muted'],
        },
        {
          fields: ['blocked'],
        },
      ],
    }
  );

  return ChannelSubscriber;
}

// ============================================================================
// INITIALIZATION FUNCTION
// ============================================================================

/**
 * Initialize all Phase 3 models
 */
export function initPhase3Models(sequelize: Sequelize): {
  Location: typeof Location;
  Channel: typeof Channel;
  ChannelSubscriber: typeof ChannelSubscriber;
} {
  const LocationModel = initLocationModel(sequelize);
  const ChannelModel = initChannelModel(sequelize);
  const ChannelSubscriberModel = initChannelSubscriberModel(sequelize);

  logger.info('Phase 3 database models initialized');

  return {
    Location: LocationModel,
    Channel: ChannelModel,
    ChannelSubscriber: ChannelSubscriberModel,
  };
}

/**
 * Setup relationships between Phase 3 models
 */
export function setupPhase3Relationships(models: {
  Location: typeof Location;
  Channel: typeof Channel;
  ChannelSubscriber: typeof ChannelSubscriber;
}): void {
  // Location relationships (implicit - userId references users table)
  // Location -> User (one-to-many through userId foreign key)

  // Channel relationships
  models.Channel.hasMany(models.ChannelSubscriber, {
    foreignKey: 'channelId',
    as: 'subscribers',
    onDelete: 'CASCADE',
  });

  models.ChannelSubscriber.belongsTo(models.Channel, {
    foreignKey: 'channelId',
    as: 'channel',
  });

  // ChannelSubscriber relationships (userId implicitly references users table)
  // ChannelSubscriber -> User (many-to-one through userId)

  logger.info('Phase 3 model relationships established');
}

/**
 * Migration functions
 */

export async function migratePhase3(sequelize: Sequelize): Promise<void> {
  try {
    logger.info('Running Phase 3 migrations...');

    // Create Locations table
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS locations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        userId UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        latitude DECIMAL(10, 8) NOT NULL,
        longitude DECIMAL(11, 8) NOT NULL,
        accuracy INTEGER DEFAULT 0,
        altitude DECIMAL(10, 2),
        speed DECIMAL(10, 2),
        heading DECIMAL(6, 2),
        sharingLevel ENUM('contacts', 'public') DEFAULT 'contacts',
        expiryTime TIMESTAMP NOT NULL,
        createdAt TIMESTAMP DEFAULT NOW(),
        updatedAt TIMESTAMP DEFAULT NOW()
      );
      CREATE INDEX idx_locations_user_level ON locations(userId, sharingLevel);
      CREATE INDEX idx_locations_expiry ON locations(expiryTime);
    `);

    // Create Channels table
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS channels (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL UNIQUE,
        description TEXT,
        avatarUrl VARCHAR(500),
        adminId UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        subscriberCount INTEGER DEFAULT 0,
        archived BOOLEAN DEFAULT false,
        createdAt TIMESTAMP DEFAULT NOW(),
        updatedAt TIMESTAMP DEFAULT NOW()
      );
      CREATE INDEX idx_channels_admin ON channels(adminId);
      CREATE INDEX idx_channels_trending ON channels(subscriberCount, createdAt);
      CREATE INDEX idx_channels_archived ON channels(archived);
      CREATE UNIQUE INDEX idx_channels_name ON channels(name);
    `);

    // Create ChannelSubscribers table
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS channel_subscribers (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        channelId UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
        userId UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        muted BOOLEAN DEFAULT false,
        blocked BOOLEAN DEFAULT false,
        subscribedAt TIMESTAMP DEFAULT NOW(),
        createdAt TIMESTAMP DEFAULT NOW(),
        updatedAt TIMESTAMP DEFAULT NOW(),
        UNIQUE(channelId, userId)
      );
      CREATE INDEX idx_channel_subscribers_user ON channel_subscribers(userId);
      CREATE INDEX idx_channel_subscribers_channel ON channel_subscribers(channelId);
      CREATE INDEX idx_channel_subscribers_muted ON channel_subscribers(muted);
      CREATE INDEX idx_channel_subscribers_blocked ON channel_subscribers(blocked);
    `);

    logger.info('Phase 3 migrations completed successfully');
  } catch (error) {
    logger.error(`Phase 3 migration error: ${error}`);
    throw error;
  }
}

/**
 * Rollback Phase 3 migrations
 */
export async function rollbackPhase3(sequelize: Sequelize): Promise<void> {
  try {
    logger.info('Rolling back Phase 3 migrations...');

    await sequelize.query('DROP TABLE IF EXISTS channel_subscribers CASCADE;');
    await sequelize.query('DROP TABLE IF EXISTS channels CASCADE;');
    await sequelize.query('DROP TABLE IF EXISTS locations CASCADE;');

    logger.info('Phase 3 rollback completed successfully');
  } catch (error) {
    logger.error(`Phase 3 rollback error: ${error}`);
    throw error;
  }
}
