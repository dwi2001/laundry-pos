import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from '../components/layout/AppLayout'
import { HomeRedirect, RequireAuth, RequireRole } from '../features/auth/guards'
import { rolesFor } from '../features/auth/roles'
import LoginPage from '../features/auth/LoginPage'
import ForgotPasswordPage from '../features/auth/ForgotPasswordPage'
import ResetPasswordPage from '../features/auth/ResetPasswordPage'
import KasirPage from '../features/kasir/KasirPage'
import AntreanPage from '../features/antrean/AntreanPage'
import DashboardPage from '../features/dashboard/DashboardPage'
import MasterPage from '../features/master/MasterPage'
import OrdersPage from '../features/orders/OrdersPage'
import OrderDetailPage from '../features/orders/OrderDetailPage'
import PublicStatusPage from '../features/status/PublicStatusPage'
import ExpensesPage from '../features/expenses/ExpensesPage'
import SettingsPage from '../features/settings/SettingsPage'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/lupa-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/s/:token', element: <PublicStatusPage /> },
  {
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <HomeRedirect /> },
      {
        path: '/kasir',
        element: (
          <RequireRole roles={rolesFor('/kasir')}>
            <KasirPage />
          </RequireRole>
        ),
      },
      {
        path: '/order',
        element: (
          <RequireRole roles={rolesFor('/order')}>
            <OrdersPage />
          </RequireRole>
        ),
      },
      {
        path: '/order/:id',
        element: (
          <RequireRole roles={rolesFor('/order')}>
            <OrderDetailPage />
          </RequireRole>
        ),
      },
      {
        path: '/antrean',
        element: (
          <RequireRole roles={rolesFor('/antrean')}>
            <AntreanPage />
          </RequireRole>
        ),
      },
      {
        path: '/pengeluaran',
        element: (
          <RequireRole roles={rolesFor('/pengeluaran')}>
            <ExpensesPage />
          </RequireRole>
        ),
      },
      {
        path: '/dashboard',
        element: (
          <RequireRole roles={rolesFor('/dashboard')}>
            <DashboardPage />
          </RequireRole>
        ),
      },
      {
        path: '/master',
        element: (
          <RequireRole roles={rolesFor('/master')}>
            <MasterPage />
          </RequireRole>
        ),
      },
      {
        path: '/pengaturan',
        element: (
          <RequireRole roles={rolesFor('/pengaturan')}>
            <SettingsPage />
          </RequireRole>
        ),
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
