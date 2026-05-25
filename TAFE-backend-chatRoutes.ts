import { Router, Response } from 'express';
import pino from 'pino';
import Chat from '../models/Chat.js';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js';

const logger = pino();
const router = Router();

// GET /api/chats (list user chats)
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;

    const chats = await Chat.findAll({
      where: {
        participants: {
          [require('sequelize').Op.contains]: [userId],
        },
      },
      order: [['updatedAt', 'DESC']],
      limit: 50,
    });

    res.json({
      success: true,
      chats: chats.map(chat => ({
        id: chat.id,
        type: chat.type,
        participants: chat.participants,
        createdAt: chat.createdAt,
        updatedAt: chat.updatedAt,
      })),
    });
  } catch (error: any) {
    logger.error('Get chats error:', error);
    res.status(500).json({ error: 'Failed to get chats' });
  }
});

// POST /api/chats (create direct chat)
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { participantId } = req.body;
    const userId = req.user?.id;

    if (!participantId || !userId) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    if (participantId === userId) {
      return res.status(400).json({ error: 'Cannot create chat with yourself' });
    }

    // Check if chat already exists
    const existingChat = await Chat.findOne({
      where: {
        type: 'direct',
        participants: {
          [require('sequelize').Op.contains]: [userId, participantId],
        },
      },
    });

    if (existingChat) {
      return res.json({
        success: true,
        chat: {
          id: existingChat.id,
          type: 'direct',
          participants: existingChat.participants,
        },
        message: 'Chat already exists',
      });
    }

    // Create new direct chat
    const chat = await Chat.create({
      type: 'direct',
      participants: [userId, participantId],
      encryptionSession: {
        // Signal Protocol session data will be populated here
        version: 3,
        initiatedAt: new Date(),
      },
    });

    logger.info(`✅ Direct chat created: ${userId} <-> ${participantId}`);

    res.status(201).json({
      success: true,
      chat: {
        id: chat.id,
        type: 'direct',
        participants: chat.participants,
        createdAt: chat.createdAt,
      },
    });
  } catch (error: any) {
    logger.error('Create chat error:', error);
    res.status(500).json({ error: 'Failed to create chat' });
  }
});

// GET /api/chats/:id (get chat details)
router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const chat = await Chat.findByPk(id);
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    res.json({
      success: true,
      chat: {
        id: chat.id,
        type: chat.type,
        participants: chat.participants,
        createdAt: chat.createdAt,
        updatedAt: chat.updatedAt,
      },
    });
  } catch (error: any) {
    logger.error('Get chat error:', error);
    res.status(500).json({ error: 'Failed to get chat' });
  }
});

export default router;
