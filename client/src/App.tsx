import { GoogleOAuthProvider } from '@react-oauth/google'
import type { ReactNode } from 'react'
import { Toaster } from 'react-hot-toast'
import { BrowserRouter } from 'react-router-dom'
import { env } from '@/config/env'
import { AuthProvider } from '@/context/AuthContext'
import { NotificationProvider } from '@/context/NotificationContext'
import { ThemeProvider } from '@/context/ThemeContext'
import { AppRoutes } from '@/routes/AppRoutes'

/** Google sign-in needs its provider only when a real client ID is configured */
function MaybeGoogle({ children }: { children: ReactNode }) {
  return env.googleClientId ? <GoogleOAuthProvider clientId={env.googleClientId}>{children}</GoogleOAuthProvider> : <>{children}</>
}

export default function App() {
  return (
    <ThemeProvider>
      <MaybeGoogle>
        <BrowserRouter>
          <AuthProvider>
            <NotificationProvider>
              <AppRoutes />
              <Toaster
                position="top-right"
                gutter={10}
                toastOptions={{
                  className: '!rounded-xl !text-sm !font-medium dark:!bg-night-800 dark:!text-slate-100',
                  success: { iconTheme: { primary: '#0f7566', secondary: '#fff' } },
                  error: { iconTheme: { primary: '#cc3439', secondary: '#fff' } },
                }}
              />
            </NotificationProvider>
          </AuthProvider>
        </BrowserRouter>
      </MaybeGoogle>
    </ThemeProvider>
  )
}
