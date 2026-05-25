import { Sequelize } from 'sequelize';
import pino from 'pino';

const logger = pino();

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://tafe_user:tafe_password@localhost:5432/tafe_dev';

export const sequelize = new Sequelize(DATABASE_URL, {
  dialect: 'postgres',
  logging: (sql) => logger.debug(sql),
  pool: {
    max: 10,
    min: 2,
    acquire: 30000,
    idle: 10000,
  },
});

export async function initializeDatabase() {
  try {
    await sequelize.authenticate();
    logger.info('✅ Database connection established');

    // Import all models
    await import('../models/User.js');
    await import('../models/Chat.js');
    await import('../models/Message.js');
    await import('../models/FriendRequest.js');

    // Sync models (create tables if they don't exist)
    await sequelize.sync({ alter: process.env.NODE_ENV === 'development' });
    logger.info('✅ All models synchronized');
  } catch (error) {
    logger.error('❌ Database initialization failed:', error);
    throw error;
  }
}
