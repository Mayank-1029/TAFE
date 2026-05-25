import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import pino from 'pino';
import User from '../models/User.js';
import { generateTafeID, hashPassword, generateJWT, verifyPassword } from '../utils/cryptoUtils.js';

const logger = pino();
const router = Router();

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json({ error: 'Phone and password required' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ where: { phone } });
    if (existingUser) {
      return res.status(409).json({ error: 'User already exists' });
    }

    // Generate unique TAFE ID
    let tafeId: string;
    let isUnique = false;
    while (!isUnique) {
      tafeId = generateTafeID();
      const existing = await User.findOne({ where: { tafeId } });
      isUnique = !existing;
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Generate public key (stub - will integrate Signal Protocol)
    const publicKey = Buffer.from(`public-key-${uuidv4()}`).toString('base64');

    // Create user
    const user = await User.create({
      tafeId,
      phone,
      passwordHash,
      publicKey,
      privacyLevel: 'request',
    });

    // Generate JWT token
    const token = generateJWT({
      id: user.id,
      tafeId: user.tafeId,
      phone: user.phone,
    });

    logger.info(`✅ User registered: ${tafeId}`);

    res.status(201).json({
      success: true,
      tafeId: user.tafeId,
      phone: user.phone,
      token,
      message: 'Registration successful',
    });
  } catch (error: any) {
    logger.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json({ error: 'Phone and password required' });
    }

    // Find user
    const user = await User.findOne({ where: { phone } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, user.passwordHash);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = generateJWT({
      id: user.id,
      tafeId: user.tafeId,
      phone: user.phone,
    });

    logger.info(`✅ User logged in: ${user.tafeId}`);

    res.json({
      success: true,
      tafeId: user.tafeId,
      phone: user.phone,
      token,
      message: 'Login successful',
    });
  } catch (error: any) {
    logger.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

export default router;
