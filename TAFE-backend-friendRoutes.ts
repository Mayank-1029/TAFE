import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import pino from 'pino';
import FriendRequest from '../models/FriendRequest.js';
import User from '../models/User.js';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js';

const logger = pino();
const router = Router();

// POST /api/friends/request (send friend request)
router.post('/request', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { receiverId } = req.body;
    const senderId = req.user?.id;

    if (!receiverId || !senderId) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    if (receiverId === senderId) {
      return res.status(400).json({ error: 'Cannot send friend request to yourself' });
    }

    // Check if receiver exists
    const receiver = await User.findByPk(receiverId);
    if (!receiver) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if request already exists
    const existingRequest = await FriendRequest.findOne({
      where: {
        senderId,
        receiverId,
        status: ['pending', 'accepted'],
      },
    });

    if (existingRequest) {
      return res.status(409).json({ error: 'Friend request already exists' });
    }

    // Create friend request
    const friendRequest = await FriendRequest.create({
      senderId,
      receiverId,
      status: 'pending',
    });

    logger.info(`✅ Friend request sent: ${senderId} -> ${receiverId}`);

    res.status(201).json({
      success: true,
      friendRequest: {
        id: friendRequest.id,
        status: 'pending',
        createdAt: friendRequest.createdAt,
      },
    });
  } catch (error: any) {
    logger.error('Friend request error:', error);
    res.status(500).json({ error: 'Failed to send friend request' });
  }
});

// PUT /api/friends/request/:id/accept
router.put('/request/:id/accept', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const friendRequest = await FriendRequest.findByPk(id);
    if (!friendRequest) {
      return res.status(404).json({ error: 'Friend request not found' });
    }

    // Ensure user is the receiver
    if (friendRequest.receiverId !== userId) {
      return res.status(403).json({ error: 'Cannot accept this request' });
    }

    friendRequest.status = 'accepted';
    await friendRequest.save();

    logger.info(`✅ Friend request accepted: ${friendRequest.senderId} <-> ${friendRequest.receiverId}`);

    res.json({
      success: true,
      friendRequest: {
        id: friendRequest.id,
        status: 'accepted',
      },
    });
  } catch (error: any) {
    logger.error('Accept friend request error:', error);
    res.status(500).json({ error: 'Failed to accept request' });
  }
});

// PUT /api/friends/request/:id/reject
router.put('/request/:id/reject', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const friendRequest = await FriendRequest.findByPk(id);
    if (!friendRequest) {
      return res.status(404).json({ error: 'Friend request not found' });
    }

    // Ensure user is the receiver
    if (friendRequest.receiverId !== userId) {
      return res.status(403).json({ error: 'Cannot reject this request' });
    }

    friendRequest.status = 'rejected';
    await friendRequest.save();

    logger.info(`✅ Friend request rejected: ${friendRequest.senderId} x ${friendRequest.receiverId}`);

    res.json({
      success: true,
      friendRequest: {
        id: friendRequest.id,
        status: 'rejected',
      },
    });
  } catch (error: any) {
    logger.error('Reject friend request error:', error);
    res.status(500).json({ error: 'Failed to reject request' });
  }
});

// GET /api/friends/requests (get pending requests)
router.get('/requests', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;

    const requests = await FriendRequest.findAll({
      where: { receiverId: userId, status: 'pending' },
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'tafeId', 'profilePic'],
        },
      ],
    });

    res.json({
      success: true,
      requests,
    });
  } catch (error: any) {
    logger.error('Get friend requests error:', error);
    res.status(500).json({ error: 'Failed to get requests' });
  }
});

export default router;
