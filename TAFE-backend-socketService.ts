import { Server } from 'socket.io';
import pino from 'pino';

const logger = pino();

export function socketHandler(io: Server) {
  io.on('connection', (socket) => {
    logger.info(`✅ Client connected: ${socket.id}`);

    // User joined chat
    socket.on('join-chat', (chatId: string, userId: string) => {
      socket.join(`chat:${chatId}`);
      logger.debug(`User ${userId} joined chat ${chatId}`);
      
      io.to(`chat:${chatId}`).emit('user-online', {
        userId,
        timestamp: new Date(),
      });
    });

    // Real-time message
    socket.on('message-send', (data: any) => {
      const { chatId, senderId, encryptedContent, messageType } = data;
      
      logger.debug(`Message from ${senderId} in chat ${chatId}`);
      
      io.to(`chat:${chatId}`).emit('message-received', {
        senderId,
        encryptedContent,
        messageType,
        timestamp: new Date(),
        status: 'delivered',
      });
    });

    // Message read receipt
    socket.on('message-read', (data: any) => {
      const { messageId, chatId, userId } = data;
      
      io.to(`chat:${chatId}`).emit('message-read-receipt', {
        messageId,
        userId,
        timestamp: new Date(),
      });
    });

    // Typing indicator
    socket.on('user-typing', (data: any) => {
      const { chatId, userId } = data;
      
      socket.to(`chat:${chatId}`).emit('typing-indicator', {
        userId,
        isTyping: true,
      });
    });

    socket.on('user-stopped-typing', (data: any) => {
      const { chatId, userId } = data;
      
      socket.to(`chat:${chatId}`).emit('typing-indicator', {
        userId,
        isTyping: false,
      });
    });

    // Leave chat
    socket.on('leave-chat', (chatId: string, userId: string) => {
      socket.leave(`chat:${chatId}`);
      logger.debug(`User ${userId} left chat ${chatId}`);
      
      io.to(`chat:${chatId}`).emit('user-offline', {
        userId,
        timestamp: new Date(),
      });
    });

    socket.on('disconnect', () => {
      logger.info(`❌ Client disconnected: ${socket.id}`);
    });
  });
}
