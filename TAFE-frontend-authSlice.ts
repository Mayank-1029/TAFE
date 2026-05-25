import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit'
import { User, AuthState } from '../types/types'
import * as authService from '../services/auth.service'

const initialState: AuthState = {
  user: null,
  token: localStorage.getItem('authToken') || null,
  tafeId: localStorage.getItem('tafeId') || null,
  loading: false,
  error: null,
  isAuthenticated: !!localStorage.getItem('authToken'),
}

export const loginUser = createAsyncThunk(
  'auth/loginUser',
  async (credentials: { phone: string; password: string }, { rejectWithValue }) => {
    try {
      const response = await authService.login(credentials.phone, credentials.password)
      localStorage.setItem('authToken', response.token)
      localStorage.setItem('tafeId', response.user.tafeId)
      return response
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Login failed')
    }
  },
)

export const registerUser = createAsyncThunk(
  'auth/registerUser',
  async (
    data: { phone: string; password: string; displayName: string },
    { rejectWithValue },
  ) => {
    try {
      const response = await authService.register(data.phone, data.password, data.displayName)
      localStorage.setItem('authToken', response.token)
      localStorage.setItem('tafeId', response.user.tafeId)
      return response
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Registration failed')
    }
  },
)

export const checkAuthStatus = createAsyncThunk(
  'auth/checkAuthStatus',
  async (_, { rejectWithValue }) => {
    try {
      const response = await authService.getCurrentUser()
      return response
    } catch (error: any) {
      localStorage.removeItem('authToken')
      localStorage.removeItem('tafeId')
      return rejectWithValue('Not authenticated')
    }
  },
)

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout: (state) => {
      state.user = null
      state.token = null
      state.tafeId = null
      state.isAuthenticated = false
      state.error = null
      localStorage.removeItem('authToken')
      localStorage.removeItem('tafeId')
    },
    clearError: (state) => {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    // Login
    builder.addCase(loginUser.pending, (state) => {
      state.loading = true
      state.error = null
    })
    builder.addCase(loginUser.fulfilled, (state, action: PayloadAction<any>) => {
      state.loading = false
      state.user = action.payload.user
      state.token = action.payload.token
      state.tafeId = action.payload.user.tafeId
      state.isAuthenticated = true
    })
    builder.addCase(loginUser.rejected, (state, action: PayloadAction<any>) => {
      state.loading = false
      state.error = action.payload
      state.isAuthenticated = false
    })

    // Register
    builder.addCase(registerUser.pending, (state) => {
      state.loading = true
      state.error = null
    })
    builder.addCase(registerUser.fulfilled, (state, action: PayloadAction<any>) => {
      state.loading = false
      state.user = action.payload.user
      state.token = action.payload.token
      state.tafeId = action.payload.user.tafeId
      state.isAuthenticated = true
    })
    builder.addCase(registerUser.rejected, (state, action: PayloadAction<any>) => {
      state.loading = false
      state.error = action.payload
      state.isAuthenticated = false
    })

    // Check Auth Status
    builder.addCase(checkAuthStatus.pending, (state) => {
      state.loading = true
    })
    builder.addCase(checkAuthStatus.fulfilled, (state, action: PayloadAction<any>) => {
      state.loading = false
      state.user = action.payload
      state.tafeId = action.payload.tafeId
      state.isAuthenticated = true
    })
    builder.addCase(checkAuthStatus.rejected, (state) => {
      state.loading = false
      state.isAuthenticated = false
      state.user = null
      state.token = null
    })
  },
})

export const { logout, clearError } = authSlice.actions
export default authSlice.reducer
