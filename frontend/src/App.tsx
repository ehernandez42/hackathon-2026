import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './context/useAuth'
import { Login } from './pages/Login'
import { Lobby } from './pages/Lobby'
import { AuctionRoom } from './pages/AuctionRoom'
import type { ReactNode } from 'react'
import { SellerDashboard } from './pages/SellerDashboard'
import { SellerLayout } from './pages/SellerLayout'
import { SellerTaskPage } from './pages/SellerTaskPage'
import { isSellerRole } from './utils/roles'

/** Redirects unauthenticated users to the login page */
function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth()
  return isAuthenticated ? <>{children}</> : <Navigate to="/" replace />
}

function RequireSeller({ children }: { children: ReactNode }) {
  const { isAuthenticated, user } = useAuth()

  if (!isAuthenticated) return <Navigate to="/" replace />
  return isSellerRole(user?.role) ? <>{children}</> : <Navigate to="/lobby" replace />
}

function AuthenticatedHome() {
  const { isAuthenticated, user } = useAuth()

  if (!isAuthenticated) return <Navigate to="/" replace />
  return <Navigate to={isSellerRole(user?.role) ? '/seller/dashboard' : '/lobby'} replace />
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
        <Route
          path="auctions/create"
          element={
            <SellerTaskPage
              title="Create Auction"
              description="Prepare the seller-facing auction shell, define the event, and stage the room before inventory goes live."
              nextStepLabel="Add Card Lot"
              nextStepHref="/seller/lots/add"
            />
          }
        />
        <Route
          path="lots/add"
          element={
            <SellerTaskPage
              title="Add Card Lot"
              description="Load the card lot details, verify condition notes, and prepare inventory for the auction run."
              nextStepLabel="Start Auction"
              nextStepHref="/seller/auctions/start"
            />
          }
        />
        <Route
          path="auctions/start"
          element={
            <SellerTaskPage
              title="Start Auction"
              description="Trigger the live auction once the room, seller workflow, and lots are fully staged."
              nextStepLabel="End Auction"
              nextStepHref="/seller/auctions/end"
            />
          }
        />
        <Route
          path="auctions/end"
          element={
            <SellerTaskPage
              title="End Auction"
              description="Close the auction flow, complete finalization, and hand the results off for settlement."
              nextStepLabel="Auction Logs"
              nextStepHref="/seller/logs"
            />
          }
        />
        <Route
          path="logs"
          element={
            <SellerTaskPage
              title="Auction Logs"
              description="Inspect the seller-side event history, workflow transitions, and audit trail once the auction has ended."
            />
          }
        />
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
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
