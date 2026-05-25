import React, { useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from './store/store'
import { checkAuthStatus } from './store/authSlice'
import ProtectedRoute from './components/ProtectedRoute'
import Toast from './components/Toast'
import Loader from './components/Loader'

// Pages
import Login from './pages/Login'
import Register from './pages/Register'
import ChatList from './pages/ChatList'
import ChatDetail from './pages/ChatDetail'
import SearchUser from './pages/SearchUser'
import UserProfile from './pages/UserProfile'
import FriendRequests from './pages/FriendRequests'
import Settings from './pages/Settings'

interface AppProps {}

const App: React.FC<AppProps> = () => {
  const dispatch = useDispatch()
  const { isAuthenticated, loading } = useSelector((state: RootState) => state.auth)
  const { toasts } = useSelector((state: RootState) => state.ui)

  useEffect(() => {
    // Check if user has stored token
    const token = localStorage.getItem('authToken')
    if (token) {
      dispatch(checkAuthStatus() as any)
    }
  }, [dispatch])

  if (loading) {
    return <Loader fullScreen message="Loading TAFE..." />
  }

  return (
    <div className="app" data-theme="light">
      <Router>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/chats" element={<ChatList />} />
            <Route path="/chat/:chatId" element={<ChatDetail />} />
            <Route path="/search" element={<SearchUser />} />
            <Route path="/profile/:userId" element={<UserProfile />} />
            <Route path="/requests" element={<FriendRequests />} />
            <Route path="/settings" element={<Settings />} />
          </Route>

          {/* Redirect logic */}
          <Route
            path="/"
            element={isAuthenticated ? <Navigate to="/chats" replace /> : <Navigate to="/login" replace />}
          />

          {/* 404 */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>

      {/* Toast notifications */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <Toast key={toast.id} {...toast} />
        ))}
      </div>
    </div>
  )
}

export default App
