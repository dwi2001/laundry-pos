import { RouterProvider } from 'react-router'
import { Providers } from './providers'
import { router } from './router'
import { AuthProvider } from '../features/auth/AuthProvider'

export default function App() {
  return (
    <Providers>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </Providers>
  )
}
