import { Router, Response } from 'express';
import pino from 'pino';
import Message from '../models/Message.js';
import Chat from '../models/Chat.js';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js';

const logger = pino();
const router = Router();

// POST /api/messages (send encrypted message)
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { chatId, encryptedContent, messageType = 'text', mediaUrl = null } = req.body;
    const senderId = req.user?.id;

    if (!chatId || !encryptedContent || !senderId) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    // Verify user is part of chat
    const chat = await Chat.findByPk(chatId);
    if (!chat || !chat.participants.includes(senderId)) {
      return res.status(403).json({ error: 'Not authorized to send message in this chat' });
    }

    // Create message
    const message = await Message.create({
      chatId,
      senderId,
      encryptedContent,
      messageType,
      mediaUrl,
      status: 'sent',
    });

    logger.info(`✅ Message sent: ${senderId} in chat ${chatId}`);

    res.status(201).json({
      success: true,
      message: {
        id: message.id,
        chatId: message.chatId,
        senderId: message.senderId,
        messageType: message.messageType,
        status: 'sent',
        createdAt: message.createdAt,
      },
    });
  } catch (error: any) {
    logger.error('Send message error:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// GET /api/messages/chat/:chatId (get chat messages)
router.get('/chat/:chatId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { chatId } = req.params;
    const { limit = 50, offset = 0 } = req.query;
    const userId = req.user?.id;

    // Verify user is part of chat
    const chat = await Chat.findByPk(chatId);
    if (!chat || !chat.participants.includes(userId)) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const messages = await Message.findAll({
      where: { chatId },
      order: [['createdAt', 'DESC']],
      limit: Math.min(parseInt(limit as string) || 50, 100),
      offset: parseInt(offset as string) || 0,
      attributes: ['id', 'senderId', 'messageType', 'status', 'createdAt', 'encryptedContent', 'mediaUrl'],
    });

    res.json({
      success: true,
      messages: messages.reverse(), // Return oldest first
      count: messages.length,
    });
  } catch (error: any) {
    logger.error('Get messages error:', error);
    res.status(500).json({ error: 'Failed to get messages' });
  }
});

// PUT /api/messages/:id/status (update message status)
router.put('/:id/status', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['sent', 'delivered', 'read'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const message = await Message.findByPk(id);
    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }

    message.status = status;
    await message.save();

    logger.debug(`✅ Message status updated: ${id} -> ${status}`);

    res.json({
      success: true,
      message: {
        id: message.id,
        status: message.status,
      },
    });
  } catch (error: any) {
    logger.error('Update message status error:', error);
    res.status(500).json({ error: 'Failed to update message' });
  }
});

export default router;
