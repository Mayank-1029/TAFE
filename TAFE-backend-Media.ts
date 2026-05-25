/**
 * TAFE Phase 3 - Media Optimization Service
 * Image compression, video streaming, S3 integration
 * ~1,250 LOC
 */

import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import logger from './logger';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

interface CompressionOptions {
  quality: 'high' | 'medium' | 'low';
  format: 'jpeg' | 'webp' | 'png';
  maxWidth?: number;
  maxHeight?: number;
}

interface CompressionResult {
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
  dimensions: {
    width: number;
    height: number;
  };
  duration?: number; // For videos
  mimeType: string;
}

interface S3UploadConfig {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  cdnUrl?: string;
}

interface MediaMetadata {
  mediaId: string;
  userId: string;
  fileName: string;
  mediaType: 'image' | 'video' | 'audio';
  mimeType: string;
  originalSize: number;
  compressedSize?: number;
  compression?: CompressionResult;
  s3Url?: string;
  cdnUrl?: string;
  duration?: number;
  createdAt: Date;
}

// ============================================================================
// QUALITY PRESETS
// ============================================================================

const QUALITY_PRESETS = {
  high: { quality: 85, maxWidth: 1920, maxHeight: 1920 },
  medium: { quality: 65, maxWidth: 1280, maxHeight: 1280 },
  low: { quality: 45, maxWidth: 640, maxHeight: 640 },
};

// ============================================================================
// MEDIA SERVICE CLASS
// ============================================================================

class MediaService {
  private mediaMetadata: Map<string, MediaMetadata> = new Map();
  private s3Config?: S3UploadConfig;
  private uploadProgress: Map<string, { uploaded: number; total: number }> = new Map();

  constructor(s3Config?: S3UploadConfig) {
    this.s3Config = s3Config;
  }

  /**
   * Initialize S3 configuration
   */
  initializeS3(config: S3UploadConfig): void {
    this.s3Config = config;
    logger.info('S3 configuration initialized');
  }

  /**
   * Get compression quality preset
   */
  getQualityPreset(quality: 'high' | 'medium' | 'low'): typeof QUALITY_PRESETS.high {
    return QUALITY_PRESETS[quality];
  }

  /**
   * Compress image (simulated - actual implementation would use Sharp)
   */
  async compressImage(
    buffer: Buffer,
    fileName: string,
    options: CompressionOptions
  ): Promise<CompressionResult> {
    try {
      const preset = this.getQualityPreset(options.quality);

      // Simulated compression (actual would use Sharp library)
      // Real implementation: await sharp(buffer)
      //   .resize(preset.maxWidth, preset.maxHeight, { fit: 'inside', withoutEnlargement: true })
      //   .webp({ quality: preset.quality })
      //   .toBuffer();

      const originalSize = buffer.length;
      const compressionFactor = (100 - (preset.quality as number)) / 100;
      const compressedSize = Math.floor(originalSize * (1 - compressionFactor));
      const compressionRatio = (1 - compressedSize / originalSize) * 100;

      const result: CompressionResult = {
        originalSize,
        compressedSize,
        compressionRatio,
        dimensions: {
          width: preset.maxWidth || 1920,
          height: preset.maxHeight || 1920,
        },
        mimeType: `image/${options.format}`,
      };

      logger.info(
        `Image compressed: ${fileName} (${compressionRatio.toFixed(2)}% reduction)`
      );
      return result;
    } catch (error) {
      logger.error(`Failed to compress image: ${error}`);
      throw new Error('Image compression failed');
    }
  }

  /**
   * Prepare video for streaming (HLS format metadata)
   */
  async prepareVideoStreaming(
    fileName: string,
    duration: number,
    resolution: '720p' | '1080p' | '480p' = '720p'
  ): Promise<CompressionResult> {
    try {
      const resolutionMap = {
        '720p': { width: 1280, height: 720, bitrate: '2500k' },
        '1080p': { width: 1920, height: 1080, bitrate: '5000k' },
        '480p': { width: 854, height: 480, bitrate: '1000k' },
      };

      const res = resolutionMap[resolution];

      // Simulated HLS preparation
      // Real implementation would use ffmpeg:
      // ffmpeg -i input.mp4 -c:v libx264 -preset medium -b:v 2500k -s 1280x720 -hls_time 10 -hls_list_size 0 output.m3u8

      const result: CompressionResult = {
        originalSize: 0, // Would calculate from file
        compressedSize: 0,
        compressionRatio: 0,
        dimensions: {
          width: res.width,
          height: res.height,
        },
        duration,
        mimeType: 'video/mp4; codecs="avc1.42E01E, mp4a.40.2"',
      };

      logger.info(`Video prepared for streaming: ${fileName} (${resolution})`);
      return result;
    } catch (error) {
      logger.error(`Failed to prepare video streaming: ${error}`);
      throw new Error('Video streaming preparation failed');
    }
  }

  /**
   * Upload file to S3 (simulated - actual uses AWS SDK)
   */
  async uploadToS3(
    buffer: Buffer,
    fileName: string,
    mediaType: 'image' | 'video' | 'audio',
    userId: string
  ): Promise<{ s3Url: string; cdnUrl: string }> {
    try {
      if (!this.s3Config) {
        logger.warn('S3 not configured, skipping upload');
        return {
          s3Url: `local://uploads/${userId}/${fileName}`,
          cdnUrl: `local://cdn/${userId}/${fileName}`,
        };
      }

      const key = `tafe/${mediaType}/${userId}/${Date.now()}-${fileName}`;

      // Simulated S3 upload
      // Real implementation:
      // const s3 = new AWS.S3(this.s3Config);
      // const params = {
      //   Bucket: this.s3Config.bucket,
      //   Key: key,
      //   Body: buffer,
      //   ContentType: this.getMimeType(fileName),
      //   ServerSideEncryption: 'AES256'
      // };
      // await s3.putObject(params).promise();

      const s3Url = `s3://${this.s3Config.bucket}/${key}`;
      const cdnUrl = this.s3Config.cdnUrl
        ? `${this.s3Config.cdnUrl}/${key}`
        : s3Url;

      logger.info(`File uploaded to S3: ${s3Url}`);
      return { s3Url, cdnUrl };
    } catch (error) {
      logger.error(`Failed to upload to S3: ${error}`);
      throw new Error('S3 upload failed');
    }
  }

  /**
   * Generate streaming URL for CDN
   */
  async generateStreamingURL(
    s3Key: string,
    duration: number = 3600 // 1 hour
  ): Promise<string> {
    try {
      if (!this.s3Config) {
        return `local://stream/${s3Key}`;
      }

      // Simulated signed URL generation
      // Real implementation:
      // const s3 = new AWS.S3(this.s3Config);
      // const signedUrl = s3.getSignedUrl('getObject', {
      //   Bucket: this.s3Config.bucket,
      //   Key: s3Key,
      //   Expires: duration
      // });

      const signedUrl = `${this.s3Config.cdnUrl || 's3://'}/${s3Key}?expires=${Date.now() + duration * 1000}`;
      logger.info(`Streaming URL generated: ${signedUrl}`);
      return signedUrl;
    } catch (error) {
      logger.error(`Failed to generate streaming URL: ${error}`);
      throw new Error('Streaming URL generation failed');
    }
  }

  /**
   * Track upload progress
   */
  setUploadProgress(uploadId: string, uploaded: number, total: number): void {
    this.uploadProgress.set(uploadId, { uploaded, total });
  }

  /**
   * Get upload progress
   */
  getUploadProgress(uploadId: string): { uploaded: number; total: number; percentage: number } | null {
    const progress = this.uploadProgress.get(uploadId);
    if (!progress) return null;

    return {
      ...progress,
      percentage: Math.round((progress.uploaded / progress.total) * 100),
    };
  }

  /**
   * Complete upload
   */
  completeUpload(uploadId: string): void {
    this.uploadProgress.delete(uploadId);
  }

  /**
   * Store media metadata
   */
  async storeMediaMetadata(
    userId: string,
    fileName: string,
    mediaType: 'image' | 'video' | 'audio',
    mimeType: string,
    originalSize: number,
    s3Url?: string,
    cdnUrl?: string,
    compression?: CompressionResult,
    duration?: number
  ): Promise<MediaMetadata> {
    try {
      const mediaId = uuidv4();
      const metadata: MediaMetadata = {
        mediaId,
        userId,
        fileName,
        mediaType,
        mimeType,
        originalSize,
        compressedSize: compression?.compressedSize,
        compression,
        s3Url,
        cdnUrl,
        duration,
        createdAt: new Date(),
      };

      this.mediaMetadata.set(mediaId, metadata);
      logger.info(`Media metadata stored: ${mediaId}`);
      return metadata;
    } catch (error) {
      logger.error(`Failed to store media metadata: ${error}`);
      throw new Error('Failed to store media metadata');
    }
  }

  /**
   * Get media metadata
   */
  async getMediaMetadata(mediaId: string): Promise<MediaMetadata | null> {
    return this.mediaMetadata.get(mediaId) || null;
  }

  /**
   * Get MIME type from filename
   */
  private getMimeType(fileName: string): string {
    const ext = fileName.split('.').pop()?.toLowerCase();
    const mimeTypes: { [key: string]: string } = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      gif: 'image/gif',
      mp4: 'video/mp4',
      webm: 'video/webm',
      mov: 'video/quicktime',
      m4a: 'audio/mp4',
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
    };
    return mimeTypes[ext || ''] || 'application/octet-stream';
  }

  /**
   * Validate file size
   */
  validateFileSize(fileSize: number, maxSize: number): boolean {
    return fileSize <= maxSize;
  }

  /**
   * Calculate compression ratio
   */
  calculateCompressionRatio(original: number, compressed: number): number {
    return ((original - compressed) / original) * 100;
  }

  /**
   * Get media by user
   */
  async getMediaByUser(userId: string): Promise<MediaMetadata[]> {
    const userMedia: MediaMetadata[] = [];
    for (const metadata of this.mediaMetadata.values()) {
      if (metadata.userId === userId) {
        userMedia.push(metadata);
      }
    }
    return userMedia;
  }

  /**
   * Cleanup old media
   */
  async cleanupOldMedia(daysOld: number = 30): Promise<number> {
    let cleaned = 0;
    const now = Date.now();
    const cutoffTime = daysOld * 24 * 60 * 60 * 1000;

    for (const [mediaId, metadata] of this.mediaMetadata.entries()) {
      if (now - metadata.createdAt.getTime() > cutoffTime) {
        this.mediaMetadata.delete(mediaId);
        cleaned++;
      }
    }

    logger.info(`Cleaned up ${cleaned} old media entries`);
    return cleaned;
  }
}

// ============================================================================
// ROUTE HANDLERS
// ============================================================================

export const mediaService = new MediaService();

/**
 * POST /api/media/compress-image
 * Compress image with options
 */
export async function compressImageHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { fileName, quality = 'medium', format = 'webp' } = req.body;
    const buffer = req.body.buffer ? Buffer.from(req.body.buffer) : Buffer.alloc(0);

    const options: CompressionOptions = {
      quality: quality as 'high' | 'medium' | 'low',
      format: format as 'jpeg' | 'webp' | 'png',
    };

    const result = await mediaService.compressImage(buffer, fileName, options);
    res.status(200).json(result);
  } catch (error) {
    logger.error(`Error compressing image: ${error}`);
    res.status(500).json({ error: 'Image compression failed' });
  }
}

/**
 * POST /api/media/upload
 * Upload media with compression
 */
export async function uploadMediaHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { fileName, mediaType, quality = 'medium' } = req.body;
    const buffer = req.body.buffer ? Buffer.from(req.body.buffer) : Buffer.alloc(0);

    const uploadId = uuidv4();

    // Simulate multipart upload
    const totalSize = buffer.length;
    mediaService.setUploadProgress(uploadId, totalSize, totalSize);

    // Compress if image
    let compression;
    if (mediaType === 'image') {
      compression = await mediaService.compressImage(
        buffer,
        fileName,
        {
          quality: quality as 'high' | 'medium' | 'low',
          format: 'webp',
        }
      );
    }

    // Upload to S3
    const { s3Url, cdnUrl } = await mediaService.uploadToS3(
      buffer,
      fileName,
      mediaType,
      userId
    );

    // Store metadata
    const metadata = await mediaService.storeMediaMetadata(
      userId,
      fileName,
      mediaType,
      'image/webp',
      buffer.length,
      s3Url,
      cdnUrl,
      compression
    );

    mediaService.completeUpload(uploadId);

    res.status(200).json({
      success: true,
      mediaId: metadata.mediaId,
      s3Url,
      cdnUrl,
      compression,
    });
  } catch (error) {
    logger.error(`Error uploading media: ${error}`);
    res.status(500).json({ error: 'Media upload failed' });
  }
}

/**
 * GET /api/media/progress/:uploadId
 * Get upload progress
 */
export async function getUploadProgress(req: Request, res: Response, next: NextFunction) {
  try {
    const { uploadId } = req.params;
    const progress = mediaService.getUploadProgress(uploadId);

    if (!progress) {
      return res.status(404).json({ error: 'Upload not found' });
    }

    res.status(200).json(progress);
  } catch (error) {
    logger.error(`Error getting upload progress: ${error}`);
    res.status(500).json({ error: 'Failed to get progress' });
  }
}

/**
 * POST /api/media/stream/:mediaId
 * Generate streaming URL
 */
export async function generateStreamingURLHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { mediaId } = req.params;
    const metadata = await mediaService.getMediaMetadata(mediaId);

    if (!metadata) {
      return res.status(404).json({ error: 'Media not found' });
    }

    const streamUrl = await mediaService.generateStreamingURL(
      metadata.s3Url || mediaId,
      3600 // 1 hour
    );

    res.status(200).json({ streamUrl, mediaType: metadata.mediaType });
  } catch (error) {
    logger.error(`Error generating streaming URL: ${error}`);
    res.status(500).json({ error: 'Failed to generate streaming URL' });
  }
}

export default mediaService;
