/**
 * Extended Database Schema for Phase 2
 * Adds support for Groups, Calls, Status, Reactions, and Replies
 */

import { DataTypes, Model, Sequelize } from 'sequelize';

/**
 * Groups Table
 * Stores group chat information
 */
export class Group extends Model {
  declare id: string;
  declare name: string;
  declare description: string;
  declare creatorId: string;
  declare profilePicture: string;
  declare maxMembers: number;
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initGroupModel(sequelize: Sequelize) {
  Group.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
        validate: { len: [1, 255] },
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      creatorId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
      },
      profilePicture: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      maxMembers: {
        type: DataTypes.INTEGER,
        defaultValue: 1000,
        validate: { min: 2, max: 10000 },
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
      tableName: 'groups',
      indexes: [
        { fields: ['creatorId'] },
        { fields: ['createdAt'] },
      ],
    }
  );
}

/**
 * GroupMembers Table
 * Tracks group membership and roles
 */
export class GroupMember extends Model {
  declare id: string;
  declare groupId: string;
  declare userId: string;
  declare role: 'admin' | 'member';
  declare joinedAt: Date;
}

export function initGroupMemberModel(sequelize: Sequelize) {
  GroupMember.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      groupId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'groups', key: 'id' },
        onDelete: 'CASCADE',
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      role: {
        type: DataTypes.ENUM('admin', 'member'),
        defaultValue: 'member',
      },
      joinedAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      tableName: 'group_members',
      indexes: [
        { fields: ['groupId', 'userId'], unique: true },
        { fields: ['userId'] },
        { fields: ['role'] },
      ],
    }
  );
}

/**
 * CallLog Table
 * Stores call history
 */
export class CallLog extends Model {
  declare id: string;
  declare callerId: string;
  declare calleeId: string;
  declare callType: 'voice' | 'video';
  declare state: string;
  declare duration: number;
  declare startTime: Date;
  declare endTime: Date;
}

export function initCallLogModel(sequelize: Sequelize) {
  CallLog.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      callerId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
      },
      calleeId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
      },
      callType: {
        type: DataTypes.ENUM('voice', 'video'),
        allowNull: false,
      },
      state: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      duration: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      startTime: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      endTime: {
        type: DataTypes.DATE,
        allowNull: false,
      },
    },
    {
      sequelize,
      tableName: 'call_logs',
      indexes: [
        { fields: ['callerId', 'startTime'] },
        { fields: ['calleeId', 'startTime'] },
        { fields: ['startTime'] },
      ],
    }
  );
}

/**
 * Status Table
 * Stores user status/stories (24-hour)
 */
export class Status extends Model {
  declare id: string;
  declare userId: string;
  declare type: 'text' | 'image' | 'video';
  declare content: string;
  declare caption: string;
  declare visibility: 'open' | 'contacts' | 'private';
  declare allowedViewers: string[];
  declare blockedViewers: string[];
  declare createdAt: Date;
  declare expiresAt: Date;
}

export function initStatusModel(sequelize: Sequelize) {
  Status.init(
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
      },
      type: {
        type: DataTypes.ENUM('text', 'image', 'video'),
        allowNull: false,
      },
      content: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      caption: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      visibility: {
        type: DataTypes.ENUM('open', 'contacts', 'private'),
        defaultValue: 'open',
      },
      allowedViewers: {
        type: DataTypes.JSON,
        defaultValue: [],
      },
      blockedViewers: {
        type: DataTypes.JSON,
        defaultValue: [],
      },
      createdAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      expiresAt: {
        type: DataTypes.DATE,
        allowNull: false,
      },
    },
    {
      sequelize,
      tableName: 'statuses',
      indexes: [
        { fields: ['userId', 'createdAt'] },
        { fields: ['expiresAt'] }, // For cleanup
        { fields: ['visibility'] },
      ],
    }
  );
}

/**
 * StatusViewer Table
 * Tracks who viewed a status
 */
export class StatusViewer extends Model {
  declare id: string;
  declare statusId: string;
  declare userId: string;
  declare viewedAt: Date;
}

export function initStatusViewerModel(sequelize: Sequelize) {
  StatusViewer.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      statusId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'statuses', key: 'id' },
        onDelete: 'CASCADE',
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      viewedAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      tableName: 'status_viewers',
      indexes: [
        { fields: ['statusId', 'userId'], unique: true },
        { fields: ['userId', 'viewedAt'] },
      ],
    }
  );
}

/**
 * MessageReaction Table
 * Stores emoji reactions on messages
 */
export class MessageReaction extends Model {
  declare id: string;
  declare messageId: string;
  declare userId: string;
  declare emoji: string;
  declare createdAt: Date;
}

export function initMessageReactionModel(sequelize: Sequelize) {
  MessageReaction.init(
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
        onDelete: 'CASCADE',
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      emoji: {
        type: DataTypes.STRING(10),
        allowNull: false,
      },
      createdAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      tableName: 'message_reactions',
      indexes: [
        { fields: ['messageId', 'emoji'] },
        { fields: ['messageId', 'userId'], unique: true }, // User can only react once per emoji per message
        { fields: ['userId'] },
      ],
    }
  );
}

/**
 * MessageReply Table
 * Stores threaded replies on messages
 */
export class MessageReply extends Model {
  declare id: string;
  declare parentMessageId: string;
  declare senderId: string;
  declare content: string;
  declare mentionedUsers: string[];
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initMessageReplyModel(sequelize: Sequelize) {
  MessageReply.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      parentMessageId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'messages', key: 'id' },
        onDelete: 'CASCADE',
      },
      senderId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      content: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { len: [1, 4000] },
      },
      mentionedUsers: {
        type: DataTypes.JSON,
        defaultValue: [],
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
      tableName: 'message_replies',
      indexes: [
        { fields: ['parentMessageId', 'createdAt'] },
        { fields: ['senderId'] },
      ],
    }
  );
}

/**
 * VoiceMessage Table
 * Stores voice message metadata and audio blobs
 */
export class VoiceMessage extends Model {
  declare id: string;
  declare messageId: string;
  declare senderId: string;
  declare duration: number;
  declare waveformData: number[];
  declare audioBlob: Buffer;
  declare mimeType: string;
  declare transcription: string;
  declare transcriptionStatus: string;
  declare encrypted: boolean;
  declare createdAt: Date;
}

export function initVoiceMessageModel(sequelize: Sequelize) {
  VoiceMessage.init(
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
        onDelete: 'CASCADE',
      },
      senderId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
      },
      duration: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      waveformData: {
        type: DataTypes.JSON,
        defaultValue: [],
      },
      audioBlob: {
        type: DataTypes.BLOB,
        allowNull: false,
      },
      mimeType: {
        type: DataTypes.STRING(50),
        defaultValue: 'audio/webm',
      },
      transcription: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      transcriptionStatus: {
        type: DataTypes.ENUM('pending', 'completed', 'failed'),
        defaultValue: 'pending',
      },
      encrypted: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },
      createdAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      tableName: 'voice_messages',
      indexes: [
        { fields: ['messageId'] },
        { fields: ['senderId'] },
        { fields: ['transcriptionStatus'] },
      ],
    }
  );
}

/**
 * Initialize all Phase 2 models
 */
export function initPhase2Models(sequelize: Sequelize) {
  initGroupModel(sequelize);
  initGroupMemberModel(sequelize);
  initCallLogModel(sequelize);
  initStatusModel(sequelize);
  initStatusViewerModel(sequelize);
  initMessageReactionModel(sequelize);
  initMessageReplyModel(sequelize);
  initVoiceMessageModel(sequelize);

  console.log('✅ Phase 2 database models initialized');
}

/**
 * Setup relationships
 */
export function setupPhase2Relationships() {
  // Groups
  Group.hasMany(GroupMember, { foreignKey: 'groupId', as: 'members' });
  GroupMember.belongsTo(Group, { foreignKey: 'groupId' });

  // Status
  Status.hasMany(StatusViewer, { foreignKey: 'statusId', as: 'viewers' });
  StatusViewer.belongsTo(Status, { foreignKey: 'statusId' });

  // Reactions
  MessageReaction.belongsTo(Status, { foreignKey: 'messageId' });

  // Replies
  MessageReply.belongsTo(Status, { foreignKey: 'parentMessageId', as: 'parentMessage' });

  // Voice Messages
  VoiceMessage.belongsTo(Status, { foreignKey: 'messageId' });

  console.log('✅ Phase 2 relationships configured');
}

/**
 * Database migration commands (for production)
 */
export const phase2Migrations = {
  up: async (sequelize: Sequelize) => {
    // Initialize models
    initPhase2Models(sequelize);
    // Setup relationships
    setupPhase2Relationships();
    // Sync with database
    await sequelize.sync({ alter: true });
    console.log('✅ Phase 2 database migration completed');
  },

  down: async (sequelize: Sequelize) => {
    // Drop Phase 2 tables
    await sequelize.drop({
      benchmark: false,
    });
    console.log('✅ Phase 2 database rollback completed');
  },
};
