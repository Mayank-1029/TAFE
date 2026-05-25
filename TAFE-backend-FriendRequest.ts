import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class FriendRequest extends Model {
  declare id: string;
  declare senderId: string;
  declare receiverId: string;
  declare status: 'pending' | 'accepted' | 'rejected' | 'expired';
  declare createdAt: Date;
  declare updatedAt: Date;
}

FriendRequest.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    senderId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
    },
    receiverId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
    },
    status: {
      type: DataTypes.ENUM('pending', 'accepted', 'rejected', 'expired'),
      defaultValue: 'pending',
    },
  },
  {
    sequelize,
    modelName: 'FriendRequest',
    tableName: 'friend_requests',
    timestamps: true,
    indexes: [
      { fields: ['senderId', 'receiverId'] },
      { fields: ['status'] },
    ],
  }
);

export default FriendRequest;
