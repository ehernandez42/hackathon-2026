import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { AudioProvider } from './context/AudioProvider'
import { SellerWorkflowProvider } from './context/SellerWorkflowProvider'
import { useAuth } from './context/useAuth'
import { Login } from './pages/Login'
import { Lobby } from './pages/Lobby'
import { AuctionRoom } from './pages/AuctionRoom'
import type { ReactNode } from 'react'
import { SellerDashboard } from './pages/SellerDashboard'
import { SellerLayout } from './pages/SellerLayout'
import { SellerAuctionCreatePage } from './pages/SellerAuctionCreatePage'
import { SellerLotAddPage } from './pages/SellerLotAddPage'
import { SellerAuctionStartPage } from './pages/SellerAuctionStartPage'
import { SellerAuctionEndPage } from './pages/SellerAuctionEndPage'
import { SellerLogsPage } from './pages/SellerLogsPage'
import { isSellerCapable } from './utils/roles'

/** Redirects unauthenticated users to the login page */
function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth()
  return isAuthenticated ? <>{children}</> : <Navigate to="/" replace />
}

function RequireSeller({ children }: { children: ReactNode }) {
  const { isAuthenticated, user } = useAuth()

  if (!isAuthenticated) return <Navigate to="/" replace />
  return isSellerCapable(user) ? <>{children}</> : <Navigate to="/lobby" replace />
}

function AuthenticatedHome() {
  const { isAuthenticated, user } = useAuth()

  if (!isAuthenticated) return <Navigate to="/" replace />
  return <Navigate to={isSellerCapable(user) ? '/seller/dashboard' : '/lobby'} replace />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route
        path="/lobby"
        element={
          <RequireAuth>
            <Lobby />
          </RequireAuth>
        }
      />
      <Route
        path="/room/:roomId"
        element={
          <RequireAuth>
            <AuctionRoom />
          </RequireAuth>
        }
      />
      <Route
        path="/seller"
        element={
          <RequireSeller>
            <SellerLayout />
          </RequireSeller>
        }
      >
        <Route path="dashboard" element={<SellerDashboard />} />
        <Route path="auctions/create" element={<SellerAuctionCreatePage />} />
        <Route path="lots/add" element={<SellerLotAddPage />} />
        <Route path="auctions/start" element={<SellerAuctionStartPage />} />
        <Route path="auctions/end" element={<SellerAuctionEndPage />} />
        <Route path="logs" element={<SellerLogsPage />} />
        <Route index element={<Navigate to="/seller/dashboard" replace />} />
      </Route>
      <Route path="*" element={<AuthenticatedHome />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AudioProvider>
          <SellerWorkflowProvider>
            <AppRoutes />
          </SellerWorkflowProvider>
        </AudioProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
