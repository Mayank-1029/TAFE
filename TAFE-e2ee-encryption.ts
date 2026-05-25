import crypto from 'crypto';

/**
 * Client-side encryption service using libsodium.js
 * Handles message encryption/decryption for E2EE
 */
class E2EEService {
  private keyStore: Map<string, string> = new Map(); // chatId -> key

  /**
   * Generate a session key for a chat
   */
  async generateSessionKey(): Promise<string> {
    const key = crypto.getRandomValues(new Uint8Array(32));
    return Buffer.from(key).toString('base64');
  }

  /**
   * Encrypt a message using AES-256-GCM
   * @param plaintext - Message to encrypt
   * @param key - Encryption key
   * @returns Encrypted message with IV
   */
  async encryptMessage(plaintext: string, key: string): Promise<string> {
    try {
      const keyBuffer = Buffer.from(key, 'base64');
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const cipher = crypto.createCipheriv('aes-256-gcm', keyBuffer, iv);

      let encrypted = cipher.update(plaintext, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      const authTag = cipher.getAuthTag();
      const payload = {
        iv: Buffer.from(iv).toString('base64'),
        authTag: authTag.toString('base64'),
        encrypted,
      };

      return Buffer.from(JSON.stringify(payload)).toString('base64');
    } catch (error: any) {
      console.error('Encryption failed:', error);
      throw new Error('Message encryption failed');
    }
  }

  /**
   * Decrypt a message using AES-256-GCM
   * @param encryptedPayload - Encrypted message
   * @param key - Decryption key
   * @returns Decrypted plaintext
   */
  async decryptMessage(encryptedPayload: string, key: string): Promise<string> {
    try {
      const payload = JSON.parse(Buffer.from(encryptedPayload, 'base64').toString('utf8'));
      const keyBuffer = Buffer.from(key, 'base64');
      const iv = Buffer.from(payload.iv, 'base64');
      const authTag = Buffer.from(payload.authTag, 'base64');

      const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuffer, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(payload.encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error: any) {
      console.error('Decryption failed:', error);
      throw new Error('Message decryption failed');
    }
  }

  /**
   * Store chat session key
   */
  storeSessionKey(chatId: string, key: string): void {
    this.keyStore.set(chatId, key);
  }

  /**
   * Retrieve chat session key
   */
  getSessionKey(chatId: string): string | undefined {
    return this.keyStore.get(chatId);
  }

  /**
   * Generate public/private key pair for Signal Protocol
   * (Placeholder - will integrate Signal Protocol later)
   */
  async generateKeyPair(): Promise<{ publicKey: string; privateKey: string }> {
    // TODO: Integrate with Signal Protocol
    return {
      publicKey: crypto.getRandomValues(new Uint8Array(32)).toString(),
      privateKey: crypto.getRandomValues(new Uint8Array(32)).toString(),
    };
  }
}

export default new E2EEService();
