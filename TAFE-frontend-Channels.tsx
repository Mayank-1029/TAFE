/**
 * TAFE Phase 3 - Broadcast Channels React Frontend
 * Channel creation, broadcasting, discovery
 * ~1,200 LOC
 */

import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import './Channels.css';

// ============================================================================
// TYPES
// ============================================================================

interface Channel {
  id: string;
  name: string;
  description: string;
  avatarUrl?: string;
  adminId: string;
  subscriberCount: number;
  createdAt: string;
}

interface Broadcast {
  id: string;
  channelId: string;
  content: string;
  mediaUrl?: string;
  viewCount: number;
  likeCount: number;
  createdAt: string;
}

interface Subscriber {
  userId: string;
  userName: string;
  status: 'active' | 'muted' | 'blocked';
}

// ============================================================================
// CREATE CHANNEL DIALOG
// ============================================================================

interface CreateChannelDialogProps {
  onCreate: (name: string, description: string, avatar?: File) => void;
  onClose: () => void;
}

const CreateChannelDialog: React.FC<CreateChannelDialogProps> = ({ onCreate, onClose }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [avatar, setAvatar] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const validateForm = (): boolean => {
    if (!name.trim()) {
      setError('Channel name is required');
      return false;
    }
    if (name.length < 3 || name.length > 50) {
      setError('Channel name must be 3-50 characters');
      return false;
    }
    return true;
  };

  const handleCreate = () => {
    if (validateForm()) {
      onCreate(name, description, avatar || undefined);
      onClose();
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <h2>Create New Channel</h2>

        <div className="form-group">
          <label>Channel Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter channel name"
            maxLength={50}
          />
          <span className="char-count">{name.length}/50</span>
        </div>

        <div className="form-group">
          <label>Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your channel (optional)"
            maxLength={500}
            rows={4}
          />
        </div>

        <div className="form-group">
          <label>Channel Avatar</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setAvatar(e.target.files?.[0] || null)}
          />
        </div>

        {error && <div className="error-message">{error}</div>}

        <div className="modal-actions">
          <button className="btn-primary" onClick={handleCreate}>
            Create Channel
          </button>
          <button className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// BROADCAST COMPOSER
// ============================================================================

interface BroadcastComposerProps {
  channelId: string;
  onBroadcast: (content: string, media?: File) => void;
}

const BroadcastComposer: React.FC<BroadcastComposerProps> = ({ channelId, onBroadcast }) => {
  const [content, setContent] = useState('');
  const [media, setMedia] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleMediaSelect = (file: File) => {
    setMedia(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setMediaPreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleBroadcast = async () => {
    if (!content.trim() && !media) {
      alert('Please enter content or select media');
      return;
    }

    setLoading(true);
    try {
      await onBroadcast(content, media || undefined);
      setContent('');
      setMedia(null);
      setMediaPreview(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="broadcast-composer">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="What's on your mind?"
        maxLength={500}
        rows={3}
      />

      {mediaPreview && (
        <div className="media-preview">
          <img src={mediaPreview} alt="preview" />
          <button
            className="remove-media"
            onClick={() => {
              setMedia(null);
              setMediaPreview(null);
            }}
          >
            ✕
          </button>
        </div>
      )}

      <div className="composer-actions">
        <div className="media-buttons">
          <label className="icon-button">
            📸 Image
            <input
              type="file"
              accept="image/*"
              onChange={(e) => e.target.files?.[0] && handleMediaSelect(e.target.files[0])}
              hidden
            />
          </label>
          <label className="icon-button">
            🎥 Video
            <input
              type="file"
              accept="video/*"
              onChange={(e) => e.target.files?.[0] && handleMediaSelect(e.target.files[0])}
              hidden
            />
          </label>
        </div>

        <button
          className="btn-primary"
          onClick={handleBroadcast}
          disabled={loading || (!content.trim() && !media)}
        >
          {loading ? 'Sending...' : 'Broadcast'}
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// CHANNEL FEED
// ============================================================================

interface ChannelFeedProps {
  broadcasts: Broadcast[];
  onLike: (broadcastId: string) => void;
  onReply: (broadcastId: string, reply: string) => void;
}

const ChannelFeed: React.FC<ChannelFeedProps> = ({ broadcasts, onLike, onReply }) => {
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const handleReply = (broadcastId: string) => {
    if (replyText.trim()) {
      onReply(broadcastId, replyText);
      setReplyText('');
      setReplyingTo(null);
    }
  };

  return (
    <div className="channel-feed">
      <h3>Broadcasts</h3>
      {broadcasts.length === 0 ? (
        <p className="empty-state">No broadcasts yet</p>
      ) : (
        <ul className="broadcasts-list">
          {broadcasts.map((broadcast) => (
            <li key={broadcast.id} className="broadcast-item">
              <div className="broadcast-content">
                <p>{broadcast.content}</p>
                {broadcast.mediaUrl && (
                  <img src={broadcast.mediaUrl} alt="broadcast" className="broadcast-media" />
                )}
              </div>

              <div className="broadcast-meta">
                <span className="timestamp">{new Date(broadcast.createdAt).toLocaleString()}</span>
              </div>

              <div className="broadcast-engagement">
                <span className="view-count">👁️ {broadcast.viewCount} views</span>
                <button
                  className={`like-button ${broadcast.likeCount > 0 ? 'liked' : ''}`}
                  onClick={() => onLike(broadcast.id)}
                >
                  ❤️ {broadcast.likeCount}
                </button>
              </div>

              <div className="reply-section">
                {replyingTo === broadcast.id ? (
                  <div className="reply-input-group">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Reply to this broadcast..."
                    />
                    <button
                      className="btn-small"
                      onClick={() => handleReply(broadcast.id)}
                    >
                      Send
                    </button>
                    <button
                      className="btn-small secondary"
                      onClick={() => {
                        setReplyingTo(null);
                        setReplyText('');
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    className="reply-button"
                    onClick={() => setReplyingTo(broadcast.id)}
                  >
                    💬 Reply
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// ============================================================================
// CHANNEL DISCOVERY
// ============================================================================

interface ChannelDiscoveryProps {
  channels: Channel[];
  onSubscribe: (channelId: string) => void;
  onSearchChange: (query: string) => void;
}

const ChannelDiscovery: React.FC<ChannelDiscoveryProps> = ({
  channels,
  onSubscribe,
  onSearchChange,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <div className="channel-discovery">
      <h3>Discover Channels</h3>

      <div className="search-box">
        <input
          type="text"
          placeholder="Search channels..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            onSearchChange(e.target.value);
          }}
        />
      </div>

      {channels.length === 0 ? (
        <p className="empty-state">No channels found</p>
      ) : (
        <div className="channels-grid">
          {channels.map((channel) => (
            <div key={channel.id} className="channel-card">
              {channel.avatarUrl && (
                <img src={channel.avatarUrl} alt={channel.name} className="channel-avatar" />
              )}
              <h4>{channel.name}</h4>
              <p className="channel-description">{channel.description}</p>
              <p className="subscriber-count">{channel.subscriberCount} subscribers</p>
              <button
                className="btn-primary"
                onClick={() => onSubscribe(channel.id)}
              >
                Subscribe
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// MAIN CHANNELS COMPONENT
// ============================================================================

const Channels: React.FC = () => {
  const dispatch = useDispatch();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadChannels();
  }, []);

  const loadChannels = async () => {
    setLoading(true);
    try {
      const response = await axios.get('/api/channels');
      setChannels(response.data);
    } catch (error) {
      console.error('Failed to load channels:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadChannelFeed = async (channelId: string) => {
    setLoading(true);
    try {
      const response = await axios.get(`/api/channels/${channelId}/feed`);
      setBroadcasts(response.data);
    } catch (error) {
      console.error('Failed to load feed:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateChannel = async (name: string, description: string, avatar?: File) => {
    setLoading(true);
    try {
      await axios.post('/api/channels', {
        name,
        description,
        avatar: avatar ? await toBase64(avatar) : undefined,
      });
      loadChannels();
    } catch (error) {
      console.error('Failed to create channel:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBroadcast = async (content: string, media?: File) => {
    if (!selectedChannel) return;

    try {
      await axios.post(`/api/channels/${selectedChannel}/broadcast`, {
        content,
        media: media ? await toBase64(media) : undefined,
      });
      loadChannelFeed(selectedChannel);
    } catch (error) {
      console.error('Failed to broadcast:', error);
    }
  };

  const toBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
    });
  };

  return (
    <div className="channels-container">
      <div className="channels-header">
        <h2>📢 Channels</h2>
        <button
          className="btn-primary"
          onClick={() => setShowCreateDialog(true)}
        >
          Create Channel
        </button>
      </div>

      <div className="channels-content">
        {selectedChannel ? (
          <>
            <BroadcastComposer
              channelId={selectedChannel}
              onBroadcast={handleBroadcast}
            />
            <ChannelFeed
              broadcasts={broadcasts}
              onLike={(id) => console.log('Like:', id)}
              onReply={(id, reply) => console.log('Reply:', id, reply)}
            />
          </>
        ) : (
          <ChannelDiscovery
            channels={channels}
            onSubscribe={(channelId) => setSelectedChannel(channelId)}
            onSearchChange={() => {}}
          />
        )}
      </div>

      {showCreateDialog && (
        <CreateChannelDialog
          onCreate={handleCreateChannel}
          onClose={() => setShowCreateDialog(false)}
        />
      )}
    </div>
  );
};

export default Channels;
