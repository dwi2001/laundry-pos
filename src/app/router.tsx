import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from '../components/AppLayout'
import LoginPage from '../features/auth/LoginPage'
import KasirPage from '../features/kasir/KasirPage'
import AntreanPage from '../features/antrean/AntreanPage'
import DashboardPage from '../features/dashboard/DashboardPage'
import MasterPage from '../features/master/MasterPage'
import PublicStatusPage from '../features/status/PublicStatusPage'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/s/:token', element: <PublicStatusPage /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/kasir" replace /> },
      { path: '/kasir', element: <KasirPage /> },
      { path: '/antrean', element: <AntreanPage /> },
      { path: '/dashboard', element: <DashboardPage /> },
      { path: '/master', element: <MasterPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
