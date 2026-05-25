import { Router, Response } from 'express';
import pino from 'pino';
import User from '../models/User.js';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js';

const logger = pino();
const router = Router();

// GET /api/users/search?tafe_id=TAFE-XXXX
router.get('/search', async (req: AuthRequest, res: Response) => {
  try {
    const { tafe_id } = req.query;

    if (!tafe_id || typeof tafe_id !== 'string') {
      return res.status(400).json({ error: 'TAFE ID required' });
    }

    const user = await User.findOne({
      where: { tafeId: tafe_id },
      attributes: ['id', 'tafeId', 'profilePic', 'privacyLevel'],
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    logger.info(`✅ User search: ${tafe_id}`);

    res.json({
      success: true,
      user: {
        id: user.id,
        tafeId: user.tafeId,
        profilePic: user.profilePic,
        privacyLevel: user.privacyLevel,
      },
    });
  } catch (error: any) {
    logger.error('User search error:', error);
    res.status(500).json({ error: 'Search failed' });
  }
});

// GET /api/users/:id
router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const user = await User.findByPk(id, {
      attributes: ['id', 'tafeId', 'profilePic', 'privacyLevel', 'createdAt'],
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        tafeId: user.tafeId,
        profilePic: user.profilePic,
        privacyLevel: user.privacyLevel,
        createdAt: user.createdAt,
      },
    });
  } catch (error: any) {
    logger.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// PUT /api/users/:id (update profile)
router.put('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { profilePic, privacyLevel } = req.body;

    // Ensure user can only update their own profile
    if (id !== req.user?.id) {
      return res.status(403).json({ error: 'Cannot update other users' profiles' });
    }

    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (profilePic) user.profilePic = profilePic;
    if (privacyLevel && ['open', 'request', 'private'].includes(privacyLevel)) {
      user.privacyLevel = privacyLevel;
    }

    await user.save();

    logger.info(`✅ User updated: ${user.tafeId}`);

    res.json({
      success: true,
      user: {
        id: user.id,
        tafeId: user.tafeId,
        privacyLevel: user.privacyLevel,
      },
    });
  } catch (error: any) {
    logger.error('Update user error:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

export default router;
