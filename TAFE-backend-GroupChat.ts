/**
 * Group Chat Service
 * Handles group creation, member management, and multi-recipient E2EE
 */

import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { SignalProtocol } from './Signal';

interface GroupMember {
  userId: string;
  tafeId: string;
  role: 'admin' | 'member';
  joinedAt: Date;
  publicKey: string;
}

interface Group {
  id: string;
  name: string;
  description?: string;
  creatorId: string;
  members: Map<string, GroupMember>;
  encryptionSession: string;
  profilePicture?: string;
  createdAt: Date;
  updatedAt: Date;
  maxMembers: number;
}

/**
 * Group Chat management with multi-recipient E2EE
 */
export class GroupChatService {
  private groups: Map<string, Group> = new Map();
  private signalProtocol: SignalProtocol;

  constructor(signalProtocol: SignalProtocol) {
    this.signalProtocol = signalProtocol;
  }

  /**
   * Create a new group chat
   */
  async createGroup(
    creatorId: string,
    groupName: string,
    description?: string,
    initialMembers?: string[]
  ): Promise<Group> {
    const groupId = uuidv4();
    const encryptionSessionId = `group-${groupId}`;

    const group: Group = {
      id: groupId,
      name: groupName,
      description,
      creatorId,
      members: new Map(),
      encryptionSession: encryptionSessionId,
      createdAt: new Date(),
      updatedAt: new Date(),
      maxMembers: 1000,
    };

    // Add creator as admin
    group.members.set(creatorId, {
      userId: creatorId,
      tafeId: '', // Would be populated from DB
      role: 'admin',
      joinedAt: new Date(),
      publicKey: '', // Would be from DB
    });

    // Add initial members
    if (initialMembers) {
      for (const memberId of initialMembers) {
        if (memberId !== creatorId) {
          group.members.set(memberId, {
            userId: memberId,
            tafeId: '',
            role: 'member',
            joinedAt: new Date(),
            publicKey: '',
          });
        }
      }
    }

    // Initialize encryption session for group
    const sharedSecret = Buffer.from(groupId);
    await this.signalProtocol.initializeSession(
      encryptionSessionId,
      sharedSecret,
      true
    );

    this.groups.set(groupId, group);
    return group;
  }

  /**
   * Add member to existing group
   */
  async addMember(
    groupId: string,
    memberId: string,
    requestingUserId: string,
    isAdmin: boolean = false
  ): Promise<GroupMember | null> {
    const group = this.groups.get(groupId);
    if (!group) return null;

    // Check if requester is admin
    const requester = group.members.get(requestingUserId);
    if (!requester || requester.role !== 'admin') {
      throw new Error('Only admins can add members');
    }

    // Check max members
    if (group.members.size >= group.maxMembers) {
      throw new Error('Group is full');
    }

    // Check if already member
    if (group.members.has(memberId)) {
      throw new Error('User is already a member');
    }

    const newMember: GroupMember = {
      userId: memberId,
      tafeId: '',
      role: isAdmin ? 'admin' : 'member',
      joinedAt: new Date(),
      publicKey: '',
    };

    group.members.set(memberId, newMember);
    group.updatedAt = new Date();

    return newMember;
  }

  /**
   * Remove member from group
   */
  async removeMember(
    groupId: string,
    memberId: string,
    requestingUserId: string
  ): Promise<boolean> {
    const group = this.groups.get(groupId);
    if (!group) return false;

    // Check if requester is admin
    const requester = group.members.get(requestingUserId);
    if (!requester || requester.role !== 'admin') {
      throw new Error('Only admins can remove members');
    }

    // Cannot remove creator
    if (group.creatorId === memberId) {
      throw new Error('Cannot remove group creator');
    }

    const removed = group.members.delete(memberId);
    if (removed) {
      group.updatedAt = new Date();
    }
    return removed;
  }

  /**
   * Update group settings
   */
  async updateGroupSettings(
    groupId: string,
    updatedBy: string,
    settings: {
      name?: string;
      description?: string;
      profilePicture?: string;
    }
  ): Promise<Group | null> {
    const group = this.groups.get(groupId);
    if (!group) return null;

    // Only admins can update settings
    const admin = group.members.get(updatedBy);
    if (!admin || admin.role !== 'admin') {
      throw new Error('Only admins can update group settings');
    }

    if (settings.name) group.name = settings.name;
    if (settings.description) group.description = settings.description;
    if (settings.profilePicture) group.profilePicture = settings.profilePicture;

    group.updatedAt = new Date();
    return group;
  }

  /**
   * Promote member to admin
   */
  async promoteMemberToAdmin(
    groupId: string,
    memberId: string,
    requestingUserId: string
  ): Promise<boolean> {
    const group = this.groups.get(groupId);
    if (!group) return false;

    // Only creator/admins can promote
    const requester = group.members.get(requestingUserId);
    if (!requester || requester.role !== 'admin') {
      throw new Error('Only admins can promote members');
    }

    const member = group.members.get(memberId);
    if (!member) return false;

    member.role = 'admin';
    group.updatedAt = new Date();
    return true;
  }

  /**
   * Demote admin to member
   */
  async demoteAdminToMember(
    groupId: string,
    memberId: string,
    requestingUserId: string
  ): Promise<boolean> {
    const group = this.groups.get(groupId);
    if (!group) return false;

    // Only creator/admins can demote (not the creator themselves)
    if (group.creatorId === memberId) {
      throw new Error('Cannot demote group creator');
    }

    const requester = group.members.get(requestingUserId);
    if (!requester || requester.role !== 'admin') {
      throw new Error('Only admins can demote members');
    }

    const member = group.members.get(memberId);
    if (!member) return false;

    member.role = 'member';
    group.updatedAt = new Date();
    return true;
  }

  /**
   * Encrypt message for group using multi-recipient E2EE
   * Each recipient gets their own encrypted version
   */
  async encryptGroupMessage(
    groupId: string,
    senderId: string,
    plaintext: string
  ): Promise<Map<string, string>> {
    const group = this.groups.get(groupId);
    if (!group) throw new Error(`Group ${groupId} not found`);

    // Check sender is member
    if (!group.members.has(senderId)) {
      throw new Error('Sender is not a member of this group');
    }

    // Encrypt message for each recipient with their session key
    const encryptedMessages = new Map<string, string>();

    for (const [memberId] of group.members) {
      if (memberId === senderId) continue; // Don't send to self

      // Create unique session for this recipient pair
      const recipientSessionId = `group-${groupId}-${senderId}-${memberId}`;

      try {
        // Ensure session exists
        let session = this.signalProtocol.getSessionState(recipientSessionId);
        if (!session) {
          // Create new session for this recipient
          const sharedSecret = Buffer.from(
            `${groupId}-${senderId}-${memberId}`
          );
          await this.signalProtocol.initializeSession(
            recipientSessionId,
            sharedSecret,
            true
          );
        }

        // Encrypt for this recipient
        const encrypted =
          await this.signalProtocol.encryptMessage(recipientSessionId, plaintext);
        encryptedMessages.set(memberId, encrypted.encryptedContent);
      } catch (error) {
        console.error(`Failed to encrypt for member ${memberId}:`, error);
        throw error;
      }
    }

    return encryptedMessages;
  }

  /**
   * Decrypt group message
   */
  async decryptGroupMessage(
    groupId: string,
    senderId: string,
    recipientId: string,
    encryptedContent: string
  ): Promise<string> {
    const sessionId = `group-${groupId}-${senderId}-${recipientId}`;
    const decrypted = await this.signalProtocol.decryptMessage(sessionId, {
      encryptedContent,
      messageNumber: 0,
      chainKeyCounter: 0,
      dhPublicKey: '',
    });
    return decrypted;
  }

  /**
   * Get group info
   */
  getGroupInfo(groupId: string): Partial<Group> | null {
    const group = this.groups.get(groupId);
    if (!group) return null;

    return {
      id: group.id,
      name: group.name,
      description: group.description,
      creatorId: group.creatorId,
      profilePicture: group.profilePicture,
      createdAt: group.createdAt,
      updatedAt: group.updatedAt,
      members: new Map(
        Array.from(group.members.entries()).map(([id, member]) => [
          id,
          { userId: member.userId, tafeId: member.tafeId, role: member.role },
        ])
      ),
    };
  }

  /**
   * Get group members
   */
  getGroupMembers(groupId: string): GroupMember[] {
    const group = this.groups.get(groupId);
    if (!group) return [];
    return Array.from(group.members.values());
  }

  /**
   * Leave group
   */
  async leaveGroup(groupId: string, userId: string): Promise<boolean> {
    const group = this.groups.get(groupId);
    if (!group) return false;

    // Creator cannot leave
    if (group.creatorId === userId) {
      throw new Error('Group creator cannot leave');
    }

    return group.members.delete(userId);
  }

  /**
   * Delete group (admin only)
   */
  async deleteGroup(groupId: string, requestingUserId: string): Promise<boolean> {
    const group = this.groups.get(groupId);
    if (!group) return false;

    // Only creator can delete
    if (group.creatorId !== requestingUserId) {
      throw new Error('Only group creator can delete group');
    }

    return this.groups.delete(groupId);
  }

  /**
   * Search groups by name
   */
  searchGroups(query: string): Group[] {
    return Array.from(this.groups.values()).filter(
      (group) =>
        group.name.toLowerCase().includes(query.toLowerCase()) ||
        group.description?.toLowerCase().includes(query.toLowerCase())
    );
  }

  /**
   * Get user's groups
   */
  getUserGroups(userId: string): Group[] {
    return Array.from(this.groups.values()).filter((group) =>
      group.members.has(userId)
    );
  }
}

/**
 * Express routes for group chat
 */
export function createGroupChatRoutes(groupService: GroupChatService): Router {
  const router = Router();

  /**
   * POST /groups - Create new group
   */
  router.post('/', (req: Request, res: Response) => {
    try {
      const { name, description, initialMembers } = req.body;
      const userId = (req as any).user.id;

      // Validation
      if (!name || name.trim().length === 0) {
        return res.status(400).json({ error: 'Group name required' });
      }

      const group = groupService.createGroup(
        userId,
        name,
        description,
        initialMembers
      );
      res.status(201).json(group);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /groups/:groupId - Get group info
   */
  router.get('/:groupId', (req: Request, res: Response) => {
    const { groupId } = req.params;
    const group = groupService.getGroupInfo(groupId);

    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    res.json(group);
  });

  /**
   * GET /groups/:groupId/members - Get group members
   */
  router.get('/:groupId/members', (req: Request, res: Response) => {
    const { groupId } = req.params;
    const members = groupService.getGroupMembers(groupId);
    res.json(members);
  });

  /**
   * POST /groups/:groupId/members - Add member
   */
  router.post('/:groupId/members', (req: Request, res: Response) => {
    try {
      const { groupId } = req.params;
      const { memberId } = req.body;
      const userId = (req as any).user.id;

      const member = groupService.addMember(groupId, memberId, userId);
      res.status(201).json(member);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * DELETE /groups/:groupId/members/:memberId - Remove member
   */
  router.delete('/:groupId/members/:memberId', (req: Request, res: Response) => {
    try {
      const { groupId, memberId } = req.params;
      const userId = (req as any).user.id;

      const removed = groupService.removeMember(groupId, memberId, userId);
      res.json({ success: removed });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * PUT /groups/:groupId - Update group settings
   */
  router.put('/:groupId', (req: Request, res: Response) => {
    try {
      const { groupId } = req.params;
      const userId = (req as any).user.id;
      const settings = req.body;

      const updated = groupService.updateGroupSettings(
        groupId,
        userId,
        settings
      );
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * POST /groups/:groupId/leave - Leave group
   */
  router.post('/:groupId/leave', (req: Request, res: Response) => {
    try {
      const { groupId } = req.params;
      const userId = (req as any).user.id;

      const left = groupService.leaveGroup(groupId, userId);
      res.json({ success: left });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * DELETE /groups/:groupId - Delete group
   */
  router.delete('/:groupId', (req: Request, res: Response) => {
    try {
      const { groupId } = req.params;
      const userId = (req as any).user.id;

      const deleted = groupService.deleteGroup(groupId, userId);
      res.json({ success: deleted });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  /**
   * GET /groups - Search or list groups
   */
  router.get('/', (req: Request, res: Response) => {
    const userId = (req as any).user.id;
    const { query } = req.query;

    let groups: Group[];
    if (query && typeof query === 'string') {
      groups = groupService.searchGroups(query);
    } else {
      groups = groupService.getUserGroups(userId);
    }

    res.json(groups);
  });

  return router;
}

export default GroupChatService;
