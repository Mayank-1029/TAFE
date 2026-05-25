import api from './api'
import { User, ApiResponse } from '../types/types'
import { API_ENDPOINTS } from '../utils/constants'

export interface LoginResponse {
  token: string
  user: User
}

export interface RegisterResponse {
  token: string
  user: User
}

export const login = async (phone: string, password: string): Promise<LoginResponse> => {
  const response = await api.post<any, LoginResponse>(API_ENDPOINTS.LOGIN, {
    phone,
    password,
  })
  return response
}

export const register = async (
  phone: string,
  password: string,
  displayName: string,
): Promise<RegisterResponse> => {
  const response = await api.post<any, RegisterResponse>(API_ENDPOINTS.REGISTER, {
    phone,
    password,
    displayName,
  })
  return response
}

export const getCurrentUser = async (): Promise<User> => {
  const response = await api.get<any, User>(API_ENDPOINTS.GET_ME)
  return response
}

export const logout = async (): Promise<ApiResponse<void>> => {
  const response = await api.post<any, ApiResponse<void>>(API_ENDPOINTS.LOGOUT)
  return response
}

export const refreshToken = async (): Promise<{ token: string }> => {
  const response = await api.post<any, { token: string }>(API_ENDPOINTS.REFRESH_TOKEN)
  return response
}
