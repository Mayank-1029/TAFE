import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class Chat extends Model {
  declare id: string;
  declare type: 'direct' | 'group';
  declare participants: string[];
  declare encryptionSession: string;
  declare createdAt: Date;
  declare updatedAt: Date;
}

Chat.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    type: {
      type: DataTypes.ENUM('direct', 'group'),
      defaultValue: 'direct',
    },
    participants: {
      type: DataTypes.ARRAY(DataTypes.UUID),
      allowNull: false,
      comment: 'Array of user IDs participating in chat',
    },
    encryptionSession: {
      type: DataTypes.JSONB,
      allowNull: false,
      comment: 'Signal Protocol session data for E2EE',
    },
  },
  {
    sequelize,
    modelName: 'Chat',
    tableName: 'chats',
    timestamps: true,
    indexes: [{ fields: ['participants'], using: 'GIN' }],
  }
);

export default Chat;
