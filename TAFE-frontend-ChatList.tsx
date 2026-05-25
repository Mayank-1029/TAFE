import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { fetchChats, setCurrentChat } from '../store/chatSlice'
import { RootState, AppDispatch } from '../store/store'
import Loader from '../components/Loader'
import Card from '../components/Card'
import Input from '../components/Input'
import { formatDate, formatMessagePreview } from '../utils/formatters'
import '../styles/pages.css'

interface ChatListProps {}

const ChatList: React.FC<ChatListProps> = () => {
  const navigate = useNavigate()
  const dispatch = useDispatch<AppDispatch>()
  const { chats, loading } = useSelector((state: RootState) => state.chat)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    dispatch(fetchChats() as any)
  }, [dispatch])

  const filteredChats = chats.filter((chat) =>
    chat.participants[0]?.displayName?.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const handleChatClick = (chatId: string) => {
    const chat = chats.find((c) => c.id === chatId)
    if (chat) {
      dispatch(setCurrentChat(chat))
      navigate(`/chat/${chatId}`)
    }
  }

  if (loading) return <Loader fullScreen message="Loading chats..." />

  return (
    <div className="page-container chat-list-page">
      <div className="page-header">
        <h1>Messages</h1>
      </div>

      <div className="search-container">
        <Input
          type="text"
          placeholder="Search chats..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          icon="🔍"
        />
      </div>

      <div className="chat-list-container">
        {filteredChats.length === 0 ? (
          <div className="empty-state">
            <p>No chats yet. Search for users to start messaging!</p>
          </div>
        ) : (
          filteredChats.map((chat) => (
            <Card
              key={chat.id}
              hoverable
              onClick={() => handleChatClick(chat.id)}
              className="chat-item"
            >
              <div className="chat-item-header">
                <div className="chat-info">
                  <h3 className="chat-name">
                    {chat.participants[0]?.displayName || 'Unknown'}
                  </h3>
                  <p className="chat-preview">
                    {chat.lastMessage
                      ? formatMessagePreview(chat.lastMessage.content)
                      : 'No messages yet'}
                  </p>
                </div>
                <div className="chat-meta">
                  <span className="chat-time">
                    {chat.lastMessageTime && formatDate(chat.lastMessageTime)}
                  </span>
                  {chat.unreadCount > 0 && (
                    <span className="chat-badge">{chat.unreadCount}</span>
                  )}
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}

export default ChatList
