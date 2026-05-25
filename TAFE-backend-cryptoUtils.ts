import crypto from 'crypto';

/**
 * Generate a unique 10-character TAFE ID
 * Format: TAFE-XXXXXX
 * 
 * Algorithm:
 * - 6 random alphanumeric characters (crypto-secure)
 * - 4 characters from timestamp (ensures some uniqueness)
 * - Total: 10 characters
 * 
 * @returns {string} TAFE ID in format "TAFE-XXXXXX"
 */
export function generateTafeID(): string {
  // Generate 6 random characters (0-9, A-Z)
  const randomChars = crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
  
  // Use timestamp to add additional entropy and ensure some uniqueness
  // Take last 4 characters of base36-encoded timestamp
  const timestamp = Date.now().toString(36).slice(-4).toUpperCase();
  
  return `TAFE-${randomChars}${timestamp}`;
}

/**
 * Validate TAFE ID format
 * @param {string} tafeId - The TAFE ID to validate
 * @returns {boolean} True if valid format
 */
export function validateTafeID(tafeId: string): boolean {
  const tafeRegex = /^TAFE-[A-Z0-9]{10}$/;
  return tafeRegex.test(tafeId);
}

/**
 * Generate a cryptographically secure random key for encryption
 * @param {number} length - Key length in bytes (default 32)
 * @returns {string} Base64-encoded random key
 */
export function generateEncryptionKey(length: number = 32): string {
  return crypto.randomBytes(length).toString('base64');
}

/**
 * Hash a password using bcrypt-style hashing (secure password storage)
 * @param {string} password - Plain text password
 * @returns {Promise<string>} Hashed password
 */
export async function hashPassword(password: string): Promise<string> {
  const bcrypt = (await import('bcryptjs')).default;
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

/**
 * Verify a password against a hash
 * @param {string} password - Plain text password to verify
 * @param {string} hash - Hashed password to compare against
 * @returns {Promise<boolean>} True if password matches
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const bcrypt = (await import('bcryptjs')).default;
  return bcrypt.compare(password, hash);
}

/**
 * Generate JWT token
 * @param {object} payload - Token payload
 * @param {number} expiresIn - Expiration time in seconds
 * @returns {string} JWT token
 */
export function generateJWT(payload: Record<string, any>, expiresIn: string = '7d'): string {
  const jwt = require('jsonwebtoken');
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });
}

/**
 * Verify JWT token
 * @param {string} token - JWT token to verify
 * @returns {object} Decoded token payload
 */
export function verifyJWT(token: string): Record<string, any> {
  const jwt = require('jsonwebtoken');
  return jwt.verify(token, process.env.JWT_SECRET);
}
