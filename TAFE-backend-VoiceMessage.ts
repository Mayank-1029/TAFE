/**
 * Voice Message Service
 * Handles voice message recording, storage, transcription, and waveform
 */

import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

interface VoiceMessage {
  id: string;
  senderId: string;
  chatId: string;
  duration: number; // seconds
  waveformData: number[]; // Frequency bins for visualization
  audioBuffer: Buffer; // Compressed audio blob
  mimeType: string; // 'audio/webm', 'audio/m4a', etc.
  transcription?: string; // Optional transcription
  transcriptionStatus: 'pending' | 'completed' | 'failed';
  encrypted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface WaveformBucket {
  frequency: number;
  amplitude: number;
}

/**
 * Voice message management service
 * Handles recording, storage, waveform generation, and transcription
 */
export class VoiceMessageService {
  private messages: Map<string, VoiceMessage> = new Map();
  private chatMessages: Map<string, string[]> = new Map(); // chatId -> messageIds

  /**
   * Generate waveform data from audio buffer
   * Analyzes frequency spectrum for visualization
   */
  private generateWaveform(audioBuffer: Buffer): number[] {
    // Simplified waveform: extract amplitude buckets (in production use FFT)
    // For demo: create 50 frequency buckets with simulated amplitudes
    const waveform: number[] = [];
    const bucketCount = 50;
    const bufferLength = audioBuffer.length;
    const samplesPerBucket = Math.floor(bufferLength / bucketCount);

    for (let i = 0; i < bucketCount; i++) {
      const start = i * samplesPerBucket;
      const end = start + samplesPerBucket;
      const bucket = audioBuffer.slice(start, end);

      // Calculate RMS (root mean square) for this bucket
      let sum = 0;
      for (let j = 0; j < bucket.length; j++) {
        const sample = bucket[j] - 128; // Convert from 0-255 to -128-127
        sum += sample * sample;
      }
      const rms = Math.sqrt(sum / bucket.length);
      waveform.push(Math.round((rms / 128) * 100)); // Normalize to 0-100
    }

    return waveform;
  }

  /**
   * Compress audio buffer (placeholder for real compression)
   */
  private compressAudio(buffer: Buffer, targetQuality: 'high' | 'medium' | 'low' = 'medium'): Buffer {
    // In production: use OPUS codec or similar
    // For demo: simple downsampling
    const compressionRatio = targetQuality === 'high' ? 1 : targetQuality === 'medium' ? 2 : 4;
    const compressed = Buffer.alloc(Math.ceil(buffer.length / compressionRatio));

    for (let i = 0; i < compressed.length; i++) {
      compressed[i] = buffer[i * compressionRatio];
    }

    return compressed;
  }

  /**
   * Create and store a voice message
   */
  async createVoiceMessage(
    senderId: string,
    chatId: string,
    audioBuffer: Buffer,
    duration: number,
    mimeType: string = 'audio/webm',
    quality: 'high' | 'medium' | 'low' = 'medium'
  ): Promise<VoiceMessage> {
    // Validate
    if (duration <= 0 || duration > 300) {
      throw new Error('Voice message duration must be between 0 and 300 seconds');
    }

    if (audioBuffer.length === 0) {
      throw new Error('Audio buffer cannot be empty');
    }

    const messageId = uuidv4();

    // Compress audio
    const compressedAudio = this.compressAudio(audioBuffer, quality);

    // Generate waveform
    const waveform = this.generateWaveform(compressedAudio);

    const voiceMessage: VoiceMessage = {
      id: messageId,
      senderId,
      chatId,
      duration,
      waveformData: waveform,
      audioBuffer: compressedAudio,
      mimeType,
      transcriptionStatus: 'pending',
      encrypted: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.messages.set(messageId, voiceMessage);

    // Track by chat
    if (!this.chatMessages.has(chatId)) {
      this.chatMessages.set(chatId, []);
    }
    this.chatMessages.get(chatId)!.push(messageId);

    // Queue transcription (async in background)
    this.queueTranscription(messageId);

    return voiceMessage;
  }

  /**
   * Queue voice message for transcription
   * In production: send to transcription service (Google Cloud Speech, AWS Transcribe, etc.)
   */
  private async queueTranscription(messageId: string): Promise<void> {
    // Placeholder: in real implementation, call transcription API
    const message = this.messages.get(messageId);
    if (!message) return;

    try {
      // Simulate transcription delay
      setTimeout(() => {
        message.transcription = '[Transcription would appear here - integrate with speech-to-text API]';
        message.transcriptionStatus = 'completed';
        message.updatedAt = new Date();
      }, 2000);
    } catch (error) {
      message.transcriptionStatus = 'failed';
      message.updatedAt = new Date();
    }
  }

  /**
   * Get voice message by ID
   */
  getVoiceMessage(messageId: string): VoiceMessage | null {
    return this.messages.get(messageId) || null;
  }

  /**
   * Get waveform for voice message (for UI visualization)
   */
  getWaveform(messageId: string): number[] | null {
    const message = this.messages.get(messageId);
    return message?.waveformData || null;
  }

  /**
   * Get audio blob for playback
   */
  getAudioBlob(messageId: string): Buffer | null {
    const message = this.messages.get(messageId);
    return message?.audioBuffer || null;
  }

  /**
   * Get transcription for voice message
   */
  getTranscription(messageId: string): string | null {
    const message = this.messages.get(messageId);
    return message?.transcription || null;
  }

  /**
   * Update transcription status
   */
  async setTranscription(messageId: string, text: string): Promise<VoiceMessage | null> {
    const message = this.messages.get(messageId);
    if (!message) return null;

    message.transcription = text;
    message.transcriptionStatus = 'completed';
    message.updatedAt = new Date();

    return message;
  }

  /**
   * Get chat voice messages
   */
  getChatVoiceMessages(chatId: string): VoiceMessage[] {
    const messageIds = this.chatMessages.get(chatId) || [];
    return messageIds
      .map((id) => this.messages.get(id))
      .filter((msg) => msg !== undefined) as VoiceMessage[];
  }

  /**
   * Delete voice message
   */
  deleteVoiceMessage(messageId: string): boolean {
    const message = this.messages.get(messageId);
    if (!message) return false;

    // Remove from chat messages
    const chatMessages = this.chatMessages.get(message.chatId);
    if (chatMessages) {
      const index = chatMessages.indexOf(messageId);
      if (index > -1) {
        chatMessages.splice(index, 1);
      }
    }

    return this.messages.delete(messageId);
  }

  /**
   * Get voice message statistics
   */
  getStats(): {
    totalMessages: number;
    totalDuration: number;
    averageDuration: number;
    completedTranscriptions: number;
  } {
    const messages = Array.from(this.messages.values());
    const totalDuration = messages.reduce((sum, msg) => sum + msg.duration, 0);
    const completedTranscriptions = messages.filter(
      (msg) => msg.transcriptionStatus === 'completed'
    ).length;

    return {
      totalMessages: messages.length,
      totalDuration,
      averageDuration: messages.length > 0 ? totalDuration / messages.length : 0,
      completedTranscriptions,
    };
  }
}

/**
 * Express routes for voice messages
 */
export function createVoiceMessageRoutes(voiceService: VoiceMessageService): Router {
  const router = Router();

  /**
   * POST /voice - Create voice message
   * Expects: Base64-encoded audio data
   */
  router.post('/', (req: Request, res: Response) => {
    try {
      const { audioData, duration, mimeType, quality } = req.body;
      const senderId = (req as any).user.id;
      const { chatId } = req.params;

      if (!audioData || !duration) {
        return res.status(400).json({ error: 'Audio data and duration required' });
      }

      const audioBuffer = Buffer.from(audioData, 'base64');
      const message = voiceService.createVoiceMessage(
        senderId,
        chatId,
        audioBuffer,
        duration,
        mimeType || 'audio/webm',
        quality || 'medium'
      );

      res.status(201).json(message);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /voice/:messageId - Get voice message details
   */
  router.get('/:messageId', (req: Request, res: Response) => {
    const { messageId } = req.params;
    const message = voiceService.getVoiceMessage(messageId);

    if (!message) {
      return res.status(404).json({ error: 'Voice message not found' });
    }

    // Don't return audio buffer in response (use separate endpoint)
    const { audioBuffer, ...messageInfo } = message;
    res.json(messageInfo);
  });

  /**
   * GET /voice/:messageId/waveform - Get waveform data
   */
  router.get('/:messageId/waveform', (req: Request, res: Response) => {
    const { messageId } = req.params;
    const waveform = voiceService.getWaveform(messageId);

    if (!waveform) {
      return res.status(404).json({ error: 'Waveform not found' });
    }

    res.json({ waveform });
  });

  /**
   * GET /voice/:messageId/audio - Get audio blob for playback
   */
  router.get('/:messageId/audio', (req: Request, res: Response) => {
    const { messageId } = req.params;
    const audioBlob = voiceService.getAudioBlob(messageId);

    if (!audioBlob) {
      return res.status(404).json({ error: 'Audio not found' });
    }

    res.setHeader('Content-Type', 'audio/webm'); // Adjust based on stored format
    res.setHeader('Content-Length', audioBlob.length);
    res.send(audioBlob);
  });

  /**
   * GET /voice/:messageId/transcription - Get transcription
   */
  router.get('/:messageId/transcription', (req: Request, res: Response) => {
    const { messageId } = req.params;
    const message = voiceService.getVoiceMessage(messageId);

    if (!message) {
      return res.status(404).json({ error: 'Voice message not found' });
    }

    res.json({
      status: message.transcriptionStatus,
      text: message.transcription || null,
    });
  });

  /**
   * POST /voice/:messageId/transcription - Set transcription (from transcription service)
   */
  router.post('/:messageId/transcription', (req: Request, res: Response) => {
    try {
      const { messageId } = req.params;
      const { text } = req.body;

      if (!text) {
        return res.status(400).json({ error: 'Transcription text required' });
      }

      const message = voiceService.setTranscription(messageId, text);
      res.json(message);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * DELETE /voice/:messageId - Delete voice message
   */
  router.delete('/:messageId', (req: Request, res: Response) => {
    try {
      const { messageId } = req.params;
      const deleted = voiceService.deleteVoiceMessage(messageId);
      res.json({ success: deleted });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /voice/chat/:chatId - Get all voice messages for chat
   */
  router.get('/chat/:chatId', (req: Request, res: Response) => {
    const { chatId } = req.params;
    const messages = voiceService.getChatVoiceMessages(chatId);
    res.json(messages);
  });

  return router;
}

export default VoiceMessageService;
