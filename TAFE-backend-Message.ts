import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class Message extends Model {
  declare id: string;
  declare chatId: string;
  declare senderId: string;
  declare encryptedContent: string;
  declare mediaUrl: string | null;
  declare messageType: 'text' | 'image' | 'video' | 'voice' | 'location' | 'document';
  declare status: 'sent' | 'delivered' | 'read';
  declare createdAt: Date;
  declare updatedAt: Date;
}

Message.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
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
    encryptedContent: {
      type: DataTypes.TEXT,
      allowNull: false,
      comment: 'Message content encrypted with Signal Protocol',
    },
    mediaUrl: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'URL to media file if applicable',
    },
    messageType: {
      type: DataTypes.ENUM('text', 'image', 'video', 'voice', 'location', 'document'),
      defaultValue: 'text',
    },
    status: {
      type: DataTypes.ENUM('sent', 'delivered', 'read'),
      defaultValue: 'sent',
    },
  },
  {
    sequelize,
    modelName: 'Message',
    tableName: 'messages',
    timestamps: true,
    indexes: [
      { fields: ['chatId', 'createdAt'] },
      { fields: ['senderId'] },
    ],
  }
);

export default Message;
