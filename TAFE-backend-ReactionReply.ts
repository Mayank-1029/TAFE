/**
 * Message Reactions & Threaded Replies Service
 * Handles emoji reactions and reply threads for messages
 */

import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';

interface MessageReaction {
  id: string;
  messageId: string;
  userId: string;
  emoji: string;
  createdAt: Date;
}

interface ReplyThread {
  id: string;
  parentMessageId: string;
  replies: Reply[];
  createdAt: Date;
}

interface Reply {
  id: string;
  threadId: string;
  senderId: string;
  content: string;
  mentionedUsers?: string[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Emoji reaction and threaded reply management
 */
export class ReactionAndReplyService {
  private reactions: Map<string, MessageReaction[]> = new Map(); // messageId -> reactions
  private threads: Map<string, ReplyThread> = new Map(); // parentMessageId -> thread
  private userReactions: Map<string, Set<string>> = new Map(); // userId -> messageIds (for quick lookup)

  // Popular emoji sets for reaction picker
  private readonly emojiSet = [
    '😀', '😂', '😍', '😢', '😡', '😱', '👍', '👎', '❤️', '🔥',
    '🎉', '😎', '😴', '🤔', '🤷', '😤', '😅', '😩', '😻', '🙏',
  ];

  /**
   * Add reaction to message
   */
  async addReaction(
    messageId: string,
    userId: string,
    emoji: string
  ): Promise<MessageReaction | null> {
    // Validate emoji is in approved set
    if (!this.emojiSet.includes(emoji)) {
      throw new Error(`Emoji ${emoji} not in approved reaction set`);
    }

    // Check if user already reacted with this emoji
    const existingReactions = this.reactions.get(messageId) || [];
    const existingReaction = existingReactions.find(
      (r) => r.userId === userId && r.emoji === emoji
    );

    if (existingReaction) {
      return existingReaction; // Already reacted with this emoji
    }

    const reaction: MessageReaction = {
      id: uuidv4(),
      messageId,
      userId,
      emoji,
      createdAt: new Date(),
    };

    if (!this.reactions.has(messageId)) {
      this.reactions.set(messageId, []);
    }
    this.reactions.get(messageId)!.push(reaction);

    // Track user's reactions for quick lookup
    if (!this.userReactions.has(userId)) {
      this.userReactions.set(userId, new Set());
    }
    this.userReactions.get(userId)!.add(messageId);

    return reaction;
  }

  /**
   * Remove reaction from message
   */
  async removeReaction(
    messageId: string,
    userId: string,
    emoji: string
  ): Promise<boolean> {
    const reactions = this.reactions.get(messageId);
    if (!reactions) return false;

    const index = reactions.findIndex(
      (r) => r.userId === userId && r.emoji === emoji
    );

    if (index > -1) {
      reactions.splice(index, 1);
      return true;
    }

    return false;
  }

  /**
   * Get reactions for message
   */
  getMessageReactions(messageId: string): MessageReaction[] {
    return this.reactions.get(messageId) || [];
  }

  /**
   * Get reaction summary (emoji -> count)
   */
  getReactionSummary(messageId: string): Map<string, number> {
    const reactions = this.getMessageReactions(messageId);
    const summary = new Map<string, number>();

    for (const reaction of reactions) {
      const count = summary.get(reaction.emoji) || 0;
      summary.set(reaction.emoji, count + 1);
    }

    return summary;
  }

  /**
   * Get who reacted with specific emoji
   */
  getReactionsByEmoji(messageId: string, emoji: string): string[] {
    const reactions = this.getMessageReactions(messageId);
    return reactions
      .filter((r) => r.emoji === emoji)
      .map((r) => r.userId);
  }

  /**
   * Get user's reactions to specific message
   */
  getUserReactionsToMessage(messageId: string, userId: string): string[] {
    const reactions = this.getMessageReactions(messageId);
    return reactions.filter((r) => r.userId === userId).map((r) => r.emoji);
  }

  /**
   * Get all messages user reacted to
   */
  getUserReactedMessages(userId: string): string[] {
    return Array.from(this.userReactions.get(userId) || []);
  }

  /**
   * Create reply thread on message
   */
  async createReplyThread(parentMessageId: string): Promise<ReplyThread> {
    const threadId = `thread-${uuidv4()}`;

    const thread: ReplyThread = {
      id: threadId,
      parentMessageId,
      replies: [],
      createdAt: new Date(),
    };

    this.threads.set(parentMessageId, thread);
    return thread;
  }

  /**
   * Add reply to thread
   */
  async addReply(
    parentMessageId: string,
    senderId: string,
    content: string,
    mentionedUsers?: string[]
  ): Promise<Reply | null> {
    let thread = this.threads.get(parentMessageId);
    if (!thread) {
      thread = await this.createReplyThread(parentMessageId);
    }

    const reply: Reply = {
      id: uuidv4(),
      threadId: thread.id,
      senderId,
      content,
      mentionedUsers,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    thread.replies.push(reply);
    return reply;
  }

  /**
   * Get reply thread
   */
  getReplyThread(parentMessageId: string): ReplyThread | null {
    return this.threads.get(parentMessageId) || null;
  }

  /**
   * Get thread replies
   */
  getThreadReplies(parentMessageId: string): Reply[] {
    const thread = this.threads.get(parentMessageId);
    return thread?.replies || [];
  }

  /**
   * Get reply count for message
   */
  getReplyCount(parentMessageId: string): number {
    return this.getThreadReplies(parentMessageId).length;
  }

  /**
   * Update reply
   */
  async updateReply(
    parentMessageId: string,
    replyId: string,
    content: string
  ): Promise<Reply | null> {
    const thread = this.threads.get(parentMessageId);
    if (!thread) return null;

    const reply = thread.replies.find((r) => r.id === replyId);
    if (!reply) return null;

    reply.content = content;
    reply.updatedAt = new Date();
    return reply;
  }

  /**
   * Delete reply
   */
  async deleteReply(parentMessageId: string, replyId: string): Promise<boolean> {
    const thread = this.threads.get(parentMessageId);
    if (!thread) return false;

    const index = thread.replies.findIndex((r) => r.id === replyId);
    if (index > -1) {
      thread.replies.splice(index, 1);
      return true;
    }

    return false;
  }

  /**
   * Get approved emoji set
   */
  getApprovedEmojis(): string[] {
    return this.emojiSet;
  }

  /**
   * Get all threads
   */
  getAllThreads(): ReplyThread[] {
    return Array.from(this.threads.values());
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalReactions: number;
    totalMessages WithReactions: number;
    totalThreads: number;
    totalReplies: number;
    averageReactionsPerMessage: number;
  } {
    const totalMessages = this.reactions.size;
    const totalReactions = Array.from(this.reactions.values()).reduce(
      (sum, reacts) => sum + reacts.length,
      0
    );

    const totalThreads = this.threads.size;
    const totalReplies = Array.from(this.threads.values()).reduce(
      (sum, thread) => sum + thread.replies.length,
      0
    );

    return {
      totalReactions,
      totalMessages WithReactions: totalMessages,
      totalThreads,
      totalReplies,
      averageReactionsPerMessage:
        totalMessages > 0 ? Math.round(totalReactions / totalMessages) : 0,
    };
  }
}

/**
 * Express routes for reactions and replies
 */
export function createReactionAndReplyRoutes(
  service: ReactionAndReplyService
): Router {
  const router = Router();

  /**
   * GET /reactions/emojis - Get approved emoji set
   */
  router.get('/emojis', (req: Request, res: Response) => {
    const emojis = service.getApprovedEmojis();
    res.json({ emojis });
  });

  /**
   * POST /reactions/:messageId/add - Add reaction
   */
  router.post('/:messageId/add', (req: Request, res: Response) => {
    try {
      const { messageId } = req.params;
      const { emoji } = req.body;
      const userId = (req as any).user.id;

      if (!emoji) {
        return res.status(400).json({ error: 'Emoji required' });
      }

      const reaction = service.addReaction(messageId, userId, emoji);
      res.status(201).json(reaction);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * DELETE /reactions/:messageId/remove - Remove reaction
   */
  router.delete('/:messageId/remove', (req: Request, res: Response) => {
    try {
      const { messageId } = req.params;
      const { emoji } = req.body;
      const userId = (req as any).user.id;

      const removed = service.removeReaction(messageId, userId, emoji);
      res.json({ success: removed });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /reactions/:messageId - Get message reactions
   */
  router.get('/:messageId', (req: Request, res: Response) => {
    const { messageId } = req.params;
    const reactions = service.getMessageReactions(messageId);
    res.json(reactions);
  });

  /**
   * GET /reactions/:messageId/summary - Get reaction summary
   */
  router.get('/:messageId/summary', (req: Request, res: Response) => {
    const { messageId } = req.params;
    const summary = service.getReactionSummary(messageId);
    res.json(Object.fromEntries(summary));
  });

  /**
   * GET /reactions/:messageId/emoji/:emoji - Get who reacted with emoji
   */
  router.get('/:messageId/emoji/:emoji', (req: Request, res: Response) => {
    const { messageId, emoji } = req.params;
    const users = service.getReactionsByEmoji(messageId, emoji);
    res.json({ emoji, users });
  });

  /**
   * POST /replies/:messageId/thread - Create reply thread
   */
  router.post('/:messageId/thread', (req: Request, res: Response) => {
    try {
      const { messageId } = req.params;
      const thread = service.createReplyThread(messageId);
      res.status(201).json(thread);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * POST /replies/:messageId/add - Add reply to thread
   */
  router.post('/:messageId/add', (req: Request, res: Response) => {
    try {
      const { messageId } = req.params;
      const { content, mentionedUsers } = req.body;
      const senderId = (req as any).user.id;

      if (!content) {
        return res.status(400).json({ error: 'Reply content required' });
      }

      const reply = service.addReply(messageId, senderId, content, mentionedUsers);
      res.status(201).json(reply);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /replies/:messageId - Get reply thread
   */
  router.get('/:messageId', (req: Request, res: Response) => {
    const { messageId } = req.params;
    const thread = service.getReplyThread(messageId);

    if (!thread) {
      return res.json({ replies: [] });
    }

    res.json(thread);
  });

  /**
   * GET /replies/:messageId/count - Get reply count
   */
  router.get('/:messageId/count', (req: Request, res: Response) => {
    const { messageId } = req.params;
    const count = service.getReplyCount(messageId);
    res.json({ count });
  });

  /**
   * PUT /replies/:messageId/:replyId - Update reply
   */
  router.put('/:messageId/:replyId', (req: Request, res: Response) => {
    try {
      const { messageId, replyId } = req.params;
      const { content } = req.body;

      if (!content) {
        return res.status(400).json({ error: 'Content required' });
      }

      const reply = service.updateReply(messageId, replyId, content);
      res.json(reply);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * DELETE /replies/:messageId/:replyId - Delete reply
   */
  router.delete('/:messageId/:replyId', (req: Request, res: Response) => {
    try {
      const { messageId, replyId } = req.params;
      const deleted = service.deleteReply(messageId, replyId);
      res.json({ success: deleted });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  return router;
}

export default ReactionAndReplyService;
