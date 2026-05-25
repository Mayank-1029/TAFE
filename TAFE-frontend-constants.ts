// API endpoints
export const API_ENDPOINTS = {
  // Auth
  LOGIN: '/auth/login',
  REGISTER: '/auth/register',
  LOGOUT: '/auth/logout',
  REFRESH_TOKEN: '/auth/refresh',
  GET_ME: '/auth/me',

  // Users
  SEARCH_USERS: '/users/search',
  GET_USER: '/users/:id',
  UPDATE_PROFILE: '/users/profile',
  GET_PROFILE: '/users/profile',

  // Chats
  GET_CHATS: '/chats',
  CREATE_CHAT: '/chats',
  GET_CHAT: '/chats/:id',
  UPDATE_CHAT: '/chats/:id',
  DELETE_CHAT: '/chats/:id',

  // Messages
  GET_MESSAGES: '/chats/:chatId/messages',
  SEND_MESSAGE: '/chats/:chatId/messages',
  DELETE_MESSAGE: '/messages/:id',
  MARK_AS_READ: '/chats/:chatId/mark-read',

  // Friend Requests
  GET_FRIEND_REQUESTS: '/friend-requests',
  SEND_FRIEND_REQUEST: '/friend-requests/send',
  ACCEPT_FRIEND_REQUEST: '/friend-requests/:id/accept',
  REJECT_FRIEND_REQUEST: '/friend-requests/:id/reject',
  GET_FRIENDS: '/friends',

  // Status
  UPDATE_STATUS: '/users/status',
  GET_STATUS: '/users/:id/status',
}

// Socket events
export const SOCKET_EVENTS = {
  // Connection
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  CONNECT_ERROR: 'connect_error',

  // Messages
  MESSAGE_SEND: 'message:send',
  MESSAGE_RECEIVE: 'message:receive',
  MESSAGE_DELIVERED: 'message:delivered',
  MESSAGE_READ: 'message:read',
  MESSAGE_DELETE: 'message:delete',

  // Typing indicators
  TYPING_START: 'typing:start',
  TYPING_END: 'typing:end',
  TYPING_INDICATOR: 'typing:indicator',

  // User status
  USER_ONLINE: 'user:online',
  USER_OFFLINE: 'user:offline',
  USER_STATUS_CHANGE: 'user:status',

  // Friend requests
  FRIEND_REQUEST_RECEIVE: 'friend-request:receive',
  FRIEND_REQUEST_ACCEPTED: 'friend-request:accepted',

  // Notifications
  NOTIFICATION: 'notification',
}

// Colors
export const COLORS = {
  PRIMARY: '#6366f1',
  PRIMARY_DARK: '#4f46e5',
  SECONDARY: '#ec4899',
  SUCCESS: '#10b981',
  ERROR: '#ef4444',
  WARNING: '#f59e0b',
  INFO: '#3b82f6',
  LIGHT: '#f3f4f6',
  DARK: '#1f2937',
  GRAY: '#6b7280',
}

// Message status colors
export const STATUS_COLORS = {
  sent: '#9ca3af',
  delivered: '#60a5fa',
  read: '#6366f1',
}

// Validation rules
export const VALIDATION_RULES = {
  PHONE: /^[+]?[0-9]{10,}$/,
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_PATTERN: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
  DISPLAY_NAME_MIN: 2,
  DISPLAY_NAME_MAX: 50,
  MESSAGE_MAX_LENGTH: 2000,
  TAFE_ID_PATTERN: /^TAFE-[A-Z0-9]{12}$/,
}

// Pagination
export const PAGINATION = {
  CHATS_PER_PAGE: 20,
  MESSAGES_PER_PAGE: 50,
  USERS_PER_PAGE: 20,
}

// Toast durations
export const TOAST_DURATION = {
  SHORT: 2000,
  MEDIUM: 3000,
  LONG: 5000,
  PERMANENT: 0,
}

// Navigation tabs
export const NAVIGATION_TABS = [
  { id: 'chats', label: 'Chats', icon: '💬', path: '/chats' },
  { id: 'status', label: 'Status', icon: '📱', path: '/status' },
  { id: 'search', label: 'Search', icon: '🔍', path: '/search' },
  { id: 'calls', label: 'Calls', icon: '📞', path: '/calls' },
  { id: 'settings', label: 'Settings', icon: '⚙️', path: '/settings' },
]

// Encryption settings
export const ENCRYPTION_CONFIG = {
  ALGORITHM: 'AES-256-GCM',
  KEY_LENGTH: 32,
  IV_LENGTH: 12,
  SALT_LENGTH: 16,
}

// App metadata
export const APP_CONFIG = {
  NAME: 'TAFE',
  VERSION: '1.0.0',
  MAX_FILE_SIZE: 10485760, // 10MB
  SUPPORTED_FILE_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'video/mp4', 'audio/mpeg'],
}

// Error messages
export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Network error. Please check your connection.',
  UNAUTHORIZED: 'Unauthorized. Please login again.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  NOT_FOUND: 'The requested resource was not found.',
  SERVER_ERROR: 'Server error. Please try again later.',
  INVALID_INPUT: 'Invalid input. Please check your data.',
  USER_NOT_FOUND: 'User not found.',
  CHAT_NOT_FOUND: 'Chat not found.',
  MESSAGE_NOT_FOUND: 'Message not found.',
  FRIEND_REQUEST_FAILED: 'Failed to send friend request.',
}

// Success messages
export const SUCCESS_MESSAGES = {
  LOGIN_SUCCESS: 'Logged in successfully!',
  REGISTER_SUCCESS: 'Account created successfully!',
  MESSAGE_SENT: 'Message sent!',
  FRIEND_REQUEST_SENT: 'Friend request sent!',
  FRIEND_REQUEST_ACCEPTED: 'Friend request accepted!',
  FRIEND_REQUEST_REJECTED: 'Friend request rejected!',
  PROFILE_UPDATED: 'Profile updated!',
}
