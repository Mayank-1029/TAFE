import { Request, Response, NextFunction } from 'express';
import pino from 'pino';

const logger = pino();

export interface AuthRequest extends Request {
  user?: {
    id: string;
    tafeId: string;
    phone: string;
  };
}

export async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ error: 'Missing authorization token' });
    }

    const { verifyJWT } = await import('../utils/cryptoUtils.js');
    const payload = verifyJWT(token);

    req.user = {
      id: payload.id,
      tafeId: payload.tafeId,
      phone: payload.phone,
    };

    next();
  } catch (error: any) {
    logger.error('Auth middleware error:', error);
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}
