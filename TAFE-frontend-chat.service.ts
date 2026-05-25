import api from './api'
import { Chat, ApiResponse } from '../types/types'
import { API_ENDPOINTS } from '../utils/constants'

export const getChats = async (): Promise<Chat[]> => {
  const response = await api.get<any, Chat[]>(API_ENDPOINTS.GET_CHATS)
  return response
}

export const getChatById = async (chatId: string): Promise<Chat> => {
  const response = await api.get<any, Chat>(API_ENDPOINTS.GET_CHAT.replace(':id', chatId))
  return response
}

export const createChat = async (participantId: string): Promise<Chat> => {
  const response = await api.post<any, Chat>(API_ENDPOINTS.CREATE_CHAT, {
    participantId,
  })
  return response
}

export const updateChat = async (chatId: string, data: Partial<Chat>): Promise<Chat> => {
  const response = await api.put<any, Chat>(API_ENDPOINTS.UPDATE_CHAT.replace(':id', chatId), data)
  return response
}

export const deleteChat = async (chatId: string): Promise<ApiResponse<void>> => {
  const response = await api.delete<any, ApiResponse<void>>(
    API_ENDPOINTS.DELETE_CHAT.replace(':id', chatId),
  )
  return response
}

export const muteChat = async (chatId: string, duration: number): Promise<ApiResponse<void>> => {
  const response = await api.put<any, ApiResponse<void>>(
    `/chats/${chatId}/mute`,
    { duration },
  )
  return response
}

export const unmuteChat = async (chatId: string): Promise<ApiResponse<void>> => {
  const response = await api.put<any, ApiResponse<void>>(`/chats/${chatId}/unmute`)
  return response
}
