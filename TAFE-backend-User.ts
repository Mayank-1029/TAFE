import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class User extends Model {
  declare id: string;
  declare tafeId: string;
  declare phone: string;
  declare passwordHash: string;
  declare publicKey: string;
  declare profilePic: string | null;
  declare privacyLevel: 'open' | 'request' | 'private';
  declare createdAt: Date;
  declare updatedAt: Date;
}

User.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    tafeId: {
      type: DataTypes.STRING(10),
      unique: true,
      allowNull: false,
      index: true,
      comment: 'Unique TAFE ID (e.g., TAFE-7X9K2M)',
    },
    phone: {
      type: DataTypes.STRING(20),
      unique: true,
      allowNull: false,
      index: true,
    },
    passwordHash: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    publicKey: {
      type: DataTypes.TEXT,
      allowNull: false,
      comment: 'Public key for E2EE',
    },
    profilePic: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    privacyLevel: {
      type: DataTypes.ENUM('open', 'request', 'private'),
      defaultValue: 'request',
      comment: 'Privacy level for friend requests',
    },
  },
  {
    sequelize,
    modelName: 'User',
    tableName: 'users',
    timestamps: true,
  }
);

export default User;
