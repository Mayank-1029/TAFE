import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit'
import { Chat, Message, ChatState } from '../types/types'
import * as chatService from '../services/chat.service'
import * as messageService from '../services/message.service'

const initialState: ChatState = {
  chats: [],
  currentChat: null,
  messages: [],
  loading: false,
  error: null,
  typingIndicators: {},
  messageStatus: {},
}

export const fetchChats = createAsyncThunk('chat/fetchChats', async (_, { rejectWithValue }) => {
  try {
    return await chatService.getChats()
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to fetch chats')
  }
})

export const fetchChatMessages = createAsyncThunk(
  'chat/fetchChatMessages',
  async (chatId: string, { rejectWithValue }) => {
    try {
      return await messageService.getMessages(chatId)
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch messages')
    }
  },
)

export const sendMessage = createAsyncThunk(
  'chat/sendMessage',
  async ({ chatId, content }: { chatId: string; content: string }, { rejectWithValue }) => {
    try {
      return await messageService.sendMessage(chatId, content)
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to send message')
    }
  },
)

export const createChat = createAsyncThunk(
  'chat/createChat',
  async (userId: string, { rejectWithValue }) => {
    try {
      return await chatService.createChat(userId)
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create chat')
    }
  },
)

export const markMessagesAsRead = createAsyncThunk(
  'chat/markMessagesAsRead',
  async (chatId: string, { rejectWithValue }) => {
    try {
      return await messageService.markAsRead(chatId)
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to mark as read')
    }
  },
)

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setCurrentChat: (state, action: PayloadAction<Chat | null>) => {
      state.currentChat = action.payload
    },
    addMessage: (state, action: PayloadAction<Message>) => {
      state.messages.push(action.payload)
    },
    updateMessageStatus: (
      state,
      action: PayloadAction<{ messageId: string; status: 'sent' | 'delivered' | 'read' }>,
    ) => {
      state.messageStatus[action.payload.messageId] = action.payload.status
    },
    setTypingIndicator: (
      state,
      action: PayloadAction<{ chatId: string; userId: string; isTyping: boolean }>,
    ) => {
      state.typingIndicators[action.payload.chatId] = {
        userId: action.payload.userId,
        isTyping: action.payload.isTyping,
      }
    },
    clearError: (state) => {
      state.error = null
    },
    resetChat: (state) => {
      state.currentChat = null
      state.messages = []
      state.messageStatus = {}
    },
  },
  extraReducers: (builder) => {
    // Fetch Chats
    builder.addCase(fetchChats.pending, (state) => {
      state.loading = true
      state.error = null
    })
    builder.addCase(fetchChats.fulfilled, (state, action: PayloadAction<Chat[]>) => {
      state.loading = false
      state.chats = action.payload
    })
    builder.addCase(fetchChats.rejected, (state, action: PayloadAction<any>) => {
      state.loading = false
      state.error = action.payload
    })

    // Fetch Messages
    builder.addCase(fetchChatMessages.pending, (state) => {
      state.loading = true
      state.error = null
    })
    builder.addCase(fetchChatMessages.fulfilled, (state, action: PayloadAction<Message[]>) => {
      state.loading = false
      state.messages = action.payload
    })
    builder.addCase(fetchChatMessages.rejected, (state, action: PayloadAction<any>) => {
      state.loading = false
      state.error = action.payload
    })

    // Send Message
    builder.addCase(sendMessage.pending, (state) => {
      state.error = null
    })
    builder.addCase(sendMessage.fulfilled, (state, action: PayloadAction<Message>) => {
      state.messages.push(action.payload)
    })
    builder.addCase(sendMessage.rejected, (state, action: PayloadAction<any>) => {
      state.error = action.payload
    })

    // Create Chat
    builder.addCase(createChat.pending, (state) => {
      state.loading = true
      state.error = null
    })
    builder.addCase(createChat.fulfilled, (state, action: PayloadAction<Chat>) => {
      state.loading = false
      const exists = state.chats.find((c) => c.id === action.payload.id)
      if (!exists) {
        state.chats.unshift(action.payload)
      }
      state.currentChat = action.payload
    })
    builder.addCase(createChat.rejected, (state, action: PayloadAction<any>) => {
      state.loading = false
      state.error = action.payload
    })

    // Mark as Read
    builder.addCase(markMessagesAsRead.fulfilled, (state) => {
      if (state.currentChat) {
        state.messages = state.messages.map((msg) =>
          msg.status === 'delivered' ? { ...msg, status: 'read' as const } : msg,
        )
      }
    })
  },
})

export const {
  setCurrentChat,
  addMessage,
  updateMessageStatus,
  setTypingIndicator,
  clearError,
  resetChat,
} = chatSlice.actions
export default chatSlice.reducer
