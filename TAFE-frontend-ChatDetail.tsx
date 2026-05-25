import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import {
  fetchChatMessages,
  markMessagesAsRead,
  setCurrentChat,
  resetChat,
} from '../store/chatSlice'
import { RootState, AppDispatch } from '../store/store'
import Loader from '../components/Loader'
import MessageBubble from '../components/MessageBubble'
import MessageInput from '../components/MessageInput'
import '../styles/pages.css'

interface ChatDetailProps {}

const ChatDetail: React.FC<ChatDetailProps> = () => {
  const { chatId } = useParams<{ chatId: string }>()
  const navigate = useNavigate()
  const dispatch = useDispatch<AppDispatch>()
  const { currentChat, messages, loading } = useSelector((state: RootState) => state.chat)
  const { user } = useSelector((state: RootState) => state.auth)

  useEffect(() => {
    if (chatId) {
      dispatch(fetchChatMessages(chatId) as any)
      dispatch(markMessagesAsRead(chatId) as any)
    }

    return () => {
      dispatch(resetChat())
    }
  }, [chatId, dispatch])

  if (loading) return <Loader fullScreen message="Loading chat..." />

  if (!currentChat) {
    return (
      <div className="page-container chat-detail-page">
        <div className="empty-state">
          <p>Chat not found</p>
          <button onClick={() => navigate('/chats')}>Back to Chats</button>
        </div>
      </div>
    )
  }

  const otherUser = currentChat.participants.find((p) => p.id !== user?.id)

  return (
    <div className="page-container chat-detail-page">
      {/* Chat Header */}
      <div className="chat-header">
        <button className="back-button" onClick={() => navigate('/chats')}>
          ← Back
        </button>
        <div className="chat-header-info">
          <h2 className="chat-title">{otherUser?.displayName || 'Unknown'}</h2>
          <p className="chat-status">
            {otherUser?.status === 'online' ? '🟢 Online' : '⚪ Offline'}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="messages-container">
        {messages.length === 0 ? (
          <div className="empty-state">
            <p>No messages yet. Start the conversation!</p>
          </div>
        ) : (
          messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              isOwn={message.senderId === user?.id}
            />
          ))
        )}
      </div>

      {/* Message Input */}
      <MessageInput chatId={chatId!} />
    </div>
  )
}

export default ChatDetail
