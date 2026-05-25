import { describe, it, expect, beforeEach } from 'vitest';
import E2EEService from './e2ee-encryption';

describe('E2EE Encryption Service', () => {
  let sessionKey: string;

  beforeEach(async () => {
    sessionKey = await E2EEService.generateSessionKey();
  });

  describe('Message Encryption/Decryption', () => {
    it('should encrypt and decrypt a message correctly', async () => {
      const plaintext = 'Hello, this is a secret message!';

      const encrypted = await E2EEService.encryptMessage(plaintext, sessionKey);
      expect(encrypted).toBeDefined();
      expect(encrypted.length).toBeGreaterThan(0);

      const decrypted = await E2EEService.decryptMessage(encrypted, sessionKey);
      expect(decrypted).toBe(plaintext);
    });

    it('should produce different ciphertexts for the same plaintext', async () => {
      const plaintext = 'Same message';

      const encrypted1 = await E2EEService.encryptMessage(plaintext, sessionKey);
      const encrypted2 = await E2EEService.encryptMessage(plaintext, sessionKey);

      // Should be different due to random IV
      expect(encrypted1).not.toBe(encrypted2);

      // But both should decrypt to same plaintext
      const decrypted1 = await E2EEService.decryptMessage(encrypted1, sessionKey);
      const decrypted2 = await E2EEService.decryptMessage(encrypted2, sessionKey);

      expect(decrypted1).toBe(plaintext);
      expect(decrypted2).toBe(plaintext);
    });

    it('should fail to decrypt with wrong key', async () => {
      const plaintext = 'Secret message';
      const encrypted = await E2EEService.encryptMessage(plaintext, sessionKey);

      const wrongKey = await E2EEService.generateSessionKey();

      expect(() => E2EEService.decryptMessage(encrypted, wrongKey)).rejects.toThrow();
    });

    it('should handle empty messages', async () => {
      const plaintext = '';

      const encrypted = await E2EEService.encryptMessage(plaintext, sessionKey);
      const decrypted = await E2EEService.decryptMessage(encrypted, sessionKey);

      expect(decrypted).toBe(plaintext);
    });

    it('should handle long messages', async () => {
      const plaintext = 'A'.repeat(10000); // 10KB message

      const encrypted = await E2EEService.encryptMessage(plaintext, sessionKey);
      const decrypted = await E2EEService.decryptMessage(encrypted, sessionKey);

      expect(decrypted).toBe(plaintext);
    });

    it('should handle special characters', async () => {
      const plaintext = '你好世界 🚀 مرحبا بالعالم ñoño';

      const encrypted = await E2EEService.encryptMessage(plaintext, sessionKey);
      const decrypted = await E2EEService.decryptMessage(encrypted, sessionKey);

      expect(decrypted).toBe(plaintext);
    });
  });

  describe('Session Key Management', () => {
    it('should generate unique session keys', async () => {
      const key1 = await E2EEService.generateSessionKey();
      const key2 = await E2EEService.generateSessionKey();

      expect(key1).not.toBe(key2);
    });

    it('should store and retrieve session keys', () => {
      const chatId = 'chat-123';
      const key = sessionKey;

      E2EEService.storeSessionKey(chatId, key);
      const retrieved = E2EEService.getSessionKey(chatId);

      expect(retrieved).toBe(key);
    });

    it('should return undefined for non-existent chat', () => {
      const retrieved = E2EEService.getSessionKey('non-existent');
      expect(retrieved).toBeUndefined();
    });

    it('should handle multiple chat sessions', () => {
      const chat1 = 'chat-1';
      const chat2 = 'chat-2';
      const key1 = sessionKey;
      const key2 = 'different-key-base64';

      E2EEService.storeSessionKey(chat1, key1);
      E2EEService.storeSessionKey(chat2, key2);

      expect(E2EEService.getSessionKey(chat1)).toBe(key1);
      expect(E2EEService.getSessionKey(chat2)).toBe(key2);
    });
  });

  describe('Key Pair Generation', () => {
    it('should generate public and private keys', async () => {
      const { publicKey, privateKey } = await E2EEService.generateKeyPair();

      expect(publicKey).toBeDefined();
      expect(privateKey).toBeDefined();
      expect(publicKey.length).toBeGreaterThan(0);
      expect(privateKey.length).toBeGreaterThan(0);
    });
  });
});
