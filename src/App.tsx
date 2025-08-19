import React from 'react'
import { Link, Route, Routes, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import LoginPage from './pages/Login'
import TripsPage from './pages/Trips'

function Protected({ children }: { children: React.ReactNode }) {
  const { token } = useAuth()
  if (!token) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <nav>
        <Link to="/">Trips</Link>
        <Link to="/login">Login</Link>
      </nav>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<Protected><TripsPage /></Protected>} />
      </Routes>
    </AuthProvider>
  )
}
